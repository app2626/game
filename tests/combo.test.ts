import { expect, it } from 'vitest';
import { Combo } from '../client/src/combo';
it('คอมโบต่อเนื่องเมื่อตีทันเวลา ขาดเมื่อเว้นนาน และจำค่าสูงสุด', () => {
  const c = new Combo(); for (let i = 0; i < 12; i++) c.hit(i * 0.6); expect(c.n).toBe(12); expect(c.word()).toBe('ต่อเนื่อง!'); expect(c.left(6.6)).toBe(1);
  expect(c.left(8.1)).toBeCloseTo(0.5); expect(c.left(20)).toBe(0); expect(c.n).toBe(0); expect(c.hit(20)).toBe(1); expect(c.word()).toBe(''); expect(c.best).toBe(12);
});
