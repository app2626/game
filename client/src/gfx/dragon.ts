import * as T from 'three';
import { geo, sculpt, type Actor } from './beasts';
import { GLSL_N3, mat4, merge, puff, rng, softDot, sstep } from './env';
import { setFlash, toon } from './toon';

type V3 = [number, number, number];
/** ลำตัวยาว 15 หน่วย ร้อยด้วยกระดูก 30 ท่อน วางตัวตามเส้นโค้งที่เปลี่ยนไปตามท่า */
const LEN = 15, BONES = 30, KNOTS = 14, HEAD = 1.35, SIZE = 1.15;
const girth = (s: number) => (0.44 + 0.3 * sstep(0.02, 0.3, s)) * (1 - 0.93 * Math.pow(sstep(0.45, 1, s), 1.1)) + 0.03;
const TEAL = new T.Color('#1c8f93'), DEEP = new T.Color('#0d4a68'), CREAM = new T.Color('#f3e3b4'), SAND = new T.Color('#d9b873'), GOLD = new T.Color('#f0b93a'), PALE = new T.Color('#fff0b8');

/** ลำตัว ครีบหลัง แผงคอ และพู่หาง รวมเป็นผิวเดียว วาดครั้งเดียว */
function bodyGeo(detail: number) {
  const pos: number[] = [], col: number[] = [], ix: number[] = [], c = new T.Color(), R = detail ? 132 : 78, N = detail ? 16 : 10, rnd = rng(12);
  for (let i = 0; i <= R; i++) for (let j = 0; j < N; j++) {
    const s = i / R, a = (j / N) * 6.2832, r = girth(s), up = Math.cos(a); pos.push(Math.sin(a) * r * 0.92, up * r, -s * LEN);
    c.copy(TEAL).lerp(DEEP, sstep(0.1, 0.95, up)); if (up < -0.35) c.lerp(i % 4 < 2 ? CREAM : SAND, sstep(-0.35, -0.6, up)); col.push(c.r, c.g, c.b);
    if (i < R) { const k = i * N + j, m = i * N + ((j + 1) % N); ix.push(k, m, k + N, m, m + N, k + N); }
  }
  /** ใบมีดโค้งไปด้านหลัง: โคนที่ตำแหน่ง s มุม a รอบลำตัว */
  const blade = (s: number, a: number, len: number, w: number, lean: number, c0: T.Color, c1: T.Color) => {
    const r = girth(s) * 0.86, ox = Math.sin(a), oy = Math.cos(a), k = pos.length / 3, tx = oy, ty = -ox;
    for (let l = 0; l < 3; l++) { const u = l / 2, h = r + len * (1 - lean * 0.75) * u, z = -s * LEN - len * lean * u * u - w * 0.4 * u, ww = w * (l === 1 ? 1.05 : l ? 0 : 0.8); c.copy(c0).lerp(c1, u); for (const [q, e] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { pos.push(ox * h + tx * q * ww * 0.45, oy * h + ty * q * ww * 0.45, z + e * ww); col.push(c.r, c.g, c.b); } }
    for (let l = 0; l < 2; l++) for (let q = 0; q < 4; q++) { const a = k + l * 4 + q, b = k + l * 4 + ((q + 1) % 4); ix.push(a, a + 4, b, b, a + 4, b + 4); }
  };
  for (let i = 0; i < 44; i++) { const s = 0.09 + i * 0.0195; blade(s, 0, 0.3 + 0.36 * Math.sin(Math.min(1, s * 1.4) * 3.1), 0.17, 0.62, GOLD, PALE); }
  for (let i = 0; i < (detail ? 74 : 40); i++) { const s = 0.004 + rnd() * 0.075, a = (rnd() - 0.5) * 4.3; blade(s, a, 0.65 + rnd() * 0.75, 0.13 + rnd() * 0.06, 0.8 + rnd() * 0.12, GOLD, PALE); }
  for (let i = 0; i < 16; i++) { const a = i * 2.4; blade(0.955 + rnd() * 0.035, a, 0.75 + rnd() * 0.6, 0.12, 0.8, GOLD, PALE); }
  const n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const f = Math.min(BONES - 1.001, Math.max(0, (-pos[i * 3 + 2] / LEN) * (BONES - 1))), b = Math.floor(f); si[i * 4] = b; si[i * 4 + 1] = b + 1; sw[i * 4] = 1 - (f - b); sw[i * 4 + 1] = f - b; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const tint = (g: T.BufferGeometry, belly: number) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), c = new T.Color(); for (let i = 0; i < p.count; i++) { c.copy(TEAL).lerp(DEEP, sstep(0.05, 0.4, p.getY(i))).lerp(CREAM, sstep(belly + 0.08, belly - 0.06, p.getY(i)) * sstep(0.5, -0.2, n.getY(i))); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const skull = (d: number) => tint(sculpt([
  { a: [0, 0.02, -0.1], b: [0, 0.05, 0.28], ra: 0.34, rb: 0.31, bone: 0 }, { a: [0, -0.02, 0.4], b: [0, -0.05, 1.02], ra: 0.23, rb: 0.17, bone: 0 }, { a: [-0.09, 0.03, 1.08], b: [0.09, 0.03, 1.08], ra: 0.1, rb: 0.1, bone: 0 },
  ...[-1, 1].flatMap((s) => [{ a: [s * 0.21, 0.27, 0.12] as V3, b: [s * 0.13, 0.17, 0.62] as V3, ra: 0.11, rb: 0.06, bone: 0 }, { a: [s * 0.24, -0.08, 0.05] as V3, b: [s * 0.17, -0.1, 0.5] as V3, ra: 0.17, rb: 0.08, bone: 0 }, { a: [s * 0.13, -0.12, 0.5] as V3, b: [s * 0.13, -0.13, 1.05] as V3, ra: 0.07, rb: 0.06, bone: 0 }]),
], d ? 0.034 : 0.05, 0.08, 0.02), -0.12);
const jawG = (d: number) => tint(sculpt([{ a: [0, 0, 0], b: [0, -0.02, 0.86], ra: 0.15, rb: 0.1, bone: 0 }, { a: [-0.15, 0.02, 0], b: [-0.08, 0, 0.8], ra: 0.09, rb: 0.06, bone: 0 }, { a: [0.15, 0.02, 0], b: [0.08, 0, 0.8], ra: 0.09, rb: 0.06, bone: 0 }], d ? 0.034 : 0.05, 0.06, 0), 0.02);
const tube = (p: V3[], r: number, n = 12) => { const g = new T.TubeGeometry(new T.CatmullRomCurve3(p.map((q) => new T.Vector3(...q))), n, r, 6), a = g.attributes.position; for (let i = 0; i <= n; i++) { const k = 1 - 0.78 * (i / n), c = new T.Vector3(); for (let j = 0; j < 7; j++) c.add(V.fromBufferAttribute(a, i * 7 + j)); c.divideScalar(7); for (let j = 0; j < 7; j++) { V.fromBufferAttribute(a, i * 7 + j).sub(c).multiplyScalar(k).add(c); a.setXYZ(i * 7 + j, V.x, V.y, V.z); } } g.computeVertexNormals(); return g; };
const V = new T.Vector3(), W = new T.Vector3(), U = new T.Vector3(), S = new T.Vector3(), M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion();
const cone = (r: number, h: number) => new T.ConeGeometry(r, h, 6).translate(0, h / 2, 0);

export class Dragon implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 4.4; radius = 2.4; phase = 0;
  private root = new T.Group(); private bones: T.Bone[] = []; private head = new T.Group(); private jaw = new T.Group(); private mats: T.Material[] = []; private shade: T.Mesh; private heat = { value: 0 }; private wave = { value: 0 };
  private knots: Float32Array = new Float32Array(KNOTS * 3); private ready = false; private puffs: { m: T.Mesh; buf: T.InstancedBufferAttribute }; private legs: T.Object3D[] = [];
  private t = Math.random() * 9; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0; private spin = 0; private came = false;
  private x = { fly: 0, rise: 0, low: 0, lift: 0, pitch: 0, jaw: 0.1 };
  constructor(detail: number) {
    const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; p.add(o); return o; };
    const hide = toon({ color: '#fff', vertexColors: true, rim: '#d6fff4', rimGain: 0.42, rimPower: 2.8, uniforms: { uHeat: this.heat }, name: 'dragon',
      paint: 'float k = smoothstep(.62, .3, diffuseColor.r); vec2 g = vec2(atan(p.x, p.y) * 3.82, p.z * 3.4); g.x += step(1., mod(g.y, 2.)) * .5; vec2 f = vec2(fract(g.x) - .5, fract(g.y)); float d = length(vec2(f.x * 1.1, f.y - .15)); diffuseColor.rgb *= mix(1., .62 + .62 * smoothstep(.72, .1, d), k); diffuseColor.rgb += vec3(.30, .26, .10) * smoothstep(.06, .0, abs(d - .58)) * k;',
      lit: 'float a = abs(n3(p * vec3(3.2, 3.2, 1.6)) - .5); float cr = smoothstep(.03, 0., a); glow = vec3(.55, .92, 1.) * cr * uHeat * 1.6 + vec3(.2, .5, .5) * uHeat * .16;' });
    const ob = hide.onBeforeCompile; hide.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${GLSL_N3}\nvarying vec3 vRest;`); };
    const gold = toon({ color: '#eab43c', rim: '#fff6cf', rimGain: 0.6, glow: '#3a2404' }), bone = toon({ color: '#fff6e0', rimGain: 0.3 }), eye = new T.MeshBasicMaterial({ color: '#fff2a0' }); this.mats.push(hide, gold, bone);
    this.group.add(this.root); for (let i = 0; i < BONES; i++) { const b = new T.Bone(); b.position.z = (-i / (BONES - 1)) * LEN; this.bones.push(b); this.root.add(b); } this.root.updateMatrixWorld(true);
    const sk = new T.SkinnedMesh(geo(`dragon${detail}`, () => bodyGeo(detail)), hide); sk.frustumCulled = false; sk.castShadow = true; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(this.bones));
    // ---- หัว: เขากวางทอง หนวดยาว ----
    const H = this.head; H.scale.setScalar(HEAD); this.root.add(H); add(geo(`dskull${detail}`, () => skull(detail)), hide, H); this.jaw.position.set(0, -0.2, 0.16); H.add(this.jaw); add(geo(`djaw${detail}`, () => jawG(detail)), hide, this.jaw); const two = [-1, 1];
    add(geo('dhorn', () => merge([...two.flatMap((s) => [{ g: tube([[s * 0.17, 0.3, 0.02], [s * 0.26, 0.62, -0.22], [s * 0.42, 0.86, -0.62], [s * 0.4, 1.2, -1.02]], 0.075, 14) }, { g: tube([[s * 0.33, 0.74, -0.42], [s * 0.52, 0.98, -0.42], [s * 0.56, 1.22, -0.3]], 0.05, 8) }, { g: tube([[s * 0.42, 0.95, -0.72], [s * 0.62, 1.1, -0.9], [s * 0.7, 1.32, -0.92]], 0.042, 8) }, { g: cone(0.1, 0.5).scale(1, 1, 0.45), m: mat4(s * 0.3, 0.12, -0.08, -1.1, 0, -s * 0.95) }]),
      ...two.flatMap((s) => Array.from({ length: 5 }, (_, i) => ({ g: cone(0.07, 0.42 + i * 0.06).scale(1, 1, 0.5), m: mat4(s * 0.26, -0.1 - i * 0.035, 0.12 - i * 0.07, -1.75, 0, -s * (0.75 - i * 0.12)) }))), { g: new T.SphereGeometry(0.06, 8, 6), m: mat4(0, 0.36, 0.36) }])), gold, H);
    add(geo('dbeard', () => merge(Array.from({ length: 7 }, (_, i) => ({ g: cone(0.06, 0.4 + (i % 3) * 0.12).scale(1, 1, 0.5), m: mat4((i - 3) * 0.045, -0.08, 0.72 - Math.abs(i - 3) * 0.05, Math.PI + 0.55, 0, (i - 3) * 0.09) })))), gold, this.jaw);
    add(geo('dteeth', () => merge(two.flatMap((s) => [{ g: cone(0.034, 0.2), m: mat4(s * 0.13, -0.14, 1.02, Math.PI) }, ...[0, 1, 2, 3].map((i) => ({ g: cone(0.02, 0.09), m: mat4(s * 0.135, -0.15, 0.86 - i * 0.12, Math.PI) }))]))), bone, H);
    add(geo('dteeth2', () => merge(two.flatMap((s) => [{ g: cone(0.028, 0.15), m: mat4(s * 0.08, 0.04, 0.78) }, ...[0, 1, 2].map((i) => ({ g: cone(0.016, 0.07), m: mat4(s * 0.1, 0.04, 0.62 - i * 0.12) }))]))), bone, this.jaw);
    add(geo('deye', () => merge(two.map((s) => ({ g: new T.SphereGeometry(0.062, 10, 8).scale(0.6, 0.62, 1.35), m: mat4(s * 0.205, 0.15, 0.42, 0.18, s * 0.22, 0) })))), eye, H);
    const wh = new T.MeshBasicMaterial({ color: '#ffe08a' }), wv = this.wave; wh.onBeforeCompile = (s) => { s.uniforms.uT = wv; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k = clamp((1.05 - position.z) * .5, 0., 1.4); transformed.y += sin(uT * 2.4 - k * 4.) * .16 * k; transformed.x += sin(uT * 1.7 - k * 3.) * .14 * k; }'); }; wh.customProgramCacheKey = () => 'dwhisk';
    add(geo('dwhisk', () => merge(two.map((s) => ({ g: tube([[s * 0.15, 0, 1.1], [s * 0.42, 0.12, 1.02], [s * 0.72, 0.02, 0.4], [s * 0.86, -0.2, -0.5], [s * 0.8, -0.3, -1.4]], 0.032, 26) })))), wh, H).castShadow = false;
    // ---- ขาสี่ข้าง ----
    const leg = (s: number, z: number) => [{ g: new T.CapsuleGeometry(0.2, 0.5, 4, 8), c: TEAL, m: mat4(s * 0.6, -0.3, z, 0.5, 0, s * 0.75) }, { g: new T.CapsuleGeometry(0.13, 0.55, 4, 8), c: DEEP, m: mat4(s * 0.86, -0.78, z + 0.12, -0.75, 0, s * 0.1) }, { g: new T.SphereGeometry(0.17, 8, 6).scale(1, 0.6, 1.25), c: TEAL, m: mat4(s * 0.86, -1.02, z + 0.42) }, ...[-1, 0, 1].map((k) => ({ g: cone(0.05, 0.3), c: PALE, m: mat4(s * 0.86 + k * 0.11, -1.02, z + 0.55, 1.85, k * 0.25) })), ...[0, 1, 2].map((k) => ({ g: cone(0.09, 0.55).scale(1, 1, 0.5), c: GOLD, m: mat4(s * 0.86, -0.55 - k * 0.12, z - 0.1, -1.9 - k * 0.2, 0, s * 0.25) }))];
    const lm = toon({ color: '#fff', vertexColors: true, rim: '#d6fff4', rimGain: 0.4 }); this.mats.push(lm); for (const b of [8, 17]) { const o = add(geo(`dleg${b}`, () => merge([-1, 1].flatMap((s) => leg(s, 0)))), lm, this.bones[b]); if (b === 17) o.scale.setScalar(0.88); this.legs.push(o); }
    // ---- เมฆที่ลอยไปกับตัว ----
    const n = detail ? 13 : 8, ig = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 0.55); ig.index = pl.index; ig.attributes.position = pl.attributes.position; ig.attributes.uv = pl.attributes.uv; const buf = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); ig.setAttribute('o', buf); ig.instanceCount = n;
    const pm = new T.Mesh(ig, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: puff() } }, vertexShader: 'attribute vec4 o; varying vec2 u; void main(){ u = uv; vec4 v = viewMatrix * vec4(o.xyz, 1.); v.xy += position.xy * o.w; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform sampler2D m; varying vec2 u; void main(){ float a = texture2D(m, u).a; gl_FragColor = vec4(mix(vec3(.72,.84,.95), vec3(1.), u.y), a * .62); }' })); pm.frustumCulled = false; pm.renderOrder = 5; this.group.add(pm); this.puffs = { m: pm, buf };
    this.shade = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#13202a', transparent: true, opacity: 0.4, depthWrite: false })); this.shade.position.y = 0.03; this.root.add(this.shade);
  }
  /** ตำแหน่งปาก ใช้พ่นลม */
  mouth(o: T.Vector3) { return this.head.localToWorld(o.set(0, -0.1, 1.15)); }
  act(move: string, dur: number) { this.move = move; this.mt = 0; this.dur = dur; if (move === 'roar' && !this.came) { this.came = true; this.x.lift = 15; this.x.rise = 1; } }
  hit() { this.flash = 0.3; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  /** จุดที่ i ของเส้นลำตัวในท่าผสมปัจจุบัน หัวอยู่จุดแรก หันไปทาง +z */
  private knot(i: number, o: T.Vector3) {
    const { x, t } = this, u = i / (KNOTS - 1), a = 1 - x.rise, sway = Math.sin(t * 1.5 - u * 6) * 0.16;
    // ขดตัวลอยเหนือพื้น คอชูขึ้น
    if (u < 0.32) { const k = u / 0.32; o.set(Math.sin(k * 3.1) * 0.55 + sway, 2.75 + Math.sin(k * 2.2) * 0.6 - k * k * 1.95, 2.5 - k * 3.3); } else { const k = (u - 0.32) / 0.68, an = 3.35 + k * 6.1, r = 1.95 + k * 0.55; o.set(Math.sin(an) * r, 1.05 + Math.sin(k * 5 + t) * 0.2 + k * k * 1.3, Math.cos(an) * r - k * k * 1.6); }
    if (x.fly > 0.001) { V.set(Math.sin(t * 5 - u * 8) * 1.05 * (0.25 + u), 2.7 + Math.cos(t * 4 - u * 7) * 0.5 * u, 3.2 - u * 14); o.lerp(V, x.fly); }
    if (x.rise > 0.001) { const an = u * 9.5 - t * 1.6, r = 0.5 + u * 1.7; V.set(Math.sin(an) * r * u ** 0.4, 4.5 - u * 3.9, u < 0.12 ? 1.7 - u * 9 : Math.cos(an) * r * 0.9 + 0.2); o.lerp(V, x.rise * (1 - x.fly * 0.8)); }
    if (x.low > 0.001) { V.set(Math.sin(u * 7) * 1.1, 1.75 - Math.sin(u * 3.1) * 0.45, 5.6 - u * 13); o.lerp(V, x.low); }
    o.y += x.lift + sway * 0.6 * a; return o;
  }
  update(dt: number) {
    const { x } = this; this.t += dt; this.wave.value = this.t; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur, wind = u < 1; let g = { fly: Math.min(0.55, this.speed * 0.1), rise: 0, low: 0, lift: 0, pitch: 0.12, jaw: 0.12 }, heat = 0, k = 4.5; this.spin = 0;
    if (this.move && post < 0.6) {
      heat = wind ? u * u : Math.max(0, 1 - post * 2);
      switch (this.move) {
        case 'lash': g = { ...g, low: 1, fly: 0, pitch: 0.05, jaw: wind ? 0.35 : 0.8 }; if (!wind) this.spin = 6.2832 * (1 - (1 - Math.min(1, post / 0.5)) ** 3); k = 7; break;
        case 'bolts': g = { ...g, rise: 0.45, pitch: -0.75, jaw: 0.95 }; heat = 1; break;
        case 'dive': g = wind && u < 0.72 ? { ...g, fly: 1, lift: 9, pitch: 0 } : { ...g, fly: 1, lift: post < 0.3 ? -0.9 : 0, pitch: 0.1, jaw: 0.9 }; k = wind && u < 0.72 ? 5 : 11; break;
        case 'gale': g = { ...g, rise: 0.8, pitch: wind ? -0.35 : 0.75, jaw: wind ? 0.3 : 1 }; k = 6; break;
        case 'storm': g = { ...g, rise: 1, lift: 0.3, pitch: -0.35, jaw: 0.9 }; heat = 1; break;
        case 'roar': g = { ...g, rise: u < 0.5 ? 0.9 : 0, pitch: -0.2 + Math.sin(this.t * 40) * 0.04, jaw: 1 }; heat = 1; k = 3.6; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { fly: 0, rise: 1, low: 0, lift: this.dieT * 3.5, pitch: -0.9, jaw: 1 }; heat = 1; k = 3; }
    const s = this.ready ? 1 - Math.exp(-k * dt) : 1; for (const i of Object.keys(x) as (keyof typeof x)[]) if (this.ready || i !== 'lift') x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + this.phase * 0.28 - this.heat.value) * Math.min(1, dt * 8);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw + this.spin; this.pose(dt); this.ready = true;
    this.shade.scale.setScalar(1 / (1 + Math.max(0, x.lift) * 0.12)); (this.shade.material as T.MeshBasicMaterial).opacity = 0.4 / (1 + Math.max(0, x.lift) * 0.25);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5); let fl = this.flash, sc = 1; if (this.dead) { const f = Math.max(0, this.dieT - 1.5) / 0.9; fl = Math.min(1, f * 1.4); sc = Math.max(0.001, 1 - f * f); if (f >= 1) this.gone = true; } this.root.scale.setScalar(sc * SIZE); for (const m of this.mats) setFlash(m, fl, this.dead ? '#fff4c2' : '#ffffff');
    this.group.updateMatrixWorld(true); const { buf } = this.puffs; for (let i = 0; i < buf.count; i++) { const b = this.bones[Math.min(BONES - 1, 2 + Math.floor((i / buf.count) * (BONES - 4)))]; V.set(Math.sin(i * 2.4 + this.t * 0.5) * 0.5, -0.45 + Math.sin(this.t + i) * 0.1, 0).applyMatrix4(b.matrixWorld); buf.setXYZW(i, V.x, V.y, V.z, (1.7 + (i % 3) * 0.6) * sc); } buf.needsUpdate = true;
  }
  /** วางกระดูกให้ห่างเท่ากันบนเส้นลำตัว แล้วหันตามแนวเส้น */
  private pose(dt: number) {
    const P = this.knots, soft = this.ready ? 1 - Math.exp(-13 * dt) : 1; for (let i = 0; i < KNOTS; i++) { this.knot(i, W); P[i * 3] += (W.x - P[i * 3]) * soft; P[i * 3 + 1] += (W.y - P[i * 3 + 1]) * soft; P[i * 3 + 2] += (W.z - P[i * 3 + 2]) * soft; }
    const F = 72, at = (f: number, o: T.Vector3) => { const q = Math.min(KNOTS - 1.0001, Math.max(0, f)), i = Math.floor(q), t = q - i, get = (j: number, a: number) => P[Math.min(KNOTS - 1, Math.max(0, j)) * 3 + a], c = (a: number) => { const p0 = get(i - 1, a), p1 = get(i, a), p2 = get(i + 1, a), p3 = get(i + 2, a); return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); }; return o.set(c(0), c(1), c(2)); };
    at(0, V); const cum = LUT; cum[0] = 0; for (let i = 1; i <= F; i++) { at((i / F) * (KNOTS - 1), W); cum[i] = cum[i - 1] + W.distanceTo(V); V.copy(W); }
    const step = Math.min(LEN, cum[F]) / (BONES - 1); U.set(0, 1, 0); let j = 0;
    const along = (d: number, o: T.Vector3) => { while (j < F - 1 && cum[j + 1] < d) j++; return at(((j + (d - cum[j]) / Math.max(1e-5, cum[j + 1] - cum[j])) / F) * (KNOTS - 1), o); };
    for (let i = 0; i < BONES; i++) along(i * step, this.bones[i].position);
    for (let i = 0; i < BONES; i++) { const b = this.bones[i], f = this.bones[Math.max(0, i - 1)].position, n = this.bones[Math.min(BONES - 1, i + 1)].position; V.subVectors(f, n).normalize(); U.y += 0.22; U.addScaledVector(V, -U.dot(V)).normalize(); W.crossVectors(U, V); M.makeBasis(W, U, V); b.quaternion.setFromRotationMatrix(M); }
    const h = this.head, b0 = this.bones[0]; Q.setFromEuler(E.set(this.x.pitch, Math.sin(this.t * 0.8) * 0.12, Math.sin(this.t * 0.6) * 0.05)); h.quaternion.copy(Q).slerp(b0.quaternion, 0.25); h.position.copy(b0.position).add(S.set(0, 0.06, 0.12)); this.jaw.rotation.x = this.x.jaw * 0.62; this.legs.forEach((l, i) => { l.rotation.x = 0.25 + Math.sin(this.t * 2.2 + i * 2) * 0.18 + this.x.fly * 0.7; });
  }
  dispose() { this.group.removeFromParent(); this.mats.forEach((m) => m.dispose()); (this.puffs.m.material as T.Material).dispose(); }
}
const LUT = new Float32Array(73);
