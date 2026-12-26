import { describe, expect, it } from 'vitest';
import { CUP, cleanCup, cupPts, cupReward, cupRoute, cupSort, cupTotal, COUNT, COURSE, DASH, LAPS, LEGS, LINE, PACE, POSTS, POST_R, RACE_ORBS, Race, ahead, clampRace, covered, raceReward } from '../shared/race';
import { rewardOf, tierMax } from '../shared/progress';
import type { Ev } from '../shared/sim';
import { RoomCore } from '../shared/room';
import { VERSION, parseClientMsg, type ServerMsg } from '../shared/protocol';
import { pack, unpack } from '../client/src/peer';
import { clampWalk } from '../shared/world';

const seat = (n: number, bots = 0, seed = 5) => new Race({ seed, players: Array.from({ length: n + bots }, (_, i) => ({ id: i + 1, cls: 'sword' as const, bot: i >= n })) });
const steps = (g: Race, s: number, each?: () => void) => { const evs: Ev[] = []; for (let i = 0; i < Math.round(s * 10) && !g.result; i++) { each?.(); g.step(0.1); evs.push(...g.drain()); } return evs; };
/** คนวิ่งตามแนวสนาม กดเร่งเมื่อปราณพอถ้า dash */
export const rider = (g: Race, id: number, dash = true, k = 1) => () => {
  const p = g.debug.ps.find((q) => q.id === id)!; if (g.t < COUNT || p.time) return; const [ax, az] = ahead(p.x, p.z, p.leg, 9), a = Math.atan2(ax - p.x, az - p.z), s = g.snapshot(), slow = s.race!.ps.find((q) => q.id === id)!.slow;
  if (dash && p.qi >= DASH.cost) g.act(id, 'form', a); const v = (s.ps.find((q) => q.id === id)!.form ? PACE.dash : slow ? PACE.trip : PACE.ride) * 0.1 * k; g.move(id, ...clampRace(p.x + Math.sin(a) * v, p.z + Math.cos(a) * v), a);
};

describe('แข่งควบ', () => {
  it('ออกตัวก่อนนับถอยหลังจบไม่ได้', () => {
    const g = seat(1), p = g.debug.ps[0], z = p.z; steps(g, COUNT - 0.3, () => g.move(1, p.x, p.z - 1, 0)); expect(p.z).toBe(z); expect(g.snapshot().race!.go).toBeGreaterThan(0);
    g.act(1, 'form', 0); expect(p.qi).toBe(DASH.start);
  });
  it('ดวงปราณทุกดวงอยู่ในทางและไม่ชิดเสา', () => {
    for (const o of RACE_ORBS) { const [x, z] = clampWalk(o.x, o.z); expect(Math.hypot(x - o.x, z - o.z)).toBeLessThan(0.01); for (const p of POSTS) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThan(POST_R + 2); }
  });
  it('วิ่งครบรอบแล้วจบ ใช้เวลาราวหนึ่งนาที และนับรอบถูก', () => {
    const g = seat(1), evs = steps(g, 120, rider(g, 1)); expect(g.result).toBe('win'); const [f] = g.ranks(); expect(f.time).toBeGreaterThan(38); expect(f.time).toBeLessThan(65);
    expect(evs.filter((e) => e.e === 'lap')).toHaveLength(LAPS - 1); expect(evs.filter((e) => e.e === 'home')).toHaveLength(1);
  });
  it('วาร์ปไปเส้นชัยไม่ได้ และไม่อ้อมเสาไม่นับ', () => {
    const g = seat(1); steps(g, COUNT + 0.2); const p = g.debug.ps[0], x = p.x, z = p.z; g.move(1, POSTS[0].x, POSTS[0].z - 6, 0); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(PACE.dash * 1.2); expect(p.fix).toBe(1);
    p.z = LINE + 5; steps(g, 1); expect(p.leg).toBe(0);
  });
  it('ผลักคนออกจากเสา ไม่ทำให้ตำแหน่งเพี้ยน', () => { for (const q of POSTS) for (const [dx, dz] of [[0, 0], [0.3, -0.2], [-1, 1]]) { const [x, z] = clampRace(q.x + dx, q.z + dz); expect(Math.hypot(x - q.x, z - q.z)).toBeGreaterThan(POST_R - 0.01); } });
  it('เร่งใช้ปราณ ระหว่างเร่งโดนวงแล้วไม่สะดุด', () => {
    const g = seat(2); steps(g, COUNT + 0.1); const [a, b] = g.debug.ps; g.act(1, 'form', 0); expect(a.qi).toBeLessThan(5); g.act(1, 'form', 0); expect(a.dashUntil).toBeGreaterThan(g.t);
    b.x = a.x; b.z = a.z; g.debug.strikes.push({ x: a.x, z: a.z, r: 3, at: g.t + 0.1, k: 0 }); const evs = steps(g, 0.3); expect(evs.filter((e) => e.e === 'trip')).toEqual([{ e: 'trip', p: 2 }]);
  });
  it('คนตามหลังได้ปราณจากดวงมากกว่าคนนำ และดวงงอกใหม่', () => {
    const g = seat(2); steps(g, COUNT + 0.1); const [a, b] = g.debug.ps, o = RACE_ORBS[0], o2 = RACE_ORBS[3]; a.qi = b.qi = 0; a.x = o2.x; a.z = o2.z; b.x = o.x; b.z = o.z; steps(g, 0.1); expect(b.qi).toBeGreaterThan(a.qi + 10);
    expect(g.snapshot().orb & 1).toBe(0); a.z = b.z = 44; steps(g, 5.2); expect(g.snapshot().orb & 1).toBe(1);
  });
  it('คนออกไปแล้วรอบยังจบ และคนที่ไม่ถึงเส้นอยู่ท้ายพร้อมเวลา 0', () => {
    const g = seat(3); g.leave(3); steps(g, 160, rider(g, 1)); expect(g.result).toBe('win'); expect(g.ranks()[0].id).toBe(1); expect(g.ranks().slice(1).map((r) => r.time)).toEqual([0, 0]); expect(g.ranks()[2].id).toBe(3);
  });
  it('ทุกคนออกหมด รอบจบเลย ไม่ค้าง', () => { const g = seat(1, 3); steps(g, 5); g.leave(1); steps(g, 1); expect(g.result).not.toBeNull(); });
  it('ระยะทางเพิ่มต่อเนื่องข้ามขา', () => { expect(covered(0, LINE - 2)).toBe(0); expect(covered(LEGS, 0)).toBe(COURSE); for (let l = 1; l < LEGS; l++) expect(covered(l, l % 2 ? POSTS[0].z - 2 : POSTS[1].z + 2)).toBeCloseTo(covered(l - 1, l % 2 ? POSTS[0].z - 2 : POSTS[1].z + 2)); });
  it('AI แข่งจนจบ สูสีกับคน', () => {
    let win = 0, all = 0; const gaps: number[] = [];
    for (let s = 1; s <= 24; s++) { const g = seat(1, 3, s * 91); steps(g, 160, rider(g, 1, true, 0.97)); const r = g.ranks(); all++; win += +(r[0].id === 1); expect(r.filter((q) => q.time).length).toBeGreaterThan(1); gaps.push(r[1].time - r[0].time); }
    console.log(`คนเล่นดี ชนะ ${win}/${all} · ห่างที่สองเฉลี่ย ${(gaps.reduce((a, b) => a + b) / all).toFixed(1)} วิ`); expect(win).toBeGreaterThan(all * 0.5); expect(win).toBeLessThan(all);
  });
  it('คนไม่เร่งเลยยังเข้าเส้นได้ แต่ไม่ค่อยได้ที่ 1', () => {
    let win = 0, end = 0; for (let s = 1; s <= 16; s++) { const g = seat(1, 3, s * 37); steps(g, 160, rider(g, 1, false, 0.92)); const r = g.ranks(); win += +(r[0].id === 1); end += +!!r.find((q) => q.id === 1)!.time; }
    console.log(`คนไม่เร่ง ชนะ ${win}/16 ถึงเส้น ${end}/16`); expect(end).toBe(16); expect(win).toBeLessThan(6);
  });
  it('รางวัลลดตามอันดับ น้อยกว่าล้มบอส ไม่มีแก่น คนไม่ถึงเส้นไม่ได้', () => {
    const x = [1, 2, 3, 4].map((n) => raceReward(n, 4, 50, 1)); for (let i = 1; i < 4; i++) expect(x[i].xp).toBeLessThan(x[i - 1].xp); expect(x[0].xp).toBeLessThan(800 / 3); expect(x[0].core).toBe(0); expect(raceReward(1, 4, 0, 40)).toEqual({ xp: 0, jade: 0, core: 0 });
    expect(raceReward(1, 1, 50, 1).xp).toBeLessThan(x[3].xp);
  });
  it('สนามแบบย่อส่งผ่านห้องบน claude.ai แล้วกลับมาเหมือนเดิม', () => { const g = seat(2, 2); steps(g, 9); const s = g.snapshot(); expect(unpack(JSON.parse(JSON.stringify(pack(s))))).toEqual(s); });
});

describe('ห้องโหมดแข่ง', () => {
  const setup = () => {
    let now = 1000; const box: Record<string, ServerMsg[]> = {}, room = new RoomCore({ send: (c, m) => (box[c] ??= []).push(structuredClone(m)), close: () => {}, now: () => now, seed: () => 7 });
    const say = (c: string, m: object) => room.message(c, JSON.stringify(m)), last = <T extends ServerMsg['t']>(c: string, t: T) => box[c]?.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t).at(-1);
    for (const c of ['1', '2']) { room.open(c); say(c, { t: 'hi', v: VERSION, key: c.repeat(32), name: `เพื่อน${c}`, cls: 'bow' }); }
    return { room, say, last, wait: (ms: number) => { for (let i = 0; i < ms / 100; i++) { now += 100; room.tick(); } } };
  };
  it('หัวห้องเปิดได้คนเดียว เริ่มแล้วได้อันดับตอนจบ และกลับมาล้มบอสต่อได้', () => {
    const { say, last, wait, room } = setup(); say('2', { t: 'race', on: true }); expect(last('1', 'room')!.race).toBe(false); say('1', { t: 'race', on: true }); expect(last('2', 'room')!.race).toBe(true);
    say('1', { t: 'bots', n: 2 }); say('2', { t: 'ready', on: true }); say('1', { t: 'start' }); wait(2000); expect(last('2', 's')!.s.race!.ps).toHaveLength(4);
    say('1', { t: 'race', on: false }); expect(last('2', 'room')!.race).toBe(true); wait(160_000); const e = last('1', 'end')!; expect(e.rank).toHaveLength(4); expect(e.rank![0].time).toBeGreaterThan(0); expect(last('1', 'room')!.phase).toBe('lobby');
    say('1', { t: 'race', on: false }); say('2', { t: 'ready', on: true }); say('1', { t: 'start' }); wait(500); expect(last('1', 's')!.s.race).toBeUndefined(); expect(room.debug.sim).toBeTruthy();
  });
  it('เน็ตหลุดกลางแข่ง สัตว์วิ่งต่อให้ กลับมาแล้วคุมเองได้', () => {
    const { say, last, wait, room } = setup(); say('1', { t: 'race', on: true }); say('2', { t: 'ready', on: true }); say('1', { t: 'start' }); wait(4000); room.drop('2'); const z = last('1', 's')!.s.ps[1].z; wait(3000); expect(last('1', 's')!.s.ps[1].z).toBeLessThan(z - 15);
    room.open('2'); say('2', { t: 'hi', v: VERSION, key: '2'.repeat(32), name: 'เพื่อน2', cls: 'bow' }); wait(200); expect(last('2', 's')!.s.ps[1].auto).toBe(0);
  });
  it('รับเฉพาะเปิดหรือปิด', () => { expect(parseClientMsg('{"t":"race","on":true}')).toEqual({ t: 'race', on: true }); expect(parseClientMsg('{"t":"race","on":1}')).toBeNull(); });
});

describe('ถ้วยแข่ง 3 สนาม', () => {
  const setup = (n = 2, bots = 2) => {
    let now = 1000; const box: Record<string, ServerMsg[]> = {}, room = new RoomCore({ send: (c, m) => (box[c] ??= []).push(structuredClone(m)), close: () => {}, now: () => now, seed: () => now });
    const say = (c: string, m: object) => room.message(c, JSON.stringify(m)), all = <T extends ServerMsg['t']>(c: string, t: T) => box[c].filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t), last = <T extends ServerMsg['t']>(c: string, t: T) => all(c, t).at(-1)!;
    const enter = (c: string) => { room.open(c); say(c, { t: 'hi', v: VERSION, key: c.repeat(32), name: `เพื่อน${c}`, cls: 'bow' }); }, wait = (ms: number) => { for (let i = 0; i < ms / 100; i++) { now += 100; room.tick(); } };
    for (let i = 1; i <= n; i++) enter(String(i)); say('1', { t: 'race', on: true }); say('1', { t: 'cup', on: true }); say('1', { t: 'stage', n: 4 }); say('1', { t: 'bots', n: bots });
    const go = () => { for (let i = 2; i <= n; i++) say(String(i), { t: 'ready', on: true }); say('1', { t: 'start' }); for (let i = 1; i <= n; i++) say(String(i), { t: 'auto', on: true }); };
    /** รอจนสนามที่ k ของถ้วยจบ */
    const finish = (k: number) => { for (let i = 0; i < 1700 && all('1', 'end').length < k; i++) wait(100); return all('1', 'end')[k - 1]; };
    return { room, say, all, last, enter, wait, go, finish };
  };
  it('แข่งครบสามสนามโดยหัวหน้าห้องกดเริ่มครั้งเดียว คะแนนตรงกับอันดับทุกสนาม', () => {
    const g = setup(); g.go(); expect(g.last('2', 'room')).toMatchObject({ phase: 'run', stage: 4, cup: true, tour: { n: 0, route: [4, 1, 5] } }); const sum = new Map<number, number>();
    for (let k = 1; k <= 3; k++) {
      const e = g.finish(k); expect(g.all('2', 'end')[k - 1]).toEqual(e); e.rank!.forEach((f, i) => sum.set(f.id, (sum.get(f.id) ?? 0) + (f.time ? cupPts(i + 1) : 0)));
      const t = e.tour!; expect(t.n).toBe(k); expect(t.rows).toHaveLength(4); for (const r of t.rows) { expect(cupTotal(r)).toBe(sum.get(r.id)); expect(r.places).toHaveLength(k); } expect(t.rows.map(cupTotal)).toEqual(t.rows.map(cupTotal).sort((a, b) => b - a));
      if (k < 3) { expect(t.next).toBe(CUP.rest * 1000); expect(g.last('1', 'room')).toMatchObject({ phase: 'lobby', stage: [4, 1, 5][k] }); g.wait(CUP.rest * 1000 - 200); expect(g.last('1', 'room').phase).toBe('lobby'); g.wait(400); expect(g.last('1', 'room').phase).toBe('run'); for (const c of ['1', '2']) g.say(c, { t: 'auto', on: true }); } else expect(t.next).toBe(0);
    }
    g.wait(20_000); expect(g.last('1', 'room')).toMatchObject({ phase: 'lobby', stage: 4, tour: { n: 3 } }); expect(g.room.busy).toBe(false); g.go(); expect(g.last('1', 'room')).toMatchObject({ phase: 'run', tour: { n: 0, rows: [] } });
  });
  it('ระหว่างพัก หัวหน้าห้องข้ามเวลาได้คนเดียว และเปลี่ยนการตั้งค่าไม่ได้', () => {
    const g = setup(); g.go(); g.finish(1); expect(g.room.busy).toBe(true); g.say('2', { t: 'start' }); expect(g.last('1', 'room').phase).toBe('lobby');
    for (const m of [{ t: 'race', on: false }, { t: 'cup', on: false }, { t: 'stage', n: 2 }, { t: 'bots', n: 0 }]) g.say('1', m); g.wait(200); expect(g.last('1', 'room')).toMatchObject({ race: true, cup: true, stage: 1 }); expect(g.last('1', 'room').members).toHaveLength(4);
    g.say('1', { t: 'start' }); expect(g.last('2', 'room')).toMatchObject({ phase: 'run', stage: 1 });
  });
  it('เน็ตหลุดตอนพักแล้วกลับมา คะแนนยังอยู่และได้ลงสนามต่อไป', () => {
    const g = setup(); g.go(); const e = g.finish(1), id = g.last('2', 'room').you, had = cupTotal(e.tour!.rows.find((r) => r.id === id)!); g.room.drop('2'); g.wait(CUP.rest * 1000 + 300); expect(g.last('1', 's').s.ps.find((p) => p.id === id)!.auto).toBe(1);
    g.enter('2'); g.wait(200); expect(g.last('2', 's').s.ps.find((p) => p.id === id)!.auto).toBe(0); expect(cupTotal(g.last('2', 'room').tour!.rows.find((r) => r.id === id)!)).toBe(had);
  });
  it('คนออกจากห้องกับคนมาใหม่ระหว่างถ้วย ไม่ได้คะแนนของกันและกัน', () => {
    const g = setup(2, 1); g.go(); g.finish(1); g.say('2', { t: 'bye' }); g.enter('3'); const r = g.last('3', 'room'); expect(r.members.filter((m) => m.bot)).toHaveLength(1); expect(new Set(r.members.map((m) => m.id)).size).toBe(3); expect(r.tour!.rows.some((x) => x.id === r.you)).toBe(false);
    g.wait(CUP.rest * 1000 + 200); g.say('1', { t: 'auto', on: true }); g.say('3', { t: 'auto', on: true }); const t = g.finish(2).tour!; expect(t.rows.find((x) => x.id === r.you)!.places[0]).toBe(0);
  });
  it('ทุกคนหลุดหมดตอนพัก กลับมาแล้วมีเวลาตั้งตัวก่อนออก', () => {
    const g = setup(1, 3); g.go(); g.finish(1); g.room.drop('1'); g.wait(30_000); expect(g.last('1', 'room').phase).toBe('lobby'); g.enter('1'); expect(g.last('1', 'room').tour!.next).toBeGreaterThan(4000); g.wait(5200); expect(g.last('1', 'room').phase).toBe('run');
  });
  it('คะแนนเท่ากันดูสนามล่าสุด รางวัลรวมไม่เกินล้มบอส และไม่รับข้อมูลเพี้ยน', () => {
    expect(cupSort([{ id: 1, places: [1, 2] }, { id: 2, places: [2, 1] }, { id: 3, places: [3, 0] }]).map((r) => r.id)).toEqual([2, 1, 3]);
    for (const lv of [1, 20, 40]) { const b = cupReward(1, 4, 30, lv), one = raceReward(1, 4, 50, lv), boss = rewardOf(true, tierMax(lv), 1, 0); expect(b.xp + one.xp * 3).toBeLessThanOrEqual(boss.xp + 2); expect(b.core).toBe(0); } expect(cupReward(1, 4, 0, 1).xp).toBe(0);
    for (let s = 1; s <= 5; s++) { expect(cupRoute(s)[0]).toBe(s); expect(new Set(cupRoute(s)).size).toBe(3); }
    const ok = { n: 1, route: [1, 2, 5], rows: [{ id: 1, places: [2] }], next: 12000 }; expect(cleanCup(ok)).toEqual(ok); for (const bad of [null, 3, { ...ok, n: 9 }, { ...ok, route: [1, 2, 9] }, { ...ok, rows: [{ id: 1, places: [] }] }, { ...ok, next: NaN }, { ...ok, rows: [null] }]) expect(cleanCup(bad)).toBeNull();
  });
});
