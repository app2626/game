// รัน: M=4 npx vitest run --config tools/pals.config.ts — เพื่อน AI ทั้งทีมสู้เอง ดูว่าหลบท่าของบอสได้แค่ไหน ไม่ใช่ชุดทดสอบ
import { it } from 'vitest';
import { Pal } from '../shared/pal';
import { Sim } from '../shared/sim';
import type { ClassId } from '../shared/data';
import type { ClientMsg } from '../shared/protocol';
it('pals', () => {
  for (const cls of ['sword bow fan qin', 'sword bow fan spear', 'sword bow fan brush'].map((s) => s.split(' ') as ClassId[])) {
    let win = 0, time = 0; const hurt: Record<string, number> = {}, seen: Record<string, number> = {}, N = 12;
    for (let n = 0; n < N; n++) {
      const s = new Sim({ players: cls.map((c, i) => ({ id: i + 1, cls: c })), tier: 1, stage: Number(process.env.M ?? 1), seed: n * 31 + 3 }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = 5.7 + i; p.z = -84; });
      const pals = cls.map((_, i) => { const id = i + 1, p = new Pal((m: ClientMsg) => { if (m.t === 'auto') s.setAuto(id, m.on); else if (m.t === 'mv') s.move(id, m.x, m.z, m.r); else if (m.t === 'act') s.act(id, m.k, m.r); else if (m.t === 'help') s.revive(id, m.on); }); p.id = id; p.on({ t: 'start' } as never); return p; });
      while (!s.result) { s.step(0.05); s.step(0.05); const ev = s.drain(), moves = new Set(ev.flatMap((e) => (e.e === 'boom' ? [e.move] : []))); for (const m of moves) { seen[m] = (seen[m] ?? 0) + cls.length; hurt[m] = (hurt[m] ?? 0) + ev.filter((e) => e.e === 'hurt').length; } for (const p of pals) p.on({ t: 's', s: s.snapshot(), ev } as never); }
      if (s.result === 'win') win++; time += s.t;
    }
    process.stdout.write(`\n${cls.join('+')} ชนะ ${win}/${N} เฉลี่ย ${(time / N / 60).toFixed(1)} น. โดน ${Object.keys(seen).map((k) => `${k} ${Math.round((hurt[k] / seen[k]) * 100)}%`).join(' ')}\n`);
  }
}, 60000);
