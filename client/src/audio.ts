import { store } from './store';

/** เสียงทั้งหมดสังเคราะห์สด ไม่มีไฟล์เสียง */
let ac: AudioContext | null = null, out: GainNode, wet: ConvolverNode, noiseB: AudioBuffer, pluckB: AudioBuffer, muted = store.get('mute') === '1', mode: 'calm' | 'fight' | 'boss' | 'off' = 'off', next = 0, step = 0;
export const isMuted = () => muted;
export function setMuted(v: boolean) { muted = v; store.set('mute', v ? '1' : '0'); if (ac) out.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.05); }
export function unlock() {
  if (ac) { if (ac.state !== 'running') void ac.resume(); return; }
  try {
    ac = new AudioContext(); const sr = ac.sampleRate; out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination);
    noiseB = ac.createBuffer(1, sr, sr); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, sr * 1.8, sr); for (const c of [0, 1]) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } wet = ac.createConvolver(); wet.buffer = ir; const wg = ac.createGain(); wg.gain.value = 0.35; wet.connect(wg).connect(out);
    pluckB = ac.createBuffer(1, sr * 2, sr); const p = pluckB.getChannelData(0), N = Math.round(sr / 220), ring = Float32Array.from({ length: N }, () => Math.random() * 2 - 1); for (let i = 1; i < N; i++) ring[i] = ring[i] * 0.55 + ring[i - 1] * 0.45; for (let i = 0; i < p.length; i++) { const k = i % N, v = ring[k]; p[i] = v * Math.min(1, i / 60); ring[k] = (v + ring[(k + 1) % N]) * 0.4985; }
    window.setInterval(tune, 120);
  } catch { ac = null; }
}
export function music(m: typeof mode) { mode = m; }
const SC = [0, 2, 4, 7, 9];
function pluck(n: number, t: number, g: number, bend = 0) { const s = ac!.createBufferSource(), v = ac!.createGain(); s.buffer = pluckB; const o = Math.floor(n / 5), f = Math.pow(2, (SC[((n % 5) + 5) % 5] + o * 12) / 12); s.playbackRate.setValueAtTime(f * (1 - bend), t); s.playbackRate.linearRampToValueAtTime(f, t + 0.09); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + 1.9); s.connect(v); v.connect(out); v.connect(wet); s.start(t); s.stop(t + 2); }
function tune() {
  if (!ac || mode === 'off' || ac.state !== 'running' || document.hidden) { next = 0; return; } const now = ac.currentTime; if (next < now) next = now + 0.05;
  const beat = mode === 'calm' ? 0.42 : mode === 'fight' ? 0.235 : 0.205;
  while (next < now + 0.35) {
    const b = step % 16, bar = Math.floor(step / 16) % 4, root = [0, -2, 1, -1][bar];
    if (mode === 'calm') { if (b % 4 === 0) pluck(root - 5, next, 0.16); if (Math.random() < (b % 2 ? 0.25 : 0.5)) pluck(root + 2 + [0, 2, 1, 3, 4, 2, 5, 3][(b >> 1) % 8] + (Math.random() < 0.2 ? 2 : 0), next, 0.13, Math.random() < 0.25 ? 0.05 : 0); }
    else { if (b % 8 === 0 || (mode === 'boss' && b % 8 === 3)) drum(next, 62, 0.42); if (b % 4 === 2) hiss(next, 0.05, 0.05, 6000); if (mode === 'boss' && b % 8 === 6) drum(next, 105, 0.22); if (b % 2 === 0) pluck(root - 5 + (b % 8 === 6 ? 2 : 0), next, 0.15); const mel = [4, -1, 5, 4, 2, -1, 1, 2, 4, -1, 7, 5, 4, 2, 1, 0][b]; if (mel >= 0 && (mode === 'boss' || Math.random() < 0.75)) pluck(root + mel + (bar === 3 ? 1 : 0), next, 0.12, b === 10 ? 0.06 : 0); }
    step++; next += beat;
  }
}
function drum(t: number, f: number, g: number) { const o = ac!.createOscillator(), v = ac!.createGain(); o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.16); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(v); v.connect(out); v.connect(wet); o.start(t); o.stop(t + 0.36); }
function hiss(t: number, g: number, dur: number, f: number, f2 = f, q = 1.2, type: BiquadFilterType = 'bandpass') { const s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), v = ac!.createGain(); s.buffer = noiseB; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(0.03, dur * 0.25)); v.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(b).connect(v); v.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
function tone(t: number, f: number, f2: number, dur: number, g: number, type: OscillatorType = 'sine', echo = true) { const o = ac!.createOscillator(), v = ac!.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.012); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v); v.connect(out); if (echo) v.connect(wet); o.start(t); o.stop(t + dur + 0.02); }
const lastAt: Record<string, number> = {};
export type Sfx = 'tap' | 'slash' | 'arrow' | 'gust' | 'hit' | 'crit' | 'hurt' | 'dodge' | 'heal' | 'warn' | 'boom' | 'big' | 'roar' | 'ult' | 'guard' | 'down' | 'up' | 'win' | 'lose' | 'wave' | 'ready' | 'kill';
export function sfx(k: Sfx, vol = 1) {
  if (!ac || ac.state !== 'running' || muted) return; const t = ac.currentTime; if (t - (lastAt[k] ?? -1) < 0.045) return; lastAt[k] = t; const v = vol;
  switch (k) {
    case 'tap': tone(t, 880, 1180, 0.09, 0.07 * v); break;
    case 'slash': hiss(t, 0.2 * v, 0.17, 1200, 5200, 1.4); tone(t, 2400, 3100, 0.2, 0.018 * v); break;
    case 'arrow': tone(t, 520, 170, 0.12, 0.12 * v, 'triangle'); hiss(t + 0.02, 0.13 * v, 0.16, 5200, 1800); break;
    case 'gust': hiss(t, 0.2 * v, 0.34, 500, 1900, 2.2); break;
    case 'hit': hiss(t, 0.16 * v, 0.07, 1500, 500, 0.8); tone(t, 190, 90, 0.09, 0.16 * v, 'triangle', false); break;
    case 'crit': hiss(t, 0.2 * v, 0.12, 3200, 800, 0.8); tone(t, 1500, 1900, 0.22, 0.05 * v); tone(t, 210, 70, 0.16, 0.2 * v, 'triangle'); break;
    case 'hurt': tone(t, 170, 75, 0.2, 0.26 * v, 'sawtooth', false); hiss(t, 0.14 * v, 0.12, 700, 260, 0.7); break;
    case 'dodge': hiss(t, 0.18 * v, 0.24, 2600, 700, 1.6); break;
    case 'heal': [0, 2, 4, 7].forEach((n, i) => pluck(5 + n, t + i * 0.055, 0.1 * v)); break;
    case 'warn': tone(t, 392, 392, 0.12, 0.09 * v, 'square', false); tone(t + 0.13, 392, 392, 0.12, 0.09 * v, 'square', false); break;
    case 'boom': tone(t, 130, 42, 0.32, 0.36 * v); hiss(t, 0.2 * v, 0.3, 900, 160, 0.6, 'lowpass'); break;
    case 'big': tone(t, 110, 30, 0.75, 0.55 * v); hiss(t, 0.36 * v, 0.8, 1700, 110, 0.6, 'lowpass'); break;
    case 'roar': for (const [f, d] of [[95, 0], [128, 0.04], [71, 0.02]]) tone(t + d, f * 1.5, f * 0.75, 1.25, 0.2 * v, 'sawtooth'); hiss(t, 0.3 * v, 1.3, 620, 240, 0.9); break;
    case 'ult': tone(t, 180, 720, 0.5, 0.12 * v, 'triangle'); hiss(t, 0.14 * v, 0.6, 400, 5200); [0, 2, 4, 5, 7, 9].forEach((n, i) => pluck(5 + n, t + 0.28 + i * 0.045, 0.1 * v)); break;
    case 'guard': tone(t, 660, 990, 0.7, 0.1 * v); tone(t, 1320, 1980, 0.6, 0.04 * v); break;
    case 'down': tone(t, 330, 110, 0.8, 0.2 * v, 'triangle'); break;
    case 'up': [0, 2, 4, 5, 7].forEach((n, i) => pluck(n, t + i * 0.07, 0.15 * v)); break;
    case 'win': [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => pluck(n, t + i * 0.12, 0.22 * v)); drum(t, 60, 0.4 * v); drum(t + 0.84, 60, 0.4 * v); break;
    case 'lose': [5, 4, 2, 0, -3].forEach((n, i) => pluck(n, t + i * 0.22, 0.2 * v, 0.03)); break;
    case 'wave': drum(t, 70, 0.4 * v); drum(t + 0.2, 70, 0.4 * v); drum(t + 0.4, 55, 0.5 * v); break;
    case 'ready': tone(t, 740, 740, 0.12, 0.05 * v); tone(t + 0.06, 1110, 1110, 0.2, 0.04 * v); break;
    case 'kill': hiss(t, 0.18 * v, 0.3, 2400, 400, 0.8); tone(t, 420, 140, 0.25, 0.1 * v, 'triangle'); break;
  }
}
