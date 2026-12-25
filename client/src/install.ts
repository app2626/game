/** เพิ่มเกมลงหน้าจอหลัก จะได้เล่นเต็มจอ จำเป็นกับ iPhone เพราะ Safari ไม่ยอมให้เว็บขยายเต็มจอเอง */
import { encodeSave } from '../../shared/progress';
import { $ui, button, el } from './dom';
import { loadSave } from './growth';

interface Ask extends Event { prompt(): Promise<unknown> }
let ask: Ask | null = null, tell = () => {};
export function watchInstall() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Ask; tell(); }); addEventListener('appinstalled', () => { ask = null; tell(); });
}
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** เปิดจากไอคอนอยู่แล้ว ไม่นับตอนที่เว็บขยายเต็มจอเองระหว่างลุย */
export const fromIcon = () => (navigator as { standalone?: boolean }).standalone === true || (!document.fullscreenElement && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
const played = () => { const s = loadSave(); return s.lv > 1 || s.xp > 0 || s.jade > 0; };
/** ปุ่มที่โผล่เฉพาะเครื่องที่ติดตั้งได้จริง Chrome บอกช้ากว่าหน้าแรก จึงวาดใหม่ได้เอง */
export function installButton(inApp: boolean): HTMLElement {
  const box = el('div', 'inst'), draw = () => {
    // iPhone เก็บเซฟของไอคอนแยกจาก Safari คนที่ย้ายมาจะเห็นเลเวล 1 จึงบอกทางไว้
    if (fromIcon()) return box.replaceChildren(...(ios() && !played() ? [el('p', 'note', 'เคยเล่นใน Safari มาก่อน? กดปุ่มเฟือง แล้ววางรหัสเซฟเพื่อเอาเลเวลเดิมกลับมา')] : []));
    box.replaceChildren(...(ask || (ios() && !inApp) ? [button('chip', 'เล่นเต็มจอจากไอคอน', () => (ask ? void ask.prompt().finally(() => { ask = null; draw(); }) : iosDialog()))] : []));
  };
  tell = draw; draw(); return box;
}
function iosDialog() {
  const code = encodeSave(loadSave()), msg = el('p', 'news', '', { role: 'status' }), old = played(), out = el('input', 'link', [], { readonly: '', 'aria-label': 'รหัสเซฟของคุณ' }); out.value = code;
  const copy = () => { const hand = () => { out.focus(); out.select(); msg.textContent = 'คัดลอกเองไม่ได้ กดค้างที่รหัสแล้วเลือกคัดลอก'; }; if (!navigator.clipboard) return hand(); navigator.clipboard.writeText(code).then(() => { msg.textContent = 'คัดลอกรหัสเซฟแล้ว'; }).catch(hand); };
  const steps = [old && 'คัดลอกรหัสเซฟด้านล่างก่อน เพราะไอคอนเก็บเลเวลแยกจาก Safari', 'กดปุ่มแชร์ของ Safari (สี่เหลี่ยมมีลูกศรชี้ขึ้น บางรุ่นอยู่ในปุ่ม ⋯)', 'เลือก "เพิ่มไปยังหน้าจอโฮม" แล้วกดเพิ่ม', old ? 'เปิดเกมจากไอคอน กดปุ่มเฟือง แล้ววางรหัสที่ช่องกู้เซฟ' : 'เปิดเกมจากไอคอน'].filter((x): x is string => !!x);
  const b = el('div', 'ask', [el('div', 'card report', [el('h2', '', 'เพิ่มไอคอนเกม เล่นเต็มจอ'), el('ol', 'how', steps.map((t) => el('li', '', t))), old && el('div', 'row keep', [out, button('chip', 'คัดลอก', copy)]), old && msg, el('p', 'note', 'ลิงก์ชวนจากเพื่อนจะเปิดใน Safari ถ้าจะเข้าห้องจากไอคอน ให้คัดลอกลิงก์ แล้วกด "วางลิงก์ชวน" ในหน้าแรก'), button('gold', 'เข้าใจแล้ว', () => b.remove())], { role: 'dialog', 'aria-modal': 'true' })]); $ui().append(b);
}
