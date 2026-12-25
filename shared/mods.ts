/** กติกาพิเศษประจำสัปดาห์: ใช้ได้ทุกด่านทุกระดับ หมุนเวียนจากวันที่ล้วนๆ ทั้งแก๊งจึงได้แบบเดียวกัน เพิ่มได้ต่อท้าย */
export interface Mod {
  name: string; text: string;
  /** ตัวคูณ: ดาเมจผู้เล่น ดาเมจศัตรู HP ศัตรู เวลารอทักษะ วิชารักษา */
  atk: number; hurt: number; foe: number; cd: number; heal: number;
  /** ฟ้าผ่าทุกกี่วินาที 0 = ไม่มี */ sky: number;
  /** ส่วนของดาเมจที่ได้คืนเป็นเลือด ถ้ามี เลือดจะไม่ฟื้นเอง */ leech: number;
}
export const PLAIN: Readonly<Mod> = { name: '', text: '', atk: 1, hurt: 1, foe: 1, cd: 1, heal: 1, sky: 0, leech: 0 };
export const MODS: Mod[] = [
  { ...PLAIN, name: 'เลือดเดือด', text: 'ทีมตีแรงขึ้น 50% แต่อสูรก็ตีแรงขึ้น 50% เหมือนกัน', atk: 1.5, hurt: 1.5 },
  { ...PLAIN, name: 'สายฟ้าสวรรค์', text: 'ฟ้าผ่าใส่ทุกคนเป็นระยะระหว่างสู้ เดินออกจากวงให้ทัน', sky: 7 },
  // วิชารักษาต้องลดด้วย ไม่งั้นคนรักษาร่ายถี่จนเปิด Auto ทิ้งไว้ก็ชนะ
  { ...PLAIN, name: 'เวทหลั่งไหล', text: 'ทักษะฟื้นเร็วขึ้นเท่าตัว แต่อสูรอึดและตีแรงขึ้น 40% วิชารักษาได้ผลครึ่งเดียว', cd: 0.5, foe: 1.4, hurt: 1.4, heal: 0.5 },
  { ...PLAIN, name: 'ดูดปราณ', text: 'ตีแล้วได้เลือดคืน แต่เลือดไม่ฟื้นเอง และวิชารักษาได้ผลครึ่งเดียว', heal: 0.5, leech: 0.08 },
];
/** ชนะโดยเปิดกติกาพิเศษ EXP และหยกคูณเท่านี้ */
export const MOD_BONUS = 1.5;
/** ฟ้าผ่า: เวลาเตือน ดาเมจ รัศมี */
export const SKY = { warn: 1.4, dmg: 90, r: 2.8 };

/** เลขกติกานับจาก 1 ส่วน 0 คือกติกาปกติ */
export const modOf = (n: number): Mod | null => MODS[n - 1] ?? null;
export const cleanMod = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && modOf(n) ? n : 0);
/** สัปดาห์ใหม่เริ่มวันจันทร์ 00:00 UTC คือ 07:00 น. ที่ไทย พร้อมภารกิจประจำวัน (วันที่ 0 ของ epoch เป็นวันพฤหัส) */
export const weekOf = (ms: number) => Math.floor((Math.floor(ms / 864e5) + 3) / 7);
export const modNow = (ms: number) => (weekOf(ms) % MODS.length) + 1;
