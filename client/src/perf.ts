/** วัดความลื่นและเน็ตของรอบล่าสุด ไว้ให้ผู้เล่นคัดลอกไปบอกคนทำเกม ไม่ส่งไปไหนเอง */
import { $ui, button, el, mmss } from './dom';
import { store } from './store';

const TOP = 250; let gaps = new Uint32Array(TOP + 1), n = 0, sum = 0, snapAt = 0, late = 0, worst = 0, model = '';
export function perfStart() { gaps = new Uint32Array(TOP + 1); n = sum = snapAt = late = worst = 0; }
/** เวลาระหว่างเฟรม หน่วยมิลลิวินาที ช่วงที่พับจอไปไม่นับ */
export function perfFrame(ms: number) { if (ms <= 0 || ms > 1000) return; gaps[Math.min(TOP, Math.round(ms))]++; n++; sum += ms; }
/** สถานะจากห้องควรมาทุก 0.1 วิ */
export function perfSnap(now: number) { const g = now - snapAt; if (snapAt && g < 60000) { if (g > 300) late++; worst = Math.max(worst, g); } snapAt = now; }
/** พักวัดเน็ต ตอนพับจอหรือเกมหยุดรอ */
export const perfRest = () => { snapAt = 0; };

/** เฟรมต่อวินาทีเฉลี่ย และช่วงช้าที่สุด 5% */
export function rate(g: ArrayLike<number>, count: number, total: number) { let k = count * 0.05, i = g.length - 1; for (; i > 1; i--) { k -= g[i]; if (k < 0) break; } return { avg: Math.round((count * 1000) / total), low: Math.min(Math.round(1000 / i), Math.round((count * 1000) / total)) }; }
export interface About { quality: number; scale: number; stage: number; /** ชื่อกติกาพิเศษ */ mod: string; people: number; local: boolean; time: number; gpu: string; /** ผลรอบและท่าที่โดน */ fight: string[] }
/** จบรอบแล้วเก็บผลไว้ รอบที่สั้นกว่า 5 วิไม่เก็บ คืนข้อความสั้นไว้โชว์ */
export function perfEnd(a: About): string {
  if (sum < 5000) return ''; const { avg, low } = rate(gaps, n, sum), ua = navigator.userAgent, os = /(iPhone|iPad|Android|Windows NT|Mac OS X|Linux)[^;)]*/.exec(ua)?.[0] ?? '?', br = /(Line|FBAV|CriOS|EdgA?|SamsungBrowser|Firefox|Chrome|Version)\/[\d.]+/.exec(ua)?.[0] ?? '?';
  store.set('perf', [`ผลวัดเครื่อง เมฆาพันธะ`, `ภาพ: เฉลี่ย ${avg} ช่วงช้า ${low} ภาพ/วิ · ระดับ${['ต่ำ', 'กลาง', 'สูง'][a.quality]} ${Math.round(a.scale * 100)}%`, a.local ? 'เน็ต: ฝึกในเครื่อง ไม่ได้ใช้เน็ต' : `เน็ต: สะดุดเกิน 0.3 วิ ${late} ครั้ง นานสุด ${(worst / 1000).toFixed(1)} วิ`,
    `รอบ: ด่าน ${a.stage}${a.mod && ` (${a.mod})`} · ${a.people} คน · ${mmss(a.time)} นาที`, ...a.fight, `เครื่อง: ${[model, os, br].filter(Boolean).join(' · ')}`, `ชิปภาพ: ${a.gpu} · ${navigator.hardwareConcurrency || '?'} คอร์ · จอ ${innerWidth}×${innerHeight} @${+devicePixelRatio.toFixed(2)}`].join('\n'));
  perfStart(); return `ภาพเฉลี่ย ${avg} ภาพ/วิ`;
}
/** Chrome บนมือถือบอกรุ่นเครื่องได้ถ้าถาม ส่วน iPhone บอกแค่ว่าเป็น iPhone */
export function perfModel() { (navigator as { userAgentData?: { getHighEntropyValues(k: string[]): Promise<{ model?: string }> } }).userAgentData?.getHighEntropyValues(['model']).then((v) => { model = v.model ?? ''; }).catch(() => {}); }

export const hasPerf = () => !!store.get('perf');
/** ให้เห็นทุกบรรทัดก่อนคัดลอก */
export function perfDialog() {
  const t = store.get('perf') ?? '', out = el('pre', 'perf', t), msg = el('p', 'note', 'ส่งข้อความนี้ให้คนทำเกม จะได้ปรับความลื่นและความยากให้ตรง', { role: 'status' }), box = el('div', 'ask', [el('div', 'card report', [el('h2', '', 'ผลวัดรอบล่าสุด'), out, msg, el('div', 'row', [button('ghost', 'ปิด', () => box.remove()),
    button('gold', 'คัดลอก', () => { const hand = () => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(out); s?.removeAllRanges(); s?.addRange(r); msg.textContent = 'คัดลอกเองไม่ได้ กดค้างที่ข้อความแล้วเลือกคัดลอก'; }; if (!navigator.clipboard) return hand(); navigator.clipboard.writeText(t).then(() => { msg.textContent = 'คัดลอกแล้ว วางในแชตได้เลย'; }).catch(hand); })])], { role: 'dialog', 'aria-modal': 'true' })]); $ui().append(box);
}
