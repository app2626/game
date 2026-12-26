import { describe, expect, it } from 'vitest';
import { NEW_SAVE, cleanSave, decodeSave, encodeSave, gain, statsOf, type Save } from '../shared/progress';
import { COLORS, OUTFITS, OUTFIT_COST, OWN_MAX, WEAR_MAX, buy, cleanWear, colorOf, equip, outfitOf, owns, putOn, withOutfit, type Item } from '../shared/shop';
/** ซื้อครบและใส่ชุดสุดท้ายของทุกสาย โดยไม่มีอุปกรณ์ */
const SPEAR = 81000 * 4 * 64, BRUSH = SPEAR * 3, FULL = 323 + 2 * SPEAR + 2 * BRUSH;
import { mountOf } from '../shared/shop';
import { fullBag, gearOf, lit, withGear } from '../shared/gear';
import { CLASS_IDS } from '../shared/data';

const S = (o: Partial<Save> = {}): Save => ({ ...NEW_SAVE, ...o });
const ALL: Item[] = [...CLASS_IDS.flatMap((cls) => [0, 1, 2].map((n) => ({ k: 'outfit' as const, cls, n }))), ...[0, 1, 2, 3].map((n) => ({ k: 'color' as const, n }))];
describe('ร้านค้า', () => {
  it('ราคาตามแบบ หักพอดี ใส่ให้เลย และซื้อซ้ำไม่ได้', () => {
    expect(OUTFIT_COST).toEqual([0, 600, 1500]); expect(COLORS).toHaveLength(4); for (const c of CLASS_IDS) expect(OUTFITS[c]).toHaveLength(3);
    const i: Item = { k: 'outfit', cls: 'bow', n: 2 }; expect(buy(S({ jade: 1499 }), i)).toBeNull();
    const s = buy(S({ jade: 1500 }), i)!; expect(s.jade).toBe(0); expect([outfitOf(s.wear, 'sword'), outfitOf(s.wear, 'bow'), outfitOf(s.wear, 'fan'), colorOf(s.wear)]).toEqual([0, 2, 0, 0]);
    expect(buy({ ...s, jade: 9999 }, i)).toBeNull(); expect(buy(S({ jade: 400 }), { k: 'color', n: 3 })).toMatchObject({ jade: 0 });
  });
  it('ซื้อครบทุกชิ้นได้ แต่ละชิ้นแยกจากกัน และของฟรีใช้ได้เสมอ', () => {
    let s = S({ jade: 1e5 }); expect(ALL.filter((i) => owns(s.own, i))).toHaveLength(7);
    for (const i of ALL) { const n = ALL.filter((x) => owns(s.own, x)).length, b = buy(s, i); if (b) { s = b; expect(ALL.filter((x) => owns(s.own, x))).toHaveLength(n + 1); } }
    expect(s).toMatchObject({ jade: 1e5 - 6 * 2100 - 1200, own: 2047 + 15 * 2 ** 14, wear: FULL });
    expect(equip(s, { k: 'outfit', cls: 'fan', n: 0 })!.wear).toBe(FULL - 18); expect(equip(S(), { k: 'color', n: 1 })).toBeNull();
  });
  it('ชุดสายทวนอยู่ร่วมกับอุปกรณ์หกดาว สัตว์ขี่ และชุดสายอื่นได้ รหัสเซฟเก็บครบ และเลขเดิมยังแปลเหมือนเดิม', () => {
    const own = OWN_MAX, old = SPEAR - 1, s = S({ own, wear: old, bag: fullBag(6) }); expect(outfitOf(old, 'spear')).toBe(0);
    for (const n of [1, 2]) { const t = equip(s, { k: 'outfit', cls: 'spear', n })!, seen3 = (w: number) => [0, 1, 2].flatMap((l) => [gearOf(w, l), lit(w, l)]); expect(outfitOf(t.wear, 'spear')).toBe(n); expect(t.wear % SPEAR).toBe(old); expect(seen3(t.wear)).toEqual(seen3(old)); expect([mountOf(t.wear), colorOf(t.wear), outfitOf(t.wear, 'qin')]).toEqual([mountOf(old), colorOf(old), outfitOf(old, 'qin')]); }
    const w = withOutfit(withGear(0, 1, 5), 'spear', 2), k = cleanSave({ own, bag: fullBag(6), wear: w }); expect(outfitOf(k.wear, 'spear')).toBe(2); expect(gearOf(k.wear, 1)).toBe(5); expect(decodeSave(encodeSave(k))).toEqual(k); expect(outfitOf(cleanSave({ own: 0, wear: w }).wear, 'spear')).toBe(0);
  });
  it('ชุดสายพู่กันต่อท้ายชุดสายทวน ค่าเดิมทุกค่ายังแปลเหมือนเดิม', () => {
    const old = BRUSH - 1; expect(outfitOf(old, 'brush')).toBe(0); expect(outfitOf(old, 'spear')).toBe(2);
    for (const n of [1, 2]) { const w = withOutfit(old, 'brush', n); expect(outfitOf(w, 'brush')).toBe(n); expect(w % BRUSH).toBe(old); expect(outfitOf(w, 'spear')).toBe(2); }
    for (const n of [1, 2]) expect(owns(2 ** 16 - 1, { k: 'outfit', cls: 'brush', n })).toBe(false);
    const b = buy(S({ own: 2 ** 16 - 1, wear: old, jade: 1500, bag: fullBag(6) }), { k: 'outfit', cls: 'brush', n: 2 })!; expect(outfitOf(b.wear, 'brush')).toBe(2); const k = cleanSave(b); expect(outfitOf(k.wear, 'brush')).toBe(2); expect(decodeSave(encodeSave(k))).toEqual(k); expect(outfitOf(cleanSave({ ...k, own: 2 ** 16 - 1 }).wear, 'brush')).toBe(0);
  });
  it('ของแต่งตัวไม่เพิ่มพลัง', () => { for (const c of CLASS_IDS) expect(statsOf(c, S({ own: OWN_MAX, wear: WEAR_MAX }))).toEqual(statsOf(c, S())); });
  it('เซฟเก่าอ่านได้ ของไม่หายหลังจบรอบ และใส่ของที่ไม่ได้ซื้อไม่ได้', () => {
    expect(cleanSave({ lv: 7, st: 1, w: 2, xp: 5, core: 1, jade: 50 })).toMatchObject({ lv: 7, own: 0, wear: 0 });
    const s = buy(S({ jade: 700 }), { k: 'outfit', cls: 'fan', n: 1 })!; expect(gain(s, { xp: 400, jade: 100, core: 1 })).toMatchObject({ own: s.own, wear: s.wear, jade: 200 });
    expect(cleanSave({ own: s.own, wear: FULL }).wear).toBe(0); expect(cleanSave({ own: s.own, wear: putOn(s.wear, { k: 'color', n: 2 }) }).wear).toBe(s.wear);
  });
  it('รหัสเซฟเก็บของที่ซื้อ และรหัสรุ่นเก่ายังกู้ได้', () => {
    const s = S({ lv: 12, st: 2, jade: 321, own: 511, wear: 77 }); expect(decodeSave(encodeSave(s))).toEqual(s);
    expect(decodeSave('MK1-3-0-0-7A-1-2S-' + old('MK1-3-0-0-7A-1-2S'))).toMatchObject({ lv: 3, core: 1, jade: 100, own: 0, wear: 0 });
  });
  it('เซฟที่ซื้อไว้ก่อนมีสายพิณยังได้ของเดิมครบ ไม่มีอะไรเพิ่มหรือสลับ', () => {
    // ค่าจากรุ่นก่อน: กระบี่ชุด 2, ธนูชุด 1, พัดชุด 2, สี 3 = 2 + 3 + 18 + 81 และซื้อครบทุกชิ้น = 511
    const s = cleanSave({ own: 511, wear: 104 }); expect(s).toMatchObject({ own: 511, wear: 104 });
    expect([...CLASS_IDS.map((c) => outfitOf(s.wear, c)), colorOf(s.wear)]).toEqual([2, 1, 2, 0, 0, 0, 3]);
    for (const n of [1, 2]) expect(owns(s.own, { k: 'outfit', cls: 'qin', n })).toBe(false);
    const b = buy({ ...s, jade: 600 }, { k: 'outfit', cls: 'qin', n: 1 })!; expect([...CLASS_IDS.map((c) => outfitOf(b.wear, c)), colorOf(b.wear)]).toEqual([2, 1, 2, 1, 0, 0, 3]);
    expect(decodeSave(encodeSave(b))).toEqual(b); expect(outfitOf(putOn(b.wear, { k: 'color', n: 0 }), 'qin')).toBe(1);
  });
  it('ค่าที่ส่งมาเพี้ยนกลายเป็นชุดเริ่มต้น', () => { for (const b of [null, '5', -1, WEAR_MAX + 1, 1.5, NaN, {}]) expect(cleanWear(b)).toBe(0); });
});
const old = (t: string) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36).slice(-4).padStart(4, '0').toUpperCase(); };
