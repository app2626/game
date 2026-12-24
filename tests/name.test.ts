import { expect, it } from 'vitest';
import { cleanName } from '../shared/protocol';
it.each(['บี', 'ตี๋', 'จี้', 'โอ๋', 'มิ้นท์จัง', 'Bo', '99'])('ชื่อเล่นไทยสั้นๆ ใช้ได้: %s', (n) => expect(cleanName(n)).toBe(n));
it.each(['ก', '', '  ', '--', '\u0e49\u0e49', 'ก'.repeat(17)])('ชื่อที่ใช้ไม่ได้: %j', (n) => expect(cleanName(n)).toBeNull());
