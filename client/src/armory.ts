/** หน้าอุปกรณ์: ตารางชิ้น 3 ช่อง 4 ชุด แตะเพื่อใส่หรือลองดูก่อน และข้อความของรางวัลหลังชนะ */
import { STAGES, type ClassId } from '../../shared/data';
import { MAX_STAR, PIECES, SETS, SLOTS, bagCount, dropOf, fullSet, gearMul, gearOf, hidden, pastGear, pieceName, powerOf, putGear, shine, starOf, take, withGear, withHidden, type Drop } from '../../shared/gear';
import { sfx } from './audio';
import { button, el, glyph } from './dom';
import { loadSave, putSave } from './growth';
import { ICON } from './icons';
import { book } from './records';
import { store } from './store';

export interface ArmoryOpts { cls: ClassId; dress(wear: number, picked: boolean): void; /** เซฟเปลี่ยนแล้ว */ changed(): void; close(): void; /** รูปชิ้น วาดเสร็จเมื่อไรค่อยใส่ให้ */ thumb(set: number, slot: number, /** ชิ้นหกดาว */ up: boolean, img: HTMLImageElement): void }
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(MAX_STAR - n);
/** ด่านทั้งหมดที่ให้ชิ้นจากชุดนี้ */
const from = (set: number, sep = ' หรือ ') => STAGES.flatMap((s, i) => (s.foes.some((f) => f === set + 1) ? [i + 1] : [])).join(sep);
const perStar = (slot: number, n: number) => { const s = SLOTS[slot], k = s.hp || s.atk; return `${s.hp ? 'HP' : 'พลังโจมตี'} +${+(k * n * 100).toFixed(1)}%`; };

export function armoryPanel(o: ArmoryOpts) {
  const root = el('section', 'panel shop armory'); let trial = loadSave().wear, sel: [number, number] | null = null;
  const pick = (set: number, slot: number) => {
    const s = loadSave(), n = putGear(s, set, slot); sel = [set, slot]; sfx('tap');
    if (n) { putSave(n); trial = n.wear; o.changed(); } else trial = withHidden(withGear(s.wear, slot, gearOf(trial, slot) === set + 1 ? gearOf(s.wear, slot) : set + 1), false), trial = shine(s.bag, trial);
    o.dress(trial, !!gearOf(trial, slot)); draw();
  };
  const draw = () => {
    const s = loadSave(), v = powerOf(s.bag, s.wear), m = gearMul(v), full = fullSet(v), hide = hidden(s.wear), top = root.scrollTop;
    const say = () => { if (!sel) return bagCount(s.bag) ? 'แตะเพื่อใส่หรือถอด ลากตัวละครเพื่อหมุนดู' : 'ชนะบอสได้อุปกรณ์รอบละหนึ่งชิ้นแน่นอน ตอนนี้แตะเพื่อลองใส่ดูก่อนได้'; const [a, l] = sel, n = starOf(s.bag, a, l); return n ? `${pieceName(a, l)} ${perStar(l, n)}${n < MAX_STAR ? ` · ชนะระดับ ${n + 1}${n + 1 < MAX_STAR ? ' ขึ้นไป' : ''}เพื่อ${n + 1 < MAX_STAR ? 'เพิ่มดาว' : 'ตื่นพลัง'}` : ' · ตื่นพลังแล้ว ดาวเต็ม'}` : `${pieceName(a, l)} ยังไม่มี · ได้จากการชนะด่าน ${from(a)}`; };
    const cell = (a: number, l: number) => { const n = starOf(s.bag, a, l), on = gearOf(s.wear, l) === a + 1, img = el('img', '', [], { alt: '' }); o.thumb(a, l, n >= MAX_STAR, img); return button(`ware piece${n >= MAX_STAR ? ' lit' : ''}${on ? ' on' : ''}${n ? '' : ' shut'}${!on && gearOf(trial, l) === a + 1 ? ' try' : ''}`, [img, el('b', '', pieceName(a, l)), n ? el('small', 'star', stars(n)) : el('small', '', `ด่าน ${from(a, '/')}`)], () => pick(a, l), { 'aria-pressed': String(on), 'aria-label': `${pieceName(a, l)} ${n ? `${n} ดาว ${on ? 'ใส่อยู่' : 'มีแล้ว'}` : `ยังไม่มี ได้จากด่าน ${from(a)}`}` }); };
    const eye = button(`ghost${hide ? ' on' : ''}`, hide ? 'ซ่อนอยู่' : 'ซ่อนอุปกรณ์', () => { const c = loadSave(), n = { ...c, wear: withHidden(c.wear, !hidden(c.wear)) }; putSave(n); trial = n.wear; sfx('tap'); o.changed(); o.dress(trial, false); draw(); }, { 'aria-pressed': String(hide) });
    root.replaceChildren(
      el('div', 'shead', [el('div', 'gh', [el('h2', '', 'อุปกรณ์'), el('span', 'cnt', `มี ${bagCount(s.bag)}/${PIECES}`)]), el('p', 'sum', [el('b', '', `HP +${Math.round((m.hp - 1) * 100)}%`), el('b', '', `โจมตี +${Math.round((m.atk - 1) * 1000) / 10}%`)])]),
      el('div', 'pieces', SETS.flatMap((_, a) => SLOTS.map((_, l) => cell(a, l)))),
      el('ul', 'sets', SETS.map((t, a) => { const have = SLOTS.filter((_, l) => gearOf(s.wear, l) === a + 1).length; return el('li', full === a ? 'on' : '', [el('b', '', `${t.name} ${have}/${SLOTS.length}`), el('span', '', t.text)]); }), { 'aria-label': 'โบนัสเมื่อใส่ครบสามชิ้น' }),
      el('div', 'row foot', [el('p', 'note', say(), { role: 'status' }), eye, button('gold', 'เสร็จ', () => { sfx('tap'); o.close(); })]));
    root.scrollTop = top;
  };
  draw(); return root;
}
export const armoryButton = (on: () => void) => button('mini store', [glyph(ICON.armor)], on, { 'aria-label': 'อุปกรณ์' });
/** รับอุปกรณ์หลังชนะ จดลงเซฟ แล้วคืนข้อความ */
export function loot(stage: number, tier: number): { text: string; worn: boolean } {
  const t = take(loadSave(), stage, tier); if (!t.got) return { text: tier < MAX_STAR ? 'ด่านนี้ได้อุปกรณ์ครบแล้ว ชนะระดับสูงขึ้นเพื่อเพิ่มดาว' : '', worn: false };
  putSave(t.save); return { text: `${t.got.was ? 'อุปกรณ์เพิ่มดาว' : 'ได้อุปกรณ์'}: ${dropName(t.got)}${t.worn ? ' ใส่ให้แล้ว' : ''}`, worn: t.worn };
}
const dropName = (d: Drop) => `${pieceName(d.set, d.slot)} ${d.star} ดาว`;
/** สิ่งที่จะได้ถ้าชนะด่านและระดับนี้ */
export function dropText(stage: number, tier: number) { const d = dropOf(loadSave().bag, stage, tier); return d ? `ชนะแล้วได้ ${dropName(d)}` : 'อุปกรณ์ด่านนี้ครบแล้ว'; }
/** ครั้งเดียวต่อเครื่อง: ให้ย้อนหลังจากสถิติที่จดไว้ก่อนมีอุปกรณ์ เครื่องที่ได้ไปแล้วให้อีกครั้งเฉพาะระดับ 5–6 ซึ่งตอนนั้นดาวตันที่ 4 คืนจำนวนชิ้นที่ได้หรือเพิ่มดาว */
export function gearPast() { const was = store.get('geared'); if (was === '2') return 0; store.set('geared', '2'); const a = loadSave(), b = pastGear(a, book(), was ? 5 : 1); let n = 0; SETS.forEach((_, s) => SLOTS.forEach((_, l) => { if (starOf(b.bag, s, l) > starOf(a.bag, s, l)) n++; })); if (n) putSave(b); return n; }
