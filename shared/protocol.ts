import { CLASS_IDS, EMOTES, MAX_BOTS, SAYS, STAGES, TIERS, type ActKey, type ClassId } from './data';
import { cleanMod } from './mods';
import { cleanGrow, type Grow } from './progress';
import { PAIRS, type DuelEnd, type Side } from './duel';
import type { Cup, Finish } from './race';
import { cleanWear } from './shop';
import type { Ev, Snap } from './sim';
import { cleanTitle } from './title';

export const VERSION = 22;
export const MAX_MSG = 512;
export const NAME_MIN = 2, NAME_MAX = 16;

export type ClientMsg =
  | { t: 'hi'; v: number; key: string; name: string; cls: ClassId; g: Grow; wear: number; /** ฉายา ดู title.ts หน้าเกมรุ่นเก่าไม่ส่งมา ถือเป็น 0 */ title: number }
  | { t: 'grow'; g: Grow } | { t: 'wear'; n: number } | { t: 'title'; n: number } | { t: 'tier'; n: number } | { t: 'stage'; n: number } | { t: 'mod'; n: number } | { t: 'bots'; n: number } | { t: 'race' | 'cup' | 'duel'; on: boolean } | { t: 'pair'; n: number }
  | { t: 'cls'; cls: ClassId }
  | { t: 'ready'; on: boolean }
  | { t: 'start' } | { t: 'bye' } | { t: 'ping' }
  | { t: 'mv'; x: number; z: number; r: number }
  | { t: 'act'; k: ActKey; r: number }
  | { t: 'auto'; on: boolean }
  | { t: 'help'; on: boolean }
  | { t: 'say'; i: number } | { t: 'emote'; i: number };

export interface Member { id: number; name: string; cls: ClassId; lv: number; /** ชุดและสี ดู shop.ts */ wear: number; title: number; ready: boolean; on: boolean; run: boolean; bot?: boolean; /** ข้างในโหมดประลอง ไม่มี = ไม่ได้ลงสู้ */ side?: Side }
export type CloseWhy = 'full' | 'version' | 'gone' | 'idle' | 'replaced' | 'spam' | 'bye';
export type ServerMsg =
  | { t: 'room'; you: number; host: number; phase: 'lobby' | 'run'; tier: number; /** ด่านที่เลือก หรือที่กำลังลุย ดู STAGES */ stage: number; /** กติกาพิเศษ ดู mods.ts */ mod: number; /** โหมดแข่งควบ */ race: boolean; /** แข่งต่อกันสามสนาม */ cup: boolean; /** ถ้วยที่กำลังแข่งหรือเพิ่งจบ */ tour: Cup | null; /** โหมดประลอง */ duel: boolean; /** ใครจับคู่กับคนแรกในแบบ 2 ต่อ 2 */ pair: number; members: Member[] }
  | { t: 'start' }
  | { t: 's'; s: Snap; ev: Ev[] }
  | { t: 'end'; win: boolean; tier: number; time: number; stats: { id: number; dealt: number; healed: number }[]; /** อันดับโหมดแข่งควบ เรียงจากที่ 1 */ rank?: Finish[]; /** คะแนนถ้วยหลังจบสนามนี้ */ tour?: Cup; /** ผลประลอง ในโหมดนี้ win ไม่มีความหมาย */ duel?: DuelEnd }
  | { t: 'say'; id: number; i: number } | { t: 'emote'; id: number; i: number }
  | { t: 'close'; why: CloseWhy };

const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
/** ชื่อเล่นที่ผ่านการล้างแล้ว หรือ null ถ้าใช้ไม่ได้ */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  const s = raw.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  // ขั้นต่ำนับสระและวรรณยุกต์ด้วย ชื่ออย่าง "บี" หรือ "ตี๋" ต้องใช้ได้ ส่วนความยาวสูงสุดนับตามที่ตาเห็น
  const n = [...seg.segment(s)].length;
  return [...s].length >= NAME_MIN && /[\p{L}\p{N}]/u.test(s) && n <= NAME_MAX && s.length <= NAME_MAX * 3 ? s : null;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4;
const bool = (v: unknown): v is boolean => typeof v === 'boolean';
const idx = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
const isCls = (v: unknown): v is ClassId => CLASS_IDS.includes(v as ClassId);
const ACTS: unknown[] = ['atk', 's1', 's2', 's3', 'dodge', 'form'];

/** ตรวจข้อความจากผู้เล่นทุกช่อง คืนเฉพาะช่องที่รู้จัก */
export function parseClientMsg(raw: unknown): ClientMsg | null {
  if (typeof raw !== 'string' || raw.length > MAX_MSG) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  switch (m.t) {
    case 'hi': {
      const name = cleanName(m.name);
      return name && isCls(m.cls) && num(m.v) && typeof m.key === 'string' && /^[0-9a-f]{32}$/.test(m.key) ? { t: 'hi', v: m.v, key: m.key, name, cls: m.cls, g: cleanGrow(m.g), wear: cleanWear(m.wear), title: cleanTitle(m.title) } : null;
    }
    case 'cls': return isCls(m.cls) ? { t: 'cls', cls: m.cls } : null;
    case 'grow': return { t: 'grow', g: cleanGrow(m.g) };
    case 'wear': return { t: 'wear', n: cleanWear(m.n) };
    case 'title': return { t: 'title', n: cleanTitle(m.n) };
    case 'tier': return idx(m.n, TIERS.length + 1) && m.n > 0 ? { t: 'tier', n: m.n } : null;
    case 'stage': return idx(m.n, STAGES.length + 1) && m.n > 0 ? { t: 'stage', n: m.n } : null;
    case 'mod': return { t: 'mod', n: cleanMod(m.n) };
    case 'pair': return idx(m.n, PAIRS) ? { t: 'pair', n: m.n } : null;
    case 'bots': return idx(m.n, MAX_BOTS + 1) ? { t: 'bots', n: m.n } : null;
    case 'start': case 'bye': case 'ping': return { t: m.t };
    case 'mv': return num(m.x) && num(m.z) && num(m.r) ? { t: 'mv', x: m.x, z: m.z, r: m.r } : null;
    case 'act': return ACTS.includes(m.k) && num(m.r) ? { t: 'act', k: m.k as ActKey, r: m.r } : null;
    case 'ready': case 'auto': case 'help': case 'race': case 'cup': case 'duel': return bool(m.on) ? { t: m.t, on: m.on } : null;
    case 'say': return idx(m.i, SAYS.length) ? { t: 'say', i: m.i } : null;
    case 'emote': return idx(m.i, EMOTES.length) ? { t: 'emote', i: m.i } : null;
    default: return null;
  }
}
