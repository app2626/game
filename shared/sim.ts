import { ALL_ORBS, HEAD_START, ORB, ORBS, REMOUNT, RIDE, RIDE_END, RIDE_FEAR, trailX } from './mount';
import {
  ATK_CD, AIMED, BIND, BOSS, BOSS_SLOW, BREAK, CLASSES, CRACK, CRACK_TIME, CRIT, CRIT_MUL, DASH_DIST, DODGE_CD, DODGE_DIST, DODGE_IFRAME, DRAGON, FORM, FOX, GOLEM, GRACE, HORDE_MAX, INK, LEAP, MOBS, POOL, REGEN, REGEN_WAIT, REVIVE_HP,
  REVIVE_RANGE, REVIVE_TIME, RUN_LIMIT, SHADE, SHIELD, SHIELD_TIME, SPEED, STAGES, STILL, SUNBIRD, SWEEP, TIERS, TORTOISE, hurtScale, mobScale, partyScale, sealCount, sunNeed, waveSize,
  type ActKey, type ClassId, type EnemyKind, type Foe, type SkillKey,
} from './data';
import { PLAIN, SKY, modOf, type Mod } from './mods';
import { kitOf, type Kit } from './gear';
import { NEW_SAVE, statsOf, type Grow } from './progress';
import type { RaceInfo } from './race';
import type { DuelInfo } from './duel';
import { ARENA, WAVES, bossDoor, clampWalk, pathX, spawnPoint } from './world';

/** รูปทรงพื้นที่เตือน/พื้นที่โดน */
export type Shape =
  | { s: 'circle'; x: number; z: number; r: number }
  | { s: 'ring'; x: number; z: number; r0: number; r: number }
  | { s: 'fan'; x: number; z: number; r: number; rot: number; half: number }
  | { s: 'line'; x: number; z: number; rot: number; len: number; w: number };

/** เหตุการณ์ที่ส่งไปแสดงผล */
export type Ev =
  | { e: 'warn'; id: number; shape: Shape; dur: number; move: string }
  | { e: 'boom'; shape: Shape; move: string }
  /** บ่อลาวาที่ค้างบนลาน */
  | { e: 'pool'; x: number; z: number; r: number; dur: number }
  | { e: 'cast'; p: number; k: ActKey; r: number; x: number; z: number; n: number }
  | { e: 'hit'; id: number; v: number; crit: boolean; p: number }
  | { e: 'hurt'; p: number; v: number }
  | { e: 'heal'; p: number; v: number }
  /** เกราะรับแทนไปเท่าไร */
  | { e: 'block'; p: number; v: number }
  /** ศัตรูถูกมัดหรือถูกหยุดนานกี่วินาที */
  | { e: 'bind'; id: number; dur: number }
  /** เกราะศัตรูแตกจากทวน รับดาเมจเพิ่มนานกี่วินาที */
  | { e: 'crack'; id: number; dur: number }
  /** เสือหมึกของผู้เล่น p กระโจนไปลงที่ x z */
  | { e: 'ink'; p: number; x: number; z: number }
  | { e: 'dodge'; p: number }
  | { e: 'kill'; id: number; k: EnemyKind }
  /** เต่าทมิฬหดเข้ากระดอง (dur = เวลาที่มี) หรือโผล่ออกมา (dur = เวลาที่มึน) */
  | { e: 'shell'; on: boolean; dur: number }
  /** จอมดาบเงากางวงผนึก ต้องมีคนยืนครบทุกวงภายใน dur วินาที */
  | { e: 'seal'; at: [number, number][]; r: number; dur: number }
  /** หมดเวลาวงผนึก: ยืนครบกี่วงจากทั้งหมด */
  | { e: 'sealed'; ok: number; n: number }
  /** วิหคตะวันปักเสาหินให้หลบแสง at คือตำแหน่งเสา เงาทอดออกจากกลางลาน */
  | { e: 'stones'; at: [number, number][]; dur: number }
  /** ตะวันร่วงลงวงเดียว ต้องมีคนช่วยรับอย่างน้อย n คน */
  | { e: 'sun'; x: number; z: number; r: number; dur: number; n: number }
  /** ตะวันตกถึงพื้น: มีคนรับกี่คน */
  | { e: 'sunk'; ok: number; n: number }
  | { e: 'down' | 'gone' | 'back'; p: number; /** ใครทำให้ล้ม มีเฉพาะโหมดประลอง */ by?: number }
  /** โหมดประลอง ดู duel.ts: เริ่มยก และจบยก (-1 = เสมอ) ในโหมดนี้ hit bind crack ใช้เลขผู้เล่นเป็นเป้า */
  | { e: 'round'; n: number }
  | { e: 'point'; side: 0 | 1 | -1 }
  | { e: 'up'; p: number; /** คนที่ช่วยชุบจนลุก */ by?: number[] }
  | { e: 'wave'; n: number }
  | { e: 'clear'; n: number }
  | { e: 'boss' }
  /** ล้มบอสตัวแรกแล้ว ตัวถัดไปกำลังมา */
  | { e: 'next' }
  | { e: 'phase'; n: number }
  /** โหมดแข่งควบ ดู race.ts: เร่ง สะดุด ขึ้นรอบใหม่ เข้าเส้นชัย */
  | { e: 'dash' | 'trip'; p: number }
  | { e: 'lap' | 'home'; p: number; n: number }
  | { e: 'end'; win: boolean };

export interface SnapPlayer {
  id: number; cls: ClassId; x: number; z: number; r: number; hp: number; max: number;
  st: 'ok' | 'down' | 'gone'; mv: 0 | 1; /** อยู่บนหลังสัตว์ขี่ */ ride: 0 | 1; fix: number; rev: number; helping: 0 | 1; auto: 0 | 1;
  guard: 0 | 1; pow: 0 | 1; /** เกราะที่เหลือ */ sh: number; cd: Record<Exclude<ActKey, 'atk' | 'form'>, number>;
  /** ปราณ 0–100 ระหว่างอยู่ในร่างเซียนคือเวลาที่เหลือ */ qi: number; form: 0 | 1;
}
export interface SnapEnemy { id: number; k: EnemyKind; x: number; z: number; r: number; hp: number; max: number; mv: 0 | 1 }
export interface Snap { t: number; left: number; wave: number; gate: number; phase: number; /** บอสตัวที่กำลังสู้หรือกำลังจะเจอ */ foe: Foe; /** ดวงปราณที่ยังไม่มีใครเก็บ เป็นบิต */ orb: number; ps: SnapPlayer[]; es: SnapEnemy[]; /** มีเฉพาะโหมดแข่งควบ */ race?: RaceInfo; /** มีเฉพาะโหมดประลอง */ duel?: DuelInfo }

interface Player {
  id: number; cls: ClassId; x: number; z: number; r: number; hp: number; max: number; atk: number;
  st: 'ok' | 'down' | 'gone'; ready: Record<ActKey, number>; safeUntil: number; guardUntil: number; powUntil: number;
  shield: number; shieldUntil: number; shieldBy: Player | null;
  auto: boolean; lastMove: number; moving: number; budget: number; fix: number; helping: boolean; rev: number;
  selfUsed: boolean; downAt: number; combo: number; hurtAt: number; dealt: number; healed: number; /** เลือดที่ดูดมา รอคืนเป็นก้อน */ sip: number;
  qi: number; qiAt: number; formUntil: number; /** ลาวาลวกครั้งถัดไปได้เมื่อไร */ burnAt: number; ride: boolean; /** ใช้ทักษะหรือโดนตีล่าสุด */ fought: number; /** ลงจากสัตว์ล่าสุด */ offAt: number; /** โบนัสครบชุดอุปกรณ์ */ set: Readonly<Kit>;
}
interface Enemy {
  id: number; k: EnemyKind; x: number; z: number; r: number; hp: number; max: number; dmg: number;
  busyUntil: number; target: number; retarget: number; mv: boolean; lastMove: string; slowUntil: number; /** เกราะแตกถึงเมื่อไร */ crackUntil: number;
}
interface Pending { at: number; run: () => void; owner?: number }

const TAU = Math.PI * 2;
const wrap = (a: number) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const r2 = (v: number) => Math.round(v * 100) / 100;

export function inside(s: Shape, x: number, z: number, pad = 0): boolean {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
  switch (s.s) {
    case 'circle': return d <= s.r + pad;
    case 'ring': return d >= s.r0 - pad && d <= s.r + pad;
    case 'fan': return d <= s.r + pad && (d < pad + 0.5 || Math.abs(wrap(Math.atan2(dx, dz) - s.rot)) <= s.half + Math.asin(Math.min(1, pad / Math.max(d, 0.01))));
    case 'line': {
      const fx = Math.sin(s.rot), fz = Math.cos(s.rot), a = dx * fx + dz * fz, b = Math.abs(dx * fz - dz * fx);
      return a >= -pad && a <= s.len + pad && b <= s.w / 2 + pad;
    }
  }
}

/** การต่อสู้หนึ่งรอบ ไม่รู้จักเครือข่ายหรือภาพ มุม r = 0 คือหันไปทาง +z */
export class Sim {
  t = 0;
  result: null | 'win' | 'lose' = null;
  private ps: Player[];
  private es: Enemy[] = [];
  private evs: Ev[] = [];
  private queue: Pending[] = [];
  /** เสือหมึก คนละไม่เกินหนึ่งตัว */ private beasts: { p: Player; x: number; z: number; until: number; at: number }[] = [];
  private wave = 0; // จำนวนระลอกที่เริ่มแล้ว
  private cleared = 0;
  private bossOn = false;
  private phase = 1;
  private nextSummon = Infinity;
  private nextId = 100;
  private seed: number;
  readonly size: number;
  private tier: { boss: number; mob: number };
  private foeAt = 0;
  /** 1 = หุบเขา 2 = ทะเลสาบ 3 = ศึกสองอสูร */
  readonly stage: number;
  private mod: Readonly<Mod>;
  private orb = 0;
  private skyAt = Infinity;
  private sipAt = 0;

  constructor(o: { players: { id: number; cls: ClassId; grow?: Grow }[]; tier: number; stage?: number; /** กติกาพิเศษ ดู mods.ts */ mod?: number; seed: number }) {
    this.mod = modOf(o.mod ?? 0) ?? PLAIN;
    this.seed = o.seed >>> 0;
    this.size = o.players.length;
    this.tier = TIERS[o.tier - 1] ?? TIERS[0];
    this.stage = STAGES[(o.stage ?? 1) - 1] ? o.stage ?? 1 : 1;
    const direct = !this.def.waves.length; if (direct) this.wave = this.cleared = WAVES.length; else this.orb = ALL_ORBS;
    this.ps = o.players.map((p, i) => {
      const c = statsOf(p.cls, p.grow ?? NEW_SAVE), [x, z] = direct ? bossDoor(i) : spawnPoint(i);
      return {
        id: p.id, cls: p.cls, x, z, r: Math.PI, hp: c.hp, max: c.hp, atk: c.atk, st: 'ok',
        ready: { atk: 0, s1: 0, s2: 0, s3: 0, dodge: 0, form: 0 }, safeUntil: 0, guardUntil: 0, powUntil: 0, shield: 0, shieldUntil: 0, shieldBy: null,
        auto: false, lastMove: -9, moving: -9, budget: SPEED, fix: 0, helping: false, rev: 0, selfUsed: false, downAt: 0,
        combo: 0, hurtAt: -9, dealt: 0, healed: 0, sip: 0, qi: 0, qiAt: -9, formUntil: 0, burnAt: 0, ride: !direct, fought: -9, offAt: -9, set: kitOf(p.grow?.gear ?? ''),
      };
    });
  }

  private get def() { return STAGES[this.stage - 1]; }
  private get foe(): Foe { return this.def.foes[this.foeAt]; }
  private rnd() { // mulberry32
    let a = (this.seed = (this.seed + 0x6d2b79f5) | 0);
    a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  private get = (id: number) => this.ps.find((p) => p.id === id);
  private alive = () => this.ps.filter((p) => p.st === 'ok');
  private later(dt: number, run: () => void, owner?: number) { this.queue.push({ at: this.t + dt, run, owner }); }

  // ---------- คำสั่งจากผู้เล่น ----------
  move(id: number, x: number, z: number, r: number) {
    const p = this.get(id);
    if (!p || p.st !== 'ok' || this.result) return;
    if (Number.isFinite(r)) p.r = wrap(r);
    let [tx, tz] = this.bound(...clampWalk(x, z), p);
    let bad = Math.hypot(tx - x, tz - z) > 0.05 || !Number.isFinite(x + z);
    const d = Math.hypot(tx - p.x, tz - p.z);
    if (d > p.budget + 0.01) {
      const k = p.budget / d;
      tx = p.x + (tx - p.x) * k; tz = p.z + (tz - p.z) * k; bad = true;
    }
    if (d > 0.01) { p.moving = this.t; p.lastMove = this.t; }
    p.budget = Math.max(0, p.budget - d);
    p.x = tx; p.z = tz;
    if (bad) p.fix++;
  }

  act(id: number, k: ActKey, r: number) {
    const p = this.get(id);
    if (!p || p.st !== 'ok' || this.result) return;
    if (this.t < p.ready[k] - 0.1 || (k === 'form' && !this.full(p))) return;
    if (Number.isFinite(r)) p.r = wrap(r);
    p.helping = false; this.fight(p);
    this.perform(p, k);
  }

  revive(id: number, on: boolean) { const p = this.get(id); if (p && p.st === 'ok') p.helping = on; }
  setAuto(id: number, on: boolean) { const p = this.get(id); if (p) p.auto = on; }
  /** ผู้เล่นหายไปเกินเวลา */
  leave(id: number) {
    const p = this.get(id);
    if (!p || p.st === 'gone') return;
    p.st = 'gone'; p.helping = false; this.evs.push({ e: 'gone', p: id });
  }
  /** กลับเข้ามาหลังตัวละครหายไปแล้ว เกิดข้างเพื่อนที่ยังยืนอยู่ */
  back(id: number) {
    const p = this.get(id);
    if (!p || p.st !== 'gone' || this.result) return;
    const f = this.alive()[0];
    if (f) { p.x = f.x; p.z = f.z; }
    p.st = p.hp > 0 ? 'ok' : 'down'; p.fix++; p.budget = SPEED;
    this.evs.push({ e: 'back', p: id });
  }
  stats() { return this.ps.map((p) => ({ id: p.id, dealt: Math.round(p.dealt), healed: Math.round(p.healed) })); }

  // ---------- ท่าของผู้เล่น ----------
  private aim(p: Player, range: number): Enemy | undefined {
    let best: Enemy | undefined, bs = Infinity;
    for (const e of this.es) {
      const d = Math.hypot(e.x - p.x, e.z - p.z) - this.rad(e);
      if (d > range) continue;
      const s = d + Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - p.r)) * 2 + (this.shelled(e) ? 20 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  /** บอสหดอยู่ในกระดอง ตีแทบไม่เข้าจนกว่าไข่มุกจะหมด */
  private shelled = (e: Enemy) => e.k === 'boss' && this.es.some((o) => o.k === 'pearl');
  private rad = (e: Enemy) => (e.k === 'boss' ? BOSS.radius : MOBS[e.k].radius);

  private strike(p: Player, mul: number, hit: (e: Enemy) => boolean) {
    for (const e of [...this.es]) if (hit(e)) this.damage(p, e, mul);
  }
  private damage(p: Player, e: Enemy, mul: number) {
    if (e.hp <= 0) return;
    const crit = this.rnd() < CRIT + p.set.crit;
    const v = Math.round(p.atk * this.mod.atk * mul * (this.t < p.powUntil ? 1.2 : 1) * (this.t < p.formUntil ? FORM.atk : 1) * (0.95 + this.rnd() * 0.1) * (crit ? CRIT_MUL + p.set.hard : 1) * (e.k === 'boss' ? p.set.boss : 1) * (this.shelled(e) ? TORTOISE.shell.soak : 1) * (this.t < e.crackUntil ? 1 + CRACK : 1));
    e.hp -= v; p.dealt += v; p.sip += v * this.mod.leech;
    if (this.t - p.qiAt >= FORM.gap) { p.qiAt = this.t; this.gather(p, FORM.hit); }
    this.evs.push({ e: 'hit', id: e.id, v, crit, p: p.id });
    if (e.hp <= 0) {
      this.evs.push({ e: 'kill', id: e.id, k: e.k });
      this.es = this.es.filter((o) => o !== e);
      this.queue = this.queue.filter((q) => q.owner !== e.id);
      if (e.k === 'boss') this.bossDown(); else if (e.k === 'pearl' && !this.es.some((o) => o.k === 'pearl')) this.unshell(TORTOISE.shell.stun);
    }
  }
  /** ล้มบอสตัวสุดท้ายคือชนะ ถ้ายังมีตัวต่อไป ทุกคนฟื้นเต็มหลอดแล้วพักสั้นๆ */
  private bossDown() {
    if (this.foeAt + 1 >= this.def.foes.length) return this.finish(true);
    for (const o of this.es) o.hp = 0;
    this.es = []; this.phase = 1; this.nextSummon = Infinity; this.evs.push({ e: 'next' });
    this.queue = this.queue.filter((q) => q.owner === undefined);
    this.refill();
    this.later(BREAK, () => { this.foeAt++; this.callBoss(); });
  }
  private callBoss() { this.spawn('boss', ARENA.x, ARENA.z - 7); this.evs.push({ e: 'boss' }); }
  private refill() {
    for (const p of this.ps) {
      if (p.st === 'down') this.standUp(p);
      if (p.st === 'ok') this.heal(p, p, 1);
    }
  }
  private heal(p: Player, by: Player, frac: number) {
    if (p.st !== 'ok') return;
    const v = Math.round(Math.min(p.max - p.hp, p.max * frac));
    p.hp = Math.min(p.max, p.hp + v); if (p !== by || frac < 1) by.healed += v;
    if (v < 1) return;
    this.evs.push({ e: 'heal', p: p.id, v });
  }

  // ---------- ร่างเซียน ----------
  private full = (p: Player) => p.qi >= 100 && this.t >= p.formUntil;
  /** ระหว่างแปลงร่างไม่สะสมเพิ่ม */
  private gather(p: Player, n: number) { if (p.st === 'ok' && this.t >= p.formUntil) p.qi = Math.min(100, p.qi + n * p.set.qi); }
  private ascend(p: Player) {
    p.qi = 0; p.formUntil = this.t + FORM.time;
    this.evs.push({ e: 'cast', p: p.id, k: 'form', r: r2(p.r), x: r2(p.x), z: r2(p.z), n: 0 });
    this.strike(p, FORM.burst, (o) => inside({ s: 'circle', x: p.x, z: p.z, r: FORM.r }, o.x, o.z, this.rad(o)));
  }

  private perform(p: Player, k: ActKey) {
    if (k === 'form') return this.ascend(p);
    const c = CLASSES[p.cls];
    p.ready[k] = Math.max(this.t, p.ready[k]) + (k === 'atk' ? ATK_CD : k === 'dodge' ? DODGE_CD : c.skills[k].cd * this.mod.cd * p.set.cd);
    const reach = k === 'atk' ? c.range : k === 's1' && p.cls === 'sword' ? DASH_DIST + 2 : Math.max(c.range, 12);
    const e = k === 'dodge' ? undefined : this.aim(p, reach);
    if (e) p.r = Math.atan2(e.x - p.x, e.z - p.z);
    const tx = e ? e.x : p.x + Math.sin(p.r) * Math.min(reach, 8), tz = e ? e.z : p.z + Math.cos(p.r) * Math.min(reach, 8);
    if (k === 'atk') p.combo = (p.combo + 1) % 3;
    this.evs.push({ e: 'cast', p: p.id, k, r: r2(p.r), x: r2(tx), z: r2(tz), n: p.combo });

    if (k === 'dodge') {
      p.safeUntil = this.t + DODGE_IFRAME + GRACE; p.budget += DODGE_DIST;
      if (this.isAuto(p)) this.shift(p, p.r, DODGE_DIST);
      return;
    }
    if (k === 'atk') {
      const { x, z, r } = p;
      if (p.cls === 'sword') this.later(0.15, () => this.strike(p, 1, (o) => inside({ s: 'fan', x: p.x, z: p.z, r: 3.6, rot: r, half: 1.2 }, o.x, o.z, this.rad(o))));
      else if (p.cls === 'bow') { if (e) this.later(0.12 + Math.hypot(e.x - x, e.z - z) / 40, () => this.damage(p, e, 1)); }
      else if (p.cls === 'qin') { // คลื่นเสียง: เป้าหมายโดนเต็ม ตัวข้างๆ โดนบางส่วน
        if (e) this.later(0.16 + Math.hypot(e.x - x, e.z - z) / 34, () => { this.damage(p, e, 1); this.strike(p, 0.4, (o) => o !== e && inside({ s: 'circle', x: e.x, z: e.z, r: 2.6 }, o.x, o.z, this.rad(o))); });
      } else if (p.cls === 'spear') this.later(0.14, () => this.strike(p, 1, (o) => inside({ s: 'line', x: p.x, z: p.z, rot: r, len: c.range, w: 1.7 }, o.x, o.z, this.rad(o))));
      else if (p.cls === 'brush') { // ตวัดหมึก: ขีดที่สามของทุกชุดระเบิดเป็นวง
        if (e) { const wide = p.combo === 2; this.later(0.14 + Math.hypot(e.x - x, e.z - z) / 36, () => { this.damage(p, e, 1); if (wide) this.strike(p, 0.8, (o) => o !== e && inside({ s: 'circle', x: e.x, z: e.z, r: 2.6 }, o.x, o.z, this.rad(o))); }); }
      }
      else this.later(0.2, () => this.strike(p, 1, (o) => inside({ s: 'line', x, z, rot: r, len: 9, w: 2 }, o.x, o.z, this.rad(o))));
      return;
    }
    this.skill(p, `${p.cls}.${k}` as `${ClassId}.${SkillKey}`, e, tx, tz);
  }

  private skill(p: Player, id: `${ClassId}.${SkillKey}`, e: Enemy | undefined, tx: number, tz: number) {
    const { x, z, r } = p;
    const area = (rad: number) => (o: Enemy) => inside({ s: 'circle', x: tx, z: tz, r: rad }, o.x, o.z, this.rad(o));
    switch (id) {
      case 'sword.s1': {
        const dist = e ? Math.max(0, Math.min(DASH_DIST, Math.hypot(e.x - x, e.z - z) - this.rad(e) - 1)) : DASH_DIST;
        p.budget += DASH_DIST;
        if (this.isAuto(p)) this.shift(p, r, dist);
        this.later(0.22, () => this.strike(p, 2.5, (o) => inside({ s: 'line', x, z, rot: r, len: DASH_DIST + 2, w: 3 }, o.x, o.z, this.rad(o))));
        break;
      }
      case 'sword.s2': for (const a of this.alive()) a.guardUntil = this.t + 4; break;
      case 'sword.s3': for (let i = 0; i < 8; i++) this.later(0.5 + i * 0.15, () => this.strike(p, 1, area(6))); break;
      case 'bow.s1': if (e) for (let i = 0; i < 3; i++) this.later(0.2 + i * 0.12, () => this.damage(p, e, 0.9)); break;
      case 'bow.s2': for (let i = 0; i < 6; i++) this.later(0.5 + i * 0.25, () => this.strike(p, 0.6, area(4.5))); break;
      case 'bow.s3': this.later(0.9, () => this.strike(p, 9, area(5))); break;
      case 'fan.s1': for (const a of this.alive()) if (Math.hypot(a.x - x, a.z - z) <= 10) this.heal(a, p, 0.2 * this.mod.heal * p.set.heal); break;
      case 'fan.s2':
        for (const o of this.es) if (o.k !== 'boss' && o.k !== 'pearl' && Math.hypot(o.x - tx, o.z - tz) <= 7) { o.x += (tx - o.x) * 0.75; o.z += (tz - o.z) * 0.75; }
        this.later(0.6, () => this.strike(p, 2, area(5)));
        break;
      case 'fan.s3': for (const a of this.alive()) { this.heal(a, p, Math.min(0.99, 0.5 * this.mod.heal * p.set.heal)); a.powUntil = this.t + 8; } break;
      case 'qin.s1': this.later(0.35, () => { this.strike(p, 1.8, area(4.2)); for (const o of this.es.filter(area(4.2))) this.bind(o, BIND, false); }); break;
      case 'qin.s2': for (const a of this.alive()) { a.shield = Math.round(a.max * SHIELD * p.set.heal); a.shieldUntil = this.t + SHIELD_TIME; a.shieldBy = p; } break;
      case 'qin.s3': this.later(0.8, () => { this.strike(p, 5, area(8)); for (const o of this.es.filter(area(8))) this.bind(o, STILL, true); }); break;
      case 'spear.s1': this.later(0.24, () => { const hit = (o: Enemy) => inside({ s: 'line', x, z, rot: r, len: 8, w: 2.4 }, o.x, o.z, this.rad(o)); this.strike(p, 2.2, hit); this.crack(hit); }); break;
      case 'spear.s2': for (const at of [0.22, 0.5]) this.later(at, () => { const near = (o: Enemy) => inside({ s: 'circle', x: p.x, z: p.z, r: SWEEP.r }, o.x, o.z, this.rad(o)); this.strike(p, 1.2, near); if (at > 0.4) this.es.filter(near).forEach((o) => this.push(p, o)); }); break;
      case 'spear.s3': p.safeUntil = Math.max(p.safeUntil, this.t + LEAP + GRACE); this.later(0.95, () => { this.strike(p, 6.5, area(5.5)); this.crack(area(5.5)); }); break;
      case 'brush.s1': { const { r: rad, time, gap, mul } = INK.pool, hit = area(rad); for (let i = 0; i < time / gap; i++) this.later(0.4 + i * gap, () => { this.strike(p, mul, hit); this.mire(hit, gap + 0.15); }); break; }
      case 'brush.s2': this.beasts = this.beasts.filter((b) => b.p !== p); this.beasts.push({ p, x: x + Math.sin(r + 0.9) * 1.6, z: z + Math.cos(r + 0.9) * 1.6, until: this.t + INK.beast.time, at: this.t + 0.7 }); break;
      case 'brush.s3': { const { len, w, at, mul, slow } = INK.dragon, hit = (o: Enemy) => inside({ s: 'line', x, z, rot: r, len, w }, o.x, o.z, this.rad(o)); for (const s of at) this.later(s, () => { this.strike(p, mul, hit); this.mire(hit, slow); }); break; }
    }
  }

  /** หมึกเกาะเท้า เดินช้าลง */
  private mire(hit: (e: Enemy) => boolean, dur: number) { for (const o of this.es.filter(hit)) o.slowUntil = Math.max(o.slowUntil, this.t + dur); }
  /** เสือหมึกกระโจนใส่ศัตรูที่ใกล้ตัวมันที่สุด แต่ไม่ไกลจากเจ้าของเกินไป ไม่มีเป้าก็กลับมาข้างตัว */
  private hunt() {
    const B = INK.beast; this.beasts = this.beasts.filter((b) => this.t < b.until && b.p.st !== 'gone');
    for (const b of this.beasts) {
      if (this.t < b.at) continue; b.at += B.gap; const { p } = b; let e: Enemy | undefined, d = Infinity;
      for (const o of this.es) { const q = Math.hypot(o.x - b.x, o.z - b.z); if (q < d && !this.shelled(o) && Math.hypot(o.x - p.x, o.z - p.z) - this.rad(o) < B.leash) { d = q; e = o; } }
      if (!e && Math.hypot(b.x - p.x, b.z - p.z) < 4) continue;
      const to = e ?? p, a = Math.atan2(b.x - to.x, b.z - to.z), off = e ? this.rad(e) + 0.7 : 1.8; b.x = to.x + Math.sin(a) * off; b.z = to.z + Math.cos(a) * off; this.evs.push({ e: 'ink', p: p.id, x: r2(b.x), z: r2(b.z) });
      if (e) { const o = e; this.later(B.fly, () => { if (!this.es.includes(o)) return; this.damage(p, o, B.mul); if (o.k !== 'boss' && o.k !== 'pearl') o.busyUntil = Math.max(o.busyUntil, this.t + B.stun); }); }
    }
  }
  /** เจาะเกราะ: ดาเมจจากทุกคนแรงขึ้น โดนซ้ำแค่ต่อเวลา ไม่ซ้อน */
  private crack(hit: (e: Enemy) => boolean) { for (const o of this.es.filter(hit)) { o.crackUntil = this.t + CRACK_TIME; this.evs.push({ e: 'crack', id: o.id, dur: CRACK_TIME }); } }
  /** ผลักลูกน้องออกจากตัวแล้วชะงัก บอสกับไข่มุกไม่ขยับ */
  private push(p: Player, o: Enemy) {
    if (o.k === 'boss' || o.k === 'pearl') return; const a = Math.atan2(o.x - p.x, o.z - p.z);
    [o.x, o.z] = clampWalk(o.x + Math.sin(a) * SWEEP.push, o.z + Math.cos(a) * SWEEP.push); o.busyUntil = Math.max(o.busyUntil, this.t + SWEEP.stun);
  }
  /** มัดศัตรู: ท่าที่เตือนไปแล้วยังออกตามเดิม แต่ไม่เริ่มท่าใหม่จนกว่าจะหลุด บอสโดนแค่เดินช้า เว้นแต่เป็นไม้ตาย */
  private bind(e: Enemy, dur: number, full: boolean) {
    if (e.k === 'boss' && !full) e.slowUntil = this.t + dur; else e.busyUntil = Math.max(e.busyUntil, this.t + dur);
    this.evs.push({ e: 'bind', id: e.id, dur });
  }

  // ---------- สัตว์ขี่ ----------
  private fight(p: Player) { p.fought = this.t; if (p.ride) { p.ride = false; p.offAt = this.t; } }
  /** เพิ่งลงยังให้เดินเร็วต่อครู่หนึ่ง เครื่องผู้เล่นรู้ช้ากว่าเซิร์ฟเวอร์ จะได้ไม่โดนดึงกลับ */
  private pace = (p: Player) => (p.ride || this.t - p.offAt < 0.6 ? RIDE : SPEED);
  /** ขึ้นลงสัตว์ให้เองตามที่ยืน แล้วเก็บดวงปราณ */
  private riding() {
    if (!this.def.waves.length) return;
    for (const p of this.ps) {
      const ok = !this.cleared && p.st === 'ok' && !p.helping && p.z > RIDE_END && !this.es.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < RIDE_FEAR);
      if (p.ride && !ok) { p.ride = false; p.offAt = this.t; } else if (!p.ride && ok && this.t - p.fought > REMOUNT && this.t - p.offAt > REMOUNT && this.t - p.moving < 0.2) p.ride = true;
      if (!this.orb || p.st !== 'ok') continue;
      ORBS.forEach((o, i) => { if (this.orb & (1 << i) && Math.hypot(o.x - p.x, o.z - p.z) < ORB.r) { this.orb &= ~(1 << i); for (const q of this.alive()) this.gather(q, ORB.qi); } });
    }
  }

  // ---------- การเคลื่อนที่ ----------
  /** กันไม่ให้ข้ามม่านพลังก่อนเคลียร์ระลอก และกันไม่ให้หนีออกจากลานบอส */
  private bound(x: number, z: number, p: { x: number; z: number }): [number, number] {
    if (z < this.gate) z = this.gate;
    if (this.bossOn) {
      const d = Math.hypot(x - ARENA.x, z - ARENA.z);
      if (d > ARENA.r && Math.hypot(p.x - ARENA.x, p.z - ARENA.z) <= ARENA.r + 0.1) {
        const k = ARENA.r / d; x = ARENA.x + (x - ARENA.x) * k; z = ARENA.z + (z - ARENA.z) * k;
      }
    }
    return [x, z];
  }
  private get gate() { return this.cleared < WAVES.length ? WAVES[this.cleared].gate : -Infinity; }
  private shift(p: Player, rot: number, d: number) { [p.x, p.z] = this.bound(...clampWalk(p.x + Math.sin(rot) * d, p.z + Math.cos(rot) * d), p); }
  private isAuto = (p: Player) => p.auto && this.t - p.lastMove > 0.5;

  private lava(x: number, z: number) { return this.pools.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + 0.15); }
  /** ยืนอยู่ในบ่อลาวา: ทิศที่ออกได้เร็วและยังใกล้ศัตรู ถ้าไม่ได้อยู่ในบ่อคืน null */
  private wayOut(p: Player, e: Enemy, want: number): number | null {
    if (!this.pools.length || !this.lava(p.x, p.z)) return null;
    let best = 0, low = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU; let k = 0.4, x = p.x, z = p.z;
      for (; k < 9; k += 0.4) { x = p.x + Math.sin(a) * k; z = p.z + Math.cos(a) * k; if (!this.lava(x, z)) break; }
      if (Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA.r - 0.5) continue;
      const cost = k + 0.35 * Math.max(0, Math.hypot(e.x - x, e.z - z) - this.rad(e) - want); if (cost < low) { low = cost; best = a; }
    }
    return best;
  }
  /** เดินอ้อมบ่อลาวาแทนที่จะเดินตัดผ่าน */
  private around(p: Player, a: number) {
    if (!this.pools.length) return a;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) if (!this.lava(p.x + Math.sin(a + o) * 0.8, p.z + Math.cos(a + o) * 0.8)) return a + o;
    return a;
  }

  private autopilot(p: Player, dt: number) {
    const c = CLASSES[p.cls];
    let e: Enemy | undefined, d = Infinity;
    for (const o of this.es) { const q = Math.hypot(o.x - p.x, o.z - p.z) - this.rad(o) + (this.shelled(o) ? 99 : 0); if (q < d) { d = q; e = o; } }
    if (!e || d > 24) {
      const goal = this.cleared < WAVES.length ? WAVES[this.cleared].z : ARENA.z;
      if (p.z > goal + 1) {
        const nz = p.z - 3, a = Math.atan2((p.ride && nz < ORBS[0].z ? trailX(nz) : pathX(nz)) + ((p.id % 4) - 1.5) * 1.4 - p.x, nz - p.z);
        p.r = a; this.shift(p, a, this.pace(p) * 0.92 * dt); p.moving = this.t;
      }
      return;
    }
    const want = Math.max(1.2, c.range * 0.75), a = Math.atan2(e.x - p.x, e.z - p.z);
    const out = this.wayOut(p, e, want), post = this.post(p);
    if (post) { const q = Math.hypot(post.x - p.x, post.z - p.z); if (q > 0.6) { p.r = Math.atan2(post.x - p.x, post.z - p.z); this.shift(p, p.r, Math.min(q - 0.4, SPEED * 0.92 * dt)); p.moving = this.t; } }
    else if (out !== null) { p.r = out; this.shift(p, out, SPEED * 0.92 * dt); p.moving = this.t; }
    else if (d > want) { const to = this.around(p, a); p.r = to; this.shift(p, to, Math.min(d - want, SPEED * 0.92 * dt)); p.moving = this.t; }
    if (d > c.range) return;
    const on = (k: ActKey) => this.t >= p.ready[k];
    const hurt = this.alive().some((q) => q.hp < q.max * 0.7);
    if (this.full(p) && (e.k === 'boss' || this.es.length > 2)) return this.ascend(p);
    if (on('s3') && (p.cls !== 'fan' || hurt || e.k === 'boss')) return this.perform(p, 's3');
    if (on('s1') && (p.cls !== 'fan' || hurt)) return this.perform(p, 's1');
    if (on('s2') && (p.cls !== 'sword' || hurt) && (p.cls !== 'spear' || d < SWEEP.r)) return this.perform(p, 's2');
    if (on('atk')) this.perform(p, 'atk');
  }

  // ---------- ศัตรู ----------
  private hurt(p: Player, dmg: number) {
    if (p.st !== 'ok') return;
    if (this.t < p.safeUntil) { this.evs.push({ e: 'dodge', p: p.id }); return; }
    const v = Math.round(dmg * this.mod.hurt * p.set.hurt * hurtScale(this.size) * (this.t < p.guardUntil ? 0.7 : 1));
    const soak = this.t < p.shieldUntil ? Math.min(p.shield, v) : 0, left = v - soak;
    if (soak) { p.shield -= soak; if (p.shieldBy) p.shieldBy.healed += soak; this.evs.push({ e: 'block', p: p.id, v: soak }); }
    p.hurtAt = this.t; this.fight(p); if (!left) return;
    p.hp = Math.max(0, p.hp - left); this.gather(p, FORM.hurt);
    this.evs.push({ e: 'hurt', p: p.id, v: left });
    if (p.hp === 0) { p.formUntil = 0; p.st = 'down'; p.rev = 0; p.helping = false; p.downAt = this.t; this.evs.push({ e: 'down', p: p.id }); }
  }
  /** ส่งหลายพื้นที่ได้ในท่าเดียว คนที่ยืนซ้อนหลายพื้นที่โดนครั้งเดียว */
  private warn(e: Enemy, shape: Shape | Shape[], dur: number, dmg: number | (() => number), move: string, after?: () => void) {
    const all = Array.isArray(shape) ? shape : [shape];
    for (const s of all) this.evs.push({ e: 'warn', id: e.id, shape: s, dur, move });
    e.busyUntil = Math.max(e.busyUntil, this.t + dur + 0.5);
    this.later(dur + GRACE, () => {
      for (const s of all) this.evs.push({ e: 'boom', shape: s, move });
      const v = typeof dmg === 'number' ? dmg : dmg();
      for (const p of this.ps) if (all.some((s) => inside(s, p.x, p.z, 0.1))) this.hurt(p, v);
      after?.();
    }, e.id);
  }
  private spawn(k: EnemyKind, x: number, z: number): Enemy {
    const hp = Math.round((k === 'boss' ? { 1: BOSS, 2: FOX, 3: DRAGON, 4: GOLEM, 5: TORTOISE, 6: SHADE, 7: SUNBIRD }[this.foe].hp * this.tier.boss * partyScale(this.size) : MOBS[k].hp * this.tier.mob * mobScale(this.size) * (this.def.horde?.hp ?? 1)) * this.mod.foe);
    const e: Enemy = {
      id: this.nextId++, k, x, z, r: 0, hp, max: hp, dmg: this.tier.mob * (k === 'boss' ? 1 : this.def.horde?.dmg ?? 1), busyUntil: this.t + (k === 'boss' ? 2.6 : 0.8 + this.rnd()),
      target: -1, retarget: 0, mv: false, lastMove: '', slowUntil: 0, crackUntil: 0,
    };
    this.es.push(e);
    return e;
  }
  /** ฟ้าผ่าของกติกาพิเศษ ลงที่เท้าทุกคนเฉพาะตอนมีศัตรู ผ่าแล้วค้างต่อแม้ศัตรูตัวใดตัวหนึ่งตาย แต่หยุดเมื่อไม่เหลือศัตรู */
  private sky() {
    if (!this.mod.sky || !this.es.length) { this.skyAt = Infinity; return; }
    if (this.skyAt === Infinity) this.skyAt = this.t + this.mod.sky;
    if (this.t < this.skyAt) return;
    this.skyAt = this.t + this.mod.sky;
    const all = this.aimed().map((p): Shape => ({ s: 'circle', x: r2(p.x), z: r2(p.z), r: SKY.r }));
    for (const s of all) this.evs.push({ e: 'warn', id: 0, shape: s, dur: SKY.warn, move: 'bolts' });
    this.later(SKY.warn + GRACE, () => {
      if (!this.es.length) return;
      for (const s of all) this.evs.push({ e: 'boom', shape: s, move: 'bolts' });
      for (const p of this.ps) if (all.some((s) => inside(s, p.x, p.z, 0.1))) this.hurt(p, SKY.dmg * this.tier.mob);
    });
  }
  /** คืนเลือดที่ดูดได้วินาทีละครั้ง ตัวเลขจะได้ไม่รก */
  private sips() {
    if (!this.mod.leech || this.t < this.sipAt) return;
    this.sipAt = this.t + 1; for (const p of this.ps) { if (p.sip >= 1) this.heal(p, p, Math.min(0.99, p.sip / p.max)); p.sip = 0; }
  }
  private pickTarget(e: Enemy): Player | undefined {
    const al = this.alive();
    let t = al.find((p) => p.id === e.target);
    if (!t || this.t > e.retarget) {
      const near = [...al].sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
      t = this.rnd() < 0.65 ? near[0] : near[Math.floor(this.rnd() * near.length)];
      e.target = t?.id ?? -1; e.retarget = this.t + 5 + this.rnd() * 3;
    }
    return t;
  }

  private think(e: Enemy, dt: number) {
    e.mv = false;
    if (this.t < e.busyUntil || e.k === 'pearl') return;
    const p = this.pickTarget(e);
    if (!p) return;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), rot = Math.atan2(dx, dz);
    e.r = rot;
    const walk = (v: number, stop: number) => {
      if (d <= stop) return;
      const s = Math.min(v * (this.t < e.slowUntil ? BOSS_SLOW : 1) * dt, d - stop);
      e.x += Math.sin(rot) * s; e.z += Math.cos(rot) * s; e.mv = true;
    };
    if (e.k === 'boss') return (this.foe === 7 ? this.sunbirdThink : this.foe === 6 ? this.shadeThink : this.foe === 5 ? this.tortoiseThink : this.foe === 4 ? this.golemThink : this.foe === 3 ? this.dragonThink : this.foe === 2 ? this.foxThink : this.bossThink).call(this, e, d, rot, walk);
    const def = MOBS[e.k], dmg = def.dmg * e.dmg, rest = (s: number) => { e.busyUntil += s + this.rnd() * 0.8; };
    if (e.k === 'leaf') {
      if (d < 2.4) { this.warn(e, { s: 'fan', x: e.x, z: e.z, r: 3, rot, half: 0.9 }, 0.8, dmg, 'claw'); rest(0.9); } else walk(def.speed, 1.8);
    } else if (e.k === 'lantern') {
      if (d < 13) { this.warn(e, { s: 'circle', x: p.x, z: p.z, r: 1.7 }, 1.1, dmg, 'ember'); rest(1.6); } else walk(def.speed, 10);
    } else if (d < 9) {
      this.warn(e, { s: 'line', x: e.x, z: e.z, rot, len: 9.5, w: 2 }, 1.1, dmg, 'charge', () => {
        [e.x, e.z] = clampWalk(e.x + Math.sin(rot) * 8.5, e.z + Math.cos(rot) * 8.5);
      });
      rest(1.6);
    } else walk(def.speed, 6);
  }

  private bossThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1;
    const opts: [string, number][] = [['swipe', d < 7.5 ? 3 : 0], ['leap', d > 5 ? 2.4 : 1]];
    if (this.phase >= 2) opts.push(['breath', 2]);
    if (this.phase >= 3) opts.push(['rings', 2]);
    const bored = this.t - e.busyUntil > 2; // ไล่ไม่ทันเกิน 2 วิ เลิกเดินแล้วกระโดดใส่
    if (!bored && d > 14) return walk(BOSS.speed * 1.5, 6);
    if (!bored && d > 6) { walk(BOSS.speed, 5); if (this.rnd() < 0.95) return; }
    const pool = bored ? [['leap', 1] as [string, number]] : opts.filter(([k, w]) => w > 0 && k !== e.lastMove);
    if (!pool.length) return walk(BOSS.speed, 5); // ไกลเกินตะปบและเพิ่งกระโดดไป เดินเข้าหาก่อน
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0);
    const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0];
    e.lastMove = k;
    const { x, z } = e;
    if (k === 'swipe') this.warn(e, { s: 'fan', x, z, r: BOSS.swipe.r, rot, half: BOSS.swipe.half }, BOSS.swipe.warn, BOSS.swipe.dmg * m, 'swipe');
    else if (k === 'leap') {
      const p = this.get(e.target)!, [lx, lz] = this.inArena(p.x, p.z);
      this.warn(e, { s: 'circle', x: lx, z: lz, r: BOSS.leap.r }, BOSS.leap.warn, BOSS.leap.dmg * m, 'leap', () => { e.x = lx; e.z = lz; });
    } else if (k === 'breath') this.warn(e, { s: 'line', x, z, rot, len: BOSS.breath.len, w: BOSS.breath.w }, BOSS.breath.warn, BOSS.breath.dmg * m, 'breath');
    else {
      this.warn(e, { s: 'ring', x, z, r0: BOSS.ringOut.r0, r: BOSS.ringOut.r1 }, BOSS.ringOut.warn, BOSS.ringOut.dmg * m, 'ringOut',
        () => { this.warn(e, { s: 'circle', x, z, r: BOSS.ringIn.r }, BOSS.ringIn.warn, BOSS.ringIn.dmg * m, 'ringIn'); e.busyUntil += rest; });
      e.busyUntil += 0.5; // ยังไม่ขยับจนวงในตามมา
      return;
    }
    e.busyUntil += rest;
  }
  /** จิ้งจอก: หางกวาดรอบตัว หนามน้ำแข็งเป็นแฉก หายตัวไปโผล่ใส่ จันทร์ร่วงใส่ทุกคน และคลื่นที่เริ่มจากวงใน */
  private foxThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, { x, z } = e;
    const bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(FOX.speed * 1.4, 9);
    if (!bored && d > 9) { walk(FOX.speed, 8); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['tail', d < 6.5 ? 3 : 0], ['spikes', 2], ['blink', d > 5 ? 2.2 : 1]];
    if (this.phase >= 2) opts.push(['moon', 2]);
    if (this.phase >= 3) opts.push(['tide', 2]);
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove);
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0);
    const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0];
    e.lastMove = k;
    const hold = (after: () => void) => { e.busyUntil += 0.5; return after; }; // ยังไม่ขยับจนท่าต่อเนื่องตามมา
    if (k === 'tail') this.warn(e, { s: 'fan', x, z, r: FOX.tail.r, rot, half: FOX.tail.half }, FOX.tail.warn, FOX.tail.dmg * m, 'tail');
    else if (k === 'spikes') {
      const { n, gap, len, w } = FOX.spikes;
      this.warn(e, Array.from({ length: n }, (_, i): Shape => ({ s: 'line', x, z, rot: wrap(rot + (i - (n - 1) / 2) * gap), len, w })), FOX.spikes.warn, FOX.spikes.dmg * m, 'spikes');
    } else if (k === 'blink') return this.blink(e, this.get(e.target)!, this.phase >= 2 ? 1 : 0, rest);
    else if (k === 'moon') this.warn(e, this.aimed().map((p): Shape => ({ s: 'circle', x: p.x, z: p.z, r: FOX.moon.r })), FOX.moon.warn, FOX.moon.dmg * m, 'moon');
    else {
      this.warn(e, { s: 'circle', x, z, r: FOX.tideIn.r }, FOX.tideIn.warn, FOX.tideIn.dmg * m, 'tideIn', hold(() => {
        this.warn(e, { s: 'ring', x, z, r0: FOX.tideOut.r0, r: FOX.tideOut.r1 }, FOX.tideOut.warn, FOX.tideOut.dmg * m, 'tideOut'); e.busyUntil += rest;
      }));
      return;
    }
    e.busyUntil += rest;
  }
  private blink(e: Enemy, p: Player, more: number, rest: number) {
    const [x, z] = this.inArena(p.x, p.z);
    this.warn(e, { s: 'circle', x, z, r: FOX.blink.r }, FOX.blink.warn, FOX.blink.dmg * this.tier.mob, 'blink', () => {
      e.x = x; e.z = z;
      // ขั้น 2 ขึ้นไปหายตัวซ้ำใส่คนอื่นอีกครั้ง ถ้าเหลือคนเดียวก็คนเดิม
      const al = this.alive(), rest2 = al.filter((o) => o !== p), next = rest2[Math.floor(this.rnd() * rest2.length)] ?? al[0];
      if (more && next) this.blink(e, next, more - 1, rest); else e.busyUntil += rest;
    });
    if (more) e.busyUntil += 0.5;
  }
  /** มังกร: กวาดหน้าหลัง สายฟ้าไล่ตาม พุ่งผ่าลาน ลมเป็นช่องแล้วสลับ และพายุที่ปลอดภัยเฉพาะในตา */
  private dragonThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, { x, z } = e, bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(DRAGON.speed * 1.4, 9);
    if (!bored && d > 9) { walk(DRAGON.speed, 8); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['lash', d < 9 ? 3 : 0], ['bolts', 2], ['dive', d > 5 ? 2.2 : 1.2]];
    if (this.phase >= 2) opts.push(['gale', 2.2]);
    if (this.phase >= 3) opts.push(['storm', 2]);
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove);
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0);
    const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0];
    e.lastMove = k;
    if (k === 'lash') {
      const { r, half, warn, dmg } = DRAGON.lash;
      this.warn(e, [0, Math.PI].map((a): Shape => ({ s: 'fan', x, z, r, rot: wrap(rot + a), half })), warn, dmg * m, 'lash');
    } else if (k === 'bolts') {
      const { n, gap, warn, dmg, r } = DRAGON.bolts, strike = () => this.warn(e, this.aimed().map((p): Shape => ({ s: 'circle', x: r2(p.x), z: r2(p.z), r })), warn, dmg * m, 'bolts');
      strike(); for (let i = 1; i < n; i++) this.later(i * gap, strike, e.id);
      e.busyUntil = this.t + (n - 1) * gap + warn + 0.5;
    } else if (k === 'dive') return this.dive(e, this.get(e.target)!, this.phase >= 2 ? 1 : 0, rest);
    else if (k === 'gale') {
      const { w, pitch, warn, again, dmg } = DRAGON.gale, a = this.rnd() * TAU;
      const lanes = (off: number) => Array.from({ length: 6 }, (_, i) => (i - 3) * pitch + off).filter((o) => Math.abs(o) < ARENA.r - 1).map((o): Shape => {
        const h = Math.sqrt(ARENA.r ** 2 - o * o);
        return { s: 'line', x: r2(ARENA.x + Math.cos(a) * o - Math.sin(a) * h), z: r2(ARENA.z - Math.sin(a) * o - Math.cos(a) * h), rot: a, len: r2(h * 2), w };
      });
      this.warn(e, lanes(0), warn, dmg * m, 'gale', () => { this.warn(e, lanes(pitch / 2), again, dmg * m, 'gale'); e.busyUntil += rest; });
      e.busyUntil += 0.5;
      return;
    } else {
      const al = this.alive(), mid = (g: (p: Player) => number) => al.reduce((s, p) => s + g(p), 0) / al.length;
      return this.storm(e, mid((p) => p.x), mid((p) => p.z), DRAGON.storm.n, rest);
    }
    e.busyUntil += rest;
  }
  /** พุ่งผ่าลานเป็นเส้นตรงผ่านเป้าหมาย ไปหยุดอีกฝั่ง */
  private dive(e: Enemy, p: Player, more: number, rest: number) {
    const { warn, dmg, w } = DRAGON.dive, [px, pz] = this.inArena(p.x, p.z), a = Math.atan2(px - e.x, pz - e.z), sx = Math.sin(a), sz = Math.cos(a);
    const ox = px - ARENA.x, oz = pz - ARENA.z, along = ox * sx + oz * sz, h = Math.sqrt(Math.max(1, ARENA.r ** 2 - (ox * ox + oz * oz - along * along)));
    const x = r2(px - sx * (along + h)), z = r2(pz - sz * (along + h));
    this.warn(e, { s: 'line', x, z, rot: a, len: r2(h * 2), w }, warn, dmg * this.tier.mob, 'dive', () => {
      [e.x, e.z] = this.inArena(x + sx * h * 2, z + sz * h * 2); e.r = a;
      const rest2 = this.alive().filter((o) => o !== p), next = rest2[Math.floor(this.rnd() * rest2.length)] ?? this.alive()[0];
      if (more && next) this.dive(e, next, more - 1, rest); else e.busyUntil += rest;
    });
    if (more) e.busyUntil += 0.5;
  }
  /** ตาพายุย้ายไปใกล้ๆ จุดเดิมทุกครั้ง วิ่งตามทัน */
  private storm(e: Enemy, x0: number, z0: number, left: number, rest: number) {
    const { warn, again, dmg, eye, n } = DRAGON.storm, a = this.rnd() * TAU, far = left === n ? 4 : 7;
    let x = x0 + Math.sin(a) * far, z = z0 + Math.cos(a) * far; const c = Math.hypot(x - ARENA.x, z - ARENA.z);
    if (c > 11) { x = ARENA.x + (x - ARENA.x) * 11 / c; z = ARENA.z + (z - ARENA.z) * 11 / c; }
    x = r2(x); z = r2(z);
    this.warn(e, { s: 'ring', x, z, r0: eye, r: r2(Math.hypot(x - ARENA.x, z - ARENA.z) + ARENA.r + 0.5) }, left === n ? warn : again, dmg * this.tier.mob, 'storm', () => {
      if (left > 1) this.storm(e, x, z, left - 1, rest); else e.busyUntil += rest;
    });
    if (left > 1) e.busyUntil += 0.5;
  }
  /** ขุนพลศิลา: ทุบข้างหน้า อุกกาบาตที่ทิ้งบ่อลาวา รอยแยกวิ่งใส่ทุกคน และคลื่นลาวาไล่จากวงในออกไป */
  private golemThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, { x, z } = e, bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(GOLEM.speed * 1.5, 8);
    if (!bored && d > 7) { walk(GOLEM.speed, 6); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['slam', d < 9 ? 3 : 0], ['meteor', 2.2]];
    if (this.phase >= 2) opts.push(['rift', 2.2]);
    if (this.phase >= 3) opts.push(['surge', 2.2]);
    // เพิ่งใช้อุกกาบาตไปและทุบไม่ถึง: เดินเข้าหาก่อน
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove); if (!pool.length) { if (bored) e.lastMove = ''; return walk(GOLEM.speed * 1.5, 6); }
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0);
    const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0];
    e.lastMove = k;
    if (k === 'slam') { const { ahead, r, warn, dmg } = GOLEM.slam; this.warn(e, { s: 'circle', x: r2(x + Math.sin(rot) * ahead), z: r2(z + Math.cos(rot) * ahead), r }, warn, dmg * m, 'slam'); }
    else if (k === 'meteor') {
      const { r, more, warn, dmg } = GOLEM.meteor, at = this.aimed().map((p) => [p.x, p.z]);
      for (let i = 0; i < more; i++) { const a = this.rnd() * TAU, q = Math.sqrt(this.rnd()) * (ARENA.r - 3); at.push([ARENA.x + Math.sin(a) * q, ARENA.z + Math.cos(a) * q]); }
      const all = at.map(([x, z]): Shape => ({ s: 'circle', x: r2(x), z: r2(z), r }));
      this.warn(e, all, warn, dmg * m, 'meteor', () => { for (const s of all) this.spill(s.x, s.z); });
    } else if (k === 'rift') {
      const { n, gap, warn, dmg, len, w } = GOLEM.rift, crack = () => this.warn(e, this.aimed().map((p): Shape => ({ s: 'line', x, z, rot: r2(Math.atan2(p.x - x, p.z - z)), len, w })), warn, dmg * m, 'rift');
      crack(); for (let i = 1; i < n; i++) this.later(i * gap, crack, e.id);
      e.busyUntil = this.t + (n - 1) * gap + warn + 0.5;
    } else {
      const { r, warn, again, dmg } = GOLEM.surge, far = r2(Math.hypot(x - ARENA.x, z - ARENA.z) + ARENA.r + 0.5);
      this.warn(e, { s: 'circle', x, z, r: r[0] }, warn, dmg * m, 'surge', () => {
        this.warn(e, { s: 'ring', x, z, r0: r[0], r: r[1] }, again, dmg * m, 'surge', () => { this.warn(e, { s: 'ring', x, z, r0: r[1], r: far }, again, dmg * m, 'surge'); e.busyUntil += rest; }); e.busyUntil += 0.5;
      });
      e.busyUntil += 0.5;
      return;
    }
    e.busyUntil += rest;
  }
  /** เต่าทมิฬ: กระทืบ ลำน้ำกวาดรอบ คลื่นท่วมลานที่เหลือช่องให้ยืน และหดเข้ากระดองทุกครั้งที่เปลี่ยนช่วง */
  private tortoiseThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    if (this.shelled(e)) return; if (this.shellDue) return this.enshell(e);
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, { x, z } = e, bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(TORTOISE.speed * 1.6, 8);
    if (!bored && d > 7) { walk(TORTOISE.speed, 6); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['stomp', d < 8 ? 3 : 0], ['jet', 2.2]]; if (this.phase >= 2) opts.push(['tide', 2]);
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove); if (!pool.length) { if (bored) e.lastMove = ''; return walk(TORTOISE.speed * 1.5, 6); }
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0); const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0]; e.lastMove = k;
    if (k === 'stomp') this.warn(e, { s: 'circle', x: r2(x), z: r2(z), r: TORTOISE.stomp.r }, TORTOISE.stomp.warn, TORTOISE.stomp.dmg * m, 'stomp');
    else if (k === 'jet') {
      const { n, gap, step, warn, dmg, len, w } = TORTOISE.jet, dir = this.rnd() < 0.5 ? 1 : -1, back = this.phase === 3;
      const spit = (i: number) => { const a = r2(wrap(rot + dir * step * (i - 1.5))); e.r = a; this.warn(e, (back ? [a, r2(wrap(a + Math.PI))] : [a]).map((q): Shape => ({ s: 'line', x: r2(x), z: r2(z), rot: q, len, w })), warn, dmg * m, 'jet'); };
      spit(0); for (let i = 1; i < n; i++) this.later(i * gap, () => spit(i), e.id);
      e.busyUntil = this.t + (n - 1) * gap + warn + 0.5;
    } else {
      const { warn, again, dmg } = TORTOISE.tide, a = r2(this.rnd() * TAU);
      this.warn(e, this.flood(a), warn, dmg * m, 'tide', () => { this.warn(e, this.flood(r2(wrap(a + Math.PI / 2))), again, dmg * m, 'tide'); e.busyUntil += rest; }); e.busyUntil += 0.5; return;
    }
    e.busyUntil += rest;
  }
  /** น้ำท่วมลานตามทิศ rot เหลือช่องเดียวใกล้ๆ ที่ทีมยืนอยู่ จะได้วิ่งถึงทันทุกคน */
  private flood(rot: number): Shape[] {
    const cx = Math.cos(rot), cz = -Math.sin(rot), al = this.alive(), R = ARENA.r + 1, half = TORTOISE.tide.gap / 2;
    const mid = al.reduce((s, p) => s + (p.x - ARENA.x) * cx + (p.z - ARENA.z) * cz, 0) / Math.max(1, al.length), o = Math.max(half - 14, Math.min(14 - half, mid + (this.rnd() * 2 - 1) * 6));
    return [[-R, o - half], [o + half, R]].map(([a, b]): Shape => { const c = (a + b) / 2; return { s: 'line', x: r2(ARENA.x + cx * c - Math.sin(rot) * R), z: r2(ARENA.z + cz * c - Math.cos(rot) * R), rot, len: R * 2, w: r2(b - a) }; });
  }
  /** จอมดาบเงา: ฟันกว้าง ดาบกากบาท แถวดาบเดินข้ามลาน และวงผนึกที่ต้องแบ่งกันยืน เปลี่ยนช่วงเมื่อไรกางผนึกก่อนเสมอ */
  private shadeThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    if (this.sealDue) return this.enseal(e);
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, { x, z } = e, bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(SHADE.speed * 1.5, 8);
    if (!bored && d > 8) { walk(SHADE.speed, 7); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['cleave', d < 9 ? 3 : 0], ['cross', 2.2]]; if (this.phase >= 2) opts.push(['seal', 1.6]); if (this.phase >= 3) opts.push(['march', 2.4]);
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove); if (!pool.length) { if (bored) e.lastMove = ''; return walk(SHADE.speed * 1.5, 7); }
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0); const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0]; e.lastMove = k;
    if (k === 'seal') return this.enseal(e);
    if (k === 'cleave') {
      const { warn, again, dmg, r, half } = SHADE.cleave, fan = (a: number): Shape => ({ s: 'fan', x: r2(x), z: r2(z), r, rot: r2(wrap(a)), half });
      if (this.phase < 2) this.warn(e, fan(rot), warn, dmg * m, 'cleave');
      else { this.warn(e, fan(rot), warn, dmg * m, 'cleave', () => { e.r = wrap(rot + Math.PI); this.warn(e, fan(rot + Math.PI), again, dmg * m, 'cleave'); e.busyUntil += rest; }); e.busyUntil += 0.5; return; }
    } else if (k === 'cross') {
      const { warn, dmg, len, w, share } = SHADE.cross, at = this.aimed(Math.min(AIMED, Math.ceil(this.alive().length * share))).map((p) => [p.x, p.z]);
      while (at.length < 2) { const a = this.rnd() * TAU, q = 5 + this.rnd() * 9; at.push([ARENA.x + Math.sin(a) * q, ARENA.z + Math.cos(a) * q]); }
      this.warn(e, at.flatMap(([px, pz]) => { const a = this.rnd() * Math.PI; return [a, a + Math.PI / 2].map((q): Shape => ({ s: 'line', x: r2(px - Math.sin(q) * len / 2), z: r2(pz - Math.cos(q) * len / 2), rot: r2(wrap(q)), len, w })); }), warn, dmg * m, 'cross');
    } else {
      // แถวแรกอยู่ขอบลาน แต่ละแถวขวางทางเดินของคลื่น rot ชี้ให้ฝั่งที่ปักไปแล้วอยู่ทาง rot + 90 องศาเสมอ
      const { warn, dmg, rows, gap } = SHADE.march, a = this.rnd() * TAU, w = (ARENA.r * 2) / rows, R = ARENA.r + 0.5;
      const row = (i: number) => { const o = -ARENA.r + (i + 0.5) * w, near = Math.max(0, Math.abs(o) - w / 2), h = Math.sqrt(Math.max(1, R * R - near * near)), q = a + Math.PI / 2; this.warn(e, { s: 'line', x: r2(ARENA.x + Math.sin(a) * o - Math.sin(q) * h), z: r2(ARENA.z + Math.cos(a) * o - Math.cos(q) * h), rot: r2(wrap(q)), len: r2(h * 2), w: r2(w) }, warn, dmg * m, 'march'); };
      row(0); for (let i = 1; i < rows; i++) this.later(i * gap, () => row(i), e.id);
      e.busyUntil = this.t + (rows - 1) * gap + warn + 0.5;
    }
    e.busyUntil += rest;
  }
  private sealDue = false; private seals: { x: number; z: number }[] = [];
  private enseal(e: Enemy) {
    const { time, dmg, r, at, stun } = SHADE.seal, al = this.alive(), n = sealCount(al.length); this.sealDue = false; e.lastMove = 'seal';
    // วงแรกอยู่ทางที่มีคนยืน เล่นคนเดียวจะได้วิ่งถึงแน่นอน
    const p = al[Math.floor(this.rnd() * al.length)], a0 = Math.atan2(p.x - ARENA.x, p.z - ARENA.z);
    this.seals = Array.from({ length: n }, (_, i) => ({ x: r2(ARENA.x + Math.sin(a0 + (i * TAU) / n) * at), z: r2(ARENA.z + Math.cos(a0 + (i * TAU) / n) * at) }));
    this.evs.push({ e: 'seal', at: this.seals.map((s) => [s.x, s.z]), r, dur: time }); e.busyUntil = this.t + time + 1;
    this.later(time + GRACE, () => {
      const ok = this.seals.filter((s) => this.alive().some((q) => Math.hypot(q.x - s.x, q.z - s.z) <= r + 0.2)).length; this.seals = []; this.evs.push({ e: 'sealed', ok, n });
      if (ok === n) { e.busyUntil = this.t + stun; return; }
      const all: Shape = { s: 'circle', x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 }; this.evs.push({ e: 'boom', shape: all, move: 'void' });
      for (const q of this.alive()) this.hurt(q, dmg * (0.4 + (0.6 * (n - ok)) / n) * this.tier.mob); e.busyUntil = this.t + 1;
    }, e.id);
  }
  /** วงผนึกที่คนเปิด Auto หรือเพื่อน AI ควรไปยืน: วงที่คนคุมเองยืนอยู่แล้วไม่ต้องไปซ้ำ ที่เหลือจับคู่จากคนใกล้สุด */
  private post(p: Player) {
    if (this.sunAt) { const a = p.id * 2.4, q = 0.6 + (p.id % 3) * 0.7; return { x: this.sunAt.x + Math.sin(a) * q, z: this.sunAt.z + Math.cos(a) * q }; }
    if (!this.seals.length) return null; const al = this.alive(), here = (q: Player, s: { x: number; z: number }) => Math.hypot(q.x - s.x, q.z - s.z);
    let open = this.seals.filter((s) => !al.some((q) => !this.isAuto(q) && here(q, s) < SHADE.seal.r)), free = al.filter((q) => this.isAuto(q));
    while (open.length && free.length) {
      let best: [Player, { x: number; z: number }] = [free[0], open[0]], low = Infinity; for (const q of free) for (const s of open) { const d = here(q, s); if (d < low) { low = d; best = [q, s]; } }
      if (best[0] === p) return best[1]; free = free.filter((q) => q !== best[0]); open = open.filter((s) => s !== best[1]);
    }
    return null;
  }
  /** วิหคตะวัน: ปีกกวาด ขนนกรัศมี แสงผลาญที่ต้องหลบหลังเสา และตะวันร่วงทุกครั้งที่เปลี่ยนช่วง */
  private sunbirdThink(e: Enemy, d: number, rot: number, walk: (v: number, stop: number) => void) {
    if (this.sunDue) return this.sunset(e); if (this.glareDue) return this.glare(e);
    const m = this.tier.mob, rest = this.phase === 3 ? 0.9 : 1.1, bored = this.t - e.busyUntil > 2;
    if (!bored && d > 15) return walk(SUNBIRD.speed * 1.5, 8);
    if (!bored && d > 8) { walk(SUNBIRD.speed, 7); if (this.rnd() < 0.94) return; }
    const opts: [string, number][] = [['wing', d < 9.5 ? 3 : 0], ['plume', 2.2]]; if (this.phase >= 2) opts.push(['glare', 2], ['sun', 1.4]);
    const pool = opts.filter(([k, w]) => w > 0 && k !== e.lastMove); if (!pool.length) { if (bored) e.lastMove = ''; return walk(SUNBIRD.speed * 1.5, 7); }
    let roll = this.rnd() * pool.reduce((s, o) => s + o[1], 0); const k = pool.find((o) => (roll -= o[1]) <= 0)?.[0] ?? pool[0][0]; e.lastMove = k;
    if (k === 'sun') return this.sunset(e); if (k === 'glare') { this.glareDue = true; return; }
    const x = r2(e.x), z = r2(e.z);
    if (k === 'wing') { const { warn, dmg, r, half } = SUNBIRD.wing; this.warn(e, [1, -1].map((s): Shape => ({ s: 'fan', x, z, r, rot: r2(wrap(rot + (s * Math.PI) / 2)), half })), warn, dmg * m, 'wing'); e.busyUntil += rest; return; }
    const { warn, again, dmg, len, w, n } = SUNBIRD.plume, fire = (left: number, a: number, first = false) => { this.warn(e, Array.from({ length: n }, (_, i): Shape => ({ s: 'line', x, z, rot: r2(wrap(a + (i * TAU) / n)), len, w })), first ? warn : again, dmg * m, 'plume', () => { if (left > 1) fire(left - 1, a + Math.PI / n); else e.busyUntil += rest; }); if (left > 1) e.busyUntil += 0.5; };
    fire(this.phase === 3 ? 3 : 2, rot, true);
  }
  private sunDue = false; private glareDue = false; private sunAt: { x: number; z: number } | null = null;
  /** บินกลับกลางลานก่อน แล้วจึงปักเสา เสาแรกอยู่ใกล้ทางที่มีคนยืน จะได้วิ่งถึงแน่นอน */
  private glare(e: Enemy) {
    const dx = ARENA.x - e.x, dz = ARENA.z - e.z, d = Math.hypot(dx, dz), { warn, dmg, n, at, half } = SUNBIRD.glare;
    if (d > 0.4) { const s = Math.min(d, SUNBIRD.speed * 0.26); e.x += (dx / d) * s; e.z += (dz / d) * s; e.r = Math.atan2(dx, dz); e.mv = true; return; }
    this.glareDue = false; e.x = ARENA.x; e.z = ARENA.z; const al = this.alive(), p = al[Math.floor(this.rnd() * al.length)], a0 = Math.atan2(p.x - ARENA.x, p.z - ARENA.z) + (this.rnd() - 0.5) * 1.2, step = TAU / n, x = r2(ARENA.x), z = r2(ARENA.z);
    this.evs.push({ e: 'stones', at: Array.from({ length: n }, (_, i): [number, number] => [r2(x + Math.sin(a0 + i * step) * at), r2(z + Math.cos(a0 + i * step) * at)]), dur: warn });
    const lit = Array.from({ length: n }, (_, i): Shape => ({ s: 'fan', x, z, r: ARENA.r + 1, rot: r2(wrap(a0 + (i + 0.5) * step)), half: r2(step / 2 - half) }));
    this.warn(e, [...lit, { s: 'circle', x, z, r: at + 0.7 }], warn, dmg * this.tier.mob, 'glare', () => { e.busyUntil += 0.9; });
  }
  private sunset(e: Enemy) {
    const { time, dmg, miss, r, stun } = SUNBIRD.sun, al = this.alive(), k = 1 / Math.max(1, al.length); this.sunDue = this.glareDue = false; e.lastMove = 'sun';
    // วงอยู่ใกล้กลางกลุ่ม แต่ขยับออกให้ทุกคนต้องเดิน และอยู่ในลานเต็มวงเสมอ
    const a = this.rnd() * TAU; let x = al.reduce((s, p) => s + p.x * k, 0) + Math.sin(a) * 5, z = al.reduce((s, p) => s + p.z * k, 0) + Math.cos(a) * 5; const c = Math.hypot(x - ARENA.x, z - ARENA.z), far = ARENA.r - r - 1.5; if (c > far) { x = ARENA.x + ((x - ARENA.x) * far) / c; z = ARENA.z + ((z - ARENA.z) * far) / c; }
    const at = (this.sunAt = { x: r2(x), z: r2(z) }); this.evs.push({ e: 'sun', ...at, r, dur: time, n: sunNeed(al.length) }); e.busyUntil = this.t + time + 1;
    this.later(time + GRACE, () => {
      const now = this.alive(), held = now.filter((q) => Math.hypot(q.x - at.x, q.z - at.z) <= r + 0.2), n = sunNeed(now.length), won = held.length >= n; this.sunAt = null;
      this.evs.push({ e: 'sunk', ok: held.length, n }, { e: 'boom', shape: { s: 'circle', ...at, r }, move: 'sun' });
      for (const q of held) this.hurt(q, ((dmg * now.length) / held.length) * this.tier.mob);
      if (won) { e.busyUntil = this.t + stun; return; }
      this.evs.push({ e: 'boom', shape: { s: 'circle', x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 }, move: 'sunburst' }); for (const q of now) if (!held.includes(q)) this.hurt(q, miss * this.tier.mob); e.busyUntil = this.t + 1;
    }, e.id);
  }
  /** คนที่ท่าเล็งใส่ทุกคนจะเล็งในครั้งนี้ คนน้อยได้ครบทุกคนตามเดิม */
  private aimed(max = AIMED) { const al = this.alive(); while (al.length > max) al.splice(Math.floor(this.rnd() * al.length), 1); return al; }
  private shellDue = false;
  /** ยิ่งคนมากไข่มุกยิ่งมาก ต้องแยกกันไป */
  private enshell(e: Enemy) {
    const { time, warn, dmg, at } = TORTOISE.shell, n = this.size < 5 ? Math.min(4, this.size + 1) : 2 + (this.size >> 1); this.shellDue = false;
    // เลือกมุมที่ไม่มีลูกไหนซ้อนกับตัวบอส
    let a0 = 0, far = -1; for (let i = 0; i < 6; i++) { const a = this.rnd() * TAU, d = Math.min(...Array.from({ length: n }, (_, k) => Math.hypot(ARENA.x + Math.sin(a + (k * TAU) / n) * at - e.x, ARENA.z + Math.cos(a + (k * TAU) / n) * at - e.z))); if (d > far) { far = d; a0 = a; } }
    for (let i = 0; i < n; i++) this.spawn('pearl', ARENA.x + Math.sin(a0 + (i * TAU) / n) * at, ARENA.z + Math.cos(a0 + (i * TAU) / n) * at);
    this.evs.push({ e: 'shell', on: true, dur: time });
    this.later(time - warn, () => this.warn(e, { s: 'circle', x: ARENA.x, z: ARENA.z, r: ARENA.r + 1 }, warn, () => dmg * this.es.filter((o) => o.k === 'pearl').length * this.tier.mob, 'crash', () => {
      this.es = this.es.filter((o) => o.k !== 'pearl'); this.unshell(1);
    }), e.id);
  }
  private unshell(rest: number) {
    const b = this.es.find((o) => o.k === 'boss'); if (!b) return;
    // ทุบครบก่อนเวลา: คลื่นที่กำลังชาร์จถูกยกเลิก
    this.queue = this.queue.filter((q) => q.owner !== b.id); b.busyUntil = this.t + rest; b.lastMove = ''; this.evs.push({ e: 'shell', on: false, dur: rest });
  }
  private pools: { x: number; z: number; r: number; until: number }[] = [];
  private spill(x: number, z: number) {
    this.pools.push({ x, z, r: POOL.r, until: this.t + POOL.time }); if (this.pools.length > POOL.max) this.pools.shift();
    this.evs.push({ e: 'pool', x, z, r: POOL.r, dur: POOL.time });
    // เพิ่งโดนอุกกาบาตไป ให้มีเวลาเดินออกก่อนลาวาลวก
    for (const p of this.ps) p.burnAt = Math.max(p.burnAt, this.t + POOL.every);
  }
  private burn() {
    if (!this.pools.length) return;
    this.pools = this.pools.filter((q) => q.until > this.t);
    for (const p of this.ps) {
      if (p.st !== 'ok' || this.t < p.burnAt || this.t < p.safeUntil) continue;
      const q = this.pools.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r - 0.15); if (!q) continue;
      p.burnAt = this.t + POOL.every; this.evs.push({ e: 'boom', shape: { s: 'circle', x: r2(p.x), z: r2(p.z), r: 0.9 }, move: 'pool' }); this.hurt(p, POOL.dmg * this.tier.mob);
    }
  }
  private inArena(x: number, z: number): [number, number] {
    const dx = x - ARENA.x, dz = z - ARENA.z, d = Math.hypot(dx, dz), m = ARENA.r - 3;
    return d <= m ? [x, z] : [ARENA.x + (dx * m) / d, ARENA.z + (dz * m) / d];
  }

  private bossPhases(b: Enemy) {
    const f = b.hp / b.max, want = f <= BOSS.phases[1] ? 3 : f <= BOSS.phases[0] ? 2 : 1;
    if (want > this.phase) {
      this.phase = want; this.evs.push({ e: 'phase', n: want });
      if (this.foe === 6) this.sealDue = true;
      if (this.foe === 7) this.sunDue = true;
      if (this.foe === 5) { this.shellDue = true; this.nextSummon = this.t + TORTOISE.shell.time + 9; } // ไข่มุกมาก่อน ลูกน้องตามมาทีหลัง
      else if (this.nextSummon === Infinity) this.nextSummon = this.t + 0.5;
    }
    if (this.t >= this.nextSummon) {
      this.nextSummon = this.t + 28;
      const [kind, n, cap] = this.def.horde ? (['leaf', Math.min(4, this.size * 2 - 1), Math.min(6, this.size * 2)] as const) : (['lantern', 2, 4] as const), room = cap - this.es.filter((o) => o.k === kind).length;
      for (let i = 0; i < Math.min(n, room); i++) { const a = this.rnd() * TAU; this.spawn(kind, ARENA.x + Math.sin(a) * 13, ARENA.z + Math.cos(a) * 13); }
    }
  }

  // ---------- เดินเวลา ----------
  step(dt: number) {
    if (this.result) return;
    this.t += dt;
    const due = this.queue.filter((q) => q.at <= this.t).sort((a, b) => a.at - b.at);
    this.queue = this.queue.filter((q) => q.at > this.t);
    for (const q of due) {
      if (this.result) return;
      if (q.owner !== undefined && !this.es.some((e) => e.id === q.owner)) continue;
      q.run();
    }
    for (const p of this.ps) {
      const v = this.pace(p); p.budget = Math.min(Math.max(p.budget, v), p.budget + v * 1.15 * dt);
      if (p.st === 'ok' && !this.mod.leech && this.t - p.hurtAt > REGEN_WAIT) p.hp = Math.min(p.max, p.hp + p.max * REGEN * dt);
      if (p.st === 'ok' && !this.mod.leech && p.set.regen) p.hp = Math.min(p.max, p.hp + p.max * p.set.regen * dt);
      if (p.st === 'ok' && this.isAuto(p)) this.autopilot(p, dt);
      if (this.result) return;
    }
    this.riding(); this.progress(); this.sky(); this.sips(); this.burn(); this.hunt();
    for (const e of [...this.es]) this.think(e, dt);
    this.separate();
    const boss = this.es.find((e) => e.k === 'boss');
    if (boss) this.bossPhases(boss);
    this.revives(dt);
    if (this.alive().length === 0 && !this.ps.some((p) => this.canSelf(p))) this.finish(false);
    else if (this.t > RUN_LIMIT) this.finish(false);
  }

  private progress() {
    const al = this.alive();
    if (this.wave < WAVES.length && this.cleared === this.wave) {
      const w = WAVES[this.wave];
      if (al.some((p) => p.z < w.z + 13)) {
        const kinds = this.def.waves[this.wave];
        const n = Math.min(HORDE_MAX, Math.round(waveSize(this.size) * (this.def.horde?.n ?? 1)));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, [x, z] = clampWalk(w.x + Math.sin(a) * (n > 12 && i % 2 ? 2.6 : 5), w.z - 3 + Math.cos(a) * (n > 12 && i % 2 ? 2.2 : 4));
          this.spawn(kinds[i % kinds.length], x, z);
        }
        this.wave++; this.evs.push({ e: 'wave', n: this.wave });
      }
    } else if (this.wave > this.cleared && this.es.length === 0) {
      this.cleared++; this.evs.push({ e: 'clear', n: this.cleared });
      // พักหายใจ: เคลียร์ระลอกแล้วเต็มหลอด คนที่ล้มลุกได้
      this.refill();
    }
    if (!this.bossOn && this.cleared === WAVES.length && al.some((p) => Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r - 3)) {
      this.bossOn = true; this.callBoss();
    }
  }
  private separate() {
    for (const a of this.es) {
      if (a.k === 'boss' || a.k === 'pearl') continue;
      for (const b of this.es) {
        if (a === b) continue;
        const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 0.01, min = this.rad(a) + this.rad(b) + 0.3;
        if (d < min) { a.x += (dx / d) * (min - d) * 0.4; a.z += (dz / d) * (min - d) * 0.4; }
      }
      [a.x, a.z] = clampWalk(a.x, a.z);
    }
  }
  private canSelf = (p: Player) => this.size === 1 && p.st === 'down' && !p.selfUsed;
  private revives(dt: number) {
    const claimed = new Map<number, number[]>();
    for (const h of this.alive()) {
      if (!h.helping) continue;
      const d = this.ps.filter((p) => p.st === 'down').map((p) => ({ p, d: Math.hypot(p.x - h.x, p.z - h.z) })).sort((a, b) => a.d - b.d)[0];
      if (d && d.d <= REVIVE_RANGE) claimed.set(d.p.id, [...(claimed.get(d.p.id) ?? []), h.id]); else h.helping = false;
    }
    for (const p of this.ps) {
      if (p.st !== 'down') continue;
      if (this.canSelf(p)) p.rev += dt; else p.rev = claimed.has(p.id) ? p.rev + dt : 0;
      if (p.rev < REVIVE_TIME - 1e-6) continue;
      if (this.size === 1) p.selfUsed = true;
      this.standUp(p, claimed.get(p.id));
      for (const id of claimed.get(p.id) ?? []) this.gather(this.get(id)!, FORM.save);
    }
    if (!this.ps.some((p) => p.st === 'down')) for (const h of this.ps) h.helping = false;
  }
  private standUp(p: Player, by?: number[]) {
    p.shield = 0; p.st = 'ok'; p.hp = Math.round(p.max * REVIVE_HP); p.rev = 0; p.safeUntil = this.t + 1.5; p.fix++;
    this.evs.push({ e: 'up', p: p.id, ...(by && { by }) });
  }
  private finish(win: boolean) {
    if (this.result) return;
    this.result = win ? 'win' : 'lose'; this.queue = [];
    this.evs.push({ e: 'end', win });
  }

  // ---------- ส่งออก ----------
  /** เวลาที่ใช้จดสถิติ ไม่รวมช่วงควบ */
  get clock() { return Math.max(0, this.t - (this.def.waves.length ? HEAD_START : 0)); }
  drain(): Ev[] { const e = this.evs; this.evs = []; return e; }
  snapshot(): Snap {
    const cd = (p: Player, k: ActKey) => r2(Math.max(0, p.ready[k] - this.t));
    return {
      t: r2(this.t), left: Math.max(0, Math.round(RUN_LIMIT - this.t)), wave: this.wave, gate: this.gate === -Infinity ? -999 : this.gate, phase: this.phase, foe: this.foe, orb: this.orb,
      ps: this.ps.map((p) => ({
        id: p.id, cls: p.cls, x: r2(p.x), z: r2(p.z), r: r2(p.r), hp: Math.ceil(p.hp), max: p.max, st: p.st, mv: this.t - p.moving < 0.18 ? 1 : 0, ride: p.ride ? 1 : 0, fix: p.fix,
        rev: r2(p.rev / REVIVE_TIME), helping: p.helping ? 1 : 0, auto: p.auto ? 1 : 0, guard: this.t < p.guardUntil ? 1 : 0, pow: this.t < p.powUntil ? 1 : 0, sh: this.t < p.shieldUntil ? p.shield : 0,
        cd: { s1: cd(p, 's1'), s2: cd(p, 's2'), s3: cd(p, 's3'), dodge: cd(p, 'dodge') },
        ...(this.t < p.formUntil ? { qi: Math.ceil(((p.formUntil - this.t) / FORM.time) * 100), form: 1 as const } : { qi: Math.floor(p.qi), form: 0 as const }),
      })),
      es: this.es.map((e) => ({ id: e.id, k: e.k, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: e.hp, max: e.max, mv: e.mv ? 1 : 0 })),
    };
  }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return { ps: this.ps, es: this.es, pools: this.pools, spawn: this.spawn.bind(this), hurt: this.hurt.bind(this), damage: this.damage.bind(this), setCleared: (n: number) => { this.cleared = this.wave = n; } }; }
}
