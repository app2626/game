import { describe, expect, it } from 'vitest';
import { CLASS_IDS } from '../shared/data';
import { MODS, MOD_BONUS, SKY, cleanMod, modNow, modOf, weekOf } from '../shared/mods';
import { rewardOf } from '../shared/progress';
import { VERSION, parseClientMsg, type ServerMsg } from '../shared/protocol';
import { RoomCore } from '../shared/room';
import { Sim, type Ev } from '../shared/sim';

const g = { lv: 5, st: 1, w: 2 }, make = (mod: number, stage = 3) => new Sim({ players: CLASS_IDS.map((cls, i) => ({ id: i + 1, cls, grow: g })), tier: 1, stage, mod, seed: 7 });
const at = (s: string) => modNow(Date.parse(s));
/** เดินไปหาบอสแล้วปล่อยให้สู้เอง */
const fight = (s: Sim, sec: number) => { const ev: Ev[] = []; for (const p of s.debug.ps) s.setAuto(p.id, true); for (let i = 0; i < sec * 10 && !s.result; i++) { s.step(0.1); ev.push(...s.drain()); } return ev; };
describe('กติกาพิเศษ', () => {
  it('ลำดับห้ามเปลี่ยน เพราะห้องส่งเป็นเลข', () => expect(MODS.map((m) => m.name)).toEqual(['เลือดเดือด', 'สายฟ้าสวรรค์', 'เวทหลั่งไหล', 'ดูดปราณ']));
  it('เปลี่ยนวันจันทร์ 07:00 น. ไทย คงที่ทั้งสัปดาห์ และวนครบทุกแบบ', () => {
    expect(at('2026-12-28T06:59:00+07:00')).toBe(at('2026-12-21T07:00:00+07:00')); expect(weekOf(Date.parse('2026-12-28T07:00:00+07:00'))).toBe(weekOf(Date.parse('2026-12-28T06:59:00+07:00')) + 1);
    expect(new Set([0, 7, 14, 21].map((d) => modNow(Date.UTC(2026, 11, 28 + d)))).size).toBe(MODS.length); for (const t of [0, 1e12, 1.8e12]) expect(modOf(modNow(t))).not.toBeNull();
  });
  it('เลขมั่วเป็นกติกาปกติ', () => { for (const n of [-1, 0, 99, 1.5, '1', null, undefined, NaN]) expect(cleanMod(n)).toBe(0); expect(parseClientMsg('{"t":"mod","n":99}')).toEqual({ t: 'mod', n: 0 }); });
  it('ชนะได้เพิ่ม แพ้ได้เท่าเดิม แก่นไม่เพิ่ม', () => { const a = rewardOf(true, 2, 1), b = rewardOf(true, 2, 1, 1); expect(b).toEqual({ xp: a.xp * MOD_BONUS, jade: a.jade * MOD_BONUS, core: a.core }); expect(rewardOf(false, 2, 1, 1)).toEqual(rewardOf(false, 2, 1)); });
  it('สายฟ้า: เตือนก่อนอย่างน้อย 1.2 วิ มีทุกด่าน และไม่มีในกติกาปกติ', () => {
    expect(SKY.warn).toBeGreaterThanOrEqual(1.2); const sky = (m: number) => fight(make(m), 25).filter((e) => e.e === 'warn' && e.id === 0); expect(sky(2).length).toBeGreaterThan(4); expect(sky(0)).toHaveLength(0);
  });
  it('เวทหลั่งไหล: รอทักษะครึ่งเดียว กลิ้งเท่าเดิม', () => { const cd = (m: number) => { const s = make(m); s.act(1, 's3', 0); s.act(1, 'dodge', 0); const c = s.snapshot().ps[0].cd; return [c.s3, c.dodge]; }; const [a, d] = cd(0), [b, e] = cd(3); expect(b).toBeCloseTo(a / 2, 1); expect(e).toBe(d); });
  it('ดูดปราณ: เลือดไม่ฟื้นเอง แต่ตีแล้วได้คืน', () => {
    const idle = (m: number) => { const s = make(m, 1); s.debug.ps[0].hp = 100; for (let i = 0; i < 150; i++) s.step(0.1); return s.debug.ps[0].hp; }; expect(idle(4)).toBe(100); expect(idle(0)).toBeGreaterThan(100);
    const s = make(4); for (const p of s.debug.ps) p.hp = p.max * 0.5; const ev = fight(s, 6); expect(ev.some((e) => e.e === 'heal' && e.p === 2)).toBe(true);
  });
  it('เลือดเดือด: บอสตัวแรกตายไวกว่าปกติ', () => { const dealt = (m: number) => { const s = make(m); fight(s, 15); return s.stats().reduce((a, p) => a + p.dealt, 0); }; expect(dealt(1)).toBeGreaterThan(dealt(0) * 1.3); });
  it('ห้อง: เฉพาะหัวหน้าตั้งได้ และล็อกระหว่างลุย', () => {
    let now = 0; const out: Record<string, ServerMsg[]> = { a: [], b: [] }, r = new RoomCore({ send: (c, m) => out[c].push(m), close: () => {}, now: () => now, seed: () => 1 });
    const mod = () => (out.a.filter((m) => m.t === 'room').at(-1) as Extract<ServerMsg, { t: 'room' }>).mod, say = (c: string, m: object) => r.message(c, JSON.stringify(m));
    for (const [c, k] of [['a', '1'], ['b', '2']]) { r.open(c); say(c, { t: 'hi', v: VERSION, key: k.repeat(32), name: 'คน' + k, cls: 'bow', g, wear: 0, title: 0 }); }
    expect(mod()).toBe(0); say('b', { t: 'mod', n: 2 }); expect(mod()).toBe(0); say('a', { t: 'mod', n: 2 }); expect(mod()).toBe(2);
    say('b', { t: 'ready', on: true }); say('a', { t: 'start' }); say('a', { t: 'mod', n: 1 }); expect(mod()).toBe(2); now += 100; r.tick(); expect(r.debug.sim).not.toBeNull();
  });
});
