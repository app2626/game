import * as T from 'three';
import { GLSL_N3, mat4, merge } from './env';
import { toon } from './toon';

/** สิ่งที่วาดด้วยหมึกของสายพู่กัน: ตัวเป็นหมึกดำ ขอบเรืองสีของเจ้าของ เห็นชัดทั้งในด่านสว่างและมืด */
const INKY = '#141826';
const body = (rim: string) => toon({ color: INKY, rim, rimGain: 1.5, glow: '#05070d', name: 'ink' });
const glowing = (c: string) => new T.MeshBasicMaterial({ color: c });

/** แอ่งหมึกบนพื้น ขอบหยักเหมือนหมึกซึมกระดาษ มีเส้นหมุนข้างใน k = 0–1 ตลอดอายุ */
export const poolMat = (rim: string, gain: number, hold: number) => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, uniforms: { k: { value: 0 }, t: { value: Math.random() * 9 }, c: { value: new T.Color(rim) }, g: { value: gain }, h: { value: hold } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform float k, t, g, h; uniform vec3 c; ${GLSL_N3}
  void main(){ float r = length(u), a = atan(u.x, u.y); vec2 d = vec2(sin(a), cos(a)); float grow = min(1., k * h * 5.); grow = 1. - pow(1. - grow, 3.);
    float e = (.86 + .13 * n3(vec3(d * 2.6, 3.)) - .1 * n3(vec3(d * 9., 7.))) * grow; float q = e - r; if (q < 0.) discard;
    float sw = n3(vec3(sin(a + r * 5. - t * .9) * 2.2, cos(a + r * 5. - t * .9) * 2.2, r * 5.)); float line = smoothstep(.1, .0, abs(sw - .5)) * smoothstep(0., .25, r); float edge = smoothstep(.07, .0, q - .015);
    float out1 = smoothstep(0., .16, 1. - k); vec3 col = mix(vec3(.012, .016, .035), c, clamp(edge * .9 + line * .55 * g, 0., 1.)); gl_FragColor = vec4(col, (.5 + .3 * sw + edge * .5) * smoothstep(0., .03, q) * out1 * (.45 + .55 * g)); }` });

/** รอยตวัดพู่กันกลางอากาศ เส้นขนแห้งขาดเป็นริ้ว t = 0–1 */
export const strokeMat = (rim: string, gain: number) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new T.Color(rim) }, g: { value: gain } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform float t, g; uniform vec3 c; ${GLSL_N3}
  void main(){ float h = min(1.02, t * 2.6); if (u.x > h) discard; float w = pow(sin(3.1416 * clamp(u.x * .94 + .05, 0., 1.)), .6); float d = abs(u.y - .5) * 2. / max(w, .01); if (d > 1.) discard;
    float hair = n3(vec3(u.y * 34., u.x * 3., 1.)); float dry = smoothstep(.35 + .5 * u.x, .15 + .4 * u.x, hair * .9); float a = mix(1., 1. - dry, smoothstep(.25, .9, u.x)) * smoothstep(1., .55, t);
    float edge = smoothstep(.72, .98, d); gl_FragColor = vec4(mix(vec3(.012, .016, .035), c, edge * .95), a * (.88 * (.35 + .65 * g))); }` });

const up = new T.Vector3();
/** เสือหมึก */
export class Tiger {
  group = new T.Group(); private fore = new T.Group(); private hind = new T.Group(); private head = new T.Group(); private tail: T.Group[] = []; private spine = new T.Group(); private mats: T.Material[];
  private from = new T.Vector3(); private to = new T.Vector3(); private fly = 9; private t = 0; private yaw: number;
  constructor(rim: string, private home: () => { x: number; z: number }, yaw: number) {
    const m = body(rim), g = glowing(rim), S = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => ({ g: new T.SphereGeometry(r, 12, 9).scale(sx, sy, sz), m: mat4(x, y, z) }); this.mats = [m, g]; this.yaw = yaw;
    this.spine.position.y = 0.78; this.group.add(this.spine);
    this.spine.add(new T.Mesh(merge([S(0.3, 0, 0.06, 0.36, 0.9, 1.05, 1.15), S(0.25, 0, 0, -0.02, 0.88, 0.95, 1.5), S(0.27, 0, 0.02, -0.42, 0.9, 1, 1.05), S(0.19, 0, 0.17, 0.6, 0.95, 1, 1.15)]), m));
    // ลายพาด: ครึ่งวงบางพาดหลัง
    const bands: { g: T.BufferGeometry; m?: T.Matrix4 }[] = []; for (const [z, r, y] of [[0.5, 0.31, 0.06], [0.32, 0.318, 0.05], [0.12, 0.262, 0.01], [-0.06, 0.242, 0], [-0.24, 0.25, 0.01], [-0.42, 0.278, 0.02], [-0.58, 0.225, 0.02]]) for (const s of [0, 1]) bands.push({ g: new T.TorusGeometry(r, 0.013, 4, 10, 1.05).scale(0.9, 1.04, 1.6).rotateZ(s ? 0.32 : Math.PI - 1.37), m: mat4(0, y, z) });
    this.spine.add(new T.Mesh(merge(bands), g));
    const paw = (z: number) => merge([-1, 1].flatMap((s) => [{ g: new T.CylinderGeometry(0.105, 0.07, 0.42, 8), m: mat4(s * 0.17, -0.2, 0) }, { g: new T.CylinderGeometry(0.068, 0.06, 0.34, 8), m: mat4(s * 0.17, -0.52, z) }, S(0.088, s * 0.17, -0.7, z + 0.05, 1, 0.65, 1.35)]));
    this.fore.position.set(0, 0, 0.42); this.hind.position.set(0, 0, -0.46); this.fore.add(new T.Mesh(paw(0.02), m)); this.hind.add(new T.Mesh(paw(-0.07), m)); this.spine.add(this.fore, this.hind);
    this.head.position.set(0, 0.27, 0.78); this.head.add(new T.Mesh(merge([S(0.215, 0, 0, 0, 1.05, 0.95, 0.95), S(0.115, 0, -0.07, 0.17, 1.15, 0.8, 1.05), S(0.075, 0.15, 0.17, -0.03, 1, 1, 0.5), S(0.075, -0.15, 0.17, -0.03, 1, 1, 0.5), S(0.1, 0.16, -0.08, 0.02, 0.7, 1.1, 0.8), S(0.1, -0.16, -0.08, 0.02, 0.7, 1.1, 0.8)]), m));
    this.head.add(new T.Mesh(merge([S(0.027, 0.088, 0.035, 0.187, 1.35, 0.7, 0.6), S(0.027, -0.088, 0.035, 0.187, 1.35, 0.7, 0.6), ...[0.09, 0.13, 0.17].map((y, i) => ({ g: new T.BoxGeometry(0.1 - i * 0.022, 0.014, 0.02), m: mat4(0, y, 0.185 - i * 0.022, -0.35) })), { g: new T.BoxGeometry(0.014, 0.1, 0.02), m: mat4(0, 0.13, 0.178, -0.35) }, ...[-1, 1].map((s) => ({ g: new T.ConeGeometry(0.014, 0.07, 5).rotateX(Math.PI), m: mat4(s * 0.05, -0.165, 0.24) }))]), g));
    this.spine.add(this.head); let p: T.Object3D = this.spine; for (let i = 0; i < 5; i++) { const s = new T.Group(); s.position.set(0, i ? 0 : 0.1, i ? -0.19 : -0.66); s.add(new T.Mesh(new T.CapsuleGeometry(0.05 - i * 0.005, 0.16, 3, 7).rotateX(Math.PI / 2).translate(0, 0, -0.09), i === 4 ? g : m)); p.add(s); this.tail.push(s); p = s; }
    this.group.traverse((o) => { o.frustumCulled = false; }); const h = home(); this.group.position.set(h.x + Math.sin(yaw + 0.9) * 1.6, 0, h.z + Math.cos(yaw + 0.9) * 1.6); this.group.scale.setScalar(0.01); this.group.rotation.y = yaw;
  }
  get pos() { return this.group.position; }
  /** กระโจนไปลงที่ x z */
  leap(x: number, z: number) { this.from.copy(this.group.position).setY(0); this.to.set(x, 0, z); const dx = x - this.from.x, dz = z - this.from.z; if (Math.hypot(dx, dz) > 0.9) this.yaw = Math.atan2(dx, dz); this.fly = 0; }
  /** left = เวลาที่เหลือ */
  update(dt: number, left: number) {
    this.t += dt; this.fly += dt; const g = this.group, f = Math.min(1, this.fly / 0.28), air = Math.sin(f * Math.PI), idle = Math.min(1, Math.max(0, this.fly - 0.3) * 4), far = this.from.distanceTo(this.to);
    if (this.fly < 0.6) { g.position.lerpVectors(this.from, this.to, f); if (f < 1) g.position.y = air * (0.25 + Math.min(1.1, far * 0.16)); }
    // ไม่มีเป้า เดินตามเจ้าของห่างๆ
    else if (this.fly > 1.3) { const h = this.home(), dx = h.x - g.position.x, dz = h.z - g.position.z, d = Math.hypot(dx, dz); if (d > 2.2) { const v = Math.min(9, d * 2.4) * dt; this.yaw = Math.atan2(dx, dz); g.position.x += (dx / d) * v; g.position.z += (dz / d) * v; this.trot = 1; } else this.trot = 0; g.position.y = 0; }
    const w = this.trot && this.fly > 1.3 ? Math.sin(this.t * 13) : 0, turn = Math.atan2(Math.sin(this.yaw - g.rotation.y), Math.cos(this.yaw - g.rotation.y)); g.rotation.y += turn * Math.min(1, dt * 16);
    const bite = f < 1 ? f : 0; this.spine.rotation.x = f < 1 ? (0.5 - f) * -1.1 : Math.sin(this.t * 2.2) * 0.02; this.fore.rotation.x = f < 1 ? -1.25 * air - 0.35 : w * 0.7 + (1 - idle) * -0.25; this.hind.rotation.x = f < 1 ? 1.05 * air + 0.2 : -w * 0.7; this.head.rotation.set(-0.15 + bite * 0.5 + Math.sin(this.t * 2.2) * 0.05, idle * Math.sin(this.t * 1.1) * 0.3, 0);
    this.tail.forEach((s, i) => s.rotation.set((i < 2 ? 0.3 : 0.38) - (f < 1 ? 0.25 : 0), Math.sin(this.t * 3.4 - i * 0.7) * 0.26, 0)); const s = Math.min(1, this.t * 3.2) * Math.min(1, Math.max(0.01, left * 3)); g.scale.set(s * 1.15, s * s * 1.15, s * 1.15);
  }
  private trot = 0;
  dispose() { this.group.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); }
}

/** มังกรหมึกเลื้อยพุ่งไปตามแนว: ลำตัวเป็นปล้องก้อนเดียว หัวมีเขา หนวด และตาเรือง */
export class Loong {
  group = new T.Group(); private seg: T.InstancedMesh; private fin: T.InstancedMesh; private head = new T.Group(); private mats: T.Material[]; private o = new T.Object3D(); private p = new T.Vector3(); private q = new T.Vector3(); headAt = new T.Vector3();
  static N = 34;
  constructor(rim: string, private x: number, private z: number, private rot: number, private len: number) {
    const m = body(rim), g = glowing(rim), N = Loong.N; this.mats = [m, g]; this.seg = new T.InstancedMesh(new T.SphereGeometry(1, 11, 8), m, N); this.fin = new T.InstancedMesh(new T.ConeGeometry(0.32, 0.95, 4).scale(0.28, 1, 1).rotateX(-0.75).translate(0, 1.15, -0.25), g, N);
    const S = (r: number, x: number, y: number, z: number, a = 1, b = 1, c = 1) => ({ g: new T.SphereGeometry(r, 12, 9).scale(a, b, c), m: mat4(x, y, z) }), side = <A>(f: (s: number) => A) => [f(-1), f(1)];
    const horn = (s: number, k: number) => new T.TubeGeometry(new T.CatmullRomCurve3([[0.2, 0.3, -0.05], [0.34, 0.62, -0.4], [0.3, 0.95, -0.95], [0.46, 1.2, -1.35]].map(([a, b, c]) => new T.Vector3(s * a * k, b * k, c * k))), 10, 0.055, 5), beard = (s: number) => new T.TubeGeometry(new T.CatmullRomCurve3([[0.22, -0.1, 0.95], [0.75, 0.1, 0.8], [1.05, -0.05, 0.1], [0.95, 0.2, -0.9]].map(([a, b, c]) => new T.Vector3(s * a, b, c))), 16, 0.026, 4);
    this.head.add(new T.Mesh(merge([S(0.5, 0, 0, 0, 1, 0.9, 1.05), S(0.32, 0, -0.02, 0.62, 1, 0.6, 1.5), S(0.25, 0, -0.32, 0.45, 0.95, 0.4, 1.7), S(0.12, 0.14, 0.14, 1.0), S(0.12, -0.14, 0.14, 1.0), ...side((s) => S(0.17, s * 0.3, 0.28, 0.28, 1, 0.8, 1.3))]), m));
    this.head.add(new T.Mesh(merge([...side((s) => ({ g: horn(s, 1) })), ...side((s) => ({ g: beard(s) })), ...side((s) => S(0.075, s * 0.33, 0.2, 0.42, 0.8, 0.8, 1.2)), ...side((s) => ({ g: new T.ConeGeometry(0.05, 0.2, 5).rotateX(Math.PI), m: mat4(s * 0.17, -0.2, 0.95) })), ...[0, 1, 2, 3, 4].flatMap((i) => side((s) => ({ g: new T.ConeGeometry(0.11, 0.85, 4).rotateX(-1.75).translate(0, 0, -0.45), m: mat4(s * 0.38 * Math.sin(0.4 + i * 0.6), 0.36 - i * 0.18, -0.25, 0, s * -0.35, 0) })))]), g));
    this.group.add(this.seg, this.fin, this.head); this.group.traverse((o) => { o.frustumCulled = false; }); this.at(0, 1);
  }
  private spot(d: number, out: T.Vector3) { const w = Math.sin(d * 0.62) * 1.25 * Math.min(1, Math.max(0, d + 1) / 3), s = Math.sin(this.rot), c = Math.cos(this.rot); return out.set(this.x + s * d + c * w, 1.55 + Math.cos(d * 0.55) * 0.55 + Math.max(0, -d) * 0.5, this.z + c * d - s * w); }
  /** k = 0–1 ตลอดการพุ่ง a = ความหนาของหมึก */
  at(k: number, a: number) {
    const lead = -1 + k * (this.len + 9), { o, p, q } = this, N = Loong.N; for (let i = 0; i < N; i++) { const d = lead - 0.35 - i * 0.27, f = i / N, r = (0.46 * Math.sin(Math.min(1, 0.32 + f * 2.2) * 1.57) * (1 - f * f * 0.93) + 0.015) * a * (d < -1.5 ? 0.001 : 1) * (d > this.len + 0.5 ? Math.max(0.001, 1 - (d - this.len - 0.5) * 0.8) : 1); this.spot(d, p); this.spot(d + 0.2, q); o.position.copy(p); o.up.set(0, 1, 0); o.lookAt(q); o.scale.set(r, r, r * 1.15); o.updateMatrix(); this.seg.setMatrixAt(i, o.matrix); if (i % 2) o.scale.setScalar(0.0001); o.updateMatrix(); this.fin.setMatrixAt(i, o.matrix); }
    this.seg.instanceMatrix.needsUpdate = this.fin.instanceMatrix.needsUpdate = true; this.spot(lead, p); this.spot(lead + 0.3, q); this.head.position.copy(p); this.head.up.copy(up.set(0, 1, 0)); this.head.lookAt(q); const fade = lead > this.len + 0.5 ? Math.max(0.001, 1 - (lead - this.len - 0.5) * 0.55) : 1; this.head.scale.setScalar(1.05 * a * fade); this.headAt.copy(p);
  }
  dispose() { this.seg.dispose(); this.fin.dispose(); this.seg.geometry.dispose(); this.fin.geometry.dispose(); this.head.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); }
}
