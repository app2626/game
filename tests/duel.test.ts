import { describe, expect, it } from 'vitest';
import { pack, unpack } from '../client/src/peer';
import { CLASS_IDS, INK, SPEED, type ClassId } from '../shared/data';
import { DUEL, Duel, PVP, clampDuel, cleanDuelEnd, duelReward, duelStats, fillOf, sidesOf, winnerOf } from '../shared/duel';
import { VERSION, parseClientMsg, type ServerMsg } from '../shared/protocol';
import { rewardOf } from '../shared/progress';
import { RoomCore } from '../shared/room';
import type { Ev } from '../shared/sim';
import { TITLES, award } from '../shared/title';
import { ARENA } from '../shared/world';

const A = ARENA, open = (a: ClassId[], b: ClassId[], bot = false) => new Duel({ seed: 7, players: [...a.map((cls, i) => ({ id: i + 1, cls, bot, side: 0 as const })), ...b.map((cls, i) => ({ id: i + 11, cls, bot, side: 1 as const }))] });
const run = (d: Duel, s: number) => { const ev: Ev[] = []; for (let i = 0; i < s * 10; i++) { d.step(0.1); ev.push(...d.drain()); } return ev; };
/** เริ่มยกทันที วางสองฝั่งห่างกัน gap เมตร */
const face = (a: ClassId[], b: ClassId[], gap = 2) => { const d = open(a, b); d.debug.begin(); d.debug.ps.forEach((p) => { p.z = A.z + (p.side ? -gap / 2 : gap / 2); }); return d; };

describe('กติกาประลอง', () => {
  it('แบ่งข้างและเติม AI ให้ครบคู่เสมอ', () => {
    expect(sidesOf(2, 2)).toEqual([0, 1]); expect(sidesOf(4, 0)).toEqual([0, 0, 1, 1]); expect(sidesOf(4, 1)).toEqual([0, 1, 0, 1]); expect(sidesOf(4, 2)).toEqual([0, 1, 1, 0]);
    expect([fillOf(1, 0), fillOf(1, 1), fillOf(1, 3), fillOf(2, 0), fillOf(2, 3), fillOf(3, 0), fillOf(4, 3), fillOf(8, 4)]).toEqual([1, 1, 3, 0, 4, 1, 4, 0]);
    for (const n of [6, 8]) for (const k of [0, 1, 2]) { const s = sidesOf(n, k); expect(s).toHaveLength(n); expect(s.filter((x) => x)).toHaveLength(n / 2); } expect(new Set([0, 1, 2].map((k) => sidesOf(8, k).join())).size).toBe(3);
  });
  it('นับถอยหลังก่อน ขยับหรือตีไม่ได้จนกว่าจะเริ่ม', () => {
    const d = open(['sword'], ['bow']), [p] = d.debug.ps, z = p.z; run(d, 1); d.move(1, p.x, z - 1, 0); d.act(1, 's1', 0); expect(p.z).toBe(z); expect(d.snapshot().duel!.go).toBeGreaterThan(2); expect(d.drain()).toEqual([]);
    expect(run(d, 3).some((e) => e.e === 'round' && e.n === 1)).toBe(true); d.move(1, p.x, z - 0.4, 0); expect(p.z).toBeCloseTo(z - 0.4);
  });
  it('เสือหมึกกัดคนที่ยืนนิ่ง แต่คนที่เดินไม่หยุดหลบได้ และหายเมื่อเจ้าของล้ม', () => {
    const hits = (walk: boolean) => { const d = face(['brush'], ['sword'], 6), foe = d.debug.ps[1]; foe.hp = foe.max = 1e6; d.act(1, 's2', Math.PI); let n = 0, w = 0; for (let i = 0; i < 90; i++) { if (walk) { w += 0.55 / 5; d.move(11, A.x + Math.sin(w) * 5, A.z - Math.cos(w) * 5, 0); } d.step(0.1); n += d.drain().filter((e) => e.e === 'hurt' || (e.e === 'hit' && e.id === 11)).length; } return n; };
    const still = hits(false); expect(still).toBeGreaterThanOrEqual(INK.beast.time / INK.beast.gap - 2); expect(hits(true)).toBeLessThan(still / 2);
    const d = face(['brush', 'bow'], ['sword'], 6), me = d.debug.ps[0]; d.act(1, 's2', Math.PI); run(d, 1); me.st = 'down'; me.hp = 0; expect(run(d, 2).filter((e) => e.e === 'ink')).toEqual([]);
  });
  it('ทุกสายทำให้อีกฝั่งเจ็บได้ทุกท่าโจมตี แต่ไม่โดนพวกเดียวกัน', () => {
    for (const c of CLASS_IDS) for (const k of ['atk', 's1', 's2', 's3', 'form'] as const) {
      if (['sword.s2', 'fan.s1', 'fan.s3', 'qin.s2'].includes(`${c}.${k}`)) continue; const d = face([c, 'bow'], ['sword', 'sword']), [me, pal, foe] = d.debug.ps; pal.x = foe.x; pal.z = foe.z; d.debug.ps[3].x = foe.x + 6; me.qi = 100;
      d.act(1, k, Math.PI); run(d, 2.5); expect(foe.hp, `${c}.${k}`).toBeLessThan(foe.max); expect(pal.hp).toBe(pal.max);
    }
  });
  it('ท่าสนับสนุนได้เฉพาะทีมตัวเอง และรักษาคู่หูได้น้อยกว่าตัวเอง', () => {
    const d = face(['fan', 'sword'], ['qin', 'sword']), [f, pal, q, foe] = d.debug.ps; for (const p of d.debug.ps) p.hp = 1000; d.act(1, 's1', 0); expect(f.hp).toBeGreaterThan(pal.hp); expect(pal.hp).toBeGreaterThan(1000); expect([q.hp, foe.hp]).toEqual([1000, 1000]);
    d.act(11, 's2', 0); expect(foe.shield).toBeGreaterThan(0); expect(pal.shield).toBe(0);
  });
  it('กลิ้งหลบถูกจังหวะไม่เจ็บ', () => { const d = face(['qin'], ['sword'], 6), foe = d.debug.ps[1]; d.act(1, 's3', Math.PI); run(d, 0.7); d.act(11, 'dodge', 0); const ev = run(d, 0.5); expect(foe.hp).toBe(foe.max); expect(ev.some((e) => e.e === 'dodge' && e.p === 11)).toBe(true); expect(foe.holdUntil).toBe(0); });
  it('ชะงักแล้วขยับและออกท่าไม่ได้ แต่ชะงักซ้ำทันทีไม่ได้', () => {
    const d = face(['qin'], ['sword']), foe = d.debug.ps[1]; d.debug.stun(foe, 1); const z = foe.z; d.move(11, foe.x, z - 0.5, 0); d.act(11, 'atk', 0); expect(foe.z).toBe(z); expect(d.drain().filter((e) => e.e === 'cast')).toEqual([]);
    run(d, 1.2); d.debug.stun(foe, 1); expect(d.snapshot().duel!.ps[1].hold).toBe(0); run(d, PVP.calm); d.debug.stun(foe, 1); expect(d.snapshot().duel!.ps[1].hold).toBe(1);
  });
  it('วงหดแล้วคนนอกวงเลือดลด คนในวงไม่เป็นไร', () => {
    const d = face(['sword'], ['sword']), [a, b] = d.debug.ps; a.z = A.z + 13; b.z = A.z; run(d, DUEL.shrink); expect(a.hp).toBe(a.max); const ev = run(d, 12); expect(a.hp).toBeLessThan(a.max); expect(b.hp).toBe(b.max); expect(ev.some((e) => e.e === 'hurt' && e.p === 1)).toBe(true); expect(d.snapshot().duel!.zone).toBeLessThan(DUEL.r);
  });
  it('ชนะสองยกแล้วจบ เริ่มยกใหม่เลือดเต็ม แต่ปราณสะสมต่อ', () => {
    const d = face(['sword'], ['bow']), [a, b] = d.debug.ps; a.qi = 40; b.hp = 1; d.act(1, 'atk', Math.PI); const ev = run(d, 0.4); expect(ev).toContainEqual({ e: 'down', p: 11, by: 1 }); expect(ev).toContainEqual({ e: 'point', side: 0 }); expect(d.result).toBeNull();
    run(d, DUEL.rest + DUEL.go + 0.2); expect(d.snapshot().duel).toMatchObject({ n: 2, wins: [1, 0], on: 1 }); expect([b.hp, b.st, a.qi >= 40]).toEqual([b.max, 'ok', true]); b.z = a.z - 2; b.x = a.x; b.hp = 1; d.act(1, 'atk', Math.PI); run(d, 0.4);
    expect(d.result).toBe('win'); expect(d.outcome()).toEqual({ wins: [2, 0], rows: [{ id: 1, side: 0, kos: 2, downs: 0 }, { id: 11, side: 1, kos: 0, downs: 2 }] }); expect(winnerOf(d.outcome())).toBe(0);
  });
  it('แบบ 2 ต่อ 2 ล้มคนเดียวยังไม่จบยก', () => { const d = face(['sword', 'bow'], ['bow', 'fan']), foe = d.debug.ps[2]; foe.hp = 1; d.debug.ps[3].x += 8; d.act(1, 'atk', Math.PI); const ev = run(d, 0.4); expect(ev.some((e) => e.e === 'down')).toBe(true); expect(ev.some((e) => e.e === 'point')).toBe(false); });
  it('หมดเวลาตัดสินด้วยเลือดที่เหลือ', () => { const d = face(['sword'], ['sword']), [a, b] = d.debug.ps; a.x = b.x = A.x; a.z = b.z = A.z; b.hp = b.max / 2; const ev = run(d, DUEL.time + 0.2); expect(ev).toContainEqual({ e: 'point', side: 0 }); });
  it('สู้ไม่จบไม่สิ้นก็ต้องจบภายในจำนวนยกสูงสุด', () => { const d = open(['sword'], ['sword']); d.debug.ps[0].x = A.x; for (let i = 0; i < 6000 && !d.result; i++) { d.step(0.1); for (const p of d.debug.ps) { p.x = A.x; p.z = A.z; } } expect(d.result).toBeTruthy(); expect(d.snapshot().duel!.n).toBe(DUEL.max); expect(winnerOf(d.outcome())).toBe(-1); });
  it('เดินเร็วเกินหรือออกนอกลานไม่ได้', () => {
    const d = face(['sword'], ['bow'], 10), [p] = d.debug.ps, x0 = p.x, fix = p.fix; d.move(1, x0 + 9, p.z, 0); expect(p.x - x0).toBeLessThan(1.1); expect(p.fix).toBeGreaterThan(fix); const x1 = p.x; for (let i = 0; i < 10; i++) { d.step(0.1); d.move(1, p.x + 3, p.z, 0); } expect(p.x - x1).toBeLessThan(SPEED * 1.35);
    const [x, z] = clampDuel(A.x + 99, A.z); expect(Math.hypot(x - A.x, z - A.z)).toBeCloseTo(DUEL.r); expect(clampDuel(NaN, 0)).toEqual([A.x, A.z]);
  });
  it('ทั้งฝั่งออกจากห้อง อีกฝั่งชนะ', () => { const d = face(['sword', 'bow'], ['bow', 'fan']); d.leave(11); run(d, 0.2); expect(d.result).toBeNull(); d.leave(12); run(d, 0.2); expect(d.result).toBe('win'); expect(winnerOf(d.outcome())).toBe(0); });
  it('ตำแหน่งยืนไม่ทำให้ฝั่งไหนได้เปรียบ', () => { let w = 0; for (let i = 0; i < 40; i++) { const d = new Duel({ seed: 5 + i * 31, skill: 0.7, players: [{ id: 1, cls: 'bow', bot: true, side: 0 }, { id: 2, cls: 'bow', bot: true, side: 1 }] }); while (!d.result) d.step(0.1); w += +(winnerOf(d.outcome()) === 0); } expect(w).toBeGreaterThan(9); expect(w).toBeLessThan(31); });
  it('Auto หลีกให้เมื่อคนขยับเอง', () => { const d = face(['sword'], ['sword'], 12), [p] = d.debug.ps; d.setAuto(1, true); run(d, 0.3); const z = p.z; expect(z).toBeLessThan(A.z + 6); d.move(1, p.x, p.z + 0.3, 0); const at = p.z; d.step(0.1); expect(p.z).toBe(at); });
});

describe('รางวัลและฉายา', () => {
  it('ชนะได้มากกว่าแพ้ ไม่มีแก่น น้อยกว่าล้มบอส และจบเร็วผิดปกติไม่ได้อะไร', () => {
    const [w, t, l] = [true, null, false].map((x) => duelReward(x, 100, 1)); expect(w.xp).toBeGreaterThan(t.xp); expect(t.xp).toBeGreaterThan(l.xp); expect(l.xp).toBeGreaterThan(0); expect(w.core).toBe(0); expect(w.xp).toBeLessThan(rewardOf(true, 1).xp * 0.4); expect(duelReward(true, 5, 40)).toEqual({ xp: 0, jade: 0, core: 0 });
  });
  it('ฉายาประลองไม่ปนกับล้มบอส', () => {
    const base = { win: true, stage: 1, tier: 6, cls: 'sword' as const, friends: 3, ai: 0, time: 90, hurts: 0, revives: 9, mod: 1 }, names = (r: object) => award({ lv: 1, w: 0, tt: 0, tw: 0 }, [{ ...base, ...r }]).got.map((n) => TITLES[n - 1].name);
    expect(names({ duel: { clean: true, rivals: 1 } })).toEqual(['เจ้าลานประลอง', 'หนึ่งในใต้หล้า']); expect(names({ duel: { clean: false, rivals: 0 } })).toEqual([]); expect(names({ win: false, duel: { clean: true, rivals: 1 } })).toEqual([]);
  });
  it('ตรวจผลที่มาจากเครื่องอื่น', () => { const ok = { wins: [2, 1], rows: [{ id: 1, side: 0, kos: 2, downs: 1 }] }; expect(cleanDuelEnd({ ...ok, x: 1 })).toEqual(ok); for (const bad of [null, {}, { ...ok, wins: [9, 0] }, { ...ok, rows: [{ id: 1, side: 2, kos: 0, downs: 0 }] }, { ...ok, rows: 'x' }]) expect(cleanDuelEnd(bad)).toBeNull(); });
});

describe('ห้องโหมดประลอง', () => {
  const setup = (n = 2) => {
    let now = 1000; const box: Record<string, ServerMsg[]> = {}, room = new RoomCore({ send: (c, m) => (box[c] ??= []).push(structuredClone(m)), close: () => {}, now: () => now, seed: () => 7 });
    const say = (c: string, m: object) => room.message(c, JSON.stringify(m)), last = <T extends ServerMsg['t']>(c: string, t: T) => box[c]?.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t).at(-1);
    const enter = (c: string, lv = 1) => { room.open(c); say(c, { t: 'hi', v: VERSION, key: c.repeat(32), name: `เพื่อน${c}`, cls: 'bow', g: { lv, st: 0, w: 0 } }); }; for (let i = 1; i <= n; i++) enter(String(i), i === 1 ? 10 : 1);
    const go = () => { for (let i = 2; i <= n; i++) say(String(i), { t: 'ready', on: true }); say('1', { t: 'start' }); }; return { room, say, last, enter, go, wait: (ms: number) => { for (let i = 0; i < ms / 100; i++) { now += 100; room.tick(); } } };
  };
  it('หัวหน้าห้องเปิดได้คนเดียว และสลับกับแข่งควบไม่ให้เปิดพร้อมกัน', () => {
    const { say, last } = setup(); say('2', { t: 'duel', on: true }); expect(last('1', 'room')!.duel).toBe(false); say('1', { t: 'race', on: true }); say('1', { t: 'duel', on: true }); expect(last('2', 'room')).toMatchObject({ duel: true, race: false }); say('1', { t: 'race', on: true }); expect(last('2', 'room')).toMatchObject({ duel: false, race: true });
  });
  it('สองคนสู้กันแบบ 1 ต่อ 1 พลังเท่ากันแม้เลเวลต่างกัน แล้วกลับห้องได้', () => {
    const g = setup(); g.say('1', { t: 'duel', on: true }); expect(g.last('2', 'room')!.members.map((m) => m.side)).toEqual([0, 1]); g.go(); g.wait(500); const s = g.last('2', 's')!.s; expect(s.ps.map((p) => p.max)).toEqual([duelStats('bow').hp, duelStats('bow').hp]);
    for (const c of ['1', '2']) g.say(c, { t: 'auto', on: true }); for (let i = 0; i < 60 && !g.last('1', 'end'); i++) g.wait(10_000); const e = g.last('1', 'end')!; expect(Math.max(...e.duel!.wins)).toBe(2); expect(e.stats).toHaveLength(2); expect(g.last('1', 'room')).toMatchObject({ phase: 'lobby', duel: true });
  });
  it('2 ต่อ 2 เติม AI และสลับคู่ได้ สามคนได้ AI หนึ่งตัว', () => {
    const g = setup(); g.say('1', { t: 'duel', on: true }); g.say('1', { t: 'bots', n: 2 }); const sides = () => g.last('2', 'room')!.members.map((m) => m.side); expect(sides()).toEqual([0, 0, 1, 1]); g.say('1', { t: 'pair', n: 1 }); expect(sides()).toEqual([0, 1, 0, 1]); g.go(); g.wait(300); expect(g.last('1', 's')!.s.duel!.ps.map((p) => p.side)).toEqual([0, 1, 0, 1]); expect(sides()).toEqual([0, 1, 0, 1]);
    const h = setup(3); h.say('1', { t: 'duel', on: true }); expect(h.last('1', 'room')!.members.filter((m) => m.bot)).toHaveLength(1);
  });
  it('แปดคนสู้กัน 4 ต่อ 4 จนรู้ผล ไม่มีใครเกิดทับกัน', () => {
    const g = setup(8); g.say('1', { t: 'duel', on: true }); expect(g.last('8', 'room')!.members.filter((m) => m.side)).toHaveLength(4); g.go(); g.wait(300); const ps = g.last('1', 's')!.s.ps; expect(ps).toHaveLength(8); for (const a of ps) for (const b of ps) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.5);
    for (let i = 1; i <= 8; i++) g.say(String(i), { t: 'auto', on: true }); for (let i = 0; i < 80 && !g.last('1', 'end'); i++) g.wait(10_000); const e = g.last('1', 'end')!; expect(cleanDuelEnd(e.duel)).toEqual(e.duel); expect(e.duel!.rows).toHaveLength(8);
  });
  it('เพื่อนในห้องเน็ตหลุดก่อนเริ่ม ก็ยังลงครบคู่', () => { const g = setup(3); g.say('1', { t: 'duel', on: true }); g.room.drop('3'); g.go(); g.wait(300); expect(g.last('1', 's')!.s.ps).toHaveLength(2); });
  it('เน็ตหลุดกลางประลอง AI สู้แทน กลับมาคุมต่อได้ ออกเลยอีกฝั่งชนะ', () => {
    const g = setup(); g.say('1', { t: 'duel', on: true }); g.go(); g.wait(4000); g.room.drop('2'); g.wait(1500); expect(g.last('1', 's')!.s.ps[1].auto).toBe(1); g.enter('2'); g.wait(200); expect(g.last('2', 's')!.s.ps[1].auto).toBe(0); g.say('2', { t: 'bye' }); g.wait(300); const e = g.last('1', 'end')!; expect(winnerOf(e.duel!)).toBe(0);
  });
  it('เปลี่ยนกลับไปล้มบอสแล้วไม่มีข้อมูลข้างค้าง', () => { const g = setup(); g.say('1', { t: 'duel', on: true }); g.say('1', { t: 'duel', on: false }); expect(g.last('1', 'room')!.members.every((m) => m.side === undefined)).toBe(true); g.go(); g.wait(500); expect(g.last('1', 's')!.s.duel).toBeUndefined(); });
  it('ข้อความที่ผิดรูปไม่รับ', () => { expect(parseClientMsg('{"t":"duel","on":true}')).toEqual({ t: 'duel', on: true }); expect(parseClientMsg('{"t":"pair","n":2}')).toEqual({ t: 'pair', n: 2 }); for (const m of ['{"t":"duel","on":1}', '{"t":"pair","n":3}', '{"t":"pair","n":-1}']) expect(parseClientMsg(m)).toBeNull(); });
  it('ภาพสนามแบบย่อส่งผ่านห้องบน claude.ai แล้วกลับมาเหมือนเดิม', () => { const d = open(['qin', 'spear'], ['sword', 'fan'], true); run(d, 15); const s = d.snapshot(); expect(unpack(JSON.parse(JSON.stringify(pack(s))))).toEqual(s); expect(unpack([...pack(s).slice(0, 10), [1, 2]])).toBeNull(); });
});
