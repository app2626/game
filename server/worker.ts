import { DurableObject } from 'cloudflare:workers';
import { MAX_MSG } from '../shared/protocol';
import { RoomCore, TICK } from '../shared/room';

interface Env { ROOM: DurableObjectNamespace<Room>; ASSETS: Fetcher; LIMIT: RateLimit }

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // ตัดตัวที่อ่านสับสน: I L O 0 1
const CODE = new RegExp(`^[${ABC}]{6}$`);
const SWEEP = 5 * 60_000;
const json = (o: unknown, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });

function newCode() {
  let s = '';
  while (s.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && s.length < 6) s += ABC[b % 31];
  return s;
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return new Response('ไม่พบไฟล์นี้', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } }); // มาถึงตรงนี้เฉพาะเมื่อไม่มีไฟล์ ห้ามส่งหน้าแรกแทน เพราะเครื่องจะจำผิดไปเป็นปี
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) return json({ why: 'origin' }, 403);
    try {
      if (!(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') ?? 'local' })).success) return json({ why: 'slow' }, 429);
      if (url.pathname === '/api/rooms' && req.method === 'POST') {
        for (let i = 0; i < 5; i++) { const code = newCode(); if (await env.ROOM.getByName(code).create()) return json({ code }); }
        return json({ why: 'busy' }, 503);
      }
      const m = url.pathname.match(/^\/api\/rooms\/([^/]+)\/ws$/);
      if (m && req.headers.get('upgrade') === 'websocket') return CODE.test(m[1]) ? await env.ROOM.getByName(m[1]).fetch(req) : json({ why: 'gone' }, 404);
      return json({ why: 'path' }, 404);
    } catch (e) {
      console.error('api', url.pathname.replace(/[^/]+\/ws$/, '*/ws'), e);
      const quota = /free tier|exceeded|limit/i.test(String(e));
      return json({ why: quota ? 'quota' : 'error' }, 503);
    }
  },
} satisfies ExportedHandler<Env>;

export class Room extends DurableObject<Env> {
  private socks = new Map<string, WebSocket>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private n = 0;
  private core = new RoomCore({
    now: () => Date.now(),
    send: (id, m) => { try { this.socks.get(id)?.send(JSON.stringify(m)); } catch { /* ปิดไปแล้ว เหตุการณ์ close จะตามมา */ } },
    close: (id, why) => { const s = this.socks.get(id); this.socks.delete(id); try { s?.close(4000, why); } catch { /* ปิดไปแล้ว */ } },
  });

  /** จองรหัสห้อง คืน false ถ้ารหัสนี้มีคนใช้อยู่ */
  async create(): Promise<boolean> {
    if (await this.ctx.storage.get('made')) return false;
    await this.ctx.storage.put('made', Date.now());
    await this.ctx.storage.setAlarm(Date.now() + SWEEP);
    return true;
  }

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    // ส่งเหตุผลผ่าน WebSocket เพราะเบราว์เซอร์อ่านรหัสสถานะ HTTP ตอนต่อไม่ติดไม่ได้
    if (!(await this.ctx.storage.get('made'))) {
      server.send(JSON.stringify({ t: 'close', why: 'gone' })); server.close(4000, 'gone');
      return new Response(null, { status: 101, webSocket: client });
    }
    const id = String(++this.n);
    this.socks.set(id, server);
    this.core.open(id);
    const off = () => { if (this.socks.delete(id)) { this.core.drop(id); this.clock(); } };
    server.addEventListener('message', (e) => {
      if (typeof e.data === 'string' && e.data.length <= MAX_MSG) this.core.message(id, e.data);
      else this.core.message(id, null);
      this.clock();
    });
    server.addEventListener('close', off);
    server.addEventListener('error', off);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** นาฬิกาเดินเฉพาะตอนที่มีคนลุยด่านหรือรอคนหลุด */
  private clock() {
    if (this.core.busy && !this.timer) this.timer = setInterval(() => { this.core.tick(); if (!this.core.busy) this.clock(); }, TICK);
    else if (!this.core.busy && this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  async alarm() {
    this.core.tick();
    if (this.core.empty) await this.ctx.storage.deleteAll();
    else await this.ctx.storage.setAlarm(Date.now() + SWEEP);
  }
}
