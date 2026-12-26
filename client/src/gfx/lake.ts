import * as T from 'three';
import { ARENA, LEAD, START_Z, pathHalf, pathX } from '../../../shared/world';
import { wind } from './cloth';
import { bakeSky, disposeAll, fbm, horizon, mat4, merge, noise, puff, rng, rockGeo, sstep, type Quality } from './env';
import { mason } from './mason';
import { toon } from './toon';
import { blossomTex, groundMist, meadow } from './atmos';
import { edge, gateMesh, maple, seeThrough, windy, type Valley } from './valley';

const dummy = new T.Object3D(), col = new T.Color();
/** ความสูงของกองหิมะ ตรงทางเดินอยู่ใต้ผิวน้ำแข็ง (y = 0) */
function snow(x: number, z: number) {
  const d = edge(x, z), n = fbm(x * 0.09 + 11, z * 0.09 + 52); if (d < -1.2) return -0.3;
  const bank = sstep(-0.9 + n, 4.2, d) * (0.75 + n * 1.5), out = sstep(6 + n * 7, 12 + n * 7, d) * 2.4, isle = sstep(0.56, 0.7, fbm(x * 0.035 + 3, z * 0.035 + 7)) * sstep(12, 20, d) * 5;
  return -0.3 + bank - out + isle;
}
/** ลายน้ำแข็ง R = รอยแตก G = หิมะบาง B = ความขุ่น ต่อขอบได้ทุกด้าน */
function iceTex() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!, r = rng(23); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'lighter';
  const tile = (f: () => void) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { x.save(); x.translate(a, b); f(); x.restore(); } };
  for (let i = 0; i < 124; i++) { const px = r() * N, py = r() * N, s = 24 + r() * 70, ch = i % 2 ? '0,255,0' : '0,0,255', a = 0.1 + r() * 0.22; tile(() => { const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(${ch},${a})`); g.addColorStop(1, `rgba(${ch},0)`); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); }); }
  const crack = (px: number, py: number, a: number, len: number, w: number, depth: number) => { const pts: [number, number][] = [[px, py]]; for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 15; py += Math.sin(a) * 15; pts.push([px, py]); if (depth && r() < 0.28) crack(px, py, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.5, w * 0.6, depth - 1); } tile(() => { x.strokeStyle = 'rgba(255,0,0,.85)'; x.lineWidth = w; x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); x.strokeStyle = 'rgba(255,0,0,.13)'; x.lineWidth = w * 6; x.stroke(); }); };
  for (let i = 0; i < 9; i++) crack(r() * N, r() * N, r() * 6.28, 12, 1.7, 2);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}
/** วงจันทร์เรืองแสงกลางลานบอส: ข้างขึ้นข้างแรม 12 ดวง กับหางเก้าเส้นม้วนออกจากกลาง */
function sigil() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!; x.translate(512, 512); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round';
  for (const [a, w] of [[500, 5], [484, 2], [372, 3], [130, 4], [118, 2]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, a, 0, 7); x.stroke(); }
  for (let i = 0; i < 12; i++) { x.save(); x.rotate((i * Math.PI) / 6); x.translate(0, -428); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 30, 0, 7); x.stroke(); const k = Math.cos((i * Math.PI) / 6); x.beginPath(); x.arc(0, 0, 25, -Math.PI / 2, Math.PI / 2, i > 6); x.ellipse(0, 0, Math.abs(k) * 25, 25, 0, Math.PI / 2, -Math.PI / 2, i > 6 ? k > 0 : k < 0 ? false : true); x.fill(); x.restore(); }
  for (let i = 0; i < 9; i++) { x.save(); x.rotate((i * Math.PI * 2) / 9); x.lineWidth = 3; x.beginPath(); x.moveTo(0, -134); x.bezierCurveTo(96, -190, 96, -290, 4, -352); x.bezierCurveTo(28, -290, 22, -210, -26, -138); x.stroke(); x.globalAlpha = 0.22; x.fill(); x.globalAlpha = 1; x.restore(); }
  x.beginPath(); x.arc(0, 0, 74, 0.6, 5.1); x.arc(26, -10, 62, 4.75, 0.95, true); x.fill(); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
/** กอผลึกน้ำแข็ง */
function shards(seed: number) {
  const r = rng(seed), l: { g: T.BufferGeometry; m: T.Matrix4 }[] = []; for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = i ? 0.25 + r() * 0.45 : 0, h = i ? 0.6 + r() * 1 : 2.2, w = i ? 0.16 + r() * 0.16 : 0.32; l.push({ g: merge([{ g: new T.CylinderGeometry(w, w * 1.15, h, 6, 1, true), m: mat4(0, h / 2, 0) }, { g: new T.ConeGeometry(w, w * 2.1, 6), m: mat4(0, h + w * 1.05, 0) }]), m: mat4(Math.cos(a) * d, -0.2, Math.sin(a) * d, Math.sin(a) * d * 0.9, r() * 3, -Math.cos(a) * d * 0.9) }); }
  return merge(l);
}
/** สนคลุมหิมะ */
function pine() {
  const l: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [{ g: new T.CylinderGeometry(0.1, 0.2, 1.6, 6), c: '#3b3a55', m: mat4(0, 0.6, 0) }]; for (let i = 0; i < 5; i++) { const w = 1.55 - i * 0.28, y = 1.25 + i * 0.82, g = new T.ConeGeometry(w, 1.25, 9, 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < -0.5) { const o = k % 2 ? 1.12 : 0.82; p.setXYZ(k, p.getX(k) * o, p.getY(k) - (k % 2 ? 0.16 : 0), p.getZ(k) * o); } g.computeVertexNormals(); l.push({ g, c: '#2c4d74', m: mat4(0, y, 0, 0, i * 0.7) }, { g: g.clone(), c: '#dbe8fb', m: mat4(0, y + 0.13, 0, 0, i * 0.7, 0, 0.86, 0.92) }); } return merge(l);
}

/** ทะเลสาบจันทร์เยือกแข็ง: ทางเดินน้ำแข็งสะท้อนฟ้า กองหิมะ ต้นเหมยหิมะ และผลึกน้ำแข็ง */
export function buildLake(r: T.WebGLRenderer, q: Quality): Valley {
  const focusD = { value: 9 }, group = new T.Group(), rnd = rng(131), u = { t: { value: 0 } }, sunDir = new T.Vector3(-0.5, 0.72, -0.32), moon = new T.Vector3(0.1, 0.36, -0.93);
  const dome = bakeSky(r, { top: '#0a1550', mid: '#2c56b8', low: '#b9a8ee', sun: moon, sunColor: '#8fb8ff', cloud: '#7f9fd8', mountFar: '#7698d2', mountNear: '#27396f', sea: '#5478b8', stars: 1, moon: 2.1, peaks: 0.62 }, q); group.add(dome); const sky = (dome.material as T.ShaderMaterial).uniforms.m.value as T.Texture;
  const fog = new T.Fog('#8f9fe0', 28, 145);
  group.add(new T.HemisphereLight('#d3e2ff', '#6f7fc4', 1.8)); const sun = new T.DirectionalLight('#dfe6ff', 1.75); sun.position.copy(sunDir).multiplyScalar(40); group.add(sun, sun.target); const warm = new T.DirectionalLight('#ffd9c4', 0.55); warm.position.set(8, 6, 14); group.add(warm);
  if (q) { sun.castShadow = true; sun.shadow.mapSize.setScalar(q === 2 ? 2048 : 1024); const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 85; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; }
  // ---- ผิวน้ำแข็ง ----
  const iceM = new T.MeshLambertMaterial(); iceM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uIce: { value: iceTex() }, uSky: { value: sky } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uIce, uSky; float gI; vec3 gK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 k = texture2D(uIce, vW.xz / 15.).rgb, k2 = texture2D(uIce, vW.zx / 47. + .3).rgb; gK = k; float sn = smoothstep(.62, 1.02, k2.g + k.g * .45); gI = 1. - sn * .85; diffuseColor.rgb = mix(mix(vec3(.035,.10,.24), vec3(.11,.28,.50), k.b * 1.2), vec3(.55,.68,.90), sn * .8) + vec3(.45,.62,.8) * k.r * gI * .55; }`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vW - cameraPosition), n = normalize(vec3((gK.b - .4) * .10 + gK.r * .05, 1., (gK.g - .4) * .10)), d = reflect(V, n); vec2 p = vec2(fract(atan(d.x, d.z) / 6.28318), asin(clamp(d.y, -1., 1.)) / 3.14159 + .5); vec3 sk = min(textureLod(uSky, p, 0.).rgb, vec3(.34, .50, .80)); // จันทร์สะท้อนเป็นแสงฟ้าจางๆ ไม่เป็นปื้นขาว
        float f = .16 + .74 * pow(1. - max(0., dot(-V, n)), 2.6); outgoingLight = mix(outgoingLight, sk, f * gI * (1. - gK.r * .5)); }
      #include <opaque_fragment>`);
  };
  const ice = new T.Mesh(new T.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), iceM); ice.position.set(0, 0, -60); ice.receiveShadow = q > 0; group.add(ice);
  const mark = new T.MeshBasicMaterial({ map: sigil(), color: '#7fd0ff', transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), disc = new T.Mesh(new T.CircleGeometry(13, 64).rotateX(-Math.PI / 2), mark); disc.position.set(ARENA.x, 0.012, ARENA.z); group.add(disc);
  // ---- กองหิมะ ----
  const X = q ? 104 : 72, Z = q ? 239 : 165, W = 110, z0 = 32 + LEAD, z1 = -150, tg = new T.BufferGeometry(), tp: number[] = [], tc: number[] = [], ti: number[] = [], lit = new T.Color('#eaf2ff'), shade = new T.Color('#9db9e8'), stone = new T.Color('#56678f');
  for (let i = 0; i <= Z; i++) for (let j = 0; j <= X; j++) { const z = z0 + ((z1 - z0) * i) / Z, s = (j / X) * 2 - 1, cx = pathX(Math.max(ARENA.z, Math.min(START_Z, z))), x = cx + Math.sign(s) * Math.pow(Math.abs(s), 1.45) * (W / 2), y = snow(x, z); tp.push(x, y, z); const st = Math.max(Math.abs(snow(x + 0.7, z) - snow(x - 0.7, z)), Math.abs(snow(x, z + 0.7) - snow(x, z - 0.7))) / 1.4; col.copy(lit).lerp(shade, noise(x * 0.35, z * 0.35) * 0.6 + sstep(0.35, -0.1, y) * 0.5).lerp(stone, sstep(0.6, 1.1, st)); tc.push(col.r, col.g, col.b); if (i < Z && j < X) { const k = i * (X + 1) + j; ti.push(k, k + 1, k + X + 1, k + 1, k + X + 2, k + X + 1); } }
  tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeVertexNormals(); const land = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); land.receiveShadow = q > 0; group.add(land); land.userData.rows = { z0, z1, n: Z, each: X * 6 };
  const place = (geo: T.BufferGeometry, m: T.Material, list: T.Matrix4[], colors?: T.Color[], shadow = true) => { const o = new T.InstancedMesh(geo, m, Math.max(1, list.length)); o.count = list.length; list.forEach((k, i) => { o.setMatrixAt(i, k); if (colors) o.setColorAt(i, colors[i]); }); o.castShadow = shadow && q > 0; o.receiveShadow = q > 0; group.add(o); return o; };
  /** ด้านหลังลานเปิดโล่งให้เห็นจันทร์ */
  const view = (x: number, z: number) => z < ARENA.z - 8 && Math.abs(x - ARENA.x) < 13 + (ARENA.z - z) * 0.5, center = (z: number) => pathX(Math.max(ARENA.z, Math.min(START_Z, z)));
  // ---- ต้นเหมยหิมะและต้นสน ----
  const lt = blossomTex(), leafM = seeThrough(windy(new T.MeshLambertMaterial({ map: lt, alphaTest: 0.4, side: T.DoubleSide, vertexColors: true, emissive: '#4a3a78', emissiveMap: lt }), 0.012, 'leaf', u), focusD), barkM = seeThrough(new T.MeshLambertMaterial({ vertexColors: true }), focusD), tints = ['#ffb3dc', '#d9b8ff', '#ff9fd0', '#e6dcff', '#ffc4de', '#b9c8ff'].map((c) => new T.Color(c)), spots: [number, number][] = [];
  for (let i = 0; i < 1240 && spots.length < (q ? 108 : 66); i++) { const z = 24 + LEAD - rnd() * (158 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (8.5 + Math.pow(rnd(), 1.4) * 26 + (Math.abs(z - ARENA.z) < 21 ? 12 : 0)), d = edge(x, z); if (d < 2 || snow(x, z) < 0.35 || view(x, z) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 4)) continue; spots.push([x, z]); }
  for (let v = 0; v < 2; v++) { const t = maple(31 + v * 7, q === 2 ? 34 : q ? 26 : 17), ms: T.Matrix4[] = [], cs: T.Color[] = []; spots.forEach(([x, z], i) => { if (i % 3 !== v) return; ms.push(mat4(x, snow(x, z) - 0.1, z, 0, rnd() * 6.28, 0, 0.95 + rnd() * 0.65)); cs.push(tints[(rnd() * tints.length) | 0]); }); place(t.trunk, barkM, ms); const l = place(t.leaves, leafM, ms, cs); if (q) l.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lt, alphaTest: 0.45, side: T.DoubleSide }); l.receiveShadow = false; }
  place(pine(), barkM, spots.filter((_, i) => i % 3 === 2).map(([x, z]) => mat4(x, snow(x, z) - 0.2, z, 0, rnd() * 6.28, 0, 1 + rnd() * 0.75)));
  { const f = meadow({ n: [170, 420, 700][q], y: snow, edge, where: () => 0.8, seed: 47, size: 0.85, low: 0.05, tip: '#ffffff', base: '#8fd0ff', stem: '#6f93d8', glow: '#2c4684', u, focus: focusD, tints: ['#e9f3ff', '#cfe0ff', '#ffd4f0', '#d9ccff'] }); group.add(f, groundMist(u, q, { y: (x, z) => Math.max(0, snow(x, z)), at: () => ['#a9baf4', 0.3] })); }
  // ---- ผลึกและหิน ----
  const gem = seeThrough(toon({ color: '#fff', flat: true, rim: '#dff4ff', rimGain: 0.8, rimPower: 1.8, paint: 'diffuseColor.rgb = mix(vec3(.10,.26,.62), vec3(.50,.80,1.), smoothstep(-.1, 2.2, p.y));', lit: 'glow = vec3(.08,.30,.62) * smoothstep(-.2, 1.6, p.y);' }), focusD), gems: T.Matrix4[][] = [[], []], rocks: T.Matrix4[] = [];
  for (let i = 0; i < 360 && gems[0].length + gems[1].length < (q ? 82 : 50); i++) { const z = 14 + LEAD - rnd() * (134 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (7 + rnd() * 13 + (Math.abs(z - ARENA.z) < 20 ? 11 : 0)), d = edge(x, z); if (d < 0.7 || d > 14 || view(x, z)) continue; gems[i % 2].push(mat4(x, Math.max(-0.1, snow(x, z)), z, (rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3, 0.3 + rnd() * (d > 3 ? 1.1 : 0.4))); }
  for (let i = 0; i < 11; i++) { const an = (i / 11) * 6.283 + 0.29; if (Math.cos(an) > 0.86) continue; gems[i % 2].push(mat4(ARENA.x + Math.sin(an) * 21, 0.1, ARENA.z + Math.cos(an) * 21, 0, i * 2, 0, [2.5, 1.5, 2, 1.2][i % 4] * (Math.cos(an) < -0.75 ? 0.6 : 1))); }
  place(shards(3), gem, gems[0]); place(shards(8), gem, gems[1]);
  for (let i = 0; i < 124; i++) { const z = 20 + LEAD - rnd() * (150 + LEAD), sd = rnd() < 0.5 ? -1 : 1, x = center(z) + sd * (8 + rnd() * 20 + (Math.abs(z - ARENA.z) < 20 ? 11 : 0)), d = edge(x, z), y = snow(x, z); if (d < 1.4 || y < -0.1) continue; const s = 0.4 + rnd() * (d > 5 ? 2 : 0.7); rocks.push(mat4(x, y - s * 0.1, z, rnd() * 0.4, rnd() * 6, 0, s, s * 0.8, s)); }
  const rg = rockGeo(6, 2), rn = rg.attributes.normal, rc = new Float32Array(rn.count * 3); for (let i = 0; i < rn.count; i++) { col.set('#5c6d99').lerp(lit, sstep(0.3, 0.6, rn.getY(i))); rc.set([col.r, col.g, col.b], i * 3); } rg.setAttribute('color', new T.BufferAttribute(rc, 3)); place(rg, barkM, rocks);
  // ---- ซุ้มประตูและโคมหิน ----
  const { props, paifang, lantern } = mason({ st: '#aebbd8', stD: '#dfe9fb', roof: '#d3e2fa', wood: '#3a4d8c', gold: '#c7d8f2', beam: '#24356e', sign: '#101c44' }); paifang(LEAD - 9); paifang(-6.5); paifang(-82); const lamps: [number, number][] = []; for (let z = 2 + LEAD - 1; z > -80; z -= 11) for (const s of [-1, 1]) { const x = pathX(z) + s * (pathHalf(z) - 0.35); lamps.push([x, z]); lantern(x, z); }
  const pg = new T.Mesh(merge(props), barkM); pg.castShadow = pg.receiveShadow = q > 0; group.add(pg); const glow = new T.InstancedMesh(new T.SphereGeometry(0.15, 8, 6), new T.MeshBasicMaterial({ color: '#9fe4ff' }), lamps.length); lamps.forEach(([x, z], i) => glow.setMatrixAt(i, mat4(x, 1.3, z))); glow.computeBoundingSphere(); group.add(glow);
  // แสงโคมสะท้อนเป็นทางบนน้ำแข็ง
  const pool = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: puff(), color: '#58b8ff', transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), lamps.length); lamps.forEach(([x, z], i) => pool.setMatrixAt(i, mat4(x, 0.014, z, 0, i, 0, 5))); pool.computeBoundingSphere(); group.add(pool);
  // ---- วังน้ำแข็งไกล หมอก แสงเหนือ ----
  const far: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = []; for (const [px, pz, n, w0] of [[0, 0, 6, 6], [-11, 4, 4, 4], [11, 3, 4, 4.2]]) { for (let i = 0; i < n; i++) { const w = w0 - i * 0.7; far.push({ g: new T.CylinderGeometry(w * 0.5, w * 0.52, 2.3, 8), c: '#8fb0e6', m: mat4(px, i * 3, pz) }, { g: new T.CylinderGeometry(w * 0.32, w * 0.88, 0.9, 8), c: '#e6f0ff', m: mat4(px, i * 3 + 1.55, pz) }); } far.push({ g: new T.ConeGeometry(0.35, 4, 6), c: '#cfe6ff', m: mat4(px, n * 3 + 1, pz) }); }
  const palace = new T.Mesh(merge(far), new T.MeshLambertMaterial({ vertexColors: true })); palace.position.set(-52, 5, -128); palace.scale.setScalar(1.3); group.add(palace); const hill = new T.Mesh(rockGeo(8, 3), new T.MeshLambertMaterial({ color: '#8ea9dc' })); hill.position.set(-52, -8, -128); hill.scale.set(27, 14, 18); group.add(hill);
  const mp: [number, number, number, number][] = [], mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0.3, color: '#cfe2ff', fog: false }), 30); for (let i = 0; i < 30; i++) { const z = 14 + LEAD - rnd() * (160 + LEAD), sd = i % 2 ? 1 : -1; mp.push([center(z) + sd * (18 + rnd() * 30), 0.6 + rnd() * 1.6, z, 14 + rnd() * 16]); } mist.frustumCulled = false; mist.renderOrder = 1; group.add(mist);
  const aur = new T.Mesh(new T.CylinderGeometry(150, 150, 62, 48, 1, true, Math.PI * 0.62, Math.PI * 0.8), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { t: u.t }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float t; float w(float x){ return sin(x) * .5 + sin(x * 2.3 + 1.7) * .3 + sin(x * 5.1 + .6) * .2; }
    void main(){ vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { float f = float(i), b = .22 + f * .2 + .11 * w(u.x * (9. + f * 5.) + t * (.07 + f * .04) + f * 3.), y = (u.y - b) / (.5 - f * .1), ray = .62 + .38 * w(u.x * (90. + f * 40.) + t * .4 + f * 7.); float a = smoothstep(0., .05, y) * pow(max(0., 1. - y), 2.4) * ray; c += mix(vec3(.12, .85, .72), vec3(.45, .3, 1.), smoothstep(.05, .6, y)) * a * (.42 - f * .12); } gl_FragColor = vec4(c * smoothstep(0., .16, u.x) * smoothstep(1., .84, u.x), 1.); }` })); aur.renderOrder = -5; aur.frustumCulled = false; group.add(aur);
  // ---- หิมะโปรย ----
  const N = [120, 300, 480][q], fl = new T.InstancedBufferGeometry(), base = new T.CircleGeometry(0.03, 6); fl.index = base.index; fl.attributes.position = base.attributes.position; const sd = new Float32Array(N * 4); for (let i = 0; i < sd.length; i++) sd[i] = rnd(); fl.setAttribute('s', new T.InstancedBufferAttribute(sd, 4)); fl.instanceCount = N;
  const fu = { t: u.t, c: { value: new T.Vector3() } }, fall = new T.Mesh(fl, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fu, vertexShader: 'attribute vec4 s; uniform float t; uniform vec3 c; varying float k; void main(){ vec3 b = vec3(26., 12., 26.); vec3 p = s.xyz * b + vec3(t * (.5 + s.w * .4), -t * (.7 + s.w * .7), t * .25); p.x += sin(t * .9 + s.w * 40.) * .5; p = mod(p - c, b) - b * vec3(.5, .08, .5) + c; k = smoothstep(1.2, 4., distance(p, c)); vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.6 + s.w * 1.1); gl_Position = projectionMatrix * v; }', fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(.93, .97, 1., .85 * k); }' })); fall.frustumCulled = false; fall.renderOrder = 6; group.add(fall);
  const gate = gateMesh(u); group.add(gate); let gz = NaN, ga = 0; const v = new T.Vector3();
  const sight = horizon(group);
  return {
    group, fog, sun,
    setGate(z) { const ok = Number.isFinite(z) && z > ARENA.z + 5 && z < START_Z; if (ok) { gz = z; gate.position.set(pathX(z), 0, z); gate.scale.x = (pathHalf(z) * 2 + 2) / 22; } ga = ok ? 1 : 0; },
    update(dt, cam, focus) {
      sight(focus.z);
      u.t.value += dt; wind.t = u.t.value; const m = gate.material as T.ShaderMaterial; m.uniforms.a.value += (ga - m.uniforms.a.value) * Math.min(1, dt * 4); gate.visible = m.uniforms.a.value > 0.02 && !Number.isNaN(gz); mark.opacity = 0.42 + 0.12 * Math.sin(u.t.value * 1.1);
      cam.getWorldPosition(v); fu.c.value.copy(v); aur.position.set(v.x, 46, v.z); focusD.value = v.distanceTo(focus); sun.target.position.set(focus.x, 0, focus.z); sun.position.copy(sunDir).multiplyScalar(45).add(sun.target.position);
      mp.forEach(([x, y, z, s], i) => { dummy.position.set(x + Math.sin(u.t.value * 0.05 + i) * 3, y, z); dummy.quaternion.copy(cam.quaternion); dummy.scale.set(s, s * 0.28, 1); dummy.updateMatrix(); mist.setMatrixAt(i, dummy.matrix); }); mist.instanceMatrix.needsUpdate = true;
    },
    dispose() { disposeAll(group); },
  };
}
