/** ภาพของร่างเซียน: ปีกแสงประจำสาย และวงเวทใต้เท้า */
import * as T from 'three';
import type { ClassId } from '../../../shared/data';

/** ขนปีกหนึ่งเส้น: จุดโคนบนแนวแขนปีก มุมชี้ (0 คือขึ้นตรง บวกคือกางออก) ความยาว ความกว้าง และชั้น */
type Plume = [t: number, ang: number, len: number, w: number, layer: number];
const range = (n: number, f: (k: number) => Plume): Plume[] => Array.from({ length: n }, (_, i) => f(n > 1 ? i / (n - 1) : 0));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** ปีกแต่ละสายคนละทรง: กระบี่เป็นใบดาบเรียว ธนูเป็นปีกนกซ้อนสามชั้น พัดเป็นกลีบบัว พิณเป็นสายแพรโค้ง ทวนเป็นปีกหงส์ปลายแหลมชี้ขึ้น พู่กันเป็นตวัดหมึกยาวสะบัดปลาย */
const WINGS: Record<ClassId, { plumes: Plume[]; /** ความโค้งของขน */ bend: number; /** ปลายแหลมแค่ไหน */ tip: number; /** ระยะลอยห่างจากแขนปีก */ gap: number }> = {
  sword: { plumes: [...range(8, (k) => [0.15 + 0.85 * k, mix(2.55, 0.62, k), mix(0.62, 1.35, k), 0.1, 0]), ...range(5, (k) => [0.1 + 0.7 * k, mix(2.3, 0.8, k), mix(0.36, 0.66, k), 0.055, 1])], bend: 0, tip: 5, gap: 0.09 },
  bow: { plumes: [...range(10, (k) => [0.1 + 0.9 * k, mix(2.8, 0.75, k), mix(0.6, 1.2, k), 0.115, 0]), ...range(9, (k) => [0.05 + 0.88 * k, mix(2.7, 0.85, k), mix(0.36, 0.72, k), 0.1, 1]), ...range(7, (k) => [0.02 + 0.85 * k, mix(2.5, 1, k), mix(0.2, 0.36, k), 0.085, 2])], bend: 0.35, tip: 1.6, gap: 0 },
  fan: { plumes: [...range(6, (k) => [0.1 + 0.55 * k, mix(2.75, 0.45, k), mix(0.7, 1.15, k), 0.24, 0]), ...range(5, (k) => [0.08 + 0.45 * k, mix(2.45, 0.65, k), mix(0.45, 0.72, k), 0.17, 1])], bend: 0.2, tip: 1, gap: 0 },
  qin: { plumes: [...range(7, (k) => [0.05 + 0.75 * k, mix(2.3, 0.7, k), mix(1.0, 1.4, k), 0.11, 0]), ...range(6, (k) => [0.05 + 0.6 * k, mix(2.1, 0.9, k), mix(0.6, 0.85, k), 0.085, 1])], bend: 1.1, tip: 2.2, gap: 0.02 },
  spear: { plumes: [...range(9, (k) => [0.12 + 0.88 * k, mix(2.2, 0.28, k), mix(0.55, 1.5, k), 0.12, 0]), ...range(7, (k) => [0.08 + 0.8 * k, mix(2.1, 0.45, k), mix(0.34, 0.8, k), 0.09, 1])], bend: -0.7, tip: 3, gap: 0.03 },
  brush: { plumes: [...range(6, (k) => [0.06 + 0.84 * k, mix(2.6, 0.5, k), mix(0.75, 1.45, k), 0.19, 0]), ...range(5, (k) => [0.1 + 0.66 * k, mix(2.35, 0.8, k), mix(0.42, 0.7, k), 0.07, 1])], bend: 0.75, tip: 4, gap: 0.05 },
};
const SEG = 7;
function wingGeo(cls: ClassId) {
  const { plumes, bend, tip, gap } = WINGS[cls], pos: number[] = [], uv: number[] = [], id: number[] = [], idx: number[] = [];
  plumes.forEach(([t, ang, len, w, layer], n) => {
    // แขนปีกโค้งขึ้นแล้วกางออก
    let x = 0.06 + 0.5 * t, y = 0.42 * Math.sin(t * 1.9), a = ang; const z = -0.03 - 0.1 * t + layer * 0.022 + n * 0.0015; x += Math.sin(a) * gap; y += Math.cos(a) * gap;
    const b0 = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const k = i / SEG, half = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88)), 0.7) * (1 - Math.pow(k, tip * 2) * 0.35) * (i === SEG ? 0 : 1), nx = Math.cos(a), ny = -Math.sin(a), back = z - 0.16 * k * k * len;
      pos.push(x - nx * half, y - ny * half, back, x + nx * half, y + ny * half, back); uv.push(0, k, 1, k); id.push(n / plumes.length, n / plumes.length);
      if (i < SEG) { const q = b0 + i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
      x += (Math.sin(a) * len) / SEG; y += (Math.cos(a) * len) / SEG; a += (bend * (k - 0.35)) / SEG * 2;
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('n', new T.Float32BufferAttribute(id, 1)); g.setIndex(idx); return g;
}
const geos = new Map<ClassId, T.BufferGeometry>(); let disc: T.BufferGeometry | null = null;
const geoOf = (c: ClassId) => { let g = geos.get(c); if (!g) geos.set(c, (g = wingGeo(c))); return g; };

// สีแบบคูณล่วงหน้า: ตัวขนทึบพอให้เห็นบนฉากสว่าง และขอบยังเรืองแสงบนฉากมืด
const wingMat = (c: T.Color, l: T.Color, vein: number) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, premultipliedAlpha: true, uniforms: { t: { value: 0 }, k: { value: 0 }, s: { value: vein }, c: { value: c }, l: { value: l } },
  vertexShader: 'attribute float n; uniform float t, k; varying vec2 u; varying float q; void main(){ u = uv; q = n; vec3 p = position; float o = clamp(k * 1.6 - n * .6, 0., 1.); p.xy = mix(p.xy * .25, p.xy, o); p.z += sin(t * 3.2 + n * 5. + p.x * 2.) * .035 * length(p.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
  fragmentShader: 'varying vec2 u; varying float q; uniform float t, k, s; uniform vec3 c, l; void main(){ float e = abs(u.x - .5) * 2.; float vein = smoothstep(.16, .0, e) * s; float rim = smoothstep(.55, .95, e); float run = smoothstep(.72, 1., sin(u.y * 7. - t * 4.5 + q * 9.)); float a = k * mix(1., .3, pow(u.y, 1.8)); vec3 col = mix(c, l, clamp(vein * .9 + run * .35 + (1. - u.y) * .25, 0., 1.)); gl_FragColor = vec4(col * a * (.8 + rim * .55 + vein * .5 + run * .3), a * .88); }',
});
const discMat = (c: T.Color, l: T.Color) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -5, uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: c }, l: { value: l } },
  vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform float t, k; uniform vec3 c, l;
  float ln(float d, float w){ return smoothstep(w, w * .25, abs(d)); }
  void main(){ float r = length(u); if (r > 1.) discard; float a = atan(u.x, u.y), A = a + t * .7, B = a - t * .45;
    float v = ln(r - .95, .025) + ln(r - .86, .014) + ln(r - .5, .02);
    float p = abs(fract(A * 8. / 6.28318) - .5) * 2.; v += ln(r - mix(.52, .84, pow(1. - p, 1.6)), .03);                      // กลีบบัวแปดกลีบ
    float s = fract(B * 24. / 6.28318); v += step(.25, s) * step(s, .75) * step(.88, r) * step(r, .925) * .9;                  // ขีดยันต์รอบวง
    float d = abs(fract(B * 4. / 6.28318) - .5) * 2.; v += ln(r - .46 * cos(.7854) / cos((d - .0) * .7854), .02) * step(r, .5); // สี่เหลี่ยมหมุนในวงใน
    float g = (1. - r) * .35 + smoothstep(.35, .0, r) * .25; float al = clamp(v, 0., 1.); gl_FragColor = vec4((mix(c, l, al * .55) * al + c * g) * k, (al * .75 + g * .8) * k); }`,
});

export class Form {
  /** วางที่กลางหลัง หันตามตัว ไม่บิดตามลำตัว สายธนูที่ยืนข้างตอนยิงจึงไม่บังปีก */ wings = new T.Group(); /** วางที่พื้นใต้เท้า */ circle: T.Mesh; private L: T.Mesh; private R: T.Mesh; private ms: T.ShaderMaterial[]; private k = 0; private t = 0;
  constructor(cls: ClassId, tint: [string, string]) {
    const c = new T.Color(tint[0]), l = new T.Color(tint[1]), m = wingMat(c, l, cls === 'fan' ? 0.35 : 1), d = discMat(c, l); this.ms = [m, d];
    this.R = new T.Mesh(geoOf(cls), m); this.L = new T.Mesh(geoOf(cls), m); this.L.scale.x = -1; for (const o of [this.L, this.R]) { o.frustumCulled = false; o.renderOrder = 4; } this.wings.add(this.L, this.R); this.wings.scale.setScalar(1.3);
    this.circle = new T.Mesh((disc ??= new T.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2)), d); this.circle.position.y = 0.045; this.circle.renderOrder = 2; this.show();
  }
  private show() { const on = this.k > 0.01; this.wings.visible = this.circle.visible = on; for (const m of this.ms) { m.uniforms.k.value = this.k; m.uniforms.t.value = this.t; } }
  /** คืนค่าความชัดของร่าง 0–1 */
  update(on: boolean, dt: number, fly = 0) {
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-(on ? 6 : 5) * dt)); if (!on && this.k < 0.01) this.k = 0; if (!this.k) { if (this.wings.visible) this.show(); return 0; } this.t += dt;
    const a = 0.32 + 0.13 * Math.sin(this.t * (3 + fly)) + fly * 0.05; this.R.rotation.y = a; this.L.rotation.y = -a; this.circle.scale.setScalar(0.4 + 0.6 * this.k); this.show(); return this.k;
  }
  /** วางตามตัวละครหลังตัวละครขยับแล้ว */
  follow(h: { back(o: T.Vector3): number; pos: T.Vector3 }) { if (!this.k) return; this.wings.rotation.y = h.back(this.wings.position); this.circle.position.set(h.pos.x, 0.045, h.pos.z); }
  dispose() { this.wings.removeFromParent(); this.circle.removeFromParent(); this.ms.forEach((m) => m.dispose()); }
}
