/** เข้าห้องให้ถูกแม้เปิดจากไอคอน ซึ่งไม่มีรหัสห้องติดมาในลิงก์: อ่านรหัสจากข้อความชวน และจำห้องที่หลุดออกมา */
import { store } from './store';

export const code6 = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
/** รับได้ทั้งรหัสที่พิมพ์เอง ลิงก์ชวน และข้อความชวนทั้งก้อน คืน '' เมื่อเป็นข้อความอื่นที่ไม่มีรหัส */
export function codeIn(text: string): string {
  const t = text.trim(), m = /[?&]r=([a-z0-9]{6})(?![a-z0-9])/i.exec(t) ?? /รหัสห้อง\s*([a-z0-9]{6})(?![a-z0-9])/i.exec(t); if (m) return m[1].toUpperCase();
  return /^[a-z0-9]{1,6}$/i.test(t.replace(/[\s-]/g, '')) ? code6(t) : '';
}

const KEY = 'last', KEEP = 30 * 60_000; let wrote = 0;
/** เรียกทุกครั้งที่ห้องส่งข้อมูลมา แต่จดจริงทุก 10 วิ */
export function inRoom(code: string, now = Date.now()) { if (Math.abs(now - wrote) < 10_000) return; wrote = now; store.set(KEY, `${code}|${now}`); }
/** ออกเองหรือห้องปิดแล้ว ไม่ต้องชวนกลับ */
export function forget() { wrote = 0; store.set(KEY, ''); }
export function lastRoom(now = Date.now()): string { const m = /^([A-Z0-9]{6})\|(\d+)$/.exec(store.get(KEY) ?? ''); return m && now >= +m[2] && now - +m[2] < KEEP ? m[1] : ''; }
