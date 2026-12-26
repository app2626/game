import { Band, semi, type Song } from './band';
import { store } from './store';

/** เสียงทั้งหมดสังเคราะห์สด ไม่มีไฟล์เสียง ดนตรีกับเอฟเฟกต์ปรับดังเบาแยกกัน */
const level = (k: string) => { const n = Number(store.get(k) ?? 8); return n >= 0 && n <= 10 ? n : 8; };
let ac: AudioContext | null = null, out: GainNode, busM: GainNode, busS: GainNode, echo: Record<'m' | 's', GainNode>, band: Band, kit: Band, muted = store.get('mute') === '1', mode: Song | 'off' = 'off', heat = 1, next = 0, step = 0; const vol = { m: level('vm'), s: level('vs') };
const curve = (n: number) => (n / 8) ** 1.6;
export const isMuted = () => muted;
export function setMuted(v: boolean) { muted = v; store.set('mute', v ? '1' : '0'); if (ac) out.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.05); }
export const volume = (k: 'm' | 's') => vol[k];
/** 0 ปิด ถึง 10 ดังสุด */
export function setVolume(k: 'm' | 's', n: number) { vol[k] = n; store.set('v' + k, String(n)); if (ac) for (const g of [k === 'm' ? busM : busS, echo[k]]) g.gain.setTargetAtTime(curve(n), ac.currentTime, 0.04); }
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume(); return; }
  try {
    ac = new AudioContext(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.createDynamicsCompressor()).connect(ac.destination); busM = ac.createGain(); busS = ac.createGain(); busM.gain.value = curve(vol.m); busS.gain.value = curve(vol.s); busM.connect(out); busS.connect(out);
    const hall = Band.hall(ac, out), sendM = ac.createGain(), sendS = ac.createGain(); sendM.gain.value = curve(vol.m); sendS.gain.value = curve(vol.s); sendM.connect(hall); sendS.connect(hall); echo = { m: sendM, s: sendS };
    band = new Band(ac, busM, sendM); kit = new Band(ac, busS, sendS); window.setInterval(tune, 120);
  } catch { ac = null; }
}
/** เปลี่ยนเพลง เพลงใหม่เริ่มจากต้นเสมอ h คือความเดือดของบอส 1–3 */
export function music(m: typeof mode, h = 1) { if (m !== mode) step = 0; mode = m; heat = Math.max(1, Math.min(3, h)); }
function tune() {
  if (!ac || mode === 'off' || ac.state !== 'running' || document.hidden) { next = 0; return; } const now = ac.currentTime; if (next < now) next = now + 0.05;
  while (next < now + 0.35) { if (vol.m && !muted) next += band.play(mode, step, next, heat); else next += 0.1; step++; }
}
const lastAt: Record<string, number> = {};
export type Sfx = 'tap' | 'hoof' | 'orb' | 'slash' | 'arrow' | 'gust' | 'hit' | 'crit' | 'hurt' | 'dodge' | 'heal' | 'warn' | 'boom' | 'big' | 'roar' | 'howl' | 'drake' | 'quake' | 'depth' | 'blade' | 'caw' | 'zap' | 'ult' | 'form' | 'guard' | 'down' | 'up' | 'win' | 'lose' | 'wave' | 'ready' | 'kill' | 'swords' | 'star' | 'lotus' | 'rain' | 'whirl' | 'pluck' | 'chord' | 'harp' | 'still' | 'thrust' | 'pierce' | 'sweep' | 'lance' | 'stroke' | 'splash' | 'inktiger' | 'loong' | 'heart';
export function sfx(k: Sfx, v = 1) {
  if (!ac || ac.state !== 'running' || muted || !vol.s) return; const t = ac.currentTime; if (t - (lastAt[k] ?? -1) < 0.045) return; lastAt[k] = t; ring(kit, k, t, v);
}
/** เสียงแต่ละแบบ แยกไว้ให้เรนเดอร์ออกมาตรวจได้ */
export function ring(K: Band, k: Sfx, t: number, v = 1) {
  const run = (ns: number[], gap: number, g: number, at = 0, bend = 0) => ns.forEach((n, i) => K.pluck(semi(n), t + at + i * gap, g * v, bend));
  switch (k) {
    case 'tap': K.tone(t, 880, 1180, 0.09, 0.07 * v); break;
    case 'slash': K.hiss(t, 0.34 * v, 0.17, 1200, 5200, 1.4); K.tone(t, 2400, 3100, 0.2, 0.018 * v); break;
    case 'arrow': K.tone(t, 520, 170, 0.12, 0.12 * v, 'triangle'); K.hiss(t + 0.02, 0.13 * v, 0.16, 5200, 1800); break;
    case 'gust': K.hiss(t, 0.6 * v, 0.34, 500, 1900, 2.2); break;
    case 'hoof': for (const [d, g] of [[0, 1], [0.07, 0.7], [0.19, 0.85]]) { K.tone(t + d, 118, 58, 0.09, 0.13 * g * v, 'triangle', false); K.hiss(t + d, 0.05 * g * v, 0.05, 900, 300, 0.8); } break;
    case 'orb': run([12, 17], 0.05, 0.11); K.tone(t, 900 * v, 1500 * v, 0.18, 0.05); break;
    case 'hit': K.hiss(t, 0.16 * v, 0.07, 1500, 500, 0.8); K.tone(t, 190, 90, 0.09, 0.16 * v, 'triangle', false); break;
    case 'crit': K.hiss(t, 0.2 * v, 0.12, 3200, 800, 0.8); K.tone(t, 1500, 1900, 0.22, 0.05 * v); K.tone(t, 210, 70, 0.16, 0.2 * v, 'triangle'); break;
    case 'hurt': K.tone(t, 170, 75, 0.2, 0.26 * v, 'sawtooth', false); K.hiss(t, 0.14 * v, 0.12, 700, 260, 0.7); break;
    case 'dodge': K.hiss(t, 0.32 * v, 0.24, 2600, 700, 1.6); break;
    case 'heal': run([5, 7, 9, 12], 0.055, 0.1); break;
    case 'warn': K.tone(t, 392, 392, 0.12, 0.09 * v, 'square', false); K.tone(t + 0.13, 392, 392, 0.12, 0.09 * v, 'square', false); break;
    case 'boom': K.tone(t, 130, 42, 0.32, 0.36 * v); K.hiss(t, 0.2 * v, 0.3, 900, 160, 0.6, 'lowpass'); break;
    case 'big': K.tone(t, 110, 30, 0.75, 0.55 * v); K.hiss(t, 0.36 * v, 0.8, 1700, 110, 0.6, 'lowpass'); break;
    case 'howl': for (const [f, d, g] of [[330, 0, 0.1], [496, 0.05, 0.06], [165, 0, 0.09]]) { K.tone(t + d, f * 0.8, f * 1.5, 0.45, g * v, 'triangle'); K.tone(t + d + 0.42, f * 1.5, f * 0.92, 1.1, g * v, 'triangle'); } K.hiss(t, 0.14 * v, 1.4, 1500, 700, 1.4); break;
    case 'drake': for (const [f, d, g] of [[118, 0, 0.17], [176, 0.05, 0.1], [59, 0, 0.16]]) { K.tone(t + d, f * 0.7, f * 1.9, 0.55, g * v, 'sawtooth'); K.tone(t + d + 0.5, f * 1.9, f * 0.8, 1.2, g * v, 'sawtooth'); } K.tone(t + 0.1, 700, 1250, 0.6, 0.035 * v, 'triangle'); K.hiss(t, 0.26 * v, 1.7, 500, 1500, 0.8); break;
    case 'zap': K.hiss(t, 0.42 * v, 0.09, 7200, 2600, 0.7, 'highpass'); K.hiss(t + 0.03, 0.4 * v, 0.85, 1300, 90, 0.6, 'lowpass'); K.tone(t, 160, 36, 0.5, 0.34 * v); break;
    case 'quake': for (const [f, d, g] of [[52, 0, 0.24], [78, 0.06, 0.16], [41, 0.1, 0.2]]) K.tone(t + d, f * 1.25, f * 0.7, 1.5, g * v, 'sawtooth'); for (let i = 0; i < 6; i++) K.hiss(t + i * 0.16 + Math.random() * 0.05, 0.2 * v, 0.2, 300 + Math.random() * 500, 140, 0.8); K.hiss(t, 0.28 * v, 1.6, 240, 90, 0.6); K.tone(t, 70, 32, 0.7, 0.4 * v); break;
    case 'blade': for (const [i, f] of [2350, 3140, 4480].entries()) K.tone(t + i * 0.03, f * 0.92, f, 1.5 - i * 0.3, (0.07 - i * 0.016) * v); K.hiss(t, 0.3 * v, 0.5, 1400, 7600, 1.2); K.tone(t + 0.1, 78, 52, 1.6, 0.26 * v, 'sawtooth'); K.tone(t + 0.12, 117, 74, 1.5, 0.13 * v, 'sawtooth'); K.hiss(t + 0.35, 0.16 * v, 1.4, 500, 180, 0.8); break;
    case 'caw': for (const [d, f, g] of [[0, 620, 0.2], [0.36, 760, 0.17], [0.7, 540, 0.22]]) { K.tone(t + d, f * 0.8, f * 1.5, 0.09, g * v * 0.6, 'sawtooth'); K.tone(t + d + 0.07, f * 1.5, f * 0.62, 0.34, g * v * 0.6, 'sawtooth'); K.tone(t + d + 0.07, f * 0.75, f * 0.32, 0.4, g * v, 'triangle'); K.hiss(t + d, 0.16 * v, 0.34, 2600, 900, 1.4); } K.tone(t, 98, 62, 1.5, 0.2 * v); K.hiss(t + 0.2, 0.14 * v, 1.5, 300, 1600, 0.6); break;
    case 'depth': for (const [f, d, g] of [[46, 0, 0.26], [69, 0.05, 0.16], [92, 0.1, 0.1]]) { K.tone(t + d, f * 0.8, f * 1.35, 0.7, g * v, 'sawtooth'); K.tone(t + d + 0.65, f * 1.35, f * 0.75, 1.3, g * v, 'sawtooth'); } K.hiss(t, 0.3 * v, 2, 260, 900, 0.7); for (let i = 0; i < 9; i++) K.tone(t + 0.5 + i * 0.12, 260 + Math.random() * 300, 620 + Math.random() * 500, 0.09, 0.035 * v); break;
    case 'roar': for (const [f, d] of [[95, 0], [128, 0.04], [71, 0.02]]) K.tone(t + d, f * 1.5, f * 0.75, 1.25, 0.2 * v, 'sawtooth'); K.hiss(t, 0.3 * v, 1.3, 620, 240, 0.9); break;
    case 'ult': K.tone(t, 180, 720, 0.5, 0.12 * v, 'triangle'); K.hiss(t, 0.14 * v, 0.6, 400, 5200); run([5, 7, 9, 10, 12, 14], 0.045, 0.1, 0.28); break;
    // ไม้ตายและสกิลวงกว้าง แต่ละสายฟังออกว่าใครใช้
    case 'form': K.gong(t, 0.16 * v); K.drum(t, 58, 0.45 * v); K.tone(t, 130, 780, 0.7, 0.12 * v, 'triangle'); K.hiss(t, 0.2 * v, 0.9, 300, 6000, 1.2); run([0, 5, 7, 12, 14, 17, 19], 0.05, 0.13, 0.22); K.flute(semi(12), t + 0.55, 0.9, 0.07 * v, true); break;
    case 'swords': K.tone(t, 300, 1200, 0.4, 0.07 * v, 'triangle'); for (let i = 0; i < 9; i++) { const a = t + 0.3 + i * 0.07; K.hiss(a, 0.12 * v, 0.1, 6200, 2200, 1.6); K.tone(a, 2100 + (i % 3) * 420, 1900 + (i % 3) * 400, 0.24, 0.022 * v); } K.tone(t + 0.95, 120, 36, 0.6, 0.34 * v); break;
    case 'star': K.tone(t, 1900, 300, 0.7, 0.07 * v); K.hiss(t, 0.16 * v, 0.72, 7000, 700, 1.2); K.tone(t + 0.7, 105, 30, 0.8, 0.44 * v); K.hiss(t + 0.7, 0.24 * v, 0.7, 2400, 160, 0.6, 'lowpass'); run([15, 12, 10], 0.06, 0.07, 0.74); break;
    case 'lotus': run([5, 7, 8, 10, 12, 13, 15], 0.07, 0.11); K.flute(semi(10), t + 0.1, 0.9, 0.06 * v, true); K.flute(semi(12), t + 0.1, 0.9, 0.035 * v); break;
    case 'rain': for (let i = 0; i < 8; i++) K.hiss(t + 0.12 + i * 0.075 + Math.random() * 0.03, 0.34 * v, 0.13, 5600 - i * 260, 1500, 1.5); K.tone(t, 420, 900, 0.22, 0.06 * v, 'triangle'); break;
    case 'thrust': K.hiss(t, 0.3 * v, 0.11, 2600, 6800, 1.8); K.tone(t, 1500, 2700, 0.12, 0.02 * v); break;
    case 'pierce': K.hiss(t + 0.08, 0.4 * v, 0.2, 1400, 7200, 1.6); K.tone(t + 0.22, 210, 60, 0.3, 0.3 * v); for (const f of [2350, 3140, 4010]) K.tone(t + 0.24, f, f * 0.94, 0.35, 0.02 * v); K.hiss(t + 0.24, 0.22 * v, 0.25, 5200, 1800, 1); break;
    case 'sweep': for (const d of [0.08, 0.36]) { K.hiss(t + d, 0.55 * v, 0.3, 420, 2600, 2); K.tone(t + d + 0.05, 260, 120, 0.22, 0.09 * v, 'triangle'); } break;
    case 'lance': K.hiss(t, 0.18 * v, 0.5, 500, 3400, 1.4); K.tone(t + 0.1, 420, 1300, 0.45, 0.05 * v, 'triangle'); K.hiss(t + 0.55, 0.3 * v, 0.4, 7000, 900, 1.3); K.tone(t + 0.95, 120, 32, 0.8, 0.46 * v); K.gong(t + 0.95, 0.12 * v); K.hiss(t + 0.95, 0.26 * v, 0.7, 2600, 170, 0.6, 'lowpass'); break;
    case 'stroke': K.hiss(t, 0.3 * v, 0.2, 700, 2600, 1.1); K.tone(t + 0.1, 520, 210, 0.12, 0.07 * v, 'triangle'); K.hiss(t + 0.16, 0.16 * v, 0.1, 1500, 420, 0.9); break;
    case 'splash': K.hiss(t, 0.3 * v, 0.24, 500, 2200, 1); for (let i = 0; i < 7; i++) K.tone(t + 0.26 + i * 0.045, 300 + Math.random() * 260, 150 + Math.random() * 90, 0.09, 0.07 * v); K.hiss(t + 0.32, 0.36 * v, 0.5, 1500, 260, 0.7, 'lowpass'); K.tone(t + 0.34, 150, 62, 0.34, 0.24 * v); break;
    case 'inktiger': K.hiss(t, 0.22 * v, 0.3, 600, 2400, 1.1); run([0, 7, 12], 0.06, 0.09); for (const [f, d, g] of [[120, 0.32, 0.15], [82, 0.36, 0.15], [170, 0.34, 0.06]]) { K.tone(t + d, f * 0.8, f * 1.45, 0.24, g * v, 'sawtooth'); K.tone(t + d + 0.22, f * 1.45, f * 0.7, 0.6, g * v, 'sawtooth'); } K.hiss(t + 0.34, 0.22 * v, 0.75, 700, 260, 0.9); break;
    case 'loong': run([0, 5, 7, 12, 17], 0.06, 0.12); K.hiss(t, 0.16 * v, 0.55, 400, 3000, 1.2); for (const [f, d, g] of [[98, 0.55, 0.15], [147, 0.6, 0.09], [49, 0.55, 0.15]]) { K.tone(t + d, f * 0.8, f * 1.8, 0.45, g * v, 'sawtooth'); K.tone(t + d + 0.42, f * 1.8, f * 0.8, 0.9, g * v, 'sawtooth'); } K.hiss(t + 0.55, 0.32 * v, 1.1, 420, 1900, 0.8); for (let i = 0; i < 4; i++) K.tone(t + 0.75 + i * 0.25, 120, 40, 0.3, 0.24 * v); K.gong(t + 0.72, 0.1 * v); break;
    case 'whirl': K.hiss(t, 1.1 * v, 0.95, 320, 1500, 3); K.hiss(t + 0.2, 0.7 * v, 0.8, 1500, 420, 3); break;
    case 'pluck': { const n = [5, 7, 8, 10][Math.floor(Math.random() * 4)]; run([n, n + 5], 0.045, 0.2); K.hiss(t, 0.1 * v, 0.14, 1800, 3200, 2); break; }
    case 'chord': run([0, 3, 5, 8, 10], 0.022, 0.2, 0, 0.04); K.tone(t + 0.3, 160, 60, 0.35, 0.18 * v); K.hiss(t + 0.05, 0.2 * v, 0.3, 900, 3000, 2); break;
    case 'harp': run([3, 5, 7, 8, 10, 12], 0.05, 0.13); K.tone(t + 0.1, 660, 990, 0.8, 0.07 * v); break;
    case 'still': run([12, 10, 8, 7, 5, 3, 0], 0.075, 0.16); K.gong(t + 0.8, 0.12 * v); K.tone(t + 0.8, 120, 40, 0.8, 0.36 * v); run([0, 5, 7, 12], 0.012, 0.18, 0.8, 0.05); break;
    case 'heart': K.drum(t, 52, 0.3 * v); K.drum(t + 0.2, 46, 0.22 * v); break;
    case 'guard': K.tone(t, 660, 990, 0.7, 0.1 * v); K.tone(t, 1320, 1980, 0.6, 0.04 * v); break;
    case 'down': K.tone(t, 330, 110, 0.8, 0.2 * v, 'triangle'); break;
    case 'up': run([0, 2, 4, 5, 7], 0.07, 0.15); break;
    case 'win': run([0, 2, 4, 5, 7, 9, 10], 0.12, 0.2); K.drum(t, 60, 0.4 * v); K.drum(t + 0.84, 60, 0.4 * v); K.gong(t + 0.84, 0.09 * v); K.flute(semi(8), t + 0.84, 0.34, 0.09 * v, true); K.flute(semi(9), t + 1.18, 0.34, 0.09 * v); K.flute(semi(10), t + 1.52, 1.3, 0.1 * v, true); break;
    case 'lose': run([5, 4, 2, 0, -3], 0.22, 0.2, 0, 0.03); K.flute(semi(7), t, 0.44, 0.07 * v, true); K.flute(semi(5), t + 0.44, 0.44, 0.07 * v); K.flute(semi(4), t + 0.88, 1.3, 0.07 * v); break;
    case 'wave': K.drum(t, 70, 0.4 * v); K.drum(t + 0.2, 70, 0.4 * v); K.drum(t + 0.4, 55, 0.5 * v); K.gong(t + 0.4, 0.06 * v); break;
    case 'ready': K.tone(t, 740, 740, 0.12, 0.05 * v); K.tone(t + 0.06, 1110, 1110, 0.2, 0.04 * v); break;
    case 'kill': K.hiss(t, 0.18 * v, 0.3, 2400, 400, 0.8); K.tone(t, 420, 140, 0.25, 0.1 * v, 'triangle'); break;
  }
}
