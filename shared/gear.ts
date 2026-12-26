/** อุปกรณ์: ได้จากการชนะบอสทุกรอบแน่นอน ไม่มีการสุ่มและไม่มีขาย แต่ละชิ้นมีดาวและออปชันที่ผู้เล่นเลือกเปลี่ยนเองได้ และเห็นบนตัวละคร */
import { STAGES } from './data';
import { MOUNTS } from './mount';
import type { Book } from './record';

/** ผลของการใส่ครบ 3 ชิ้นจากชุดเดียวกัน ครบ 6 ชิ้นได้ซ้ำอีกครั้ง */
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
  { name: 'วิหคตะวัน', short: 'ตะวัน', stage: 8, text: 'คริติคอล +3% และรับดาเมจน้อยลง 4%', bonus: { ...NO_BONUS, crit: 0.03, hurt: 0.96 } },
];
/** พลังหลักต่อหนึ่งดาว ลำดับห้ามสลับ */
export const SLOTS = [
  { name: 'หมวก', hp: 0.02, atk: 0 }, { name: 'เกราะ', hp: 0.03, atk: 0 }, { name: 'อาวุธ', hp: 0, atk: 0.025 },
  { name: 'ถุงมือ', hp: 0, atk: 0.01 }, { name: 'รองเท้า', hp: 0.015, atk: 0 }, { name: 'ปีก', hp: 0, atk: 0.01 }, { name: 'หยกพก', hp: 0.015, atk: 0 }, { name: 'แหวน', hp: 0, atk: 0.01 },
];
/** ดาวสูงสุดเท่ากับระดับความยากสูงสุด ตั้งแต่ AWAKE ดาวขึ้นไปชิ้นนั้นตื่นพลัง หน้าตาเปลี่ยน */
export const MAX_STAR = 10, AWAKE = 6;
/** ชุดมากสุดที่รูปแบบเซฟรับได้ */
const ROOM = 9;
const SN = SETS.length, LN = SLOTS.length, OLD = 3;
export const PIECES = SN * LN;
export const pieceName = (set: number, slot: number) => SLOTS[slot].name + SETS[set].short;

// ---------- ออปชัน: เลขลำดับห้ามสลับ มีได้ไม่เกิน 10 แบบ ค่าคิดต่อหนึ่งดาวของชิ้นที่ติดอยู่ ----------
export const OPTS = [
  { key: 'atk', name: 'พลังโจมตี', per: 0.004 }, { key: 'hp', name: 'HP', per: 0.005 }, { key: 'crit', name: 'โอกาสคริติคอล', per: 0.002 }, { key: 'hard', name: 'ความแรงคริติคอล', per: 0.01 },
  { key: 'cd', name: 'ลดเวลารอทักษะ', per: 0.002 }, { key: 'qi', name: 'ปราณที่ได้', per: 0.006 }, { key: 'guard', name: 'ลดดาเมจที่โดน', per: 0.002 }, { key: 'regen', name: 'ฟื้นเลือดทุก 10 วิ', per: 0.0008 },
  { key: 'boss', name: 'ดาเมจใส่บอส', per: 0.004 }, { key: 'heal', name: 'พลังรักษาและโล่', per: 0.008 },
] as const;
export const optText = (o: number, star: number) => `${OPTS[o].name} +${+(OPTS[o].per * star * 100).toFixed(2)}%`;
export const LINES = 3, LINE_AT = [1, 3, 5];
/** จำนวนบรรทัดที่เปิดแล้วของชิ้นที่มีดาวเท่านี้ */
export const linesOf = (star: number) => LINE_AT.filter((n) => star >= n).length;
/** ละอองดาวที่ใช้เปลี่ยนออปชันหนึ่งบรรทัด */
export const TUNE = 5;
/** ออปชันติดตัวของแต่ละชุด หมุนลำดับตามช่อง */
const BORN = [[2, 0, 3], [4, 9, 5], [5, 0, 8], [6, 1, 8], [7, 1, 9], [2, 4, 8], [8, 3, 0], [0, 6, 4], [3, 7, 1]];
const born = (set: number, slot: number) => BORN[set].map((_, i, a) => a[(i + slot) % LINES]);

// ---------- ถุงของ: ข้อความ ชิ้นละ 3 ตัวอักษรฐาน 36 เรียงตามชุดแล้วช่อง ท้ายที่ว่างตัดทิ้ง 000 คือยังไม่มี ----------
const W = 3, pack = (star: number, o: number[]) => (star ? 1 + (star - 1) * 1000 + o[0] * 100 + o[1] * 10 + o[2] : 0).toString(36).toUpperCase().padStart(W, '0');
interface Piece { star: number; opts: number[] }
const NONE: Piece = { star: 0, opts: [] };
function unpack(t: string): Piece {
  if (!/^[0-9A-Z]{3}$/.test(t)) return NONE; const n = parseInt(t, 36) - 1, star = Math.floor(n / 1000) + 1, opts = [Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
  return n < 0 || star > MAX_STAR || new Set(opts).size < LINES || opts.some((o) => o >= OPTS.length) ? NONE : { star, opts };
}
const at = (set: number, slot: number) => (set * LN + slot) * W;
export const pieceOf = (bag: string, set: number, slot: number) => unpack(bag.slice(at(set, slot), at(set, slot) + W));
export const starOf = (bag: string, set: number, slot: number) => pieceOf(bag, set, slot).star;
const trim = (t: string) => t.replace(/(000)+$/, '');
export function withPiece(bag: string, set: number, slot: number, star: number, opts = pieceOf(bag, set, slot).opts) {
  const i = at(set, slot), t = bag.padEnd(i + W, '0'); return trim(t.slice(0, i) + pack(star, opts.length ? opts : born(set, slot)) + t.slice(i + W));
}
/** รุ่นที่มีสามช่องหกดาว เก็บเป็นเลขฐาน 7 ชิ้นละหลัก */
function fromNumber(v: number, base: number, count: number) { let b = ''; if (!Number.isInteger(v) || v < 0 || v >= base ** count) return b; for (let i = 0; i < count; i++) { const n = Math.floor(v / base ** i) % base; if (n) b = withPiece(b, Math.floor(i / OLD), i % OLD, n); } return b; }
export function cleanBag(v: unknown): string {
  if (typeof v === 'number') return fromNumber(v, 7, 18); if (typeof v !== 'string' || v.length % W || v.length > SN * LN * W) return '';
  let t = ''; for (let i = 0; i < v.length; i += W) { const p = v.slice(i, i + W); t += unpack(p).star ? p : '000'; } return trim(t);
}
/** ถุงรุ่นที่ดาวสูงสุด 4 มี 12 ชิ้น ใช้เลขฐาน 5 */
export const oldBag = (v: unknown) => (typeof v === 'number' ? fromNumber(v, 5, 12) : '');
export function bagCount(bag: string) { let n = 0; for (let s = 0; s < SN; s++) for (let l = 0; l < LN; l++) if (starOf(bag, s, l)) n++; return n; }
/** ทุกชิ้นที่ดาวเท่านี้ ใช้ในการทดสอบและเครื่องมือวัดความยาก */
export function fullBag(star = MAX_STAR, sets = SN) { let b = ''; for (let s = 0; s < sets; s++) for (let l = 0; l < LN; l++) b = withPiece(b, s, l, star); return b; }

// ---------- สิ่งที่ใส่อยู่: ต่อท้ายเลขชุดและสีใน shop.ts เพื่อนในห้องจึงเห็นโดยไม่ต้องส่งอะไรเพิ่ม ----------
const BASE = 324, HIDE = BASE * 125, flag = (wear: number, place: number) => Math.floor(wear / place) % 2 === 1, withFlag = (wear: number, place: number, on: boolean) => wear + (+on - +flag(wear, place)) * place;
/** ชิ้นตื่นพลัง จดเป็นบิตต่อท้ายสัตว์ขี่ ช่องละบิต คิดจากถุงเสมอ */
export const LIT = HIDE * 2 * MOUNTS.length;
/** สามช่องแรกใช้หลักฐาน 5 ชุดที่ 5 ขึ้นไปจดส่วนเกินเป็นบิตต่อท้าย เซฟเก่าจึงอ่านได้เหมือนเดิม (ใช้ได้ถึง 9 ชุด) */
const MORE = LIT * 8, more = (wear: number, slot: number) => +flag(wear, MORE * 2 ** slot);
/** ช่องที่ 4–8 อยู่หลังชุดของสายทวนและพู่กัน ช่องละหลักในฐาน 10 แล้วบิตตื่นพลังช่องละบิต */
export const EXTRA = MORE * 8 * 9; const E = LN - OLD, LIT2 = EXTRA * 10 ** E;
export const EXTRA_SIZE = 10 ** E * 2 ** E;
/** ชุดที่ใส่ในช่องนี้ นับจาก 1 ส่วน 0 คือไม่ใส่ */
export const gearOf = (wear: number, slot: number) => (slot < OLD ? (Math.floor(wear / (BASE * 5 ** slot)) % 5) + 5 * more(wear, slot) : Math.floor(wear / (EXTRA * 10 ** (slot - OLD))) % 10);
export const withGear = (wear: number, slot: number, set1: number) => (slot < OLD ? wear + ((set1 % 5) - (gearOf(wear, slot) % 5)) * BASE * 5 ** slot + (Math.floor(set1 / 5) - more(wear, slot)) * MORE * 2 ** slot : wear + (set1 - gearOf(wear, slot)) * EXTRA * 10 ** (slot - OLD));
/** ซ่อนไว้ให้เห็นชุดเต็มๆ พลังยังอยู่ */
export const hidden = (wear: number) => flag(wear, HIDE);
export const withHidden = (wear: number, on: boolean) => withFlag(wear, HIDE, on);
/** ชิ้นที่ต้องวาด */
export const seen = (wear: number, slot: number) => { const s = hidden(wear) ? 0 : gearOf(wear, slot); return s > SN ? 0 : s; };
const glow = (slot: number) => (slot < OLD ? LIT * 2 ** slot : LIT2 * 2 ** (slot - OLD));
export const lit = (wear: number, slot: number) => !!seen(wear, slot) && flag(wear, glow(slot));
export const withLit = (wear: number, slot: number, on: boolean) => withFlag(wear, glow(slot), on);
export function shine(bag: string, wear: number) { for (let l = 0; l < LN; l++) { const s = gearOf(wear, l); wear = withLit(wear, l, !!s && s <= SN && starOf(bag, s - 1, l) >= AWAKE); } return wear; }
/** ถอดชิ้นที่ไม่มีในถุง */
export function honestGear(bag: string, wear: number) { for (let l = 0; l < LN; l++) { const s = gearOf(wear, l); if (s && (s > SN || !starOf(bag, s - 1, l))) wear = withGear(wear, l, 0); } return shine(bag, wear); }

// ---------- พลัง: ข้อความเดียวที่ส่งให้ห้อง ช่องละ 4 ตัว คือชุดนับจาก 1 แล้วชิ้นนั้นแบบเดียวกับในถุง ----------
const CELL = W + 1, EMPTY = '0'.repeat(CELL);
export function powerOf(bag: string, wear: number) { let t = ''; for (let l = 0; l < LN; l++) { const s = gearOf(wear, l), p = s && s <= SN ? pieceOf(bag, s - 1, l) : NONE; t += p.star ? s + pack(p.star, p.opts) : EMPTY; } return /[1-9A-Z]/.test(t) ? t : ''; }
export function cleanPower(v: unknown): string { if (typeof v !== 'string' || v.length !== LN * CELL) return ''; let t = ''; for (let i = 0; i < v.length; i += CELL) { const s = Number(v[i]), ok = s >= 1 && s <= SN && s <= ROOM && unpack(v.slice(i + 1, i + CELL)).star; t += ok ? v.slice(i, i + CELL) : EMPTY; } return /[1-9A-Z]/.test(t) ? t : ''; }
/** ผลรวมของทุกชิ้น ออปชัน และชุด: hp กับ atk เป็นตัวคูณ */
export interface Kit extends SetBonus { hp: number; atk: number; /** ความแรงคริติคอลที่บวกเพิ่ม */ hard: number; boss: number; heal: number }
export const NO_KIT: Readonly<Kit> = { ...NO_BONUS, hp: 1, atk: 1, hard: 0, boss: 1, heal: 1 };
/** จำนวนชิ้นที่ใส่อยู่ของแต่ละชุด */
export function setCounts(v: string) { const n = SETS.map(() => 0); for (let l = 0; l < LN; l++) { const s = Number(v[l * CELL] ?? 0); if (s) n[s - 1]++; } return n; }
/** ได้โบนัสของชุดกี่ครั้ง */
export const setTimes = (n: number) => (n >= 6 ? 2 : n >= 3 ? 1 : 0);
export function kitOf(v: string): Kit {
  const k = { ...NO_KIT }; if (!v) return k; let cd = 0, guard = 0;
  SLOTS.forEach((s, l) => { const p = unpack(v.slice(l * CELL + 1, (l + 1) * CELL)), n = p.star; k.hp += s.hp * n; k.atk += s.atk * n; p.opts.slice(0, linesOf(n)).forEach((o) => { const { key, per } = OPTS[o], x = per * n; if (key === 'cd') cd += x; else if (key === 'guard') guard += x; else if (key === 'regen') k.regen += x / 10; else k[key] += x; }); });
  setCounts(v).forEach((n, i) => { const b = SETS[i].bonus; for (let t = setTimes(n); t > 0; t--) { k.crit += b.crit; k.cd *= b.cd; k.qi *= b.qi; k.hurt *= b.hurt; k.regen += b.regen; } });
  k.cd = Math.max(0.65, k.cd * (1 - cd)); k.hurt = Math.max(0.6, k.hurt * (1 - guard)); return k;
}

// ---------- ของรางวัล ----------
export interface Drop { set: number; slot: number; star: number; /** ดาวเดิม 0 = เพิ่งได้ */ was: number }
/** จำนวนชิ้นที่บอสดรอปต่อรอบ ด่านที่มีบอสสองตัวได้เพิ่มหนึ่งชิ้น */
export const dropCount = (stage: number, tier: number) => (tier >= 7 ? 4 : tier >= 4 ? 3 : 2) + ((STAGES[stage - 1]?.foes.length ?? 1) > 1 ? 1 : 0);
/** ชิ้นถัดไปที่จะได้: ชิ้นที่ยังไม่มีก่อน แล้วชิ้นที่ดาวน้อยสุดซึ่งยังต่ำกว่าระดับนี้ ครบแล้วคืน null */
function nextDrop(bag: string, stage: number, tier: number): Drop | null {
  const foes = STAGES[stage - 1]?.foes ?? [], top = Math.max(1, Math.min(MAX_STAR, tier)); let best: Drop | null = null;
  for (let slot = 0; slot < LN; slot++) for (const f of foes) { if (f > SN) continue; const was = starOf(bag, f - 1, slot); if (was < top && (!best || was < best.was)) best = { set: f - 1, slot, star: top, was }; }
  return best;
}
/** ทุกชิ้นที่จะได้ถ้าชนะ */
export function dropsOf(bag: string, stage: number, tier: number): Drop[] { const out: Drop[] = []; for (let i = dropCount(stage, tier); i > 0; i--) { const d = nextDrop(bag, stage, tier); if (!d) break; out.push(d); bag = withPiece(bag, d.set, d.slot, d.star); } return out; }
/** ละอองดาวต่อรอบ ช่องดรอปที่ไม่มีอะไรให้แล้วกลายเป็นละอองเพิ่ม */
export const dustOf = (stage: number, tier: number, got: number) => 2 + Math.ceil(tier / 2) + 4 * (dropCount(stage, tier) - got);
interface Bagged { bag: string; wear: number; dust: number }
/** รับของแล้วใส่ให้เลยถ้าช่องนั้นว่าง */
export function take<S extends Bagged>(s: S, stage: number, tier: number): { save: S; got: Drop[]; dust: number; /** ชิ้นที่ใส่ให้ */ worn: Drop[] } {
  const got = dropsOf(s.bag, stage, tier), dust = dustOf(stage, tier, got.length), worn = got.filter((d) => !gearOf(s.wear, d.slot)); let { bag, wear } = s;
  for (const d of got) { bag = withPiece(bag, d.set, d.slot, d.star); if (!gearOf(wear, d.slot)) wear = withGear(wear, d.slot, d.set + 1); }
  return { save: { ...s, bag, wear: shine(bag, wear), dust: s.dust + dust }, got, dust, worn: worn.filter((d) => gearOf(wear, d.slot) === d.set + 1) };
}
/** ใส่หรือถอด คืน null ถ้ายังไม่มีชิ้นนี้ */
export const putGear = <S extends Bagged>(s: S, set: number, slot: number): S | null => (starOf(s.bag, set, slot) ? { ...s, wear: shine(s.bag, withGear(s.wear, slot, gearOf(s.wear, slot) === set + 1 ? 0 : set + 1)) } : null);
/** ใส่ชิ้นที่ดาวมากสุดทุกช่อง ดาวเท่ากันเลือกชุดที่มีหลายชิ้นกว่า แล้วชิ้นที่ใส่อยู่ */
export function wearBest<S extends Bagged>(s: S): S {
  let wear = s.wear; const top = SLOTS.map((_, l) => Math.max(...SETS.map((_, a) => starOf(s.bag, a, l)))), n = SETS.map((_, a) => top.filter((t, l) => t && starOf(s.bag, a, l) === t).length);
  top.forEach((t, l) => { if (!t) return; let best = -1; SETS.forEach((_, a) => { if (starOf(s.bag, a, l) !== t) return; const d = best < 0 ? 1 : n[a] - n[best]; if (d > 0 || (!d && gearOf(s.wear, l) === a + 1)) best = a; }); wear = withGear(wear, l, best + 1); });
  return { ...s, wear: shine(s.bag, wear) };
}
/** เปลี่ยนออปชันหนึ่งบรรทัด ถ้าแบบนั้นอยู่บรรทัดอื่นของชิ้นนี้แล้วจะสลับที่กัน คืน null ถ้าทำไม่ได้ */
export function tune<S extends Bagged>(s: S, set: number, slot: number, line: number, opt: number): S | null {
  const p = pieceOf(s.bag, set, slot); if (line < 0 || line >= linesOf(p.star) || !OPTS[opt] || p.opts[line] === opt || s.dust < TUNE) return null;
  const o = [...p.opts], j = o.indexOf(opt); if (j >= 0) o[j] = o[line]; o[line] = opt; return { ...s, bag: withPiece(s.bag, set, slot, p.star, o), dust: s.dust - TUNE };
}
/** ให้ย้อนหลังจากสถิติ: ด่านกับระดับที่เคยชนะ อย่างละหนึ่งรอบ ไม่ให้ละอองดาว */
export function pastGear<S extends Bagged>(s: S, b: Book): S { for (const k of Object.keys(b).sort((x, y) => Number(x.split('-')[1]) - Number(y.split('-')[1]) || x.localeCompare(y))) { const [stage, tier] = k.split('-').map(Number); s = { ...take(s, stage, tier).save, dust: s.dust }; } return s; }
