/** จอยสติ๊กซ้าย ลากหมุนกล้องขวา และคีย์บอร์ดกับเมาส์ */
export class Input {
  jx = 0; jy = 0; lookX = 0; lookY = 0; zoom = 0; dragging = false; on = false;
  private keys = new Set<string>(); private joy: { id: number; x: number; y: number } | null = null; private look: { id: number; x: number; y: number; mouse: boolean; moved: number } | null = null; private off: (() => void)[] = [];
  constructor(pad: HTMLElement, private stick: HTMLElement, private knob: HTMLElement, private act: (k: string, down: boolean) => void) {
    const L = <E extends Event>(t: EventTarget, k: string, f: (e: E) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    L<PointerEvent>(pad, 'pointerdown', (e) => {
      if (!this.on) return; pad.setPointerCapture(e.pointerId); const mouse = e.pointerType === 'mouse';
      if (!mouse && e.clientX < innerWidth * 0.42 && !this.joy) { this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.stick.style.left = `${e.clientX}px`; this.stick.style.top = `${e.clientY}px`; this.stick.classList.add('on'); this.move(e); return; }
      if (mouse && e.button === 0) this.act('atk', true);
      if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, mouse, moved: 0 };
    });
    L<PointerEvent>(pad, 'pointermove', (e) => { if (this.joy?.id === e.pointerId) this.move(e); else if (this.look?.id === e.pointerId) { const s = 0.0062; this.lookX -= (e.clientX - this.look.x) * s; this.lookY += (e.clientY - this.look.y) * s; this.look.x = e.clientX; this.look.y = e.clientY; this.dragging = true; } });
    const up = (e: PointerEvent) => { if (this.joy?.id === e.pointerId) this.release(); if (this.look?.id === e.pointerId) { this.look = null; this.dragging = false; } if (e.pointerType === 'mouse' && e.button <= 0) this.act('atk', false); };
    L<PointerEvent>(pad, 'pointerup', up); L<PointerEvent>(pad, 'pointercancel', up); L<Event>(pad, 'contextmenu', (e) => e.preventDefault()); L<WheelEvent>(pad, 'wheel', (e) => { this.zoom += Math.sign(e.deltaY) * 0.8; }, { passive: true });
    const map: Record<string, string> = { Digit1: 's1', Digit2: 's2', Digit3: 's3', Digit4: 'form', KeyR: 'form', Space: 'dodge', KeyE: 'help', KeyJ: 'atk', KeyQ: 'auto' };
    L<KeyboardEvent>(window, 'keydown', (e) => { if (!this.on || (e.target as HTMLElement).tagName === 'INPUT') return; if (/^(Key[WASD]|Arrow)/.test(e.code)) { this.keys.add(e.code); e.preventDefault(); } const k = map[e.code]; if (k) { e.preventDefault(); if (!e.repeat) this.act(k, true); } });
    L<KeyboardEvent>(window, 'keyup', (e) => { this.keys.delete(e.code); if (map[e.code] === 'atk') this.act('atk', false); }); L<Event>(window, 'blur', () => { this.keys.clear(); this.release(); this.act('atk', false); });
  }
  private move(e: PointerEvent) { const j = this.joy!, R = 52; let x = e.clientX - j.x, y = e.clientY - j.y; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } this.knob.style.transform = `translate(${x}px,${y}px)`; const k = Math.min(1, d / R); if (k < 0.16) { this.jx = this.jy = 0; return; } this.jx = x / R; this.jy = -y / R; const l = Math.hypot(this.jx, this.jy), t = Math.min(1, l * 1.35); this.jx *= t / l; this.jy *= t / l; }
  private release() { this.joy = null; this.jx = this.jy = 0; this.knob.style.transform = ''; this.stick.classList.remove('on'); this.stick.style.left = this.stick.style.top = ''; }
  /** ทิศที่กด: [ขวา, หน้า] ยาวไม่เกิน 1 */
  dir(): [number, number] { const k = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0), x = this.jx + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = this.jy + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
  dispose() { this.off.forEach((f) => f()); }
}
