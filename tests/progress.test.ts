import { describe, expect, it } from 'vitest';
import { GATES, GATE_COST, MAX_LV, MAX_W, RANKS, NEW_SAVE, atGate, breakthrough, cleanGrow, cleanSave, decodeSave, encodeSave, gain, need, rewardOf, statsOf, tierMax, upgradeWeapon, type Save } from '../shared/progress';

const S = (o: Partial<Save> = {}): Save => ({ ...NEW_SAVE, ...o });
describe('เลเวลและทะลวงขั้น', () => {
  it('EXP ตามแบบ และขึ้นหลายเลเวลในครั้งเดียวได้', () => {
    expect(need(1)).toBe(100); expect(need(5)).toBe(952);
    expect(gain(S(), { xp: 800, jade: 100, core: 1 })).toMatchObject({ lv: 3, st: 0, w: 0, xp: 800 - need(1) - need(2), jade: 100, core: 1 });
  });
  it('หยุดที่เลเวล 5 จนกว่าจะทะลวง EXP ระหว่างนั้นไม่หาย', () => {
    const s = gain(S(), { xp: 5000, jade: 0, core: 0 }), left = 5000 - [1, 2, 3, 4].reduce((a, n) => a + need(n), 0);
    expect(s).toMatchObject({ lv: 5, xp: left }); expect(atGate(s)).toBe(true); expect(breakthrough(s)).toBeNull();
    const b = breakthrough({ ...s, core: 1 })!; expect(b).toMatchObject({ st: 1, core: 0 }); expect(b.lv).toBeGreaterThan(5);
    expect(breakthrough(b)).toBeNull();
  });
  it('ค่าพลังเพิ่ม 8% ต่อเลเวล ขั้นละ 1.2 เท่า อาวุธ 5% เฉพาะ ATK', () => {
    expect(statsOf('sword', S())).toEqual({ hp: 1200, atk: 60, power: 1800 });
    expect(statsOf('sword', S({ lv: 6, st: 1, w: 2 }))).toEqual({ hp: 2016, atk: 111, power: 3126 });
  });
  it('เล่นชนะเรื่อยๆ ถึงเลเวล 20, 40 และ 100 ในจำนวนรอบที่ตั้งใจ', () => {
    let s = S(), n = 0; const at: Record<number, number> = {}; while (s.lv < MAX_LV && n < 299) { s = gain(s, rewardOf(true, tierMax(s.lv))); n++; s = breakthrough(s) ?? s; s = upgradeWeapon(s) ?? s; for (const l of [20, 40, 70, 100]) if (s.lv >= l) at[l] ??= n; }
    console.log('รอบที่ถึงเลเวล', at, s); expect(at[20]).toBeGreaterThanOrEqual(15); expect(at[20]).toBeLessThanOrEqual(30); expect(at[40] - at[20]).toBeGreaterThanOrEqual(20); expect(at[40] - at[20]).toBeLessThanOrEqual(40); expect(at[100] - at[40]).toBeGreaterThanOrEqual(50); expect(at[100] - at[40]).toBeLessThanOrEqual(90); expect(s.xp).toBe(0); expect(s.w).toBe(MAX_W);
  });
  it('คนที่เต็มเลเวล 40 อยู่ก่อนทะลวงแล้วเล่นต่อได้ทันที', () => { const s = cleanSave({ lv: 40, st: 5, w: 10, core: GATE_COST[5], xp: 0 }); expect(atGate(s)).toBe(true); expect(gain(breakthrough(s)!, { xp: need(40), jade: 0, core: 0 })).toMatchObject({ lv: 41, st: 6 }); });
  it('คนที่เต็มเลเวล 20 อยู่ก่อนเล่นต่อได้ทันที ขั้นและของเดิมอยู่ครบ', () => {
    const old = cleanSave({ lv: 20, st: 3, w: 10, core: GATE_COST[3], jade: 77 }); expect(old).toMatchObject({ lv: 20, st: 3, w: 10, jade: 77 }); expect(atGate(old)).toBe(true); expect(decodeSave(encodeSave(old))).toEqual(old);
    const held = gain(old, { xp: 3000, jade: 0, core: 0 }); expect(held).toMatchObject({ lv: 20, xp: 3000 }); const up = breakthrough(held)!; expect(up).toMatchObject({ st: 4, core: 0, lv: 20 }); expect(gain(up, { xp: need(20), jade: 0, core: 0 }).lv).toBe(21);
  });
  it('มีชื่อขั้นและค่าทะลวงครบทุกขั้น', () => { expect(GATE_COST).toHaveLength(GATES.length); expect(RANKS).toHaveLength(GATES.length + 1); });
});
describe('อาวุธ ระดับ และรางวัล', () => {
  it('อัปเกรดหักหยกพอดี เงินไม่พอหรือเต็มแล้วทำไม่ได้', () => {
    expect(upgradeWeapon(S({ jade: 79 }))).toBeNull(); expect(upgradeWeapon(S({ jade: 80 }))).toMatchObject({ w: 1, jade: 0 }); expect(upgradeWeapon(S({ jade: 9999, w: MAX_W }))).toBeNull();
  });
  it('ปลดล็อกความยากตามเลเวล แพ้ได้ EXP ครึ่งเดียว', () => {
    expect([1, 5, 6, 10, 11, 15, 16, 20, 21, 30, 31, 40, 41, 56, 71, 86, 100].map(tierMax)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 10, 10]);
    expect(rewardOf(true, 3)).toEqual({ xp: 2500, jade: 240, core: 2 }); expect(rewardOf(false, 3)).toEqual({ xp: 1250, jade: 0, core: 0 });
  });
});
describe('ข้อมูลเพี้ยนและรหัสเซฟ', () => {
  it('ค่าที่เป็นไปไม่ได้ถูกดึงกลับมาในขอบเขต', () => {
    for (const bad of [null, 'x', 5, {}, { lv: NaN, st: 'a' }, { lv: -3 }]) expect(cleanGrow(bad)).toEqual({ lv: 1, st: 0, w: 0, gear: '' });
    expect(cleanGrow({ lv: 999, st: 99, w: 99 })).toEqual({ lv: 100, st: 10, w: 20, gear: '' }); expect(cleanGrow({ lv: 12, st: 0 })).toEqual({ lv: 12, st: 2, w: 0, gear: '' }); expect(cleanGrow({ lv: 3, st: 3 }).st).toBe(0);
    expect(cleanSave({ lv: 2, jade: 1e99, xp: Infinity }).jade).toBeLessThan(1e7);
  });
  it('รหัสเซฟไปกลับได้ค่าเดิม พิมพ์เล็กหรือมีช่องว่างได้ และพิมพ์ผิดไม่รับ', () => {
    const s = S({ lv: 12, st: 2, w: 7, xp: 1234, core: GATE_COST[2], jade: 98765 }), c = encodeSave(s);
    expect(decodeSave(c)).toEqual(s); expect(decodeSave(` ${c.toLowerCase()} `)).toEqual(s);
    expect(decodeSave(c.replace('-C-', '-K-'))).toBeNull(); for (const bad of ['', 'MK1', c.slice(0, -1), `${c}-1`, 'MK1-1-1-1-1-1-1-0000']) expect(decodeSave(bad)).toBeNull();
  });
  it('ศึกสองอสูรให้ EXP และหยกมากขึ้น แต่แพ้ได้เท่าเดิม', () => {
    expect(rewardOf(true, 1, 3)).toEqual({ xp: 1200, jade: 150, core: 1 }); expect(rewardOf(true, 2, 2)).toEqual(rewardOf(true, 2)); expect(rewardOf(false, 1, 3)).toEqual(rewardOf(false, 1)); expect(rewardOf(true, 1, 9)).toEqual(rewardOf(true, 1));
  });
});
