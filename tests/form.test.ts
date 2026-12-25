import { describe, expect, it } from 'vitest';
import { FORM } from '../shared/data';
import { parseClientMsg } from '../shared/protocol';
import { Sim, type Ev } from '../shared/sim';
import { ARENA } from '../shared/world';

const make = (n = 1) => { const s = new Sim({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: 'bow' as const })), tier: 1, seed: 3 }); s.debug.setCleared(3); s.debug.ps.forEach((p, i) => { p.x = ARENA.x + i; p.z = ARENA.z + 6; }); return s; };
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 20; i++) s.step(0.05); };
const casts = (e: Ev[]) => e.filter((x) => x.e === 'cast' && x.k === 'form').length;
const target = (s: Sim, dx = 0) => { const e = s.debug.spawn('wolf', ARENA.x + dx, ARENA.z + 3); e.hp = e.max = 1e6; e.busyUntil = 1e9; return e; };

describe('ร่างเซียน', () => {
  it('เซิร์ฟเวอร์รับปุ่มแปลงร่าง', () => expect(parseClientMsg('{"t":"act","k":"form","r":0}')).toEqual({ t: 'act', k: 'form', r: 0 }));
  it('ปราณไม่เต็มแปลงร่างไม่ได้ เต็มแล้วแปลงได้ครั้งเดียว', () => {
    const s = make(), p = s.debug.ps[0]; p.qi = 99; s.act(1, 'form', 0); expect(casts(s.drain())).toBe(0); expect(s.snapshot().ps[0]).toMatchObject({ qi: 99, form: 0 });
    p.qi = 100; s.act(1, 'form', 0); s.act(1, 'form', 0); expect(casts(s.drain())).toBe(1); expect(s.snapshot().ps[0]).toMatchObject({ qi: 100, form: 1 });
  });
  it('หลอดลดตามเวลาแล้วกลับร่างเดิมที่ศูนย์', () => {
    const s = make(), p = s.debug.ps[0]; p.qi = 100; s.act(1, 'form', 0); run(s, FORM.time / 2); const h = s.snapshot().ps[0]; expect(h.form).toBe(1); expect(Math.abs(h.qi - 50)).toBeLessThan(3);
    run(s, FORM.time / 2 + 0.1); expect(s.snapshot().ps[0]).toMatchObject({ qi: 0, form: 0 });
  });
  it('ตีโดนได้ปราณ แต่ตีโดนหลายตัวพร้อมกันไม่ได้เพิ่มเป็นทวีคูณ และในร่างเซียนไม่สะสม', () => {
    const s = make(), p = s.debug.ps[0]; target(s); s.act(1, 'atk', Math.PI); run(s, 0.5); expect(p.qi).toBe(FORM.hit);
    p.qi = 100; target(s, 1); target(s, -1); s.act(1, 'form', Math.PI); expect(p.qi).toBe(0); run(s, 1); s.act(1, 'atk', Math.PI); run(s, 0.5); expect(p.qi).toBe(0);
  });
  it('ตีแรงขึ้น และคลื่นตอนแปลงร่างโดนศัตรูรอบตัว', () => {
    const s = make(), p = s.debug.ps[0], e = target(s); p.hp = p.max = 1e6;
    p.qi = 100; s.act(1, 'form', 0); expect(e.hp).toBeLessThan(1e6);
    const hit = (f: boolean) => { let v = 0; for (let i = 0; i < 40; i++) { p.formUntil = f ? 1e9 : 0; const b = p.dealt; s.act(1, 'atk', Math.PI); run(s, 0.7); v += p.dealt - b; } return v; };
    const r = hit(true) / hit(false); expect(r).toBeGreaterThan(1.35); expect(r).toBeLessThan(1.65);
  });
  it('โดนตีและชุบเพื่อนได้ปราณ ล้มแล้วหลุดจากร่างเซียน', () => {
    const s = make(2), [a, b] = s.debug.ps; target(s); s.debug.hurt(a, 10); expect(a.qi).toBe(FORM.hurt);
    b.qi = 100; s.act(2, 'form', 0); s.debug.hurt(b, 1e6); expect(b.st).toBe('down'); expect(s.snapshot().ps[1].form).toBe(0);
    s.revive(1, true); run(s, 3.2); expect(b.st).toBe('ok'); expect(a.qi).toBeGreaterThanOrEqual(FORM.hurt + FORM.save);
  });
  it('Auto และเพื่อน AI แปลงร่างเองเมื่อสู้บอส', () => {
    const s = make(), p = s.debug.ps[0]; p.qi = 100; p.hp = p.max = 1e6; const e = s.debug.spawn('boss', ARENA.x, ARENA.z); e.hp = e.max = 1e7; s.setAuto(1, true); run(s, 1); expect(casts(s.drain())).toBe(1);
  });
});
