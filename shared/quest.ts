/** ภารกิจประจำวัน: วันละ 3 ข้อ เหมือนกันทั้งแก๊ง เลือกจากวันที่ล้วนๆ ไม่ต้องถามเซิร์ฟเวอร์ */
import { CLASSES, CLASS_IDS, STAGES, type ClassId } from './data';

/** ผลของรอบที่เพิ่งจบ ในมุมของผู้เล่นคนหนึ่ง */
export interface Round { win: boolean; stage: number; cls: ClassId; /** เพื่อนที่เป็นคนจริง ไม่นับตัวเอง */ friends: number; /** วินาทีที่ใช้ */ time: number }
export interface Quest { text: string; goal: number; jade: number; hit: (r: Round) => boolean }
/** ความคืบหน้าของวันนั้น */
export interface Day { d: number; n: number[] }

/** เวลาที่ถือว่าชนะเร็ว ทีมทั่วไปใช้ราว 4.5–6 นาที */
export const FAST = 480;
/** วันใหม่เริ่มเที่ยงคืน UTC คือ 07:00 น. ที่ไทย พร้อมกับโควตาเซิร์ฟเวอร์ */
export const dayOf = (ms: number) => Math.floor(ms / 864e5);

const PLAY: Quest[] = [
  { text: 'ชนะ 1 รอบ ด่านไหนก็ได้', goal: 1, jade: 60, hit: (r) => r.win },
  { text: 'ลุยจบ 2 รอบ แพ้ก็นับ', goal: 2, jade: 60, hit: () => true },
];
const TRY: Quest[] = [
  ...CLASS_IDS.map((c): Quest => ({ text: `ชนะด้วยสาย${CLASSES[c].role}`, goal: 1, jade: 80, hit: (r) => r.win && r.cls === c })),
  ...STAGES.map((s, i): Quest => ({ text: `ชนะด่าน${s.name}`, goal: 1, jade: 80, hit: (r) => r.win && r.stage === i + 1 })),
];
const GANG: Quest[] = [
  { text: 'ลุยจบ 1 รอบกับเพื่อนจริง', goal: 1, jade: 100, hit: (r) => r.friends > 0 },
  { text: `ชนะภายใน ${FAST / 60} นาที`, goal: 1, jade: 100, hit: (r) => r.win && r.time <= FAST },
];
const at = <T>(a: T[], d: number) => a[((d % a.length) + a.length) % a.length];
/** ก้าวทีละ 5 สายกับด่านจะได้สลับกัน ตัวเลขนี้ต้องไม่มีตัวหารร่วมกับจำนวนข้อใน TRY ไม่งั้นจะวนไม่ครบ */
export const questsOf = (d: number): Quest[] => [at(PLAY, d), at(TRY, d * 5), at(GANG, Math.floor(d / 2))];

/** อ่านจากที่เก็บในเครื่อง ค่าเพี้ยนหรือของเมื่อวานถือว่าเริ่มใหม่ */
export function cleanDay(raw: unknown, d: number): Day {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, n = Array.isArray(o.n) && o.d === d ? o.n : [];
  return { d, n: questsOf(d).map((q, i) => (Number.isInteger(n[i]) ? Math.max(0, Math.min(q.goal, n[i] as number)) : 0)) };
}
/** นับรอบที่จบ คืนความคืบหน้าใหม่กับข้อที่เพิ่งสำเร็จในรอบนี้ ข้อที่สำเร็จไปแล้วไม่ให้ซ้ำ */
export function count(day: Day, r: Round): { day: Day; done: Quest[] } {
  const done: Quest[] = [], n = questsOf(day.d).map((q, i) => { const was = day.n[i]; if (was >= q.goal || !q.hit(r)) return was; if (was + 1 >= q.goal) done.push(q); return was + 1; });
  return { day: { d: day.d, n }, done };
}
