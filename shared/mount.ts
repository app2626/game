/** สัตว์ขี่: ทุกตัวเร็วเท่ากัน ต่างกันแค่หน้าตา ใช้ควบจากหน้าด่านไปหาศัตรูระลอกแรก */
import { WAVES, pathX } from './world';

/** ลำดับห้ามสลับ เซฟเก็บเป็นตำแหน่ง ตัวแรกทุกคนมีตั้งแต่ต้น */
export const MOUNTS = [
  { name: 'หมาป่าเมฆา', hint: 'ขนเงินฟ้า เพื่อนร่วมทางตัวแรกของทุกคน', cost: 0 },
  { name: 'พยัคฆ์ขาว', hint: 'ขาวลายหมึก เล็บทอง', cost: 600 },
  { name: 'จิ้งจอกท้อ', hint: 'ชมพูกลีบท้อ หางฟูเป็นพัด', cost: 1000 },
  { name: 'กิเลนหยก', hint: 'เกล็ดหยก เขาทอง แผงคอเปลวไฟเขียว', cost: 1800 },
];
/** ความเร็วบนหลังสัตว์ */
export const RIDE = 10;
/** ควบได้ถึงตรงนี้ เลยไปคือเขตศัตรูระลอกแรก */
export const RIDE_END = WAVES[0].z + 13;
/** ศัตรูเข้ามาใกล้กว่านี้ต้องลงสู้ */
export const RIDE_FEAR = 14;
/** ใช้ทักษะหรือโดนตีแล้วต้องรอเท่านี้จึงขึ้นขี่ใหม่ */
export const REMOUNT = 1;
/** ทางควบทำให้ทุกรอบยาวขึ้นราวนี้ หักออกจากเวลาที่จดสถิติ สถิติเดิมจะได้ยังเทียบกันได้ */
export const HEAD_START = 5;

/** ดวงปราณเรียงเป็นทางโค้งให้ควบเก็บ คนหนึ่งเก็บได้ทั้งทีม */
export const ORB = { r: 1.8, qi: 5 };
const FIRST = 46, GAP = 4.6;
/** แนวที่ดวงปราณเรียงอยู่ */
export const trailX = (z: number) => pathX(z) + 3.2 * Math.sin(((FIRST - z) / GAP) * 0.9);
export const ORBS = Array.from({ length: 12 }, (_, i) => { const z = FIRST - i * GAP; return { x: trailX(z), z }; });
/** ทุกดวงยังอยู่ */
export const ALL_ORBS = 2 ** ORBS.length - 1;
