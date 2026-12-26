import { STAGES, type ClassId } from '../../shared/data';
import { DUEL, type Side } from '../../shared/duel';
import type { Snap, SnapPlayer } from '../../shared/sim';
import { el, mmss } from './dom';
import { Hud, bar, type HudOut } from './hud';

/** หน้าปัดโหมดประลอง: ปุ่มและเลือดตัวเองเหมือนโหมดล้มบอส ส่วนบนเป็นคะแนนยกกับเลือดคู่ต่อสู้ */
export class DuelHud extends Hud {
  private ours = el('div', 'pips'); private theirs = el('div', 'pips them'); private time = el('strong'); private round = el('small'); private foes = el('div', 'foes'); private list = new Map<number, { e: HTMLElement; b: ReturnType<typeof bar> }>(); private warn = el('div', 'zonewarn', 'วงกำลังหด อยู่ในวง!', { role: 'status' }); private was = '';
  constructor(cls: ClassId, name: string, private faces: Record<ClassId, string>, css: string, o: HudOut) {
    super(cls, name, faces, STAGES[0], 1, css, o, 'ออกตอนนี้จะไม่ได้รางวัล และเพื่อนต้องสู้ต่อโดยไม่มีคุณ'); this.root.classList.add('dueling'); this.warn.hidden = true;
    this.tags.after(el('div', 'duelbox', [el('div', 'score', [this.ours, el('div', 'mid', [this.time, this.round]), this.theirs]), this.foes]), this.warn);
  }
  draw(s: Snap, you: number, side: Side, names: Map<number, string>, on: Map<number, boolean>, cd: (k: string) => number, out: boolean) {
    const p = s.ps.find((x) => x.id === you), d = s.duel!; if (!p) return; this.mine(p, cd); this.time.textContent = mmss(s.left); this.time.classList.toggle('low', !!d.on && s.left <= 10); this.round.textContent = `ยก ${d.n}`; this.vig.classList.toggle('low', p.hp > 0 && (out || p.hp / p.max < 0.3));
    const key = d.wins.join() + side; if (key !== this.was) { this.was = key; for (const [e, n] of [[this.ours, d.wins[side]], [this.theirs, d.wins[side ? 0 : 1]]] as const) { e.replaceChildren(...Array.from({ length: DUEL.wins }, (_, i) => el('i', i < n ? 'on' : ''))); e.setAttribute('aria-label', `ชนะ ${n} ยก`); } }
    this.warn.hidden = !d.on || (!out && d.zone > DUEL.r - 0.05) || p.st !== 'ok'; this.warn.textContent = out ? 'อยู่นอกวง เลือดลด รีบเข้าไป!' : 'วงกำลังหด อยู่ในวงไว้'; this.warn.classList.toggle('hot', out);
    const two = s.ps.length > 2; this.downBox.hidden = p.st !== 'down' || !d.on || !two; this.downT.textContent = 'รอเพื่อนร่วมทีมสู้ต่อ ยกหน้ากลับมาใหม่';
    for (const q of s.ps) { if (q.id === you) continue; const name = names.get(q.id) ?? 'เพื่อน'; if (d.ps.find((x) => x.id === q.id)?.side === side) { this.row(q, name, on.get(q.id) !== false); const st = this.mateState(q); if (st) st.textContent = st.textContent === 'ล้ม! ไปชุบ' ? 'ล้มแล้ว' : st.textContent; } else this.foe(q, name, on.get(q.id) !== false); }
  }
  private mateState(q: SnapPlayer) { return q.st === 'down' ? this.root.querySelector<HTMLElement>('.party .mate.dead .st') : null; }
  private foe(p: SnapPlayer, name: string, on: boolean) {
    let r = this.list.get(p.id); if (!r) { const b = bar('foe'); r = { b, e: el('div', 'foe1', [el('img', '', [], { src: this.faces[p.cls], alt: '' }), el('div', '', [el('span', 'nm', name), b.e])]) }; this.list.set(p.id, r); this.foes.append(r.e); }
    r.b.set(p.hp, p.max, false, p.sh); r.e.classList.toggle('dead', p.st !== 'ok'); r.e.querySelector('.nm')!.textContent = p.st === 'gone' ? `${name} ออกไปแล้ว` : on ? name : `${name} (เน็ตหลุด)`;
  }
}
