import * as T from 'three';
import { pathX } from '../../../shared/world';
import { mat4 } from './env';

/** ซุ้มประตู โคมหิน และหลังคา ใช้ร่วมกันทุกด่าน ต่างกันที่สี */
export function mason(C: { st: string; stD: string; roof: string; wood: string; gold: string; beam: string; sign: string }) {
  const { st, stD, roof, wood, gold } = C, props: { g: T.BufferGeometry; c: string; m: T.Matrix4 }[] = [];
  const at = (bx: number, bz: number, ry: number) => (g: T.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry2 = 0, rz = 0) => props.push({ g, c, m: mat4(bx, 0, bz, 0, ry).multiply(mat4(x, y, z, rx, ry2, rz)) });
  const roofG = (w: number, d: number, h: number) => { const g = new T.CylinderGeometry(0.5, 1, 1, 4, 3, false).rotateY(Math.PI / 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), k = Math.pow(t, 2.2) * 0.35, cr = Math.abs(p.getX(i) * p.getZ(i)); p.setXYZ(i, p.getX(i) * 0.7 * w, (p.getY(i) + (t > 0.9 ? cr * 0.55 : 0)) * h - k * 0.2, p.getZ(i) * 0.7 * d); } g.computeVertexNormals(); return g; };
  const paifang = (z: number) => { const a = at(pathX(z), z, Math.atan(6 / 22 * Math.cos(z / 22))); for (const s of [-1, 1]) { a(new T.CylinderGeometry(0.28, 0.32, 5.6, 10), wood, s * 5.2, 2.8, 0); a(new T.CylinderGeometry(0.55, 0.65, 0.7, 8), st, s * 5.2, 0.35, 0); a(new T.CylinderGeometry(0.2, 0.23, 4.4, 8), wood, s * 7.6, 2.2, 0); a(new T.BoxGeometry(2.8, 0.3, 0.3), wood, s * 6.4, 3.9, 0); a(roofG(3.4, 1.7, 0.75), roof, s * 6.5, 4.75, 0); } a(new T.BoxGeometry(11.6, 0.42, 0.4), wood, 0, 4.5, 0); a(new T.BoxGeometry(12, 0.3, 0.5), C.beam, 0, 5.5, 0); a(new T.BoxGeometry(3, 0.85, 0.24), C.sign, 0, 5.0, 0.12); a(new T.BoxGeometry(3.2, 0.07, 0.3), gold, 0, 5.43, 0.12); a(new T.BoxGeometry(3.2, 0.07, 0.3), gold, 0, 4.57, 0.12); a(roofG(13.6, 2.7, 1.25), roof, 0, 6.35, 0); a(new T.BoxGeometry(6.6, 0.18, 0.2), gold, 0, 7.0, 0); for (let i = -5; i <= 5; i++) a(new T.BoxGeometry(0.24, 0.24, 0.8), gold, i * 1.1, 5.78, 0); };
  const lantern = (x: number, z: number) => { const a = at(x, z, 0); a(new T.CylinderGeometry(0.3, 0.38, 0.22, 6), st, 0, 0.1, 0); a(new T.CylinderGeometry(0.11, 0.15, 0.85, 6), st, 0, 0.6, 0); a(new T.CylinderGeometry(0.3, 0.2, 0.14, 6), st, 0, 1.08, 0); a(new T.CylinderGeometry(0.05, 0.46, 0.26, 6), stD, 0, 1.6, 0); a(new T.SphereGeometry(0.07, 6, 5), stD, 0, 1.76, 0); for (let i = 0; i < 6; i++) a(new T.BoxGeometry(0.05, 0.34, 0.05), st, Math.cos(i * 1.047) * 0.22, 1.3, Math.sin(i * 1.047) * 0.22); };
  return { props, at, roofG, paifang, lantern };
}
