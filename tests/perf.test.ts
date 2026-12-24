import { describe, expect, it } from 'vitest';
import { rate } from '../client/src/perf';

const of = (...p: [number, number][]) => { const g = new Uint32Array(251); let n = 0, sum = 0; for (const [ms, k] of p) { g[ms] += k; n += k; sum += ms * k; } return rate(g, n, sum); };
describe('ผลวัดความลื่น', () => {
  it('ลื่นสม่ำเสมอ ค่าเฉลี่ยกับช่วงช้าใกล้กัน', () => { expect(of([16, 1000])).toEqual({ avg: 63, low: 63 }); });
  it('กระตุกบ่อยพอจะเห็นในช่วงช้า กระตุกครั้งเดียวไม่ทำให้ตัวเลขเพี้ยน', () => {
    expect(of([16, 900], [100, 100]).low).toBe(10); expect(of([16, 999], [250, 1]).low).toBeGreaterThan(55);
  });
});
