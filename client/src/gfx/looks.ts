/** หน้าตาของทุกชุด: สี ทรง ลายผ้า และของตกแต่ง */
import * as T from 'three';
import type { ClassId } from '../../../shared/data';

export type Motif = 'cloud' | 'plum' | 'star' | 'snow' | 'flame' | 'lotus' | 'plume' | 'bamboo' | 'maple' | 'wave' | 'peony';
export type Extra = 'halo' | 'scarf' | 'fur' | 'guards' | 'cape' | 'train' | 'bloom';
export interface Look {
  hair: string; hairRim: string; accent: string; top: string; topLow: string; trim: string; sash: string; inner: string; skirtA: string; skirtB: string; coatA: string; coatB: string; pants: string; shoes: string;
  line: string; sleeve: number; hem: number; locks: [number, number, number, number, number][]; /** x, y, z เทียบหัว, ยาว, หนา */
  motif: Motif; /** ความยาวเสื้อคลุม 0–1 และช่องเปิดด้านหน้า */ coat: number; gap: number; extra: Extra[];
  /** สีอาวุธ: ด้าม ไม้ หรือไล่สีพัด */ arm: [string, string, string];
}
const sword: Look = { hair: '#e6e6f6', hairRim: '#cdbcff', accent: '#b39bff', top: '#fbfaff', topLow: '#d9cffa', trim: '#e3bf6a', sash: '#8f7bd8', inner: '#8f7bd8', skirtA: '#ffffff', skirtB: '#b9a8f0', coatA: '#f6f3ff', coatB: '#9d8ae6', pants: '#e9e4fb', shoes: '#cfc4f5', line: '#4a4273', sleeve: 0.42, hem: 0.4, locks: [[-0.075, 0.03, -0.075, 0.74, 0.034], [-0.03, 0.02, -0.095, 0.86, 0.038], [0.03, 0.02, -0.095, 0.86, 0.038], [0.075, 0.03, -0.075, 0.74, 0.034], [0, 0.06, -0.1, 0.92, 0.04]], motif: 'cloud', coat: 0.93, gap: 0.42, extra: [], arm: ['#5b4a9a', '', ''] };
const bow: Look = { hair: '#2b2d3c', hairRim: '#7fd9c0', accent: '#7fe6c4', top: '#23564d', topLow: '#123731', trim: '#d9b45e', sash: '#c9a24c', inner: '#eef3ea', skirtA: '#e9efe6', skirtB: '#a9c9bb', coatA: '#2a6459', coatB: '#0f2f2b', pants: '#dfe8dd', shoes: '#26262e', line: '#121a20', sleeve: 0.24, hem: 0.3, locks: [[0, 0.17, -0.085, 0.72, 0.05], [-0.025, 0.17, -0.08, 0.6, 0.032], [0.025, 0.17, -0.08, 0.62, 0.032]], motif: 'cloud', coat: 0.93, gap: 0.42, extra: [], arm: ['#2f6b5c', '#c9ffe9', '#08201a'] };
const fan: Look = { hair: '#8fbdf0', hairRim: '#d5f0ff', accent: '#8fd6ff', top: '#3f7fd0', topLow: '#265aa8', trim: '#f0cb72', sash: '#f0cb72', inner: '#f7fbff', skirtA: '#f8fcff', skirtB: '#86bdf2', coatA: '#4c8ede', coatB: '#234f9c', pants: '#e3effb', shoes: '#4c8ede', line: '#1d2f5a', sleeve: 0.5, hem: 0.44, locks: [[-0.07, -0.02, -0.07, 0.62, 0.03], [-0.025, -0.02, -0.09, 0.72, 0.034], [0.025, -0.02, -0.09, 0.72, 0.034], [0.07, -0.02, -0.07, 0.62, 0.03]], motif: 'cloud', coat: 0.93, gap: 0.42, extra: [], arm: ['#fdfcff', '#bfe6ff', '#4f9fe4'] };
const qin: Look = { hair: '#23262b', hairRim: '#dfe9b0', accent: '#cfe88a', top: '#f6f5ee', topLow: '#cfd2c6', trim: '#c9a85a', sash: '#3c4a38', inner: '#3c4a38', skirtA: '#fbfaf4', skirtB: '#4b5650', coatA: '#f3f3ea', coatB: '#2b332f', pants: '#ecece2', shoes: '#2b332f', line: '#1c221f', sleeve: 0.44, hem: 0.33, locks: [[-0.07, 0.0, -0.075, 0.6, 0.03], [-0.026, 0.02, -0.092, 0.7, 0.036], [0.026, 0.02, -0.092, 0.7, 0.036], [0.07, 0.0, -0.075, 0.6, 0.03]], motif: 'bamboo', coat: 0.95, gap: 0.46, extra: [], arm: ['#3a2418', '#8a5a34', '#f2ead2'] };
const spear: Look = { hair: '#3a2436', hairRim: '#ffb3da', accent: '#ff9ccb', top: '#f1f1f8', topLow: '#b9bdd2', trim: '#e6c06a', sash: '#c4437f', inner: '#c4437f', skirtA: '#fdf7fb', skirtB: '#e87fb0', coatA: '#e9eaf4', coatB: '#a93a72', pants: '#f4e6ee', shoes: '#6a2a4c', line: '#3a1a30', sleeve: 0.2, hem: 0.36, locks: [[0, 0.17, -0.085, 0.8, 0.05], [-0.028, 0.165, -0.08, 0.7, 0.034], [0.028, 0.165, -0.08, 0.72, 0.034]], motif: 'peony', coat: 0.74, gap: 0.68, extra: ['guards'], arm: ['#5a1f3e', '#f4f6ff', '#ff7cc2'] };

export const LOOKS: Record<ClassId, [Look, Look, Look]> = {
  sword: [sword,
    { ...sword, hairRim: '#ffd0d0', accent: '#ff9aa8', top: '#c2283c', topLow: '#8c1428', trim: '#f0cf86', sash: '#fff4ee', inner: '#fff4ee', skirtA: '#fffaf5', skirtB: '#f3b3b0', coatA: '#c9303f', coatB: '#7c1026', pants: '#fbe6e2', shoes: '#8c1428', line: '#4a1420', sleeve: 0.26, hem: 0.36, motif: 'plum', coat: 0.62, gap: 0.7, extra: ['bloom'], arm: ['#7c1026', '', ''] },
    { ...sword, hairRim: '#a9b8ff', accent: '#8fa4ff', top: '#262c63', topLow: '#151a45', trim: '#f2cd74', sash: '#f2cd74', inner: '#cfd6ff', skirtA: '#2b3478', skirtB: '#0f1337', coatA: '#1d2358', coatB: '#5a4fb0', pants: '#2b3478', shoes: '#151a45', line: '#0d1030', sleeve: 0.54, hem: 0.46, motif: 'star', coat: 0.97, gap: 0.5, extra: ['halo', 'scarf'], arm: ['#1d2358', '', ''] }],
  bow: [bow,
    { ...bow, hairRim: '#cfe6ff', accent: '#bfe0ff', top: '#e9eff7', topLow: '#b3c3d8', trim: '#9fb0c8', sash: '#5c7596', inner: '#5c7596', skirtA: '#f7fafd', skirtB: '#a9bdd6', coatA: '#dfe8f3', coatB: '#7d95b5', pants: '#f0f4f9', shoes: '#4a5a72', line: '#2c3a50', sleeve: 0.2, hem: 0.32, motif: 'snow', coat: 0.8, gap: 0.55, extra: ['fur'], arm: ['#8ea6c4', '#ffffff', '#1a2536'] },
    { ...bow, hairRim: '#ffb99a', accent: '#ffc46a', top: '#231c26', topLow: '#120d16', trim: '#e8b850', sash: '#a3202e', inner: '#a3202e', skirtA: '#2a212c', skirtB: '#7a1826', coatA: '#1d1720', coatB: '#8e1c2a', pants: '#2a212c', shoes: '#120d16', line: '#0b070d', sleeve: 0.18, hem: 0.31, motif: 'flame', coat: 0.72, gap: 0.62, extra: ['guards', 'cape'], arm: ['#3a1a20', '#ffcf80', '#200a0a'] }],
  fan: [fan,
    { ...fan, hairRim: '#ffe3f1', accent: '#ffb3d6', top: '#f7b8d2', topLow: '#e389b2', trim: '#f0d08a', sash: '#7fc9a8', inner: '#fffafc', skirtA: '#fffafc', skirtB: '#f5a9c9', coatA: '#fbd3e3', coatB: '#e27aa8', pants: '#fdeaf2', shoes: '#e389b2', line: '#6a2c4a', sleeve: 0.46, hem: 0.45, motif: 'lotus', coat: 0.85, gap: 0.6, extra: ['bloom', 'scarf'], arm: ['#fffafc', '#ffd3e4', '#ee82b0'] },
    { ...fan, hairRim: '#c6fff0', accent: '#5fe3c4', top: '#0e6f6a', topLow: '#074844', trim: '#f2cf6e', sash: '#f2cf6e', inner: '#dffbf0', skirtA: '#e6fbf2', skirtB: '#1f9d8c', coatA: '#0f7d74', coatB: '#123d78', pants: '#dff5ec', shoes: '#0e6f6a', line: '#062e36', sleeve: 0.56, hem: 0.46, motif: 'plume', coat: 0.95, gap: 0.42, extra: ['halo', 'train'], arm: ['#e6fbf2', '#5fd8c0', '#0f5f8c'] }],
  qin: [qin,
    { ...qin, hair: '#4a2f22', hairRim: '#ffd9a0', accent: '#ffd27a', top: '#e0a03c', topLow: '#b06a1e', trim: '#fff0c4', sash: '#7a3a1c', inner: '#fff6e2', skirtA: '#fff3d8', skirtB: '#e0963a', coatA: '#e8ae4c', coatB: '#8f4318', pants: '#fbeccd', shoes: '#7a3a1c', line: '#4a2410', sleeve: 0.36, hem: 0.34, motif: 'maple', coat: 0.8, gap: 0.6, extra: ['scarf'], arm: ['#6a2f16', '#d08a3c', '#fff0c4'] },
    { ...qin, hair: '#1f1a2a', hairRim: '#e0b8ff', accent: '#d9a6ff', top: '#4a1f66', topLow: '#2c103f', trim: '#f2cd68', sash: '#f2cd68', inner: '#f0e2ff', skirtA: '#53276f', skirtB: '#230c35', coatA: '#431a5e', coatB: '#7a3a9c', pants: '#53276f', shoes: '#2c103f', line: '#170822', sleeve: 0.5, hem: 0.36, motif: 'wave', coat: 0.97, gap: 0.5, extra: ['halo', 'guards'], arm: ['#2a0f3c', '#8a4ab0', '#f2cd68'] }],
  spear: [spear,
    { ...spear, hair: '#5a3a28', hairRim: '#c8fff2', accent: '#7fe9dc', top: '#fbf1dc', topLow: '#dcc096', trim: '#d9a445', sash: '#1f8f8a', inner: '#1f8f8a', skirtA: '#fff8e8', skirtB: '#57c2b6', coatA: '#f6e6c4', coatB: '#1c7c80', pants: '#f7ecd6', shoes: '#8a5a34', line: '#3e2c1c', sleeve: 0.16, hem: 0.38, motif: 'cloud', coat: 0.6, gap: 0.8, extra: ['scarf'], arm: ['#1c5f63', '#fff6dc', '#3fd0c2'] },
    { ...spear, hair: '#1b1622', hairRim: '#ff9fe0', accent: '#ff86d6', top: '#26202f', topLow: '#15111c', trim: '#efc35c', sash: '#efc35c', inner: '#ffd9ef', skirtA: '#2b2436', skirtB: '#8c2f74', coatA: '#201a2a', coatB: '#5e1f57', pants: '#2b2436', shoes: '#15111c', line: '#0c0912', sleeve: 0.3, hem: 0.38, motif: 'plume', coat: 0.86, gap: 0.6, extra: ['halo', 'cape'], arm: ['#1a1422', '#ffe7a6', '#ff5fc4'] }],
};

type X = CanvasRenderingContext2D;
/** ลายปักหนึ่งดวง ขนาดราว 60 พิกเซล */
const STAMP: Record<Motif, (x: X, s: number, i: number) => void> = {
  cloud: (x, s) => { x.lineWidth = 2.6; for (const [dx, dy, r] of [[0, 0, 13], [17, 5, 9], [-17, 5, 9]]) { x.beginPath(); x.arc(dx, dy, r, Math.PI * 0.85, Math.PI * 2.4); x.stroke(); } x.beginPath(); x.moveTo(-34, 16); x.quadraticCurveTo(0, 25, 40, 14); x.stroke(); void s; },
  plum: (x, _s, i) => { x.lineWidth = 3; x.beginPath(); x.moveTo(-34, 30); x.quadraticCurveTo(-8, 18, 0, 0); x.quadraticCurveTo(12, -16, 34, -24); x.stroke(); const f = (a: number, b: number, r: number) => { for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(a + Math.cos(k * 1.257 + i) * r, b + Math.sin(k * 1.257 + i) * r, r * 0.66, 0, 7); x.fill(); } }; f(0, 0, 9); f(32, -24, 6); f(-26, 26, 5); },
  star: (x, _s, i) => { const st = (a: number, b: number, r: number) => { x.beginPath(); for (let k = 0; k < 8; k++) { const q = (k * Math.PI) / 4, d = k % 2 ? r * 0.26 : r; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.fill(); }; st(0, 0, 15); st(24, -16, 7); st(-24, 12, 6); st(14, 24, 4); if (i % 3 === 0) { x.lineWidth = 2; x.setLineDash([3, 5]); x.beginPath(); x.moveTo(-24, 12); x.lineTo(0, 0); x.lineTo(24, -16); x.stroke(); x.setLineDash([]); } },
  snow: (x) => { x.lineWidth = 2.4; for (let k = 0; k < 6; k++) { x.save(); x.rotate((k * Math.PI) / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -24); x.moveTo(-6, -20); x.lineTo(0, -13); x.lineTo(6, -20); x.stroke(); x.restore(); } },
  flame: (x) => { for (const [a, h] of [[-19, 22], [0, 40], [18, 28]]) { x.beginPath(); x.moveTo(a, 24); x.bezierCurveTo(a - 15, 8, a - 2, -h * 0.35, a - 6, -h); x.bezierCurveTo(a + 10, -h * 0.45, a + 13, 6, a, 24); x.fill(); } x.lineWidth = 2.4; x.beginPath(); x.moveTo(-36, 30); x.quadraticCurveTo(0, 38, 36, 30); x.stroke(); },
  lotus: (x) => { x.lineWidth = 2.6; for (const a of [-1.05, -0.55, 0, 0.55, 1.05]) { x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, 14); x.quadraticCurveTo(-13, -10, 0, -30); x.quadraticCurveTo(13, -10, 0, 14); x.stroke(); x.restore(); } x.beginPath(); x.moveTo(-34, 20); x.quadraticCurveTo(0, 32, 34, 20); x.stroke(); },
  plume: (x) => { x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, 40); x.quadraticCurveTo(4, 10, 0, -4); x.stroke(); for (const r of [20, 13]) { x.beginPath(); x.ellipse(0, -10, r * 0.72, r, 0, 0, 7); x.stroke(); } x.beginPath(); x.ellipse(0, -7, 5, 7, 0, 0, 7); x.fill(); for (const d of [-1, 1]) for (const y of [14, 24, 34]) { x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(d * 9, y - 3, d * 14, y - 12); x.stroke(); } },
  bamboo: (x, _s, i) => { x.lineWidth = 3.4; const m = i % 2 ? 1 : -1; for (const [a, b] of [[40, 16], [12, -12], [-16, -40]]) { x.beginPath(); x.moveTo(m * a * 0.12, a); x.lineTo(m * b * 0.12, b); x.stroke(); } for (const [y, d, l] of [[14, 1, 26], [14, -1, 20], [-14, -1, 27], [-14, 1, 22], [-36, 1, 20]]) { x.save(); x.translate(0, y); x.rotate(d * m * 1.9); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(5, -l * 0.5, 0, -l); x.quadraticCurveTo(-5, -l * 0.5, 0, 0); x.fill(); x.restore(); } },
  maple: (x, _s, i) => { const leaf = (a: number, b: number, r: number, q: number) => { x.save(); x.translate(a, b); x.rotate(q); x.beginPath(); for (let k = 0; k < 10; k++) { const g = (k - 4.5) * 0.52, d = r * (k % 2 ? 0.46 : 1 - Math.abs(k - 4.5) * 0.09); x.lineTo(Math.sin(g) * d, -Math.cos(g) * d); } x.lineTo(0, r * 0.35); x.fill(); x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(2, r * 0.95); x.stroke(); x.restore(); }; leaf(0, 0, 21, i * 0.7); leaf(28, 18, 11, 1 + i); leaf(-26, -14, 9, 2 - i); },
  wave: (x) => { x.lineWidth = 2.6; for (const [a, b] of [[-26, 14], [26, 14], [0, 0]]) for (const r of [26, 18, 10]) { x.beginPath(); x.arc(a, b + 12, r, Math.PI, Math.PI * 2); x.stroke(); } x.beginPath(); x.moveTo(-6, -30); x.bezierCurveTo(10, -44, 26, -26, 10, -20); x.stroke(); },
  peony: (x, _s, i) => { x.lineWidth = 2.4; for (const [n, r, w] of [[7, 21, 11], [5, 12, 8]]) for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + i + r; x.beginPath(); x.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, w, a - 1.75, a + 1.75); x.stroke(); } x.beginPath(); x.arc(0, 0, 4.5, 0, 7); x.fill(); for (const d of [-1, 1]) { x.beginPath(); x.moveTo(d * 22, 16); x.quadraticCurveTo(d * 40, 12, d * 42, 30); x.quadraticCurveTo(d * 28, 32, d * 22, 16); x.fill(); } },
};
const cache = new Map<string, T.CanvasTexture>();
/** เก็บผืนผ้าไว้ใช้ซ้ำ ลองหลายชุดแล้วคืนหน่วยความจำของผืนเก่า ถ้ายังมีใครใช้อยู่ three.js จะส่งขึ้นการ์ดจอใหม่เอง */
function keep(key: string, make: () => HTMLCanvasElement) {
  const hit = cache.get(key); if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const t = new T.CanvasTexture(make()); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; cache.set(key, t);
  if (cache.size > 18) { const [k, old] = cache.entries().next().value!; cache.delete(k); old.dispose(); } return t;
}
/** ลายผ้า: ไล่สี ขอบทอง ลายปัก */
export function fabric(a: string, b: string, trim: string, open: boolean, motif: Motif) {
  return keep([a, b, trim, open, motif].join(), () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, a); g.addColorStop(0.45, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 46; i++) { const u = (i * 1024) / 46; x.fillStyle = i % 2 ? '#ffffff14' : '#00001210'; x.fillRect(u, 0, 12, 512); }
    x.strokeStyle = x.fillStyle = trim; x.lineCap = 'round'; const put = (px: number, py: number, s: number, i: number) => { x.save(); x.translate(px, py); x.scale(s, s); STAMP[motif](x, s, i); x.restore(); };
    x.globalAlpha = 0.75; for (let i = 0; i < 9; i++) put(60 + i * 114, 420 - (i % 2) * 34, 0.95, i); x.globalAlpha = 0.35; for (let i = 0; i < 8; i++) put(110 + i * 126, 318 - (i % 3) * 22, 0.6, i);
    x.globalAlpha = 1; x.fillRect(0, 488, 1024, 12); x.fillRect(0, 474, 1024, 3);
    if (open) { x.fillRect(5, 0, 11, 512); x.fillRect(1008, 0, 11, 512); x.fillRect(24, 0, 3, 512); x.fillRect(997, 0, 3, 512); } return c;
  });
}
/** ขนนกหนึ่งเส้น: แกนกลาง ซี่ขน และดวงตาที่ปลายถ้าเป็นนกยูง */
export function feather(a: string, b: string, trim: string, eye: boolean) {
  return keep(['f', a, b, trim, eye].join(), () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 128, 512);
    x.lineWidth = 2; for (let y = -40; y < 512; y += 9) { x.strokeStyle = y % 2 ? '#ffffff30' : '#00000038'; for (const d of [0, 128]) { x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + (d - 64) * 0.5, y + 16, d, y + 44); x.stroke(); } }
    if (eye) for (const [col, rx, ry] of [[trim, 54, 62], ['#0f8a7c', 45, 52], ['#1c4fb0', 31, 37], ['#0b1c50', 17, 21]] as const) { x.fillStyle = col; x.beginPath(); x.ellipse(64, 418, rx, ry, 0, 0, 7); x.fill(); }
    else { x.fillStyle = trim; x.beginPath(); x.moveTo(0, 440); x.lineTo(64, 474); x.lineTo(128, 440); x.lineTo(128, 512); x.lineTo(0, 512); x.fill(); }
    x.fillStyle = trim; x.fillRect(61, 0, 6, eye ? 366 : 480); return c;
  });
}
