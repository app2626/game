/** ย้ายเซฟด้วยลิงก์เดียว: จากหน้า claude.ai ไปเว็บหลัก หรือจากมือถือไปคอม รหัสอยู่หลัง # จึงไม่ถูกส่งไปที่เซิร์ฟเวอร์ */
import { bagCount } from '../../shared/gear';
import { RANKS, decodeSave, encodeSave, type Save } from '../../shared/progress';
import { $ui, button, el, fmt } from './dom';
import { loadSave, putSave } from './growth';

/** เว็บหลัก เพื่อนเข้าได้เลยไม่ต้องมีบัญชี ถ้าเปลี่ยนที่อยู่เว็บต้องแก้ตรงนี้ด้วย */
export const SITE = 'https://mekha-game.studios-s.workers.dev/';
const KEY = '#save=';
export const moveUrl = (base: string, s: Save) => `${base}${KEY}${encodeSave(s)}`;
/** null = ไม่ใช่ลิงก์ย้ายเซฟ, false = ใช่แต่รหัสเสีย */
export function readMove(hash: string): Save | null | false { if (!hash.startsWith(KEY)) return null; try { return decodeSave(decodeURIComponent(hash.slice(KEY.length))) ?? false; } catch { return false; } }

function dialog(kids: Parameters<typeof el>[2]) { const b = el('div', 'ask', [el('div', 'card', kids, { role: 'dialog', 'aria-modal': 'true' })]); $ui().append(b); return b; }
/** ลิงก์พร้อมเลเวลเดิม ถ้าอยู่หน้า claude.ai มีปุ่มเปิดเว็บหลักให้ด้วย */
export function moveDialog(preview: boolean) {
  const url = moveUrl(preview ? SITE : `${location.origin}/`, loadSave()), link = el('input', 'link', [], { readonly: '', 'aria-label': 'ลิงก์ย้ายเซฟ' }), msg = el('p', 'news', '', { role: 'status' }); link.value = url;
  const b = dialog([el('h2', '', preview ? 'ไปเล่นที่เว็บหลัก' : 'ลิงก์ย้ายเครื่อง'),
    el('p', '', preview ? 'เพื่อนเข้าได้ทันทีไม่ต้องมีบัญชี Claude และเลเวล หยก ชุด และอุปกรณ์ของคุณตามไปด้วยลิงก์นี้' : 'เปิดลิงก์นี้ในอีกเครื่อง เลเวล หยก ชุด และอุปกรณ์จะตามไป'), link,
    el('p', 'note', 'ลิงก์นี้มีเซฟของคุณอยู่ข้างใน เก็บไว้ใช้เอง อย่าส่งลงกลุ่ม เซฟในเครื่องนี้ยังอยู่เหมือนเดิม'), msg,
    el('div', 'row', [button('ghost', 'ปิด', () => b.remove()), button(preview ? 'ghost' : 'gold', 'คัดลอก', () => { const hand = () => { link.focus(); link.select(); msg.textContent = 'คัดลอกเองไม่ได้ กดค้างที่ลิงก์แล้วเลือกคัดลอก'; }; if (!navigator.clipboard) return hand(); navigator.clipboard.writeText(url).then(() => { msg.textContent = 'คัดลอกแล้ว'; }).catch(hand); }),
      preview && el('a', 'gold', 'เปิดเว็บหลัก', { href: url, target: '_blank', rel: 'noopener' })])]);
}
/** เปิดมาจากลิงก์ย้ายเซฟ: ถามก่อนทับเสมอ เพราะใครก็ส่งลิงก์แบบนี้มาได้ */
export function takeMove(changed: () => void, tell: (t: string) => void) {
  const s = readMove(location.hash); if (s === null) return; history.replaceState(null, '', location.pathname + location.search);
  if (!s) return tell('ลิงก์ย้ายเซฟไม่ครบ ลองคัดลอกใหม่อีกครั้ง'); const now = loadSave(); if (encodeSave(now) === encodeSave(s)) return tell('เครื่องนี้เป็นเซฟเดียวกันอยู่แล้ว');
  const row = (t: string, v: Save) => el('li', '', [el('div', '', [el('b', '', t), el('small', '', `Lv.${v.lv} ${RANKS[v.st]} · อาวุธ +${v.w} · ${fmt(v.jade)} หยก · อุปกรณ์ ${bagCount(v.bag)} ชิ้น`)])]);
  const b = dialog([el('h2', '', 'ใช้เซฟจากลิงก์นี้ไหม'), el('ul', 'qs', [row('จากลิงก์', s), row('ในเครื่องนี้', now)]), el('p', 'note', 'ถ้าใช้เซฟจากลิงก์ เซฟในเครื่องนี้จะถูกแทนที่ เลือกอันที่เป็นของคุณ'), el('div', 'row', [button('ghost', 'ใช้ของเครื่องนี้', () => b.remove()), button('gold', 'ใช้เซฟจากลิงก์', () => { putSave(s); b.remove(); changed(); tell(`ย้ายเซฟเลเวล ${s.lv} มาแล้ว`); })])]);
}
