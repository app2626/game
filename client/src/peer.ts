/** ห้องปาร์ตี้ผ่านหน้าเกมบน claude.ai: เครื่องคนสร้างห้องคิดกติกา ส่วนทุกคนคุยกันผ่าน "สถานะ" ที่หน้าเว็บแบ่งให้คนที่เปิดอยู่
 *  สถานะอาจข้ามบางค่าหรือมาช้า ทุกข้อความจึงมีเลขลำดับ และส่งซ้ำจนกว่าอีกฝั่งบอกว่าได้รับ */
import { cleanCup } from '../../shared/race';
import { cleanDuelEnd, type Side } from '../../shared/duel';
import { CLASS_IDS, FOES, STAGES, TIERS, type ClassId, type EnemyKind, type Foe } from '../../shared/data';
import { VERSION, cleanName, type ClientMsg, type ServerMsg } from '../../shared/protocol';
import { MAX_PLAYERS, RoomCore } from '../../shared/room';
import { cleanWear } from '../../shared/shop';
import { cleanMod } from '../../shared/mods';
import { cleanTitle } from '../../shared/title';
import type { Ev, Snap } from '../../shared/sim';
import { note, type Handlers, type Link, type Me } from './net';

export interface Peer { readonly peer: string; readonly sameTab: boolean; readonly presence: Readonly<Record<string, unknown>> }
/** เฉพาะส่วนของ claude room ที่เกมใช้ */
export interface Channel {
  presence(patch: Record<string, unknown>): Promise<void>; peers(): readonly Peer[]; connected(): boolean;
  onPeers(on: (c: unknown) => void, err?: (e: { code: string }) => void): () => void;
}
export interface Open { code: string; host: string; n: number; run: boolean }

const LIMIT = 3900, SEND = 50, KEEP = 10_000, KEEP_SNAP = 800, BEAT = 1000, QUIET = 3000, AWAY = 180_000;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE = new RegExp(`^[${ABC}]{6}$`), CONN = /^[a-z0-9]{8}$/;
const rnd = (abc: string, n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join('');
export const newCode = () => rnd(ABC, 6);
const enc = new TextEncoder(), bytes = (v: unknown) => enc.encode(JSON.stringify(v)).length;
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : null);
const mine = (p: Peer) => bag(p.presence.mekha);

// ภาพรวมสนามแบบย่อ สถานะหนึ่งครั้งส่งได้ไม่เกิน 4 KiB
const KINDS: EnemyKind[] = ['leaf', 'lantern', 'wolf', 'boss', 'pearl'], STS = ['ok', 'down', 'gone'] as const;
export const pack = (s: Snap) => [s.t, s.left, s.wave, s.gate, s.phase, s.foe, s.orb,
  s.ps.map((p) => [p.id, CLASS_IDS.indexOf(p.cls), p.x, p.z, p.r, p.hp, p.max, STS.indexOf(p.st), p.mv, p.fix, p.rev, p.helping, p.auto, p.guard, p.pow, p.sh, p.cd.s1, p.cd.s2, p.cd.s3, p.cd.dodge, p.qi, p.form, p.ride]),
  s.es.map((e) => [e.id, KINDS.indexOf(e.k), e.x, e.z, e.r, e.hp, e.max, e.mv]), s.race ? [s.race.go, s.race.ps.map((p) => [p.id, p.leg, p.place, p.slow, p.time])] : 0,
  s.duel ? [s.duel.go, s.duel.n, ...s.duel.wins, s.duel.zone, s.duel.on, s.duel.ps.map((p) => [p.id, p.side, p.slow, p.hold])] : 0];
type Row = number[];
const row = (v: unknown, n: number): v is Row => Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x));
export function unpack(v: unknown): Snap | null {
  if (!Array.isArray(v) || v.length !== 11 || !row(v.slice(0, 7), 7) || !FOES[v[5] as Foe] || !Array.isArray(v[7]) || !Array.isArray(v[8])) return null;
  if (!v[7].every((p) => row(p, 23) && CLASS_IDS[p[1]] && STS[p[7]]) || !v[8].every((e) => row(e, 8) && KINDS[e[1]])) return null;
  const b = (n: number) => (n ? 1 : 0) as 0 | 1, q = v[9]; if (q !== 0 && !(Array.isArray(q) && typeof q[0] === 'number' && Array.isArray(q[1]) && q[1].every((p) => row(p, 5)))) return null;
  const d = v[10]; if (d !== 0 && !(Array.isArray(d) && d.length === 7 && row(d.slice(0, 6), 6) && Array.isArray(d[6]) && d[6].every((p) => row(p, 4)))) return null;
  return {
    t: v[0], left: v[1], wave: v[2], gate: v[3], phase: v[4], foe: v[5] as Foe, orb: v[6],
    ps: (v[7] as Row[]).map((p) => ({ id: p[0], cls: CLASS_IDS[p[1]], x: p[2], z: p[3], r: p[4], hp: p[5], max: p[6], st: STS[p[7]], mv: b(p[8]), fix: p[9], rev: p[10], helping: b(p[11]), auto: b(p[12]), guard: b(p[13]), pow: b(p[14]), sh: p[15], cd: { s1: p[16], s2: p[17], s3: p[18], dodge: p[19] }, qi: p[20], form: b(p[21]), ride: b(p[22]) })),
    es: (v[8] as Row[]).map((e) => ({ id: e[0], k: KINDS[e[1]], x: e[2], z: e[3], r: e[4], hp: e[5], max: e[6], mv: b(e[7]) })),
    ...(q !== 0 && { race: { go: q[0], ps: (q[1] as Row[]).map((p) => ({ id: p[0], leg: p[1], place: p[2], slow: b(p[3]), time: p[4] })) } }),
    ...(d !== 0 && { duel: { go: d[0], n: d[1], wins: [d[2], d[3]], zone: d[4], on: b(d[5]), ps: (d[6] as Row[]).map((p) => ({ id: p[0], side: b(p[1]), slow: b(p[2]), hold: b(p[3]) })) } }),
  };
}

/** ห้องที่เพื่อนเปิดรออยู่ตอนนี้ */
export function openRooms(ch: Channel): Open[] {
  const out: Open[] = [];
  for (const p of ch.peers()) {
    const m = mine(p), o = m && bag(m.o); if (p.sameTab || !m || !o || m.k !== 'h' || m.v !== VERSION || typeof m.r !== 'string' || !CODE.test(m.r)) continue;
    const host = cleanName(o.name), n = Number(o.n); if (host && n >= 1 && n <= MAX_PLAYERS && !out.some((x) => x.code === m.r)) out.push({ code: m.r, host, n, run: o.run === true });
  }
  return out;
}

/** ใครเป็นเจ้าของสถานะของหน้านี้อยู่ ห้องเก่าจะได้ไม่ทับห้องใหม่ */
const owner = new WeakMap<Channel, object>();
const put = (ch: Channel, who: object, v: Bag | null) => { if (owner.get(ch) === who) ch.presence({ mekha: v }).catch(() => {}); };

/** เอฟเฟกต์ที่หายได้โดยผู้เล่นไม่เสียเปรียบ */
const MINOR = new Set<Ev['e']>(['hit', 'heal', 'hurt', 'block', 'cast', 'dodge', 'bind', 'crack', 'ink']);
interface Item { n: number; at: number; src: unknown; to: string[]; m: Bag; ev?: Ev[]; s?: unknown }
/** คนสร้างห้อง */
export class HostLink implements Link {
  private core: RoomCore; private log: Item[] = []; private n = 0; private done = false; private dirty = true; private sentAt = 0; private beat = 0; private away = false;
  /** คนที่ต่ออยู่ ชื่อช่อง = peer|รหัสการต่อ */
  private live = new Map<string, { c: string; peer: string; last: number; ack: number }>(); private dead = new Set<string>();
  private room: Extract<ServerMsg, { t: 'room' }> | null = null; private timer: ReturnType<typeof setInterval>; private off: () => void;
  constructor(private ch: Channel, public code: string, private me: Me, private h: Handlers, private now: () => number = () => performance.now()) {
    owner.set(ch, this);
    this.core = new RoomCore({ now: this.now, send: (c, m) => (c === 'me' ? this.own(m) : this.push(c, m)), close: (c) => { const l = this.live.get(c); if (l) { this.live.delete(c); this.dead.add(c); } } });
    this.core.open('me'); this.core.message('me', JSON.stringify({ t: 'hi', v: VERSION, ...me })); h.state('on');
    this.off = ch.onPeers(() => this.peers(), () => this.fail()); this.peers();
    this.timer = setInterval(() => this.step(), SEND); this.flush();
  }
  private fail() { if (this.done) return; this.stop(); this.h.end('net'); }
  private own(m: ServerMsg) {
    if (m.t === 'room') { this.room = m; this.dirty = true; }
    queueMicrotask(() => { if (this.done) return; if (m.t === 'close') { this.dirty = true; this.room = null; this.flush(); this.stop(); this.h.end(m.why); } else this.h.msg(m); });
  }
  private push(conn: string, m: ServerMsg) {
    const c = this.live.get(conn)?.c; if (!c) return; this.dirty = true;
    // ข้อความเดียวกันที่ส่งให้หลายคน เก็บครั้งเดียว
    const src: unknown = m.t === 'room' ? m.members : m, tail = this.log.at(-1);
    if (tail && tail.src === src) { tail.to.push(c); if (m.t === 'room') (tail.m.ids as Bag)[c] = m.you; return; }
    const it: Item = { n: ++this.n, at: this.now(), src, to: [c], m: { t: m.t } };
    if (m.t === 'room') it.m = { t: 'room', host: m.host, phase: m.phase, tier: m.tier, stage: m.stage, mod: m.mod, race: m.race, cup: m.cup, tour: m.tour, duel: m.duel, pair: m.pair, members: m.members, ids: { [c]: m.you } }; else if (m.t === 's') { it.ev = m.ev; it.s = pack(m.s); } else it.m = { ...m };
    this.log.push(it);
  }
  private peers() {
    if (this.done) return; const seen = new Set<string>();
    for (const p of this.ch.peers()) {
      const m = mine(p); if (p.sameTab || !m || m.r !== this.code || typeof m.c !== 'string' || !CONN.test(m.c)) continue;
      const conn = `${p.peer}|${m.c}`; if (this.dead.has(conn)) continue;
      if (m.k !== 'g') { if (this.live.has(conn)) this.core.message(conn, '{"t":"bye"}'); continue; }
      seen.add(conn); let l = this.live.get(conn);
      if (!l) { l = { c: m.c, peer: p.peer, last: 0, ack: 0 }; this.live.set(conn, l); this.core.open(conn); const hi: Bag = { ...bag(m.hi), t: 'hi' };
        // เปิดอีกแท็บในเครื่องเดียวกับหัวหน้าห้อง นับเป็นอีกคน ไม่ให้แย่งที่หัวหน้า
        if (hi.key === this.me.key) hi.key = [...m.c].map((x) => x.charCodeAt(0).toString(16)).join('').padEnd(32, '0'); this.core.message(conn, JSON.stringify(hi)); }
      if (typeof m.ack === 'number') l.ack = Math.max(l.ack, m.ack);
      if (Array.isArray(m.q)) for (const q of m.q.slice(0, 64)) if (Array.isArray(q) && typeof q[0] === 'number' && q[0] > l.last) { l.last = q[0]; this.dirty = true; if (this.live.has(conn)) this.core.message(conn, JSON.stringify(q[1] ?? null)); }
    }
    for (const conn of [...this.live.keys()]) if (!seen.has(conn)) { this.live.delete(conn); this.core.drop(conn); }
  }
  /** หัวหน้าห้องสลับไปแอปอื่น มือถือจะหยุดหน้าเว็บ จึงบอกเพื่อนก่อนแล้วพักเกมไว้ให้ทุกคน */
  pause(on: boolean) { if (this.done || on === this.away) return; this.away = on; this.flush(); }
  private step() { if (this.done) return; if (!this.away) this.core.tick(); if (this.done) return; const t = this.now(); if (this.dirty || t - this.sentAt > BEAT) this.flush(); }
  private flush() {
    const t = this.now(); this.sentAt = t; this.dirty = false;
    const low = Math.min(Infinity, ...[...this.live.values()].map((l) => l.ack)), rooms = this.log.filter((i) => i.m.t === 'room').at(-1), snap = this.log.filter((i) => i.s).at(-1);
    this.log = this.log.filter((i) => i === rooms || (i.n > low || i.m.t === 'close') && t - i.at < (i.s || i.ev ? KEEP_SNAP : KEEP));
    // รายชื่อห้องก้อนใหม่แทนก้อนเก่าได้ทั้งก้อน แปดคนกดพร้อมไล่กันจะได้ไม่ล้น
    const told = new Set<string>(); this.log = this.log.reverse().filter((i) => { if (i.m.t !== 'room') return true; const fresh = i.to.some((c) => !told.has(c)); i.to.forEach((c) => told.add(c)); return fresh; }).reverse();
    /** lean = ก้อนเก่ากี่ก้อนที่เหลือแค่เหตุการณ์สำคัญ (วงเตือน ล้ม ชนะ), skip = กี่ก้อนที่ทิ้งทั้งก้อน */
    let lone = false; const wire = (lean: number, skip = 0) => { let k = 0, j = 0; return this.log.filter((i) => !(lone && i === rooms) && !(i.ev && i !== snap && k++ < skip)).map((i) => (i.ev && i !== snap && j++ < lean ? { ...i, ev: i.ev.filter((e) => !MINOR.has(e.e)) } : i)).map((i) => [i.n, i.to.join(), i.ev ? (i.n === snap?.n ? { t: 's', s: i.s, ev: i.ev } : { t: 's', ev: i.ev }) : i.m]); };
    const v: Bag = { k: 'h', v: VERSION, r: this.code, b: ++this.beat, z: this.away ? 1 : 0, o: this.room && { name: this.me.name, n: this.room.members.filter((m) => !m.bot).length, run: this.room.phase === 'run' }, ack: Object.fromEntries([...this.live.values()].map((l) => [l.c, l.last])), log: wire(0) };
    // ห้องแปดคน รายชื่ออย่างเดียวก็เกินพันไบต์ ทุกคนรับแล้วไม่ต้องส่งซ้ำ คนมาใหม่ได้ก้อนใหม่ของตัวเองอยู่แล้ว
    if (bytes({ mekha: v }) > LIMIT && rooms && rooms.n <= low) { lone = true; v.log = wire(0); }
    // ใหญ่เกินให้ทิ้งเอฟเฟกต์เก่าก่อน ตำแหน่งกับเลือดล่าสุดยังอยู่ครบ
    for (let lean = 1; bytes({ mekha: v }) > LIMIT && lean < 20; lean++) v.log = wire(lean);
    for (let skip = 1; bytes({ mekha: v }) > LIMIT && skip < 20; skip++) v.log = wire(20, skip);
    if (bytes({ mekha: v }) > LIMIT) v.log = (v.log as unknown[][]).map((i) => { const m = bag(i[2])!; return m.ev ? [i[0], i[1], { ...m, ev: (m.ev as Ev[]).filter((e) => e.e !== 'hit' && e.e !== 'heal').slice(0, 14) }] : i; });
    put(this.ch, this, v);
  }
  send(m: ClientMsg) { if (this.done || m.t === 'ping') return; note(this.me, m); this.core.message('me', JSON.stringify(m)); }
  private stop() { this.done = true; clearInterval(this.timer); this.off(); }
  close() { if (this.done) return; this.stop(); put(this.ch, this, { k: 'x', r: this.code }); }
  /** สำหรับทดสอบเท่านั้น */
  get debug() { return this.core.debug; }
}

/** คนที่เข้าห้องของเพื่อน */
export class GuestLink implements Link {
  private c = rnd('abcdefghijkmnpqrstuvwxyz23456789', 8); private q: [number, ClientMsg][] = []; private n = 0; private last = 0; private ev: Ev[] = [];
  private host = ''; private seen: unknown = null; private heard: number; private sentAt = -1e9; private dirty = true; private ever = false; private lost = 0; private away = false; private done = false; private born: number; private timer: ReturnType<typeof setInterval>; private off: () => void;
  constructor(private ch: Channel, public code: string, private me: Me, private h: Handlers, private now: () => number = () => performance.now()) {
    owner.set(ch, this); this.heard = this.born = now(); this.off = ch.onPeers(() => this.peers(), () => this.finish('net')); this.timer = setInterval(() => this.step(), SEND); this.flush(); this.peers();
  }
  private peers() {
    if (this.done) return; const all = this.ch.peers(), at = (p: Peer) => { const m = mine(p); return !p.sameTab && m && m.r === this.code ? m : null; };
    const p = this.host ? all.find((x) => x.peer === this.host) : all.find((x) => at(x)?.k === 'h'); if (!p) return;
    const m = at(p); if (!m || m.k === 'x') { if (this.host) this.finish('left'); return; }
    if (m.k !== 'h' || m === this.seen) return; if (m.v !== VERSION) return this.finish('version');
    this.host = p.peer; this.seen = m; this.heard = this.now(); const z = m.z === 1; if (this.ever && (this.lost || z !== this.away)) this.h.state(z ? 'away' : 'on'); this.away = z; if (this.ever) this.lost = 0;
    const ack = bag(m.ack)?.[this.c]; if (typeof ack === 'number') this.q = this.q.filter((x) => x[0] > ack);
    if (Array.isArray(m.log)) for (const i of m.log) { if (this.done) return; if (!Array.isArray(i) || typeof i[0] !== 'number' || i[0] <= this.last || typeof i[1] !== 'string') continue; this.last = i[0]; this.dirty = true; const b = bag(i[2]); if (b && i[1].split(',').includes(this.c)) try { this.take(b); } catch (e) { console.error(e); } }
  }
  private take(b: Bag) {
    if (b.t === 'room') {
      const you = bag(b.ids)?.[this.c]; if (typeof you !== 'number' || !Array.isArray(b.members) || typeof b.host !== 'number' || (b.phase !== 'run' && b.phase !== 'lobby')) return;
      const members = b.members.map(bag).flatMap((x) => { const name = cleanName(x?.name); return x && name && typeof x.id === 'number' && CLASS_IDS.includes(x.cls as ClassId) ? [{ id: x.id, name, cls: x.cls as ClassId, lv: typeof x.lv === 'number' ? x.lv : 1, wear: cleanWear(x.wear), title: cleanTitle(x.title), ready: x.ready === true, on: x.on === true, run: x.run === true, ...(x.bot === true && { bot: true }), ...((x.side === 0 || x.side === 1) && { side: x.side as Side }) }] : []; });
      if (!members.some((x) => x.id === you)) return; if (!this.ever) { this.ever = true; this.lost = 0; this.h.state(this.away ? 'away' : 'on'); }
      return this.h.msg({ t: 'room', you, host: b.host, phase: b.phase, tier: TIERS[Number(b.tier) - 1] ? Number(b.tier) : 1, stage: STAGES[Number(b.stage) - 1] ? Number(b.stage) : 1, mod: cleanMod(b.mod), race: b.race === true, cup: b.cup === true, tour: cleanCup(b.tour), duel: b.duel === true, pair: Number(b.pair) || 0, members });
    }
    if (b.t === 's') { if (Array.isArray(b.ev)) this.ev.push(...(b.ev as Ev[])); const s = unpack(b.s); if (s) { const ev = this.ev; this.ev = []; this.h.msg({ t: 's', s, ev }); } return; }
    if (b.t === 'close') return this.finish(typeof b.why === 'string' ? (b.why as 'full') : 'net');
    if (b.t === 'end' && b.tour !== undefined) { const c = cleanCup(b.tour); if (c) b = { ...b, tour: c }; else { b = { ...b }; delete b.tour; } }
    if (b.t === 'end' && b.duel !== undefined) { const d = cleanDuelEnd(b.duel); b = { ...b }; if (d) b.duel = d; else delete b.duel; }
    if (b.t === 'start' || b.t === 'end' && (b.rank === undefined || Array.isArray(b.rank) && b.rank.every((x) => bag(x) && Number.isFinite(bag(x)!.id) && Number.isFinite(bag(x)!.time))) && Array.isArray(b.stats) && typeof b.win === 'boolean' && TIERS[Number(b.tier) - 1] || (b.t === 'say' || b.t === 'emote') && typeof b.i === 'number') this.h.msg(b as unknown as ServerMsg);
  }
  private step() {
    if (this.done) return; const t = this.now(), quiet = t - this.heard > QUIET;
    if (!this.ever && t - this.born > 15_000) return this.finish(this.host ? 'net' : 'gone');
    if (quiet && this.ever && !this.lost) { this.lost = t; this.q = []; if (!this.away) this.h.state('retry'); }
    if (this.lost && t - this.lost > (this.away ? AWAY : 45_000)) return this.finish('left');
    if (this.dirty || t - this.sentAt > BEAT) this.flush();
  }
  private flush() { this.sentAt = this.now(); this.dirty = false; put(this.ch, this, { k: 'g', r: this.code, c: this.c, hi: { v: VERSION, ...this.me }, ack: this.last, q: this.q }); }
  send(m: ClientMsg) {
    if (this.done || m.t === 'ping') return; note(this.me, m); if (this.lost) return;
    const tail = this.q.at(-1); if (m.t === 'mv' && tail?.[1].t === 'mv') this.q.pop(); if (this.q.length >= 40) this.q.shift(); this.q.push([++this.n, m]); this.dirty = true;
  }
  private stop() { this.done = true; clearInterval(this.timer); this.off(); put(this.ch, this, { k: 'x', r: this.code, c: this.c }); }
  private finish(why: Parameters<Handlers['end']>[0]) { if (this.done) return; this.stop(); this.h.end(why); }
  close() { if (!this.done) this.stop(); }
}

/** ช่องทางของหน้าเว็บ หรือ null ถ้าหน้านี้ใช้ไม่ได้ */
export async function openChannel(): Promise<Channel | null> {
  const c = (window as unknown as { claude?: { use?(n: string): Promise<unknown> } }).claude;
  try { return ((await c?.use?.('room')) as Channel | null) ?? null; } catch { return null; }
}
