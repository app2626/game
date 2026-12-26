import { describe, expect, it } from 'vitest';
import { cleanSave, decodeSave, encodeSave, NEW_SAVE } from '../shared/progress';
import { VERSION, parseClientMsg } from '../shared/protocol';
import { cleanBook } from '../shared/record';
import { Sim } from '../shared/sim';
import { SHADOW, TITLES, WIND, award, cleanTitles, hasTitle, pastFeats, titleCount, type Feat } from '../shared/title';
import { Hits } from '../client/src/hits';

const feat = (o: Partial<Feat> = {}): Feat => ({ win: true, stage: 1, tier: 1, cls: 'sword', friends: 1, ai: 1, time: 300, hurts: 20, revives: 0, mod: 0, ...o });
const names = (got: number[]) => got.map((n) => TITLES[n - 1].name);
describe('ฉายา', () => {
  it('ลำดับห้ามเปลี่ยน เพราะเซฟเก็บเป็นตำแหน่ง', () => expect(TITLES.map((t) => t.name)).toEqual(['ผู้พิชิตพยัคฆ์', 'ผู้ล่าจิ้งจอก', 'ผู้สยบสองอสูร', 'ผู้ปราบมังกร', 'สหายร่วมรบ', 'แก๊งเมฆา', 'หนึ่งเดียวสยบฟ้า', 'มือชุบชีวิต', 'ดั่งสายลม', 'เงาไร้รอย', 'เจ้าศาสตรา', 'เหนือสวรรค์', 'เซียนไร้เทียมทาน', 'เจ้ายุทธภพ', 'ผู้ฝืนชะตา', 'ผู้ดับเพลิงอเวจี', 'เทพเหนือเมฆา', 'ผู้พิชิตเก้าชั้นฟ้า', 'อาชาไร้เงา', 'แชมป์ถ้วยเมฆา', 'ผู้พิชิตบาดาล', 'เจ้าลานประลอง', 'หนึ่งในใต้หล้า', 'ผู้ปลดนามเงา', 'แปดเซียนเมฆา', 'ผู้อยู่เหนือกาลเวลา', 'จอมสวรรค์สิบชั้น', 'ผู้คืนอรุณ']));
  it('แต่ละเงื่อนไขให้ฉายาตรงอัน', () => {
    const got = (o: Partial<Feat>) => names(award({ ...NEW_SAVE }, [feat(o)]).got);
    expect(got({})).toEqual(['ผู้พิชิตพยัคฆ์', 'สหายร่วมรบ']); expect(got({ stage: 4, friends: 0 })).toEqual(['ผู้ปราบมังกร']);
    expect(got({ friends: 3, ai: 0 })).toContain('แก๊งเมฆา'); expect(got({ friends: 0, ai: 0 })).toContain('หนึ่งเดียวสยบฟ้า'); expect(got({ revives: 3 })).toContain('มือชุบชีวิต'); expect(got({ time: WIND })).toContain('ดั่งสายลม');
    expect(got({ hurts: SHADOW })).toContain('เงาไร้รอย'); expect(got({ hurts: Infinity })).not.toContain('เงาไร้รอย'); expect(got({ tier: 4 })).toContain('เหนือสวรรค์'); expect(got({ tier: 5 })).not.toContain('ผู้พิชิตเก้าชั้นฟ้า'); expect(got({ tier: 6 })).toContain('ผู้พิชิตเก้าชั้นฟ้า'); expect(names(award({ ...NEW_SAVE, lv: 40 }, []).got)).toEqual(expect.arrayContaining(['เซียนไร้เทียมทาน', 'เทพเหนือเมฆา']));
  });
  it('แพ้ไม่ได้อะไร', () => expect(award({ ...NEW_SAVE }, [feat({ win: false, friends: 3, tier: 4, hurts: 0, time: 60, revives: 9 })]).got).toEqual([]));
  it('ครบสี่ด่านได้เจ้ายุทธภพทันที และไม่ให้ซ้ำ', () => { const a = award({ ...NEW_SAVE }, [1, 2, 3, 4].map((stage) => feat({ stage }))); expect(names(a.got)).toContain('เจ้ายุทธภพ'); expect(award(a.save, [feat({ stage: 2 })]).got).toEqual([]); });
  it('เลเวลและอาวุธนับจากเซฟ', () => expect(names(award(cleanSave({ lv: 20, st: 3, w: 10 })).got)).toEqual(['เจ้าศาสตรา', 'เซียนไร้เทียมทาน']));
  it('อันแรกใส่ให้เอง หลังจากนั้นไม่ยุ่งกับที่เลือกไว้', () => { const a = award({ ...NEW_SAVE }, [feat({ friends: 0 })]).save; expect(a.tw).toBe(1); expect(award(a, [feat({ stage: 4 })]).save.tw).toBe(1); expect(award({ ...a, tw: 0 }, [feat({ stage: 4 })]).save.tw).toBe(0); });
  it('ให้ย้อนหลังจากสถิติเดิม เฉพาะเรื่องที่สถิติรู้', () => { const f = pastFeats(cleanBook({ '1-1': { t: 150, who: ['ก', 'ข'], ai: 2 }, '4-4': { t: 400, who: ['ก'], ai: 0 } })); expect(names(award({ ...NEW_SAVE }, f).got)).toEqual(['ผู้พิชิตพยัคฆ์', 'ผู้ปราบมังกร', 'สหายร่วมรบ', 'หนึ่งเดียวสยบฟ้า', 'ดั่งสายลม', 'เหนือสวรรค์']); });
  it('เซฟ: ค่าเพี้ยนถูกล้าง ใส่ได้เฉพาะที่มี', () => { expect(cleanSave({ tt: 5, tw: 3 })).toMatchObject({ tt: 5, tw: 3 }); expect(cleanSave({ tt: 5, tw: 2 }).tw).toBe(0); for (const x of [-1, NaN, Infinity, '9', null]) expect(cleanTitles(x)).toBe(0); expect(titleCount(cleanTitles(1e9))).toBeLessThanOrEqual(TITLES.length); expect(hasTitle(5, 3)).toBe(true); expect(hasTitle(5, 0)).toBe(false); });
  it('รหัสเซฟพาฉายาไปด้วย', () => { const s = cleanSave({ lv: 20, st: 3, w: 10, jade: 9999999, own: 1535, wear: 320, tt: 2 ** TITLES.length - 1, tw: 14 }); expect(decodeSave(encodeSave(s))).toEqual(s); });
  it('ข้อความรุ่นเก่าที่ไม่มีฉายายังเข้าห้องได้ และเลขมั่วกลายเป็นไม่ใส่', () => {
    const hi = { t: 'hi', v: VERSION, key: 'a'.repeat(32), name: 'เพื่อน', cls: 'bow' }; expect(parseClientMsg(JSON.stringify(hi))).toMatchObject({ t: 'hi', title: 0 }); expect(parseClientMsg(JSON.stringify({ ...hi, title: 4 }))).toMatchObject({ title: 4 });
    for (const n of [-1, 99, 1.5, '4', null]) expect(parseClientMsg(JSON.stringify({ t: 'title', n }))).toEqual({ t: 'title', n: 0 });
  });
});
describe('นับการชุบ', () => {
  it('คนที่ช่วยชุบได้เครดิต คนอื่นไม่ได้', () => {
    const s = new Sim({ players: [{ id: 1, cls: 'sword', grow: { lv: 1, st: 0, w: 0 } }, { id: 2, cls: 'fan', grow: { lv: 1, st: 0, w: 0 } }, { id: 3, cls: 'bow', grow: { lv: 1, st: 0, w: 0 } }], tier: 1, stage: 1, seed: 1 });
    const [a, b] = s.debug.ps; a.st = 'down'; a.hp = 0; b.x = a.x; b.z = a.z; s.revive(2, true); const h2 = new Hits(), h3 = new Hits();
    for (let i = 0; i < 40; i++) { s.step(0.1); const ev = s.drain(); h2.on(ev, 2); h3.on(ev, 3); } expect(a.st).toBe('ok'); expect([h2.revives, h3.revives]).toEqual([1, 0]);
  });
});
describe('ฉายาแข่งควบ', () => {
  const race = (place: number, people: number) => ({ win: true, stage: 1, tier: 0, cls: 'sword' as const, friends: 3, ai: 0, time: 40, hurts: Infinity, revives: 0, mod: 0, race: { place, people } });
  it('ได้เมื่อเข้าที่ 1 และมีคู่แข่ง ฉายาล้มบอสไม่ปนมาด้วย', () => {
    const s = { lv: 1, w: 0, tt: 0, tw: 0 }; expect(award(s, [race(1, 4)]).got).toEqual([19]); expect(award(s, [race(2, 4)]).got).toEqual([]); expect(award(s, [race(1, 1)]).got).toEqual([]);
  });
});
