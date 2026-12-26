/** ร้านค้า: ชุดและสีเอฟเฟกต์ ซื้อด้วยหยกที่ได้จากการเล่นเท่านั้น และไม่เพิ่มพลัง */
import { CLASS_IDS, type ClassId } from './data';
import { EXTRA, EXTRA_SIZE } from './gear';
import { MOUNTS } from './mount';

export const OUTFIT_COST = [0, 600, 1500], COLOR_COST = 400;
export const OUTFITS: Record<ClassId, { name: string; hint: string }[]> = {
  sword: [{ name: 'จันทร์ขาว', hint: 'ผ้าขาวม่วงลายเมฆ' }, { name: 'เหมยแดง', hint: 'แดงชาดลายดอกเหมย แขนสั้นคล่องตัว' }, { name: 'ราตรีดารา', hint: 'ครามเข้มปักดาว มีรัศมีทองและแพรยาว' }],
  bow: [{ name: 'ไผ่หมึก', hint: 'เขียวหมึกขอบทอง' }, { name: 'หิมะเงิน', hint: 'ขาวเทาลายหิมะ คอเสื้อขนฟู' }, { name: 'ปีกอินทรี', hint: 'ดำแดงทอง เกราะไหล่และผ้าคลุมขนนก' }],
  fan: [{ name: 'ธารคราม', hint: 'ฟ้าทองแขนกว้าง' }, { name: 'บัวชมพู', hint: 'ชมพูอ่อนลายกลีบบัว มีแพรยาว' }, { name: 'ยูงหยก', hint: 'เขียวมรกตทอง หางขนนกยูง' }],
  qin: [{ name: 'หมึกหลิว', hint: 'ขาวไล่หมึกลายไผ่ สง่าเรียบ' }, { name: 'เมเปิลทอง', hint: 'ทองอำพันลายใบเมเปิล มีแพรยาว' }, { name: 'จักรพรรดิม่วง', hint: 'ม่วงเข้มปักคลื่นทอง เกราะไหล่และรัศมี' }],
  spear: [{ name: 'โบตั๋นเหล็ก', hint: 'เงินไล่ชมพูลายโบตั๋น เกราะไหล่ทะมัดทะแมง' }, { name: 'ทรายเทอร์ควอยซ์', hint: 'ครีมกับเขียวน้ำทะเล แขนสั้น มีแพรยาว' }, { name: 'หงส์ราตรี', hint: 'ดำทองประกายชมพู ผ้าคลุมขนนกและรัศมี' }],
  brush: [{ name: 'หมึกภูผา', hint: 'ขาวกระดาษไล่หมึก ลายภูเขา' }, { name: 'หยกสนธยา', hint: 'ฟ้าเทาอมหยก ลายเมฆ มีแพรยาว' }, { name: 'พญามังกรทอง', hint: 'น้ำเงินหมึกปักมังกรทอง เกราะไหล่และรัศมี' }],
};
/** สีที่ 0 คือสีประจำสาย ไม่มีสีแดงและส้ม เพราะเป็นสีวงเตือนของศัตรู */
export const COLORS = [{ name: 'สีประจำสาย', css: '' }, { name: 'ทองอรุณ', css: '#ffc24a' }, { name: 'ชมพูท้อ', css: '#f06ae6' }, { name: 'เงินจันทร์', css: '#c4d2f2' }];

/** สิ่งที่ใส่อยู่ของทุกสายรวมเป็นเลขเดียว: ชุดสามสายแรกสายละ 0–2 สี 0–3 แล้วชุดสายพิณ 0–2
 *  ต่อด้วยอุปกรณ์สามช่องช่องละ 0–4 และบิตซ่อนอุปกรณ์ ดู gear.ts แล้วสัตว์ขี่ 0–3 ดู mount.ts
 *  ของที่มาทีหลังต้องต่อท้ายเสมอ เซฟเก่าจะได้อ่านได้เหมือนเดิม */
const RIDES = 324 * 125 * 2;
/** ท้ายสุดคือบิตชิ้นหกดาวสามช่อง แล้วบิตของชุดที่ 5 ขึ้นไปอีกสามช่อง ดู LIT กับ MORE ใน gear.ts */
const SPEAR = RIDES * MOUNTS.length * 64;
/** แล้วชุดสายทวน 0–2 แล้วชุดสายพู่กัน 0–2 */
const BRUSH = SPEAR * 3;
/** ปิดท้ายด้วยอุปกรณ์ช่องที่ 4–8 เริ่มที่ EXTRA ใน gear.ts */
export const WEAR_MAX = EXTRA * EXTRA_SIZE - 1;
export const cleanWear = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= WEAR_MAX ? v : 0);
const PLACE: Record<ClassId, number> = { sword: 1, bow: 3, fan: 9, qin: 108, spear: SPEAR, brush: BRUSH }, place = (c: ClassId) => PLACE[c];
export const outfitOf = (wear: number, c: ClassId) => Math.floor(wear / place(c)) % 3;
export const colorOf = (wear: number) => Math.floor(wear / 27) % 4;
export const withOutfit = (wear: number, c: ClassId, o: number) => wear + (o - outfitOf(wear, c)) * place(c);
export const mountOf = (wear: number) => Math.floor(wear / RIDES) % MOUNTS.length;
export const withMount = (wear: number, n: number) => wear + (n - mountOf(wear)) * RIDES;
export const withColor = (wear: number, n: number) => wear + (n - colorOf(wear)) * 27;

// ของที่ซื้อแล้วเก็บเป็นบิต: ชุดสามสายแรกสายละ 2 บิต สี 3 บิต แล้วชุดสายพิณ 2 บิต แล้วสัตว์ขี่ 3 บิต แล้วชุดสายทวน 2 บิต แล้วชุดสายพู่กัน 2 บิต
export const OWN_MAX = 2 ** 18 - 1;
const SLOT: Record<ClassId, number> = { sword: 0, bow: 2, fan: 4, qin: 9, spear: 14, brush: 16 };
export type Item = { k: 'outfit'; cls: ClassId; n: number } | { k: 'color'; n: number } | { k: 'mount'; n: number };
const bit = (i: Item) => (i.n ? 1 << (i.k === 'mount' ? 10 + i.n : i.k === 'color' ? 5 + i.n : SLOT[i.cls] + i.n - 1) : 0);
export const costOf = (i: Item) => (i.k === 'mount' ? MOUNTS[i.n].cost : i.k === 'color' ? (i.n ? COLOR_COST : 0) : OUTFIT_COST[i.n]);
export const owns = (own: number, i: Item) => (own & bit(i)) === bit(i);
export const wearing = (wear: number, i: Item) => (i.k === 'mount' ? mountOf(wear) : i.k === 'color' ? colorOf(wear) : outfitOf(wear, i.cls)) === i.n;
export const putOn = (wear: number, i: Item) => (i.k === 'mount' ? withMount(wear, i.n) : i.k === 'color' ? withColor(wear, i.n) : withOutfit(wear, i.cls, i.n));
/** ถอดทุกอย่างที่ยังไม่ได้ซื้อ */
export function honest(own: number, wear: number) {
  for (const cls of CLASS_IDS) if (!owns(own, { k: 'outfit', cls, n: outfitOf(wear, cls) })) wear = withOutfit(wear, cls, 0);
  if (!owns(own, { k: 'mount', n: mountOf(wear) })) wear = withMount(wear, 0);
  return owns(own, { k: 'color', n: colorOf(wear) }) ? wear : withColor(wear, 0);
}

interface Wallet { jade: number; own: number; wear: number }
/** ซื้อแล้วใส่ให้เลย คืน null ถ้ามีแล้วหรือหยกไม่พอ */
export function buy<S extends Wallet>(s: S, i: Item): S | null {
  return owns(s.own, i) || s.jade < costOf(i) ? null : { ...s, jade: s.jade - costOf(i), own: s.own | bit(i), wear: putOn(s.wear, i) };
}
export const equip = <S extends Wallet>(s: S, i: Item): S | null => (owns(s.own, i) ? { ...s, wear: putOn(s.wear, i) } : null);
