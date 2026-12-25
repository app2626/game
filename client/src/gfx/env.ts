import * as T from 'three';

export type Quality = 0 | 1 | 2;
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number) { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h2(a, b) * (1 - s) + h2(a + 1, b) * s) * (1 - t) + (h2(a, b + 1) * (1 - s) + h2(a + 1, b + 1) * s) * t; }
export const fbm = (x: number, y: number) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const GLSL_N3 = `float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
const GLSL_NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float ns(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 a = vec2(mod(i.x, per), i.y), b = vec2(mod(i.x + 1., per), i.y); return mix(mix(h21(a), h21(b), f.x), mix(h21(a + vec2(0,1)), h21(b + vec2(0,1)), f.x), f.y); }
float fb(vec2 p, float per){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ns(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }`;

export interface SkyOpts { top: string; mid: string; low: string; sun: T.Vector3; sunColor: string; cloud: string; mountFar: string; mountNear: string; sea: string; stars: number; moon: number; peaks: number }
/** ท้องฟ้า เมฆ และเทือกเขาซ้อนชั้น วาดครั้งเดียวลงภาพแล้วใช้ซ้ำ */
export function bakeSky(r: T.WebGLRenderer, o: SkyOpts, q: Quality) {
  const rt = new T.WebGLRenderTarget(q ? 2048 : 1024, q ? 1024 : 512, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter }); rt.texture.wrapS = T.RepeatWrapping;
  const c = (h: string) => { const k = new T.Color(h).convertLinearToSRGB(); return new T.Vector3(k.r, k.g, k.b); };
  const m = new T.ShaderMaterial({
    depthTest: false, uniforms: { top: { value: c(o.top) }, mid: { value: c(o.mid) }, low: { value: c(o.low) }, sun: { value: o.sun.clone().normalize() }, sunC: { value: c(o.sunColor) }, cl: { value: c(o.cloud) }, mf: { value: c(o.mountFar) }, mn: { value: c(o.mountNear) }, sea: { value: c(o.sea) }, k: { value: new T.Vector3(o.stars, o.moon, o.peaks) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 top, mid, low, sun, sunC, cl, mf, mn, sea, k; ${GLSL_NOISE}
    void main(){
      float az = vUv.x * 6.28318, el = (vUv.y - .5) * 3.14159; vec3 d = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el)); float e = d.y;
      vec3 c = mix(low, mid, smoothstep(0., .22, e)); c = mix(c, top, smoothstep(.15, .75, e));
      float s = max(0., dot(d, sun)); c += sunC * (pow(s, 6.) * .22 + pow(s, 60.) * .3);
      if (k.x > 0.) { vec2 g = vec2(az * 60. * max(.25, cos(el)), el * 60.); vec2 id = floor(g); float r = h21(id + 3.1); vec2 off = vec2(h21(id + 9.), h21(id + 17.)) * .7 + .15; float st = smoothstep(.13, 0., length(fract(g) - off)) * step(.72, r); c += st * (.35 + .65 * h21(id + 5.)) * k.x * smoothstep(.02, .3, e) * mix(vec3(.75,.85,1.), vec3(1.,.93,.85), h21(id));
        float mw = fb(vec2(vUv.x * 12. + el * 2.4, el * 5.), 12.); c += vec3(.16,.2,.34) * smoothstep(.45, .8, mw) * k.x * smoothstep(.1, .5, e); }
      float mr = .0018 * k.y * k.y, moon = smoothstep(1. - mr, 1. - mr * .8, dot(d, sun)) * step(.01, k.y); c = mix(c, vec3(1., .98, .93) * (.9 + .1 * fb(vUv * 90., 90.)), moon);
      float cv = fb(vec2(vUv.x * 10., e * 9. + 2.), 10.); float cw = smoothstep(.5, .78, cv) * smoothstep(.0, .12, e) * smoothstep(.75, .2, e); c = mix(c, cl, cw * .75);
      for (int i = 0; i < 5; i++) { float f = float(i) / 4., per = 6. + float(i) * 5.; float n = fb(vec2(vUv.x * per, float(i) * 7.3), per); float n2 = ns(vec2(vUv.x * per * 4., float(i) * 3.7), per * 4.);
        float h = (.05 + .5 * pow(n, 2.2) * (1.15 - f * .72) + .02 * n2) * k.z - f * .035; float a = smoothstep(-.0025, .0025, h - e);
        vec3 mc = mix(mf, mn, f); float mist = smoothstep(h, -.06, e); mc = mix(mc * (.93 + .14 * n2), low, clamp(mist * (1. - f * .35), 0., .92)); c = mix(c, mc, a * smoothstep(-.12, -.02, e)); }
      if (e < .02) { float per = 24.; vec2 p = vec2(vUv.x * per, 1.6 / (.09 - e)); float w = fb(p, per); vec3 sc = mix(sea, low, .25 + .75 * smoothstep(.3, .72, w)); c = mix(c, sc, smoothstep(.02, -.07, e)); }
      gl_FragColor = vec4(c, 1.); }`,
  });
  const s = new T.Scene(), qd = new T.Mesh(new T.PlaneGeometry(2, 2), m); qd.frustumCulled = false; s.add(qd); const cam = new T.Camera(), prev = r.getRenderTarget(); r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(prev); m.dispose();
  const dome = new T.Mesh(new T.SphereGeometry(180, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: rt.texture } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }', fragmentShader: 'varying vec3 d; uniform sampler2D m; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.x, n.z) / 6.28318, asin(n.y) / 3.14159 + .5); vec2 g = vec2(fract(u.x), u.y); gl_FragColor = vec4(textureLod(m, g, 0.).rgb, 1.); }' }));
  dome.material.addEventListener('dispose', () => rt.dispose()); dome.renderOrder = -10; dome.frustumCulled = false; return dome;
}

/** ให้ฟ้าผืนแรกค่อยๆ เปลี่ยนเป็นผืนที่สองได้ คืนตัวปรับ 0–1 ต้องเรียกก่อนวาดครั้งแรก */
export function blendSky(a: T.Mesh, b: T.Mesh) {
  const m = a.material as T.ShaderMaterial, o = b.material as T.ShaderMaterial, k = { value: 0 }; m.uniforms.m2 = o.uniforms.m; m.uniforms.k = k;
  m.fragmentShader = m.fragmentShader.replace('uniform sampler2D m;', 'uniform sampler2D m, m2; uniform float k;').replace('textureLod(m, g, 0.).rgb', 'mix(textureLod(m, g, 0.).rgb, textureLod(m2, g, 0.).rgb, k)');
  b.geometry.dispose(); m.addEventListener('dispose', () => o.dispose()); return k;
}

/** รวมเรขาคณิตหลายชิ้นเป็นชิ้นเดียว พร้อมสีประจำชิ้น */
export function merge(parts: { g: T.BufferGeometry; c?: T.ColorRepresentation; m?: T.Matrix4 }[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], k = new T.Color();
  for (const p of parts) {
    let g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); if (p.m) g = g.applyMatrix4(p.m); if (!g.attributes.normal) g.computeVertexNormals();
    k.set(p.c ?? '#fff'); const n = g.attributes.position.count; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v);
    for (let i = 0; i < n * 2; i++) uv.push(g.attributes.uv ? g.attributes.uv.array[i] : 0); for (let i = 0; i < n; i++) col.push(k.r, k.g, k.b);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
export const mat4 = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
export function rockGeo(seed: number, detail = 2) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = fbm(v.x * 1.4 + seed * 9 + 50, v.y * 1.4 + v.z * 1.7 + 50), st = Math.round((v.y + a) * 3.2) / 3.2 - v.y - a; v.multiplyScalar(0.68 + a * 0.62); v.y += st * 0.22; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
/** เงาวงกลมนุ่มใต้เท้า */
let blobT: T.Texture | null = null;
export function softDot() { if (blobT) return blobT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#ffffffa0'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (blobT = new T.CanvasTexture(c)); }
/** ก้อนเมฆนุ่มสำหรับหมอก */
let puffT: T.Texture | null = null;
export function puff() { if (puffT) return puffT; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!, r = rng(5); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()), px = 128 + Math.cos(a) * d * 78, py = 70 + Math.sin(a) * d * 26, s = 16 + r() * 26, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); } return (puffT = new T.CanvasTexture(c)); }

export interface Stage { group: T.Group; fog: T.Fog; sun: T.DirectionalLight; update(dt: number, cam: T.Camera, focus: T.Vector3): void; dispose(): void }
const NEAR = 70, FAR = 112, CUT = -20;
/** วาดเฉพาะช่วงทางที่มองเห็น: ของที่โปรยไว้แบ่งเป็นสองท่อนตามแนวทาง ท่อนหน้าด่านตัดส่วนที่ผ่านมาไกลแล้ว ท่อนหลังตัดส่วนที่ยังอยู่ในหมอก พื้นก็ตัดเช่นกัน
 *  เรียกหลังวางของครบ คืนฟังก์ชันที่รับตำแหน่งผู้เล่น */
export function horizon(group: T.Group) {
  const parts: { m: T.InstancedMesh; zs: number[]; head: boolean }[] = [], M = new T.Matrix4(), C = new T.Color(); let land: T.Mesh | undefined;
  for (const o of [...group.children]) {
    if (o.userData.rows) land = o as T.Mesh; const a = o as T.InstancedMesh; if (!a.isInstancedMesh || !a.frustumCulled || a.count < 8) continue;
    const all = Array.from({ length: a.count }, (_, i) => { a.getMatrixAt(i, M); return { i, z: M.elements[14] }; }), src = a.instanceMatrix.array.slice(), tint = a.instanceColor?.array.slice();
    const head = all.filter((x) => x.z > CUT).sort((p, q) => p.z - q.z), tail = all.filter((x) => x.z <= CUT).sort((p, q) => q.z - p.z);
    [head, tail].forEach((l, k) => {
      if (!l.length) return; const m = k && head.length ? new T.InstancedMesh(a.geometry, a.material, l.length) : a;
      if (m !== a) { m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; m.customDepthMaterial = a.customDepthMaterial; group.add(m); }
      l.forEach((x, j) => { m.setMatrixAt(j, M.fromArray(src, x.i * 16)); if (tint) m.setColorAt(j, C.fromArray(tint, x.i * 3)); }); m.count = l.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); parts.push({ m, zs: l.map((x) => x.z), head: !k });
    });
  }
  let at = NaN;
  return (z: number) => {
    if (Math.abs(z - at) < 2) return; at = z;
    for (const { m, zs, head } of parts) { let n = zs.length; if (head) while (n && zs[n - 1] > z + NEAR) n--; else while (n && zs[n - 1] < z - FAR) n--; m.count = n; m.visible = n > 0; }
    if (land) { const r = land.userData.rows as { z0: number; z1: number; n: number; each: number }, row = (w: number) => Math.min(r.n, Math.max(0, ((w - r.z0) / (r.z1 - r.z0)) * r.n)), a = Math.floor(row(z + NEAR)), b = Math.ceil(row(z - FAR)); land.geometry.setDrawRange(a * r.each, (b - a) * r.each); }
  };
}
export function disposeAll(g: T.Object3D) { g.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); const a = m.material as T.Material | T.Material[] | undefined; if (a) for (const k of Array.isArray(a) ? a : [a]) k.dispose(); if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose(); }); g.removeFromParent(); }
