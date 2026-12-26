/** ลูกเล่นเต็มจอที่ใช้ CSS ล้วน ไม่กินแรงการ์ดจอของฉาก 3D: เส้นความเร็ว วงตะวันเลื่อนเลเวล และตัวเลขพลังวิ่ง */
import { el, fmt } from './dom';

const once = (host: HTMLElement, e: HTMLElement, ms: number) => { host.append(e); setTimeout(() => e.remove(), ms); };
/** เส้นแสงพุ่งจากกลางจอ gold = ช่วงสำคัญของเรา red = บอสปรากฏ */
export const rush = (host: HTMLElement, kind: 'gold' | 'red' = 'gold') => once(host, el('div', `rush ${kind}`, [], { 'aria-hidden': 'true' }), 1000);
/** วงตะวันทองกับเลขเลเวลใหม่ */
export function levelUp(host: HTMLElement, lv: number) { once(host, el('div', 'sunup', [el('i'), el('div', '', [el('small', '', 'เลื่อนขั้นเป็นเลเวล'), el('strong', '', String(lv))])], { role: 'status' }), 2700); }
/** แถบพลังรวม ตัวเลขวิ่งขึ้นจากค่าเดิม */
export function power(from: number, to: number) {
  const n = el('b', '', fmt(from)), e = el('div', 'power', [el('span', '', 'พลังรวม'), n, el('em', '', `+${fmt(to - from)}`)], { 'aria-label': `พลังรวม ${fmt(to)} เพิ่มขึ้น ${fmt(to - from)}` }), t0 = performance.now() + 350;
  const run = () => { const k = Math.min(1, Math.max(0, (performance.now() - t0) / 900)); n.textContent = fmt(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1 && (e.isConnected || performance.now() < t0)) requestAnimationFrame(run); else n.textContent = fmt(to); }; requestAnimationFrame(run); return e;
}
