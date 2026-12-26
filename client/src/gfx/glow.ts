import * as T from 'three';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** แสงฟุ้งรอบของสว่าง: คัดลอกภาพที่วาดเสร็จแล้วมาย่อ เบลอ แล้วบวกกลับ ไม่ต้องเปลี่ยนวิธีวาดฉากเลย
 *  คิดที่ความละเอียดหนึ่งในสี่ลงไป เครื่องที่ตามไม่ทันปิดได้ทันทีผ่าน on */
export class Glow {
  on = true; private tex: T.FramebufferTexture | null = null; private rt: T.WebGLRenderTarget[] = []; private size = new T.Vector2(); private w = 0; private h = 0;
  private scene = new T.Scene(); private cam = new T.Camera(); private quad = new T.Mesh(new T.PlaneGeometry(2, 2)); private px = { value: new T.Vector2() }; private src: T.IUniform = { value: null }; private gain = { value: 0.85 };
  private mat = (f: string, extra: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: this.src, p: this.px, g: this.gain }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D m; uniform vec2 p; uniform float g; ${f}`, ...extra });
  // ของขาวล้วนอย่างหิมะหรือพื้นหินฟุ้งนิดเดียว ของสดและสว่างอย่างเอฟเฟกต์ฟุ้งเต็มที่ ไม่งั้นด่านสว่างจะขาวโพลน
  private pick = this.mat('void main(){ vec3 c = .25 * (texture2D(m, u + p * vec2(-1., -1.)).rgb + texture2D(m, u + p * vec2(1., -1.)).rgb + texture2D(m, u + p).rgb + texture2D(m, u + p * vec2(-1., 1.)).rgb); float a = max(c.r, max(c.g, c.b)), b = min(c.r, min(c.g, c.b)), s = (a - b) / max(a, .001); float k = smoothstep(.86, 1., a) * (.06 + 1.05 * s) + smoothstep(.97, 1., b) * .06; gl_FragColor = vec4(c * k, 1.); }');
  private down = this.mat('void main(){ vec3 c = texture2D(m, u).rgb * 4.; c += texture2D(m, u + p * vec2(-1., -1.)).rgb + texture2D(m, u + p * vec2(1., -1.)).rgb + texture2D(m, u + p).rgb + texture2D(m, u + p * vec2(-1., 1.)).rgb; gl_FragColor = vec4(c / 8., 1.); }');
  private up = this.mat('void main(){ vec3 c = texture2D(m, u + vec2(-2., 0.) * p).rgb + texture2D(m, u + vec2(2., 0.) * p).rgb + texture2D(m, u + vec2(0., 2.) * p).rgb + texture2D(m, u + vec2(0., -2.) * p).rgb + 2. * (texture2D(m, u + p).rgb + texture2D(m, u - p).rgb + texture2D(m, u + p * vec2(-1., 1.)).rgb + texture2D(m, u + p * vec2(1., -1.)).rgb); gl_FragColor = vec4(c / 12., 1.); }', { transparent: true, blending: T.AdditiveBlending });
  private out = this.mat('void main(){ gl_FragColor = vec4(min(texture2D(m, u).rgb * g, vec3(1.)), 1.); }', { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor });
  constructor(private r: T.WebGLRenderer) { this.quad.frustumCulled = false; this.scene.add(this.quad); }
  private fit() {
    this.r.getDrawingBufferSize(this.size); const w = this.size.x, h = this.size.y; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.tex?.dispose(); for (const t of this.rt) t.dispose();
    this.tex = new T.FramebufferTexture(w, h); this.tex.minFilter = this.tex.magFilter = T.LinearFilter; this.rt = [4, 8, 16, 32].map((k) => new T.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }));
  }
  private pass(m: T.ShaderMaterial, t: T.Texture, to: T.WebGLRenderTarget | null, w: number, h: number) { this.src.value = t; this.px.value.set(1 / w, 1 / h); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  /** เรียกต่อจากการวาดฉากลงจอ */
  apply() {
    if (!this.on) return; this.fit(); const { r, rt } = this, auto = r.autoClear, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, ir = r.info.autoReset; r.info.autoReset = false; r.copyFramebufferToTexture(this.tex!); r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    this.pass(this.pick, this.tex!, rt[0], this.w, this.h); for (let i = 1; i < rt.length; i++) this.pass(this.down, rt[i - 1].texture, rt[i], rt[i - 1].width, rt[i - 1].height);
    for (let i = rt.length - 1; i > 0; i--) this.pass(this.up, rt[i].texture, rt[i - 1], rt[i].width * 2, rt[i].height * 2);
    this.pass(this.out, rt[0].texture, null, this.w, this.h); r.autoClear = auto; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need; r.info.autoReset = ir;
  }
}
