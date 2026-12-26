import * as T from 'three';
import { titleTag } from './titles';
import { ATK_CD, BOSS, CLASSES, CLASS_IDS, FOES, FOX, GOLEM, INK, STAGES, TORTOISE, SHADE, SUNBIRD, DASH_DIST, DODGE_CD, DODGE_DIST, DRAGON, EMOTES, FORM, MOBS, REVIVE_RANGE, SAYS, SPEED, SWEEP, type ActKey, type ClassId, type EnemyKind, type Foe } from '../../shared/data';
import type { Member, ServerMsg } from '../../shared/protocol';
import { inside, type Ev, type Snap, type SnapEnemy } from '../../shared/sim';
import { ARENA, WAVES, clampWalk, pathX } from '../../shared/world';
import { Coach } from './coach';
import { el } from './dom';
import { Hud } from './hud';
import { Input } from './input';
import { music, sfx, type Sfx } from './audio';
import type { Link } from './net';
import { beast, isTiger, type Actor } from './gfx/beasts';
import { Hero, loadHero } from './gfx/hero';
import { buildLake } from './gfx/lake';
import { buildPeak } from './gfx/peak';
import { buildLava } from './gfx/lava';
import { buildBamboo } from './gfx/bamboo';
import { buildDesert } from './gfx/desert';
import { buildReef } from './gfx/reef';
import { buildValley, type Valley } from './gfx/valley';
import { Combo } from './combo';
import { shootBoss } from './court';
import { rush } from './flair';
import { CHAPTERS, Opening } from './story';
import { Form } from './gfx/form';
import { store } from './store';
import { FxWorld, aura, tintOf } from './gfx/fx';
import type { Quality } from './gfx/env';
import { modOf } from '../../shared/mods';
import { colorOf, mountOf } from '../../shared/shop';
import { RIDE, RIDE_END } from '../../shared/mount';
import { Steed, warmSteeds } from './gfx/mount';
import { Orbs } from './gfx/orbs';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), v = new T.Vector3(), w = new T.Vector3();
interface P { id: number; h: Hero; form: Form; on: boolean; au: ReturnType<typeof aura>; tag: HTMLElement; bub: HTMLElement; bubT: number; x: number; z: number; r: number; mv: boolean; st: string; act: number; /** สัตว์ขี่ สร้างเมื่อขึ้นขี่ครั้งแรก */ m: Steed | null; ride: boolean }
interface E { id: number; /** ปิดเอฟเฟกต์เกราะแตกอันเก่า */ crack?: () => void; k: EnemyKind; a: Actor; tag: HTMLElement; hp: HTMLElement; x: number; z: number; r: number; leap: { x: number; z: number; x0: number; z0: number; t: number; dur: number; blink: boolean; /** พุ่งผ่าลาน: จุดเริ่มและทิศ */ dive?: [number, number, number] } | null; lock: number }
export interface Shared { renderer: T.WebGLRenderer; quality: Quality; portraits: Record<ClassId, string> }

/** ฉากลุยหนึ่งรอบ: วาดภาพ รับปุ่ม และเดาการเดินของตัวเองล่วงหน้า */
export class Run {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(52, 1, 0.1, 420); hud: Hud; input: Input; ended = false;
  /** ตัวคูณเวลารอทักษะจากกติกาพิเศษ */ private cdMul = 1;
  private fx: FxWorld; private ps = new Map<number, P>(); private es = new Map<number, E>(); private dying: Actor[] = []; private snap: Snap | null = null; private names = new Map<number, string>(); private on = new Map<number, boolean>(); private wears = new Map<number, number>(); private titles = new Map<number, number>(); private cd: Record<string, number> = {}; private t = 0;
  private x = 0; private z = 2; private r = Math.PI; private fix = -1; private sentAt = 0; private sent = [0, 0, 0]; private dash: { x: number; z: number; t: number } | null = null; private hold = false; private faceT = 0; private manual = -9; private auto = false; private combo = 0; private pred: Record<string, number> = {}; private helping = false;
  private yaw = 0; private pitch = 0.3; private dist = 8.6; /** 1 = เดินทางไม่มีศัตรู กล้องเงยดูวิว 0 = กำลังสู้ มองพื้นชัด */ private calm = 1; private free = -9; private cx = new T.Vector3(0, 1.4, 2); private slow = 1; private beacon: T.Mesh; private bossSeen = false; private beatT = 0; private emoting = -9; /** บอสที่ปั้นรอไว้ */ private spare = new Map<Foe, Actor>(); private park: Actor[] = []; private wake: { release(): Promise<void> } | null = null;
  constructor(private s: Shared, private stage: Valley, private link: Link, private you: number, private cls: ClassId, name: string, private no: number, mod: number, wear: number, leave: () => void) {
    const tint = tintOf(cls, colorOf(wear));
    this.cdMul = modOf(mod)?.cd ?? 1; this.kind = STAGES[no - 1].foes[0]; stage.night?.(false, true); this.scene.add(stage.group); this.scene.fog = stage.fog; this.fx = new FxWorld(s.quality); this.fx.foe = this.kind; this.scene.add(this.fx.group);
    this.hud = new Hud(cls, name, s.portraits, STAGES[no - 1], this.cdMul, tint[0], { act: (k, d) => this.press(k, d), say: (i) => link.send({ t: 'say', i }), emote: (i) => link.send({ t: 'emote', i }), leave }, undefined, `บทที่ ${no}`);
    this.input = new Input(this.hud.pad, this.hud.stick, this.hud.knob, (k, d) => this.press(k, d)); this.input.on = true;
    this.coach = new Coach(matchMedia('(pointer:coarse)').matches, (k) => this.hud.light(k), () => { sfx('up'); this.hud.toast('เก่งมาก พร้อมลุยแล้ว!'); }); this.hud.root.append(this.coach.root);
    this.beacon = new T.Mesh(new T.OctahedronGeometry(0.34).scale(0.75, 1.5, 0.75), new T.MeshBasicMaterial({ color: this.ice ? '#a8ecff' : '#ffe08a', transparent: true, opacity: 0.9 })); this.scene.add(this.beacon); stage.setGate(WAVES[0].gate);
    for (const f of STAGES[no - 1].foes) { const a = beast('boss', s.quality ? 1 : 0, f); this.hud.foeFaces.set(f, shootBoss(s.renderer, a, f === 2)); a.pos.set(0, -60, 0); a.update(0.01); this.scene.add(a.group); this.spare.set(f, a); } music('fight');
    // คอมไพล์เชดเดอร์ของลูกน้องและเอฟเฟกต์ให้เสร็จก่อนเจอศัตรูตัวแรก
    for (const [k, c] of helpers(no)) { const a = beast(k, s.quality ? 1 : 0, c); a.group.visible = false; this.scene.add(a.group); this.park.push(a); } this.fx.prewarm(); this.warm = new Form(cls, tint); this.scene.add(this.warm.wings, this.warm.circle); if (STAGES[no - 1].waves.length) { this.scene.add(this.orbs.group); this.orbs.group.visible = true; this.mine = new Steed(mountOf(wear), s.quality ? 1 : 0); this.scene.add(this.mine.group); } s.renderer.compile(this.scene, this.cam);
  }
  /** ให้เชดเดอร์ของร่างเซียนพร้อมก่อนแปลงครั้งแรก */ private warm: Form; chain = new Combo(); /** แปลงร่างไปกี่ครั้ง */ forms = 0;
  /** ดวงปราณบนทางควบ */ private orbs = new Orbs(); private got = 0; private mine: Steed | null = null; /** ใช้ทักษะแล้วลงจากสัตว์ทันที ไม่รอเซิร์ฟเวอร์ */ private foot = -9; private hello = false;
  /** ฉากเปิดด่าน เล่นครั้งแรกที่ไปเยือน เดิน ตี หรือกดข้ามก็จบทันที ห้องไม่ต้องรอ */
  private film: Opening | null = null; private filmT = 0; private talkAt = 0; /** เวลาที่เหลือของกล้องแนะนำบอส */ private meet = 0;
  open() { this.film = new Opening(this.no, this.s.portraits, () => { this.film = null; this.calm = 1; this.hud.root.classList.remove('cine'); rush(this.hud.root); this.begin(); }); this.hud.root.classList.add('cine'); this.hud.root.append(this.film.root); }
  private begin: () => void = () => {};
  /** ข้อความแรกของรอบ ถ้ามีฉากเปิดจะรอให้จบก่อน */
  greet(f: () => void) { if (this.film) this.begin = f; else f(); }
  private get riding() { return !!this.ps.get(this.you)?.ride && this.z > RIDE_END && this.t > this.foot; }
  /** กันจอดับระหว่างสู้ */
  async awake() { try { const l = await navigator.wakeLock?.request('screen'); if (this.dead) void l?.release(); else this.wake = l ?? null; } catch { /* บางเครื่องไม่รองรับ */ } }
  private dead = false; private paused = false; private coach: Coach; private risk = -9; private kind: Foe; private get ice() { return this.kind === 2; } /** ท่าที่มีหลายพื้นที่พร้อมกัน ให้เสียงดังครั้งเดียว */ private rang = '';
  /** หัวหน้าห้องไม่อยู่ เกมพักไว้ */
  pause(on: boolean) { if (this.paused === on) return; this.paused = on; this.input.on = !on && !this.ended; this.hold = false; this.hud.retry(on, 'หัวหน้าห้องสลับแอปอยู่ เกมหยุดรอ…'); if (!on && !this.ended) this.hud.toast('หัวหน้าห้องกลับมาแล้ว ลุยต่อ!'); }
  members(ms: Member[]) { if (ms.some((m) => m.cls === 'brush')) this.fx.wet(); for (const m of ms) { this.names.set(m.id, m.name); this.on.set(m.id, m.on); this.wears.set(m.id, m.wear); this.titles.set(m.id, m.title); } }
  resize(a: number) { this.cam.aspect = a; this.cam.fov = a < 1.4 ? 60 : 52; this.cam.updateProjectionMatrix(); }
  private player(p: Snap['ps'][number]) {
    let q = this.ps.get(p.id); if (q) return q; const asset = ready.get(p.cls)!, me = p.id === this.you, rich = (this.s.quality === 2 && this.names.size <= 4) || (me && this.s.quality > 0), h = new Hero(p.cls, asset, rich ? 1 : 0, this.wears.get(p.id)), au = aura(), bub = el('div', 'bub'); bub.hidden = true;
    h.group.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = rich; }); au.color(h.glow, me ? 0.85 : 0.35); const form = new Form(p.cls, tintOf(p.cls, colorOf(h.wear))); this.scene.add(h.group, au.group, form.wings, form.circle); h.pos.set(p.x, 0, p.z); h.yaw = p.r; const tag = el('div', `tag${me ? ' me' : ''}`, [bub, el('span', '', this.names.get(p.id) ?? ''), titleTag(this.titles.get(p.id) ?? 0)]); this.hud.tags.append(tag);
    q = { id: p.id, h, form, on: false, au, tag, bub, bubT: 0, x: p.x, z: p.z, r: p.r, mv: false, st: p.st, act: -9, m: null, ride: false }; this.ps.set(p.id, q); return q;
  }
  private enemy(e: SnapEnemy) {
    let q = this.es.get(e.id); if (q) return q; let a = e.k === 'boss' ? this.spare.get(this.kind) : undefined; if (a) this.spare.delete(this.kind); else a = beast(e.k, this.s.quality ? 1 : 0, this.kind);
    a.pos.set(e.x, 0, e.z); a.yaw = e.r; if (!a.group.parent) this.scene.add(a.group); const hp = el('i'), tag = el('div', 'mob', [el('b', '', [hp])]); if (e.k !== 'boss') this.hud.tags.append(tag); this.fx.sparks.burst(e.x, 1, e.z, 14, 4, this.ice ? '#8fd4ff' : this.kind === 6 ? '#c8b8ff' : this.kind === 7 ? '#ffe09a' : '#ffb45a', 0.7, 0.6, 0.5, 0); if (this.t > 1 && e.k !== 'pearl') this.fx.summon(e.x, e.z, e.k === 'boss' ? 4.6 : 0.85, e.k === 'boss' ? 13 : 5, this.s.quality > 0 || e.k === 'boss');
    q = { id: e.id, k: e.k, a, tag, hp, x: e.x, z: e.z, r: e.r, leap: null, lock: 0 }; this.es.set(e.id, q); return q;
  }
  msg(m: ServerMsg) {
    if (m.t === 's') this.state(m.s, m.ev);
    else if (m.t === 'say') { const p = this.ps.get(m.id); if (p) { p.bub.textContent = SAYS[m.i]; p.bub.hidden = false; p.bubT = 2.8; sfx('tap'); } }
    else if (m.t === 'emote') { const p = this.ps.get(m.id); if (p) { p.h.play(`emote${m.i}`); p.bub.textContent = EMOTES[m.i]; p.bub.hidden = false; p.bubT = 1.8; if (m.id === this.you) this.emoting = this.t; } }
  }
  private state(s: Snap, ev: Ev[]) {
    const first = !this.snap; this.snap = s; this.stage.setGate(s.gate); if (this.kind !== s.foe) { this.kind = this.fx.foe = s.foe; this.stage.night?.(this.ice); } if (s.foe === 3) this.stage.night?.(s.phase === 3);
    for (const p of s.ps) { const q = this.player(p); q.x = p.x; q.z = p.z; q.r = p.r; q.mv = !!p.mv; q.st = p.st; q.on = !!p.form; q.ride = !!p.ride; q.h.down = p.st === 'down'; q.h.help = !!p.helping; q.h.group.visible = q.au.group.visible = p.st !== 'gone'; q.tag.hidden = p.st === 'gone';
      if (p.id === this.you) { this.auto = !!p.auto; for (const k of ['s1', 's2', 's3', 'dodge'] as const) { const e = this.t + p.cd[k]; if (Math.abs((this.cd[k] ?? 0) - e) > 0.25 && this.t - (this.pred[k] ?? -9) > 0.6) this.cd[k] = e; } if (p.fix !== this.fix) { const d = Math.hypot(p.x - this.x, p.z - this.z); this.fix = p.fix; if (first || d > 0.35) { this.x = p.x; this.z = p.z; this.dash = null; if (first || d > 6) { q.h.pos.set(p.x, 0, p.z); this.cx.set(p.x, 1.4, p.z); } } if (first) this.r = p.r; } if (p.st !== 'ok') this.helping = false; else if (!p.helping && this.t - (this.pred.help ?? -9) > 0.6) this.helping = false; } }
    const popped = this.orbs.set(s.orb); if (!first) for (const o of popped) { const w = Math.hypot(o.x - this.x, o.z - this.z) < 5; this.got++; this.fx.sparks.burst(o.x, 1.25, o.z, w ? 16 : 8, 4, '#7dffd0', 0.4, 0.6, 0.6, 0); if (w) sfx('orb', 0.7 + Math.min(1, this.got / 12) * 0.5); }
    const live = new Set(s.es.map((e) => e.id)); for (const e of s.es) { const q = this.enemy(e); q.x = e.x; q.z = e.z; q.r = e.r; q.hp.style.width = `${(e.hp / e.max) * 100}%`; q.tag.classList.toggle('full', e.hp >= e.max); q.a.speed = e.mv ? (e.k === 'boss' ? { 1: BOSS, 2: FOX, 3: DRAGON, 4: GOLEM, 5: TORTOISE, 6: SHADE, 7: SUNBIRD }[this.kind].speed : MOBS[e.k].speed) : 0; if (e.k === 'boss') { q.a.phase = Math.max(0, s.phase - 1); this.bossSeen = true; if (!this.ended) music(({ 1: 'boss', 2: 'fox', 3: 'dragon', 4: 'golem', 5: 'tortoise', 6: 'shade', 7: 'sunbird' } as const)[this.kind], s.phase); if (this.kind === 5 && s.es.some((o) => o.k === 'pearl')) q.a.act('shell', TORTOISE.shell.time); } }
    this.rang = ''; for (const e of ev) this.event(e); for (const [id, q] of this.es) if (!live.has(id)) { q.tag.remove(); this.es.delete(id); q.a.die(); this.dying.push(q.a); }
  }
  private near(x: number, z: number, k: Sfx, base = 1) { sfx(k, base * Math.max(0.12, 1 - Math.hypot(x - this.x, z - this.z) / 26)); }
  private event(e: Ev) {
    const fx = this.fx, S = fx.sparks;
    switch (e.e) {
      case 'warn': { fx.warn(e.shape, e.dur); if (e.move === 'meteor') fx.meteor(e.shape.x, e.shape.z, e.dur); if (e.shape.s === 'line' && (e.move === 'march' || e.move === 'cross')) { const { x, z, rot, len, w: wide } = e.shape, cx = x + Math.sin(rot) * len / 2, cz = z + Math.cos(rot) * len / 2; if (e.move === 'march') fx.volley(x, z, rot, len, wide, e.dur); else if (this.once(`x${cx.toFixed(1)}${cz.toFixed(1)}`)) fx.volley(cx, cz, rot, 0, 0, e.dur); } if (!e.id && this.once('sky')) this.near(e.shape.x, e.shape.z, 'warn', 0.6); if (inside(e.shape, this.x, this.z)) this.risk = this.t + 4; const q = this.es.get(e.id); if (q) { q.a.act(e.move, e.dur); q.lock = e.dur + 0.3; if (e.move === 'leap' || e.move === 'blink') q.leap = { x: e.shape.x, z: e.shape.z, x0: e.move === 'blink' ? q.x : q.a.pos.x, z0: e.move === 'blink' ? q.z : q.a.pos.z, t: 0, dur: e.dur + 0.12, blink: e.move === 'blink' }; if (e.move === 'dive' && e.shape.s === 'line') { const { x, z, rot, len } = e.shape; q.leap = { x: x + Math.sin(rot) * (len - 3), z: z + Math.cos(rot) * (len - 3), x0: q.a.pos.x, z0: q.a.pos.z, t: 0, dur: e.dur, blink: false, dive: [x, z, rot] }; } if (q.k === 'boss' && this.once(e.e + e.move)) this.near(e.shape.x, e.shape.z, 'warn'); } break; }
      case 'boom': { const big = ['swipe', 'leap', 'breath', 'ringOut', 'ringIn', 'tail', 'spikes', 'blink', 'moon', 'tideIn', 'tideOut', 'lash', 'dive', 'gale', 'storm', 'slam', 'meteor', 'rift', 'surge', 'stomp', 'jet', 'tide', 'crash', 'cleave', 'cross', 'march', 'void', 'wing', 'plume', 'glare', 'sun', 'sunburst'].includes(e.move), zap = e.move === 'bolts' || e.move === 'storm'; fx.boom(e.shape, e.move, e.move === 'bolts' ? '#ffe27a' : this.kind === 7 ? (e.move === 'claw' ? '#ffb45a' : '#ffc23a') : this.kind === 6 ? '#b7adff' : this.kind === 5 ? '#4fe0d8' : this.kind === 3 && !['claw', 'charge', 'ember'].includes(e.move) ? (e.move === 'gale' || e.move === 'dive' ? '#bfe4ff' : '#ffe27a') : this.ice ? (e.move === 'blink' ? '#a48cff' : '#5fbcff') : e.move === 'claw' ? '#ff9a4a' : e.move === 'charge' && this.kind !== 4 ? '#7fd4ff' : '#ff6a1e'); if (this.once(e.e + e.move)) this.near(e.shape.x, e.shape.z, zap ? 'zap' : big ? 'big' : 'boom', e.move === 'pool' ? 0.25 : big || zap ? 1 : 0.5); break; }
      case 'pool': fx.pool(e.x, e.z, e.r, e.dur); break;
      case 'cast': if (e.k === 'form') this.ascend(e.p); else this.cast(e); break;
      case 'hit': { const q = this.es.get(e.id); if (!q) break; const mine = e.p === this.you; if (mine) this.chain.hit(this.t); const y = q.a.height * (q.k === 'boss' ? 0.75 : 0.9); q.a.hit(); fx.nums.show(q.a.pos.x, y, q.a.pos.z, String(e.v) + (e.crit ? '!' : ''), mine ? (e.crit ? '#ffc93a' : '#ffffff') : '#a9c6e8', mine ? (e.crit ? 0.58 : 0.42) : 0.22); S.burst(q.a.pos.x + (Math.random() - 0.5) * q.a.radius, y * 0.7, q.a.pos.z + (Math.random() - 0.5) * q.a.radius, mine ? 6 : 3, 5, e.crit ? '#ffd66b' : '#fff2d8', 0.35, 0.3); this.near(q.x, q.z, e.crit ? 'crit' : 'hit', mine ? 1 : 0.35); break; }
      case 'hurt': { const q = this.ps.get(e.p); if (!q) break; q.h.flash(0.7, '#ff5a4a'); q.h.play('hurt'); fx.nums.show(q.h.pos.x, 2, q.h.pos.z, String(e.v), '#ff5b4f', e.p === this.you ? 0.55 : 0.32); if (e.p === this.you) { this.hud.hurt(); fx.shake = Math.max(fx.shake, 0.4); sfx('hurt'); navigator.vibrate?.(40); } break; }
      case 'heal': { const q = this.ps.get(e.p); if (!q || e.v < 12) break; fx.nums.show(q.h.pos.x, 2.1, q.h.pos.z, `+${e.v}`, '#7dffae', e.p === this.you ? 0.5 : 0.32); S.burst(q.h.pos.x, 0.8, q.h.pos.z, 10, 2.4, '#7df0b8', 0.35, 0.8, 1, 0); if (e.p === this.you) sfx('heal'); break; }
      case 'block': { const q = this.ps.get(e.p); if (!q) break; fx.nums.show(q.h.pos.x, 2.1, q.h.pos.z, `กัน ${e.v}`, '#dff08a', e.p === this.you ? 0.46 : 0.28); S.burst(q.h.pos.x, 1.1, q.h.pos.z, 12, 5, '#eaff9a', 0.35, 0.4); if (e.p === this.you) sfx('guard', 0.6); break; }
      case 'ink': { const q = this.ps.get(e.p); if (!q) break; const [c] = tintOf('brush', colorOf(q.h.wear)); fx.gain = q.id === this.you ? 1 : 0.4; if (!fx.pounce(e.p, e.x, e.z, c)) { fx.tiger(e.p, () => q.h.pos, q.h.yaw, c, 1.6); fx.pounce(e.p, e.x, e.z, c); } fx.gain = 1; break; }
      case 'bind': { const q = this.es.get(e.id); if (q) fx.bind(() => ({ x: q.a.pos.x, z: q.a.pos.z, on: this.es.get(e.id) === q }), q.a.radius, q.a.height, e.dur, '#dcf07a'); break; }
      case 'crack': { const q = this.es.get(e.id); if (q) { q.crack?.(); let on = true; q.crack = () => { on = false; }; fx.crack(() => ({ x: q.a.pos.x, z: q.a.pos.z, on: on && this.es.get(e.id) === q }), q.a.radius, q.a.height, e.dur, '#ff58b4'); } break; }
      case 'dodge': { const q = this.ps.get(e.p); if (q) { q.bub.textContent = 'หลบพ้น!'; q.bub.hidden = false; q.bubT = 0.9; S.burst(q.h.pos.x, 1, q.h.pos.z, 10, 5, '#d8f6ff', 0.4, 0.4); } break; }
      case 'kill': { const q = this.es.get(e.id); if (q) { S.burst(q.a.pos.x, 1.1, q.a.pos.z, e.k === 'boss' ? 90 : 26, e.k === 'boss' ? 13 : 7, this.kind === 5 ? (e.k === 'pearl' ? '#fff0fa' : '#6ff0e0') : this.kind === 6 ? '#cbbcff' : this.kind === 7 ? '#ffdc8a' : this.ice || (e.k === 'wolf' && this.kind !== 4) ? '#8fdcff' : e.k === 'boss' && this.kind === 3 ? '#ffe9a0' : '#ffae4a', e.k === 'boss' ? 1.1 : 0.55, 0.9); this.near(q.x, q.z, e.k === 'boss' ? this.cry() : 'kill'); if (e.k === 'boss') { this.fell = [q.a.pos.x, q.a.pos.z]; fx.clearWarns(); fx.clearPools(); fx.shake = 1; this.slow = 0.3; } } break; }
      case 'down': this.near(this.x, this.z, 'down'); if (e.p !== this.you) this.hud.toast(`${this.names.get(e.p) ?? 'เพื่อน'} ล้มแล้ว รีบไปชุบ!`); break;
      case 'up': { const q = this.ps.get(e.p); sfx('up'); if (q) { fx.wave(q.x, q.z, 3, '#7df0b8', 0.7); S.burst(q.x, 0.5, q.z, 24, 5, '#a6ffd0', 0.45, 0.9, 1, 0); } break; }
      case 'gone': this.hud.toast(`${this.names.get(e.p) ?? 'เพื่อน'} หลุดจากรอบนี้`); break;
      case 'back': this.hud.toast(`${this.names.get(e.p) ?? 'เพื่อน'} กลับมาแล้ว`); break;
      case 'wave': this.hud.say(`ระลอกที่ ${e.n}`, (this.ice ? ['หมาป่าเหมันต์นำฝูง ระวังมันพุ่งชน', 'ภูตโคมน้ำแข็งโยนใส่จากไกล', 'ระลอกสุดท้ายก่อนถึงบอส'] : this.kind === 7 ? ['ด้วงมรกตมุดทรายขึ้นมาเป็นฝูง', 'หน้ากากตะวันขว้างไฟ และหมาไนทรายพุ่งชน', 'ระลอกสุดท้ายก่อนถึงลานตะวัน'] : this.kind === 6 ? ['หุ่นเงาหมวกสานเดินออกจากดงไผ่', 'ร่มวิญญาณขว้างไฟ และหมาป่าจันทราพุ่งชน', 'ระลอกสุดท้ายก่อนถึงสุสานดาบ'] : this.kind === 5 ? ['แมงกะพรุนวิญญาณลอยเข้ามาเป็นฝูง', 'ระวังปูหยกพุ่งชน', 'ระลอกสุดท้ายก่อนถึงลานเต่าทมิฬ'] : this.kind === 4 ? ['ฝูงภูตถ่านบุก รวมเป็นกลุ่มแล้วใช้ทักษะ', 'ฝูงใหญ่ขึ้น ระวังหมาป่าลาวาพุ่งชน', 'ระลอกสุดท้ายก่อนถึงลานขุนพล'] : this.kind === 3 ? ['ภูตโคมไฟโยนใส่จากไกล', 'ระวังหมาป่าหินพุ่งชน', 'ระลอกสุดท้ายก่อนถึงยอดเขา'] : ['ภูตใบไม้และภูตโคมไฟ', 'ระวังหมาป่าหินพุ่งชน', 'ระลอกสุดท้ายก่อนถึงบอส'])[e.n - 1]); sfx('wave'); break;
      case 'clear': this.hud.say('ปราบหมดแล้ว', 'ทุกคนฟื้นเต็มหลอด เดินหน้าต่อ', 1900); sfx('up'); break;
      case 'boss': this.hud.rest = false; this.meet = 2.1; rush(this.hud.root, 'red'); this.hud.say(FOES[this.kind].name, { 1: 'หลบให้พ้นวงแดง', 2: 'ยืนในช่องว่างระหว่างแนวหนาม', 3: 'สายฟ้าลงที่เท้า วิ่งต่ออย่าหยุด', 4: 'หินตกแล้วเหลือบ่อลาวา อย่ายืนแช่', 5: 'สายน้ำกวาดเป็นพัด เดินสวนทางที่มันกวาดมา', 6: 'ดาบฟันกว้างข้างหน้า อ้อมไปอยู่ข้างหลังมัน', 7: 'ปีกฟาดสองข้าง ยืนตรงหน้าหรือข้างหลังมัน' }[this.kind], 3200, 'foe', CHAPTERS[this.no - 1].epithet); sfx(this.cry()); fx.shake = 0.8; this.es.forEach((q) => { if (q.k === 'boss') q.a.act(this.ice ? 'moon' : 'roar', 1.8); }); break;
      case 'next': this.hud.rest = true; this.hud.say('พยัคฆ์สิ้นฤทธิ์', 'ทุกคนฟื้นเต็มหลอด จิ้งจอกกำลังลงมา', 3600); this.stage.night?.(true); music('fight'); break;
      case 'phase': this.hud.say(...((this.kind === 7 ? [['ตะวันร่วง', 'เข้าไปยืนรวมกันในวง ยิ่งคนมากยิ่งเจ็บน้อย'], ['แสงผลาญนคร', 'เห็นเสาผุดเมื่อไร วิ่งไปหลบเงาหลังเสา']] : this.kind === 6 ? [['ผนึกเงา', 'เห็นวงแสงเมื่อไร แบ่งกันไปยืนให้ครบทุกวง'], ['กองทัพดาบ', 'ดาบปักไล่ทีละแถว วิ่งไปยืนตรงแถวที่ปักแล้ว']] : this.kind === 5 ? [['เต่าจะหดเข้ากระดอง', 'ตีบอสแทบไม่เข้า แยกกันทุบไข่มุกให้ครบ'], ['คลื่นสมุทรคลั่ง', 'งูที่หางพ่นน้ำด้วย และไข่มุกจะโผล่อีกรอบ']] : this.kind === 4 ? [['ปฐพีแยก', 'รอยแยกวิ่งใส่ 3 ครั้ง ก้าวหลบข้างทุกครั้ง'], ['ลาวาท่วมลาน', 'ระเบิดจากวงในไปวงนอก ก้าวเข้าวงที่เพิ่งระเบิด']] : this.kind === 3 ? [['ลมเมฆาคำราม', 'ลมสลับช่อง ตรงที่เพิ่งโดนจะปลอดภัย'], ['พายุอัสนี', 'วิ่งเข้าเสาแสง ตาพายุย้าย 3 ครั้ง']] : this.ice ? [['จันทราแตกเสี้ยว', 'จันทร์ร่วงใส่ทุกคน แยกกันยืน'], ['ราตรีเก้าหาง', 'คลื่นน้ำแข็งเริ่มจากวงใน ออกแล้วกลับเข้า']] : [['พยัคฆ์เดือดดาล', 'มีท่าใหม่ และเรียกภูตโคมไฟมาช่วย'], ['เพลิงคลั่งสุดขีด', 'โจมตีเร็วขึ้น รวมพลังให้จบ']])[e.n === 2 ? 0 : 1] as [string, string])); sfx(this.cry()); fx.shake = 0.7; break;
      case 'shell': { const q = [...this.es.values()].find((o) => o.k === 'boss'); if (e.on) { q?.a.act('shell', e.dur); this.hud.say('ทุบไข่มุกให้ครบ!', `เต่าจะพังลานใน ${e.dur} วินาที`, 2600); sfx('guard'); fx.shake = 0.5; } else { fx.clearWarns(); const won = e.dur > 2; if (q) { q.a.act(won ? 'stun' : 'rest', e.dur); q.lock = 0.3; if (won) S.burst(q.a.pos.x, 2.4, q.a.pos.z, 60, 10, '#b8fff2', 0.8, 0.9); } if (won) { this.hud.say('กระดองเปิดแล้ว!', 'เต่ามึนงง รุมตีได้เต็มที่', 2200); sfx('up'); } } break; }
      case 'seal': { const q = [...this.es.values()].find((o) => o.k === 'boss'), n = e.at.length; this.seals = { at: e.at, r: e.r, end: this.t + e.dur }; fx.seals(e.at, e.r, e.dur, (i) => this.kept(i)); q?.a.act('seal', e.dur); if (q) q.lock = e.dur; this.hud.say(n > 1 ? 'ยืนในวงแสงให้ครบ!' : 'เข้าไปยืนในวงแสง!', n > 1 ? `แบ่งกันไป ${n} วง วงละคนก็พอ ภายใน ${Math.floor(e.dur)} วินาที` : `ภายใน ${Math.floor(e.dur)} วินาที`, 2600); sfx('guard'); break; }
      case 'sealed': { const q = [...this.es.values()].find((o) => o.k === 'boss'), won = e.ok >= e.n; this.seals = null; if (won) { if (q) { q.a.act('stun', SHADE.seal.stun); S.burst(q.a.pos.x, 2.6, q.a.pos.z, 60, 10, '#a8ffe8', 0.8, 0.9); fx.wave(q.a.pos.x, q.a.pos.z, 7, '#7dffdc', 0.8); } this.hud.say('ผนึกสำเร็จ!', 'ดาบร่วงหมดแล้ว รุมตีได้เต็มที่', 2200); sfx('up'); } else { if (q) q.a.act('roar', 0.8); this.hud.say('ผนึกไม่ครบ', `มีคนยืนแค่ ${e.ok} จาก ${e.n} วง รอบหน้าแบ่งกันให้ทัน`, 2400); } fx.shake = 0.6; break; }
      case 'stones': { const q = [...this.es.values()].find((o) => o.k === 'boss'); fx.stones(e.at, e.dur); q?.a.act('glare', e.dur); if (q) q.lock = e.dur; this.hud.say('หลบเงาหลังเสา!', 'แสงจะผลาญทั้งลาน เหลือแค่เงาหลังเสา', 2200); sfx('guard'); fx.shake = 0.4; break; }
      case 'sun': { const q = [...this.es.values()].find((o) => o.k === 'boss'); this.sunny = { x: e.x, z: e.z, r: e.r, n: e.n, end: this.t + e.dur }; fx.sun(e.x, e.z, e.r, e.dur, () => (this.sunny ? this.bask() / this.sunny.n : 1)); q?.a.act('sun', e.dur); if (q) q.lock = e.dur; this.hud.say(e.n > 1 ? 'รวมกันในวงแสง!' : 'เข้าไปรับตะวันในวง!', e.n > 1 ? `ต้องช่วยกันรับอย่างน้อย ${e.n} คน ใครอยู่นอกวงจะเจ็บหนัก` : 'รับแล้วเจ็บนิดเดียว อยู่นอกวงจะเจ็บหนัก', 2600); sfx('guard'); break; }
      case 'sunk': { const q = [...this.es.values()].find((o) => o.k === 'boss'), won = e.ok >= e.n; this.sunny = null; if (won) { if (q) { q.a.act('stun', SUNBIRD.sun.stun); S.burst(q.a.pos.x, 2.6, q.a.pos.z, 60, 10, '#ffe08a', 0.8, 0.9); fx.wave(q.a.pos.x, q.a.pos.z, 7, '#ffd870', 0.8); } this.hud.say('รับตะวันไว้ได้!', 'วิหคร่วงจากฟ้า รุมตีได้เต็มที่', 2200); sfx('up'); } else { q?.a.act('roar', 0.8); this.hud.say('รับไว้ไม่ไหว', `มีคนในวงแค่ ${e.ok} จาก ${e.n} คน รอบหน้าเข้าไปให้ครบ`, 2400); } fx.shake = 0.7; break; }
      case 'end': this.finish(e.win); break;
    }
  }
  private seals: { at: [number, number][]; r: number; end: number } | null = null;
  /** วงผนึกที่ i มีคนยืนอยู่แล้ว */
  private kept(i: number) { const s = this.seals; if (!s) return false; for (const p of this.ps.values()) if (p.st === 'ok' && Math.hypot(p.h.pos.x - s.at[i][0], p.h.pos.z - s.at[i][1]) <= s.r) return true; return false; }
  /** วงรับตะวันที่กำลังร่วง */
  private sunny: { x: number; z: number; r: number; n: number; end: number } | null = null;
  private bask() { const s = this.sunny; if (!s) return 0; let n = 0; for (const p of this.ps.values()) if (p.st === 'ok' && Math.hypot(p.h.pos.x - s.x, p.h.pos.z - s.z) <= s.r) n++; return n; }
  private once(k: string) { if (this.rang.includes(k + '|')) return false; this.rang += k + '|'; return true; }
  private cry = (): Sfx => (({ 1: 'roar', 2: 'howl', 3: 'drake', 4: 'quake', 5: 'depth', 6: 'blade', 7: 'caw' } as const)[this.kind]);
  private fell: [number, number] = [0, 0];
  /** ของที่บอสดรอปให้เรา สีละชุด */
  spill(colors: string[]) { const me = this.ps.get(this.you); if (!me || !colors.length) return; setTimeout(() => { sfx('guard'); this.fx.spill(this.fell[0], this.fell[1], colors, () => me.h.pos.clone().setY(1.1), () => sfx('tap')); }, 900); }
  private finish(win: boolean) { if (this.ended) return; this.ended = true; this.hud.root.classList.add('over'); this.input.on = false; this.hold = false; music('off'); this.hud.say(win ? 'ปราบสำเร็จ' : 'พ่ายแพ้', '', 4000, win ? 'won' : ''); if (win) rush(this.hud.root); setTimeout(() => sfx(win ? 'win' : 'lose'), win ? 700 : 100); if (win) setTimeout(() => this.ps.forEach((p) => p.st === 'ok' && p.h.play('emote2')), 1500); }
  private cast(e: { p: number; k: ActKey; r: number; x: number; z: number; n: number }) {
    const q = this.ps.get(e.p); if (!q) return; if (e.p === this.you) { if (this.t - (this.pred[e.k] ?? -9) < 1) { this.pred[e.k] = -9; return; } if (e.k !== 'dodge') this.combo = e.n; }
    q.r = e.r; if (e.p === this.you) this.r = e.r; this.show(q, e.k, e.r, e.x, e.z, e.n);
  }
  private ascend(id: number) {
    const q = this.ps.get(id); if (!q) return; const me = id === this.you, { x, z } = q.h.pos, [c, l] = tintOf(q.h.cls, colorOf(q.h.wear)), fx = this.fx; q.on = true; q.h.play('form'); q.h.flash(0.8, l); fx.gain = me ? 0.75 : 0.4; fx.wave(x, z, FORM.r, c, 0.6); fx.gain = 1;
    for (let i = 0; i < (me ? 34 : 16); i++) { const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.4; fx.sparks.add(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, Math.cos(a) * 1.5, 2.5 + Math.random() * 4, Math.sin(a) * 1.5, i % 3 ? c : l, 0.5, 1); }
    this.near(x, z, 'form', me ? 1 : 0.45); if (me) { this.forms++; store.set('form', '1'); fx.shake = Math.max(fx.shake, 0.55); this.emoting = -9; navigator.vibrate?.(60); if (this.forms === 1) this.hud.say('ร่างเซียน', `ตีแรงขึ้น ${Math.round(FORM.atk * 100 - 100)}% นาน ${FORM.time} วินาที`, 1300); }
  }
  private show(q: P, k: ActKey, r: number, tx: number, tz: number, n: number) {
    q.act = this.t; q.h.yaw = r; q.h.play(k === 'atk' ? `atk${n}` : k); q.h.hand(v); this.fx.gain = (q.id === this.you ? 1 : 0.4); if (q.on && k === 'atk') { const [c] = tintOf(q.h.cls, colorOf(q.h.wear)); this.fx.after(0.16, () => this.fx.wave(tx, tz, 1.7, c, 0.3)); } this.fx.skill(q.h.cls, k, n, q.h.pos.x, q.h.pos.z, r, tx, tz, v, colorOf(q.h.wear)); if (q.h.cls === 'brush' && k === 's2') this.fx.tiger(q.id, () => q.h.pos, r, tintOf('brush', colorOf(q.h.wear))[0], INK.beast.time); this.fx.gain = 1; this.near(q.x, q.z, castSound(q.h.cls, k), q.id === this.you ? 1 : 0.4);
  }
  private aim(range: number) { let b: E | undefined, bs = 1e9; const shut = [...this.es.values()].some((e) => e.k === 'pearl'); for (const e of this.es.values()) { const d = Math.hypot(e.x - this.x, e.z - this.z) - e.a.radius; if (d > range) continue; const s = d + Math.abs(wrap(Math.atan2(e.x - this.x, e.z - this.z) - this.r)) * 2 + (shut && e.k === 'boss' ? 20 : 0); if (s < bs) { bs = s; b = e; } } return b; }
  press(k: string, down: boolean) {
    if (down) this.film?.close();
    if (k === 'atk') { this.hold = down && !this.ended; if (down) this.act('atk'); return; } if (!down || this.ended) return;
    if (k === 'auto') { this.link.send({ t: 'auto', on: !this.auto }); this.hud.toast(this.auto ? 'ปิด Auto แล้ว' : 'เปิด Auto แล้ว: เดินและตีให้เอง แต่ไม่หลบวงแดง'); this.auto = !this.auto; }
    else if (k === 'help') { const c = this.canHelp(); if (c) { this.helping = true; this.pred.help = this.t; this.link.send({ t: 'help', on: true }); } } else this.act(k as ActKey);
  }
  private canHelp() { const me = this.ps.get(this.you); return !!me && me.st === 'ok' && [...this.ps.values()].some((p) => p.st === 'down' && Math.hypot(p.x - this.x, p.z - this.z) < REVIVE_RANGE - 0.15); }
  private act(k: ActKey) {
    const me = this.ps.get(this.you); if (!me || me.st !== 'ok' || this.ended || this.paused || this.dash) return; if (k === 'form') { const p = this.snap?.ps.find((x) => x.id === this.you); if (p && !p.form && p.qi >= 100 && this.t - (this.pred.form ?? -9) > 0.6) { this.pred.form = this.t; this.helping = false; this.link.send({ t: 'act', k, r: this.r }); } return; } if (this.t < (this.cd[k] ?? 0)) return; this.coach.used(k, this.foe()); const C = CLASSES[this.cls];
    if (k === 'dodge') { const [ix, iy] = this.input.dir(); if (ix || iy) this.r = this.heading(ix, iy); }
    const reach = k === 'atk' ? C.range : k === 's1' && this.cls === 'sword' ? DASH_DIST + 2 : k === 's1' && this.cls === 'spear' ? 8 : k === 's2' && this.cls === 'spear' ? SWEEP.r : k === 's3' && this.cls === 'brush' ? INK.dragon.len - 2 : Math.max(C.range, 12), e = k === 'dodge' ? undefined : this.aim(reach); if (e) this.r = Math.atan2(e.x - this.x, e.z - this.z);
    const f = Math.min(reach, 8), tx = e ? e.x : this.x + Math.sin(this.r) * f, tz = e ? e.z : this.z + Math.cos(this.r) * f; if (k === 'atk') this.combo = (this.combo + 1) % 3; this.cd[k] = this.t + (k === 'atk' ? ATK_CD : k === 'dodge' ? DODGE_CD : C.skills[k].cd * this.cdMul); this.pred[k] = this.t; this.helping = false;
    this.foot = this.t + 0.7; this.push(true); this.link.send({ t: 'act', k, r: this.r }); this.manual = Math.max(this.manual, k === 'dodge' ? this.t : -9); this.faceT = this.t + 0.38;
    if (k === 'dodge') this.dash = { x: Math.sin(this.r) * DODGE_DIST, z: Math.cos(this.r) * DODGE_DIST, t: 0.3 }; else if (k === 's1' && this.cls === 'sword') { const d = e ? Math.max(0, Math.min(DASH_DIST, Math.hypot(e.x - this.x, e.z - this.z) - e.a.radius - 1)) : DASH_DIST; this.dash = { x: Math.sin(this.r) * d, z: Math.cos(this.r) * d, t: 0.2 }; }
    this.show(me, k, this.r, tx, tz, this.combo);
  }
  private foe() { for (const e of this.es.values()) if (Math.hypot(e.x - this.x, e.z - this.z) < 13) return true; return false; }
  private heading(x: number, y: number) { return Math.atan2(-Math.sin(this.yaw) * y + Math.cos(this.yaw) * x, -Math.cos(this.yaw) * y - Math.sin(this.yaw) * x); }
  private push(force = false) { const d = Math.hypot(this.x - this.sent[0], this.z - this.sent[1]) + Math.abs(wrap(this.r - this.sent[2])) * 0.3; if ((!force && this.t - this.sentAt < 0.1) || d < 0.02) return; this.sentAt = this.t; this.sent = [this.x, this.z, this.r]; this.link.send({ t: 'mv', x: +this.x.toFixed(2), z: +this.z.toFixed(2), r: +this.r.toFixed(2) }); }
  frame(real: number) {
    this.slow = Math.min(1, this.slow + real * 0.45); const dt = Math.min(real, 0.05) * this.slow; this.t += dt; const me = this.ps.get(this.you), s = this.snap; const [ix, iy] = this.paused ? [0, 0] : this.input.dir(), mag = Math.hypot(ix, iy);
    // รอให้ภาพแรกขึ้นก่อน เครื่องช้าจะได้ทันอ่าน
    if (this.film && s && !(this.cam.aspect < 1 && this.hud.root.querySelector('.rotate'))) { this.film.play(); this.filmT += Math.min(real, 0.1); if (this.film.step && !this.talkAt) this.talkAt = this.filmT; if (mag > 0.05 || s.es.length || s.t > 25) this.film.close(); }
    if (!this.hello && this.t > 0.3 && !this.film) { this.hello = true; if (this.riding) this.hud.say('ควบเข้าด่าน', 'เก็บดวงปราณตามทาง ทั้งทีมได้พลังร่างเซียน', 3000); }
    // ---- เดินของตัวเอง ----
    if (me && me.st === 'ok' && !this.ended) {
      const o = [this.x, this.z], pace = this.riding ? RIDE : SPEED;
      if (this.dash) { const k = Math.min(dt, this.dash.t); const T0 = this.dash.t; this.x += (this.dash.x * k) / T0; this.z += (this.dash.z * k) / T0; this.dash.x -= (this.dash.x * k) / T0; this.dash.z -= (this.dash.z * k) / T0; this.dash.t -= k; if (this.dash.t <= 1e-4) this.dash = null; this.manual = this.t; }
      else if (mag > 0.05) { const r = this.heading(ix, iy); if (this.t > this.faceT) this.r = r; const go = pace * mag * dt; this.coach.walk(go); this.x += Math.sin(r) * go; this.z += Math.cos(r) * go; this.manual = this.t; if (this.helping) { this.helping = false; this.link.send({ t: 'help', on: false }); } }
      const own = !this.auto || this.t - this.manual < 0.5;
      if (own) { [this.x, this.z] = clampWalk(this.x, this.z); if (s && this.z < s.gate) this.z = s.gate; for (const e of this.es.values()) if (e.k === 'boss' && !e.leap && !this.dash) { const dx = this.x - e.a.pos.x, dz = this.z - e.a.pos.z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.9) { this.x = e.a.pos.x + (dx / d) * 1.9; this.z = e.a.pos.z + (dz / d) * 1.9; } } this.push(); me.h.speed = this.dash ? 0 : mag > 0.05 ? pace * mag : 0; me.h.pos.set(this.x, 0, this.z); if (mag > 0.05 && this.t - this.emoting > 0.3 && this.emoting > 0) { me.h.stop(); this.emoting = -9; } }
      else { const k = damp(11, dt); this.x += (me.x - this.x) * k; this.z += (me.z - this.z) * k; this.r = me.r; me.h.pos.set(this.x, 0, this.z); me.h.speed = me.mv ? pace : 0; this.sent = [this.x, this.z, this.r]; }
      if (this.hold && !this.dash) this.act('atk'); me.h.yaw += wrap(this.r - me.h.yaw) * damp(this.t < this.faceT ? 30 : 13, dt); void o;
    } else if (me) { me.h.speed = 0; this.x = me.x; this.z = me.z; const k = damp(8, dt); me.h.pos.x += (me.x - me.h.pos.x) * k; me.h.pos.z += (me.z - me.h.pos.z) * k; }
    for (const p of this.ps.values()) {
      if (p !== me) { const d = Math.hypot(p.x - p.h.pos.x, p.z - p.h.pos.z), k = d > 7 ? 1 : damp(p.mv ? 9 : 12, dt); p.h.pos.x += (p.x - p.h.pos.x) * k; p.h.pos.z += (p.z - p.h.pos.z) * k; p.h.speed = p.mv && d > 0.04 ? (p.ride ? RIDE : SPEED) : 0; p.h.yaw += wrap(p.r - p.h.yaw) * damp(12, dt); }
      this.steed(p, p === me ? this.riding : p.ride, dt); if (p.h.group.visible) p.h.update(dt); const q = s?.ps.find((x) => x.id === p.id); p.au.group.position.copy(p.h.pos); p.h.halo = p.form.update(p.on && p.st === 'ok', dt, p.h.speed > 1 ? 1 : 0); p.form.follow(p.h); if (p.on && Math.random() < dt * 16) { const a = Math.random() * 6.283; this.fx.sparks.add(p.h.pos.x + Math.cos(a) * 1.3, 0.1, p.h.pos.z + Math.sin(a) * 1.3, 0, 1.8, 0, p.h.glow, 0.3, 0.9); } p.au.set(!!q?.guard, !!q?.pow, q?.st === 'down' ? Math.max(0.001, q.rev) : 0, dt, !!q?.sh); if (q?.pow && Math.random() < dt * 14) this.fx.sparks.add(p.h.pos.x + (Math.random() - 0.5), 0.1, p.h.pos.z + (Math.random() - 0.5), 0, 2.2, 0, '#ffb0d0', 0.28, 0.8);
      if (p.bubT > 0 && (p.bubT -= dt) <= 0) p.bub.hidden = true;
    }
    for (const e of this.es.values()) {
      e.lock = Math.max(0, e.lock - dt); const a = e.a;
      if (e.leap?.dive) { // บินขึ้นไปตั้งหลักนอกลาน แล้วโฉบผ่าทีเดียว
        const l = e.leap, [sx, sz, rot] = l.dive!; l.t += dt; const up = Math.min(1, l.t / (l.dur * 0.6)), go = Math.min(1, Math.max(0, (l.t - l.dur * 0.8) / (l.dur * 0.2 + 0.1))), k = up * up * (3 - 2 * up), ax = l.x0 + (sx - l.x0) * k, az = l.z0 + (sz - l.z0) * k; a.pos.x = ax + (l.x - ax) * go; a.pos.z = az + (l.z - az) * go; a.yaw += wrap(rot - a.yaw) * damp(9, dt); if (l.t > l.dur + 0.2) e.leap = null;
      } else if (e.leap) { const l = e.leap; l.t += dt; const u = l.blink ? +(l.t > l.dur * 0.6) : Math.min(1, Math.max(0, (l.t / l.dur - 0.5) / 0.5)); a.pos.x = l.x0 + (l.x - l.x0) * u; a.pos.z = l.z0 + (l.z - l.z0) * u; if (l.t > l.dur + 0.12) e.leap = null; } else { const k = damp(e.lock > 0 ? 14 : 8, dt); a.pos.x += (e.x - a.pos.x) * k; a.pos.z += (e.z - a.pos.z) * k; }
      if (!e.leap?.dive) a.yaw += wrap(e.r - a.yaw) * damp(8, dt); a.update(dt);
      if (e.k === 'boss' && isTiger(a) && Math.random() < dt * 20) { a.mouth(v); this.fx.sparks.add(v.x, v.y, v.z, (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, { 1: '#ff7a2a', 2: '#8fd4ff', 3: '#d9f4ff', 4: '#ff7a2a', 5: '#8ff5ea', 6: '#8f7de8', 7: '#ffcf6a' }[this.kind], 0.35, 0.7); }
    }
    this.dying = this.dying.filter((a) => { a.update(dt); if (a.gone) a.dispose(); return !a.gone; }); this.fx.update(dt); this.camera(dt, me); this.orbs.update(dt, this.cam); { const b = [...this.es.values()].find((e) => e.k === 'boss'); this.fx.mark(b?.a.pos.x ?? 0, b?.a.pos.z ?? 0, b && !b.leap && !this.ended ? b.a.radius * 1.75 : 0, dt); } this.stage.update(dt, this.cam, this.look);
    if (s) { if (this.seals && this.t > this.seals.end + 1) this.seals = null; if (this.sunny && this.t > this.sunny.end + 1) this.sunny = null; this.hud.order = this.sunny ? `ยืนรวมกันในวงแสง ${this.bask()}/${this.sunny.n} คน` : this.seals ? `ยืนในวงแสง ครบแล้ว ${this.seals.at.filter((_, i) => this.kept(i)).length}/${this.seals.at.length} วง` : ''; this.hud.sync(s, this.you, this.names, this.on, (k) => Math.max(0, (this.cd[k] ?? 0) - this.t), this.canHelp(), this.helping); const i = s.gate === -999 ? 3 : WAVES.findIndex((q) => q.gate === s.gate), g = i < 0 ? null : i < 3 ? WAVES[i] : ARENA; this.beacon.visible = !!g && !s.es.length && !this.ended && !this.bossSeen; if (g) this.beacon.position.set(g.x, 2.6 + Math.sin(this.t * 2.4) * 0.25, g.z + (i < 3 ? 5 : 0)); this.beacon.rotation.y += dt * 1.6; }
    const left = this.chain.left(this.t); this.hud.count(this.ended ? 0 : this.chain.n, left, this.chain.word());
    // เลือดใกล้หมด ได้ยินเสียงหัวใจ
    const mine = s?.ps.find((p) => p.id === this.you); if (mine && mine.st === 'ok' && !this.ended && mine.hp < mine.max * 0.3 && this.t > this.beatT) { this.beatT = this.t + 0.95; sfx('heart'); }
    this.hud.going(this.auto && !this.film && !s?.es.length && !this.ended && !!me && me.h.speed > 0.5); this.coach.tick(dt, { foe: this.foe(), danger: this.t < this.risk }, !!this.film || this.auto || this.ended || this.paused || me?.st !== 'ok'); this.tags();
  }
  /** ขึ้น ลง และขยับสัตว์ขี่ตามคนขี่ */
  private steed(p: P, want: boolean, dt: number) {
    const on = want && p.st === 'ok' && !p.h.down, h = p.h, me = p.id === this.you;
    if (on && !p.m) { p.m = (me && this.mine) || new Steed(mountOf(h.wear), me && this.s.quality ? 1 : 0); if (me) this.mine = null; if (!p.m.group.parent) this.scene.add(p.m.group); const rich = this.s.quality === 2 || (me && this.s.quality === 1); p.m.group.traverse((o) => { if (!rich) o.castShadow = false; }); if (this.t > 1) p.m.show = 0; }
    const m = p.m; if (!m) return;
    if (on) { if (!h.seat) { if (this.t > 1) { m.show = 0; this.fx.sparks.burst(h.pos.x, 0.6, h.pos.z, 14, 3, '#dff2ff', 0.5, 0.6, 0.4, 0); } m.come(); } m.pos.set(h.pos.x, 0, h.pos.z); m.yaw = h.yaw; m.speed = h.speed; }
    else if (h.seat) { h.seat = null; m.leave(); this.fx.sparks.burst(h.pos.x, 0.8, h.pos.z, me ? 18 : 9, 4, '#dff2ff', 0.45, 0.6, 0.5, 0); if (me) sfx('dodge', 0.5); }
    if (on || m.show > 0) m.update(dt); else m.group.visible = false; if (on) h.seat = { y: m.seat.y, tilt: m.seat.tilt, girth: m.girth };
    if (on && m.beat) { this.near(h.pos.x, h.pos.z, 'hoof', me ? 0.8 : 0.3); if (this.s.quality) for (let i = 0; i < 3; i++) this.fx.sparks.add(h.pos.x + (Math.random() - 0.5) * 0.8, 0.1, h.pos.z + (Math.random() - 0.5) * 0.8, 0, 0.9, 0, '#cfd6ea', 0.3, 0.45); }
  }
  private camera(dt: number, me?: P) {
    const I = this.input; if (I.lookX || I.lookY) { this.yaw += I.lookX; this.pitch = Math.min(1.1, Math.max(0.1, this.pitch + I.lookY)); I.lookX = I.lookY = 0; this.free = this.t; } if (I.zoom) { this.dist = Math.min(13, Math.max(5, this.dist + I.zoom)); I.zoom = 0; }
    const boss = [...this.es.values()].find((e) => e.k === 'boss'); const bossK = boss ? 1 : 0; let near = !!boss; if (!near) for (const e of this.es.values()) if (Math.hypot(e.x - this.x, e.z - this.z) < 20) { near = true; break; } this.calm += ((near ? 0 : 1) - this.calm) * damp(near ? 2.6 : 1.1, dt);
    if (this.t - this.free > 1.6 && me) { let want: number | null = null, k = 0.9; if (boss) { const dx = boss.a.pos.x - this.x, dz = boss.a.pos.z - this.z; if (Math.hypot(dx, dz) > 3) { want = Math.atan2(-dx, -dz); k = 1.5; } } else if (me.h.speed > 1) { const z = this.z - 9; want = Math.atan2(-(pathX(Math.max(ARENA.z, z)) - this.x), 9); k = 1.1; } if (want !== null) this.yaw += wrap(want - this.yaw) * damp(k, dt); }
    const up = me?.h.lift ?? 0; v.set(this.x, 1.35 + bossK * 0.5 + up * 0.45, this.z); this.cx.lerp(v, damp(9, dt)); const d = this.dist + bossK * 2.2 + up * 1.4 + (this.cam.aspect < 1.4 ? 3 : 0), pt = Math.max(0.07, this.pitch - 0.13 * this.calm), cp = Math.cos(pt), sh = this.fx.shake * this.fx.shake * 0.35; w.set(this.cx.x + Math.sin(this.yaw) * cp * d, this.cx.y + Math.sin(pt) * d, this.cx.z + Math.cos(this.yaw) * cp * d);
    this.cam.position.set(w.x + Math.sin(this.t * 61) * sh, Math.max(0.5, w.y + Math.sin(this.t * 73) * sh), w.z + Math.cos(this.t * 67) * sh); this.cam.lookAt(this.cx.x, this.cx.y + 0.55 + 0.5 * this.calm + bossK * 0.35, this.cx.z); this.look.copy(this.cx);
    // ---- กล้องแนะนำบอส: ก้มลงมองขึ้นไปหามันชั่วครู่ ตัวละครยังอยู่ในจอและขยับได้ ----
    if (this.meet > 0 && boss) { this.meet -= dt; const k = Math.min(1, (2.1 - this.meet) * 3) * Math.min(1, this.meet * 2), e = k * k * (3 - 2 * k) * 0.5, b = boss.a.pos; this.cam.position.lerp(v.set(this.cx.x + (b.x - this.cx.x) * 0.3, 1.5, this.cx.z + (b.z - this.cx.z) * 0.3), e); this.cam.lookAt(this.cx.x + (b.x - this.cx.x) * e * 1.6, this.cx.y + 0.9 + boss.a.height * 0.35 * k, this.cx.z + (b.z - this.cx.z) * e * 1.6); }
    if (this.film) this.pan(this.film);
    this.cam.updateMatrixWorld();
  }
  /** จุดที่ฉากใช้ตัดของไกลและวางเงา ปกติคือตัวเรา ตอนฉากเปิดคือที่กล้องมอง */
  private look = new T.Vector3();
  private pan(f: Opening) {
    const t = this.filmT, tall = this.cam.aspect < 1.4 ? 1.35 : 1;
    if (!f.step) { const k = Math.min(1, t / 3.5), a = -0.34 + k * 0.5; this.look.set(ARENA.x, 1.4, ARENA.z); this.cam.position.set(ARENA.x + Math.sin(a) * 25 * tall, 3.4 + k * 2.4, ARENA.z + Math.cos(a) * 25 * tall); this.cam.lookAt(ARENA.x, 6.2, ARENA.z - 14); return; }
    const k = t - this.talkAt, a = this.r + 0.42 - k * 0.04; this.cam.position.set(this.x + Math.sin(a) * 6.6 * tall, 2.9, this.z + Math.cos(a) * 6.6 * tall); this.cam.lookAt(this.x, 1.75, this.z); }
  private tags() {
    const W = innerWidth, H = innerHeight, put = (e: HTMLElement, x: number, y: number, z: number) => { v.set(x, y, z).project(this.cam); const ok = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2; e.style.visibility = ok ? '' : 'hidden'; if (ok) e.style.transform = `translate(${((v.x + 1) / 2) * W}px,${((1 - v.y) / 2) * H}px) translate(-50%,-100%)`; };
    for (const p of this.ps.values()) put(p.tag, p.h.pos.x, p.h.down ? 1.5 : 2.05 + p.h.lift * 0.72, p.h.pos.z); for (const e of this.es.values()) if (e.k !== 'boss') put(e.tag, e.a.pos.x, e.a.height + 0.35, e.a.pos.z);
  }
  dispose() { this.dead = true; void this.wake?.release().catch(() => {}); this.park.forEach((a) => a.dispose()); this.input.dispose(); this.hud.root.remove(); this.stage.setGate(NaN); this.scene.remove(this.stage.group); this.ps.forEach((p) => { p.form.dispose(); p.m?.dispose(); p.h.dispose(); }); this.mine?.dispose(); this.orbs.dispose(); this.warm.dispose(); this.es.forEach((e) => e.a.dispose()); this.dying.forEach((a) => a.dispose()); this.spare.forEach((a) => a.dispose()); this.fx.dispose(); }
}
export const castSound = (c: ClassId, k: ActKey): Sfx => k === 'dodge' ? 'dodge' : k === 's3' ? ({ sword: 'swords', bow: 'star', fan: 'lotus', qin: 'still', spear: 'lance', brush: 'loong' } as const)[c] : k === 's2' ? ({ sword: 'guard', bow: 'rain', fan: 'whirl', qin: 'harp', spear: 'sweep', brush: 'inktiger' } as const)[c] : c === 'qin' ? (k === 's1' ? 'chord' : 'pluck') : c === 'spear' ? (k === 's1' ? 'pierce' : 'thrust') : c === 'brush' ? (k === 's1' ? 'splash' : 'stroke') : c === 'sword' ? 'slash' : c === 'bow' ? 'arrow' : 'gust';
const ready = new Map<ClassId, Awaited<ReturnType<typeof loadHero>>>();
export async function loadAll(step: () => void) { await Promise.all(CLASS_IDS.map(async (c) => { ready.set(c, await loadHero(c)); step(); })); }
export const asset = (c: ClassId) => ready.get(c)!;
/** ปั้นอสูรไว้ล่วงหน้าในห้องรอ */
export function warmBeasts(q: Quality, no: number, wear: number) { if (STAGES[no - 1].waves.length) { warmSteeds([mountOf(wear)], q ? 1 : 0); warmSteeds([0, 1, 2, 3], 0); } for (const [k, c] of [...helpers(no), ...STAGES[no - 1].foes.map((f) => ['boss', f] as const)]) beast(k, q ? 1 : 0, c).dispose(); }
/** ลูกน้องที่ด่านนี้ใช้ และเป็นของบอสตัวไหน */
function helpers(no: number): (readonly [EnemyKind, Foe])[] { const { foes, waves } = STAGES[no - 1]; return foes.flatMap((f) => (waves.length ? ([...(['leaf', 'lantern', 'wolf'] as const), ...(f === 5 ? (['pearl'] as const) : [])]) : (['lantern'] as const)).map((k) => [k, f] as const)); }
/** เก็บไว้ทีละฉาก มือถือหน่วยความจำน้อยจะได้ไม่ล้น */
let valley: Valley | null = null, vk = '';
export function getValley(r: T.WebGLRenderer, q: Quality, no: number) { const k = `${q}|${no}`; if (!valley || vk !== k) { valley?.dispose(); valley = no === 8 ? buildDesert(r, q) : no === 7 ? buildBamboo(r, q) : no === 6 ? buildReef(r, q) : no === 5 ? buildLava(r, q) : no === 4 ? buildPeak(r, q) : no === 2 ? buildLake(r, q) : buildValley(r, q, no === 3); vk = k; } return valley; }
