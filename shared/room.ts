import type { ClassId } from './data';
import { VERSION, parseClientMsg, type CloseWhy, type ServerMsg } from './protocol';
import { tierMax, type Grow } from './progress';
import { Sim } from './sim';

export const TICK = 100;
export const GONE_AFTER = 60_000;
export const IDLE_AFTER = 15 * 60_000;
export const MAX_PLAYERS = 4;

interface M {
  id: number; key: string; conn: string | null; name: string; cls: ClassId; g: Grow; wear: number; ready: boolean; seq: number;
  offAt: number; run: boolean; auto: boolean; left: boolean; chatAt: number;
}
interface Out { send(conn: string, m: ServerMsg): void; close(conn: string, why: CloseWhy): void; now(): number; seed?: () => number }

/** ห้องปาร์ตี้หนึ่งห้อง ใช้เหมือนกันทั้งบนเซิร์ฟเวอร์และโหมดฝึกในเครื่อง */
export class RoomCore {
  private ms: M[] = [];
  private host = 0;
  private want = 1;
  private stage = 1;
  private sim: Sim | null = null;
  private seq = 0;
  private conns = new Map<string, { m: M | null; tokens: number; at: number; junk: number }>();
  private last = 0;
  private acc = 0;
  private pausedAt = 0;
  private activeAt: number;

  constructor(private o: Out) { this.activeAt = o.now(); }

  /** ต้องเรียก tick ต่อไปไหม ถ้าไม่ เซิร์ฟเวอร์หยุดนาฬิกาได้ */
  get busy() { return this.online().length > 0 && (!!this.sim || this.ms.some((m) => !m.conn)); }
  get empty() { return this.conns.size === 0; }
  /** ระดับที่หัวห้องเลือก ไม่เกินที่หัวห้องคนปัจจุบันปลดล็อก */
  private get tier() { return Math.min(this.want, tierMax(this.ms.find((m) => m.id === this.host)?.g.lv ?? 1)); }
  private online = () => this.ms.filter((m) => m.conn);

  open(conn: string) { this.conns.set(conn, { m: null, tokens: 60, at: this.o.now(), junk: 0 }); }

  message(conn: string, raw: unknown) {
    const c = this.conns.get(conn);
    if (!c) return;
    const now = this.o.now();
    c.tokens = Math.min(60, c.tokens + ((now - c.at) / 1000) * 30); c.at = now;
    if (c.tokens < 1) { if (++c.junk > 300) this.kick(conn, 'spam'); return; }
    c.tokens--;
    const msg = parseClientMsg(raw);
    if (!msg) { if (++c.junk > 300) this.kick(conn, 'spam'); return; }
    if (msg.t !== 'ping') this.activeAt = now;
    if (!c.m) { if (msg.t === 'hi') this.join(conn, msg); return; }
    const m = c.m, sim = m.run ? this.sim : null;
    switch (msg.t) {
      case 'cls': if (!this.sim || !m.run) { m.cls = msg.cls; m.ready = false; this.tell(); } break;
      case 'grow': m.g = msg.g; this.tell(); break; // ระหว่างลุยมีผลรอบถัดไป เพราะค่าพลังถูกล็อกตอนเริ่ม
      case 'wear': if (msg.n !== m.wear) { m.wear = msg.n; this.tell(); } break;
      case 'tier': if (!this.sim && m.id === this.host && msg.n !== this.want) { this.want = msg.n; this.tell(); } break;
      case 'stage': if (!this.sim && m.id === this.host && msg.n !== this.stage) { this.stage = msg.n; this.tell(); } break;
      case 'ready': if (!this.sim) { m.ready = msg.on; this.tell(); } break;
      case 'start': this.start(m); break;
      case 'bye': this.remove(m); this.kick(conn, 'bye'); this.tell(); break;
      case 'mv': sim?.move(m.id, msg.x, msg.z, msg.r); break;
      case 'act': sim?.act(m.id, msg.k, msg.r); break;
      case 'help': sim?.revive(m.id, msg.on); break;
      case 'auto': m.auto = msg.on; sim?.setAuto(m.id, msg.on); break;
      case 'say': case 'emote':
        if (now - m.chatAt < 800) break;
        m.chatAt = now; this.all({ t: msg.t, id: m.id, i: msg.i });
    }
  }

  drop(conn: string) {
    const m = this.conns.get(conn)?.m;
    this.conns.delete(conn);
    if (!m || m.conn !== conn) return;
    m.conn = null; m.offAt = this.o.now(); m.ready = false;
    this.sim?.setAuto(m.id, true);
    if (!this.online().length) this.pausedAt = this.o.now();
    this.tell();
  }

  private join(conn: string, h: { v: number; key: string; name: string; cls: ClassId; g: Grow; wear: number }) {
    if (h.v !== VERSION) return this.kick(conn, 'version');
    const now = this.o.now();
    if (this.pausedAt) { // ไม่มีใครอยู่เลยช่วงหนึ่ง เวลาหยุดเดิน
      if (this.sim) for (const m of this.ms) m.offAt += now - this.pausedAt;
      this.pausedAt = 0; this.last = now; this.acc = 0;
    }
    this.sweep();
    let m = this.ms.find((x) => x.key === h.key);
    if (m) {
      if (m.conn) { const old = m.conn; m.conn = null; this.kick(old, 'replaced'); }
      m.conn = conn; m.name = h.name; m.g = h.g; m.wear = h.wear;
      if (this.sim && m.run) { if (m.left) { m.left = false; this.sim.back(m.id); } this.sim.setAuto(m.id, m.auto); } else m.cls = h.cls;
    } else {
      if (this.ms.length >= MAX_PLAYERS) return this.kick(conn, 'full');
      // เลขของคนที่เพิ่งออกกลางด่านยังถูกใช้อยู่ในด่าน ห้ามใช้ซ้ำจนจบรอบ
      const used = new Set([...this.ms.map((x) => x.id), ...(this.sim?.snapshot().ps.map((p) => p.id) ?? [])]);
      let id = 1; while (used.has(id)) id++;
      m = { id, key: h.key, conn, name: h.name, cls: h.cls, g: h.g, wear: h.wear, ready: false, seq: ++this.seq, offAt: 0, run: false, auto: false, left: false, chatAt: 0 };
      this.ms.push(m);
    }
    this.conns.get(conn)!.m = m;
    if (!this.ms.some((x) => x.id === this.host)) this.host = m.id;
    this.tell();
    if (this.sim) this.o.send(conn, { t: 's', s: this.sim.snapshot(), ev: [] });
  }

  private runTier = 1;
  private start(m: M) {
    if (this.sim || m.id !== this.host) return;
    const team = this.online();
    if (team.some((x) => x.id !== this.host && !x.ready)) return;
    for (const x of this.ms) { x.run = !!x.conn; x.left = false; x.auto = false; x.ready = false; }
    this.runTier = this.tier;
    this.sim = new Sim({ players: team.map((x) => ({ id: x.id, cls: x.cls, grow: x.g })), tier: this.runTier, stage: this.stage, seed: this.o.seed?.() ?? Math.floor(Math.random() * 2 ** 31) });
    this.last = this.o.now(); this.acc = 0;
    this.tell(); this.all({ t: 'start' });
  }

  tick() {
    const now = this.o.now();
    this.sweep();
    if (this.conns.size && now - this.activeAt > IDLE_AFTER) { for (const c of [...this.conns.keys()]) this.kick(c, 'idle'); return; }
    if (!this.sim || !this.online().length) return;
    this.acc = Math.min(300, this.acc + now - this.last); this.last = now;
    let n = 0;
    while (this.acc >= TICK - 5 && !this.sim.result) { this.sim.step(TICK / 1000); this.acc -= TICK; n++; }
    if (!n) return;
    const sim = this.sim;
    this.all({ t: 's', s: sim.snapshot(), ev: sim.drain() });
    if (sim.result) {
      this.all({ t: 'end', win: sim.result === 'win', tier: this.runTier, time: Math.round(sim.t), stats: sim.stats() });
      this.sim = null;
      for (const m of this.ms) { m.run = false; m.left = false; m.ready = false; }
      this.sweep(); this.tell();
    }
  }

  private sweep() {
    if (this.pausedAt && this.sim) return;
    const now = this.o.now(); let changed = false;
    for (const m of [...this.ms]) {
      if (m.conn || now - m.offAt < GONE_AFTER || m.left) continue;
      changed = true;
      if (this.sim && m.run) { m.left = true; this.sim.leave(m.id); this.passHost(m); } else this.remove(m);
    }
    // จบรอบแล้ว คนที่หายไปเกินเวลาไม่ต้องเก็บที่ไว้
    if (!this.sim) for (const m of this.ms.filter((x) => x.left)) { this.remove(m); changed = true; }
    if (changed) this.tell();
  }
  private passHost(m: M) {
    if (this.host !== m.id) return;
    const next = this.ms.filter((x) => x !== m && x.conn).sort((a, b) => a.seq - b.seq)[0];
    if (next) this.host = next.id;
  }
  private remove(m: M) {
    this.ms = this.ms.filter((x) => x !== m);
    this.sim?.leave(m.id);
    this.passHost(m);
  }
  private kick(conn: string, why: CloseWhy) {
    const m = this.conns.get(conn)?.m;
    this.o.send(conn, { t: 'close', why });
    this.conns.delete(conn);
    if (m && m.conn === conn) { m.conn = null; m.offAt = this.o.now(); this.sim?.setAuto(m.id, true); if (!this.online().length) this.pausedAt = this.o.now(); }
    this.o.close(conn, why);
  }
  private all(msg: ServerMsg) { for (const m of this.ms) if (m.conn) this.o.send(m.conn, msg); }
  private tell() {
    const members = this.ms.map((m) => ({ id: m.id, name: m.name, cls: m.cls, lv: m.g.lv, wear: m.wear, ready: m.ready, on: !!m.conn, run: m.run }));
    for (const m of this.ms) if (m.conn) this.o.send(m.conn, { t: 'room', you: m.id, host: this.host, phase: this.sim ? 'run' : 'lobby', tier: this.sim ? this.runTier : this.tier, stage: this.stage, members });
  }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return { sim: this.sim, ms: this.ms }; }
}
