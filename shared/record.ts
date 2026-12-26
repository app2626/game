/** สถิติเวลาเร็วสุดของแต่ละด่านและระดับ เก็บในเครื่องผู้เล่น */
import { MAX_BOTS, MAX_PARTY, STAGES, TIERS } from './data';

export interface Rec { /** วินาที */ t: number; /** ชื่อคนจริงในทีม */ who: string[]; /** จำนวนเพื่อน AI */ ai: number }
export type Book = Record<string, Rec>;
const key = (stage: number, tier: number) => `${stage}-${tier}`;
export const recOf = (b: Book, stage: number, tier: number): Rec | null => b[key(stage, tier)] ?? null;

/** อ่านของที่เก็บไว้ ช่องไหนเพี้ยนทิ้งเฉพาะช่องนั้น */
export function cleanBook(raw: unknown): Book {
  const out: Book = {}; if (!raw || typeof raw !== 'object') return out; const o = raw as Record<string, Partial<Rec> | null>;
  for (let s = 1; s <= STAGES.length; s++) for (let n = 1; n <= TIERS.length; n++) {
    const r = o[key(s, n)]; if (!r || typeof r.t !== 'number' || !(r.t > 0 && r.t < 36000) || !Array.isArray(r.who)) continue;
    out[key(s, n)] = { t: Math.round(r.t), who: r.who.filter((x): x is string => typeof x === 'string').slice(0, MAX_PARTY).map((x) => x.slice(0, 48)), ai: Math.max(0, Math.min(MAX_BOTS, Math.floor(Number(r.ai)) || 0)) };
  }
  return out;
}
/** ชนะแล้วเทียบกับสถิติเดิม เวลาเท่ากันไม่นับว่าทำลาย */
export function beat(b: Book, stage: number, tier: number, r: Rec): { book: Book; old: Rec | null; best: boolean } {
  const old = recOf(b, stage, tier), best = !old || r.t < old.t; return { book: best ? cleanBook({ ...b, [key(stage, tier)]: r }) : b, old, best };
}
export const teamText = (r: Rec) => [...r.who, r.ai > 0 && `AI ${r.ai} ตัว`].filter(Boolean).join(', ');
