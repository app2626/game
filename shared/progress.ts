/** การเติบโตของผู้เล่น: เลเวล ทะลวงขั้น อาวุธ รางวัล และรหัสเซฟ เป็นกติกาล้วน ไม่รู้จักหน้าจอหรือเครือข่าย */
import { CLASSES, STAGES, TIERS, type ClassId } from './data';
import { cleanBag, cleanPower, honestGear, kitOf, oldBag, powerOf } from './gear';
import { MOD_BONUS, modOf } from './mods';
import { OWN_MAX, cleanWear, honest } from './shop';
import { cleanTitle, cleanTitles, hasTitle } from './title';

/** ส่วนที่มีผลในการต่อสู้ ส่งให้ห้องรู้ */
export interface Grow { lv: number; st: number; w: number; /** พลังของอุปกรณ์ที่ใส่ ดู powerOf ใน gear.ts */ gear?: string }
/** เซฟทั้งหมดของผู้เล่นหนึ่งคน */
export interface Save extends Grow { xp: number; core: number; jade: number; /** ของที่ซื้อแล้ว และสิ่งที่ใส่อยู่ ดู shop.ts */ own: number; wear: number; /** ฉายาที่มี (บิต) และที่ใส่อยู่ ดู title.ts */ tt: number; tw: number; /** อุปกรณ์ที่มี ดู gear.ts */ bag: string; /** ละอองดาว ใช้เปลี่ยนออปชัน */ dust: number }
export interface Reward { xp: number; jade: number; core: number }

export const MAX_LV = 100, MAX_W = 20, GATES = [5, 10, 15, 20, 30, 40, 50, 60, 75, 90], GATE_COST = [1, 3, 5, 15, 30, 40, 45, 50, 70, 90];
export const RANKS = ['ฝึกกาย', 'หลอมปราณ', 'สร้างแก่น', 'เซียนเมฆา', 'จอมเซียน', 'เทพเมฆา', 'ราชันเมฆา', 'มหาเทพ', 'จักรพรรดิเซียน', 'บรรพเซียน', 'อมตะเหนือกาล'];
export const NEW_SAVE: Readonly<Save> = { lv: 1, st: 0, w: 0, xp: 0, core: 0, jade: 0, own: 0, wear: 0, tt: 0, tw: 0, bag: '', dust: 0 };
const BIG = 9_999_999;

/** EXP ที่ต้องใช้จากเลเวล n ไป n+1 */
export const need = (lv: number) => Math.round(100 * lv ** 1.4);
/** เลเวลสูงสุดที่ขึ้นได้ก่อนทะลวงขั้นถัดไป */
export const capOf = (st: number) => GATES[st] ?? MAX_LV;
export const weaponCost = (w: number) => 80 * (w + 1);
/** ระดับความยากสูงสุดที่เลเวลนี้เปิดได้ นับจาก 1 */
export const tierMax = (lv: number) => TIERS.filter((t) => lv >= t.lv).length;

export const hpMul = (g: Grow) => (1 + 0.08 * (g.lv - 1)) * 1.2 ** g.st;
export const atkMul = (g: Grow) => hpMul(g) * (1 + 0.05 * g.w);
export function statsOf(cls: ClassId, g: Grow) {
  const k = kitOf(g.gear ?? ''), hp = Math.round(CLASSES[cls].hp * hpMul(g) * k.hp), atk = Math.round(CLASSES[cls].atk * atkMul(g) * k.atk);
  return { hp, atk, power: atk * 10 + hp };
}

/** ส่วนของเซฟที่มีผลในการต่อสู้ รวมพลังของอุปกรณ์ที่ใส่อยู่ */
export const growOf = (s: Save): Grow => ({ lv: s.lv, st: s.st, w: s.w, gear: powerOf(s.bag, s.wear) });

const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
/** รับค่าอะไรมาก็ได้ค่าที่เป็นไปได้จริงในเกม */
export function cleanGrow(raw: unknown): Grow {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, lv = int(g.lv, 1, MAX_LV);
  return { lv, st: int(g.st, GATES.filter((x) => lv > x).length, GATES.filter((x) => lv >= x).length), w: int(g.w, 0, MAX_W), gear: cleanPower(g.gear) };
}
export function cleanSave(raw: unknown): Save {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, own = int(s.own, 0, OWN_MAX), tt = cleanTitles(s.tt), tw = cleanTitle(s.tw), bag = 'bag' in s ? cleanBag(s.bag) : oldBag(s.gb), { lv, st, w } = cleanGrow(s);
  return settle({ lv, st, w, xp: int(s.xp, 0, BIG), core: int(s.core, 0, BIG), jade: int(s.jade, 0, BIG), own, wear: honestGear(bag, honest(own, cleanWear(s.wear))), bag, dust: int(s.dust, 0, BIG), tt, tw: hasTitle(tt, tw) ? tw : 0 });
}
function settle(s: Save): Save {
  while (s.lv < capOf(s.st) && s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; }
  if (s.lv >= MAX_LV) s.xp = 0;
  return s;
}

/** แพ้ได้ EXP ครึ่งเดียว ไม่ได้หยกและแก่น */
export function rewardOf(win: boolean, tier: number, stage = 1, mod = 0): Reward {
  const t = TIERS[tier - 1] ?? TIERS[0], k = (STAGES[stage - 1]?.bonus ?? 1) * (modOf(mod) ? MOD_BONUS : 1);
  return win ? { xp: Math.round(t.xp * k), jade: Math.round(t.jade * k), core: t.core } : { xp: t.xp / 2, jade: 0, core: 0 };
}
export const gain = (s: Save, r: Reward) => cleanSave({ ...s, xp: s.xp + r.xp, jade: s.jade + r.jade, core: s.core + r.core });
/** ติดคอขวดอยู่ ต้องทะลวงขั้นก่อนถึงขึ้นเลเวลต่อได้ */
export const atGate = (s: Grow) => s.lv === GATES[s.st];
export function breakthrough(s: Save): Save | null {
  return atGate(s) && s.core >= GATE_COST[s.st] ? cleanSave({ ...s, core: s.core - GATE_COST[s.st], st: s.st + 1 }) : null;
}
export function upgradeWeapon(s: Save): Save | null {
  return s.w < MAX_W && s.jade >= weaponCost(s.w) ? { ...s, jade: s.jade - weaponCost(s.w), w: s.w + 1 } : null;
}
/** มีอะไรให้กดอัปเกรดได้ตอนนี้ไหม */
export const canGrow = (s: Save) => !!(breakthrough(s) || upgradeWeapon(s));

// ---------- รหัสเซฟ: จดไว้ย้ายเครื่องได้ ----------
const sum = (t: string) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36).slice(-4).padStart(4, '0').toUpperCase(); };
export function encodeSave(s: Save) { const t = ['MK6', ...[s.lv, s.st, s.w, s.xp, s.core, s.jade, s.own, s.wear, s.tt, s.tw, s.dust].map((n) => n.toString(36).toUpperCase()), s.bag || '0'].join('-'); return `${t}-${sum(t)}`; }
export function decodeSave(raw: string): Save | null {
  const p = raw.toUpperCase().replace(/\s+/g, '').split('-'), n = p.length - 1;
  // MK1 คือรหัสรุ่นก่อนมีร้านค้า MK2 ก่อนมีฉายา MK3 ก่อนมีอุปกรณ์ MK4 ดาวสูงสุด 4 MK5 มีสามช่องไม่มีออปชัน ยังใช้ได้ทั้งหมด
  if (n !== ({ MK1: 7, MK2: 9, MK3: 11, MK4: 12, MK5: 12, MK6: 13 } as Record<string, number>)[p[0]] || p.slice(1, n).some((x, i) => !(i === 11 ? /^[0-9A-Z]{1,216}$/ : /^[0-9A-Z]{1,10}$/).test(x)) || sum(p.slice(0, n).join('-')) !== p[n]) return null;
  const [lv, st, w, xp, core, jade, own, wear, tt, tw, last] = p.slice(1, n).map((x) => parseInt(x, 36));
  return cleanSave({ lv, st, w, xp, core, jade, own, wear, tt, tw, ...(p[0] === 'MK6' ? { dust: last, bag: p[12] } : p[0] === 'MK5' ? { bag: last } : { gb: last }) } as Record<string, unknown>);
}
