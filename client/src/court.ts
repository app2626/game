import * as T from 'three';
import { LIT, SLOTS, withGear } from '../../shared/gear';
import { CLASS_IDS, type ClassId } from '../../shared/data';
import { asset } from './game';
import { lonePiece } from './gfx/gear';
import { Hero } from './gfx/hero';
import { Steed } from './gfx/mount';
import type { Actor } from './gfx/beasts';
import { mountOf } from '../../shared/shop';
import { buildTerrace } from './gfx/terrace';
import { merge, type Quality, type Stage } from './gfx/env';

const BACK: Record<ClassId, string> = { sword: '#7d74b8', bow: '#4d9484', fan: '#5a8fc0', qin: '#8c9a5a', spear: '#a8628a', brush: '#8b8672' };
/** ภาพใบหน้าสำหรับปุ่มและแถบเลือด วาดจากโมเดลจริงครั้งเดียว */
export function shootPortraits(r: T.WebGLRenderer): Record<ClassId, string> {
  const out = {} as Record<ClassId, string>, size = new T.Vector2(), pr = r.getPixelRatio(); r.getSize(size); r.setPixelRatio(1); r.setSize(160, 160, false);
  for (const c of CLASS_IDS) {
    const s = new T.Scene(), h = new Hero(c, asset(c), 1), cam = new T.PerspectiveCamera(22, 1, 0.1, 20), sun = new T.DirectionalLight('#fff3df', 2.6); s.background = new T.Color(BACK[c]); sun.position.set(1.2, 2, 3); s.add(h.group, sun, new T.HemisphereLight('#dfe8ff', '#8a7fa8', 1.9)); h.weapon.visible = c !== 'qin' && c !== 'spear' && c !== 'brush'; h.yaw = 0.25; for (let i = 0; i < 40; i++) h.update(1 / 30);
    const y = h.height * 0.9; cam.position.set(0, y + 0.02, 1.55); cam.lookAt(0, y, 0); r.render(s, cam); out[c] = r.domElement.toDataURL('image/webp', 0.86); h.dispose();
  }
  r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return out;
}

/** ภาพเต็มตัวของหนึ่งชุด ต้องเรียกก่อนวาดเฟรม เพราะยืมจอเดียวกัน */
export function shootOutfit(r: T.WebGLRenderer, cls: ClassId, wear: number) {
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), s = new T.Scene(), h = new Hero(cls, asset(cls), 1, wear), cam = new T.PerspectiveCamera(20, 0.8, 0.1, 20), sun = new T.DirectionalLight('#fff3df', 2.6); s.background = new T.Color(BACK[cls]); sun.position.set(1.2, 2, 3); s.add(h.group, sun, new T.HemisphereLight('#dfe8ff', '#8a7fa8', 1.9)); h.yaw = 0.35; for (let i = 0; i < 30; i++) h.update(1 / 30);
  r.setPixelRatio(1); r.setSize(192, 240, false); cam.position.set(0, h.height * 0.84, 3.6); cam.lookAt(0, h.height * 0.76, 0); r.render(s, cam); const u = r.domElement.toDataURL('image/webp', 0.86); h.dispose(); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return u;
}
/** รูปอุปกรณ์ทุกช่องของชุดหนึ่ง หมวกกับเกราะถ่ายบนตัว ชิ้นอื่นถอดออกมาวาดเดี่ยวๆ ให้เห็นทั้งชิ้น */
export function shootGear(r: T.WebGLRenderer, cls: ClassId, set: number, up = false) {
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), out: string[] = [], s = new T.Scene(), h = new Hero(cls, asset(cls), 1, withGear(withGear(withGear(0, 0, set + 1), 1, set + 1), 2, set + 1) + (up ? LIT * 7 : 0)), cam = new T.PerspectiveCamera(20, 1.25, 0.1, 20), sun = new T.DirectionalLight('#fff3df', 2.6); s.background = new T.Color(BACK[cls]); sun.position.set(1.2, 2, 3); s.add(h.group, sun, new T.HemisphereLight('#dfe8ff', '#8a7fa8', 1.9)); h.yaw = 0.35; for (let i = 0; i < 30; i++) h.update(1 / 30);
  r.setPixelRatio(1); r.setSize(200, 160, false); const snap = () => { r.render(s, cam); out.push(r.domElement.toDataURL('image/webp', 0.86)); };
  cam.position.set(0, h.height * 0.98, 1.75); cam.lookAt(0, h.height * 0.955, 0); snap(); cam.position.set(0, h.height * 0.82, 2.3); cam.lookAt(0, h.height * 0.75, 0); snap();
  s.remove(h.group); const w = h.weapon, stand = new T.Group(); w.removeFromParent(); w.position.set(0, 0, 0); w.scale.setScalar(1); w.quaternion.identity(); stand.add(w); if (cls === 'fan') w.rotation.set(0, -Math.PI / 2, 0); else if (cls === 'qin') w.rotation.set(1.05, 0, 0); else w.rotation.set(Math.PI / 2, 0, 0); stand.rotation.z = cls === 'qin' ? 0.32 : cls === 'fan' ? 0 : -0.95; s.add(stand);
  const b = new T.Box3().setFromObject(stand), c = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3()), far = (Math.max(d.y, d.x / 1.25) * 0.55) / Math.tan(Math.PI / 18); cam.position.set(c.x, c.y, c.z + far); cam.lookAt(c); snap(); s.remove(stand);
  const tilt: Record<number, [number, number, number]> = { 3: [0.25, 0.2, 0.55], 4: [0.12, 0.6, 0], 5: [0, 0, 0], 6: [0.3, -0.45, 0], 7: [0.3, 1.05, 0], 8: [0.22, -0.7, 0] };
  for (let l = 3; l < SLOTS.length; l++) { const m = lonePiece(set, l, up), g = new T.Group(); m.rotation.set(...tilt[l], 'YXZ'); g.add(m); s.add(g); const q = new T.Box3().setFromObject(g, true), e = q.getCenter(new T.Vector3()), n = q.getSize(new T.Vector3()); cam.position.set(e.x, e.y, e.z + n.z / 2 + (Math.max(n.y, n.x / 1.25) * 0.56) / Math.tan(Math.PI / 18)); cam.lookAt(e); snap(); s.remove(g); m.geometry.dispose(); (m.material as T.Material).dispose(); }
  stand.traverse((x) => (x as T.Mesh).isMesh && (x as T.Mesh).geometry.dispose()); h.dispose(); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return out;
}
/** รูปสัตว์ขี่หนึ่งตัว */
export function shootMount(r: T.WebGLRenderer, n: number) {
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), s = new T.Scene(), m = new Steed(n, 1), cam = new T.PerspectiveCamera(20, 1.25, 0.1, 20), sun = new T.DirectionalLight('#fff3df', 2.4); s.background = new T.Color(['#5d6bb0', '#8a5a6c', '#5f8f8a', '#6a5a9c'][n]); sun.position.set(1.2, 2, 3); s.add(m.group, sun, new T.HemisphereLight('#dfe8ff', '#8a7fa8', 1.9)); m.yaw = 0.8; for (let i = 0; i < 12; i++) m.update(1 / 30);
  r.setPixelRatio(1); r.setSize(200, 160, false); const y = n === 3 ? 1.32 : 1.05; cam.position.set(0.1, y + 0.35, n === 3 ? 8.6 : 7.4); cam.lookAt(0.1, y, 0); r.render(s, cam); const u = r.domElement.toDataURL('image/webp', 0.86); m.dispose(); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return u;
}
/** หน้าบอสในวงกลมข้างหลอดเลือด ใช้ตัวที่ปั้นไว้แล้ว ผู้เรียกต้องใส่กลับเข้าฉากเอง */
export function shootBoss(r: T.WebGLRenderer, a: Actor, cold: boolean) {
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), s = new T.Scene(), h = a.height, cam = new T.PerspectiveCamera(24, 1, 0.1, 60), sun = new T.DirectionalLight('#fff0dc', 2.8), at = a.pos.clone(), yaw = a.yaw; s.background = new T.Color(cold ? '#33508f' : '#5a2438'); sun.position.set(2, 3, 4); a.pos.set(0, 0, 0); a.yaw = 0.45; s.add(a.group, sun, new T.HemisphereLight('#dfe8ff', '#8a6a78', 1.9)); a.update(0.02);
  r.setPixelRatio(1); r.setSize(112, 112, false); cam.position.set(0, h * 0.95, a.radius + h * 2.6); cam.lookAt(0, h * 0.66, 0); r.render(s, cam); const u = r.domElement.toDataURL('image/webp', 0.86); a.pos.copy(at); a.yaw = yaw; a.group.removeFromParent(); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); return u;
}
export interface Stand { key: string; cls: ClassId; wear: number; /** ขึ้นขี่สัตว์ให้ดู */ ride?: boolean }
/** ลานหินเหนือเมฆ ใช้เป็นหน้าแรก ห้องรอ และหน้าสรุปผล */
export class Court {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 0.1, 400); private stage: Stage; private hs = new Map<string, { h: Hero; m: Steed | null; cls: ClassId; wear: number; x: number; z: number }>(); private spin = 0; private t = 0; private back = 7.4; private wantBack = 7.4; private o = new T.Vector3();
  /** พื้นที่ที่แผงเมนูบังอยู่ หน่วยพิกเซล: [ขวา, ล่าง] */
  pad: [number, number] = [0, 0];
  constructor(r: T.WebGLRenderer, private q: Quality) { this.stage = buildTerrace(r, q); this.scene.add(this.stage.group); this.scene.fog = this.stage.fog; }
  drag(dx: number) { this.spin += dx * 0.011; }
  private cup: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> | null = null; private cupOn = '';
  /** ถ้วยทองลอยเหนือหัวแชมป์ */
  trophy(key: string) {
    this.cupOn = key; if (this.cup) this.cup.visible = !!key; if (!key || this.cup) return;
    const P = [[0, 0], [0.13, 0], [0.13, 0.035], [0.05, 0.06], [0.028, 0.1], [0.028, 0.15], [0.09, 0.19], [0.145, 0.27], [0.165, 0.38], [0.15, 0.385], [0.13, 0.28], [0, 0.22]].map(([x, y]) => new T.Vector2(x, y)), ear = (s: number) => new T.TorusGeometry(0.075, 0.014, 8, 20, Math.PI * 1.25).rotateZ(s > 0 ? -Math.PI * 0.62 : Math.PI * 0.38).translate(s * 0.165, 0.29, 0);
    this.cup = new T.Mesh(merge([{ g: new T.LatheGeometry(P, 32) }, { g: ear(1) }, { g: ear(-1) }]), new T.MeshStandardMaterial({ color: '#ffc94d', metalness: 0.35, roughness: 0.28, emissive: '#8a5200', emissiveIntensity: 0.55, side: T.DoubleSide })); this.cup.castShadow = this.q > 0; this.scene.add(this.cup);
  }
  set(list: Stand[]) {
    this.trophy('');
    const keep = new Set(list.map((l) => l.key)), n = list.length; for (const [k, v] of this.hs) if (!keep.has(k)) { v.m?.dispose(); v.h.dispose(); this.hs.delete(k); }
    list.forEach((l, i) => {
      let v = this.hs.get(l.key); const front = Math.ceil(n / 2), rear = n > 4 && i >= front, k = rear ? n - front : n > 4 ? front : n, j = rear ? i - front : i, x = (j - (k - 1) / 2) * (n > 4 ? 1.4 : 1.32) + (rear ? 0.2 : n > 4 ? -0.2 : 0), z = rear ? -1.9 : n > 4 ? 0.5 : n > 2 && (i === 0 || i === n - 1) ? -0.35 : 0.25;
      if (v && (v.cls !== l.cls || v.wear !== l.wear || !!v.m !== !!l.ride)) { v.m?.dispose(); v.h.dispose(); this.hs.delete(l.key); v = undefined; }
      if (!v) { const h = new Hero(l.cls, asset(l.cls), this.q ? 1 : 0, l.wear); h.group.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = this.q > 0; }); h.pos.set(x, 0, z); this.scene.add(h.group); const m = l.ride ? new Steed(mountOf(l.wear), this.q ? 1 : 0) : null; if (m) { m.pos.copy(h.pos); this.scene.add(m.group); } v = { h, m, cls: l.cls, wear: l.wear, x, z }; this.hs.set(l.key, v); }
      v.x = x; v.z = z;
    });
    this.wantBack = list.some((l) => l.ride) ? 10.6 : n > 4 ? 11.4 : n > 2 ? 10.2 : n > 1 ? 8.6 : 7.4; if (n !== 1) this.spin = 0;
  }
  private fx: { m: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; t: number; beam: boolean }[] = [];
  /** แสงทะลวงขั้น: วงพลังแผ่ออกและลำแสงพุ่งขึ้นรอบตัวละคร ถ้าใส่ tint มีแค่วงพลังสีนั้น */
  burst(key: string, tint = '') {
    const v = this.hs.get(key); if (!v) return; const mat = (c: string, add = false) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: T.DoubleSide, fog: false });
    for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), mat(tint || (i % 2 ? '#3fc9a8' : '#f2b84a'))); m.position.set(v.x, 0.03 + i * 0.01, v.z); this.fx.push({ m, t: -i * 0.28, beam: false }); }
    if (!tint) for (const [r, c] of [[0.62, '#ffc45a'], [0.85, '#4a7dff']] as const) { const g = new T.CylinderGeometry(r, r, 5, 40, 12, true).translate(0, 2.5, 0), p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) col.fill(Math.pow(1 - p.getY(i) / 5, 2) * 0.3, i * 3, i * 3 + 3); g.setAttribute('color', new T.BufferAttribute(col, 3)); const m = new T.Mesh(g, mat(c, true)); m.material.vertexColors = true; m.material.side = T.BackSide; m.position.set(v.x, 0, v.z); this.fx.push({ m, t: 0, beam: true }); }
    for (const f of this.fx) this.scene.add(f.m);
  }
  glow(key: string) { return this.hs.get(key)?.h.glow ?? ''; }
  play(key: string, clip: string) { this.hs.get(key)?.h.play(clip); }
  /** ตำแหน่งบนจอเหนือหัวตัวละคร */
  above(key: string, w: number, h: number): [number, number] | null { const v = this.hs.get(key); if (!v) return null; this.o.set(v.h.pos.x, v.h.height + 0.18, v.h.pos.z).project(this.cam); return [((this.o.x + 1) / 2) * w, ((1 - this.o.y) / 2) * h]; }
  frame(dt: number, w: number, h: number) {
    this.t += dt; this.back += (this.wantBack - this.back) * (1 - Math.exp(-5 * dt)); const [px, py] = this.pad, fw = w - px, fh = h - py, tall = fw / fh < 0.9 ? 0.9 / (fw / fh) : 1;
    for (const v of this.hs.values()) { const k = 1 - Math.exp(-7 * dt); v.h.pos.x += (v.x - v.h.pos.x) * k; v.h.pos.z += (v.z - v.h.pos.z) * k; v.h.yaw = this.spin + (this.hs.size > 1 ? -v.x * 0.07 : v.m ? 0.75 : 0.12); if (v.m) { v.m.pos.copy(v.h.pos); v.m.yaw = v.h.yaw; v.m.update(dt); v.h.seat = { y: v.m.seat.y, tilt: v.m.seat.tilt, girth: v.m.girth }; } v.h.update(dt); }
    const champ = this.cupOn && this.hs.get(this.cupOn); if (champ && this.cup) { this.cup.position.set(champ.h.pos.x, champ.h.height + 0.16 + Math.sin(this.t * 1.8) * 0.035, champ.h.pos.z); this.cup.rotation.y = this.t * 1.1; }
    this.fx = this.fx.filter((f) => { f.t += dt / (f.beam ? 2.2 : 1.3); if (f.t >= 1) { f.m.removeFromParent(); f.m.geometry.dispose(); f.m.material.dispose(); return false; } const k = Math.max(0, f.t); f.m.material.opacity = f.t < 0 ? 0 : f.beam ? Math.min(1, k * 6) * (1 - k) : 1 - k; if (f.beam) f.m.scale.set(1 + k * 0.25, 1, 1 + k * 0.25); else f.m.scale.setScalar(0.4 + (1 - (1 - k) ** 3) * 2.9); return true; });
    this.cam.aspect = w / h; this.cam.fov = 2 * Math.atan(Math.tan((30 * Math.PI) / 360) * (h / fh)) * (180 / Math.PI); const crowd = this.hs.size > 4, b = crowd ? Math.max(this.back, 2.95 / (0.268 * (fw / fh))) : this.back * (this.hs.size > 1 ? Math.max(1, tall) * Math.max(1, (0.5 * this.hs.size) / (fw / fh)) : 1), tier = crowd ? 1.5 : 0; this.cam.position.set(Math.sin(this.t * 0.11) * 0.35, 1.75 + b * 0.05 + tier, b); this.cam.lookAt(0, tier ? (fw > fh * 1.2 ? 2.05 : 1.15) : 1.02, tier ? -0.8 : 0); this.cam.setViewOffset(w, h, px / 2, py / 2, w, h); this.cam.updateMatrixWorld(); this.stage.update(dt, this.cam, this.o.set(0, 0, 0));
  }
}
