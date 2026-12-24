import * as T from 'three';
import { ARENA, START_Z, WAVES, clampWalk, pathHalf, pathX } from '../../../shared/world';
import { wind } from './cloth';
import { bakeSky, disposeAll, fbm, mat4, merge, noise, puff, rng, rockGeo, sstep, type Quality, type Stage } from './env';

/** ระยะห่างจากขอบทางเดิน (ลบ = อยู่ข้างใน) */
export function edge(x: number, z: number) {
  const a = Math.hypot(x - ARENA.x, z - ARENA.z) - ARENA.r, cz = Math.min(START_Z, Math.max(ARENA.z + 10, z));
  const b = Math.hypot(Math.max(0, Math.abs(x - pathX(cz)) - pathHalf(cz)), z - cz), inn = z <= START_Z && z >= ARENA.z + 10 ? Math.abs(x - pathX(z)) - pathHalf(z) : 1;
  return Math.min(a, inn < 0 ? inn : b);
}
const open = (z: number) => sstep(-4, -16, z) * sstep(-56, -44, z) + sstep(-84, -92, z);
export function ground(x: number, z: number) {
  const d = edge(x, z); if (d <= 0.4) return 0;
  const side = x > pathX(Math.max(ARENA.z, Math.min(START_Z, z))) ? 1 : -1, n = fbm(x * 0.09 + 40, z * 0.09 + 80), o = side > 0 ? open(z) : 0;
  const bank = sstep(0.4, 5, d) * (0.7 + n * 1.1), cliff = sstep(4.5 + n * 3, 9 + n * 3, d) * (4 + 9 * fbm(x * 0.05 + 9, z * 0.05 + 30)) + sstep(12, 30, d) * 7 * n;
  const drop = -sstep(3.4 + n * 2.4, 6.2 + n * 2.4, d) * 15 - sstep(6, 30, d) * 8;
  return bank * (1 - o * 0.6) + cliff * (1 - o) + drop * o;
}
const dummy = new T.Object3D(), col = new T.Color();

function windy(m: T.Material, amp: number, key: string, u: { t: T.IUniform }, extra = '') {
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = u.t;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.); float wv = sin(uT * 1.6 + ip.x * .35 + ip.z * .5) * .6 + sin(uT * 3.7 + ip.x * 1.3 + position.y * 2.) * .25 + .35; transformed.x += wv * ${amp.toFixed(3)} * position.y; transformed.z += wv * ${(amp * 0.5).toFixed(3)} * position.y;\n#endif`);
    if (extra) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', extra + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'w' + key; return m;
}
function leafTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, r = rng(11);
  for (let i = 0; i < 58; i++) {
    const a = r() * 6.28, d = Math.pow(r(), 0.6) * 96, s = 15 + r() * 15; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * 6.28); const l = 150 + r() * 105; x.fillStyle = `rgb(${l},${l},${l})`;
    x.beginPath(); for (let k = 0; k <= 10; k++) { const an = -Math.PI * 0.9 + (k / 10) * Math.PI * 1.8, rr = k % 2 ? s * 0.42 : s * (1.05 - Math.abs(k - 5) * 0.07); x.lineTo(Math.sin(an) * rr, -Math.cos(an) * rr); } x.closePath(); x.fill(); x.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** ต้นเมเปิลหนึ่งต้น: ลำต้นกิ่งคด กับพุ่มใบที่รับแสงเป็นก้อนกลม */
function maple(seed: number, dense: number) {
  const r = rng(seed), parts: { g: T.BufferGeometry; c: string }[] = [], tips: [T.Vector3, number][] = [];
  const top = new T.Vector3((r() - 0.5) * 1.4, 3.1 + r() * 0.7, (r() - 0.5) * 1.2), limb = (a: T.Vector3, b: T.Vector3, r0: number, r1: number, bend: number) => {
    const mid = a.clone().lerp(b, 0.5).add(new T.Vector3((r() - 0.5) * bend, r() * bend * 0.3, (r() - 0.5) * bend)), g = new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 5, 1, 6), p = g.attributes.position, cv = new T.QuadraticBezierCurve3(a, mid, b);
    for (let i = 0; i <= 5; i++) { const c = cv.getPoint(i / 5), rr = r0 + (r1 - r0) * (i / 5); for (let k = 0; k <= 6; k++) { const q = i * 7 + k; p.setXYZ(q, c.x + (p.getX(q) - c.x) * rr, c.y + (p.getY(q) - c.y) * rr, c.z + (p.getZ(q) - c.z) * rr); } } parts.push({ g, c: '#4a332d' });
  };
  limb(new T.Vector3(0, -0.6, 0), top, 0.36, 0.19, 0.9);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + r(), l = 1.5 + r() * 1.2, e = top.clone().add(new T.Vector3(Math.cos(a) * l, 0.35 + r() * 1.3, Math.sin(a) * l)); limb(top.clone().multiplyScalar(0.72 + r() * 0.26), e, 0.13, 0.04, 0.6); tips.push([e, 1.15 + r() * 0.45]); }
  tips.push([top.clone().add(new T.Vector3(0, 1.75, 0)), 1.5]);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], c: number[] = [], ix: number[] = [], n = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3();
  for (const [o, R] of tips) for (let i = 0; i < dense; i++) {
    n.set(r() - 0.5, r() - 0.38, r() - 0.5).normalize(); const rr = R * (0.55 + 0.45 * r()), px = o.x + n.x * rr * 1.25, py = o.y + n.y * rr * 0.72, pz = o.z + n.z * rr * 1.25, s = 0.62 + r() * 0.42;
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); v.crossVectors(n, u).addScaledVector(n, (r() - 0.5) * 0.9).normalize(); const k = pos.length / 3, sh = 0.62 + 0.38 * sstep(-0.7, 0.8, n.y) * (0.85 + r() * 0.3);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(px + (u.x * a + v.x * b) * s, py + (u.y * a + v.y * b) * s, pz + (u.z * a + v.z * b) * s); nor.push(n.x, n.y * 0.8 + 0.35, n.z); uv.push((a + 1) / 2, (b + 1) / 2); c.push(sh, sh * (0.9 + r() * 0.1), sh); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  return { trunk: merge(parts), leaves: g };
}
function runeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, r = rng(3); x.translate(512, 512);
  x.fillStyle = '#8f8a86'; x.beginPath(); x.arc(0, 0, 508, 0, 7); x.fill();
  for (let ring = 0; ring < 7; ring++) { const a = 96 + ring * 60, n = 10 + ring * 6; for (let i = 0; i < n; i++) { const l = 118 + r() * 40; x.fillStyle = `rgb(${l + 8},${l + 2},${l - 6})`; x.beginPath(); x.arc(0, 0, a + 57, ((i + 0.02) / n) * 6.283, ((i + 0.98) / n) * 6.283); x.arc(0, 0, a, ((i + 0.98) / n) * 6.283, ((i + 0.02) / n) * 6.283, true); x.fill(); } }
  x.strokeStyle = '#4e4744'; x.lineWidth = 7; for (const a of [92, 270, 288, 455, 474]) { x.beginPath(); x.arc(0, 0, a, 0, 7); x.stroke(); }
  x.lineWidth = 9; for (let i = 0; i < 8; i++) { x.save(); x.rotate((i * Math.PI) / 4); for (let b = 0; b < 3; b++) { const y = -345 - b * 28; if ((0b110101 >> ((i + b * 3) % 6)) & 1) { x.beginPath(); x.moveTo(-58, y); x.lineTo(58, y); x.stroke(); } else { x.beginPath(); x.moveTo(-58, y); x.lineTo(-12, y); x.moveTo(12, y); x.lineTo(58, y); x.stroke(); } } x.restore(); }
  x.fillStyle = '#c9c0b4'; x.beginPath(); x.arc(0, 0, 84, Math.PI / 2, -Math.PI / 2); x.arc(0, -42, 42, -Math.PI / 2, Math.PI / 2); x.arc(0, 42, 42, -Math.PI / 2, Math.PI / 2, true); x.fill(); x.fillStyle = '#4e4744'; x.beginPath(); x.arc(0, -42, 13, 0, 7); x.fill(); x.fillStyle = '#c9c0b4'; x.beginPath(); x.arc(0, 42, 13, 0, 7); x.fill();
  x.globalAlpha = 0.5; x.fillStyle = '#6f7a48'; for (let i = 0; i < 240; i++) { const a = r() * 6.28, d = 180 + r() * 330, s = 3 + r() * 13; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d, s, s * 0.5, r() * 3, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** ม่านพลังกั้นทางจนกว่าจะปราบระลอกนั้นหมด */
function gateMesh(u: { t: T.IUniform }) {
  const m = new T.Mesh(new T.PlaneGeometry(22, 6, 1, 1).translate(0, 3, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: u.t, a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform float t, a; void main(){ vec2 p = u * vec2(22., 6.); float f = pow(1. - u.y, 1.8) * smoothstep(0., .04, u.x) * smoothstep(1., .96, u.x); vec2 q = fract(p * vec2(.9, .9) + vec2(0., -t * .25)) - .5; float hexa = smoothstep(.05, .0, abs(max(abs(q.x), abs(q.y)) - .34)) ; float ln = smoothstep(.94, 1., sin(p.x * 2.4 + sin(p.y * 1.4 + t) * .6)); vec3 c = mix(vec3(.35, .9, .8), vec3(1., .82, .4), hexa); gl_FragColor = vec4(c, (f * .42 + hexa * .4 * f + ln * .25 * f + smoothstep(.06, .0, u.y) * .7) * a); }` }));
  m.renderOrder = 4; m.visible = false; return m;
}

/** ของที่ขวางระหว่างกล้องกับผู้เล่นจะโปร่งเป็นจุด มองทะลุได้ */
function seeThrough<M extends T.Material>(m: M, fd: { value: number }) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.uFocus = fd; s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uFocus;
void main() { { float d = vViewPosition.z, w = length(vViewPosition.xy) / max(d, .01); float k = max(smoothstep(uFocus - .6, uFocus - 2.6, d) * smoothstep(.8, .45, w), smoothstep(4.5, 2.5, d)); if (k * 1.02 > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard; }`); };
  m.customProgramCacheKey = () => key() + '|see'; return m;
}
export interface Valley extends Stage { setGate(z: number): void }
export function buildValley(r: T.WebGLRenderer, q: Quality): Valley {
  const focusD = { value: 9 }, group = new T.Group(), rnd = rng(77), u = { t: { value: 0 } }, sunDir = new T.Vector3(-0.55, 0.5, -0.62);
  const dome = bakeSky(r, { top: '#5f8fc4', mid: '#f0c79a', low: '#ffe2b4', sun: new T.Vector3(-0.45, 0.24, -0.86), sunColor: '#ffcf8a', cloud: '#fff1dc', mountFar: '#c3a7a8', mountNear: '#7d6f86', sea: '#d9b9a4', stars: 0, moon: 0, peaks: 1.15 }, q); group.add(dome);
  const fog = new T.Fog('#f0cfa6', 26, 135);
  group.add(new T.HemisphereLight('#ffeccf', '#b99086', 2.5)); const sun = new T.DirectionalLight('#ffe6bb', 2.7); sun.position.copy(sunDir).multiplyScalar(40); group.add(sun, sun.target);
  if (q) { sun.castShadow = true; sun.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024); const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 85; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; }
  // ---- พื้น ----
  const X = q ? 104 : 72, Z = q ? 190 : 130, W = 96, z0 = 30, z1 = -146, tg = new T.BufferGeometry(), tp: number[] = [], tc: number[] = [], ti: number[] = [];
  const grassA = new T.Color('#8f9a4a'), grassB = new T.Color('#c9a94e'), dirt = new T.Color('#d9c3a2'), rock = new T.Color('#8b7f80'), rock2 = new T.Color('#5f5a66'), moss = new T.Color('#8a8f4e');
  for (let i = 0; i <= Z; i++) for (let j = 0; j <= X; j++) {
    const z = z0 + ((z1 - z0) * i) / Z, s = (j / X) * 2 - 1, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + Math.sign(s) * Math.pow(Math.abs(s), 1.45) * (W / 2), y = ground(x, z), d = edge(x, z), n = fbm(x * 0.22 + 20, z * 0.22 + 60);
    tp.push(x, y, z); const st = Math.max(Math.abs(ground(x + 0.7, z) - ground(x - 0.7, z)), Math.abs(ground(x, z + 0.7) - ground(x, z - 0.7))) / 1.4;
    col.copy(grassA).lerp(grassB, sstep(0.35, 0.65, n)); col.lerp(dirt, sstep(-1.2, -3.4, d + (n - 0.5) * 4.5) * 0.85); if (st > 0.5) { const k = sstep(0.55, 1.25, st); col.lerp(rock.clone().lerp(rock2, noise(x * 0.5, y * 1.4 + z * 0.3)).lerp(moss, sstep(0.58, 0.75, n) * 0.7), k); } col.multiplyScalar(0.88 + 0.24 * noise(x * 1.7, z * 1.7)); tc.push(col.r, col.g, col.b);
    if (i < Z && j < X) { const k = i * (X + 1) + j; ti.push(k, k + 1, k + X + 1, k + 1, k + X + 2, k + X + 1); }
  }
  tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  const land = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); land.receiveShadow = true; group.add(land);
  const disc = new T.Mesh(new T.CircleGeometry(12.5, 64).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: runeTex(), polygonOffset: true, polygonOffsetFactor: -2 })); disc.position.set(ARENA.x, 0.015, ARENA.z); disc.receiveShadow = true; group.add(disc);
  // ---- ก้อนหิน ----
  const place = (geo: T.BufferGeometry, m: T.Material, list: T.Matrix4[], colors?: T.Color[], shadow = true) => { const o = new T.InstancedMesh(geo, m, Math.max(1, list.length)); o.count = list.length; list.forEach((k, i) => { o.setMatrixAt(i, k); if (colors) o.setColorAt(i, colors[i]); }); o.castShadow = shadow && q > 0; o.receiveShadow = q > 0; o.computeBoundingSphere(); group.add(o); return o; };
  const rockM = seeThrough(new T.MeshLambertMaterial({ vertexColors: true }), focusD);
  const rocks: T.Matrix4[][] = [[], []];
  for (let i = 0; i < 150; i++) { const z = 22 - rnd() * 150, sd = rnd() < 0.5 ? -1 : 1, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + sd * (7.5 + rnd() * 16 + (Math.abs(z - ARENA.z) < 20 ? 11 : 0)), d = edge(x, z); if (d < 1.1) continue; const y = ground(x, z); if (y < -3) continue; const s = d < 4 ? 0.35 + rnd() * 0.75 : 1 + rnd() * 2.4; rocks[i % 2].push(mat4(x, y - s * 0.15, z, rnd() * 0.5, rnd() * 6, rnd() * 0.4, s, s * (0.7 + rnd() * 0.6), s)); }
  const rk = (s: number) => { const g = rockGeo(s, 2), n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { col.set('#93878a').lerp(moss, sstep(0.45, 0.85, n.getY(i))); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  place(rk(1), rockM, rocks[0]); place(rk(4), rockM, rocks[1]);
  // ---- ต้นเมเปิล ----
  const lt = leafTex(), leafM = seeThrough(windy(new T.MeshLambertMaterial({ map: lt, alphaTest: 0.45, side: T.DoubleSide, vertexColors: true, emissive: '#5a1c08', emissiveMap: lt }), 0.012, 'leaf', u), focusD), barkM = seeThrough(new T.MeshLambertMaterial({ vertexColors: true }), focusD);
  const reds = ['#ee4a1e', '#f4702a', '#e23a22', '#fb9336', '#d92f28', '#ffb03e'].map((c) => new T.Color(c)), spots: [number, number][] = [];
  for (let i = 0; i < 700 && spots.length < (q ? 84 : 52); i++) { const z = 24 - rnd() * 152, sd = rnd() < 0.55 ? -1 : 1, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + sd * (8 + Math.pow(rnd(), 1.5) * 24 + (Math.abs(z - ARENA.z) < 21 ? 12 : 0)), d = edge(x, z); if (d < 2 || ground(x, z) < -0.6 || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 3.9)) continue; spots.push([x, z]); }
  for (let v = 0; v < 3; v++) { const t = maple(21 + v * 5, q === 2 ? 34 : q ? 26 : 17), ms: T.Matrix4[] = [], cs: T.Color[] = []; spots.forEach(([x, z], i) => { if (i % 3 !== v) return; const s = 0.95 + rnd() * 0.75; ms.push(mat4(x, ground(x, z) - 0.1, z, 0, rnd() * 6.28, 0, s)); cs.push(reds[(rnd() * reds.length) | 0]); }); place(t.trunk, barkM, ms); const l = place(t.leaves, leafM, ms, cs); if (q) l.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lt, alphaTest: 0.45, side: T.DoubleSide }); l.receiveShadow = false; }
  // ---- หญ้าและดอกไม้ ----
  const blade: number[] = [], bc: number[] = [], bi: number[] = []; for (let i = 0; i < 5; i++) { const a = i * 1.9, bx = Math.cos(a) * 0.09, bz = Math.sin(a) * 0.09, w = 0.028, h = 0.32 + (i % 3) * 0.1, k = blade.length / 3; blade.push(bx - w * Math.sin(a), 0, bz + w * Math.cos(a), bx + w * Math.sin(a), 0, bz - w * Math.cos(a), bx * 2.4, h, bz * 2.4); bc.push(0.8, 0.8, 0.72, 0.8, 0.8, 0.72, 1.15, 1.1, 0.95); bi.push(k, k + 1, k + 2); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(blade, 3)); gg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(blade.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); gg.setIndex(bi);
  const gm: T.Matrix4[] = [], gc: T.Color[] = [], fm: T.Matrix4[] = [], want = [1600, 4200, 7500][q];
  for (let i = 0; i < want * 3 && gm.length < want; i++) { const z = 16 - rnd() * 134, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + (rnd() * 2 - 1) * (Math.abs(z - ARENA.z) < 22 ? 25 : 13), d = edge(x, z), n = fbm(x * 0.22 + 20, z * 0.22 + 60); if (d < -4.2 + n * 3.4 || d > 6.5) continue; const y = ground(x, z); if (y < -1.5) continue; const s = 0.7 + rnd() * 0.9; gm.push(mat4(x, y - 0.02, z, 0, rnd() * 6.28, 0, s)); gc.push(new T.Color('#a3ad4f').lerp(col.set('#e3b84f'), Math.min(1, n * 1.3 * rnd() + 0.1))); }
  place(gg, windy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 0.28, 'grass', u), gm, gc, false);
  const petals: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [{ g: new T.CylinderGeometry(0.008, 0.008, 0.34, 3), c: '#7d8d43', m: mat4(0, 0.17, 0) }, { g: new T.OctahedronGeometry(0.03), c: '#f5c54e', m: mat4(0, 0.36, 0) }]; for (let i = 0; i < 5; i++) petals.push({ g: new T.CircleGeometry(0.055, 5).scale(0.62, 1, 1).translate(0, 0.066, 0).rotateX(-1.15), c: '#fffaf4', m: mat4(0, 0.35, 0, 0, i * 1.257) });
  for (let i = 0; i < want && fm.length < [220, 620, 1100][q]; i++) { const z = 14 - rnd() * 130, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + (rnd() * 2 - 1) * (Math.abs(z - ARENA.z) < 22 ? 23 : 12), d = edge(x, z); if (d < -2.4 || d > 4.5 || noise(x * 0.3 + 5, z * 0.3) < 0.46) continue; const y = ground(x, z); if (y < -0.6) continue; fm.push(mat4(x, y, z, (rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4, 0.75 + rnd() * 0.6)); }
  place(merge(petals), windy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: '#3a3530' }), 0.2, 'flower', u), fm, undefined, false);
  // ---- ประตูหิน โคมหิน เสาลาน ----
  const st = '#a39a94', stD = '#7b7276', roof = '#3f6a68', wood = '#8f3227', gold = '#e6bd62', props: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [];
  const at = (bx: number, bz: number, ry: number) => (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry2 = 0, rz = 0) => props.push({ g, c, m: mat4(bx, 0, bz, 0, ry).multiply(mat4(x, y, z, rx, ry2, rz)) });
  const roofG = (w: number, d: number, h: number) => { const g = new T.CylinderGeometry(0.5, 1, 1, 4, 3, false).rotateY(Math.PI / 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), k = Math.pow(t, 2.2) * 0.35, cr = Math.abs(p.getX(i) * p.getZ(i)); p.setXYZ(i, p.getX(i) * 0.7 * w, (p.getY(i) + (t > 0.9 ? cr * 0.55 : 0)) * h - k * 0.2, p.getZ(i) * 0.7 * d); } g.computeVertexNormals(); return g; };
  const paifang = (z: number) => { const a = at(pathX(z), z, Math.atan(6 / 22 * Math.cos(z / 22))); for (const s of [-1, 1]) { a(new T.CylinderGeometry(0.28, 0.32, 5.6, 10), wood, s * 5.2, 2.8, 0); a(new T.CylinderGeometry(0.55, 0.65, 0.7, 8), st, s * 5.2, 0.35, 0); a(new T.CylinderGeometry(0.2, 0.23, 4.4, 8), wood, s * 7.6, 2.2, 0); a(new T.BoxGeometry(2.8, 0.3, 0.3), wood, s * 6.4, 3.9, 0); a(roofG(3.4, 1.7, 0.75), roof, s * 6.5, 4.75, 0); } a(new T.BoxGeometry(11.6, 0.42, 0.4), wood, 0, 4.5, 0); a(new T.BoxGeometry(12, 0.3, 0.5), '#2f5b63', 0, 5.5, 0); a(new T.BoxGeometry(3, 0.85, 0.24), '#23384a', 0, 5.0, 0.12); a(new T.BoxGeometry(3.2, 0.07, 0.3), gold, 0, 5.43, 0.12); a(new T.BoxGeometry(3.2, 0.07, 0.3), gold, 0, 4.57, 0.12); a(roofG(13.6, 2.7, 1.25), roof, 0, 6.35, 0); a(new T.BoxGeometry(6.6, 0.18, 0.2), gold, 0, 7.0, 0); for (let i = -5; i <= 5; i++) a(new T.BoxGeometry(0.24, 0.24, 0.8), gold, i * 1.1, 5.78, 0); };
  paifang(-6.5); paifang(-82);
  const lamps: [number, number][] = []; for (let z = 2; z > -80; z -= 11) for (const s of [-1, 1]) { const x = pathX(z) + s * (pathHalf(z) - 0.35); lamps.push([x, z]); const a = at(x, z, 0); a(new T.CylinderGeometry(0.3, 0.38, 0.22, 6), st, 0, 0.1, 0); a(new T.CylinderGeometry(0.11, 0.15, 0.85, 6), st, 0, 0.6, 0); a(new T.CylinderGeometry(0.3, 0.2, 0.14, 6), st, 0, 1.08, 0); a(new T.CylinderGeometry(0.05, 0.46, 0.26, 6), stD, 0, 1.6, 0); a(new T.SphereGeometry(0.07, 6, 5), stD, 0, 1.76, 0); for (let i = 0; i < 6; i++) a(new T.BoxGeometry(0.05, 0.34, 0.05), st, Math.cos(i * 1.047) * 0.22, 1.3, Math.sin(i * 1.047) * 0.22); }
  for (let i = 0; i < 12; i++) { const an = (i / 12) * 6.283 + 0.26; if (Math.cos(an) > 0.88) continue; const a = at(ARENA.x + Math.sin(an) * 20.4, ARENA.z + Math.cos(an) * 20.4, an), br = [6.4, 3.2, 6.4, 5, 2.1][i % 5]; a(new T.CylinderGeometry(1, 1.15, 0.6, 8), stD, 0, 0.3, 0); a(new T.CylinderGeometry(0.62, 0.7, br, 10), st, 0, br / 2 + 0.5, 0, 0, 0, br < 5 ? 0.06 : 0); for (const h of [0.25, 0.7]) a(new T.TorusGeometry(0.7, 0.09, 5, 14), gold, 0, 0.6 + br * h, 0, Math.PI / 2); if (br > 6) { a(new T.CylinderGeometry(1.02, 0.7, 0.5, 8), stD, 0, br + 0.7, 0); a(roofG(2.6, 2.6, 0.9), roof, 0, br + 1.4, 0); } }
  const pg = new T.Mesh(merge(props), seeThrough(new T.MeshLambertMaterial({ vertexColors: true }), focusD)); pg.castShadow = pg.receiveShadow = q > 0; group.add(pg);
  const lampG = new T.InstancedMesh(new T.SphereGeometry(0.15, 8, 6), new T.MeshBasicMaterial({ color: '#ffd98a' }), lamps.length); lamps.forEach(([x, z], i) => lampG.setMatrixAt(i, mat4(x, 1.3, z))); lampG.computeBoundingSphere(); group.add(lampG);
  // ---- เจดีย์ไกลและหมอก ----
  const far: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = []; for (let i = 0; i < 5; i++) { const w = 5.2 - i * 0.75; far.push({ g: new T.CylinderGeometry(w * 0.5, w * 0.52, 2.3, 8), c: '#c08a72', m: mat4(0, i * 3, 0) }, { g: new T.CylinderGeometry(w * 0.34, w * 0.88, 0.9, 8), c: '#5b6f7c', m: mat4(0, i * 3 + 1.55, 0) }); } far.push({ g: new T.ConeGeometry(0.3, 3.4, 6), c: '#e6bd62', m: mat4(0, 16, 0) });
  const pagoda = new T.Mesh(merge(far), new T.MeshLambertMaterial({ vertexColors: true })); pagoda.position.set(62, 6, -82); pagoda.scale.setScalar(1.25); group.add(pagoda); const hill = new T.Mesh(rockGeo(8, 3), new T.MeshLambertMaterial({ color: '#98867f' })); hill.position.set(62, -13, -82); hill.scale.set(17, 17, 17); group.add(hill);
  const mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0.5, color: '#fff0da', fog: false }), 34), mp: [number, number, number, number][] = []; for (let i = 0; i < 34; i++) { const z = 12 - rnd() * 150; mp.push([pathX(Math.max(-98, z)) + 17 + rnd() * 34 + (z < -78 ? 12 : 0), -7 + rnd() * 5, z, 16 + rnd() * 18]); } mist.frustumCulled = false; mist.renderOrder = 1; group.add(mist);
  const rays = new T.InstancedMesh(new T.PlaneGeometry(1, 1).translate(0, -0.5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: u.t }, vertexShader: 'varying vec2 u; varying float s; void main(){ u = uv; s = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; varying float s; uniform float t; void main(){ float a = smoothstep(0., .5, u.x) * smoothstep(1., .5, u.x) * smoothstep(0., .5, u.y) * smoothstep(1., .7, u.y); gl_FragColor = vec4(1., .86, .58, a * (.13 + .05 * sin(t * .5 + s))); }' }), 16); for (let i = 0; i < 16; i++) { const z = 2 - i * 7.2; rays.setMatrixAt(i, mat4(pathX(Math.max(-98, z)) - 5 + rnd() * 6, 13, z, 0.35, 0.5, -0.5, 2.2 + rnd() * 2.4, 17, 1)); } rays.frustumCulled = false; rays.renderOrder = 3; if (q) group.add(rays);
  // ---- ใบไม้ร่วง ----
  const N = [70, 170, 280][q], fl = new T.InstancedBufferGeometry(), base = new T.CircleGeometry(0.075, 5).scale(0.75, 1.1, 1); fl.index = base.index; fl.attributes.position = base.attributes.position; const sd = new Float32Array(N * 4); for (let i = 0; i < sd.length; i++) sd[i] = rnd(); fl.setAttribute('s', new T.InstancedBufferAttribute(sd, 4)); fl.instanceCount = N;
  const fu = { t: u.t, c: { value: new T.Vector3() } }, fall = new T.Mesh(fl, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: fu, vertexShader: `attribute vec4 s; uniform float t; uniform vec3 c; varying vec3 k; void main(){ vec3 b = vec3(26., 11., 26.); vec3 p = s.xyz * b + vec3(t * (.7 + s.w * .5), -t * (.7 + s.w * .6), t * .35); p.x += sin(t * 1.3 + s.w * 40.) * .6; p.z += cos(t * 1.1 + s.x * 40.) * .5; p = mod(p - c, b) - b * vec3(.5, .08, .5) + c; float a = t * (1.5 + s.w * 2.) + s.x * 20., e = t * 1.7 + s.y * 20.; vec3 q = position; q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.xz = mat2(cos(e), sin(e), -sin(e), cos(e)) * q.xz; k = mix(vec3(.95,.36,.14), vec3(1.,.72,.28), s.w) * (.8 + .2 * sin(a)); q *= smoothstep(1.5, 5., distance(p, c)); gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.); }`, fragmentShader: 'varying vec3 k; void main(){ gl_FragColor = vec4(k, 1.); }' })); fall.frustumCulled = false; group.add(fall);
  const gate = gateMesh(u); group.add(gate); let gz = NaN, ga = 0;
  const v = new T.Vector3();
  return {
    group, fog, sun,
    setGate(z) { const ok = Number.isFinite(z) && z > ARENA.z + 5 && z < START_Z; if (ok) { gz = z; gate.position.set(pathX(z), 0, z); gate.scale.x = (pathHalf(z) * 2 + 2) / 22; } ga = ok ? 1 : 0; },
    update(dt, cam, focus) {
      u.t.value += dt; wind.t = u.t.value; const m = gate.material as T.ShaderMaterial; m.uniforms.a.value += (ga - m.uniforms.a.value) * Math.min(1, dt * 4); gate.visible = m.uniforms.a.value > 0.02 && !Number.isNaN(gz);
      cam.getWorldPosition(v); fu.c.value.copy(v); focusD.value = v.distanceTo(focus); sun.target.position.set(focus.x, 0, focus.z); sun.position.copy(sunDir).multiplyScalar(45).add(sun.target.position);
      mp.forEach(([x, y, z, s], i) => { dummy.position.set(x + Math.sin(u.t.value * 0.05 + i) * 3, y, z); dummy.quaternion.copy(cam.quaternion); dummy.scale.set(s, s * 0.45, 1); dummy.updateMatrix(); mist.setMatrixAt(i, dummy.matrix); }); mist.instanceMatrix.needsUpdate = true;
    },
    dispose() { disposeAll(group); },
  };
}
export { WAVES, clampWalk };
