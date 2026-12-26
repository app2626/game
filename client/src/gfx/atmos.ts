import * as T from 'three';
import { ARENA, LEAD, START_Z, pathX } from '../../../shared/world';
import { seeThrough, windy } from './valley';
import { GLSL_N3, fbm, mat4, noise, rng, sstep, type Quality } from './env';

const mid = (z: number) => pathX(Math.max(ARENA.z, Math.min(START_Z, z)));
export interface MistOpts { /** ความสูงพื้น */ y: (x: number, z: number) => number; /** สีและความหนาที่ตำแหน่ง z */ at: (z: number) => [T.ColorRepresentation, number]; wide?: number; lift?: number }
/** หมอกบางเรี่ยพื้น ไหลช้าๆ ตามทางเดิน จางลงใกล้กล้องจึงไม่บังตัวละครและวงเตือน */
export function groundMist(u: { t: T.IUniform }, q: Quality, o: MistOpts) {
  const X = 12, Z = q ? 120 : 70, z0 = 24 + LEAD, z1 = ARENA.z - 34, W = o.wide ?? 44, lift = o.lift ?? 0.22, p: number[] = [], c: number[] = [], e: number[] = [], ix: number[] = [], k = new T.Color();
  for (let i = 0; i <= Z; i++) for (let j = 0; j <= X; j++) { const z = z0 + ((z1 - z0) * i) / Z, s = (j / X) * 2 - 1, x = mid(z) + s * W / 2, [col, a] = o.at(z); p.push(x, Math.max(-1.6, o.y(x, z)) + lift + 0.25 * Math.abs(s), z); k.set(col).convertLinearToSRGB(); c.push(k.r, k.g, k.b); e.push(a * sstep(1, 0.72, Math.abs(s)) * sstep(0, 6, Math.min(i, Z - i))); if (i < Z && j < X) { const n = i * (X + 1) + j; ix.push(n, n + 1, n + X + 1, n + 1, n + X + 2, n + X + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('c', new T.Float32BufferAttribute(c, 3)); g.setAttribute('a', new T.Float32BufferAttribute(e, 1)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: u.t, day: { value: new T.Color('#fff') } }, vertexShader: 'attribute vec3 c; attribute float a; varying vec3 k, w; varying float v, d; void main(){ k = c; v = a; w = position; vec4 q = modelViewMatrix * vec4(position, 1.); d = -q.z; gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 k, w; varying float v, d; uniform float t; uniform vec3 day; ${GLSL_N3}
    void main(){ vec2 p = w.xz * .13 + vec2(t * .035, t * .02); float n = n3(vec3(p, t * .05)) * .62 + n3(vec3(p * 2.7 + 9., t * .08)) * .38; float a = v * smoothstep(.36, .78, n) * smoothstep(5., 13., d) * smoothstep(105., 60., d); if (a < .004) discard; gl_FragColor = vec4(k * day * (.94 + .12 * n), a); }` }));
  m.renderOrder = 1; m.frustumCulled = false; return m;
}
/** ลายกอดอกไม้ช่อแน่น โคนเขียว ปลายสี */
export function tuftTex(tip: string, base: string, stem: string, seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, r = rng(seed), a = new T.Color(tip), b = new T.Color(base), k = new T.Color();
  x.lineCap = 'round'; for (let i = 0; i < 15; i++) { const s = 12 + r() * 104, l = 30 + r() * 26; x.strokeStyle = stem; x.lineWidth = 3 + r() * 2; x.beginPath(); x.moveTo(40 + s * 0.38, 128); x.quadraticCurveTo(s, 118 - l * 0.4, s + (r() - 0.5) * 12, 122 - l); x.stroke(); }
  // ช่อกลมหลายขนาดเรียงเป็นพุ่มโค้ง กลางสูง ริมเตี้ย ขอบจึงไม่เป็นเหลี่ยม
  for (let i = 0; i < 11; i++) { const e = i / 10 * 2 - 1, s = 64 + e * 47 + (r() - 0.5) * 6, R = 12.5 - Math.abs(e) * 4 + r() * 3, y0 = 22 + e * e * 44 + r() * 16; for (let n = 0; n < 46; n++) { const an = r() * 6.28, d = Math.sqrt(r()), px = s + Math.cos(an) * d * R, py = y0 + Math.sin(an) * d * R * 1.25; k.copy(b).lerp(a, Math.min(1, 0.95 - (py - y0) / R * 0.5)).multiplyScalar(0.86 + r() * 0.2); x.fillStyle = `#${k.getHexString()}`; x.beginPath(); x.ellipse(px, py, 3.1, 2.1, r() * 3, 0, 7); x.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
export interface DriftOpts { n: number; tex?: T.Texture; y: (x: number, z: number) => number; edge: (x: number, z: number) => number; /** ยอมให้ขึ้นที่นี่ไหม 0–1 */ where: (x: number, z: number) => number; far?: number; tints?: string[]; size?: number; seed?: number; low?: number }
/** ทุ่งดอกไม้เป็นแถบแน่น ขึ้นชิดทางเดินแต่ไม่ล้ำเข้ามาบังพื้นที่ต่อสู้ */
export function driftSpots(o: DriftOpts) {
  const r = rng(o.seed ?? 91), ms: T.Matrix4[] = [], cs: T.Color[] = [], tints = (o.tints ?? ['#ffffff', '#fff0f7', '#ffe3f0']).map((c) => new T.Color(c)), far = o.far ?? 13;
  for (let i = 0; i < o.n * 9 && ms.length < o.n; i++) { const z = 14 + LEAD - r() * (142 + LEAD), arena = Math.abs(z - ARENA.z) < 26, x = mid(z) + (r() * 2 - 1) * (arena ? 36 : 6 + far), d = o.edge(x, z); if (d < 0.25 || d > far || r() > o.where(x, z)) continue; const f = fbm(x * 0.12 + 31, z * 0.12 + 12); if (f < 0.43 + 0.012 * d) continue; const y = o.y(x, z); if (y < (o.low ?? -1.2)) continue; const s = (o.size ?? 1) * (0.62 + r() * 0.55); ms.push(mat4(x, y - 0.05, z, 0, r() * 6.28, 0, s, s * (0.85 + r() * 0.4), s)); cs.push(tints[(noise(x * 0.4, z * 0.4) * tints.length) | 0] ?? tints[0]); }
  return { ms, cs };
}
/** ดอกหนึ่งกอ: แผ่นไขว้สองแผ่น แสงเสมอกันทั้งกอจึงไม่เห็นเป็นกระดาษ */
export function tuftGeo() { const p: number[] = [], v: number[] = [], n: number[] = [], ix: number[] = []; for (let i = 0; i < 2; i++) { const a = i * 1.57, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, k = p.length / 3; p.push(-x, 0, -z, x, 0, z, x, 0.92, z, -x, 0.92, -z); v.push(0, 0, 1, 0, 1, 1, 0, 1); for (let j = 0; j < 4; j++) n.push(0, 1, 0.2); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(v, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; }
/** สายน้ำตกบางๆ ไหลลงตามโขดหิน */
export function fallsMat(u: { t: T.IUniform }, a = '#eafffb', b = '#7fd8d0') { return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: u.t, a: { value: new T.Color(a).convertLinearToSRGB() }, b: { value: new T.Color(b).convertLinearToSRGB() } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float t; uniform vec3 a, b; ${GLSL_N3} void main(){ float s = n3(vec3(u.x * 14., u.y * 3. + t * 2.2, 1.)) * .6 + n3(vec3(u.x * 34., u.y * 7. + t * 3.4, 4.)) * .4; float e = smoothstep(0., .22, u.x) * smoothstep(1., .78, u.x) * smoothstep(1., .9, u.y); gl_FragColor = vec4(mix(b, a, smoothstep(.35, .7, s)), e * (.42 + .5 * s) * smoothstep(0., .12, u.y)); }` }); }
/** ช่อดอกเล็กละเอียดสำหรับพุ่มไม้ดอก เห็นเป็นกลีบ ไม่ใช่ใบ */
export function blossomTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, r = rng(23);
  for (let i = 0; i < 190; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.62) * 112, s = 6.5 + r() * 6.5, l = 188 + r() * 67; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * 6.28); x.scale(1, 0.55 + r() * 0.45); x.fillStyle = `rgb(${l},${l},${l})`; for (let k = 0; k < 5; k++) { x.rotate(1.2566); x.beginPath(); x.ellipse(0, -s * 0.62, s * 0.46, s * 0.66, 0, 0, 7); x.fill(); } x.fillStyle = `rgb(${l},${l * 0.86},${l * 0.8})`; x.beginPath(); x.arc(0, 0, s * 0.26, 0, 7); x.fill(); x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** แผ่นดอกไม้มองจากด้านไหนก็รับแสงเท่ากัน ไม่งั้นด้านหลังแผ่นจะมืด */
export function evenLit<M extends T.Material>(m: M) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  m.customProgramCacheKey = () => key() + '|even'; return m;
}
/** ทุ่งดอกไม้พร้อมวัสดุ คืนชิ้นที่เพิ่มเข้าฉากได้เลย ต้องเพิ่มก่อนเรียก horizon */
export function meadow(o: Omit<DriftOpts, 'tex'> & { tip: string; base: string; stem: string; glow: string; u: { t: T.IUniform }; focus: { value: number }; /** สีปลายตามตำแหน่ง */ tint?: (z: number, i: number) => T.ColorRepresentation }) {
  const map = tuftTex(o.tip, o.base, o.stem), { ms, cs } = driftSpots({ ...o, tex: map }), m = new T.InstancedMesh(tuftGeo(), evenLit(seeThrough(windy(new T.MeshLambertMaterial({ map, alphaTest: 0.4, side: T.DoubleSide, emissive: o.glow, emissiveMap: map }), 0.1, 'tuft', o.u), o.focus)), Math.max(1, ms.length));
  m.count = ms.length; ms.forEach((k, i) => { m.setMatrixAt(i, k); m.setColorAt(i, o.tint ? cs[i].set(o.tint(k.elements[14], i)) : cs[i]); }); return m;
}
