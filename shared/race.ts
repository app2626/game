/** โหมดแข่งควบ: ขี่สัตว์วนเสาสองต้น 2 รอบ เก็บดวงปราณมาเร่ง ใช้สนามเดียวกับทุกด่าน ไม่มีการต่อสู้ */
import type { ActKey, ClassId } from './data';
import { MAX_PARTY, TIERS } from './data';
import { tierMax, type Reward } from './progress';
import type { Ev, Shape, Snap } from './sim';
import { ARENA, clampWalk, pathHalf, pathX } from './world';

/** เสาที่ต้องอ้อม: ปลายทางกลางลานบอส และหน้าด่าน */
const FAR_Z = ARENA.z, NEAR_Z = 54, PAST = 2;
export const POSTS = [{ x: ARENA.x, z: FAR_Z }, { x: pathX(NEAR_Z), z: NEAR_Z }];
export const POST_R = 1.5;
/** เส้นชัย จุดออกตัวอยู่เลยเส้นไปนิดเดียว */
export const LINE = 46;
const GRID = LINE - 2;
export const LAPS = 2;
/** หนึ่งรอบมีสองขา ขาคี่วิ่งเข้าลาน ขาคู่วิ่งกลับ */
export const LEGS = LAPS * 2;
export const outward = (leg: number) => leg % 2 === 0;
export const PACE = { ride: 11, dash: 17, trip: 5 };
export const DASH = { cost: 50, time: 1.7, start: 50, drip: 3 };
export const TRIP = { time: 1.3, safe: 1.6, warn: 1.3, r: 2.7, every: 2.4 };
export const COUNT = 3.4, RACE_LIMIT = 150;
/** คนแรกเข้าแล้วรอคนอื่นอีกเท่านี้ ถ้าเหลือแต่ AI ไม่ต้องรอนาน */
const WAIT = 25, WAIT_AI = 5;
const ORB_R = 1.9, REGROW = 5;
export const RACE_ORBS = Array.from({ length: 16 }, (_, i) => { const z = 34 - i * 7.4; return { x: pathX(z) + Math.sin(i * 1.9) * (pathHalf(z) - 2.6), z }; });
const FULL = 2 ** RACE_ORBS.length - 1;

export interface RaceRow { id: number; leg: number; place: number; slow: 0 | 1; /** วินาทีที่เข้าเส้นชัย 0 = ยังไม่ถึง */ time: number }
export interface RaceInfo { /** นับถอยหลังออกตัว 0 = วิ่งได้แล้ว */ go: number; ps: RaceRow[] }
export interface Finish { id: number; time: number }

/** กันออกนอกทางและกันทะลุเสา ใช้เหมือนกันทั้งเซิร์ฟเวอร์และเครื่องผู้เล่น */
export function clampRace(x: number, z: number): [number, number] {
  [x, z] = clampWalk(x, z);
  for (const p of POSTS) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < POST_R) { const k = d > 0.01 ? POST_R / d : 0; x = k ? p.x + dx * k : p.x + POST_R; z = k ? p.z + dz * k : p.z; }
  }
  return [x, z];
}
const legStart = (leg: number) => (leg === 0 ? GRID : outward(leg) ? NEAR_Z + PAST : FAR_Z - PAST);
const legEnd = (leg: number) => (leg === LEGS - 1 ? LINE : outward(leg) ? FAR_Z - PAST : NEAR_Z + PAST);
const legLen = (leg: number) => Math.abs(legEnd(leg) - legStart(leg));
const before = (leg: number) => { let n = 0; for (let i = 0; i < leg; i++) n += legLen(i); return n; };
export const COURSE = before(LEGS);
/** ระยะที่วิ่งมาแล้วตามแนวสนาม */
export function covered(leg: number, z: number) {
  if (leg >= LEGS) return COURSE;
  return before(leg) + Math.max(0, Math.min(legLen(leg), outward(leg) ? legStart(leg) - z : z - legStart(leg)));
}
/** จุดที่ควรมุ่งไปข้างหน้า ใช้กับกล้อง และเป็นแนววิ่งของ AI */
export function ahead(x: number, z: number, leg: number, far = 12): [number, number] {
  const out = outward(leg), post = POSTS[out ? 0 : 1], last = leg === LEGS - 1, nz = z + (out ? -far : far);
  if (!last && Math.abs(z - post.z) < far + 2) { const side = x >= post.x ? 1 : -1, by = post.z + (out ? -5 : 5); return Math.abs(z - post.z) < 5 ? [post.x + side * 2.4, by] : [post.x + side * 3.6, post.z]; }
  return [nz < FAR_Z ? ARENA.x : pathX(Math.min(62, nz)), nz];
}

/** ได้แค่ EXP กับหยก ไม่มีแก่น จะทะลวงขั้นยังต้องไปล้มบอส */
export function raceReward(place: number, people: number, time: number, lv: number): Reward {
  if (!time) return { xp: 0, jade: 0, core: 0 };
  const t = TIERS[tierMax(lv) - 1], k = people < 2 ? 0.1 : [0.22, 0.18, 0.15, 0.12][Math.max(0, Math.min(3, place - 1))];
  return { xp: Math.round(t.xp * k), jade: Math.round(t.jade * k), core: 0 };
}

/** ถ้วยแข่ง: แข่งต่อกันสามสนาม คะแนนตามอันดับ เริ่มจากสนามที่หัวหน้าห้องเลือก แล้วไปฉากที่หน้าตาต่างกัน */
export const CUP = { rounds: 3, pts: [10, 7, 5, 3, 2, 1, 1, 1], rest: 12 } as const;
const ROUTES = [[1, 2, 5], [2, 5, 4], [3, 4, 2], [4, 1, 5], [5, 4, 1], [6, 1, 4], [7, 5, 2], [8, 6, 2]] as const;
export const cupRoute = (stage: number): number[] => [...(ROUTES[stage - 1] ?? ROUTES[0])];
/** places = อันดับในแต่ละสนามที่จบแล้ว 0 คือไม่ถึงเส้นชัยหรือไม่ได้ลง */
export interface CupRow { id: number; places: number[] }
/** n = จำนวนสนามที่จบแล้ว, rows เรียงจากคะแนนรวมสูงสุด, next = อีกกี่มิลลิวินาทีจะเริ่มสนามต่อไป (0 = ไม่ได้นับอยู่) */
export interface Cup { n: number; route: number[]; rows: CupRow[]; next: number }
export const cupPts = (place: number) => CUP.pts[place - 1] ?? 0;
export const cupTotal = (r: CupRow) => r.places.reduce((a, p) => a + cupPts(p), 0);
/** คะแนนเท่ากัน ใครเข้าก่อนในสนามล่าสุดได้อันดับดีกว่า */
export const cupSort = (rows: CupRow[]): CupRow[] => { const late = (r: CupRow) => r.places.at(-1) || 99; return [...rows].sort((a, b) => cupTotal(b) - cupTotal(a) || late(a) - late(b) || a.id - b.id); };
/** โบนัสตอนจบถ้วย รวมสามสนามแล้วแชมป์ได้เท่าล้มบอสหนึ่งรอบ แต่ไม่มีแก่น */
export function cupReward(place: number, people: number, total: number, lv: number): Reward {
  const t = TIERS[tierMax(lv) - 1], k = !total ? 0 : people < 2 ? 0.1 : [0.34, 0.22, 0.14, 0.08][Math.max(0, Math.min(3, place - 1))]; return { xp: Math.round(t.xp * k), jade: Math.round(t.jade * k), core: 0 };
}
/** ตรวจข้อมูลถ้วยที่มาจากเครื่องหัวหน้าห้อง */
export function cleanCup(v: unknown): Cup | null {
  const c = v as Cup | null, int = (n: unknown, lo: number, hi: number) => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
  if (!c || typeof c !== 'object' || !int(c.n, 0, CUP.rounds) || !Array.isArray(c.route) || c.route.length !== CUP.rounds || !c.route.every((s) => int(s, 1, ROUTES.length)) || typeof c.next !== 'number' || !(c.next >= 0 && c.next <= 60_000) || !Array.isArray(c.rows) || c.rows.length > MAX_PARTY) return null;
  if (!c.rows.every((r) => r && int(r.id, 1, 99) && Array.isArray(r.places) && r.places.length === c.n && r.places.every((p) => int(p, 0, MAX_PARTY)))) return null;
  return { n: c.n, route: [...c.route], rows: c.rows.map((r) => ({ id: r.id, places: [...r.places] })), next: c.next };
}

interface Racer {
  id: number; cls: ClassId; bot: boolean; auto: boolean; x: number; z: number; r: number; leg: number; qi: number; dashUntil: number; tripUntil: number; tripAt: number; safeUntil: number; pace: number;
  budget: number; fix: number; time: number; gone: boolean; moving: number; /** AI จะเร่งครั้งถัดไปได้เมื่อไร */ mood: number;
}
const TAU = Math.PI * 2, wrap = (a: number) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, r2 = (v: number) => Math.round(v * 100) / 100;

export class Race {
  t = 0; result: null | 'win' | 'lose' = null;
  private ps: Racer[]; private evs: Ev[] = []; private orb = FULL; private back_: number[] = RACE_ORBS.map(() => 0);
  private strikes: { x: number; z: number; r: number; at: number; k: number }[] = []; private strikeAt: number; private firstAt = 0; private seed: number; private done: Racer[] = [];

  constructor(o: { players: { id: number; cls: ClassId; bot?: boolean }[]; seed: number }) {
    this.seed = o.seed >>> 0; this.strikeAt = COUNT + 4; const n = o.players.length, wide = n > 4 ? Math.ceil(n / 2) : n; // เกินสี่คนตั้งแถวสองแถว ทางหน้าด่านกว้างไม่พอ
    this.ps = o.players.map((p, i) => ({
      id: p.id, cls: p.cls, bot: !!p.bot, auto: false, x: pathX(GRID) + ((i % wide) - ((i < wide ? wide : n - wide) - 1) / 2) * 2.8, z: GRID + (i < wide ? 0 : 2.4), r: Math.PI, leg: 0, qi: DASH.start, dashUntil: 0, tripUntil: 0, tripAt: -9, safeUntil: 0, pace: PACE.ride,
      budget: 1, fix: 0, time: 0, gone: false, moving: -9, mood: COUNT + 1 + i * 0.9,
    }));
  }
  private rnd() { let a = (this.seed = (this.seed + 0x6d2b79f5) | 0); a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
  private get = (id: number) => this.ps.find((p) => p.id === id);
  private get go() { return Math.max(0, COUNT - this.t); }
  private on = (p: Racer) => !p.gone && !p.time;
  private dashing = (p: Racer) => this.t < p.dashUntil;
  private slowed = (p: Racer) => this.t < p.tripUntil;
  private far = (p: Racer) => covered(p.leg, p.z);
  /** ลำดับตอนนี้: คนเข้าเส้นชัยตามลำดับที่เข้า ที่เหลือตามระยะ คนที่ออกไปอยู่ท้าย */
  private rank() { return [...this.done, ...this.ps.filter((p) => !p.time).sort((a, b) => +a.gone - +b.gone || this.far(b) - this.far(a) || a.id - b.id)]; }

  // ---------- คำสั่ง ----------
  move(id: number, x: number, z: number, r: number) {
    const p = this.get(id); if (!p || !this.on(p) || this.result) return;
    if (Number.isFinite(r)) p.r = wrap(r);
    if (this.go > 0) { if (Math.hypot(x - p.x, z - p.z) > 0.05) p.fix++; return; }
    let [tx, tz] = clampRace(x, z), bad = Math.hypot(tx - x, tz - z) > 0.05 || !Number.isFinite(x + z); const d = Math.hypot(tx - p.x, tz - p.z);
    if (d > p.budget + 0.01) { const k = p.budget / d; [tx, tz] = clampRace(p.x + (tx - p.x) * k, p.z + (tz - p.z) * k); bad = true; }
    if (d > 0.01) p.moving = this.t;
    p.budget = Math.max(0, p.budget - d); p.x = tx; p.z = tz; if (bad) p.fix++;
  }
  act(id: number, k: ActKey, r: number) {
    const p = this.get(id); if (!p || !this.on(p) || this.result || k === 'atk') return;
    if (Number.isFinite(r)) p.r = wrap(r); this.dash(p);
  }
  private dash(p: Racer) {
    if (this.go > 0 || p.qi < DASH.cost || this.dashing(p)) return;
    p.qi -= DASH.cost; p.dashUntil = this.t + DASH.time; p.tripUntil = 0; this.evs.push({ e: 'dash', p: p.id });
  }
  revive() { /* ไม่มีใครล้มในโหมดนี้ */ }
  setAuto(id: number, on: boolean) { const p = this.get(id); if (p) p.auto = on; }
  leave(id: number) { const p = this.get(id); if (!p || p.gone || p.time) return; p.gone = true; this.evs.push({ e: 'gone', p: id }); }
  back(id: number) { const p = this.get(id); if (!p || !p.gone || this.result) return; p.gone = false; p.fix++; this.evs.push({ e: 'back', p: id }); }

  // ---------- เดินเวลา ----------
  step(dt: number) {
    if (this.result) return; this.t += dt; if (this.go > 0) return;
    for (const p of this.ps) {
      if (!this.on(p)) continue; p.qi = Math.min(100, p.qi + DASH.drip * dt);
      // เร่งจบหรือเพิ่งสะดุด เครื่องผู้เล่นรู้ช้ากว่า จึงผ่อนให้ครู่หนึ่ง จะได้ไม่โดนดึงกลับ
      p.pace = this.t < p.dashUntil + 0.4 ? PACE.dash : this.slowed(p) && this.t - p.tripAt > 0.4 ? PACE.trip : PACE.ride;
      p.budget = Math.min(Math.max(p.budget, p.pace * 0.8), p.budget + p.pace * 1.12 * dt);
      if (p.bot || p.auto) this.steer(p, dt);
    }
    this.orbs(); this.storm(); this.laps(); this.over();
  }
  private orbs() {
    RACE_ORBS.forEach((_, i) => { if (!(this.orb & (1 << i)) && this.t >= this.back_[i]) this.orb |= 1 << i; });
    const order = this.rank(), n = order.filter((p) => !p.gone).length;
    order.forEach((p, at) => {
      if (!this.on(p)) return;
      RACE_ORBS.forEach((o, i) => {
        if (!(this.orb & (1 << i)) || Math.hypot(o.x - p.x, o.z - p.z) >= ORB_R) return;
        this.orb &= ~(1 << i); this.back_[i] = this.t + REGROW;
        p.qi = Math.min(100, p.qi + (n < 2 ? 25 : 18 + (20 * at) / (n - 1))); // คนตามหลังได้มากกว่า จะได้ลุ้นจนจบ
      });
    });
  }
  /** วงเตือนตกดักหน้าคนวิ่ง คนนำโดนเล็งบ่อยกว่า เร่งอยู่ทะลุได้ */
  private storm() {
    if (this.t >= this.strikeAt) {
      this.strikeAt = this.t + TRIP.every * (0.8 + this.rnd() * 0.5); const run = this.rank().filter(this.on);
      if (run.length) {
        const p = run[Math.floor(this.rnd() ** 1.6 * run.length)], [, az] = ahead(p.x, p.z, p.leg, PACE.ride * TRIP.warn + 1);
        const z = Math.max(FAR_Z + 8, Math.min(NEAR_Z - 12, az)), x = Math.max(pathX(z) - pathHalf(z) + 2, Math.min(pathX(z) + pathHalf(z) - 2, p.x + (this.rnd() - 0.5) * 5));
        const shape: Shape = { s: 'circle', x: r2(x), z: r2(z), r: TRIP.r }; this.strikes.push({ x, z, r: TRIP.r, at: this.t + TRIP.warn, k: Math.floor(this.rnd() * 100) }); this.evs.push({ e: 'warn', id: 0, shape, dur: TRIP.warn, move: 'fall' });
      }
    }
    for (const s of this.strikes.filter((q) => q.at <= this.t)) {
      this.evs.push({ e: 'boom', shape: { s: 'circle', x: r2(s.x), z: r2(s.z), r: s.r }, move: 'fall' });
      for (const p of this.ps) if (this.on(p) && !this.dashing(p) && this.t >= p.safeUntil && Math.hypot(p.x - s.x, p.z - s.z) < s.r) { p.tripAt = this.t; p.tripUntil = this.t + TRIP.time; p.safeUntil = p.tripUntil + TRIP.safe; this.evs.push({ e: 'trip', p: p.id }); }
    }
    this.strikes = this.strikes.filter((q) => q.at > this.t);
  }
  private laps() {
    for (const p of this.ps.filter(this.on).sort((a, b) => this.far(b) - this.far(a) || Math.abs(b.z - LINE) - Math.abs(a.z - LINE))) {
      if (outward(p.leg) ? p.z > legEnd(p.leg) : p.z < legEnd(p.leg)) continue;
      p.leg++;
      if (p.leg >= LEGS) { p.time = Math.round((this.t - COUNT) * 10) / 10; this.done.push(p); if (!this.firstAt) this.firstAt = this.t; this.evs.push({ e: 'home', p: p.id, n: this.done.length }); }
      else if (outward(p.leg)) this.evs.push({ e: 'lap', p: p.id, n: p.leg / 2 + 1 });
    }
  }
  private over() {
    const left = this.ps.filter(this.on), folk = left.filter((p) => !p.bot);
    if (!left.length || (this.firstAt && this.t > this.firstAt + (folk.length ? WAIT : WAIT_AI)) || this.t > COUNT + RACE_LIMIT || (!folk.length && !this.done.some((p) => !p.bot))) {
      this.result = this.done.length ? 'win' : 'lose'; this.evs.push({ e: 'end', win: this.result === 'win' });
    }
  }

  // ---------- AI ----------
  private steer(p: Racer, dt: number) {
    const me = this.far(p), rival = Math.max(0, ...this.ps.filter((q) => !q.bot && !q.gone).map((q) => (q.time ? COURSE : this.far(q)))), gap = me - rival;
    let [ax, az] = ahead(p.x, p.z, p.leg, 9); const s = outward(p.leg) ? -1 : 1, open = Math.abs(p.z - POSTS[outward(p.leg) ? 0 : 1].z) > 15;
    if (open) {
      ax += ((p.id % 4) - 1.5) * 1.8; let best = 99;
      RACE_ORBS.forEach((o, i) => { const f = (o.z - p.z) * s, side = Math.abs(o.x - p.x); if (this.orb & (1 << i) && f > 1 && f < 13 && side < f * 0.9 && f + side < best) { best = f + side; ax = o.x; az = o.z; } });
      // หลบวงเตือนได้ราวสองในสามครั้ง
      const hit = this.strikes.find((q) => q.k > 34 - (p.id % 3) * 6 && (q.z - p.z) * s > -1 && (q.z - p.z) * s < 15 && Math.abs(q.x - p.x) < q.r + 1.2);
      if (hit && !this.dashing(p)) { const h = pathHalf(hit.z) - 1, to = p.x >= hit.x ? 1 : -1, x = hit.x + to * (hit.r + 1.6); ax = Math.abs(x - pathX(hit.z)) < h ? x : hit.x - to * (hit.r + 1.6); az = p.z + s * 6; }
    }
    if (p.bot && open && p.qi >= DASH.cost && this.t > p.mood && gap < 25) { this.dash(p); p.mood = this.t + 1.2 + this.rnd() * 3.4; }
    const want = Math.atan2(ax - p.x, az - p.z); p.r = wrap(p.r + wrap(want - p.r) * Math.min(1, dt * 9));
    const k = !p.bot ? 0.88 : (gap > 12 ? 0.9 : gap < -18 ? 1.02 : 0.957) - (p.id % 3) * 0.012, v = (this.dashing(p) ? PACE.dash : this.slowed(p) ? PACE.trip : PACE.ride) * k * dt;
    [p.x, p.z] = clampRace(p.x + Math.sin(p.r) * v, p.z + Math.cos(p.r) * v); p.moving = this.t;
  }

  // ---------- ส่งออก ----------
  get clock() { return this.done[0]?.time ?? Math.max(0, this.t - COUNT); }
  stats() { return this.ps.map((p) => ({ id: p.id, dealt: 0, healed: 0 })); }
  /** อันดับสุดท้าย คนที่เข้าไม่ทันเวลาเป็น 0 */
  ranks(): Finish[] { return this.rank().map((p) => ({ id: p.id, time: p.time })); }
  drain(): Ev[] { const e = this.evs; this.evs = []; return e; }
  snapshot(): Snap {
    const rank = this.rank();
    return {
      t: r2(this.t), left: Math.max(0, Math.ceil(COUNT + RACE_LIMIT - this.t)), wave: 0, gate: -999, phase: 0, foe: 1, orb: this.orb, es: [],
      ps: this.ps.map((p) => ({
        id: p.id, cls: p.cls, x: r2(p.x), z: r2(p.z), r: r2(p.r), hp: 1, max: 1, st: p.gone ? 'gone' : 'ok', mv: this.on(p) && this.t - p.moving < 0.25 ? 1 : 0, ride: 1, fix: p.fix, rev: 0, helping: 0, auto: p.auto ? 1 : 0,
        guard: 0, pow: 0, sh: 0, cd: { s1: 0, s2: 0, s3: 0, dodge: 0 }, qi: Math.floor(p.qi), form: this.dashing(p) ? 1 : 0,
      })),
      race: { go: r2(this.go), ps: this.ps.map((p) => ({ id: p.id, leg: p.leg, place: rank.indexOf(p) + 1, slow: this.slowed(p) ? 1 : 0, time: p.time })) },
    };
  }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return { ps: this.ps, strikes: this.strikes }; }
}
