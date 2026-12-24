import { describe, expect, it } from 'vitest';
import { beat, cleanBook, recOf, teamText } from '../shared/record';

const R = (t: number, who = ['ปอนด์', 'ตี๋'], ai = 0) => ({ t, who, ai });
describe('สถิติเวลา', () => {
  it('ครั้งแรกเป็นสถิติเสมอ เร็วกว่าเท่านั้นถึงทำลายได้', () => {
    const a = beat({}, 1, 2, R(300)); expect(a.best).toBe(true); expect(a.old).toBeNull();
    expect(beat(a.book, 1, 2, R(300)).best).toBe(false); expect(recOf(beat(a.book, 1, 2, R(400)).book, 1, 2)!.t).toBe(300);
    const b = beat(a.book, 1, 2, R(250, ['ปอนด์'], 2)); expect(b.best).toBe(true); expect(b.old!.t).toBe(300); expect(recOf(b.book, 1, 2)).toEqual(R(250, ['ปอนด์'], 2));
  });
  it('แยกตามด่านและระดับ', () => { const b = beat(beat({}, 1, 1, R(200)).book, 2, 1, R(500)).book; expect(recOf(b, 1, 1)!.t).toBe(200); expect(recOf(b, 2, 1)!.t).toBe(500); expect(recOf(b, 1, 2)).toBeNull(); });
  it('ข้อมูลเสียทิ้งเฉพาะช่องที่เสีย', () => {
    for (const x of [null, 5, 'a', []]) expect(cleanBook(x)).toEqual({});
    expect(cleanBook({ '1-1': R(200), '1-2': R(-1), '1-3': { t: 9 }, '9-9': R(5), '2-1': { t: 80.4, who: ['ก', 3], ai: 99 } })).toEqual({ '1-1': R(200), '2-1': R(80, ['ก'], 3) });
  });
  it('บอกว่าใครทำไว้', () => { expect(teamText(R(9))).toBe('ปอนด์, ตี๋'); expect(teamText(R(9, ['ปอนด์'], 2))).toBe('ปอนด์, AI 2 ตัว'); });
});
