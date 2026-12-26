import * as T from 'three';
import { geo, type Actor } from './beasts';
import { mat4, merge, softDot } from './env';
import { BN, build, taper, type Bn, type Part } from './golem';
import { setFlash, toon } from './toon';

/** จอมดาบเงาไร้นาม: นักดาบลอยตัว หน้ากากไม่มีหน้า เขาคู่ แขนเสื้อกว้าง และดาบบริวารหกเล่มกางหลัง
 *  ใช้ชื่อกระดูกชุดเดียวกับขุนพลศิลา แต่ขาสี่ท่อนเป็นชายเสื้อสี่ด้าน */
type P3 = [number, number, number];
const UP: Partial<Record<Bn, Bn>> = { chest: 'hip', head: 'chest', armR: 'chest', foreR: 'armR', armL: 'chest', foreL: 'armL', legR: 'hip', shinR: 'hip', legL: 'hip', shinL: 'hip' };
const J: Record<Bn, P3> = { hip: [0, 2.35, 0], chest: [0, 2.75, 0], head: [0, 4.15, 0.06], armR: [-0.72, 3.85, 0], foreR: [-1.42, 3.05, 0.1], armL: [0.72, 3.85, 0], foreL: [1.42, 3.05, 0.1], legR: [0, 2.35, 0.3], shinR: [0, 2.35, -0.3], legL: [-0.36, 2.35, 0], shinL: [0.36, 2.35, 0] };
const INK = '#2c2752', NIGHT = '#1b1838', PLUM = '#5a3f8c', GOLD = '#c79a4a', BONE = '#eee8f4', HAIR = '#141127', STEEL = '#aab2d6', GLOW = '#b794ff';
/** สีที่ช่องน้ำเงินเต็มคือส่วนที่เรืองแสงเอง */
const LIT = 'float hot = step(.97, diffuseColor.b); glow = vec3(.62, .42, 1.) * hot * (.6 + uHeat * 1.1) + vec3(.35, .2, .8) * uHeat * .07;';

/** แผ่นผ้าโค้งเป็นเสี้ยวของกรวย บานที่ชาย ชายหยักแหลม */
function flap(mid: number, half: number, r0: number, r1: number, h: number, cut: number, wave = 0.09, nu = 8, nv = 6) {
  const p: number[] = [], ix: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = mid + (u - 0.5) * 2 * half, r = r0 + (r1 - r0) * Math.pow(v, 1.25) + Math.cos(u * nu * Math.PI) * wave * v, y = -h * v - (i % 2 ? 0 : cut) * v * v; p.push(Math.sin(a) * r, y, Math.cos(a) * r); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** ดาบหนึ่งเล่ม ปลายชี้ +y */
const sword = (len: number, w: number): { g: T.BufferGeometry; c: string; m?: T.Matrix4 }[] => [{ g: new T.CylinderGeometry(w * 0.75, w, len, 4).scale(1, 1, 0.24).translate(0, len / 2 + 0.1, 0), c: STEEL }, { g: new T.ConeGeometry(w * 0.75, w * 4, 4).scale(1, 1, 0.24).translate(0, len + 0.1 + w * 2, 0), c: STEEL }, { g: new T.BoxGeometry(w * 0.36, len * 0.96, w * 0.62).translate(0, len / 2 + 0.12, 0), c: GLOW }, { g: new T.BoxGeometry(w * 4.6, w * 0.7, w * 1.3), c: GOLD, m: mat4(0, 0.06, 0) }, { g: new T.CylinderGeometry(w * 0.42, w * 0.48, w * 6, 7).translate(0, -w * 3, 0), c: PLUM }, { g: new T.SphereGeometry(w * 0.62, 8, 6), c: GOLD, m: mat4(0, -w * 6.2, 0) }];

function parts(): Part[] {
  const L: Part[] = [], put = (b: Bn, g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => L.push({ g, c, b, m: mat4(x, y, z, rx, ry, rz, sx, sy, sz) }), cone = (R: number, h: number, n = 6) => new T.ConeGeometry(R, h, n).translate(0, h / 2, 0), ball = new T.SphereGeometry(1, 14, 10);
  // ชายเสื้อสี่ด้าน สองชั้น มีขอบทองและซับในม่วง
  for (const [b, mid, h] of [['legR', 0, 1.85], ['shinR', Math.PI, 2.15], ['legL', -Math.PI / 2, 1.95], ['shinL', Math.PI / 2, 1.95]] as [Bn, number, number][]) { put(b, flap(mid, 0.92, 0.42, 1.18, h, 0.34), NIGHT, 0, 2.45, 0); put(b, flap(mid, 0.6, 0.46, 1.1, h * 0.72, 0.3, 0.05), INK, 0, 2.47, 0); put(b, flap(mid, 0.16, 0.49, 1.13, h * 0.86, 0.22, 0.02, 2), b === 'legR' ? PLUM : INK, 0, 2.47, 0); if (b === 'legR') for (const s of [-1, 1]) put(b, flap(mid + s * 0.17, 0.02, 0.5, 1.15, h * 0.84, 0, 0, 2), GOLD, 0, 2.48, 0); }
  // เอว อก คอเสื้อไขว้
  put('hip', new T.CylinderGeometry(0.44, 0.5, 0.36, 14).scale(1, 1, 0.82), PLUM, 0, 2.55, 0); for (const y of [2.38, 2.72]) put('hip', new T.TorusGeometry(0.47, 0.035, 5, 22).rotateX(Math.PI / 2).scale(1, 1, 0.84), GOLD, 0, y, 0); put('hip', new T.TorusGeometry(0.17, 0.04, 6, 18), GOLD, 0, 2.55, 0.42); put('hip', new T.OctahedronGeometry(0.09), GLOW, 0, 2.55, 0.44);
  put('chest', new T.CylinderGeometry(0.66, 0.42, 1.0, 14).scale(1, 1, 0.68), INK, 0, 3.22, 0); put('chest', ball, INK, 0, 3.72, 0, 0, 0, 0, 0.7, 0.3, 0.44); put('chest', new T.CylinderGeometry(0.17, 0.2, 0.34, 10), HAIR, 0, 4.0, 0.03);
  for (const s of [-1, 1]) { put('chest', new T.BoxGeometry(0.15, 1.05, 0.06), s < 0 ? GOLD : PLUM, s * 0.17, 3.42, 0.41, -0.16, 0, s * 0.36); const t = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * 0.16, 4.15, -0.24), new T.Vector3(s * 0.5, 4.12, -0.02), new T.Vector3(s * 0.34, 3.78, 0.38)]), 8, 0.1, 6); put('chest', t, PLUM, 0, 0, 0);
    // เกราะไหล่เป็นใบมีดซ้อน
    const a: Bn = s < 0 ? 'armR' : 'armL', f: Bn = s < 0 ? 'foreR' : 'foreL'; for (let i = 0; i < 3; i++) { put(a, new T.SphereGeometry(0.5, 12, 6, 0, 6.3, 0, 1.2).scale(1.15 - i * 0.12, 0.62, 0.9), i % 2 ? PLUM : NIGHT, s * (0.8 + i * 0.13), 3.78 - i * 0.17, 0, 0, 0, -s * 0.42); put(a, new T.TorusGeometry(0.47, 0.03, 5, 18).rotateX(Math.PI / 2).scale(1.15 - i * 0.12, 1, 0.9), GOLD, s * (0.8 + i * 0.13), 3.97 - i * 0.17, 0, 0, 0, -s * 0.42); } put(a, cone(0.09, 0.75), BONE, s * 1.05, 4.02, 0, 0, 0, -s * 0.95);
    // แขนกับแขนเสื้อกว้าง ห้อยลงและชายแหลม
    const dir = Math.atan2(s * 0.7, -0.8); put(a, new T.CylinderGeometry(0.2, 0.26, 1.08, 9), INK, s * 1.07, 3.45, 0.05, 0, 0, dir + Math.PI); put(f, new T.CylinderGeometry(0.22, 0.5, 1.0, 12, 1, true).scale(1, 1, 0.62), NIGHT, s * 1.55, 2.62, 0.14, -0.12, 0, s * 0.16); put(f, new T.TorusGeometry(0.5, 0.04, 5, 22).rotateX(Math.PI / 2).scale(1, 1, 0.62), GOLD, s * 1.63, 2.13, 0.2, -0.12, 0, s * 0.16); put(f, flap(s * 1.2, 0.9, 0.3, 0.62, 1.25, 0.4, 0.05, 6, 4), PLUM, s * 1.52, 2.75, 0.02); put(f, new T.CylinderGeometry(0.11, 0.1, 0.5, 8), HAIR, s * 1.62, 2.0, 0.2, -0.12, 0, s * 0.1); put(f, ball, BONE, s * 1.65, 1.78, 0.24, 0, 0, 0, 0.13, 0.16, 0.13); }
  // หน้ากากไม่มีหน้า มีเพียงรอยแยกเรืองแสง
  put('head', new T.SphereGeometry(0.34, 16, 12), HAIR, 0, 4.48, 0, 0, 0, 0, 1, 1.12, 1); put('head', new T.SphereGeometry(0.33, 18, 12, 0, Math.PI, 0.25, 2.3).scale(0.92, 1.25, 0.72), BONE, 0, 4.42, 0.12); put('head', new T.BoxGeometry(0.035, 0.5, 0.04), GLOW, 0, 4.5, 0.36, -0.08); for (const s of [-1, 1]) { put('head', new T.SphereGeometry(0.055, 8, 5).scale(1.9, 0.34, 0.5), HAIR, s * 0.12, 4.47, 0.335, 0, s * 0.3, s * -0.25); put('head', new T.BoxGeometry(0.03, 0.2, 0.03), PLUM, s * 0.17, 4.27, 0.315, -0.1, s * 0.4, 0); }
  // มงกุฎเขา ผมยาว
  for (const s of [-1, 1]) { const t = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * 0.2, 4.72, 0.08), new T.Vector3(s * 0.58, 4.98, 0.02), new T.Vector3(s * 0.74, 5.42, -0.1), new T.Vector3(s * 0.5, 5.92, -0.06)]), 12, 0.1, 7); taper(t, 12, 7); put('head', t, NIGHT, 0, 0, 0); put('head', new T.TorusGeometry(0.105, 0.03, 5, 12), GOLD, s * 0.4, 4.86, 0.05, 0, Math.PI / 2, s * 0.6); }
  put('head', new T.TorusGeometry(0.33, 0.045, 5, 22).rotateX(Math.PI / 2), GOLD, 0, 4.7, 0.02, 0.12); put('head', cone(0.07, 0.42, 4), GOLD, 0, 4.72, 0.33, 0.1); put('head', new T.OctahedronGeometry(0.07), GLOW, 0, 4.76, 0.36);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3, l = 1.9 - Math.abs(i - 3) * 0.16, t = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(Math.sin(a) * 0.26, 4.68, -0.2), new T.Vector3(Math.sin(a) * 0.5, 4.1, -0.5), new T.Vector3(Math.sin(a) * 0.72, 4.68 - l * 0.8, -0.62), new T.Vector3(Math.sin(a) * 0.8, 4.68 - l * 1.25, -0.85)]), 8, 0.12, 5); taper(t, 8, 5); put(i % 3 ? 'chest' : 'head', t, HAIR, 0, 0, 0); }
  // ดาบยาวในมือขวา ปลายชี้หน้า
  for (const p of sword(3.1, 0.125)) L.push({ g: p.g, c: p.c, b: 'foreR', m: mat4(-1.65, 1.78, 0.24, Math.PI / 2 + 0.25).multiply(p.m ?? new T.Matrix4()) });
  return L;
}
const REST = { bow: 0, twist: 0, y: 0, head: 0, aR: 0.1, aRz: 0, fR: -0.35, aL: 0.12, aLz: 0, fL: -0.3, push: 0, fan: 1, up: 0, out: 1, spin: 0, drop: 0 };
const mats = (heat: T.IUniform, rim: string, name: string) => toon({ color: '#fff', vertexColors: true, side: T.DoubleSide, rim, rimGain: 0.55, rimPower: 2.4, uniforms: { uHeat: heat }, lit: LIT, name });

export class Shade implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 5.2; radius = 2.1; phase = 0;
  private root = new T.Group(); private b = {} as Record<Bn, T.Bone>; private mat: T.Material; private heat = { value: 0 }; private x = { ...REST }; private ring: T.InstancedMesh; private aura: T.Mesh; private ang = 0;
  private t = Math.random() * 9; private move = ''; private mt = 0; private dur = 1; private flash = 0; private dieT = 0; private swing = 0;
  constructor(detail: number) {
    const bones = BN.map((n) => (this.b[n] = new T.Bone())); for (const n of BN) { const p = UP[n], a = J[n], q = p ? J[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    this.root.add(this.b.hip); this.group.add(this.root); this.root.updateMatrixWorld(true); this.mat = mats(this.heat, '#a9a0ff', 'shade');
    const sk = new T.SkinnedMesh(geo('shade', () => build(parts())), this.mat); sk.frustumCulled = false; sk.castShadow = true; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(new T.Skeleton(bones));
    this.ring = new T.InstancedMesh(geo('shadeS', () => merge(sword(1.75, 0.1).map((p) => ({ ...p })))), this.mat, 6); this.ring.frustumCulled = false; this.ring.castShadow = detail > 0; this.root.add(this.ring);
    // วงจันทร์ดับหลังตัว ให้เห็นเงาคมในป่ามืด
    this.aura = new T.Mesh(new T.PlaneGeometry(6.4, 6.4), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 }, h: this.heat }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, a, h; void main(){ float d = length(u), an = atan(u.y, u.x), R = .52; float rim = smoothstep(.03, 0., abs(d - R)) * (.7 + .3 * sin(an * 3. + t)), co = exp(-max(0., d - R) * 9.) * step(R, d) * (.65 + .35 * sin(an * 9. - t * .8)), tick = smoothstep(.012, 0., abs(d - R * .82)) * step(.4, fract(an * 3.82 + t * .1)); float o = clamp(rim + co * .55 + tick * .5, 0., 1.) * smoothstep(1., .8, d) * a * (.7 + .3 * h); gl_FragColor = vec4(mix(vec3(.55, .38, 1.), vec3(.95, .9, 1.), rim * .8), o); }' })); this.aura.position.set(0, 1.75, -0.95); this.aura.renderOrder = 4; this.b.chest.add(this.aura);
    const sh = new T.Mesh(new T.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#070514', transparent: true, opacity: 0.6, depthWrite: false })); sh.position.y = 0.03; this.root.add(sh);
  }
  /** ละอองเงาจากชายเสื้อ */
  mouth(o: T.Vector3) { const a = Math.random() * 6.283; return this.root.localToWorld(o.set(Math.sin(a) * 1.1, 0.35 + Math.random() * 0.5, Math.cos(a) * 1.1)); }
  act(move: string, dur: number) { if (this.move === 'cleave' && move === 'cleave') this.swing ^= 1; else if (move === 'cleave') this.swing = 0; this.move = move; this.mt = 0; this.dur = dur; }
  hit() { this.flash = 0.35; }
  die() { if (!this.dead) { this.dead = true; this.move = ''; } }
  update(dt: number) {
    const { b, x } = this; this.t += dt; this.mt += dt; const u = this.mt / this.dur, post = this.mt - this.dur, wind = u < 1, e = Math.min(1, u * 1.5); let g = { ...REST }, heat = 0, k = 7, turn = 0.5;
    if (this.move && post < 0.65) {
      heat = wind ? u * u : Math.max(0, 1 - post * 2); const s = this.swing ? -1 : 1;
      switch (this.move) {
        case 'cleave': g = wind ? { ...g, twist: 0.95 * s * e, bow: -0.08, aR: s > 0 ? -1.2 * e : -1.6 * e, aRz: (s > 0 ? -1.15 : 0.85) * e, fR: -0.2, aL: -0.4, y: 0.15, push: -0.25, fan: 1.25 } : { ...g, twist: -1.15 * s, bow: 0.3, aR: -1.35, aRz: s > 0 ? 0.75 : -1.2, fR: 0.1, aL: 0.5, aLz: 0.6, y: -0.25, push: 0.7, fan: 0.6 }; if (!wind) k = 26; break;
        case 'cross': g = wind ? { ...g, aL: -2.7, aLz: 0.1, fL: -0.3, aR: 0.5, aRz: -0.5, head: -0.25, bow: -0.16, y: 0.45, up: 2.4 * e, out: 1.5 } : { ...g, aL: -0.7, fL: 0.1, bow: 0.35, y: 0.1, up: -1.4, out: 1.9 }; if (!wind) k = 22; turn = 4; break;
        case 'march': g = wind ? { ...g, aR: -2.7, aRz: 0.15, fR: -1.2, aL: -2.5, aLz: -0.1, fL: -0.5, head: -0.2, y: 0.7, bow: -0.15, up: 1.6, out: 1.7 } : { ...g, aR: -0.95, aRz: 0.3, fR: 0.9, aL: -0.9, bow: 0.42, y: -0.2, up: -0.9, out: 2.2 }; k = wind ? 6 : 22; turn = 2.5; break;
        case 'seal': g = { ...g, aR: -1.15, aRz: -0.35, fR: -1.15, aL: -1.15, aLz: 0.35, fL: -1.15, y: 0.95 + Math.sin(this.t * 2) * 0.08, bow: 0.05, up: 0.2, out: 1.75, spin: 1, head: 0.12 }; heat = 0.45 + u * 0.8; k = 4; turn = 1.5 + u * 5; break;
        case 'stun': g = { ...g, y: -0.72, bow: 0.62, head: 0.55, twist: Math.sin(this.t * 2.6) * 0.16, aR: -0.25, aRz: 0.1, fR: -0.1, aL: -0.35, fL: -0.2, drop: 1, out: 1.7 }; heat = 0; turn = 0; k = 6; break;
        case 'roar': g = { ...g, bow: -0.28, aR: -0.6, aRz: -1.2, aL: -0.6, aLz: 1.2, fR: -0.3, fL: -0.5, head: -0.3 + Math.sin(this.t * 38) * 0.03, y: 0.5, out: 1.6, spin: 1 }; heat = 1; turn = 5; break;
      }
    }
    if (this.dead) { this.dieT += dt; g = { ...g, y: 0.6, bow: -0.35, head: -0.4, aR: 0.3, aRz: -0.9, aL: 0.3, aLz: 0.9, out: 2.6, spin: 1 }; heat = 1; k = 2.5; turn = 3; }
    const s = 1 - Math.exp(-k * dt); for (const i of Object.keys(x) as (keyof typeof x)[]) x[i] += (g[i] - x[i]) * s; this.heat.value += (heat + this.phase * 0.3 - this.heat.value) * Math.min(1, dt * 8); this.ang += dt * turn * x.spin + dt * 0.1;
    const run = Math.min(1, this.speed / 3), br = Math.sin(this.t * 1.7), sw = (o: number) => Math.sin(this.t * 2.1 + o) * 0.05;
    b.hip.position.set(0, J.hip[1] + 0.12 + x.y + br * 0.07, x.push); b.hip.rotation.set(x.bow * 0.35 + run * 0.18, x.twist * 0.35, 0); b.chest.rotation.set(x.bow * 0.7 + br * 0.015, x.twist * 0.75, 0); b.head.rotation.set(x.head - x.bow * 0.4 - run * 0.12, -x.twist * 0.6 + Math.sin(this.t * 0.6) * 0.1 * (1 - run), 0);
    b.armR.rotation.set(x.aR + br * 0.03, 0, x.aRz); b.foreR.rotation.set(x.fR, 0, 0); b.armL.rotation.set(x.aL - br * 0.03, 0, x.aLz); b.foreL.rotation.set(x.fL, 0, 0);
    // ชายเสื้อลู่ตามความเร็วและแรงเหวี่ยง
    const lag = run * 0.42 + x.push * 0.25, tw = x.twist * 0.12; b.legR.rotation.set(lag * 0.8 + sw(0) - 0.03, tw, 0); b.shinR.rotation.set(lag * 1.25 + sw(1.4) + 0.05, tw, 0); b.legL.rotation.set(lag, tw, -0.05 + sw(2.6)); b.shinL.rotation.set(lag, tw, 0.05 + sw(3.9));
    // ดาบหกเล่ม: กางเป็นพัดหลังตัว หรือหมุนเป็นวงรอบตัว
    for (let i = 0; i < 6; i++) {
      const f = (i - 2.5) * 0.36 * x.fan, o = this.ang + (i / 6) * 6.283, bob = Math.sin(this.t * 1.9 + i * 1.3) * 0.08, K = x.spin, D = x.drop; P.set(Math.sin(f) * 1.35 * x.out, 3.1 + Math.cos(f) * 0.95 * x.out + bob + x.up + x.y, -1.05 - Math.abs(f) * 0.12); E.set(-0.12, 0, -f); Q.setFromEuler(E);
      if (K > 0.01) { V.set(Math.sin(o) * 1.75 * x.out, 2.3 + bob + x.up * 0.5 + x.y * 0.5, Math.cos(o) * 1.75 * x.out); P.lerp(V, K); E.set(Math.PI, o, 0, 'YXZ'); R.setFromEuler(E); Q.slerp(R, K); E.order = 'XYZ'; }
      if (D > 0.01) { V.set(Math.sin(i * 1.05 + 0.5) * 2.3, 1.75, Math.cos(i * 1.05 + 0.5) * 2.3 - 0.3); P.lerp(V, D); E.set(Math.PI + Math.sin(i * 7) * 0.3, i, Math.cos(i * 5) * 0.3); R.setFromEuler(E); Q.slerp(R, D); }
      S.setScalar(1); this.ring.setMatrixAt(i, M.compose(P, Q, S));
    } this.ring.instanceMatrix.needsUpdate = true;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    const au = (this.aura.material as T.ShaderMaterial).uniforms; au.t.value = this.t; au.a.value = (1 - x.drop) * (this.dead ? Math.max(0, 1 - this.dieT) : 1); let fl = this.flash; if (this.dead) { const f = Math.max(0, this.dieT - 1.4) / 0.9; fl = Math.min(1, f * 1.5); this.root.scale.set(Math.max(0.001, 1 - f * f), 1 + f * 0.6, Math.max(0.001, 1 - f * f)); if (f >= 1) this.gone = true; } setFlash(this.mat, fl, this.dead ? '#d9c8ff' : '#ffffff');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); this.ring.dispose(); (this.aura.material as T.Material).dispose(); this.aura.geometry.dispose(); }
}
const P = new T.Vector3(), V = new T.Vector3(), S = new T.Vector3(), Q = new T.Quaternion(), R = new T.Quaternion(), E = new T.Euler(), M = new T.Matrix4();

/** ลูกน้องในป่าไผ่: หุ่นเงาหมวกสานถือดาบ หรือร่มวิญญาณขว้างไฟ รวมทั้งตัวเป็นชิ้นเดียว */
export class Wisp implements Actor {
  group = new T.Group(); pos = new T.Vector3(); yaw = 0; speed = 0; dead = false; gone = false; height = 1.7; radius = 0.6;
  private body: T.Mesh; private mat: T.Material; private t = Math.random() * 9; private flash = 0; private dieT = 0; private mt = 9; private dur = 1; private lean = 0; private heat = { value: 0 }; private size = 0.92 + Math.random() * 0.2;
  constructor(private lamp: boolean) {
    this.mat = mats(this.heat, '#bcb4ff', 'wisp');
    this.body = new T.Mesh(geo(lamp ? 'wispU' : 'wispS', () => {
      const L: { g: T.BufferGeometry; c: string; m?: T.Matrix4 }[] = [], a = (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => L.push({ g, c, m: mat4(x, y, z, rx, ry, rz) });
      if (lamp) { // ร่มกระดาษ ตาเดียวเรืองแสง ห้อยพู่
        for (let i = 0; i < 12; i++) a(flap((i / 12) * 6.283, 0.262, 0.03, 0.62, 0.62, 0.06, 0, 2, 3), i % 2 ? '#7d63b8' : '#e4dcf2', 0, 1.6, 0); a(new T.ConeGeometry(0.07, 0.2, 7), GOLD, 0, 1.66, 0); a(new T.CylinderGeometry(0.035, 0.035, 1.15, 6), '#6b4a3a', 0, 0.85, 0); a(new T.TorusGeometry(0.09, 0.03, 5, 12, 4), '#6b4a3a', 0.08, 0.27, 0); a(new T.SphereGeometry(0.19, 12, 8), BONE, 0, 1.26, 0.38); a(new T.SphereGeometry(0.1, 10, 7), GLOW, 0, 1.27, 0.5); a(new T.SphereGeometry(0.045, 8, 6), HAIR, 0, 1.27, 0.59);
        for (const s of [-1, 1]) { a(new T.CylinderGeometry(0.012, 0.012, 0.3, 4), GOLD, s * 0.5, 0.86, 0.1); a(new T.OctahedronGeometry(0.075).scale(1, 1.4, 1), GLOW, s * 0.5, 0.66, 0.1); }
      } else { // หุ่นเงา เสื้อขาดปลายแหลม หมวกสานใหญ่
        a(flap(0, Math.PI, 0.15, 0.4, 0.85, 0.22, 0.05, 14, 4), INK, 0, 1.12, 0); a(flap(0, Math.PI, 0.17, 0.42, 0.42, 0.12, 0.03, 12, 3), PLUM, 0, 1.16, 0); a(new T.SphereGeometry(0.2, 12, 8), HAIR, 0, 1.26, 0); a(new T.SphereGeometry(0.17, 12, 8, 0, Math.PI, 0.4, 2).scale(1, 1.15, 0.6), BONE, 0, 1.23, 0.09); for (const s of [-1, 1]) a(new T.SphereGeometry(0.034, 7, 5).scale(1.5, 0.6, 0.6), GLOW, s * 0.07, 1.24, 0.19, 0, 0, -s * 0.3);
        a(new T.ConeGeometry(0.58, 0.32, 16, 1, true), '#b59b6c', 0, 1.52, 0, 0.06); a(new T.TorusGeometry(0.57, 0.022, 4, 24).rotateX(Math.PI / 2), '#7a5f3e', 0, 1.36, 0.01, 0.06); a(new T.ConeGeometry(0.13, 0.1, 10), '#7d63b8', 0, 1.66, 0);
        for (const s of [-1, 1]) a(new T.ConeGeometry(0.12, 0.45, 8, 1, true), PLUM, s * 0.3, 0.9, 0.14, -0.7, 0, s * 0.5); for (const p of sword(0.75, 0.055)) L.push({ g: p.g, c: p.c, m: mat4(-0.36, 0.76, 0.3, 1.1, 0, 0.15).multiply(p.m ?? new T.Matrix4()) });
      } return merge(L); }), this.mat); this.body.castShadow = true; this.group.add(this.body);
    const sh = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softDot(), color: '#6a4ad8', transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); sh.position.y = 0.03; this.group.add(sh);
  }
  act(_m: string, dur: number) { this.mt = 0; this.dur = dur; } hit() { this.flash = 0.6; } die() { this.dead = true; }
  update(dt: number) {
    this.t += dt; this.mt += dt; const wind = this.mt < this.dur, w = wind ? Math.min(1, (this.mt / this.dur) * 1.5) : this.mt < this.dur + 0.3 ? -1.4 : 0; this.lean += (w - this.lean) * Math.min(1, dt * (w < 0 ? 26 : 8)); this.heat.value = 0.3 + Math.max(0, this.lean);
    const run = Math.min(1, this.speed / 2.5), h = 0.12 + Math.sin(this.t * 2.4) * 0.07 + (this.lamp ? 0.22 : 0); this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; this.body.position.set(0, h, this.lean < 0 ? -this.lean * 0.45 : -this.lean * 0.15);
    this.body.rotation.set(-this.lean * 0.4 + run * 0.22, this.lamp ? Math.sin(this.t * 1.1) * 0.25 : -Math.max(0, this.lean) * 0.7 - Math.min(0, this.lean) * 0.6, Math.sin(this.t * 1.8) * 0.08); if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);
    let f = this.flash, sc = this.size; if (this.dead) { this.dieT += dt; f = Math.min(1, this.dieT * 5); sc *= Math.max(0.001, 1 - (this.dieT / 0.4) ** 2); if (this.dieT > 0.4) this.gone = true; } this.body.scale.setScalar(sc); setFlash(this.mat, f, '#e3d8ff');
  }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); }
}
