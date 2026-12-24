import { REVIVE_RANGE, SPEED } from './data';
import type { ClientMsg, ServerMsg } from './protocol';
import { inside, type Shape, type Snap } from './sim';

/** เพื่อน AI: ตีเอง หลบวงแดงเป็นส่วนใหญ่ และวิ่งไปชุบคนล้ม */
export class Pal {
  id = 0; private warns: { s: Shape; at: number; dodge: boolean }[] = []; private busy = false; private x = 0; private z = 0;
  constructor(private say: (m: ClientMsg) => void, /** เดินตามผู้เล่นคนนี้เมื่อยังไม่มีศัตรูใกล้ๆ จะได้ไม่วิ่งไปตีหมดก่อน */ public follow = 0) {}
  on(m: ServerMsg) {
    if (m.t === 'room') { this.id = m.you; return; } if (m.t === 'start') { this.say({ t: 'auto', on: true }); this.warns = []; this.busy = false; return; }
    if (m.t !== 's') return; const t = m.s.t, me = m.s.ps.find((p) => p.id === this.id); if (!me) return;
    for (const e of m.ev) { if (e.e === 'warn') this.warns.push({ s: e.shape, at: t + e.dur, dodge: Math.random() < 0.72 }); if (e.e === 'end') this.busy = false; }
    this.warns = this.warns.filter((w) => w.at > t - 0.1); if (me.st !== 'ok') return;
    if (!this.busy) { this.x = me.x; this.z = me.z; }
    for (const w of this.warns) if (w.dodge && w.at - t < 0.38 && w.at - t > 0.02 && me.cd.dodge <= 0.05 && inside(w.s, me.x, me.z, 0.3)) { w.dodge = false; const r = w.s.s === 'line' || w.s.s === 'fan' ? w.s.rot + (Math.random() < 0.5 ? 1.5 : -1.5) : w.s.s === 'ring' ? Math.atan2(w.s.x - me.x, w.s.z - me.z) : Math.atan2(me.x - w.s.x, me.z - w.s.z); this.say({ t: 'act', k: 'dodge', r }); return; }
    this.rescue(m.s, me.x, me.z);
  }
  private rescue(s: Snap, x: number, z: number) {
    const d = s.ps.filter((p) => p.st === 'down' && !s.ps.some((o) => o.helping && o.id !== this.id && Math.hypot(o.x - p.x, o.z - p.z) < REVIVE_RANGE)).map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d)[0];
    const lead = s.ps.find((p) => p.id === this.follow && p.st === 'ok');
    if (!d && lead && !s.es.some((e) => e.k === 'boss' || Math.hypot(e.x - lead.x, e.z - lead.z) < 15)) {
      if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
      const side = this.id % 2 ? 1.8 : -1.8, dx = lead.x + side - x, dz = lead.z + 1.2 - z, far = Math.hypot(dx, dz); if (far > 1.2) { const k = Math.min(far, SPEED * 0.1), r = Math.atan2(dx, dz); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return;
    }
    if (!d || this.warns.some((w) => inside(w.s, x, z, 0.4))) { if (this.busy) { this.busy = false; this.say({ t: 'help', on: false }); this.say({ t: 'auto', on: true }); } return; }
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    if (d.d < REVIVE_RANGE - 0.8) { if (!s.ps.find((p) => p.id === this.id)!.helping) this.say({ t: 'help', on: true }); return; }
    const k = Math.min(d.d - 1.4, SPEED * 0.1), r = Math.atan2(d.p.x - x, d.p.z - z); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r });
  }
}
