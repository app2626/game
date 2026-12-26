import { CLASS_IDS, MAX_PARTY, type ClassId } from './data';
import { Pal } from './pal';
import { VERSION, parseClientMsg, type ClientMsg, type CloseWhy, type Member, type ServerMsg } from './protocol';
import { tierMax, type Grow } from './progress';
import { MOUNTS } from './mount';
import { withMount } from './shop';
import { CUP, Race, cupRoute, cupSort, type Cup } from './race';
import { Duel, fillOf, sidesOf, wits, type Side } from './duel';
import { Sim } from './sim';

export const TICK = 100;
export const GONE_AFTER = 60_000;
export const IDLE_AFTER = 15 * 60_000;
export const MAX_PLAYERS = MAX_PARTY;

interface M {
  id: number; key: string; conn: string | null; name: string; cls: ClassId; g: Grow; wear: number; title: number; ready: boolean; seq: number;
  offAt: number; run: boolean; auto: boolean; left: boolean; chatAt: number;
}
interface Bot { id: number; cls: ClassId; pal: Pal }
const BOT_NAME: Record<ClassId, string> = { sword: 'หลิงเซวีย (AI)', bow: 'ไป๋ลู่ (AI)', fan: 'อวิ๋นซี (AI)', qin: 'โม่อิน (AI)', spear: 'ลี่หยา (AI)', brush: 'เหวินฮว่า (AI)' };
/** สายที่เลือกก่อน พิณ ทวน กับพู่กันผลัดกันมาทีละรอบ จะได้เจอเพื่อนครบทุกสาย */
const BOT_ORDER: ClassId[][] = [['fan', 'sword', 'bow', 'qin', 'spear', 'brush'], ['fan', 'sword', 'bow', 'spear', 'brush', 'qin'], ['fan', 'sword', 'bow', 'brush', 'qin', 'spear']];
interface Out { send(conn: string, m: ServerMsg): void; close(conn: string, why: CloseWhy): void; now(): number; seed?: () => number }

/** ห้องปาร์ตี้หนึ่งห้อง ใช้เหมือนกันทั้งบนเซิร์ฟเวอร์และโหมดฝึกในเครื่อง */
export class RoomCore {
  private ms: M[] = [];
  private host = 0;
  private want = 1;
  private stage = 1;
  private mod = 0;
  private race = false;
  private cup = false;
  private duel = false; private pair = 0;
  /** ใครอยู่ข้างไหนในนัดที่กำลังสู้ */
  private sides = new Map<number, Side>();
  /** ถ้วยที่กำลังแข่งหรือเพิ่งจบ คะแนนผูกกับคน ไม่ใช่เลขที่นั่ง หลุดแล้วกลับมาจึงยังอยู่ */
  private tour: { n: number; route: number[]; pts: Map<string, number[]> } | null = null;
  /** เวลาที่สนามต่อไปของถ้วยจะเริ่มเอง 0 = ไม่ได้พักอยู่ */
  private nextAt = 0;
  /** จำนวนเพื่อน AI ที่หัวห้องขอ และตัวที่อยู่จริง คนจริงได้ที่ก่อนเสมอ */
  private wantBots = 0;
  private bots: Bot[] = []; private played = 0;
  private sim: Sim | Race | Duel | null = null;
  private seq = 0;
  private conns = new Map<string, { m: M | null; tokens: number; at: number; junk: number }>();
  private last = 0;
  private acc = 0;
  private pausedAt = 0;
  private activeAt: number;

  constructor(private o: Out) { this.activeAt = o.now(); }

  /** ต้องเรียก tick ต่อไปไหม ถ้าไม่ เซิร์ฟเวอร์หยุดนาฬิกาได้ */
  get busy() { return this.online().length > 0 && (!!this.sim || !!this.nextAt || this.ms.some((m) => !m.conn)); }
  get empty() { return this.conns.size === 0; }
  /** ระดับที่หัวห้องเลือก ไม่เกินที่หัวห้องคนปัจจุบันปลดล็อก */
  private get tier() { return Math.min(this.want, tierMax(this.ms.find((m) => m.id === this.host)?.g.lv ?? 1)); }
  private get idle() { return !this.sim && !this.nextAt; }
  private get track() { return this.tour && this.tour.n < CUP.rounds ? this.tour.route[this.tour.n] : this.stage; }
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
      case 'title': if (msg.n !== m.title) { m.title = msg.n; this.tell(); } break;
      case 'tier': if (this.idle && m.id === this.host && msg.n !== this.want) { this.want = msg.n; this.tell(); } break;
      case 'stage': if (this.idle && m.id === this.host && msg.n !== this.stage) { this.stage = msg.n; this.tour = null; this.tell(); } break;
      case 'mod': if (this.idle && m.id === this.host && msg.n !== this.mod) { this.mod = msg.n; this.tell(); } break;
      case 'race': if (this.idle && m.id === this.host && msg.on !== this.race) { this.race = msg.on; if (msg.on) this.duel = false; this.tour = null; this.tell(); } break;
      case 'cup': if (this.idle && m.id === this.host && msg.on !== this.cup) { this.cup = msg.on; this.tour = null; this.tell(); } break;
      case 'duel': if (this.idle && m.id === this.host && msg.on !== this.duel) { this.duel = msg.on; if (msg.on) this.race = false; this.tour = null; this.tell(); } break;
      case 'pair': if (this.idle && m.id === this.host && msg.n !== this.pair) { this.pair = msg.n; this.tell(); } break;
      case 'bots': if (this.idle && m.id === this.host && msg.n !== this.wantBots) { this.wantBots = msg.n; this.tell(); } break;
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

  private join(conn: string, h: { v: number; key: string; name: string; cls: ClassId; g: Grow; wear: number; title: number }) {
    if (h.v !== VERSION) return this.kick(conn, 'version');
    const now = this.o.now();
    if (this.pausedAt) { // ไม่มีใครอยู่เลยช่วงหนึ่ง เวลาหยุดเดิน
      if (this.sim) for (const m of this.ms) m.offAt += now - this.pausedAt;
      if (this.nextAt) this.nextAt = Math.max(this.nextAt, now + 5000);
      this.pausedAt = 0; this.last = now; this.acc = 0;
    }
    this.sweep();
    let m = this.ms.find((x) => x.key === h.key);
    if (m) {
      if (m.conn) { const old = m.conn; m.conn = null; this.kick(old, 'replaced'); }
      m.conn = conn; m.name = h.name; m.g = h.g; m.wear = h.wear; m.title = h.title;
      if (this.sim && m.run) { if (m.left) { m.left = false; this.sim.back(m.id); } this.sim.setAuto(m.id, m.auto); } else m.cls = h.cls;
    } else {
      if (this.ms.length >= MAX_PLAYERS) return this.kick(conn, 'full');
      // เลขของคนที่เพิ่งออกกลางด่านยังถูกใช้อยู่ในด่าน ห้ามใช้ซ้ำจนจบรอบ
      const used = new Set([...this.ms.map((x) => x.id), ...(this.sim?.snapshot().ps.map((p) => p.id) ?? []), ...(this.nextAt ? this.bots.map((b) => b.id) : [])]);
      let id = 1; while (used.has(id)) id++;
      m = { id, key: h.key, conn, name: h.name, cls: h.cls, g: h.g, wear: h.wear, title: h.title, ready: false, seq: ++this.seq, offAt: 0, run: false, auto: false, left: false, chatAt: 0 };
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
    if (this.nextAt) return this.launch(); // หัวหน้าห้องกดข้ามเวลาพักของถ้วย
    if (this.online().some((x) => x.id !== this.host && !x.ready)) return;
    this.tour = this.race && this.cup ? { n: 0, route: cupRoute(this.stage), pts: new Map() } : null; this.launch();
  }
  private launch() {
    const m = this.ms.find((x) => x.id === this.host) ?? this.ms[0], tour = this.tour; this.nextAt = 0;
    // คนที่แข่งถ้วยอยู่แล้วเน็ตหลุดพอดีตอนออกตัว ยังได้ลงสนาม สัตว์วิ่งให้จนกว่าจะกลับมา
    for (const x of this.ms) { x.run = !!x.conn || !!tour?.pts.has(x.key); x.left = false; x.auto = false; x.ready = false; }
    const team = this.ms.filter((x) => x.run);
    this.runTier = this.tier; if (!tour?.n) this.seat(team.length); const g = m.g; // เพื่อน AI ได้เลเวลและพลังอุปกรณ์เท่าหัวหน้า ศัตรูแกร่งขึ้นตามจำนวนคน ถ้าเพื่อน AI อ่อนกว่าจะกลายเป็นตัวถ่วง
    const seed = this.o.seed?.() ?? Math.floor(Math.random() * 2 ** 31);
    const all = [...team.map((x) => ({ id: x.id, cls: x.cls, bot: false })), ...this.bots.map((b) => ({ id: b.id, cls: b.cls, bot: true }))], side = sidesOf(all.length, this.pair); this.sides = new Map(all.map((x, i) => [x.id, side[i]]));
    this.sim = this.duel ? new Duel({ players: all.map((x, i) => ({ ...x, side: side[i] })), seed, skill: wits(m.g.lv) }) : this.race ? new Race({ players: [...team.map((x) => ({ id: x.id, cls: x.cls })), ...this.bots.map((b) => ({ id: b.id, cls: b.cls, bot: true }))], seed }) : new Sim({ players: [...team.map((x) => ({ id: x.id, cls: x.cls, grow: x.g })), ...this.bots.map((b) => ({ id: b.id, cls: b.cls, grow: g }))], tier: this.runTier, stage: this.stage, mod: this.mod, seed });
    for (const x of team) if (!x.conn) this.sim.setAuto(x.id, true);
    this.last = this.o.now(); this.acc = 0;
    this.tell(); this.all({ t: 'start' }); for (const b of this.bots) b.pal.on({ t: 'start' });
  }

  tick() {
    const now = this.o.now();
    this.sweep();
    if (this.conns.size && now - this.activeAt > IDLE_AFTER) { for (const c of [...this.conns.keys()]) this.kick(c, 'idle'); return; }
    if (this.nextAt && now >= this.nextAt && this.online().length) this.launch();
    if (!this.sim || !this.online().length) return;
    this.acc = Math.min(300, this.acc + now - this.last); this.last = now;
    let n = 0;
    while (this.acc >= TICK - 5 && !this.sim.result) { this.sim.step(TICK / 1000); this.acc -= TICK; n++; }
    if (!n) return;
    const sim = this.sim;
    const s: ServerMsg = { t: 's', s: sim.snapshot(), ev: sim.drain() }; this.all(s);
    if (sim instanceof Sim && !sim.result) for (const b of this.bots) { b.pal.follow = this.host; b.pal.on(s); }
    if (sim.result) {
      if (sim instanceof Race && this.tour) this.score(sim); const tour = this.tour && this.view();
      this.all({ t: 'end', win: sim.result === 'win', tier: this.runTier, time: Math.round(sim.clock), stats: sim.stats(), ...(sim instanceof Race && { rank: sim.ranks(), ...(tour && { tour }) }), ...(sim instanceof Duel && { duel: sim.outcome() }) });
      this.sim = null; this.played++;
      for (const m of this.ms) { m.run = false; m.left = false; m.ready = false; }
      this.sweep(); this.tell();
    }
  }

  private score(sim: Race) {
    const t = this.tour!; t.n++;
    sim.ranks().forEach((f, i) => { const k = this.token(f.id); if (!k) return; const a = t.pts.get(k) ?? []; while (a.length < t.n - 1) a.push(0); a.push(f.time ? i + 1 : 0); t.pts.set(k, a); });
    if (t.n < CUP.rounds) this.nextAt = this.o.now() + CUP.rest * 1000;
  }
  private token(id: number) { const b = this.bots.find((x) => x.id === id); return b ? `ai:${b.cls}` : this.ms.find((m) => m.id === id)?.key; }
  /** ตารางคะแนนของคนที่ยังอยู่ในห้อง */
  private view(): Cup {
    const t = this.tour!, rows = [...this.ms, ...this.bots].flatMap(({ id }) => { const p = t.pts.get(this.token(id)!); return p ? [{ id, places: Array.from({ length: t.n }, (_, i) => p[i] ?? 0) }] : []; });
    return { n: t.n, route: t.route, rows: cupSort(rows), next: this.nextAt ? Math.max(1, this.nextAt - this.o.now()) : 0 };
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
  /** จัดที่นั่งเพื่อน AI ใหม่ทุกครั้งที่ห้องรอเปลี่ยน เลือกสายที่ทีมยังขาดก่อน และเก่งเท่าหัวห้อง */
  private seat(humans = this.ms.length) {
    if (this.sim) return; if (this.nextAt) { this.bots = this.bots.slice(0, Math.max(0, MAX_PLAYERS - this.ms.length)); return; } // พักระหว่างถ้วย AI ต้องเป็นตัวเดิม
    const ids = new Set(this.ms.map((m) => m.id)), n = this.duel ? fillOf(humans, this.wantBots) : Math.min(this.wantBots, MAX_PLAYERS - this.ms.length), has = (c: ClassId) => +this.ms.some((m) => m.cls === c);
    this.bots = [...BOT_ORDER[this.played % BOT_ORDER.length]].sort((a, b) => has(a) - has(b)).slice(0, Math.max(0, n)).map((cls) => { let id = 1; while (ids.has(id)) id++; ids.add(id); const pal = new Pal((m) => this.drive(id, m)); pal.id = id; return { id, cls, pal }; });
  }
  private drive(id: number, m: ClientMsg) {
    const s = this.sim; if (!s) return;
    if (m.t === 'mv') s.move(id, m.x, m.z, m.r); else if (m.t === 'act') s.act(id, m.k, m.r); else if (m.t === 'help') s.revive(id, m.on); else if (m.t === 'auto') s.setAuto(id, m.on);
  }
  private all(msg: ServerMsg) { for (const m of this.ms) if (m.conn) this.o.send(m.conn, msg); }
  private tell() {
    this.seat(); const lv = this.ms.find((m) => m.id === this.host)?.g.lv ?? 1;
    const members: Member[] = this.ms.map((m) => ({ id: m.id, name: m.name, cls: m.cls, lv: m.g.lv, wear: m.wear, title: m.title, ready: m.ready, on: !!m.conn, run: m.run }));
    for (const b of this.bots) members.push({ id: b.id, name: BOT_NAME[b.cls], cls: b.cls, lv, wear: withMount(0, CLASS_IDS.indexOf(b.cls) % MOUNTS.length), title: 0, ready: true, on: true, run: !!this.sim, bot: true });
    if (this.duel) { const s = sidesOf(members.length, this.pair); members.forEach((m, i) => { const side = this.sim ? this.sides.get(m.id) : s[i]; if (side !== undefined) m.side = side; }); }
    for (const m of this.ms) if (m.conn) this.o.send(m.conn, { t: 'room', you: m.id, host: this.host, phase: this.sim ? 'run' : 'lobby', tier: this.sim ? this.runTier : this.tier, stage: this.track, mod: this.mod, race: this.race, cup: this.cup, tour: this.tour && this.view(), duel: this.duel, pair: this.pair, members });
  }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return { sim: this.sim as Sim | null, ms: this.ms }; }
}
