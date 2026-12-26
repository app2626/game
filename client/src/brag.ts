/** การ์ดผลงาน: รูปทีมหลังชนะบอส วาดในเครื่องทั้งหมด ไม่ส่งไปไหนจนกว่าผู้เล่นจะกดแชร์เอง */
import * as T from 'three';
import { STAGES } from '../../shared/data';
import type { Member } from '../../shared/protocol';
import { titleOf } from '../../shared/title';
import { sfx } from './audio';
import { $ui, button, el, mmss } from './dom';
import { asset } from './game';
import { Hero } from './gfx/hero';
import { SITE } from './move';

export interface Brag { stage: number; /** ชื่อกติกาพิเศษ */ mod: string; tier: number; time: number; /** ทำลายสถิติเดิมในรอบนี้ */ best: boolean; team: Member[] }
/** CX = กลางกลุ่มตัวละคร ซ้ายมือเว้นไว้ให้ข้อความ */
const W = 1200, H = 630, CX = 785, FAR = 11.4, BODY = "'Bai Jamjuree', 'Noto Sans Thai', sans-serif", BRUSH = "Charmonman, 'Bai Jamjuree', cursive";
/** สีของแต่ละด่าน: ฟ้าบน ฟ้าล่าง ดวงกลม ภูเขาไกล ภูเขาใกล้ เมฆ */
const SKY = [['#7c3f5e', '#f7b46a', '#fff0c4', '#a85a50', '#6d3440', '#ffd9a0'], ['#141c4d', '#5f8fd8', '#eef6ff', '#3d5fa8', '#24397a', '#bfe0ff'], ['#2a1a4a', '#e07a5c', '#ffe7c0', '#6b3a68', '#3a2350', '#ffc9b0'], ['#3f6fc4', '#d9ecff', '#ffffff', '#7fa6dc', '#5580c0', '#ffffff'], ['#130d26', '#c2491f', '#ffd08a', '#5a2434', '#2a1622', '#ff8a4a'], ['#0d4a5e', '#4fc9c0', '#eafff6', '#1f7488', '#0f4558', '#a8fff0'], ['#141a4a', '#7a76c4', '#e4dcff', '#4a4f92', '#242a5c', '#b4b2f0'], ['#4a7fc0', '#f0b98a', '#fff1c8', '#c98468', '#8f5a5e', '#ffe0a8']];

function backdrop(stage: number) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, [top, low, orb, far, near, mist] = SKY[stage - 1] ?? SKY[0];
  const sky = g.createLinearGradient(0, 0, 0, H * 0.8); sky.addColorStop(0, top); sky.addColorStop(1, low); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(CX, 250, 60, CX, 250, 430); glow.addColorStop(0, orb + 'aa'); glow.addColorStop(1, orb + '00'); g.fillStyle = glow; g.fillRect(0, 0, W, H); g.fillStyle = orb; g.beginPath(); g.arc(CX, 250, 155, 0, 7); g.fill();
  const ridge = (y: number, a: number, col: string, k: number) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, y - Math.abs(Math.sin(x / 130 + k) * a + Math.sin(x / 47 + k * 2) * a * 0.3) * (0.35 + Math.abs(x - CX) / 800)); g.lineTo(W, H); g.fill(); };
  ridge(430, 170, far, 1.3); ridge(500, 130, near, 4.1);
  g.fillStyle = mist; for (let i = 0; i < 26; i++) { const x = (i * 211) % 1260 - 30, y = 470 + ((i * 67) % 90); g.globalAlpha = 0.16; g.beginPath(); g.ellipse(x, y, 130 + ((i * 31) % 90), 24 + ((i * 13) % 20), 0, 0, 7); g.fill(); } g.globalAlpha = 1;
  return c;
}
/** ย่อตัวหนังสือจนพอดีช่อง ถ้ายังไม่พอจึงตัด */
function line(g: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, size: number, col: string, weight = 700) {
  let s = size; const set = () => { g.font = `${weight} ${s}px ${BODY}`; return g.measureText(t).width; }; while (set() > max && s > size * 0.65) s--; let u = t; while (g.measureText(u).width > max && u.length > 2) u = u.slice(0, -2).trimEnd() + '…'; g.fillStyle = col; g.fillText(u, x, y);
}
/** ต้องเรียกก่อนวาดเฟรม เพราะยืมจอเดียวกัน */
export function drawBrag(r: T.WebGLRenderer, b: Brag): HTMLCanvasElement {
  const bg = backdrop(b.stage), tex = new T.CanvasTexture(bg); tex.colorSpace = T.SRGBColorSpace; const s = new T.Scene(), n = b.team.length, many = n > 4, gap = many ? 5.1 / n : 1.24, px = 2 * FAR * Math.tan(Math.PI / 18) / H, mid = (W / 2 - CX) * px, cam = new T.PerspectiveCamera(20, W / H, 0.1, 40), sun = new T.DirectionalLight('#fff3df', 2.6);
  s.background = tex; sun.position.set(1.2, 2, 3); s.add(sun, new T.HemisphereLight('#dfe8ff', '#8a7fa8', 1.9)); cam.position.set(mid, 1.15, FAR); cam.lookAt(mid, 0.95, 0);
  const hs = b.team.map((m, i) => { const h = new Hero(m.cls, asset(m.cls), 1, m.wear), x = (i - (n - 1) / 2) * gap; h.pos.set(x, 0, many ? (i % 2) * -0.7 : Math.abs(i - (n - 1) / 2) * -0.12); h.yaw = -x * 0.14; h.play(m.cls === 'fan' || m.cls === 'qin' ? 'emote1' : 'emote2'); s.add(h.group); for (let k = 0; k < 14; k++) h.update(1 / 30); return h; });
  const size = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; r.setPixelRatio(1); r.setSize(W, H, false); r.render(s, cam); g.drawImage(r.domElement, 0, 0);
  const spots = hs.map((h) => (new T.Vector3(h.pos.x, 0, h.pos.z).project(cam).x + 1) * W / 2); for (const h of hs) h.dispose(); tex.dispose(); r.setPixelRatio(pr); r.setSize(size.x, size.y, false);
  const veil = g.createLinearGradient(0, 440, 0, H); veil.addColorStop(0, '#0b103000'); veil.addColorStop(0.35, '#0b1030d0'); veil.addColorStop(1, '#0b1030f5'); g.fillStyle = veil; g.fillRect(0, 440, W, H - 440);
  const side = g.createLinearGradient(0, 0, 470, 0); side.addColorStop(0, '#0b1030b8'); side.addColorStop(1, '#0b103000'); g.fillStyle = side; g.fillRect(0, 0, 470, H);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#ffe39a'; g.font = `700 76px ${BRUSH}`; g.fillText('ปราบสำเร็จ', 40, 112); line(g, STAGES[b.stage - 1].name, 44, 178, 380, 30, '#ffffff'); line(g, `ความยากระดับ ${b.tier}${b.mod && ` · ${b.mod}`}`, 44, 216, 380, 23, '#dfe6ff', 500);
  line(g, 'เวลาที่ใช้ (นาที)', 44, 296, 380, 21, '#dfe6ff', 500); line(g, mmss(b.time), 42, 368, 380, 76, '#ffffff'); if (b.best) line(g, 'ทำลายสถิติเดิม!', 44, 408, 380, 26, '#ffe39a');
  g.textAlign = 'center'; const wide = Math.min(280, n > 1 ? (spots[many ? 2 : 1] - spots[0]) - 12 : 400); b.team.forEach((m, i) => { const t = !many && titleOf(m.title); line(g, m.name, spots[i], many ? 530 + (i % 2) * 32 : 532, wide, many ? 24 : 28, '#ffffff'); if (t) line(g, t.name, spots[i], 563, wide, 21, t.top ? '#ffd874' : '#bfe6ff', 500); });
  g.fillStyle = '#ffffff26'; g.fillRect(40, 580, W - 80, 1); g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `700 26px ${BRUSH}`; g.fillText('เมฆาพันธะ', 40, 613); g.textAlign = 'right'; line(g, `มาลุยด้วยกัน ${new URL(SITE).host}`, W - 40, 612, 700, 20, '#dfe6ff', 500);
  return c;
}
/** ให้เห็นรูปก่อน แล้วค่อยแชร์หรือบันทึกเอง preview = หน้า claude.ai ซึ่งเปิดหน้าต่างแชร์ของเครื่องไม่ได้ */
export async function bragDialog(b: Brag, draw: (b: Brag) => Promise<HTMLCanvasElement>, preview: boolean) {
  sfx('tap'); await Promise.all([document.fonts.load(`700 66px ${BRUSH}`, 'ปราบ'), document.fonts.load(`700 28px ${BODY}`, 'กa1'), document.fonts.load(`500 21px ${BODY}`, 'กa1')]).catch(() => {});
  const c = await draw(b), data = c.toDataURL('image/jpeg', 0.9), blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9)), file = blob && new File([blob], 'mekha-win.jpg', { type: 'image/jpeg' });
  const text = `ปราบบอสด่าน${STAGES[b.stage - 1].name}สำเร็จใน ${mmss(b.time)} นาที มาลุยด้วยกัน ${SITE}`, can = !preview && !!file && !!navigator.canShare?.({ files: [file] }), touch = matchMedia('(pointer:coarse)').matches;
  const msg = el('p', 'note', can ? 'หรือกดค้างที่รูปเพื่อบันทึก' : touch ? 'กดค้างที่รูปเพื่อบันทึก แล้วส่งลงกลุ่มได้เลย' : 'คลิกขวาที่รูปเพื่อบันทึก แล้วส่งลงกลุ่มได้เลย', { role: 'status' });
  const save = () => { const a = el('a', '', '', { href: data, download: 'mekha-win.jpg' }); document.body.append(a); a.click(); a.remove(); };
  const go = can ? button('gold', 'แชร์รูป', () => { navigator.share({ files: [file!], text }).catch((e) => { if ((e as Error).name !== 'AbortError') msg.textContent = 'เปิดหน้าต่างแชร์ไม่ได้ กดค้างที่รูปเพื่อบันทึกแทน'; }); }) : !preview && button('gold', 'บันทึกรูป', save);
  const box = el('div', 'ask', [el('div', 'card brag', [el('img', '', [], { src: data, alt: text }), msg, el('div', 'row', [button('ghost', 'ปิด', () => box.remove()), go])], { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'การ์ดผลงาน' })]);
  box.addEventListener('click', (e) => { if (e.target === box) box.remove(); }); $ui().append(box);
}
