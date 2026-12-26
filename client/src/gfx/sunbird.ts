import * as T from 'three';
import { geo, type Actor } from './beasts';
import { mat4, merge, softDot } from './env';
import { BN, build, taper, type Bn, type Part } from './golem';
import { setFlash, toon } from './toon';

/** วิหคตะวันสามขา: นกดำราตรีปลายขนทอง ขาสามข้าง หงอนสามเส้น หางยาวห้าเส้น และวงตะวันหลังตัว
 *  ใช้ชื่อกระดูกชุดเดียวกับขุนพลศิลา แขนคือปีก แข้งขวาคือหาง แข้งซ้ายคือขาที่สาม */
type P3 = [number, number, number];
const UP: Partial<Record<Bn, Bn>> = { chest: 'hip', head: 'chest', armR: 'chest', foreR: 'armR', armL: 'chest', foreL: 'armL', legR: 'hip', shinR: 'hip', legL: 'hip', shinL: 'hip' };
const J: Record<Bn, P3> = { hip: [0, 2.9, -0.2], chest: [0, 3.2, 0], head: [0, 3.85, 0.4], armR: [-0.45, 3.65, 0], foreR: [-1.75, 4.05, -0.2], armL: [0.45, 3.65, 0], foreL: [1.75, 4.05, -0.2], legR: [-0.34, 2.6, 0], shinR: [0, 2.95, -0.7], legL: [0.34, 2.6, 0], shinL: [0, 2.55, -0.3] };
const NIGHT = '#2a2350', DUSK = '#4a2f6e', ROSE = '#b04a6a', GOLD = '#e8a934', PALE = '#ffd978', CLAW = '#c98a34', GLOW = '#ffecff';
/** สีที่ช่องน้ำเงินเต็มคือส่วนที่เรืองแสงเอง */
const LIT = 'float hot = step(.97, diffuseColor.b); glow = vec3(1., .62, .16) * hot * (.55 + uHeat * 1.1) + vec3(1., .42, .08) * uHeat * .1;';

/** ขนหนึ่งเส้น ปลายชี้ +y สันกลางนูนนิดๆ คืนโคนกับปลายแยกกันเพื่อลงคนละสี */
function quill(len: number, w: number, tip = 0.3): [T.BufferGeometry, T.BufferGeometry] {
  const half = (rows: [number, number][]) => { const p: number[] = [], ix: number[] = []; rows.forEach(([t, k], i) => { const y = t * len, x = (w / 2) * k; p.push(-x, y, 0, 0, y, w * 0.14 * Math.min(1, k + 0.2), x, y, 0); if (i) { const a = i * 3 - 3; for (const j of [0, 1]) ix.push(a + j, a + j + 1, a + j + 3, a + j + 1, a + j + 4, a + j + 3); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const m = 1 - tip; return [half([[0, 0.3], [m * 0.35, 0.82], [m * 0.75, 1], [m, 0.98]]), half([[m, 0.98], [m + tip * 0.45, 0.78], [m + tip * 0.8, 0.42], [1, 0]])];
}
/** หมุนขนที่ชี้ขึ้นให้ชี้ออกข้าง s ทำมุม a กับแนวดิ่งลง เอนไปหลัง back */
const aim = (x: number, y: number, z: number, s: number, a: number, back: number) => mat4(x, y, z, back, 0, Math.atan2(-s * Math.sin(a), -Math.cos(a)));

function parts(): Part[] {
  const L: Part[] = [], put = (b: Bn, g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => L.push({ g, c, b, m: mat4(x, y, z, rx, ry, rz, sx, sy, sz) }), ball = new T.SphereGeometry(1, 16, 11), cone = (R: number, h: number, n = 6) => new T.ConeGeometry(R, h, n).translate(0, h / 2, 0);
  const plume = (b: Bn, m: T.Matrix4, len: number, w: number, base: string, tip: string, k = 0.3) => { const [a, c] = quill(len, w, k); L.push({ g: a, c: base, b, m }, { g: c, c: tip, b, m }); };
  // ลำตัว อก และขนอกซ้อนเป็นเกล็ด
  put('chest', ball, NIGHT, 0, 3.32, 0.05, 0.35, 0, 0, 0.66, 0.86, 0.72); put('hip', ball, NIGHT, 0, 2.9, -0.3, 0.7, 0, 0, 0.52, 0.72, 0.6);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r % 2); i++) { const a = (i - (4 - (r % 2)) / 2) * 0.42, y = 3.85 - r * 0.3, R = 0.6 + Math.sin(r * 0.8 + 0.5) * 0.12; plume('chest', mat4(Math.sin(a) * R, y, Math.cos(a) * R * 0.98 + 0.1 - r * 0.02, Math.PI - 0.2, 0, 0).multiply(mat4(0, 0, 0, 0, -a, 0)), 0.5, 0.36, [ROSE, DUSK, DUSK, NIGHT][r], GOLD, 0.35); }
  // คอ หัว จะงอย หงอน
  const neck = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 3.7, 0.2), new T.Vector3(0, 4.15, 0.48), new T.Vector3(0, 4.55, 0.5), new T.Vector3(0, 4.85, 0.62)]), 10, 0.27, 9); put('head', neck, NIGHT, 0, 0, 0); put('head', ball, NIGHT, 0, 4.92, 0.68, 0.1, 0, 0, 0.29, 0.28, 0.36);
  put('head', cone(0.15, 0.62, 5), GOLD, 0, 4.9, 0.94, Math.PI / 2 + 0.22, 0, 0, 0.8, 1, 1); put('head', cone(0.09, 0.36, 5), CLAW, 0, 4.8, 0.94, Math.PI / 2 + 0.4); put('head', new T.TorusGeometry(0.3, 0.045, 5, 18), GOLD, 0, 4.42, 0.5, Math.PI / 2 - 0.25);
  for (const s of [-1, 1]) { put('head', ball, GLOW, s * 0.235, 4.98, 0.84, 0, 0, s * 0.3, 0.035, 0.04, 0.085); plume('head', mat4(s * 0.2, 5.02, 0.78, -0.95, 0, -s * 0.35), 0.62, 0.15, ROSE, GOLD); }
  for (const [s, l, t] of [[0, 1.25, -0.5], [-1, 1, -0.75], [1, 1, -0.75]]) { const m = mat4(s * 0.09, 5.12, 0.6, t, 0, -s * 0.3); plume('head', m, l, 0.13, GOLD, PALE); L.push({ g: new T.OctahedronGeometry(0.1).scale(1, 1.4, 0.6).translate(0, l + 0.06, 0), c: GLOW, b: 'head', m }); }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; plume('head', mat4(Math.sin(a) * 0.24, 4.3, 0.3 - Math.cos(a) * 0.12, Math.PI + 0.35, a, 0), 0.6, 0.26, DUSK, GOLD, 0.35); }
  // ปีก: ท่อนในขนห้อยลง ท่อนนอกกางเป็นพัด ซ้อนสามชั้น
  for (const s of [-1, 1]) {
    const a: Bn = s < 0 ? 'armR' : 'armL', f: Bn = s < 0 ? 'foreR' : 'foreL', bone = (b: Bn, p: P3, q: P3, r: number) => { const v = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = v.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())); put(b, new T.CylinderGeometry(r * 0.75, r, n, 8).translate(0, n / 2, 0), NIGHT, ...p, e.x, e.y, e.z); };
    bone(a, [s * 0.4, 3.6, 0], [s * 1.75, 4.05, -0.2], 0.22); bone(f, [s * 1.75, 4.05, -0.2], [s * 2.95, 4.75, -0.35], 0.17); put(a, ball, GOLD, s * 0.52, 3.72, 0.06, 0, 0, s * 0.4, 0.34, 0.2, 0.26); put(f, ball, GOLD, s * 1.75, 4.08, -0.16, 0, 0, 0, 0.2, 0.17, 0.2);
    for (let i = 0; i < 7; i++) { const t = i / 6, x = s * (0.5 + 1.25 * t), y = 3.66 + 0.4 * t, z = -0.02 - 0.18 * t; plume(a, aim(x, y, z - 0.05, s, 0.1 + t * 0.5, 0.3), 1.75 + t * 0.55, 0.44, NIGHT, GOLD, 0.26); plume(a, aim(x, y, z + 0.05, s, 0.08 + t * 0.45, 0.26), 1.05 + t * 0.25, 0.38, DUSK, ROSE, 0.3); if (i < 6) plume(a, aim(x + s * 0.08, y + 0.04, z + 0.13, s, 0.1 + t * 0.4, 0.2), 0.55, 0.32, ROSE, PALE, 0.35); }
    for (let i = 0; i < 9; i++) { const t = i / 8, x = s * (1.75 + 1.2 * t), y = 4.05 + 0.7 * t, z = -0.2 - 0.15 * t, w = 0.7 + t * 1.75; plume(f, aim(x, y, z - 0.05, s, w, 0.3 - t * 0.2), 2.3 + Math.sin(t * 2.6) * 0.75, 0.42 - t * 0.08, NIGHT, i % 2 ? GOLD : PALE, 0.28); if (i < 8) plume(f, aim(x, y, z + 0.05, s, w - 0.05, 0.24 - t * 0.16), 1.3 + Math.sin(t * 2.6) * 0.3, 0.36 - t * 0.06, DUSK, ROSE, 0.3); if (i < 7) plume(f, aim(x, y + 0.03, z + 0.13, s, w, 0.18), 0.62, 0.28, ROSE, PALE, 0.35); }
  }
  // หางห้าเส้น ปลายเป็นดวงตะวัน
  for (let i = 0; i < 5; i++) { const o = i - 2, l = 3.1 - Math.abs(o) * 0.34, t = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(o * 0.1, 2.95, -0.7), new T.Vector3(o * 0.32, 2.7, -1.3), new T.Vector3(o * 0.6, 2.05, -0.8 - l * 0.55), new T.Vector3(o * 0.8, 1.75 + Math.abs(o) * 0.1, -0.7 - l)]), 12, 0.09, 6); taper(t, 12, 6); put('shinR', t, i % 2 ? ROSE : GOLD, 0, 0, 0);
    for (let k = 1; k < 7; k++) { const u = k / 7, c = new T.Vector3(o * (0.1 + 0.7 * u), 2.95 - 1.2 * u ** 0.9, -0.7 - l * u); for (const s of [-1, 1]) plume('shinR', mat4(c.x, c.y, c.z, -Math.PI / 2 - 0.35, 0, s * (0.55 - u * 0.15)), 0.62 - u * 0.14, 0.18, i % 2 ? DUSK : NIGHT, GOLD, 0.4); }
    put('shinR', new T.TorusGeometry(0.2, 0.05, 5, 16), GOLD, o * 0.8, 1.78 + Math.abs(o) * 0.1, -0.85 - l, -1.2); put('shinR', ball, GLOW, o * 0.8, 1.78 + Math.abs(o) * 0.1, -0.85 - l, 0, 0, 0, 0.12); }
  // ขาสามข้าง กรงเล็บทอง
  for (const [b, x, z] of [['legR', -0.34, 0], ['legL', 0.34, 0], ['shinL', 0, -0.34]] as [Bn, number, number][]) { put(b, ball, NIGHT, x, 2.52, z, 0.2, 0, 0, 0.23, 0.42, 0.26); put(b, new T.CylinderGeometry(0.06, 0.085, 0.95, 7), CLAW, x, 1.8, z + 0.08, -0.1); put(b, new T.TorusGeometry(0.11, 0.035, 5, 12).rotateX(Math.PI / 2), GOLD, x, 2.16, z + 0.05); for (const a of [-0.55, 0, 0.55, Math.PI]) L.push({ g: cone(0.055, 0.42, 5), c: CLAW, b, m: mat4(x, 1.34, z + 0.12, 0, a, 0).multiply(mat4(0, 0, 0, Math.PI / 2 + 0.5)) }); }
  return L;
}
const REST = { bow: 0, y: 0, head: 0, flap: 1, up: 0, sweep: 0, fold: 0, tail: 0, legs: 0, push: 0, sun: 1, roll: 0 };
const mats = (heat: T.IUniform, rim: string, name: string) => toon({ color: '#fff', vertexColors: true, side: T.DoubleSide, rim, rimGain: 0.6, rimPower: 2.4, uniforms: { uHeat: heat }, lit: LIT, name });

export class Sunbird implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 4.7; radius = 2.2; phase = 0;
  private root = new T.Group(); private b = {} as Record<Bn, T.Bone>; private mat: T.Material; private heat = { value: 0 }; private x = { ...REST }; private halo: T.Mesh; private shade: T.Mesh;
  private t = Math.random() * 9; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0; private beat = 0;
  constructor(_detail: number) {
    const bones = BN.map((n) => (this.b[n] = new T.Bone())); for (const n of BN) { const p = UP[n], a = J[n], q = p ? J[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    const body = new T.Group(); body.scale.setScalar(0.98); body.add(this.b.hip); this.root.add(body); this.group.add(this.root); this.root.updateMatrixWorld(true); this.mat = mats(this.heat, '#ffcf7a', 'sunbird');
    const sk = new T.SkinnedMesh(geo('sunbird', () => build(parts())), this.mat); sk.frustumCulled = false; sk.castShadow = true; body.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones));
    this.halo = new T.Mesh(new T.PlaneGeometry(8.4, 8.4), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 }, h: this.heat }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, a, h; void main(){ float d = length(u), an = atan(u.y, u.x), R = .46; float rim = smoothstep(.028, 0., abs(d - R)), in2 = smoothstep(.012, 0., abs(d - R * .84)); float s = abs(fract(an * 2.5465 + t * .05) - .5) * 2., ray = smoothstep(0., .06, s - (d - R) * 2.6) * step(R, d); float co = exp(-max(0., d - R) * 7.) * step(R, d); float tick = smoothstep(.02, 0., abs(d - R * .92)) * step(.5, fract(an * 7.639)); float o = clamp(rim + in2 * .7 + ray * .62 + co * .45 + tick * .5 + .1 * step(d, R), 0., 1.) * smoothstep(1., .8, d) * a * (.72 + .3 * h); gl_FragColor = vec4(mix(vec3(1., .56, .12), vec3(1., .93, .66), clamp(rim + ray * .35 + h * .3, 0., 1.)), o); }' })); this.halo.position.set(0, 1.0, -0.75); this.halo.renderOrder = 4; this.b.chest.add(this.halo);
    this.shade = new T.Mesh(new T.PlaneGeometry(7, 5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#2a1420', transparent: true, opacity: 0.5, depthWrite: false })); this.shade.position.y = 0.03; this.root.add(this.shade);
  }
  /** ละอองทองจากปลายปีก */
  mouth(o: T.Vector3) { const s = Math.random() < 0.5 ? -1 : 1; return this.root.localToWorld(o.set(s * (2 + Math.random() * 2.4), 3 + Math.random() * 2 + this.x.y, -0.6)); }
  act(move: string, dur: number) { this.move = move; this.mt = 0; this.dur = dur; }
  hit() { this.flash = 0.35; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  update(dt: number) {
    const { b, x } = this; this.t += dt; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur, wind = u < 1, e = Math.min(1, u * 1.5); let g = { ...REST }, heat = 0, k = 7, rate = 4.2;
    if (this.move && post < 0.65) {
      heat = wind ? u * u : Math.max(0, 1 - post * 2);
      switch (this.move) {
        case 'wing': g = wind ? { ...g, flap: 0.1, up: 0.75 * e, sweep: -0.7 * e, bow: -0.3, y: 0.5, head: -0.2, push: -0.4 } : { ...g, flap: 0, up: -0.55, sweep: 0.85, bow: 0.35, y: -0.3, push: 0.4 }; if (!wind) k = 26; break;
        case 'plume': g = wind ? { ...g, flap: 0, fold: 1, up: -0.35, sweep: 0.9, bow: 0.28, y: 0.35, head: 0.35, sun: 0.75 } : { ...g, flap: 0, up: 0.45, sweep: -0.35, bow: -0.3, y: 0.7, head: -0.35, sun: 1.25 }; k = wind ? 9 : 28; break;
        case 'glare': g = { ...g, flap: 0.25, up: 0.5 + Math.sin(this.t * 3) * 0.04, sweep: -0.2, bow: -0.22, y: 1.5, head: -0.3, tail: -0.35, sun: wind ? 1.15 + u * 0.55 : 2 }; heat = wind ? 0.35 + u * 0.95 : heat; if (!wind) k = 16; break;
        case 'sun': g = { ...g, flap: 0.12, up: 1.05, sweep: 0.15, bow: -0.38, y: 0.95, head: -0.55, tail: 0.2, sun: 1 - e * 0.45 }; heat = 0.4 + u * 0.7; k = 4; break;
        case 'stun': g = { ...g, flap: 0, up: -0.62, sweep: 0.35, bow: 0.6, y: -1.05, head: 0.75, tail: -0.25, legs: 0.6, sun: 0.4, roll: Math.sin(this.t * 2.4) * 0.09 }; heat = 0; k = 6; break;
        case 'roar': g = { ...g, flap: 0.4, up: 0.7, sweep: -0.35, bow: -0.36, y: 0.9, head: -0.4 + Math.sin(this.t * 38) * 0.03, sun: 1.5 }; heat = 1; rate = 9; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { ...g, flap: 0.2, up: 0.9, sweep: 0.2, bow: -0.5, y: 0.9 + this.dieT * 0.9, head: -0.6, legs: 0.5, sun: 1.7 }; heat = 1; k = 2.5; }
    const s = 1 - Math.exp(-k * dt); for (const i of Object.keys(x) as (keyof typeof x)[]) x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + this.phase * 0.25 - this.heat.value) * Math.min(1, dt * 8);
    const run = Math.min(1, this.speed / 3); this.beat += dt * (rate + run * 3); const f = Math.sin(this.beat), lag = Math.sin(this.beat - 0.9), F = x.flap * (0.24 + run * 0.12), bob = -f * 0.13 * x.flap;
    b.hip.position.set(0, J.hip[1] - 0.35 + x.y * 0.8 + bob, J.hip[2] + x.push); b.hip.rotation.set(x.bow * 0.6 + run * 0.3, 0, x.roll); b.chest.rotation.set(x.bow * 0.4, 0, 0); b.head.rotation.set(x.head - x.bow * 0.5 - run * 0.25 + Math.sin(this.beat - 1.2) * 0.04, Math.sin(this.t * 0.7) * 0.14 * (1 - run), 0);
    for (const [a, w, q] of [[b.armR, b.foreR, -1], [b.armL, b.foreL, 1]] as const) { a.rotation.set(0, -q * (x.sweep + x.fold * 0.35), q * (x.up + f * F)); w.rotation.set(0, -q * (x.sweep * 0.5 + x.fold * 1.1), q * (x.up * 0.35 + lag * F * 0.9 - x.fold * 0.7)); }
    b.shinR.rotation.set(x.tail + run * 0.35 + Math.sin(this.beat - 1.6) * 0.09, Math.sin(this.t * 1.3) * 0.09, 0); const tuck = 0.5 + run * 0.55 - x.legs; b.legR.rotation.set(tuck + lag * 0.05, 0, -0.06); b.legL.rotation.set(tuck - lag * 0.05, 0, 0.06); b.shinL.rotation.set(tuck + 0.15, 0, 0);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5); this.shade.scale.setScalar(1 / (1 + Math.max(0, x.y) * 0.18));
    const h = (this.halo.material as T.ShaderMaterial).uniforms; h.t.value = this.t; h.a.value = this.dead ? Math.max(0, 1 - this.dieT * 0.6) : 1; this.halo.scale.setScalar(Math.max(0.01, x.sun)); let fl = this.flash; if (this.dead) { const q = Math.max(0, this.dieT - 1.4) / 0.9; fl = Math.min(1, q * 1.5); this.root.scale.set(Math.max(0.001, 1 - q * q), 1 + q * 0.6, Math.max(0.001, 1 - q * q)); if (q >= 1) this.gone = true; } setFlash(this.mat, fl, this.dead ? '#ffe9a8' : '#ffffff');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); (this.halo.material as T.Material).dispose(); this.halo.geometry.dispose(); }
}

/** ลูกน้องในนครทราย: ด้วงมรกตหลังทอง หรือหน้ากากตะวันลอยขว้างไฟ */
export class Relic implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height: number; radius = 0.6;
  private body: T.Mesh; private mat: T.Material; private t = Math.random() * 9; private flash = 0; private dieT = 0; private mt = 9; private dur = 1; private lean = 0; private heat = { value: 0 }; private size = 0.92 + Math.random() * 0.2;
  constructor(private mask: boolean) {
    this.height = mask ? 1.8 : 1.25; this.mat = mats(this.heat, mask ? '#ffe2a0' : '#8ff5e0', 'relic');
    this.body = new T.Mesh(geo(mask ? 'relicM' : 'relicB', () => {
      const L: { g: T.BufferGeometry; c: string; m?: T.Matrix4 }[] = [], a = (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => L.push({ g, c, m: mat4(x, y, z, rx, ry, rz, sx, sy, sz) }), ball = new T.SphereGeometry(1, 14, 10);
      if (mask) { // หน้ากากทองมีรัศมี ชายผ้าห้อย
        a(ball, GOLD, 0, 1.15, 0, 0, 0, 0, 0.4, 0.46, 0.2); a(ball, PALE, 0, 1.15, 0.07, 0, 0, 0, 0.33, 0.39, 0.18); for (const s of [-1, 1]) { a(ball, NIGHT, s * 0.13, 1.23, 0.2, 0, 0, s * 0.3, 0.085, 0.045, 0.05); a(ball, GLOW, s * 0.13, 1.23, 0.235, 0, 0, s * 0.3, 0.045, 0.028, 0.03); } a(new T.ConeGeometry(0.05, 0.2, 4), GOLD, 0, 1.13, 0.24, -0.25); a(new T.TorusGeometry(0.075, 0.022, 4, 10, 3.1), ROSE, 0, 0.98, 0.215, 0, 0, Math.PI);
        for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283; a(new T.ConeGeometry(0.07, i % 2 ? 0.22 : 0.36, 4), i % 2 ? ROSE : GOLD, Math.sin(q) * 0.55, 1.15 + Math.cos(q) * 0.6, 0, 0, 0, -q); } for (let i = 0; i < 5; i++) { const [p, c] = quill(0.75 - Math.abs(i - 2) * 0.1, 0.2); const m = mat4((i - 2) * 0.13, 0.78, 0, Math.PI, 0, (i - 2) * 0.16); L.push({ g: p, c: DUSK, m }, { g: c, c: GOLD, m }); }
      } else { // ด้วงมรกต ปีกแข็งสองซีก เขาทอง หกขา
        const jade = '#1f9e92', deep = '#176a7a'; for (const s of [-1, 1]) { a(ball, jade, s * 0.17, 0.52, -0.12, 0.12, 0, s * 0.12, 0.3, 0.3, 0.5); a(new T.TorusGeometry(0.36, 0.028, 4, 18, 3.2).rotateY(Math.PI / 2), GOLD, s * 0.3, 0.44, -0.12, 0, s * 0.25, 0); a(ball, GLOW, s * 0.15, 0.6, 0.49, 0, 0, 0, 0.05); for (let i = 0; i < 3; i++) { a(new T.CylinderGeometry(0.03, 0.045, 0.46, 5), GOLD, s * 0.5, 0.36, 0.25 - i * 0.28, 0, 0, s * 0.95); a(new T.ConeGeometry(0.04, 0.34, 5), CLAW, s * 0.68, 0.17, 0.25 - i * 0.28, Math.PI, 0, 0); } }
        a(ball, deep, 0, 0.5, 0.32, 0, 0, 0, 0.33, 0.24, 0.22); a(ball, GOLD, 0, 0.72, 0.1, 0.2, 0, 0, 0.1, 0.09, 0.16); const horn = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 0.58, 0.45), new T.Vector3(0, 0.78, 0.72), new T.Vector3(0, 1.12, 0.68)]), 8, 0.075, 6); taper(horn, 8, 6); a(horn, GOLD, 0, 0, 0); a(new T.TorusGeometry(0.16, 0.03, 5, 16), GOLD, 0, 0.92, -0.12, 0.3); a(ball, GLOW, 0, 0.92, -0.12, 0, 0, 0, 0.08);
      } return merge(L); }), this.mat); this.body.castShadow = true; this.group.add(this.body);
    const sh = new T.Mesh(new T.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#3a1c20', transparent: true, opacity: 0.45, depthWrite: false })); sh.position.y = 0.03; this.group.add(sh);
  }
  act(_m: string, dur: number) { this.mt = 0; this.dur = dur; } hit() { this.flash = 0.6; } die() { this.dead = true; }
  update(dt: number) {
    this.t += dt; this.mt += dt; const wind = this.mt < this.dur, w = wind ? Math.min(1, (this.mt / this.dur) * 1.5) : this.mt < this.dur + 0.3 ? -1.4 : 0; this.lean += (w - this.lean) * Math.min(1, dt * (w < 0 ? 26 : 8)); this.heat.value = 0.3 + Math.max(0, this.lean);
    const run = Math.min(1, this.speed / 2.5), h = this.mask ? 0.35 + Math.sin(this.t * 2.2) * 0.1 : Math.abs(Math.sin(this.t * 11)) * 0.05 * run; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; this.body.position.set(0, h, this.lean < 0 ? -this.lean * 0.5 : -this.lean * 0.18);
    this.body.rotation.set(-this.lean * (this.mask ? 0.35 : 0.5) + run * 0.12, this.mask ? Math.sin(this.t * 1.1) * 0.22 : Math.sin(this.t * 13) * 0.07 * run, Math.sin(this.t * 1.7) * (this.mask ? 0.1 : 0.02)); if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    let f = this.flash, sc = this.size; if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 5); sc *= Math.max(0.001, 1 - (this.dieT / 0.4) ** 2); if (this.dieT > 0.4) this.gone = true; } this.body.scale.setScalar(sc); setFlash(this.mat, f, '#fff0c0');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); }
}
