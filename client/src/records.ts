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
