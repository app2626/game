import { CLASSES, DODGE_CD, EMOTES, FOES, SAYS, type ClassId, type SkillKey, type StageDef } from '../../shared/data';
import type { Snap, SnapPlayer } from '../../shared/sim';
import { button, el, fmt, glyph, mmss } from './dom';
import { ICON, icon } from './icons';
import { isMuted, setMuted, sfx } from './audio';
import { store } from './store';

export interface HudOut { act(k: string, down: boolean): void; say(i: number): void; emote(i: number): void; leave(): void }
export const bar = (cls: string) => { const i = el('i'), g = el('b'), n = el('em'), e = el('div', `bar ${cls}`, [g, i, n]); return { e, set(v: number, m: number, txt = true, extra = 0) { const p = `${Math.max(0, Math.min(1, v / m)) * 100}%`; i.style.width = p; g.style.width = p; if (txt) n.textContent = `${fmt(Math.max(0, v))} / ${fmt(m)}${extra ? ` +${fmt(extra)}` : ''}`; e.classList.toggle('sh', extra > 0); } }; };

/** ส่วนที่ทุกโหมดใช้ร่วมกัน: ข้อความกลางจอ แจ้งเตือน ปุ่มคุย เสียง และออก */
export class Shell {
  protected banner = el('div', 'banner'); protected toastBox = el('div', 'toasts', [], { role: 'status' }); protected net = el('div', 'net', 'กำลังเชื่อมต่อใหม่…'); private bt = 0; private menu!: HTMLElement;
  protected chrome(o: Pick<HudOut, 'say' | 'emote' | 'leave'>, bye: string) {
    const says = el('div', 'says', [...SAYS.map((t, i) => button('', t, () => { o.say(i); this.menu.hidden = true; })), ...EMOTES.map((t, i) => button('em', t, () => { o.emote(i); this.menu.hidden = true; }))]); this.menu = says; says.hidden = true;
    const snd = button('mini', [glyph(isMuted() ? ICON.mute : ICON.sound)], () => { setMuted(!isMuted()); snd.replaceChildren(glyph(isMuted() ? ICON.mute : ICON.sound)); }, { 'aria-label': 'เปิดหรือปิดเสียง' });
    const quit = button('mini', [glyph(ICON.exit)], () => { ask.hidden = false; }, { 'aria-label': 'ออกจากรอบนี้' }), ask = el('div', 'ask', [el('div', 'card', [el('h2', '', 'ออกจากรอบนี้?'), el('p', '', bye), el('div', 'row', [button('ghost', 'เล่นต่อ', () => { ask.hidden = true; }), button('gold', 'ออก', () => o.leave())])])]); ask.hidden = true;
    const talk = button('mini', [glyph(ICON.chat)], () => { sfx('tap'); says.hidden = !says.hidden; }, { 'aria-label': 'ข้อความด่วนและท่าทาง' });
    this.net.hidden = true; return { tools: el('div', 'tools', [talk, snd, quit]), says, ask };
  }
  say(t: string, sub = '', ms = 2200, kind = '', over = '') { this.banner.className = `banner ${kind}`; this.banner.replaceChildren(...[over && el('small', '', over), el('strong', '', t), sub && el('span', '', sub)].filter((x): x is HTMLElement => !!x)); this.banner.classList.remove('go'); void this.banner.offsetWidth; this.banner.classList.add('go'); clearTimeout(this.bt); this.bt = window.setTimeout(() => this.banner.classList.remove('go'), ms); }
  toast(t: string) { const e = el('div', '', t); this.toastBox.append(e); while (this.toastBox.childElementCount > 3) this.toastBox.firstChild!.remove(); setTimeout(() => e.remove(), 3200); }
  retry(v: boolean, t = 'กำลังเชื่อมต่อใหม่…') { this.net.hidden = !v; this.net.textContent = t; }
}

/** หน้าปัดระหว่างลุย */
export class Hud extends Shell {
  protected glow = el('div', 'glow'); private comboN = el('strong'); private comboW = el('span'); private comboT = el('i'); private combo = el('div', 'combo', [el('div', '', [this.comboN, el('small', '', 'คอมโบ')]), this.comboW, el('b', '', [this.comboT])], { 'aria-hidden': 'true' });
  /** กำลังพักระหว่างบอสสองตัว */ rest = false; /** คำสั่งด่วนที่ขึ้นแทนภารกิจ */ order = ''; private bossN = el('strong'); private bossI = el('img', 'bf', [], { alt: '' }); /** หน้าบอสแต่ละตัว */ foeFaces = new Map<number, string>(); private path = el('div', 'path', 'กำลังเดินทางอัตโนมัติ', { hidden: '' });
  root: HTMLElement; pad = el('div', 'pad'); stick: HTMLElement; knob = el('i'); protected btn: Record<string, { b: HTMLElement; ring: HTMLElement; n: HTMLElement; was: boolean }> = {}; protected me = bar('hp'); private boss = bar('boss'); private bossBox: HTMLElement; private party = el('div', 'party'); private rows = new Map<number, { e: HTMLElement; b: ReturnType<typeof bar> }>(); private task = el('p'); private clock = el('span', 'clock'); protected vig = el('div', 'vig'); protected help: HTMLElement; protected autoB: HTMLElement; private phaseN = el('span', 'phase'); private last = ''; protected downBox: HTMLElement; protected downT = el('p'); tags = el('div', 'tags'); private pct = { v: -1 };
  constructor(private cls: ClassId, myName: string, private portraits: Record<ClassId, string>, private def: StageDef, private cdMul: number, /** สีร่างเซียน */ css: string, o: HudOut, bye = 'เพื่อนจะลุยต่อโดยไม่มีคุณ', quest = 'ภารกิจ') {
    super(); const C = CLASSES[cls], { tools, says, ask } = this.chrome(o, bye); this.stick = el('div', 'stick', [this.knob]);
    const hold = (k: string, c: string, ic: string, label: string) => { const ring = el('i', 'cd'), n = el('em'), b = el('button', `sk ${c}`, [glyph(ic), ring, n], { type: 'button', 'aria-label': label }); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('dn'); o.act(k, true); }); const up = () => { b.classList.remove('dn'); o.act(k, false); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', (e) => e.preventDefault()); this.btn[k] = { b, ring, n, was: true }; return b; };
    const keys = matchMedia('(hover:hover)').matches, K = (e: HTMLElement, t: string) => { if (keys) e.append(el('kbd', '', t)); return e; };
    const cluster = el('div', 'cluster', [K(hold('atk', 'atk', icon(cls, 'atk'), 'โจมตี'), 'คลิก'), K(hold('dodge', 'dodge', ICON.dodge, 'หลบ'), 'Space'), ...(['s1', 's2', 's3'] as SkillKey[]).map((k, i) => K(hold(k, k, icon(cls, k), `${C.skills[k].name}: ${C.skills[k].hint}`), String(i + 1))), K(hold('form', 'form', ICON.form, 'ร่างเซียน: ตีแรงขึ้น 50% นาน 8 วินาที ใช้ได้เมื่อปราณเต็ม'), '4')]); this.glow.style.setProperty('--fc', css); cluster.style.setProperty('--fc', css); this.combo.hidden = true;
    this.autoB = button('auto', 'Auto', () => { sfx('tap'); o.act('auto', true); }, { 'aria-pressed': 'false', 'aria-label': 'เล่นอัตโนมัติ' });
    this.help = el('button', 'help', [glyph(ICON.help), 'ชุบเพื่อน', keys && el('kbd', '', 'E')], { type: 'button', hidden: '' }); this.help.addEventListener('pointerdown', (e) => { e.preventDefault(); o.act('help', true); });
    this.bossBox = el('div', 'bossbox', [this.bossI, el('div', 'bn', [this.bossN, this.phaseN]), this.boss.e]); this.bossBox.hidden = true;
    this.downBox = el('div', 'downbox', [el('h2', '', 'คุณล้มแล้ว'), this.downT]); this.downBox.hidden = true;
    this.root = el('div', 'hud', [this.pad, this.tags, this.glow, this.vig, this.combo, el('div', 'mebox', [el('img', '', [], { src: portraits[cls], alt: '' }), el('div', '', [el('div', 'nm', [myName]), this.me.e])]), this.party, el('div', 'quest', [el('h3', '', [quest, this.clock]), this.task]), this.bossBox, tools, says, this.stick, cluster, this.autoB, this.help, this.path, this.banner, this.toastBox, this.downBox, this.net, ask]);
  }
  sync(s: Snap, you: number, names: Map<number, string>, on: Map<number, boolean>, cd: (k: string) => number, canHelp: boolean, helping: boolean) {
    const p = s.ps.find((x) => x.id === you); this.clock.textContent = mmss(s.left); if (!p) return; this.mine(p, cd);
    const boss = s.es.find((e) => e.k === 'boss'); this.bossBox.hidden = !boss; if (boss) { this.boss.set(boss.hp, boss.max, false); this.boss.e.querySelector('em')!.textContent = `${Math.ceil((boss.hp / boss.max) * 100)}%`; this.bossN.textContent = FOES[s.foe].name; const f = this.foeFaces.get(s.foe); this.bossI.hidden = !f; if (f && this.bossI.src !== f) this.bossI.src = f; const all = this.def.foes; this.phaseN.textContent = `${all.length > 1 ? `ตัวที่ ${all.indexOf(s.foe) + 1}/${all.length} · ` : ''}ขั้น ${s.phase || 1}/3`; }
    const mobs = s.es.filter((e) => e.k !== 'boss').length, cleared = s.gate === -999 ? 3 : [-35, -59, -79].indexOf(s.gate); const pearls = s.es.filter((e) => e.k === 'pearl').length, t = boss && this.order ? this.order : boss ? (pearls ? `ทุบไข่มุกให้ครบ เหลือ ${pearls} ลูก` : mobs ? `ปราบบอส ระวัง${s.foe === 7 ? 'หน้ากากตะวัน' : s.foe === 6 ? 'หุ่นเงา' : s.foe === 5 ? 'แมงกะพรุนโคม' : s.foe === 4 ? 'ภูตถ่าน' : 'ภูตโคมไฟ'} ${mobs} ตัว` : FOES[s.foe].task) : this.rest ? 'พักหายใจ อสูรตัวต่อไปกำลังลงมา' : mobs ? `ระลอก ${s.wave}/3 เหลือศัตรู ${mobs} ตัว` : cleared >= 3 ? 'เข้าลานศิลาไปเผชิญบอส' : `เดินหน้าไประลอกที่ ${Math.min(3, cleared + 1)}`; if (t !== this.last) { this.last = t; this.task.textContent = t; }
    this.help.hidden = !canHelp; this.help.classList.toggle('on', helping); this.downBox.hidden = p.st !== 'down'; if (p.st === 'down') this.downT.textContent = p.rev > 0 ? `กำลังลุก ${Math.round(p.rev * 100)}%` : s.ps.length > 1 ? 'รอเพื่อนมาชุบ' : 'ใช้พลังฟื้นครั้งเดียวไปแล้ว';
    for (const q of s.ps) if (q.id !== you) this.row(q, names.get(q.id) ?? 'เพื่อน', on.get(q.id) !== false);
  }
  /** เลือด ปุ่มทักษะ ปราณ และ Auto ของตัวเอง ใช้ร่วมกับโหมดประลอง */
  protected mine(p: SnapPlayer, cd: (k: string) => number) {
    this.me.set(p.hp, p.max, true, p.sh); if (this.pct.v !== p.hp) { this.pct.v = p.hp; this.vig.classList.toggle('low', p.hp > 0 && p.hp / p.max < 0.3); }
    for (const [k, b] of Object.entries(this.btn)) { if (k === 'atk' || k === 'form') continue; const left = cd(k), tot = k === 'dodge' ? DODGE_CD : CLASSES[this.cls].skills[k as SkillKey].cd * this.cdMul, ok = left <= 0.05; b.ring.style.setProperty('--p', `${Math.min(1, left / tot) * 360}deg`); b.n.textContent = ok ? '' : left >= 1 ? String(Math.ceil(left)) : left.toFixed(1); b.b.classList.toggle('cool', !ok); if (ok && !b.was && k !== 'dodge') { sfx('ready'); b.b.classList.remove('pop'); void b.b.offsetWidth; b.b.classList.add('pop'); } b.was = ok; }
    this.qi(p.qi, !!p.form); this.autoB.classList.toggle('on', !!p.auto); this.autoB.setAttribute('aria-pressed', String(!!p.auto));
  }
  /** เดินเองอยู่และไม่มีศัตรู */
  going(on: boolean) { this.path.hidden = !on; }
  private wasFull = false;
  private qi(v: number, form: boolean) {
    const f = this.btn.form, full = !form && v >= 100; f.ring.style.setProperty('--q', `${v * 3.6}deg`); f.b.classList.toggle('full', full); f.b.classList.toggle('on', form); f.b.setAttribute('aria-disabled', String(!full)); this.glow.classList.toggle('on', form);
    if (full && !this.wasFull) { sfx('ready'); if (store.get('form') !== '1') this.toast(matchMedia('(hover:hover)').matches ? 'ปราณเต็มแล้ว! กด 4 เพื่อเข้าร่างเซียน' : 'ปราณเต็มแล้ว! กดปุ่มปีกเพื่อเข้าร่างเซียน'); } this.wasFull = full;
  }
  /** n ต่ำกว่า 3 ยังไม่แสดง left คือเวลาที่เหลือก่อนขาด */
  count(n: number, left: number, word: string) { this.combo.hidden = n < 3; if (n < 3) { this.shown = 0; return; } this.comboT.style.transform = `scaleX(${left.toFixed(3)})`; if (n === this.shown) return; this.shown = n; this.comboN.textContent = String(n); this.comboW.textContent = word; this.combo.classList.remove('hit'); void this.combo.offsetWidth; this.combo.classList.add('hit'); }
  private shown = 0;
  protected row(p: SnapPlayer, name: string, on: boolean) { let r = this.rows.get(p.id); if (!r) { const b = bar('mini-hp'); r = { b, e: el('div', 'mate', [el('img', '', [], { src: this.portraits[p.cls], alt: '' }), el('div', '', [el('span', 'nm', name), b.e, el('span', 'st')])]) }; this.rows.set(p.id, r); this.party.append(r.e); this.party.classList.toggle('crowd', this.rows.size > 3); } r.b.set(p.hp, p.max, false); r.e.classList.toggle('dead', p.st !== 'ok'); r.e.querySelector('.st')!.textContent = p.st === 'down' ? 'ล้ม! ไปชุบ' : p.st === 'gone' ? 'ออกไปแล้ว' : on ? '' : 'เน็ตหลุด'; }
  hurt() { this.vig.classList.remove('hit'); void this.vig.offsetWidth; this.vig.classList.add('hit'); }
  /** ปุ่มที่กำลังสอนให้กด */
  light(k: string | null) { for (const e of [this.stick, ...Object.values(this.btn).map((b) => b.b)]) e.classList.remove('teach'); const l = k === 'move' ? [this.stick] : k === 'skill' ? ['s1', 's2', 's3'].map((x) => this.btn[x].b) : k ? [this.btn[k].b] : []; l.forEach((e) => e.classList.add('teach')); }
}
