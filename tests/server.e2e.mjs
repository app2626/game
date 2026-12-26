// ทดสอบกับเซิร์ฟเวอร์จริงที่รันอยู่: node tests/server.e2e.mjs http://127.0.0.1:8787
import WebSocket from 'ws';
import assert from 'node:assert/strict';
const base = process.argv[2] ?? 'http://127.0.0.1:8787', ws = base.replace('http', 'ws');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (n) => n.toString(16).repeat(32);
function open(code, n, headers) {
  const s = new WebSocket(`${ws}/api/rooms/${code}/ws`, { headers }), box = [];
  s.on('message', (d) => box.push(JSON.parse(d))); s.on('error', () => box.push({ t: 'neterr' }));
  s.on('open', () => s.send(JSON.stringify({ t: 'hi', v: 22, key: key(n), name: `เพื่อน${n}`, cls: ['sword', 'bow', 'fan', 'spear', 'qin', 'brush'][n % 6] })));
  return { s, box, say: (m) => s.send(JSON.stringify(m)), last: (t) => box.filter((m) => m.t === t).at(-1) };
}
const { code } = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json();
assert.match(code, /^[A-Z2-9]{6}$/);
const ps = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => open(code, n)); for (let i = 0; i < 25 && ps.some((p) => p.last('room')?.members.length !== 8); i++) await sleep(200);
assert.equal(ps[0].last('room').members.length, 8);
const ninth = open(code, 9); await sleep(300); assert.equal(ninth.last('close').why, 'full');
const none = open('ZZZZZZ', 10); await sleep(300); assert.equal(none.last('close').why, 'gone');
const evil = open(code, 11, { origin: 'https://evil.example' }); await sleep(300); assert.equal(evil.box[0].t, 'neterr');
const host = ps.find((p) => p.last('room').you === p.last('room').host);
ps.filter((p) => p !== host).forEach((p) => p.say({ t: 'ready', on: true })); await sleep(150);
host.say({ t: 'start' }); await sleep(200);
ps.forEach((p) => { p.box.length = 0; p.say({ t: 'auto', on: true }); }); await sleep(5000);
const n = ps[1].box.filter((m) => m.t === 's').length;
assert.ok(n >= 44 && n <= 56, `สถานะ ${n / 5} ครั้ง/วิ`);
const bytes = ps[1].box.reduce((a, m) => a + JSON.stringify(m).length, 0) / 5 / 1024;
ps[2].s.terminate(); await sleep(400); assert.equal(ps[1].last('room').members.filter((m) => m.on).length, 7);
const again = open(code, 3); await sleep(400); assert.equal(again.last('room').members.length, 8);
const two = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json(), solo = open(two.code, 8); await sleep(400);
solo.say({ t: 'bots', n: 3 }); await sleep(200); assert.equal(solo.last('room').members.filter((m) => m.bot).length, 3);
solo.say({ t: 'stage', n: 3 }); solo.say({ t: 'start' }); await sleep(1500); const duo = solo.last('s').s; assert.equal(duo.ps.length, 4); assert.equal(duo.foe, 1); assert.equal(duo.gate, -999); assert.ok(duo.ps.every((p) => p.z < -75), 'ศึกสองอสูรต้องเริ่มหน้าลานบอส');
const three = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json(), lava = open(three.code, 9); await sleep(400);
const bare = lava.last('room'); lava.say({ t: 'grow', g: { lv: 1, st: 0, w: 0, gear: '441F'.repeat(3) + '0'.repeat(20) } }); lava.say({ t: 'wear', n: 324 * 124 + 81000 * 3 + 324000 * 7 }); lava.say({ t: 'bots', n: 3 }); await sleep(200); assert.equal(bare.members[0].wear, 0); assert.equal(lava.last('room').members.find((m) => !m.bot).wear, 324 * 124 + 81000 * 3 + 324000 * 7); lava.say({ t: 'stage', n: 5 }); await sleep(200); assert.equal(lava.last('room').stage, 5); lava.say({ t: 'start' }); await sleep(1500); assert.equal(lava.last('s').s.ps.length, 4); assert.equal(lava.last('s').s.ps.find((p) => p.id === lava.last('room').you).max, Math.round(1100 * 1.3), 'ศิลาครบชุด 6 ดาวต้องได้ HP +30%'); assert.equal(lava.last('s').s.foe, 4, 'ด่านลาวาต้องเป็นขุนพลศิลา'); assert.ok(lava.last('s').s.ps.every((p) => p.ride === 1), 'ทุกคนต้องเริ่มบนหลังสัตว์'); assert.ok(lava.last('s').s.orb > 0);
lava.say({ t: 'auto', on: true }); await sleep(9500); const rode = lava.last('s').s; assert.ok(rode.orb < 4095, 'ต้องเก็บดวงปราณได้'); assert.ok(rode.ps.every((p) => p.qi > 0), 'ทั้งทีมต้องได้ปราณ'); assert.ok(rode.ps.some((p) => !p.ride), 'ถึงเขตศัตรูแล้วต้องลง');
// แข่งควบ: หัวหน้าห้องเท่านั้นที่เปลี่ยนโหมดได้ ทุกคนเห็นลำดับเดียวกัน และเร่งได้จริง
const four = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json(), r1 = open(four.code, 1); await sleep(400); const r2 = open(four.code, 2); await sleep(400);
r2.say({ t: 'race', on: true }); await sleep(200); assert.equal(r1.last('room').race, false); r1.say({ t: 'race', on: true }); r2.say({ t: 'cup', on: true }); r1.say({ t: 'bots', n: 2 }); await sleep(250); assert.equal(r2.last('room').race, true); assert.equal(r2.last('room').cup, false); r1.say({ t: 'cup', on: true });
r2.say({ t: 'ready', on: true }); await sleep(150); r1.say({ t: 'start' }); await sleep(600); assert.equal(r2.last('room').tour.n, 0); assert.equal(new Set(r2.last('room').tour.route).size, 3); const grid = r2.last('s').s; assert.equal(grid.race.ps.length, 4); assert.ok(grid.race.go > 2); assert.equal(grid.es.length, 0);
await sleep(4200); r1.say({ t: 'act', k: 'form', r: Math.PI }); await sleep(500); const run = r2.last('s').s; assert.ok(run.ps.find((p) => p.id === r1.last('room').you).form, 'ต้องเร่งได้'); assert.deepEqual(run.race.ps.map((p) => p.place).sort(), [1, 2, 3, 4]); assert.ok(run.ps.some((p) => p.z < 38), 'AI ต้องออกวิ่ง');
// ประลอง: หัวหน้าห้องเท่านั้นที่เปิดได้ แบ่งข้างตรงกันทุกเครื่อง และทำให้อีกฝั่งเจ็บได้จริง
const five = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json(), d1 = open(five.code, 1); await sleep(400); const d2 = open(five.code, 2); await sleep(400);
d2.say({ t: 'duel', on: true }); await sleep(200); assert.equal(d1.last('room').duel, false); d1.say({ t: 'duel', on: true }); d1.say({ t: 'bots', n: 2 }); await sleep(200); assert.deepEqual(d2.last('room').members.map((m) => m.side), [0, 0, 1, 1]); d1.say({ t: 'pair', n: 1 }); d1.say({ t: 'bots', n: 0 }); await sleep(200); assert.deepEqual(d2.last('room').members.map((m) => m.side), [0, 1]);
d2.say({ t: 'ready', on: true }); await sleep(150); d1.say({ t: 'start' }); await sleep(600); const ring = d2.last('s').s; assert.equal(ring.ps.length, 2); assert.ok(ring.duel.go > 2); assert.equal(ring.es.length, 0); for (const p of [d1, d2]) p.say({ t: 'auto', on: true });
await sleep(8500); const bout = d2.last('s').s; assert.ok(bout.duel.n > 1 || bout.ps.some((p) => p.hp < p.max), 'ต้องสู้กันจนมีคนเจ็บ'); d2.say({ t: 'bye' }); await sleep(500); const won = d1.last('end'); assert.ok(won.duel.wins.some((w) => w === 2), 'อีกฝั่งออก ต้องชนะ');
// ไฟล์ที่ไม่มีต้องเป็น 404 ที่ไม่ถูกจำ ถ้าส่งหน้าแรกแทน เครื่องผู้เล่นจะจำของผิดไปเป็นปี
const cc = (r) => r.headers.get('cache-control') ?? '', gone = await fetch(`${base}/assets/index-gone.js`), page = await fetch(`${base}/`), js = /assets\/index-[^"]+\.js/.exec(await page.text())[0], code_ = await fetch(`${base}/${js}`);
assert.equal(gone.status, 404); assert.match(cc(gone), /no-store/); assert.match(cc(page), /max-age=0/); assert.match(cc(code_), /immutable/); assert.equal((await fetch(`${base}/app.webmanifest`)).status, 200);
console.log(`ผ่าน: ห้อง ${code} · ${n / 5} ครั้ง/วิ · ${bytes.toFixed(1)} KB/วิ ต่อคน`);
process.exit(0);
