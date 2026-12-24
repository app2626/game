/** ลุยเต็มรอบ 4 คนผ่านเซิร์ฟเวอร์จริง: npx wrangler dev แล้ว npx vitest run -c tools/online.config.ts --silent=false */
import { expect, it } from 'vitest';
import WebSocket from 'ws';
import { Pal } from '../client/src/net';
import { VERSION, type ServerMsg } from '../shared/protocol';
const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
it('ปาร์ตี้ 4 คนลุยจนจบรอบ', async () => {
  const { code } = (await (await fetch(`${BASE}/api/rooms`, { method: 'POST' })).json()) as { code: string }; const cls = ['sword', 'bow', 'fan', 'bow']; let started = false, log = '';
  const end = await new Promise<Extract<ServerMsg, { t: 'end' }>>((done, fail) => {
    cls.forEach((c, i) => setTimeout(() => {
      const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws`, { headers: { Origin: BASE } }), pal = new Pal((m) => ws.readyState === 1 && ws.send(JSON.stringify(m))); ws.on('error', fail);
      ws.on('open', () => { ws.send(JSON.stringify({ t: 'hi', v: VERSION, key: String(i + 1).repeat(32), name: `ผู้เล่น ${i + 1}`, cls: c })); setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 2500).unref(); if (i) ws.send('{"t":"ready","on":true}'); });
      ws.on('message', (d) => { const m = JSON.parse(String(d)) as ServerMsg; pal.on(m); if (m.t === 'close') fail(new Error(m.why)); if (i) return; if (m.t === 'room' && !started && m.members.filter((x) => x.ready).length === 3) { started = true; ws.send('{"t":"start"}'); } if (m.t === 's') for (const e of m.ev) if (['wave', 'clear', 'boss', 'phase', 'down', 'up', 'end'].includes(e.e)) log += `${Math.round(m.s.t)}:${e.e}${'n' in e ? e.n : ''} `; if (m.t === 'end') done(m); });
    }, i * 200));
  });
  console.log(log, JSON.stringify(end)); expect(end.stats).toHaveLength(4);
});
