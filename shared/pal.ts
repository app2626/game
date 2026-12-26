import { REVIVE_RANGE, SPEED } from './data';
import { RIDE } from './mount';
import type { ClientMsg, ServerMsg } from './protocol';
import { inside, type Shape, type Snap } from './sim';
import { ARENA } from './world';

/** เพื่อน AI: ตีเอง หลบวงแดงเป็นส่วนใหญ่ และวิ่งไปชุบคนล้ม */
export class Pal {
  id = 0; private warns: { s: Shape; at: number; dodge: boolean; move: string }[] = []; private busy = false; private guard = 0; private x = 0; private z = 0;
  constructor(private say: (m: ClientMsg) => void, /** เดินตามผู้เล่นคนนี้เมื่อยังไม่มีศัตรูใกล้ๆ จะได้ไม่วิ่งไปตีหมดก่อน */ public follow = 0) {}
  on(m: ServerMsg) {
    if (m.t === 'room') { this.id = m.you; return; } if (m.t === 'start') { this.say({ t: 'auto', on: true }); this.warns = []; this.busy = false; this.guard = 0; return; }
    if (m.t !== 's') return; const t = m.s.t, me = m.s.ps.find((p) => p.id === this.id); if (!me) return;
    for (const e of m.ev) { if (e.e === 'warn') this.warns.push({ s: e.shape, at: t + e.dur, dodge: Math.random() < 0.72, move: e.move }); if (e.e === 'end') this.busy = false; if (e.e === 'seal' || e.e === 'sun') this.guard = t + e.dur; }
    this.warns = this.warns.filter((w) => w.at > t - 0.1); if (me.st !== 'ok') return;
    if (!this.busy) { this.x = me.x; this.z = me.z; }
    for (const w of this.warns) if (w.dodge && w.at - t < 0.38 && w.at - t > 0.02 && me.cd.dodge <= 0.05 && inside(w.s, me.x, me.z, 0.3)) { w.dodge = false; const r = w.move === 'march' && w.s.s === 'line' ? w.s.rot + Math.PI / 2 /* แถวดาบ: กลิ้งข้ามไปฝั่งที่ปักไปแล้ว */ : w.s.s === 'line' || w.s.s === 'fan' ? w.s.rot + (Math.random() < 0.5 ? 1.5 : -1.5) : w.s.s === 'ring' ? Math.atan2(w.s.x - me.x, w.s.z - me.z) : Math.atan2(me.x - w.s.x, me.z - w.s.z); this.say({ t: 'act', k: 'dodge', r }); return; }
    // กางวงผนึกอยู่: ปล่อยให้ Auto พาไปยืนวงที่ยังว่าง ไม่วิ่งไปชุบใครก่อน
    if (t < this.guard) { if (this.busy) { this.busy = false; this.say({ t: 'help', on: false }); this.say({ t: 'auto', on: true }); } return; }
    if (!this.shade(t, me.x, me.z) && !this.shelter(t, me.x, me.z) && !this.lane(t, me.x, me.z) && !this.stepOut(t, me.x, me.z)) this.rescue(m.s, me.x, me.z);
  }
  /** พายุทั้งลาน กลิ้งทีเดียวไม่ถึง ต้องวิ่งเข้าตาพายุ */
  private shelter(t: number, x: number, z: number) {
    const w = this.warns.find((w) => w.dodge && w.at > t && w.s.s === 'ring' && w.s.r0 < 5.5); if (!w) return false;
    const dx = w.s.x - x, dz = w.s.z - z, d = Math.hypot(dx, dz); if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    if (d > 2.2) { const k = Math.min(d - 2, SPEED * 0.1), r = Math.atan2(dx, dz); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return true;
  }
  /** แสงผลาญ: วิ่งเข้าเงาเสาที่ใกล้สุด เงาอยู่ตรงช่องระหว่างแถบแสงสองแถบ */
  private shade(t: number, x: number, z: number) {
    const lit = this.warns.filter((w) => w.move === 'glare' && w.at > t && w.s.s === 'fan'); if (!lit.length || !lit[0].dodge) return false;
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    let bx = x, bz = z, low = Infinity; for (const w of lit) if (w.s.s === 'fan') { const a = w.s.rot + Math.PI / lit.length, q = 8 + (this.id % 3) * 1.4, px = w.s.x + Math.sin(a) * q, pz = w.s.z + Math.cos(a) * q, d = Math.hypot(px - x, pz - z); if (d < low) { low = d; bx = px; bz = pz; } }
    if (low > 0.4) { const k = Math.min(low, SPEED * 0.1), r = Math.atan2(bx - x, bz - z); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return true;
  }
  /** คลื่นท่วมลานมาเป็นสองแถบกว้าง วิ่งไปทางอีกแถบจนถึงช่องตรงกลาง แล้วยืนรอจนคลื่นผ่าน */
  private lane(t: number, x: number, z: number) {
    const two = this.warns.filter((w) => w.move === 'tide' && w.at > t); if (two.length < 2 || !two[0].dodge) return false;
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    const [a, b] = two[0].at === two[1].at ? two : [two[0], two[0]], w = [a, b].find((w) => inside(w.s, x, z, 0.7)), o = w === a ? b : a;
    if (w && o !== w) { const r = Math.atan2(o.s.x - w.s.x, o.s.z - w.s.z); this.x = x + Math.sin(r) * SPEED * 0.1; this.z = z + Math.cos(r) * SPEED * 0.1; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return true;
  }
  /** สายฟ้าลงซ้ำที่เท้าหลายครั้ง กลิ้งไม่พอ ต้องเดินออกจากวงที่ใกล้ลง */
  private stepOut(t: number, x: number, z: number) {
    const w = this.warns.find((w) => w.dodge && w.at > t && w.at - t < 0.75 && w.s.s === 'circle' && w.s.r < 3.2 && inside(w.s, x, z, 0.4)); if (!w) return false;
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    // เดินหนีศูนย์กลาง ถ้ายืนกลางวงพอดีให้เลือกทิศประจำตัว และไม่ออกนอกลาน
    const dx = x - w.s.x, dz = z - w.s.z, out = Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA.r - 4, r = out ? Math.atan2(ARENA.x - x, ARENA.z - z) : Math.hypot(dx, dz) > 0.3 ? Math.atan2(dx, dz) : this.id * 1.7;
    this.x = x + Math.sin(r) * SPEED * 0.1; this.z = z + Math.cos(r) * SPEED * 0.1; this.say({ t: 'mv', x: this.x, z: this.z, r }); return true;
  }
  private rescue(s: Snap, x: number, z: number) {
    const d = s.ps.filter((p) => p.st === 'down' && !s.ps.some((o) => o.helping && o.id !== this.id && Math.hypot(o.x - p.x, o.z - p.z) < REVIVE_RANGE)).map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d)[0];
    const lead = s.ps.find((p) => p.id === this.follow && p.st === 'ok');
    if (!d && lead && !s.es.some((e) => e.k === 'boss' || Math.hypot(e.x - lead.x, e.z - lead.z) < 15)) {
      if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
      const side = this.id % 2 ? 1.8 : -1.8, dx = lead.x + side - x, dz = lead.z + 1.2 - z, far = Math.hypot(dx, dz), v = s.ps.find((p) => p.id === this.id)?.ride ? RIDE : SPEED; if (far > 1.2) { const k = Math.min(far, v * 0.1), r = Math.atan2(dx, dz); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r }); } return;
    }
    if (!d || this.warns.some((w) => inside(w.s, x, z, 0.4))) { if (this.busy) { this.busy = false; this.say({ t: 'help', on: false }); this.say({ t: 'auto', on: true }); } return; }
    if (!this.busy) { this.busy = true; this.say({ t: 'auto', on: false }); }
    if (d.d < REVIVE_RANGE - 0.8) { if (!s.ps.find((p) => p.id === this.id)!.helping) this.say({ t: 'help', on: true }); return; }
    const k = Math.min(d.d - 1.4, SPEED * 0.1), r = Math.atan2(d.p.x - x, d.p.z - z); this.x = x + Math.sin(r) * k; this.z = z + Math.cos(r) * k; this.say({ t: 'mv', x: this.x, z: this.z, r });
  }
}
