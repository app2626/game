/** หน้าจอการเติบโต: แถบเลเวล กล่องอัปเกรด เลือกระดับ รางวัล และรหัสเซฟ */
import { power } from './flair';
import { STAGES, TIERS, type ClassId } from '../../shared/data';
import { GATES, GATE_COST, MAX_LV, MAX_W, NEW_SAVE, RANKS, atGate, breakthrough, canGrow, cleanSave, decodeSave, encodeSave, growOf, need, rewardOf, statsOf, tierMax, upgradeWeapon, weaponCost, type Reward, type Save } from '../../shared/progress';
import { dropText } from './armory';
import { $ui, button, el, fmt, glyph } from './dom';
import { sfx } from './audio';
import { ICON } from './icons';
import { MOD_BONUS, modNow, modOf } from '../../shared/mods';
import { bestText, duelText, lapText } from './records';
import { CUP, LAPS, cupRoute } from '../../shared/race';
import { DUEL } from '../../shared/duel';
import { store } from './store';

/** อ่านใหม่ทุกครั้ง เพราะอาจเปิดเกมไว้หลายแท็บ */
export function loadSave(): Save { try { return cleanSave(JSON.parse(store.get('save') ?? 'null')); } catch { return { ...NEW_SAVE }; } }
export const putSave = (s: Save) => store.set('save', JSON.stringify(s));
export { growOf };

export const coin = (ic: string, n: number, label: string) => el('span', `coin ${ic}`, [glyph(ICON[ic]), el('b', '', fmt(n))], { 'aria-label': `${label} ${fmt(n)}`, role: 'img' });
const purse = (s: Save) => el('div', 'purse', [coin('jade', s.jade, 'หยก'), coin('core', s.core, 'แก่นอัคคี')]);
function xpBar(s: Save) { const i = el('i'), full = s.lv >= MAX_LV, gate = atGate(s); i.style.width = `${full || gate ? 100 : (s.xp / need(s.lv)) * 100}%`; return el('div', `xp${gate ? ' gate' : ''}`, [i, el('em', '', full ? 'เลเวลสูงสุด' : gate ? 'พร้อมทะลวงขั้น' : `${fmt(s.xp)} / ${fmt(need(s.lv))} EXP`)]); }
function box(cls: string, kids: Parameters<typeof el>[2]) { const b = el('div', 'ask', [el('div', `card ${cls}`, kids, { role: 'dialog', 'aria-modal': 'true' })]); b.addEventListener('click', (e) => { if (e.target === b) b.remove(); }); $ui().append(b); return b; }

/** แถบเลเวลมุมจอ แตะเพื่อเปิดหน้าอัปเกรด */
export function growChip(cls: ClassId, on: () => void) {
  const s = loadSave(), hot = canGrow(s);
  return button(`grow${hot ? ' hot' : ''}`, [el('span', 'lv', String(s.lv)), el('span', 'gb', [el('span', 'gt', [el('b', '', RANKS[s.st]), el('small', '', `พลัง ${fmt(statsOf(cls, growOf(s)).power)}`)]), xpBar(s)]), el('span', 'up', hot ? 'อัปเกรดได้' : 'อัปเกรด')], on, { 'aria-label': `เลเวล ${s.lv} ${RANKS[s.st]} เปิดหน้าอัปเกรด` });
}

export function growDialog(cls: ClassId, changed: (rankUp: boolean) => void) {
  const body = el('div', 'gd'), b = box('gcard', [body]);
  const apply = (f: (s: Save) => Save | null) => { const n = f(loadSave()); if (!n) return draw(); const up = n.st > loadSave().st; putSave(n); if (up) { b.remove(); changed(true); } else { sfx('guard'); changed(false); draw(true); } };
  const draw = (pulse = false) => {
    const s = loadSave(), a = statsOf(cls, growOf(s)), w = s.w < MAX_W ? statsOf(cls, { ...growOf(s), w: s.w + 1 }) : null, gate = atGate(s), cost = GATE_COST[s.st];
    const forge = button('gold', w ? [glyph(ICON.jade), fmt(weaponCost(s.w))] : 'เต็มแล้ว', () => apply(upgradeWeapon), { 'aria-label': w ? `อัปเกรดอาวุธ ใช้หยก ${weaponCost(s.w)}` : 'อาวุธเต็มแล้ว' }); forge.disabled = !upgradeWeapon(s);
    const rise = button('jade', [glyph(ICON.core), String(cost ?? '')], () => apply(breakthrough), { 'aria-label': `ทะลวงขั้น ใช้แก่นอัคคี ${cost}` }); rise.disabled = !breakthrough(s);
    const nextGate = GATES[s.st];
    body.replaceChildren(
      el('div', 'gh', [el('h2', '', `Lv.${s.lv} ${RANKS[s.st]}`), purse(s)]), xpBar(s),
      el('dl', `stats${pulse ? ' pulse' : ''}`, [['พลังรวม', a.power], ['HP', a.hp], ['ATK', a.atk]].map(([k, v]) => el('div', '', [el('dt', '', String(k)), el('dd', '', fmt(Number(v)))]))),
      el('div', 'line', [el('div', '', [el('b', '', `อาวุธ +${s.w}`), el('small', '', w ? `+${s.w + 1} แล้ว ATK ${fmt(a.atk)} → ${fmt(w.atk)} ใช้ร่วมกันทุกสาย สำเร็จเสมอ` : `ตีบวกครบ ${MAX_W} ขั้นแล้ว`)]), forge]),
      cost === undefined ? el('p', 'note', 'ทะลวงครบทุกขั้นแล้ว') : el('div', 'line', [el('div', '', [el('b', '', `ทะลวงสู่ ${RANKS[s.st + 1]}`), el('small', '', gate ? (s.core >= cost ? 'HP และ ATK เพิ่ม 1.2 เท่า และขึ้นเลเวลต่อได้' : `ต้องใช้แก่นอัคคี ${cost} ชิ้น ชนะบอสได้รอบละ 1–6 ชิ้น`) : `ทำได้เมื่อถึงเลเวล ${nextGate}`)]), rise]),
      button('ghost', 'ปิด', () => b.remove()));
  };
  draw();
}

/** เลือกด่านและระดับในกล่องเดียว กดปุ่มทองแล้วจึงมีผล */
/** เปิดกติกาพิเศษของสัปดาห์นี้ไว้ไหม พอเปลี่ยนสัปดาห์จะปิดเอง ผู้เล่นได้เห็นกติกาใหม่ก่อนเปิด */
export const wantMod = () => { const n = modNow(Date.now()); return store.get('mod') === String(n) ? n : 0; };
/** mod = กติกาที่ห้องเปิดอยู่ ซึ่งอาจค้างมาจากสัปดาห์ก่อนถ้าห้องเปิดข้ามวันจันทร์ */
export const wantRace = () => store.get('race') === '1', wantCup = () => store.get('cup') === '1', wantDuel = () => store.get('duel') === '1', wantDuo = () => store.get('duo') === '1';
export interface Pick { stage: number; tier: number; mod: number; race: boolean; /** แข่งต่อกันสามสนาม */ cup: boolean; duel: boolean; /** ประลองแบบ 2 ต่อ 2 โดยเติม AI ให้ครบ */ duo: boolean }
export function questDialog({ stage, tier, mod, race, cup, duel, duo }: Pick, go: string, pick: (p: Pick) => void) {
  let run = race, tour = race && cup, pvp = duel, two = duo; const mode = (r: boolean, c: boolean, t: string, sub: string, d = false) => { const on = run === r && tour === c && pvp === d; return button(`mode${on ? ' on' : ''}`, [el('b', '', t), el('small', '', sub)], () => { run = r; tour = c; pvp = d; sfx('tap'); draw(); }, { role: 'radio', 'aria-checked': String(on) }); }, tabs = el('div', 'modes', [], { role: 'radiogroup', 'aria-label': 'เลือกโหมด' });
  const how = el('ul', 'how'), RULES = [`วิ่ง ${LAPS} รอบ อ้อมเสาที่มีลำแสงสีเขียว`, 'เก็บดวงสีเขียวสะสมปราณ แล้วกดเร่ง', 'โดนวงแดงจะสะดุด แต่เร่งอยู่ทะลุได้', 'สัตว์ทุกตัวเร็วเท่ากัน เลเวลไม่มีผล'], CUP_RULES = [`แข่งต่อกัน ${CUP.rounds} สนาม เก็บคะแนนรวมหาแชมป์`, `ที่ 1–8 ได้ ${CUP.pts.join(', ')} คะแนน`, `พัก ${CUP.rest} วินาที แล้วสนามต่อไปเริ่มเอง`, 'คะแนนเท่ากัน ดูอันดับสนามล่าสุด'];
  const DUEL_RULES = [`ชนะ ${DUEL.wins} ยกก่อนเป็นผู้ชนะ`, 'ทุกคนพลังเท่ากัน เลเวลกับอุปกรณ์ไม่มีผล', 'วงจะหดเรื่อยๆ อยู่นอกวงเลือดลด', 'คนไม่ครบ AI ลงแทนให้'], sizes = el('div', 'sizes', [], { role: 'radiogroup', 'aria-label': 'จำนวนคนต่อฝั่ง' });
  const week = modNow(Date.now()), def = modOf(week)!; let sp = mod > 0; const rule = button('rule', [], () => { sp = !sp; sfx('tap'); draw(); }, { role: 'switch' });
  const max = tierMax(loadSave().lv); let at = stage, cur = Math.min(tier, max); const maps = el('div', 'maps', [], { role: 'radiogroup', 'aria-label': 'เลือกด่าน' }), list = el('div', 'tlist', [], { role: 'radiogroup', 'aria-label': 'เลือกระดับความยาก' });
  const tip = el('p', 'maptip'), best = el('p', 'note best', '', { role: 'status' }); const draw = () => { tabs.replaceChildren(mode(false, false, 'ปราบบอส', 'ลุยด่านล้มอสูร'), mode(true, false, 'แข่งควบ', 'ใครถึงก่อนชนะ'), mode(true, true, 'ถ้วยแข่ง', `${CUP.rounds} สนามหาแชมป์`), mode(false, false, 'ประลอง', 'สู้กันเองในแก๊ง', true)); sizes.hidden = !pvp; tip.textContent = STAGES[at - 1].blurb; sizes.replaceChildren(...[false, true].map((x) => button(`chip${two === x ? ' on' : ''}`, x ? '2 ต่อ 2' : '1 ต่อ 1', () => { two = x; sfx('tap'); draw(); }, { role: 'radio', 'aria-checked': String(two === x) }))); how.replaceChildren(...(pvp ? DUEL_RULES : tour ? CUP_RULES : RULES).map((t) => el('li', '', t))); rule.hidden = list.hidden = run || pvp; how.hidden = !run && !pvp; b.classList.toggle('racing', run || pvp); ok.textContent = pvp ? go.replace('ลุย', 'ประลอง') : run ? go.replace('ลุย', 'แข่ง') : go; rule.classList.toggle('on', sp); rule.setAttribute('aria-checked', String(sp)); rule.replaceChildren(el('b', '', `กติกาพิเศษสัปดาห์นี้: ${def.name}`), el('i', '', sp ? 'เปิดอยู่' : 'ปิดอยู่'), el('small', '', `${def.text} · ชนะได้ EXP และหยก ×${MOD_BONUS}`)); best.textContent = pvp ? duelText() : tour ? `เส้นทาง: ${cupRoute(at).map((s) => STAGES[s - 1].name).join(' → ')}` : run ? lapText(at) : `${dropText(at, cur)} · ${sp ? 'กติกาพิเศษไม่นับสถิติเวลา' : bestText(at, cur)}`; maps.replaceChildren(...STAGES.map((s, i) => button(`map m${i + 1}${at === i + 1 ? ' on' : ''}`, [el('b', '', s.name), el('span', '', s.boss), el('small', '', s.blurb)], () => { at = i + 1; sfx('tap'); draw(); }, { role: 'radio', 'aria-checked': String(at === i + 1) }))); list.replaceChildren(...TIERS.slice(0, Math.max(4, max + 2)).map((t, i) => {
    const n = i + 1, open = n <= max, w = rewardOf(true, n, at, sp ? week : 0), k = button(`tier${n === cur ? ' on' : ''}`, [el('b', '', `ระดับ ${n}`), el('span', '', !open ? `เปิดเมื่อถึงเลเวล ${t.lv}` : n === 1 ? 'ศัตรูปกติ' : `ศัตรูแกร่ง ${t.mob} เท่า`), open && el('small', '', `${fmt(w.xp)} EXP · ${w.jade} หยก · ${w.core} แก่น`)], () => { cur = n; sfx('tap'); draw(); }, { role: 'radio', 'aria-checked': String(n === cur) }); k.disabled = !open; return k;
  })); };
  const ok = button('gold', go, () => { b.remove(); sfx('tap'); pick({ stage: at, tier: cur, mod: sp ? week : 0, race: run, cup: tour, duel: pvp, duo: two }); }), b = box('tiers', [el('h2', '', 'เลือกด่าน'), el('div', 'top2', [tabs, rule]), sizes, maps, tip, how, list, el('div', 'row foot', [best, button('ghost', 'ปิด', () => b.remove()), ok])]); draw();
}

/** กล่องรางวัลหลังจบรอบ */
export function rewardBox(r: Reward, before: Save, after: Save, extra: string[] = [], cls: ClassId = 'sword') {
  const [a, b] = [before, loadSave()].map((s) => statsOf(cls, growOf(s)).power), up = b > a && power(a, b);
  const news = [...extra, after.lv > before.lv && `เลื่อนเป็นเลเวล ${after.lv}`, tierMax(after.lv) > tierMax(before.lv) && `ปลดล็อกความยากระดับ ${tierMax(after.lv)}`, atGate(after) && 'ถึงคอขวดแล้ว ทะลวงขั้นเพื่อขึ้นเลเวลต่อ'].filter((x): x is string => !!x);
  return el('div', 'reward', [el('div', 'purse', [before.lv < MAX_LV && el('span', 'coin', [el('b', '', `+${fmt(r.xp)}`), ' EXP']), r.jade > 0 && coin('jade', r.jade, 'ได้หยก'), r.core > 0 && coin('core', r.core, 'ได้แก่นอัคคี')]), el('div', 'lvl', [el('span', 'lv', String(after.lv)), xpBar(after)]), up, ...news.map((t) => el('p', 'news', t))]);
}

/** ส่วนรหัสเซฟในหน้าตั้งค่า */
export function saveSection(changed: () => void) {
  const root = el('div', 'saves');
  const draw = (msg = '', bad = false) => {
    const code = encodeSave(loadSave()), out = el('input', 'link', [], { readonly: '', 'aria-label': 'รหัสเซฟของคุณ' }), inp = el('input', '', [], { type: 'text', placeholder: 'วางรหัสเซฟที่จดไว้', autocomplete: 'off', autocapitalize: 'characters', maxlength: '400', 'aria-label': 'รหัสเซฟที่จะกู้' }); out.value = code;
    const put = (s: Save, t: string) => { putSave(s); changed(); draw(t); };
    const sure = (q: string, yes: string, on: () => void) => { root.replaceChildren(el('p', '', q), el('div', 'row', [button('ghost', 'ยกเลิก', () => draw()), button('gold', yes, on)])); };
    root.replaceChildren(el('p', 'note', store.keeps ? 'เลเวลและของเก็บไว้ในเครื่องนี้ ถ้าจะย้ายเครื่อง ให้จดรหัสนี้ไว้ รหัสเปลี่ยนทุกครั้งที่ก้าวหน้า' : 'เครื่องนี้ไม่ยอมให้เกมจำเซฟ ปิดหน้าแล้วจะหาย จดรหัสนี้ไว้ก่อนออกทุกครั้ง'),
      el('div', 'row', [out, button('chip', 'คัดลอก', () => { out.select(); navigator.clipboard?.writeText(code).then(() => draw('คัดลอกแล้ว')).catch(() => draw('คัดลอกเองไม่ได้ กดค้างที่รหัสแล้วเลือกคัดลอก', true)); })]),
      el('div', 'row', [inp, button('chip', 'กู้เซฟ', () => { const s = decodeSave(inp.value.replace(/^.*#save=/s, '')); // วางลิงก์ย้ายเครื่องทั้งลิงก์ก็ได้
         if (!s) return draw('รหัสไม่ถูกต้อง ตรวจตัวอักษรอีกครั้ง', true); sure(`ใช้เซฟเลเวล ${s.lv} แทนเลเวล ${loadSave().lv} ในเครื่องนี้?`, 'ใช้เซฟนี้', () => put(s, 'กู้เซฟแล้ว')); })]),
      el('p', bad ? 'warn' : 'news', msg, { role: 'status' }), button('chip', 'ลบเซฟแล้วเริ่มใหม่', () => sure('ลบเลเวล หยก ชุด อุปกรณ์ และฉายาทั้งหมดในเครื่องนี้? กู้คืนได้ด้วยรหัสเซฟที่จดไว้เท่านั้น', 'ลบเซฟ', () => put({ ...NEW_SAVE }, 'เริ่มใหม่แล้ว'))));
  };
  draw(); return root;
}
