/** จำลองประลองทุกคู่สายด้วย AI เก่งเท่ากัน ไว้ปรับ EDGE ใน shared/duel.ts: npx vitest run --config tools/duel.config.ts (N = รอบต่อคู่, K = ความเก่ง) */
import { it } from 'vitest';
import { CLASS_IDS, type ClassId } from '../shared/data';
import { Duel, winnerOf } from '../shared/duel';

const N = Number(process.env.N ?? 30), K = Number(process.env.K ?? 0.7);
export function bout(a: ClassId[], b: ClassId[], seed: number, skill = K) {
  const d = new Duel({ seed, skill, players: [...a.map((cls, i) => ({ id: 1 + i, cls, bot: true, side: 0 as const })), ...b.map((cls, i) => ({ id: 11 + i, cls, bot: true, side: 1 as const }))] });
  for (let i = 0; i < 6000 && !d.result; i++) { d.step(0.1); d.drain(); } return { w: winnerOf(d.outcome()), t: d.t, n: d.outcome().wins[0] + d.outcome().wins[1], rounds: d.snapshot().duel!.n };
}
it('คู่สาย', () => {
  let len = 0, rounds = 0; const out: string[] = ['สาย   ' + CLASS_IDS.map((c) => c.padStart(6)).join('') + '   รวม'];
  for (const a of CLASS_IDS) { let sum = 0; const row = CLASS_IDS.map((b) => { let w = 0; for (let i = 0; i < N; i++) { const flip = i % 2, r = flip ? bout([b], [a], 77 + i * 131) : bout([a], [b], 77 + i * 131); w += r.w === -1 ? 0.5 : +((r.w === 0) !== !!flip); len += r.t; rounds += r.rounds; } if (a !== b) sum += w / N; return `${Math.round((w / N) * 100)}%`.padStart(6); }); out.push(a.padEnd(6) + row.join('') + `  ${Math.round((sum / (CLASS_IDS.length - 1)) * 100)}%`); }
  process.stdout.write("\n" + out.join('\n') + `\nยกละ ${(len / rounds).toFixed(1)} วิ (รวมพัก) · นัดละ ${(len / (N * CLASS_IDS.length ** 2)).toFixed(0)} วิ`);
}, 200000);
it('คู่ 2 ต่อ 2 แต่ละสายจับกับทุกสาย', () => {
  const got: Record<string, [number, number]> = {}; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = () => CLASS_IDS[Math.floor(r() * CLASS_IDS.length)]; let len = 0;
  for (let i = 0; i < N * 12; i++) { const a = [pick(), pick()], b = [pick(), pick()], o = bout(a, b, 5 + i * 17); len += o.t; for (const [t, side] of [[a, 0], [b, 1]] as const) for (const c of t) { const g = (got[c] ??= [0, 0]); g[1]++; g[0] += o.w === -1 ? 0.5 : +(o.w === side); } }
  process.stdout.write("\n" + '2v2 ' + Object.entries(got).map(([c, [w, n]]) => `${c} ${Math.round((w / n) * 100)}%`).join(' · ') + ` · นัดละ ${(len / (N * 12)).toFixed(0)} วิ`);
}, 200000);
