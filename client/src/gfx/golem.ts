import * as T from 'three';
import { flameMat, geo, type Actor } from './beasts';
import { GLSL_N3, mat4, rng, rockGeo, softDot } from './env';
import { setFlash, toon } from './toon';

/** ขุนพลศิลา: หินทั้งก้อนต่อกันด้วยแกนลาวา สวมเกราะทอง มงกุฎเขา และธงศึกสี่ผืนที่หลัง รวมเป็นผิวเดียว วาดครั้งเดียว */
type P3 = [number, number, number];
export const BN = ['hip', 'chest', 'head', 'armR', 'foreR', 'armL', 'foreL', 'legR', 'shinR', 'legL', 'shinL'] as const;
export type Bn = (typeof BN)[number];
const UP: Partial<Record<Bn, Bn>> = { chest: 'hip', head: 'chest', armR: 'chest', foreR: 'armR', armL: 'chest', foreL: 'armL', legR: 'hip', shinR: 'legR', legL: 'hip', shinL: 'legL' };
/** ขวาของตัวละครอยู่ฝั่ง -x เพราะหันหน้าไป +z */
const J: Record<Bn, P3> = { hip: [0, 2.15, 0], chest: [0, 2.6, 0], head: [0, 4.45, 0.18], armR: [-1.42, 4.05, 0], foreR: [-1.78, 2.85, 0.05], armL: [1.42, 4.05, 0], foreL: [1.78, 2.85, 0.05], legR: [-0.62, 2.1, 0], shinR: [-0.72, 1.15, 0.05], legL: [0.62, 2.1, 0], shinL: [0.72, 1.15, 0.05] };
const ROCK = ['#3b3644', '#2f2b38', '#4a4352', '#38303c'], CORE = '#ff7a1a', GOLD = '#c98f2e', RED = '#8f1f24', IRON = '#23202a', PALE = '#d9c3a0';
export interface Part { g: T.BufferGeometry; m: T.Matrix4; c: string; b: Bn }

function parts(d: number): Part[] {
  const L: Part[] = [], r = rng(77), det = d ? 2 : 1, rocks = [0, 1, 2, 3].map((i) => rockGeo(i * 3 + 2, det));
  const rock = (b: Bn, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, tilt = 0) => L.push({ g: rocks[(r() * 4) | 0], m: mat4(x, y, z, (r() - 0.5) * 0.5, r() * 6.28, tilt + (r() - 0.5) * 0.3).multiply(mat4(0, 0, 0, 0, 0, 0, sx, sy, sz)), c: ROCK[(r() * 4) | 0], b });
  const put = (b: Bn, g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => L.push({ g, c, b, m: mat4(x, y, z, rx, ry, rz, sx, sy, sz) });
  const ball = new T.SphereGeometry(1, 12, 9), cone = (R: number, h: number, n = 6) => new T.ConeGeometry(R, h, n).translate(0, h / 2, 0);
  // แกนลาวาที่โผล่ตามรอยต่อ
  put('chest', ball, CORE, 0, 3.45, 0, 0, 0, 0, 0.98, 1.0, 0.72); put('hip', ball, CORE, 0, 2.4, 0, 0, 0, 0, 0.66, 0.5, 0.5); put('head', ball, CORE, 0, 4.55, 0.1, 0, 0, 0, 0.36, 0.4, 0.36);
  for (const [s, a, f, l, h] of [[-1, 'armR', 'foreR', 'legR', 'shinR'], [1, 'armL', 'foreL', 'legL', 'shinL']] as const) {
    put(a, ball, CORE, s * 1.62, 3.4, 0.02, 0, 0, 0, 0.32, 0.62, 0.32); put(f, ball, CORE, s * 1.78, 2.84, 0.05, 0, 0, 0, 0.33); put(l, ball, CORE, s * 0.67, 1.6, 0.02, 0, 0, 0, 0.3, 0.55, 0.3); put(h, ball, CORE, s * 0.72, 1.1, 0.06, 0, 0, 0, 0.3);
    // แขน ขา กำปั้น เท้า
    rock(a, s * 1.66, 3.55, 0.02, 0.5, 0.56, 0.5); rock(a, s * 1.74, 3.15, 0.04, 0.42, 0.34, 0.42); rock(f, s * 1.82, 2.5, 0.08, 0.5, 0.52, 0.5); rock(f, s * 1.84, 2.08, 0.1, 0.55, 0.42, 0.55); rock(f, s * 1.84, 1.66, 0.14, 0.5, 0.42, 0.52);
    rock(l, s * 0.66, 1.78, 0.02, 0.56, 0.5, 0.56); rock(l, s * 0.7, 1.4, 0.05, 0.46, 0.3, 0.46); rock(h, s * 0.74, 0.8, 0.02, 0.52, 0.55, 0.52); rock(h, s * 0.76, 0.3, 0.16, 0.62, 0.36, 0.86);
    // เกราะไหล่เป็นชั้น ขอบทอง ปลายแหลม
    for (let i = 0; i < 3; i++) { const y = 4.42 - i * 0.27, x = s * (1.42 + i * 0.17); put(a, new T.SphereGeometry(0.78, 14, 6, 0, 6.3, 0, 1.25), IRON, x, y - 0.32, 0, 0, 0, -s * 0.38, 0.95 - i * 0.07, 0.72, 0.95 - i * 0.05); put(a, new T.TorusGeometry(0.74, 0.045, 5, 22).rotateX(Math.PI / 2), GOLD, x, y - 0.14, 0, 0, 0, -s * 0.38, 0.95 - i * 0.07, 1, 0.95 - i * 0.05); }
    for (const [k, z] of [[0, -0.28], [1, 0], [0, 0.28]]) put(a, cone(0.12, 0.62 + k * 0.28), PALE, s * 1.55, 4.55 + k * 0.05, z, z * 0.9, 0, -s * 0.75);
    put(f, new T.CylinderGeometry(0.52, 0.6, 0.62, 10, 1, true), IRON, s * 1.82, 2.34, 0.08); for (const y of [2.05, 2.65]) put(f, new T.TorusGeometry(y > 2.3 ? 0.53 : 0.61, 0.05, 5, 20).rotateX(Math.PI / 2), GOLD, s * 1.82, y, 0.08);
    put(h, new T.CylinderGeometry(0.5, 0.58, 0.6, 9, 1, true), IRON, s * 0.74, 0.78, 0.04); put(h, new T.TorusGeometry(0.52, 0.045, 5, 18).rotateX(Math.PI / 2), GOLD, s * 0.74, 1.08, 0.04);
    // ธงศึกคู่ในคู่นอก กางออกเหมือนขุนพลงิ้ว
    for (const [k, len] of [[0.28, 2.5], [0.72, 2.2]]) { const base = mat4(s * 0.4, 3.9, -0.62, -0.3, 0, -s * k), pole = new T.CylinderGeometry(0.045, 0.055, len, 6).translate(0, len / 2, 0), sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.92, 0.18); sh.lineTo(0.7, 0.42); sh.lineTo(1.0, 0.62); sh.lineTo(0.72, 0.86); sh.lineTo(0.86, 1.12); sh.lineTo(0, 1.32); const add = (g: T.BufferGeometry, c: string, x: number, y: number, z = 0) => L.push({ g, c, b: 'chest', m: base.clone().multiply(mat4(x, y, z)) }); add(pole, GOLD, 0, 0); add(cone(0.11, 0.42), GOLD, 0, len); const fl = new T.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); if (s < 0) fl.rotateY(Math.PI); add(fl, RED, s * 0.03, len - 1.45); add(new T.SphereGeometry(0.17, 8, 6).scale(1, 1, 0.35), GOLD, s * 0.34, len - 0.78, 0.02); }
  }
  // ลำตัว: แผ่นหินใหญ่ อกซ้ายขวา หลัง ท้อง สะโพก
  for (const s of [-1, 1]) { rock('chest', s * 0.62, 3.8, 0.3, 0.8, 0.66, 0.6); rock('chest', s * 0.7, 3.75, -0.32, 0.78, 0.8, 0.55); rock('chest', s * 0.62, 3.08, 0.12, 0.52, 0.4, 0.6); rock('hip', s * 0.46, 2.18, 0, 0.56, 0.42, 0.6); }
  rock('chest', 0, 4.18, -0.2, 0.85, 0.42, 0.6); rock('chest', 0, 2.95, -0.36, 0.5, 0.5, 0.4);
  // แผ่นอกทองกับหน้ากากอสูรที่เข็มขัด
  put('chest', new T.CylinderGeometry(0.42, 0.42, 0.14, 8).rotateX(Math.PI / 2), GOLD, 0, 3.72, 0.84); put('chest', new T.SphereGeometry(0.27, 12, 8).scale(1, 1, 0.5), CORE, 0, 3.72, 0.9); put('hip', new T.TorusGeometry(0.8, 0.13, 6, 24).rotateX(Math.PI / 2), IRON, 0, 2.52, 0, 0, 0, 0, 1, 1, 0.85);
  put('hip', new T.SphereGeometry(0.36, 12, 9).scale(1.1, 0.9, 0.55), GOLD, 0, 2.5, 0.68); for (const s of [-1, 1]) { put('hip', new T.SphereGeometry(0.075, 8, 6), CORE, s * 0.15, 2.58, 0.87); put('hip', cone(0.06, 0.3), GOLD, s * 0.28, 2.7, 0.7, 0, 0, -s * 0.5); put('hip', cone(0.04, 0.16), PALE, s * 0.12, 2.38, 0.86, Math.PI); }
  // ชายเกราะ
  for (const [x, z, ry, w, h] of [[0, 0.74, 0, 0.62, 1.15], [-0.72, 0.36, -0.95, 0.6, 0.95], [0.72, 0.36, 0.95, 0.6, 0.95], [0, -0.7, Math.PI, 0.95, 1.2]]) { put('hip', new T.BoxGeometry(w, h, 0.07), ry === 0 ? RED : IRON, x, 2.42 - h / 2, z, -0.12, ry); put('hip', new T.BoxGeometry(w + 0.06, 0.09, 0.1), GOLD, x, 2.42 - h, z * 1.08, -0.12, ry); }
  // หัว: หน้าหิน ตาลุก เขี้ยว เครา มงกุฎเขา
  rock('head', 0, 4.72, 0.06, 0.52, 0.5, 0.5); rock('head', 0, 4.42, 0.2, 0.36, 0.24, 0.32); put('head', new T.BoxGeometry(0.72, 0.16, 0.24), ROCK[1], 0, 4.86, 0.44, 0.25);
  for (const s of [-1, 1]) { put('head', new T.SphereGeometry(0.095, 8, 6).scale(1.35, 0.6, 0.6), '#fff0a0', s * 0.19, 4.72, 0.52, 0, 0, s * 0.3); put('head', cone(0.055, 0.24), PALE, s * 0.17, 4.36, 0.5, -0.15); const tb = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * 0.4, 4.95, 0), new T.Vector3(s * 0.85, 5.1, 0.05), new T.Vector3(s * 1.05, 5.5, 0.12), new T.Vector3(s * 0.85, 5.95, 0.2)]), 10, 0.12, 7); taper(tb, 10, 7); put('head', tb, PALE, 0, 0, 0); }
  put('head', new T.CylinderGeometry(0.5, 0.54, 0.26, 12), GOLD, 0, 5.04, 0.04); put('head', new T.SphereGeometry(0.5, 12, 6, 0, 6.3, 0, 1.5), IRON, 0, 5.12, 0.04); put('head', new T.OctahedronGeometry(0.15).scale(0.8, 1.3, 0.5), CORE, 0, 5.1, 0.58); put('head', cone(0.13, 0.55), GOLD, 0, 5.55, 0.04);
  for (let i = 0; i < 5; i++) put('head', cone(0.08, 0.42 - Math.abs(i - 2) * 0.07), ROCK[1], (i - 2) * 0.12, 4.3, 0.4, Math.PI - 0.25);
  // ค้อนศึกในมือขวา ด้ามยาวไปข้างหน้า หัวเป็นหินมีลาวาไหล
  const H = (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, s: P3 = [1, 1, 1]) => put('foreR', g, c, -1.84 + x, 1.6 + y, 0.14 + z, rx, 0, 0, ...s);
  H(new T.CylinderGeometry(0.1, 0.1, 3.5, 8).rotateX(Math.PI / 2), IRON, 0, 0, 0.75); for (const z of [-0.95, 1.55]) H(new T.CylinderGeometry(0.16, 0.16, 0.18, 8).rotateX(Math.PI / 2), GOLD, 0, 0, z); H(new T.CylinderGeometry(0.62, 0.62, 1.5, 8), CORE, 0, 0, 2.35, 0, [0.93, 0.8, 0.93]); for (const y of [-0.55, 0.55]) { H(rocks[y > 0 ? 1 : 2], ROCK[0], 0, y, 2.35, 0, [0.82, 0.5, 0.82]); H(new T.TorusGeometry(0.68, 0.07, 6, 16).rotateX(Math.PI / 2), GOLD, 0, y * 0.45, 2.35); } H(cone(0.18, 0.5), PALE, 0, 0, 2.9, Math.PI / 2);
  return L;
}
/** ท่อเรียวไปทางปลาย */
export function taper(g: T.TubeGeometry, n: number, m: number) { const a = g.attributes.position, c = new T.Vector3(), v = new T.Vector3(); for (let i = 0; i <= n; i++) { const k = 1 - 0.85 * (i / n); c.set(0, 0, 0); for (let j = 0; j < m; j++) c.add(v.fromBufferAttribute(a, i * (m + 1) + j)); c.divideScalar(m); for (let j = 0; j <= m; j++) { v.fromBufferAttribute(a, i * (m + 1) + j).sub(c).multiplyScalar(k).add(c); a.setXYZ(i * (m + 1) + j, v.x, v.y, v.z); } } g.computeVertexNormals(); }
export function build(L: Part[]) {
  let n = 0; const gs = L.map((p) => { const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()).applyMatrix4(p.m); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), c = new T.Color(); let k = 0;
  gs.forEach((g, i) => { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); c.set(L[i].c); const b = BN.indexOf(L[i].b); for (let j = 0; j < g.attributes.position.count; j++, k++) { col.set([c.r, c.g, c.b], k * 3); si[k * 4] = b; sw[k * 4] = 1; } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return g;
}
const REST = { bow: 0, twist: 0, sink: 0, head: 0, aR: -0.18, aRz: -0.14, fR: -0.35, aL: 0.05, aLz: 0.2, fL: -0.5, lR: 0, lL: 0, push: 0 };
/** หินที่ร้อนจนเรืองอยู่ในสีของจุด: ช่องแดงเต็มและช่องน้ำเงินน้อย */
const LAVA = `float hotc = step(.95, diffuseColor.r) * step(diffuseColor.b, .5); float cr = smoothstep(.035, 0., abs(n3(p * 2.1) - .5)) * step(diffuseColor.r, .12) * step(.012, diffuseColor.b); glow = vec3(1., .36, .05) * (hotc * (.55 + .5 * n3(p * 3. + vec3(0., -uT * .7, 0.))) + cr * (.75 + uHeat * 1.6)) + vec3(1., .3, .05) * uHeat * .06;`;

export class Golem implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 5.4; radius = 2.4; phase = 0;
  private root = new T.Group(); private b = {} as Record<Bn, T.Bone>; private mat: T.Material; private heat = { value: 0 }; private time = { value: 0 }; private x = { ...REST }; private flames: { m: T.Mesh; buf: T.InstancedBufferAttribute; at: [Bn, T.Vector3, number][] };
  private t = Math.random() * 9; private ph = 0; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0;
  constructor(detail: number) {
    const bones = BN.map((n) => { const o = new T.Bone(); this.b[n] = o; return o; }); for (const n of BN) { const p = UP[n], a = J[n], q = p ? J[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    this.root.add(this.b.hip); this.group.add(this.root); this.root.updateMatrixWorld(true);
    const m = toon({ color: '#fff', vertexColors: true, flat: true, rim: '#ff8a4a', rimGain: 0.5, rimPower: 2.6, uniforms: { uHeat: this.heat, uT: this.time }, lit: LAVA, name: 'golem' }), ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${GLSL_N3}\nvarying vec3 vRest;`); }; this.mat = m;
    const sk = new T.SkinnedMesh(geo(`golem${detail}`, () => build(parts(detail))), m); sk.frustumCulled = false; sk.castShadow = true; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones));
    const at: [Bn, P3, number][] = [['chest', [-0.85, 4.6, -0.2], 0.9], ['chest', [0.85, 4.6, -0.2], 0.9], ['chest', [0, 4.6, -0.55], 1.05], ['head', [0, 5.9, 0], 0.62], ['foreR', [-1.84, 2.4, 2.5], 0.8], ['foreR', [-1.84, 1.7, 2.9], 0.6], ['foreL', [1.84, 1.75, 0.2], 0.6], ['shinR', [-0.76, 0.35, 0.1], 0.45], ['shinL', [0.76, 0.35, 0.1], 0.45]];
    const ig = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); ig.index = pl.index; ig.attributes.position = pl.attributes.position; ig.attributes.uv = pl.attributes.uv; const buf = new T.InstancedBufferAttribute(new Float32Array(at.length * 4), 4).setUsage(T.DynamicDrawUsage); ig.setAttribute('o', buf); ig.instanceCount = at.length;
    const fm = new T.Mesh(ig, flameMat('#ff4a0c', '#ffc45a')); fm.frustumCulled = false; fm.renderOrder = 5; this.group.add(fm); this.flames = { m: fm, buf, at: at.map(([b, p, s]) => [b, new T.Vector3(p[0] - J[b][0], p[1] - J[b][1], p[2] - J[b][2]), s]) };
    const sh = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#0a0610', transparent: true, opacity: 0.55, depthWrite: false })); sh.position.y = 0.03; this.root.add(sh);
  }
  /** กลางอก ใช้พ่นสะเก็ดไฟ */
  mouth(o: T.Vector3) { return this.b.chest.localToWorld(o.set((Math.random() - 0.5) * 1.6, 1.2, 0.7)); }
  act(move: string, dur: number) { this.move = move; this.mt = 0; this.dur = dur; }
  hit() { this.flash = 0.35; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  update(dt: number) {
    const { b, x } = this; this.t += dt; this.time.value = this.t; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur, wind = u < 1, e = Math.min(1, u * 1.5); let g = { ...REST }, heat = 0, k = 7;
    if (this.move && post < 0.65) {
      heat = wind ? u * u : Math.max(0, 1 - post * 2);
      switch (this.move) {
        case 'slam': g = wind ? { ...g, bow: -0.32 * e, aR: -2.75 * e, aRz: 0.12, fR: -0.35, aL: -2.45 * e, aLz: -0.18, fL: -0.6, head: -0.2, twist: 0.12 } : { ...g, bow: 0.72, sink: 0.42, aR: -0.75, aRz: 0.1, fR: 0.35, aL: -0.7, fL: -0.3, lR: -0.5, lL: 0.35, push: 0.5, head: -0.3 }; if (!wind) k = 26; break;
        case 'meteor': g = { ...g, bow: -0.28, aR: -2.6, aRz: -0.5, fR: -0.2, aL: -2.6, aLz: 0.6, fL: -0.2, head: -0.55 + Math.sin(this.t * 30) * 0.03 }; if (!wind) g = { ...g, aR: -1.1, aL: -1.1, bow: 0.3, head: 0.1 }; k = wind ? 6 : 16; heat = 1; break;
        case 'rift': g = wind ? { ...g, twist: 0.65, aR: -1.5 * e, aRz: -0.9, fR: -0.3, lR: -0.9 * e, bow: -0.12, aL: -0.6 } : { ...g, twist: -0.5, aR: -0.55, aRz: 0.3, fR: 0.4, bow: 0.5, sink: 0.3, lR: -0.25 }; if (!wind) k = 24; break;
        case 'surge': g = wind ? { ...g, aR: -2.9, aRz: 0.2, aL: -2.8, aLz: -0.25, fR: -0.2, fL: -0.3, bow: -0.36, head: -0.4 } : { ...g, bow: 0.78, sink: 0.5, aR: -0.85, fR: 0.35, aL: -0.8, lR: -0.4, lL: -0.4, head: -0.35 }; if (!wind) k = 28; heat = Math.max(heat, 0.6); break;
        case 'roar': g = { ...g, bow: -0.3, aR: -0.7, aRz: -1.1, aL: -0.7, aLz: 1.1, fR: -0.7, fL: -0.9, head: -0.5 + Math.sin(this.t * 42) * 0.04 }; heat = 1; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { ...g, sink: 1.15, bow: 0.6, head: 0.5, lR: -1.5, lL: 0.2, aR: -0.5, fR: 0.2 }; heat = 1; k = 3.4; }
    const s = 1 - Math.exp(-k * dt); for (const i of Object.keys(x) as (keyof typeof x)[]) x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + this.phase * 0.35 - this.heat.value) * Math.min(1, dt * 8);
    const run = Math.min(1, this.speed / 3); this.ph += dt * (1.5 + this.speed * 1.25); const st = Math.sin(this.ph) * run, br = Math.sin(this.t * 1.5);
    b.hip.position.set(0, J.hip[1] - x.sink + Math.abs(Math.cos(this.ph)) * 0.14 * run, x.push); b.hip.rotation.set(x.bow * 0.3, x.twist * 0.4 + st * 0.1, st * 0.05); b.chest.rotation.set(x.bow * 0.75 + br * 0.02 + 0.08 * run, x.twist * 0.7 - st * 0.18, 0); b.head.rotation.set(x.head - x.bow * 0.5, Math.sin(this.t * 0.7) * 0.12 * (1 - run), 0);
    b.armR.rotation.set(x.aR - st * 0.35 + br * 0.03, 0, x.aRz); b.foreR.rotation.set(x.fR, 0, 0); b.armL.rotation.set(x.aL + st * 0.5 + br * 0.03, 0, x.aLz); b.foreL.rotation.set(x.fL, 0, 0);
    // เข่างอชดเชยเวลาย่อ เท้าไม่จมพื้น
    const crouch = Math.min(1.25, Math.sqrt(Math.max(0, x.sink)) * 1.1), leg = (l: 'legR' | 'legL', h: 'shinR' | 'shinL', o: number, sw: number) => { b[l].rotation.set(o - crouch * 0.95 - sw * 0.55 - x.bow * 0.3, 0, l === 'legR' ? -0.06 : 0.06); b[h].rotation.set(crouch * 1.75 + Math.max(0, sw) * 0.7 - o * 0.7, 0, 0); };
    leg('legR', 'shinR', x.lR, st); leg('legL', 'shinL', x.lL, -st);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    let fl = this.flash; if (this.dead) { const f = Math.max(0, this.dieT - 1.6) / 0.9; fl = Math.min(1, f * 1.4); this.root.scale.set(1 + f * 0.15, Math.max(0.001, 1 - f * f), 1 + f * 0.15); if (f >= 1) this.gone = true; } setFlash(this.mat, fl, this.dead ? '#ffb35c' : '#ffffff');
    this.group.updateMatrixWorld(true); const { at, buf, m } = this.flames, sc = (1 + this.heat.value * 0.4) * (this.dead ? Math.max(0, 1 - this.dieT * 0.5) : 1); at.forEach(([n, p, z], i) => { V.copy(p).applyMatrix4(b[n].matrixWorld); buf.setXYZW(i, V.x, V.y, V.z, z * sc + i * 0.0007); }); buf.needsUpdate = true; (m.material as T.ShaderMaterial).uniforms.t.value = this.t;
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); (this.flames.m.material as T.Material).dispose(); }
}
const V = new T.Vector3();

/** ภูตถ่าน: มาเป็นฝูง จึงรวมทั้งตัวเป็นชิ้นเดียว วาดครั้งเดียว */
export class Imp implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 1.35; radius = 0.6;
  private body: T.Mesh; private mat: T.Material; private t = Math.random() * 9; private flash = 0; private dieT = 0; private mt = 9; private dur = 1; private lean = 0; private time = { value: 0 }; private heat = { value: 0 }; private size = 0.9 + Math.random() * 0.25;
  constructor() {
    const m = toon({ color: '#fff', vertexColors: true, flat: true, rim: '#ff7a3a', rimGain: 0.55, uniforms: { uHeat: this.heat, uT: this.time }, lit: LAVA.replace('p * 2.1', 'p * 4.5'), name: 'imp' }), ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${GLSL_N3}\nvarying vec3 vRest;`); }; this.mat = m;
    this.body = new T.Mesh(geo('imp', () => { const L: Part[] = [], cone = (R: number, h: number) => new T.ConeGeometry(R, h, 5).translate(0, h / 2, 0), P = (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: P3 = [1, 1, 1]) => L.push({ g, c, b: 'hip', m: mat4(x, y, z, rx, ry, rz, ...s) });
      P(rockGeo(5, 1), ROCK[2], 0, 0.62, 0, 0, 0, 0, [0.5, 0.46, 0.44]); P(new T.SphereGeometry(0.3, 8, 6), CORE, 0, 0.36, 0); P(new T.SphereGeometry(0.2, 8, 6).scale(1, 0.35, 0.5), CORE, 0, 0.5, 0.36);
      for (const s of [-1, 1]) { P(rockGeo(2, 0), ROCK[0], s * 0.2, 0.14, 0.06, 0, s, 0, [0.17, 0.15, 0.24]); P(rockGeo(8, 0), ROCK[1], s * 0.52, 0.46, 0.16, 0, 0, s * 0.4, [0.15, 0.24, 0.16]); P(new T.SphereGeometry(0.075, 7, 5).scale(1.3, 0.8, 0.6), '#fff0a0', s * 0.15, 0.72, 0.4, 0, s * 0.3, s * -0.35); P(cone(0.09, 0.4), PALE, s * 0.27, 0.92, 0.02, 0.1, 0, -s * 0.5); P(cone(0.03, 0.1), PALE, s * 0.09, 0.56, 0.43, Math.PI); }
      for (let i = 0; i < 3; i++) P(cone(0.1, 0.42 - i * 0.08), CORE, 0, 0.98 - i * 0.12, -0.05 - i * 0.16, -0.3 - i * 0.4);
      const g = build(L); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; }), m); this.body.castShadow = true; this.group.add(this.body);
    const sh = new T.Mesh(new T.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#ff5a1a', transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false })); sh.position.y = 0.03; this.group.add(sh);
  }
  act(_m: string, dur: number) { this.mt = 0; this.dur = dur; } hit() { this.flash = 0.6; } die() { this.dead = true; }
  update(dt: number) {
    this.t += dt; this.mt += dt; this.time.value = this.t; const wind = this.mt < this.dur, w = wind ? Math.min(1, (this.mt / this.dur) * 1.5) : this.mt < this.dur + 0.3 ? -1.4 : 0; this.lean += (w - this.lean) * Math.min(1, dt * (w < 0 ? 26 : 8)); this.heat.value = Math.max(0, this.lean);
    // กระโดดเหยาะๆ ยืดหดตามจังหวะ
    const run = Math.min(1, this.speed / 2.5), h = Math.abs(Math.sin(this.t * (run ? 8.5 : 2.6))) * (run ? 0.3 : 0.05), q = 1 + (h - 0.12) * (run ? 0.5 : 0.2) - Math.max(0, this.lean) * 0.18; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    this.body.position.set(0, h, this.lean < 0 ? -this.lean * 0.45 : -this.lean * 0.15); this.body.rotation.set(-this.lean * 0.45 + run * 0.18, 0, Math.sin(this.t * 4.2) * 0.07); if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    let f = this.flash, sc = this.size; if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 5); sc *= Math.max(0.001, 1 - (this.dieT / 0.4) ** 2); if (this.dieT > 0.4) this.gone = true; } this.body.scale.set(sc * (2 - q), sc * q, sc * (2 - q)); setFlash(this.mat, f, '#ffd9a0');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); }
}
