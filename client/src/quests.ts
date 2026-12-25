/** ภารกิจประจำวัน: ปุ่มในหน้าแรก กล่องรายการ และการนับหลังจบรอบ */
import { cleanDay, count, dayOf, questsOf, type Quest, type Round } from '../../shared/quest';
import { $ui, button, el } from './dom';
import { sfx } from './audio';
import { coin, loadSave, putSave } from './growth';
import { cleanSave } from '../../shared/progress';
import { MOD_BONUS, modNow, modOf } from '../../shared/mods';
import { store } from './store';

function load() { const d = dayOf(Date.now()); try { return cleanDay(JSON.parse(store.get('day') ?? 'null'), d); } catch { return cleanDay(null, d); } }
/** นับรอบที่เพิ่งจบ จ่ายหยกของข้อที่สำเร็จทันที แล้วคืนข้อเหล่านั้นไว้บอกในหน้าสรุป */
export function tally(r: Round): Quest[] {
  const c = count(load(), r); store.set('day', JSON.stringify(c.day)); if (c.done.length) { const s = loadSave(); putSave(cleanSave({ ...s, jade: s.jade + c.done.reduce((a, q) => a + q.jade, 0) })); } return c.done;
}
export function questButton() {
  const day = load(), qs = questsOf(day.d), n = qs.filter((q, i) => day.n[i] >= q.goal).length;
  return button(`chip daily${n === qs.length ? ' all' : ''}`, [el('span', '', 'ภารกิจวันนี้'), el('b', '', `${n}/${qs.length}`)], () => { sfx('tap'); open(); }, { 'aria-label': `ภารกิจวันนี้ สำเร็จ ${n} จาก ${qs.length} ข้อ` });
}
function open() {
  const day = load(), box = el('div', 'ask', [el('div', 'card', [el('h2', '', 'ภารกิจวันนี้'),
    el('ul', 'qs', questsOf(day.d).map((q, i) => { const ok = day.n[i] >= q.goal; return el('li', ok ? 'ok' : '', [el('div', '', [el('b', '', q.text), el('small', '', ok ? 'สำเร็จ ได้หยกแล้ว' : q.goal > 1 ? `ทำแล้ว ${day.n[i]}/${q.goal}` : 'ยังไม่สำเร็จ')]), coin('jade', q.jade, 'รางวัลหยก')]); })),
    el('p', 'note', 'ได้หยกเองเมื่อจบรอบ ฝึกกับ AI ก็นับ เปลี่ยนชุดใหม่ทุกวัน 07:00 น.'), el('p', 'note weekly', `กติกาพิเศษสัปดาห์นี้คือ "${modOf(modNow(Date.now()))!.name}" เปิดได้ในหน้าเลือกด่าน ชนะได้รางวัล ×${MOD_BONUS} เปลี่ยนทุกวันจันทร์`), button('ghost', 'ปิด', () => box.remove())], { role: 'dialog', 'aria-modal': 'true' })]);
  box.addEventListener('click', (e) => { if (e.target === box) box.remove(); }); $ui().append(box);
}
