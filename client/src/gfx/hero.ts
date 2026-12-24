import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import type { ClassId } from '../../../shared/data';
import { CLIPS, IDLE, RUN, SLOT as S, stride, type Clip, type Pose } from './poses';
import { Chains, Grid, type Capsule } from './cloth';
import { outline, setFlash, toon } from './toon';
import { weapon } from './weapons';

interface Look {
  hair: string; hairRim: string; accent: string; top: string; topLow: string; trim: string; sash: string; inner: string; skirtA: string; skirtB: string; coatA: string; coatB: string; pants: string; shoes: string;
  line: string; sleeve: number; hem: number; locks: [number, number, number, number, number][]; /** x, y, z เทียบหัว, ยาว, หนา */
}
export const LOOKS: Record<ClassId, Look> = {
  sword: { hair: '#e6e6f6', hairRim: '#cdbcff', accent: '#b39bff', top: '#fbfaff', topLow: '#d9cffa', trim: '#e3bf6a', sash: '#8f7bd8', inner: '#8f7bd8', skirtA: '#ffffff', skirtB: '#b9a8f0', coatA: '#f6f3ff', coatB: '#9d8ae6', pants: '#e9e4fb', shoes: '#cfc4f5', line: '#4a4273', sleeve: 0.42, hem: 0.4, locks: [[-0.075, 0.03, -0.075, 0.74, 0.034], [-0.03, 0.02, -0.095, 0.86, 0.038], [0.03, 0.02, -0.095, 0.86, 0.038], [0.075, 0.03, -0.075, 0.74, 0.034], [0, 0.06, -0.1, 0.92, 0.04]] },
  bow: { hair: '#2b2d3c', hairRim: '#7fd9c0', accent: '#7fe6c4', top: '#23564d', topLow: '#123731', trim: '#d9b45e', sash: '#c9a24c', inner: '#eef3ea', skirtA: '#e9efe6', skirtB: '#a9c9bb', coatA: '#2a6459', coatB: '#0f2f2b', pants: '#dfe8dd', shoes: '#26262e', line: '#121a20', sleeve: 0.24, hem: 0.3, locks: [[0, 0.17, -0.085, 0.72, 0.05], [-0.025, 0.17, -0.08, 0.6, 0.032], [0.025, 0.17, -0.08, 0.62, 0.032]] },
  fan: { hair: '#8fbdf0', hairRim: '#d5f0ff', accent: '#8fd6ff', top: '#3f7fd0', topLow: '#265aa8', trim: '#f0cb72', sash: '#f0cb72', inner: '#f7fbff', skirtA: '#f8fcff', skirtB: '#86bdf2', coatA: '#4c8ede', coatB: '#234f9c', pants: '#e3effb', shoes: '#4c8ede', line: '#1d2f5a', sleeve: 0.5, hem: 0.44, locks: [[-0.07, -0.02, -0.07, 0.62, 0.03], [-0.025, -0.02, -0.09, 0.72, 0.034], [0.025, -0.02, -0.09, 0.72, 0.034], [0.07, -0.02, -0.07, 0.62, 0.03]] },
};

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

/** ลายผ้า: ไล่สี ขอบทอง ลายเมฆ */
const clothTex = new Map<string, T.CanvasTexture>();
function fabric(a: string, b: string, trim: string, open: boolean) {
  const key = a + b + trim + open; const hit = clothTex.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, a); g.addColorStop(0.45, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 46; i++) { const u = (i * 1024) / 46; x.fillStyle = i % 2 ? '#ffffff14' : '#00001210'; x.fillRect(u, 0, 12, 512); }
  x.strokeStyle = trim; x.lineCap = 'round';
  const cloud = (px: number, py: number, s: number) => { x.lineWidth = 2.6 * s; for (const [dx, dy, r] of [[0, 0, 13], [17, 5, 9], [-17, 5, 9]]) { x.beginPath(); x.arc(px + dx * s, py + dy * s, r * s, Math.PI * 0.85, Math.PI * 2.4); x.stroke(); } x.beginPath(); x.moveTo(px - 34 * s, py + 16 * s); x.quadraticCurveTo(px, py + 25 * s, px + 40 * s, py + 14 * s); x.stroke(); };
  x.globalAlpha = 0.75; for (let i = 0; i < 9; i++) cloud(60 + i * 114, 420 - (i % 2) * 34, 0.95); x.globalAlpha = 0.35; for (let i = 0; i < 8; i++) cloud(110 + i * 126, 318 - (i % 3) * 22, 0.6);
  x.globalAlpha = 1; x.fillStyle = trim; x.fillRect(0, 488, 1024, 12); x.fillRect(0, 474, 1024, 3);
  if (open) { x.fillRect(5, 0, 11, 512); x.fillRect(1008, 0, 11, 512); x.fillRect(24, 0, 3, 512); x.fillRect(997, 0, 3, 512); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; clothTex.set(key, t); return t;
}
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
  down = false; help = false; busy = 0; look: Look; height: number; weapon: T.Group;
  private b: Record<string, T.Object3D> = {}; private p: Pose; private tgt = new Float32Array(32) as Pose; private ph = 0; private t = Math.random() * 9;
  private clip: Clip | null = null; private ct = 0; private cname = ''; private spin = 0;
  private mats: T.Material[] = []; private flashV = 0; private blinkT = 2; private morphs: T.Mesh[] = [];
  private skirt: Chains; private skirtG: Grid; private coatG: Grid; private strands: { s: Strand; anchor: T.Object3D }[] = []; private chains: { c: Chains; a: T.Object3D; caps: Capsule[] }[] = [];
  private springs: Spring[] = []; private legs: Capsule[]; private torso: Capsule; private headCap: Capsule; private sleeves: { up: T.Object3D; lo: T.Object3D; hand: T.Object3D; g: Grid; tail: T.Vector3; prev: T.Vector3 }[] = [];
  private L1: number; private L2: number; private hipY: number; private ankle: number; private last = V(); private fresh = true; private arm: Record<string, T.Vector3> = {};
  private wrap: T.Object3D;

  constructor(public cls: ClassId, asset: GLTF, detail = 1) {
    const look = (this.look = LOOKS[cls]); this.p = IDLE[cls].slice() as Pose;
    const src = cloneRig(asset.scene); this.wrap = src; this.rig.add(src); this.group.add(this.rig);
    src.traverse((o) => { this.b[o.name] = o; });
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
    const scalp = `if (p.y > ${F(head.y + 0.06)} && p.z < ${F(head.z - 0.01)}) diffuseColor.rgb = ${C(look.hair)} * .9;`;
    const defs: Record<string, () => T.Material> = {
      hair: () => toon({ color: look.hair, side: T.DoubleSide, rim: look.hairRim, rimGain: 0.55, rimPower: 2.4, name: 'hair' }),
      face: () => toon({ rim: '#ffd9cf', rimGain: 0.18, glow: '#3a2a28', name: 'face', paint: scalp }),
      eyes: () => { const m = new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.03, side: T.DoubleSide, color: '#f4f4f8' }); m.polygonOffset = true; m.polygonOffsetFactor = -1; return m; },
      body: () => toon({ rim: '#ffd9cf', rimGain: 0.25, glow: '#2a1c1a', name: 'body', paint: scalp }),
      top: () => toon({ side: T.DoubleSide, rim: look.accent, rimGain: 0.4, paint: topPaint, name: 'top' + cls }),
      pants: () => toon({ color: look.pants, side: T.DoubleSide, name: 'pants' }),
      shoes: () => toon({ color: look.shoes, name: 'shoes' }),
    };
    const lineMat = outline(0.0028, look.line);
    const meshes: T.SkinnedMesh[] = []; src.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) meshes.push(o as T.SkinnedMesh); });
    for (const m of meshes) {
      const old = m.material as T.MeshStandardMaterial, name = old.name, mat = defs[name]() as T.MeshToonMaterial;
      if (name !== 'pants' || cls === 'bow') mat.map = old.map;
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
    for (const s of ['L', 'R']) { const sg = s === 'L' ? -1 : 1, grip = (cls === 'bow') === (s === 'L') ? 1.15 : 0.35; for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const k of [1, 2, 3]) { const o = this.b[`J_Bip_${s}_${f}${k}`]; if (o) o.rotation.z = sg * grip * (k === 1 ? 0.8 : 1); } const th = this.b[`J_Bip_${s}_Thumb2`]; if (th) th.rotation.y = sg * grip * 0.6; }

    // ---- กระโปรงยาว ----
    const N = 14, M = 7, top = waist + 0.035, hem = 0.07, slim = cls === 'bow' ? 0.85 : 1;
    const rx = cls === 'bow' ? 0.135 : 0.118, rz = cls === 'bow' ? 0.115 : 0.1;
    this.skirt = new Chains(N, M, (i, j) => {
      const a = (i / N) * Math.PI * 2, t = j / (M - 1), hip = Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.5), y = top + (hem - top) * t;
      const R = (r0: number, h: number) => r0 + h * hip + (look.hem - r0 - h) * Math.pow(t, 1.35);
      return [Math.sin(a) * R(rx, 0.062) * slim - hipsW.x, y - hipsW.y, Math.cos(a) * R(rz, 0.072) * slim + (t > 0 ? -0.03 * t : 0) - hipsW.z + 0.012];
    }, { pull: (j) => [1, 0.5, 0.12, 0.045, 0.025, 0.016, 0.012][j], drag: 2.2, wind: 7, floor: 0.03 });
    const cols = detail ? 43 : 29, rows = detail ? 13 : 9;
    this.skirtG = new Grid(cols, rows, true, (i, j) => [i / (cols - 1), j / (rows - 1)]);
    const skM = toon({ map: fabric(look.skirtA, look.skirtB, look.trim, false), side: T.DoubleSide, rim: look.accent, rimGain: 0.3, name: 'cloth' });
    const cc = detail ? 35 : 23; this.coatG = new Grid(cc, rows, false);
    const ctM = toon({ map: fabric(look.coatA, look.coatB, look.trim, true), side: T.DoubleSide, rim: look.accent, rimGain: 0.45, name: 'cloth' });
    for (const [g, m] of [[this.skirtG, skM], [this.coatG, ctM]] as const) { const o = new T.Mesh(g.geo, m); o.frustumCulled = false; this.group.add(o); this.mats.push(m); }
    this.legs = [0, 1, 2, 3].map((i) => ({ a: V(), b: V(), r: (i < 2 ? 0.088 : 0.062) + (cls === 'bow' ? 0.022 : 0) }));
    this.torso = { a: V(), b: V(), r: cls === 'bow' ? 0.135 : 0.115 }; this.headCap = { a: V(), b: V(), r: 0.095 };

    // ---- แขนเสื้อกว้าง ----
    const slM = toon({ map: fabric(look.top, cls === 'fan' ? look.skirtB : look.coatB, look.trim, false), side: T.DoubleSide, rim: look.accent, rimGain: 0.4, name: 'cloth' }); this.mats.push(slM);
    for (const s of ['L', 'R']) { const g = new Grid(15, 8, true); const o = new T.Mesh(g.geo, slM); o.frustumCulled = false; this.group.add(o); this.sleeves.push({ up: this.b[`J_Bip_${s}_UpperArm`], lo: this.b[`J_Bip_${s}_LowerArm`], hand: this.b[`J_Bip_${s}_Hand`], g, tail: V(), prev: V() }); }

    // ---- ปอยผมยาว ผ้าแพร สายคาดเอว ----
    const hairM = toon({ color: look.hair, side: T.DoubleSide, rim: look.hairRim, rimGain: 0.55, rimPower: 2.4, name: 'hair' }); this.mats.push(hairM);
    const lk = look.locks, hc = new Chains(lk.length, 9, (i, j) => { const [x, y, z, l] = lk[i], t = j / 8, bow = cls === 'bow' ? 0.12 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) : 0; return [x * (1 + t * 0.25), y + (cls === 'bow' ? 0.05 * Math.sin(Math.min(1, t * 4) * Math.PI) : 0) - l * t, z - bow - 0.05 * t]; }, { pull: (j) => (j < 2 ? 0.4 : 0.11 / j), drag: 7, wind: 5, floor: 0.05 });
    this.chains.push({ c: hc, a: headB, caps: [this.torso, this.headCap] });
    lk.forEach((l, i) => this.addStrand(new Strand(hc, i, (t) => l[4] * (0.55 + 0.9 * Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI * 0.55)) * (1 - Math.pow(t, 3.2)) + 0.002, hairM, detail ? 7 : 5, detail ? 15 : 10), headB));
    const silk = (c: string) => { const m = toon({ color: c, side: T.DoubleSide, rim: '#fff', rimGain: 0.5, name: 'silk' }); this.mats.push(m); return m; };
    const rib = new Chains(4, 8, (i, j) => { const t = j / 7, s = i % 2 ? 1 : -1; return i < 2 ? [s * (0.05 + 0.07 * t), waist + 0.04 - hipsW.y - 0.72 * t, -0.13 - 0.1 * t] : [s * (0.035 + 0.02 * t) , waist + 0.03 - hipsW.y - 0.55 * t, 0.115 + 0.12 * t]; }, { pull: (j) => (j < 2 ? 0.3 : 0.02), drag: 5, wind: 14, floor: 0.04 });
    this.chains.push({ c: rib, a: hips, caps: this.legs });
    const sm = silk(look.sash); for (let i = 0; i < 4; i++) this.addStrand(new Strand(rib, i, (t) => (i < 2 ? 0.032 : 0.02) * (0.7 + 0.5 * t), sm, 2, 12), hips);
    const hr = new Chains(2, 7, (i, j) => { const t = j / 6, s = i ? 1 : -1; return cls === 'bow' ? [s * (0.02 + 0.06 * t), 0.17 - 0.5 * t, -0.13 - 0.06 * t] : [s * (0.085 + 0.05 * t), 0.12 - 0.62 * t, -0.075 - 0.06 * t]; }, { pull: (j) => (j < 2 ? 0.3 : 0.02), drag: 5, wind: 14 });
    this.chains.push({ c: hr, a: headB, caps: [this.torso, this.headCap] });
    const hm = silk(cls === 'bow' ? look.trim : look.accent); for (let i = 0; i < 2; i++) this.addStrand(new Strand(hr, i, (t) => 0.011 + 0.008 * t, hm, 2, 11), headB);

    if (cls === 'sword') { const d = new T.Mesh(new T.SphereGeometry(0.104, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM); d.scale.set(0.98, 1.0, 0.98); d.position.set(0, 0.076, -0.018); d.rotation.x = -0.55; headB.add(d); }
    this.ornaments(headB, look);

    this.weapon = weapon(cls, look.accent); this.b[cls === 'bow' ? 'J_Bip_L_Hand' : 'J_Bip_R_Hand'].add(this.weapon);
    this.weapon.position.set(cls === 'bow' ? 0.075 : -0.075, -0.025, 0.005);

    // ---- ผมหน้าและข้างจากโมเดล ----
    for (const o of Object.values(this.b)) {
      if (!/^J_Sec_.*Hair|^J_Sec_Hair/.test(o.name)) continue; const ch = o.children.find((c) => /Hair/.test(c.name)); if (!ch || ch.position.length() < 1e-3) continue;
      this.springs.push({ b: o, axis: ch.position.clone().normalize(), len: ch.position.length(), tail: ch.getWorldPosition(V()), prev: ch.getWorldPosition(V()) });
    }
  }
  private addStrand(s: Strand, anchor: T.Object3D) { this.group.add(s.mesh); this.strands.push({ s, anchor }); }
  private ornaments(head: T.Object3D, look: Look) {
    const gold = toon({ color: look.trim, rim: '#fff6d0', rimGain: 0.9, glow: '#3a2808', side: T.DoubleSide }), gem = toon({ color: look.accent, glow: look.accent, rimGain: 1 }); gem.emissiveIntensity = 0.35; this.mats.push(gold);
    const add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); head.add(o); };
    const petal = new T.SphereGeometry(0.016, 6, 5).scale(0.55, 1.35, 0.3).translate(0, 0.017, 0);
    if (this.cls === 'bow') {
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
    const c = this.cls; let k = name;
    if (c === 'bow') k = name.startsWith('atk') || name === 's1' ? 'bow.atk' : name === 's2' || name === 's3' ? 'bow.up' : name;
    else if (c === 'fan') k = name.startsWith('atk') ? `fan.atk${+name[3] % 2}` : name === 's1' ? 'fan.atk1' : name === 's2' || name === 's3' ? 'fan.lift' : name;
    else if (CLIPS[`sword.${name}`]) k = `sword.${name}`;
    const cl = CLIPS[k]; if (!cl || (name === 'hurt' && this.clip)) return;
    this.clip = cl; this.ct = 0; this.cname = k; this.busy = cl[cl.length - 1].t + 0.05;
  }
  stop() { this.clip = null; this.busy = 0; }
  flash(v = 0.55, c = '#ffffff') { this.flashV = v; for (const m of this.mats) setFlash(m, v, c); }
  tip(o: T.Vector3) { return this.weapon.localToWorld(o.set(0, 0, this.cls === 'sword' ? 1.05 : 0.5)); }
  hand(o: T.Vector3) { return this.weapon.getWorldPosition(o); }
  dispose() { this.group.removeFromParent(); this.skirtG.geo.dispose(); this.coatG.geo.dispose(); this.strands.forEach((s) => s.s.grid.geo.dispose()); this.sleeves.forEach((s) => s.g.geo.dispose()); this.mats.forEach((m) => m.dispose()); }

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
    } else if (this.help) tgt.set(CLIPS.help[0].p);
    else if (this.speed > 0.4) { tgt.set(RUN[this.cls]); this.ph += dt * (6.5 + this.speed * 0.95); stride(tgt, this.ph, this.cls); k = 20; }
    else { tgt.set(IDLE[this.cls]); const s = Math.sin(this.t * 1.7); tgt[S.sp] += 0.018 * s; tgt[S.ul + 1] += 0.02 * s; tgt[S.hd + 1] += 0.09 * Math.sin(this.t * 0.43); tgt[S.hip + 2] += 0.02 * Math.sin(this.t * 0.6); }
    const s = 1 - Math.exp(-k * dt); for (let i = 0; i < 32; i++) p[i] += (tgt[i] - p[i]) * s;
    this.spin = this.cname === 'emote3' && this.clip ? T.MathUtils.smoothstep(this.ct, 0.45, 1.15) * Math.PI * 2 : 0;
    // ---- จัดกระดูก ----
    const leg = (side: 'L' | 'R', o: number, sp: number) => { b[`J_Bip_${side}_UpperLeg`].rotation.set(-p[o], 0, sp, 'ZXY'); b[`J_Bip_${side}_LowerLeg`].rotation.x = p[o + 1]; b[`J_Bip_${side}_Foot`].rotation.x = T.MathUtils.clamp(p[o] - p[o + 1], -1.1, 0.5) * 0.9; return this.L1 * Math.cos(p[o]) + this.L2 * Math.cos(p[o] - p[o + 1]); };
    const reach = Math.max(leg('L', S.leg, p[S.spread]), leg('R', S.leg + 2, -p[S.spread]), this.down ? 0.42 : 0);
    this.wrap.position.y = reach + this.ankle - this.hipY + p[S.air];
    b.J_Bip_C_Hips.rotation.set(p[S.hip], p[S.hip + 1], p[S.hip + 2]);
    for (const n of ['Spine', 'Chest', 'UpperChest']) b[`J_Bip_C_${n}`].rotation.set(p[S.sp] / 3, p[S.sp + 1] / 3, p[S.sp + 2] / 3);
    for (const n of ['Neck', 'Head']) b[`J_Bip_C_${n}`].rotation.set(p[S.hd] / 2, p[S.hd + 1] / 2, p[S.hd + 2] / 2);
    const wside = this.cls === 'bow' ? 'L' : 'R';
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
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 3.5); for (const m of this.mats) setFlash(m, this.flashV); }
    this.cloth(dt);
  }
  private cloth(dt: number) {
    const { b } = this, P = (n: string, o: T.Vector3) => o.setFromMatrixPosition(b[n].matrixWorld);
    P('J_Bip_L_UpperLeg', this.legs[0].a); P('J_Bip_L_LowerLeg', this.legs[0].b); P('J_Bip_R_UpperLeg', this.legs[1].a); P('J_Bip_R_LowerLeg', this.legs[1].b);
    this.legs[2].a.copy(this.legs[0].b); P('J_Bip_L_Foot', this.legs[2].b); this.legs[3].a.copy(this.legs[1].b); P('J_Bip_R_Foot', this.legs[3].b);
    P('J_Bip_C_Hips', this.torso.a); P('J_Bip_C_Neck', this.torso.b); P('J_Bip_C_Head', this.headCap.a); this.headCap.b.copy(this.headCap.a).y += 0.1;
    const hm = b.J_Bip_C_Hips.matrixWorld, jump = this.fresh || this.last.distanceToSquared(this.pos) > 6; this.last.copy(this.pos); this.fresh = false;
    if (jump) { this.skirt.reset(hm); for (const c of this.chains) c.c.reset(c.a.matrixWorld); }
    const n = dt > 0.024 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) { this.skirt.step(hm, h, this.legs, true); for (const c of this.chains) c.c.step(c.a.matrixWorld, h, c.caps); }
    this.sheet(this.skirtG, 0, Math.PI * 2, 0, 1, true); this.sheet(this.coatG, 0.42, Math.PI * 2 - 0.42, 0.016, 0.93, false);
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
