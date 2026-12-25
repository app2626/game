import * as T from 'three';

/** ลมของฉาก */
export const wind = { x: 0.6, z: 0.35, t: 0 };
export interface Capsule { a: T.Vector3; b: T.Vector3; r: number }
const G = -7.5;

/** เส้นอนุภาคหลายเส้น ใช้ร่วมกันทั้งชายกระโปรง ผม และผ้าแพร พิกัดโลก */
export class Chains {
  p: Float32Array; q: Float32Array; rest: Float32Array; len: Float32Array;
  constructor(public n: number, public m: number, restLocal: (i: number, j: number) => [number, number, number], public opt: { pull: (j: number, i: number) => number; drag: number; wind: number; gravity?: number; floor?: number }) {
    const N = n * m * 3; this.p = new Float32Array(N); this.q = new Float32Array(N); this.rest = new Float32Array(N); this.len = new Float32Array(n * m);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = (i * m + j) * 3, r = restLocal(i, j); this.rest.set(r, k);
      if (j) this.len[i * m + j] = Math.hypot(r[0] - this.rest[k - 3], r[1] - this.rest[k - 2], r[2] - this.rest[k - 1]);
    }
  }
  private tgt(M: T.Matrix4, k: number, o: Float32Array) {
    const e = M.elements, r = this.rest, x = r[k], y = r[k + 1], z = r[k + 2];
    o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  reset(M: T.Matrix4) { const o = new Float32Array(3); for (let k = 0; k < this.p.length; k += 3) { this.tgt(M, k, o); this.p.set(o, k); this.q.set(o, k); } }
  private o = new Float32Array(3);
  step(M: T.Matrix4, dt: number, caps: Capsule[], ring = false, /** ลำตัวสัตว์ที่นั่งคร่อมอยู่ */ under?: Capsule) {
    if (under) caps = [...caps, under];
    const { p, q, o, n, m, opt } = this, g = (opt.gravity ?? G) * dt * dt, dr = Math.exp(-opt.drag * dt), t = wind.t;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = (i * m + j) * 3;
      this.tgt(M, k, o);
      if (!j) { p[k] = q[k] = o[0]; p[k + 1] = q[k + 1] = o[1]; p[k + 2] = q[k + 2] = o[2]; continue; }
      const w = opt.wind * dt * dt * (0.6 + 0.6 * Math.sin(t * 1.7 + i * 0.9 + j * 0.5) + 0.3 * Math.sin(t * 4.1 + i * 2.1)) * (j / m);
      let x = p[k] + (p[k] - q[k]) * dr + wind.x * w, y = p[k + 1] + (p[k + 1] - q[k + 1]) * dr + g, z = p[k + 2] + (p[k + 2] - q[k + 2]) * dr + wind.z * w;
      const s = 1 - Math.exp(-opt.pull(j, i) * dt * 60);
      x += (o[0] - x) * s; y += (o[1] - y) * s; z += (o[2] - z) * s;
      q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2];
      for (const c of caps) {
        const ax = c.a.x, ay = c.a.y, az = c.a.z, bx = c.b.x - ax, by = c.b.y - ay, bz = c.b.z - az;
        const u = Math.min(1, Math.max(0, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz + 1e-9)));
        const dx = x - ax - bx * u, dy = y - ay - by * u, dz = z - az - bz * u, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < c.r * c.r) { const d = Math.sqrt(d2) + 1e-6, f = c.r / d - 1; x += dx * f; y += dy * f; z += dz * f; }
      }
      if (ring) { // ขายื่นออกมาแค่ไหน ผ้าต้องออกไปคลุมแค่นั้น
        const e = M.elements, rx = this.rest[(i * m + m - 1) * 3], rz = this.rest[(i * m + m - 1) * 3 + 2]; let nx = e[0] * rx + e[8] * rz, nz = e[2] * rx + e[10] * rz; const l = Math.sqrt(nx * nx + nz * nz) + 1e-6; nx /= l; nz /= l;
        for (const c of caps) for (let s = 0; s < 4; s++) {
          const u = s / 3, lx = c.a.x + (c.b.x - c.a.x) * u - x, ly = c.a.y + (c.b.y - c.a.y) * u - y, lz = c.a.z + (c.b.z - c.a.z) * u - z, al = lx * nx + lz * nz, need = al + c.r;
          if (need <= 0) continue; const qx = lx - al * nx, qz = lz - al * nz, lat = (qx * qx + ly * ly + qz * qz) / 0.045; if (lat < 1) { const w = need * (1 - lat * lat); x += nx * w; z += nz * w; }
        }
      }
      const a = k - 3, dx = x - p[a], dy = y - p[a + 1], dz = z - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, f = this.len[i * m + j] / d;
      p[k] = p[a] + dx * f; p[k + 1] = Math.max(p[a + 1] + dy * f, opt.floor ?? -99); p[k + 2] = p[a + 2] + dz * f;
    }
    if (ring) for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) { // ไม่ให้ชายผ้าฉีกห่างกัน
      const a = (i * m + j) * 3, b = (((i + 1) % n) * m + j) * 3;
      const rl = Math.hypot(this.rest[a] - this.rest[b], this.rest[a + 1] - this.rest[b + 1], this.rest[a + 2] - this.rest[b + 2]) * 1.15;
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
      if (d > rl) { const f = ((d - rl) / d) * 0.5; p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f; }
    }
  }
}

/** ตารางจุดสำหรับผืนผ้า คำนวณเส้นตั้งฉากเอง */
export class Grid {
  geo = new T.BufferGeometry(); pos: Float32Array; nor: Float32Array;
  constructor(public c: number, public r: number, public closed: boolean, uv?: (i: number, j: number) => [number, number]) {
    const n = c * r; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    const uvs = new Float32Array(n * 2), ix: number[] = [];
    for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) {
      const k = i * r + j; uvs.set(uv ? uv(i, j) : [i / (c - 1), j / (r - 1)], k * 2);
      if (i < c - 1 && j < r - 1) ix.push(k, k + 1, k + r, k + 1, k + r + 1, k + r);
    }
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    this.geo.setAttribute('normal', new T.BufferAttribute(this.nor, 3).setUsage(T.DynamicDrawUsage));
    this.geo.setAttribute('uv', new T.BufferAttribute(uvs, 2)); this.geo.setIndex(ix);
  }
  commit(flip = 1) {
    const { pos, nor, c, r } = this;
    for (let i = 0; i < c; i++) {
      const il = i ? i - 1 : this.closed ? c - 2 : 0, ir = i < c - 1 ? i + 1 : this.closed ? 1 : c - 1;
      for (let j = 0; j < r; j++) {
        const u = (i * r + Math.max(0, j - 1)) * 3, d = (i * r + Math.min(r - 1, j + 1)) * 3, a = (il * r + j) * 3, b = (ir * r + j) * 3, k = (i * r + j) * 3;
        const x1 = pos[b] - pos[a], y1 = pos[b + 1] - pos[a + 1], z1 = pos[b + 2] - pos[a + 2], x2 = pos[d] - pos[u], y2 = pos[d + 1] - pos[u + 1], z2 = pos[d + 2] - pos[u + 2];
        let x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; const l = (Math.sqrt(x * x + y * y + z * z) || 1) * flip;
        nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
}
