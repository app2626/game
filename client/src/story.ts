/** เรื่องราวของแต่ละด่าน ฉากเปิดที่กดข้ามได้ และหน้ารวมบท เป็นของเครื่องผู้เล่นล้วน เซิร์ฟเวอร์ไม่รู้จัก */
import { CLASSES, STAGES, type ClassId } from '../../shared/data';
import { TITLES, hasTitle } from '../../shared/title';
import { sfx } from './audio';
import { $ui, button, el } from './dom';
import { loadSave } from './growth';
import { store } from './store';

export type Line = [ClassId, string];
export interface Chapter { /** ชื่อบท */ name: string; /** เล่าก่อนเข้าด่าน */ open: Line[]; /** สมญาของบอส ขึ้นตอนเผชิญหน้า */ epithet: string; /** พูดเมื่อชนะ */ end: Line }
export const TALE = 'ร้อยปีก่อน ตราเมฆาที่ผนึกเหล่าอสูรแตกเป็นเจ็ดเสี่ยง ส่วนแก่นตราหายไปกับแสงตะวัน ผู้ถือพันธะเมฆาทั้งหกออกตามเก็บเศษตรากลับคืน ก่อนที่สิ่งซึ่งหลับอยู่ใต้ผนึกจะลืมตา';
export const CHAPTERS: Chapter[] = [
  { name: 'ต้นวิญญาณร่วงโรย', epithet: 'ผู้กลืนเศษตราเมฆา', open: [['fan', 'ต้นวิญญาณท้ายหุบเขาทิ้งดอกทั้งที่ยังไม่ถึงฤดู มีบางอย่างดูดปราณจากรากมันอยู่'], ['sword', 'พยัคฆ์เถ้าอัคคีกลืนเศษตราเมฆาเข้าไป ไฟในตัวมันถึงไม่ยอมดับ ตามข้ามา']], end: ['fan', 'เศษตรากลับมาแล้ว ฟังสิ มันกำลังเรียกหาชิ้นที่เหลือ'] },
  { name: 'จันทร์ที่ไม่ยอมตก', epithet: 'ผู้เฝ้ารอใต้จันทรา', open: [['bow', 'คืนนี้ยาวมาสามเดือนแล้ว ทะเลสาบแข็งจนเงาจันทร์ขยับไม่ได้'], ['qin', 'จิ้งจอกตนนั้นหยุดเวลาไว้รอใครสักคน บทเพลงของนางเศร้าเกินกว่าจะปล่อยไว้']], end: ['qin', 'หลับเถิด ฟ้าจะสางแล้ว เศษตรานี้อุ่นขึ้นในมือข้า'] },
  { name: 'คืนสองอสูร', epithet: 'เงาที่ผนึกปลุกขึ้นมา', open: [['spear', 'พยัคฆ์กับจิ้งจอกล้มไปแล้วมิใช่หรือ เหตุใดข้ายังได้ยินเสียงคำราม'], ['sword', 'เศษตราจำอสูรทั้งสองได้ มันสร้างเงาขึ้นมาทดสอบเรา ตั้งหลักให้มั่น']], end: ['spear', 'เงาสลายแล้ว แต่มีเสียงหนึ่งหัวเราะมาจากเหนือเมฆ'] },
  { name: 'สำนักเหนือเมฆ', epithet: 'ผู้พิทักษ์ที่ลืมคำสัตย์', open: [['bow', 'นี่คือสำนักที่หลอมตราเมฆาขึ้นมา ดอกม่วงยังบาน แต่ไม่เหลือใครสักคน'], ['fan', 'มังกรศิลาเคยสาบานจะเฝ้าที่นี่ร้อยปี ครบกำหนดแล้ว ทว่าไม่มีผู้ใดบอกให้มันพัก']], end: ['bow', 'มังกรก้มหัวให้ก่อนสลายไป มันส่งเศษตราให้เรากับมือ'] },
  { name: 'ไฟใต้ราตรี', epithet: 'แม่ทัพผู้หลอมจากเถ้าถ่าน', open: [['spear', 'กองทัพนี้ถูกฝังไว้กับลาวา ถึงตายไปแล้วก็ยังเดินแถวไม่หยุด'], ['qin', 'ล้มแม่ทัพได้ ทั้งกองก็จะได้พัก แค่อย่ายืนฟังเพลงของข้าในบ่อไฟก็พอ']], end: ['spear', 'พักได้แล้ว ทหารทั้งหลาย เศษตราเย็นลงแล้ว'] },
  { name: 'ใต้ผืนน้ำมรกต', epithet: 'ผู้แบกความลับของผนึก', open: [['fan', 'เศษตราชิ้นที่ลึกที่สุดจมอยู่ในวังบาดาล เต่าทมิฬเฝ้ามันมาตั้งแต่ก่อนมีตรา'], ['sword', 'มันไม่ได้แย่งเศษตรา มันซ่อนไว้จากใครบางคน ไปถามให้รู้เรื่องกัน']], end: ['sword', 'เต่าเฒ่าบอกว่าไม่มีใครทำลายตราเมฆา เมื่อร้อยปีก่อน มันแตกจากข้างใน'] },
  { name: 'ผู้ไร้นามใต้ผนึก', epithet: 'ผู้สละชื่อให้ผนึก', open: [['sword', 'เต่าเฒ่าพูดถูก ผู้ที่ทำให้ตราแตกอยู่ในผนึกนั้นมาตลอดร้อยปี และตอนนี้เขาตื่นแล้ว'], ['qin', 'เขาสละชื่อของตนเพื่อปิดผนึก จนเหลือเพียงเงากับดาบ ไม่มีใครจำได้อีกว่าเขาเป็นใคร']], end: ['qin', 'ข้าได้ยินชื่อเขาแล้ว เบาเหมือนใบไผ่ร่วง พักเถิด ผู้พิทักษ์คนแรกของตราเมฆา'] },
  { name: 'ตะวันที่ไม่ยอมลับ', epithet: 'ผู้แบกแก่นตราไว้กลางฟ้า', open: [['brush', 'เศษตราครบเจ็ดแล้ว แต่ตรงกลางยังว่าง แก่นตราถูกคาบมาที่นี่ ตะวันถึงค้างอยู่ขอบฟ้ามาร้อยปี'], ['spear', 'นครทั้งนครจมทรายเพราะไม่เคยมีกลางคืน ได้เวลาบอกนกตัวนั้นให้วางของลงเสียที']], end: ['brush', 'ตะวันลับฟ้าแล้ว ดาวดวงแรกในรอบร้อยปี ข้าจะวาดมันไว้ข้างชื่อพวกเราทุกคน'] },
];
/** ฉายาล้มบอสของแต่ละด่าน ใช้บอกว่าเก็บเศษตราของบทนั้นแล้ว จึงติดไปกับรหัสเซฟด้วย */
const BADGE = STAGES.map((s) => TITLES.findIndex((t) => t.how === `ชนะด่าน${s.name}`) + 1);
export const shardOf = (tt: number, stage: number) => hasTitle(tt, BADGE[stage - 1]);
export const shards = (tt: number) => STAGES.filter((_, i) => shardOf(tt, i + 1)).length;
const seen = () => Number(store.get('story')) || 0;
export const heard = (stage: number) => (seen() >> stage & 1) === 1;
export const remember = (stage: number) => store.set('story', String(seen() | 1 << stage));

/** ฉากเปิดด่าน: แถบดำบนล่าง ชื่อบท แล้วบทสนทนา แตะเพื่อไปต่อ ไม่แตะก็เดินเอง */
export class Opening {
  root = el('div', 'open'); /** 0 = ชมฉาก 1 = คุยกัน */ step = 0; done = false; private at = -1; private timer = 0; private lines: Line[];
  constructor(stage: number, private faces: Record<ClassId, string>, private end: () => void) {
    const c = CHAPTERS[stage - 1]; this.lines = c.open; remember(stage);
    this.root.append(el('div', 'oc', [el('small', '', `บทที่ ${stage}`), el('strong', '', c.name), el('span', '', STAGES[stage - 1].name)]), button('skip', 'ข้าม', () => { sfx('tap'); this.close(); }));
  }
  /** เริ่มนับเวลาเมื่อภาพแรกขึ้นแล้ว เครื่องช้าจะได้ทันเห็นชื่อบท */
  play() { if (!this.timer) this.timer = window.setTimeout(() => this.next(), 3300); }
  private next() {
    clearTimeout(this.timer); if (this.done) return; this.step = 1; const l = this.lines[++this.at]; if (!l) return this.close(); this.root.querySelector('.oc')?.remove(); this.root.querySelector('.tell')?.remove();
    this.root.append(talk(l, this.faces, () => { sfx('tap'); this.next(); })); this.timer = window.setTimeout(() => this.next(), 2600 + l[1].length * 38);
  }
  close() { if (this.done) return; this.done = true; clearTimeout(this.timer); this.root.classList.add('out'); setTimeout(() => this.root.remove(), 400); this.end(); }
}
/** กันบรรทัดตัดกลางคำที่คิดขึ้นเอง */
const glue = (t: string) => t.replace(/เศษตรา/g, 'เศษ\u2060ตรา').replace(/ตราเมฆา/g, 'ตรา\u2060เมฆา');
export function talk([who, text]: Line, faces: Record<ClassId, string>, on?: () => void) {
  const kids = [el('img', '', [], { src: faces[who], alt: '' }), el('div', '', [el('b', '', CLASSES[who].name), el('p', '', glue(text))])];
  return on ? button(`tell ${who}`, [...kids, el('i')], on, { 'aria-label': `${CLASSES[who].name}: ${text} แตะเพื่อไปต่อ` }) : el('div', `tell ${who}`, kids);
}

/** ตราเมฆา: เศษตราเรียงรอบแกน เศษที่ได้แล้วเรืองแสง */
function emblem(tt: number) {
  /* บทที่แปดคือแก่นกลาง */ const n = 7, p = (a: number, r: number) => `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`, cut = 0.07, all = shards(tt) === CHAPTERS.length;
  const parts = STAGES.slice(0, n).map((_, i) => { const a = (i / n) * 6.2832 + cut, b = ((i + 1) / n) * 6.2832 - cut, m = (a + b) / 2; return `<path class="${shardOf(tt, i + 1) ? 'on' : ''}" d="M${p(a, 21)} L${p(a, 40)} Q${p(m, 51)} ${p(b, 40)} L${p(b, 21)} Q${p(m, 17)} ${p(a, 21)}Z"/>`; }).join('');
  const e = el('div', `emblem${all ? ' all' : ''}`, [], { 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" class="rim"/>${parts}<circle cx="50" cy="50" r="12" class="core${shardOf(tt, 8) ? ' on' : ''}"/></svg>`; return e;
}
export function storyButton() { const n = shards(loadSave().tt), b = button(`chip daily saga${n === CHAPTERS.length ? ' all' : ''}`, [el('span', '', 'ตราเมฆา'), el('b', '', `${n}/${CHAPTERS.length}`)], () => { sfx('tap'); open(); }, { 'aria-label': `เรื่องราวตราเมฆา เก็บแล้ว ${n} จาก ${CHAPTERS.length} ชิ้น` }); return b; }
function open() {
  const tt = loadSave().tt, n = shards(tt), box = el('div', 'ask', [el('div', 'card tale', [el('div', 'th', [emblem(tt), el('div', '', [el('h2', '', 'ตราเมฆา'), el('p', '', n === CHAPTERS.length ? 'ตราเมฆากลับมาเต็มดวงแล้ว ทั้งเจ็ดเศษและแก่นกลาง คืนนี้ฟ้ามืดได้อย่างที่ควรเป็น แต่ยังมีรอยร้าวบางๆ ที่ไม่มีใครเป็นคนทำ' : TALE)])]),
    el('ol', 'chaps', CHAPTERS.map((c, i) => { const got = shardOf(tt, i + 1); return el('li', got ? 'got' : '', [el('small', '', `บทที่ ${i + 1} · ${STAGES[i].name}`), el('b', '', c.name), el('p', '', got ? `${CLASSES[c.end[0]].name}: ${c.end[1]}` : heard(i + 1) ? `${CLASSES[c.open[0][0]].name}: ${c.open[0][1]}` : 'ยังไม่เคยไปที่นี่'), el('span', '', got ? (i === 7 ? 'ได้แก่นตราแล้ว' : 'ได้เศษตราแล้ว') : i === 7 ? 'ล้มบอสเพื่อนำแก่นตรากลับมา' : 'ล้มบอสเพื่อเก็บเศษตรา')]); })),
    button('gold', 'ปิด', () => box.remove())])]);
  box.addEventListener('click', (e) => { if (e.target === box) box.remove(); }); $ui().append(box);
}
