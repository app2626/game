/** อุปกรณ์: ได้จากการชนะบอสรอบละหนึ่งชิ้นแน่นอน ไม่มีการสุ่มและไม่มีขาย เพิ่มพลังเล็กน้อยตามดาว และเห็นบนตัวละคร */
import { STAGES } from './data';
import { MOUNTS } from './mount';
import type { Book } from './record';

/** ผลของการใส่ครบสามชิ้นจากชุดเดียวกัน */
export interface SetBonus { crit: number; cd: number; qi: number; hurt: number; /** ส่วนของเลือดที่ฟื้นเองต่อวินาที */ regen: number }
export const NO_BONUS: Readonly<SetBonus> = { crit: 0, cd: 1, qi: 1, hurt: 1, regen: 0 };
/** ลำดับห้ามสลับ เซฟเก็บเป็นตำแหน่ง */
export const SETS: { name: string; short: string; stage: number; text: string; bonus: SetBonus }[] = [
  { name: 'พยัคฆ์เถ้าอัคคี', short: 'พยัคฆ์', stage: 1, text: 'โอกาสตีคริติคอล +6%', bonus: { ...NO_BONUS, crit: 0.06 } },
  { name: 'จิ้งจอกจันทรา', short: 'จิ้งจอก', stage: 2, text: 'ทักษะฟื้นเร็วขึ้น 8%', bonus: { ...NO_BONUS, cd: 0.92 } },
  { name: 'มังกรอัสนี', short: 'มังกร', stage: 4, text: 'ปราณร่างเซียนเต็มเร็วขึ้น 20%', bonus: { ...NO_BONUS, qi: 1.2 } },
  { name: 'ศิลาอเวจี', short: 'ศิลา', stage: 5, text: 'รับดาเมจน้อยลง 8%', bonus: { ...NO_BONUS, hurt: 0.92 } },
  { name: 'เต่าทมิฬบาดาล', short: 'บาดาล', stage: 6, text: 'ฟื้นเลือดเองตลอดแม้กำลังสู้ 3% ทุก 10 วินาที', bonus: { ...NO_BONUS, regen: 0.003 } },
  { name: 'จอมดาบเงา', short: 'เงา', stage: 7, text: 'คริติคอล +3% และทักษะฟื้นเร็วขึ้น 4%', bonus: { ...NO_BONUS, crit: 0.03, cd: 0.96 } },
];
/** ต่อหนึ่งดาว */
export const SLOTS = [{ name: 'หมวก', hp: 0.02, atk: 0 }, { name: 'เกราะ', hp: 0.03, atk: 0 }, { name: 'อาวุธ', hp: 0, atk: 0.025 }];
export const MAX_STAR = 6;
const SN = SETS.length, LN = SLOTS.length;
export const PIECES = SN * LN;
export const pieceName = (set: number, slot: number) => SLOTS[slot].name + SETS[set].short;

// ---------- ถุงของ: ดาวของทุกชิ้น ชิ้นละหลักในเลขฐาน 7 โดย 0 คือยังไม่มี เลขเกิน 32 บิต ห้ามใช้ตัวดำเนินการบิต ----------
const B = MAX_STAR + 1;
export const BAG_MAX = B ** PIECES - 1;
const pos = (set: number, slot: number) => B ** (set * LN + slot);
export const starOf = (bag: number, set: number, slot: number) => Math.floor(bag / pos(set, slot)) % B;
const withStar = (bag: number, set: number, slot: number, n: number) => bag + (n - starOf(bag, set, slot)) * pos(set, slot);
export const cleanBag = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= BAG_MAX ? v : 0);
/** ถุงรุ่นที่ดาวสูงสุด 4 มี 12 ชิ้น ใช้เลขฐาน 5 แปลงมาเป็นแบบปัจจุบัน */
export function oldBag(v: unknown) { if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= 5 ** 12) return 0; let n = 0; for (let i = 0; i < 12; i++) n += (Math.floor(v / 5 ** i) % 5) * B ** i; return n; }
export function bagCount(bag: number) { let n = 0; for (let s = 0; s < SN; s++) for (let l = 0; l < LN; l++) if (starOf(bag, s, l)) n++; return n; }

// ---------- สิ่งที่ใส่อยู่: ต่อท้ายเลขชุดและสีใน shop.ts เพื่อนในห้องจึงเห็นโดยไม่ต้องส่งอะไรเพิ่ม ----------
const BASE = 324, HIDE = BASE * 125;
/** ชิ้นหกดาวตื่นพลัง หน้าตาเปลี่ยน จดเป็นบิตต่อท้ายสัตว์ขี่ ช่องละบิต คิดจากถุงเสมอ */
export const LIT = HIDE * 2 * MOUNTS.length;
/** ชุดที่ 5 ขึ้นไปล้นหลักฐาน 5 เดิม จดส่วนเกินเป็นบิตต่อท้าย ช่องละบิต เซฟเก่าจึงอ่านได้เหมือนเดิม (ใช้ได้ถึง 9 ชุด) */
const MORE = LIT * 8, more = (wear: number, slot: number) => Math.floor(wear / MORE / 2 ** slot) % 2;
/** ชุดที่ใส่ในช่องนี้ นับจาก 1 ส่วน 0 คือไม่ใส่ */
export const gearOf = (wear: number, slot: number) => (Math.floor(wear / (BASE * 5 ** slot)) % 5) + 5 * more(wear, slot);
export const withGear = (wear: number, slot: number, set1: number) => wear + ((set1 % 5) - (gearOf(wear, slot) % 5)) * BASE * 5 ** slot + (Math.floor(set1 / 5) - more(wear, slot)) * MORE * 2 ** slot;
/** ซ่อนไว้ให้เห็นชุดเต็มๆ พลังยังอยู่ */
export const hidden = (wear: number) => Math.floor(wear / HIDE) % 2 === 1;
export const withHidden = (wear: number, on: boolean) => wear + (+on - +hidden(wear)) * HIDE;
/** ชิ้นที่ต้องวาด */
export const seen = (wear: number, slot: number) => (hidden(wear) ? 0 : gearOf(wear, slot));
export const lit = (wear: number, slot: number) => !!seen(wear, slot) && Math.floor(wear / LIT / 2 ** slot) % 2 === 1;
export function shine(bag: number, wear: number) { const top = Math.floor(wear / MORE) * MORE; let b = 0; for (let l = 0; l < LN; l++) { const s = gearOf(wear, l); if (s && starOf(bag, s - 1, l) >= MAX_STAR) b += 2 ** l; } return top + (wear % LIT) + b * LIT; }
/** ถอดชิ้นที่ไม่มีในถุง */
export function honestGear(bag: number, wear: number) { for (let l = 0; l < LN; l++) { const s = gearOf(wear, l); if (s && !starOf(bag, s - 1, l)) wear = withGear(wear, l, 0); } return shine(bag, wear); }

// ---------- พลัง: เลขเดียวที่ส่งให้ห้อง ช่องละ 0–36 ----------
const C = SN * MAX_STAR + 1;
export const POWER_MAX = C ** LN - 1;
export function powerOf(bag: number, wear: number) { let v = 0; for (let l = 0; l < LN; l++) { const s = gearOf(wear, l), n = s ? starOf(bag, s - 1, l) : 0; if (n) v += ((s - 1) * MAX_STAR + n) * C ** l; } return v; }
export const cleanPower = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= POWER_MAX ? v : 0);
const cell = (v: number, slot: number) => { const d = Math.floor(v / C ** slot) % C; return d ? { set: Math.floor((d - 1) / MAX_STAR), star: ((d - 1) % MAX_STAR) + 1 } : null; };
export function gearMul(v: number) { let hp = 1, atk = 1; SLOTS.forEach((s, l) => { const n = cell(v, l)?.star ?? 0; hp += s.hp * n; atk += s.atk * n; }); return { hp, atk }; }
/** ชุดที่ใส่ครบสามชิ้น หรือ -1 */
export const fullSet = (v: number) => { const a = cell(v, 0)?.set ?? -1; return SLOTS.every((_, l) => (cell(v, l)?.set ?? -1) === a) ? a : -1; };
export const bonusOf = (v: number): Readonly<SetBonus> => SETS[fullSet(v)]?.bonus ?? NO_BONUS;

// ---------- ของรางวัล ----------
export interface Drop { set: number; slot: number; star: number; /** ดาวเดิม 0 = เพิ่งได้ */ was: number }
/** ชิ้นที่จะได้ถ้าชนะ: ชิ้นที่ยังไม่มีก่อน แล้วชิ้นที่ดาวน้อยสุดซึ่งยังต่ำกว่าระดับนี้ ครบแล้วคืน null */
export function dropOf(bag: number, stage: number, tier: number): Drop | null {
  const foes = STAGES[stage - 1]?.foes ?? [], top = Math.max(1, Math.min(MAX_STAR, tier)); let best: Drop | null = null;
  for (let slot = 0; slot < LN; slot++) for (const f of foes) { const was = starOf(bag, f - 1, slot); if (was < top && (!best || was < best.was)) best = { set: f - 1, slot, star: top, was }; }
  return best;
}
interface Kit { bag: number; wear: number }
/** รับของแล้วใส่ให้เลยถ้าช่องนั้นว่าง */
export function take<S extends Kit>(s: S, stage: number, tier: number): { save: S; got: Drop | null; worn: boolean } {
  const got = dropOf(s.bag, stage, tier); if (!got) return { save: s, got, worn: false };
  const worn = !gearOf(s.wear, got.slot), bag = withStar(s.bag, got.set, got.slot, got.star); return { save: { ...s, bag, wear: shine(bag, worn ? withGear(s.wear, got.slot, got.set + 1) : s.wear) }, got, worn };
}
/** ใส่หรือถอด คืน null ถ้ายังไม่มีชิ้นนี้ */
export const putGear = <S extends Kit>(s: S, set: number, slot: number): S | null => (starOf(s.bag, set, slot) ? { ...s, wear: shine(s.bag, withGear(s.wear, slot, gearOf(s.wear, slot) === set + 1 ? 0 : set + 1)) } : null);
/** ให้ย้อนหลังจากสถิติที่จดไว้ก่อนมีอุปกรณ์: ด่านกับระดับที่เคยชนะ อย่างละหนึ่งชิ้น นับเฉพาะระดับ from ขึ้นไป */
export function pastGear<S extends Kit>(s: S, b: Book, from = 1): S { for (const k of Object.keys(b).sort()) { const [stage, tier] = k.split('-').map(Number); if (tier >= from) s = take(s, stage, tier).save; } return s; }
