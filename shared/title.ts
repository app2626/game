/** ฉายา: ปลดล็อกจากผลงาน โชว์ใต้ชื่อ ไม่เพิ่มพลัง เก็บในเซฟเป็นบิต ลำดับในรายการนี้จึงห้ามสลับ เพิ่มได้ต่อท้ายเท่านั้น */
import { STAGES } from './data';
import type { Round } from './quest';
import type { Rec, Book } from './record';

/** ผลของรอบที่เพิ่งจบ พร้อมรายละเอียดที่ฉายาใช้ */
export interface Feat extends Round { tier: number; ai: number; /** ครั้งที่เจ็บตัว Infinity = เห็นไม่ครบทั้งรอบ */ hurts: number; /** ครั้งที่ชุบเพื่อนลุก */ revives: number; /** กติกาพิเศษที่เปิด 0 = ปกติ */ mod: number; /** มีเมื่อเป็นรอบแข่งควบ ฉายาล้มบอสจะไม่นับรอบแบบนี้ */ race?: Raced; /** มีเมื่อเป็นนัดประลอง */ duel?: Dueled }
/** cup = อันดับรวมตอนจบถ้วย */
export interface Raced { place: number; people: number; cup?: number }
/** clean = ชนะโดยไม่เสียยก, rivals = คนจริงที่อยู่ฝั่งตรงข้าม */
export interface Dueled { clean: boolean; rivals: number }
interface Has { lv: number; w: number; tt: number }
export interface Title { name: string; how: string; /** ฉายาชั้นสูง ใช้สีทอง */ top?: boolean; won?: (r: Feat) => boolean; raced?: (r: Raced) => boolean; dueled?: (r: Dueled) => boolean; has?: (s: Has) => boolean }

/** จำลองแล้ว ทีมเลเวล 1 ใช้ราว 5 นาทีและโดน 1–20 ครั้ง ถ้าตั้งหลวมกว่านี้ เลเวล 12 กลับไปเล่นระดับ 1 จะได้แทบทุกรอบ */
export const WIND = 180, SHADOW = 2, MEDIC = 3;
const boss = (stage: number, name: string): Title => ({ name, how: `ชนะด่าน${STAGES[stage - 1].name}`, won: (r) => r.stage === stage });
export const TITLES: Title[] = [
  boss(1, 'ผู้พิชิตพยัคฆ์'), boss(2, 'ผู้ล่าจิ้งจอก'), boss(3, 'ผู้สยบสองอสูร'), boss(4, 'ผู้ปราบมังกร'),
  { name: 'สหายร่วมรบ', how: 'ชนะพร้อมเพื่อนจริง', won: (r) => r.friends > 0 },
  { name: 'แก๊งเมฆา', how: 'ชนะพร้อมเพื่อนจริงครบ 4 คน', won: (r) => r.friends >= 3 },
  { name: 'หนึ่งเดียวสยบฟ้า', how: 'ชนะคนเดียว ไม่มีเพื่อน AI', won: (r) => !r.friends && !r.ai },
  { name: 'มือชุบชีวิต', how: `ชุบเพื่อน ${MEDIC} ครั้งในรอบที่ชนะ`, won: (r) => r.revives >= MEDIC },
  { name: 'ดั่งสายลม', how: `ชนะภายใน ${WIND / 60} นาที`, won: (r) => r.time <= WIND },
  { name: 'เงาไร้รอย', how: `ชนะโดยโดนโจมตีไม่เกิน ${SHADOW} ครั้ง`, won: (r) => r.hurts <= SHADOW },
  { name: 'เจ้าศาสตรา', how: 'ตีบวกอาวุธถึง +10', has: (s) => s.w >= 10 },
  { name: 'เหนือสวรรค์', how: 'ชนะความยากระดับ 4', top: true, won: (r) => r.tier >= 4 },
  { name: 'เซียนไร้เทียมทาน', how: 'ถึงเลเวล 20', top: true, has: (s) => s.lv >= 20 },
  { name: 'เจ้ายุทธภพ', how: 'มีฉายาล้มบอสสี่ด่านแรกครบ', top: true, has: (s) => (s.tt & 15) === 15 },
  { name: 'ผู้ฝืนชะตา', how: 'ชนะโดยเปิดกติกาพิเศษ', won: (r) => r.mod > 0 },
  boss(5, 'ผู้ดับเพลิงอเวจี'),
  { name: 'เทพเหนือเมฆา', how: 'ถึงเลเวล 40', top: true, has: (s) => s.lv >= 40 },
  { name: 'ผู้พิชิตเก้าชั้นฟ้า', how: 'ชนะความยากระดับ 6', top: true, won: (r) => r.tier >= 6 },
  { name: 'อาชาไร้เงา', how: 'เข้าเส้นชัยที่ 1 ในโหมดแข่งควบ', raced: (r) => r.place === 1 && r.people > 1 },
  { name: 'แชมป์ถ้วยเมฆา', how: 'ได้คะแนนรวมที่ 1 ในถ้วยแข่ง 3 สนาม', top: true, raced: (r) => r.cup === 1 && r.people > 1 },
  boss(6, 'ผู้พิชิตบาดาล'),
  { name: 'เจ้าลานประลอง', how: 'ชนะประลองโดยไม่เสียยกเลย', dueled: (r) => r.clean },
  { name: 'หนึ่งในใต้หล้า', how: 'ชนะประลองที่มีเพื่อนจริงอยู่ฝั่งตรงข้าม', top: true, dueled: (r) => r.rivals > 0 },
  boss(7, 'ผู้ปลดนามเงา'),
  { name: 'แปดเซียนเมฆา', how: 'ชนะพร้อมเพื่อนจริงครบ 8 คน', top: true, won: (r) => r.friends >= 7 },
  { name: 'ผู้อยู่เหนือกาลเวลา', how: 'ถึงเลเวล 100', top: true, has: (s) => s.lv >= 100 },
  { name: 'จอมสวรรค์สิบชั้น', how: 'ชนะความยากระดับ 10', top: true, won: (r) => r.tier >= 10 },
  boss(8, 'ผู้คืนอรุณ'),
];
const ALL = 2 ** TITLES.length - 1;

/** เลขฉายานับจาก 1 ส่วน 0 คือไม่ใส่ */
export const titleOf = (n: number): Title | null => TITLES[n - 1] ?? null;
export const cleanTitle = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && titleOf(n) ? n : 0);
export const cleanTitles = (m: unknown): number => (typeof m === 'number' && Number.isFinite(m) && m > 0 ? Math.floor(m) & ALL : 0);
export const hasTitle = (mask: number, n: number) => n > 0 && (mask & (1 << (n - 1))) !== 0;
export const titleCount = (mask: number) => TITLES.filter((_, i) => hasTitle(mask, i + 1)).length;

/** ให้ฉายาที่ถึงเกณฑ์ คืนเซฟใหม่กับเลขที่เพิ่งได้ ถ้ายังไม่เคยมีฉายาเลยใส่ให้ทันที */
export function award<S extends Has & { tw: number }>(s: S, rounds: Feat[] = []): { save: S; got: number[] } {
  const got: number[] = []; let tt = s.tt;
  TITLES.forEach((t, i) => { if (!hasTitle(tt, i + 1) && (rounds.some((r) => r.win && (r.race ? t.raced?.(r.race) : r.duel ? t.dueled?.(r.duel) : t.won?.(r))) || t.has?.({ ...s, tt }))) { tt |= 1 << i; got.push(i + 1); } });
  return { save: got.length ? { ...s, tt, tw: s.tt ? s.tw : got[got.length - 1] } : s, got };
}
/** สถิติเวลาที่จดไว้ก่อนมีฉายา ใช้ให้ฉายาย้อนหลัง เรื่องที่สถิติไม่ได้จดถือว่าไม่ผ่าน */
export const pastFeats = (b: Book): Feat[] => Object.entries(b).map(([k, r]: [string, Rec]) => { const [stage, tier] = k.split('-').map(Number); return { win: true, stage, tier, cls: 'sword', friends: Math.max(0, r.who.length - 1), ai: r.ai, time: r.t, hurts: Infinity, revives: 0, mod: 0 }; });
