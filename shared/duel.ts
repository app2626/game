/** โหมดประลอง: 1 ต่อ 1 ถึง 4 ต่อ 4 ชนะ 2 ใน 3 ยก ค่าพลังเท่ากันทุกคน เลเวลกับอุปกรณ์ไม่มีผล ใช้ลานบอสของทุกด่าน */
import { ATK_CD, CLASSES, CRACK, CRACK_TIME, CRIT, CRIT_MUL, DASH_DIST, DODGE_CD, DODGE_DIST, DODGE_IFRAME, GRACE, INK, LEAP, MAX_PARTY, SHIELD, SHIELD_TIME, SPEED, SWEEP, TIERS, type ActKey, type ClassId, type SkillKey } from './data';
import { tierMax, type Reward } from './progress';
import { inside, type Ev, type Shape, type Snap } from './sim';
import { ARENA } from './world';

export type Side = 0 | 1;
/** r = รัศมีลาน แล้วหดจากวินาทีที่ shrink ถึง shut จนเหลือ small ยืนนอกวงเสียเลือด burn ของหลอดต่อวินาที */
export const DUEL = { r: 14, small: 4, shrink: 28, shut: 60, burn: 0.07, time: 80, wins: 2, max: 5, go: 3.4, rest: 3.4 } as const;
/** เทียบกับโหมดล้มบอส: เลือดมากขึ้นจะได้มีเวลาแก้ทาง ส่วนรักษากับเกราะเบาลง */
export const PVP = { hp: 3, heal: 0.4, /** รักษาคู่หูได้น้อยกว่ารักษาตัวเอง ไม่งั้นพัดแกร่งเกินในแบบ 2 ต่อ 2 */ ally: 0.25, shield: 0.55, slow: 0.5, slowTime: 2, stun: 1, shake: 0.45, calm: 3, form: 1.25, formTime: 6, hit: 2.4, hurt: 1.6, gap: 0.3 } as const;
/** ปรับให้หกสายสูสีกันเมื่อสู้ตัวต่อตัว ได้จากการจำลอง tools/duel.test.ts */
export const EDGE: Record<ClassId, { hp: number; atk: number }> = { sword: { hp: 0.96, atk: 0.96 }, bow: { hp: 0.95, atk: 0.95 }, fan: { hp: 1.02, atk: 1.02 }, qin: { hp: 1.03, atk: 1.03 }, spear: { hp: 0.985, atk: 0.985 }, brush: { hp: 0.98, atk: 1.02 } };
export const duelStats = (c: ClassId) => ({ hp: Math.round(CLASSES[c].hp * PVP.hp * EDGE[c].hp), atk: Math.round(CLASSES[c].atk * EDGE[c].atk) });
export const SIDES = ['ทีมจันทรา', 'ทีมสุริยา'] as const;
const BODY = 0.5;

/** เดินได้แค่ในลานประลอง ใช้เหมือนกันทั้งเซิร์ฟเวอร์และเครื่องผู้เล่น */
export function clampDuel(x: number, z: number): [number, number] {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return [ARENA.x, ARENA.z];
  const dx = x - ARENA.x, dz = z - ARENA.z, d = Math.hypot(dx, dz); return d <= DUEL.r ? [x, z] : [ARENA.x + (dx / d) * DUEL.r, ARENA.z + (dz / d) * DUEL.r];
}
/** แบ่งข้างตามลำดับที่นั่ง pair = คู่หูของคนแรกเมื่อมี 4 คน มากกว่านั้นคือแบบการแบ่ง: สลับกัน ครึ่งหน้าเจอครึ่งหลัง หรือทีละสองคน */
export const PAIRS = 3;
export const sidesOf = (n: number, pair: number): Side[] => Array.from({ length: n }, (_, i): Side => (n > 4 ? ([i % 2, +(i >= n / 2), i < n - (n % 4) ? (i >> 1) % 2 : i % 2][pair % PAIRS] ? 1 : 0) : n < 4 ? (i % 2 ? 1 : 0) : i === 0 || i === 1 + (pair % PAIRS) ? 0 : 1));
/** AI เก่งขึ้นตามเลเวลหัวหน้าห้อง ส่วนเลือดกับพลังโจมตีเท่าคน */
export const wits = (lv: number) => 0.3 + 0.5 * Math.min(1, lv / 40);
/** ต้องลงครบคู่เสมอ: คืนจำนวน AI ที่ต้องเติม */
export const fillOf = (humans: number, bots: number) => { const n = Math.min(MAX_PARTY, humans + bots); return Math.max(2, n + (n % 2)) - humans; };

export interface DuelRow { id: number; side: Side; slow: 0 | 1; /** ชะงัก ขยับไม่ได้ */ hold: 0 | 1 }
export interface DuelInfo { /** นับถอยหลังก่อนเริ่มยก 0 = สู้ได้แล้ว */ go: number; n: number; wins: [number, number]; /** รัศมีวงปลอดภัย */ zone: number; /** กำลังสู้อยู่ */ on: 0 | 1; ps: DuelRow[] }
export interface DuelEnd { wins: [number, number]; rows: { id: number; side: Side; kos: number; downs: number }[] }
export const winnerOf = (e: DuelEnd): Side | -1 => (e.wins[0] === e.wins[1] ? -1 : e.wins[0] > e.wins[1] ? 0 : 1);

/** ได้แค่ EXP กับหยก ไม่มีแก่น won: null = เสมอ และชนะเพราะอีกฝ่ายออกก่อนครึ่งนาทีไม่ได้รางวัล */
export function duelReward(won: boolean | null, time: number, lv: number): Reward {
  const t = TIERS[tierMax(lv) - 1], k = time < 30 ? 0 : won ? 0.26 : won === null ? 0.19 : 0.15; return { xp: Math.round(t.xp * k), jade: Math.round(t.jade * k), core: 0 };
}
/** ตรวจผลที่มาจากเครื่องหัวหน้าห้อง */
export function cleanDuelEnd(v: unknown): DuelEnd | null {
  const e = v as DuelEnd | null, int = (n: unknown, hi: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= hi;
  if (!e || typeof e !== 'object' || !Array.isArray(e.wins) || e.wins.length !== 2 || !e.wins.every((n) => int(n, DUEL.max)) || !Array.isArray(e.rows) || e.rows.length > MAX_PARTY) return null;
  if (!e.rows.every((r) => r && int(r.id, 99) && int(r.side, 1) && int(r.kos, 99) && int(r.downs, 99))) return null;
  return { wins: [e.wins[0], e.wins[1]], rows: e.rows.map(({ id, side, kos, downs }) => ({ id, side, kos, downs })) };
}

interface Fighter {
  id: number; cls: ClassId; side: Side; bot: boolean; auto: boolean; x: number; z: number; r: number; hp: number; max: number; atk: number; st: 'ok' | 'down' | 'gone';
  ready: Record<ActKey, number>; safeUntil: number; guardUntil: number; powUntil: number; shield: number; shieldUntil: number; shieldBy: Fighter | null; crackUntil: number; slowUntil: number; holdUntil: number; calmUntil: number; formUntil: number; qi: number; qiAt: number;
  budget: number; fix: number; /** เวลาที่คนคุมเองล่าสุด Auto จะหลีกให้ครู่หนึ่ง */ hand: number; moving: number; combo: number; dealt: number; healed: number; kos: number; downs: number; /** ตัวเลขเผาจากนอกวง สะสมไว้โชว์เป็นก้อน */ ash: number; duckAt: number;
  brain: { think: number; atk: number; cast: number; turn: number; dir: number; foe: number; foeAt: number; saw: Map<Danger, boolean> };
}
interface Danger { side: Side; s: Shape; at: number }
const TAU = Math.PI * 2, wrap = (a: number) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, r2 = (v: number) => Math.round(v * 100) / 100;

export class Duel {
  t = 0; result: null | 'win' | 'lose' = null;
  private ps: Fighter[]; private evs: Ev[] = []; private queue: { at: number; run: () => void }[] = []; private dangers: Danger[] = []; private beasts: { p: Fighter; x: number; z: number; until: number; at: number }[] = []; private seed: number;
  private n = 1; private wins: [number, number] = [0, 0]; private phase: 'go' | 'on' | 'rest' = 'go'; private until: number = DUEL.go; private from = 0; private ashAt = 0; private odd = false; private skill_: number;

  /** skill = ความเก่งของ AI 0–1 */
  constructor(o: { players: { id: number; cls: ClassId; bot?: boolean; side: Side }[]; seed: number; skill?: number }) {
    this.seed = o.seed >>> 0; this.skill_ = o.skill ?? 0.5;
    this.ps = o.players.map((p) => { const s = duelStats(p.cls); return {
      id: p.id, cls: p.cls, side: p.side, bot: !!p.bot, auto: false, x: 0, z: 0, r: 0, hp: s.hp, max: s.hp, atk: s.atk, st: 'ok' as const,
      ready: { atk: 0, s1: 0, s2: 0, s3: 0, dodge: 0, form: 0 }, safeUntil: 0, guardUntil: 0, powUntil: 0, shield: 0, shieldUntil: 0, shieldBy: null, crackUntil: 0, slowUntil: 0, holdUntil: 0, calmUntil: 0, formUntil: 0, qi: 0, qiAt: -9,
      budget: 1, fix: 0, hand: -9, moving: -9, combo: 0, dealt: 0, healed: 0, kos: 0, downs: 0, ash: 0, duckAt: -9, brain: { think: 0, atk: 0, cast: 0, turn: 0, dir: 1, foe: -1, foeAt: 0, saw: new Map() },
    }; });
    this.seat();
  }
  private rnd() { let a = (this.seed = (this.seed + 0x6d2b79f5) | 0); a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
  private get = (id: number) => this.ps.find((p) => p.id === id);
  private up = (side?: Side) => this.ps.filter((p) => p.st === 'ok' && (side === undefined || p.side === side));
  private foes = (p: Fighter) => this.up(p.side ? 0 : 1);
  private held = (p: Fighter) => this.t < p.holdUntil;
  private later(dt: number, run: () => void) { this.queue.push({ at: this.t + dt, run }); }
  /** วงปลอดภัยตอนนี้ */
  private get zone() { const s = this.phase === 'on' ? this.t - this.from : 0, k = Math.max(0, Math.min(1, (s - DUEL.shrink) / (DUEL.shut - DUEL.shrink))); return DUEL.r + (DUEL.small - DUEL.r) * k; }

  /** เริ่มยก: ยืนคนละฝั่ง เลือดเต็ม ทักษะพร้อม ปราณสะสมข้ามยก */
  private seat() {
    this.beasts = [];
    for (const side of [0, 1] as const) this.ps.filter((p) => p.side === side).forEach((p, i, a) => {
      p.x = ARENA.x + (side ? -1 : 1) * (i - (a.length - 1) / 2) * 3.4; p.z = ARENA.z + (side ? -9 : 9); p.r = side ? 0 : Math.PI; p.fix++; p.budget = 1; p.moving = -9;
      if (p.st !== 'gone') p.st = 'ok'; p.hp = p.max; p.shield = p.guardUntil = p.powUntil = p.shieldUntil = p.crackUntil = p.slowUntil = p.holdUntil = p.calmUntil = p.formUntil = p.safeUntil = p.ash = 0; p.brain.saw.clear();
      for (const k of Object.keys(p.ready) as ActKey[]) p.ready[k] = 0;
      const b = p.brain; b.cast = this.until + 1.2 + this.rnd() * 2; b.atk = b.think = this.until + this.rnd() * 0.4; b.foeAt = 0;
    });
  }

  // ---------- คำสั่ง ----------
  private pace = (p: Fighter) => (this.t < p.slowUntil - 0.4 ? SPEED * PVP.slow : SPEED);
  move(id: number, x: number, z: number, r: number) {
    const p = this.get(id); if (!p || p.st !== 'ok' || this.result) return;
    if (this.phase !== 'on' || this.held(p)) { if (Math.hypot(x - p.x, z - p.z) > 0.05) p.fix++; return; }
    p.hand = this.t; if (Number.isFinite(r)) p.r = wrap(r);
    let [tx, tz] = clampDuel(x, z), bad = Math.hypot(tx - x, tz - z) > 0.05 || !Number.isFinite(x + z); const d = Math.hypot(tx - p.x, tz - p.z);
    if (d > p.budget + 0.01) { const k = p.budget / d; tx = p.x + (tx - p.x) * k; tz = p.z + (tz - p.z) * k; bad = true; }
    if (d > 0.01) p.moving = this.t; p.budget = Math.max(0, p.budget - d); p.x = tx; p.z = tz; if (bad) p.fix++;
  }
  act(id: number, k: ActKey, r: number) {
    const p = this.get(id); if (!p || p.st !== 'ok' || this.result || this.phase !== 'on' || this.held(p)) return;
    if (this.t < p.ready[k] - 0.1 || (k === 'form' && !this.full(p))) return; p.hand = this.t; if (Number.isFinite(r)) p.r = wrap(r); this.perform(p, k);
  }
  revive() { /* ล้มแล้วรอยกหน้า */ }
  setAuto(id: number, on: boolean) { const p = this.get(id); if (p) p.auto = on; }
  leave(id: number) { const p = this.get(id); if (!p || p.st === 'gone') return; p.st = 'gone'; this.evs.push({ e: 'gone', p: id }); }
  back(id: number) { const p = this.get(id); if (!p || p.st !== 'gone' || this.result) return; p.st = 'down'; p.hp = 0; p.fix++; this.evs.push({ e: 'back', p: id }); }

  // ---------- ดาเมจ ----------
  private full = (p: Fighter) => p.qi >= 100 && this.t >= p.formUntil;
  private gather(p: Fighter, n: number) { if (this.t >= p.formUntil) p.qi = Math.min(100, p.qi + n); }
  private aim(p: Fighter, range: number): Fighter | undefined {
    let best: Fighter | undefined, bs = Infinity;
    for (const o of this.foes(p)) { const d = Math.hypot(o.x - p.x, o.z - p.z) - BODY; if (d > range) continue; const s = d + Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - p.r)) * 2; if (s < bs) { bs = s; best = o; } }
    return best;
  }
  private strike(p: Fighter, mul: number, s: Shape, then?: (o: Fighter) => void) { for (const o of this.foes(p)) if (inside(s, o.x, o.z, BODY) && this.damage(p, o, mul)) then?.(o); }
  /** คืน true เมื่อโดนจริง ผลแถมอย่างชะงักหรือเกราะแตกจะติดเฉพาะตอนนั้น */
  private damage(p: Fighter, o: Fighter, mul: number): boolean {
    if (o.st !== 'ok' || this.phase !== 'on') return false;
    if (this.t < o.safeUntil) { if (this.t - o.duckAt > 0.5) { o.duckAt = this.t; this.evs.push({ e: 'dodge', p: o.id }); } return false; }
    const crit = this.rnd() < CRIT, v = Math.round(p.atk * mul * (this.t < p.powUntil ? 1.2 : 1) * (this.t < p.formUntil ? PVP.form : 1) * (0.95 + this.rnd() * 0.1) * (crit ? CRIT_MUL : 1) * (this.t < o.crackUntil ? 1 + CRACK : 1) * (this.t < o.guardUntil ? 0.7 : 1));
    const soak = this.t < o.shieldUntil ? Math.min(o.shield, v) : 0, left = v - soak;
    if (soak) { o.shield -= soak; if (o.shieldBy) o.shieldBy.healed += soak; this.evs.push({ e: 'block', p: o.id, v: soak }); }
    if (left) { o.hp = Math.max(0, o.hp - left); p.dealt += left; this.evs.push({ e: 'hit', id: o.id, v: left, crit, p: p.id }); }
    if (this.t - p.qiAt >= PVP.gap) { p.qiAt = this.t; this.gather(p, PVP.hit); this.gather(o, PVP.hurt); }
    if (!o.hp) this.fall(o, p); return true;
  }
  private fall(o: Fighter, by?: Fighter) { o.st = 'down'; o.hp = 0; o.downs++; o.formUntil = o.shield = 0; if (by) by.kos++; this.evs.push({ e: 'down', p: o.id, ...(by && { by: by.id }) }); }
  private heal(p: Fighter, by: Fighter, frac: number) { if (p.st !== 'ok') return; const v = Math.round(Math.min(p.max - p.hp, p.max * frac * (p === by ? 1 : PVP.ally))); if (v < 1) return; p.hp += v; by.healed += v; this.evs.push({ e: 'heal', p: p.id, v }); }
  /** ชะงัก: หลุดแล้วมีช่วงกันชะงักซ้ำ สองคนรุมจะได้ล็อกตายไม่ได้ */
  private stun(o: Fighter, dur: number) { if (this.t < o.calmUntil || o.st !== 'ok') return; o.holdUntil = this.t + dur; o.calmUntil = o.holdUntil + PVP.calm; o.fix++; this.evs.push({ e: 'bind', id: o.id, dur }); }
  private slow(o: Fighter) { if (o.st !== 'ok') return; o.slowUntil = this.t + PVP.slowTime; this.evs.push({ e: 'bind', id: o.id, dur: PVP.slowTime }); }
  private crack(o: Fighter) { if (o.st !== 'ok') return; o.crackUntil = this.t + CRACK_TIME; this.evs.push({ e: 'crack', id: o.id, dur: CRACK_TIME }); }
  private shove(o: Fighter, a: number, d: number) { if (o.st !== 'ok') return; [o.x, o.z] = clampDuel(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d); o.fix++; }
  /** พื้นที่ที่กำลังจะโดน ฝ่ายตรงข้ามเห็นเป็นวงเตือน */
  private tell(p: Fighter, s: Shape, dur: number) { this.dangers.push({ side: p.side, s, at: this.t + dur }); this.evs.push({ e: 'warn', id: p.id, shape: s, dur, move: 'duel' }); }

  // ---------- ท่า ----------
  private shift(p: Fighter, rot: number, d: number) { [p.x, p.z] = clampDuel(p.x + Math.sin(rot) * d, p.z + Math.cos(rot) * d); p.moving = this.t; }
  private driven = (p: Fighter) => p.bot || (p.auto && this.t - p.hand > 0.5);
  private perform(p: Fighter, k: ActKey) {
    if (k === 'form') { p.qi = 0; p.formUntil = this.t + PVP.formTime; this.evs.push({ e: 'cast', p: p.id, k, r: r2(p.r), x: r2(p.x), z: r2(p.z), n: 0 }); return this.strike(p, 1.2, { s: 'circle', x: p.x, z: p.z, r: 4 }); }
    const c = CLASSES[p.cls]; p.ready[k] = Math.max(this.t, p.ready[k]) + (k === 'atk' ? ATK_CD : k === 'dodge' ? DODGE_CD : c.skills[k].cd);
    const reach = k === 'atk' ? c.range : k === 's1' && p.cls === 'sword' ? DASH_DIST + 2 : Math.max(c.range, 12), o = k === 'dodge' ? undefined : this.aim(p, reach); if (o) p.r = Math.atan2(o.x - p.x, o.z - p.z);
    const f = Math.min(reach, 8), tx = r2(o ? o.x : p.x + Math.sin(p.r) * f), tz = r2(o ? o.z : p.z + Math.cos(p.r) * f), { x, z, r } = p; if (k === 'atk') p.combo = (p.combo + 1) % 3;
    this.evs.push({ e: 'cast', p: p.id, k, r: r2(r), x: tx, z: tz, n: p.combo });
    if (k === 'dodge') { p.safeUntil = this.t + DODGE_IFRAME + GRACE; p.slowUntil = 0; p.budget += DODGE_DIST; if (this.driven(p)) this.shift(p, r, DODGE_DIST); return; }
    if (k !== 'atk') return this.skill(p, `${p.cls}.${k}` as `${ClassId}.${SkillKey}`, o, tx, tz);
    // เล็งตรงที่เป้ายืนตอนออกท่า เดินเฉียงจึงหลบลูกศรกับคลื่นเสียงจากไกลได้
    if (p.cls === 'sword') this.later(0.15, () => this.strike(p, 1, { s: 'fan', x: p.x, z: p.z, r: 3.6, rot: r, half: 1.2 }));
    else if (p.cls === 'spear') this.later(0.14, () => this.strike(p, 1, { s: 'line', x: p.x, z: p.z, rot: r, len: c.range, w: 1.4 }));
    else if (p.cls === 'fan') this.later(0.2, () => this.strike(p, 1, { s: 'line', x, z, rot: r, len: 9, w: 2 }));
    else if (p.cls === 'brush') { if (o) { const wide = p.combo === 2; this.later(0.14 + Math.hypot(tx - x, tz - z) / 36, () => this.strike(p, 1, { s: 'circle', x: tx, z: tz, r: wide ? 1.7 : 0.9 })); } }
    else if (o) { const d = Math.hypot(tx - x, tz - z), bow = p.cls === 'bow'; this.later((bow ? 0.12 : 0.16) + d / (bow ? 40 : 34), () => this.strike(p, 1, { s: 'circle', x: tx, z: tz, r: bow ? 0.75 : 1.1 })); }
  }
  private skill(p: Fighter, id: `${ClassId}.${SkillKey}`, o: Fighter | undefined, tx: number, tz: number) {
    const { x, z, r } = p, area = (rad: number): Shape => ({ s: 'circle', x: tx, z: tz, r: rad }), pals = () => this.up(p.side);
    switch (id) {
      case 'sword.s1': { const d = o ? Math.max(0, Math.min(DASH_DIST, Math.hypot(o.x - x, o.z - z) - BODY - 1)) : DASH_DIST; p.budget += DASH_DIST; if (this.driven(p)) this.shift(p, r, d); this.later(0.22, () => this.strike(p, 2.5, { s: 'line', x, z, rot: r, len: DASH_DIST + 2, w: 2.6 })); break; }
      case 'sword.s2': for (const a of pals()) a.guardUntil = this.t + 4; break;
      case 'sword.s3': this.tell(p, area(5), 1.5); for (let i = 0; i < 8; i++) this.later(0.5 + i * 0.15, () => this.strike(p, 1, area(5))); break;
      case 'bow.s1': if (o) for (let i = 0; i < 3; i++) this.later(0.2 + i * 0.12, () => this.damage(p, o, 0.9)); break;
      case 'bow.s2': this.tell(p, area(4.5), 1.6); for (let i = 0; i < 6; i++) this.later(0.5 + i * 0.25, () => this.strike(p, 0.6, area(4.5))); break;
      case 'bow.s3': this.tell(p, area(5), 0.9); this.later(0.9 + GRACE, () => this.strike(p, 9, area(5))); break;
      case 'fan.s1': for (const a of pals()) if (Math.hypot(a.x - x, a.z - z) <= 10) this.heal(a, p, 0.2 * PVP.heal); break;
      case 'fan.s2': this.tell(p, area(5), 0.6); this.later(0.25, () => { for (const q of this.foes(p)) if (this.t >= q.safeUntil && Math.hypot(q.x - tx, q.z - tz) <= 6) { const d = Math.hypot(tx - q.x, tz - q.z); this.shove(q, Math.atan2(tx - q.x, tz - q.z), Math.min(d, 2.5)); } }); this.later(0.6 + GRACE, () => this.strike(p, 2, area(5), (q) => this.slow(q))); break;
      case 'fan.s3': for (const a of pals()) { this.heal(a, p, 0.5 * PVP.heal); a.powUntil = this.t + 8; } break;
      case 'qin.s1': this.tell(p, area(4.2), 0.35); this.later(0.35 + GRACE, () => this.strike(p, 1.8, area(4.2), (q) => this.slow(q))); break;
      case 'qin.s2': for (const a of pals()) { a.shield = Math.round(a.max * SHIELD * PVP.shield); a.shieldUntil = this.t + SHIELD_TIME; a.shieldBy = p; } break;
      case 'qin.s3': this.tell(p, area(7), 0.8); this.later(0.8 + GRACE, () => this.strike(p, 5, area(7), (q) => this.stun(q, PVP.stun))); break;
      case 'spear.s1': this.later(0.24, () => this.strike(p, 2.2, { s: 'line', x, z, rot: r, len: 8, w: 2.2 }, (q) => this.crack(q))); break;
      case 'spear.s2': for (const at of [0.22, 0.5]) this.later(at, () => this.strike(p, 1.2, { s: 'circle', x: p.x, z: p.z, r: SWEEP.r }, (q) => { if (at > 0.4) { this.shove(q, Math.atan2(q.x - p.x, q.z - p.z), SWEEP.push); this.stun(q, PVP.shake); } })); break;
      case 'spear.s3': p.safeUntil = Math.max(p.safeUntil, this.t + LEAP + GRACE); this.tell(p, area(5), 0.95); this.later(0.95 + GRACE, () => this.strike(p, 6.5, area(5), (q) => this.crack(q))); break;
      case 'brush.s1': { const { r: rad, time, gap, mul } = INK.pool; this.tell(p, area(rad), 0.4); this.dangers.push({ side: p.side, s: area(rad), at: this.t + time }); for (let i = 0; i < time / gap; i++) this.later(0.4 + GRACE + i * gap, () => this.strike(p, mul, area(rad), (q) => { if (q.slowUntil < this.t + gap) this.slow(q); })); break; }
      case 'brush.s2': this.beasts = this.beasts.filter((b) => b.p !== p); this.beasts.push({ p, x: x + Math.sin(r + 0.9) * 1.6, z: z + Math.cos(r + 0.9) * 1.6, until: this.t + INK.beast.time, at: this.t + 0.7 }); break;
      case 'brush.s3': { const { len, w, at, mul } = INK.dragon, s: Shape = { s: 'line', x, z, rot: r, len, w: w - 1 }; this.tell(p, s, at[0]); for (const q of at) this.later(q + GRACE, () => this.strike(p, mul, s, (o) => { if (q === at[at.length - 1]) this.slow(o); })); break; }
    }
  }

  /** เสือหมึกกระโจนไปตรงที่เป้ายืนอยู่ตอนออกตัว เดินต่อไปเรื่อยๆ จึงหลบได้ */
  private hunt() {
    const B = INK.beast; this.beasts = this.beasts.filter((b) => this.t < b.until && b.p.st === 'ok');
    for (const b of this.beasts) {
      if (this.t < b.at) continue; b.at += B.gap; const { p } = b, near = this.foes(p).filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < B.leash).sort((o, q) => Math.hypot(o.x - b.x, o.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0];
      if (!near && Math.hypot(b.x - p.x, b.z - p.z) < 4) continue; const to = near ?? p, a = Math.atan2(b.x - to.x, b.z - to.z), off = near ? 0.6 : 1.8, x = to.x, z = to.z;
      [b.x, b.z] = clampDuel(x + Math.sin(a) * off, z + Math.cos(a) * off); this.evs.push({ e: 'ink', p: p.id, x: r2(b.x), z: r2(b.z) }); if (near) this.later(B.fly, () => this.strike(p, B.mul, { s: 'circle', x, z, r: 0.9 }));
    }
  }

  // ---------- เดินเวลา ----------
  step(dt: number) {
    if (this.result) return; this.t += dt;
    // ทั้งข้างออกจากห้องไปแล้ว อีกข้างชนะเลย
    for (const side of [0, 1] as const) if (this.ps.filter((p) => p.side === side).every((p) => p.st === 'gone')) { this.wins[side ? 0 : 1] = DUEL.wins; return this.finish(); }
    if (this.phase === 'go' && this.t >= this.until) { this.phase = 'on'; this.from = this.t; this.evs.push({ e: 'round', n: this.n }); }
    if (this.phase === 'rest' && this.t >= this.until) { this.n++; this.phase = 'go'; this.until = this.t + DUEL.go; this.seat(); }
    if (this.phase !== 'on') return;
    const due = this.queue.filter((q) => q.at <= this.t).sort((a, b) => a.at - b.at); this.queue = this.queue.filter((q) => q.at > this.t); for (const q of due) q.run();
    this.dangers = this.dangers.filter((d) => d.at > this.t - 0.1);
    for (const p of this.ps) { const v = this.pace(p); p.budget = Math.min(Math.max(p.budget, v * 0.9), p.budget + v * 1.15 * dt); }
    // ทุกตัวขยับพร้อมกันก่อนแล้วค่อยออกท่า และสลับลำดับทุกจังหวะ ไม่งั้นคนหลังเล็งได้แม่นกว่าคนแรกเสมอ
    const order = (this.odd = !this.odd) ? this.ps : [...this.ps].reverse(), plan = order.filter((p) => p.st === 'ok' && this.driven(p) && !this.held(p)).map((p) => [p, this.steer(p, dt)] as const);
    for (const [p, k] of plan) if (k && p.st === 'ok' && !this.held(p)) this.perform(p, k);
    this.hunt(); this.burn(dt); this.judge();
  }
  private burn(dt: number) {
    const z = this.zone, show = this.t >= this.ashAt; if (show) this.ashAt = this.t + 0.5;
    for (const p of this.up()) {
      if (Math.hypot(p.x - ARENA.x, p.z - ARENA.z) > z + 0.3) { const v = p.max * DUEL.burn * dt; p.hp = Math.max(0, p.hp - v); p.ash += v; }
      if (show && p.ash >= 1) { this.evs.push({ e: 'hurt', p: p.id, v: Math.round(p.ash) }); p.ash = 0; } if (!p.hp) this.fall(p);
    }
  }
  private judge() {
    const a = this.up(0), b = this.up(1); if (a.length && b.length && this.t - this.from < DUEL.time) return;
    // หมดเวลา: เทียบเลือดรวมเป็นสัดส่วนของหลอด
    const part = (s: Side) => { const all = this.ps.filter((p) => p.side === s); return all.reduce((n, p) => n + (p.st === 'ok' ? p.hp / p.max : 0), 0) / all.length; }, d = part(0) - part(1), won: Side | -1 = Math.abs(d) < 0.01 ? -1 : d > 0 ? 0 : 1;
    if (won !== -1) this.wins[won]++; this.evs.push({ e: 'point', side: won }); this.queue = []; this.dangers = [];
    if (this.wins.some((n) => n >= DUEL.wins) || this.n >= DUEL.max) return this.finish(); this.phase = 'rest'; this.until = this.t + DUEL.rest;
  }
  private finish() { if (this.result) return; this.result = 'win'; this.queue = []; this.evs.push({ e: 'end', win: true }); }

  // ---------- AI ----------
  /** เลือกเป้า รักษาระยะของสายตัวเอง เดินเฉียงไปมา และหลบวงเตือนเป็นบางครั้งตามความเก่ง */
  private steer(p: Fighter, dt: number): ActKey | void {
    const b = p.brain, foes = this.foes(p), s = this.skill_, on = (k: ActKey) => this.t >= p.ready[k]; if (!foes.length) return;
    if (this.t >= b.foeAt || !foes.some((o) => o.id === b.foe)) { const near = [...foes].sort((o, q) => Math.hypot(o.x - p.x, o.z - p.z) + (o.hp / o.max) * 5 - Math.hypot(q.x - p.x, q.z - p.z) - (q.hp / q.max) * 5); b.foe = near[0].id; b.foeAt = this.t + 3 + this.rnd() * 2; }
    const o = foes.find((q) => q.id === b.foe) ?? foes[0], c = CLASSES[p.cls], d = Math.hypot(o.x - p.x, o.z - p.z), a = Math.atan2(o.x - p.x, o.z - p.z), v = this.pace(p) * 0.92 * dt;
    // วงที่กำลังจะโดน: เห็นทันหรือไม่ตัดสินครั้งเดียวต่อวง
    for (const k of b.saw.keys()) if (!this.dangers.includes(k)) b.saw.delete(k);
    for (const q of this.dangers) {
      if (q.side === p.side || !inside(q.s, p.x, p.z, BODY)) continue; if (!b.saw.has(q)) b.saw.set(q, this.rnd() < 0.2 + s * 0.65); if (!b.saw.get(q)) continue;
      const out = q.s.s === 'line' ? q.s.rot + ((p.x - q.s.x) * Math.cos(q.s.rot) - (p.z - q.s.z) * Math.sin(q.s.rot) < 0 ? -1 : 1) * (Math.PI / 2) : Math.hypot(p.x - q.s.x, p.z - q.s.z) > 0.3 ? Math.atan2(p.x - q.s.x, p.z - q.s.z) : a + Math.PI / 2, left = q.at - this.t; p.r = out;
      if (left < 0.3 && on('dodge')) return 'dodge'; this.shift(p, out, v); return;
    }
    const off = Math.hypot(p.x - ARENA.x, p.z - ARENA.z), home = Math.atan2(ARENA.x - p.x, ARENA.z - p.z);
    if (this.t >= b.turn) { b.turn = this.t + 0.7 + this.rnd() * 1.3; b.dir = this.rnd() < 0.5 ? -1 : 1; }
    const want = { sword: 2, spear: 3.8, fan: 6.5, qin: 8, bow: 8.5, brush: 7.5 }[p.cls], far = d - want; let go = a, k = 1;
    if (off > this.zone - 1) go = home; else if (far > 1) go = a + b.dir * 0.35; else if (far < -1.8 && want > 5) { go = a + Math.PI + b.dir * 0.7; k = 0.8; } else { go = a + b.dir * (Math.PI / 2); k = 0.65; }
    this.shift(p, go, v * k); p.r = a;
    // กลิ้งหนีหรือกลิ้งเข้าหาเป็นครั้งคราว
    if (on('dodge') && this.rnd() < dt * (0.1 + s * 0.25)) { p.r = want > 5 && d < 4 ? a + Math.PI + b.dir * 0.5 : far > 3 ? a : a + b.dir * 1.5; return 'dodge'; }
    if (this.full(p) && d < 6 && this.rnd() < dt * 1.5) return 'form';
    if (this.t >= b.cast) {
      const low = this.up(p.side).some((q) => q.hp < q.max * 0.72), can = (x: SkillKey) => { if (!on(x)) return false; const id = `${p.cls}.${x}`; return id === 'sword.s2' || id === 'qin.s2' ? d < 9 : id === 'fan.s1' || id === 'fan.s3' ? low : id === 'spear.s2' ? d < SWEEP.r : id === 'sword.s1' || id === 'spear.s1' ? d < 7.5 : d < 11; };
      const x = (['s3', 's1', 's2'] as const).find(can); if (x) { b.cast = this.t + 1 + (1 - s) * 2 + this.rnd() * 1.5; return x; }
    }
    if (d <= c.range && this.t >= b.atk && on('atk')) { b.atk = this.t + ATK_CD * (1 + (1 - s) * 0.7 + this.rnd() * 0.3); return 'atk'; }
  }

  // ---------- ส่งออก ----------
  get clock() { return this.t; }
  stats() { return this.ps.map((p) => ({ id: p.id, dealt: Math.round(p.dealt), healed: Math.round(p.healed) })); }
  outcome(): DuelEnd { return { wins: [...this.wins], rows: this.ps.map(({ id, side, kos, downs }) => ({ id, side, kos, downs })) }; }
  drain(): Ev[] { const e = this.evs; this.evs = []; return e; }
  snapshot(): Snap {
    const cd = (p: Fighter, k: ActKey) => r2(Math.max(0, p.ready[k] - this.t)), on = this.phase === 'on';
    return {
      t: r2(this.t), left: Math.max(0, Math.ceil(on ? DUEL.time - (this.t - this.from) : DUEL.time)), wave: 0, gate: -999, phase: 0, foe: 1, orb: 0, es: [],
      ps: this.ps.map((p) => ({
        id: p.id, cls: p.cls, x: r2(p.x), z: r2(p.z), r: r2(p.r), hp: Math.ceil(p.hp), max: p.max, st: p.st, mv: this.t - p.moving < 0.18 ? 1 : 0, ride: 0, fix: p.fix, rev: 0, helping: 0, auto: p.auto ? 1 : 0,
        guard: this.t < p.guardUntil ? 1 : 0, pow: this.t < p.powUntil ? 1 : 0, sh: this.t < p.shieldUntil ? p.shield : 0, cd: { s1: cd(p, 's1'), s2: cd(p, 's2'), s3: cd(p, 's3'), dodge: cd(p, 'dodge') },
        ...(this.t < p.formUntil ? { qi: Math.ceil(((p.formUntil - this.t) / PVP.formTime) * 100), form: 1 as const } : { qi: Math.floor(p.qi), form: 0 as const }),
      })),
      duel: { go: this.phase === 'go' ? r2(this.until - this.t) : 0, n: this.n, wins: [...this.wins], zone: r2(this.zone), on: on ? 1 : 0, ps: this.ps.map((p) => ({ id: p.id, side: p.side, slow: this.t < p.slowUntil ? 1 : 0, hold: this.held(p) ? 1 : 0 })) },
    };
  }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return { ps: this.ps, begin: () => { this.phase = 'on'; this.from = this.t; }, stun: this.stun.bind(this) }; }
}
