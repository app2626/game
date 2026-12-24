import { describe, expect, it } from 'vitest';
import { ARENA, clampWalk, pathHalf, pathX, WAVES } from '../shared/world';
import { partyScale, waveSize } from '../shared/data';

describe('จำนวนคนในปาร์ตี้', () => {
  it('คูณ HP ศัตรูตามแบบเกม', () => {
    expect(partyScale(1)).toBe(1);
    expect(partyScale(4)).toBeCloseTo(3.85);
    expect(waveSize(1)).toBe(6);
    expect(waveSize(4)).toBe(12);
  });
});
describe('ขอบแผนที่', () => {
  it('จุดบนทางเดินไม่ถูกขยับ', () => {
    for (const w of WAVES) expect(clampWalk(w.x, w.z)).toEqual([w.x, w.z]);
  });
  it('จุดนอกทางถูกดึงกลับมาที่ขอบ', () => {
    const [x, z] = clampWalk(10, -30);
    expect(z).toBe(-30);
    expect(x).toBeCloseTo(pathX(-30) + pathHalf(-30));
  });
  it('ลานบอสเดินได้เต็มวง และออกนอกวงไม่ได้', () => {
    const inside: [number, number] = [ARENA.x + ARENA.r - 0.1, ARENA.z];
    expect(clampWalk(...inside)).toEqual(inside);
    const [x, z] = clampWalk(ARENA.x, ARENA.z - 50);
    expect(Math.hypot(x - ARENA.x, z - ARENA.z)).toBeCloseTo(ARENA.r);
  });
  it('ผลลัพธ์อยู่ในพื้นที่เดินได้เสมอ', () => {
    for (let i = 0; i < 500; i++) {
      const p = clampWalk(Math.sin(i * 7) * 80, Math.cos(i * 3) * 160);
      const q = clampWalk(...p);
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThan(1e-6);
    }
  });
  it('ตำแหน่งเสียกลับไปจุดเริ่ม', () => {
    expect(clampWalk(NaN, 3)).toEqual([0, 0]);
    expect(clampWalk(3, Infinity)).toEqual([0, 0]);
  });
});
