import * as T from 'three';
import { ARENA, LEAD, START_Z, pathHalf, pathX } from '../../../shared/world';
import { wind } from './cloth';
import { bakeSky, blendSky, disposeAll, fbm, horizon, mat4, merge, noise, puff, rng, rockGeo, sstep, type Quality } from './env';
import { mason } from './mason';
import { edge, gateMesh, seeThrough, windy, type Valley } from './valley';

const dummy = new T.Object3D(), col = new T.Color(), SEA = -4.6;
/** สันเขาแคบๆ: ทางเดินอยู่ที่ y = 0 พ้นขอบไปไม่กี่ก้าวเป็นหน้าผาลงทะเลเมฆ */
function ridge(x: number, z: number) {
  const d = edge(x, z); if (d <= 0.7) return 0; const n = fbm(x * 0.13 + 70, z * 0.13 + 15), lip = 1.5 + n * 3.4;
  return sstep(0.7, 2.6, d) * (0.15 + n * 0.75) - sstep(lip, lip + 2.6, d) * (9 + n * 5) - sstep(lip, lip + 16, d) * 16;
}
/** ลายเมฆต่อขอบได้ทุกด้าน R = ก้อนใหญ่ G = ก้อนเล็ก */
export function cloudTex() {
  const N = 256, r = rng(9), c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'lighter';
  for (const [n, lo, hi, ch, a] of [[70, 26, 62, '255,0,0', 0.3], [320, 7, 22, '0,255,0', 0.32]] as const) for (let i = 0; i < n; i++) { const px = r() * N, py = r() * N, s = lo + r() * (hi - lo); for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const gx = px + ox, gy = py + oy; if (gx < -s || gy < -s || gx > N + s || gy > N + s) continue; const g = x.createRadialGradient(gx, gy, 0, gx, gy, s); g.addColorStop(0, `rgba(${ch},${a})`); g.addColorStop(1, `rgba(${ch},0)`); x.fillStyle = g; x.fillRect(gx - s, gy - s, s * 2, s * 2); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
/** ลานหยกขาว มังกรทองขดเป็นวงรอบไข่มุก */
function court() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, r = rng(31); x.translate(512, 512); x.fillStyle = '#b9c4c6'; x.beginPath(); x.arc(0, 0, 510, 0, 7); x.fill();
  for (let ring = 0; ring < 8; ring++) { const a = 30 + ring * 60, n = 8 + ring * 6; for (let i = 0; i < n; i++) { const l = 205 + r() * 30; x.fillStyle = `rgb(${l - 6},${l + 4},${l + 2})`; x.beginPath(); x.arc(0, 0, a + 57, ((i + 0.012) / n) * 6.283, ((i + 0.988) / n) * 6.283); x.arc(0, 0, a, ((i + 0.988) / n) * 6.283, ((i + 0.012) / n) * 6.283, true); x.fill(); } }
  x.lineCap = 'round'; const teal = '#3f8f93', gold = '#c7a75c'; x.strokeStyle = teal; for (const [a, w] of [[492, 12], [470, 4], [212, 4]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, a, 0, 7); x.stroke(); }
  // ลายเมฆม้วนรอบขอบ
  x.lineWidth = 6; for (let i = 0; i < 18; i++) { x.save(); x.rotate((i * Math.PI) / 9); x.translate(0, -434); x.beginPath(); x.arc(-16, 0, 14, 0.4, 5.2); x.arc(10, 4, 20, 3.6, 7.4); x.stroke(); x.restore(); }
  // ตัวมังกร
  const P = (k: number) => { const a = 0.5 + k * 5.4, d = 320 + Math.sin(k * 26) * 34; return [Math.cos(a) * d, Math.sin(a) * d] as const; };
  for (const [cl, ex] of [[teal, 12], [gold, 0]] as const) { x.fillStyle = cl; for (let i = 0; i <= 420; i++) { const k = i / 420, [px, py] = P(k), w = 34 * Math.pow(1 - k, 0.55) * (0.72 + 0.28 * sstep(0, 0.12, k)) + 3; x.beginPath(); x.arc(px, py, w + ex, 0, 7); x.fill(); } }
  x.strokeStyle = '#8a6418'; x.lineWidth = 3; for (let i = 6; i < 90; i++) { const k = i / 92, [px, py] = P(k), [qx, qy] = P(k + 0.004), w = 30 * Math.pow(1 - k, 0.55), a = Math.atan2(qy - py, qx - px); x.beginPath(); x.arc(px, py, w, a - 1.1, a + 1.1); x.stroke(); }
  // หัวมองจากด้านบน: แผงคอ เขา จมูกยาว และหนวด
  const [hx, hy] = P(0); x.save(); x.translate(hx, hy); x.rotate(0.5 - Math.PI / 2 - 0.1); x.lineJoin = 'round'; x.fillStyle = teal; for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.36, L = 92 - Math.abs(i - 4) * 7; x.beginPath(); x.moveTo(Math.cos(a + 0.4) * 30, Math.sin(a + 0.4) * 30); x.quadraticCurveTo(Math.cos(a) * L * 0.8, Math.sin(a) * L * 0.6, Math.cos(a) * L, Math.sin(a) * L); x.quadraticCurveTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.8, Math.cos(a - 0.4) * 30, Math.sin(a - 0.4) * 30); x.fill(); }
  for (const s of [-1, 1]) { for (const [w, c] of [[13, teal], [6, gold]] as const) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(2, s * 20); x.quadraticCurveTo(-34, s * 66, -98, s * 78); x.moveTo(-34, s * 54); x.lineTo(-42, s * 92); x.moveTo(-62, s * 70); x.lineTo(-84, s * 104); x.stroke(); } x.lineWidth = 5; x.strokeStyle = teal; x.beginPath(); x.moveTo(104, s * 14); x.bezierCurveTo(140, s * 44, 116, s * 84, 62, s * 76); x.stroke(); }
  x.beginPath(); x.moveTo(-26, -30); x.bezierCurveTo(10, -46, 34, -38, 48, -22); x.bezierCurveTo(70, -20, 88, -26, 104, -20); x.quadraticCurveTo(122, 0, 104, 20); x.bezierCurveTo(88, 26, 70, 20, 48, 22); x.bezierCurveTo(34, 38, 10, 46, -26, 30); x.closePath(); x.fillStyle = gold; x.fill(); x.lineWidth = 7; x.strokeStyle = teal; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#8a6418'; x.beginPath(); x.moveTo(-10, 0); x.lineTo(80, 0); x.stroke();
  for (const s of [-1, 1]) { x.fillStyle = '#173a42'; x.beginPath(); x.ellipse(30, s * 23, 11, 5, s * 0.35, 0, 7); x.fill(); x.beginPath(); x.arc(102, s * 9, 4, 0, 7); x.fill(); } x.restore();
  // ไข่มุก
  const g = x.createRadialGradient(-26, -30, 8, 0, 0, 104); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#bfe6e2'); g.addColorStop(1, '#4f9a9c'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 100, 0, 7); x.fill(); x.strokeStyle = gold; x.lineWidth = 9; x.stroke(); for (let i = 0; i < 6; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.beginPath(); x.moveTo(-30, -112); x.bezierCurveTo(-10, -150, 26, -140, 14, -184); x.bezierCurveTo(52, -150, 44, -124, 30, -112); x.fillStyle = gold; x.fill(); x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** สนผาลำต้นคด พุ่มใบเป็นชั้นแบน */
function pine(seed: number, q: Quality) {
  const r = rng(seed), l: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [], p = [new T.Vector3(0, -0.6, 0)]; for (let i = 1; i < 6; i++) p.push(new T.Vector3((r() - 0.35) * 0.75 * i * 0.6, i * 0.95, (r() - 0.5) * 0.55 * i * 0.5));
  const cv = new T.CatmullRomCurve3(p); l.push({ g: new T.TubeGeometry(cv, 9, 0.17, 6), c: '#5a4038', m: mat4(0, 0, 0) });
  const pad = (x: number, y: number, z: number, w: number) => { for (let k = 0; k < 3; k++) { const g = new T.IcosahedronGeometry(1, q ? 1 : 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const n = 0.8 + 0.4 * noise(a.getX(i) * 3 + k * 9 + 20, a.getZ(i) * 3 + seed + 20); a.setXYZ(i, a.getX(i) * n, Math.max(-0.35, a.getY(i)), a.getZ(i) * n); } g.computeVertexNormals(); const an = k * 2.1 + seed, d = k ? w * 0.55 : 0; l.push({ g, c: ['#2f7a5c', '#3f8f63', '#26694f'][k], m: mat4(x + Math.cos(an) * d, y + k * 0.06, z + Math.sin(an) * d, 0, an, 0, w * (k ? 0.62 : 0.85), w * 0.24, w * (k ? 0.62 : 0.85)) }); } };
  for (let i = 0; i < 5; i++) { const t = 0.45 + i * 0.137, c = cv.getPoint(Math.min(1, t)), a = i * 2.3 + seed, o = i === 4 ? 0 : 1.15 - i * 0.12, e = new T.Vector3(c.x + Math.cos(a) * o, c.y + 0.12, c.z + Math.sin(a) * o); if (o) l.push({ g: new T.TubeGeometry(new T.LineCurve3(c, e), 1, 0.06, 5), c: '#5a4038', m: mat4(0, 0, 0) }); pad(e.x, e.y + 0.12, e.z, 1.3 - i * 0.12); }
  return merge(l);
}
const DAY = { fog: '#dcebf6', sky: '#f2f8ff', soil: '#a9b9b4', sun: '#ffedc8', mist: '#ffffff', hemi: 2.3, dir: 2.5 }, STORM = { fog: '#66748f', sky: '#a9bbdc', soil: '#59647c', sun: '#d5e2ff', mist: '#8d9bb8', hemi: 1.75, dir: 1.45 };

/** ยอดเขาเหนือเมฆ: สันเขาหินขาวกลางทะเลเมฆ ฟ้าครามยามเช้า พอมังกรเดือดสุดขีดจะกลายเป็นพายุ */
export function buildPeak(r: T.WebGLRenderer, q: Quality): Valley {
  const focusD = { value: 9 }, group = new T.Group(), rnd = rng(211), u = { t: { value: 0 } }, sunDir = new T.Vector3(-0.5, 0.62, -0.42), sunAt = new T.Vector3(-0.34, 0.3, -0.89);
  const dome = bakeSky(r, { top: '#2a74c4', mid: '#8cc6ee', low: '#fdeed6', sun: sunAt, sunColor: '#ffe2a6', cloud: '#ffffff', mountFar: '#b7cfe6', mountNear: '#7f9fc4', sea: '#e6eff8', stars: 0, moon: 0, peaks: 0.7 }, q); group.add(dome);
  const storm = blendSky(dome, bakeSky(r, { top: '#1d2540', mid: '#4a5878', low: '#8d9ab4', sun: sunAt, sunColor: '#8ea6d8', cloud: '#2f3a58', mountFar: '#75839f', mountNear: '#3a4560', sea: '#6c7a96', stars: 0, moon: 0, peaks: 0.7 }, q));
  const fog = new T.Fog(DAY.fog, 34, 165), hemi = new T.HemisphereLight(DAY.sky, DAY.soil, DAY.hemi), sun = new T.DirectionalLight(DAY.sun, DAY.dir); sun.position.copy(sunDir).multiplyScalar(40); group.add(hemi, sun, sun.target);
  if (q) { sun.castShadow = true; sun.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024); const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 85; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; }
  const center = (z: number) => pathX(Math.max(ARENA.z, Math.min(START_Z, z)));
  // ---- ทะเลเมฆ ----
  const tint = { value: new T.Color(DAY.mist) }, haze = { value: fog.color }, seaM = new T.ShaderMaterial({ uniforms: { t: u.t, m: { value: cloudTex() }, c: tint, f: haze }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float t; uniform sampler2D m; uniform vec3 c, f; float h(vec2 p){ vec2 a = texture2D(m, p / 74. + vec2(t * .0035, 0.)).rg, b = texture2D(m, p / 29. - vec2(t * .006, t * .003)).rg; return a.r * .62 + b.r * .26 + b.g * .2; }
    void main(){ float k = h(w.xz), kx = h(w.xz + vec2(-1.6, -1.3)), l = clamp((k - kx) * 2.6 + .5, 0., 1.); float d = length(w - cameraPosition); vec3 s = mix(vec3(.55, .68, .86), vec3(1.02, 1., .97), smoothstep(.12, .75, k * .75 + l * .42)) * c; gl_FragColor = vec4(mix(s, f, smoothstep(50., 170., d)), 1.); #include <colorspace_fragment>
    }`.replace(' #include', '\n#include') }), sea = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), seaM); sea.position.set(0, SEA, -60); group.add(sea);
  // ---- สันเขา: พื้นหินปูกับหน้าผา ----
  const X = q ? 112 : 76, Z = q ? 261 : 176, W = 74, z0 = 26 + LEAD, z1 = -132, tg = new T.BufferGeometry(), tp: number[] = [], tc: number[] = [], td: number[] = [], ti: number[] = [], grass = new T.Color('#7fae6a'), grass2 = new T.Color('#b5c777'), cliff = new T.Color('#c3cbd3'), cliff2 = new T.Color('#7e8da0');
  for (let i = 0; i <= Z; i++) for (let j = 0; j <= X; j++) {
    const z = z0 + ((z1 - z0) * i) / Z, s = (j / X) * 2 - 1, x = center(z) + Math.sign(s) * Math.pow(Math.abs(s), 1.3) * (W / 2), y = ridge(x, z), n = fbm(x * 0.3 + 20, z * 0.3 + 60); tp.push(x, y, z); td.push(edge(x, z));
    const st = Math.max(Math.abs(ridge(x + 0.6, z) - ridge(x - 0.6, z)), Math.abs(ridge(x, z + 0.6) - ridge(x, z - 0.6))) / 1.2; col.copy(grass).lerp(grass2, sstep(0.35, 0.7, n)).lerp(cliff.clone().lerp(cliff2, sstep(0.3, 0.7, noise(x * 0.6, y * 1.2 + z * 0.35))), sstep(0.5, 1.1, st)); tc.push(col.r, col.g, col.b);
    if (i < Z && j < X) { const k = i * (X + 1) + j; ti.push(k, k + 1, k + X + 1, k + 1, k + X + 2, k + X + 1); }
  }
  tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(tc, 3)); tg.setAttribute('aD', new T.Float32BufferAttribute(td, 1)); tg.setIndex(ti); tg.computeVertexNormals();
  const landM = new T.MeshLambertMaterial({ vertexColors: true }); landM.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aD; vW = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD; varying vec2 vW; float hh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 g = vW / vec2(1.7, 1.15); g.x += step(1., mod(g.y, 2.)) * .5; vec2 id = floor(g), f = abs(fract(g) - .5); float aa = fwidth(g.y) * 1.2, ln = max(smoothstep(.485 - aa, .5, f.x), smoothstep(.475 - aa, .5, f.y)); float r = hh(id); vec3 st = mix(vec3(.60, .66, .67), vec3(.80, .85, .84), r) * (1. - ln * .38); float k = smoothstep(.1, -.5, vD + (hh(id + 7.) - .5) * 1.3); diffuseColor.rgb = mix(diffuseColor.rgb, st, k); }`);
  };
  const land = new T.Mesh(tg, landM); land.receiveShadow = q > 0; group.add(land); land.userData.rows = { z0, z1, n: Z, each: X * 6 };
  const disc = new T.Mesh(new T.CircleGeometry(15, 72).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: court(), polygonOffset: true, polygonOffsetFactor: -2 })); disc.position.set(ARENA.x, 0.015, ARENA.z); disc.receiveShadow = q > 0; group.add(disc);
  const place = (geo: T.BufferGeometry, m: T.Material, list: T.Matrix4[], shadow = true) => { const o = new T.InstancedMesh(geo, m, Math.max(1, list.length)); o.count = list.length; list.forEach((k, i) => o.setMatrixAt(i, k)); o.castShadow = shadow && q > 0; o.receiveShadow = q > 0; group.add(o); return o; };
  const solid = seeThrough(new T.MeshLambertMaterial({ vertexColors: true }), focusD), leafM = seeThrough(windy(new T.MeshLambertMaterial({ vertexColors: true }), 0.006, 'pine', u), focusD);
  // ---- เสาหินโผล่พ้นเมฆ มีสนเกาะยอด ----
  const rk = (s: number) => { const g = rockGeo(s, q ? 3 : 2), n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { col.copy(cliff).lerp(cliff2, noise(p.getX(i) * 3 + 9, p.getY(i) * 9 + 9)).lerp(grass, sstep(0.55, 0.85, n.getY(i))); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const pillars: T.Matrix4[][] = [[], []], trees: T.Matrix4[][] = [[], []], /** สนบนเสาหินไกลๆ ไม่ต้องละเอียดและไม่ทอดเงา */ farPines: T.Matrix4[] = [], spots: [number, number][] = [];
  for (let i = 0; i < 550 && spots.length < (q ? 41 : 25); i++) { const z = 14 + LEAD - rnd() * (158 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (19 + rnd() * 46), d = edge(x, z); if (d < 11 || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 10) || (z < ARENA.z - 8 && Math.abs(x - ARENA.x) < 24)) continue; spots.push([x, z]); const w = 2.4 + rnd() * 3.6, h = 7 + rnd() * 9; pillars[i % 2].push(mat4(x, SEA + h * 0.18, z, 0, rnd() * 6, (rnd() - 0.5) * 0.12, w, h, w)); for (let k = 0; k < 2; k++) farPines.push(mat4(x + (rnd() - 0.5) * w * 0.6, SEA + h * 1.02 - k * 0.5, z + (rnd() - 0.5) * w * 0.6, 0, rnd() * 6, 0, 0.9 + rnd() * 0.6)); }
  place(rk(2), solid, pillars[0], false); place(rk(7), solid, pillars[1], false);
  const stand: [number, number][] = []; for (let i = 0; i < 690 && stand.length < (q ? 47 : 30); i++) { const z = 16 + LEAD - rnd() * (140 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (7 + rnd() * 9 + (Math.abs(z - ARENA.z) < 21 ? 11 : 0)), d = edge(x, z); if (d < 1.7 || d > 5 || ridge(x, z) < -0.4 || (z < ARENA.z - 6 && Math.abs(x - ARENA.x) < 15) || stand.some((s) => Math.hypot(s[0] - x, s[1] - z) < 4.6)) continue; stand.push([x, z]); trees[i % 2].push(mat4(x, ridge(x, z), z, 0, rnd() * 6.28, 0, 0.75 + rnd() * 0.5)); }
  place(pine(3, q), leafM, trees[0]); place(pine(11, q), leafM, trees[1]); place(pine(11, 0), leafM, farPines, false);
  const rocks: T.Matrix4[] = []; for (let i = 0; i < 360 && rocks.length < 110; i++) { const z = 20 + LEAD - rnd() * (146 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (7.4 + rnd() * 7 + (Math.abs(z - ARENA.z) < 20 ? 11 : 0)), d = edge(x, z), y = ridge(x, z); if (d < 1.2 || y < -4) continue; const s = 0.35 + rnd() * 0.9; rocks.push(mat4(x, y - s * 0.1, z, rnd(), rnd() * 6, 0, s, s * 0.8, s)); } place(rk(4), solid, rocks);
  // ---- ราวหินริมผา ซุ้มประตู โคม ----
  const posts: T.Matrix4[] = [], bars: T.Matrix4[] = [], span = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz); for (const y of [0.42, 0.78]) bars.push(new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, L))); };
  for (const s of [-1, 1]) { let last: [number, number] | null = null; for (let z = START_Z + 1; z > -84; z -= 2.6) { const at: [number, number] = [pathX(z) + s * (pathHalf(z) + 0.45), z]; if (edge(...at) < 0.2) { last = null; continue; } posts.push(mat4(at[0], 0, at[1])); if (last) span(last, at); last = at; } }
  { let last: [number, number] | null = null; for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.2832, at: [number, number] = [ARENA.x + Math.sin(a) * (ARENA.r + 0.5), ARENA.z + Math.cos(a) * (ARENA.r + 0.5)]; if (edge(...at) < 0.35) { last = null; continue; } posts.push(mat4(at[0], 0, at[1], 0, a)); if (last) span(last, at); last = at; } }
  place(merge([{ g: new T.BoxGeometry(0.26, 1.02, 0.26), c: '#dfe6e6', m: mat4(0, 0.5, 0) }, { g: new T.SphereGeometry(0.15, 8, 6), c: '#5aa6a8', m: mat4(0, 1.13, 0) }, { g: new T.BoxGeometry(0.34, 0.1, 0.34), c: '#c99a35', m: mat4(0, 1, 0) }]), solid, posts); place(merge([{ g: new T.BoxGeometry(0.1, 0.1, 1), c: '#cdd7d8' }]), solid, bars);
  const { props, at, roofG, paifang, lantern } = mason({ st: '#dbe3e4', stD: '#a4b3b8', roof: '#2f8488', wood: '#b3402f', gold: '#e8bb4e', beam: '#2b6f86', sign: '#173a52' }); paifang(LEAD - 9); paifang(-6.5); paifang(-82); const lamps: [number, number][] = []; for (let z = 2 + LEAD - 1; z > -80; z -= 11) for (const s of [-1, 1]) { const x = pathX(z) + s * (pathHalf(z) - 0.45); lamps.push([x, z]); lantern(x, z); }
  // เสามังกรรอบลาน ด้านหลังเว้นให้เห็นทะเลเมฆ
  for (let i = 0; i < 10; i++) { const an = (i / 10) * 6.2832 + 0.314; if (Math.abs(Math.cos(an)) > 0.9) continue; const a = at(ARENA.x + Math.sin(an) * 21.1, ARENA.z + Math.cos(an) * 21.1, an); a(new T.CylinderGeometry(0.95, 1.1, 0.7, 8), '#a4b3b8', 0, 0.3, 0); a(new T.CylinderGeometry(0.52, 0.6, 6.6, 12), '#e6ecec', 0, 3.9, 0); a(roofG(2.3, 2.3, 0.8), '#2f8488', 0, 7.9, 0); a(new T.SphereGeometry(0.26, 10, 8), '#e8bb4e', 0, 8.5, 0); for (let k = 0; k < 26; k++) { const w = k / 25, b = w * 12.6; a(new T.SphereGeometry(0.2 * (1 - w * 0.45) + 0.03, 7, 5), k % 2 ? '#e8bb4e' : '#d3a13a', Math.sin(b) * 0.64, 6.6 - w * 5.4, Math.cos(b) * 0.64); } }
  const pg = new T.Mesh(merge(props), solid); pg.castShadow = pg.receiveShadow = q > 0; group.add(pg); const glow = new T.InstancedMesh(new T.SphereGeometry(0.15, 8, 6), new T.MeshBasicMaterial({ color: '#ffe9a8' }), lamps.length); lamps.forEach(([x, z], i) => glow.setMatrixAt(i, mat4(x, 1.3, z))); glow.computeBoundingSphere(); group.add(glow);
  // ---- เกาะลอยมีเจดีย์และน้ำตก ----
  const far: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [], fallsM: T.Matrix4[] = []; for (const [ix, iy, iz, s] of [[-58, 9, -112, 1.15], [54, 13, -128, 1.3], [-48, 16, -40, 0.8], [60, 6, -58, 0.9]]) {
    const b = new T.Matrix4().compose(new T.Vector3(ix, iy, iz), new T.Quaternion(), new T.Vector3(s, s, s)), put = (g: T.BufferGeometry, c: string, m: T.Matrix4) => far.push({ g, c, m: b.clone().multiply(m) }), under = new T.ConeGeometry(9, 15, 11, 5), p = under.attributes.position; for (let i = 0; i < p.count; i++) { const n = 0.72 + 0.6 * noise(p.getX(i) * 0.6 + 40, p.getY(i) * 0.5 + p.getZ(i) * 0.5 + 40); p.setXYZ(i, p.getX(i) * n, p.getY(i), p.getZ(i) * n); } under.computeVertexNormals();
    put(under, '#aab7c6', mat4(0, -7.4, 0, Math.PI)); put(new T.SphereGeometry(8.6, 14, 6, 0, 7, 0, 1.4).scale(1, 0.2, 1), '#7fae6a', mat4(0, 0, 0)); for (let i = 0; i < 4; i++) { const w = 4.6 - i * 0.85; put(new T.CylinderGeometry(w * 0.48, w * 0.5, 2, 8), '#c2604a', mat4(0, 2.4 + i * 2.7, 0)); put(new T.CylinderGeometry(w * 0.3, w * 0.9, 0.85, 8), '#2f8488', mat4(0, 3.8 + i * 2.7, 0)); } put(new T.ConeGeometry(0.28, 3, 6), '#e8bb4e', mat4(0, 14.2, 0)); for (let i = 0; i < 6; i++) { const a = i * 1.05 + ix; put(new T.IcosahedronGeometry(1.5, 1).scale(1, 0.6, 1), '#3f8f63', mat4(Math.cos(a) * 5.4, 2.4, Math.sin(a) * 5.4)); }
    fallsM.push(b.clone().multiply(mat4(ix > 0 ? -6.2 : 6.2, -10, 4.4, 0, ix > 0 ? -0.8 : 0.8, 0, 1.7, 22, 1)));
  }
  group.add(new T.Mesh(merge(far), new T.MeshLambertMaterial({ vertexColors: true })));
  const falls = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: u.t, m: { value: seaM.uniforms.m.value } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t; uniform sampler2D m; void main(){ float a = texture2D(m, vec2(u.x * .4, u.y * 1.2 + t * .22)).g; gl_FragColor = vec4(vec3(.86, .95, 1.) + a * .15, (.45 + a * .8) * smoothstep(0., .35, u.x) * smoothstep(1., .65, u.x) * smoothstep(0., .55, u.y)); }' }), fallsM.length); fallsM.forEach((m, i) => falls.setMatrixAt(i, m)); falls.frustumCulled = false; group.add(falls);
  // ---- ก้อนเมฆริมผา ----
  const n = [22, 34, 44][q], mp: [number, number, number, number][] = [], mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0.72, color: DAY.mist, fog: false }), n); for (let i = 0; i < n; i++) { const z = 20 + LEAD - (i / n) * (165 + LEAD), sd = i % 2 ? 1 : -1; mp.push([center(z) + sd * (17 + rnd() * 30 + (z < -76 ? 13 : 0)), SEA + 0.6 + rnd() * 2.6, z, 14 + rnd() * 16]); } mist.frustumCulled = false; mist.renderOrder = 1; group.add(mist);
  // ---- ละอองทองลอยขึ้น ตอนพายุกลายเป็นฝนเฉียง ----
  const N = [90, 220, 360][q], fl = new T.InstancedBufferGeometry(), base = new T.PlaneGeometry(1, 1); fl.index = base.index; fl.attributes.position = base.attributes.position; const sd = new Float32Array(N * 4); for (let i = 0; i < sd.length; i++) sd[i] = rnd(); fl.setAttribute('s', new T.InstancedBufferAttribute(sd, 4)); fl.instanceCount = N;
  const rain = { value: 0 }, fu = { t: u.t, c: { value: new T.Vector3() }, k: rain }, fall = new T.Mesh(fl, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fu, vertexShader: 'attribute vec4 s; uniform float t, k; uniform vec3 c; varying float a; varying vec2 u; void main(){ u = position.xy * 2.; vec3 b = vec3(26., 12., 26.), g = vec3(t * .5 + sin(t * .7 + s.w * 40.), t * (.25 + s.w * .3), t * .3), w = vec3(t * 5., -t * (17. + s.w * 5.), t * 1.5); vec3 p = s.xyz * b + mix(g, w, step(.5, k)); p = mod(p - c, b) - b * vec3(.5, .15, .5) + c; a = smoothstep(1.5, 4., distance(p, c)) * mix(.75, .5, k) * abs(k * 2. - 1.); vec4 v = viewMatrix * vec4(p, 1.); vec2 z = mix(vec2(.05) * (.6 + s.w), vec2(.022, .75), step(.5, k)); v.xy += position.xy * z + vec2(position.y * .2 * step(.5, k), 0.); gl_Position = projectionMatrix * v; }', fragmentShader: 'varying float a; varying vec2 u; uniform float k; void main(){ float d = mix(smoothstep(1., .2, length(u)), 1. - abs(u.x), step(.5, k)); gl_FragColor = vec4(mix(vec3(1., .93, .66), vec3(.78, .87, 1.), k), a * d); }' })); fall.frustumCulled = false; fall.renderOrder = 6; group.add(fall);
  const gate = gateMesh(u); group.add(gate); let gz = NaN, ga = 0, dim = 0, goal = 0; const v = new T.Vector3(), a = new T.Color(), b = new T.Color(), mix = (c: T.Color, k: 'fog' | 'sky' | 'soil' | 'sun' | 'mist') => c.copy(a.set(DAY[k])).lerp(b.set(STORM[k]), dim);
  const shade = () => { storm.value = rain.value = dim; mix(fog.color, 'fog'); mix(hemi.color, 'sky'); mix(hemi.groundColor, 'soil'); mix(sun.color, 'sun'); mix(tint.value, 'mist'); mix((mist.material as T.MeshBasicMaterial).color, 'mist'); hemi.intensity = DAY.hemi + (STORM.hemi - DAY.hemi) * dim; sun.intensity = DAY.dir + (STORM.dir - DAY.dir) * dim; };
  const sight = horizon(group);
  return {
    group, fog, sun,
    night(on, now) { goal = on ? 1 : 0; if (now && dim !== goal) { dim = goal; shade(); } },
    setGate(z) { const ok = Number.isFinite(z) && z > ARENA.z + 5 && z < START_Z; if (ok) { gz = z; gate.position.set(pathX(z), 0, z); gate.scale.x = (pathHalf(z) * 2 + 2) / 22; } ga = ok ? 1 : 0; },
    update(dt, cam, focus) {
      sight(focus.z);
      if (dim !== goal) { dim = goal > dim ? Math.min(goal, dim + dt / 2.5) : Math.max(goal, dim - dt / 2.5); shade(); }
      u.t.value += dt; wind.t = u.t.value; const m = gate.material as T.ShaderMaterial; m.uniforms.a.value += (ga - m.uniforms.a.value) * Math.min(1, dt * 4); gate.visible = m.uniforms.a.value > 0.02 && !Number.isNaN(gz);
      cam.getWorldPosition(v); fu.c.value.copy(v); focusD.value = v.distanceTo(focus); sun.target.position.set(focus.x, 0, focus.z); sun.position.copy(sunDir).multiplyScalar(45).add(sun.target.position);
      mp.forEach(([x, y, z, s], i) => { dummy.position.set(x + Math.sin(u.t.value * 0.05 + i) * 3, y, z); dummy.quaternion.copy(cam.quaternion); dummy.scale.set(s, s * 0.42, 1); dummy.updateMatrix(); mist.setMatrixAt(i, dummy.matrix); }); mist.instanceMatrix.needsUpdate = true;
    },
    dispose() { disposeAll(group); },
  };
}
