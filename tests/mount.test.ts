import { describe, expect, it } from 'vitest';
import { SPEED } from '../shared/data';
import { withGear, gearOf, hidden, withHidden } from '../shared/gear';
import { ALL_ORBS, HEAD_START, MOUNTS, ORB, ORBS, RIDE, RIDE_END, RIDE_FEAR } from '../shared/mount';
import { NEW_SAVE, cleanSave, decodeSave, encodeSave, type Save } from '../shared/progress';
import { WEAR_MAX, buy, cleanWear, colorOf, equip, honest, mountOf, outfitOf, withColor, withMount, withOutfit } from '../shared/shop';
import { Sim } from '../shared/sim';
import { ARENA, LEAD, START_Z, clampWalk, pathHalf, pathX } from '../shared/world';

const make = (n = 1, stage = 1) => new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage, seed: 4 });
const S = (o: Partial<Save> = {}): Save => ({ ...NEW_SAVE, ...o });
/** วิ่งไปทางลานบอสด้วยความเร็วนี้ */
const go = (s: Sim, sec: number, v: number, id = 1) => { const p = s.debug.ps[id - 1]; for (let i = 0; i < Math.round(sec * 10); i++) { const z = p.z - v * 0.1; s.move(id, pathX(z), z, Math.PI); s.step(0.1); } return p; };

describe('ขึ้นและลงจากสัตว์', () => {
  it('ทุกคนเริ่มบนหลังสัตว์ที่ปากทางควบ ยกเว้นด่านที่เริ่มหน้าลานบอส', () => {
    for (const stage of [1, 2, 4, 5]) for (const p of make(4, stage).snapshot().ps) { expect(p.ride).toBe(1); expect(p.z).toBeGreaterThan(LEAD); expect(p.z).toBeLessThan(START_Z); const c = clampWalk(p.x, p.z); expect(Math.hypot(c[0] - p.x, c[1] - p.z)).toBeLessThan(0.02); }
    const s = make(4, 3).snapshot(); expect(s.orb).toBe(0); for (const p of s.ps) { expect(p.ride).toBe(0); expect(p.z).toBeLessThan(ARENA.z + 30); }
  });
  it('ควบเร็วกว่าเดิน ถึงเขตศัตรูแล้วลงเอง และไม่โดนดึงกลับ', () => {
    const s = make(), p = go(s, 3, RIDE); expect(p.fix).toBe(0); expect(p.ride).toBe(true); expect(p.z).toBeLessThan(LEAD + 2 - RIDE * 2.8);
    let n = 0; while (p.ride && n++ < 100) go(s, 0.1, RIDE); expect(p.z).toBeLessThanOrEqual(RIDE_END); go(s, 0.3, RIDE); expect(p.fix).toBe(0);
    s.debug.es.length = 0; const z = p.z; p.budget = 0; go(s, 0.8, 0); p.budget = 0; go(s, 1, RIDE); expect(z - p.z).toBeLessThan(SPEED * 1.4);
  });
  it('ใช้ทักษะหรือโดนตีแล้วลง ขึ้นใหม่ได้เมื่อวิ่งต่อครบเวลา', () => {
    const s = make(), p = s.debug.ps[0]; s.act(1, 'dodge', 0); expect(p.ride).toBe(false); go(s, 0.8, SPEED); expect(p.ride).toBe(false); go(s, 0.6, SPEED); expect(p.ride).toBe(true);
    s.debug.hurt(p, 10); expect(p.ride).toBe(false); for (let i = 0; i < 30; i++) s.step(0.1); expect(p.ride).toBe(false); // ยืนเฉยๆ ไม่ขึ้นเอง
  });
  it('ศัตรูใกล้แล้วไม่ได้ขี่ และผ่านระลอกแรกแล้วไม่ขึ้นอีก', () => {
    const s = make(), p = s.debug.ps[0]; s.debug.spawn('leaf', p.x, p.z - RIDE_FEAR + 1); s.step(0.1); expect(p.ride).toBe(false);
    const t = make(), q = t.debug.ps[0]; t.debug.setCleared(1); go(t, 3, SPEED); expect(q.ride).toBe(false);
  });
  it('กดเวียนลงขึ้นเพื่อโกงความเร็วไม่ได้', () => {
    const s = make(), p = s.debug.ps[0]; p.z = 40; s.debug.setCleared(1); go(s, 2, 0); p.budget = 0; const z = p.z; for (let i = 0; i < 30; i++) { s.act(1, 'atk', Math.PI); go(s, 0.1, RIDE * 2); } expect(z - p.z).toBeLessThan(SPEED * 1.15 * 3 + 1);
  });
});
describe('ดวงปราณ', () => {
  it('อยู่ในทางเดินทุกดวง คนเดียวควบเก็บได้ครบ และทั้งทีมได้ปราณ', () => {
    for (const o of ORBS) { expect(Math.abs(o.x - pathX(o.z))).toBeLessThan(pathHalf(o.z) - 1); expect(o.z).toBeGreaterThan(RIDE_END); }
    const s = make(2); expect(s.snapshot().orb).toBe(ALL_ORBS); s.setAuto(1, true); for (let i = 0; i < 90 && s.debug.ps[0].ride; i++) s.step(0.1);
    expect(s.snapshot().orb).toBe(0); expect(s.debug.ps.map((p) => p.qi)).toEqual([ORBS.length * ORB.qi, ORBS.length * ORB.qi]);
  });
  it('เก็บครบแล้วร่างเซียนยังไม่เต็ม ต้องสู้ต่อ', () => expect(ORBS.length * ORB.qi).toBeLessThan(80));
  it('เวลาที่จดสถิติไม่รวมช่วงควบ', () => { const s = make(); for (let i = 0; i < 100; i++) s.step(0.1); expect(s.clock).toBeCloseTo(10 - HEAD_START); const d = make(1, 3); d.step(0.1); expect(d.clock).toBeCloseTo(0.1); });
});
describe('ซื้อและเลือกสัตว์', () => {
  it('ตัวแรกฟรี ที่เหลือซื้อด้วยหยกครั้งเดียว และไม่กระทบชุดกับอุปกรณ์', () => {
    expect(MOUNTS[0].cost).toBe(0); let s = S({ jade: 5000, own: 2047, wear: withHidden(withGear(withColor(withOutfit(0, 'qin', 2), 3), 2, 4), true) }); const w = s.wear;
    for (const n of [1, 2, 3]) { expect(equip(s, { k: 'mount', n })).toBeNull(); const j = s.jade; s = buy(s, { k: 'mount', n })!; expect(j - s.jade).toBe(MOUNTS[n].cost); expect(mountOf(s.wear)).toBe(n); expect([outfitOf(s.wear, 'qin'), colorOf(s.wear), gearOf(s.wear, 2), hidden(s.wear)]).toEqual([2, 3, 4, true]); expect(buy(s, { k: 'mount', n })).toBeNull(); }
    expect(equip(s, { k: 'mount', n: 0 })!.wear).toBe(w); expect(withHidden(s.wear, false)).toBe(withMount(withHidden(w, false), 3));
  });
  it('ตัวที่ยังไม่ซื้อถูกถอด เซฟและรหัสเซฟจำได้', () => {
    expect(mountOf(honest(0, withMount(0, 2)))).toBe(0); const s = cleanSave(buy(S({ jade: 2000 }), { k: 'mount', n: 3 })!); expect(mountOf(s.wear)).toBe(3); expect(decodeSave(encodeSave(s))).toEqual(s);
    expect(cleanWear(WEAR_MAX)).toBe(WEAR_MAX); expect(cleanWear(WEAR_MAX + 1)).toBe(0);
  });
});
