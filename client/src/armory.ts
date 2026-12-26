/** หน้าอุปกรณ์: เลือกชุด แตะชิ้นเพื่อใส่หรือลองดูก่อน เปลี่ยนออปชันด้วยละอองดาว และของดรอปหลังชนะ */
import { STAGES, type ClassId } from '../../shared/data';
import { AWAKE, LINE_AT, MAX_STAR, NO_KIT, OPTS, PIECES, SETS, SLOTS, TUNE, bagCount, dropsOf, dustOf, gearOf, hidden, kitOf, linesOf, optText, pastGear, pieceName, pieceOf, powerOf, putGear, setCounts, setTimes, shine, starOf, take, tune, wearBest, withGear, withHidden, type Drop, type Kit } from '../../shared/gear';
import type { Save } from '../../shared/progress';
import { sfx } from './audio';
import { button, el, fmt, glyph } from './dom';
import { loadSave, putSave } from './growth';
import { ICON } from './icons';
import { book } from './records';
import { store } from './store';

type Thumb = (set: number, slot: number, /** ชิ้นตื่นพลัง */ up: boolean, img: HTMLImageElement) => void;
export interface ArmoryOpts { cls: ClassId; dress(wear: number, picked: boolean): void; /** เซฟเปลี่ยนแล้ว */ changed(): void; close(): void; /** รูปชิ้น วาดเสร็จเมื่อไรค่อยใส่ให้ */ thumb: Thumb }
/** ด่านทั้งหมดที่ให้ชิ้นจากชุดนี้ */
const from = (set: number) => STAGES.flatMap((s, i) => (s.foes.some((f) => f === set + 1) ? [i + 1] : [])).join(' หรือ ');
const pct = (x: number) => `${+(x * 100).toFixed(1)}%`;
const main = (slot: number, n: number) => { const s = SLOTS[slot]; return `${s.hp ? 'HP' : 'พลังโจมตี'} +${pct((s.hp || s.atk) * n)}`; };
/** ผลรวมของทุกชิ้น เอาเฉพาะค่าที่มีผล */
const totals = (k: Kit) => ([['HP', k.hp - 1], ['โจมตี', k.atk - 1], ['คริติคอล', k.crit], ['แรงคริ', k.hard], ['ลดเวลารอ', 1 - k.cd], ['ปราณ', k.qi - 1], ['ลดดาเมจ', 1 - k.hurt], ['ฟื้นเลือดทุก 10 วิ', k.regen * 10], ['ดาเมจบอส', k.boss - 1], ['รักษา', k.heal - 1]] as [string, number][]).filter(([, v]) => v > 0.0004);

export function armoryPanel(o: ArmoryOpts) {
  const root = el('section', 'panel shop armory'), s0 = loadSave(); let trial = s0.wear, sel = 0, tab = Math.max(0, gearOf(s0.wear, 2) - 1), line = -1;
  const save = (n: Save, picked = false) => { putSave(n); trial = n.wear; o.changed(); o.dress(trial, picked); draw(); };
  /** แตะชิ้นที่มีคือใส่เลย ชิ้นที่ใส่อยู่แล้วแค่เลือกดู ชิ้นที่ยังไม่มีคือลองใส่ให้ดู */
  const pick = (slot: number) => {
    const s = loadSave(), on = gearOf(s.wear, slot) === tab + 1; sel = slot; line = -1; sfx('tap'); if (on) { trial = s.wear; o.dress(trial, false); return draw(); }
    const n = putGear(s, tab, slot); if (n) return save(n, true); trial = shine(s.bag, withHidden(withGear(s.wear, slot, tab + 1), false)); o.dress(trial, true); draw();
  };
  const cell = (s: Save, l: number) => {
    const n = starOf(s.bag, tab, l), on = gearOf(s.wear, l) === tab + 1, img = el('img', '', [], { alt: '' }); o.thumb(tab, l, n >= AWAKE, img);
    return button(`ware piece${n >= AWAKE ? ' lit' : ''}${on ? ' on' : ''}${n ? '' : ' shut'}${sel === l ? ' at' : ''}`, [img, el('b', '', SLOTS[l].name), el('small', n ? 'star' : '', n ? `★${n}` : 'ยังไม่มี')], () => pick(l), { 'aria-pressed': String(on), 'aria-label': `${pieceName(tab, l)} ${n ? `${n} ดาว ${on ? 'ใส่อยู่' : 'มีแล้ว'}` : 'ยังไม่มี'}` });
  };
  const detail = (s: Save) => {
    const p = pieceOf(s.bag, tab, sel), n = p.star, on = gearOf(s.wear, sel) === tab + 1, open = linesOf(n), name = el('b', '', `${pieceName(tab, sel)}${n ? ` ★${n}` : ''}`);
    if (!n) return el('div', 'pd', [el('div', 'ph', [name]), el('p', '', `ชนะบอสด่าน ${from(tab)} แล้วได้แน่นอน ตอนนี้ลองใส่ให้ดูก่อน`)]);
    const lines = p.opts.map((x, i) => i < open ? button(`opt${line === i ? ' on' : ''}`, [el('span', '', optText(x, n)), el('small', '', line === i ? 'ปิด' : 'เปลี่ยน')], () => { line = line === i ? -1 : i; sfx('tap'); draw(); }, { 'aria-expanded': String(line === i) }) : el('div', 'opt off', [el('span', '', `ออปชันที่ ${i + 1}`), el('small', '', `เปิดที่ ${LINE_AT[i]} ดาว`)]));
    const poor = s.dust < TUNE, list = line >= 0 && line < open && el('div', 'olist', [el('p', '', poor ? `ละอองดาวไม่พอ ต้องใช้ ${TUNE} ได้จากการชนะบอสทุกรอบ` : `เลือกออปชันใหม่ ใช้ละอองดาว ${TUNE} ได้ตามที่เลือกเสมอ`), ...OPTS.map((_, x) => { const has = p.opts.slice(0, open).indexOf(x), b = button(`chip${has === line ? ' on' : ''}`, has >= 0 && has !== line ? `สลับกับ ${optText(x, n)}` : optText(x, n), () => { const t = tune(loadSave(), tab, sel, line, x); if (!t) return; line = -1; sfx('guard'); save(t); }); b.disabled = poor || has === line; return b; })]);
    return el('div', 'pd', [el('div', 'ph', [name, el('span', '', main(sel, n)), on && button('chip', 'ถอด', () => { const t = putGear(loadSave(), tab, sel); if (t) { sfx('tap'); save(t); } })]), el('div', 'opts', lines), list, n < MAX_STAR && el('p', '', `ชนะระดับ ${n + 1}${n + 1 < MAX_STAR ? ' ขึ้นไป' : ''} เพื่อเพิ่มดาว${n < AWAKE ? ` ครบ ${AWAKE} ดาวชิ้นนี้จะตื่นพลัง` : ''}`)]);
  };
  const draw = () => {
    const s = loadSave(), v = powerOf(s.bag, s.wear), k = v ? kitOf(v) : NO_KIT, worn = setCounts(v), hide = hidden(s.wear), top = root.scrollTop, sum = totals(k), t = SETS[tab], times = setTimes(worn[tab]);
    root.replaceChildren(
      el('div', 'shead', [el('div', 'gh', [el('h2', '', 'อุปกรณ์'), el('span', 'cnt', `มี ${bagCount(s.bag)}/${PIECES}`), el('span', 'dust', `ละอองดาว ${fmt(s.dust)}`)]), el('p', 'sum', sum.length ? sum.map(([a, x]) => el('span', '', [a, ' ', el('b', '', `+${pct(x)}`)])) : 'ชนะบอสได้อุปกรณ์ทุกรอบแน่นอน')]),
      el('div', 'gtabs', SETS.map((x, a) => { const have = SLOTS.filter((_, l) => starOf(s.bag, a, l)).length; return button(`gtab${a === tab ? ' on' : ''}`, [el('b', '', x.short), el('small', '', `${have}/${SLOTS.length}`)], () => { tab = a; line = -1; sfx('tap'); draw(); }, { role: 'tab', 'aria-selected': String(a === tab), 'aria-label': `ชุด${x.name} มี ${have} จาก ${SLOTS.length} ชิ้น` }); }), { role: 'tablist', 'aria-label': 'ชุดอุปกรณ์' }),
      el('div', 'pieces', SLOTS.map((_, l) => cell(s, l))), detail(s),
      el('p', `setline${times ? ' on' : ''}`, [el('b', '', `ชุด${t.name} ใส่อยู่ ${worn[tab]} ชิ้น`), ` ครบ 3 ชิ้น ${t.text} ครบ 6 ชิ้นได้ซ้ำอีกครั้ง${times ? ` ตอนนี้ได้ ${times} ครั้ง` : ''}`]),
      el('div', 'row foot', [button('ghost', 'ใส่ชิ้นดาวสูงสุด', () => { sfx('guard'); save(wearBest(loadSave()), true); }), button(`ghost${hide ? ' on' : ''}`, hide ? 'ซ่อนอยู่' : 'ซ่อนอุปกรณ์', () => { const c = loadSave(); sfx('tap'); save({ ...c, wear: withHidden(c.wear, !hidden(c.wear)) }); }, { 'aria-pressed': String(hide) }), button('gold', 'เสร็จ', () => { sfx('tap'); o.close(); })]));
    root.scrollTop = top;
  };
  draw(); return root;
}
export const armoryButton = (on: () => void) => button('mini store', [glyph(ICON.armor)], on, { 'aria-label': 'อุปกรณ์' });

export interface Loot { got: Drop[]; dust: number; worn: Drop[]; stage: number; tier: number }
/** รับของดรอปหลังชนะแล้วจดลงเซฟ */
export function loot(stage: number, tier: number): Loot { const { save, got, dust, worn } = take(loadSave(), stage, tier); putSave(save); return { got, dust, worn, stage, tier }; }
/** แถวของดรอปในหน้าสรุปผล */
export function lootRow(t: Loot, thumb: Thumb) {
  return el('div', 'loot', [el('h3', '', 'ของดรอปจากบอส'), el('ul', '', [...t.got.map((d, i) => { const img = el('img', '', [], { alt: '' }), li = el('li', d.star >= AWAKE ? 'lit' : '', [img, el('b', '', pieceName(d.set, d.slot)), el('small', '', `${d.was ? `★${d.was} → ` : ''}★${d.star}${t.worn.includes(d) ? ' ใส่แล้ว' : d.was ? '' : ' ใหม่'}`)]); li.style.animationDelay = `${0.15 + i * 0.14}s`; thumb(d.set, d.slot, d.star >= AWAKE, img); return li; }), (() => { const li = el('li', 'dst', [el('i'), el('b', '', `+${t.dust}`), el('small', '', 'ละอองดาว')]); li.style.animationDelay = `${0.15 + t.got.length * 0.14}s`; return li; })()]), !t.got.length && t.tier < MAX_STAR && el('p', '', 'ระดับนี้ได้ครบแล้ว ชนะระดับสูงขึ้นเพื่อเพิ่มดาว')]);
}
/** สิ่งที่จะได้ถ้าชนะด่านและระดับนี้ */
export function dropText(stage: number, tier: number) { const d = dropsOf(loadSave().bag, stage, tier), dust = `ละอองดาว ${dustOf(stage, tier, d.length)}`; return d.length ? `บอสดรอป ${d.map((x) => pieceName(x.set, x.slot)).join(' ')} (★${d[0].star}) และ${dust}` : `บอสดรอป${dust} อุปกรณ์ระดับนี้ครบแล้ว`; }
/** ครั้งเดียวต่อเครื่อง: ให้ของย้อนหลังจากสถิติที่จดไว้ รอบล่าสุดคือตอนเพิ่มช่องที่ 4–8 คืนจำนวนชิ้นที่ได้หรือเพิ่มดาว */
export function gearPast() { if (store.get('geared') === '3') return 0; store.set('geared', '3'); const a = loadSave(), b = pastGear(a, book()); let n = 0; SETS.forEach((_, s) => SLOTS.forEach((_, l) => { if (starOf(b.bag, s, l) > starOf(a.bag, s, l)) n++; })); if (n) putSave(b); return n; }
