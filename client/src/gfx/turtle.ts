import * as T from 'three';
import { geo, type Actor } from './beasts';
import { GLSL_N3, mat4, rng, softDot } from './env';
import { taper } from './golem';
import { setFlash, toon } from './toon';

/** เต่าทมิฬเจ้าบาดาล: กระดองหยกมีวิหารเล็กบนหลัง หางเป็นงูที่ชูคอเหนือวิหาร รวมเป็นผิวเดียว วาดครั้งเดียว */
type P3 = [number, number, number];
const BN = ['body', 'n1', 'n2', 'head', 'jaw', 'flA', 'flB', 'frA', 'frB', 'blA', 'blB', 'brA', 'brB', 's1', 's2', 's3', 's4', 's5', 'sh', 'sj'] as const;
type Bn = (typeof BN)[number];
const UP: Partial<Record<Bn, Bn>> = { n1: 'body', n2: 'n1', head: 'n2', jaw: 'head', flA: 'body', flB: 'flA', frA: 'body', frB: 'frA', blA: 'body', blB: 'blA', brA: 'body', brB: 'brA', s1: 'body', s2: 's1', s3: 's2', s4: 's3', s5: 's4', sh: 's5', sj: 'sh' };
const J: Record<Bn, P3> = {
  body: [0, 1.5, 0], n1: [0, 1.7, 1.9], n2: [0, 2.05, 2.65], head: [0, 2.6, 3.2], jaw: [0, 2.5, 3.35],
  flA: [1.55, 1.5, 1.35], flB: [2.15, 0.95, 1.75], frA: [-1.55, 1.5, 1.35], frB: [-2.15, 0.95, 1.75], blA: [1.5, 1.45, -1.35], blB: [2.05, 0.9, -1.75], brA: [-1.5, 1.45, -1.35], brB: [-2.05, 0.9, -1.75],
  s1: [0, 1.5, -2.1], s2: [0, 1.75, -3.0], s3: [0, 2.8, -3.35], s4: [0, 3.9, -3.05], s5: [0, 4.7, -2.4], sh: [0, 5.15, -1.75], sj: [0, 5.08, -1.6],
};
const GLOW = '#1cffc6', EYE = '#ffe45c', GOLD = '#c9a04a', SHELL = ['#1d4a4c', '#245a58', '#1a4046'], SKIN = '#3c5650', SKIN2 = '#2c423f', PALE = '#cfc79c', CLAW = '#e6dcb8', SNAKE = '#2f7a55', SNAKE2 = '#1f5a44', RED = '#8c2f3a', ROOF = '#1f5f74';
/** chain = ผิวต่อเนื่องตามข้อ น้ำหนักไล่ระหว่างข้อ */
interface Part { g: T.BufferGeometry; m: T.Matrix4; c: string; b: Bn; chain?: Bn[] }

const v3 = (p: P3) => new T.Vector3(...p);
function parts(d: number): Part[] {
  const L: Part[] = [], r = rng(31), hi = d > 0;
  const put = (b: Bn, g: T.BufferGeometry, c: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => L.push({ g, c, b, m: mat4(x, y, z, rx, ry, rz, sx, sy, sz) });
  const ball = new T.SphereGeometry(1, hi ? 18 : 12, hi ? 12 : 8), cone = (R: number, h: number, n = 5) => new T.ConeGeometry(R, h, n).translate(0, h / 2, 0);
  const tube = (pts: P3[], R: (t: number) => number, chain: Bn[], c: string, flat = 1) => { const n = hi ? 20 : 12, m = hi ? 12 : 8, cv = new T.CatmullRomCurve3(pts.map(v3)), g = new T.TubeGeometry(cv, n, 1, m), p = g.attributes.position, o = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, o); const w = R(i / n); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; q.fromBufferAttribute(p, k).sub(o).multiplyScalar(w); p.setXYZ(k, o.x + q.x * flat, o.y + q.y, o.z + q.z); } } g.computeVertexNormals(); L.push({ g, c, b: chain[0], chain, m: mat4(0, 0, 0) }); };
  // ---- กระดอง: เนื้อในเรืองแสง แผ่นหกเหลี่ยมปิดทับ เหลือร่องหยก ----
  const A = 2.05, B = 1.45, C = 2.35, y0 = 1.62; put('body', new T.SphereGeometry(1, 28, 10, 0, 6.2832, 0, 1.62), GLOW, 0, y0, 0, 0, 0, 0, A * 0.955, B * 0.955, C * 0.955);
  const up = new T.Vector3(0, 1, 0), n = new T.Vector3(), q = new T.Quaternion(), sp = new T.Quaternion(), ONE = new T.Vector3();
  for (const [th, k, R] of [[0.56, 7, 0.6], [0.98, 11, 0.6], [1.36, 15, 0.52]] as const) for (let i = 0; i < k; i++) {
    const a = ((i + (th === 0.98 ? 0.5 : 0)) / k) * 6.2832, x = Math.sin(th) * Math.sin(a) * A, y = Math.cos(th) * B, z = Math.sin(th) * Math.cos(a) * C; n.set(x / A ** 2, y / B ** 2, z / C ** 2).normalize(); q.setFromUnitVectors(up, n).multiply(sp.setFromAxisAngle(up, a + (i % 2) * 0.1)); const c = SHELL[(r() * 3) | 0];
    const at = (h: number, s: number) => new T.Matrix4().compose(new T.Vector3(x + n.x * h, y0 + y + n.y * h, z + n.z * h), q, ONE.set(s, 1, s)); L.push({ g: new T.CylinderGeometry(R * 0.74, R, 0.2, 6), c, b: 'body', m: at(0.02, 1) }, { g: new T.CylinderGeometry(R * 0.3, R * 0.66, 0.16, 6), c: SHELL[((r() * 3) | 0)], b: 'body', m: at(0.17, 1) });
    if (th === 0.98 && i % 2 === 0) L.push({ g: cone(0.15, 0.5 + r() * 0.15), c: PALE, b: 'body', m: at(0.2, 1) });
  }
  // ขอบกระดองทองกับแผ่นชาย
  put('body', new T.TorusGeometry(1, 0.055, 6, 40).rotateX(Math.PI / 2), GOLD, 0, 1.5, 0, 0, 0, 0, A * 1.05, 1.9, C * 1.04); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.2832; put('body', new T.BoxGeometry(0.56, 0.12, 0.46), SHELL[i % 2], Math.sin(a) * A * 1.1, 1.4, Math.cos(a) * C * 1.09, 0.42, a, 0); }
  put('body', ball, PALE, 0, 1.36, 0, 0, 0, 0, A * 0.96, 0.42, C * 0.95); put('body', ball, SKIN2, 0, 1.5, 1.55, 0, 0, 0, 0.85, 0.6, 0.7);
  // ---- วิหารบนหลัง ----
  const Y = y0 + B - 0.04; put('body', new T.CylinderGeometry(0.82, 0.98, 0.22, 8), '#7d8f8a', 0, Y, 0); const roof = (w: number, y: number, h: number) => { const g = new T.CylinderGeometry(0.16, 1, 1, 8, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i); p.setXYZ(i, p.getX(i) * (1 - 0.32 * Math.sin(t * 3.14)), p.getY(i) + (t > 0.95 ? 0.22 : 0), p.getZ(i) * (1 - 0.32 * Math.sin(t * 3.14))); } g.computeVertexNormals(); put('body', g, ROOF, 0, y + h / 2, 0, 0, 0, 0, w, h, w); put('body', new T.TorusGeometry(w * 0.98, 0.035, 4, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), GOLD, 0, y + h * 0.2, 0); };
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; put('body', new T.CylinderGeometry(0.05, 0.05, 0.62, 5), RED, Math.sin(a) * 0.62, Y + 0.4, Math.cos(a) * 0.62); } put('body', new T.CylinderGeometry(0.42, 0.42, 0.56, 8), GLOW, 0, Y + 0.38, 0); roof(0.98, Y + 0.68, 0.42); put('body', new T.CylinderGeometry(0.36, 0.4, 0.34, 8), RED, 0, Y + 1.16, 0); roof(0.66, Y + 1.3, 0.42); put('body', ball, GOLD, 0, Y + 1.78, 0, 0, 0, 0, 0.09); put('body', cone(0.05, 0.34), GOLD, 0, Y + 1.82, 0);
  // ปะการังกับสาหร่ายที่เกาะกระดอง
  for (const [x, z, s, c] of [[1.25, 0.75, 1, '#d8788f'], [-1.35, -0.55, 1.1, '#d8788f'], [-0.95, 1.35, 0.8, '#d9b06a'], [1.05, -1.3, 0.85, '#8f7fd0']] as const) { const y = y0 + B * Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (z / C) ** 2)); for (let i = 0; i < 5; i++) put('body', new T.CylinderGeometry(0.035, 0.075, 0.55, 5).translate(0, 0.27, 0), c, x + (r() - 0.5) * 0.25, y, z + (r() - 0.5) * 0.25, z * 0.25 + (r() - 0.5) * 0.9, 0, -x * 0.35 + (r() - 0.5) * 0.9, s * (0.7 + r() * 0.6)); }
  // ---- คอกับหัว: หัวเต่ามังกร มีเขาและหนวด ----
  tube([[0, 1.55, 1.3], [0, 1.72, 2.05], [0, 2.1, 2.7], [0, 2.6, 3.15]], (t) => 0.62 - 0.2 * t, ['n1', 'n2', 'head'], SKIN); for (let i = 0; i < 4; i++) put(i < 2 ? 'n1' : 'n2', new T.TorusGeometry(0.6 - i * 0.045, 0.05, 5, 16), SKIN2, 0, 1.76 + i * 0.17, 2.0 + i * 0.25, -0.5);
  put('head', ball, SKIN, 0, 2.72, 3.3, 0, 0, 0, 0.52, 0.42, 0.58); put('head', ball, SKIN, 0, 2.66, 3.75, 0.12, 0, 0, 0.36, 0.26, 0.42); put('head', cone(0.2, 0.36, 5), CLAW, 0, 2.66, 4.02, 2.1, 0, 0, 1, 1, 0.8); put('jaw', ball, PALE, 0, 2.42, 3.62, 0.05, 0, 0, 0.33, 0.13, 0.52); put('head', ball, GLOW, 0, 2.53, 3.55, 0, 0, 0, 0.26, 0.1, 0.4);
  for (const s of [-1, 1]) { put('head', ball, EYE, s * 0.35, 2.86, 3.55, 0, s * 0.5, 0, 0.11, 0.085, 0.09); put('head', new T.BoxGeometry(0.36, 0.1, 0.3), SKIN2, s * 0.32, 2.98, 3.52, 0.25, s * 0.4, s * 0.35); const h = new T.TubeGeometry(new T.CatmullRomCurve3(([[0.25, 3.0, 3.15], [0.42, 3.35, 2.85], [0.5, 3.75, 2.75], [0.42, 4.05, 2.9]] as P3[]).map(([x, y, z]) => new T.Vector3(x * s, y, z))), 10, 0.1, 6); taper(h, 10, 6); put('head', h, GOLD); const w = new T.TubeGeometry(new T.CatmullRomCurve3(([[0.3, 2.6, 3.95], [0.62, 2.55, 4.05], [0.85, 2.25, 3.8], [1.05, 2.3, 3.4]] as P3[]).map(([x, y, z]) => new T.Vector3(x * s, y, z))), 10, 0.045, 5); taper(w, 10, 5); put('head', w, GOLD); for (let i = 0; i < 3; i++) put('head', cone(0.1, 0.42 - i * 0.06, 4), i % 2 ? SHELL[1] : '#3a8f86', s * 0.44, 2.8 - i * 0.16, 3.05, -1.4, 0, -s * (0.9 + i * 0.25), 1, 1, 0.4); for (const z of [3.7, 3.88]) put('jaw', cone(0.035, 0.12, 4), CLAW, s * 0.2, 2.5, z); }
  // ---- ขาสั้นหนา เกล็ดเป็นวง กรงเล็บ ----
  for (const [a, b] of [['flA', 'flB'], ['frA', 'frB'], ['blA', 'blB'], ['brA', 'brB']] as const) { const [x, y, z] = J[a], [x2, y2, z2] = J[b], s = Math.sign(x), f = Math.sign(z); tube([[x * 0.75, y, z * 0.85], [x, y, z], [x2, y2, z2], [x2 + s * 0.05, 0.22, z2 + 0.08]], (t) => 0.62 - 0.12 * t, [a, b], SKIN); put(b, ball, SKIN2, x2 + s * 0.05, 0.2, z2 + 0.14, 0, 0, 0, 0.58, 0.24, 0.62); for (let i = -1; i < 2; i++) put(b, cone(0.12, 0.42), CLAW, x2 + s * 0.05 + i * 0.28, 0.12, z2 + 0.58, 1.75, i * 0.25); for (const k of [0.45, 0.75]) put(b, new T.TorusGeometry(0.53, 0.05, 5, 14).rotateX(Math.PI / 2), SKIN2, x2, k, z2); put(a, new T.SphereGeometry(0.62, 10, 5, 0, 6.3, 0, 1.2), SHELL[1], x * 1.12, y - 0.12, z * 1.08, f * 0.3, 0, -s * 0.75); }
  // ---- งูที่หาง ----
  tube([[0, 1.5, -1.7], J.s1, J.s2, J.s3, J.s4, J.s5, [0, 5.12, -1.85]], (t) => 0.34 + 0.07 * Math.sin(t * 3.1) - 0.1 * t, ['s1', 's2', 's3', 's4', 's5', 'sh'], SNAKE, 0.95);
  for (let i = 0; i < 13; i++) { const cv = new T.CatmullRomCurve3([J.s1, J.s2, J.s3, J.s4, J.s5].map(v3)), t = i / 12.5, p = cv.getPointAt(t), tn = cv.getTangentAt(t), up2 = new T.Vector3(0, tn.z, -tn.y), m = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), up2, new T.Vector3(1, 0, 0).cross(up2)).setPosition(p.clone().addScaledVector(up2, 0.3)); L.push({ g: cone(0.11, 0.34 - t * 0.12, 4), c: i % 2 ? GOLD : SNAKE2, b: 's1', chain: ['s1', 's2', 's3', 's4', 's5'], m }); }
  put('sh', ball, SNAKE, 0, 5.2, -1.55, 0.1, 0, 0, 0.36, 0.25, 0.5); put('sh', ball, SNAKE, 0, 5.12, -1.15, 0.14, 0, 0, 0.26, 0.16, 0.34); put('sj', ball, PALE, 0, 5.0, -1.3, 0.05, 0, 0, 0.24, 0.08, 0.45); put('sh', ball, GLOW, 0, 5.05, -1.35, 0, 0, 0, 0.18, 0.05, 0.32);
  for (const s of [-1, 1]) { put('sh', ball, EYE, s * 0.23, 5.3, -1.3, 0, 0, 0, 0.075, 0.06, 0.075); put('sh', cone(0.03, 0.2, 4), CLAW, s * 0.12, 5.05, -0.95, Math.PI); for (let i = 0; i < 3; i++) put('sh', cone(0.13, 0.55 - i * 0.08, 4), i % 2 ? GOLD : SNAKE2, s * 0.24, 5.2 - i * 0.1, -1.75, -1.2, 0, -s * (0.75 + i * 0.3), 1, 1, 0.35); } put('sh', cone(0.07, 0.42), GOLD, 0, 5.38, -1.5, -0.7);
  return L;
}
function build(L: Part[]) {
  let n = 0; const gs = L.map((p) => { const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()).applyMatrix4(p.m); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), c = new T.Color(), v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(); let k = 0;
  gs.forEach((g, i) => { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); c.set(L[i].c); const own = BN.indexOf(L[i].b), ch = L[i].chain; for (let j = 0; j < g.attributes.position.count; j++, k++) {
    col.set([c.r, c.g, c.b], k * 3); si[k * 4] = own; sw[k * 4] = 1; if (!ch) continue;
    // จุดบนผิวอยู่ใกล้ข้อช่วงไหน แล้วไล่น้ำหนักระหว่างข้อที่ติดกัน
    v.fromBufferAttribute(g.attributes.position, j); let best = 1e9, seg = 0, t = 0; for (let s = 0; s + 1 < ch.length; s++) { a.set(...J[ch[s]]); b.set(...J[ch[s + 1]]).sub(a); const u = Math.max(0, Math.min(1, v.clone().sub(a).dot(b) / b.lengthSq())), dd = a.addScaledVector(b, u).distanceToSquared(v); if (dd < best - 1e-6) { best = dd; seg = s; t = u; } }
    const o = t < 0.5 ? seg - 1 : seg + 1, w = t < 0.5 ? 0.5 + t : 1.5 - t; si[k * 4] = BN.indexOf(ch[seg]); if (o >= 0 && o < ch.length) { sw[k * 4] = w; si[k * 4 + 1] = BN.indexOf(ch[o]); sw[k * 4 + 1] = 1 - w; }
  } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return g;
}
/** จุดที่เรืองแสงดูจากสีของจุด: หยกจัด (เขียวเต็ม แดงแทบไม่มี) และตาทอง */
const LIT = `float jade = step(.9, diffuseColor.g) * step(diffuseColor.r, .05); float eye = step(.95, diffuseColor.r) * step(diffuseColor.b, .2); float w = .6 + .4 * n3(p * 2.2 + vec3(0., -uT * .5, uT * .3)); glow = vec3(.05, .62, .5) * jade * (.35 * w + uHeat * 1.1) + vec3(1., .8, .3) * eye * .8 + vec3(.05, .5, .42) * uHeat * .05;`;
const skin = (heat: { value: number }, time: { value: number }, name: string) => { const m = toon({ color: '#fff', vertexColors: true, rim: '#7ff5e0', rimGain: 0.45, rimPower: 2.8, uniforms: { uHeat: heat, uT: time }, lit: LIT, name }), ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${GLSL_N3}\nvarying vec3 vRest;`); }; return m; };
const REST = { pitch: 0, roll: 0, sink: 0, n1: 0, n2: 0, head: 0, yaw: 0, jaw: 0, sUp: 0, sYaw: 0, sj: 0, tuck: 0, lift: 0, jump: 0 };

export class Turtle implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 4.6; radius = 2.4; phase = 0;
  private root = new T.Group(); private b = {} as Record<Bn, T.Bone>; private mat: T.Material; private heat = { value: 0 }; private time = { value: 0 }; private x = { ...REST }; private bubble: T.Mesh;
  private t = Math.random() * 9; private ph = 0; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0;
  constructor(detail: number) {
    const bones = BN.map((n) => { const o = new T.Bone(); this.b[n] = o; return o; }); for (const n of BN) { const p = UP[n], a = J[n], q = p ? J[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    this.root.add(this.b.body); this.group.add(this.root); this.root.updateMatrixWorld(true); this.mat = skin(this.heat, this.time, 'turtle');
    const sk = new T.SkinnedMesh(geo(`turtle${detail}`, () => build(parts(detail))), this.mat); sk.frustumCulled = false; sk.castShadow = true; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones));
    const sh = new T.Mesh(new T.PlaneGeometry(7.6, 8.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#04161c', transparent: true, opacity: 0.6, depthWrite: false })); sh.position.y = 0.03; this.root.add(sh);
    // ม่านน้ำหุ้มกระดองตอนหดตัว ให้เห็นชัดว่าตีตอนนี้ไม่คุ้ม
    this.bubble = new T.Mesh(new T.SphereGeometry(1, 26, 14, 0, 6.2832, 0, 1.75), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: this.time, a: { value: 0 } }, vertexShader: 'varying vec3 n, v, o; void main(){ o = position; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec3 n, v, o; uniform float t, a; ${GLSL_N3} void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2); float w = smoothstep(.06, 0., abs(n3(o * 3. + vec3(0., -t * .7, 0.)) - .5)); gl_FragColor = vec4(vec3(.25, .95, .85) * (f * .9 + w * .28 + .05) * a, 1.); }` })); this.bubble.position.y = 0.7; this.bubble.scale.set(2.75, 2.7, 3.05); this.bubble.renderOrder = 5; this.bubble.visible = false; this.root.add(this.bubble);
  }
  mouth(o: T.Vector3) { return Math.random() < 0.6 ? this.b.head.localToWorld(o.set(0, 0, 0.8)) : this.b.sh.localToWorld(o.set(0, 0, 0.7)); }
  act(move: string, dur: number) { if (this.move === 'shell' && move !== 'stun' && move !== 'rest') return; this.move = move; this.mt = 0; this.dur = dur; }
  hit() { this.flash = this.move === 'shell' ? 0.12 : 0.35; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  update(dt: number) {
    const { b, x } = this; this.t += dt; this.time.value = this.t; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur, wind = u < 1, e = Math.min(1, u * 1.5); let g = { ...REST }, heat = 0, k = 7;
    if (this.move && (post < 0.65 || this.move === 'shell')) {
      heat = wind ? u * u : Math.max(0, 1 - post * 2);
      switch (this.move) {
        case 'stomp': g = wind ? { ...g, pitch: -0.42 * e, jump: 0.55 * e, n1: -0.2, head: 0.5, lift: e, sUp: -0.15 } : { ...g, pitch: 0.1, sink: 0.35, n1: 0.3, head: -0.2, sUp: 0.25 }; if (!wind) k = 28; break;
        case 'jet': g = { ...g, pitch: -0.05, n1: 0.32, n2: 0.3, head: -0.5, jaw: 0.75, sYaw: this.phase >= 2 ? Math.PI : 0, sUp: this.phase >= 2 ? 0.16 : 0, sj: this.phase >= 2 ? 0.8 : 0, sink: 0.12 }; heat = 1; k = 12; break;
        case 'tide': g = wind ? { ...g, pitch: -0.2 * e, n1: -0.55, n2: -0.35, head: -0.2, jaw: 0.6, roll: Math.sin(this.t * 5) * 0.1, sUp: -0.12, sj: 0.5, jump: 0.2 } : { ...g, pitch: 0.16, n1: 0.4, head: -0.3, jaw: 0.4, sink: 0.25 }; if (!wind) k = 20; heat = Math.max(heat, 0.7); break;
        case 'roar': g = { ...g, pitch: -0.12, n1: -0.4, n2: -0.3, head: -0.1, jaw: 0.8 + Math.sin(this.t * 40) * 0.06, sUp: -0.1, sj: 0.8 }; heat = 1; break;
        case 'shell': g = { ...g, tuck: 1, sink: 0.95, roll: Math.sin(this.t * 2.4) * 0.03 }; heat = 0.55 + 0.45 * Math.sin(this.t * 4) + Math.max(0, u - 0.7) * 2; k = 5; break;
        case 'stun': g = { ...g, sink: 0.62, n1: 0.42, n2: 0.25, head: 0.35, yaw: Math.sin(this.t * 3) * 0.35, jaw: 0.35, roll: Math.sin(this.t * 3) * 0.06, sUp: 0.3, sj: 0.4 }; heat = 0; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { ...g, sink: 0.9, n1: 0.55, n2: 0.3, head: 0.35, jaw: 0.5, sUp: 0.45, roll: 0.12 }; heat = 1; k = 3.4; }
    const s = 1 - Math.exp(-k * dt); for (const i of Object.keys(x) as (keyof typeof x)[]) x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + this.phase * 0.25 - this.heat.value) * Math.min(1, dt * 8);
    const run = Math.min(1, this.speed / 2.6), br = Math.sin(this.t * 1.4), out = 1 - x.tuck; this.ph += dt * (1.2 + this.speed * 1.2); const st = Math.sin(this.ph) * run;
    b.body.position.set(0, J.body[1] - x.sink + x.jump + br * 0.03 * out + Math.abs(Math.cos(this.ph)) * 0.07 * run, 0); b.body.rotation.set(x.pitch, 0, x.roll + st * 0.045);
    b.n1.position.set(0, J.n1[1] - J.body[1], J.n1[2] - 1.35 * x.tuck); b.n1.scale.setScalar(1 - 0.72 * x.tuck); b.n1.rotation.set(x.n1 + br * 0.03, x.yaw + Math.sin(this.t * 0.6) * 0.12 * out + st * 0.08, 0); b.n2.rotation.set(x.n2, x.yaw * 0.6, 0); b.head.rotation.set(x.head - x.pitch * 0.6, x.yaw * 0.5, 0); b.jaw.rotation.x = x.jaw;
    // ขา: เดินเป็นคู่ทแยง ตอนยันตัวขึ้นขาหน้าลอย ตอนหดซุกใต้กระดอง ตอนย่อขากางออก
    const leg = (a: Bn, c: Bn, ph: number, front: boolean) => { const sd = Math.sign(J[a][0]), sw = Math.sin(this.ph + ph) * run, hop = Math.max(0, Math.cos(this.ph + ph)) * run, q = J[a], sp = Math.max(0, x.sink * out); b[a].position.set(q[0] * (1 - 0.45 * x.tuck), q[1] - J.body[1], q[2] * (1 - 0.4 * x.tuck)); b[a].scale.setScalar(1 - 0.65 * x.tuck); b[a].rotation.set((front ? -x.pitch * 0.4 - x.lift * 0.5 : -x.pitch) - sw * 0.12, -sd * sw * 0.42, sd * (hop * 0.28 + sp * 0.75)); b[c].rotation.set(front ? x.lift * 0.5 : 0, 0, -sd * (hop * 0.15 + sp * 0.35)); };
    leg('flA', 'flB', 0, true); leg('brA', 'brB', 0.4, false); leg('frA', 'frB', Math.PI, true); leg('blA', 'blB', Math.PI + 0.4, false);
    b.s1.scale.setScalar(1 - 0.7 * x.tuck); b.s1.position.set(0, J.s1[1] - J.body[1], J.s1[2] + 0.9 * x.tuck); b.s1.rotation.set(-x.pitch * 0.5, x.sYaw, 0); (['s2', 's3', 's4', 's5'] as const).forEach((n, i) => { b[n].rotation.set(x.sUp + Math.sin(this.t * 1.7 - i * 0.7) * 0.05, Math.sin(this.t * 1.1 - i * 0.8) * 0.12, Math.sin(this.t * 1.3 - i * 0.9) * 0.09); }); b.sh.rotation.set(-x.sUp * 3 + Math.sin(this.t * 1.7) * 0.08, Math.sin(this.t * 0.9) * 0.3, 0); b.sj.rotation.x = x.sj;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5); const bm = this.bubble.material as T.ShaderMaterial; bm.uniforms.a.value = this.dead ? 0 : Math.max(0, x.tuck * 1.2 - 0.2); this.bubble.visible = bm.uniforms.a.value > 0.01;
    let fl = this.flash; if (this.dead) { const f = Math.max(0, this.dieT - 1.6) / 0.9; fl = Math.min(1, f * 1.4); this.root.scale.set(1 + f * 0.15, Math.max(0.001, 1 - f * f), 1 + f * 0.15); if (f >= 1) this.gone = true; } setFlash(this.mat, fl, this.dead ? '#9ffff0' : '#ffffff'); this.group.updateMatrixWorld(true);
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); (this.bubble.material as T.Material).dispose(); }
}

const solid = (L: Part[]) => { const g = build(L); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; };
const bits = () => { const L: Part[] = []; return { L, P: (g: T.BufferGeometry, c: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: P3 = [1, 1, 1]) => L.push({ g, c, b: 'body', m: mat4(x, y, z, rx, ry, rz, ...s) }) }; };
/** ลูกน้องของบาดาล: แมงกะพรุนวิญญาณ (ตัวเล็กข่วน ตัวใหญ่ถือโคมมุก) กับปูหยก ทั้งตัววาดครั้งเดียว */
abstract class Sea implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; abstract height: number; abstract radius: number;
  protected body: T.Mesh; private mat: T.Material; protected t = Math.random() * 9; private flash = 0; private dieT = 0; private mt = 9; private dur = 1; protected lean = 0; private time = { value: 0 }; private heat = { value: 0 }; private size = 0.93 + Math.random() * 0.16;
  constructor(g: T.BufferGeometry, name: string, sway: boolean, shade: number) {
    const m = skin(this.heat, this.time, name); this.mat = m;
    // หนวดพลิ้ว: ยิ่งต่ำยิ่งแกว่ง
    if (sway) { const ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); if (!s.uniforms.uT) s.uniforms.uT = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k = max(0., 1.02 - position.y); transformed.x += sin(uT * 2.6 + position.y * 5. + position.z * 4.) * k * .13; transformed.z += cos(uT * 2.1 + position.y * 4. + position.x * 5.) * k * .13; }'); }; }
    this.body = new T.Mesh(g, m); this.body.castShadow = true; this.group.add(this.body); const sh = new T.Mesh(new T.PlaneGeometry(shade, shade).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#04161c', transparent: true, opacity: 0.5, depthWrite: false })); sh.position.y = 0.03; this.group.add(sh);
  }
  act(_m: string, dur: number) { this.mt = 0; this.dur = dur; } hit() { this.flash = 0.6; } die() { this.dead = true; }
  protected abstract pose(run: number): number;
  update(dt: number) {
    this.t += dt; this.mt += dt; this.time.value = this.t; const w = this.mt < this.dur ? Math.min(1, (this.mt / this.dur) * 1.5) : this.mt < this.dur + 0.3 ? -1.4 : 0; this.lean += (w - this.lean) * Math.min(1, dt * (w < 0 ? 26 : 8)); this.heat.value = 0.3 + Math.max(0, this.lean) * 0.8; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    const q = this.pose(Math.min(1, this.speed / 2.5)); if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5); let f = this.flash, sc = this.size; if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 5); sc *= Math.max(0.001, 1 - (this.dieT / 0.4) ** 2); if (this.dieT > 0.4) this.gone = true; } this.body.scale.set(sc * (2 - q), sc * q, sc * (2 - q)); setFlash(this.mat, f, '#dffff8');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); }
}
export class Jelly extends Sea {
  height = 1.7; radius = 0.6;
  constructor(private big: boolean) {
    super(geo(`jelly${+big}`, () => { const { L, P } = bits(), bell = new T.SphereGeometry(0.5, 18, 8, 0, 6.2832, 0, 1.7), c1 = big ? '#6a62c8' : '#4aa0b8', c2 = big ? '#b9a8f4' : '#a4e6ec';
      P(bell, c1, 0, 1.12, 0, 0, 0, 0, [1, 0.86, 1]); P(new T.TorusGeometry(0.49, 0.05, 6, 26).rotateX(Math.PI / 2), c2, 0, 1.08, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; P(new T.TorusGeometry(0.505, 0.022, 4, 12, 1.5), c2, 0, 1.12, 0, 0, a, 0, [1, 0.87, 1]); const tt = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(Math.sin(a) * 0.4, 1.06, Math.cos(a) * 0.4), new T.Vector3(Math.sin(a + 0.3) * 0.42, 0.75, Math.cos(a + 0.3) * 0.42), new T.Vector3(Math.sin(a) * 0.3, 0.45, Math.cos(a) * 0.3), new T.Vector3(Math.sin(a - 0.3) * 0.34, 0.16, Math.cos(a - 0.3) * 0.34)]), 9, i % 2 ? 0.05 : 0.035, 5); taper(tt, 9, 5); P(tt, i % 2 ? c2 : c1); }
      P(new T.SphereGeometry(0.2, 10, 8), GLOW, 0, 0.98, 0, 0, 0, 0, [1, 1.2, 1]); for (const s of [-1, 1]) { P(new T.SphereGeometry(0.085, 8, 6), '#0c2430', s * 0.17, 1.2, 0.44, 0, 0, 0, [1, 1.25, 0.6]); P(new T.SphereGeometry(0.03, 6, 5), '#ffffff', s * 0.145, 1.245, 0.49); P(new T.ConeGeometry(0.05, 0.3, 4).translate(0, 0.15, 0), c2, s * 0.24, 1.46, 0, 0, 0, -s * 0.55); }
      if (big) { P(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 1.5, 0.1), new T.Vector3(0, 1.85, 0.35), new T.Vector3(0, 1.75, 0.72)]), 8, 0.03, 5), GOLD); P(new T.SphereGeometry(0.15, 12, 9), GLOW, 0, 1.6, 0.74); P(new T.TorusGeometry(0.1, 0.025, 4, 12).rotateX(Math.PI / 2), GOLD, 0, 1.74, 0.74); } return solid(L); }), 'jelly', true, big ? 1.9 : 1.5);
  }
  protected pose(run: number) { const p = Math.sin(this.t * (run ? 5 : 2.6)); this.body.position.set(0, 0.22 + p * 0.1 + (this.big ? 0.12 : 0), this.lean < 0 ? -this.lean * 0.4 : -this.lean * 0.15); this.body.rotation.set(run * 0.3 - this.lean * 0.4, 0, Math.sin(this.t * 1.7) * 0.07); return 1 + p * 0.07 + Math.max(0, this.lean) * 0.12; }
}
export class Crab extends Sea {
  height = 1.35; radius = 0.9;
  constructor() {
    super(geo('crab', () => { const { L, P } = bits(), ball = new T.SphereGeometry(1, 14, 9), JD = '#2f8c78', JD2 = '#1d5c56', cone = (R: number, h: number) => new T.ConeGeometry(R, h, 5).translate(0, h / 2, 0);
      P(ball, JD, 0, 0.62, 0, 0, 0, 0, [0.82, 0.36, 0.62]); P(ball, PALE, 0, 0.52, 0.04, 0, 0, 0, [0.76, 0.24, 0.6]); for (let i = -2; i <= 2; i++) P(cone(0.09, 0.26), i % 2 ? GOLD : JD2, i * 0.27, 0.86 - Math.abs(i) * 0.07, -0.08, -0.25, 0, -i * 0.2); P(ball, GLOW, 0, 0.93, 0.2, 0, 0, 0, [0.15, 0.07, 0.12]);
      for (const s of [-1, 1]) { P(new T.CylinderGeometry(0.035, 0.05, 0.26, 5), JD2, s * 0.24, 0.92, 0.5, 0.35, 0, -s * 0.15); P(ball, EYE, s * 0.26, 1.06, 0.55, 0, 0, 0, [0.09, 0.09, 0.09]);
        for (let i = 0; i < 3; i++) { const z = 0.25 - i * 0.32; P(new T.CylinderGeometry(0.06, 0.09, 0.62, 5), JD2, s * 0.98, 0.66, z, 0, 0, s * 1.15); P(new T.ConeGeometry(0.075, 0.72, 5), JD, s * 1.32, 0.36, z, Math.PI, 0, -s * 0.3); }
        P(new T.CylinderGeometry(0.1, 0.12, 0.5, 6), JD2, s * 0.8, 0.62, 0.62, 1.1, 0, s * 0.6); P(ball, JD, s * 0.86, 0.72, 0.98, 0, 0, 0, [0.24, 0.22, 0.3]); for (const [o, R, h, c] of [[1, 0.17, 0.3, JD], [-1, 0.12, 0.22, CLAW]] as const) { const cw = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * (0.86 + o * 0.12), 0.74, 1.08), new T.Vector3(s * (0.86 + o * 0.12) + s * o * h * 0.7, 0.8, 1.32), new T.Vector3(s * (0.86 + o * 0.1) + s * o * h * 0.55, 0.82, 1.6), new T.Vector3(s * 0.86, 0.8, 1.76)]), 9, R, 7); taper(cw, 9, 7); P(cw, c); } P(new T.TorusGeometry(0.17, 0.045, 5, 12), GOLD, s * 0.83, 0.68, 0.76, 0.2); }
      return solid(L); }), 'crab', false, 2.6);
  }
  protected pose(run: number) { const p = Math.abs(Math.sin(this.t * (run ? 12 : 2.4))); this.body.position.set(Math.sin(this.t * 6) * 0.06 * run, p * (run ? 0.1 : 0.03) + Math.max(0, this.lean) * 0.12, this.lean < 0 ? 0.3 : -this.lean * 0.3); this.body.rotation.set(-Math.max(0, this.lean) * 0.3, 0, Math.sin(this.t * 12) * 0.07 * run); return 1 + (p - 0.5) * 0.05; }
}
/** ไข่มุกพลังในหอยมือเสือ มีลำแสงให้มองเห็นจากไกล */
export class Pearl implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 2.1; radius = 1.1; private mat: T.Material; private beam: T.Mesh; private body: T.Mesh; private heat = { value: 0.5 }; private time = { value: 0 }; private flash = 0; private t = Math.random() * 6; private born = 0; private dieT = 0;
  constructor() {
    this.mat = skin(this.heat, this.time, 'pearl'); const sh = (up: boolean) => { const g = new T.SphereGeometry(1, 28, 7, 0, 6.2832, 0, 1.45), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), w = 1 + Math.sin(a * 9) * 0.07 * (1 - p.getY(i)); p.setXYZ(i, p.getX(i) * w, p.getY(i) * 0.55, p.getZ(i) * w); } if (!up) g.rotateX(Math.PI); g.computeVertexNormals(); return g; };
    this.body = new T.Mesh(geo('pearl', () => { const { L, P } = bits(); P(sh(false), '#7a70b4', 0, 0.46, 0); P(sh(false), '#e9cfe0', 0, 0.54, 0, 0, 0, 0, [0.93, 0.9, 0.93]); P(new T.CylinderGeometry(0.7, 1.15, 0.3, 9), '#4f6a72', 0, 0.12, 0); P(sh(true), '#8d82c8', 0, 1.0, -0.8, -1.0); P(new T.SphereGeometry(0.9, 20, 5, 0, 6.2832, 0, 1.4), '#e9cfe0', 0, 0.95, -0.72, -1.0, 0, 0, [1, 0.4, 1]); P(new T.SphereGeometry(0.5, 20, 14), GLOW, 0, 0.86, 0.08); P(new T.TorusGeometry(0.6, 0.04, 5, 24).rotateX(Math.PI / 2), GOLD, 0, 0.62, 0.05); return solid(L); }), this.mat); this.body.castShadow = true;
    this.beam = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 9, 18, 1, true).translate(0, 5.4, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: this.time, a: { value: 1 } }, vertexShader: 'varying vec2 u; varying float f; void main(){ u = uv; vec3 n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); f = abs(dot(n, normalize(p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 u; varying float f; uniform float t, a; void main(){ gl_FragColor = vec4(vec3(.3, 1., .85) * f * f * pow(1. - u.y, 1.3) * (.5 + .12 * sin(t * 5. - u.y * 14.)) * a, 1.); }' })); this.beam.renderOrder = 5; this.group.add(this.body, this.beam);
  }
  act() {} hit() { this.flash = 0.7; } die() { this.dead = true; }
  update(dt: number) {
    this.t += dt; this.born += dt; this.time.value = this.t; this.heat.value = 0.3 + Math.sin(this.t * 5) * 0.25; this.group.position.copy(this.pos); this.body.rotation.y = this.t * 0.25; this.flash = Math.max(0, this.flash - dt * 4.5); let f = this.flash, k = Math.min(1, this.born * 2.5); k = 1 + (k - 1) ** 3 * (1 + 1.4 * k);
    if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 6); k = Math.max(0.001, 1 + this.dieT * 0.8 - (this.dieT / 0.35) ** 3); (this.beam.material as T.ShaderMaterial).uniforms.a.value = Math.max(0, 1 - this.dieT * 4); if (this.dieT > 0.38) this.gone = true; } this.body.scale.setScalar(Math.max(0.001, k)); setFlash(this.mat, f, '#dffff8');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); (this.beam.material as T.Material).dispose(); this.beam.geometry.dispose(); }
}
