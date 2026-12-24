type Kid = Node | string | null | undefined | false;
/** สร้างองค์ประกอบหน้าเว็บ ข้อความจากผู้เล่นเข้าเป็นตัวหนังสือล้วนเสมอ */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', kids: Kid[] | string = [], at: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); for (const k of typeof kids === 'string' ? [kids] : kids) if (k) e.append(k); return e;
}
/** ไอคอนที่เขียนไว้ในโค้ดเท่านั้น ห้ามส่งข้อความผู้เล่นเข้ามา */
export function glyph(svg: string, cls = 'ic') { const e = el('span', cls); e.innerHTML = svg; return e; }
export function button(cls: string, kids: Kid[] | string, on: () => void, at: Record<string, string> = {}) { const b = el('button', cls, kids, { type: 'button', ...at }); b.addEventListener('click', on); return b; }
export const $ui = () => document.getElementById('ui')!;
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
