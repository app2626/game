// แปลงโมเดลตัวอย่าง VRoid (CC0) เป็นตัวละครขนาดเล็กของเกม
// ใช้: node tools/build-heroes.mjs <โฟลเดอร์ที่มีไฟล์ .vrm>
import { NodeIO, Document } from '@gltf-transform/core';
import { EXTTextureWebP, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplifyPrimitive, reorder, quantize, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = process.argv[2], OUT = 'client/public/heroes';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTTextureWebP, EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
io.setLogger?.({ debug() {}, info() {}, warn() {}, error: console.error });

const HEROES = {
  // สายทวนตัดหูแมวกับแกละของต้นแบบออก เหลือผมหน้ากับผมท้ายทอย หางม้าต่อเองใน hero.ts
  // legs = ยืดขา, head = ย่อหัว ให้สัดส่วนเป็นผู้ใหญ่ · strand = เก็บปอยผมไหนไว้
  sword: { src: 'Victoria_Rubin', cloth: 'HairSample_Female', face: 'HairSample_Female', iris: [0.62, 0.5, 0.95], legs: 1.17, head: 0.9, strand: (b, n) => !/_03$/.test(n) && !(b.max[0] < -0.045 && b.min[1] > 1.425 && b.max[1] > 1.725) },
  bow: { src: 'HairSample_Male', male: true, iris: [0.35, 0.75, 0.6], legs: 1.1, head: 0.93, strand: () => true,
    top: (u, v) => !(v < 0.43 && u > 0.24 && u < 0.76) },
  qin: { src: 'Sakurada_Fumiriya', male: true, iris: [0.72, 0.78, 0.35], legs: 1.12, head: 0.92, strand: () => true, top: () => true },
  fan: { src: 'Vita', cloth: 'HairSample_Female', face: 'HairSample_Female', iris: [0.25, 0.7, 0.95], legs: 1.14, head: 0.9, strand: (b, n) => !/_03$/.test(n) },
  brush: { src: 'HairSample_Male', male: true, iris: [0.86, 0.66, 0.36], legs: 1.13, head: 0.92, strand: (b) => b.max[1] < 1.785 && b.max[1] > 1.665 && !(b.max[2] > 0.125 && b.min[0] > -0.03 && b.max[0] < 0.03), top: (u, v) => !(v < 0.43 && u > 0.24 && u < 0.76) },
  spear: { src: 'HairSample_Female', iris: [0.95, 0.5, 0.72], legs: 1.18, head: 0.9, strand: (b) => !(b.max[1] > 1.655) && !(Math.abs(b.min[0] + b.max[0]) > 0.17 && b.min[1] < 1.4) },
};
const EYE = ['FaceMouth', 'EyeWhite', 'EyeIris', 'EyeHighlight', 'FaceBrow', 'FaceEyeline', 'FaceEyelash'];

function raw(file) {
  const b = fs.readFileSync(`${SRC}/${file}.vrm`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  if (j.extensions.VRM.meta.licenseName !== 'CC0') throw new Error(`${file} ไม่ใช่ CC0`);
  const mats = Object.fromEntries(j.materials.map((m) => { const t = m.pbrMetallicRoughness?.baseColorTexture; const v = t && j.bufferViews[j.images[j.textures[t.index].source].bufferView]; return [m.name, v && bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)]; }));
  const names = j.meshes.map((m) => m.extras?.targetNames ?? m.primitives[0].extras?.targetNames ?? []);
  return { b, j, mats, names };
}
const find = (mats, re) => mats[Object.keys(mats).find((k) => re.test(k))];
const gray = async (buf, size, lo, hi) => { // เทาสว่าง เพื่อให้เกมลงสีเองได้
  const { data, info } = await sharp(buf).resize(size, size, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const L = []; for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) L.push(data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11);
  L.sort((a, b) => a - b); const a = L[Math.floor(L.length * 0.02)] ?? 0, z = L[Math.floor(L.length * 0.98)] ?? 255;
  for (let i = 0; i < data.length; i += 4) { const l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11, v = lo + Math.min(1, Math.max(0, (l - a) / Math.max(1, z - a))) * (hi - lo); data[i] = data[i + 1] = data[i + 2] = v; }
  return sharp(data, { raw: info }).png().toBuffer();
};
const tint = async (buf, size, [r, g, b]) => { // เปลี่ยนสีม่านตา คงแสงเงาเดิม
  const { data, info } = await sharp(buf).resize(size, size, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) { const l = Math.max(data[i], data[i + 1], data[i + 2]) / 255, w = Math.max(0, l - 0.75) * 2.4; for (const [k, c] of [r, g, b].entries()) data[i + k] = Math.min(255, 255 * (l * c * 1.25 * (1 - w) + w)); }
  return sharp(data, { raw: info }).png().toBuffer();
};

const ONLY = process.argv.slice(3); // ใส่ชื่อสายต่อท้ายได้ ถ้าต้องการสร้างแค่บางตัว
for (const [id, h] of Object.entries(HEROES)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  const R = raw(h.src), D = h.cloth ? raw(h.cloth) : null, FC = h.face ? raw(h.face) : null;
  const doc = await io.readBinary(new Uint8Array(R.b));
  const root = doc.getRoot();
  const J = Object.fromEntries(root.listNodes().map((n) => [n.getName(), n]));
  const wp = (n) => n.getWorldTranslation();
  const headY = wp(J.J_Bip_C_Head)[1], neckY = wp(J.J_Bip_C_Neck)[1], hipY = wp(J.J_Bip_L_UpperLeg)[1], footY = wp(J.J_Bip_L_Foot)[1], waistY = wp(J.J_Bip_C_Spine)[1] + 0.03, elbowX = Math.abs(wp(J.J_Bip_L_LowerArm)[0]), handX = Math.abs(wp(J.J_Bip_L_Hand)[0]);
  const lift = (hipY - footY) * (h.legs - 1);
  // ย้ายจุดจากโมเดลเดิมไปสัดส่วนใหม่ และหันหน้าไปทาง +z
  const legY = (y) => (y > hipY ? y + lift : y > footY ? footY + (y - footY) * h.legs : y);
  const remapPos = (x, y, z, isHead) => {
    if (isHead) { const k = 1 + (h.head - 1) * Math.min(1, Math.max(0, (y - neckY - 0.02) / (headY + 0.02 - neckY))); x *= k; z = (z - 0.0) * k; y = headY + (y - headY) * k; }
    return [-x, legY(y), -z];
  };
  const blink = [];
  root.listMeshes().forEach((m, mi) => { const k = R.names[mi].findIndex((n) => /EYE_Close$/.test(n)); blink[mi] = k; });
  // รวมชิ้นที่ใช้วัสดุกลุ่มเดียวกัน
  const group = (n) => (/HAIR/i.test(n) ? 'hair' : /Face_00_SKIN/.test(n) ? 'face' : /Body_00_SKIN/.test(n) ? 'body' : /Tops/.test(n) ? 'top' : /Bottoms/.test(n) ? 'bottom' : /Shoes/.test(n) ? 'shoes' : EYE.find((e) => n.includes(e)) ?? 'drop');
  const atlasPos = Object.fromEntries(EYE.map((e, i) => [e, [(i % 4) / 4, Math.floor(i / 4) / 2]]));
  const mats = {};
  const mat = (g) => (mats[g] ??= doc.createMaterial(g).setRoughnessFactor(1).setMetallicFactor(0));
  const buf = root.listBuffers()[0];
  const out = {};
  const fdoc = FC ? await io.readBinary(new Uint8Array(FC.b)) : null;
  const fr = fdoc?.getRoot(), fHead = fr && fr.listNodes().find((n) => n.getName() === 'J_Bip_C_Head').getWorldTranslation();
  const jobs = root.listMeshes().map((mesh, mi) => ({ mesh, node: root.listNodes().find((n) => n.getMesh() === mesh), bl: blink[mi], d: [0, 0, 0] }));
  if (fdoc) {
    const fi = fr.listMeshes().findIndex((m) => /Face/.test(m.getName())), me = fr.listMeshes()[fi], a = wp(J.J_Bip_C_Head);
    jobs[jobs.findIndex((q) => /Face/.test(q.mesh.getName()))] = { mesh: me, node: fr.listNodes().find((n) => n.getMesh() === me), bl: FC.names[fi].findIndex((n) => /EYE_Close$/.test(n)), d: a.map((v, i) => v - fHead[i]), own: root.listNodes().find((n) => /Face/.test(n.getMesh()?.getName() ?? '')) };
  }
  for (const { mesh, node, bl, d, own } of jobs) {
    const skin = (own ?? node).getSkin();
    for (const p of mesh.listPrimitives()) {
      let g = group(p.getMaterial().getName()); if (g === 'bottom') g = 'pants'; const src = g; if (EYE.includes(g)) g = 'eyes';
      if (g === 'drop') continue;
      const pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), uv = p.getAttribute('TEXCOORD_0').getArray(), jo = p.getAttribute('JOINTS_0').getArray(), we = p.getAttribute('WEIGHTS_0').getArray();
      const mt = bl >= 0 ? p.listTargets()[bl]?.getAttribute('POSITION')?.getArray() : null;
      const joints = skin.listJoints(), names = joints.map((j) => j.getName());
      const from = own ? node.getSkin().listJoints().map((j) => Math.max(0, names.indexOf(j.getName()))) : null;
      const isHead = g === 'hair' || g === 'eyes' || g === 'face';
      const parts = [];
      let ix = [...p.getIndices().getArray()];
      if (g === 'hair') {
        const b = { min: [9, 9, 9], max: [-9, -9, -9] };
        for (const i of ix) for (let k = 0; k < 3; k++) { b.min[k] = Math.min(b.min[k], pos[i * 3 + k]); b.max[k] = Math.max(b.max[k], pos[i * 3 + k]); }
        if (process.env.DBG === id) console.log(p.getMaterial().getName().slice(-2), ix.length / 3, b.min.map((v) => v.toFixed(2)).join(' '), '|', b.max.map((v) => v.toFixed(2)).join(' '));
        if (!h.strand(b, p.getMaterial().getName())) continue;
      }
      const tri = (keep) => { const r = []; for (let i = 0; i < ix.length; i += 3) { const t = ix.slice(i, i + 3), m = (a, w, c) => (a[t[0] * w + c] + a[t[1] * w + c] + a[t[2] * w + c]) / 3; if (keep(Math.abs(m(pos, 3, 0)), m(pos, 3, 1), m(uv, 2, 0), m(uv, 2, 1))) r.push(...t); } ix = r; };
      if (g === 'top') tri((x, y, u, v) => (h.male ? h.top(u, v) && y > waistY - 0.045 : y > waistY - 0.03 && x < elbowX + (handX - elbowX) * 0.55));
      if (g === 'body') { // ท่อนล่างเป็นกางเกงผ้าขาวเสมอ
        tri((x, y) => !(y < waistY + 0.02 && x < 0.3));
        const upper = ix; ix = [...p.getIndices().getArray()]; tri((x, y) => y < waistY + 0.02 && x < 0.3); if (!h.male) parts.push(['pants', ix]); ix = upper;
      }
      parts.unshift([g, ix]);
      for (const [g, ix] of parts) { const o = (out[g] ??= { pos: [], nor: [], uv: [], jo: [], we: [], mo: [], idx: [], skin }); const map = new Map(), puff = g === 'pants' ? 0.012 : 0;
      for (const i of ix) {
        let k = map.get(i);
        if (k === undefined) {
          k = o.pos.length / 3; map.set(i, k);
          const P0 = [0, 1, 2].map((c) => pos[i * 3 + c] + d[c] + nor[i * 3 + c] * puff), P = remapPos(...P0, isHead);
          o.pos.push(...P); o.nor.push(-nor[i * 3], nor[i * 3 + 1], -nor[i * 3 + 2]);
          let u = uv[i * 2], v = uv[i * 2 + 1];
          if (g === 'eyes') { const a = atlasPos[src], c = (t) => Math.min(0.995, Math.max(0.005, t)); u = a[0] + c(u) / 4; v = a[1] + c(v) / 2; }
          if (/HairBack/.test(p.getMaterial().getName())) u = 0.5; // แผ่นรองผมใช้เนื้อผมธรรมดา ไม่ให้เห็นหนังศีรษะ
          o.uv.push(u, v);
          for (let q = 0; q < 4; q++) { o.jo.push(from ? from[jo[i * 4 + q]] : jo[i * 4 + q]); o.we.push(we[i * 4 + q]); }
          o.mo.push(...(mt ? [-mt[i * 3] * h.head, mt[i * 3 + 1] * h.head, -mt[i * 3 + 2] * h.head] : [0, 0, 0]));
        }
        o.idx.push(k);
      } }
    }
    (own ?? node).setMesh(null);
  }
  const scene = root.listScenes()[0];
  // ย้ายกระดูกตามสัดส่วนใหม่ กระดูกทุกท่อนไม่มีการหมุนในท่าพัก จึงคำนวณใหม่จากตำแหน่งได้ตรงๆ
  const isUnder = (n, name) => { for (let a = n; a?.getName; a = a.getParentNode?.()) if (a.getName() === name) return true; return false; };
  const np = new Map(root.listNodes().map((n) => { if (n.getRotation().some((v, i) => Math.abs(v - (i === 3 ? 1 : 0)) > 1e-3)) throw new Error('กระดูกมีการหมุน: ' + n.getName()); return [n, remapPos(...wp(n), isUnder(n, 'J_Bip_C_Head'))]; }));
  for (const [n, w] of np) { const a = n.getParentNode?.(), b = a ? np.get(a) : [0, 0, 0]; n.setTranslation(w.map((v, i) => v - b[i])); }
  const seen = new Set();
  for (const o of Object.values(out)) if (!seen.has(o.skin)) { seen.add(o.skin); o.skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setBuffer(buf).setArray(new Float32Array(o.skin.listJoints().flatMap((j) => { const w = np.get(j); return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -w[0], -w[1], -w[2], 1]; })))); }
  for (const [g, o] of Object.entries(out)) {
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat(g)).setIndices(acc('SCALAR', new Uint32Array(o.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(o.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(o.nor))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(o.uv)))
      .setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(o.jo))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(o.we)));
    if (g === 'eyes' || g === 'face') prim.addTarget(doc.createPrimitiveTarget('blink').setAttribute('POSITION', acc('VEC3', new Float32Array(o.mo))));
    const n0 = o.idx.length / 3;
    if (g === 'hair') simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: Math.min(1, 7000 / n0), error: 0.004 });
    if (g === 'body') simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.002 });
    compactPrimitive(prim);
    scene.addChild(doc.createNode(g).setMesh(doc.createMesh(g).addPrimitive(prim)).setSkin(o.skin));
    out[g].tris = [n0, prim.getIndices().getCount() / 3];
  }
  // ภาพพื้นผิว
  const tex = async (g, png, size, q = 86) => mats[g].setBaseColorTexture(doc.createTexture(g).setMimeType('image/webp').setImage(new Uint8Array(await sharp(png).resize([size].flat()[0], [size].flat()[1] ?? size, { fit: 'fill' }).webp({ quality: q, alphaQuality: 90 }).toBuffer())));
  const eyes = await Promise.all(EYE.map(async (e, i) => {
    let b = find((FC ?? R).mats, new RegExp(e)); if (!b) return null;
    b = e === 'EyeIris' ? await tint(b, 256, h.iris) : await sharp(b).resize(256, 256, { fit: 'fill' }).ensureAlpha().png().toBuffer();
    return { input: b, left: (i % 4) * 256, top: Math.floor(i / 4) * 256 };
  }));
  await tex('eyes', await sharp({ create: { width: 1024, height: 512, channels: 4, background: '#0000' } }).composite(eyes.filter(Boolean)).png().toBuffer(), [1024, 512], 90);
  await tex('face', find((FC ?? R).mats, /Face_00_SKIN/), 1024);
  await tex('body', find(D?.mats ?? R.mats, /Body_00_SKIN/), 512);
  await tex('hair', await gray(find(R.mats, /Hair_00_HAIR(_01)?$/), 512, 150, 255), 512);
  await tex('top', await gray(find(D?.mats ?? R.mats, /Tops/), 1024, 130, 255), 1024);
  if (h.male) await tex('pants', await gray(find(R.mats, /Bottoms/), 512, 130, 255), 512);
  await tex('shoes', await gray(find(D?.mats ?? R.mats, /Shoes/), 256, 130, 255), 256);
  for (const m of root.listMaterials()) if (!Object.values(mats).includes(m)) m.dispose();
  for (const n of root.listNodes()) n.setExtras({});
  root.listMeshes().filter((m) => !m.listParents().some((p) => p.propertyType === 'Node')).forEach((m) => { m.listPrimitives().forEach((p) => p.dispose()); m.dispose(); });
  await doc.transform(prune({ keepLeaves: true }), dedup(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
  doc.createExtension(EXTTextureWebP).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'quantize' });
  fs.mkdirSync(OUT, { recursive: true });
  const bin = await io.writeBinary(doc); fs.writeFileSync(`${OUT}/${id}.glb`, bin);
  console.log(id, `${(bin.length / 1024).toFixed(0)} KB`, Object.entries(out).map(([g, o]) => `${g} ${o.tris.join('→')}`).join(', '));
}
