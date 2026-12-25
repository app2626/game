/** สัตว์ขี่สี่ตัว: ปั้นจากโครงสี่ขาชุดเดียวกับอสูร แต่ผิวเรียบ สีสว่าง ใส่อาน */
import * as T from 'three';
import { BN, JOINT, PARENT, beastCaps, flameMat, geo, sculpt, tailGeo, type Bn, type Cap, type P3 } from './beasts';
import { GLSL_N3, mat4, merge, softDot } from './env';
import { setFlash, toon } from './toon';

const SIZE = 1.14;
/** กิเลน: ลำตัวเพรียว คอตั้ง ปากยาวแบบกวาง ขาเรียวมีกีบ */
function kirinCaps(): Cap[] {
  const c: Cap[] = [], add = (bone: Bn, a: P3, b: P3, ra: number, rb: number) => c.push({ a, b, ra, rb, bone: BN.indexOf(bone) });
  add('hips', [0, 0.95, -0.68], [0, 0.95, -0.3], 0.2, 0.2); add('spine', [0, 0.94, -0.2], [0, 0.95, 0.15], 0.2, 0.22); add('chest', [0, 0.96, 0.25], [0, 0.99, 0.52], 0.25, 0.25);
  add('neck', [0, 1.05, 0.58], [0, 1.3, 0.78], 0.2, 0.14); add('neck', [0, 1.3, 0.78], [0, 1.46, 0.86], 0.14, 0.13); add('head', [0, 1.52, 0.9], [0, 1.5, 1.0], 0.135, 0.12); add('head', [0, 1.48, 1.04], [0, 1.38, 1.34], 0.095, 0.062);
  for (const s of [-1, 1]) { add('head', [s * 0.09, 1.56, 0.84], [s * 0.26, 1.6, 0.76], 0.045, 0.012); add('head', [s * 0.07, 1.55, 0.99], [s * 0.1, 1.55, 0.94], 0.045, 0.04); }
  add('jaw', [0, 1.4, 1.02], [0, 1.33, 1.24], 0.06, 0.035);
  for (const s of [1, -1]) {
    const f = s > 0 ? 'fl' : 'fr', b = s > 0 ? 'bl' : 'br', J = (n: string) => JOINT[n as Bn];
    add(`${f}1` as Bn, J(f + 1), J(f + 2), 0.14, 0.075); add(`${f}2` as Bn, J(f + 2), J(f + 3), 0.07, 0.05); add(`${f}3` as Bn, J(f + 3), [s * 0.27, 0.05, 0.54], 0.055, 0.07);
    add(`${b}1` as Bn, J(b + 1), J(b + 2), 0.17, 0.09); add(`${b}2` as Bn, J(b + 2), J(b + 3), 0.08, 0.052); add(`${b}3` as Bn, J(b + 3), [s * 0.26, 0.05, -0.66], 0.055, 0.07);
  }
  add('t1', JOINT.t1, JOINT.t2, 0.06, 0.05); add('t2', JOINT.t2, JOINT.t3, 0.05, 0.05); add('t3', JOINT.t3, JOINT.t4, 0.06, 0.11); add('t4', JOINT.t4, [0, 1.24, -1.86], 0.11, 0.015); return c;
}
interface Breed { caps: () => Cap[]; rough: number; rim: string; paint: string; lit?: string; eye: string; horn: string; /** ผ้าอาน ขอบ เบาะ พลอย */ cloth: string; trim: string; seat: string; gem: string }
const BREEDS: Breed[] = [
  { caps: () => beastCaps('wolf'), rough: 0.03, rim: '#d8ecff', eye: '#5fd0ff', horn: '#f4f7ff', cloth: '#3f4f9c', trim: '#dfe8fb', seat: '#2a2f5c', gem: '#7fe0ff',
    paint: 'float b = smoothstep(.72, 1.12, p.y + n3(p * 7.) * .16), f = smoothstep(1.02, 1.3, p.z) * smoothstep(1.36, 1.2, p.y), l = smoothstep(.6, .3, p.y); vec3 fur = mix(vec3(.80,.86,.95), vec3(.25,.36,.60), b); fur = mix(fur, vec3(.86,.90,.98), max(f, l * .8)); fur = mix(fur, vec3(.03,.04,.10), smoothstep(1.46, 1.49, p.z)); diffuseColor.rgb = fur * (.86 + .2 * n3(p * vec3(24., 24., 9.)));' },
  { caps: () => beastCaps('tiger'), rough: 0.02, rim: '#fff4d8', eye: '#58b7ff', horn: '#e8bd55', cloth: '#a8323a', trim: '#f0c45e', seat: '#5c1f26', gem: '#ffdf7a',
    paint: 'float w = p.y * 5. + n3(p * 3.) * 2.2, st = smoothstep(.80, .93, abs(sin(p.z * 8.5 + sin(w) * 1.1))) * smoothstep(.62, .95, p.y + abs(p.x) * .3), lg = smoothstep(.86, .95, abs(sin(p.y * 17. + p.z * 4.))) * smoothstep(.75, .6, p.y) * smoothstep(.2, .3, p.y); float muz = smoothstep(1.16, 1.26, p.z); vec3 fur = mix(vec3(.93,.92,.90), vec3(.05,.05,.08), max(st * (1. - muz), lg)); fur = mix(fur, vec3(.75,.30,.32), smoothstep(1.43, 1.46, p.z) * smoothstep(1.17, 1.22, p.y)); diffuseColor.rgb = fur * (.9 + .14 * n3(p * vec3(26., 26., 10.)));' },
  { caps: () => beastCaps('fox'), rough: 0.015, rim: '#fff0f6', eye: '#ffb03a', horn: '#fff3e2', cloth: '#3d8f7c', trim: '#ffe0a0', seat: '#245a50', gem: '#ffd1e4',
    paint: 'float b = smoothstep(.78, 1.1, p.y), leg = smoothstep(.52, .2, p.y), ear = smoothstep(1.58, 1.72, p.y), f = smoothstep(1.1, 1.3, p.z) * smoothstep(1.3, 1.18, p.y); vec3 fur = mix(vec3(.96,.88,.90), vec3(.88,.42,.55), b); fur = mix(fur, vec3(.97,.93,.93), f); fur = mix(fur, vec3(.42,.10,.24), max(leg * .85, ear)); fur = mix(fur, vec3(.10,.02,.05), smoothstep(1.46, 1.49, p.z)); diffuseColor.rgb = fur * (.9 + .16 * n3(p * vec3(24., 24., 9.)));' },
  { caps: kirinCaps, rough: 0, rim: '#c8fff0', eye: '#ffe27a', horn: '#efc255', cloth: '#6a3a9c', trim: '#f2cc66', seat: '#3c2060', gem: '#9affd8',
    paint: 'float an = atan(p.x, p.y - .95) * 5.2; float row = p.z * 13. + p.y * 3.; float od = mod(floor(row), 2.) * .5; vec2 q = vec2(fract(an + od) - .5, fract(row)); float sc = smoothstep(.62, .40, length(q * vec2(1., .9))); float body = smoothstep(.40, .75, p.y) * smoothstep(1.62, 1.35, p.y); vec3 jade = mix(vec3(.05,.30,.26), vec3(.20,.62,.50), sc); vec3 sm = vec3(.24,.62,.52); vec3 fur = mix(sm, jade, body); fur = mix(fur, vec3(.93,.80,.45), smoothstep(.86, .74, p.y) * smoothstep(.55, .72, p.y) * smoothstep(.16, .06, abs(p.x))); fur = mix(fur, vec3(.80,.56,.18), smoothstep(.13, .09, p.y)); diffuseColor.rgb = fur;' },
];
const MANE = 11;

/** ลาย เกล็ด และอานของสัตว์หนึ่งตัว หันไปทาง +z */
export class Steed {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; /** 0 หายไปแล้ว 1 เห็นเต็มตัว */ show = 1;
  /** หลังอาน ให้คนนั่ง: สูงจากพื้น และเอียงตามจังหวะควบ */ seat = { y: 0, tilt: 0 };
  private b = {} as Record<Bn, T.Bone>; private root = new T.Group(); private mats: T.Material[] = []; private own: T.BufferGeometry[] = []; private t = Math.random() * 9; private ph = Math.random() * 6; private run = 0; private tails: T.InstancedMesh | null = null; private tailT = { value: 0 };
  private shade: T.Mesh; private fire: { m: T.Mesh; buf: T.InstancedBufferAttribute; at: [T.Object3D, T.Vector3, number][] } | null = null; private leaving = false;
  constructor(public kind: number, detail = 1) {
    const B = BREEDS[kind] ?? BREEDS[0], keep = <M extends T.Material>(m: M) => { this.mats.push(m); return m; };
    const bones = BN.map((n) => { const o = new T.Bone(); this.b[n] = o; return o; }); for (const n of BN) { const p = PARENT[n], a = JOINT[n], q = p ? JOINT[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    this.root.add(this.b.spine); this.group.add(this.root); this.root.updateMatrixWorld(true);
    const m = keep(toon({ color: '#fff', rim: B.rim, rimGain: 0.42, rimPower: 3, paint: B.paint, name: 'steed' + kind })), ob = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { ob(s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', `${GLSL_N3}\nvarying vec3 vRest;`); };
    const sk = new T.SkinnedMesh(geo(`steed${kind}${detail}`, () => sculpt(B.caps(), detail ? 0.04 : 0.056, 0.07, B.rough)), m); sk.frustumCulled = false; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones));
    const hang = (bn: Bn, mat: T.Material, l: { g: T.BufferGeometry; c?: string; m?: T.Matrix4 }[]) => { const g = merge(l), j = JOINT[bn], o = new T.Mesh(g, mat); g.translate(-j[0], -j[1], -j[2]); this.own.push(g); this.b[bn].add(o); return o; };
    const cone = (r: number, h: number, n = 6) => new T.ConeGeometry(r, h, n).translate(0, h / 2, 0), s2 = [-1, 1], kirin = kind === 3, tiger = kind === 1, w = kirin ? 0.76 : tiger ? 1 : kind === 2 ? 0.76 : 0.84;
    // ---- ตา เล็บ เขา ----
    const eye = keep(new T.MeshBasicMaterial({ color: B.eye })), dark = keep(new T.MeshBasicMaterial({ color: '#151022' })), horn = keep(toon({ color: B.horn, rim: '#fffbe8', rimGain: 0.8, glow: kirin ? '#3a2606' : '#1a1a1e' }));
    const ey: P3 = kirin ? [0.105, 1.535, 1.035] : tiger ? [0.125, 1.325, 1.175] : [0.1, 1.335, 1.12], es = kirin ? 0.034 : 0.036, ball = (s: number, r: number, dz: number, sq: number) => ({ g: new T.SphereGeometry(r, 8, 6).scale(1.2, sq, 0.6), m: mat4(s * (ey[0] + dz * 0.5), ey[1], ey[2] + dz, 0, s * (kirin ? 0.9 : 0.45), s * 0.25) });
    hang('head', dark, s2.map((s) => ball(s, es * 1.32, -0.004, 0.85))); hang('head', eye, s2.map((s) => ball(s, es, 0.012, 0.8))); hang('head', dark, s2.map((s) => ({ g: new T.SphereGeometry(es * 0.42, 6, 5).scale(0.8, 1.5, 0.6), m: mat4(s * (ey[0] + 0.014), ey[1], ey[2] + 0.034, 0, s * (kirin ? 0.9 : 0.45), 0) })));
    for (const l of ['fl3', 'fr3', 'bl3', 'br3'] as Bn[]) { const j = JOINT[l], z = l[0] === 'f' ? j[2] + 0.17 : -0.5; hang(l, horn, kirin ? [{ g: new T.CylinderGeometry(0.062, 0.082, 0.09, 9), m: mat4(j[0], 0.045, l[0] === 'f' ? 0.545 : -0.655) }] : [-0.05, 0, 0.05].map((d) => ({ g: cone(0.015, 0.075), m: mat4(j[0] + d, 0.05, z, 1.75) }))); }
    if (kirin) {
      const tube = (p: P3[], r: number, s: number) => ({ g: new T.TubeGeometry(new T.CatmullRomCurve3(p.map(([x, y, z]) => new T.Vector3(s * x, y, z))), 9, r, 5) });
      hang('head', horn, s2.flatMap((s) => [tube([[0.05, 1.63, 0.9], [0.13, 1.8, 0.8], [0.17, 1.97, 0.74], [0.14, 2.14, 0.76]], 0.019, s), tube([[0.13, 1.8, 0.8], [0.24, 1.88, 0.82], [0.28, 1.99, 0.86]], 0.014, s), tube([[0.165, 1.95, 0.745], [0.22, 2.04, 0.68], [0.24, 2.13, 0.64]], 0.012, s)]));
      const lock = keep(toon({ color: '#ffd873', rim: '#fff', rimGain: 0.5, glow: '#4a3204' })), k: { g: T.BufferGeometry; m: T.Matrix4 }[] = [];
      for (let i = 0; i < 9; i++) { const u = i / 8, y = 1.62 - u * 0.5, z = 0.78 - u * 0.46; for (const s of [-1, 0, 1]) k.push({ g: cone(0.042, 0.24 - Math.abs(s) * 0.05, 5).scale(0.6, 1, 1), m: mat4(s * 0.055, y, z, -1.15 - u * 0.35, 0, -s * 0.6) }); }
      hang('neck', lock, k); hang('jaw', lock, [{ g: cone(0.03, 0.17, 5), m: mat4(0, 1.33, 1.16, Math.PI - 0.25) }]); hang('t4', lock, [-0.5, 0, 0.5, 1, -1].map((a, i) => ({ g: cone(0.05, 0.36 - i * 0.03, 5).scale(0.7, 1, 1), m: mat4(a * 0.05, 1.02, -1.74, -0.7 - i * 0.12, 0, a * 0.5) })));
      const at: [T.Object3D, T.Vector3, number][] = Array.from({ length: MANE }, (_, i) => { if (i > 6) { const l = (['fl3', 'fr3', 'bl3', 'br3'] as Bn[])[i - 7]; return [this.b[l], new T.Vector3(0, 0.0, -0.03), 0.15]; } const u = i / 6; return [this.b.neck, new T.Vector3(0, 1.66 - u * 0.5 - JOINT.neck[1], 0.68 - u * 0.44 - JOINT.neck[2]), 0.24 - u * 0.05]; });
      const ig = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); ig.index = pl.index; ig.attributes.position = pl.attributes.position; ig.attributes.uv = pl.attributes.uv; const buf = new T.InstancedBufferAttribute(new Float32Array(MANE * 4), 4).setUsage(T.DynamicDrawUsage); ig.setAttribute('o', buf); ig.instanceCount = MANE; const fm = new T.Mesh(ig, keep(flameMat('#1fbf8a', '#e8ffd0'))); fm.frustumCulled = false; fm.renderOrder = 5; this.own.push(ig); this.group.add(fm); this.fire = { m: fm, buf, at };
    }
    if (kind === 0) { const tuft = keep(toon({ color: '#eef4ff', rim: '#ffffff', rimGain: 0.4 })), k: { g: T.BufferGeometry; m: T.Matrix4 }[] = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 3.9 + r * 0.2; k.push({ g: cone(0.055, 0.2, 5), m: mat4(Math.sin(a) * (0.2 - r * 0.012), 1.08 + Math.cos(a) * 0.19 + r * 0.03, 0.62 - r * 0.075, -1.95 + Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.5) }); } hang('neck', tuft, k); }
    if (kind === 2) { // หางฟูห้าเส้นบานเป็นพัด
      const tm = keep(toon({ color: '#fff', rim: '#fff', rimGain: 0.4, rimPower: 3.2, paint: 'diffuseColor.rgb = mix(mix(vec3(.80,.36,.50), vec3(.96,.70,.78), smoothstep(0., .4, p.y)), vec3(1.,.96,.95), smoothstep(.62, .9, p.y)) * (.88 + .16 * fract(p.y * 7.));', name: 'ptail' })), ob2 = tm.onBeforeCompile, tt = this.tailT;
      tm.onBeforeCompile = (s, r) => { ob2(s, r); s.uniforms.uT = tt; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aP; uniform float uT;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float s = position.y, k = s * s; transformed.x += sin(uT * 1.6 + aP * 2.3 - s * 3.4) * .12 * k; transformed.z += sin(uT * 1.2 + aP * 1.7 - s * 2.6) * .1 * k + .3 * k * s; }'); }; tm.customProgramCacheKey = () => 'ptail';
      const tg = geo(`ptail${detail}`, () => { const g = tailGeo(detail); g.setAttribute('aP', new T.InstancedBufferAttribute(Float32Array.from({ length: 5 }, (_, i) => i), 1)); return g; }), Q = new T.Quaternion(), E = new T.Euler(); this.tails = new T.InstancedMesh(tg, tm, 5); this.tails.frustumCulled = false; this.tails.position.set(0, 0.04, -0.24);
      for (let i = 0; i < 5; i++) { const k = i - 2, L = 1.12 - Math.abs(k) * 0.07; this.tails.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(), Q.setFromEuler(E.set(-1.02 - Math.abs(k) * 0.04, 0, -k * 0.33)), new T.Vector3(L * 1.35, L, L * 1.35))); } this.b.hips.add(this.tails);
    }
    // ---- อาน: ผ้าคลุมหลัง เบาะ สายรัดท้อง พลอยหน้าอก ----
    const kit = keep(toon({ color: '#fff', vertexColors: true, side: T.DoubleSide, rim: '#fff3d0', rimGain: 0.45 })), R = 0.275 * w + 0.045, cy = 0.93;
    /** แถบโค้งพาดหลัง จากข้างหนึ่งไปอีกข้าง */
    const drape = (r: number, half: number, z0: number, z1: number) => new T.CylinderGeometry(r, r, z1 - z0, 20, 1, true, -half, half * 2).rotateX(-Math.PI / 2).translate(0, cy, (z0 + z1) / 2);
    const saddle: { g: T.BufferGeometry; c: string; m?: T.Matrix4 }[] = [{ g: drape(R, 1.72, -0.34, 0.2), c: B.cloth }, { g: drape(R + 0.006, 1.72, -0.34, -0.3), c: B.trim }, { g: drape(R + 0.006, 1.72, 0.16, 0.2), c: B.trim }, { g: new T.TorusGeometry(R - 0.01, 0.014, 5, 26), c: B.seat, m: mat4(0, cy, 0.08) }];
    for (const s of s2) { for (const z of [-0.32, 0.18]) saddle.push({ g: new T.SphereGeometry(0.024, 7, 5), c: B.gem, m: mat4(s * R * 0.99, cy - 0.05, z) }); for (let i = 0; i < 6; i++) saddle.push({ g: cone(0.016, 0.075, 4), c: B.trim, m: mat4(s * (R - 0.004), cy - 0.035, -0.3 + i * 0.092, Math.PI) }); }
    saddle.push({ g: new T.SphereGeometry(0.17, 14, 8).scale(1.05, 0.34, 1.35), c: B.seat, m: mat4(0, cy + R + 0.005, -0.06) }, { g: new T.TorusGeometry(0.13, 0.028, 6, 14, Math.PI).scale(1, 0.85, 1), c: B.trim, m: mat4(0, cy + R - 0.02, 0.15, -0.35) }, { g: new T.TorusGeometry(0.14, 0.026, 6, 14, Math.PI).scale(1, 0.72, 1), c: B.trim, m: mat4(0, cy + R - 0.02, -0.28, 0.35) });
    const sad = hang('spine', kit, saddle);
    const nk: P3 = kirin ? [0, 1.2, 0.7] : [0, 1.07, 0.7], nr = kirin ? 0.185 : (kind === 0 ? 0.31 : 0.295) * w; const collar = hang('neck', kit, [{ g: new T.SphereGeometry(0.046, 10, 8), c: B.trim, m: mat4(0, nk[1] - nr * 0.8, nk[2] + nr * 0.84) }, { g: new T.OctahedronGeometry(0.034), c: B.gem, m: mat4(0, nk[1] - nr * 0.78, nk[2] + nr * 0.84 + 0.045) }]); if (kind === 0) collar.position.z += 0.02;
    for (const o of [sk, sad]) o.castShadow = true;
    this.shade = new T.Mesh(new T.PlaneGeometry(1.5, 2.6).rotateX(-Math.PI / 2), keep(new T.MeshBasicMaterial({ map: softDot(), color: '#1a0f24', transparent: true, opacity: 0.42, depthWrite: false }))); this.shade.position.y = 0.014; this.own.push(this.shade.geometry); this.root.add(this.shade); this.top = cy + R + 0.04;
    this.group.traverse((o) => { o.frustumCulled = false; }); this.update(0);
  }
  private top: number;
  /** ครึ่งความกว้างของหลัง ให้ชายผ้าคนขี่ไม่จมลงไป */ get girth() { return (this.top - 0.93) * SIZE; }
  /** กีบเพิ่งแตะพื้นรอบใหม่ ไว้ใส่เสียง */ beat = false;
  /** วิ่งนำไปข้างหน้าแล้วสลายเป็นแสง */
  leave() { this.leaving = true; }
  come() { this.leaving = false; }
  update(dt: number) {
    const { b } = this; this.t += dt; this.show = Math.max(0, Math.min(1, this.show + (this.leaving ? -dt * 1.9 : dt * 3.2)));
    if (this.leaving && this.show) { this.pos.x += Math.sin(this.yaw) * 11 * dt; this.pos.z += Math.cos(this.yaw) * 11 * dt; this.speed = 11; }
    this.run += (Math.min(1, this.speed / 5) - this.run) * (1 - Math.exp(-9 * dt)); const r = this.run, idle = 1 - r; const turn = Math.floor(this.ph / 6.2832); this.ph += dt * (3 + this.speed * 1.05); this.beat = this.speed > 3 && Math.floor(this.ph / 6.2832) > turn;
    // ควบ: ขาหน้าสองข้างลงไล่กัน ขาหลังถีบพร้อมกัน ลำตัวงุ้มเหยียดตามจังหวะ
    const s = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(this.t * 1.7), look = Math.sin(this.t * 0.55) * idle;
    b.spine.position.y = JOINT.spine[1] + 0.07 * r * Math.max(0, s) + br * 0.008 * idle; b.spine.rotation.x = 0.11 * r * c; b.hips.rotation.x = -0.2 * r * s; b.chest.rotation.x = 0.1 * r * s - 0.02 * br * idle; b.neck.rotation.set(-0.14 * r * c + 0.12 * r + 0.04 * br * idle, 0.22 * look, 0); b.head.rotation.set(-0.08 * r * c - 0.05 * r, 0.2 * look, 0.05 * look); b.jaw.rotation.x = (this.kind === 2 ? -0.24 : -0.02) + 0.1 * r;
    const F = (l: 'fl' | 'fr', o: number) => { const a = Math.sin(this.ph + o), u = Math.max(0, Math.cos(this.ph + o)); b[`${l}1`].rotation.x = -a * 0.82 * r - 0.12 * r; b[`${l}2`].rotation.x = u * 1.25 * r; b[`${l}3`].rotation.x = -u * 0.5 * r + 0.2 * r * Math.max(0, -a); };
    const H = (l: 'bl' | 'br', o: number) => { const a = Math.sin(this.ph + o), u = Math.max(0, Math.cos(this.ph + o)); b[`${l}1`].rotation.x = -a * 0.85 * r; b[`${l}2`].rotation.x = u * 1.0 * r; b[`${l}3`].rotation.x = -u * 0.65 * r; };
    F('fl', 0); F('fr', 0.75); H('bl', Math.PI + 0.35); H('br', Math.PI + 0.8);
    (['t1', 't2', 't3', 't4'] as Bn[]).forEach((n, i) => b[n].rotation.set((i ? 0.06 : 0.3) * r * (1 + 0.5 * Math.sin(this.ph - i * 0.8)) + 0.05 * Math.sin(this.t * 1.4 - i * 0.7), 0.2 * Math.sin(this.t * 2 - i * 0.8) * (0.4 + 0.6 * idle), 0));
    const k = this.show; this.group.visible = k > 0.01; this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.root.scale.setScalar(SIZE * (0.55 + 0.45 * k)); const fl = (1 - k) * 1.3; for (const m of this.mats) setFlash(m, Math.min(1, fl), '#eaf6ff'); this.tailT.value += dt * (1 + r * 2.4);
    this.seat.y = (b.spine.position.y - 0.92 + this.top) * SIZE; this.seat.tilt = b.spine.rotation.x;
    if (this.fire) { this.group.updateMatrixWorld(true); const { at, buf, m } = this.fire; at.forEach(([o, p, z], i) => { V.copy(p).applyMatrix4(o.matrixWorld); buf.setXYZW(i, V.x, V.y, V.z, z * SIZE * k + i * 0.0007); }); buf.needsUpdate = true; (m.material as T.ShaderMaterial).uniforms.t.value = this.t; }
  }
  dispose() { this.group.removeFromParent(); this.own.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.tails?.dispose(); }
}
const V = new T.Vector3();
/** ปั้นไว้ล่วงหน้า ตอนเริ่มด่านจะได้ไม่สะดุด */
export function warmSteeds(kinds: number[], detail: number) { for (const k of new Set(kinds)) new Steed(k, detail).dispose(); }
