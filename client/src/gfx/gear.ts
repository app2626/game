/** อุปกรณ์บนตัวละคร: หมวก เกราะ และลวดลายบนอาวุธ หกชุดตามบอส แต่ละจุดเป็นชิ้นเดียว วาดครั้งเดียว */
import * as T from 'three';
import type { ClassId } from '../../../shared/data';
import { mat4, merge, rng } from './env';
import { toon } from './toon';

type Part = { g: T.BufferGeometry; c?: T.ColorRepresentation; m?: T.Matrix4 };
type V3 = [number, number, number];
/** hi = เรืองแสง (สว่างเกิน 1) */
interface Style { metal: string; dark: string; trim: T.ColorRepresentation; hi: T.Color; rim: string; /** สีด้ามและเนื้ออาวุธ */ arm: [string, string, string]; blade: string }
const hot = (c: string, k: number) => new T.Color(c).multiplyScalar(k);
export const STYLE: (Style & { trim: string })[] = [
  { metal: '#c8862e', dark: '#5a2a1c', trim: '#f6d27a', hi: hot('#ffc060', 1.5), rim: '#fff0c0', arm: ['#6b3218', '#f0b860', '#fff0d0'], blade: '#ffe9c4' },
  { metal: '#a9b9de', dark: '#52639f', trim: '#9a86e0', hi: hot('#a8dcff', 1.35), rim: '#f0f6ff', arm: ['#8fa2d4', '#cfdcff', '#8f9cf0'], blade: '#cfe6ff' },
  { metal: '#2a8f8c', dark: '#14465a', trim: '#e6c878', hi: hot('#7ff2e2', 1.5), rim: '#c8fff4', arm: ['#17596a', '#7fd8c8', '#e6c878'], blade: '#d2fff4' },
  { metal: '#4a4556', dark: '#262230', trim: '#c8925a', hi: hot('#ff9a48', 1.7), rim: '#ffcf9a', arm: ['#322c3c', '#8a7f92', '#ffb070'], blade: '#8d879c' },
  { metal: '#33506e', dark: '#152a44', trim: '#f3dfe6', hi: hot('#7fd4ff', 1.45), rim: '#ffe6f2', arm: ['#1b3350', '#8fb4d8', '#f3dfe6'], blade: '#c4dcf2' },
  { metal: '#443c78', dark: '#1c1936', trim: '#d9cdf6', hi: hot('#b48cff', 1.55), rim: '#e9e0ff', arm: ['#2a2548', '#7466bb', '#d9cdf6'], blade: '#cfc4ff' },
  { metal: '#d9a23a', dark: '#3b2a5c', trim: '#ffe6a4', hi: hot('#ffb648', 1.5), rim: '#fff4cc', arm: ['#3b2a5c', '#f0c052', '#2f9a98'], blade: '#fff0c0' },
];
const mat = (s: Style) => toon({ vertexColors: true, side: T.DoubleSide, rim: s.rim, rimGain: 0.55, name: 'gear' });

/** ท่อเรียวปลายแหลม ใช้ทำเขา เขี้ยว และกรงเล็บ */
function horn(pts: V3[], r0: number, r1 = 0.001, seg = 10, sides = 7) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), g = new T.TubeGeometry(c, seg, 1, sides), p = g.attributes.position, v = new T.Vector3(), o = new T.Vector3();
  for (let i = 0; i <= seg; i++) { const t = i / seg, r = r0 + (r1 - r0) * Math.pow(t, 1.25); c.getPointAt(t, o); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(p, k).sub(o).multiplyScalar(r).add(o); p.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
/** กลับซ้ายขวา พร้อมสลับลำดับจุดของสามเหลี่ยม ไม่อย่างนั้นผิวจะถูกมองเป็นด้านหลังและแสงกลับด้าน */
function flip(src: T.BufferGeometry) {
  const g = (src.index ? src.toNonIndexed() : src.clone()).scale(-1, 1, 1);
  for (const a of Object.values(g.attributes) as T.BufferAttribute[]) { const n = a.itemSize, v = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const x = v[(i + 1) * n + k]; v[(i + 1) * n + k] = v[(i + 2) * n + k]; v[(i + 2) * n + k] = x; } }
  return g;
}
const both = (g: T.BufferGeometry, c: T.ColorRepresentation, m?: T.Matrix4): Part[] => { const a = m ? g.clone().applyMatrix4(m) : g; return [{ g: a, c }, { g: flip(a), c }]; };
const rock = (r: number, seed: number) => { const g = new T.IcosahedronGeometry(r, 0), p = g.attributes.position, by = new Map<string, number>(), R = rng(seed); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(3)).join(); if (!by.has(k)) by.set(k, 0.78 + R() * 0.42); const s = by.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.computeVertexNormals(); return g; };
const moon = (R: number, r: number, d: number) => { const s = new T.Shape(); s.absarc(0, 0, R, -2.3, 2.3, false); s.absarc(R * 0.42, 0, R * 0.78, 1.95, -1.95, true); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 1, curveSegments: 14 }).rotateZ(-Math.PI / 2); };
const plate = (pts: [number, number][], d: number) => { const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }); };

/** แผ่นกระดองหกเหลี่ยมซ้อนสองชั้น หน้าหันขึ้น +y */
const scute = (r: number, h: number, c: string, c2: T.ColorRepresentation, m: T.Matrix4): Part[] => [{ g: new T.CylinderGeometry(r * 0.78, r, h, 6), c, m }, { g: new T.CylinderGeometry(r * 0.3, r * 0.56, h * 0.7, 6).translate(0, h * 0.8, 0), c: c2, m }];
/** คลื่นม้วนสูงราว h ปลายโค้งไปทาง +x */
const curl = (h: number, r = h * 0.14) => horn([[-h * 0.2, 0, 0], [-h * 0.12, h * 0.55, 0], [h * 0.2, h * 0.95, 0], [h * 0.46, h * 0.74, 0], [h * 0.32, h * 0.52, 0]], r, 0.0008, 11, 5);
/** ใบดาบเรียว ปลายชี้ +y สูง h */
const shard = (h: number, w = h * 0.13) => new T.OctahedronGeometry(1).scale(w, h * 0.5, w * 0.42).translate(0, h * 0.5, 0);
/** ขนนกแบน โคนเรียว ปลายมน ชี้ +y สูง h */
const feather = (h: number, w = h * 0.2) => new T.SphereGeometry(1, 8, 7).scale(w, h * 0.5, w * 0.26).translate(0, h * 0.5, 0);
/** จุดยึดบนศีรษะ: คาดหน้าผากที่ y ราว 0.15 หน้าผากอยู่ทาง +z */
function helm(set: number, s: Style): Part[] {
  const l: Part[] = [], band = (y: number, h: number, r: number, c: T.ColorRepresentation, half = 1.75) => l.push({ g: new T.CylinderGeometry(r * 0.97, r, h, 28, 1, true, -half, half * 2), c, m: mat4(0, y, -0.004, -0.16, 0, 0, 1, 1, 1.06) });
  band(0.152, 0.026, 0.115, s.metal); band(0.1655, 0.005, 0.1165, s.trim); band(0.1385, 0.005, 0.1185, s.trim);
  const brow = (g: T.BufferGeometry, c: T.ColorRepresentation, x = 0, y = 0, z = 0, rx = 0, rz = 0) => l.push({ g, c, m: mat4(x, 0.172 + y, 0.112 + z, -0.24 + rx, 0, rz) });
  if (set === 0) { // หูเสือ แผ่นหน้าผากลายเสือ และเขี้ยวข้างแก้ม
    brow(plate([[-0.04, -0.018], [0, -0.034], [0.04, -0.018], [0.03, 0.026], [0, 0.044], [-0.03, 0.026]], 0.006), s.metal);
    for (const y of [-0.012, 0.004, 0.02]) brow(new T.BoxGeometry(0.03 - Math.abs(y - 0.004) * 0.3, 0.0045, 0.005), s.hi, 0, y, 0.011); brow(new T.BoxGeometry(0.0045, 0.038, 0.005), s.hi, 0, 0.004, 0.011);
    const ear = new T.SphereGeometry(0.042, 12, 8).scale(1, 1.08, 0.42); l.push(...both(ear, s.metal, mat4(0.078, 0.232, -0.012, -0.1, 0.35, -0.42)), ...both(new T.SphereGeometry(0.028, 10, 7).scale(1, 1.1, 0.4), s.dark, mat4(0.081, 0.234, 0.003, -0.1, 0.35, -0.42)));
    l.push(...both(horn([[0.113, 0.15, 0.03], [0.127, 0.1, 0.05], [0.112, 0.055, 0.075]], 0.012), s.trim)); for (const x of [0.055, 0.082]) l.push(...both(new T.BoxGeometry(0.006, 0.03, 0.005), s.dark, mat4(x, 0.152, Math.sqrt(Math.max(0, 0.0146 - x * x)), -0.16, x * 9, 0.35)));
  } else if (set === 1) { // หูจิ้งจอกสูง เสี้ยวจันทร์ และหยดน้ำแข็ง
    const ear = new T.ConeGeometry(0.036, 0.12, 4).scale(1, 1, 0.5), inner = new T.ConeGeometry(0.021, 0.08, 4).scale(1, 1, 0.5);
    l.push(...both(ear, s.metal, mat4(0.068, 0.252, -0.012, -0.12, 0.3, -0.3)), ...both(inner, s.trim, mat4(0.068, 0.244, 0.0, -0.12, 0.3, -0.3)));
    brow(moon(0.027, 0.002, 0.004), s.hi, 0, 0.008, 0.002); brow(new T.OctahedronGeometry(0.009).scale(1, 1.5, 0.7), s.hi, 0, 0.012, 0.008);
    for (const [x, y] of [[0.112, 0.128], [0.117, 0.108], [0.113, 0.09]] as const) l.push(...both(new T.OctahedronGeometry(0.008).scale(0.8, 1.5, 0.8), y < 0.1 ? s.hi : s.trim, mat4(x, y, 0.036)));
    l.push(...both(horn([[0.03, 0.17, 0.112], [0.07, 0.186, 0.098], [0.112, 0.21, 0.03]], 0.006), s.trim));
  } else if (set === 2) { // เขากวางมังกร มงกุฎ และครีบหลังหู
    const main = horn([[0.05, 0.19, 0.03], [0.075, 0.25, 0.0], [0.088, 0.315, -0.045], [0.12, 0.37, -0.065]], 0.0125), tine = horn([[0.077, 0.262, -0.006], [0.105, 0.29, 0.016], [0.11, 0.322, 0.026]], 0.0085), t2 = horn([[0.09, 0.32, -0.048], [0.082, 0.352, -0.085], [0.09, 0.382, -0.1]], 0.007);
    for (const g of [main, tine, t2]) l.push(...both(g, s.trim));
    for (const [x, h] of [[0, 0.06], [0.026, 0.044], [0.05, 0.032]] as const) { const g = new T.ConeGeometry(0.011, h, 4).scale(1, 1, 0.5), z = Math.sqrt(0.0142 - x * x); l.push({ g, c: s.metal, m: mat4(x, 0.168 + h / 2, z - 0.004, -0.2, 0, -x * 4) }); if (x) l.push({ g: flip(g), c: s.metal, m: mat4(-x, 0.168 + h / 2, z - 0.004, -0.2, 0, x * 4) }); }
    brow(new T.SphereGeometry(0.0125, 12, 9), s.hi, 0, -0.01, 0.01);
    for (let i = 0; i < 3; i++) l.push(...both(new T.ConeGeometry(0.014, 0.075 - i * 0.012, 4).scale(1, 1, 0.3), i % 2 ? s.trim : s.metal, mat4(0.122 + i * 0.002, 0.165 - i * 0.026, -0.03 - i * 0.006, -0.9 - i * 0.25, 0, -0.75)));
  } else if (set === 4) { // มงกุฎคลื่นประดับมุก ครีบปะการังหลังหู
    for (const [x, h] of [[0.03, 0.058], [0.062, 0.074], [0.09, 0.088]] as const) { const z = Math.sqrt(Math.max(0, 0.0146 - x * x)); l.push(...both(curl(h, h * 0.13), x === 0.062 ? s.trim : s.metal, mat4(x, 0.164, z - 0.006, -0.2, x * 9, -0.25))); }
    brow(new T.SphereGeometry(0.0165, 14, 10), s.hi, 0, 0.012, 0.008); brow(new T.TorusGeometry(0.0205, 0.0032, 5, 18), s.trim, 0, 0.012, 0.004); brow(new T.OctahedronGeometry(0.008).scale(0.8, 1.7, 0.7), s.hi, 0, -0.018, 0.01);
    for (const [y, z, rx, h] of [[0.176, -0.028, -0.5, 0.1], [0.148, -0.034, -0.95, 0.085], [0.12, -0.036, -1.4, 0.065]] as const) l.push(...both(new T.ConeGeometry(0.017, h, 4).scale(1, 1, 0.28).translate(0, h * 0.45, 0), y === 0.148 ? s.trim : s.metal, mat4(0.119, y, z, rx, 0, -0.62)));
    for (const [x, y] of [[0.115, 0.122], [0.119, 0.1], [0.116, 0.08]] as const) l.push(...both(new T.SphereGeometry(0.0068, 9, 7), y === 0.1 ? s.hi : s.trim, mat4(x, y, 0.034)));
  } else if (set === 5) { // จันทร์ดับที่หน้าผาก ปิ่นดาบเรียงเป็นพัด และเขาเรียว
    brow(new T.CylinderGeometry(0.021, 0.021, 0.007, 22).rotateX(Math.PI / 2), s.dark, 0, 0.01, 0.006); brow(new T.TorusGeometry(0.0215, 0.0034, 6, 26), s.hi, 0, 0.01, 0.009); brow(shard(0.034), s.trim, 0, -0.024, 0.008, Math.PI);
    l.push(...both(horn([[0.06, 0.185, 0.07], [0.105, 0.228, 0.05], [0.125, 0.29, 0.012], [0.106, 0.35, -0.012]], 0.0125), s.metal), ...both(new T.TorusGeometry(0.0125, 0.0026, 5, 12), s.trim, mat4(0.086, 0.208, 0.06, 0.9, 0, -0.75)));
    for (const [x, z, h, rz] of [[0.034, -0.105, 0.17, -0.35], [0.07, -0.09, 0.15, -0.8], [0.095, -0.065, 0.12, -1.25]] as const) l.push(...both(shard(h, 0.0085), x === 0.07 ? s.hi : s.trim, mat4(x, 0.165, z, -0.25, 0, rz)));
    for (const [x, y] of [[0.115, 0.12], [0.118, 0.095]] as const) l.push(...both(shard(0.03, 0.005), y < 0.1 ? s.hi : s.trim, mat4(x, y, 0.036, Math.PI)));
  } else if (set === 6) { // วงตะวันที่หน้าผาก ปีกทองข้างหู และหงอนสามเส้น
    brow(new T.CylinderGeometry(0.017, 0.017, 0.008, 22).rotateX(Math.PI / 2), s.hi, 0, 0.01, 0.007); brow(new T.TorusGeometry(0.0235, 0.0034, 6, 26), s.metal, 0, 0.01, 0.007); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.5; brow(new T.ConeGeometry(0.0055, i % 2 ? 0.018 : 0.028, 4).translate(0, 0.036, 0).rotateZ(-a), i % 2 ? s.trim : s.metal, 0, 0.01, 0.005); }
    for (let i = 0; i < 5; i++) l.push(...both(feather(0.15 - i * 0.018, 0.0155), i % 2 ? s.dark : i ? s.metal : s.trim, mat4(0.112, 0.152 - i * 0.012, 0.022 - i * 0.012, -0.55 - i * 0.2, 0, -0.32 - i * 0.1))); l.push(...both(new T.SphereGeometry(0.0125, 10, 8), s.hi, mat4(0.118, 0.152, 0.03)));
    for (const [x, h, rz] of [[0, 0.16, 0], [0.026, 0.125, -0.3]] as const) for (const k of x ? [1, -1] : [1]) l.push({ g: feather(h, 0.0115), c: x ? s.metal : s.trim, m: mat4(k * x, 0.215, 0.02, -0.75, 0, k * rz) }, { g: new T.SphereGeometry(0.0085, 8, 6), c: s.hi, m: mat4(k * x, 0.215, 0.02, -0.75, 0, k * rz).multiply(mat4(0, h, 0)) });
  } else { // เขาหินงองุ้มมีรอยลาวา และมงกุฎหินหัก
    const g = horn([[0.088, 0.17, 0.02], [0.145, 0.195, 0.022], [0.165, 0.255, 0.034], [0.142, 0.315, 0.052]], 0.024, 0.003, 12, 6); l.push(...both(g, s.metal));
    for (const [x, y, z, r] of [[0.128, 0.183, 0.022, 0.0205], [0.157, 0.222, 0.028, 0.0165], [0.161, 0.266, 0.038, 0.0115]] as const) l.push(...both(new T.TorusGeometry(r, 0.0028, 4, 9), s.hi, mat4(x, y, z, Math.PI / 2, 0.75 - (y - 0.183) * 9, 0)));
    for (const [x, h, k] of [[0, 0.055, 1], [0.03, 0.042, 2], [0.058, 0.03, 3]] as const) { const c = rock(0.021, 11 + k).scale(0.8, h / 0.03, 0.5), z = Math.sqrt(0.0142 - x * x); for (const sx of x ? [1, -1] : [1]) l.push({ g: c, c: k % 2 ? s.metal : s.dark, m: mat4(sx * x, 0.176 + h * 0.3, z - 0.004, -0.2, 0, -sx * x * 4) }); }
    brow(new T.OctahedronGeometry(0.013).scale(0.9, 1.4, 0.7), s.hi, 0, 0, 0.012);
  }
  return l;
}
/** เกราะไหล่ ติดที่ต้นแขน ทิศ +x ออกไปทางศอก (ข้างขวากลับด้าน) */
function pauldron(set: number, s: Style): Part[] {
  const l: Part[] = [], cap = (r: number, x: number, y: number, rz: number, c: T.ColorRepresentation) => { l.push({ g: new T.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.43), c, m: mat4(x, y, 0, 0, 0, -rz, 1, 1, 1.12) }, { g: new T.TorusGeometry(r * Math.sin(Math.PI * 0.43), 0.0045, 5, 24).rotateX(Math.PI / 2).translate(0, r * Math.cos(Math.PI * 0.43), 0), c: s.trim, m: mat4(x, y, 0, 0, 0, -rz, 1, 1, 1.12) }); };
  if (set === 3) { const at: [number, number, number, number][] = [[0.0, 0.045, 0, 0.052], [0.038, 0.032, 0.03, 0.036], [0.038, 0.032, -0.032, 0.036], [0.078, 0.02, 0, 0.036]]; at.forEach(([x, y, z, r], i) => l.push({ g: rock(r, 31 + i), c: i % 2 ? s.dark : s.metal, m: mat4(x, y, z, i, i * 2, 0) })); cap(0.062, 0.03, 0, 0.3, s.hi); for (const [x, z, h] of [[-0.004, 0.012, 0.085], [0.03, -0.02, 0.06]] as const) l.push({ g: new T.ConeGeometry(0.013, h, 5), c: s.dark, m: mat4(x, 0.09, z, z * 6, 0, 0.35) }); return l; }
  if (set === 4) { cap(0.076, 0.01, 0.002, 0.16, s.dark); cap(0.06, 0.066, -0.014, 0.42, s.metal); for (const [a, t, r] of [[0, 0.0, 0.034], [0.6, 0.78, 0.027], [1.65, 0.78, 0.027], [2.7, 0.78, 0.027], [3.75, 0.78, 0.027], [4.8, 0.78, 0.027], [5.7, 0.78, 0.024]] as const) l.push(...scute(r, 0.016, s.metal, t ? s.dark : s.hi, mat4(0.01, 0.002, 0, 0, 0, -0.16, 1, 1, 1.12).multiply(new T.Matrix4().makeRotationY(a)).multiply(mat4(0, 0, 0, 0, 0, -t)).multiply(mat4(0, 0.076, 0)))); l.push({ g: curl(0.07), c: s.trim, m: mat4(-0.018, 0.074, 0.02, 0, 0.5, 0.2) }, { g: curl(0.058), c: s.trim, m: mat4(-0.016, 0.074, -0.026, 0, -0.5, 0.2) }); return l; } // กระดองเต่าขอบมุก
  if (set === 6) { cap(0.075, 0.008, 0.002, 0.15, s.dark); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; l.push({ g: feather(0.085 - r * 0.012, 0.02), c: r === 1 ? s.dark : r ? s.trim : s.metal, m: mat4(0.0 + r * 0.004, 0.074 + r * 0.009, 0, a, 0, 0).multiply(mat4(0, 0, 0, 0, 0, -1.62 + r * 0.16)) }); } l.push({ g: new T.CylinderGeometry(0.019, 0.019, 0.01, 20), c: s.hi, m: mat4(0.004, 0.102, 0) }, { g: new T.TorusGeometry(0.0225, 0.0035, 6, 22).rotateX(Math.PI / 2), c: s.metal, m: mat4(0.004, 0.102, 0) }); return l; } // ปีกทองซ้อนสามชั้น กลางไหล่เป็นดวงตะวัน
  if (set === 5) { cap(0.074, 0.006, 0.002, 0.14, s.dark); for (let i = 0; i < 4; i++) l.push({ g: plate([[-0.03, 0], [0.03, 0], [0.024, 0.07], [0, 0.1], [-0.024, 0.07]], 0.005), c: i % 2 ? s.dark : s.metal, m: mat4(0.012 + i * 0.03, 0.074 - i * 0.017, 0, 0, Math.PI / 2, 0).multiply(mat4(0, 0, 0, 1.15 + i * 0.12)) }); for (const z of [-0.036, 0, 0.036]) l.push({ g: shard(z ? 0.1 : 0.135, 0.0095), c: z ? s.trim : s.hi, m: mat4(-0.006, 0.066, z, z * 9, 0, 0.18) }); return l; } // เกราะใบดาบซ้อน มีดาบสามเล่มปักบนไหล่
  for (let i = 0; i < 3; i++) cap(0.074 - i * 0.007, 0.008 + i * 0.04, 0.003 - i * 0.008, 0.16 + i * 0.1, i % 2 ? s.dark : s.metal);
  if (set === 0) for (const z of [-0.03, 0, 0.03]) l.push({ g: horn([[0.0, 0.066, z], [0.012, 0.1, z * 1.25], [0.046, 0.122, z * 1.45]], 0.0105), c: s.trim }); // กรงเล็บสามซี่
  if (set === 1) { const R = rng(9); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; l.push({ g: new T.ConeGeometry(0.014, 0.05, 4), c: '#dbe4f8', m: mat4(-0.014 + R() * 0.01, 0.03 + Math.cos(a) * 0.042, Math.sin(a) * 0.066, Math.sin(a) * 1.5, 0, 0.75 - Math.cos(a) * 0.5) }); } l.push({ g: moon(0.026, 0.002, 0.005), c: s.hi, m: mat4(0.03, 0.086, 0, 0, Math.PI / 2, 0) }); }
  if (set === 2) for (let i = 0; i < 4; i++) l.push({ g: new T.ConeGeometry(0.017 - i * 0.002, 0.1 - i * 0.014, 4).scale(1, 1, 0.3), c: i % 2 ? s.trim : s.hi, m: mat4(0.012 + i * 0.032, 0.092 - i * 0.017, -0.012, -0.55, 0, 0.32 - i * 0.12) });
  return l;
}
/** กระจกพิทักษ์ใจกับสายรัด ยึดที่อก neck คือตำแหน่งคอเทียบกับอก */
function chest(set: number, s: Style, neck: T.Vector3, front: number): Part[] {
  const l: Part[] = [], y = neck.y;
  const my = y - 0.098, z = front; l.push({ g: new T.CylinderGeometry(0.034, 0.038, 0.012, set > 2 ? 6 : 20).rotateX(Math.PI / 2), c: s.metal, m: mat4(0, my, z, -0.12) }, { g: new T.TorusGeometry(0.035, 0.005, 5, set > 2 ? 6 : 24), c: s.trim, m: mat4(0, my, z + 0.006, -0.12) });
  const em = (g: T.BufferGeometry, c: T.ColorRepresentation, x = 0, dy = 0, rz = 0) => l.push({ g, c, m: mat4(x, my + dy, z + 0.009, -0.12, 0, rz) });
  if (set === 0) for (const x of [-0.013, 0, 0.013]) em(horn([[0, 0.02, 0], [0.004, 0, 0.004], [-0.003, -0.02, 0]], 0.005), s.hi, x); else if (set === 1) em(moon(0.019, 0.001, 0.003), s.hi); else if (set === 2) em(new T.SphereGeometry(0.018, 12, 9).scale(1, 1, 0.6), s.hi); else if (set === 4) { em(new T.SphereGeometry(0.015, 12, 9).scale(1, 1, 0.7), s.hi); for (let i = 0; i < 6; i++) em(new T.SphereGeometry(0.0042, 7, 5), s.trim, Math.sin(i * 1.0472) * 0.0245, Math.cos(i * 1.0472) * 0.0245); } else if (set === 5) { em(new T.TorusGeometry(0.018, 0.0034, 6, 24), s.hi); em(new T.CylinderGeometry(0.015, 0.015, 0.005, 20).rotateX(Math.PI / 2), s.dark); em(shard(0.04, 0.0055), s.trim, 0, -0.02); } else if (set === 6) { em(new T.CylinderGeometry(0.0125, 0.0125, 0.006, 20).rotateX(Math.PI / 2), s.hi); for (let i = 0; i < 10; i++) em(new T.ConeGeometry(0.0042, i % 2 ? 0.01 : 0.016, 4).translate(0, 0.0195, 0).rotateZ((i / 10) * Math.PI * 2), i % 2 ? s.trim : s.metal); } else em(rock(0.02, 5).scale(1, 1, 0.55), s.hi);
  l.push(...both(new T.BoxGeometry(0.075, 0.009, 0.006), s.dark, mat4(0.055, my + 0.03, z - 0.012, 0, 0.45, 0.62)));
  return l;
}
/** เข็มขัดกับแผ่นข้างเอว ยึดที่สะโพก */
function belt(set: number, s: Style, waist: number, rx: number, rz: number): Part[] {
  const l: Part[] = [], y = waist + 0.032; l.push({ g: new T.CylinderGeometry(1, 1.04, 0.036, 30, 1, true), c: s.dark, m: mat4(0, y, 0.012, 0, 0, 0, rx, 1, rz) }); for (const d of [-0.019, 0.019]) l.push({ g: new T.TorusGeometry(1.03, 0.034, 4, 30).rotateX(Math.PI / 2), c: s.trim, m: mat4(0, y + d, 0.012, 0, 0, 0, rx, 0.13, rz) });
  l.push({ g: new T.CylinderGeometry(0.026, 0.026, 0.014, set > 2 ? 6 : 16).rotateX(Math.PI / 2), c: s.metal, m: mat4(0, y, 0.012 + rz * 1.05) }, { g: new T.OctahedronGeometry(0.013), c: s.hi, m: mat4(0, y, 0.02 + rz * 1.05) });
  for (let i = 0; i < 3; i++) l.push(...both(plate([[-0.036, 0], [0.036, 0], [0.042, -0.05], [0, -0.068], [-0.042, -0.05]], 0.005), i % 2 ? s.dark : s.metal, mat4(rx + 0.022 + i * 0.013, y - 0.018 - i * 0.044, 0.012, 0, Math.PI / 2, 0).multiply(mat4(0, 0, 0, -0.3)))); 
  return l;
}

/** เส้นที่ของประดับเรียงตาม: จุด ทิศที่ชี้ออก และทิศตามเส้น */
type Mount = { p: T.Vector3; out: T.Vector3; along: T.Vector3; k: number };
function mounts(cls: ClassId): { path: Mount[]; crest: { m: T.Matrix4; k: number }[] } {
  const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), path: Mount[] = [];
  if (cls === 'sword') { for (let i = 0; i < 8; i++) path.push({ p: v((i % 2 ? 1 : -1) * 0.02, 0, 0.19 + i * 0.078), out: v(i % 2 ? 1 : -1, 0, 0), along: v(0, 0, 1), k: 1 - i * 0.055 }); return { path, crest: [{ m: mat4(0, 0, 0.115, Math.PI / 2), k: 1.5 }] }; }
  if (cls === 'spear') { for (const s of [1, -1]) for (let i = 0; i < 4; i++) path.push({ p: v(s * (0.052 - i * 0.012), 0, 0.98 + i * 0.075), out: v(s, 0, 0.15).normalize(), along: v(-0.15 * s, 0, 1).normalize(), k: 1.05 - i * 0.13 }); path.push({ p: v(0, 0.016, 0.5), out: v(0, 1, 0), along: v(0, 0, 1), k: 0.9 }, { p: v(0, -0.016, -0.6), out: v(0, -1, 0), along: v(0, 0, 1), k: 0.9 }); return { path, crest: [{ m: mat4(0, 0, 0.83, Math.PI / 2), k: 1.6 }] }; }
  if (cls === 'brush') { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; path.push({ p: v(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.63), out: v(Math.cos(a), Math.sin(a), 0.35).normalize(), along: v(0, 0, 1), k: 0.85 }); } for (const [z, y] of [[0.34, 1], [0.02, -1], [-0.34, 1]]) path.push({ p: v(0, y * 0.019, z), out: v(0, y, 0), along: v(0, 0, 1), k: 0.8 }); return { path, crest: [{ m: mat4(0, 0, 0.56, Math.PI / 2), k: 1.5 }] }; }
  if (cls === 'bow') { const R = new T.Matrix4().makeRotationZ(Math.PI * 1.5), f = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(R), d = (x: number, y: number, z: number) => v(x, y, z).transformDirection(R); for (const s of [1, -1]) for (const [y, z, oy, oz] of [[0.052, 0.17, 1, -0.2], [0.055, 0.3, 1, 0.1], [0.022, 0.46, 0.9, 0.5], [-0.045, 0.56, 0.7, 0.7]] as const) path.push({ p: f(0, y + 0.012, z * s), out: d(0, oy, oz * s), along: d(0, -oz, oy * s), k: 1.15 }); return { path, crest: [1, -1].map((s) => ({ m: R.clone().multiply(mat4(0, 0.075, 0.1 * s, 0, 0, 0)), k: 1.1 })) }; }
  if (cls === 'qin') { for (const s of [1, -1]) for (let i = 0; i < 5; i++) path.push({ p: v(-0.38 + i * 0.18, 0.02, s * 0.084), out: v(0, 0.35, s).normalize(), along: v(1, 0, 0), k: 1 }); return { path, crest: [{ m: mat4(0.545, 0.03, 0, 0, Math.PI / 2, 0), k: 2 }, { m: mat4(-0.52, 0.03, 0, 0, -Math.PI / 2, 0), k: 1.5 }] }; }
  const W = mat4(0, 0, 0.02).multiply(mat4(0, 0, 0, 0, 0, Math.PI / 2)).multiply(mat4(0, 0, 0, 0, 0, 0, 0.82)); for (let i = 0; i < 9; i++) { const a = -1.18 + (2.36 * i) / 8; path.push({ p: v(Math.sin(a) * 0.475, 0, Math.cos(a) * 0.475).applyMatrix4(W), out: v(Math.sin(a), 0, Math.cos(a)).transformDirection(W), along: v(Math.cos(a), 0, -Math.sin(a)).transformDirection(W), k: 1.15 }); }
  return { path, crest: [1, -1].map((s) => ({ m: W.clone().multiply(mat4(Math.sin(s * 1.18) * 0.3, 0, Math.cos(1.18) * 0.3, 0, s * 1.18, 0)), k: 1.4 })) };
}
function arms(set: number, s: Style, cls: ClassId): Part[] {
  const l: Part[] = [], { path, crest } = mounts(cls), M = new T.Matrix4(), side = new T.Vector3();
  path.forEach(({ p, out, along, k }, i) => {
    side.crossVectors(along, out).normalize(); M.makeBasis(along, out, side).setPosition(p); const put = (g: T.BufferGeometry, c: T.ColorRepresentation, m = mat4(0, 0, 0)) => l.push({ g, c, m: M.clone().multiply(m).multiply(mat4(0, 0, 0, 0, 0, 0, k)) });
    if (set === 0) put(horn([[-0.012, -0.004, 0], [0.004, 0.02, 0], [0.03, 0.036, 0]], 0.0095, 0.001, 6, 5), i % 2 ? s.trim : s.metal); // เขี้ยวโค้ง
    else if (set === 1) put(new T.OctahedronGeometry(0.012).scale(0.8, 2.2, 0.8), i % 3 ? s.metal : s.hi, mat4(0, 0.014, 0, 0, 0, (i % 2 ? 1 : -1) * 0.3)); // ผลึกน้ำแข็ง
    else if (set === 2) put(new T.ConeGeometry(0.015, 0.05, 4).scale(1, 1, 0.3), i % 2 ? s.trim : s.metal, mat4(0.006, 0.014, 0, 0, 0, -0.75)); // ครีบมังกร
    else if (set === 4) { if (i % 2) put(new T.SphereGeometry(0.0095, 10, 7), s.trim, mat4(0, 0.006, 0)); else put(curl(0.034, 0.0068), s.metal); } // คลื่นสลับมุก
    else if (set === 6) put(feather(i % 2 ? 0.036 : 0.052, 0.0088), i % 2 ? s.trim : s.metal, mat4(0, 0, 0, 0, 0, -0.75)); // ขนนกทองลู่ไปทางปลาย
    else if (set === 5) put(shard(i % 2 ? 0.034 : 0.05, 0.0068), i % 2 ? s.trim : s.metal, mat4(0, 0.002, 0, 0, 0, -0.62)); // ใบดาบเล็กลู่ไปทางปลาย
    else { put(rock(0.017, 50 + i).scale(1.3, 0.9, 0.9), i % 2 ? s.metal : s.dark); put(new T.OctahedronGeometry(0.0085), s.hi, mat4(0.012, 0.012, 0)); } // หินมีไส้ลาวา
  });
  for (const { m, k } of crest) {
    const put = (g: T.BufferGeometry, c: T.ColorRepresentation, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { for (const sx of x ? [1, -1] : [1]) l.push({ g: sx < 0 ? flip(g) : g, c, m: m.clone().multiply(mat4(0, 0, 0, 0, 0, 0, k)).multiply(mat4(sx * x, y, z, rx, sx * ry, sx * rz)) }); };
    if (set === 0) { put(new T.SphereGeometry(0.018, 10, 8).scale(1.15, 0.9, 0.7), s.metal); put(horn([[0.012, 0, 0], [0.034, 0.012, 0], [0.036, 0.042, 0]], 0.008, 0.001, 7, 5), s.trim, 0.002); put(new T.OctahedronGeometry(0.007), s.hi, 0, 0, 0.013); }
    else if (set === 1) { put(moon(0.026, 0.0015, 0.005), s.metal, 0, 0, -0.003); put(new T.OctahedronGeometry(0.009).scale(0.8, 1.5, 0.8), s.hi, 0, 0.006); }
    else if (set === 2) { put(new T.SphereGeometry(0.0135, 12, 9), s.hi); put(horn([[0.008, -0.004, 0], [0.032, 0.0, 0], [0.044, 0.026, 0], [0.034, 0.05, 0]], 0.007, 0.001, 9, 5), s.trim, 0.002); }
    else if (set === 4) { put(new T.CylinderGeometry(0.021, 0.026, 0.012, 6).rotateX(Math.PI / 2), s.metal); put(new T.SphereGeometry(0.0125, 12, 9), s.hi, 0, 0, 0.007); put(curl(0.048, 0.0068), s.trim, 0.02, -0.006); }
    else if (set === 6) { put(new T.CylinderGeometry(0.014, 0.014, 0.009, 20).rotateX(Math.PI / 2), s.hi); put(new T.TorusGeometry(0.0185, 0.0038, 6, 24), s.metal); for (let i = 0; i < 3; i++) put(feather(0.066 - i * 0.012, 0.0095), i === 1 ? s.dark : i ? s.trim : s.metal, 0.012, 0.003 + i * 0.004, -0.001 * i, 0, 0, -1.2 + i * 0.34); }
    else if (set === 5) { put(new T.CylinderGeometry(0.017, 0.017, 0.008, 20).rotateX(Math.PI / 2), s.dark); put(new T.TorusGeometry(0.0195, 0.0036, 6, 24), s.hi); put(shard(0.062, 0.0085), s.metal, 0.012, 0.004, 0, 0, 0, -1.05); put(shard(0.042, 0.007), s.trim, 0.012, 0.012, 0, 0, 0, -0.55); }
    else { put(rock(0.023, 77), s.metal); put(rock(0.015, 78), s.dark, 0.024, 0.006); put(new T.OctahedronGeometry(0.012), s.hi, 0, 0.012, 0.008); }
  }
  return l;
}

// ---------- ชิ้นหกดาว: ขอบเรืองแสงและมีเศษพลังลอยรอบชิ้น รวมอยู่ในผืนเดียวกับชิ้นเดิม จึงไม่เพิ่มจำนวนครั้งที่วาด ----------
const awake = (s: Style): Style => ({ ...s, trim: s.hi, metal: '#' + new T.Color(s.metal).lerp(new T.Color(s.rim), 0.22).getHexString() });
/** เศษพลังชี้ขึ้น +y สูงราว h: เปลวไฟ ผลึก ครีบ หิน คลื่น */
function spark(set: number, h: number): T.BufferGeometry {
  if (set === 0) return horn([[0, 0, 0], [h * 0.16, h * 0.4, 0], [h * 0.02, h, 0]], h * 0.15, 0.0006, 7, 5);
  if (set === 1) return new T.OctahedronGeometry(h * 0.5).scale(0.34, 1, 0.34).translate(0, h * 0.5, 0);
  if (set === 2) return new T.ConeGeometry(h * 0.2, h, 4).scale(1, 1, 0.34).translate(0, h * 0.5, 0);
  if (set === 4) return curl(h, h * 0.13);
  if (set === 5) return shard(h);
  if (set === 6) return feather(h);
  return rock(h * 0.34, Math.round(h * 1000)).scale(0.8, 1.35, 0.8).translate(0, h * 0.46, 0);
}
/** รัศมีหลังศีรษะ */
function crown(set: number, s: Style): Part[] {
  const l: Part[] = [], n = 9, R = 0.19, at = mat4(0, 0.13, -0.13, -0.14);
  for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5, a = t * 2.7, k = 1 - Math.abs(t) * 0.8, big = i % 2 === 0; const m = at.clone().multiply(mat4(0, 0, 0, 0, 0, -a)).multiply(mat4(0, R + (big ? 0 : 0.012), 0)); const g = spark(set, (big ? 0.095 : 0.055) * k); l.push({ g: t < 0 && (set === 0 || set === 4) ? flip(g) : g, c: big ? s.hi : set === 3 ? s.dark : s.rim, m }); }
  const arc = (r: number, w: number, c: T.ColorRepresentation) => l.push({ g: new T.TorusGeometry(r, w, 4, 40, 3.1).rotateZ(Math.PI / 2 - 1.55), c, m: at }); arc(R - 0.012, 0.0032, s.hi); arc(R - 0.026, 0.0016, s.rim);
  return l;
}
const wing = (set: number, s: Style): Part[] => [[0.0, 0.118, 0.105, -0.05], [0.042, 0.108, 0.082, -0.42], [0.078, 0.082, 0.06, -0.8]].map(([x, y, h, rz], i) => ({ g: spark(set, h), c: i === 1 && set !== 0 ? s.rim : s.hi, m: mat4(x, y, 0, 0, 0, rz) }));
function mirror(set: number, s: Style, neck: T.Vector3, front: number): Part[] {
  const at = mat4(0, neck.y - 0.098, front + 0.004, -0.12), l: Part[] = [{ g: new T.TorusGeometry(0.047, 0.0022, 4, 32), c: s.hi, m: at }];
  for (let i = 0; i < 8; i++) l.push({ g: spark(set === 3 ? 1 : set, i % 2 ? 0.014 : 0.024), c: s.hi, m: at.clone().multiply(mat4(0, 0, 0, 0, 0, (i / 8) * Math.PI * 2)).multiply(mat4(0, 0.05, 0)) }); return l;
}
function edge(set: number, s: Style, cls: ClassId): Part[] {
  const M = new T.Matrix4(), side = new T.Vector3(); return mounts(cls).path.map(({ p, out, along, k }, i) => { side.crossVectors(along, out).normalize(); M.makeBasis(along, out, side).setPosition(p); return { g: spark(set === 3 ? 1 : set, (i % 2 ? 0.042 : 0.06) * k), c: i % 3 ? s.hi : s.rim, m: M.clone().multiply(mat4(0.02, 0.034 * k, 0, 0, 0, -0.3)) }; });
}

// ---------- ถุงมือ รองเท้า ปีก หยกพก แหวน ----------
/** ปลอกแขน แกน +x จากศอกไปข้อมือยาว len */
function bracer(set: number, s: Style, len: number, up: boolean): Part[] {
  const l: Part[] = [], x0 = len * 0.42, x1 = len * 0.93, h = x1 - x0, lay = mat4((x0 + x1) / 2, 0, 0, 0, 0, Math.PI / 2);
  l.push({ g: new T.CylinderGeometry(0.047, 0.037, h, 16, 1, true), c: s.metal, m: lay }); for (const [x, r] of [[x0, 0.048], [x0 + h * 0.36, 0.0445], [x1, 0.038]] as const) l.push({ g: new T.TorusGeometry(r, 0.004, 5, 20).rotateY(Math.PI / 2), c: s.trim, m: mat4(x, 0, 0) });
  for (let i = 0; i < 3; i++) l.push({ g: spark(set, 0.07 - i * 0.014), c: i === 1 ? s.dark : s.trim, m: mat4(x0 + 0.012 + i * 0.026, 0.043 - i * 0.002, 0, 0, 0, 0.75) }); l.push({ g: new T.OctahedronGeometry(0.012).scale(1.5, 0.7, 1), c: s.hi, m: mat4(x0 + h * 0.7, 0.043, 0) });
  l.push({ g: plate([[0, -0.024], [0.05, -0.028], [0.085, 0], [0.05, 0.028], [0, 0.024]], 0.005).rotateX(-Math.PI / 2), c: s.metal, m: mat4(len * 1.02, 0.02, 0, 0, 0, -0.1) }, { g: new T.OctahedronGeometry(0.011).scale(1.4, 0.6, 1), c: s.hi, m: mat4(len * 1.02 + 0.046, 0.023, 0) }); // แผ่นหลังมือ โผล่พ้นชายแขนเสื้อ
  if (up) for (const z of [-1, 1]) for (let i = 0; i < 2; i++) l.push({ g: spark(set === 3 ? 1 : set, 0.05 - i * 0.014), c: s.hi, m: mat4(x0 + 0.01 + i * 0.03, 0.014, z * 0.046, z * 1.15, 0, 0.6) });
  return l;
}
/** สนับแข้งกับขอบรองเท้า แกน -y จากเข่าไปข้อเท้ายาว len */
function greave(set: number, s: Style, len: number, up: boolean): Part[] {
  const l: Part[] = [], y0 = -len * 0.36, y1 = -len * 0.97, h = y0 - y1; l.push({ g: new T.CylinderGeometry(0.064, 0.05, h, 16, 1, true), c: s.metal, m: mat4(0, (y0 + y1) / 2, -0.004) });
  for (const [y, r] of [[y0, 0.065], [y0 - h * 0.3, 0.062], [y1, 0.052]] as const) l.push({ g: new T.TorusGeometry(r, 0.0045, 5, 22).rotateX(Math.PI / 2), c: s.trim, m: mat4(0, y, -0.004) });
  l.push({ g: plate([[-0.03, -0.02], [0.03, -0.02], [0.036, 0.03], [0, 0.062], [-0.036, 0.03]], 0.006), c: s.dark, m: mat4(0, y0 + 0.004, 0.056, -0.14) }, { g: new T.OctahedronGeometry(0.012).scale(0.9, 1.4, 0.7), c: s.hi, m: mat4(0, y0 + 0.018, 0.067) });
  for (let i = 0; i < 3; i++) l.push(...both(spark(set, 0.085 - i * 0.018), i === 1 ? s.trim : s.metal, mat4(0.05, y1 + 0.03 + i * 0.012, -0.012 - i * 0.012, -0.85 - i * 0.2, 0, -0.55)));
  if (up) for (let i = 0; i < 2; i++) l.push(...both(spark(set === 3 ? 1 : set, 0.075 - i * 0.02), s.hi, mat4(0.056, y1 + 0.055 + i * 0.02, -0.006, -0.45, 0, -0.75)));
  return l;
}
/** ขนปีกแบนยาว h ปลายชี้ +y แต่ละชุดปลายคนละทรง */
const quill = (set: number, h: number) => { const w = h * 0.12, t: [number, number][][] = [
  [[-w * 0.5, 0], [w * 0.7, h * 0.1], [w * 1.25, h * 0.42], [w * 0.7, h * 0.58], [w * 1.05, h * 0.74], [w * 0.1, h], [-w * 0.7, h * 0.62]], [[0, 0], [w * 0.95, h * 0.4], [w * 0.55, h * 0.8], [0, h], [-w * 0.55, h * 0.8], [-w * 0.95, h * 0.4]],
  [[-w * 0.4, 0], [w * 1.5, h * 0.2], [w * 1.2, h * 0.6], [0, h], [-w * 0.35, h * 0.55]], [[-w * 0.7, 0], [w * 0.9, h * 0.12], [w * 1.3, h * 0.5], [w * 0.5, h * 0.82], [w * 0.1, h * 0.94], [-w * 0.9, h * 0.6]],
  [[-w * 0.4, 0], [w * 1.1, h * 0.3], [w * 1.35, h * 0.7], [w * 0.5, h * 0.86], [w * 0.9, h], [-w * 0.6, h * 0.88], [-w * 0.8, h * 0.45]], [[-w * 0.35, 0], [w * 0.35, 0], [w * 0.75, h * 0.66], [0, h], [-w * 0.75, h * 0.66]],
  [[-w * 0.4, 0], [w * 0.9, h * 0.12], [w * 1.5, h * 0.55], [w * 1.25, h * 0.85], [w * 0.3, h], [-w * 0.7, h * 0.84], [-w * 0.95, h * 0.4]]]; return plate(t[set] ?? t[1], 0.004); };
/** ปีกคู่กลางหลัง ยึดที่อก กางเฉียงขึ้นด้านข้าง ไม่บังตัวจากกล้องด้านหลัง */
function wings(set: number, s: Style, y: number, up: boolean): Part[] {
  const l: Part[] = [], z = -0.135; l.push(...both(horn([[0.018, y - 0.03, z + 0.02], [0.09, y + 0.05, z - 0.03], [0.2, y + 0.13, z - 0.06], [0.33, y + 0.13, z - 0.075]], 0.015, 0.004, 12, 6), s.metal), { g: new T.OctahedronGeometry(0.026).scale(0.85, 1.35, 0.5), c: s.hi, m: mat4(0, y - 0.02, z + 0.01) }, { g: new T.TorusGeometry(0.034, 0.005, 5, 18).scale(0.85, 1.35, 1), c: s.trim, m: mat4(0, y - 0.02, z + 0.012) });
  for (let i = 0; i < 7; i++) { const t = i / 6, h = 0.4 - Math.abs(t - 0.72) * 0.26, x = 0.05 + t * 0.26, a = -2.45 + t * 1.55; l.push(...both(quill(set, h), i % 2 ? s.dark : s.metal, mat4(x, y + 0.04 + Math.sin(Math.min(1, t * 1.5) * 1.5) * 0.09, z - 0.03 - t * 0.045, 0.1, 0.12, a)), ...both(quill(set, h * 0.62).translate(0, 0, -0.002).scale(1, 1, 5), i % 3 === 1 ? s.hi : s.trim, mat4(x, y + 0.045 + Math.sin(Math.min(1, t * 1.5) * 1.5) * 0.09, z - 0.031 - t * 0.045, 0.1, 0.12, a + 0.06))); }
  if (up) for (let i = 0; i < 5; i++) { const t = i / 4, h = 0.17 - t * 0.05; l.push(...both(spark(set === 3 ? 1 : set, h), i % 2 ? s.rim : s.hi, mat4(0.12 + t * 0.24, y + 0.13 + t * 0.02, z - 0.05 - t * 0.03, 0.05, 0, -0.35 - t * 0.7))); }
  return l;
}
/** หยกพกห้อยข้างเอวด้านหน้า */
function pendant(set: number, s: Style, waist: number, rx: number, rz: number, up: boolean): Part[] {
  const l: Part[] = [], at = mat4(rx * 0.62, waist + 0.012, rz + 0.045, -0.3, 0.45, 0), put = (g: T.BufferGeometry, c: T.ColorRepresentation, x = 0, y = 0, z = 0, rx2 = 0, rz2 = 0) => l.push({ g, c, m: at.clone().multiply(mat4(x, y, z, rx2, 0, rz2)) });
  put(new T.CylinderGeometry(0.0028, 0.0028, 0.06, 5), s.trim, 0, -0.03); put(new T.TorusGeometry(0.025, 0.0085, 7, 22), s.metal, 0, -0.088); put(new T.OctahedronGeometry(0.0125).scale(1, 1.25, 0.6), s.hi, 0, -0.088); for (const sx of [1, -1]) put(sx < 0 ? flip(spark(set, 0.034)) : spark(set, 0.034), s.trim, sx * 0.02, -0.07, 0, 0, -sx * 0.7);
  put(new T.SphereGeometry(0.009, 9, 7), s.trim, 0, -0.122); for (let i = 0; i < 5; i++) put(new T.CylinderGeometry(0.0022, 0.0036, 0.095, 4), i % 2 ? s.dark : s.trim, (i - 2) * 0.0052, -0.174, 0, 0, (i - 2) * 0.045);
  if (up) { put(new T.TorusGeometry(0.041, 0.0022, 4, 28), s.hi, 0, -0.088); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(spark(set === 3 ? 1 : set, 0.018), s.hi, Math.sin(a) * 0.042, -0.088 + Math.cos(a) * 0.042, 0, 0, -a); } }
  return l;
}
/** แหวนพลังลอยรอบข้อมือ แกน +x ตามแขน */
function ring(set: number, s: Style, len: number, up: boolean): Part[] {
  const l: Part[] = [], at = mat4(len * 1.04, 0, 0, 0, 0, 0.22), n = up ? 8 : 4, R = 0.062; l.push({ g: new T.TorusGeometry(R, 0.0055, 6, 30).rotateY(Math.PI / 2), c: s.trim, m: at }, { g: new T.TorusGeometry(R - 0.008, 0.0024, 4, 30).rotateY(Math.PI / 2), c: s.hi, m: at });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, m = at.clone().multiply(mat4(0, 0, 0, a)).multiply(mat4(0, R + 0.002, 0)); l.push(i ? { g: spark(set === 3 ? 1 : set, i % 2 && up ? 0.02 : 0.032), c: s.hi, m } : { g: new T.OctahedronGeometry(0.015).scale(0.8, 1.2, 0.8), c: s.hi, m }); }
  return l;
}
/** ชิ้นเดี่ยวไว้ถ่ายรูปในหน้าอุปกรณ์ ใช้กับช่องที่ 4–8 */
export function lonePiece(set: number, slot: number, up: boolean) {
  const s = up ? awake(STYLE[set]) : STYLE[set], p = slot === 3 ? bracer(set, s, 0.22, up) : slot === 4 ? greave(set, s, 0.34, up) : slot === 5 ? wings(set, s, 0, up) : slot === 6 ? pendant(set, s, 0, 0, 0, up) : ring(set, s, 0, up), g = merge(p); p.forEach((x) => x.g.dispose()); return new T.Mesh(g, mat(s));
}

export interface Rig { foreL: T.Object3D; foreR: T.Object3D; shinL: T.Object3D; shinR: T.Object3D; /** ความยาวแขนท่อนล่างและแข้ง */ fore: number; shin: number; head: T.Object3D; chest: T.Object3D; hips: T.Object3D; armL: T.Object3D; armR: T.Object3D; weapon: T.Object3D; neck: T.Vector3; waist: number; front: number; rx: number; rz: number; dirL: number }
/** ติดอุปกรณ์เข้ากับโครง set นับจาก 1 โดย 0 คือไม่ใส่ up = ช่องที่เป็นชิ้นหกดาว คืนวัสดุและรูปทรงให้เจ้าของเก็บกวาด */
export function wearGear(cls: ClassId, r: Rig, [h, a, w, gl, bo, wi, pe, ri]: number[], up: boolean[] = []) {
  const mats: T.Material[] = [], geos: T.BufferGeometry[] = [], pool = new Map<number, T.Material>(), all = new Map<T.Object3D, Map<number, { parts: Part[]; sx: number }>>();
  // ชิ้นชุดเดียวกันบนกระดูกท่อนเดียวกันรวมเป็นผืนเดียว ใส่ครบแปดช่องจึงไม่เพิ่มจำนวนครั้งที่วาดเท่าจำนวนชิ้น
  const add = (o: T.Object3D, set: number, parts: Part[], sx = 1) => { const m = all.get(o) ?? new Map<number, { parts: Part[]; sx: number }>(), x = m.get(set); all.set(o, m); if (x) x.parts.push(...parts); else m.set(set, { parts, sx }); };
  const build = (o: T.Object3D, set: number, parts: Part[], sx: number) => { let m = pool.get(set); if (!m) { m = mat(STYLE[set]); pool.set(set, m); mats.push(m); } let g = merge(parts); parts.forEach((p) => p.g.dispose()); if (sx < 0) g = flip(g); geos.push(g); o.add(new T.Mesh(g, m)); };
  const st = (set: number, slot: number) => (up[slot] ? awake(STYLE[set - 1]) : STYLE[set - 1]), more = (on: boolean, l: Part[], x: () => Part[]) => (on ? [...l, ...x()] : l);
  if (h) { const s = st(h, 0); add(r.head, h - 1, more(up[0], helm(h - 1, s), () => crown(h - 1, s))); }
  if (a) { const s = st(a, 1), k = a - 1, arm = () => more(up[1], pauldron(k, s), () => wing(k, s)); add(r.armL, k, arm(), r.dirL); add(r.armR, k, arm(), -r.dirL); add(r.chest, k, more(up[1], chest(k, s, r.neck, r.front), () => mirror(k, s, r.neck, r.front))); add(r.hips, k, belt(k, s, r.waist, r.rx, r.rz)); }
  if (w) { const s = st(w, 2); add(r.weapon, w - 1, more(up[2], arms(w - 1, s, cls), () => edge(w - 1, s, cls))); }
  if (gl) { const s = st(gl, 3); for (const [o, d] of [[r.foreL, r.dirL], [r.foreR, -r.dirL]] as const) add(o, gl - 1, bracer(gl - 1, s, r.fore, up[3]), d); }
  if (bo) { const s = st(bo, 4); for (const o of [r.shinL, r.shinR]) add(o, bo - 1, greave(bo - 1, s, r.shin, up[4])); }
  if (wi) add(r.chest, wi - 1, wings(wi - 1, st(wi, 5), r.neck.y - 0.1, up[5]));
  if (pe) add(r.hips, pe - 1, pendant(pe - 1, st(pe, 6), r.waist, r.rx, r.rz, up[6]));
  if (ri) { const o = cls === 'bow' ? r.foreR : r.foreL; add(o, ri - 1, ring(ri - 1, st(ri, 7), r.fore, up[7]), o === r.foreL ? r.dirL : -r.dirL); } // มือข้างที่ไม่ได้ถืออาวุธ
  for (const [o, m] of all) for (const [set, x] of m) build(o, set, x.parts, x.sx);
  return { mats, geos };
}
