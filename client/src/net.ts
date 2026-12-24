import { CLASS_IDS, REVIVE_RANGE, SPEED, type ClassId } from '../../shared/data';
import { VERSION, type ClientMsg, type CloseWhy, type ServerMsg } from '../../shared/protocol';
import type { Grow } from '../../shared/progress';
import { RoomCore, TICK } from '../../shared/room';
import { inside, type Shape, type Snap } from '../../shared/sim';
import { ARENA } from '../../shared/world';

export type EndWhy = CloseWhy | 'net' | 'quota' | 'busy' | 'left';
export interface Handlers { msg(m: ServerMsg): void; state(s: 'on' | 'retry'): void; end(why: EndWhy): void }
export interface Link { send(m: ClientMsg): void; close(): void; code: string | null }
export interface Me { key: string; name: string; cls: ClassId; g: Grow; wear: number }
/** จำค่าล่าสุดไว้ใช้ตอนต่อใหม่ */
export function note(me: Me, m: ClientMsg) { if (m.t === 'cls') me.cls = m.cls; if (m.t === 'grow') me.g = m.g; if (m.t === 'wear') me.wear = m.n; }

export async function createRoom(): Promise<string> {
  let r: Response;
  try { r = await fetch('/api/rooms', { method: 'POST', signal: AbortSignal.timeout(12000) }); } catch { throw 'net' as EndWhy; }
  if (r.status === 429) throw 'busy' as EndWhy;
  const j = (await r.json().catch(() => ({}))) as { code?: string; why?: string };
  if (r.ok && j.code) return j.code;
  throw (j.why === 'quota' ? 'quota' : 'net') as EndWhy;
}

/** ห้องออนไลน์ ต่อใหม่เองเมื่อเน็ตหลุดหรือสลับแอป */
export class WsLink implements Link {
  private ws: WebSocket | null = null; private done = false; private tries = 0; private lost = 0; private timer = 0; private ever = false; private hiddenAt = 0; private lastMsg = 0; private inRun = false; private beat: number;
  constructor(public code: string, private me: Me, private h: Handlers) {
    this.dial(); document.addEventListener('visibilitychange', this.vis); addEventListener('online', this.now); addEventListener('offline', this.cut);
    this.beat = window.setInterval(() => {
      if (this.ws?.readyState !== 1) return;
      if (this.inRun && !document.hidden && performance.now() - this.lastMsg > 4000) return this.redial();
      this.send({ t: 'ping' });
    }, 2500);
  }
  private vis = () => { if (document.hidden) { this.hiddenAt = Date.now(); return; } if (this.ws?.readyState !== 1 || Date.now() - this.hiddenAt > 20000) this.redial(); this.lastMsg = performance.now(); };
  private now = () => { if (this.ws?.readyState !== 1) this.redial(); };
  private cut = () => { if (this.ws?.readyState === 1) this.redial(); };
  private redial() { if (this.done) return; const w = this.ws; this.ws = null; if (w) { w.onclose = w.onmessage = w.onerror = null; w.close(); } if (!this.lost) this.lost = Date.now(); this.h.state('retry'); clearTimeout(this.timer); this.dial(); }
  private dial() {
    if (this.done) return; const w = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${this.code}/ws`); this.ws = w;
    const slow = setTimeout(() => { if (w.readyState === 0) w.close(); }, 9000);
    w.onopen = () => { clearTimeout(slow); w.send(JSON.stringify({ t: 'hi', v: VERSION, ...this.me })); this.lastMsg = performance.now(); };
    w.onmessage = (e) => {
      if (w !== this.ws) return; let m: ServerMsg; try { m = JSON.parse(e.data as string); } catch { return; } this.lastMsg = performance.now();
      if (m.t === 'close') { this.finish(m.why); return; }
      if (m.t === 'room') { this.ever = true; this.tries = 0; this.lost = 0; this.inRun = m.phase === 'run'; this.h.state('on'); }
      this.h.msg(m);
    };
    w.onclose = () => {
      clearTimeout(slow); if (this.done || w !== this.ws) return; this.ws = null; if (!this.lost) this.lost = Date.now(); this.tries++;
      if ((!this.ever && this.tries >= 4) || Date.now() - this.lost > 5 * 60000) return this.finish('net');
      this.h.state('retry'); this.timer = window.setTimeout(() => this.dial(), Math.min(5000, 400 * 2 ** (this.tries - 1)) * (0.8 + Math.random() * 0.4));
    };
  }
  private finish(why: EndWhy) { if (this.done) return; this.stop(); this.h.end(why); }
  private stop() { this.done = true; clearTimeout(this.timer); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.vis); removeEventListener('online', this.now); removeEventListener('offline', this.cut); this.ws?.close(); this.ws = null; }
  send(m: ClientMsg) { note(this.me, m); if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.send({ t: 'bye' }); this.stop(); }
}

/** เพื่อน AI ในโหมดฝึก: ตีเอง หลบวงแดงเป็นส่วนใหญ่ และวิ่งไปชุบคนล้ม */
export class Pal {
  id = 0; private warns: { s: Shape; at: number; dodge: boolean }[] = []; private busy = false; private x = 0; private z = 0;
  constructor(private say: (m: ClientMsg) => void, /** เดินตามผู้เล่นคนนี้เมื่อยังไม่มีศัตรูใกล้ๆ จะได้ไม่วิ่งไปตีหมดก่อน */ private follow = 0) {}
  on(m: ServerMsg) {
    if (m.t === 'room') { this.id = m.you; return; } if (m.t === 'start') { this.say({ t: 'auto', on: true }); this.warns = []; this.busy = false; return; }
    if (m.t !== 's') return; const t = m.s.t, me = m.s.ps.find((p) => p.id === this.id); if (!me) return;
    for (const e of m.ev) { if (e.e === 'warn') this.warns.push({ s: e.shape, at: t + e.dur, dodge: Math.random() < 0.72 }); if (e.e === 'end') this.busy = false; }
    this.warns = this.warns.filter((w) => w.at > t - 0.1); if (me.st !== 'ok') return;
    if (!this.busy) { this.x = me.x; this.z = me.z; }
    for (const w of this.warns) if (w.dodge && w.at - t < 0.38 && w.at - t > 0.02 && me.cd.dodge <= 0.05 && inside(w.s, me.x, me.z, 0.3)) { w.dodge = false; const r = w.s.s === 'line' || w.s.s === 'fan' ? w.s.rot + (Math.random() < 0.5 ? 1.5 : -1.5) : w.s.s === 'ring' ? Math.atan2(w.s.x - me.x, w.s.z - me.z) : Math.atan2(me.x - w.s.x, me.z - w.s.z); this.say({ t: 'act', k: 'dodge', r }); return; }
    this.rescue(m.s, me.x, me.z);
  }
  private rescue(s: Snap, x: number, z: number) {
    const d = s.ps.filter((p) => p.st === 'down' && !s.ps.some((o) => o.helping && o.id !== this.id && Math.hypot(o.x - p.x, o.z - p.z) < REVIVE_RANGE)).map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d)[0];
    const lead = s.ps.find((p) => p.id === this.follow && p.st === 'ok');
    if (!d && lead && !s.es.some((e) => e.k === 'boss' || Math.hypot(e.x - lead.x, e.z - lead.z) < 15)) {
      if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
      const side = this.id % 2 ? 1.8 : -1.8, dx = lead.x + side - x, dz = lead.z + 1.2 - z, far = Math.hypot(dx, dz); if (far > 1.2) { const k = Math.min(far, SPEED * 0.1), r = Math.atan2(dx, dz); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return;
    }
    if (!d || this.warns.some((w) => inside(w.s, x, z, 0.4))) { if (this.busy) { this.busy = false; this.say({ t: 'help', on: false }); this.say({ t: 'auto', on: true }); } return; }
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    if (d.d < REVIVE_RANGE - 0.8) { if (!s.ps.find((p) => p.id === this.id)!.helping) this.say({ t: 'help', on: true }); return; }
    const k = Math.min(d.d - 1.4, SPEED * 0.1), r = Math.atan2(d.p.x - x, d.p.z - z); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r });
  }
}
/** ห้องในเครื่อง ใช้กติกาชุดเดียวกับเซิร์ฟเวอร์ทุกอย่าง */
export class LocalLink implements Link {
  code = null; private core: RoomCore; private timer = 0; private pals = new Map<string, Pal>(); private done = false;
  constructor(me: Me, pals: number, h: Handlers) {
    this.core = new RoomCore({ now: () => performance.now(), send: (c, m) => queueMicrotask(() => { if (this.done) return; if (c === 'me') { if (m.t === 'close') { this.stop(); h.end(m.why); } else h.msg(m); } else this.pals.get(c)?.on(m); }), close: () => {} });
    const join = (c: string, key: string, name: string, cls: ClassId, wear = 0) => { this.core.open(c); this.core.message(c, JSON.stringify({ t: 'hi', v: VERSION, key, name, cls, g: me.g, wear })); };
    join('me', me.key, me.name, me.cls, me.wear); const names = { sword: 'หลิงเซวีย', bow: 'ไป๋ลู่', fan: 'อวิ๋นซี' };
    CLASS_IDS.filter((c) => c !== me.cls).sort((a) => (a === 'fan' ? -1 : 1)).slice(0, pals).forEach((c, i) => { const id = 'p' + i; this.pals.set(id, new Pal((m) => this.core.message(id, JSON.stringify(m)), 1)); join(id, String(i + 1).repeat(32), `${names[c]} (AI)`, c); this.core.message(id, '{"t":"ready","on":true}'); });
    h.state('on'); this.timer = window.setInterval(() => { if (!document.hidden) this.core.tick(); }, TICK / 2);
  }
  // เพื่อน AI เก่งเท่าผู้เล่นเสมอ
  send(m: ClientMsg) { if (m.t === 'grow') for (const id of this.pals.keys()) this.core.message(id, JSON.stringify(m)); if (m.t === 'start') for (const id of this.pals.keys()) this.core.message(id, '{"t":"ready","on":true}'); this.core.message('me', JSON.stringify(m)); }
  private stop() { this.done = true; clearInterval(this.timer); }
  close() { this.stop(); }
  /** ใช้ตอนทดสอบ: ข้ามไปหน้าบอส */
  skipToBoss() { const s = this.core.debug.sim; if (!s) return; s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + (i - 1) * 2; p.z = ARENA.z + 14; p.fix++; }); }
  get sim() { return this.core.debug.sim; }
}
