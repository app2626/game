/** ฉายา: ให้หลังจบรอบ กล่องเลือก และปุ่มเปิด */
import { TITLES, award, hasTitle, pastFeats, titleCount, titleOf, type Feat } from '../../shared/title';
import { sfx } from './audio';
import { $ui, button, el, glyph } from './dom';
import { loadSave, putSave } from './growth';
import { ICON } from './icons';
import { book } from './records';
import { store } from './store';

/** ให้ฉายาที่ถึงเกณฑ์แล้วจดลงเซฟ คืนเลขที่เพิ่งได้ */
export function earn(rounds: Feat[] = []): number[] { const x = award(loadSave(), rounds); if (x.got.length) { putSave(x.save); const b = document.querySelector('.titles b'); if (b) b.textContent = tally(); } return x.got; }
const tally = () => `${titleCount(loadSave().tt)}/${TITLES.length}`;
/** ครั้งเดียวต่อเครื่อง: ให้ย้อนหลังจากสถิติที่จดไว้ก่อนมีฉายา */
export function earnPast(): number[] { if (store.get('titled')) return earn(); store.set('titled', '1'); return earn(pastFeats(book())); }
export const gotText = (got: number[]) => got.map((n) => `ได้ฉายาใหม่ "${titleOf(n)!.name}"${loadSave().tw === n ? ' ใส่ให้แล้ว' : ''}`);
/** ชื่อฉายาไว้วางใต้ชื่อผู้เล่น ไม่มีก็ไม่กินที่ */
export function titleTag(n: number) { const t = titleOf(n); return t && el('em', `tt${t.top ? ' top' : ''}`, t.name); }

export function titleButton(changed: () => void) {
  const n = titleCount(loadSave().tt); return button('chip daily titles', [el('span', '', 'ฉายา'), el('b', '', tally())], () => titleDialog(changed), { 'aria-label': `ฉายา มีแล้ว ${n} จาก ${TITLES.length}` });
}
export const titleIcon = (changed: () => void) => button('mini store ribbon', [glyph(ICON.title)], () => titleDialog(changed), { 'aria-label': 'เลือกฉายา' });
function titleDialog(changed: () => void) {
  sfx('tap'); const list = el('div', 'tts', [], { role: 'radiogroup', 'aria-label': 'ฉายาที่ใส่' });
  const wear = (n: number) => { putSave({ ...loadSave(), tw: n }); sfx(n ? 'ready' : 'tap'); draw(); changed(); };
  const draw = () => {
    const s = loadSave(), card = (n: number, name: string, how: string, open: boolean, top = false) => { const on = s.tw === n, b = button(`tcard${on ? ' on' : ''}${open ? '' : ' shut'}${top ? ' top' : ''}`, [el('b', '', name), el('small', '', how)], () => { if (!on) wear(n); }, { role: 'radio', 'aria-checked': String(on) }); b.disabled = !open; return b; };
    // ที่มีแล้วขึ้นก่อน จะได้ไม่ต้องไล่หาในรายการยาว
    const all = TITLES.map((t, i) => ({ t, n: i + 1, open: hasTitle(s.tt, i + 1) })); list.replaceChildren(...[...all.filter((x) => x.open), ...all.filter((x) => !x.open)].map(({ t, n, open }) => card(n, t.name, t.how, open, t.top)), ...(s.tt ? [card(0, 'ไม่ใส่ฉายา', 'โชว์แค่ชื่อ', true)] : []));
  };
  draw(); const box = el('div', 'ask', [el('div', 'card tdlg', [el('h2', '', 'ฉายา'), el('p', 'note', 'แตะฉายาที่มีเพื่อโชว์ใต้ชื่อ เพื่อนในห้องเห็นด้วย ไม่เพิ่มพลัง'), list, button('ghost', 'ปิด', () => box.remove())], { role: 'dialog', 'aria-modal': 'true' })]);
  box.addEventListener('click', (e) => { if (e.target === box) box.remove(); }); $ui().append(box);
}
