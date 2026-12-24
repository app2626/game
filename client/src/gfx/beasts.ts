import * as T from 'three';
import type { EnemyKind } from '../../../shared/data';
import { GLSL_N3, fbm, mat4, merge, rng, softDot } from './env';
import { setFlash, toon } from './toon';

type P3 = [number, number, number];
interface Cap { a: P3; b: P3; ra: number; rb: number; bone: number }

/** ปั้นผิวจากแท่งกลมหลายแท่งที่หลอมรวมกัน (surface nets) แล้วผูกกระดูกให้อัตโนมัติ */
function sculpt(caps: Cap[], cell: number, k: number, rough: number): T.BufferGeometry {
  const lo: P3 = [9, 9, 9], hi: P3 = [-9, -9, -9];
  for (const c of caps) for (const [p, r] of [[c.a, c.ra], [c.b, c.rb]] as [P3, number][]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r - cell * 2); hi[i] = Math.max(hi[i], p[i] + r + cell * 2); }
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), F = new Float32Array(n[0] * n[1] * n[2]).fill(9);
  const dist = (c: Cap, x: number, y: number, z: number) => { const bx = c.b[0] - c.a[0], by = c.b[1] - c.a[1], bz = c.b[2] - c.a[2], px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9))); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (c.ra + (c.rb - c.ra) * t); };
  for (const c of caps) { // คำนวณเฉพาะกล่องรอบแท่ง
    const R = Math.max(c.ra, c.rb) + k * 2 + cell, a = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(c.a[i], c.b[i]) - R - lo[i]) / cell))), b = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((Math.max(c.a[i], c.b[i]) + R - lo[i]) / cell)));
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) { const i = x + n[0] * (y + n[1] * z), d = dist(c, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell), f = F[i], h = Math.max(k - Math.abs(d - f), 0) / k; F[i] = Math.min(d, f) - h * h * k * 0.25; }
  }
  if (rough) for (let i = 0; i < F.length; i++) if (F[i] < 0.2) { const x = i % n[0], y = Math.floor(i / n[0]) % n[1], z = Math.floor(i / n[0] / n[1]); F[i] += (fbm(x * cell * 7 + 30, y * cell * 7 + z * cell * 8.3 + 30) - 0.5) * rough; }
  const id = new Int32Array(F.length).fill(-1), pos: number[] = [], ix: number[] = [], st = [1, n[0], n[0] * n[1]];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const i = x + st[1] * y + st[2] * z; let c = 0, sx = 0, sy = 0, sz = 0;
    for (let ax = 0; ax < 3; ax++) for (let e = 0; e < 4; e++) { const o = [0, 0, 0], u = (ax + 1) % 3, w = (ax + 2) % 3; o[u] = e & 1; o[w] = e >> 1; const p = i + o[0] + o[1] * st[1] + o[2] * st[2], f0 = F[p], f1 = F[p + st[ax]]; if (f0 < 0 === f1 < 0) continue; const t = f0 / (f0 - f1); o[ax] = t; sx += o[0]; sy += o[1]; sz += o[2]; c++; }
    if (!c) continue; id[i] = pos.length / 3; pos.push(lo[0] + (x + sx / c) * cell, lo[1] + (y + sy / c) * cell, lo[2] + (z + sz / c) * cell);
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) { const i = x + st[1] * y + st[2] * z; for (let ax = 0; ax < 3; ax++) { const f0 = F[i] < 0, f1 = F[i + st[ax]] < 0; if (f0 === f1) continue; const u = st[(ax + 1) % 3], w = st[(ax + 2) % 3], a = id[i], b = id[i - u], c = id[i - u - w], d = id[i - w]; if (f0) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); } }
  const nv = pos.length / 3, si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const best = new Map<number, number>(); for (const c of caps) { const d = Math.max(0.004, dist(c, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) + 0.05), w = 1 / (d * d * d * d); if (w > (best.get(c.bone) ?? 0)) best.set(c.bone, w); }
    const l = [...best].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0); l.forEach(([b, w], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = w / s; });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---- กระดูกสี่ขา หันไปทาง +z สูงราว 1 หน่วยที่ไหล่ ----
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 't1', 't2', 't3', 't4', 'fl1', 'fl2', 'fl3', 'fr1', 'fr2', 'fr3', 'bl1', 'bl2', 'bl3', 'br1', 'br2', 'br3'] as const;
type Bn = (typeof BN)[number];
const PARENT: Partial<Record<Bn, Bn>> = { hips: 'spine', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', t1: 'hips', t2: 't1', t3: 't2', t4: 't3', fl1: 'chest', fl2: 'fl1', fl3: 'fl2', fr1: 'chest', fr2: 'fr1', fr3: 'fr2', bl1: 'hips', bl2: 'bl1', bl3: 'bl2', br1: 'hips', br2: 'br1', br3: 'br2' };
const legs = (s: number): Partial<Record<Bn, P3>> => { const f = s > 0 ? 'fl' : 'fr', b = s > 0 ? 'bl' : 'br'; return { [f + 1]: [s * 0.24, 0.86, 0.5], [f + 2]: [s * 0.27, 0.48, 0.42], [f + 3]: [s * 0.27, 0.14, 0.5], [b + 1]: [s * 0.2, 0.84, -0.6], [b + 2]: [s * 0.26, 0.52, -0.42], [b + 3]: [s * 0.26, 0.25, -0.76] }; };
const JOINT = { hips: [0, 0.92, -0.45], spine: [0, 0.92, 0], chest: [0, 0.95, 0.35], neck: [0, 1.06, 0.68], head: [0, 1.26, 0.96], jaw: [0, 1.15, 1.04], t1: [0, 0.98, -0.82], t2: [0, 0.86, -1.12], t3: [0, 0.8, -1.42], t4: [0, 0.94, -1.68], ...legs(1), ...legs(-1) } as Record<Bn, P3>;
function beastCaps(wolf: boolean): Cap[] {
  const c: Cap[] = [], add = (bone: Bn, a: P3, b: P3, ra: number, rb: number) => c.push({ a, b, ra, rb, bone: BN.indexOf(bone) }), w = wolf ? 0.8 : 1;
  add('hips', [0, 0.93, -0.7], [0, 0.93, -0.3], 0.23 * w, 0.24 * w); add('spine', [0, 0.92, -0.2], [0, 0.93, 0.15], 0.24 * w, 0.27 * w); add('chest', [0, 0.94, 0.25], [0, 0.95, 0.55], 0.31 * w, 0.33 * w); add('neck', [0, 1.05, 0.62], [0, 1.22, 0.86], 0.27 * w, 0.23 * w);
  add('head', [0, 1.29, 0.93], [0, 1.27, 1.05], 0.215 * w, 0.2 * w); add('head', [0, 1.24, 1.1], [0, 1.18, wolf ? 1.5 : 1.34], 0.14 * w, wolf ? 0.055 : 0.115);
  if (wolf) { add('head', [-0.1, 1.42, 0.9], [-0.13, 1.66, 0.86], 0.07, 0.015); add('head', [0.1, 1.42, 0.9], [0.13, 1.66, 0.86], 0.07, 0.015); } else for (const s of [-1, 1]) { add('head', [s * 0.12, 1.19, 1.08], [s * 0.1, 1.16, 1.2], 0.11, 0.1); add('head', [s * 0.16, 1.44, 0.9], [s * 0.21, 1.55, 0.87], 0.075, 0.045); add('head', [s * 0.09, 1.36, 1.1], [s * 0.14, 1.38, 1.02], 0.05, 0.05); add('neck', [s * 0.17, 1.12, 0.78], [s * 0.23, 0.98, 0.72], 0.13, 0.08); }
  add('jaw', [0, 1.09, 1.0], [0, 1.045, wolf ? 1.4 : 1.27], 0.1 * w, wolf ? 0.04 : 0.075);
  for (const s of [1, -1]) { const f = (s > 0 ? 'fl' : 'fr') as 'fl', b = (s > 0 ? 'bl' : 'br') as 'bl', J = JOINT, lift = (p: P3, dy: number, dz = 0): P3 => [p[0], p[1] + dy, p[2] + dz];
    add(`${f}1`, lift(J[`${f}1`], 0.02), J[`${f}2`], 0.18 * w, 0.115 * w); add(`${f}2`, J[`${f}2`], J[`${f}3`], 0.115 * w, 0.09 * w); add(`${f}3`, lift(J[`${f}3`], -0.05), lift(J[`${f}3`], -0.06, 0.13), 0.1 * w, 0.085 * w);
    add(`${b}1`, J[`${b}1`], J[`${b}2`], 0.21 * w, 0.13 * w); add(`${b}2`, J[`${b}2`], J[`${b}3`], 0.12 * w, 0.075 * w); add(`${b}3`, J[`${b}3`], [s * 0.26, 0.08, -0.68], 0.075 * w, 0.085 * w); add(`${b}3`, [s * 0.26, 0.08, -0.66], [s * 0.26, 0.075, -0.54], 0.09 * w, 0.08 * w); }
  const T4: P3 = [0, 1.2, -1.84], tw = wolf ? 1.5 : 1; add('t1', JOINT.t1, JOINT.t2, 0.09, 0.075 * tw); add('t2', JOINT.t2, JOINT.t3, 0.075 * tw, 0.07 * tw); add('t3', JOINT.t3, JOINT.t4, 0.07 * tw, 0.06 * tw); add('t4', JOINT.t4, T4, 0.06 * tw, wolf ? 0.02 : 0.075); return c;
}
const geoCache = new Map<string, T.BufferGeometry>();
const geo = (k: string, f: () => T.BufferGeometry) => { let g = geoCache.get(k); if (!g) geoCache.set(k, (g = f())); return g; };

const flameMat = (color: string, hot: string) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new T.Color(color) }, h: { value: new T.Color(hot) } },
  vertexShader: 'attribute vec4 o; varying vec2 u; varying float k; uniform float t; void main(){ u = uv; k = o.w; vec4 v = viewMatrix * vec4(o.xyz, 1.); float s = abs(o.w) * (1. + .12 * sin(t * 9. + o.w * 77.)); v.xy += (position.xy + vec2(0., .32)) * vec2(s, s * 1.75); gl_Position = projectionMatrix * v; }',
  fragmentShader: `varying vec2 u; varying float k; uniform float t, a; uniform vec3 c, h; ${GLSL_N3} void main(){ vec2 p = u - vec2(.5, .3); p.x += (n3(vec3(u * vec2(3., 3.) - vec2(0., t * 2.3), k * 40.)) - .5) * .42 * u.y; float n = n3(vec3(u * vec2(5., 4.) - vec2(0., t * 3.2), k * 90.)); float w = .3 * (1. - u.y * .95); float d = length(vec2(p.x / max(.02, w), min(0., p.y) / .22)); float f = smoothstep(1., .25, d + (n - .35) * u.y * 1.7) * smoothstep(1., .55, u.y); gl_FragColor = vec4(mix(c, h, smoothstep(.45, 1., f)) , f * a * .85); }` });

export interface Actor { group: T.Group; pos: T.Vector3; yaw: number; speed: number; dead: boolean; gone: boolean; height: number; radius: number; act(move: string, dur: number): void; hit(): void; die(): void; update(dt: number): void; dispose(): void; phase?: number }

class Quad implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height: number; radius: number; phase = 0;
  private b = {} as Record<Bn, T.Bone>; private mats: T.Material[] = []; private t = Math.random() * 9; private ph = 0; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0; private heat = { value: 0 }; private flames: { m: T.Mesh; at: [T.Object3D, T.Vector3, number][]; buf: T.InstancedBufferAttribute } | null = null;
  private x = { crouch: 0, rear: 0, head: 0, jaw: 0, paw: 0, twist: 0, lift: 0, push: 0 };
  constructor(private wolf: boolean, private scale: number, detail: number) {
    this.height = wolf ? 1.75 * scale : 1.62 * scale; this.radius = wolf ? 0.9 : 2.4;
    const bones = BN.map((n) => { const o = new T.Bone(); o.name = n; this.b[n] = o; return o; }); for (const n of BN) { const p = PARENT[n], a = JOINT[n], q = p ? JOINT[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    const root = new T.Group(); root.add(this.b.spine); root.scale.setScalar(scale); this.group.add(root); root.updateMatrixWorld(true);
    const g = geo(`q${wolf}${detail}`, () => sculpt(beastCaps(wolf), wolf ? (detail ? 0.055 : 0.075) : detail ? 0.036 : 0.055, 0.07, wolf ? 0.07 : 0.085));
    const n = `${GLSL_N3}`, C = wolf ? 'vec3(.25,.75,1.)' : 'vec3(1.,.27,.03)';
    const m = toon({ color: '#fff', flat: true, rim: wolf ? '#9fd8ff' : '#ff6a2a', rimGain: wolf ? 0.5 : 0.6, rimPower: 2.6, uniforms: { uHeat: this.heat }, 
      paint: wolf ? 'float mo = smoothstep(.55, .75, n3(p * 4.) + (p.y - .9) * .25); diffuseColor.rgb = mix(vec3(.13,.14,.19), vec3(.09,.15,.06), mo) * (.72 + .5 * n3(p * 9.));' : 'float st = smoothstep(.1, .3, abs(sin(p.z * 9. + sin(p.y * 5.) * 1.2 + abs(p.x) * 5.))); diffuseColor.rgb = mix(vec3(.006,.004,.006), vec3(.05,.034,.038), st) * (.65 + .7 * n3(p * 11.));',
      lit: `float a = abs(n3(p * ${wolf ? '4.5' : '5.2'}) - .5), b = abs(n3(p * ${wolf ? '9.' : '10.5'} + 7.) - .5); float cr = smoothstep(${wolf ? '.022' : '.036'}, 0., a) + smoothstep(.035, 0., b) * ${wolf ? '.25' : '.6'}; float under = smoothstep(1.15, .5, p.y); glow = ${C} * cr * (${wolf ? '.9' : '1.5'} + uHeat * 2.2) * (.55 + .45 * under) + vec3(1.,.75,.35) * pow(cr, 4.) * ${wolf ? '.0' : '.5'} + ${C} * uHeat * .1;`, name: wolf ? 'wolf' : 'tiger' });
    const ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${n}\nvarying vec3 vRest;`); };
    const sk = new T.SkinnedMesh(g, m); sk.frustumCulled = false; root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones)); this.mats.push(m);
    // ---- เขี้ยว เล็บ ตา แผงหิน ----
    const bone = toon({ color: wolf ? '#b9c2cc' : '#ffe9c9', rimGain: 0.3 }), eye = new T.MeshBasicMaterial({ color: wolf ? '#8fe6ff' : '#ffd24a' }), spike = toon({ color: wolf ? '#59606e' : '#241a1e', rim: wolf ? '#9fd8ff' : '#ff6a2a', rimGain: 1.1, flat: true }); this.mats.push(bone, spike);
    const hang = (bn: Bn, mat: T.Material, l: { g: T.BufferGeometry; m: T.Matrix4 }[]) => { const o = new T.Mesh(merge(l), mat), j = JOINT[bn]; o.geometry.translate(-j[0], -j[1], -j[2]); this.b[bn].add(o); };
    const cone = (r: number, h: number) => new T.ConeGeometry(r, h, 5).translate(0, h / 2, 0), s2 = [-1, 1];
    hang('head', bone, s2.flatMap((s) => (wolf ? [{ g: cone(0.018, 0.09), m: mat4(s * 0.045, 1.14, 1.4, Math.PI) }] : [{ g: cone(0.03, 0.2), m: mat4(s * 0.075, 1.13, 1.36, Math.PI - 0.15) }, { g: cone(0.016, 0.07), m: mat4(s * 0.03, 1.1, 1.4, Math.PI) }])));
    hang('jaw', bone, s2.map((s) => ({ g: cone(wolf ? 0.014 : 0.022, wolf ? 0.06 : 0.11), m: mat4(s * (wolf ? 0.035 : 0.06), 1.07, wolf ? 1.34 : 1.29) })));
    hang('head', eye, s2.map((s) => ({ g: new T.SphereGeometry(0.036, 8, 6).scale(1.35, 0.6, 0.6), m: mat4(s * (wolf ? 0.1 : 0.115), wolf ? 1.33 : 1.315, wolf ? 1.13 : 1.185, 0, s * 0.45, s * 0.35) })));
    for (const l of ['fl3', 'fr3', 'bl3', 'br3'] as Bn[]) { const j = JOINT[l], z = l[0] === 'f' ? j[2] + 0.2 : -0.47; hang(l, bone, [-0.055, 0, 0.055].map((d) => ({ g: cone(0.02, 0.11), m: mat4(j[0] + d, 0.06, z, 1.75) }))); }
    const rd = rng(4), ridge = (bn: Bn, z0: number, z1: number, y: number, n: number, h: number) => hang(bn, spike, Array.from({ length: n * 3 }, (_, i) => { const t = (i / 3) | 0, k = (i % 3) - 1, z = z0 + ((z1 - z0) * (t + 0.5)) / n; return { g: cone(0.05 + rd() * 0.03, h * (k ? 0.65 : 1) * (0.8 + rd() * 0.5)), m: mat4(k * 0.1, y - Math.abs(k) * 0.04, z, -0.65 - rd() * 0.3, 0, -k * 0.5) }; }));
    ridge('hips', -0.75, -0.25, wolf ? 1.08 : 1.13, 3, wolf ? 0.14 : 0.2); ridge('spine', -0.2, 0.25, wolf ? 1.08 : 1.15, 3, wolf ? 0.16 : 0.26); ridge('chest', 0.25, 0.65, wolf ? 1.15 : 1.22, 3, wolf ? 0.2 : 0.34);
    if (!wolf) {
      hang('head', spike, s2.flatMap((s) => [{ g: new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * 0.1, 1.44, 0.98), new T.Vector3(s * 0.2, 1.62, 0.9), new T.Vector3(s * 0.33, 1.72, 0.72), new T.Vector3(s * 0.34, 1.86, 0.6)]), 10, 0.034, 6), m: mat4(0, 0, 0) }, { g: cone(0.034, 0.12), m: mat4(s * 0.34, 1.85, 0.6, -0.4) }]));
      const at: [T.Object3D, T.Vector3, number][] = [], F = (bn: Bn, p: P3, s: number) => at.push([this.b[bn], new T.Vector3(p[0] - JOINT[bn][0], p[1] - JOINT[bn][1], p[2] - JOINT[bn][2]), s]);
      F('t4', [0, 1.24, -1.86], 0.42); F('t3', [0, 0.95, -1.6], 0.26); for (const s of s2) { F('neck', [s * 0.2, 1.18, 0.72], 0.42); F('neck', [s * 0.14, 1.36, 0.8], 0.44); F('chest', [s * 0.28, 1.08, 0.45], 0.36); F('hips', [s * 0.2, 1.05, -0.55], 0.28); } F('chest', [0, 1.28, 0.5], 0.5); F('spine', [0, 1.2, 0.05], 0.4); F('hips', [0, 1.16, -0.5], 0.36); for (const l of ['fl3', 'fr3', 'bl3', 'br3'] as Bn[]) F(l, [JOINT[l][0], 0.16, JOINT[l][2] - 0.04], 0.22);
      const ig = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); ig.index = pl.index; ig.attributes.position = pl.attributes.position; ig.attributes.uv = pl.attributes.uv; const buf = new T.InstancedBufferAttribute(new Float32Array(at.length * 4), 4).setUsage(T.DynamicDrawUsage); ig.setAttribute('o', buf); ig.instanceCount = at.length;
      const fm = new T.Mesh(ig, flameMat('#ff4a0c', '#ffc45a')); fm.frustumCulled = false; fm.renderOrder = 5; this.flames = { m: fm, at, buf }; this.group.add(fm);
    }
    this.root = root; this.group.traverse((o) => { if ((o as T.Mesh).isMesh && o !== this.flames?.m) o.castShadow = true; });
    const sh = new T.Mesh(new T.PlaneGeometry(1.7, 2.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#1a0f14', transparent: true, opacity: 0.45, depthWrite: false })); sh.position.y = 0.012; root.add(sh); this.shade = sh;
  }
  private root: T.Group; private shade: T.Mesh;
  /** ตำแหน่งปาก ใช้พ่นไฟ */
  mouth(o: T.Vector3) { return this.b.jaw.localToWorld(o.set(0, 0, 0.35)); }
  act(move: string, dur: number) { this.move = move; this.mt = 0; this.dur = dur; }
  hit() { this.flash = 0.5; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  update(dt: number) {
    const { b, x } = this; this.t += dt; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur; let g = { crouch: 0, rear: 0, head: 0, jaw: 0.06, paw: 0, twist: 0, lift: 0, push: 0 }, heat = 0, k = 9;
    if (this.move && post < 0.55) {
      const wind = u < 1; heat = wind ? u * u : Math.max(0, 1 - post * 2.5);
      switch (this.move) {
        case 'swipe': g = wind ? { ...g, crouch: 0.1, twist: 0.5, paw: 1.5 * Math.min(1, u * 1.6), rear: 0.18, jaw: 0.35 } : { ...g, twist: -0.65, paw: 0.35, rear: -0.08, push: 0.5, jaw: 0.6 }; if (!wind) k = 26; break;
        case 'leap': if (u < 0.55) g = { ...g, crouch: 0.42, head: -0.2, jaw: 0.3 }; else if (wind) { const a = (u - 0.55) / 0.45; g = { ...g, lift: Math.sin(a * Math.PI) * 1.5, rear: 0.5 - a * 0.9, paw: 0.5, jaw: 0.6 }; k = 30; } else { g = { ...g, crouch: 0.4 * Math.max(0, 1 - post * 2.5), jaw: 0.5 }; k = 24; } break;
        case 'breath': g = wind ? { ...g, head: -0.55, rear: 0.14, jaw: 0.25, crouch: 0.08 } : { ...g, head: 0.28, jaw: 0.75, push: 0.25, crouch: 0.12 }; if (!wind) k = 24; break;
        case 'ringOut': case 'ringIn': g = wind ? { ...g, rear: 0.85 * Math.min(1, u * 1.4), paw: 0.9, jaw: 0.5, head: 0.3 } : { ...g, crouch: 0.34, jaw: 0.7 }; if (!wind) k = 28; break;
        case 'charge': g = wind ? { ...g, crouch: 0.26, head: 0.25, jaw: 0.35, push: -0.25 } : { ...g, jaw: 0.6, push: 0.4 }; if (!wind) k = 24; break;
        case 'roar': g = { ...g, rear: 0.22, head: -0.35 + 0.05 * Math.sin(this.t * 40), jaw: 0.85 }; heat = 1; break;
        case 'claw': g = wind ? { ...g, paw: 1.2, twist: 0.4, rear: 0.2 } : { ...g, paw: 0.2, twist: -0.5, push: 0.3 }; if (!wind) k = 26; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { ...g, crouch: 0.62, head: 0.5, jaw: 0.4 }; k = 5; heat = 1; }
    const s = 1 - Math.exp(-k * dt); for (const i of Object.keys(x) as (keyof typeof x)[]) x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + (this.wolf ? 0 : this.phase * 0.35) - this.heat.value) * Math.min(1, dt * 8);
    const run = Math.min(1, this.speed / 3) * (x.lift > 0.1 ? 0 : 1); this.ph += dt * (4 + this.speed * (this.wolf ? 2 : 1.15)); const br = Math.sin(this.t * 1.8), sw = (o: number) => Math.sin(this.ph + o) * 0.52 * run, up = (o: number) => Math.max(0, Math.cos(this.ph + o)) * 0.75 * run;
    b.spine.position.y = JOINT.spine[1] - x.crouch * 0.62 + x.lift + br * 0.008 + Math.abs(Math.sin(this.ph)) * 0.035 * run; b.spine.position.z = x.push; b.spine.rotation.set(-x.rear, x.twist * 0.35, this.dead ? Math.min(1.2, this.dieT * 1.6) : 0);
    b.hips.rotation.set(x.rear * 0.4 + 0.05 * run * Math.sin(this.ph * 2), 0, 0); b.chest.rotation.set(-0.02 * br - x.rear * 0.25, x.twist * 0.5, 0); b.neck.rotation.set(x.head * 0.6 + 0.03 * br + x.rear * 0.5, x.twist * 0.2 + 0.1 * Math.sin(this.t * 0.6), 0); b.head.rotation.set(x.head * 0.5 + x.rear * 0.4, 0.08 * Math.sin(this.t * 0.9), 0.05 * Math.sin(this.t * 0.7)); b.jaw.rotation.x = x.jaw * 0.75;
    const c = x.crouch, rr = x.rear;
    const F = (l: 'fl' | 'fr', o: number, pw: number) => { b[`${l}1`].rotation.set(-0.95 * c + rr * 0.9 - pw * 0.95 - sw(o), 0, 0); b[`${l}2`].rotation.x = 1.9 * c + pw * 0.35 + up(o) - rr * 0.2; b[`${l}3`].rotation.x = -0.95 * c + pw * 0.45 - up(o) * 0.4; };
    const H = (l: 'bl' | 'br', o: number) => { b[`${l}1`].rotation.set(-1.15 * c + rr * 0.55 - sw(o) - x.lift * 0.3, 0, 0); b[`${l}2`].rotation.x = 1.75 * c + up(o) * 0.9 + x.lift * 0.5; b[`${l}3`].rotation.x = -0.65 * c - up(o) * 0.6; };
    F('fl', 0, x.rear > 0.4 ? x.paw : x.paw * 0.15); F('fr', Math.PI, x.paw); H('bl', Math.PI + 0.5); H('br', 0.5);
    ['t1', 't2', 't3', 't4'].forEach((n, i) => b[n as Bn].rotation.set(0.12 * Math.sin(this.t * 1.5 - i * 0.7) + (i === 0 ? 0.25 * run : 0), 0.28 * Math.sin(this.t * 1.9 - i * 0.8), 0));
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.shade.scale.setScalar(1 - Math.min(0.5, x.lift * 0.3));
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    let fl = this.flash; if (this.dead) { const f = Math.max(0, this.dieT - (this.wolf ? 0.35 : 1.6)) / 0.9; fl = Math.min(1, f * 1.4); this.root.scale.setScalar(this.scale * Math.max(0.001, 1 - f * f)); if (f >= 1) this.gone = true; } for (const m of this.mats) setFlash(m, fl, this.dead ? (this.wolf ? '#bfe9ff' : '#ffb35c') : '#ffffff');
    if (this.flames) { this.group.updateMatrixWorld(true); const v = V, { at, buf, m } = this.flames, sc = this.scale * (1 + this.heat.value * 0.45) * (this.dead ? Math.max(0, 1 - this.dieT * 0.5) : 1); at.forEach(([o, p, z], i) => { v.copy(p).applyMatrix4(o.matrixWorld); buf.setXYZW(i, v.x, v.y, v.z, z * sc + i * 0.0007); }); buf.needsUpdate = true; (m.material as T.ShaderMaterial).uniforms.t.value = this.t; }
  }
  dispose() { this.group.removeFromParent(); this.mats.forEach((m) => m.dispose()); }
}
const V = new T.Vector3();

/** ภูตลอย: ใบไม้ และโคมไฟ */
class Spirit implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 1.75; radius = 0.6; private t = Math.random() * 9; private body = new T.Group(); private arms: T.Object3D[] = []; private tails: T.Object3D[] = []; private mats: T.Material[] = []; private flash = 0; private dieT = 0; private mt = 9; private dur = 1; private lean = 0; private halo: T.Sprite;
  constructor(lamp: boolean) {
    const g = this.group, B = this.body, basic = (c: string) => new T.MeshBasicMaterial({ color: c }); g.add(B);
    const add = (geo: T.BufferGeometry, m: T.Material, p: T.Object3D = B) => { const o = new T.Mesh(geo, m); o.castShadow = !(m as T.MeshBasicMaterial).isMeshBasicMaterial; p.add(o); return o; };
    if (lamp) {
      const paper = toon({ color: '#e2412c', glow: '#8a1c0a', rim: '#ffd08a', rimGain: 0.6, name: 'lamp', paint: 'float rb = smoothstep(.86, 1., abs(cos(atan(p.x, p.z) * 8.))); diffuseColor.rgb *= 1. - .35 * rb;', lit: 'glow = vec3(1.,.42,.1) * smoothstep(.5, 0., abs(p.y - 1.12)) * .55;' }), gold = toon({ color: '#e9bd5a', glow: '#3a2606', rimGain: 0.8 }), dark = basic('#2b0a0a'); this.mats.push(paper, gold);
      add(geo('lampB', () => new T.SphereGeometry(0.46, 18, 12).scale(1, 0.82, 1).translate(0, 1.12, 0)), paper);
      add(geo('lampG', () => merge([{ g: new T.CylinderGeometry(0.24, 0.27, 0.1, 12), m: mat4(0, 1.5, 0) }, { g: new T.CylinderGeometry(0.27, 0.22, 0.1, 12), m: mat4(0, 0.75, 0) }, { g: new T.TorusGeometry(0.08, 0.02, 5, 12), m: mat4(0, 1.62, 0) }, { g: new T.SphereGeometry(0.06, 8, 6), m: mat4(0, 0.66, 0) }])), gold);
      add(geo('lampF', () => merge([...[-1, 1].map((s) => ({ g: new T.CircleGeometry(0.085, 14, 0, Math.PI * 1.15).rotateZ(-0.25 + s * -0.35 + Math.PI), m: mat4(s * 0.17, 1.2, 0.445, -0.1, s * 0.38) })), { g: new T.RingGeometry(0.1, 0.17, 16, 1, Math.PI * 1.08, Math.PI * 0.84), m: mat4(0, 1.13, 0.468) }])), dark); add(geo('lampE', () => merge([-1, 1].map((s) => ({ g: new T.CircleGeometry(0.03, 8), m: mat4(s * 0.17, 1.165, 0.462, -0.1, s * 0.38) })))), basic('#fff3a8'));
      const cloth = toon({ color: '#b3261c', side: T.DoubleSide, glow: '#3d0a05' }); this.mats.push(cloth); for (let i = 0; i < 6; i++) { const h = new T.Group(); h.position.set(Math.sin(i * 1.047) * 0.15, 0.72, Math.cos(i * 1.047) * 0.15); h.rotation.y = i * 1.047; add(geo('lampT', () => new T.PlaneGeometry(0.13, 0.55, 1, 3).translate(0, -0.27, 0)), cloth, h); B.add(h); this.tails.push(h); }
    } else {
      const leaf = toon({ color: '#fff', side: T.DoubleSide, vertexColors: true, rim: '#ffd59a', rimGain: 0.35, glow: '#3a1004' }), wood = toon({ color: '#5a3a2c', rimGain: 0.3 }), mask = toon({ color: '#fbf1de', rimGain: 0.3, glow: '#2e2620' }); this.mats.push(leaf, wood, mask);
      const lf = (s: number) => { const sh = new T.Shape(); for (let k = 0; k <= 10; k++) { const a = -2.8 + (k / 10) * 5.6, r = s * (k % 2 ? 0.5 : 1.05 - Math.abs(k - 5) * 0.06); if (k) sh.lineTo(Math.sin(a) * r, Math.cos(a) * r); else sh.moveTo(Math.sin(a) * r, Math.cos(a) * r); } return new T.ShapeGeometry(sh); };
      add(geo('leafB', () => { const r = rng(6), ps: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [], cs = ['#e8471f', '#f4772c', '#d2321f', '#fba03a', '#b8281c']; for (let l = 0; l < 7; l++) for (let i = 0; i < 11 - l; i++) { const a = ((i + l * 0.5) / (11 - l)) * 6.283 + r() * 0.2, y = 0.4 + l * 0.155, R = 0.46 - l * 0.045; ps.push({ g: lf(0.2 + r() * 0.05), c: cs[(r() * 5) | 0], m: mat4(Math.sin(a) * R, y, Math.cos(a) * R, 0, a).multiply(mat4(0, 0, 0, 2.75 + r() * 0.3, 0, (r() - 0.5) * 0.6)) }); } for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; ps.push({ g: lf(0.22), c: cs[i % 5], m: mat4(Math.sin(a) * 0.17, 1.5, Math.cos(a) * 0.17 - 0.04, 0, a).multiply(mat4(0, 0.05, 0, 0.75, 0, 0)) }); } return merge(ps); }), leaf);
      add(geo('leafH', () => merge([{ g: new T.SphereGeometry(0.27, 12, 9), m: mat4(0, 1.33, 0) }, ...[-1, 1].flatMap((s) => [{ g: new T.CylinderGeometry(0.012, 0.028, 0.42, 5), m: mat4(s * 0.2, 1.72, -0.04, 0, 0, -s * 0.5) }, { g: new T.CylinderGeometry(0.008, 0.014, 0.2, 5), m: mat4(s * 0.33, 1.8, -0.04, 0, 0, -s * 1.3) }])])), wood); add(geo('leafM', () => new T.SphereGeometry(0.235, 16, 10, 0, Math.PI, 0.35, Math.PI * 0.66).scale(1, 1.12, 0.62).translate(0, 1.33, 0.14)), mask);
      add(geo('leafE', () => merge([...[-1, 1].map((s) => ({ g: new T.SphereGeometry(0.045, 8, 6).scale(1.25, 0.72, 0.5), m: mat4(s * 0.09, 1.36, 0.278, 0, s * 0.35, s * -0.35) })), { g: new T.BoxGeometry(0.09, 0.014, 0.02), m: mat4(0, 1.24, 0.285) }])), basic('#2a0d08')); add(geo('leafR', () => merge([-1, 1].map((s) => ({ g: new T.SphereGeometry(0.016, 6, 5), m: mat4(s * 0.092, 1.362, 0.3) })))), basic('#ffb43a')); add(geo('leafK', () => merge([{ g: new T.OctahedronGeometry(0.03).scale(0.7, 1.4, 0.3), m: mat4(0, 1.485, 0.262) }])), basic('#d8321e'));
      for (const s of [-1, 1]) { const h = new T.Group(); h.position.set(s * 0.34, 1.02, 0.08); add(geo('leafA', () => merge([{ g: new T.CylinderGeometry(0.02, 0.035, 0.42, 5), c: '#7a4a34', m: mat4(0, 0, 0.2, Math.PI / 2) }, ...[-0.5, 0, 0.5].map((a) => ({ g: new T.ConeGeometry(0.018, 0.2, 4), c: '#8a5a3e', m: mat4(a * 0.09, 0, 0.48, Math.PI / 2, 0, -a) }))])), wood, h); B.add(h); this.arms.push(h); }
    }
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: softDot(), color: lamp ? '#ff8a3a' : '#ffb35a', transparent: true, opacity: lamp ? 0.5 : 0.16, blending: T.AdditiveBlending, depthWrite: false })); this.halo.scale.setScalar(lamp ? 2.5 : 1.8); this.halo.position.y = 1.1; B.add(this.halo);
    const sh = new T.Mesh(new T.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#1a0f14', transparent: true, opacity: 0.4, depthWrite: false })); sh.position.y = 0.012; g.add(sh);
  }
  act(_m: string, dur: number) { this.mt = 0; this.dur = dur; } hit() { this.flash = 0.6; } die() { this.dead = true; }
  update(dt: number) {
    this.t += dt; this.mt += dt; const w = this.mt < this.dur ? Math.min(1, this.mt / this.dur * 1.5) : this.mt < this.dur + 0.3 ? -1.3 : 0; this.lean += (w - this.lean) * Math.min(1, dt * (w < 0 ? 26 : 8)); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    this.body.position.y = 0.12 + Math.sin(this.t * 2.6) * 0.09; this.body.rotation.set(Math.min(0.35, this.speed * 0.07) - this.lean * 0.3, 0, Math.sin(this.t * 1.7) * 0.07); this.arms.forEach((a, i) => { a.rotation.set(-0.2 - this.lean * 1.5 + Math.sin(this.t * 2 + i) * 0.12, i ? -0.25 : 0.25, 0); }); this.tails.forEach((a, i) => { a.rotation.x = 0.15 + Math.sin(this.t * 3 + i) * 0.18 + this.speed * 0.07; });
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5); let f = this.flash; if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 4); this.body.scale.setScalar(Math.max(0.001, 1 - Math.pow(this.dieT / 0.5, 2))); if (this.dieT > 0.5) this.gone = true; } for (const m of this.mats) setFlash(m, f, '#fff3d6'); (this.halo.material as T.SpriteMaterial).opacity += (0.2 + Math.max(0, this.lean) * 0.7 - (this.halo.material as T.SpriteMaterial).opacity) * dt * 6;
  }
  dispose() { this.group.removeFromParent(); this.mats.forEach((m) => m.dispose()); }
}
export function beast(k: EnemyKind, detail: number): Actor { return k === 'boss' ? new Quad(false, 2.75, detail) : k === 'wolf' ? new Quad(true, 1.0, detail) : new Spirit(k === 'lantern'); }
export const isTiger = (a: Actor): a is Actor & { mouth(o: T.Vector3): T.Vector3 } => 'mouth' in a;
