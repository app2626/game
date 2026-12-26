/** สร้างหน้าเกมสำหรับ claude.ai (ห้องปาร์ตี้ผ่านเครื่องหัวหน้าห้อง และโหมดฝึก) ลงโฟลเดอร์ dist-preview: node tools/preview.mjs */
import { rmSync, writeFileSync } from 'node:fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import { build } from 'vite';
process.env.VITE_PREVIEW = '1';
await build({ logLevel: 'warn', resolve: { alias: { 'three/addons/libs/meshopt_decoder.module.js': new URL('./no-wasm.js', import.meta.url).pathname } }, build: { outDir: '../dist-preview', emptyOutDir: true } });
// หน้าตัวอย่างห้ามใช้ WebAssembly จึงคลายไฟล์ตัวละครไว้ก่อน
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const c of ['sword', 'bow', 'fan', 'qin', 'spear', 'brush']) { const f = `dist-preview/heroes/${c}.glb`, d = await io.read(f); for (const e of d.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose(); writeFileSync(f.replace('.glb', '.js'), `export default "${Buffer.from(await io.writeBinary(d)).toString('base64')}";\n`); rmSync(f); }
