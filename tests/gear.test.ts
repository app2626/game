import { describe, expect, it } from 'vitest';
import { CLASS_IDS } from '../shared/data';
import { BAG_MAX, LIT, lit, oldBag, PIECES, SETS, SLOTS, bagCount, bonusOf, cleanBag, cleanPower, dropOf, fullSet, gearMul, gearOf, hidden, honestGear, pastGear, powerOf, putGear, seen, starOf, take, withGear, withHidden } from '../shared/gear';
import { NEW_SAVE, cleanGrow, cleanSave, decodeSave, encodeSave, growOf, statsOf, type Save } from '../shared/progress';
import { cleanWear, colorOf, mountOf, outfitOf, withMount, withColor, withOutfit } from '../shared/shop';
import { Sim } from '../shared/sim';

const S = (o: Partial<Save> = {}): Save => ({ ...NEW_SAVE, ...o });
const win = (s: Save, ...rounds: [number, number][]) => rounds.reduce((a, [st, t]) => take(a, st, t).save, s);
const farm = (n: number, st: number, t: number) => Array.from({ length: n }, () => [st, t] as [number, number]);

describe('ของรางวัล', () => {
  it('ได้รอบละชิ้นแน่นอน เรียงหมวก เกราะ อาวุธ แล้วครบ', () => {
    const s = win(S(), [1, 1], [1, 1]); expect([0, 1, 2].map((l) => starOf(s.bag, 0, l))).toEqual([1, 1, 0]); expect(take(s, 1, 1).got).toEqual({ set: 0, slot: 2, star: 1, was: 0 });
    const full = win(s, [1, 1]); expect(dropOf(full.bag, 1, 1)).toBeNull(); expect(take(full, 1, 1).save).toBe(full);
  });
  it('ระดับสูงขึ้นเพิ่มดาว และดาวไม่มีวันลด', () => { let s = win(S(), ...farm(3, 5, 1)); s = win(s, [5, 3]); expect(starOf(s.bag, 3, 0)).toBe(3); s = win(s, ...farm(5, 5, 2)); expect([0, 1, 2].map((l) => starOf(s.bag, 3, l))).toEqual([3, 2, 2]); });
  it('ด่านสองอสูรให้ทั้งสองชุด ทุกชิ้นเก็บได้ครบ', () => { const two = win(S(), ...farm(6, 3, 1)); expect(bagCount(two.bag)).toBe(6); const all = win(S(), ...farm(6, 3, 6), ...farm(3, 4, 6), ...farm(3, 5, 6), ...farm(3, 6, 6), ...farm(3, 7, 6)); expect(bagCount(all.bag)).toBe(PIECES); expect(Number.isSafeInteger(all.bag)).toBe(true); expect(decodeSave(encodeSave(cleanSave({ ...all, lv: 40, st: 5 })))!.bag).toBe(all.bag); expect(all.bag).toBe(BAG_MAX); expect(cleanBag(all.bag)).toBe(BAG_MAX); });
  it('ใส่ให้เองเฉพาะช่องที่ว่าง', () => { const s = win(S(), [1, 1], [2, 1]); expect(gearOf(s.wear, 0)).toBe(1); expect(starOf(s.bag, 1, 0)).toBe(1); });
  it('ให้ย้อนหลังจากสถิติ ด่านกับระดับละหนึ่งชิ้น', () => { const r = { t: 100, who: ['ก'], ai: 0 } as never, s = pastGear(S(), { '1-1': r, '1-2': r, '4-1': r }); expect(bagCount(s.bag)).toBe(3); });
});
describe('การใส่และพลัง', () => {
  const kit = win(S({ own: 2047, wear: withColor(withOutfit(0, 'qin', 2), 3) }), ...farm(3, 4, 4));
  it('ใส่ ถอด ซ่อน โดยไม่กระทบชุดและสี', () => {
    expect([outfitOf(kit.wear, 'qin'), colorOf(kit.wear), gearOf(kit.wear, 1)]).toEqual([2, 3, 3]); const off = putGear(kit, 2, 1)!; expect(gearOf(off.wear, 1)).toBe(0); expect(putGear(off, 2, 1)!.wear).toBe(kit.wear); expect(putGear(kit, 0, 0)).toBeNull();
    const hid = withHidden(kit.wear, true); expect(hidden(hid)).toBe(true); expect([seen(hid, 0), gearOf(hid, 0)]).toEqual([0, 3]); expect(powerOf(kit.bag, hid)).toBe(powerOf(kit.bag, kit.wear)); expect(withHidden(hid, false)).toBe(kit.wear); expect(withColor(hid, 0)).toBe(hid - 81);
    expect(withHidden(withGear(withGear(withGear(323, 0, 4), 1, 4), 2, 4), true)).toBe(80999);
  });
  it('ชิ้นที่ไม่มีถูกถอด แม้แก้เซฟเอง', () => { expect(honestGear(0, kit.wear)).toBe(withColor(withOutfit(0, 'qin', 2), 3)); expect(cleanSave({ ...kit, bag: 0 }).wear).toBe(honestGear(0, kit.wear)); });
  it('พลังตามดาว โบนัสเมื่อครบสามชิ้นชุดเดียวกัน', () => {
    const v = powerOf(kit.bag, kit.wear), m = gearMul(v); expect(m.hp).toBeCloseTo(1.2); expect(m.atk).toBeCloseTo(1.1); expect(fullSet(v)).toBe(2); expect(bonusOf(v)).toBe(SETS[2].bonus); expect(fullSet(0)).toBe(-1);
    const mix = win(kit, [1, 4]), p = putGear(mix, 0, 0)!; expect(fullSet(powerOf(p.bag, p.wear))).toBe(-1); expect(bonusOf(powerOf(p.bag, p.wear)).qi).toBe(1);
    for (const c of CLASS_IDS) { const a = statsOf(c, growOf(kit)), b = statsOf(c, growOf({ ...kit, wear: 0 })); expect(a.hp / b.hp).toBeCloseTo(1.2, 1); expect(a.atk / b.atk).toBeCloseTo(1.1, 1); }
  });
  it('ค่าที่ส่งมาเพี้ยนไม่ให้พลัง', () => { for (const b of [null, -1, 1.5, NaN, 1e9, '7']) { expect(cleanPower(b)).toBe(0); expect(cleanGrow({ lv: 1, gear: b }).gear).toBe(0); expect(cleanBag(b === 1e9 ? BAG_MAX + 1 : b)).toBe(0); } });
  it('เซฟใหม่พกอุปกรณ์ไปด้วย และรหัสเก่ายังใช้ได้', () => { const s = cleanSave({ ...kit, wear: withHidden(kit.wear, true) }); expect(decodeSave(encodeSave(s))).toEqual(s); expect(encodeSave(s).startsWith('MK5')).toBe(true); });
  it('รหัสและเซฟยุคสี่ดาวแปลงให้ ดาวเท่าเดิมทุกชิ้น', () => {
    const v4 = 4 + 3 * 5 + 5 ** 5 * 2 + 5 ** 11 * 4, was = (s: number, l: number) => Math.floor(v4 / 5 ** (s * 3 + l)) % 5, s = cleanSave({ lv: 6, st: 1, gb: v4, wear: 324 * 124 });
    SETS.forEach((_, a) => SLOTS.forEach((_, l) => expect(starOf(s.bag, a, l)).toBe(was(a, l)))); expect(gearOf(s.wear, 2)).toBe(4); expect(cleanSave(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(oldBag(5 ** 12 - 1)).toBeLessThan(BAG_MAX); for (const b of [null, -1, 1.5, 5 ** 12]) expect(oldBag(b)).toBe(0);
    const t = ['MK4', ...[6, 1, 0, 0, 0, 0, 0, 324 * 124, 0, 0, v4].map((n) => n.toString(36).toUpperCase())].join('-'); let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); expect(decodeSave(`${t}-${(h >>> 0).toString(36).slice(-4).padStart(4, '0').toUpperCase()}`)).toEqual(s);
    const top = cleanSave({ ...NEW_SAVE, lv: 40, st: 5, bag: BAG_MAX, wear: 324 * 124 }); expect(decodeSave(encodeSave(top))).toEqual(top);
  });
  it('ชุดที่ 5 เก็บต่อท้าย ไม่ชนกับสัตว์ขี่ บิตหกดาว หรือชุดเดิม และเซฟได้', () => {
    let s = cleanSave({ ...win(S({ lv: 40, st: 5, own: 2 ** 14 - 1, wear: withMount(withColor(withOutfit(0, 'qin', 2), 3), 3) }), ...farm(3, 6, 6), ...farm(3, 5, 6)) }); expect([0, 1, 2].map((l) => gearOf(s.wear, l))).toEqual([5, 5, 5]); expect(cleanWear(s.wear)).toBe(s.wear);
    expect([outfitOf(s.wear, 'qin'), colorOf(s.wear), mountOf(s.wear)]).toEqual([2, 3, 3]); expect([0, 1, 2].every((l) => lit(s.wear, l))).toBe(true); expect(bonusOf(powerOf(s.bag, s.wear))).toBe(SETS[4].bonus); expect(decodeSave(encodeSave(s))).toEqual(s); expect(cleanPower(powerOf(s.bag, s.wear))).toBe(powerOf(s.bag, s.wear));
    const hid = withHidden(s.wear, true); expect(seen(hid, 1)).toBe(0); expect(withHidden(hid, false)).toBe(s.wear); s = putGear(s, 3, 1)!; expect([0, 1, 2].map((l) => gearOf(s.wear, l))).toEqual([5, 4, 5]); s = putGear(putGear(s, 4, 1)!, 4, 1)!; expect(gearOf(s.wear, 1)).toBe(0); expect(lit(s.wear, 1)).toBe(false); expect(honestGear(0, s.wear) % LIT).toBe(s.wear % 324 + 324000 * 0 + 81000 * 3); expect(cleanSave({ ...s, bag: 0 }).wear).toBe(honestGear(0, s.wear));
  });
  it('หกดาวตื่นพลัง เห็นเฉพาะช่องที่ใส่ชิ้นหกดาว และโกงบิตไม่ได้', () => {
    let s = win(S(), ...farm(3, 4, 5)); expect(SLOTS.map((_, l) => lit(s.wear, l))).toEqual([false, false, false]); s = win(s, [4, 6]); expect(SLOTS.map((_, l) => lit(s.wear, l))).toEqual([true, false, false]); s = win(s, ...farm(2, 4, 6)); expect(SLOTS.map((_, l) => lit(s.wear, l))).toEqual([true, true, true]); expect(dropOf(s.bag, 4, 6)).toBeNull(); expect(gearMul(powerOf(s.bag, s.wear))).toEqual({ hp: expect.closeTo(1.3), atk: expect.closeTo(1.15) });
    expect(cleanWear(s.wear)).toBe(s.wear); expect(lit(withHidden(s.wear, true), 0)).toBe(false); const off = putGear(s, 2, 0)!; expect(lit(off.wear, 0)).toBe(false); expect(putGear(off, 2, 0)!.wear).toBe(s.wear); expect(mountOf(withMount(s.wear, 3))).toBe(3); expect(lit(withMount(s.wear, 3), 2)).toBe(true); expect(cleanSave({ ...kit, wear: kit.wear + LIT * 7 }).wear).toBe(kit.wear);
  });
  it('คนที่ชนะระดับ 5–6 ไปก่อนหน้านี้ได้ดาวย้อนหลัง', () => { const r = { t: 100, who: ['ก'], ai: 0 } as never, s = pastGear(win(S(), [1, 4]), { '1-4': r, '1-5': r, '1-6': r }, 5); expect(SLOTS.map((_, l) => starOf(s.bag, 0, l))).toEqual([4, 5, 6]); });
  it('โบนัสชุดมีผลในการต่อสู้จริง', () => {
    const make = (set: number) => new Sim({ players: [{ id: 1, cls: 'sword', grow: { lv: 5, st: 1, w: 0, gear: set < 0 ? 0 : SLOTS.reduce((v, _, l) => v + (set * 6 + 1) * 37 ** l, 0) } }], tier: 1, stage: 1, seed: 7 });
    const cd = (n: number) => { const s = make(n); s.act(1, 's1', 0); return s.snapshot().ps[0].cd.s1; }; expect(cd(1)).toBeCloseTo(cd(-1) * 0.92, 1); expect(cd(0)).toBe(cd(-1));
    const run = (n: number) => { const s = make(n); s.setAuto(1, true); for (let i = 0; i < 60 && !s.result; i++) s.step(0.1); return s; }; expect(run(2).snapshot().ps[0].qi).toBeGreaterThan(run(-1).snapshot().ps[0].qi);
    const crits = (n: number) => { let c = 0, all = 0; const s = make(n); s.setAuto(1, true); s.debug.ps[0].hp = s.debug.ps[0].max = 1e7; for (let i = 0; i < 2500 && !s.result; i++) { s.step(0.1); for (const e of s.drain()) if (e.e === 'hit' && e.p === 1) { all++; if (e.crit) c++; } } return c / all; }; expect(crits(0)).toBeGreaterThan(crits(-1));
    const first = (n: number) => { const s = make(n), p = s.debug.ps[0]; s.setAuto(1, true); p.max = p.hp = 1e7; for (let i = 0; i < 600; i++) { s.step(0.1); const h = s.drain().find((e) => e.e === 'hurt'); if (h && h.e === 'hurt') return h.v; } return 0; }; expect(first(-1)).toBeGreaterThan(0); expect(first(3)).toBeCloseTo(first(-1) * 0.92, -1); expect(first(3)).toBeLessThan(first(-1));
  });
});
