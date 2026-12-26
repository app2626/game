import { beforeEach, describe, expect, it } from 'vitest';
import { cleanName, parseClientMsg, VERSION, type ServerMsg } from '../shared/protocol';
import { GONE_AFTER, IDLE_AFTER, RoomCore } from '../shared/room';

let now = 0, room: RoomCore; let box: Record<string, ServerMsg[]>; let closed: Record<string, string>;
const key = (n: number) => String(n).repeat(32).slice(0, 32);
const say = (c: string, m: object) => room.message(c, JSON.stringify(m));
const join = (c: string, n = Number(c), cls = 'sword') => { room.open(c); say(c, { t: 'hi', v: VERSION, key: key(n), name: `เพื่อน${n}`, cls }); };
const last = <T extends ServerMsg['t']>(c: string, t: T) => box[c]?.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t).at(-1);
const wait = (ms: number) => { for (let i = 0; i < ms / 100; i++) { now += 100; room.tick(); } };
beforeEach(() => {
  now = 1000; box = {}; closed = {};
  room = new RoomCore({ send: (c, m) => (box[c] ??= []).push(structuredClone(m)), close: (c, w) => { closed[c] = w; }, now: () => now, seed: () => 7 });
});
const startWith = (n: number) => { for (let i = 1; i <= n; i++) { join(String(i)); if (i > 1) say(String(i), { t: 'ready', on: true }); } say('1', { t: 'start' }); };

describe('ห้องรอ', () => {
  it('รับ 8 คน คนที่ 9 ได้ข้อความห้องเต็ม', () => {
    for (let i = 1; i <= 9; i++) join(String(i));
    expect(last('8', 'room')!.members).toHaveLength(8); expect(closed['9']).toBe('full');
  });
  it('เฉพาะหัวห้องเริ่มได้ และทุกคนต้องพร้อม', () => {
    join('1'); join('2');
    say('2', { t: 'start' }); expect(last('1', 'room')!.phase).toBe('lobby');
    say('1', { t: 'start' }); expect(last('1', 'room')!.phase).toBe('lobby');
    say('2', { t: 'ready', on: true }); say('1', { t: 'start' }); expect(last('2', 'room')!.phase).toBe('run');
  });
  it('หัวห้องกดออก สิทธิ์ย้ายไปคนที่เข้ามาก่อน', () => {
    join('1'); join('2'); join('3'); say('1', { t: 'bye' });
    expect(closed['1']).toBe('bye'); expect(last('3', 'room')!.host).toBe(2); expect(last('3', 'room')!.members).toHaveLength(2);
  });
  it('เปิดซ้ำสองแท็บ แท็บเก่าถูกแทนที่และไม่กลายเป็นสองคน', () => {
    join('1'); join('1b', 1); expect(closed['1']).toBe('replaced'); expect(last('1b', 'room')!.members).toHaveLength(1);
    room.drop('1'); expect(last('1b', 'room')!.members[0].on).toBe(true);
  });
  it('เวอร์ชันไม่ตรงถูกแจ้ง และห้องที่เงียบนานถูกปิด', () => {
    room.open('x'); say('x', { t: 'hi', v: 99, key: key(9), name: 'ทดสอบ', cls: 'bow' }); expect(closed['x']).toBe('version');
    join('1'); now += IDLE_AFTER + 1; room.tick(); expect(closed['1']).toBe('idle');
  });
});

describe('ระหว่างลุยด่าน', () => {
  it('ส่งสถานะราว 10 ครั้งต่อวินาที', () => {
    startWith(2); box['1'] = []; wait(3000); expect(box['1'].filter((m) => m.t === 's').length).toBeGreaterThanOrEqual(29);
  });
  it('หลุดแล้ว Auto เล่นแทน กลับมาด้วยกุญแจเดิมได้ตัวละครเดิม', () => {
    startWith(2); wait(500); room.drop('2'); wait(1000);
    expect(last('1', 's')!.s.ps[1].auto).toBe(1); expect(last('1', 'room')!.members[1].on).toBe(false);
    join('2b', 2); wait(200);
    expect(last('2b', 'room')!.you).toBe(2); expect(last('2b', 's')!.s.ps[1].auto).toBe(0); expect(last('2b', 'room')!.members).toHaveLength(2);
  });
  it('หลุดเกิน 60 วินาทีตัวละครหาย แต่กลับมาได้จนจบรอบ', () => {
    startWith(2); room.debug.sim!.debug.ps.forEach((p) => { p.hp = p.max = 1e9; });
    room.drop('1'); wait(GONE_AFTER + 200);
    expect(last('2', 's')!.s.ps[0].st).toBe('gone'); expect(last('2', 'room')!.host).toBe(2);
    join('1b', 1); wait(200); expect(last('1b', 'room')!.you).toBe(1); expect(last('1b', 's')!.s.ps[0].st).toBe('ok');
  });
  it('คนเข้ากลางด่านต้องรอ และขยับตัวละครในด่านไม่ได้', () => {
    startWith(1); join('2'); expect(last('2', 'room')!.members[1].run).toBe(false);
    say('2', { t: 'mv', x: 0, z: 0, r: 0 }); say('2', { t: 'act', k: 'atk', r: 0 }); wait(200); expect(last('2', 's')!.s.ps).toHaveLength(1);
  });
  it('ออกกลางด่านแล้วมีคนใหม่เข้า เลขไม่ชนกับตัวละครเดิม', () => {
    startWith(2); say('2', { t: 'bye' }); join('3'); expect(last('3', 'room')!.you).toBe(3);
  });
  it('ทุกคนหลุด ห้องหยุดคำนวณ กลับมาแล้วเล่นต่อจากเดิม', () => {
    startWith(2); wait(1000); expect(room.busy).toBe(true);
    room.drop('1'); room.drop('2'); expect(room.busy).toBe(false);
    const t = room.debug.sim!.t; now += 300_000; room.tick(); expect(room.debug.sim!.t).toBe(t);
    join('1b', 1); expect(room.busy).toBe(true); wait(300); expect(room.debug.sim!.t).toBeLessThan(t + 1);
    expect(last('1b', 's')!.s.ps.map((p) => p.st)).toEqual(['ok', 'ok']);
  });
  it('จบด่านแล้วกลับห้องรอ เริ่มรอบใหม่ได้', () => {
    startWith(1); const s = room.debug.sim!; s.debug.ps[0].selfUsed = true; s.debug.hurt(s.debug.ps[0], 1e9); wait(200);
    expect(last('1', 'end')!.win).toBe(false); expect(last('1', 'room')!.phase).toBe('lobby'); expect(room.busy).toBe(false);
    say('1', { t: 'start' }); expect(last('1', 'room')!.phase).toBe('run');
  });
});

describe('ข้อความไม่หวังดี', () => {
  it('ข้อความเสียถูกทิ้งโดยห้องไม่พัง', () => {
    startWith(2);
    for (const bad of ['', '{', 'null', '[]', '1', '{"t":"mv"}', '{"t":"mv","x":1e999,"z":0,"r":0}', '{"t":"act","k":"__proto__","r":0}', '{"t":"say","i":-1}', '{"t":"say","i":1.5}', 'x'.repeat(9999), '{"t":"cls","cls":"constructor"}'])
      { expect(parseClientMsg(bad)).toBeNull(); room.message('2', bad); }
    room.message('2', new ArrayBuffer(8)); wait(300); expect(last('1', 's')!.s.ps).toHaveLength(2);
  });
  it('ส่งถี่เกินไปถูกตัด ไม่กระทบคนอื่น', () => {
    startWith(2); for (let i = 0; i < 1000; i++) say('2', { t: 'act', k: 'atk', r: 0 });
    expect(closed['2']).toBe('spam'); wait(300); expect(last('1', 'room')!.phase).toBe('run'); expect(closed['1']).toBeUndefined();
  });
  it('ชื่อเล่นถูกล้างอักขระซ่อน และนับสระไทยเป็นตัวเดียว', () => {
    expect(cleanName('  แก๊ง\u202e\u200bเพื่อน \n ')).toBe('แก๊งเพื่อน');
    expect(cleanName('ผู้กล้าแห่งขุนเขา')).toBe('ผู้กล้าแห่งขุนเขา');
    expect(cleanName('ก')).toBeNull(); expect(cleanName('a'.repeat(17))).toBeNull(); expect(cleanName('ก' + '้'.repeat(80))).toBeNull(); expect(cleanName(5)).toBeNull();
  });
});

describe('ระดับความยากและเลเวล', () => {
  const hi = (c: string, g: object) => { room.open(c); say(c, { t: 'hi', v: VERSION, key: key(Number(c)), name: `เพื่อน${c}`, cls: 'sword', g }); };
  it('หัวห้องเลือกได้ไม่เกินที่ปลดล็อก เพื่อนเลือกแทนไม่ได้', () => {
    hi('1', { lv: 6, st: 1, w: 0 }); hi('2', { lv: 20, st: 3, w: 10 }); expect(last('2', 'room')!.members.map((m) => m.lv)).toEqual([6, 20]);
    say('2', { t: 'tier', n: 2 }); expect(last('1', 'room')!.tier).toBe(1); say('1', { t: 'tier', n: 4 }); expect(last('2', 'room')!.tier).toBe(2);
    say('1', { t: 'tier', n: 9 }); say('1', { t: 'tier', n: 0 }); expect(last('2', 'room')!.tier).toBe(2);
    expect(last('2', 'room')!.stage).toBe(1); say('2', { t: 'stage', n: 2 }); expect(last('1', 'room')!.stage).toBe(1); say('1', { t: 'stage', n: 2 }); expect(last('2', 'room')!.stage).toBe(2);
    say('1', { t: 'stage', n: 8 }); say('1', { t: 'stage', n: 0 }); expect(last('2', 'room')!.stage).toBe(2);
    say('1', { t: 'bye' }); expect(last('2', 'room')).toMatchObject({ host: 2, tier: 4 });
  });
  it('เปลี่ยนชุดแล้วทุกคนเห็น ไม่ต้องกดพร้อมใหม่ และค่าเพี้ยนเป็นชุดเริ่มต้น', () => {
    hi('1', {}); hi('2', {}); say('2', { t: 'ready', on: true }); say('2', { t: 'wear', n: 77 }); expect(last('1', 'room')!.members[1]).toMatchObject({ wear: 77, ready: true });
    say('2', { t: 'wear', n: 1e16 }); expect(last('1', 'room')!.members.map((m) => m.wear)).toEqual([0, 0]);
  });
  it('พลังและระดับถูกล็อกตอนเริ่ม อัปเกรดกลางรอบมีผลรอบหน้า', () => {
    hi('1', { lv: 6, st: 1, w: 2 }); say('1', { t: 'tier', n: 2 }); say('1', { t: 'start' }); const p = room.debug.sim!.debug.ps[0]; expect([p.max, p.atk]).toEqual([2016, 111]);
    say('1', { t: 'stage', n: 2 }); expect(last('1', 'room')!.stage).toBe(1); expect(room.debug.sim!.stage).toBe(1); // ระหว่างลุยเปลี่ยนด่านไม่ได้
    say('1', { t: 'tier', n: 1 }); say('1', { t: 'grow', g: { lv: 20, st: 3, w: 10 } }); expect(last('1', 'room')).toMatchObject({ tier: 2, phase: 'run' }); expect(p.max).toBe(2016);
    p.selfUsed = true; room.debug.sim!.debug.hurt(p, 1e9); wait(300); expect(last('1', 'end')).toMatchObject({ win: false, tier: 2 }); expect(last('1', 'room')!.members[0].lv).toBe(20);
  });
});

describe('เพื่อน AI', () => {
  const bots = (c: string) => last(c, 'room')!.members.filter((m) => m.bot);
  it('หัวห้องเติมได้ เลือกสายที่ทีมขาด เก่งเท่าหัวห้อง และคนอื่นสั่งไม่ได้', () => {
    join('1', 1, 'sword'); join('2', 2, 'fan'); say('2', { t: 'bots', n: 2 }); expect(bots('1')).toHaveLength(0);
    say('1', { t: 'grow', g: { lv: 12, st: 2, w: 6 } }); say('1', { t: 'bots', n: 1 }); expect(bots('2').map((m) => [m.cls, m.lv, m.ready])).toEqual([['bow', 12, true]]);
    say('1', { t: 'bots', n: 4 }); expect(last('1', 'room')!.members).toHaveLength(6); expect(new Set(last('1', 'room')!.members.map((m) => m.id)).size).toBe(6); expect(new Set(bots('1').map((m) => m.cls)).size).toBe(4);
    say('1', { t: 'bots', n: 9 }); expect(bots('1')).toHaveLength(4);
  });
  it('เพื่อนจริงเข้ามาได้ที่ก่อน ออกแล้ว AI กลับมาแทน', () => {
    join('1'); say('1', { t: 'bots', n: 3 }); expect(bots('1')).toHaveLength(3);
    for (let n = 2; n <= 5; n++) join(String(n)); expect(bots('1')).toHaveLength(3); for (let n = 6; n <= 8; n++) join(String(n)); expect(bots('1')).toHaveLength(0); expect(closed['8']).toBeUndefined(); expect(last('8', 'room')!.members).toHaveLength(8);
    say('8', { t: 'bye' }); expect(bots('1')).toHaveLength(1);
  });
  it('ไม่ต้องรอ AI กดพร้อม และ AI ไม่มีวันได้เป็นหัวห้อง', () => {
    join('1'); say('1', { t: 'bots', n: 3 }); join('2'); say('2', { t: 'ready', on: true }); say('1', { t: 'start' }); wait(500);
    expect(last('2', 's')!.s.ps).toHaveLength(5); say('1', { t: 'bye' }); wait(300); expect(last('2', 'room')!.host).toBe(2);
  });
  it('เข้ามาระหว่างที่ AI ลุยอยู่ ได้รอในห้องและไม่ชนเลขกัน', () => {
    join('1'); say('1', { t: 'bots', n: 3 }); say('1', { t: 'start' }); wait(300); join('2');
    const r = last('2', 'room')!, me = r.members.find((m) => m.id === r.you)!; expect(me.run).toBe(false); expect(new Set(r.members.map((m) => m.id)).size).toBe(5);
    const d = room.debug.sim!.debug; d.ps.forEach((p) => { p.selfUsed = true; }); d.ps.forEach((p) => d.hurt(p, 1e9)); wait(1000); expect(last('2', 'room')!.phase).toBe('lobby'); expect(last('2', 'room')!.members).toHaveLength(5); expect(bots('2')).toHaveLength(3);
  });
  it('AI ลุยไปกับหัวห้องจนถึงบอสและตีโดน', () => {
    join('1'); say('1', { t: 'bots', n: 3 }); say('1', { t: 'start' }); say('1', { t: 'auto', on: true }); wait(420_000);
    const st = last('1', 'end')?.stats ?? room.debug.sim!.stats(); expect(st).toHaveLength(4); expect(st.filter((x) => x.dealt > 500)).toHaveLength(4);
  });
});
