import { describe, expect, it } from 'vitest';
import { SITE, moveUrl, readMove } from '../client/src/move';
import { cleanSave } from '../shared/progress';

describe('ลิงก์ย้ายเซฟ', () => {
  const s = cleanSave({ lv: 12, st: 2, w: 5, xp: 321, core: 2, jade: 940, own: 1535, wear: 320 });
  it('ของครบทุกอย่าง และรหัสอยู่หลัง # เท่านั้น', () => { const u = new URL(moveUrl(SITE, s)); expect(u.search).toBe(''); expect(u.pathname).toBe('/'); expect(readMove(u.hash)).toEqual(s); expect(readMove(encodeURI(u.hash))).toEqual(s); });
  it('ลิงก์ปกติไม่โดนถาม ลิงก์เสียบอกว่าเสีย', () => { for (const h of ['', '#', '#abc', '#sav=1']) expect(readMove(h)).toBeNull(); for (const h of ['#save=', '#save=%', '#save=MK2-1', new URL(moveUrl(SITE, s)).hash.slice(0, -1) + '!']) expect(readMove(h)).toBe(false); });
});
