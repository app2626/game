import { describe, expect, it } from 'vitest';
import { Hits, MOVES } from '../client/src/hits';
import { Sim, type Ev } from '../shared/sim';
import { ARENA } from '../shared/world';

const circle = { s: 'circle', x: 0, z: 0, r: 1 } as const, boom = (move: string): Ev => ({ e: 'boom', shape: circle, move }), hurt = (p: number, v = 10): Ev => ({ e: 'hurt', p, v });
describe('ท่าที่โดนบ่อย', () => {
  it('นับเฉพาะของเรา และผูกกับท่าที่เพิ่งระเบิด', () => {
    const h = new Hits(); h.on([boom('storm'), boom('storm'), hurt(1), hurt(2), boom('bolts'), hurt(2)], 1); h.on([boom('storm'), hurt(1), { e: 'dodge', p: 1 }, { e: 'down', p: 1 }], 1);
    expect(h.tip(false)).toBe('โดน "พายุทั้งลาน" บ่อยสุด 2 ครั้ง · วิธีหลบ: วิ่งเข้าเสาแสง');
    expect(h.report()).toBe('โดนท่า: พายุทั้งลาน 2 · กลิ้งพ้น 1 · ล้ม 1 (ท่าสุดท้ายที่โดน: พายุทั้งลาน)');
  });
  it('โดนครั้งเดียวเตือนเฉพาะตอนแพ้ ไม่โดนเลยไม่เตือน', () => {
    const h = new Hits(); expect(h.tip(true)).toBe(''); expect(h.report()).toContain('ไม่โดนเลย'); h.on([boom('leap'), hurt(1)], 1); expect(h.tip(false)).toBe(''); expect(h.tip(true)).toContain('กระโดดทับ');
  });
  it('ทุกท่าที่ศัตรูใช้จริงมีชื่อและวิธีหลบ และทุกครั้งที่เจ็บมีท่ากำกับ', () => {
    const seen = new Set<string>();
    for (const stage of [1, 2, 4, 5, 6, 7, 8]) for (let seed = 1; seed < 4; seed++) {
      const s = new Sim({ players: [{ id: 1, cls: 'sword' }, { id: 2, cls: 'fan' }], tier: 1, stage, seed }); if (stage < 7 || seed > 1) { s.setAuto(1, true); s.setAuto(2, true); } /* ไม่มีใครไปยืนวงผนึกหรือวงตะวัน */ else { s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i * 2; p.z = ARENA.z + 5; }); } let after = '';
      const run = (until: () => boolean) => { for (let i = 0; i < 4000 && !s.result && !until(); i++) { s.step(0.05); s.debug.ps.forEach((p) => { p.hp = p.max; }); let first = true; for (const e of s.drain()) { if (e.e === 'boom') { seen.add(e.move); after = e.move; first = false; } if (e.e === 'hurt') { expect(first).toBe(false); expect(MOVES[after]).toBeTruthy(); } } } };
      run(() => s.debug.es.some((e) => e.k === 'boss')); let k = 0; run(() => { const b = s.debug.es.find((e) => e.k === 'boss'); if (b) b.hp = b.max * (k++ < 500 ? 0.9 : k < 1300 ? 0.6 : 0.3); return k > 3000; }); if (stage === 7 && seed === 1) expect(seen.has('void')).toBe(true); if (stage === 8 && seed === 1) expect(seen.has('sunburst')).toBe(true);
    }
    expect([...seen].filter((m) => !MOVES[m])).toEqual([]); expect(Object.keys(MOVES).filter((m) => !seen.has(m))).toEqual([]);
  });
});
