import * as T from 'three';

const ramp = new T.DataTexture(new Uint8Array([120, 150, 215, 245, 255, 255].flatMap((v) => [v, v, v, 255])), 6, 1);
ramp.minFilter = ramp.magFilter = T.LinearFilter; ramp.needsUpdate = true;

export interface ToonOpts {
  color?: T.ColorRepresentation; map?: T.Texture | null; side?: T.Side; alphaTest?: number; transparent?: boolean; opacity?: number;
  rim?: T.ColorRepresentation; rimPower?: number; rimGain?: number; glow?: T.ColorRepresentation; vertexColors?: boolean;
  /** GLSL ปรับ diffuseColor.rgb โดยใช้ตำแหน่งท่าพัก p */
  paint?: string; /** GLSL เพิ่มแสงในตัวลงใน glow (vec3) */ lit?: string; flat?: boolean; uniforms?: Record<string, T.IUniform>; rest?: T.Matrix4; depthWrite?: boolean; name?: string;
}
/** วัสดุลงสีเป็นชั้นแบบอนิเมะ มีขอบแสง และระบายลายด้วยตำแหน่งบนตัวได้ */
export function toon(o: ToonOpts): T.MeshToonMaterial {
  const m = new T.MeshToonMaterial({
    color: o.color ?? '#fff', map: o.map ?? null, gradientMap: ramp, side: o.side ?? T.FrontSide, alphaTest: o.alphaTest ?? 0,
    transparent: o.transparent ?? false, opacity: o.opacity ?? 1, vertexColors: o.vertexColors ?? false, emissive: o.glow ?? '#000', depthWrite: o.depthWrite ?? true,
  });
  if (o.flat) (m as unknown as { flatShading: boolean }).flatShading = true;
  const u: Record<string, T.IUniform> = {
    uRim: { value: new T.Color(o.rim ?? '#cfe0ff') }, uRimP: { value: o.rimPower ?? 3 }, uRimG: { value: o.rimGain ?? 0.45 },
    uRest: { value: o.rest ?? new T.Matrix4() }, uFlash: { value: 0 }, uFlashC: { value: new T.Color('#fff') }, ...o.uniforms,
  };
  m.userData.u = u;
  const decl = Object.entries(o.uniforms ?? {}).map(([k, v]) => `uniform ${v.value instanceof T.Color || v.value instanceof T.Vector3 ? 'vec3' : v.value instanceof T.Vector4 ? 'vec4' : 'float'} ${k};`).join('\n');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform mat4 uRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = (uRest * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform vec3 uRim; uniform float uRimP, uRimG, uFlash; uniform vec3 uFlashC;\n${decl}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vRest; ${o.paint ?? ''} }`)
      .replace('#include <opaque_fragment>', `float rimV = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), uRimP);\noutgoingLight += uRim * rimV * uRimG; { vec3 p = vRest, glow = vec3(0.); ${o.lit ?? ''} outgoingLight += glow; } outgoingLight = mix(outgoingLight, uFlashC, uFlash);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toon' + (o.paint ?? '') + (o.lit ?? '') + decl;
  return m;
}
/** เส้นขอบสีเข้มรอบตัว: วาดซ้ำแบบพลิกด้าน */
export function outline(width: number, color: T.ColorRepresentation) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 normal2;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec3 n = normalize(normalMatrix * mat3(ON) * normal); float w = ${width.toFixed(4)} * clamp(-mvPosition.z * .22, .5, 2.2); mvPosition.xyz += n * w; gl_Position = projectionMatrix * mvPosition; }`)
      .replace('attribute vec3 normal2;', '')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nmat4 ON = mat4(1.);\n#ifdef USE_SKINNING\nmat4 sk = skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y) + skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w); ON = bindMatrixInverse * sk * bindMatrix;\n#endif');
  };
  m.customProgramCacheKey = () => 'ol' + width;
  return m;
}
export const setFlash = (m: T.Material, v: number, c?: T.ColorRepresentation) => { const u = m.userData.u; if (u) { u.uFlash.value = v; if (c) u.uFlashC.value.set(c); } };
