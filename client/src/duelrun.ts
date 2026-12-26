import * as T from 'three';
import { ATK_CD, CLASSES, DASH_DIST, DODGE_CD, DODGE_DIST, EMOTES, INK, SAYS, SPEED, type ActKey, type ClassId } from '../../shared/data';
import { DUEL, PVP, clampDuel, winnerOf, type Side } from '../../shared/duel';
import type { Member, ServerMsg } from '../../shared/protocol';
import { colorOf } from '../../shared/shop';
import type { Ev, Snap, SnapPlayer } from '../../shared/sim';
import { ARENA } from '../../shared/world';
import { music, sfx, type Sfx } from './audio';
import { Combo } from './combo';
import { el } from './dom';
import { DuelHud } from './duelhud';
import { asset, castSound, type Shared } from './game';
import { Form } from './gfx/form';
import { FxWorld, aura, tintOf } from './gfx/fx';
import { Hero } from './gfx/hero';
import { Pit } from './gfx/pit';
import type { Valley } from './gfx/valley';
import { Input } from './input';
import type { Link } from './net';
import { titleTag } from './titles';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), v = new T.Vector3(), w = new T.Vector3();
interface P { id: number; side: Side; h: Hero; form: Form; on: boolean; au: ReturnType<typeof aura>; tag: HTMLElement; bub: HTMLElement; hp: HTMLElement; bubT: number; x: number; z: number; r: number; mv: boolean; st: SnapPlayer['st']; slow: boolean; hold: boolean; crack?: () => void }

/** ฉากประลองหนึ่งนัด ใช้แทน Run ได้ในหน้าหลัก: เดาการเดินของตัวเองล่วงหน้า ส่วนดาเมจให้ห้องตัดสิน */
export class DuelRun {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(52, 1, 0.1, 420); hud: DuelHud; input: Input; ended = false; forms = 0; chain = new Combo();
  private fx: FxWorld; private pit = new Pit(); private ps = new Map<number, P>(); private names = new Map<number, string>(); private live = new Map<number, boolean>(); private wears = new Map<number, number>(); private titles = new Map<number, number>(); private snap: Snap | null = null; private side: Side = 0; private cd: Record<string, number> = {}; private pred: Record<string, number> = {};
  private t = 0; private x: number = ARENA.x; private z = ARENA.z + 9; private r = Math.PI; private fix = -1; private sentAt = 0; private sent = [0, 0, 0]; private pull = new T.Vector2(); private dash: { x: number; z: number; t: number } | null = null; private hold = false; private faceT = 0; private manual = -9; private auto = false; private combo = 0; private goAt = Infinity; private count = 9; private fight = false; private round = 0; private beatT = 0; private emoting = -9;
  private yaw = 0; private pitch = 0.36; private dist = 9; private free = -9; private slow = 1; private cx = new T.Vector3(ARENA.x, 1.4, ARENA.z + 9); private wake: { release(): Promise<void> } | null = null; private dead = false; private paused = false;
  constructor(private s: Shared, private stage: Valley, private link: Link, private you: number, private cls: ClassId, name: string, wear: number, leave: () => void) {
    stage.night?.(false, true); stage.setGate(NaN); this.scene.add(stage.group, this.pit.mesh); this.scene.fog = stage.fog; this.fx = new FxWorld(s.quality); this.scene.add(this.fx.group);
    this.hud = new DuelHud(cls, name, s.portraits, tintOf(cls, colorOf(wear))[0], { act: (k, d) => this.press(k, d), say: (i) => link.send({ t: 'say', i }), emote: (i) => link.send({ t: 'emote', i }), leave });
    this.input = new Input(this.hud.pad, this.hud.stick, this.hud.knob, (k, d) => this.press(k, d)); this.input.on = true; this.fx.prewarm(); s.renderer.compile(this.scene, this.cam); music('fight');
  }
  async awake() { try { const l = await navigator.wakeLock?.request('screen'); if (this.dead) void l?.release(); else this.wake = l ?? null; } catch { /* บางเครื่องไม่รองรับ */ } }
  pause(on: boolean) { if (this.paused === on) return; this.paused = on; this.input.on = !on && !this.ended; this.hold = false; this.hud.retry(on, 'หัวหน้าห้องสลับแอปอยู่ เกมหยุดรอ…'); if (!on && !this.ended) this.hud.toast('หัวหน้าห้องกลับมาแล้ว สู้ต่อ!'); }
  members(ms: Member[]) { if (ms.some((m) => m.cls === 'brush')) this.fx.wet(); for (const m of ms) { this.names.set(m.id, m.name); this.live.set(m.id, m.on); this.wears.set(m.id, m.wear); this.titles.set(m.id, m.title); } }
  resize(a: number) { this.cam.aspect = a; this.cam.fov = a < 1.4 ? 60 : 52; this.cam.updateProjectionMatrix(); }
  private player(p: SnapPlayer, side: Side) {
    let q = this.ps.get(p.id); if (q) return q; const me = p.id === this.you, foe = side !== this.side, rich = this.s.quality === 2 || (me && this.s.quality === 1), wear = this.wears.get(p.id) ?? 0, h = new Hero(p.cls, asset(p.cls), rich ? 1 : 0, wear), au = aura(), bub = el('div', 'bub'), hp = el('i'); bub.hidden = true;
    h.group.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = rich; }); au.color(foe ? '#ff5a4a' : me ? h.glow : '#5ff0c4', me ? 0.85 : 0.7); const form = new Form(p.cls, tintOf(p.cls, colorOf(h.wear))); this.scene.add(h.group, au.group, form.wings, form.circle); h.pos.set(p.x, 0, p.z); h.yaw = p.r;
    const tag = el('div', `tag${me ? ' me' : foe ? ' foe' : ''}`, [bub, el('span', '', this.names.get(p.id) ?? ''), titleTag(this.titles.get(p.id) ?? 0), !me && el('b', 'hpb', [hp])]); this.hud.tags.append(tag);
    q = { id: p.id, side, h, form, on: false, au, tag, bub, hp, bubT: 0, x: p.x, z: p.z, r: p.r, mv: false, st: p.st, slow: false, hold: false }; this.ps.set(p.id, q); return q;
  }
  private name = (id: number) => this.names.get(id) ?? 'เพื่อน';
  private near(x: number, z: number, k: Sfx, base = 1) { sfx(k, base * Math.max(0.15, 1 - Math.hypot(x - this.x, z - this.z) / 30)); }
  msg(m: ServerMsg) {
    if (m.t === 's') { if (m.s.duel) this.state(m.s, m.ev); }
    else if (m.t === 'say' || m.t === 'emote') { const p = this.ps.get(m.id); if (!p) return; p.bub.textContent = (m.t === 'say' ? SAYS : EMOTES)[m.i]; p.bub.hidden = false; p.bubT = 2.6; if (m.t === 'emote') { p.h.play(`emote${m.i}`); if (m.id === this.you) this.emoting = this.t; } else sfx('tap'); }
  }
  private state(s: Snap, ev: Ev[]) {
    const first = !this.snap, d = s.duel!; this.snap = s; this.side = d.ps.find((p) => p.id === this.you)?.side ?? 0; this.fight = !!d.on; this.pit.set(d.zone);
    const fresh = d.n !== this.round; if (fresh) { this.round = d.n; this.count = 9; this.fx.untame(); this.chain.n = 0; this.dash = null; } if (d.go > 0) { const at = this.t + d.go; if (fresh || at < this.goAt) this.goAt = at; } else if (d.on) this.goAt = Math.min(this.goAt, this.t);
    for (const p of s.ps) {
      const row = d.ps.find((x) => x.id === p.id)!, q = this.player(p, row.side); q.x = p.x; q.z = p.z; q.r = p.r; q.mv = !!p.mv; q.st = p.st; q.on = !!p.form; q.slow = !!row.slow; q.hold = !!row.hold; q.h.down = p.st === 'down'; q.h.group.visible = q.au.group.visible = p.st !== 'gone'; q.tag.hidden = p.st === 'gone'; q.tag.classList.toggle('out', p.st !== 'ok'); q.hp.style.width = `${(p.hp / p.max) * 100}%`; if (p.st !== 'ok') { q.crack?.(); q.crack = undefined; }
      if (fresh) { q.h.pos.set(p.x, 0, p.z); q.h.yaw = p.r; q.h.stop(); q.crack?.(); q.crack = undefined; } if (p.id !== this.you) continue;
      this.auto = !!p.auto; for (const k of ['s1', 's2', 's3', 'dodge'] as const) { const e = this.t + p.cd[k]; if (fresh || (Math.abs((this.cd[k] ?? 0) - e) > 0.25 && this.t - (this.pred[k] ?? -9) > 0.6)) this.cd[k] = e; }
      if (p.fix !== this.fix || fresh) { const far = Math.hypot(p.x - this.x, p.z - this.z); this.fix = p.fix; if (fresh) { this.x = p.x; this.z = p.z; this.r = p.r; this.pull.set(0, 0); this.cx.set(p.x, 1.6, p.z); this.yaw = Math.atan2(p.x - ARENA.x, p.z - ARENA.z); this.pitch = 0.36; this.free = -9; } else if (far > 0.3) { this.pull.set(this.x - p.x, this.z - p.z).add(this.pull); this.x = p.x; this.z = p.z; this.dash = null; } }
    }
    if (first && d.on) this.count = 0; music('boss', d.n); for (const e of ev) this.event(e);
  }
  private event(e: Ev) {
    const fx = this.fx, S = fx.sparks;
    switch (e.e) {
      case 'round': this.goAt = Math.min(this.goAt, this.t); break;
      case 'warn': { const q = this.ps.get(e.id); if (q && q.side !== this.side) { fx.warn(e.shape, e.dur); if (Math.hypot(e.shape.x - this.x, e.shape.z - this.z) < 9) this.near(e.shape.x, e.shape.z, 'warn', 0.7); } break; }
      case 'cast': { const q = this.ps.get(e.p); if (!q) break; if (e.k === 'form') { this.ascend(q); break; } if (e.p === this.you) { if (this.t - (this.pred[e.k] ?? -9) < 1) { this.pred[e.k] = -9; break; } if (e.k !== 'dodge') this.combo = e.n; this.r = e.r; } q.r = e.r; this.show(q, e.k, e.r, e.x, e.z, e.n); break; }
      case 'hit': {
        const q = this.ps.get(e.id); if (!q) break; const mine = e.p === this.you, me = e.id === this.you, { x, z } = q.h.pos; q.h.flash(e.v > 90 ? 0.7 : 0.35, me ? '#ff5a4a' : '#ffffff'); if (q.st === 'ok' && e.v > 90) q.h.play('hurt'); if (mine) this.chain.hit(this.t);
        fx.nums.show(x, 2, z, String(e.v) + (e.crit ? '!' : ''), me ? '#ff5b4f' : mine ? (e.crit ? '#ffc93a' : '#ffffff') : '#a9c6e8', me || mine ? (e.crit ? 0.58 : 0.44) : 0.26); S.burst(x, 1.1, z, mine || me ? 7 : 3, 5, e.crit ? '#ffd66b' : '#fff2d8', 0.35, 0.3);
        if (me) this.ouch(e.v > 90 ? 0.4 : 0.12, e.v > 90); else this.near(x, z, e.crit ? 'crit' : 'hit', mine ? 1 : 0.35); break;
      }
      case 'hurt': { const q = this.ps.get(e.p); if (!q) break; fx.nums.show(q.h.pos.x, 1.7, q.h.pos.z, String(e.v), '#ff8a4f', e.p === this.you ? 0.42 : 0.26); if (e.p === this.you) this.ouch(0.15, true); break; }
      case 'heal': { const q = this.ps.get(e.p); if (!q || e.v < 12) break; fx.nums.show(q.h.pos.x, 2.1, q.h.pos.z, `+${e.v}`, '#7dffae', e.p === this.you ? 0.5 : 0.32); S.burst(q.h.pos.x, 0.8, q.h.pos.z, 10, 2.4, '#7df0b8', 0.35, 0.8, 1, 0); if (e.p === this.you) sfx('heal'); break; }
      case 'block': { const q = this.ps.get(e.p); if (!q) break; fx.nums.show(q.h.pos.x, 2.1, q.h.pos.z, `กัน ${e.v}`, '#dff08a', e.p === this.you ? 0.46 : 0.28); S.burst(q.h.pos.x, 1.1, q.h.pos.z, 8, 5, '#eaff9a', 0.35, 0.4); if (e.p === this.you) sfx('guard', 0.6); break; }
      case 'ink': { const q = this.ps.get(e.p); if (!q) break; fx.gain = q.id === this.you ? 1 : 0.6; fx.pounce(e.p, e.x, e.z, tintOf('brush', colorOf(q.h.wear))[0]); fx.gain = 1; break; }
      case 'bind': { const q = this.ps.get(e.id); if (!q) break; const n = this.round; fx.bind(() => ({ x: q.h.pos.x, z: q.h.pos.z, on: q.st === 'ok' && this.round === n }), 0.6, 1.8, e.dur, '#dcf07a'); if (e.id === this.you) this.hud.toast(e.dur < PVP.slowTime ? 'โดนชะงัก!' : 'ถูกพันธนาการ เดินช้าลง กลิ้งเพื่อสลัด'); break; }
      case 'crack': { const q = this.ps.get(e.id); if (!q) break; q.crack?.(); let on = true; q.crack = () => { on = false; }; fx.crack(() => ({ x: q.h.pos.x, z: q.h.pos.z, on }), 0.6, 1.8, e.dur, '#ff58b4'); break; }
      case 'dodge': { const q = this.ps.get(e.p); if (q) { q.bub.textContent = 'หลบพ้น!'; q.bub.hidden = false; q.bubT = 0.9; S.burst(q.h.pos.x, 1, q.h.pos.z, 10, 5, '#d8f6ff', 0.4, 0.4); } break; }
      case 'down': { const q = this.ps.get(e.p); if (!q) break; q.h.down = true; S.burst(q.h.pos.x, 1.1, q.h.pos.z, 46, 9, q.side === this.side ? '#ff9a8a' : '#ffe08a', 0.7, 0.9); fx.shake = 0.7; this.near(q.x, q.z, 'down'); this.hud.toast(e.by === undefined ? `${this.name(e.p)} ล้มเพราะอยู่นอกวง` : `${this.name(e.by)} ล้ม ${this.name(e.p)}`); break; }
      case 'gone': this.hud.toast(`${this.name(e.p)} ออกจากการประลอง`); break;
      case 'back': this.hud.toast(`${this.name(e.p)} กลับมาแล้ว ลงสู้ยกหน้า`); break;
      case 'point': { this.fight = false; this.hold = false; this.slow = 0.35; fx.clearWarns(); const won = e.side === this.side; this.hud.say(e.side < 0 ? 'ยกนี้เสมอ' : won ? 'ชนะยกนี้' : 'แพ้ยกนี้', '', 2400); sfx(e.side < 0 ? 'wave' : won ? 'up' : 'lose', 0.8); if (won) setTimeout(() => this.ps.forEach((p) => p.side === this.side && p.st === 'ok' && p.h.play('emote2')), 700); break; }
      case 'end': this.ended = true; this.input.on = false; this.hold = false; music('off'); break;
    }
  }
  /** ผลรวมมาถึงแล้ว ขึ้นข้อความใหญ่ก่อนไปหน้าสรุป */
  verdict(m: Extract<ServerMsg, { t: 'end' }>) { this.ended = true; this.input.on = false; if (!m.duel) return; const k = winnerOf(m.duel), a = m.duel.wins[this.side], b = m.duel.wins[this.side ? 0 : 1]; setTimeout(() => { if (this.dead) return; this.hud.say(k < 0 ? 'เสมอกัน' : k === this.side ? 'ชนะการประลอง' : 'แพ้การประลอง', `${a} – ${b}`, 4000); sfx(k === this.side ? 'win' : 'lose'); }, 1100); }
  /** ประลองโดนตีถี่มาก ขอบแดงกับสั่นจึงมีเฉพาะโดนหนัก และเว้นช่วง ไม่งั้นจอแดงค้างจนมองลานไม่เห็น */
  private sore = 0;
  private ouch(sh: number, big: boolean) { this.fx.shake = Math.max(this.fx.shake, sh); sfx('hurt', big ? 0.8 : 0.45); if (!big || this.t < this.sore) return; this.sore = this.t + 1.1; this.hud.hurt(); navigator.vibrate?.(25); }
  private ascend(q: P) {
    const me = q.id === this.you, { x, z } = q.h.pos, [c, l] = tintOf(q.h.cls, colorOf(q.h.wear)), fx = this.fx; q.on = true; q.h.play('form'); q.h.flash(0.8, l); fx.gain = me ? 0.75 : 0.5; fx.wave(x, z, 4, c, 0.6); fx.gain = 1; for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.2; fx.sparks.add(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, Math.cos(a) * 1.5, 2.5 + Math.random() * 4, Math.sin(a) * 1.5, i % 3 ? c : l, 0.5, 1); }
    this.near(x, z, 'form', me ? 1 : 0.6); if (me) { this.forms++; fx.shake = Math.max(fx.shake, 0.5); }
  }
  private show(q: P, k: ActKey, r: number, tx: number, tz: number, n: number) { q.h.yaw = r; q.h.play(k === 'atk' ? `atk${n}` : k); q.h.hand(v); this.fx.gain = q.id === this.you ? 1 : 0.6; this.fx.skill(q.h.cls, k, n, q.h.pos.x, q.h.pos.z, r, tx, tz, v, colorOf(q.h.wear)); if (q.h.cls === 'brush' && k === 's2') this.fx.tiger(q.id, () => q.h.pos, r, tintOf('brush', colorOf(q.h.wear))[0], INK.beast.time); this.fx.gain = 1; this.near(q.x, q.z, castSound(q.h.cls, k), q.id === this.you ? 1 : 0.5); }
  private foes = () => [...this.ps.values()].filter((p) => p.side !== this.side && p.st === 'ok');
  private aim(range: number) { let b: P | undefined, bs = 1e9; for (const e of this.foes()) { const d = Math.hypot(e.x - this.x, e.z - this.z) - 0.5; if (d > range) continue; const s = d + Math.abs(wrap(Math.atan2(e.x - this.x, e.z - this.z) - this.r)) * 2; if (s < bs) { bs = s; b = e; } } return b; }
  press(k: string, down: boolean) {
    if (k === 'atk') { this.hold = down && !this.ended; if (down) this.act('atk'); return; } if (!down || this.ended || k === 'help') return;
    if (k === 'auto') { this.auto = !this.auto; this.link.send({ t: 'auto', on: this.auto }); this.hud.toast(this.auto ? 'เปิด Auto แล้ว: AI สู้แทน ขยับเองเมื่อไรก็คุมต่อได้' : 'ปิด Auto แล้ว'); return; } this.act(k as ActKey);
  }
  private act(k: ActKey) {
    const me = this.ps.get(this.you); if (!me || me.st !== 'ok' || me.hold || !this.fight || this.ended || this.paused || this.dash) return;
    if (k === 'form') { const p = this.snap?.ps.find((x) => x.id === this.you); if (p && !p.form && p.qi >= 100 && this.t - (this.pred.form ?? -9) > 0.6) { this.pred.form = this.t; this.link.send({ t: 'act', k, r: this.r }); } return; } if (this.t < (this.cd[k] ?? 0)) return; const C = CLASSES[this.cls];
    if (k === 'dodge') { const [ix, iy] = this.input.dir(); if (ix || iy) this.r = this.heading(ix, iy); } const reach = k === 'atk' ? C.range : k === 's1' && this.cls === 'sword' ? DASH_DIST + 2 : Math.max(C.range, 12), e = k === 'dodge' ? undefined : this.aim(reach); if (e) this.r = Math.atan2(e.x - this.x, e.z - this.z);
    const f = Math.min(reach, 8), tx = e ? e.x : this.x + Math.sin(this.r) * f, tz = e ? e.z : this.z + Math.cos(this.r) * f; if (k === 'atk') this.combo = (this.combo + 1) % 3; this.cd[k] = this.t + (k === 'atk' ? ATK_CD : k === 'dodge' ? DODGE_CD : C.skills[k].cd); this.pred[k] = this.t; this.push(true); this.link.send({ t: 'act', k, r: this.r }); this.manual = this.t; this.faceT = this.t + 0.38;
    if (k === 'dodge') { me.slow = false; this.dash = { x: Math.sin(this.r) * DODGE_DIST, z: Math.cos(this.r) * DODGE_DIST, t: 0.3 }; } else if (k === 's1' && this.cls === 'sword') { const d = e ? Math.max(0, Math.min(DASH_DIST, Math.hypot(e.x - this.x, e.z - this.z) - 1.5)) : DASH_DIST; this.dash = { x: Math.sin(this.r) * d, z: Math.cos(this.r) * d, t: 0.2 }; }
    this.show(me, k, this.r, tx, tz, this.combo);
  }
  private heading(x: number, y: number) { return Math.atan2(-Math.sin(this.yaw) * y + Math.cos(this.yaw) * x, -Math.cos(this.yaw) * y - Math.sin(this.yaw) * x); }
  private push(force = false) { const d = Math.hypot(this.x - this.sent[0], this.z - this.sent[1]) + Math.abs(wrap(this.r - this.sent[2])) * 0.3; if ((!force && this.t - this.sentAt < 0.1) || d < 0.02) return; this.sentAt = this.t; this.sent = [this.x, this.z, this.r]; this.link.send({ t: 'mv', x: +this.x.toFixed(2), z: +this.z.toFixed(2), r: +this.r.toFixed(2) }); }
  frame(real: number) {
    this.slow = Math.min(1, this.slow + real * 0.5); const dt = Math.min(real, 0.05) * this.slow; this.t += Math.min(real, 0.25); const me = this.ps.get(this.you), s = this.snap, [ix, iy] = this.paused ? [0, 0] : this.input.dir(), mag = Math.hypot(ix, iy);
    if (s && this.count > 0 && !this.ended) { const n = Math.max(0, Math.ceil(this.goAt - this.t)); if (n < this.count) { this.count = n; if (n > 0 && n <= 3) { this.hud.say(String(n), n === 3 ? `ยก ${this.round} · ชนะ ${DUEL.wins} ยกก่อนเป็นผู้ชนะ` : '', 950); sfx('tap'); } else if (!n) { this.hud.say('สู้!', '', 800); sfx('wave'); } } }
    if (me && me.st === 'ok' && this.fight && !this.ended) {
      const pace = me.slow ? SPEED * PVP.slow : SPEED;
      if (me.hold) { this.dash = null; me.h.speed = 0; }
      else if (this.dash) { const D = this.dash, k = Math.min(dt, D.t), T0 = D.t; this.x += (D.x * k) / T0; this.z += (D.z * k) / T0; D.x -= (D.x * k) / T0; D.z -= (D.z * k) / T0; D.t -= k; if (D.t <= 1e-4) this.dash = null; this.manual = this.t; me.h.speed = 0; }
      else if (mag > 0.05) { const r = this.heading(ix, iy); if (this.t > this.faceT) this.r = r; const go = pace * mag * dt; this.x += Math.sin(r) * go; this.z += Math.cos(r) * go; this.manual = this.t; me.h.speed = pace * mag; if (this.t - this.emoting > 0.3 && this.emoting > 0) { me.h.stop(); this.emoting = -9; } }
      else me.h.speed = 0;
      if (!this.auto || this.t - this.manual < 0.45) { [this.x, this.z] = clampDuel(this.x, this.z); if (!me.hold) this.push(); } else { const k = damp(11, dt); this.x += (me.x - this.x) * k; this.z += (me.z - this.z) * k; this.r = me.r; me.h.speed = me.mv ? pace : 0; this.sent = [this.x, this.z, this.r]; }
      if (this.hold && !this.dash) this.act('atk');
    } else if (me) { me.h.speed = 0; this.dash = null; const k = damp(8, dt); this.x += (me.x - this.x) * k; this.z += (me.z - this.z) * k; }
    if (me) { this.pull.multiplyScalar(1 - damp(12, dt)); me.h.pos.set(this.x + this.pull.x, 0, this.z + this.pull.y); me.h.yaw += wrap(this.r - me.h.yaw) * damp(this.t < this.faceT ? 30 : 13, dt); }
    for (const p of this.ps.values()) {
      const q = s?.ps.find((x) => x.id === p.id); if (p !== me) { const d = Math.hypot(p.x - p.h.pos.x, p.z - p.h.pos.z), k = d > 9 ? 1 : damp(p.mv ? 10 : 13, dt); p.h.pos.x += (p.x - p.h.pos.x) * k; p.h.pos.z += (p.z - p.h.pos.z) * k; p.h.speed = p.mv && d > 0.04 && p.st === 'ok' ? (p.slow ? SPEED * PVP.slow : SPEED) : 0; p.h.yaw += wrap(p.r - p.h.yaw) * damp(12, dt); }
      if (p.h.group.visible) p.h.update(dt); p.au.group.position.copy(p.h.pos); p.h.halo = p.form.update(p.on && p.st === 'ok', dt, p.h.speed > 1 ? 1 : 0); p.form.follow(p.h); if (p.on && Math.random() < dt * 14) { const a = Math.random() * 6.283; this.fx.sparks.add(p.h.pos.x + Math.cos(a) * 1.3, 0.1, p.h.pos.z + Math.sin(a) * 1.3, 0, 1.8, 0, p.h.glow, 0.3, 0.9); }
      p.au.set(!!q?.guard, !!q?.pow, 0, dt, !!q?.sh); if (p.bubT > 0 && (p.bubT -= dt) <= 0) p.bub.hidden = true;
    }
    this.fx.update(dt); this.pit.update(dt); this.camera(dt, me); this.stage.update(dt, this.cam, this.cx); const mine = s?.ps.find((p) => p.id === this.you), out = !!s?.duel?.on && me?.st === 'ok' && Math.hypot(this.x - ARENA.x, this.z - ARENA.z) > s.duel.zone + 0.3;
    if (s) this.hud.draw(s, this.you, this.side, this.names, this.live, (k) => Math.max(0, (this.cd[k] ?? 0) - this.t), out); const left = this.chain.left(this.t); this.hud.count(this.ended ? 0 : this.chain.n, left, this.chain.word());
    if (mine && mine.st === 'ok' && this.fight && !this.ended && mine.hp < mine.max * 0.3 && this.t > this.beatT) { this.beatT = this.t + 0.95; sfx('heart'); } this.place();
  }
  private camera(dt: number, me?: P) {
    const I = this.input; if (I.lookX || I.lookY) { this.yaw += I.lookX; this.pitch = Math.min(1.1, Math.max(0.12, this.pitch + I.lookY)); I.lookX = I.lookY = 0; this.free = this.t; } if (I.zoom) { this.dist = Math.min(13, Math.max(5, this.dist + I.zoom)); I.zoom = 0; }
    // หันตามคู่ต่อสู้ตัวใกล้สุด ถ้าตัวเองล้มให้ดูเพื่อนร่วมทีมแทน
    const eye = me && me.st !== 'ok' ? [...this.ps.values()].find((p) => p.side === this.side && p.st === 'ok') ?? me : me, ex = eye === me ? this.x : eye!.h.pos.x, ez = eye === me ? this.z : eye!.h.pos.z, foe = this.foes().sort((a, b) => Math.hypot(a.x - ex, a.z - ez) - Math.hypot(b.x - ex, b.z - ez))[0]; let apart = 0;
    if (foe) { const dx = foe.h.pos.x - ex, dz = foe.h.pos.z - ez; apart = Math.hypot(dx, dz); if (this.t - this.free > 1.4 && apart > 2.2) this.yaw += wrap(Math.atan2(-dx, -dz) - this.yaw) * damp(Math.min(2.6, apart * 0.4), dt); }
    v.set(ex, 1.45, ez); this.cx.lerp(v, damp(9, dt)); const d = this.dist + Math.min(2.2, apart * 0.16) + (this.cam.aspect < 1.4 ? 3 : 0), cp = Math.cos(this.pitch), sh = this.fx.shake * this.fx.shake * 0.35; w.set(this.cx.x + Math.sin(this.yaw) * cp * d, this.cx.y + Math.sin(this.pitch) * d, this.cx.z + Math.cos(this.yaw) * cp * d);
    this.cam.position.set(w.x + Math.sin(this.t * 61) * sh, Math.max(0.5, w.y + Math.sin(this.t * 73) * sh), w.z + Math.cos(this.t * 67) * sh); this.cam.lookAt(this.cx.x, this.cx.y + 0.25, this.cx.z); this.cam.updateMatrixWorld();
  }
  private place() { const W = innerWidth, H = innerHeight; for (const p of this.ps.values()) { v.set(p.h.pos.x, p.h.down ? 1.5 : 2.05, p.h.pos.z).project(this.cam); const ok = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2; p.tag.style.visibility = ok ? '' : 'hidden'; if (ok) p.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px,${((1 - v.y) / 2) * H}px) translate(-50%,-100%)`; } }
  dispose() { this.dead = true; void this.wake?.release().catch(() => {}); this.input.dispose(); this.hud.root.remove(); this.scene.remove(this.stage.group); this.ps.forEach((p) => { p.crack?.(); p.form.dispose(); p.h.dispose(); }); this.pit.dispose(); this.fx.dispose(); }
}
