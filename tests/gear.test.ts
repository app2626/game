import { describe, expect, it } from 'vitest';
import { CLASS_IDS, STAGES } from '../shared/data';
import { AWAKE, EXTRA, LIT, MAX_STAR, NO_KIT, OPTS, PIECES, SETS, SLOTS, TUNE, bagCount, cleanBag, cleanPower, dropCount, dropsOf, dustOf, fullBag, gearOf, hidden, honestGear, kitOf, linesOf, lit, oldBag, pastGear, pieceOf, powerOf, putGear, seen, setCounts, setTimes, starOf, take, tune, wearBest, withGear, withHidden, withPiece } from '../shared/gear';
import { NEW_SAVE, cleanGrow, cleanSave, decodeSave, encodeSave, growOf, statsOf, type Save } from '../shared/progress';
import { MAX_MSG, VERSION, parseClientMsg } from '../shared/protocol';
import { WEAR_MAX, cleanWear, colorOf, mountOf, outfitOf, withMount, withColor, withOutfit } from '../shared/shop';
import { Sim } from '../shared/sim';

const S = (o: Partial<Save> = {}): Save => ({ ...NEW_SAVE, ...o });
const win = (s: Save, ...rounds: [number, number][]) => rounds.reduce((a, [st, t]) => take(a, st, t).save, s);
const farm = (n: number, st: number, t: number) => Array.from({ length: n }, () => [st, t] as [number, number]);
const L = SLOTS.map((_, l) => l), stars = (s: Save, set: number) => L.map((l) => starOf(s.bag, set, l));
/** ใส่ชุด a ทุกช่อง */
const wearAll = (a: number, slots = L) => slots.reduce((w, l) => withGear(w, l, a + 1), 0);
/** รหัสเซฟรุ่นเก่า */
const code = (v: string, n: number[]) => { const t = [v, ...n.map((x) => x.toString(36).toUpperCase())].join('-'); let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return `${t}-${(h >>> 0).toString(36).slice(-4).padStart(4, '0').toUpperCase()}`; };

describe('ของดรอปจากบอส', () => {
  it('ระดับสูงดรอปหลายชิ้นขึ้น ด่านสองอสูรได้เพิ่มอีกชิ้น', () => { expect([1, 3, 4, 6, 7, 10].map((t) => dropCount(1, t))).toEqual([2, 2, 3, 3, 4, 4]); expect(dropCount(3, 1)).toBe(3); });
  it('ได้ชิ้นที่ยังไม่มีก่อนแน่นอน ไม่มีสุ่ม ไม่ซ้ำในรอบเดียว', () => {
    const a = take(S(), 1, 1); expect(a.got.map((d) => d.slot)).toEqual([0, 1]); expect(a.worn).toHaveLength(2); expect(take(S(), 1, 1)).toEqual(a);
    const full = win(S(), ...farm(4, 1, 1)); expect(stars(full, 0)).toEqual(L.map(() => 1)); expect(dropsOf(full.bag, 1, 1)).toEqual([]);
    const more = take(full, 1, 1); expect(more.save.bag).toBe(full.bag); expect(more.dust).toBe(dustOf(1, 1, 0)); expect(more.dust).toBeGreaterThan(a.dust); expect(more.save.dust).toBe(full.dust + more.dust);
  });
  it('ระดับสูงขึ้นเพิ่มดาว และดาวไม่มีวันลด', () => { let s = win(S(), ...farm(4, 5, 1), [5, 3]); expect(stars(s, 3).slice(0, 3)).toEqual([3, 3, 1]); s = win(s, ...farm(6, 5, 2)); expect(stars(s, 3)).toEqual([3, 3, 2, 2, 2, 2, 2, 2]); });
  it('ทุกด่านมีชุดให้ ทุกชิ้นเก็บได้ครบถึงดาวสูงสุด และรหัสเซฟยังใช้ได้', () => {
    const all = win(S(), ...STAGES.flatMap((_, i) => farm(4, i + 1, MAX_STAR))); expect(bagCount(all.bag)).toBe(PIECES); expect(all.bag).toBe(fullBag()); expect(cleanBag(all.bag)).toBe(all.bag);
    const s = cleanSave({ ...all, lv: 100, st: 10, wear: WEAR_MAX, own: 2 ** 18 - 1 }); expect(Number.isSafeInteger(WEAR_MAX)).toBe(true); expect(s.bag).toBe(all.bag); expect(decodeSave(encodeSave(s))).toEqual(s); expect(encodeSave(s).length).toBeLessThan(400);
  });
  it('ใส่ให้เองเฉพาะช่องที่ว่าง', () => { const s = win(S(), [1, 1], [2, 1]); expect(gearOf(s.wear, 0)).toBe(1); expect(starOf(s.bag, 1, 0)).toBe(1); });
  it('ให้ย้อนหลังจากสถิติ เหมือนชนะด่านกับระดับนั้นอีกรอบ แต่ไม่ได้ละอองดาว', () => { const r = { t: 100, who: ['ก'], ai: 0 } as never, s = pastGear(S(), { '1-2': r, '1-1': r, '4-1': r }); expect(bagCount(s.bag)).toBe(6); expect(stars(s, 0).slice(0, 4)).toEqual([1, 1, 2, 2]); expect(s.dust).toBe(0); });
});
describe('การใส่และพลัง', () => {
  const kit = win(S({ own: 2047, wear: withColor(withOutfit(0, 'qin', 2), 3) }), ...farm(3, 4, 4));
  it('ใส่ ถอด ซ่อน โดยไม่กระทบชุดและสี', () => {
    expect([outfitOf(kit.wear, 'qin'), colorOf(kit.wear), ...L.map((l) => gearOf(kit.wear, l))]).toEqual([2, 3, ...L.map(() => 3)]);
    for (const l of L) { const off = putGear(kit, 2, l)!; expect(gearOf(off.wear, l)).toBe(0); expect(putGear(off, 2, l)!.wear).toBe(kit.wear); } expect(putGear(kit, 0, 0)).toBeNull();
    const hid = withHidden(kit.wear, true); expect(hidden(hid)).toBe(true); for (const l of L) expect([seen(hid, l), gearOf(hid, l)]).toEqual([0, 3]); expect(powerOf(kit.bag, hid)).toBe(powerOf(kit.bag, kit.wear)); expect(withHidden(hid, false)).toBe(kit.wear); expect(withColor(hid, 0)).toBe(hid - 81);
    expect(withHidden(withGear(withGear(withGear(323, 0, 4), 1, 4), 2, 4), true)).toBe(80999);
  });
  it('ทุกช่องกับทุกชุดเก็บแยกกัน ไม่ชนของเดิม', () => {
    for (const cls of ['spear', 'brush'] as const) { const base = withMount(withColor(withOutfit(withOutfit(0, 'qin', 1), cls, 2), 2), 3); for (const l of L) for (let a = 1; a <= SETS.length; a++) { const w = withGear(base, l, a); expect(gearOf(w, l)).toBe(a); expect(L.filter((x) => gearOf(w, x))).toEqual([l]); expect([outfitOf(w, 'qin'), outfitOf(w, cls), colorOf(w), mountOf(w)]).toEqual([1, 2, 2, 3]); expect(cleanWear(w)).toBe(w); } }
  });
  it('ชิ้นที่ไม่มีถูกถอด แม้แก้เซฟเอง', () => { const bare = withColor(withOutfit(0, 'qin', 2), 3); expect(honestGear('', kit.wear)).toBe(bare); expect(cleanSave({ ...kit, bag: '' }).wear).toBe(bare); expect(cleanSave({ ...kit, wear: kit.wear + 6 * EXTRA }).wear % EXTRA).toBe(kit.wear % EXTRA); });
  it('พลังตามดาวกับออปชัน โบนัสเมื่อครบ 3 ชิ้น และซ้ำเมื่อครบ 6 ชิ้น', () => {
    const v = powerOf(kit.bag, kit.wear), k = kitOf(v), sum = (f: 'hp' | 'atk') => SLOTS.reduce((n, s) => n + s[f] * 4, 1), opt = (key: string) => L.reduce((n, l) => { const p = pieceOf(kit.bag, 2, l); return n + p.opts.slice(0, linesOf(p.star)).filter((o) => OPTS[o].key === key).length * OPTS.find((o) => o.key === key)!.per * 4; }, 0);
    expect(k.hp).toBeCloseTo(sum('hp') + opt('hp')); expect(k.atk).toBeCloseTo(sum('atk') + opt('atk')); expect(setCounts(v)[2]).toBe(8); expect([0, 2, 3, 5, 6, 8].map(setTimes)).toEqual([0, 0, 1, 1, 2, 2]); expect(k.qi).toBeCloseTo((1 + opt('qi')) * 1.2 * 1.2);
    expect(kitOf('')).toEqual(NO_KIT); const three = powerOf(fullBag(1), wearAll(0, [0, 3, 7])), two = powerOf(fullBag(1), wearAll(0, [0, 3])); expect(kitOf(three).crit - kitOf(two).crit).toBeGreaterThanOrEqual(0.06);
    for (const c of CLASS_IDS) { const a = statsOf(c, growOf(kit)), b = statsOf(c, growOf({ ...kit, wear: 0 })); expect(a.hp / b.hp).toBeCloseTo(k.hp, 1); expect(a.atk / b.atk).toBeCloseTo(k.atk, 1); }
  });
  it('ค่าที่ส่งมาเพี้ยนไม่ให้พลัง', () => {
    for (const b of [null, -1, 1.5, NaN, 1e9, '7', 'Z'.repeat(32), '9'.repeat(32), {}]) { expect(cleanPower(b)).toBe(''); expect(cleanGrow({ lv: 1, gear: b }).gear).toBe(''); } for (const b of [null, -1, 1.5, NaN, 7 ** 18, '7', 'ZZZ', '999999', '00 ', {}]) expect(cleanBag(b)).toBe('');
    const v = powerOf(kit.bag, kit.wear); expect(cleanPower(v)).toBe(v); expect(cleanPower('0ZZZ' + v.slice(4))).toBe('0000' + v.slice(4));
    const top = powerOf(fullBag(), wearAll(4)), m = JSON.stringify({ t: 'hi', v: VERSION, key: 'a'.repeat(32), name: 'ก'.repeat(16), cls: 'sword', g: { lv: 100, st: 10, w: 20, gear: top }, wear: WEAR_MAX, title: 9 }); expect(m.length).toBeLessThan(MAX_MSG); expect(parseClientMsg(m)).toMatchObject({ t: 'hi', g: { lv: 100, gear: top }, wear: WEAR_MAX });
  });
  it('พลังรวมมีเพดาน ชุดที่แรงสุดไม่ทำให้ทักษะไม่มีเวลารอหรือไม่เจ็บเลย', () => { for (let a = 0; a < SETS.length; a++) for (const o of [4, 6]) { let b = fullBag(); for (const l of L) b = withPiece(b, a, l, MAX_STAR, [o, 0, 1]); const k = kitOf(powerOf(b, wearAll(a))); expect(k.cd).toBeGreaterThanOrEqual(0.65); expect(k.hurt).toBeGreaterThanOrEqual(0.6); expect(k.atk).toBeLessThan(2.4); } });
  it('ใส่ชิ้นที่ดาวมากสุดให้ทุกช่องในปุ่มเดียว', () => { let s = win(S(), ...farm(4, 1, 1), ...farm(2, 2, 3)); s = wearBest(s); expect(L.map((l) => gearOf(s.wear, l))).toEqual([2, 2, 2, 2, 1, 1, 1, 1]); expect(wearBest(s)).toEqual(s); expect(wearBest(S())).toEqual(S()); });
  it('ตื่นพลังเห็นเฉพาะช่องที่ใส่ชิ้นหกดาวขึ้นไป และโกงบิตไม่ได้', () => {
    const s = win(S(), ...farm(3, 4, AWAKE - 1), [4, AWAKE]); expect(L.map((l) => lit(s.wear, l))).toEqual(L.map((l) => l < 3)); const t = win(s, ...farm(3, 4, 9)); expect(L.every((l) => lit(t.wear, l))).toBe(true); expect(lit(withHidden(t.wear, true), 5)).toBe(false); expect(cleanSave(t).wear).toBe(t.wear);
    const off = putGear(t, 2, 5)!; expect(lit(off.wear, 5)).toBe(false); expect(putGear(off, 2, 5)!.wear).toBe(t.wear); expect(lit(withMount(t.wear, 3), 2)).toBe(true); expect(cleanSave({ ...kit, wear: kit.wear + LIT * 7 }).wear).toBe(kit.wear);
  });
});
describe('ออปชัน', () => {
  const s = { ...win(S(), ...farm(4, 1, 3)), dust: 12 };
  it('เปิดบรรทัดตามดาว และชิ้นใหม่มีออปชันติดมาเลย', () => { expect([0, 1, 2, 3, 4, 5, 10].map(linesOf)).toEqual([0, 1, 1, 2, 2, 3, 3]); for (let a = 0; a < SETS.length; a++) for (const l of L) { const p = pieceOf(fullBag(), a, l); expect(new Set(p.opts).size).toBe(3); } expect(OPTS.length).toBeLessThanOrEqual(10); });
  it('เปลี่ยนได้ตามใจ หักละอองดาวพอดี', () => {
    const o = pieceOf(s.bag, 0, 0).opts, n = OPTS.findIndex((_, i) => !o.includes(i)), t = tune(s, 0, 0, 1, n)!; expect(t.dust).toBe(12 - TUNE); expect(pieceOf(t.bag, 0, 0)).toEqual({ star: 3, opts: [o[0], n, o[2]] }); expect(stars(t, 0)).toEqual(stars(s, 0));
    expect(pieceOf(tune(s, 0, 0, 0, o[2])!.bag, 0, 0).opts).toEqual([o[2], o[1], o[0]]); expect(cleanBag(t.bag)).toBe(t.bag); const up = win(t, ...farm(4, 1, 6)); expect(pieceOf(up.bag, 0, 0)).toEqual({ star: 6, opts: [o[0], n, o[2]] });
  });
  it('บรรทัดที่ยังไม่เปิด ละอองไม่พอ หรือของที่ไม่มี ทำไม่ได้', () => { const o = pieceOf(s.bag, 0, 0).opts; expect(tune(s, 0, 0, 2, 9)).toBeNull(); expect(tune({ ...s, dust: TUNE - 1 }, 0, 0, 0, 9)).toBeNull(); expect(tune(s, 1, 0, 0, 9)).toBeNull(); expect(tune(s, 0, 0, 0, o[0])).toBeNull(); expect(tune(s, 0, 0, 0, 10)).toBeNull(); expect(tune(s, 0, 0, -1, 1)).toBeNull(); });
});
describe('เซฟรุ่นเก่า', () => {
  it('เซฟและรหัสยุคสามช่องหกดาวแปลงให้ ดาวเท่าเดิม ชิ้นที่ใส่อยู่เหมือนเดิม', () => {
    const v5 = 6 + 3 * 7 + 7 ** 11 * 4 + 7 ** 17 * 5, was = (s: number, l: number) => Math.floor(v5 / 7 ** (s * 3 + l)) % 7, wear = 324 * 100, s = cleanSave({ lv: 40, st: 5, bag: v5, wear });
    for (let a = 0; a < 6; a++) for (const l of L) expect(starOf(s.bag, a, l)).toBe(l < 3 ? was(a, l) : 0); expect(gearOf(s.wear, 2)).toBe(4); expect(s).toMatchObject({ lv: 40, st: 5, dust: 0 }); expect(cleanSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(decodeSave(code('MK5', [40, 5, 0, 0, 0, 0, 0, wear, 0, 0, v5]))).toEqual(s); expect(encodeSave(s).startsWith('MK6')).toBe(true); expect(decodeSave(encodeSave(s))).toEqual(s); expect(decodeSave(encodeSave(S()))).toEqual(S());
  });
  it('ยุคสี่ดาวก็ยังแปลงได้', () => {
    const v4 = 4 + 3 * 5 + 5 ** 5 * 2 + 5 ** 11 * 4, was = (s: number, l: number) => Math.floor(v4 / 5 ** (s * 3 + l)) % 5, s = cleanSave({ lv: 6, st: 1, gb: v4, wear: 324 * 124 });
    for (let a = 0; a < 4; a++) for (const l of [0, 1, 2]) expect(starOf(s.bag, a, l)).toBe(was(a, l)); expect(gearOf(s.wear, 2)).toBe(4); for (const b of [null, -1, 1.5, 5 ** 12]) expect(oldBag(b)).toBe(''); expect(decodeSave(code('MK4', [6, 1, 0, 0, 0, 0, 0, 324 * 124, 0, 0, v4]))).toEqual(s);
  });
});
describe('ผลในการต่อสู้จริง', () => {
  const make = (gear: string, cls: 'sword' | 'fan' | 'qin' = 'sword') => new Sim({ players: [{ id: 1, cls, grow: { lv: 5, st: 1, w: 0, gear } }], tier: 1, stage: 1, seed: 7 }), set = (a: number) => powerOf(fullBag(1), wearAll(a)), one = (o: number) => powerOf(L.reduce((b, l) => withPiece(b, 0, l, 10, [o, (o + 1) % 10, (o + 2) % 10]), ''), withGear(withGear(0, 3, 1), 7, 1));
  it('ชุดลดเวลารอ เพิ่มปราณ เพิ่มคริ และลดดาเมจ', () => {
    const cd = (g: string) => { const s = make(g); s.act(1, 's1', 0); return s.snapshot().ps[0].cd.s1; }; expect(cd(set(1))).toBeCloseTo(cd('') * kitOf(set(1)).cd, 1); expect(cd(set(0))).toBe(cd(''));
    const run = (g: string) => { const s = make(g); s.setAuto(1, true); for (let i = 0; i < 60 && !s.result; i++) s.step(0.1); return s.snapshot().ps[0].qi; }; expect(run(set(2))).toBeGreaterThan(run(''));
    const crits = (g: string) => { let c = 0, all = 0; const s = make(g); s.setAuto(1, true); s.debug.ps[0].hp = s.debug.ps[0].max = 1e7; for (let i = 0; i < 2500 && !s.result; i++) { s.step(0.1); for (const e of s.drain()) if (e.e === 'hit' && e.p === 1) { all++; if (e.crit) c++; } } return c / all; }; expect(crits(set(0))).toBeGreaterThan(crits(''));
    const first = (g: string) => { const s = make(g), p = s.debug.ps[0]; s.setAuto(1, true); p.max = p.hp = 1e7; for (let i = 0; i < 600; i++) { s.step(0.1); const h = s.drain().find((e) => e.e === 'hurt'); if (h && h.e === 'hurt') return h.v; } return 0; }; expect(first('')).toBeGreaterThan(0); expect(first(set(3)) / first('')).toBeCloseTo(kitOf(set(3)).hurt, 1);
  });
  it('ออปชันดาเมจบอสกับพลังรักษาทำงาน', () => {
    const hit = (g: string) => { const s = make(g), D = s.debug, p = D.ps[0]; p.atk = 1000; D.setCleared(3); const b = D.spawn('boss', p.x, p.z - 1.5); b.hp = b.max = 1e9; let sum = 0; for (let i = 0; i < 400; i++) { p.hp = p.max; b.x = p.x; b.z = p.z - 1.5; b.busyUntil = 1e9; p.ready.atk = 0; s.act(1, 'atk', Math.PI); s.step(0.1); for (const e of s.drain()) if (e.e === 'hit' && !e.crit) sum = Math.max(sum, e.v); } return sum; }; expect(kitOf(one(8)).boss).toBeCloseTo(1.08); expect(hit(one(8)) / hit(one(0))).toBeGreaterThan(1.04);
    const heal = (g: string) => { const s = make(g, 'fan'), p = s.debug.ps[0]; p.max = 10000; p.hp = 1000; s.act(1, 's1', 0); s.step(0.1); return p.hp - 1000; }; expect(heal(one(9)) / heal(one(0))).toBeCloseTo(kitOf(one(9)).heal, 1); expect(kitOf(one(9)).heal).toBeGreaterThan(1.1);
  });
});
