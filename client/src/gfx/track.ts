/** ของในสนามแข่งควบ: เสาหยกสองต้น ซุ้มเส้นชัย แถบตาราง และลำแสงบอกเสาต้นถัดไป */
import * as T from 'three';
import { LINE, POSTS, outward } from '../../../shared/race';
import { pathHalf, pathX } from '../../../shared/world';
import { mat4, merge } from './env';
import { toon } from './toon';

const JADE = '#3fae8e', DEEP = '#1f6f5f', GOLD = '#e8c56a', RED = '#a8323a', INK = '#1b2145';
function sign() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = INK; x.fillRect(0, 0, 512, 128); x.strokeStyle = GOLD; x.lineWidth = 8; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = '#ffe6a3'; x.font = "700 66px 'Bai Jamjuree', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('เส้นชัย', 256, 72); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
export class Track {
  group = new T.Group(); private beam: T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>; private bin: { dispose(): void }[] = []; private sign: T.MeshBasicMaterial; private t = 0; private at = 0;
  constructor() {
    const parts: { g: T.BufferGeometry; c: string; m?: T.Matrix4 }[] = [], add = (g: T.BufferGeometry, c: string, x: number, y: number, z: number, ry = 0, rx = 0) => parts.push({ g, c, m: mat4(x, y, z, rx, ry) });
    for (const p of POSTS) {
      add(new T.CylinderGeometry(1.15, 1.35, 0.5, 10), '#8f93ad', p.x, 0.25, p.z); add(new T.CylinderGeometry(0.42, 0.5, 5.4, 10), JADE, p.x, 3.1, p.z);
      for (const y of [1.1, 2.6, 4.1]) add(new T.TorusGeometry(0.5, 0.075, 6, 18).rotateX(Math.PI / 2), GOLD, p.x, y, p.z);
      add(new T.ConeGeometry(1.05, 0.7, 6), DEEP, p.x, 6.1, p.z); add(new T.SphereGeometry(0.26, 10, 8), GOLD, p.x, 6.65, p.z);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; add(new T.BoxGeometry(0.05, 1.5, 0.42), i % 2 ? RED : GOLD, p.x + Math.cos(a) * 0.86, 5.05, p.z + Math.sin(a) * 0.86, -a); }
    }
    const cx = pathX(LINE), half = pathHalf(LINE), W = half + 0.7;
    for (const s of [-1, 1]) { add(new T.CylinderGeometry(0.62, 0.75, 0.7, 8), '#8f93ad', cx + s * W, 0.35, LINE); add(new T.CylinderGeometry(0.28, 0.34, 8.4, 10), RED, cx + s * W, 4.4, LINE); add(new T.SphereGeometry(0.34, 10, 8), GOLD, cx + s * W, 8.9, LINE); }
    add(new T.BoxGeometry(W * 2 + 1.6, 0.34, 0.5), INK, cx, 8.2, LINE); add(new T.BoxGeometry(W * 2 + 0.6, 0.18, 0.42), GOLD, cx, 7.05, LINE);
    const n = Math.floor(half * 2), step = (half * 2) / n; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) add(new T.PlaneGeometry(step, 0.62).rotateX(-Math.PI / 2), (i + r) % 2 ? '#f6f1e2' : INK, cx - half + (i + 0.5) * step, 0.045, LINE + (r - 0.5) * 0.62);
    const g = merge(parts), m = toon({ color: '#fff', vertexColors: true, rim: '#fff3d0', rimGain: 0.35, side: T.DoubleSide }), body = new T.Mesh(g, m); body.castShadow = true; body.receiveShadow = true;
    const tex = sign(), sm = (this.sign = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, transparent: true })), sg = new T.PlaneGeometry(4.2, 1.05), back = new T.Mesh(sg, sm), front = new T.Mesh(sg, sm); front.position.set(cx, 7.62, LINE - 0.3); front.rotation.y = Math.PI; back.position.set(cx, 7.62, LINE + 0.3);
    const bg = new T.CylinderGeometry(1.5, 1.5, 16, 20, 1, true).translate(0, 8, 0); this.beam = new T.Mesh(bg, new T.MeshBasicMaterial({ color: '#5ff0c4', transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    this.group.add(body, front, back, this.beam); this.bin.push(g, m, tex, sm, sg, bg, this.beam.material); for (const p of parts) p.g.dispose(); this.next(0);
  }
  /** ลำแสงอยู่ที่เสาต้นที่ต้องไปอ้อม ขาสุดท้ายอยู่ที่เส้นชัย */
  next(leg: number, last = false) { this.at = leg; const p = last ? { x: pathX(LINE), z: LINE } : POSTS[outward(leg) ? 0 : 1]; this.beam.position.set(p.x, 0, p.z); this.beam.scale.set(last ? 3.4 : 1, 1, last ? 0.4 : 1); }
  update(dt: number, cam: T.Vector3) {
    this.t += dt; this.sign.opacity = Math.min(1, Math.max(0, (Math.abs(cam.z - LINE) - 1.5) / 4)); this.sign.visible = this.sign.opacity > 0.01; // กล้องลอดซุ้มแล้วป้ายต้องไม่บังจอ
    this.beam.material.opacity = 0.17 + 0.07 * Math.sin(this.t * 3.2 + this.at);
  }
  dispose() { this.group.removeFromParent(); this.bin.forEach((b) => b.dispose()); }
}
