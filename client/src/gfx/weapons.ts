import * as T from 'three';
import type { ClassId } from '../../../shared/data';
import { toon } from './toon';

const tube = (pts: [number, number, number][], r: number, seg = 24, sides = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg, r, sides);
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

/** อาวุธชี้ไปทาง +z เทียบกับมือที่ถือ */
export function weapon(cls: ClassId, accent: string, arm: [string, string, string], /** สีจากอุปกรณ์ชิ้นอาวุธ */ kit?: { trim: string; blade: string }) {
  const g = new T.Group();
  const gold = toon({ color: kit?.trim ?? '#e9c56b', rim: '#fff2c0', rimGain: 0.8, glow: '#3a2606' });
  const glow = new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.28, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
  if (cls === 'sword') {
    const s = new T.Shape(); s.moveTo(-0.02, 0); s.lineTo(-0.017, 0.86); s.lineTo(0, 0.97); s.lineTo(0.017, 0.86); s.lineTo(0.02, 0);
    const bl = new T.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }); bl.translate(0, 0, -0.003); bl.rotateX(Math.PI / 2);
    g.add(mesh(bl, toon({ color: kit?.blade ?? '#eef4ff', rim: accent, rimGain: 1.2, glow: '#2c3350' }), 0, 0, 0.09));
    const au = new T.PlaneGeometry(0.062, 1.0); au.rotateX(Math.PI / 2); au.translate(0, 0, 0.58); g.add(mesh(au, glow));
    g.add(mesh(new T.CylinderGeometry(0.013, 0.015, 0.17, 8).rotateX(Math.PI / 2), toon({ color: arm[0] })), mesh(new T.OctahedronGeometry(0.03).scale(1.9, 0.6, 0.8), gold, 0, 0, 0.09), mesh(new T.SphereGeometry(0.02, 8, 6), gold, 0, 0, -0.09));
    for (const x of [-1, 1]) g.add(mesh(new T.ConeGeometry(0.014, 0.06, 6).rotateZ(-x * 1.9), gold, x * 0.065, 0, 0.1));
    const tas = tube([[0, 0, -0.1], [0, -0.05, -0.12], [0.01, -0.16, -0.12], [0, -0.27, -0.11]], 0.008, 12, 5); g.add(mesh(tas, toon({ color: accent })));
  } else if (cls === 'bow') {
    const wood = toon({ color: arm[0], rim: arm[1], rimGain: 0.7, glow: arm[2] });
    const limb = (s: number) => tube([[0, 0, 0.06 * s], [0.0, 0.05, 0.25 * s], [0, 0.03, 0.45 * s], [0, -0.08, 0.62 * s], [0, -0.07, 0.72 * s], [0, 0.0, 0.78 * s]], 0.015, 26, 6);
    g.add(mesh(limb(1), wood), mesh(limb(-1), wood), mesh(new T.CylinderGeometry(0.02, 0.02, 0.16, 8).rotateX(Math.PI / 2), gold));
    for (const s of [1, -1]) { g.add(mesh(new T.OctahedronGeometry(0.028).scale(0.8, 1, 1.8), gold, 0, 0.045, 0.3 * s)); const wing = new T.ConeGeometry(0.03, 0.2, 4).scale(0.3, 1, 1).rotateX(s * 1.1); g.add(mesh(wing, gold, 0, 0.1, 0.36 * s)); }
    g.add(mesh(tube([[0, -0.07, 0.72], [0, -0.09, 0], [0, -0.07, -0.72]], 0.0035, 8, 4), new T.MeshBasicMaterial({ color: accent })));
    for (const o of g.children) o.rotation.z = Math.PI; // ท้องคันธนูหันออกจากมือ
    const w = new T.Group(); w.add(...g.children); w.rotation.z = Math.PI / 2; g.add(w);
  } else if (cls === 'spear') { // ทวน: จับราวกลางด้าม ใบทวนมีปีกจันทร์เสี้ยวสองข้างกับพู่ไหม
    const s = new T.Shape(); s.moveTo(-0.014, 0); s.quadraticCurveTo(-0.062, 0.09, -0.04, 0.17); s.lineTo(0, 0.42); s.lineTo(0.04, 0.17); s.quadraticCurveTo(0.062, 0.09, 0.014, 0); s.closePath();
    const steel = toon({ color: kit?.blade ?? arm[1], rim: accent, rimGain: 1.2, glow: '#33304a' }), wood = toon({ color: arm[0], rim: arm[2], rimGain: 0.6, glow: '#160810' });
    const bl = new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.004).rotateX(Math.PI / 2); g.add(mesh(bl, steel, 0, 0, 0.86));
    for (const d of [1, -1]) { const m = new T.Shape(); m.moveTo(0, 0); m.quadraticCurveTo(d * 0.1, 0.0, d * 0.125, 0.13); m.quadraticCurveTo(d * 0.07, 0.055, 0, 0.05); m.closePath(); g.add(mesh(new T.ExtrudeGeometry(m, { depth: 0.008, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -0.004).rotateX(Math.PI / 2), gold, d * 0.012, 0, 0.82)); }
    g.add(mesh(new T.CylinderGeometry(0.0135, 0.0155, 1.72, 8).rotateX(Math.PI / 2), wood, 0, 0, -0.04), mesh(new T.ConeGeometry(0.02, 0.08, 6).rotateX(-Math.PI / 2), gold, 0, 0, -0.93));
    for (const [z, r] of [[0.84, 0.026], [0.7, 0.021], [0.22, 0.02], [-0.3, 0.02], [-0.88, 0.022]]) g.add(mesh(new T.CylinderGeometry(r, r, 0.035, 10).rotateX(Math.PI / 2), gold, 0, 0, z));
    const au = new T.ShapeGeometry(new T.Shape([[0, -0.03], [0.075, 0.15], [0, 0.5], [-0.075, 0.15]].map(([x, y]) => new T.Vector2(x, y)))).rotateX(Math.PI / 2); g.add(mesh(au, glow, 0, 0, 0.86));
    const silk = toon({ color: accent, rim: '#ffffff', rimGain: 0.4 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); g.add(mesh(tube([[x * 0.016, y * 0.016, 0.8], [x * 0.055, y * 0.055, 0.76], [x * 0.06, y * 0.06, 0.66], [x * 0.036, y * 0.036, 0.56]], 0.0115, 7, 5), silk)); }
  } else if (cls === 'brush') { // พู่กันยักษ์: จับกลางด้าม ขนพู่กันชุ่มหมึกอยู่ทาง +z
    const wood = toon({ color: arm[0], rim: arm[2], rimGain: 0.7, glow: '#1a0c08' }), ink = toon({ color: kit?.blade ?? arm[1], rim: accent, rimGain: 1.1, glow: '#0a0d18' }), hair = toon({ color: arm[2], rim: '#ffffff', rimGain: 0.5 });
    const lathe = (p: [number, number][], n = 14) => new T.LatheGeometry(p.map(([r, z]) => new T.Vector2(r, z)), n).rotateX(Math.PI / 2);
    g.add(mesh(new T.CylinderGeometry(0.0165, 0.0195, 1.12, 10).rotateX(Math.PI / 2), wood, 0, 0, 0.02), mesh(lathe([[0.02, 0], [0.045, 0.035], [0.05, 0.09], [0.043, 0.13]]), gold, 0, 0, 0.55));
    g.add(mesh(lathe([[0.043, 0], [0.066, 0.06], [0.068, 0.12], [0.056, 0.17]]), hair, 0, 0, 0.67), mesh(lathe([[0.0565, 0], [0.047, 0.06], [0.026, 0.14], [0.008, 0.2], [0, 0.225]]), ink, 0, 0, 0.838));
    for (const [z, r] of [[0.5, 0.025], [0.2, 0.023], [-0.2, 0.023], [-0.5, 0.025]]) g.add(mesh(new T.CylinderGeometry(r, r, 0.03, 10).rotateX(Math.PI / 2), gold, 0, 0, z));
    g.add(mesh(new T.SphereGeometry(0.027, 10, 8), gold, 0, 0, -0.57), mesh(new T.TorusGeometry(0.022, 0.005, 5, 14).rotateY(Math.PI / 2), gold, 0, 0, -0.61));
    const silk = toon({ color: accent, rim: '#ffffff', rimGain: 0.4 }); for (const x of [-0.012, 0.012]) g.add(mesh(tube([[0, 0, -0.62], [x, 0, -0.7], [x * 2, -0.012, -0.8], [x * 1.4, -0.02, -0.9]], 0.008, 10, 5), silk)); g.add(mesh(new T.OctahedronGeometry(0.018), ink, 0, 0, -0.665));
    const halo = glow.clone(); halo.opacity = 0.5; g.add(mesh(new T.TorusGeometry(0.1, 0.006, 4, 28), halo, 0, 0, 0.9), mesh(new T.TorusGeometry(0.075, 0.004, 4, 24), halo, 0, 0, 0.99));
  } else if (cls === 'qin') { // พิณเจ็ดสาย: ยาวตามแกน x สายหันขึ้น หัวพิณอยู่ทาง +x
    const s = new T.Shape(); s.moveTo(-0.5, -0.062); s.quadraticCurveTo(-0.3, -0.085, -0.22, -0.07); s.quadraticCurveTo(-0.16, -0.06, -0.1, -0.078); s.lineTo(0.3, -0.092); s.quadraticCurveTo(0.35, -0.07, 0.4, -0.086); s.quadraticCurveTo(0.52, -0.09, 0.53, -0.05); s.lineTo(0.53, 0.05); s.quadraticCurveTo(0.52, 0.09, 0.4, 0.086); s.quadraticCurveTo(0.35, 0.07, 0.3, 0.092); s.lineTo(-0.1, 0.078); s.quadraticCurveTo(-0.16, 0.06, -0.22, 0.07); s.quadraticCurveTo(-0.3, 0.085, -0.5, 0.062); s.closePath();
    const body = new T.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 }); body.rotateX(-Math.PI / 2);
    g.add(mesh(body, toon({ color: arm[0], rim: arm[1], rimGain: 0.8, glow: '#120a06' })));
    const face = new T.ShapeGeometry(s, 6).rotateX(-Math.PI / 2).scale(0.93, 1, 0.8); g.add(mesh(face, toon({ color: arm[1], rimGain: 0.2 }), 0, 0.0445, 0));
    const line = new T.MeshBasicMaterial({ color: accent }), str = new T.BoxGeometry(0.94, 0.0022, 0.0022), dot = new T.CylinderGeometry(0.0055, 0.0055, 0.002, 8), pearl = toon({ color: arm[2], glow: arm[2] }); pearl.emissiveIntensity = 0.4;
    for (let i = 0; i < 7; i++) { g.add(mesh(str, line, 0.005, 0.058, (i - 3) * 0.0155), mesh(dot, pearl, 0.3 - i * 0.1, 0.046, 0.062)); }
    for (const [x, w] of [[0.44, 0.15], [-0.46, 0.115]] as const) g.add(mesh(new T.BoxGeometry(0.016, 0.018, w), gold, x, 0.05, 0));
    for (const z of [-0.04, 0.04]) g.add(mesh(new T.SphereGeometry(0.013, 8, 6), gold, 0.44, -0.018, z), mesh(tube([[0.44, -0.02, z], [0.47, -0.08, z], [0.47, -0.17, z * 1.2], [0.46, -0.25, z * 1.1]], 0.007, 10, 5), toon({ color: accent })));
  } else {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, arm[0]); gr.addColorStop(0.55, arm[1]); gr.addColorStop(1, arm[2]); x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
    x.strokeStyle = '#ffffffaa'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(40 + i * 60, 215 - (i % 2) * 34, 30, Math.PI, Math.PI * 2.1); x.stroke(); x.beginPath(); x.arc(40 + i * 60, 215 - (i % 2) * 34, 17, Math.PI, Math.PI * 2); x.stroke(); }
    x.fillStyle = '#f7a9c4'; for (const [a, b, r] of [[170, 95, 16], [330, 80, 20], [250, 130, 13]]) for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(a + Math.cos(i * 1.257) * r, b + Math.sin(i * 1.257) * r, r * 0.62, r * 0.4, i * 1.257, 0, 7); x.fill(); }
    x.fillStyle = '#e9c56b'; x.fillRect(0, 0, 512, 9);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const N = 28, A = 1.18, R0 = 0.14, R1 = 0.46, pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i <= N; i++) { const a = -A + (2 * A * i) / N, h = i % 2 ? 0.012 : -0.012; for (const [r, v] of [[R0, 0], [R1, 1]]) { pos.push(Math.sin(a) * r, h, Math.cos(a) * r); uv.push(i / N, v); } if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); f.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); f.setIndex(ix); f.computeVertexNormals();
    const w = new T.Group(); w.add(mesh(f, toon({ map: t, side: T.DoubleSide, glow: '#25324a', rimGain: 0.2 })));
    for (let i = 0; i <= 8; i++) { const a = -A + (2 * A * i) / 8, rib = new T.BoxGeometry(0.008, 0.008, 0.42).translate(0, 0, 0.21); const m = mesh(rib, gold); m.rotation.y = a; w.add(m); }
    const edge = mesh(new T.TorusGeometry(R1 + 0.012, 0.006, 4, 30, A * 2).rotateZ(Math.PI / 2 - A).rotateX(Math.PI / 2), glow); edge.material.opacity = 0.75; w.add(edge); w.scale.setScalar(0.82); w.position.z = 0.02; w.rotation.z = Math.PI / 2; g.add(w);
  }
  return g;
}
