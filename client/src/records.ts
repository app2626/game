/** สมุดสถิติในเครื่องนี้ */
import { beat, cleanBook, recOf, teamText, type Rec } from '../../shared/record';
import { mmss } from './dom';
import { store } from './store';

export function book() { try { return cleanBook(JSON.parse(store.get('rec') ?? 'null')); } catch { return {}; } }
/** จดเวลาหลังชนะ คืนข้อความไว้บอกในหน้าสรุป */
export function note(stage: number, tier: number, r: Rec): string {
  const x = beat(book(), stage, tier, r); if (!x.best) return `สถิติเร็วสุดของด่านนี้ ${mmss(x.old!.t)} นาที`;
  store.set('rec', JSON.stringify(x.book)); return x.old ? `ทำลายสถิติ! เร็วขึ้น ${mmss(x.old.t - x.book[`${stage}-${tier}`].t)} นาที` : 'บันทึกสถิติแรกของด่านนี้แล้ว';
}
export function bestText(stage: number, tier: number) { const r = recOf(book(), stage, tier); return r ? `เร็วสุด ${mmss(r.t)} นาที · ${teamText(r)}` : 'ยังไม่มีสถิติในด่านและระดับนี้'; }

/** เวลาแข่งควบเร็วสุดของแต่ละสนาม ละเอียดถึงทศนิยมหนึ่งตำแหน่ง */
export const lapTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const laps = (): Record<string, number> => { try { const o = JSON.parse(store.get('laps') ?? '{}') as Record<string, unknown>; return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] > 0 && e[1] < 600)); } catch { return {}; } };
export const lapText = (stage: number) => { const t = laps()[stage]; return t ? `เวลาเร็วสุดของคุณในสนามนี้ ${lapTime(t)} นาที` : 'ยังไม่มีเวลาในสนามนี้'; };
export function noteLap(stage: number, t: number): string {
  const all = laps(), old = all[stage]; if (old && t >= old) return `เวลาเร็วสุดของคุณในสนามนี้ ${lapTime(old)} นาที`;
  store.set('laps', JSON.stringify({ ...all, [stage]: t })); return old ? `ทำลายสถิติ! เร็วขึ้น ${(old - t).toFixed(1)} วินาที` : 'บันทึกเวลาแรกของสนามนี้แล้ว';
}

/** ชนะ-แพ้ในโหมดประลอง เก็บไว้ดูเอง */
const duels = (): [number, number] => { try { const a = JSON.parse(store.get('duels') ?? '[0,0]') as unknown; return Array.isArray(a) && a.length === 2 && a.every((n) => Number.isInteger(n) && n >= 0) ? (a as [number, number]) : [0, 0]; } catch { return [0, 0]; } };
export const duelText = () => { const [w, n] = duels(); return n ? `คุณชนะประลอง ${w} จาก ${n} นัด` : 'ยังไม่เคยลงประลอง'; };
export function noteDuel(won: boolean) { const [w, n] = duels(); store.set('duels', JSON.stringify([w + +won, n + 1])); return duelText(); }
