/** ดวงปราณบนทางควบ: ลูกแก้วกับรัศมี วาดรวมสองครั้งทั้งสิบสองดวง */
import * as T from 'three';
import { ORBS } from '../../../shared/mount';
import { softDot } from './env';

export class Orbs {
  group = new T.Group(); private left = 0; private t = 0; private d = new T.Object3D();
  private core: T.InstancedMesh<T.IcosahedronGeometry, T.MeshBasicMaterial>;
  private halo: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  constructor(private spots: readonly { x: number; z: number }[] = ORBS) {
    this.core = new T.InstancedMesh(new T.IcosahedronGeometry(0.2, 2), new T.MeshBasicMaterial({ color: '#eafff6' }), spots.length);
    this.halo = new T.InstancedMesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ map: softDot(), color: '#43e6b4', transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, fog: false }), spots.length);
    this.core.frustumCulled = this.halo.frustumCulled = false; this.group.add(this.core, this.halo); this.group.visible = false; }
  /** รับดวงที่ยังเหลือ คืนดวงที่เพิ่งถูกเก็บ */
  set(left: number) { const gone = this.spots.filter((_, i) => this.left & (1 << i) && !(left & (1 << i))); this.left = left; this.group.visible = left > 0; return gone; }
  update(dt: number, cam: T.Camera) {
    if (!this.left) return; this.t += dt; const { d } = this;
    this.spots.forEach((o, i) => { const on = this.left & (1 << i) ? 1 : 0, y = 1.25 + Math.sin(this.t * 2.6 + i * 0.7) * 0.12; d.position.set(o.x, y, o.z); d.quaternion.identity(); d.scale.setScalar(on * (1 + 0.08 * Math.sin(this.t * 5 + i))); d.updateMatrix(); this.core.setMatrixAt(i, d.matrix); d.quaternion.copy(cam.quaternion); d.updateMatrix(); this.halo.setMatrixAt(i, d.matrix); });
    this.core.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.group.removeFromParent(); for (const m of [this.core, this.halo]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}
