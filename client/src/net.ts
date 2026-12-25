import type { ClassId } from '../../shared/data';
import { VERSION, type ClientMsg, type CloseWhy, type ServerMsg } from '../../shared/protocol';
import type { Grow } from '../../shared/progress';
import { RoomCore, TICK } from '../../shared/room';
import { ARENA } from '../../shared/world';

export type EndWhy = CloseWhy | 'net' | 'quota' | 'busy' | 'left';
export interface Handlers { msg(m: ServerMsg): void; /** away = หัวหน้าห้องสลับไปแอปอื่น เกมหยุดรอ */ state(s: 'on' | 'retry' | 'away'): void; end(why: EndWhy): void }
export interface Link { send(m: ClientMsg): void; close(): void; code: string | null }
export interface Me { key: string; name: string; cls: ClassId; g: Grow; wear: number; title: number }
/** จำค่าล่าสุดไว้ใช้ตอนต่อใหม่ */
export function note(me: Me, m: ClientMsg) { if (m.t === 'cls') me.cls = m.cls; if (m.t === 'grow') me.g = m.g; if (m.t === 'wear') me.wear = m.n; if (m.t === 'title') me.title = m.n; }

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

/** ห้องในเครื่อง ใช้กติกาชุดเดียวกับเซิร์ฟเวอร์ทุกอย่าง */
export class LocalLink implements Link {
  code = null; private core: RoomCore; private timer = 0; private done = false;
  constructor(me: Me, bots: number, h: Handlers) {
    this.core = new RoomCore({ now: () => performance.now(), send: (_c, m) => queueMicrotask(() => { if (this.done) return; if (m.t === 'close') { this.stop(); h.end(m.why); } else h.msg(m); }), close: () => {} });
    this.core.open('me'); this.core.message('me', JSON.stringify({ t: 'hi', v: VERSION, ...me })); this.send({ t: 'bots', n: bots });
    h.state('on'); this.timer = window.setInterval(() => { if (!document.hidden) this.core.tick(); }, TICK / 2);
  }
  send(m: ClientMsg) { this.core.message('me', JSON.stringify(m)); }
  private stop() { this.done = true; clearInterval(this.timer); }
  close() { this.stop(); }
  /** ใช้ตอนทดสอบ: ข้ามไปหน้าบอส */
  skipToBoss() { const s = this.core.debug.sim; if (!s) return; s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + (i - 1) * 2; p.z = ARENA.z + 14; p.fix++; }); }
  get sim() { return this.core.debug.sim; }
}
