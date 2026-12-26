import { describe, expect, it } from 'vitest';
import { Sim, inside, type Ev } from '../shared/sim';
import { ATK_CD, BIND, CRACK_TIME, BOSS, CLASSES, SHIELD_TIME, STILL, DRAGON, FOX, GOLEM, INK, MOBS, POOL, SPEED, TORTOISE, type ClassId } from '../shared/data';
import { ARENA, WAVES, clampWalk } from '../shared/world';

const make = (cls: ClassId[] = ['sword'], seed = 1) => new Sim({ players: cls.map((c, i) => ({ id: i + 1, cls: c })), tier: 1, seed });
const run = (s: Sim, sec: number, each?: () => void) => { const ev: Ev[] = []; for (let i = 0; i < Math.round(sec * 10); i++) { each?.(); s.step(0.1); ev.push(...s.drain()); } return ev; };
/** ห้องทดลอง: ข้ามไปหลังระลอกทั้งหมด วางผู้เล่นไว้กลางทาง */
const lab = (cls: ClassId[] = ['sword']) => { const s = make(cls); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = i; p.z = 0; p.ride = false; }); return s; };
const dummy = (s: Sim, x: number, z: number, hp = 1e6) => { const e = s.debug.spawn('leaf', x, z); e.hp = e.max = hp; e.busyUntil = 1e9; return e; };
const of = <K extends Ev['e']>(ev: Ev[], k: K) => ev.filter((e): e is Extract<Ev, { e: K }> => e.e === k);

describe('โจมตี', () => {
  it('ดาเมจอยู่ในช่วงตามแบบเกม', () => {
    const s = lab(); dummy(s, 0, 2);
    const hits = of(run(s, 60, () => s.act(1, 'atk', 0)), 'hit');
    expect(hits.length).toBeGreaterThan(80);
    for (const h of hits) {
      const base = CLASSES.sword.atk * (h.crit ? 1.5 : 1);
      expect(h.v).toBeGreaterThanOrEqual(Math.floor(base * 0.95));
      expect(h.v).toBeLessThanOrEqual(Math.ceil(base * 1.05));
    }
    const crits = hits.filter((h) => h.crit).length / hits.length;
    expect(crits).toBeGreaterThan(0.02); expect(crits).toBeLessThan(0.25);
  });
  it('กดรัวเร็วกว่าคูลดาวน์ไม่ได้', () => {
    const s = lab(); dummy(s, 0, 2);
    const ev = run(s, 12, () => { for (let i = 0; i < 5; i++) { s.act(1, 'atk', 0); s.act(1, 's1', 0); } });
    expect(of(ev, 'cast').filter((c) => c.k === 'atk').length).toBeLessThanOrEqual(Math.ceil(12 / ATK_CD) + 1);
    expect(of(ev, 'cast').filter((c) => c.k === 's1').length).toBeLessThanOrEqual(3);
  });
  it('ไม้ตายรวมได้ตามเปอร์เซ็นต์', () => {
    for (const [c, mul] of [['sword', 8], ['bow', 9]] as const) {
      const s = lab([c]); dummy(s, 0, 3); s.act(1, 's3', 0);
      const sum = of(run(s, 3), 'hit').reduce((a, h) => a + h.v / (h.crit ? 1.5 : 1), 0);
      expect(sum / CLASSES[c].atk).toBeGreaterThan(mul * 0.94); expect(sum / CLASSES[c].atk).toBeLessThan(mul * 1.06);
    }
  });
  it('โจมตีไม่โดนเพื่อน', () => {
    const s = lab(['sword', 'bow', 'fan']); dummy(s, 0, 2);
    const ev = run(s, 5, () => [1, 2, 3].forEach((i) => (['atk', 's1', 's2', 's3'] as const).forEach((k) => s.act(i, k, 0))));
    expect(of(ev, 'hurt')).toEqual([]);
  });
  it('พัดฟื้นเพื่อนและเพิ่มพลัง ม่านกระบี่ลดดาเมจ 30%', () => {
    const s = lab(['fan', 'sword']); const [, b] = s.debug.ps; b.hp = 300;
    s.act(1, 's1', 0); expect(b.hp).toBe(300 + 240);
    s.act(1, 's3', 0); expect(b.hp).toBe(300 + 240 + 600);
    s.act(2, 's2', 0); s.debug.hurt(b, 100); expect(b.hp).toBe(1140 - 56); // สองคนโดน 80% แล้วม่านลดอีก 30%
  });
});

describe('สายพิณ', () => {
  it('เกราะรับแทนก่อน HP หมดเวลาแล้วหาย และนับเป็นการช่วยทีมของคนสร้าง', () => {
    const s = lab(['qin', 'sword']), [a, b] = s.debug.ps; s.act(1, 's2', 0); expect([a.shield, b.shield]).toEqual([180, 216]);
    s.debug.hurt(b, 100); expect(b.hp).toBe(1200); expect(of(s.drain(), 'block')).toMatchObject([{ p: 2, v: 80 }]); // สองคนโดน 80%
    s.debug.hurt(b, 200); expect(b.hp).toBe(1200 - 24); expect(s.snapshot().ps[1].sh).toBe(0); expect(s.stats()[0].healed).toBe(216);
    run(s, SHIELD_TIME + 0.2); s.debug.hurt(a, 100); expect(a.hp).toBe(1000 - 80); expect(s.snapshot().ps[0].sh).toBe(0);
  });
  it('มัดลูกน้องไม่ให้ออกท่าจนครบเวลา แล้วกลับมาสู้ต่อ', () => {
    const s = lab(['qin']), p = s.debug.ps[0], e = s.debug.spawn('leaf', 0, 2); e.hp = e.max = 1e6; p.hp = p.max = 1e6; e.busyUntil = s.t + 0.5;
    s.act(1, 's1', 0); const ev = run(s, 0.2 + BIND); expect(of(ev, 'bind')).toHaveLength(1); expect(of(ev, 'warn')).toHaveLength(0);
    expect(of(run(s, 2), 'warn').length).toBeGreaterThan(0);
  });
  it('ไม้ตายทำให้บอสไม่เริ่มท่าใหม่ 3 วิ ส่วนสกิล 1 แค่ทำให้เดินช้า', () => {
    const go = (k: 's1' | 's3') => { const s = lab(['qin']), p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z + 4; p.hp = p.max = 1e7; const b = s.debug.spawn('boss', ARENA.x, ARENA.z); b.hp = b.max = 1e7; b.busyUntil = s.t + 1; s.act(1, k, Math.PI); return of(run(s, 0.8 + STILL), 'warn').length; };
    expect(go('s3')).toBe(0); expect(go('s1')).toBeGreaterThan(0);
  });
  it('คลื่นเสียงโดนเป้าหมายเต็ม ตัวข้างๆ โดนน้อยกว่า และไม้ตายแรงตามแบบ', () => {
    const s = lab(['qin']), a = dummy(s, 0, 5), b = dummy(s, 2, 6); s.act(1, 'atk', 0); const h = of(run(s, 1), 'hit'), v = (id: number) => { const x = h.find((q) => q.id === id)!; return x.v / (x.crit ? 1.5 : 1) / CLASSES.qin.atk; };
    expect(v(a.id)).toBeCloseTo(1, 0); expect(v(b.id)).toBeGreaterThan(0.37); expect(v(b.id)).toBeLessThan(0.43);
    b.hp = 0; s.debug.es.splice(s.debug.es.indexOf(b), 1); s.act(1, 's3', 0); const u = of(run(s, 2), 'hit'); expect(u).toHaveLength(1); expect(u[0].v / (u[0].crit ? 1.5 : 1) / CLASSES.qin.atk).toBeCloseTo(5, 0);
  });
});

describe('สายทวน', () => {
  const pure = (h: { v: number; crit: boolean }) => h.v / (h.crit ? 1.5 : 1) / CLASSES.spear.atk;
  it('แทงทะลุทุกตัวในแนว แต่ไม่โดนตัวข้างทางหรือเกินระยะ', () => {
    const s = lab(['spear']), a = dummy(s, 0, 2.5), b = dummy(s, 0, 5); dummy(s, 3, 3); dummy(s, 0, 9); s.act(1, 'atk', 0); const h = of(run(s, 0.8), 'hit');
    expect(h.map((x) => x.id).sort()).toEqual([a.id, b.id].sort()); for (const x of h) expect(pure(x)).toBeCloseTo(1, 0);
  });
  it('เกราะแตกแล้วทุกคนตีแรงขึ้น 15% ครบ 6 วิแล้วหาย แทงซ้ำแค่ต่อเวลา', () => {
    const s = lab(['spear', 'bow']), e = dummy(s, 0, 5), avg = () => { let n = 0; for (let i = 0; i < 400; i++) { const h = e.hp; s.debug.damage(s.debug.ps[1], e, 1); n += h - e.hp; } s.drain(); return n / 400; };
    const base = avg(); s.act(1, 's1', 0); expect(of(run(s, 0.5), 'crack')).toEqual([{ e: 'crack', id: e.id, dur: CRACK_TIME }]);
    const up = avg(); expect(up / base).toBeGreaterThan(1.08); expect(up / base).toBeLessThan(1.22); s.debug.ps[0].ready.s1 = 0; s.act(1, 's1', 0); run(s, 0.5); expect(avg() / up).toBeLessThan(1.08);
    run(s, CRACK_TIME); expect(e.crackUntil).toBeLessThan(s.t); expect(avg() / base).toBeLessThan(1.07);
  });
  it('กวาดหางผลักลูกน้องออกและทำให้ชะงัก แต่ไม่ขยับบอส', () => {
    const s = lab(['spear']), p = s.debug.ps[0], e = s.debug.spawn('leaf', p.x, p.z + 2); e.hp = e.max = 1e7; e.busyUntil = s.t + 0.45; p.hp = p.max = 1e7; s.act(1, 's2', 0); const h = of(run(s, 0.6), 'hit'); expect(h).toHaveLength(2); expect(Math.hypot(e.x - p.x, e.z - p.z)).toBeGreaterThan(4); expect(e.busyUntil).toBeGreaterThan(s.t + 0.6);
    const q = lab(['spear']), o = q.debug.ps[0]; o.x = ARENA.x; o.z = ARENA.z + 3; o.hp = o.max = 1e7; const b = q.debug.spawn('boss', ARENA.x, ARENA.z); b.hp = b.max = 1e7; b.busyUntil = q.t + 9; q.act(1, 's2', Math.PI); run(q, 0.6); expect([b.x, b.z]).toEqual([ARENA.x, ARENA.z]);
  });
  it('ไม้ตายลอยพ้นดาเมจจนทวนปักลง แล้วเจาะเกราะทุกตัวในวง', () => {
    const s = lab(['spear']), p = s.debug.ps[0], a = dummy(s, 0, 6), b = dummy(s, 2, 7); s.act(1, 's3', 0); run(s, 0.8); s.debug.hurt(p, 200); expect(p.hp).toBe(p.max); const ev = run(s, 0.5), h = of(ev, 'hit'); expect(h.map((x) => x.id).sort()).toEqual([a.id, b.id].sort()); for (const x of h) expect(pure(x)).toBeCloseTo(6.5, 0); expect(of(ev, 'crack')).toHaveLength(2);
    run(s, 0.4); s.debug.hurt(p, 200); expect(p.hp).toBeLessThan(p.max);
  });
  it('Auto ไม่กวาดหางทิ้งตอนศัตรูอยู่ไกล', () => {
    const s = lab(['spear']), p = s.debug.ps[0], e = dummy(s, 0, 5.2); p.ready.s1 = p.ready.s3 = 1e9; s.setAuto(1, true); let far = 0; for (let i = 0; i < 60; i++) { s.step(0.1); for (const x of s.drain()) if (x.e === 'cast' && x.k === 's2' && Math.hypot(e.x - p.x, e.z - p.z) - 0.6 > 4.7) far++; } expect(far).toBe(0);
  });
});

describe('สายพู่กัน', () => {
  const pure = (h: { v: number; crit: boolean }) => h.v / (h.crit ? 1.5 : 1) / CLASSES.brush.atk, sum = (l: { v: number; crit: boolean }[]) => l.reduce((n, h) => n + pure(h), 0);
  it('ขีดที่สามของทุกชุดระเบิดเป็นวง ขีดอื่นโดนเป้าเดียว', () => {
    const s = lab(['brush']), a = dummy(s, 0, 5), b = dummy(s, 1.6, 5.6), seen: number[] = []; for (let i = 0; i < 6; i++) { s.act(1, 'atk', 0); const h = of(run(s, 0.65), 'hit'); expect(h[0].id).toBe(a.id); seen.push(h.filter((x) => x.id === b.id).length); } expect(seen.reduce((x, y) => x + y)).toBe(2);
  });
  it('สระหมึกกัดกร่อนสิบจังหวะตรงที่สาด ลูกน้องในสระเดินช้าลงครึ่งหนึ่ง แล้วหายเมื่อหมดเวลา', () => {
    const s = lab(['brush']), a = dummy(s, 0, 6), far = dummy(s, 0, 14); s.act(1, 's1', 0); const h = of(run(s, 7), 'hit'); expect(h.filter((x) => x.id === a.id)).toHaveLength(INK.pool.time / INK.pool.gap); expect(h.some((x) => x.id === far.id)).toBe(false); expect(sum(h)).toBeGreaterThan(2.8); expect(sum(h)).toBeLessThan(3.2);
    const go = (ink: boolean) => { const q = lab(['brush']), p = q.debug.ps[0]; p.hp = p.max = 1e7; const e = q.debug.spawn('leaf', p.x, p.z + 9); e.hp = e.max = 1e7; e.busyUntil = 0; if (ink) q.act(1, 's1', 0); run(q, 0.5); const z = e.z; run(q, 0.8); return z - e.z; }; expect(go(true) / go(false)).toBeLessThan(0.62); expect(go(true)).toBeGreaterThan(0);
  });
  it('เสือหมึกไล่กัดเองจนหมดเวลา เรียกซ้ำไม่ได้สองตัว ไม่มีเป้าก็ไม่กัด', () => {
    const s = lab(['brush']), a = dummy(s, 0, 9); s.act(1, 's2', 0); s.debug.ps[0].ready.s2 = 0; run(s, 0.2); s.act(1, 's2', 0); const ev = run(s, 10), h = of(ev, 'hit'); expect(h).toHaveLength(10); expect(of(ev, 'ink')).toHaveLength(10); for (const x of h) { expect(x.id).toBe(a.id); expect(pure(x)).toBeCloseTo(INK.beast.mul, 1); }
    const q = lab(['brush']); q.act(1, 's2', 0); const none = run(q, 9); expect(of(none, 'hit')).toEqual([]); expect(of(none, 'ink')).toEqual([]);
    const o = lab(['brush']); dummy(o, 0, INK.beast.leash + 3); o.act(1, 's2', 0); expect(of(run(o, 9), 'hit')).toEqual([]);
  });
  it('มังกรหมึกโดนทุกตัวตลอดแนว ตัวข้างทางไม่โดน และทำให้เดินช้า', () => {
    const s = lab(['brush']), a = dummy(s, 0, 4), b = dummy(s, 1.5, 13), c = dummy(s, 6, 6); s.act(1, 's3', 0); const h = of(run(s, 2), 'hit'); expect([a, b, c].map((e) => h.filter((x) => x.id === e.id).length)).toEqual([4, 4, 0]); expect(sum(h.filter((x) => x.id === b.id))).toBeCloseTo(6.8, 0); expect(b.slowUntil).toBeGreaterThan(s.t + 1);
  });
});

describe('เคลื่อนที่', () => {
  it('วิ่งปกติผ่าน วาร์ปถูกตัด ค่าเสียไม่ทำพัง', () => {
    const s = lab(); const p = s.debug.ps[0];
    run(s, 2, () => s.move(1, p.x, p.z - SPEED * 0.1, 0)); expect(p.fix).toBe(0); expect(p.z).toBeCloseTo(-12, 0);
    s.move(1, p.x, p.z - 40, 0); expect(p.fix).toBe(1); expect(p.z).toBeGreaterThan(-20);
    s.move(1, NaN, Infinity, NaN); expect(Number.isFinite(p.x + p.z + p.r)).toBe(true);
  });
  it('ข้ามม่านพลังก่อนเคลียร์ระลอกไม่ได้', () => {
    const s = make(); const p = s.debug.ps[0]; p.hp = p.max = 1e9;
    run(s, 20, () => s.move(1, p.x, p.z - 0.55, 0));
    expect(p.z).toBeCloseTo(WAVES[0].gate, 1);
  });
});

describe('วงเตือนและการหลบ', () => {
  it('หลบทันเวลาแล้วไม่โดน แต่หลังหมดอมตะโดนปกติ', () => {
    const s = lab(); const p = s.debug.ps[0];
    s.act(1, 'dodge', 0); s.step(0.1); s.debug.hurt(p, 100); expect(p.hp).toBe(1200);
    run(s, 0.6); s.debug.hurt(p, 100); expect(p.hp).toBe(1200 - 65);
  });
  it('มาน้อยคนโดนเบาลง ครบสามคนขึ้นไปโดนเต็ม', () => {
    const took = [1, 2, 3, 4].map((n) => { const s = lab(Array<ClassId>(n).fill('sword')), p = s.debug.ps[0]; s.debug.hurt(p, 100); return p.max - p.hp; });
    expect(took).toEqual([65, 80, 100, 100]);
  });
  it('ทุกท่าของบอสเตือนอย่างน้อย 1.2 วินาที และระเบิดหลังเตือนครบ', () => {
    const s = make(); s.debug.setCleared(3); const p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z + 4; p.hp = p.max = 1e9;
    const seen = new Set<string>(); let boss: { hp: number; max: number } | undefined;
    for (let i = 0; i < 2400; i++) {
      s.step(0.1); boss ??= s.debug.es.find((e) => e.k === 'boss');
      if (boss) boss.hp = boss.max * (i < 600 ? 1 : i < 1200 ? 0.6 : 0.3);
      for (const e of s.drain()) if (e.e === 'warn' && s.debug.es.find((o) => o.id === e.id)?.k === 'boss') { seen.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1.2); }
    }
    expect([...seen].sort()).toEqual(['breath', 'leap', 'ringIn', 'ringOut', 'swipe']);
  });
  it('บอสเข้าช่วง 2 และ 3 ที่ 70% และ 35% ครั้งเดียว', () => {
    const s = make(); s.debug.setCleared(3); const p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z; p.hp = p.max = 1e9;
    s.step(0.1); const b = s.debug.es[0]; expect(b.max).toBe(BOSS.hp); s.drain();
    b.hp = b.max * 0.71; expect(of(run(s, 1), 'phase')).toEqual([]);
    b.hp = b.max * 0.7; expect(of(run(s, 1), 'phase').map((e) => e.n)).toEqual([2]);
    b.hp = b.max * 0.35; expect(of(run(s, 1), 'phase').map((e) => e.n)).toEqual([3]);
    expect(of(run(s, 5), 'phase')).toEqual([]);
  });
  it('บอสช่วงแรกไม่ค้างเมื่อผู้เล่นยืนระยะกลางตลอด', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = make(['bow'], seed); s.debug.setCleared(3); const p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z; p.hp = p.max = 1e9; s.step(0.1);
      const b = s.debug.es[0];
      const ev = run(s, 40, () => { p.x = b.x + 9 * Math.sin(s.t / 4); p.z = b.z + 9 * Math.cos(s.t / 4); });
      expect(of(ev, 'warn').length).toBeGreaterThan(4);
    }
  });
  it('จิ้งจอก: ทุกท่าเตือนอย่างน้อย 1.2 วินาที มีครบ 6 ท่า และไม่ออกนอกลาน', () => {
    const s = new Sim({ players: [{ id: 1, cls: 'sword' }, { id: 2, cls: 'bow' }], tier: 1, stage: 2, seed: 5 }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i * 5; p.z = ARENA.z + 6; p.hp = p.max = 1e9; });
    const seen = new Set<string>(); let b: { hp: number; max: number; x: number; z: number } | undefined;
    for (let i = 0; i < 2400; i++) {
      s.step(0.1); b ??= s.debug.es.find((e) => e.k === 'boss'); const bid = s.debug.es.find((e) => e.k === 'boss')?.id;
      if (b) { b.hp = b.max * (i < 600 ? 1 : i < 1200 ? 0.6 : 0.3); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); }
      for (const e of s.drain()) if (e.e === 'warn' && e.id === bid) { seen.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1.2); }
    }
    expect([...seen].sort()).toEqual(['blink', 'moon', 'spikes', 'tail', 'tideIn', 'tideOut']);
  });
  it('จิ้งจอก: หนามน้ำแข็งมีช่องให้ยืน และยืนซ้อนหลายพื้นที่โดนครั้งเดียว', () => {
    const { n, gap, len, w } = FOX.spikes, lines = Array.from({ length: n }, (_, i) => ({ s: 'line' as const, x: 0, z: 0, rot: (i - (n - 1) / 2) * gap, len, w }));
    const at = (a: number, d: number) => lines.filter((l) => inside(l, Math.sin(a) * d, Math.cos(a) * d, 0.1)).length;
    for (const a of [-1.5, -0.5, 0.5, 1.5]) expect(at(a * gap, 7)).toBe(0); expect(at(0, 7)).toBe(1); expect(at(0, 1)).toBeGreaterThan(1);
    const s = new Sim({ players: [{ id: 1, cls: 'sword' }, { id: 2, cls: 'bow' }, { id: 3, cls: 'fan' }], tier: 1, stage: 2, seed: 9 }); s.debug.setCleared(3); s.debug.ps.forEach((p) => { p.x = ARENA.x; p.z = ARENA.z + 5; p.hp = p.max = 1e9; });
    const ev: Ev[] = []; for (let i = 0; i < 1800; i++) { const b = s.debug.es.find((e) => e.k === 'boss'); if (b) b.hp = b.max * 0.6; for (const o of s.debug.es) if (o.k !== 'boss') o.busyUntil = 1e9; s.debug.ps.forEach((p) => { p.x = ARENA.x; p.z = ARENA.z + 5; }); s.step(0.1); const e = s.drain(); ev.push(...e); if (e.some((x) => x.e === 'boom' && x.move === 'moon')) expect(of(e, 'hurt')).toHaveLength(3); }
    expect(ev.some((x) => x.e === 'boom' && x.move === 'moon')).toBe(true);
  });
  describe('ขุนพลศิลา', () => {
    const lab5 = (phase: number, seed = 5) => { const s = new Sim({ players: [{ id: 1, cls: 'sword' }, { id: 2, cls: 'bow' }], tier: 1, stage: 5, seed }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i * 5; p.z = ARENA.z + 6; p.hp = p.max = 1e9; }); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * [1, 0.6, 0.3][phase - 1]; return { s, b }; };
    it('ทุกท่าเตือนอย่างน้อย 1.2 วินาที มีครบ 4 ท่า และไม่ออกนอกลาน', () => {
      const seen = [1, 2, 3].map((ph) => { const { s, b } = lab5(ph), set = new Set<string>(); expect(s.snapshot().foe).toBe(4); for (let i = 0; i < 1500; i++) { s.step(0.1); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); for (const e of s.drain()) if (e.e === 'warn' && e.id === b.id) { set.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1.2); } } return [...set].sort(); });
      expect(seen).toEqual([['meteor', 'slam'], ['meteor', 'rift', 'slam'], ['meteor', 'rift', 'slam', 'surge']]);
    });
    it('คลื่นสามวงต่อกันพอดี และก้าวจากวงนอกเข้าวงที่เพิ่งระเบิดทัน', () => {
      const { s } = lab5(3), g: Extract<Ev, { e: 'boom' }>['shape'][] = []; for (let i = 0; i < 2400; i++) { s.step(0.1); g.push(...of(s.drain(), 'boom').filter((e) => e.move === 'surge').map((e) => e.shape)); }
      expect(g.length).toBeGreaterThan(5); expect(GOLEM.surge.again).toBeGreaterThanOrEqual(1.2);
      for (let i = 0; i + 2 < g.length; i += 3) { const [a, b, c] = g.slice(i, i + 3); if (a.s !== 'circle' || b.s !== 'ring' || c.s !== 'ring') throw new Error(); expect(b.r0).toBe(a.r); expect(c.r0).toBe(b.r); for (let k = 0; k < 12; k++) expect(Math.hypot(ARENA.x + Math.sin(k) * ARENA.r - c.x, ARENA.z + Math.cos(k) * ARENA.r - c.z)).toBeLessThanOrEqual(c.r); }
    });
    it('บ่อลาวา: ลวกคนยืนแช่เป็นจังหวะ มีเวลาเดินออก และหายไปเอง', () => {
      const { s, b } = lab5(1), p = s.debug.ps[0]; s.debug.ps[1].st = 'gone'; let first = 0, burns = 0, at = 0;
      for (let i = 0; i < 900; i++) { b.x = ARENA.x; b.z = ARENA.z - 12; if (!first) { p.x = ARENA.x; p.z = ARENA.z + 6; } s.step(0.1); for (const e of s.drain()) { if (e.e === 'pool' && !first && Math.hypot(e.x - p.x, e.z - p.z) < 0.5) { first = s.t; b.busyUntil = 1e9; expect(e.dur).toBe(POOL.time); } if (e.e === 'boom' && e.move === 'pool') { burns++; if (burns === 1) { at = s.t; expect(at - first).toBeGreaterThanOrEqual(POOL.every - 0.11); } } } if (first && s.t > first + POOL.time + 2) break; }
      expect(first).toBeGreaterThan(0); expect(burns).toBeGreaterThanOrEqual(6); expect(burns).toBeLessThanOrEqual(Math.ceil(POOL.time / POOL.every)); expect(s.debug.pools).toHaveLength(0);
    });
    it('Auto เดินออกจากบ่อลาวาเองทุกสาย และไม่เดินกลับเข้าไปแช่', () => {
      for (const cls of ['sword', 'bow', 'fan', 'qin', 'spear', 'brush'] as const) for (let seed = 1; seed < 6; seed++) {
        const s = new Sim({ players: [{ id: 1, cls }], tier: 1, stage: 5, seed }); s.debug.setCleared(3); const p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z + 6; p.hp = p.max = 1e9; s.setAuto(1, true); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.busyUntil = 1e9; b.hp = b.max = 1e9;
        for (const [x, z] of [[p.x, p.z], [p.x + 1.5, p.z - 2], [ARENA.x, ARENA.z - 3]]) s.debug.pools.push({ x, z, r: POOL.r, until: s.t + 7 }); const ev = run(s, 7); expect(ev.filter((e) => e.e === 'boom' && e.move === 'pool').length).toBeLessThanOrEqual(2);
      }
    });
    it('บ่อลาวาบนลานไม่เกินเพดาน และเหลือที่ให้ยืนเสมอ', () => {
      const { s } = lab5(1); for (let i = 0; i < 1500; i++) { s.step(0.1); s.drain(); const { pools } = s.debug; expect(pools.length).toBeLessThanOrEqual(POOL.max); }
      expect(POOL.max * POOL.r ** 2 / ARENA.r ** 2).toBeLessThan(0.2);
    });
    it('ศัตรูมาเป็นฝูงใหญ่กว่าด่านอื่น และสถานะยังพอดีช่องส่งของห้อง', () => {
      for (const n of [1, 2, 3, 4]) { const at = (stage: number) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage, seed: 3 }); s.debug.ps.forEach((p) => { p.x = WAVES[0].x; p.z = WAVES[0].z + 8; p.hp = p.max = 1e9; }); for (let i = 0; i < 60 && !s.debug.es.length; i++) s.step(0.1); return s; }; const a = at(1), h = at(5); expect(h.debug.es.length).toBeGreaterThan(a.debug.es.length * 1.5); expect(h.debug.es[0].max).toBeLessThan(a.debug.es[0].max); expect(new Set(h.debug.es.map((e) => `${e.x.toFixed(1)},${e.z.toFixed(1)}`)).size).toBe(h.debug.es.length); }
    });
  });
  describe('มังกรเมฆา', () => {
    const lab4 = (phase: number, seed = 5) => { const s = new Sim({ players: [{ id: 1, cls: 'sword' }, { id: 2, cls: 'bow' }], tier: 1, stage: 4, seed }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i * 5; p.z = ARENA.z + 6; p.hp = p.max = 1e9; }); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * [1, 0.6, 0.3][phase - 1]; return { s, b }; };
    const booms = (move: string, phase: number) => { const { s } = lab4(phase), ticks: Extract<Ev, { e: 'boom' }>[][] = []; for (let i = 0; i < 2400; i++) { s.step(0.1); const l = of(s.drain(), 'boom').filter((e) => e.move === move); if (l.length) ticks.push(l); } return ticks; };
    it('ทุกท่าเตือนอย่างน้อย 1.2 วินาที มีครบ 5 ท่า และไม่ออกนอกลาน', () => {
      const seen = [1, 2, 3].map((ph) => { const { s, b } = lab4(ph), set = new Set<string>(); expect(s.snapshot().foe).toBe(3); for (let i = 0; i < 1500; i++) { s.step(0.1); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); for (const e of s.drain()) if (e.e === 'warn' && e.id === b.id) { set.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1.2); } } return [...set].sort(); });
      expect(seen).toEqual([['bolts', 'dive', 'lash'], ['bolts', 'dive', 'gale', 'lash'], ['bolts', 'dive', 'gale', 'lash', 'storm']]);
    });
    it('ช่องลมสลับกัน ที่ที่เพิ่งโดนจะปลอดภัยในรอบถัดไป', () => {
      const g = booms('gale', 2); expect(g.length).toBeGreaterThan(3);
      for (let i = 0; i + 1 < g.length; i += 2) for (const l of g[i]) { if (l.shape.s !== 'line') throw new Error(); const { x, z, rot, len } = l.shape, mx = x + Math.sin(rot) * len / 2, mz = z + Math.cos(rot) * len / 2; expect(inside(l.shape, mx, mz)).toBe(true); expect(g[i + 1].some((o) => inside(o.shape, mx, mz, 0.4))).toBe(false); }
    });
    it('ตาพายุอยู่ในลาน และวิ่งจากตาเดิมไปตาใหม่ทัน', () => {
      const g = booms('storm', 3).map((l) => l[0].shape); expect(g.length).toBeGreaterThan(5);
      g.forEach((s, i) => { if (s.s !== 'ring') throw new Error(); expect(Math.hypot(s.x - ARENA.x, s.z - ARENA.z)).toBeLessThan(ARENA.r - s.r0); expect(inside(s, s.x, s.z, 0.5)).toBe(false); for (let a = 0; a < 6; a++) expect(inside(s, ARENA.x + Math.sin(a) * (ARENA.r - 0.5), ARENA.z + Math.cos(a) * (ARENA.r - 0.5))).toBe(Math.hypot(ARENA.x + Math.sin(a) * (ARENA.r - 0.5) - s.x, ARENA.z + Math.cos(a) * (ARENA.r - 0.5) - s.z) > s.r0); if (i % 3) { const q = g[i - 1]; expect(Math.hypot(q.x - s.x, q.z - s.z)).toBeLessThanOrEqual(DRAGON.storm.again * SPEED); } });
    });
    it('สายฟ้าลงที่เท้าแต่ละคน 4 ครั้ง คนที่วิ่งต่อเนื่องไม่โดน', () => {
      const { s, b } = lab4(1), p = s.debug.ps[0]; let hits = 0, n = 0; s.debug.ps[1].st = 'gone';
      for (let i = 0; i < 1500; i++) { const a = i * 0.1 * SPEED / 12; p.x = ARENA.x + Math.sin(a) * 12; p.z = ARENA.z + Math.cos(a) * 12; b.x = ARENA.x; b.z = ARENA.z; s.step(0.1); const ev = s.drain(); if (of(ev, 'boom').some((e) => e.move === 'bolts')) { n++; hits += of(ev, 'hurt').length; } }
      expect(n).toBeGreaterThan(7); expect(n % 4).toBe(0); expect(hits).toBe(0);
    });
  });
  describe('ศึกสองอสูร', () => {
    const duo = (n = 2) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage: 3, seed: 4 }); s.debug.ps.forEach((p) => { p.hp = p.max = 1e9; }); return s; };
    const boss = (s: Sim) => s.debug.es.find((e) => e.k === 'boss'), go = (s: Sim, sec: number) => { const ev: Ev[] = []; for (let i = 0; i < sec * 10; i++) { s.step(0.1); ev.push(...s.drain()); } return ev; };
    const slay = (s: Sim) => { const b = boss(s)!, p = s.debug.ps[0]; b.hp = 1; p.x = b.x; p.z = b.z + 3; p.st = 'ok'; p.ready.atk = 0; s.act(p.id, 'atk', Math.PI); return go(s, 0.5); };
    it('เริ่มหน้าลานบอส ไม่มีม่านและไม่มีระลอก เดินเข้าไปก็เจอพยัคฆ์', () => {
      const s = duo(4), a = s.snapshot(); expect(a.gate).toBe(-999); expect(a.foe).toBe(1);
      for (const p of a.ps) { const d = Math.hypot(p.x - ARENA.x, p.z - ARENA.z); expect(d).toBeGreaterThan(ARENA.r - 3); expect(d).toBeLessThan(ARENA.r + 6); expect(Math.hypot(...clampWalk(p.x, p.z).map((v, i) => v - [p.x, p.z][i]) as [number, number])).toBeLessThan(0.02); }
      expect(go(s, 3).some((e) => e.e === 'wave' || e.e === 'boss')).toBe(false);
      s.debug.ps[0].x = ARENA.x; s.debug.ps[0].z = ARENA.z + 10; expect(of(go(s, 0.2), 'boss')).toHaveLength(1); expect(boss(s)!.max).toBe(Math.round(BOSS.hp * 3.85));
    });
    it('ล้มพยัคฆ์แล้วยังไม่จบ ทุกคนฟื้นเต็มหลอด พัก แล้วจิ้งจอกมา ล้มตัวที่สองจึงชนะ', () => {
      const s = duo(), [p, q] = s.debug.ps; p.x = ARENA.x; p.z = ARENA.z + 10; go(s, 0.2); boss(s)!.hp *= 0.3; go(s, 8); expect(s.snapshot().phase).toBe(3); expect(s.debug.es.some((e) => e.k === 'lantern')).toBe(true);
      q.max = 1000; q.hp = 0; q.st = 'down'; const ev = slay(s);
      expect(of(ev, 'next')).toHaveLength(1); expect(s.result).toBeNull(); expect(s.debug.es).toHaveLength(0); expect(q.st).toBe('ok'); expect(q.hp).toBe(q.max); expect(s.snapshot()).toMatchObject({ foe: 1, phase: 1 });
      q.max = q.hp = 1e9; const rest = go(s, 5); expect(rest.some((e) => e.e === 'boss' || e.e === 'hurt' || e.e === 'warn')).toBe(false);
      expect(of(go(s, 1.5), 'boss')).toHaveLength(1); expect(s.snapshot()).toMatchObject({ foe: 2, phase: 1 });
      const moves = new Set(of(go(s, 40), 'warn').map((e) => (e as { move: string }).move)); expect(moves.has('spikes') || moves.has('tail')).toBe(true); expect(moves.has('swipe')).toBe(false);
      const end = slay(s); expect(s.result).toBe('win'); expect(of(end, 'next')).toHaveLength(0); expect(of(end, 'end')).toHaveLength(1);
    });
    it('ล้มหมดทั้งทีมในจังหวะเดียวกับที่พยัคฆ์ตาย ยังได้สู้ต่อ', () => {
      const s = duo(), [p, q] = s.debug.ps; p.x = ARENA.x; p.z = ARENA.z + 10; go(s, 0.2); const b = boss(s)!; b.hp = 1; q.hp = 0; q.st = 'down'; p.x = b.x; p.z = b.z + 3; s.act(1, 'atk', Math.PI); p.hp = 0; p.st = 'down';
      q.st = 'ok'; q.hp = 1; go(s, 0.3); expect(s.result).toBeNull(); expect(s.debug.ps.every((x) => x.st === 'ok')).toBe(true);
    });
  });
  describe('เต่าทมิฬ', () => {
    const lab6 = (hp: number, n = 2, seed = 5) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage: 6, seed }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i * 3; p.z = ARENA.z + 6; p.hp = p.max = 1e9; }); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * hp; return { s, b }; };
    const pearls = (s: Sim) => s.debug.es.filter((e) => e.k === 'pearl');
    it('ทุกท่าเตือนอย่างน้อย 1.2 วินาที มีครบทุกท่า และไม่ออกนอกลาน', () => {
      const seen = [1, 0.6, 0.3].map((hp) => { const { s, b } = lab6(hp), set = new Set<string>(); expect(s.snapshot().foe).toBe(5); for (let i = 0; i < 1500; i++) { s.step(0.1); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); for (const e of s.drain()) if (e.e === 'warn' && e.id === b.id) { set.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1.2); } } return [...set].sort(); });
      expect(seen).toEqual([['jet', 'stomp'], ['crash', 'jet', 'stomp', 'tide'], ['crash', 'jet', 'stomp', 'tide']]);
    });
    it('คลื่นท่วมลานเหลือช่องเสมอ คนที่ยืนรวมกันวิ่งถึงทัน และนอกช่องโดนหมด', () => {
      const { warn, again } = TORTOISE.tide; let waves = 0;
      for (let seed = 1; seed < 7; seed++) { const { s } = lab6(0.6, 1, seed); for (let i = 0; i < 1200; i++) { const p = s.debug.ps[0]; s.step(0.1); const f = s.drain().filter((e) => e.e === 'warn' && e.move === 'tide') as Extract<Ev, { e: 'warn' }>[]; if (!f.length) continue; waves++; expect(f).toHaveLength(2); const safe = (x: number, z: number) => !f.some((e) => inside(e.shape, x, z, 0.1)); let near = 99, out = 0;
        for (let a = 0; a < 6.28; a += 0.05) for (let d = 0; d < ARENA.r - 0.3; d += 0.4) { const x = ARENA.x + Math.sin(a) * d, z = ARENA.z + Math.cos(a) * d; if (safe(x, z)) near = Math.min(near, Math.hypot(x - p.x, z - p.z)); else out++; }
        expect(near).toBeLessThan((Math.min(warn, again) - 0.6) * SPEED); expect(out).toBeGreaterThan(500); p.x = ARENA.x + Math.sin(i) * 14; p.z = ARENA.z + Math.cos(i) * 14; } }
      expect(waves).toBeGreaterThan(20);
    });
    it('หดเข้ากระดองเมื่อเปลี่ยนช่วง ไข่มุกตามจำนวนคน ไม่ซ้อนบอส และตีบอสแทบไม่เข้า', () => {
      for (const n of [1, 2, 3, 4]) { const { s, b } = lab6(0.6, n); for (let i = 0; i < 100 && !pearls(s).length; i++) s.step(0.1); const o = pearls(s); expect(o).toHaveLength(Math.min(4, n + 1)); for (const q of o) { expect(Math.hypot(q.x - b.x, q.z - b.z)).toBeGreaterThan(3.5); expect(Math.hypot(q.x - ARENA.x, q.z - ARENA.z)).toBeLessThan(ARENA.r - 3); }
        const at = o.map((q) => [q.x, q.z]), p = s.debug.ps[0]; p.x = b.x; p.z = b.z + 3; p.r = Math.PI; const was = b.hp; s.act(1, 's1', Math.PI); for (let i = 0; i < 10; i++) s.step(0.05); expect(pearls(s).map((q) => [q.x, q.z])).toEqual(at.slice(-pearls(s).length)); expect(was - b.hp).toBeLessThan(p.atk * 2.5 * 2 * TORTOISE.shell.soak * 1.2); }
    });
    it('ทุบครบ: คลื่นถูกยกเลิกและบอสมึน เหลือกี่ลูกโดนตามนั้น', () => {
      const run = (kill: number) => { const { s, b } = lab6(0.6, 2); for (let i = 0; i < 100 && !pearls(s).length; i++) s.step(0.1); s.drain(); const t0 = s.t; for (const q of pearls(s).slice(0, kill)) { const p = s.debug.ps[0]; q.hp = 1; p.x = q.x + 2; p.z = q.z; p.r = -Math.PI / 2; p.ready.atk = 0; s.act(1, 'atk', -Math.PI / 2); for (let i = 0; i < 4; i++) s.step(0.1); } const ev: Ev[] = s.drain(); while (s.t < t0 + 15.6) { s.step(0.1); ev.push(...s.drain()); } return { s, b, ev }; };
      const all = run(3); expect(of(all.ev, 'shell').map((e) => e.on)).toEqual([false]); expect(of(all.ev, 'shell')[0].dur).toBe(TORTOISE.shell.stun); expect(of(all.ev, 'boom').some((e) => e.move === 'crash')).toBe(false);
      const one = run(2), two = run(1), hit = (r: typeof one) => { const i = r.ev.findIndex((e) => e.e === 'boom' && e.move === 'crash'); return (r.ev.slice(i).find((e) => e.e === 'hurt') as Extract<Ev, { e: 'hurt' }>).v; }; expect(hit(two)).toBe(hit(one) * 2); expect(pearls(one.s)).toHaveLength(0);
    });
    it('Auto ไปทุบไข่มุกก่อนตีบอส เล่นคนเดียวก็ทุบทันแทบทุกครั้ง', () => {
      for (const cls of ['sword', 'bow', 'fan', 'qin', 'spear', 'brush'] as const) { let ok = 0, all = 0; for (let seed = 1; seed < 9; seed++) { const s = new Sim({ players: [{ id: 1, cls }], tier: 1, stage: 6, seed }); s.debug.setCleared(3); const p = s.debug.ps[0]; p.x = ARENA.x; p.z = ARENA.z + 6; p.hp = p.max = 1e9; s.setAuto(1, true); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * 0.6; const ev = run(s, 26); all++; if (!of(ev, 'boom').some((e) => e.move === 'crash')) ok++; } expect(ok / all, cls).toBeGreaterThan(0.8); }
    });
  });
  describe('จอมดาบเงา', () => {
    const lab7 = (hp: number, n = 2, seed = 5) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage: 7, seed }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + (i % 4) * 2 - 3; p.z = ARENA.z + 6 + (i >> 2) * 2; p.hp = p.max = 1e9; }); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * hp; return { s, b }; };
    const until = (s: Sim) => { const ev: Ev[] = []; for (let i = 0; i < 120 && !of(ev, 'seal').length; i++) { s.step(0.1); ev.push(...s.drain()); } return of(ev, 'seal')[0]; };
    it('ทุกท่าเตือนอย่างน้อย 1 วินาที มีครบตามช่วง และไม่ออกนอกลาน', () => {
      const seen = [1, 0.6, 0.3].map((hp) => { const { s, b } = lab7(hp), set = new Set<string>(); expect(s.snapshot().foe).toBe(6); for (let i = 0; i < 1800; i++) { s.step(0.1); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); for (const e of s.drain()) { if (e.e === 'warn' && e.id === b.id) { set.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1); } if (e.e === 'seal') { set.add('seal'); for (const [x, z] of e.at) expect(Math.hypot(x - ARENA.x, z - ARENA.z) + e.r).toBeLessThan(ARENA.r); } } } return [...set].sort(); });
      expect(seen).toEqual([['cleave', 'cross'], ['cleave', 'cross', 'seal'], ['cleave', 'cross', 'march', 'seal']]);
    });
    it('วงผนึกตามจำนวนคน เล่นคนเดียวมีวงเดียวและวิ่งถึงทัน', () => { for (const [n, k] of [[1, 1], [2, 2], [3, 2], [4, 3], [6, 4], [8, 5]]) { const { s } = lab7(0.6, n), e = until(s); expect(e.at).toHaveLength(k); if (n === 1) { const p = s.debug.ps[0]; expect(Math.hypot(e.at[0][0] - p.x, e.at[0][1] - p.z)).toBeLessThan((e.dur - 1.5) * SPEED); } } });
    it('ยืนครบบอสถูกตรึงและไม่มีใครเจ็บ ขาดวงไหนโดนทั้งลาน ยิ่งขาดมากยิ่งแรง', () => {
      const run7 = (stand: number) => { const { s, b } = lab7(0.6, 4), e = until(s); s.debug.es.forEach((q) => { if (q !== b) q.hp = 0.01; }); const ev: Ev[] = []; for (let i = 0; i < 70 && !of(ev, 'sealed').length; i++) { s.debug.ps.forEach((p, k) => { const [x, z] = e.at[Math.min(k, stand - 1)]; p.x = x; p.z = z; }); s.step(0.1); ev.push(...s.drain()); } return { s, b, ev, done: of(ev, 'sealed')[0] }; };
      const all = run7(3), two = run7(2), one = run7(1); expect(all.done).toMatchObject({ ok: 3, n: 3 }); expect(of(all.ev, 'boom').some((e) => e.move === 'void')).toBe(false); expect(all.b.busyUntil - all.s.t).toBeGreaterThan(4);
      const hit = (r: typeof all) => { const i = r.ev.findIndex((e) => e.e === 'boom' && e.move === 'void'); expect(i).toBeGreaterThanOrEqual(0); return of(r.ev.slice(i), 'hurt')[0].v; }; expect(two.done.ok).toBe(2); expect(hit(one)).toBeGreaterThan(hit(two));
    });
    it('แถวดาบกวาดทั้งลานทีละแถว ก้าวเข้าแถวที่ปักแล้วไม่โดน', () => { const { s } = lab7(0.3, 1); const rows: Extract<Ev, { e: 'warn' }>[] = []; for (let i = 0; i < 2500 && rows.length < 6; i++) { s.step(0.1); rows.push(...of(s.drain(), 'warn').filter((e) => e.move === 'march')); } expect(rows).toHaveLength(6); for (let a = 0; a < 6.28; a += 0.2) for (let d = 0; d < ARENA.r - 0.5; d += 1) expect(rows.some((e) => inside(e.shape, ARENA.x + Math.sin(a) * d, ARENA.z + Math.cos(a) * d, 0.1))).toBe(true); });
    it('Auto แบ่งกันไปยืนครบวงแทบทุกครั้ง ตั้งแต่คนเดียวถึงแปดคน', () => { for (const n of [1, 2, 4, 5, 8]) { let ok = 0, all = 0; for (let seed = 1; seed < 7; seed++) { const { s, b } = lab7(0.6, n, seed); s.debug.ps.forEach((p) => s.setAuto(p.id, true)); for (let i = 0; i < 400; i++) { s.step(0.1); b.hp = b.max * 0.6; for (const e of of(s.drain(), 'sealed')) { all++; if (e.ok === e.n) ok++; } } } expect(all).toBeGreaterThan(5); expect(ok / all).toBeGreaterThan(0.85); } });
  });
  describe('ด่านที่แปด วิหคตะวัน', () => {
    const lab8 = (hp: number, n = 2, seed = 5) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'sword' as const })), tier: 1, stage: 8, seed }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + (i % 4) * 2 - 3; p.z = ARENA.z + 6 + (i >> 2) * 2; p.hp = p.max = 1e9; }); s.step(0.1); const b = s.debug.es.find((e) => e.k === 'boss')!; b.hp = b.max * hp; return { s, b }; };
    const until = <K extends 'sun' | 'stones'>(s: Sim, k: K, n = 900) => { const ev: Ev[] = []; for (let i = 0; i < n && !of(ev, k).length; i++) { s.step(0.1); ev.push(...s.drain()); } return { got: of(ev, k)[0], ev }; };
    it('ท่าเพิ่มตามช่วง บอสอยู่ในลาน ทุกท่ามีเวลาเตือน และวงตะวันอยู่ในลานเต็มวง', () => {
      const seen = [1, 0.6, 0.3].map((hp) => { const { s, b } = lab8(hp), set = new Set<string>(); expect(s.snapshot().foe).toBe(7); for (let i = 0; i < 1800; i++) { s.step(0.1); expect(Math.hypot(b.x - ARENA.x, b.z - ARENA.z)).toBeLessThanOrEqual(ARENA.r); for (const e of s.drain()) { if (e.e === 'warn' && e.id === b.id) { set.add(e.move); expect(e.dur).toBeGreaterThanOrEqual(1); } if (e.e === 'sun') { set.add('sun'); expect(Math.hypot(e.x - ARENA.x, e.z - ARENA.z) + e.r).toBeLessThan(ARENA.r); } } } return [...set].sort(); });
      expect(seen).toEqual([['plume', 'wing'], ['glare', 'plume', 'sun', 'wing'], ['glare', 'plume', 'sun', 'wing']]);
    });
    const catchSun = (inside: number, n = 4) => { const { s, b } = lab8(0.6, n), { got } = until(s, 'sun'), ev: Ev[] = []; for (let i = 0; i < 70 && !of(ev, 'sunk').length; i++) { s.debug.ps.forEach((p, k) => { p.x = k < inside ? got.x : ARENA.x * 2 - got.x + (got.x > ARENA.x ? -9 : 9); p.z = got.z; if (k >= inside && Math.hypot(p.x - ARENA.x, p.z - ARENA.z) > ARENA.r) p.x = ARENA.x; if (k >= inside && Math.hypot(p.x - got.x, p.z - got.z) < 5) p.z = ARENA.z + (got.z > ARENA.z ? -9 : 9); }); s.step(0.1); ev.push(...s.drain()); } const boom = ev.map((e) => e.e).lastIndexOf('sunk'), hurt = of(ev.slice(boom), 'hurt'); return { s, b, done: of(ev, 'sunk')[0], hurt }; };
    it('ตะวันร่วง: ยิ่งช่วยกันรับยิ่งเจ็บน้อย ครบแล้วบอสมึนและคนนอกวงไม่โดน', () => {
      const all = catchSun(4), three = catchSun(3), one = catchSun(1); expect([all.done.ok, all.done.n, three.done.ok, one.done.ok]).toEqual([4, 3, 3, 1]);
      expect(all.hurt).toHaveLength(4); expect(three.hurt).toHaveLength(3); expect(one.hurt).toHaveLength(4); const v = (r: typeof all) => r.hurt.find((h) => h.p === 1)!.v; expect(three.hurt[0].v).toBeGreaterThan(v(all)); expect(v(one) / v(all)).toBeCloseTo(4, 0);
      expect(all.b.busyUntil - all.s.t).toBeGreaterThan(4); expect(one.b.busyUntil - one.s.t).toBeLessThan(1.5); expect(catchSun(0).hurt).toHaveLength(4);
    });
    it('เล่นคนเดียวรับตะวันเองได้ และเจ็บไม่ถึงครึ่งหลอด', () => { const r = catchSun(1, 1); expect(r.done).toMatchObject({ ok: 1, n: 1 }); expect(r.b.busyUntil - r.s.t).toBeGreaterThan(4); expect(r.hurt[0].v).toBeLessThan(CLASSES.sword.hp / 2); });
    it('แสงผลาญ: หลังเสาทุกต้นปลอดภัย ที่อื่นโดน และวิ่งถึงทัน', () => {
      for (let seed = 1; seed < 7; seed++) for (const behind of [true, false]) {
        const { s } = lab8(0.6, 3, seed), { got, ev } = until(s, 'stones'), dur = of(ev, 'warn').filter((w) => w.move === 'glare')[0].dur; expect(got).toBeTruthy(); expect(got.at).toHaveLength(3);
        expect(Math.min(...s.debug.ps.map((p) => Math.min(...got.at.map(([x, z]) => Math.hypot(p.x - x, p.z - z)))))).toBeLessThan(dur * 5); const out: Ev[] = [];
        for (let i = 0; i < (dur + 0.4) * 10; i++) { s.debug.ps.forEach((p, k) => { const [x, z] = got.at[k], q = 2.1; p.x = ARENA.x + (x - ARENA.x) * (behind ? q : -q); p.z = ARENA.z + (z - ARENA.z) * (behind ? q : -q); }); s.step(0.1); out.push(...s.drain()); }
        const at = out.findIndex((e) => e.e === 'boom' && e.move === 'glare'); expect(at).toBeGreaterThanOrEqual(0); expect(of(out.slice(at), 'hurt').length).toBe(behind ? 0 : 3);
      }
    });
    it('Auto วิ่งไปรวมกันรับตะวันแทบทุกครั้ง ตั้งแต่คนเดียวถึงแปดคน', () => { for (const n of [1, 2, 4, 5, 8]) { let ok = 0, all = 0; for (let seed = 1; seed < 7; seed++) { const { s, b } = lab8(0.6, n, seed); s.debug.ps.forEach((p) => s.setAuto(p.id, true)); for (let i = 0; i < 400; i++) { s.step(0.1); b.hp = b.max * 0.6; for (const e of of(s.drain(), 'sunk')) { all++; if (e.ok >= e.n) ok++; } } } expect(all).toBeGreaterThan(5); expect(ok / all).toBeGreaterThan(0.9); } });
  });
  it('ปาร์ตี้แปดคน ศัตรูในสนามไม่เกินที่ส่งได้ และท่าที่เล็งใส่คนไม่ถี่เกินไป', () => { for (const stage of [1, 2, 4, 5, 6, 7, 8]) { const s = new Sim({ players: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, cls: 'bow' as const })), tier: 1, stage, seed: 3 }); s.debug.ps.forEach((p) => { s.setAuto(p.id, true); p.max = p.hp = 1e9; }); let most = 0; for (let i = 0; i < 3000 && !s.result; i++) { s.step(0.1); most = Math.max(most, s.debug.es.length); const w = new Map<string, number>(); for (const e of of(s.drain(), 'warn')) w.set(e.move, (w.get(e.move) ?? 0) + 1); for (const [m, k] of w) if (['moon', 'bolts', 'meteor', 'rift'].includes(m)) expect(k).toBeLessThanOrEqual(8); } expect(most).toBeLessThanOrEqual(26); } });
  it('ด่านที่ไม่รู้จักกลับไปเป็นด่านแรก', () => { for (const stage of [0, 9, NaN, undefined]) expect(new Sim({ players: [{ id: 1, cls: 'sword' }], tier: 1, stage, seed: 1 }).stage).toBe(1); });
  it('รูปทรงพื้นที่ถูกต้อง', () => {
    expect(inside({ s: 'fan', x: 0, z: 0, r: 5, rot: 0, half: 0.5 }, 0, 4)).toBe(true);
    expect(inside({ s: 'fan', x: 0, z: 0, r: 5, rot: 0, half: 0.5 }, 0, -4)).toBe(false);
    expect(inside({ s: 'line', x: 0, z: 0, rot: Math.PI / 2, len: 10, w: 2 }, 9, 0.5)).toBe(true);
    expect(inside({ s: 'line', x: 0, z: 0, rot: Math.PI / 2, len: 10, w: 2 }, -2, 0)).toBe(false);
    expect(inside({ s: 'ring', x: 0, z: 0, r0: 6, r: 19 }, 3, 0)).toBe(false);
  });
});

describe('ล้มและชุบ', () => {
  it('เล่นคนเดียวฟื้นเองครั้งเดียว ครั้งที่สองแพ้', () => {
    const s = lab(); const p = s.debug.ps[0]; dummy(s, 0, 30);
    s.debug.hurt(p, 1e9); run(s, 3.2); expect(p.st).toBe('ok'); expect(p.hp).toBe(480); expect(s.result).toBeNull();
    run(s, 2); s.debug.hurt(p, 1e9); run(s, 0.2); expect(s.result).toBe('lose');
  });
  it('ช่วยกันชุบสองคนใช้เวลาเท่าเดิมและฟื้นครั้งเดียว', () => {
    const s = lab(['sword', 'bow', 'fan']); dummy(s, 0, 30); const c = s.debug.ps[2]; s.debug.hurt(c, 1e9);
    s.revive(1, true); s.revive(2, true);
    const a = run(s, 2.8); expect(c.st).toBe('down');
    const b = run(s, 1); expect(of([...a, ...b], 'up')).toHaveLength(1); expect(c.hp).toBe(400);
  });
  it('ปล่อยมือ เดินออก หรือคนชุบล้ม แล้วต้องเริ่มนับใหม่', () => {
    const s = lab(['sword', 'bow', 'fan']); dummy(s, 0, 30); const [a, , c] = s.debug.ps; s.debug.hurt(c, 1e9);
    s.revive(1, true); run(s, 2); s.revive(1, false); run(s, 0.2); expect(c.rev).toBe(0);
    s.revive(1, true); run(s, 2); s.debug.hurt(a, 1e9); run(s, 0.2); expect(c.rev).toBe(0); expect(c.st).toBe('down');
    expect(s.result).toBeNull();
  });
  it('ล้มหมดทั้งปาร์ตี้แพ้ทันที', () => {
    const s = lab(['sword', 'bow']); dummy(s, 0, 30); s.debug.ps.forEach((p) => s.debug.hurt(p, 1e9)); s.step(0.1); expect(s.result).toBe('lose');
  });
  it('ออกจากด่านแล้วกลับมาได้', () => {
    const s = lab(['sword', 'bow']); dummy(s, 0, 30); s.leave(2); run(s, 1); expect(s.debug.ps[1].st).toBe('gone');
    s.back(2); expect(s.debug.ps[1].st).toBe('ok');
  });
});

describe('ทั้งด่าน', () => {
  it.each([[['sword']], [['bow']], [['qin']], [['spear']], [['brush']], [['brush', 'spear', 'fan', 'bow', 'qin', 'sword', 'brush', 'brush']], [['spear', 'fan', 'bow', 'qin']], [['sword', 'bow', 'fan', 'qin']], [['sword', 'bow', 'fan']]] as ClassId[][][])('Auto %j ผ่านครบ 3 ระลอกและเจอบอส', (cls) => {
    const s = make(cls); s.debug.ps.forEach((p) => { s.setAuto(p.id, true); p.max = p.hp = 1e7; });
    const ev = run(s, 900);
    expect(of(ev, 'wave').map((e) => e.n)).toEqual([1, 2, 3]);
    expect(of(ev, 'wave')).toHaveLength(3); expect(of(ev, 'boss')).toHaveLength(1);
    expect(s.result).toBe('win');
    expect(MOBS.leaf.hp).toBeGreaterThan(0);
  });
  it('เมล็ดสุ่มเดียวกันให้ผลเหมือนกัน', () => {
    const go = () => { const s = make(['bow', 'fan'], 42); [1, 2].forEach((i) => s.setAuto(i, true)); run(s, 60); return JSON.stringify(s.snapshot()); };
    expect(go()).toBe(go());
  });
});
