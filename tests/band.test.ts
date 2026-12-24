import { describe, expect, it } from 'vitest';
import { SHEETS, semi } from '../client/src/band';

describe('โน้ตเพลง', () => {
  it('ขั้นเสียงไล่ถูกทั้งขึ้นและลง', () => { expect([-1, 0, 1, 4, 5, 7].map(semi)).toEqual([-3, 0, 2, 9, 12, 16]); });
  for (const [name, s] of Object.entries(SHEETS)) it(`${name}: ทำนองครบทุกคอร์ด อยู่ในห้อง และไม่ทับกัน`, () => {
    expect(s.lead.length).toBe(8); expect(s.chords.length).toBe(8);
    for (const bar of s.lead) { let end = 0; for (const [at, deg, len] of bar) { expect(at).toBeGreaterThanOrEqual(end); end = at + len; expect(end).toBeLessThanOrEqual(16); expect(deg).toBeGreaterThanOrEqual(4); expect(deg).toBeLessThanOrEqual(11); } }
  });
});
