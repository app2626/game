// รัน: npx vitest run --config tools/balance.config.ts  — จำลองคนเล่นที่หลบวงแดงได้บ้าง ไม่ใช่ชุดทดสอบ
import { it } from 'vitest';
import { Sim, inside } from '../shared/sim';
import type { ClassId } from '../shared/data';
import { fullBag, powerOf, withGear } from '../shared/gear';
import { cleanGrow } from '../shared/progress';
// ระดับความยากกับเลเวลที่คาดว่าคนเล่นจะมี: TIER=3 LV=11 W=5
const tier = Number(process.env.TIER ?? 1), lv = Number(process.env.LV ?? 1), grow = cleanGrow({ lv, st: 99, w: Number(process.env.W ?? 0),
  // G = ชุดอุปกรณ์กับดาว เช่น G=3x6 คือครบชุดมังกร 6 ดาวทั้ง 8 ช่อง
  gear: process.env.G ? ((([a, n]) => powerOf(fullBag(n), [0, 1, 2, 3, 4, 5, 6, 7].reduce((w, l) => withGear(w, l, a), 0)))(process.env.G.split('x').map(Number))) : '' });
it('balance', () => {
  const parties = (process.env.P ?? 'sword bow fan').split(' ').map((p) => p.split('+') as ClassId[]);
  for (const cls of parties) for (const skill of (process.env.S ?? '0 0.6 0.72 0.85').split(' ').map(Number)) {
    let win = 0, T = 0, B = 0, downs = 0; const N = Number(process.env.N ?? 8);
    for (let n = 0; n < N; n++) {
      const s = new Sim({ players: cls.map((c, i) => ({ id: i + 1, cls: c, grow })), tier, stage: Number(process.env.M ?? 1), mod: Number(process.env.MOD ?? 0), seed: n * 77 + 5 });
      cls.forEach((_, i) => s.setAuto(i + 1, true));
      let boss = 0; const plan: { at: number; id: number }[] = [];
      let q = n + 1; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
      while (!s.result) {
        s.step(0.1);
        for (const e of s.drain()) {
          if (e.e === 'warn') for (const p of s.debug.ps) if (p.st === 'ok' && inside(e.shape, p.x, p.z, 0.3) && rnd() < skill) plan.push({ at: s.t + e.dur - 0.15, id: p.id });
          if (e.e === 'boss') boss = s.t; if (e.e === 'down') downs++;
        }
        for (const d of plan.filter((d) => d.at <= s.t)) { s.debug.ps[d.id - 1].safeUntil = s.t + 0.5; /* เดินหรือกลิ้งหลบทัน */ plan.splice(plan.indexOf(d), 1); }
        const dn = s.debug.ps.find((p) => p.st === 'down');
        if (dn && skill > 0) { const h = s.debug.ps.filter((p) => p.st === 'ok').sort((a, b) => Math.hypot(a.x - dn.x, a.z - dn.z) - Math.hypot(b.x - dn.x, b.z - dn.z))[0]; if (h) { if (Math.hypot(h.x - dn.x, h.z - dn.z) > 2) s.move(h.id, h.x + (dn.x - h.x) * 0.2, h.z + (dn.z - h.z) * 0.2, 0); else s.revive(h.id, true); } }
      }
      if (s.result === 'win') win++; T += s.t; B += boss ? s.t - boss : 0;
    }
    process.stdout.write('\n' + `${cls.join('+').padEnd(20)} หลบ ${String(skill * 100).padStart(2)}%  ชนะ ${Math.round(win / N * 100)}%  รวม ${(T / N / 60).toFixed(1)} น.  บอส ${(B / N / 60).toFixed(1)} น.  ล้ม ${(downs / N).toFixed(1)}`);
  }
}, 60000);
