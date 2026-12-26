import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import type { ClassId } from '../../../shared/data';
import { CLIPS, IDLE, RIDING, RUN, SLOT as S, stride, type Clip, type Pose } from './poses';
import { Chains, Grid, type Capsule } from './cloth';
import { merge } from './env';
import { tintOf } from './fx';
import { LOOKS, fabric, feather, type Look } from './looks';
import { outline, setFlash, toon } from './toon';
import { colorOf, outfitOf } from '../../../shared/shop';
import { SLOTS, lit, seen } from '../../../shared/gear';
import { STYLE, wearGear } from './gear';
import { weapon } from './weapons';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// โหลดภาพผ่าน <img> แทน fetch(blob:) เพราะบางหน้าเว็บที่ฝังเกมไว้ห้าม fetch แบบนั้น
loader.register((p) => { (p as unknown as { textureLoader: T.TextureLoader }).textureLoader = new T.TextureLoader(p.options.manager); return { name: 'img-textures' }; });
/** หน้าเกมบน claude.ai ส่งไฟล์ .glb ให้เพื่อนบางคนไม่ได้ จึงฝังตัวละครไว้ในไฟล์สคริปต์ */
const PREVIEW = import.meta.env.VITE_PREVIEW === '1';
async function embedded(cls: ClassId): Promise<GLTF> {
  const m = (await import(/* @vite-ignore */ new URL(`heroes/${cls}.js`, document.baseURI).href)) as { default: string }, s = atob(m.default), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return loader.parseAsync(b.buffer, '');
}
const cache = new Map<ClassId, Promise<GLTF>>();
export function loadHero(cls: ClassId): Promise<GLTF> {
  let p = cache.get(cls);
  if (!p) { p = PREVIEW ? embedded(cls) : loader.loadAsync(`heroes/${cls}.glb`); p.catch(() => cache.delete(cls)); cache.set(cls, p); }
  return p;
}

const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Q(), q2 = Q(), m1 = new T.Matrix4();
const X = new T.Vector3(1, 0, 0), UP = new T.Vector3(0, 1, 0);

const BACK = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 1.02, 'ZYX')), FRONT = new T.Quaternion().setFromEuler(new T.Euler(0.12, 0, 0));
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** เส้นผ้าหรือปอยผมเส้นเดียว: เลี้ยวตามสายอนุภาค */
class Strand {
  grid: Grid; mesh: T.Mesh; private flat: boolean;
  constructor(public ch: Chains, public i: number, public w: (t: number) => number, mat: T.Material, public sides: number, rows = 14) {
    this.flat = sides === 2; this.grid = new Grid(this.flat ? 2 : sides + 1, rows, !this.flat); this.mesh = new T.Mesh(this.grid.geo, mat); this.mesh.frustumCulled = false;
  }
  sync(side: T.Vector3) {
    const { p, m } = this.ch, { pos, c, r } = this.grid, o = this.i * m;
    for (let j = 0; j < r; j++) {
      const f = (j / (r - 1)) * (m - 1), k = Math.min(m - 2, Math.floor(f)), t = f - k, a = Math.max(0, k - 1), d = Math.min(m - 1, k + 2);
      const at = (ax: number, tt: number) => cr(p[(o + a) * 3 + ax], p[(o + k) * 3 + ax], p[(o + k + 1) * 3 + ax], p[(o + d) * 3 + ax], tt);
      const x = at(0, t), y = at(1, t), z = at(2, t), h = 0.06;
      v1.set(at(0, t + h) - at(0, t - h), at(1, t + h) - at(1, t - h), at(2, t + h) - at(2, t - h)).normalize();
      v2.copy(side).addScaledVector(v1, -side.dot(v1)).normalize(); v3.crossVectors(v1, v2);
      const w = this.w(j / (r - 1));
      for (let i = 0; i < c; i++) {
        const q = (i * r + j) * 3; let cs: number, sn: number;
        if (this.flat) { cs = i ? 1 : -1; sn = 0; } else { const an = (i / (c - 1)) * Math.PI * 2; cs = Math.cos(an); sn = -Math.sin(an) * 0.6; }
        pos[q] = x + (v2.x * cs + v3.x * sn) * w; pos[q + 1] = y + (v2.y * cs + v3.y * sn) * w; pos[q + 2] = z + (v2.z * cs + v3.z * sn) * w;
      }
    }
    this.grid.commit(-1);
  }
}
interface Spring { b: T.Object3D; axis: T.Vector3; len: number; tail: T.Vector3; prev: T.Vector3 }

export class Hero {
  group = new T.Group(); rig = new T.Group(); pos = V(); yaw = 0; speed = 0;
  down = false; help = false; busy = 0; look: Look; height: number; weapon: T.Group; /** สีแสงประจำตัว ตามสีเอฟเฟกต์ที่ใส่ */ glow: string;
  private b: Record<string, T.Object3D> = {}; private p: Pose; private tgt = new Float32Array(32) as Pose; private ph = 0; private t = Math.random() * 9;
  private clip: Clip | null = null; private ct = 0; private cname = ''; private spin = 0;
  private mats: T.Material[] = []; private flashV = 0; private lit = 0; private blinkT = 2; private morphs: T.Mesh[] = [];
  private skirt: Chains; private skirtG: Grid; private coatG: Grid; private strands: { s: Strand; anchor: T.Object3D }[] = []; private chains: { c: Chains; a: T.Object3D; caps: Capsule[] }[] = [];
  private springs: Spring[] = []; private legs: Capsule[]; private torso: Capsule; private headCap: Capsule; private sleeves: { up: T.Object3D; lo: T.Object3D; hand: T.Object3D; g: Grid; tail: T.Vector3; prev: T.Vector3 }[] = [];
  private L1: number; private L2: number; private hipY: number; private ankle: number; private last = V(); private fresh = true; private arm: Record<string, T.Vector3> = {};
  /** พิณ: 0 สะพายหลัง 1 ลอยอยู่ตรงหน้า */ private raise = 0; private wrap: T.Object3D; private welds: T.BufferGeometry[] = []; private bones = new Set<T.Object3D>();

  constructor(public cls: ClassId, asset: GLTF, detail = 1, /** ชุดและสี ดู shop.ts */ public wear = 0) {
    const look = (this.look = LOOKS[cls][outfitOf(wear, cls)]), color = colorOf(wear); this.glow = color ? tintOf(cls, color)[0] : look.accent; this.p = IDLE[cls].slice() as Pose;
    const male = cls === 'bow' || cls === 'qin' || cls === 'brush'; const src = cloneRig(asset.scene); this.wrap = src; this.rig.add(src); this.group.add(this.rig);
    src.traverse((o) => { this.b[o.name] = o; this.bones.add(o); });
    src.updateMatrixWorld(true);
    const at = (n: string) => this.b[n].getWorldPosition(V());
    const waist = at('J_Bip_C_Spine').y, chest = at('J_Bip_C_UpperChest').y, head = at('J_Bip_C_Head'), wrist = Math.abs(at('J_Bip_L_Hand').x);
    this.height = head.y + 0.22;
    const F = (n: number) => n.toFixed(4), C = (h: string) => { const c = new T.Color(h); return `vec3(${F(c.r)},${F(c.g)},${F(c.b)})`; };
    // ลายเสื้อ: ปกไขว้ ขอบทอง ผ้าคาดเอว
    const topPaint = `
      float l = dot(diffuseColor.rgb, vec3(.333)); l = .78 + .22 * smoothstep(.2, .95, l);
      float ax = abs(p.x); vec3 c = mix(${C(look.topLow)}, ${C(look.top)}, smoothstep(${F(waist)}, ${F(chest + 0.05)}, p.y));
      if (ax > .17) c = mix(${C(look.top)}, ${C(look.topLow)}, smoothstep(.2, ${F(wrist)}, ax));
      if (p.z > -.02 && ax < .17 && p.y > ${F(waist + 0.09)}) {
        float s = p.x > 0. ? 1. : -1.; float h = p.y - ${F(waist + 0.1)}; float e = ax - (h - .02) * .36;
        if (p.x < 0.) e = -p.x - (h - .02) * .36; else e = p.x - (h - .02) * .36;
        c = e < -.012 ? ${C(look.inner)} : e < .02 ? ${C(look.trim)} : e < .032 ? ${C(look.sash)} : c;
        if (e < -.03) c = ${C('#ffffff')} * .97;
      }
      if (ax < .2) { float y = p.y - ${F(waist)}; if (y < .085) c = ${C(look.sash)}; if (y > .072 && y < .085 || y < .012 && y > .0) c = ${C(look.trim)}; if (y > .02 && y < .062 && p.z > 0. && ax < .035) c = ${C(look.trim)}; }
      diffuseColor.rgb = c * l;`;
    const scalp = `if (p.y > ${F(head.y + 0.06)} && p.z < ${F(head.z - 0.01)}) diffuseColor.rgb = ${C(look.hair)} * .9;` + (cls === 'spear' ? ` if (p.y > ${F(head.y + 0.074)} && p.z < ${F(head.z + 0.062)}) diffuseColor.rgb = ${C(look.hair)} * .9;` : '');
    // เสื้อต้นแบบของสายพิณแขนสั้น จึงมีเสื้อซับในแขนยาวถึงข้อมือ
    const under = cls === 'qin' || cls === 'brush' ? ` if (abs(p.x) > .13 && abs(p.x) < ${F(wrist - 0.015)}) diffuseColor.rgb = abs(p.x) > ${F(wrist - 0.03)} ? ${C(look.trim)} : ${C(look.topLow)};` : '';
    const defs: Record<string, () => T.Material> = {
      hair: () => toon({ color: look.hair, side: T.DoubleSide, rim: look.hairRim, rimGain: 0.55, rimPower: 2.4, name: 'hair' }),
      face: () => toon({ rim: '#ffd9cf', rimGain: 0.18, glow: '#3a2a28', name: 'face' + (cls === 'spear' ? cls : ''), paint: scalp }),
      eyes: () => { const m = new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.03, side: T.DoubleSide, color: '#f4f4f8' }); m.polygonOffset = true; m.polygonOffsetFactor = -1; return m; },
      body: () => toon({ rim: '#ffd9cf', rimGain: 0.25, glow: '#2a1c1a', name: 'body' + (cls === 'qin' || cls === 'spear' || cls === 'brush' ? cls : ''), paint: scalp + under }),
      top: () => toon({ side: T.DoubleSide, rim: look.accent, rimGain: 0.4, paint: topPaint, name: 'top' + cls }),
      pants: () => toon({ color: look.pants, side: T.DoubleSide, name: 'pants' }),
      shoes: () => toon({ color: look.shoes, name: 'shoes' }),
    };
    const lineMat = outline(0.0028, look.line);
    const meshes: T.SkinnedMesh[] = []; src.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) meshes.push(o as T.SkinnedMesh); });
    for (const m of meshes) {
      const old = m.material as T.MeshStandardMaterial, name = old.name, mat = defs[name]() as T.MeshToonMaterial;
      if (name !== 'pants' || male) mat.map = old.map;
      if (mat.userData.u) mat.userData.u.uRest.value.copy(m.skeleton.bones[0].matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);
      m.material = mat; m.frustumCulled = false; this.mats.push(mat);
      if (name === 'eyes') m.renderOrder = 2;
      if (m.morphTargetInfluences) this.morphs.push(m);
      if (detail && name !== 'eyes' && name !== 'pants' && name !== 'body') { const o = new T.SkinnedMesh(m.geometry, lineMat); o.bind(m.skeleton, m.bindMatrix); o.frustumCulled = false; if (m.morphTargetInfluences) o.morphTargetInfluences = m.morphTargetInfluences; m.parent!.add(o); }
    }
    for (const s of ['L', 'R']) { for (const k of ['UpperArm', 'LowerArm']) this.arm[s + k] = this.b[`J_Bip_${s}_${k === 'UpperArm' ? 'LowerArm' : 'Hand'}`].position.clone().normalize(); }
    this.L1 = this.b.J_Bip_L_LowerLeg.position.length(); this.L2 = this.b.J_Bip_L_Foot.position.length(); this.ankle = at('J_Bip_L_Foot').y; this.hipY = at('J_Bip_L_UpperLeg').y;
    const hips = this.b.J_Bip_C_Hips, headB = this.b.J_Bip_C_Head, hipsW = at('J_Bip_C_Hips');
    // มือกำอาวุธ
    for (const s of ['L', 'R']) { const sg = s === 'L' ? -1 : 1, grip = cls === 'qin' ? 0.3 : (cls === 'bow') === (s === 'L') ? 1.15 : 0.35; for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const k of [1, 2, 3]) { const o = this.b[`J_Bip_${s}_${f}${k}`]; if (o) o.rotation.z = sg * grip * (k === 1 ? 0.8 : 1); } const th = this.b[`J_Bip_${s}_Thumb2`]; if (th) th.rotation.y = sg * grip * 0.6; }

    // ---- กระโปรงยาว ----
    const N = 14, M = 7, top = waist + 0.035, hem = 0.07, slim = male ? 0.85 : 1;
    const rx = male ? 0.135 : 0.118, rz = male ? 0.115 : 0.1;
    this.skirt = new Chains(N, M, (i, j) => {
      const a = (i / N) * Math.PI * 2, t = j / (M - 1), hip = Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.5), y = top + (hem - top) * t;
      const R = (r0: number, h: number) => r0 + h * hip + (look.hem - r0 - h) * Math.pow(t, 1.35);
      return [Math.sin(a) * R(rx, 0.062) * slim - hipsW.x, y - hipsW.y, Math.cos(a) * R(rz, 0.072) * slim + (t > 0 ? -0.03 * t : 0) - hipsW.z + 0.012];
    }, { pull: (j) => [1, 0.5, 0.12, 0.045, 0.025, 0.016, 0.012][j], drag: 2.2, wind: 7, floor: 0.03 });
    const cols = detail ? 43 : 29, rows = detail ? 13 : 9;
    this.skirtG = new Grid(cols, rows, true, (i, j) => [i / (cols - 1), j / (rows - 1)]);
    const skM = toon({ map: fabric(look.skirtA, look.skirtB, look.trim, false, look.motif), side: T.DoubleSide, rim: look.accent, rimGain: 0.3, name: 'cloth' });
    const cc = detail ? 35 : 23; this.coatG = new Grid(cc, rows, false);
    const ctM = toon({ map: fabric(look.coatA, look.coatB, look.trim, true, look.motif), side: T.DoubleSide, rim: look.accent, rimGain: 0.45, name: 'cloth' });
    for (const [g, m] of [[this.skirtG, skM], [this.coatG, ctM]] as const) { const o = new T.Mesh(g.geo, m); o.frustumCulled = false; this.group.add(o); this.mats.push(m); }
    this.legs = [0, 1, 2, 3].map((i) => ({ a: V(), b: V(), r: (i < 2 ? 0.088 : 0.062) + (male ? 0.022 : 0) }));
    this.torso = { a: V(), b: V(), r: male ? 0.135 : 0.115 }; this.headCap = { a: V(), b: V(), r: 0.095 };

    // ---- แขนเสื้อกว้าง ----
    const slM = toon({ map: fabric(look.top, cls === 'fan' ? look.skirtB : look.coatB, look.trim, false, look.motif), side: T.DoubleSide, rim: look.accent, rimGain: 0.4, name: 'cloth' }); this.mats.push(slM);
    for (const s of ['L', 'R']) { const g = new Grid(15, 8, true); const o = new T.Mesh(g.geo, slM); o.frustumCulled = false; this.group.add(o); this.sleeves.push({ up: this.b[`J_Bip_${s}_UpperArm`], lo: this.b[`J_Bip_${s}_LowerArm`], hand: this.b[`J_Bip_${s}_Hand`], g, tail: V(), prev: V() }); }

    // ---- ปอยผมยาว ผ้าแพร สายคาดเอว ----
    const hairM = toon({ color: look.hair, side: T.DoubleSide, rim: look.hairRim, rimGain: 0.55, rimPower: 2.4, name: 'hair' }); this.mats.push(hairM);
    const lk = look.locks, hc = new Chains(lk.length, 9, (i, j) => { const [x, y, z, l] = lk[i], t = j / 8, bow = cls === 'bow' ? 0.12 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) : 0; return [x * (1 + t * 0.25), y + (cls === 'bow' ? 0.05 * Math.sin(Math.min(1, t * 4) * Math.PI) : 0) - l * t, z - bow - 0.05 * t]; }, { pull: (j) => (j < 2 ? 0.4 : 0.11 / j), drag: 7, wind: 5, floor: 0.05 });
    this.chains.push({ c: hc, a: headB, caps: [this.torso, this.headCap] });
    lk.forEach((l, i) => this.addStrand(new Strand(hc, i, (t) => l[4] * (0.55 + 0.9 * Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI * 0.55)) * (1 - Math.pow(t, 3.2)) + 0.002, hairM, detail ? 7 : 5, detail ? 15 : 10), headB));
    const silk = (c: string) => { const m = toon({ color: c, side: T.DoubleSide, rim: '#fff', rimGain: 0.5, name: 'silk' }); this.mats.push(m); return m; };
    const rib = new Chains(4, 8, (i, j) => { const t = j / 7, s = i % 2 ? 1 : -1; return i < 2 ? [s * (0.05 + 0.07 * t), waist + 0.04 - hipsW.y - 0.66 * t, -0.15 - (look.hem - 0.04) * Math.pow(t, 0.8)] : [s * (0.035 + 0.02 * t) , waist + 0.03 - hipsW.y - 0.55 * t, 0.115 + (cls === 'spear' ? 0.24 : 0.12) * t]; }, { pull: (j, i) => (j < 2 ? 0.3 : i < 2 ? 0.075 : 0.02), drag: 5, wind: 14, floor: 0.04 });
    this.chains.push({ c: rib, a: hips, caps: this.legs });
    const sm = silk(look.sash); for (let i = 0; i < 4; i++) this.addStrand(new Strand(rib, i, (t) => (i < 2 ? 0.032 : 0.02) * (0.7 + 0.5 * t), sm, 2, 12), hips);
    const hr = new Chains(2, 7, (i, j) => { const t = j / 6, s = i ? 1 : -1; return male ? [s * (0.02 + 0.06 * t), 0.17 - 0.5 * t, -0.13 - 0.06 * t] : [s * (0.085 + 0.05 * t), 0.12 - 0.62 * t, -0.075 - 0.06 * t]; }, { pull: (j) => (j < 2 ? 0.3 : 0.02), drag: 5, wind: 14 });
    this.chains.push({ c: hr, a: headB, caps: [this.torso, this.headCap] });
    const hm = silk(male ? look.trim : look.accent); for (let i = 0; i < 2; i++) this.addStrand(new Strand(hr, i, (t) => 0.011 + 0.008 * t, hm, 2, 11), headB);

    if (cls === 'qin') { const d = new T.Mesh(new T.SphereGeometry(0.036, 12, 9).scale(1, 0.95, 1.05), hairM); d.position.set(0, 0.178, -0.07); headB.add(d); }
    if (cls === 'brush') { const d = new T.Mesh(new T.SphereGeometry(0.038, 12, 9).scale(1, 1.05, 1), hairM); d.position.set(0, 0.186, -0.055); headB.add(d); }
    if (cls === 'spear') { const d = new T.Mesh(new T.SphereGeometry(0.04, 12, 9).scale(1, 0.9, 1), hairM); d.position.set(0, 0.175, -0.088); headB.add(d); const h = new T.Mesh(new T.SphereGeometry(0.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairM); h.scale.set(0.95, 0.99, 1); h.position.set(0, 0.076, -0.012); h.rotation.x = -0.42; headB.add(h); }
    if (cls === 'sword') { const d = new T.Mesh(new T.SphereGeometry(0.104, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM); d.scale.set(0.98, 1.0, 0.98); d.position.set(0, 0.076, -0.018); d.rotation.x = -0.55; headB.add(d); }
    const kit = SLOTS.map((_, s) => seen(wear, s)), st = STYLE[kit[2] - 1]; if (!kit[0]) this.ornaments(headB, look);

    // หมวกกับเกราะแทนที่ของประดับตรงจุดเดียวกัน จะได้ไม่ซ้อนทับกัน
    this.extras({ ...look, extra: look.extra.filter((x) => !(kit[0] && (x === 'bloom' || x === 'halo')) && !(kit[1] && (x === 'guards' || x === 'fur'))) }, at, detail);
    this.weapon = weapon(cls, this.glow, st?.arm ?? look.arm, st); this.b[cls === 'qin' ? 'J_Bip_C_UpperChest' : cls === 'bow' ? 'J_Bip_L_Hand' : 'J_Bip_R_Hand'].add(this.weapon);
    if (cls === 'qin') this.carry(1); else this.weapon.position.set(cls === 'bow' ? 0.075 : -0.075, -0.025, 0.005);

    for (const o of [this.weapon, ...this.bones]) this.weld(o);
    if (kit.some(Boolean)) {
      const g = wearGear(cls, { foreL: this.b.J_Bip_L_LowerArm, foreR: this.b.J_Bip_R_LowerArm, shinL: this.b.J_Bip_L_LowerLeg, shinR: this.b.J_Bip_R_LowerLeg, fore: this.b.J_Bip_L_Hand.position.length(), shin: this.b.J_Bip_L_Foot.position.length(), head: headB, chest: this.b.J_Bip_C_UpperChest, hips, armL: this.b.J_Bip_L_UpperArm, armR: this.b.J_Bip_R_UpperArm, weapon: this.weapon, neck: at('J_Bip_C_Neck').sub(at('J_Bip_C_UpperChest')), waist: waist - hipsW.y, front: male ? 0.118 : 0.112, rx: rx * slim + 0.012, rz: rz * slim + 0.012, dirL: Math.sign(this.b.J_Bip_L_LowerArm.position.x) }, kit, SLOTS.map((_, s) => lit(wear, s)));
      this.mats.push(...g.mats); this.welds.push(...g.geos);
    }

    // ---- ผมหน้าและข้างจากโมเดล ----
    for (const o of Object.values(this.b)) {
      if (!/^J_Sec_.*Hair|^J_Sec_Hair/.test(o.name)) continue; const ch = o.children.find((c) => /Hair/.test(c.name)); if (!ch || ch.position.length() < 1e-3) continue;
      this.springs.push({ b: o, axis: ch.position.clone().normalize(), len: ch.position.length(), tail: ch.getWorldPosition(V()), prev: ch.getWorldPosition(V()) });
    }
  }
  /** พิณลอยจากหลังมาตรงหน้าตอนบรรเลง แล้วกลับไปสะพายหลัง */
  private carry(dt: number) {
    const on = this.cname.startsWith('qin.') && !!this.clip && !this.down ? 1 : 0; this.raise += (on - this.raise) * (1 - Math.exp(-(on ? 26 : 9) * dt)); const k = this.raise, side = Math.sin(k * Math.PI);
    this.weapon.position.set(0.02 + side * 0.34, -0.03 - 0.2 * k, -0.2 + 0.56 * k); this.weapon.quaternion.slerpQuaternions(BACK, FRONT, k);
  }
  /** รวมชิ้นนิ่งสีเดียวกันที่ติดจุดเดียวกันเป็นชิ้นเดียว มือถือจะได้วาดน้อยครั้งลง */
  private weld(root: T.Object3D) {
    const by = new Map<T.Material, { g: T.BufferGeometry; m: T.Matrix4 }[]>(), old: T.Object3D[] = [];
    const walk = (o: T.Object3D, m: T.Matrix4) => { for (const c of o.children) { if (this.bones.has(c) || (c as T.SkinnedMesh).isSkinnedMesh || c === this.weapon) continue; c.updateMatrix(); const k = m.clone().multiply(c.matrix), e = c as T.Mesh; if (e.isMesh) { const l = by.get(e.material as T.Material) ?? []; l.push({ g: e.geometry, m: k }); by.set(e.material as T.Material, l); } if (o === root) old.push(c); walk(c, k); } };
    walk(root, new T.Matrix4()); let n = 0; by.forEach((l) => { n += l.length; }); if (n === by.size) return;
    root.remove(...old); by.forEach((l, mat) => { const g = merge(l); g.deleteAttribute('color'); this.welds.push(g); root.add(new T.Mesh(g, mat)); }); old.forEach((o) => o.traverse((e) => (e as T.Mesh).geometry?.dispose()));
  }
  private addStrand(s: Strand, anchor: T.Object3D) { this.group.add(s.mesh); this.strands.push({ s, anchor }); }
  /** ของตกแต่งเฉพาะชุด */
  private extras(look: Look, at: (n: string) => T.Vector3, detail: number) {
    const has = (k: Look['extra'][number]) => look.extra.includes(k), { cls, b } = this, chestB = b.J_Bip_C_UpperChest, headB = b.J_Bip_C_Head, hips = b.J_Bip_C_Hips, chest = at('J_Bip_C_UpperChest'), neck = at('J_Bip_C_Neck').sub(chest), waist = at('J_Bip_C_Spine').y - at('J_Bip_C_Hips').y;
    const gold = toon({ color: look.trim, rim: '#fff6d0', rimGain: 0.9, glow: '#3a2808', side: T.DoubleSide }), own = (m: T.Material) => { this.mats.push(m); return m; }; own(gold);
    const cloth = (map: T.Texture) => own(toon({ map, side: T.DoubleSide, rim: look.accent, rimGain: 0.5, name: 'cloth' })), rows = detail ? 13 : 8;
    const strands = (c: Chains, a: T.Object3D, caps: Capsule[], w: (t: number, i: number) => number, m: (i: number) => T.Material) => { this.chains.push({ c, a, caps }); for (let i = 0; i < c.n; i++) this.addStrand(new Strand(c, i, (t) => w(t, i), m(i), 2, rows), a); };
    if (has('halo')) { // รัศมีทองหลังศีรษะ
      const n = 12, parts: { g: T.BufferGeometry; m?: T.Matrix4 }[] = [{ g: new T.TorusGeometry(0.168, 0.0042, 5, 48) }, { g: new T.TorusGeometry(0.146, 0.0022, 4, 40) }];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, l = i % 3 ? 0.03 : 0.062; parts.push({ g: new T.ConeGeometry(i % 3 ? 0.006 : 0.011, l, 4), m: new T.Matrix4().makeRotationZ(-a).multiply(new T.Matrix4().makeTranslation(0, 0.172 + l / 2, 0)) }); }
      const o = new T.Mesh(merge(parts), gold); o.position.set(0, 0.11, -0.15); o.rotation.x = -0.12; headB.add(o);
    }
    if (has('fur')) { // คอเสื้อขนฟู
      const parts: { g: T.BufferGeometry; m?: T.Matrix4 }[] = [], n = detail ? 66 : 36, q = new T.Quaternion(), one = new T.Vector3(1, 1, 1); let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 * 3, back = Math.cos(a) < 0 ? 1 : 0.8, r = 0.092 * (0.9 + 0.35 * rnd()), d = V().set(Math.sin(a), 0.05 + rnd() * 0.9 - 0.45, Math.cos(a)).normalize(); parts.push({ g: new T.ConeGeometry(0.03, 0.105, 5), m: new T.Matrix4().compose(V().set(Math.sin(a) * (r + 0.012), -0.012 + (i / n) * 0.034, Math.cos(a) * r * back), q.setFromUnitVectors(UP, d).clone(), one) }); }
      const o = new T.Mesh(merge(parts), own(toon({ color: '#ffffff', rim: '#ffffff', rimGain: 0.35, glow: '#2a3340' }))); o.position.copy(neck); o.position.y -= 0.004; chestB.add(o);
    }
    if (has('guards')) for (const s of ['L', 'R']) { // เกราะไหล่ซ้อนสามชั้น
      const u = b[`J_Bip_${s}_UpperArm`], dir = Math.sign(b[`J_Bip_${s}_LowerArm`].position.x), dark = own(toon({ color: look.coatB, rim: look.accent, rimGain: 0.7, side: T.DoubleSide }));
      for (let i = 0; i < 3; i++) { const r = 0.07 - i * 0.006, cap = new T.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.42), o = new T.Mesh(cap, dark), rim = new T.Mesh(new T.TorusGeometry(r * Math.sin(Math.PI * 0.42), 0.0045, 5, 26).rotateX(Math.PI / 2).translate(0, r * Math.cos(Math.PI * 0.42), 0), gold); for (const x of [o, rim]) { x.position.set(dir * (0.012 + i * 0.042), 0.002 - i * 0.008, 0); x.rotation.z = -dir * (0.18 + i * 0.1); x.scale.set(1, 1, 1.05); u.add(x); } }
      const sp = new T.Mesh(new T.ConeGeometry(0.012, 0.075, 5), gold); sp.position.set(dir * 0.02, 0.095, 0); sp.rotation.z = -dir * 0.45; u.add(sp);
    }
    if (has('cape')) { // ผ้าคลุมขนนกสองชั้น
      const n = 13, c = new Chains(n, 6, (i, j) => { const up = i >= 7, k = up ? i - 7 : i, m = up ? 6 : 7, a = ((k + 0.5) / m - 0.5) * 2, t = j / 5, l = up ? 0.36 : 0.58 - Math.abs(a) * 0.1; return [neck.x + a * (0.125 + 0.1 * t), neck.y - 0.035 - Math.abs(a) * 0.035 - l * t, -0.088 + Math.abs(a) * 0.045 - (up ? 0.03 : 0.012) - t * (up ? 0.13 : 0.15)]; }, { pull: (j) => (j < 2 ? 0.5 : 0.09), drag: 5, wind: 7 });
      const lo = cloth(feather(look.coatA, look.coatB, look.trim, false)), hi = cloth(feather(look.sash, look.topLow, look.trim, false)); strands(c, chestB, [this.torso], (t) => 0.034 * (0.75 + 0.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.6)) * (1 - Math.pow(t, 6)) + 0.001, (i) => (i < 7 ? lo : hi));
    }
    if (has('train')) { // หางขนนกยูง
      const n = 7, c = new Chains(n, 8, (i, j) => { const a = (i / (n - 1) - 0.5) * 2, t = j / 7, l = 0.93 - Math.abs(a) * 0.17; return [a * (0.07 + 0.36 * t), waist + 0.03 - l * t * (1 - 0.1 * t), -0.125 - 0.42 * Math.pow(t, 0.85) + Math.abs(a) * 0.08 * t]; }, { pull: (j) => (j < 2 ? 0.5 : 0.07), drag: 4, wind: 5, floor: 0.05 });
      const m = cloth(feather('#0f7d74', '#16a08c', look.trim, true)); strands(c, hips, this.legs, (t) => 0.02 + 0.052 * Math.pow(Math.sin(Math.min(1, Math.max(0, (t - 0.25) / 0.75)) * Math.PI * 0.86), 1.2) - 0.018 * Math.pow(t, 10), () => m);
    }
    if (has('scarf')) { // แพรสวรรค์พาดไหล่ปลิวไปด้านหลัง
      const c = new Chains(2, 11, (i, j) => { const s = i ? 1 : -1, t = j / 10; return [s * (0.13 + 0.16 * t), neck.y - 0.03 - 1.02 * Math.pow(t, 1.1), -0.07 - 0.44 * Math.sin(t * Math.PI * 0.55)]; }, { pull: (j) => (j < 2 ? 0.5 : 0.022), drag: 4, wind: 15, floor: 0.05 });
      const m = own(toon({ color: cls === 'sword' ? look.accent : look.skirtB, side: T.DoubleSide, rim: '#ffffff', rimGain: 0.6, glow: look.topLow, name: 'silk' })); (m as T.MeshToonMaterial).emissiveIntensity = 0.5; strands(c, chestB, [this.torso, ...this.legs], (t) => (0.022 + 0.034 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5)) * (1 - 0.96 * Math.pow(t, 9)), () => m);
    }
    if (has('bloom')) { // ดอกไม้ดอกใหญ่ข้างผม
      const g = new T.Group(), pm = own(toon({ color: cls === 'sword' ? '#e8374f' : '#ffc4dc', rim: '#ffffff', rimGain: 0.5, glow: cls === 'sword' ? '#3a0610' : '#4a2030', side: T.DoubleSide })), pg = new T.SphereGeometry(0.03, 8, 6).scale(0.72, 1.15, 0.28).translate(0, 0.03, 0);
      for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) { const h = new T.Group(), o = new T.Mesh(pg, pm); o.rotation.x = l ? 0.95 : 0.4; o.scale.setScalar(l ? 0.72 : 1); h.rotation.z = ((i + l * 0.5) * Math.PI) / 3; h.add(o); g.add(h); }
      const c = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), gold); c.position.z = 0.012; g.add(c); const s = cls === 'sword' ? -1 : 1; g.position.set(s * 0.088, 0.145, 0.022); g.rotation.y = s * 1.05; g.rotation.x = -0.25; headB.add(g);
    }
  }
  private ornaments(head: T.Object3D, look: Look) {
    const gold = toon({ color: look.trim, rim: '#fff6d0', rimGain: 0.9, glow: '#3a2808', side: T.DoubleSide }), gem = toon({ color: look.accent, glow: look.accent, rimGain: 1 }); gem.emissiveIntensity = 0.35; this.mats.push(gold);
    const add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); head.add(o); };
    const petal = new T.SphereGeometry(0.016, 6, 5).scale(0.55, 1.35, 0.3).translate(0, 0.017, 0);
    if (this.cls === 'qin') { // เกี้ยวครอบมวยผมกับปิ่นยาว
      add(new T.CylinderGeometry(0.026, 0.034, 0.034, 8, 1, true), gold, 0, 0.196, -0.07); for (const [x, h] of [[0, 0.05], [-0.017, 0.034], [0.017, 0.034]] as const) add(new T.ConeGeometry(0.007, h, 4), gold, x, 0.212 + h * 0.4, -0.046);
      add(new T.CylinderGeometry(0.0028, 0.0028, 0.19, 5), gold, 0, 0.196, -0.07, 0, 0, Math.PI / 2); add(new T.OctahedronGeometry(0.011), gem, 0.1, 0.196, -0.07); add(new T.OctahedronGeometry(0.009), gem, 0, 0.198, -0.034);
    } else if (this.cls === 'spear') { // กระบังหน้าทรงปีกหงส์กับปลอกรัดหางม้า
      add(new T.CylinderGeometry(0.03, 0.037, 0.038, 10, 1, true), gold, 0, 0.186, -0.1, -0.75); add(new T.OctahedronGeometry(0.012), gem, 0, 0.215, -0.08);
      add(new T.TorusGeometry(0.093, 0.0032, 5, 24, Math.PI), gold, 0, 0.128, 0.008, -1.25); add(new T.OctahedronGeometry(0.0105).scale(0.8, 1.5, 0.6), gem, 0, 0.155, 0.098);
      for (const d of [1, -1]) for (let i = 0; i < 3; i++) add(petal, i === 1 ? gem : gold, d * (0.097 - i * 0.004), 0.135 + i * 0.012, 0.03 - i * 0.022, -0.5 - i * 0.35, d * 1.35, d * -0.2);
    } else if (this.cls === 'brush') { // หมวกบัณฑิตผ้าโปร่ง ครอบมวยผม มีปีกผ้าสองข้าง กับพู่กันเล็กเสียบแทนปิ่น
      const silk = toon({ color: look.trim === '#1d2233' ? '#1d2233' : look.coatB, rim: look.accent, rimGain: 0.8, side: T.DoubleSide }); this.mats.push(silk);
      add(new T.CylinderGeometry(0.036, 0.05, 0.07, 4, 1).rotateY(Math.PI / 4), silk, 0, 0.205, -0.052, -0.12); add(new T.CylinderGeometry(0.052, 0.054, 0.012, 4, 1).rotateY(Math.PI / 4), gold, 0, 0.172, -0.05, -0.12); add(new T.OctahedronGeometry(0.011).scale(0.9, 1.3, 0.6), gem, 0, 0.2, -0.011);
      for (const d of [1, -1]) add(new T.BoxGeometry(0.085, 0.024, 0.003).translate(d * 0.048, 0, 0), silk, d * 0.03, 0.196, -0.075, 0, d * 0.45, d * -0.22);
      add(new T.CylinderGeometry(0.0035, 0.0035, 0.2, 6), gem, 0, 0.2, -0.06, 0, 0, Math.PI / 2 + 0.12); add(new T.ConeGeometry(0.0085, 0.036, 8), silk, -0.117, 0.186, -0.06, 0, 0, Math.PI / 2 + 0.12);
    } else if (this.cls === 'bow') {
      add(new T.CylinderGeometry(0.03, 0.036, 0.04, 10, 1, true), gold, 0, 0.185, -0.095, -0.7); add(new T.OctahedronGeometry(0.012), gem, 0, 0.21, -0.075);
      add(new T.CylinderGeometry(0.003, 0.003, 0.17, 5), gold, 0, 0.19, -0.095, 0, 0, Math.PI / 2);
    } else {
      const s = this.cls === 'sword' ? 1 : -1;
      for (const sx of this.cls === 'sword' ? [1, -1] : [s]) {
        for (let i = 0; i < 6; i++) add(petal, i % 2 ? gold : gem, sx * 0.092, 0.125, 0.01, (i * Math.PI) / 3, sx * 1.25, 0);
        add(new T.SphereGeometry(0.008, 8, 6), gold, sx * 0.098, 0.125, 0.012);
        for (let i = 0; i < 3; i++) { add(new T.CylinderGeometry(0.0012, 0.0012, 0.07 + i * 0.012, 4), gold, sx * 0.1, 0.075 - i * 0.004, -0.004 + i * 0.013); add(new T.SphereGeometry(0.0055, 6, 5), gem, sx * 0.1, 0.036 - i * 0.01, -0.004 + i * 0.013); }
      }
      if (this.cls === 'sword') { add(new T.TorusGeometry(0.075, 0.0035, 5, 20, Math.PI * 0.8), gold, 0, 0.165, 0.028, -0.95, 0, Math.PI * 0.1); for (const [x, h] of [[0, 0.05], [-0.024, 0.036], [0.024, 0.036]] as const) add(new T.ConeGeometry(0.0065, h, 4), gold, x, 0.2 + h * 0.3, 0.055 - Math.abs(x) * 0.4, -0.25, 0, -x * 9); }
      else { add(new T.CylinderGeometry(0.0028, 0.0028, 0.2, 5), gold, 0.03, 0.19, -0.05, 0, 0.2, 1.25); add(new T.OctahedronGeometry(0.013), gem, 0.125, 0.16, -0.05); }
    }
  }
  /** เล่นท่าทาง: atk0-2, s1-3, dodge, hurt, emote0-3 */
  play(name: string) {
    const c = this.cls; let k = name === 'form' ? 'emote2' : name;
    if (c === 'bow') k = name.startsWith('atk') || name === 's1' ? 'bow.atk' : name === 's2' || name === 's3' ? 'bow.up' : name;
    else if (c === 'fan') k = name.startsWith('atk') ? `fan.atk${+name[3] % 2}` : name === 's1' ? 'fan.atk1' : name === 's2' || name === 's3' ? 'fan.lift' : name;
    else if (c === 'qin') k = name.startsWith('atk') ? `qin.atk${+name[3] % 2}` : CLIPS[`qin.${name}`] ? `qin.${name}` : name;
    else if (c === 'spear') k = CLIPS[`spear.${name}`] ? `spear.${name}` : name;
    else if (c === 'brush') k = CLIPS[`brush.${name}`] ? `brush.${name}` : name;
    else if (CLIPS[`sword.${name}`]) k = `sword.${name}`;
    const cl = CLIPS[k]; if (!cl || (name === 'hurt' && this.clip)) return;
    this.clip = cl; this.ct = 0; this.cname = k; this.busy = cl[cl.length - 1].t + 0.05;
  }
  /** อยู่บนหลังสัตว์: ความสูงของอาน ความเอียง และความกว้างของหลังสัตว์ */ seat: { y: number; tilt: number; girth: number } | null = null; lift = 0; private saddle = 0; private belly: Capsule = { a: V(), b: V(), r: 0.3 };
  /** จุดกลางหลัง ไว้วางปีกของร่างเซียน */
  back(o: T.Vector3) { o.setFromMatrixPosition(this.b.J_Bip_C_UpperChest.matrixWorld); const a = this.yaw + this.spin; o.x -= Math.sin(a) * 0.12; o.z -= Math.cos(a) * 0.12; return a; }
  /** ตัวเรืองแสงค้างไว้ 0–1 */ halo = 0;
  stop() { this.clip = null; this.busy = 0; }
  flash(v = 0.55, c = '#ffffff') { this.flashV = v; for (const m of this.mats) setFlash(m, v, c); }
  tip(o: T.Vector3) { return this.weapon.localToWorld(o.set(0, 0, this.cls === 'spear' ? 1.28 : this.cls === 'sword' || this.cls === 'brush' ? 1.05 : 0.5)); }
  hand(o: T.Vector3) { return this.weapon.getWorldPosition(o); }
  dispose() { this.group.removeFromParent(); this.welds.forEach((g) => g.dispose()); this.skirtG.geo.dispose(); this.coatG.geo.dispose(); this.strands.forEach((s) => s.s.grid.geo.dispose()); this.sleeves.forEach((s) => s.g.geo.dispose()); this.mats.forEach((m) => m.dispose()); }

  private aim(b: T.Object3D, rest: T.Vector3, i: number, inv: T.Quaternion) { v1.set(this.p[i], this.p[i + 1], this.p[i + 2]).normalize().applyQuaternion(inv); b.quaternion.setFromUnitVectors(rest, v1); }
  update(dt: number) {
    dt = Math.min(dt, 0.05); this.t += dt; const { p, tgt, b } = this;
    // ---- เลือกท่า ----
    let k = 11;
    if (this.down) { tgt.set(CLIPS.down[0].p); k = 9; this.clip = null; }
    else if (this.clip) {
      const c = this.clip; this.ct += dt; let i = 0; while (i < c.length - 1 && c[i + 1].t <= this.ct) i++;
      const a = c[i], n = c[Math.min(c.length - 1, i + 1)], u = n.t > a.t ? Math.min(1, Math.max(0, (this.ct - a.t) / (n.t - a.t))) : 1, e = u * u * (3 - 2 * u);
      for (let q = 0; q < 32; q++) tgt[q] = a.p[q] + (n.p[q] - a.p[q]) * e; k = 32;
      if (this.ct > this.busy) this.clip = null;
    } else if (this.seat) tgt.set(RIDING[this.cls]); else if (this.help) tgt.set(CLIPS.help[0].p);
    else if (this.speed > 0.4) { tgt.set(RUN[this.cls]); this.ph += dt * (6.5 + this.speed * 0.95); stride(tgt, this.ph, this.cls); k = 20; }
    else { tgt.set(IDLE[this.cls]); const s = Math.sin(this.t * 1.7); tgt[S.sp] += 0.018 * s; tgt[S.ul + 1] += 0.02 * s; tgt[S.hd + 1] += 0.09 * Math.sin(this.t * 0.43); tgt[S.hip + 2] += 0.02 * Math.sin(this.t * 0.6); }
    const seat = this.down ? null : this.seat; if (seat && this.clip) for (let i = S.leg; i <= S.spread; i++) tgt[i] = RIDING[this.cls][i]; if (seat && !this.clip) { tgt[S.hd] = -0.12 - seat.tilt * 0.5; tgt[S.sp] = 0.2 + seat.tilt * 0.9; }
    const s = 1 - Math.exp(-k * dt); for (let i = 0; i < 32; i++) p[i] += (tgt[i] - p[i]) * s;
    this.spin = this.cname === 'emote3' && this.clip ? T.MathUtils.smoothstep(this.ct, 0.45, 1.15) * Math.PI * 2 : this.cname === 'spear.s2' && this.clip ? T.MathUtils.smoothstep(this.ct, 0.06, 0.68) * Math.PI * 4 : 0;
    // ---- จัดกระดูก ----
    const leg = (side: 'L' | 'R', o: number, sp: number) => { b[`J_Bip_${side}_UpperLeg`].rotation.set(-p[o], 0, sp, 'ZXY'); b[`J_Bip_${side}_LowerLeg`].rotation.x = p[o + 1]; b[`J_Bip_${side}_Foot`].rotation.x = T.MathUtils.clamp(p[o] - p[o + 1], -1.1, 0.5) * 0.9; return this.L1 * Math.cos(p[o]) + this.L2 * Math.cos(p[o] - p[o + 1]); };
    const reach = Math.max(leg('L', S.leg, p[S.spread]), leg('R', S.leg + 2, -p[S.spread]), this.down ? 0.42 : 0);
    this.lift += ((seat ? 1 : 0) - this.lift) * (1 - Math.exp(-(seat ? 14 : 11) * dt)); if (!seat && this.lift < 0.01) this.lift = 0;
    const stand = reach + this.ankle - this.hipY + p[S.air]; if (seat) this.saddle = seat.y + 0.075 - this.hipY; this.wrap.position.y = stand + (this.saddle - stand) * this.lift;
    b.J_Bip_C_Hips.rotation.set(p[S.hip], p[S.hip + 1], p[S.hip + 2]);
    for (const n of ['Spine', 'Chest', 'UpperChest']) b[`J_Bip_C_${n}`].rotation.set(p[S.sp] / 3, p[S.sp + 1] / 3, p[S.sp + 2] / 3);
    for (const n of ['Neck', 'Head']) b[`J_Bip_C_${n}`].rotation.set(p[S.hd] / 2, p[S.hd + 1] / 2, p[S.hd + 2] / 2);
    const wside = this.cls === 'qin' ? '' : this.cls === 'bow' ? 'L' : 'R'; if (!wside) this.carry(dt);
    for (const [sd, u, f] of [['L', S.ul, S.fl], ['R', S.ur, S.fr]] as const) {
      const U = b[`J_Bip_${sd}_UpperArm`], Lw = b[`J_Bip_${sd}_LowerArm`], H = b[`J_Bip_${sd}_Hand`];
      this.aim(U, this.arm[sd + 'UpperArm'], u, q1.identity()); this.aim(Lw, this.arm[sd + 'LowerArm'], f, q1.copy(U.quaternion).invert());
      if (sd !== wside) { H.quaternion.identity(); continue; }
      // มือและอาวุธ
      const fr = v2.set(p[f], p[f + 1], p[f + 2]).normalize(), wd = v3.set(p[S.wd], p[S.wd + 1], p[S.wd + 2]).normalize(); q2.copy(U.quaternion).multiply(Lw.quaternion).invert();
      const basis = (z: T.Vector3, x: T.Vector3, sg: number) => { v4.copy(x).multiplyScalar(sg).addScaledVector(z, -sg * x.dot(z)); if (v4.lengthSq() < 1e-3) v4.copy(UP).cross(z); v4.normalize(); v1.crossVectors(z, v4); return m1.makeBasis(v4, v1, z); };
      const sg = sd === 'L' ? 1 : -1, dt0 = wd.dot(fr), grip = new T.Vector3().copy(wd).addScaledVector(fr, -dt0 * 0.75).normalize();
      H.quaternion.copy(q2).multiply(q1.setFromRotationMatrix(basis(grip, fr, sg))); 
      const hq = new T.Quaternion().copy(q2).invert().multiply(H.quaternion).invert();
      this.weapon.quaternion.copy(hq).multiply(q1.setFromRotationMatrix(basis(wd, fr, 1)));
    }
    this.rig.position.copy(this.pos); this.rig.rotation.y = this.yaw + this.spin; this.rig.updateMatrixWorld(true);
    // ---- กะพริบตา แฟลช ----
    this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5; const bl = this.down ? 1 : Math.max(0, 1 - Math.abs(this.blinkT - 0.09) / 0.09);
    for (const m of this.morphs) m.morphTargetInfluences![0] = bl;
    if (this.flashV > 0 || this.halo !== this.lit) { this.flashV = Math.max(0, this.flashV - dt * 3.5); const h = this.halo * 0.16; this.lit = this.halo; for (const m of this.mats) setFlash(m, Math.max(this.flashV, h), h >= this.flashV && h ? this.glow : undefined); }
    this.cloth(dt);
  }
  private cloth(dt: number) {
    const { b } = this, P = (n: string, o: T.Vector3) => o.setFromMatrixPosition(b[n].matrixWorld);
    P('J_Bip_L_UpperLeg', this.legs[0].a); P('J_Bip_L_LowerLeg', this.legs[0].b); P('J_Bip_R_UpperLeg', this.legs[1].a); P('J_Bip_R_LowerLeg', this.legs[1].b);
    this.legs[2].a.copy(this.legs[0].b); P('J_Bip_L_Foot', this.legs[2].b); this.legs[3].a.copy(this.legs[1].b); P('J_Bip_R_Foot', this.legs[3].b);
    P('J_Bip_C_Hips', this.torso.a); P('J_Bip_C_Neck', this.torso.b); P('J_Bip_C_Head', this.headCap.a); this.headCap.b.copy(this.headCap.a).y += 0.1;
    const hm = b.J_Bip_C_Hips.matrixWorld, jump = this.fresh || this.last.distanceToSquared(this.pos) > 6; this.last.copy(this.pos); this.fresh = false;
    const on = this.lift > 0.5 && !!this.seat; if (on) { const a = this.yaw + this.spin, y = this.pos.y + this.seat!.y - this.seat!.girth, sx = Math.sin(a), sz = Math.cos(a); this.belly.r = this.seat!.girth + 0.02; this.belly.a.set(this.pos.x - sx * 0.8, y, this.pos.z - sz * 0.8); this.belly.b.set(this.pos.x + sx * 0.6, y, this.pos.z + sz * 0.6); }
    if (jump) { this.skirt.reset(hm); for (const c of this.chains) c.c.reset(c.a.matrixWorld); }
    const n = dt > 0.024 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) { this.skirt.step(hm, h, this.legs, !on, on ? this.belly : undefined); for (const c of this.chains) c.c.step(c.a.matrixWorld, h, c.caps); }
    this.sheet(this.skirtG, 0, Math.PI * 2, 0, 1, true); this.sheet(this.coatG, this.look.gap, Math.PI * 2 - this.look.gap, 0.016, this.look.coat, false);
    const side = new T.Vector3();
    for (const { s, anchor } of this.strands) { side.copy(X).transformDirection(anchor.matrixWorld); s.sync(side); }
    // แขนเสื้อ
    for (const sl of this.sleeves) {
      const a = v1.setFromMatrixPosition(sl.lo.matrixWorld).clone(), w = v2.setFromMatrixPosition(sl.hand.matrixWorld).clone(), u0 = v3.setFromMatrixPosition(sl.up.matrixWorld).clone(), D = this.look.sleeve;
      if (jump) { sl.tail.copy(w).y -= D; sl.prev.copy(sl.tail); }
      const dr = Math.exp(-9 * dt), nx = v1.copy(sl.tail).sub(sl.prev).multiplyScalar(dr).add(sl.tail); nx.y -= 16 * dt * dt; sl.prev.copy(sl.tail); nx.sub(w).setLength(D); sl.tail.copy(w).add(nx);
      const dp = nx.clone(), ax = w.clone().sub(a).normalize(), start = a.clone().lerp(u0, 0.2), end = w.clone().addScaledVector(ax, 0.035);
      const dn = dp.clone().addScaledVector(ax, -dp.dot(ax)); if (dn.lengthSq() < 1e-4) dn.set(0, 0, 1).addScaledVector(ax, -ax.z); dn.normalize(); const sd = new T.Vector3().crossVectors(ax, dn);
      const { pos, c, r } = sl.g;
      for (let j = 0; j < r; j++) { const t = j / (r - 1), rad = 0.05 + 0.03 * t, cx = start.x + (end.x - start.x) * t, cy = start.y + (end.y - start.y) * t, cz = start.z + (end.z - start.z) * t, g = Math.pow(t, 1.7);
        for (let i = 0; i < c; i++) { const an = (i / (c - 1)) * Math.PI * 2, cs = Math.sin(an), sn = Math.cos(an), lo = Math.max(0, sn), q = (i * r + j) * 3, nr = 1 - 0.55 * lo * g, l = lo * lo * (3 - 2 * lo) * g;
          pos[q] = cx + sd.x * cs * rad * nr + dn.x * sn * rad + dp.x * l; pos[q + 1] = cy + sd.y * cs * rad * nr + dn.y * sn * rad + dp.y * l; pos[q + 2] = cz + sd.z * cs * rad * nr + dn.z * sn * rad + dp.z * l; } }
      sl.g.commit(-1);
    }
    // ปอยผมจากโมเดล
    const hc = this.headCap;
    for (const s of this.springs) {
      s.b.quaternion.identity(); s.b.updateWorldMatrix(false, false); const o = v1.setFromMatrixPosition(s.b.matrixWorld), rd = v2.copy(s.axis).transformDirection(s.b.matrixWorld);
      if (jump) { s.tail.copy(o).addScaledVector(rd, s.len); s.prev.copy(s.tail); }
      const nx = v3.copy(s.tail).sub(s.prev).multiplyScalar(Math.exp(-9 * dt)).add(s.tail).addScaledVector(rd, dt * 2.2 * s.len * 14 * dt * 8); nx.y -= 1.2 * dt * dt * 8;
      v4.copy(nx).sub(hc.a); v4.y -= 0.06; const d = v4.length(); if (d < 0.085) nx.addScaledVector(v4, 0.085 / d - 1);
      nx.sub(o).normalize(); const c = nx.dot(rd); if (c < 0.6) nx.lerp(rd, Math.min(1, (0.6 - c) + 0.2)).normalize();
      s.prev.copy(s.tail); s.tail.copy(o).addScaledVector(nx, s.len);
      m1.copy(s.b.matrixWorld).invert(); nx.transformDirection(m1); s.b.quaternion.setFromUnitVectors(s.axis, nx); s.b.updateWorldMatrix(false, false);
    }
  }
  private sheet(g: Grid, a0: number, a1: number, off: number, len: number, closed: boolean) {
    const { p, n, m } = this.skirt, { pos, c, r } = g, e = v1.setFromMatrixPosition(this.b.J_Bip_C_Hips.matrixWorld);
    for (let i = 0; i < c; i++) {
      const f = ((a0 + ((a1 - a0) * i) / (c - 1)) / (Math.PI * 2)) * n, k = Math.floor(f), t = f - k, A = ((k - 1 + n) % n) * m, B = (k % n) * m, C = ((k + 1) % n) * m, D = ((k + 2) % n) * m;
      for (let j = 0; j < r; j++) {
        const y = (j / (r - 1)) * (m - 1) * len, jy = Math.min(m - 2, Math.floor(y)), ty = y - jy, q = (i * r + j) * 3, fold = 1 + (closed ? 0.035 : 0.05) * Math.sin(f * Math.PI * 2 * (closed ? 1 : 0.5) + 1) * (j / r);
        for (let x = 0; x < 3; x++) { const at = (jj: number) => cr(p[(A + jj) * 3 + x], p[(B + jj) * 3 + x], p[(C + jj) * 3 + x], p[(D + jj) * 3 + x], t); const v = cr(at(Math.max(0, jy - 1)), at(jy), at(jy + 1), at(Math.min(m - 1, jy + 2)), ty); pos[q + x] = v; }
        const dx = pos[q] - e.x, dz = pos[q + 2] - e.z, l = Math.sqrt(dx * dx + dz * dz) + 1e-5, ex = (l * fold + off * (1 + j / r)) / l; pos[q] = e.x + dx * ex; pos[q + 2] = e.z + dz * ex;
      }
    }
    g.commit(-1);
  }
}
