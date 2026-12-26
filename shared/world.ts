/** รูปร่างหุบเขาใบไม้แดง ใช้ทั้งเซิร์ฟเวอร์ (ตรวจตำแหน่ง) และหน้าเกม (สร้างฉาก) เดินไปทาง -z */
/** ทางควบหน้าหุบเขา ต่อเพิ่มจากปากทางเดิม ดู mount.ts */
export const LEAD = 56;
export const START_Z = 6 + LEAD;
export const pathX = (z: number) => 6 * Math.sin(z / 22);
export const pathHalf = (z: number) => 7 + 1.4 * Math.sin(z / 8 + 1);
export const ARENA = { x: pathX(-98), z: -98, r: 19 };
export const WAVES = [-24, -48, -68].map((z) => ({ x: pathX(z), z, gate: z - 11 }));
const END_Z = ARENA.z + 10;

export function clampWalk(x: number, z: number): [number, number] {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return [0, 0];
  const dx = x - ARENA.x, dz = z - ARENA.z, d = Math.hypot(dx, dz);
  if (d <= ARENA.r) return [x, z];
  const cz = Math.min(START_Z, Math.max(END_Z, z));
  const px = pathX(cz), h = pathHalf(cz);
  const cx = Math.min(px + h, Math.max(px - h, x));
  const k = ARENA.r / d, ax = ARENA.x + dx * k, az = ARENA.z + dz * k;
  return Math.hypot(cx - x, cz - z) <= Math.hypot(ax - x, az - z) ? [cx, cz] : [ax, az];
}
/** จุดเกิดของผู้เล่นคนที่ i */
const seat = (i: number): [number, number] => { const c = (i % 4) >> 1; return [(i % 2 ? 1 : -1) * (1 + c * 1.8), 2 + c * 1.2 + (i >> 2) * 2.2]; };
export const spawnPoint = (i: number): [number, number] => { const [x, z] = seat(i); return [pathX(z + LEAD) + x, z + LEAD]; };
/** จุดเกิดหน้าลานบอส สำหรับด่านที่ไม่มีระลอก */
export const bossDoor = (i: number): [number, number] => { const [x, z] = seat(i), at = ARENA.z + ARENA.r + z; return [pathX(at) + x, at]; };
