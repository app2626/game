import { beforeEach, describe, expect, it } from 'vitest';
import { codeIn, forget, lastRoom, inRoom } from '../client/src/rejoin';

describe('อ่านรหัสห้อง', () => {
  it('พิมพ์เอง ลิงก์ และข้อความชวนทั้งก้อน', () => {
    for (const t of ['ABC234', ' abc234 ', 'abc 234', 'ABC-234', 'https://mekha-game.studios-s.workers.dev/?r=ABC234', 'https://x.dev/?r=abc234&openExternalBrowser=1', 'https://x.dev/?openExternalBrowser=1&r=ABC234', 'มาลุยบอสด้วยกันใน "เมฆาพันธะ" รหัสห้อง ABC234', 'มาลุยบอสด้วยกันใน "เมฆาพันธะ" รหัสห้อง ABC234 https://x.dev/?r=ABC234&openExternalBrowser=1']) expect(codeIn(t), t).toBe('ABC234');
  });
  it('ข้อความอื่นไม่กลายเป็นรหัสมั่ว', () => { for (const t of ['', 'https://mekha-game.studios-s.workers.dev/', 'https://x.dev/?r=ABC23', 'https://x.dev/?r=ABC2345', 'สวัสดี', 'hello friends']) expect(codeIn(t), t).toBe(''); });
});
describe('กลับเข้าห้องเดิม', () => {
  beforeEach(forget);
  it('จำห้องล่าสุดไว้ครึ่งชั่วโมง', () => { expect(lastRoom(1e9)).toBe(''); inRoom('ABC234', 1e9); expect(lastRoom(1e9 + 60_000)).toBe('ABC234'); expect(lastRoom(1e9 + 31 * 60_000)).toBe(''); });
  it('ออกเองแล้วไม่ชวนกลับ และเข้าห้องใหม่จดทันที', () => { inRoom('ABC234', 1e9); forget(); expect(lastRoom(1e9)).toBe(''); inRoom('XYZ567', 1e9 + 1); expect(lastRoom(1e9 + 2)).toBe('XYZ567'); });
  it('ยังเล่นอยู่ เวลาเลื่อนตาม', () => { for (let t = 0; t <= 40; t++) inRoom('ABC234', 1e9 + t * 60_000); expect(lastRoom(1e9 + 41 * 60_000)).toBe('ABC234'); });
});
