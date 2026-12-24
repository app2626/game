import { describe, expect, it } from 'vitest';
import { FAST, cleanDay, count, dayOf, questsOf, type Round } from '../shared/quest';
import { CLASS_IDS, STAGES } from '../shared/data';

const D = 20811, win = (o: Partial<Round> = {}): Round => ({ win: true, stage: 1, cls: 'sword', friends: 0, time: 300, ...o });
const ROUNDS = CLASS_IDS.flatMap((cls) => STAGES.map((_, i) => win({ cls, stage: i + 1, friends: 1 })));

describe('ภารกิจประจำวัน', () => {
  it('วันใหม่เริ่ม 07:00 น. เวลาไทย', () => {
    const t = (s: string) => dayOf(Date.parse(s)); expect(t('2026-12-25T06:59:59+07:00')).toBe(t('2026-12-24T07:00:00+07:00')); expect(t('2026-12-25T07:00:00+07:00')).toBe(t('2026-12-25T06:59:59+07:00') + 1);
  });
  it('ทุกวันมี 3 ข้อที่ทำได้จริง และในสองสัปดาห์เจอครบทุกสายทุกด่าน', () => {
    const seen = new Set<string>();
    for (let d = D; d < D + 14; d++) { const q = questsOf(d); expect(q).toHaveLength(3); for (const x of q) { seen.add(x.text); expect(ROUNDS.some(x.hit)).toBe(true); expect(x.jade).toBeGreaterThan(0); } expect(questsOf(d).map((x) => x.text)).toEqual(q.map((x) => x.text)); }
    expect(seen.size).toBe(2 + CLASS_IDS.length + STAGES.length + 2);
  });
  it('ได้รางวัลครั้งเดียวต่อข้อ แม้เล่นซ้ำทั้งวัน', () => {
    for (let d = D; d < D + 14; d++) { let day = cleanDay(null, d), got = 0; for (let k = 0; k < 3; k++) for (const r of ROUNDS) { const c = count(day, r); day = cleanDay(JSON.parse(JSON.stringify(c.day)), d); got += c.done.reduce((a, q) => a + q.jade, 0); } expect(got).toBe(questsOf(d).reduce((a, q) => a + q.jade, 0)); }
  });
  it('แพ้นับเฉพาะข้อที่บอกว่านับ และชนะช้าไม่ผ่านข้อจับเวลา', () => {
    for (let d = D; d < D + 14; d++) questsOf(d).forEach((q) => { if (q.text.startsWith('ชนะ')) expect(ROUNDS.some((r) => q.hit({ ...r, win: false }))).toBe(false); if (q.text.includes('นาที')) { expect(q.hit(win({ time: FAST }))).toBe(true); expect(q.hit(win({ time: FAST + 1 }))).toBe(false); } if (q.text.includes('เพื่อนจริง')) expect(q.hit(win())).toBe(false); });
  });
  it('ของเมื่อวานหรือค่าเพี้ยนเริ่มใหม่', () => {
    for (const raw of [null, 5, 'x', { d: D - 1, n: [1, 1, 1] }, { d: D, n: 'abc' }, { d: D, n: [-3, NaN, '1'] }]) expect(cleanDay(raw, D)).toEqual({ d: D, n: [0, 0, 0] });
    expect(cleanDay({ d: D, n: [99, 99, 99] }, D).n).toEqual(questsOf(D).map((q) => q.goal));
  });
});
