/** ร้านค้า: ชุดและสีเอฟเฟกต์ ซื้อด้วยหยกที่ได้จากการเล่นเท่านั้น และไม่เพิ่มพลัง */
import { CLASS_IDS, type ClassId } from './data';

export const OUTFIT_COST = [0, 600, 1500], COLOR_COST = 400;
export const OUTFITS: Record<ClassId, { name: string; hint: string }[]> = {
  sword: [{ name: 'จันทร์ขาว', hint: 'ผ้าขาวม่วงลายเมฆ' }, { name: 'เหมยแดง', hint: 'แดงชาดลายดอกเหมย แขนสั้นคล่องตัว' }, { name: 'ราตรีดารา', hint: 'ครามเข้มปักดาว มีรัศมีทองและแพรยาว' }],
  bow: [{ name: 'ไผ่หมึก', hint: 'เขียวหมึกขอบทอง' }, { name: 'หิมะเงิน', hint: 'ขาวเทาลายหิมะ คอเสื้อขนฟู' }, { name: 'ปีกอินทรี', hint: 'ดำแดงทอง เกราะไหล่และผ้าคลุมขนนก' }],
  fan: [{ name: 'ธารคราม', hint: 'ฟ้าทองแขนกว้าง' }, { name: 'บัวชมพู', hint: 'ชมพูอ่อนลายกลีบบัว มีแพรยาว' }, { name: 'ยูงหยก', hint: 'เขียวมรกตทอง หางขนนกยูง' }],
};
/** สีที่ 0 คือสีประจำสาย ไม่มีสีแดงและส้ม เพราะเป็นสีวงเตือนของศัตรู */
export const COLORS = [{ name: 'สีประจำสาย', css: '' }, { name: 'ทองอรุณ', css: '#ffc24a' }, { name: 'ชมพูท้อ', css: '#f06ae6' }, { name: 'เงินจันทร์', css: '#c4d2f2' }];

/** สิ่งที่ใส่อยู่ของทุกสายรวมเป็นเลขเดียว: ชุดสายละ 0–2 ต่อด้วยสี 0–3 */
export const WEAR_MAX = 107;
export const cleanWear = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= WEAR_MAX ? v : 0);
const place = (c: ClassId) => 3 ** CLASS_IDS.indexOf(c);
export const outfitOf = (wear: number, c: ClassId) => Math.floor(wear / place(c)) % 3;
export const colorOf = (wear: number) => Math.floor(wear / 27);
export const withOutfit = (wear: number, c: ClassId, o: number) => wear + (o - outfitOf(wear, c)) * place(c);
export const withColor = (wear: number, n: number) => (wear % 27) + n * 27;

// ของที่ซื้อแล้วเก็บเป็นบิต: ชุดสายละ 2 บิต แล้วสี 3 บิต
export const OWN_MAX = 511;
export type Item = { k: 'outfit'; cls: ClassId; n: number } | { k: 'color'; n: number };
const bit = (i: Item) => (i.n ? 1 << (i.k === 'color' ? 5 + i.n : CLASS_IDS.indexOf(i.cls) * 2 + i.n - 1) : 0);
export const costOf = (i: Item) => (i.k === 'color' ? (i.n ? COLOR_COST : 0) : OUTFIT_COST[i.n]);
export const owns = (own: number, i: Item) => (own & bit(i)) === bit(i);
export const wearing = (wear: number, i: Item) => (i.k === 'color' ? colorOf(wear) : outfitOf(wear, i.cls)) === i.n;
export const putOn = (wear: number, i: Item) => (i.k === 'color' ? withColor(wear, i.n) : withOutfit(wear, i.cls, i.n));
/** ถอดทุกอย่างที่ยังไม่ได้ซื้อ */
export function honest(own: number, wear: number) {
  for (const cls of CLASS_IDS) if (!owns(own, { k: 'outfit', cls, n: outfitOf(wear, cls) })) wear = withOutfit(wear, cls, 0);
  return owns(own, { k: 'color', n: colorOf(wear) }) ? wear : withColor(wear, 0);
}

interface Wallet { jade: number; own: number; wear: number }
/** ซื้อแล้วใส่ให้เลย คืน null ถ้ามีแล้วหรือหยกไม่พอ */
export function buy<S extends Wallet>(s: S, i: Item): S | null {
  return owns(s.own, i) || s.jade < costOf(i) ? null : { ...s, jade: s.jade - costOf(i), own: s.own | bit(i), wear: putOn(s.wear, i) };
}
export const equip = <S extends Wallet>(s: S, i: Item): S | null => (owns(s.own, i) ? { ...s, wear: putOn(s.wear, i) } : null);
