/** ลานประลอง: เส้นขอบลาน และวงปลอดภัยที่หดเข้ามา นอกวงแดงจาง */
import * as T from 'three';
import { DUEL } from '../../../shared/duel';
import { ARENA } from '../../../shared/world';

const W = DUEL.r + 1.2;
export class Pit {
  mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; private zone: number = DUEL.r; private t = 0;
  constructor() {
    this.mesh = new T.Mesh(new T.PlaneGeometry(W * 2, W * 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { z: { value: DUEL.r }, t: { value: 0 }, hot: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; uniform float z, t, hot;
        void main(){ float r = length(p), a = atan(p.y, p.x); float edge = smoothstep(.16, .05, abs(r - ${DUEL.r.toFixed(1)})) * .75 + smoothstep(.05, .02, abs(r - ${(DUEL.r + 0.45).toFixed(2)})) * .5;
          float line = smoothstep(.22, .04, abs(r - z)) * hot, out_ = smoothstep(z, z + .35, r) * step(r, ${DUEL.r.toFixed(1)}) * hot; float stripe = .5 + .5 * sin(a * 40. + r * 5. - t * 2.);
          vec3 c = mix(vec3(1., .86, .55), vec3(1., .27, .2), max(line, out_)); float alpha = max(edge, max(line * .95, out_ * (.24 + .12 * stripe))); if (alpha < .01) discard; gl_FragColor = vec4(c, alpha);
          #include <colorspace_fragment>
        }` }));
    this.mesh.position.set(ARENA.x, 0.045, ARENA.z); this.mesh.renderOrder = 2;
  }
  /** วงปลอดภัยล่าสุดจากเซิร์ฟเวอร์ */
  set(zone: number) { if (zone > this.zone + 1) this.mesh.material.uniforms.z.value = zone; this.zone = zone; }
  update(dt: number) { const u = this.mesh.material.uniforms; this.t += dt; u.t.value = this.t; u.z.value += (this.zone - u.z.value) * Math.min(1, dt * 6); u.hot.value += (+(this.zone < DUEL.r - 0.05) - u.hot.value) * Math.min(1, dt * 4); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
