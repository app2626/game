/** ตัวนับคอมโบ: นับทุกครั้งที่เราตีโดน เว้นเกิน 3 วินาทีเริ่มนับใหม่ */
export const COMBO_GAP = 3;
const WORDS: [number, string][] = [[100, 'สะท้านฟ้า!'], [60, 'ไร้ผู้ต้าน!'], [30, 'ดุดัน!'], [10, 'ต่อเนื่อง!']];
export class Combo {
  n = 0; best = 0; private at = -99;
  hit(t: number) { this.n = t - this.at <= COMBO_GAP ? this.n + 1 : 1; this.at = t; this.best = Math.max(this.best, this.n); return this.n; }
  /** เวลาที่เหลือก่อนคอมโบขาด 0–1 */
  left(t: number) { const k = 1 - (t - this.at) / COMBO_GAP; if (k <= 0) this.n = 0; return Math.max(0, k); }
  word() { return WORDS.find(([n]) => this.n >= n)?.[1] ?? ''; }
}
