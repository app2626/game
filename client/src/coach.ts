import { button, el } from './dom';
import { store } from './store';

export type Lesson = 'move' | 'atk' | 'skill' | 'dodge';
interface See { foe: boolean; danger: boolean }
const STEPS: { k: Lesson; when(s: See): boolean; touch: string; keys: string }[] = [
  { k: 'move', when: () => true, touch: 'ลากนิ้วฝั่งซ้ายของจอเพื่อเดินไปหาแสงทอง', keys: 'กด W A S D เดินไปหาแสงทอง' },
  { k: 'dodge', when: (s) => s.danger, touch: 'เห็นพื้นแดงให้รีบออก กดปุ่มที่กะพริบเพื่อหลบ', keys: 'เห็นพื้นแดงให้รีบออก กด Space เพื่อหลบ' },
  { k: 'atk', when: (s) => s.foe, touch: 'กดปุ่มใหญ่ค้างไว้เพื่อโจมตี ตัวละครเล็งให้เอง', keys: 'คลิกค้างไว้เพื่อโจมตี ตัวละครเล็งให้เอง' },
  { k: 'skill', when: (s) => s.foe, touch: 'กดปุ่มที่กะพริบเพื่อใช้ท่าพิเศษ', keys: 'กด 1 2 3 เพื่อใช้ท่าพิเศษ' },
];
export const coachDone = () => store.get('coach') === '1';
export const coachAgain = () => store.set('coach', '0');

/** สอนเล่นสั้นๆ ในรอบแรก บอกทีละอย่างตอนที่ต้องใช้จริง */
export class Coach {
  root: HTMLElement; private p = el('p'); private did = new Set<Lesson>(); private now: Lesson | null = null; private walked = 0; private hits = 0; private rest = 0; over = coachDone();
  constructor(private touch: boolean, private light: (k: Lesson | null) => void, private end: () => void) {
    this.root = el('div', 'coach', [this.p, button('', 'ข้าม', () => this.finish(false))], { role: 'status' }); this.root.hidden = true;
  }
  walk(d: number) { if (!this.over && (this.walked += d) > 5) this.done('move'); }
  used(k: string, foe: boolean) { if (this.over) return; if (k === 'dodge') this.done('dodge'); else if (k !== 'atk') { if (foe) this.done('skill'); } else if (foe && ++this.hits >= 3) this.done('atk'); }
  private done(k: Lesson) { if (this.did.has(k)) return; this.did.add(k); if (this.now === k) { this.show(null); this.rest = 0.8; } if (this.did.size === STEPS.length) this.finish(true); }
  private finish(all: boolean) { if (this.over) return; this.over = true; store.set('coach', '1'); this.show(null); if (all) this.end(); }
  private show(k: Lesson | null) { if (k === this.now) return; this.now = k; this.light(k); this.root.hidden = !k; const s = STEPS.find((x) => x.k === k); if (s) this.p.textContent = this.touch ? s.touch : s.keys; }
  /** busy = ล้ม จบรอบ หรือเปิด Auto อยู่ */
  tick(dt: number, s: See, busy: boolean) { if (this.over) return; this.rest -= dt; if (busy) return this.show(null); if (this.rest > 0) return; const n = STEPS.find((x) => !this.did.has(x.k) && x.when(s)); if (n) this.show(n.k); else if (this.now !== 'dodge' && !s.foe) this.show(null); }
}
