import * as T from 'three';
import { EMOTES, SAYS, STAGES, type ClassId } from '../../shared/data';
import { COUNT, LAPS, LEGS, PACE, RACE_ORBS, TRIP, ahead, clampRace, DASH } from '../../shared/race';
import type { Member, ServerMsg } from '../../shared/protocol';
import { colorOf, mountOf } from '../../shared/shop';
import type { Ev, Snap } from '../../shared/sim';
import { music, sfx, type Sfx } from './audio';
import { el } from './dom';
import { asset, type Shared } from './game';
import { FxWorld, tintOf } from './gfx/fx';
import { Hero } from './gfx/hero';
import { Steed } from './gfx/mount';
import { Orbs } from './gfx/orbs';
import { Track } from './gfx/track';
import type { Valley } from './gfx/valley';
import { Input } from './input';
import type { Link } from './net';
import { RaceHud } from './racehud';
import { titleTag } from './titles';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), v = new T.Vector3(), w = new T.Vector3();
interface P { id: number; h: Hero; m: Steed; tag: HTMLElement; bub: HTMLElement; bubT: number; x: number; z: number; r: number; mv: boolean; fast: boolean; slow: boolean; tint: string }

/** ฉากแข่งควบหนึ่งรอบ: วาดภาพ รับปุ่ม และเดาการวิ่งของตัวเองล่วงหน้า ใช้แทน Run ได้ในหน้าหลัก */
export class RaceRun {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(52, 1, 0.1, 420); hud: RaceHud; input: Input; ended = false; forms = 0; chain = { best: 0 };
  private fx: FxWorld; private track = new Track(); private orbs = new Orbs(RACE_ORBS); private ps = new Map<number, P>(); private names = new Map<number, string>(); private wears = new Map<number, number>(); private titles = new Map<number, number>(); private snap: Snap | null = null;
  private t = 0; private x = 0; private z = 0; private r = Math.PI; private fix = -1; private sentAt = 0; private sent = [0, 0, 0]; private goAt = Infinity; private count = 9; private leg = 0; private home = false; private dashEnd = -9; private asked = -9; private slowEnd = -9; private lost = 0; private qi = 0; private seen = 0; private pull = new T.Vector2();
  private dune = false; private yaw = 0; private pitch = 0.3; private dist = 8.8; private free = -9; private fov = 52; private wide = 52; private cx = new T.Vector3(); private wake: { release(): Promise<void> } | null = null; private dead = false; private paused = false; private lava: boolean; private sea: boolean; private dark: boolean;
  constructor(private s: Shared, private stage: Valley, private link: Link, private you: number, cls: ClassId, no: number, wear: number, leave: () => void, private sub = '') {
    this.lava = STAGES[no - 1].foes[0] === 4; this.sea = STAGES[no - 1].foes[0] === 5; this.dark = STAGES[no - 1].foes[0] === 6; this.dune = STAGES[no - 1].foes[0] === 7; stage.night?.(false, true); stage.setGate(NaN); this.scene.add(stage.group, this.track.group, this.orbs.group); this.scene.fog = stage.fog; this.fx = new FxWorld(s.quality); this.fx.foe = STAGES[no - 1].foes[0]; this.scene.add(this.fx.group);
    this.hud = new RaceHud(s.portraits, tintOf(cls, colorOf(wear))[0], { act: (k, d) => this.press(k, d), say: (i) => link.send({ t: 'say', i }), emote: (i) => link.send({ t: 'emote', i }), leave });
    this.input = new Input(this.hud.pad, this.hud.stick, this.hud.knob, (k, d) => this.press(k, d)); this.input.on = true; this.orbs.set(1); this.fx.prewarm(); s.renderer.compile(this.scene, this.cam); music('fight');
  }
  async awake() { try { const l = await navigator.wakeLock?.request('screen'); if (this.dead) void l?.release(); else this.wake = l ?? null; } catch { /* บางเครื่องไม่รองรับ */ } }
  pause(on: boolean) { if (this.paused === on) return; this.paused = on; this.input.on = !on && !this.ended; this.hud.retry(on, 'หัวหน้าห้องสลับแอปอยู่ เกมหยุดรอ…'); if (!on && !this.ended) this.hud.toast('หัวหน้าห้องกลับมาแล้ว แข่งต่อ!'); }
  members(ms: Member[]) { for (const m of ms) { this.names.set(m.id, m.name); this.wears.set(m.id, m.wear); this.titles.set(m.id, m.title); } }
  resize(a: number) { this.cam.aspect = a; this.wide = this.fov = a < 1.4 ? 62 : 54; this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  private player(p: Snap['ps'][number]) {
    let q = this.ps.get(p.id); if (q) return q; const me = p.id === this.you, rich = this.s.quality === 2 || (me && this.s.quality === 1), wear = this.wears.get(p.id) ?? 0, h = new Hero(p.cls, asset(p.cls), rich ? 1 : 0, wear), m = new Steed(mountOf(wear), me && this.s.quality ? 1 : 0), bub = el('div', 'bub'); bub.hidden = true;
    for (const g of [h.group, m.group]) g.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = rich && o.castShadow !== false; }); h.pos.set(p.x, 0, p.z); h.yaw = p.r; m.come(); m.show = 1; this.scene.add(h.group, m.group);
    const tag = el('div', `tag${me ? ' me' : ''}`, [bub, el('span', '', this.names.get(p.id) ?? ''), titleTag(this.titles.get(p.id) ?? 0)]); this.hud.tags.append(tag);
    q = { id: p.id, h, m, tag, bub, bubT: 0, x: p.x, z: p.z, r: p.r, mv: false, fast: false, slow: false, tint: tintOf(p.cls, colorOf(wear))[0] }; this.ps.set(p.id, q); return q;
  }
  msg(m: ServerMsg) {
    if (m.t === 's') { if (m.s.race) this.state(m.s, m.ev); }
    else if (m.t === 'say' || m.t === 'emote') { const p = this.ps.get(m.id); if (p) { p.bub.textContent = (m.t === 'say' ? SAYS : EMOTES)[m.i]; p.bub.hidden = false; p.bubT = 2.6; sfx('tap'); } }
  }
  private state(s: Snap, ev: Ev[]) {
    const first = !this.snap, race = s.race!; this.snap = s; if (race.go > 0) this.goAt = Math.min(this.goAt, this.t + race.go); else if (this.goAt > this.t) this.goAt = this.t;
    for (const p of s.ps) {
      const q = this.player(p), row = race.ps.find((r) => r.id === p.id)!; q.x = p.x; q.z = p.z; q.r = p.r; q.mv = !!p.mv; q.fast = !!p.form; q.slow = !!row.slow; const on = p.st !== 'gone'; q.h.group.visible = q.m.group.visible = on; q.tag.hidden = !on;
      if (p.id !== this.you) continue; this.qi = p.qi - (this.t - this.asked < 0.5 && !p.form ? DASH.cost : 0); if (p.form) this.dashEnd = Math.max(this.dashEnd, this.t + 0.16); if (row.leg !== this.leg || first) { this.leg = row.leg; this.track.next(row.leg, row.leg >= LEGS - 1); } if (row.time) this.home = true;
      if (p.fix !== this.fix) { const d = Math.hypot(p.x - this.x, p.z - this.z); this.fix = p.fix; if (first || d > 0.6) { if (first || d > 8) { q.h.pos.set(p.x, 0, p.z); this.cx.set(p.x, 1.6, p.z); } else this.pull.set(this.x - p.x, this.z - p.z).add(this.pull); this.x = p.x; this.z = p.z; } if (first) { this.r = p.r; const [ax, az] = ahead(p.x, p.z, row.leg, 13); this.yaw = Math.atan2(p.x - ax, p.z - az); } }
    }
    const got = this.orbs.set(s.orb); if (!first) for (const o of got) { const mine = Math.hypot(o.x - this.x, o.z - this.z) < 4.5; this.fx.sparks.burst(o.x, 1.25, o.z, mine ? 16 : 7, 4, '#7dffd0', 0.4, 0.6, 0.6, 0); if (mine) sfx('orb', 0.9); }
    for (const e of ev) this.event(e);
  }
  private near(x: number, z: number, k: Sfx, base = 1) { sfx(k, base * Math.max(0.1, 1 - Math.hypot(x - this.x, z - this.z) / 30)); }
  private name = (id: number) => this.names.get(id) ?? 'เพื่อน';
  private event(e: Ev) {
    const fx = this.fx;
    if (e.e === 'warn') { fx.warn(e.shape, e.dur); if (this.lava) fx.meteor(e.shape.x, e.shape.z, e.dur); if (this.dark) fx.volley(e.shape.x, e.shape.z, 0, 0, 0, e.dur); if (Math.hypot(e.shape.x - this.x, e.shape.z - this.z) < 26) this.near(e.shape.x, e.shape.z, 'warn', 0.7); }
    else if (e.e === 'boom') { fx.boom(e.shape, this.lava ? 'meteor' : this.sea ? 'stomp' : this.dark ? 'cross' : this.dune ? 'glare' : 'bolts', this.lava ? '#ff6a1e' : this.sea ? '#4fe0d8' : this.dark ? '#b7adff' : this.dune ? '#ffc23a' : '#ffe27a'); this.near(e.shape.x, e.shape.z, this.lava || this.sea || this.dark || this.dune ? 'big' : 'zap'); }
    else if (e.e === 'dash') { const q = this.ps.get(e.p); if (!q) return; fx.wave(q.h.pos.x, q.h.pos.z, 3.2, q.tint, 0.4); this.near(q.x, q.z, 'dodge'); if (e.p === this.you) { this.forms++; this.dashEnd = Math.max(this.dashEnd, this.t + DASH.time - 0.15); this.slowEnd = -9; } }
    else if (e.e === 'trip') { const q = this.ps.get(e.p); if (!q) return; q.h.flash(0.7, '#ff5a4a'); q.h.play('hurt'); if (e.p === this.you) { this.slowEnd = this.t + TRIP.time - 0.1; fx.shake = Math.max(fx.shake, 0.6); sfx('hurt'); navigator.vibrate?.(50); this.hud.toast('สะดุด! เร่งอยู่จะวิ่งทะลุวงได้'); } }
    else if (e.e === 'lap') { if (e.p === this.you) { this.hud.say(e.n >= LAPS ? 'รอบสุดท้าย!' : `รอบที่ ${e.n}`, '', 1600); sfx('wave'); } }
    else if (e.e === 'home') { const q = this.ps.get(e.p); if (q) { fx.sparks.burst(q.x, 1.8, q.z, 40, 7, '#ffe08a', 0.5, 1.1, 0.6, 0); q.h.play('emote2'); } if (e.p === this.you) { this.home = true; this.hud.say(`เข้าที่ ${e.n}`, e.n === 1 ? 'ไม่มีใครตามทัน!' : 'รอเพื่อนเข้าเส้นชัย', 3200); sfx(e.n === 1 ? 'win' : 'up'); } else this.hud.toast(`${this.name(e.p)} เข้าเส้นชัยที่ ${e.n}`); }
    else if (e.e === 'gone') this.hud.toast(`${this.name(e.p)} ออกจากการแข่ง`); else if (e.e === 'back') this.hud.toast(`${this.name(e.p)} กลับมาแล้ว`);
    else if (e.e === 'end') { this.ended = true; this.input.on = false; music('off'); if (!this.home) this.hud.say('หมดเวลา', 'รอบนี้ยังไม่ถึงเส้นชัย', 2600); }
  }
  press(k: string, down: boolean) {
    if (!down || this.ended || this.home || this.paused || k === 'atk' || k === 'auto' || k === 'help' || this.t < this.goAt) return;
    if (this.t < this.dashEnd || this.t - this.asked < 0.5) return; if (this.qi < DASH.cost) { if (this.t - this.seen > 1.2) { this.seen = this.t; this.hud.toast('ปราณยังไม่พอ เก็บดวงสีเขียวก่อน'); } return; }
    this.asked = this.t; this.dashEnd = this.t + DASH.time; this.slowEnd = -9; this.qi -= DASH.cost; this.link.send({ t: 'act', k: 'form', r: this.r });
  }
  private heading(x: number, y: number) { return Math.atan2(-Math.sin(this.yaw) * y + Math.cos(this.yaw) * x, -Math.cos(this.yaw) * y - Math.sin(this.yaw) * x); }
  private push() { const d = Math.hypot(this.x - this.sent[0], this.z - this.sent[1]) + Math.abs(wrap(this.r - this.sent[2])) * 0.3; if (this.t - this.sentAt < 0.1 || d < 0.02) return; this.sentAt = this.t; this.sent = [this.x, this.z, this.r]; this.link.send({ t: 'mv', x: +this.x.toFixed(2), z: +this.z.toFixed(2), r: +this.r.toFixed(2) }); }
  frame(real: number) {
    const dt = Math.min(real, 0.1); this.t += dt; // เครื่องช้าต้องวิ่งได้ระยะเท่าเครื่องเร็ว จึงไม่หน่วงเวลาแบบโหมดล้มบอส
    const me = this.ps.get(this.you), [ix, iy] = this.paused ? [0, 0] : this.input.dir(), mag = Math.hypot(ix, iy), left = this.goAt - this.t;
    if (this.snap && this.count > 0 && !this.ended) { const n = Math.max(0, Math.ceil(left)); if (n < this.count) { this.count = n; if (n > 0 && n <= 3) { this.hud.say(String(n), n === 3 ? this.sub || 'เก็บดวงเขียว แล้วกดเร่ง' : '', 950); sfx('tap'); } else if (!n) { this.hud.say('ไป!', '', 800); sfx('wave'); } } }
    const fast = this.t < this.dashEnd, slow = !fast && this.t < this.slowEnd; let off = false;
    if (me && !this.ended && !this.home && left <= 0) {
      if (mag > 0.05) { const r = this.heading(ix, iy), go = (fast ? PACE.dash : slow ? PACE.trip : PACE.ride) * Math.min(1, mag * 1.15) * dt; this.r += wrap(r - this.r) * damp(14, dt); this.x += Math.sin(this.r) * go; this.z += Math.cos(this.r) * go; [this.x, this.z] = clampRace(this.x, this.z); me.h.speed = go / dt; const [ax, az] = ahead(this.x, this.z, this.leg); this.lost = Math.cos(Math.atan2(ax - this.x, az - this.z) - this.r) < -0.35 ? this.lost + dt : 0; off = this.lost > 0.9; }
      else { me.h.speed = 0; this.lost = 0; }
      this.push();
    } else if (me) { me.h.speed = 0; if (this.home) { this.x += (me.x - this.x) * damp(6, dt); this.z += (me.z - this.z) * damp(6, dt); } }
    if (me) { this.pull.multiplyScalar(1 - damp(10, dt)); me.h.pos.set(this.x + this.pull.x, 0, this.z + this.pull.y); me.h.yaw += wrap(this.r - me.h.yaw) * damp(13, dt); me.fast = fast; }
    for (const p of this.ps.values()) {
      const { h, m } = p; if (p !== me) { const d = Math.hypot(p.x - h.pos.x, p.z - h.pos.z), k = d > 12 ? 1 : damp(9, dt); h.pos.x += (p.x - h.pos.x) * k; h.pos.z += (p.z - h.pos.z) * k; h.speed = p.mv && d > 0.04 ? (p.fast ? PACE.dash : p.slow ? PACE.trip : PACE.ride) : 0; h.yaw += wrap(p.r - h.yaw) * damp(11, dt); }
      m.pos.copy(h.pos); m.yaw = h.yaw; m.speed = h.speed; m.update(dt); h.seat = { y: m.seat.y, tilt: m.seat.tilt, girth: m.girth }; if (h.group.visible) h.update(dt);
      if (m.beat) { this.near(h.pos.x, h.pos.z, 'hoof', p === me ? 0.8 : 0.3); if (this.s.quality) for (let i = 0; i < 3; i++) this.fx.sparks.add(h.pos.x + (Math.random() - 0.5) * 0.8, 0.1, h.pos.z + (Math.random() - 0.5) * 0.8, 0, 0.9, 0, '#cfd6ea', 0.3, 0.45); }
      if (p.fast && h.speed > 1 && Math.random() < dt * 45) { const a = h.yaw, s = (Math.random() - 0.5) * 1.6; this.fx.sparks.add(h.pos.x - Math.sin(a) * 1.2 + Math.cos(a) * s, 0.4 + Math.random() * 1.6, h.pos.z - Math.cos(a) * 1.2 - Math.sin(a) * s, -Math.sin(a) * 5, 0.4, -Math.cos(a) * 5, p.tint, 0.42, 0.5); }
      if (p.bubT > 0 && (p.bubT -= dt) <= 0) p.bub.hidden = true;
    }
    this.fx.update(dt); this.camera(dt, fast && !this.home); this.orbs.update(dt, this.cam); this.track.update(dt, this.cam.position); this.stage.update(dt, this.cam, this.cx); if (this.snap) this.hud.sync(this.snap, this.you, Math.max(0, this.qi), Math.max(0, this.snap.t - COUNT), off); this.names_();
  }
  private camera(dt: number, fast: boolean) {
    const I = this.input; if (I.lookX || I.lookY) { this.yaw += I.lookX; this.pitch = Math.min(1, Math.max(0.12, this.pitch + I.lookY)); I.lookX = I.lookY = 0; this.free = this.t; } if (I.zoom) { this.dist = Math.min(13, Math.max(6, this.dist + I.zoom)); I.zoom = 0; }
    if (this.home) this.yaw += dt * 0.35; else if (this.t - this.free > 1.1) { const [ax, az] = ahead(this.x, this.z, this.leg, 13); this.yaw += wrap(Math.atan2(this.x - ax, this.z - az) - this.yaw) * damp(2.3, dt); }
    const lift = this.ps.get(this.you)?.h.lift ?? 0; v.set(this.x + this.pull.x, 1.45 + lift * 0.45, this.z + this.pull.y); this.cx.lerp(v, damp(12, dt)); const want = this.wide + (fast ? 10 : 0); this.fov += (want - this.fov) * damp(5, dt); if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    const d = this.dist + lift * 1.4 + (this.cam.aspect < 1.4 ? 3 : 0), cp = Math.cos(this.pitch), sh = this.fx.shake * this.fx.shake * 0.35; w.set(this.cx.x + Math.sin(this.yaw) * cp * d, this.cx.y + Math.sin(this.pitch) * d, this.cx.z + Math.cos(this.yaw) * cp * d);
    this.cam.position.set(w.x + Math.sin(this.t * 61) * sh, Math.max(0.5, w.y + Math.sin(this.t * 73) * sh), w.z + Math.cos(this.t * 67) * sh); this.cam.lookAt(this.cx.x, this.cx.y + 0.35, this.cx.z); this.cam.updateMatrixWorld();
  }
  private names_() { const W = innerWidth, H = innerHeight; for (const p of this.ps.values()) { v.set(p.h.pos.x, 2.05 + p.h.lift * 0.72, p.h.pos.z).project(this.cam); const ok = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2; p.tag.style.visibility = ok ? '' : 'hidden'; if (ok) p.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px,${((1 - v.y) / 2) * H}px) translate(-50%,-100%)`; } }
  dispose() { this.dead = true; void this.wake?.release().catch(() => {}); this.input.dispose(); this.hud.root.remove(); this.scene.remove(this.stage.group); this.ps.forEach((p) => { p.m.dispose(); p.h.dispose(); }); this.orbs.dispose(); this.track.dispose(); this.fx.dispose(); }
}
