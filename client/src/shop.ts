/** หน้าร้านค้า: แตะเพื่อลองกับตัวละครจริง แล้วค่อยซื้อ */
import { CLASSES, CLASS_IDS, type ClassId } from '../../shared/data';
import { MOUNTS } from '../../shared/mount';
import { COLORS, OUTFITS, buy, costOf, equip, owns, putOn, wearing, type Item } from '../../shared/shop';
import { button, el, fmt, glyph } from './dom';
import { sfx } from './audio';
import { ICON } from './icons';
import { coin, loadSave, putSave } from './growth';

export interface ShopOpts {
  cls: ClassId; /** ให้ตัวละครบนลานใส่ชุดนี้ */ dress(cls: ClassId, wear: number, picked: boolean, /** ขึ้นขี่ให้ดู */ ride: boolean): void;
  /** เซฟเปลี่ยนแล้ว */ changed(): void; close(): void; /** รูปชุด วาดเสร็จเมื่อไรค่อยใส่ให้ */ thumb(cls: ClassId, n: number, img: HTMLImageElement): void; steed(n: number, img: HTMLImageElement): void;
}
export function shopPanel(o: ShopOpts) {
  const root = el('section', 'panel shop'); let c = o.cls, trial = loadSave().wear, sel: Item | null = null;
  const status = (i: Item) => { const s = loadSave(); return wearing(s.wear, i) ? el('small', 'ok', 'ใส่อยู่') : owns(s.own, i) ? el('small', '', 'มีแล้ว') : coin('jade', costOf(i), 'ราคา หยก'); };
  const pick = (i: Item) => {
    sel = i; trial = putOn(trial, i); const e = equip(loadSave(), i); sfx('tap');
    if (e && !wearing(loadSave().wear, i)) { putSave(e); o.changed(); } o.dress(c, trial, true, i.k === 'mount'); draw();
  };
  const ware = (i: Item, cls: string, kids: Parameters<typeof button>[1], label: string) => button(`${cls}${wearing(trial, i) ? ' on' : ''}`, kids, () => pick(i), { 'aria-pressed': String(wearing(trial, i)), 'aria-label': label });
  const draw = (msg = '') => {
    const s = loadSave(), want = sel && !owns(s.own, sel) ? sel : null, lack = want ? costOf(want) - s.jade : 0, top = root.scrollTop;
    const name = (i: Item) => (i.k === 'mount' ? MOUNTS[i.n].name : i.k === 'color' ? COLORS[i.n].name : OUTFITS[i.cls][i.n].name), hint = msg || (sel ? (sel.k === 'mount' ? `${MOUNTS[sel.n].hint} ทุกตัวเร็วเท่ากัน` : sel.k === 'color' ? (sel.n ? 'เปลี่ยนสีแสงอาวุธและเวทของทุกสาย' : 'แต่ละสายใช้สีของตัวเอง') : OUTFITS[sel.cls][sel.n].hint) : 'แตะเพื่อลองใส่ ลากตัวละครเพื่อหมุนดู');
    const act = button('gold', !want ? 'ลองก่อนซื้อได้' : lack > 0 ? `ขาดอีก ${fmt(lack)} หยก` : `ซื้อ ${name(want)} ${fmt(costOf(want))} หยก`, () => { const b = want && buy(loadSave(), want); if (!b) return draw(); putSave(b); o.changed(); sfx('ult'); o.dress(c, trial, true, want!.k === 'mount'); draw(`ได้ "${name(want)}" แล้ว ${want!.k === 'mount' ? 'พาไปลุยได้เลย' : 'ใส่ให้เลย'}`); }); act.disabled = !want || lack > 0; if (!want) act.hidden = true;
    root.replaceChildren(
      el('div', 'shead', [el('div', 'gh', [el('h2', '', 'ร้านค้า'), el('div', 'purse', [coin('jade', s.jade, 'หยกที่มี')])]),
      el('div', 'tabs', CLASS_IDS.map((k) => button(`chip${k === c ? ' on' : ''}`, CLASSES[k].role, () => { c = k; sel = null; trial = loadSave().wear; sfx('tap'); o.dress(c, trial, false, false); draw(); }, { role: 'radio', 'aria-checked': String(k === c) })), { role: 'radiogroup', 'aria-label': 'ดูชุดของสาย' })]),
      el('div', 'wares', OUTFITS[c].map((f, n) => { const i: Item = { k: 'outfit', cls: c, n }, img = el('img', '', [], { alt: '' }); o.thumb(c, n, img); return ware(i, 'ware', [img, el('b', '', f.name), status(i)], `ชุด${f.name} ${f.hint}`); })),
      el('h3', '', 'สีเอฟเฟกต์'),
      el('div', 'dots', COLORS.map((f, n) => { const i: Item = { k: 'color', n }, d = el('i', n ? '' : 'mix'); if (f.css) d.style.background = f.css; return ware(i, 'dot', [d, el('b', '', f.name), status(i)], `สี${f.name}`); })),
      el('h3', '', 'สัตว์ขี่'),
      el('div', 'wares rides', MOUNTS.map((f, n) => { const i: Item = { k: 'mount', n }, img = el('img', '', [], { alt: '' }); o.steed(n, img); return ware(i, 'ware', [img, el('b', '', f.name), status(i)], `สัตว์ขี่${f.name} ${f.hint}`); })),
      el('p', msg ? 'news' : 'note', lack > 0 ? 'ชนะบอสได้หยกทุกรอบ ระดับยากขึ้นได้มากขึ้น' : hint, { role: 'status' }),
      el('div', 'row foot', [button('ghost', 'กลับ', () => { sfx('tap'); o.close(); }), act]));
    root.scrollTop = top;
  };
  draw(); return root;
}
/** ปุ่มเข้าร้าน */
export const shopButton = (on: () => void) => button('mini store', [glyph(ICON.shop)], on, { 'aria-label': 'ร้านค้า' });
