import type { ClassId } from '../../shared/data';
const s = (d: string, extra = '') => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
const f = (d: string) => `<path fill="currentColor" stroke="none" d="${d}"/>`;
export const ICON: Record<string, string> = {
  'sword.atk': s('<path d="M38 8 18 28M38 8l-3 10-14 13M38 8l-10 3-13 14"/><path d="m12 25 11 11M17 31l-8 8"/>'),
  'sword.s1': s('<path d="M42 7 22 27M42 7l-3 9-13 14M42 7l-9 3-14 13"/><path d="m16 25 8 8M20 29l-5 5"/><path d="M6 16h12M4 24h8M8 40h10" opacity=".6"/>'),
  'sword.s2': s('<path d="M24 5 9 11v12c0 10 6 16 15 20 9-4 15-10 15-20V11z"/><path d="M24 13v20M19 28h10"/>'),
  'sword.s3': s('<path d="M24 4v28M20 28h8M24 32v6M10 12v18M7 27h6M10 30v5M38 12v18M35 27h6M38 30v5"/><path d="M6 43c10-3 26-3 36 0" opacity=".6"/>'),
  'bow.atk': s('<path d="M13 6c16 4 25 13 29 29"/><path d="M13 6 42 35" opacity=".6"/><path d="M8 40 34 14M34 14h-9M34 14v9M8 40l1-7M8 40l7-1"/>'),
  'bow.s1': s('<path d="M7 41 40 8M40 8H29M40 8v11"/><path d="M5 26 22 9M22 9h-8M22 9v8M22 43l17-17M39 26h-8M39 26v8" opacity=".75"/>'),
  'bow.s2': s('<path d="M12 5v20M8 20l4 6 4-6M24 9v24M19 27l5 7 5-7M36 5v20M32 20l4 6 4-6"/><path d="M7 41c10-4 24-4 34 0" opacity=".6"/>'),
  'bow.s3': s('<path d="M42 5 25 22M36 4 22 17M44 12 31 26" opacity=".6"/>', f('M17 20l3 8 9 1-7 6 2 9-8-5-8 5 3-9-7-6 9-1z')),
  'fan.atk': s('<path d="M24 41 6 17c10-12 26-12 36 0z"/><path d="M24 41 15 10M24 41l9-31M24 41V8" opacity=".6"/>'),
  'fan.s1': s('<path d="M6 17c8-6 14 5 22 0 5-3 3-10-2-9M6 27c10-6 18 5 30-1 7-4 4-13-3-11M8 37c7-4 11 3 18 1"/>', f('M36 32v4h4v4h-4v4h-4v-4h-4v-4h4v-4z')),
  'fan.s2': s('<path d="M8 9c10-5 25-4 32 0M12 17c8-3 18-3 24 0M16 25c6-2 11-2 16 0M20 33c3-1 6-1 8 0M23 41h2"/><path d="M40 9c2 3 0 6-4 8M36 17c1 3-1 6-4 8" opacity=".6"/>'),
  'fan.s3': s('<path d="M24 9c-7 8-7 18 0 27 7-9 7-19 0-27zM24 36C14 34 8 27 8 17c5 1 9 4 11 7M24 36c10-2 16-9 16-19-5 1-9 4-11 7M10 40c9 3 19 3 28 0"/>'),
  'qin.atk': s('<path d="M7 33 36 8l5 6-29 25z"/><path d="M13 32 36 12M16 35 39 15" opacity=".7"/><path d="M27 36c5-1 9-5 10-10M31 42c7-2 12-7 13-14"/>'),
  'qin.s1': s('<circle cx="24" cy="24" r="7"/><path d="M4 14c14 1 27 7 40 20M4 34c13-13 26-19 40-20M24 4v9M24 35v9"/><path d="M9 24h6M33 24h6" opacity=".6"/>'),
  'qin.s2': s('<path d="M24 5 9 11v12c0 10 6 16 15 20 9-4 15-10 15-20V11z"/><path d="M21 31V17l9-3v13"/>', f('M18 28a3.5 3 0 1 0 .1 6 3.5 3 0 0 0-.1-6zM27 24a3.5 3 0 1 0 .1 6 3.5 3 0 0 0-.1-6z')),
  'qin.s3': s('<circle cx="24" cy="24" r="18"/><path d="M19 16v16M29 16v16" stroke-width="4"/><path d="M4 8c4 1 7 3 9 6M44 8c-4 1-7 3-9 6M4 40c4-1 7-3 9-6M44 40c-4-1-7-3-9-6" opacity=".6"/>'),
  form: s('<path d="M24 40V20M24 24C20 12 12 7 4 7c0 10 5 17 13 19M24 24C28 12 36 7 44 7c0 10-5 17-13 19M17 26c-4 1-7 1-10 0 2 6 7 9 13 8M31 26c4 1 7 1 10 0-2 6-7 9-13 8"/><circle cx="24" cy="14" r="3.4"/>'),
  dash: s('<path d="M20 10l14 14-14 14M31 10l14 14-14 14"/><path d="M4 15h13M8 24h15M4 33h13" opacity=".65"/>'),
  dodge: s('<circle cx="31" cy="9" r="4"/><path d="m29 17-9 5 8 7-3 12M20 22l-7 1M28 29l8 3 3 7M29 17l7 6 6-1M6 12h9M4 19h7M8 35h8" />'),
  chat: s('<path d="M7 9h34v24H23l-9 8v-8H7z"/><path d="M15 18h18M15 25h11" opacity=".7"/>'), sound: s('<path d="M7 19v10h8l10 9V10l-10 9zM32 18c3 4 3 8 0 12M37 12c7 8 7 16 0 24"/>'), mute: s('<path d="M7 19v10h8l10 9V10l-10 9zM32 19l10 10M42 19 32 29"/>'),
  armor: s('<path d="M16 7 6 13l3 10 5-2v17c3 3 17 3 20 0V21l5 2 3-10-10-6c-2 5-14 5-16 0z"/><path d="M14 29h20" opacity=".7"/><circle cx="24" cy="21" r="4"/>'),
  title: s('<path d="M8 9h32v15H8z"/><path d="M15 16.5h18" opacity=".7"/><path d="M14 24v17l5-4 5 4V24"/>'),
  jade: s('<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="6"/><path d="M12 18c4-5 8-7 13-7" opacity=".7"/>'), core: s('', f('M25 3c3 9 14 13 14 26 0 9-7 16-15 16S9 38 9 29c0-6 3-10 6-13 0 4 2 6 4 7 0-8 2-15 6-20z')),
  shop: s('<path d="M17 7 6 14l5 11 5-3v19h16V22l5 3 5-11L31 7c-3 5-11 5-14 0z"/><path d="M17 7l7 12 7-12M16 30h16" opacity=".7"/>'),
  exit: s('<path d="M20 8H9v32h11M18 24h22M32 15l9 9-9 9"/>'), gear: s('<circle cx="24" cy="24" r="7"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l5 5M32 32l5 5M37 11l-5 5M16 32l-5 5"/>'), full: s('<path d="M8 17V8h9M40 17V8h-9M8 31v9h9M40 31v9h-9"/>'), crown: s('', f('M7 36 5 14l11 9 8-14 8 14 11-9-2 22z')), help: s('<path d="M24 41C10 31 6 24 6 17 6 8 18 5 24 14c6-9 18-6 18 3 0 7-4 14-18 24z"/><path d="M24 19v12M18 25h12"/>'),
};
export const icon = (c: ClassId, k: string) => ICON[`${c}.${k}`] ?? ICON[k] ?? '';
