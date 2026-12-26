import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EndWhy, Link } from '../client/src/net';
import { Pal } from '../shared/pal';
import { GuestLink, HostLink, newCode, openRooms, pack, unpack, type Channel, type Peer } from '../client/src/peer';
import type { ClassId } from '../shared/data';
import type { ServerMsg } from '../shared/protocol';
import type { Grow } from '../shared/progress';
import { Sim } from '../shared/sim';

/** จำลองช่องทางของ claude.ai: ส่งเฉพาะสถานะล่าสุด มาช้า และข้ามค่ากลางทางได้ */
class Hub {
  pages: Page[] = []; max = 0; drop = 0.3; seed = 1;
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  page() { const p = new Page(this, `peer${this.pages.length}`); this.pages.push(p); return p; }
}
class Page implements Channel {
  view = new Map<string, Record<string, unknown>>(); subs = new Set<(c: unknown) => void>(); state: Record<string, unknown> = {}; up = true; timer = 0 as unknown as ReturnType<typeof setTimeout> | 0;
  constructor(private hub: Hub, public id: string) {}
  presence(patch: Record<string, unknown>) {
    const next = JSON.parse(JSON.stringify({ ...this.state, ...patch })) as Record<string, unknown>, size = new TextEncoder().encode(JSON.stringify(next)).length; this.hub.max = Math.max(this.hub.max, size);
    if (size > 4096) return Promise.reject(new Error('invalid_argument')); this.state = next;
    if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.send(); }, 33); return Promise.resolve();
  }
  private send() { if (!this.up || this.hub.rnd() < this.hub.drop) { this.timer ||= setTimeout(() => { this.timer = 0; this.send(); }, 33); return; } const s = this.state; for (const p of this.hub.pages) setTimeout(() => { if (this.up && p.up) { p.view.set(this.id, s); p.subs.forEach((f) => f(null)); } }, 60); }
  peers(): readonly Peer[] { return [...this.view].map(([peer, presence]) => ({ peer, presence, sameTab: peer === this.id })); }
  connected() { return this.up; }
  onPeers(f: (c: unknown) => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  leave() { this.up = false; for (const p of this.hub.pages) { p.view.delete(this.id); p.subs.forEach((f) => f(null)); } }
  back() { this.up = true; void this.presence({}); }
}
interface Player { page: Page; link: Link; got: ServerMsg[]; states: string[]; end: EndWhy | null; pal: Pal | null }
let hub: Hub, code: string, grow: Grow;
const key = (n: number) => String(n).repeat(32).slice(0, 32), wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
function enter(n: number, cls: ClassId, bot = false, k = n): Player {
  const page = hub.page();
  const p: Player = { page, got: [], states: [], end: null, pal: null, link: null as unknown as Link }, me = { key: key(k), name: `เพื่อน${n}`, cls, g: grow, wear: 100 + n, title: n };
  const h = { msg: (m: ServerMsg) => { p.got.push(m); p.pal?.on(m); }, state: (s: string) => { p.states.push(s); }, end: (w: EndWhy) => { p.end = w; } };
  p.link = n === 1 ? new HostLink(page, code, me, h, () => Date.now()) : new GuestLink(page, code, me, h, () => Date.now()); if (bot) p.pal = new Pal((m) => p.link.send(m)); return p;
}
const last = <K extends ServerMsg['t']>(p: Player, t: K) => p.got.filter((m): m is Extract<ServerMsg, { t: K }> => m.t === t).at(-1);
beforeEach(() => { vi.useFakeTimers(); grow = { lv: 1, st: 0, w: 0 }; hub = new Hub(); code = newCode(); });
afterEach(() => { vi.useRealTimers(); });

describe('ห้องผ่านหน้าเกมบน claude.ai', () => {
  it('ย่อและขยายภาพสนามได้ค่าเดิม และไม่รับข้อมูลเพี้ยน', () => {
    const s = new Sim({ players: [{ id: 1, cls: 'fan' }, { id: 2, cls: 'bow' }], tier: 1, seed: 3 }); for (const k of ['leaf', 'lantern', 'wolf', 'boss'] as const) s.debug.spawn(k, 1, 2);
    const a = s.snapshot(); expect(a.es.length).toBeGreaterThanOrEqual(4); expect(unpack(JSON.parse(JSON.stringify(pack(a))))).toEqual(a); for (const bad of [null, {}, [1], [1, 2, 3, 4, 5, 1, [[1]], []], [1, 2, 3, 4, 'x', 1, [], []], [1, 2, 3, 4, 5, 5, [], []]]) expect(unpack(bad)).toBeNull();
  });
  it('เห็นห้องของเพื่อน เข้า กดพร้อม และเริ่มได้', async () => {
    const a = enter(1, 'sword'), b = enter(2, 'bow'); await wait(1500);
    expect(openRooms(b.page)).toEqual([{ code, host: 'เพื่อน1', n: 2, run: false }]); expect(openRooms(a.page)).toEqual([]); expect(last(b, 'room')).toMatchObject({ you: 2, host: 1, phase: 'lobby' });
    a.link.send({ t: 'start' }); await wait(500); expect(last(a, 'room')!.phase).toBe('lobby');
    b.link.send({ t: 'cls', cls: 'fan' }); b.link.send({ t: 'ready', on: true }); await wait(800); expect(last(a, 'room')!.members[1]).toMatchObject({ cls: 'fan', ready: true });
    a.link.send({ t: 'start' }); await wait(800); expect(b.got.filter((m) => m.t === 'start')).toHaveLength(1); expect(last(b, 's')!.s.ps).toHaveLength(2);
    b.link.send({ t: 'emote', i: 1 }); await wait(500); expect(a.got.filter((m) => m.t === 'emote')).toEqual([{ t: 'emote', id: 2, i: 1 }]);
  });
  it('คนที่ 9 เข้าไม่ได้ ห้องที่ไม่มีบอกว่าไม่พบ และหัวหน้าออกแล้วห้องปิด', async () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => enter(n, 'sword')); await wait(1500); const nine = enter(9, 'bow'); await wait(2000); expect(nine.end).toBe('full'); expect(last(all[0], 'room')!.members).toHaveLength(8);
    all[3].link.close(); await wait(1000); expect(last(all[0], 'room')!.members).toHaveLength(7); all[0].link.close(); await wait(1000); expect(all[1].end).toBe('left'); expect(all[2].end).toBe('left');
    code = newCode(); const lost = enter(6, 'bow'); await wait(17000); expect(lost.end).toBe('gone');
  });
  it('หัวหน้าห้องเปิดอีกแท็บ เข้าได้เป็นอีกคนโดยไม่หลุดจากห้อง', async () => {
    const a = enter(1, 'sword'), b = enter(2, 'bow', false, 1); await wait(1500); expect(a.end).toBeNull(); expect(last(a, 'room')!.members).toHaveLength(2); expect(last(b, 'room')).toMatchObject({ you: 2, host: 1 });
  });
  it('เน็ตหลุดกลับมาต่อได้ และโหลดหน้าใหม่กลับเข้าตัวเดิม', async () => {
    const a = enter(1, 'sword'), b = enter(2, 'bow'); await wait(1500); b.link.send({ t: 'ready', on: true }); await wait(600); a.link.send({ t: 'start' }); await wait(1500);
    b.page.leave(); await wait(5000); expect(b.states.at(-1)).toBe('retry'); expect(last(a, 'room')!.members[1].on).toBe(false);
    b.page.back(); a.page.back(); await wait(2500); expect(b.states.at(-1)).toBe('on'); expect(last(a, 'room')!.members[1].on).toBe(true); const n = b.got.length; await wait(1000); expect(b.got.length).toBeGreaterThan(n + 4);
    b.page.leave(); await wait(500); const c = enter(2, 'bow'); await wait(1500); expect(last(c, 'room')).toMatchObject({ you: 2, phase: 'run' }); expect(last(c, 's')!.s.ps).toHaveLength(2); expect(last(a, 'room')!.members).toHaveLength(2);
  });
  it('หัวหน้าห้องสลับแอป เกมหยุดรอ เพื่อนรู้ตัว และไม่หลุดจากห้องแม้หน้าเว็บถูกพัก', async () => {
    const a = enter(1, 'sword'), b = enter(2, 'bow'), host = a.link as HostLink; await wait(1500); b.link.send({ t: 'ready', on: true }); await wait(600); a.link.send({ t: 'start' }); await wait(1500);
    host.pause(true); await wait(600); expect(b.states.at(-1)).toBe('away'); const left = last(b, 's')!.s.left; await wait(8000); expect(last(b, 's')!.s.left).toBe(left);
    a.page.up = false; await wait(90_000); expect(b.end).toBeNull(); expect(b.states.at(-1)).toBe('away');
    a.page.back(); host.pause(false); await wait(1500); expect(b.states.at(-1)).toBe('on'); expect(last(a, 'room')!.phase).toBe('run'); expect(last(b, 's')!.s.left).toBeLessThan(left); expect(left - last(b, 's')!.s.left).toBeLessThan(4);
    host.pause(true); await wait(600); a.page.up = false; await wait(200_000); expect(b.end).toBe('left');
  });
  it('สองคนกับ AI สองตัว เพื่อนเห็นครบ ห้องไม่ขึ้นว่าเต็ม และข้อมูลไม่เกินที่ส่งได้', async () => {
    grow = { lv: 12, st: 2, w: 6 }; const a = enter(1, 'sword', true); a.link.send({ t: 'bots', n: 2 }); a.link.send({ t: 'stage', n: 2 }); await wait(500); expect(last(a, 'room')!.members).toHaveLength(3);
    const b = enter(2, 'bow', true); await wait(1500); expect(openRooms(b.page)[0].n).toBe(2); expect(last(b, 'room')!.members.filter((m) => m.bot).map((m) => m.cls)).toEqual(['fan', 'qin']);
    b.link.send({ t: 'ready', on: true }); await wait(500); a.link.send({ t: 'start' }); for (let i = 0; i < 1300 && !last(a, 'end'); i++) await wait(1000); await wait(1500);
    const end = last(a, 'end')!; console.log('2 คน + AI 2', end.win, end.time, 'ใหญ่สุด', hub.max); expect(last(b, 'end')).toEqual(end); expect(end.stats).toHaveLength(4); expect(end.stats.every((x) => x.dealt > 0)).toBe(true); expect(hub.max).toBeLessThanOrEqual(4096); expect(b.states).not.toContain('retry');
  }, 60_000);
  it.each([[1, 1, { lv: 1, st: 0, w: 0 }], [6, 1, { lv: 40, st: 5, w: 10 }], [1, 2, { lv: 8, st: 1, w: 4 }]])('4 คนลุยระดับ %i ด่าน %i จนจบรอบ ทุกคนได้ผลเดียวกัน และข้อมูลไม่เกินที่ส่งได้', async (tier, stage, g) => {
    grow = g; const all = (['sword', 'bow', 'fan', 'bow'] as ClassId[]).map((c, i) => enter(i + 1, c, true)); await wait(1500); for (const p of all.slice(1)) p.link.send({ t: 'ready', on: true }); all[0].link.send({ t: 'tier', n: tier }); all[0].link.send({ t: 'stage', n: stage }); all[0].link.send({ t: 'mod', n: stage === 2 ? 2 : 0 }); await wait(800); expect(last(all[3], 'room')).toMatchObject({ tier, stage, mod: stage === 2 ? 2 : 0 }); expect(last(all[3], 'room')!.members[0].lv).toBe(g.lv); for (const m of last(all[3], 'room')!.members) expect(m.wear).toBe(100 + Number(m.name.at(-1))); all[1].link.send({ t: 'wear', n: 107 }); await wait(500); expect(last(all[2], 'room')!.members.find((m) => m.name === 'เพื่อน2')!.wear).toBe(107); all[1].link.send({ t: 'ready', on: true }); await wait(300); all[0].link.send({ t: 'start' });
    for (let i = 0; i < 1300 && !last(all[0], 'end'); i++) await wait(1000); await wait(1500);
    const end = last(all[0], 'end')!; expect(end.tier).toBe(tier); const count = (p: Player, e: string) => p.got.flatMap((m) => (m.t === 's' ? m.ev : [])).filter((x) => x.e === e).length;
    console.log('จบรอบ', end.win, end.time, 'ใหญ่สุด', hub.max, 'hit', all.map((p) => count(p, 'hit')), 'warn', all.map((p) => count(p, 'warn')), 'ภาพ/วิ', all.map((p) => +(p.got.filter((m) => m.t === 's').length / end.time).toFixed(1)));
    for (const p of all.slice(1)) { expect(last(p, 'end')).toEqual(end); expect(count(p, 'warn')).toBe(count(all[0], 'warn')); expect(count(p, 'kill')).toBe(count(all[0], 'kill')); expect(p.end).toBeNull(); expect(p.states).not.toContain('retry'); }
    expect(hub.max).toBeLessThanOrEqual(4096);
  }, 90_000);
  it.each([7, 5])('8 คนลุยด่าน %i จนจบรอบ ข้อมูลไม่เกินที่ส่งได้ และไม่มีใครหลุด', async (stage) => {
    grow = { lv: 20, st: 3, w: 10 }; const cls: ClassId[] = ['sword', 'bow', 'fan', 'qin', 'spear', 'brush', 'brush', 'fan'], all = cls.map((c, i) => enter(i + 1, c, true)); await wait(1500); for (const p of all.slice(1)) p.link.send({ t: 'ready', on: true }); all[0].link.send({ t: 'tier', n: 4 }); all[0].link.send({ t: 'stage', n: stage }); await wait(900); for (const p of all.slice(1)) p.link.send({ t: 'ready', on: true }); await wait(900); all[0].link.send({ t: 'start' });
    for (let i = 0; i < 1300 && !last(all[0], 'end'); i++) await wait(1000); await wait(1500); const end = last(all[0], 'end')!; expect(end.stats).toHaveLength(8);
    console.log('8 คน ด่าน', stage, end.win, end.time, 'ใหญ่สุด', hub.max, 'ภาพ/วิ', all.map((p) => +(p.got.filter((m) => m.t === 's').length / end.time).toFixed(1))); for (const p of all.slice(1)) { expect(last(p, 'end')).toEqual(end); expect(p.states).not.toContain('retry'); } expect(hub.max).toBeLessThanOrEqual(4096);
  }, 120_000);
});
