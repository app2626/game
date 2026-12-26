import '@fontsource/charmonman/thai-700.css'; import '@fontsource/charmonman/latin-700.css';
import '@fontsource/bai-jamjuree/thai-500.css'; import '@fontsource/bai-jamjuree/latin-500.css'; import '@fontsource/bai-jamjuree/thai-700.css'; import '@fontsource/bai-jamjuree/latin-700.css';
import './style.css';
import * as T from 'three';
import { CLASSES, CLASS_IDS, EMOTES, MAX_BOTS, MAX_PARTY, SAYS, STAGES, TIERS, type ClassId, type SkillKey } from '../../shared/data';
import { NAME_MAX, cleanName, type Member, type ServerMsg } from '../../shared/protocol';
import { $ui, button, el, fmt, glyph, mmss } from './dom';
import { ICON, icon } from './icons';
import { isMuted, music, setMuted, setVolume, sfx, unlock, volume } from './audio';
import { gain, rewardOf, RANKS, canGrow, type Reward, type Save } from '../../shared/progress';
import { withOutfit } from '../../shared/shop';
import { modOf } from '../../shared/mods';
import { armoryButton, armoryPanel, gearPast, loot, lootRow, type Loot } from './armory';
import { growChip, growDialog, growOf, loadSave, putSave, questDialog, rewardBox, saveSection, wantMod, wantCup, wantDuel, wantDuo, wantRace, type Pick } from './growth';
import { shopButton, shopPanel } from './shop';
import { questButton, tally } from './quests';
import { moveDialog, takeMove } from './move';
import { lapTime, note, noteDuel, noteLap } from './records';
import { DuelRun } from './duelrun';
import { SIDES, duelReward, winnerOf, type DuelEnd } from '../../shared/duel';
import { RaceRun } from './racerun';
import { CUP, cupPts, cupReward, cupTotal, raceReward, type Finish } from '../../shared/race';
import { bragDialog, drawBrag } from './brag';
import { earn, earnPast, gotText, titleButton, titleIcon, titleTag } from './titles';
import { Hits } from './hits';
import { fromIcon, installButton, watchInstall } from './install';
import { code6, codeIn, forget, lastRoom, inRoom } from './rejoin';
import { hasPerf, perfDialog, perfEnd, perfFrame, perfModel, perfRest, perfSnap, perfStart } from './perf';
import type { Quest } from '../../shared/quest';
import { coachAgain, coachDone } from './coach';
import { playerKey, store } from './store';
import { LocalLink, WsLink, createRoom, type EndWhy, type Link } from './net';
import { GuestLink, HostLink, newCode, openChannel, openRooms, type Channel } from './peer';
import { Run, getValley, loadAll, warmBeasts } from './game';
import { Glow } from './gfx/glow';
import { CHAPTERS, heard, remember, shardOf, shards, storyButton, talk } from './story';
import { levelUp } from './flair';
import { STYLE } from './gfx/gear';
import { Court, shootGear, shootMount, shootOutfit, shootPortraits } from './court';
import type { Quality } from './gfx/env';

/** หน้าเกมบน claude.ai: ไม่มีเซิร์ฟเวอร์ ห้องปาร์ตี้ใช้เครื่องคนสร้างห้องเป็นตัวกลาง */
const PREVIEW = import.meta.env.VITE_PREVIEW === '1';
const ui = $ui(), canvas = document.getElementById('c') as HTMLCanvasElement, touch = matchMedia('(pointer:coarse)').matches, params = new URLSearchParams(location.search);
const WHY: Record<EndWhy, [string, string]> = {
  full: ['ห้องนี้เต็มแล้ว', `หนึ่งห้องเล่นได้ ${MAX_PARTY} คน ลองสร้างห้องใหม่แล้วชวนเพื่อนเข้าไป`], gone: ['ไม่พบห้องนี้', 'รหัสอาจผิด หรือห้องปิดไปแล้ว'], version: ['เกมมีเวอร์ชันใหม่', 'โหลดหน้าใหม่แล้วเข้าห้องเดิมได้เลย'], idle: ['ห้องปิดแล้ว', 'ไม่มีใครขยับนาน 15 นาที'],
  replaced: ['เปิดเกมไว้ที่อื่น', 'คุณเข้าห้องนี้จากอีกหน้าต่างหนึ่งแล้ว'], spam: ['การเชื่อมต่อถูกตัด', 'ส่งคำสั่งถี่เกินไป ลองเข้าห้องอีกครั้ง'], bye: ['ออกจากห้องแล้ว', ''], net: ['เชื่อมต่อไม่ได้', 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'], quota: ['วันนี้ลานฝึกเต็มแล้ว', 'เปิดอีกครั้ง 07:00 น. ระหว่างนี้เล่นโหมดฝึกได้'], busy: ['สร้างห้องถี่เกินไป', 'รอสักครู่แล้วลองใหม่'], left: ['ห้องปิดแล้ว', 'หัวหน้าห้องออกไปหรือเน็ตหลุดนานเกินไป สร้างห้องใหม่แล้วชวนกันอีกรอบได้เลย'],
};
let cls = (CLASS_IDS.includes(store.get('cls') as ClassId) ? store.get('cls') : 'sword') as ClassId, name = cleanName(store.get('name')) ?? '', renderer: T.WebGLRenderer, glow: Glow, portraits: Record<ClassId, string>, court: Court, quality: Quality = 1, scale = 1;
let link: Link | null = null, run: Run | RaceRun | DuelRun | null = null, room: Extract<ServerMsg, { t: 'room' }> | null = null, screen: HTMLElement | null = null, local = false, result: Extract<ServerMsg, { t: 'end' }> | null = null, tagEls: { key: string; e: HTMLElement }[] = [], runNames = new Map<number, Member>(), wait = 0, prize: { r: Reward; before: Save; after: Save; quests: Quest[]; rec: string; titles: string[]; drops?: Loot } | null = null, smooth = '', channel: Channel | null | undefined, refresh = () => {}, shopping = false; const jobs: (() => void)[] = [], thumbs = new Map<string, string>();

function show(e: HTMLElement | null, pad: [number, number] | null = null) { screen?.remove(); screen = e; shopping = false; tagEls = []; if (e) ui.append(e); if (court) court.pad = pad ?? [0, 0]; }
function fatal(h: string, p: string, label: string, on: () => void) { show(el('main', 'fatal', [el('h1', '', 'เมฆาพันธะ'), el('h2', '', h), el('p', '', p), button('gold', label, on)])); }
const portrait = () => innerWidth < innerHeight;
const url = (code: string) => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('r', code); u.searchParams.set('openExternalBrowser', '1'); return u.toString(); };
function setUrl(code: string | null) { if (PREVIEW) return; try { const u = new URL(location.href); if (code) u.searchParams.set('r', code); else u.search = ''; history.replaceState(null, '', u); } catch { /* บางเบราว์เซอร์ในแอปไม่ให้เปลี่ยนที่อยู่ */ } }
function toast(t: string) { const e = el('div', 'flash', t, { role: 'status' }); ui.append(e); setTimeout(() => e.remove(), 3000); }
function goWide() { if (!touch) return; const d = document.documentElement; d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen_().lock?.('landscape') as Promise<void> | undefined)?.catch(() => {})).catch(() => {}); }
const screen_ = () => (window.screen.orientation ?? {}) as unknown as { lock?: (o: string) => Promise<void> };

// ---------- การเติบโต ----------
/** เปลี่ยนเซฟแล้วบอกห้องด้วย จะได้มีผลรอบถัดไป */
const tellGrow = () => link?.send({ t: 'grow', g: growOf(loadSave()) });
const self = () => { const s = loadSave(); return { name, cls, g: growOf(s), wear: s.wear, title: s.tw }; };
const tellTitle = () => link?.send({ t: 'title', n: loadSave().tw });
const stand = () => court.set([{ key: 'me', cls, wear: loadSave().wear }]);
/** กล่องอัปเกรด ใช้ได้ทั้งหน้าแรก ห้องรอ และหน้าสรุป */
function openGrow(key: string, redraw: () => void) { sfx('tap'); growDialog(cls, (rank) => { tellGrow(); const got = earn(); if (got.length) { tellTitle(); toast(gotText(got).join(' · ')); } redraw(); if (!rank) return; sfx('ult'); court.burst(key); court.play(key, 's3'); toast(`ทะลวงขั้นสำเร็จ: ${RANKS[loadSave().st]}`); }); }
const wantTier = () => Math.max(1, Math.min(TIERS.length, Number(store.get('tier')) || 1)), wantStage = () => (STAGES[Number(store.get('stage')) - 1] ? Number(store.get('stage')) : 1);
const want = (): Pick => ({ stage: wantStage(), tier: wantTier(), mod: wantMod(), race: wantRace() && !wantDuel(), cup: wantCup(), duel: wantDuel(), duo: wantDuo() });
const keep = (p: Pick) => { store.set('stage', String(p.stage)); store.set('tier', String(p.tier)); store.set('mod', String(p.mod)); store.set('race', p.race ? '1' : '0'); store.set('cup', p.cup ? '1' : '0'); store.set('duel', p.duel ? '1' : '0'); store.set('duo', p.duo ? '1' : '0'); prepare(p.stage); };
/** บอกห้องว่าจะเล่นอะไร */
const tellPick = (p: Pick) => { link?.send({ t: 'race', on: p.race }); link?.send({ t: 'cup', on: p.cup }); link?.send({ t: 'duel', on: p.duel }); if (p.duel) link?.send({ t: 'bots', n: p.duo ? Math.max(0, 4 - (room?.members.filter((m) => !m.bot).length ?? 1)) : 0 }); else if (room?.duel) link?.send({ t: 'bots', n: Number(store.get('bots')) || 0 }); link?.send({ t: 'mod', n: p.mod }); link?.send({ t: 'stage', n: p.stage }); link?.send({ t: 'tier', n: p.tier }); };
/** สร้างฉากไว้ล่วงหน้าตอนอยู่หน้าเมนู ตอนเริ่มจะได้ไม่สะดุด */
let prep = 0; function prepare(stage: number) { clearTimeout(prep); prep = window.setTimeout(() => { if (run) return; getValley(renderer, quality, stage); prep = window.setTimeout(() => { if (!run) warmBeasts(quality, stage, loadSave().wear); }, 600); }, 500); }

// ---------- ร้านค้า ----------
/** รูปชุดวาดทีละรูปต่อเฟรม หน้าจอจะได้ไม่ค้าง */
function thumb(c: ClassId, n: number, img: HTMLImageElement) { const k = c + n, u = thumbs.get(k); if (u) img.src = u; else jobs.push(() => { if (!thumbs.has(k)) thumbs.set(k, shootOutfit(renderer, c, withOutfit(0, c, n))); img.src = thumbs.get(k)!; }); }
function steedThumb(n: number, img: HTMLImageElement) { const k = 'm' + n, u = thumbs.get(k); if (u) img.src = u; else jobs.push(() => { if (!thumbs.has(k)) thumbs.set(k, shootMount(renderer, n)); img.src = thumbs.get(k)!; }); }
function openShop(back: () => void) {
  sfx('tap'); const panel = shopPanel({ cls, thumb, steed: steedThumb, close: back, changed: () => link?.send({ t: 'wear', n: loadSave().wear }), dress: (c, wear, picked, ride) => { court.set([{ key: 'me', cls: c, wear, ride }]); if (picked) { if (!ride) court.play('me', 's1'); court.burst('me', court.glow('me')); } } });
  show(el('main', 'store', [panel])); shopping = true; fit(panel); stand();
}
/** รูปอุปกรณ์ของสายนี้ วาดทีละชุดต่อเฟรม */
function gearThumb(c: ClassId, set: number, slot: number, up: boolean, img: HTMLImageElement) { const k = (l: number) => `g${c}${set}${l}${up ? 'x' : ''}`, u = thumbs.get(k(slot)); if (u) img.src = u; else jobs.push(() => { if (!thumbs.has(k(slot))) shootGear(renderer, c, set, up).forEach((x, l) => thumbs.set(k(l), x)); img.src = thumbs.get(k(slot))!; }); }
function openArmory(back: () => void) {
  sfx('tap'); const c = cls, dress = (wear: number, picked: boolean) => { court.set([{ key: 'me', cls: c, wear }]); if (picked) { court.play('me', 's1'); court.burst('me', court.glow('me')); } };
  const panel = armoryPanel({ cls: c, dress, close: back, thumb: (a, l, up, img) => gearThumb(c, a, l, up, img), changed: () => { link?.send({ t: 'wear', n: loadSave().wear }); tellGrow(); } });
  show(el('main', 'store', [panel])); shopping = true; fit(panel); stand();
}

// ---------- หน้าแรก ----------
function classPicker(on: (c: ClassId) => void) { const row = el('div', 'classes', [], { role: 'radiogroup', 'aria-label': 'เลือกสาย' }); const draw = () => row.replaceChildren(...CLASS_IDS.map((c) => button(`cls ${c}${c === cls ? ' on' : ''}`, [el('img', '', [], { src: portraits[c], alt: '' }), el('b', '', CLASSES[c].role), el('span', '', CLASSES[c].name)], () => { cls = c; store.set('cls', c); sfx('tap'); draw(); on(c); }, { role: 'radio', 'aria-checked': String(c === cls) }))); draw(); return row; }
function skillList() { const C = CLASSES[cls]; return el('div', 'skills', [el('p', 'blurb', C.blurb), el('ul', '', (['s1', 's2', 's3'] as SkillKey[]).map((k) => el('li', '', [glyph(icon(cls, k)), el('div', '', [el('b', '', C.skills[k].name), el('span', '', C.skills[k].hint)])])))]); }
function menu(err?: EndWhy) {
  music('calm'); result = null; const invited = PREVIEW ? '' : code6(params.get('r') ?? ''); let info = skillList();
  const nm = el('input', '', [], { type: 'text', placeholder: 'ตั้งชื่อเล่น 2–16 ตัวอักษร', maxlength: String(NAME_MAX * 3), autocomplete: 'nickname', 'aria-label': 'ชื่อเล่น', enterkeyhint: 'done' }); nm.value = name; const warn = el('p', 'warn', '', { role: 'alert' }), code = el('input', 'code', [], { type: 'text', placeholder: 'รหัสห้อง', maxlength: '400', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'รหัสห้อง' });
  const ok = () => { const v = cleanName(nm.value); if (!v) { warn.textContent = 'ใส่ชื่อเล่น 2–16 ตัวอักษรก่อนนะ'; nm.focus(); return false; } name = v; store.set('name', v); unlock(); sfx('tap'); return true; };
  const make = async (b: HTMLButtonElement) => { if (!ok()) return; goWide(); b.disabled = true; b.textContent = 'กำลังเปิดห้อง…'; try { if (PREVIEW) hostRoom(); else join(await createRoom()); } catch (e) { menu(typeof e === 'string' ? (e as EndWhy) : 'net'); } };
  const joinB = () => { const c = codeIn(code.value); if (c.length !== 6) { warn.textContent = 'รหัสห้องมี 6 ตัว หรือวางลิงก์ชวนทั้งลิงก์ก็ได้'; code.focus(); return; } if (ok()) { goWide(); join(c); } };
  /** เปิดจากไอคอนแล้วช่องยังว่าง ปุ่มนี้หยิบลิงก์ที่คัดลอกมาให้เลย */
  const canPaste = !PREVIEW && fromIcon() && !!navigator.clipboard?.readText, joinBtn = button('ghost', '', () => { if (!canPaste || code.value) return joinB(); navigator.clipboard.readText().then((t) => { const c = codeIn(t); if (c.length !== 6) { warn.textContent = 'ยังไม่มีลิงก์ชวน คัดลอกลิงก์จากแชตก่อนแล้วกดอีกครั้ง'; return; } code.value = c; label(); joinB(); }).catch(() => { warn.textContent = 'กดค้างที่ช่องรหัสห้อง แล้วเลือกวาง'; code.focus(); }); }), label = () => { joinBtn.textContent = canPaste && !code.value ? 'วางลิงก์ชวน' : 'เข้าห้อง'; }; label();
  code.addEventListener('input', () => { if (code.value.length > 6) { const c = codeIn(code.value); if (c) code.value = c; } warn.textContent = ''; label(); });
  const last = PREVIEW || invited.length === 6 ? '' : lastRoom(), back = last && button('gold', `กลับเข้าห้อง ${last}`, () => { if (ok()) { goWide(); join(last); } });
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinB(); }); nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') nm.blur(); }); nm.addEventListener('input', () => { const v = cleanName(nm.value); if (v) { name = v; store.set('name', v); } });
  const practice = button(PREVIEW ? 'gold' : 'ghost', PREVIEW ? 'เริ่มลุย' : 'ฝึกคนเดียว', () => { if (!ok()) return; questDialog(want(), 'เริ่มลุย', (p) => { goWide(); solo(p); }); });
  const create = button(invited.length === 6 || last ? 'ghost' : 'gold', 'สร้างห้อง', () => void make(create)), inv = button('gold', `เข้าห้อง ${invited}`, () => { if (ok()) { goWide(); join(invited); } });
  const online = el('div', 'online'); let shown = '';
  refresh = () => {
    if (!online.isConnected && shown) return; const rooms = channel ? openRooms(channel) : [], k = JSON.stringify([channel === undefined ? 0 : !!channel, rooms]); if (k === shown) return; shown = k;
    online.replaceChildren(...(channel ? [...rooms.map((r) => { const b = button('jade room', [el('b', '', `ห้องของ ${r.host}`), el('span', '', r.n >= MAX_PARTY ? 'เต็มแล้ว' : `${r.n}/${MAX_PARTY} ${r.run ? 'กำลังลุย' : 'เข้าร่วม'}`)], () => { if (ok()) { goWide(); join(r.code); } }); b.disabled = r.n >= MAX_PARTY; return b; }), el('div', 'row', [create, practice]), el('p', 'note', rooms.length ? 'แตะห้องของเพื่อนเพื่อเข้าไปเล่นด้วยกัน' : 'เพื่อนที่เปิดหน้านี้อยู่จะเห็นห้องของคุณทันทีที่สร้าง')] : [practice, el('p', 'note', channel === undefined ? 'กำลังเชื่อมต่อห้องออนไลน์…' : 'ห้องออนไลน์ใช้ได้เมื่อล็อกอิน Claude และได้รับเชิญเข้าหน้านี้ ระหว่างนี้เล่นกับเพื่อน AI ได้')])); practice.className = channel ? 'ghost' : 'gold'; practice.textContent = channel ? 'ฝึกกับ AI' : 'เริ่มลุย'; const p = online.closest<HTMLElement>('.panel'); if (p) fit(p);
  };
  if (PREVIEW) refresh();
  const home = PREVIEW && button('chip', 'เล่นกับเพื่อนที่เว็บหลัก', () => { sfx('tap'); moveDialog(true); });
  const acts = PREVIEW ? [online] : [invited.length === 6 && inv, back, el('div', 'row', [create, practice]), invited.length !== 6 && el('div', 'row join', [code, joinBtn])];
  const gc = el('div', 'gc'), chip = () => gc.replaceChildren(growChip(cls, () => openGrow('me', chip)), el('div', 'pair', [armoryButton(() => openArmory(() => menu())), shopButton(() => openShop(() => menu()))])); chip();
  const inApp = /Line\/|FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent);
  const panel = el('section', 'panel', [err && el('div', 'err', [el('b', '', WHY[err][0]), el('span', '', WHY[err][1]), err === 'version' && button('gold', 'โหลดหน้าใหม่', () => location.reload())], { role: 'alert' }), nm, classPicker(() => { const n = skillList(); info.replaceWith(n); info = n; stand(); court.play('me', 's1'); chip(); }), info, warn, ...acts, home, inApp && el('p', 'note', 'ถ้าภาพกระตุกหรือไม่มีเสียง ให้เปิดลิงก์นี้ใน Chrome หรือ Safari')]);
  const e = el('main', 'menu', [el('header', '', [el('h1', '', 'เมฆาพันธะ'), el('p', '', 'รวมพลังปราบอสูรในตำนาน'), questButton(), storyButton(), titleButton(() => {}), !PREVIEW && invited.length !== 6 && installButton(inApp)]), panel, gc, button('mini gear', [glyph(ICON.gear)], () => settings(() => { chip(); stand(); }), { 'aria-label': 'ตั้งค่า' })]);
  show(e); fit(panel); stand();
}
/** บอกกล้องว่าแผงบังตรงไหน ตัวละครจะได้อยู่กลางที่ว่าง */
function fit(p: HTMLElement) { const r = p.getBoundingClientRect(); p.parentElement?.style.setProperty('--pt', `${Math.max(0, innerHeight - r.top)}px`); court.pad = portrait() ? [0, Math.max(0, innerHeight - r.top)] : [Math.max(0, innerWidth - r.left), 0]; }
function settings(changed: () => void) {
  const cur = store.get('q') ?? 'auto', box = el('div', 'ask'), pick = (v: string, t: string) => button(v === cur ? 'chip on' : 'chip', t, () => { store.set('q', v); location.reload(); }, { 'aria-pressed': String(v === cur) }), snd = button('chip', isMuted() ? 'ปิดอยู่' : 'เปิดอยู่', () => { unlock(); setMuted(!isMuted()); snd.textContent = isMuted() ? 'ปิดอยู่' : 'เปิดอยู่'; });
  const slider = (k: 'm' | 's', t: string) => { const i = el('input', '', [], { type: 'range', min: '0', max: '10', step: '1', 'aria-label': `ความดัง${t}` }), n = el('b', '', String(volume(k))); i.value = String(volume(k)); i.addEventListener('input', () => { unlock(); setVolume(k, +i.value); n.textContent = i.value; if (k === 's') sfx('heal'); }); return el('label', 'vol', [el('span', '', t), i, n]); };
  const fpsOn = () => store.get('fps') === '1', fpsB = button('chip', '', () => { store.set('fps', fpsOn() ? '0' : '1'); fpsT(); }), fpsT = () => { fpsB.textContent = fpsOn() ? 'แสดงอยู่' : 'ไม่แสดง'; fpsB.classList.toggle('on', fpsOn()); fpsB.setAttribute('aria-pressed', String(fpsOn())); }; fpsT();
  const again = button('chip', coachDone() ? 'สอนอีกครั้งรอบหน้า' : 'จะสอนในรอบหน้า', () => { coachAgain(); again.textContent = 'จะสอนในรอบหน้า'; again.classList.add('on'); }); again.classList.toggle('on', !coachDone());
  box.append(el('div', 'card', [el('h2', '', 'ตั้งค่า'), el('h3', '', 'ความละเอียดภาพ'), el('div', 'row', [pick('auto', 'อัตโนมัติ'), pick('0', 'ต่ำ'), pick('1', 'กลาง'), pick('2', 'สูง')]), el('h3', '', 'เสียง'), el('div', 'vols', [snd, slider('m', 'ดนตรี'), slider('s', 'เอฟเฟกต์')]), el('h3', '', 'วัดความลื่นระหว่างลุย'), el('div', 'row', [fpsB, hasPerf() && button('chip', 'ผลวัดรอบล่าสุด', perfDialog)]), el('h3', '', 'สอนเล่น'), el('div', 'row', [again]), el('h3', '', 'เซฟของฉัน'), saveSection(changed), button('chip', PREVIEW ? 'ย้ายไปเล่นที่เว็บหลัก' : 'ลิงก์ย้ายเครื่อง', () => moveDialog(PREVIEW)), button('gold', 'เสร็จ', () => box.remove())])); ui.append(box);
}

// ---------- ห้องรอ ----------
const handlers = { msg: onMsg, state: (s: 'on' | 'retry' | 'away') => { if (s === 'retry') hits.whole = false; run?.hud.retry(s === 'retry'); run?.pause(s === 'away'); perfRest(); document.body.classList.toggle('waiting', s === 'away'); document.body.classList.toggle('offline', s === 'retry'); if (s === 'retry' && !run && !room) connecting('กำลังเชื่อมต่อใหม่…'); }, end: (w: EndWhy) => { leaveRun(); link = null; room = null; document.body.classList.remove('offline', 'waiting'); if (w === 'gone' || w === 'full' || w === 'left' || w === 'bye') forget(); if (w === 'gone' || w === 'full') { setUrl(null); params.delete('r'); } menu(w === 'bye' ? undefined : w); } };
document.addEventListener('visibilitychange', () => { if (!(link instanceof HostLink)) return; link.pause(document.hidden); if (!document.hidden && run && !run.ended && room && room.members.filter((m) => !m.bot && m.on).length > 1) run.hud.toast('เกมหยุดรอคุณอยู่ ไปกันต่อ!'); });
function connecting(t: string) { show(el('main', 'wait', [el('div', 'spin'), el('p', '', t), button('ghost', 'ยกเลิก', quit)])); }
function join(code: string) { local = false; room = null; params.set('r', code); setUrl(code); connecting('กำลังเข้าห้อง…'); if (PREVIEW) { if (channel) link = new GuestLink(channel, code, { key: playerKey('peer'), ...self() }, handlers); else menu('net'); } else link = new WsLink(code, { key: playerKey(), ...self() }, handlers); }
function hostRoom() { if (!channel) return menu('net'); local = false; room = null; connecting('กำลังเปิดห้อง…'); link = new HostLink(channel, newCode(), { key: playerKey('peer'), ...self() }, handlers); link.send({ t: 'bots', n: Number(store.get('bots')) || 0 }); tellPick(want()); }
function solo(p: Pick) { keep(p); local = true; room = null; link = new LocalLink({ key: playerKey(), ...self() }, p.duel ? (p.duo ? 3 : 1) : p.race ? 3 : 2, handlers); tellPick(p); connecting(`กำลังเข้าสู่${STAGES[p.stage - 1].name}…`); setTimeout(() => link?.send({ t: 'start' }), 60); }
function quit() { if (!local) forget(); const l = link; link = null; l?.close(); leaveRun(); room = null; document.body.classList.remove('offline', 'waiting'); params.delete('r'); setUrl(null); menu(); }
function invite() {
  sfx('tap'); const step = (n: string, t: string) => el('li', '', [el('b', '', n), el('span', '', t)]), box = el('div', 'ask', [el('div', 'card', [el('h2', '', 'ชวนเพื่อนเข้าห้อง'), el('p', '', 'ห้องในหน้านี้เข้าได้เฉพาะคนที่คุณเชิญผ่าน Claude ถ้าเพื่อนไม่มีบัญชี ให้ไปสร้างห้องที่เว็บหลักแทน'), button('jade', 'ไปเว็บหลักพร้อมเลเวลเดิม', () => { box.remove(); moveDialog(true); }), el('h3', '', 'ถ้าจะเล่นที่นี่'), el('ol', 'steps', [step('1', 'เจ้าของเกมกดปุ่มแชร์ (Share) ของ Claude แล้วใส่อีเมลเพื่อน ทำครั้งเดียวต่อคน'), step('2', 'เพื่อนเปิดลิงก์ด้วยบัญชี Claude ของตัวเอง'), step('3', `เพื่อนตั้งชื่อ แล้วแตะ "ห้องของ ${name}" ในหน้าแรก`)]), el('p', 'note', 'เปิดหน้านี้ค้างไว้ระหว่างเล่น ถ้าหัวหน้าห้องปิดหน้า ห้องจะปิดด้วย'), button('gold', 'เข้าใจแล้ว', () => box.remove())])]); ui.append(box);
}
async function share(code: string) {
  if (PREVIEW) return invite();
  const u = url(code), text = `มาลุยบอสด้วยกันใน "เมฆาพันธะ" รหัสห้อง ${code}`; sfx('tap');
  if (touch && navigator.share) { try { await navigator.share({ title: 'เมฆาพันธะ', text, url: u }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text}\n${u}`); toast('คัดลอกลิงก์แล้ว วางในแชตกลุ่มได้เลย'); } catch { const i = el('input', 'link', [], { readonly: '', 'aria-label': 'ลิงก์ห้อง' }), box = el('div', 'ask', [el('div', 'card', [el('h2', '', 'ลิงก์ห้อง'), i, button('gold', 'เสร็จ', () => box.remove())])]); i.value = u; ui.append(box); i.select(); }
}
/** คำพูดในห้องรอ เก็บไว้นอกหน้าจอ เพราะห้องรอวาดใหม่ทุกครั้งที่มีคนเปลี่ยนอะไร */
const talks = new Map<number, { t: string; end: number }>(); let talking = false; const LOBBY_SAYS = [5, 4, 3, 2, 6, 7];
function bubble(id: number) {
  const x = talks.get(id), left = x ? x.end - performance.now() : 0, at = tagEls.find((t) => t.key === 'm' + id)?.e; at?.querySelector('.bub')?.remove(); if (!x || left <= 0) { talks.delete(id); return; }
  const b = el('span', 'bub', x.t, { role: 'status' }); at?.append(b); setTimeout(() => b.remove(), left);
}
function talkMenu() {
  const go = (m: { t: 'say' | 'emote'; i: number }) => { link?.send(m); talking = false; box.hidden = true; }, box = el('div', 'says', [...LOBBY_SAYS.map((i) => button('', SAYS[i], () => go({ t: 'say', i }))), ...EMOTES.map((t, i) => button('em', t, () => go({ t: 'emote', i })))]); box.hidden = !talking;
  return [button('mini talk', [glyph(ICON.chat)], () => { sfx('tap'); talking = !talking; box.hidden = !talking; }, { 'aria-label': 'ทักทายเพื่อนในห้อง' }), box] as const;
}
function lobby() {
  let r = room!; if (local || !link?.code) return; music('calm'); const humans = r.members.filter((m) => !m.bot).length, bots = r.members.length - humans; if (r.phase === 'run') r = { ...r, members: r.members.filter((m) => !m.bot) }; const me = r.members.find((m) => m.id === r.you); if (!me) return; cls = me.cls; const host = r.host === r.you, others = r.members.filter((m) => m.id !== r.host && m.on), ready = others.every((m) => m.ready), busy = r.phase === 'run', c = link.code;
  const resting = !!r.tour?.next, main = resting ? restButton(host) : busy ? el('p', 'note', 'เพื่อนกำลังลุยอยู่ จบรอบแล้วเข้าไปด้วยกันได้') : host ? button('gold big', ready ? (r.duel ? 'เริ่มประลอง' : r.race ? (r.cup ? 'เริ่มถ้วยแข่ง' : 'เริ่มแข่ง') : r.members.length > 1 ? 'เริ่มลุย' : 'ลุยคนเดียว') : 'รอเพื่อนกดพร้อม', () => { unlock(); goWide(); link?.send({ t: 'start' }); }) : button(me.ready ? 'ghost big' : 'gold big', me.ready ? 'ยกเลิกพร้อม' : 'พร้อมแล้ว', () => { unlock(); goWide(); sfx('tap'); link?.send({ t: 'ready', on: !me.ready }); });
  if (host && !ready && !resting && main instanceof HTMLButtonElement) main.disabled = true;
  const lv = button(host && !busy ? 'jade' : 'ghost', [el('small', '', STAGES[r.stage - 1].name), el('span', '', r.duel ? 'ประลอง' : r.race ? (r.cup ? (resting ? `ถ้วยแข่ง ${r.tour!.n + 1}/${CUP.rounds}` : 'ถ้วยแข่ง') : 'แข่งควบ') : `ระดับ ${r.tier}`), !r.race && !r.duel && modOf(r.mod) && el('small', 'sp', modOf(r.mod)!.name)], () => { sfx('tap'); questDialog({ stage: r.stage, tier: r.tier, mod: r.mod, race: r.race, cup: r.cup, duel: r.duel, duo: r.duel ? r.members.length > 2 : wantDuo() }, 'ตกลง', (p) => { keep(p); tellPick(p); }); }, { 'aria-label': r.duel ? `ประลอง ที่${STAGES[r.stage - 1].name}` : r.race ? `${r.cup ? 'ถ้วยแข่ง' : 'แข่งควบ'} สนาม${STAGES[r.stage - 1].name}` : `ด่าน${STAGES[r.stage - 1].name} ความยากระดับ ${r.tier}${modOf(r.mod) ? ` กติกาพิเศษ${modOf(r.mod)!.name}` : ''}` }); lv.classList.add('where'); lv.disabled = !host || busy || resting;
  const free = MAX_PARTY - humans, cap = Math.min(free, MAX_BOTS), total = r.members.length, low = humans + (humans % 2) || 2, top = Math.min(MAX_PARTY, humans + MAX_BOTS + (humans % 2)), vs = `${total / 2} ต่อ ${total / 2}`, size = r.duel && host && !busy && top > low && button('ghost', [el('small', '', 'แบบ'), el('span', '', vs)], () => { const next = total >= top ? low : total + 2; sfx('tap'); store.set('duo', next > 2 ? '1' : '0'); link?.send({ t: 'bots', n: Math.min(MAX_BOTS, next - humans) }); }, { 'aria-label': `แบบ ${vs} แตะเพื่อเปลี่ยน` }), swap = r.duel && host && !busy && total > 2 && button('ghost', [el('small', '', 'สลับ'), el('span', '', total > 4 ? 'ทีม' : 'คู่หู')], () => { sfx('tap'); link?.send({ t: 'pair', n: (r.pair + 1) % 3 }); }, { 'aria-label': 'สลับว่าใครอยู่ทีมเดียวกับใคร' }), ai = !r.duel && host && !busy && !resting && free > 0 && button(bots ? 'jade' : 'ghost', [el('small', '', 'เพื่อน AI'), el('span', '', bots ? `${bots} คน` : 'ไม่มี')], () => { const n = bots >= cap ? 0 : bots + 1; sfx('tap'); store.set('bots', String(n)); link?.send({ t: 'bots', n }); }, { 'aria-label': `เพื่อน AI ${bots} คน แตะเพื่อเปลี่ยนจำนวน` }); if (ai) ai.classList.add('where', 'ai'); for (const b of [size, swap]) if (b) b.classList.add('where', 'ai');
  const bar = el('section', 'lobbybar', [el('div', 'rc', [el('span', '', 'รหัสห้อง'), el('strong', '', c)]), button(free > 0 ? 'jade' : 'ghost', 'ชวนเพื่อน', () => void share(c)), ai, size, swap, lv, classPicker((k) => link?.send({ t: 'cls', cls: k })), main]);
  const [talk, says] = talkMenu(), tags = el('div', `tags${total > 2 ? ' many' : ''}${total > 4 ? ' crowd' : ''}`), e = el('main', 'lobby', [el('header', '', [button('mini', [glyph(ICON.exit)], quit, { 'aria-label': 'ออกจากห้อง' }), el('h2', '', `ปาร์ตี้ ${r.members.length}/${MAX_PARTY}`), armoryButton(() => openArmory(() => (room ? lobby() : menu()))), shopButton(() => openShop(() => (room ? lobby() : menu()))), growChip(cls, () => openGrow('m' + r.you, () => {}))]), tags, talk, titleIcon(tellTitle), says, bar]); show(e, [0, 0]); court.pad = [0, Math.max(0, innerHeight - bar.getBoundingClientRect().top) * 0.9];
  court.set((r.duel ? [...r.members].sort((a, b) => (a.side ?? 0) - (b.side ?? 0)) : r.members).map((m) => ({ key: 'm' + m.id, cls: m.cls, wear: m.wear })));
  for (const m of r.members) { const team = r.duel && m.side !== undefined && el('i', 'team', SIDES[m.side].slice(3)); const t = el('div', `who${m.id === r.you ? ' me' : ''}${r.duel && m.side !== undefined ? ` s${m.side}` : ''}`, [m.id === r.host && glyph(ICON.crown, 'crown'), el('b', '', [m.name, el('small', '', ` Lv.${m.lv}`)]), titleTag(m.title), el('span', m.on && (m.ready || m.id === r.host) ? 'ok' : '', team && (m.bot || (m.id === r.host && m.on && !m.run)) ? [team] : [team, m.bot ? 'เพื่อน AI' : !m.on ? 'เน็ตหลุด' : m.run && busy ? 'กำลังลุย' : m.id === r.host ? 'หัวหน้าห้อง' : m.ready ? 'พร้อมแล้ว' : 'ยังไม่พร้อม'])]); tags.append(t); tagEls.push({ key: 'm' + m.id, e: t }); bubble(m.id); }
  tags.style.setProperty('--n', String(Math.ceil(total / 2)));
}

let restAt = 0;
/** ปุ่มช่วงพักของถ้วย นับถอยหลังเองจนถูกเอาออกจากหน้า หัวหน้าห้องกดข้ามได้ */
function restButton(host: boolean) {
  const n = el('span', 'tick', ''), b = host ? button('gold big', ['สนามต่อไป (', n, ')'], () => { unlock(); goWide(); link?.send({ t: 'start' }); }) : el('p', 'note rest', ['สนามต่อไปเริ่มใน ', n, ' วินาที']);
  const draw = () => { n.textContent = String(Math.max(0, Math.ceil((restAt - performance.now()) / 1000))); }, t = setInterval(() => (b.isConnected ? draw() : clearInterval(t)), 250); draw(); return b;
}

// ---------- ข้อความจากห้อง ----------
function onMsg(m: ServerMsg) {
  if (!PREVIEW && !local && link?.code) inRoom(link.code);
  if (m.t === 'room') {
    if (m.phase === 'lobby' && !local && room?.stage !== m.stage) prepare(m.stage); room = m; if (m.tour?.next) restAt = performance.now() + m.tour.next; const me = m.members.find((x) => x.id === m.you)!;
    if (m.phase === 'run' && me.run) { if (run?.ended && result) leaveRun(); if (!run) startRun(m); else run.members(m.members); m.members.forEach((x) => runNames.set(x.id, x)); }
    else if (run && !run.ended) { leaveRun(); toast('รอบที่แล้วจบไปแล้ว'); lobby(); }
    else if (!run && !result && !shopping) lobby();
  } else if (m.t === 'end' && m.duel) finishDuel(m, m.duel);
  else if (m.t === 'end' && m.rank) finishRace(m, m.rank);
  else if (m.t === 'end') { if (run && !result) { result = m; const before = loadSave(), mod = room?.mod ?? 0, r = rewardOf(m.win, m.tier, room?.stage, mod), after = gain(before, r), me = runNames.get(room?.you ?? -1), round = { win: m.win, stage: room?.stage ?? 1, cls: me?.cls ?? cls, friends: [...runNames.values()].filter((x) => !x.bot && x.id !== room?.you).length, time: m.time }; putSave(after); const got = m.win ? loot(round.stage, m.tier) : null; if (got?.worn.length) link?.send({ t: 'wear', n: loadSave().wear }); prize = { r, before, after, quests: tally(round), titles: [], ...(got && { drops: got }), rec: m.win && mod ? `ชนะด้วยกติกาพิเศษ "${modOf(mod)!.name}" ได้ EXP และหยกเพิ่ม` : m.win ? note(room?.stage ?? 1, m.tier, { t: m.time, who: [...runNames.values()].filter((x) => !x.bot).map((x) => x.name), ai: [...runNames.values()].filter((x) => x.bot).length }) : '' }; prize.titles = gotText(earn([{ ...round, tier: m.tier, ai: [...runNames.values()].filter((x) => x.bot).length, hurts: hits.hurts, revives: hits.revives, mod }])); if (prize.titles.length) tellTitle(); tellGrow(); measure(m.time); if (got && run instanceof Run) run.spill(got.got.map((d) => STYLE[d.set].metal)); clearTimeout(wait); wait = window.setTimeout(results, m.win ? 5000 : 2600); } }
  else if (run) { if (m.t === 's') { if (!joined) { joined = true; if (m.s.t > 3) hits.whole = false; } perfSnap(performance.now()); hits.on(m.ev, room?.you ?? -1); } run.msg(m); } else if ((m.t === 'emote' || m.t === 'say') && room) { court.play('m' + m.id, m.t === 'emote' ? `emote${m.i}` : 'emote0'); sfx('tap'); const t = (m.t === 'emote' ? EMOTES : SAYS)[m.i]; if (t) { talks.set(m.id, { t, end: performance.now() + 3000 }); bubble(m.id); } }
}
/** จบแข่ง: รางวัลตามอันดับ เวลาที่ดีที่สุด และฉายา ไม่นับเป็นรอบล้มบอส */
let raced = 1;
function finishRace(m: Extract<ServerMsg, { t: 'end' }>, rank: Finish[]) {
  if (!run || result) return; result = m; const at = rank.findIndex((r) => r.id === room?.you), time = rank[at]?.time ?? 0, before = loadSave(), stage = (raced = room?.stage ?? 1), folk = [...runNames.values()], one = raceReward(at + 1, rank.length, time, before.lv), tour = m.tour, spot = tour?.n === CUP.rounds ? tour.rows.findIndex((x) => x.id === room?.you) + 1 : 0, more = spot ? cupReward(spot, tour!.rows.length, cupTotal(tour!.rows[spot - 1]), before.lv) : null, r = more ? { xp: one.xp + more.xp, jade: one.jade + more.jade, core: 0 } : one, champ = spot === 1 && !!more?.xp, after = gain(before, r), me = folk.find((x) => x.id === room?.you); putSave(after);
  prize = { r, before, after, quests: [], rec: [time ? noteLap(stage, time) : more?.xp ? 'สนามสุดท้ายไม่ถึงเส้นชัย จึงได้แค่โบนัสถ้วย' : 'ยังไม่ถึงเส้นชัย รอบนี้เลยไม่มีรางวัล', more?.xp ? `รวมโบนัสถ้วย +${fmt(more.xp)} EXP +${more.jade} หยก` : ''].filter(Boolean).join(' · '), titles: gotText(earn(time || champ ? [{ win: true, stage, tier: 0, cls: me?.cls ?? cls, friends: folk.filter((x) => !x.bot && x.id !== room?.you).length, ai: folk.filter((x) => x.bot).length, time, hurts: Infinity, revives: 0, mod: 0, race: { place: time ? at + 1 : 99, people: rank.length, ...(spot > 0 && { cup: more?.xp ? spot : 99 }) } }] : [])) };
  if (prize.titles.length) tellTitle(); tellGrow(); measure(m.time); clearTimeout(wait); wait = window.setTimeout(results, 2600);
}
/** จบประลอง: ได้รางวัลทั้งสองฝั่ง ฝั่งชนะได้มากกว่า ไม่นับเป็นรอบล้มบอส */
function finishDuel(m: Extract<ServerMsg, { t: 'end' }>, d: DuelEnd) {
  if (!run || result) return; result = m; if (run instanceof DuelRun) run.verdict(m); const me = d.rows.find((x) => x.id === room?.you), side = me?.side ?? 0, k = winnerOf(d), won = k < 0 ? null : k === side, before = loadSave(), r = duelReward(won, m.time, before.lv), after = gain(before, r), folk = [...runNames.values()], rivals = d.rows.filter((x) => x.side !== side && !runNames.get(x.id)?.bot).length; putSave(after);
  prize = { r, before, after, quests: [], rec: r.xp ? noteDuel(!!won) : 'จบเร็วเกินไป นัดนี้เลยไม่มีรางวัล', titles: gotText(earn(won && r.xp ? [{ win: true, stage: room?.stage ?? 1, tier: 0, cls: runNames.get(room?.you ?? -1)?.cls ?? cls, friends: folk.filter((x) => !x.bot && x.id !== room?.you).length, ai: folk.filter((x) => x.bot).length, time: m.time, hurts: Infinity, revives: 0, mod: 0, duel: { clean: !d.wins[side ? 0 : 1], rivals } }] : [])) };
  if (prize.titles.length) tellTitle(); tellGrow(); measure(m.time); clearTimeout(wait); wait = window.setTimeout(results, 4000);
}
function startRun(m: Extract<ServerMsg, { t: 'room' }>) {
  perfStart(); hits = new Hits(); joined = false; runAt = performance.now(); clearTimeout(wait); result = null; runNames = new Map(m.members.map((x) => [x.id, x])); const me = m.members.find((x) => x.id === m.you)!; show(null); ui.querySelectorAll(':scope > .ask').forEach((e) => e.remove()); // สนามต่อไปของถ้วยเริ่มเอง หน้าต่างที่เปิดค้างต้องไม่บัง
  const kit = { renderer, quality, portraits }, land = getValley(renderer, quality, m.stage); run = m.duel ? new DuelRun(kit, land, link!, m.you, me.cls, me.name, me.wear, quit) : m.race ? new RaceRun(kit, land, link!, m.you, me.cls, m.stage, me.wear, quit, m.tour ? `ถ้วยแข่ง สนาม ${m.tour.n + 1}/${CUP.rounds}` : '') : new Run(kit, land, link!, m.you, me.cls, me.name, m.stage, m.mod, me.wear, quit); run.members(m.members); run.resize(innerWidth / innerHeight); ui.append(run.hud.root); void run.awake(); const go = run;
  if (go instanceof Run && !m.race && !m.duel) { if (!heard(m.stage) && !modOf(m.mod) && STAGES[m.stage - 1].waves.length) go.open(); else remember(m.stage); go.greet(() => go.hud.say(STAGES[m.stage - 1].name + (m.tier > 1 ? ` ระดับ ${m.tier}` : '') + (modOf(m.mod) ? ` · ${modOf(m.mod)!.name}` : ''), modOf(m.mod) ? modOf(m.mod)!.text : touch ? 'นิ้วซ้ายเดิน นิ้วขวาลากหมุนกล้อง' : 'WASD เดิน ลากเมาส์หมุนกล้อง คลิกโจมตี', 3600, '', `บทที่ ${m.stage} · ${CHAPTERS[m.stage - 1].name}`)); }
  if (touch && portrait()) { const h = el('div', 'rotate', [el('div', 'phone'), el('h2', '', 'หมุนเครื่องเป็นแนวนอน'), el('p', '', 'จะเห็นสนามกว้างกว่ามาก'), button('ghost', 'เล่นแนวตั้งต่อ', () => h.remove())]); run.hud.root.append(h); }
}
/** เก็บผลวัดของรอบนี้ จบเองหรือออกกลางคันก็เก็บ */
function measure(time: number) { if (run) tricks = { forms: run.forms, combo: run.chain.best }; const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); smooth = perfEnd({ quality, scale, stage: room?.stage ?? 1, mod: modOf(room?.mod ?? 0)?.name ?? '', people: runNames.size, local, time, gpu: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 80), fight: result?.duel || run instanceof DuelRun ? [`ประลอง: ${result?.duel ? result.duel.wins.join('-') : 'ออกกลางคัน'} · ${runNames.size} คน · ${CLASSES[runNames.get(room?.you ?? -1)?.cls ?? cls].name}`] : room?.race ? [`แข่งควบ: ${result?.rank ? `ที่ ${result.rank.findIndex((x) => x.id === room?.you) + 1}/${result.rank.length} เวลา ${result.rank.find((x) => x.id === room?.you)?.time ?? 0} วิ` : 'ออกกลางคัน'} · เร่ง ${tricks.forms} ครั้ง`] : [`ผล: ${result ? (result.win ? 'ชนะ' : 'แพ้') : 'ออกกลางคัน'} · ระดับ ${result?.tier ?? room?.tier ?? 1} · ${CLASSES[runNames.get(room?.you ?? -1)?.cls ?? cls].name} Lv.${(result && prize ? prize.before : loadSave()).lv}`, hits.report(), `ร่างเซียน ${tricks.forms} ครั้ง · คอมโบสูงสุด ${tricks.combo}`] }); }
function leaveRun() { if (run && !result) measure((performance.now() - runAt) / 1000); clearTimeout(wait); run?.dispose(); run = null; }
function duelResults(r: Extract<ServerMsg, { t: 'end' }>, d: DuelEnd) {
  leaveRun(); music('calm'); const side = d.rows.find((x) => x.id === room?.you)?.side ?? 0, k = winnerOf(d), info = (id: number) => runNames.get(id) ?? room?.members.find((x) => x.id === id), next = () => { result = null; if (local) { connecting(`กำลังเข้าสู่${STAGES[(room?.stage ?? 1) - 1].name}…`); link?.send({ t: 'start' }); } else if (room) lobby(); };
  const rows = [...d.rows].sort((a, b) => +(a.side !== side) - +(b.side !== side) || b.kos - a.kos).map((x) => { const m = info(x.id), s = r.stats.find((q) => q.id === x.id); return el('li', `du s${x.side}${x.id === room?.you ? ' me' : ''}`, [el('img', '', [], { src: portraits[m?.cls ?? 'sword'], alt: '' }), el('div', '', [el('b', '', m?.name ?? 'เพื่อน'), el('small', '', x.side === side ? 'ทีมเรา' : 'คู่ต่อสู้')]), el('span', '', [el('small', '', 'ดาเมจ'), fmt(s?.dealt ?? 0)]), el('span', 'pl', [el('small', '', 'ล้มได้'), String(x.kos)])]); });
  const card = el('section', 'panel res', [el('h1', k === side ? 'win' : 'lose', k < 0 ? 'เสมอกัน' : k === side ? 'ชนะการประลอง' : 'แพ้การประลอง'), el('p', '', `ยกที่ชนะ ${d.wins[side]} – ${d.wins[side ? 0 : 1]} · ${STAGES[(room?.stage ?? 1) - 1].name}${smooth ? ` · ${smooth}` : ''}`), prize && rewardBox(prize.r, prize.before, prize.after, [...prize.titles, prize.rec]), el('ul', '', rows), el('div', 'extras', [hasPerf() && button('chip mini-link', 'ดูผลวัดความลื่นของเครื่องนี้', perfDialog)]), el('div', 'row foot', [canGrow(loadSave()) && button('jade', 'อัปเกรด', () => openGrow('me', () => {})), button('ghost', local ? 'กลับหน้าแรก' : 'ออกจากห้อง', quit), button('gold', local ? 'ประลองอีกนัด' : 'กลับห้อง', next)])]);
  show(el('main', 'result', [card])); fit(card); stand(); if (k === side) setTimeout(() => court.play('me', 'emote2'), 400);
}
function results() {
  const r = result!; if (r.duel) return duelResults(r, r.duel); leaveRun(); music('calm'); const top = Math.max(1, ...r.stats.map((s) => s.dealt)), best = r.stats.reduce((a, b) => (b.dealt > a.dealt ? b : a)), heal = r.stats.reduce((a, b) => (b.healed > a.healed ? b : a));
  const race = r.rank, mine = race ? race.findIndex((x) => x.id === room?.you) + 1 : 0, rows = race ? race.map((x, i) => { const m = runNames.get(x.id); return el('li', x.id === room?.you ? 'me' : '', [el('img', '', [], { src: portraits[m?.cls ?? 'sword'], alt: '' }), el('b', '', m?.name ?? 'เพื่อน'), el('span', '', x.time ? lapTime(x.time) : 'ไม่ถึงเส้นชัย'), el('span', `pl p${i + 1}`, `ที่ ${i + 1}`)]); }) : [...r.stats].sort((a, b) => b.dealt - a.dealt).map((s) => { const m = runNames.get(s.id), i = el('i'); i.style.width = `${(s.dealt / top) * 100}%`; return el('li', s.id === room?.you ? 'me' : '', [el('img', '', [], { src: portraits[m?.cls ?? 'sword'], alt: '' }), el('div', '', [el('b', '', m?.name ?? 'เพื่อน'), el('div', 'dm', [i])]), el('span', '', [el('small', '', 'ดาเมจ'), fmt(s.dealt)]), el('span', 'hl', [el('small', '', 'รักษา'), fmt(s.healed)]), el('em', '', s.id === best.id ? 'ตัวทำดาเมจ' : s.id === heal.id && heal.healed > 0 ? 'ผู้พิทักษ์' : '')]); });
  const tour = r.tour, done = tour?.n === CUP.rounds, spot = tour ? tour.rows.findIndex((x) => x.id === room?.you) + 1 : 0, champ = done && spot === 1 && cupTotal(tour.rows[0]) > 0, info = (id: number) => runNames.get(id) ?? room?.members.find((x) => x.id === id);
  if (tour) rows.splice(0, rows.length, ...tour.rows.map((x, i) => { const m = info(x.id), p = x.places.at(-1)!; return el('li', `cup${x.id === room?.you ? ' me' : ''}`, [el('img', '', [], { src: portraits[m?.cls ?? 'sword'], alt: '' }), el('div', '', [el('b', '', m?.name ?? 'เพื่อน'), el('small', '', x.places.map((q) => (q ? `ที่ ${q}` : '–')).join(' · '))]), el('span', 'plus', `+${cupPts(p)}`, { 'aria-label': `สนามนี้ได้ ${cupPts(p)} คะแนน` }), el('span', `pl p${i + 1}`, [String(cupTotal(x)), el('small', '', 'คะแนน')])]); }));
  const next = () => { result = null; if (local) { connecting(`กำลังเข้าสู่${STAGES[(room?.stage ?? 1) - 1].name}…`); link?.send({ t: 'start' }); } else if (room) lobby(); };
  const brag = !race && r.win && button('chip mini-link', 'แชร์ผลงานเป็นรูป', () => { brag && (brag.disabled = true); const team = r.stats.flatMap((s) => runNames.get(s.id) ?? []); bragDialog({ stage: room?.stage ?? 1, mod: modOf(room?.mod ?? 0)?.name ?? '', tier: r.tier, time: r.time, best: !!prize?.rec.startsWith('ทำลาย'), team: team.map((m) => (m.id === room?.you ? { ...m, title: loadSave().tw } : m)) }, (b) => new Promise((ok, no) => jobs.push(() => { try { ok(drawBrag(renderer, b)); } catch (e) { no(e as Error); } })), PREVIEW).catch((e) => { console.error(e); toast('สร้างรูปไม่สำเร็จ ลองอีกครั้ง'); }).finally(() => { if (brag) brag.disabled = false; }); });
  const gains = prize && rewardBox(prize.r, prize.before, prize.after, [...prize.titles, ...(prize.rec ? [prize.rec] : []), ...prize.quests.map((q) => `ภารกิจสำเร็จ: ${q.text} +${q.jade} หยก`)], cls), table = el('ul', '', rows), no = room?.stage ?? 1, fresh = !race && r.win && prize && !shardOf(prize.before.tt, no) && shardOf(loadSave().tt, no), tale = fresh && el('div', 'shard', [talk(CHAPTERS[no - 1].end, portraits), el('p', '', `ได้เศษตราแล้ว ตราเมฆา ${shards(loadSave().tt)}/${CHAPTERS.length}`)]);
  const card = el('section', `panel res${tour ? ' tour' : ''}`, [el('h1', (done ? champ : race ? mine === 1 && race[0].time : r.win) ? 'win' : 'lose', done ? (champ ? 'แชมป์ถ้วยแข่ง' : spot ? `ที่ ${spot} ของถ้วย` : 'จบถ้วยแข่ง') : race ? (race[mine - 1]?.time ? (mine === 1 ? 'ชนะเลิศ' : `เข้าที่ ${mine}`) : 'หมดเวลา') : r.win ? 'ปราบสำเร็จ' : 'พ่ายแพ้'), el('p', '', race ? `${tour ? `สนาม ${tour.n}/${CUP.rounds} ` : 'สนาม'}${STAGES[raced - 1].name}${done && race[mine - 1]?.time ? ` · เข้าที่ ${mine}` : ''}${smooth && !tour ? ` · ${smooth}` : ''}` : r.win ? `ใช้เวลา ${mmss(r.time)} นาที${tricks.combo > 9 ? ` · คอมโบสูงสุด ${fmt(tricks.combo)}` : ''}${smooth && ` · ${smooth}`}` : hits.tip(true) || 'ลองหลบวงแดงให้พ้นก่อนค่อยสวน และรีบชุบเพื่อนที่ล้ม'), !race && r.win && hits.tip(false) && el('p', '', hits.tip(false)), ...(tour ? [table, gains] : [tale, prize?.drops && lootRow(prize.drops, (a, l, up, img) => gearThumb(cls, a, l, up, img)), gains, table]), el('div', 'extras', [brag, hasPerf() && button('chip mini-link', 'ดูผลวัดความลื่นของเครื่องนี้', perfDialog)]), el('div', 'row foot', [canGrow(loadSave()) && button('jade', 'อัปเกรด', () => openGrow('me', () => {})), button('ghost', local ? 'กลับหน้าแรก' : 'ออกจากห้อง', quit), tour && !done ? restButton(local || room?.host === room?.you) : button('gold', local ? (race ? (tour ? 'แข่งถ้วยใหม่' : 'แข่งอีกรอบ') : 'ลุยอีกรอบ') : 'กลับห้อง', next)])]);
  show(el('main', 'result', [card])); fit(card); if (prize && prize.after.lv > prize.before.lv) { levelUp(ui, prize.after.lv); court.burst('me', '#ffd56a'); } if (tour && !done) prepare(room?.stage ?? 1);
  if (done) { // แท่นรับถ้วย: แชมป์อยู่กลาง ที่สองซ้าย ที่สามขวา
    const top = tour.rows.slice(0, 3), seats = top.length > 2 ? [top[1], top[0], top[2]] : top; court.set(seats.flatMap((x) => { const m = info(x.id); return m ? [{ key: 'm' + x.id, cls: m.cls, wear: m.wear }] : []; })); const k = 'm' + top[0]?.id; court.trophy(k); setTimeout(() => { court.play(k, 'emote2'); court.burst(k, '#ffd56a'); }, 400); if (champ) sfx('win'); return;
  }
  stand(); if (race ? mine === 1 : r.win) setTimeout(() => court.play('me', 'emote2'), 400);
}

// ---------- วาดภาพ ----------
function autoQ(): Quality { const s = store.get('q'); if (s === '0' || s === '1' || s === '2') return +s as Quality; const a = store.get('auto'); if (a === '0' || a === '1') return +a as Quality; const cores = navigator.hardwareConcurrency || 4, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8; return touch ? (cores <= 4 || mem <= 3 ? 0 : 1) : cores <= 2 ? 0 : 2; }
function resize() { const cap = [1, 1.5, 2][quality]; renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * scale); renderer.setSize(innerWidth, innerHeight, false); run?.resize(innerWidth / innerHeight); const p = screen?.querySelector<HTMLElement>('.panel'); if (p) fit(p); }
let tricks = { forms: 0, combo: 0 }, hits = new Hits(), joined = false, runAt = 0, odd = false, last = 0, slow = 0, frames = 0, seen = 0, since = 0, meter: HTMLElement | null = null;
/** ตัวเลขเฟรมต่อวินาทีกับระดับภาพที่ใช้อยู่ ไว้แจ้งตอนเครื่องไหนกระตุก */
function gauge(now: number) { if (!run || store.get('fps') !== '1') { meter?.remove(); meter = null; seen = 0; since = now; return; } if (!meter) { meter = el('div', 'fps', '…'); ui.append(meter); } seen++; if (now - since < 1000) return; meter.textContent = `${Math.round((seen * 1000) / (now - since))} ภาพ/วิ · ${['ต่ำ', 'กลาง', 'สูง'][quality]} ${Math.round(scale * 100)}%`; seen = 0; since = now; }
/** ป้ายชื่ออยู่เหนือหัว ถ้าคนยืนชิดกันให้ขยับป้ายออกข้างจนไม่ทับกัน */
function placeTags() {
  if (tagEls[0]?.e.parentElement?.classList.contains('crowd')) return; const l = tagEls.flatMap((t) => { const p = court.above(t.key, innerWidth, innerHeight); return p ? [{ e: t.e, x: p[0], y: p[1], w: t.e.offsetWidth + 5 }] : []; }).sort((a, b) => a.x - b.x); if (!l.length) return;
  const mid = l.reduce((a, t) => a + t.x, 0) / l.length; for (let i = 1; i < l.length; i++) l[i].x = Math.max(l[i].x, l[i - 1].x + (l[i - 1].w + l[i].w) / 2);
  const off = mid - l.reduce((a, t) => a + t.x, 0) / l.length, lo = 6 - (l[0].x - l[0].w / 2), hi = innerWidth - 6 - (l.at(-1)!.x + l.at(-1)!.w / 2), dx = l.length > 1 ? Math.max(lo, Math.min(hi, off)) : 0;
  for (const t of l) t.e.style.transform = `translate(${t.x + dx}px,${t.y}px) translate(-50%,-100%)`;
}
function loop(now: number) {
  requestAnimationFrame(loop); if (run && !run.ended && !document.hidden) perfFrame(now - last); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (document.hidden || dt <= 0) return; gauge(now);
  // เครื่องตามไม่ทันให้ลดความละเอียดลงทีละขั้น
  if (run) { frames++; slow += dt; if (slow > 2.5) { if (frames / slow < 27 && scale > 0.55 && (store.get('q') ?? 'auto') === 'auto') { scale -= 0.15; if (scale < 0.75 && quality) store.set('auto', String(quality - 1)); resize(); } frames = slow = 0; } }
  if (!run) jobs.shift()?.();
  // เงาของภาพระดับกลางวาดเฟรมเว้นเฟรม ตาแทบไม่เห็นความต่าง แต่ลดงานการ์ดจอมือถือได้มาก
  if (quality === 1) renderer.shadowMap.needsUpdate = odd = !odd;
  if (run) { run.frame(dt); renderer.render(run.scene, run.cam); } else { court.frame(dt, innerWidth, innerHeight); renderer.render(court.scene, court.cam); placeTags(); }
  if (quality && scale > 0.72) glow.apply();
}
async function boot() {
  const i = el('i'), bar = el('div', 'load', [i]); show(el('main', 'boot', [el('h1', '', 'เมฆาพันธะ'), bar, el('p', '', 'กำลังเปิดม่านเมฆ…')]));
  if (!renderer) {
    quality = autoQ(); try { renderer = new T.WebGLRenderer({ canvas, antialias: quality > 0, powerPreference: 'high-performance' }); glow = new Glow(renderer); } catch { return fatal('เครื่องนี้เปิดภาพ 3 มิติไม่ได้', 'ลองเปิดลิงก์ใน Chrome หรือ Safari รุ่นล่าสุด หรือปิดโหมดประหยัดพลังงาน', 'ลองอีกครั้ง', () => location.reload()); }
    renderer.shadowMap.enabled = quality > 0; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = quality !== 1; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); leaveRun(); fatal('ภาพหยุดทำงาน', 'เครื่องอาจมีหน่วยความจำไม่พอ โหลดใหม่แล้วกลับเข้าห้องเดิมได้', 'โหลดใหม่', () => location.reload()); });
  }
  let n = 0; const step = () => { i.style.width = `${(++n / (CLASS_IDS.length + 2)) * 100}%`; }, breathe = () => new Promise((r) => setTimeout(r, 20));
  try { await loadAll(step); } catch { return fatal('โหลดตัวละครไม่สำเร็จ', 'อินเทอร์เน็ตอาจสะดุด ลองใหม่อีกครั้ง', 'ลองอีกครั้ง', () => void boot()); }
  try { portraits = shootPortraits(renderer); step(); await breathe(); court = new Court(renderer, quality); step(); await breathe(); } catch (e) { console.error(e); return fatal('เปิดฉากไม่สำเร็จ', 'ลองโหลดใหม่ หรือเปิดใน Chrome หรือ Safari', 'โหลดใหม่', () => location.reload()); }
  resize(); addEventListener('resize', resize); let dx: number | null = null; canvas.addEventListener('pointerdown', (e) => { dx = e.clientX; }); addEventListener('pointermove', (e) => { if (dx !== null) { court.drag(e.clientX - dx); dx = e.clientX; } }); addEventListener('pointerup', () => { dx = null; }); for (const k of ['pointerdown', 'pointerup', 'click', 'touchend']) addEventListener(k, unlock); document.addEventListener('visibilitychange', () => { perfRest(); if (!document.hidden) void run?.awake(); }); addEventListener('keydown', unlock);
  if (!PREVIEW) watchInstall(); perfModel(); const past = earnPast(), old = gearPast(); menu(); if (old) toast(`ได้อุปกรณ์หรือดาวเพิ่มจากด่านที่เคยชนะ ${old} ชิ้น ดูได้ที่ปุ่มเสื้อเกราะ`); if (past.length) toast(past.length > 1 ? `ได้ฉายาจากผลงานที่ผ่านมา ${past.length} อัน` : gotText(past)[0]); if (!PREVIEW) { const take = () => takeMove(() => { tellGrow(); link?.send({ t: 'wear', n: loadSave().wear }); tellTitle(); if (!run && !room) menu(); }, toast); take(); addEventListener('hashchange', take); } last = performance.now();
  if (PREVIEW) void openChannel().then((c) => { channel = c; c?.onPeers(() => refresh(), () => { channel = null; refresh(); }); refresh(); }); requestAnimationFrame(loop);
  setTimeout(() => { if (!run && !room) prepare(wantStage()); }, 700);
}
if (import.meta.env.DEV || params.has('probe')) Object.assign(window, { mekha: { get run() { return run; }, get link() { return link; }, get court() { return court; }, get info() { return renderer.info.render; }, get room() { return room; } } });
void boot();
