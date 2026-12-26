import type { ClassId } from '../../shared/data';
import { COURSE, DASH, LAPS, covered } from '../../shared/race';
import type { Snap } from '../../shared/sim';
import { el, glyph, mmss } from './dom';
import { Shell, type HudOut } from './hud';
import { ICON } from './icons';
import { sfx } from './audio';

/** หน้าปัดโหมดแข่งควบ: อันดับ รอบ แถบสนาม และปุ่มเร่ง */
export class RaceHud extends Shell {
  root: HTMLElement; pad = el('div', 'pad'); knob = el('i'); stick = el('div', 'stick', [this.knob]); tags = el('div', 'tags');
  private place = el('strong', '', '–'); private of = el('small'); private lap = el('span'); private clock = el('span'); private dash: HTMLElement; private ring = el('i', 'cd'); private strip = el('div', 'strip', [el('i')], { 'aria-hidden': 'true' }); private dots = new Map<number, HTMLElement>(); private was = 0; private full = false; private wrong = el('div', 'wrong', 'ผิดทาง หันกลับไปหาลำแสงสีเขียว', { role: 'status' });
  constructor(private portraits: Record<ClassId, string>, css: string, o: HudOut) {
    super(); const { tools, says, ask } = this.chrome(o, 'เพื่อนจะแข่งต่อโดยไม่มีคุณ และรอบนี้จะไม่ได้รางวัล'), keys = matchMedia('(hover:hover)').matches;
    this.dash = el('button', 'sk dash', [glyph(ICON.dash), this.ring, el('b', '', 'เร่ง'), keys && el('kbd', '', 'Space')], { type: 'button', 'aria-label': `เร่ง ใช้ปราณ ${DASH.cost} ระหว่างเร่งไม่สะดุด` });
    this.dash.addEventListener('pointerdown', (e) => { e.preventDefault(); o.act('form', true); }); this.dash.addEventListener('contextmenu', (e) => e.preventDefault()); this.dash.style.setProperty('--fc', css); this.wrong.hidden = true;
    this.root = el('div', 'hud racing', [this.pad, this.tags, el('div', 'rank', [el('div', '', [this.place, this.of]), this.lap, this.clock], { 'aria-label': 'อันดับและรอบ' }), this.strip, tools, says, this.stick, this.dash, this.wrong, this.banner, this.toastBox, this.net, ask]);
  }
  sync(s: Snap, you: number, qi: number, time: number, off: boolean) {
    const r = s.race!, me = r.ps.find((p) => p.id === you); if (!me) return; const n = s.ps.filter((p) => p.st !== 'gone').length;
    if (me.place !== this.was) { if (this.was && s.race!.go <= 0) { this.place.classList.remove('up', 'dn'); void this.place.offsetWidth; this.place.classList.add(me.place < this.was ? 'up' : 'dn'); } this.was = me.place; this.place.textContent = `ที่ ${me.place}`; } this.of.textContent = `/${n}`;
    this.lap.textContent = me.time ? 'เข้าเส้นชัยแล้ว' : `รอบ ${Math.min(LAPS, Math.floor(me.leg / 2) + 1)}/${LAPS}`; this.clock.textContent = mmss(me.time || time); this.wrong.hidden = !off;
    this.ring.style.setProperty('--q', `${qi * 3.6}deg`); const ok = qi >= DASH.cost && !me.time; this.dash.classList.toggle('full', ok); this.dash.setAttribute('aria-disabled', String(!ok)); if (ok && !this.full && r.go <= 0) sfx('ready', 0.6); this.full = ok;
    for (const p of r.ps) {
      const q = s.ps.find((x) => x.id === p.id)!; let d = this.dots.get(p.id); if (!d) { d = el('span', p.id === you ? 'me' : '', [el('img', '', [], { src: this.portraits[q.cls], alt: '' })]); this.dots.set(p.id, d); this.strip.append(d); }
      d.hidden = q.st === 'gone'; d.style.left = `${(100 * (p.time ? COURSE : covered(p.leg, q.z))) / COURSE}%`;
    }
  }
}
