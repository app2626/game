/** นับว่ารอบนี้เราโดนท่าไหนบ่อย ไว้บอกวิธีหลบตอนจบรอบ และแนบในผลวัดให้คนทำเกมปรับความยาก */
import type { Ev } from '../../shared/sim';

/** ชื่อท่าที่ผู้เล่นอ่านเข้าใจ และวิธีหลบ */
export const MOVES: Record<string, [name: string, tip: string]> = {
  claw: ['ข่วน', 'ถอยออกมาหนึ่งก้าว'], ember: ['ลูกไฟ', 'เดินออกจากวงเล็ก'], charge: ['พุ่งชน', 'หลบออกด้านข้าง'],
  swipe: ['ตะปบ', 'อ้อมไปด้านหลังบอส'], leap: ['กระโดดทับ', 'วิ่งออกจากวงทันทีที่วงขึ้น'], breath: ['พ่นไฟ', 'หลบออกด้านข้างของแถบแดง'], ringOut: ['คลื่นไฟวงนอก', 'วิ่งเข้าไปชิดบอส'], ringIn: ['คลื่นไฟวงใน', 'พอวงนอกระเบิดแล้วรีบวิ่งออก'],
  tail: ['ฟาดหาง', 'อ้อมไปด้านหลังบอส'], spikes: ['หนามน้ำแข็ง', 'ยืนในช่องว่างระหว่างแนวหนาม'], blink: ['หายตัวมาโจมตี', 'ออกจากวงที่ขึ้นก่อนบอสโผล่'], moon: ['จันทร์ร่วง', 'แยกกันยืน แล้วเดินออกจากวง'], tideIn: ['คลื่นน้ำแข็งวงใน', 'วิ่งออกห่างจากบอส'], tideOut: ['คลื่นน้ำแข็งวงนอก', 'พอวงในระเบิดแล้วรีบวิ่งกลับเข้าชิดบอส'],
  lash: ['ฟาดหน้าและหลัง', 'ออกไปด้านข้างตัวมังกร'], bolts: ['สายฟ้าไล่ตาม', 'เดินต่อเรื่อยๆ อย่าหยุด'], dive: ['โฉบผ่าลาน', 'วิ่งออกจากแถบแดง'], gale: ['ลมสลับช่อง', 'ก้าวเข้าช่องที่เพิ่งโดน'], storm: ['พายุทั้งลาน', 'วิ่งเข้าเสาแสง'],
  slam: ['ทุบค้อน', 'อ้อมไปด้านหลังบอส'], meteor: ['อุกกาบาต', 'เดินออกจากวงก่อนหินตกถึงพื้น'], rift: ['แผ่นดินแยก', 'ก้าวออกด้านข้างของแถบ 3 ครั้งติดกัน'], surge: ['คลื่นลาวาสามวง', 'ก้าวเข้าวงที่เพิ่งระเบิด'], pool: ['บ่อลาวา', 'อย่ายืนแช่ เดินออกมายืนพื้นหิน'],
  stomp: ['กระทืบ', 'วิ่งออกห่างจากบอส'], jet: ['ลำน้ำกวาด', 'วิ่งวนไปทางเดียวกับลำน้ำ หรืออ้อมไปอีกฝั่ง'], tide: ['คลื่นท่วมลาน', 'วิ่งเข้าช่องว่างระหว่างสองแถบ'], crash: ['คลื่นไข่มุก', 'แยกกันทุบไข่มุกให้ครบก่อนหมดเวลา'],
};

export class Hits {
  private by = new Map<string, { n: number; v: number }>(); private move = ''; private downs = 0; private rolled = 0; private last = ''; private ups = 0;
  /** false เมื่อเน็ตหลุดหรือเข้ามากลางรอบ ตัวเลขที่นับได้จึงขาดไป */ whole = true;
  get hurts() { if (!this.whole) return Infinity; let n = 0; for (const x of this.by.values()) n += x.n; return n; }
  get revives() { return this.ups; }
  /** ในหนึ่งท่า sim ส่ง boom ก่อน แล้วตามด้วย hurt ของคนที่โดนท่านั้น */
  on(evs: readonly Ev[], you: number) {
    for (const e of evs) {
      if (e.e === 'boom') this.move = e.move;
      else if (e.e === 'hurt' && e.p === you) { const x = this.by.get(this.move) ?? { n: 0, v: 0 }; x.n++; x.v += e.v; this.by.set(this.move, x); this.last = this.move; }
      else if (e.e === 'dodge' && e.p === you) this.rolled++;
      else if (e.e === 'down' && e.p === you) this.downs++;
      else if (e.e === 'up' && e.by?.includes(you)) this.ups++;
    }
  }
  private get rank() { return [...this.by].filter(([m]) => MOVES[m]).sort((a, b) => b[1].n - a[1].n || b[1].v - a[1].v); }
  /** ท่าที่โดนบ่อยสุดและวิธีหลบ โดนครั้งเดียวถือว่าพลาดได้ ไม่ต้องเตือน เว้นแต่แพ้ */
  tip(lost: boolean) { const top = this.rank[0]; if (!top || (top[1].n < 2 && !lost)) return ''; const [name, tip] = MOVES[top[0]]; return `โดน "${name}" บ่อยสุด ${top[1].n} ครั้ง · วิธีหลบ: ${tip}`; }
  /** สำหรับผลวัด */
  report() { const r = this.rank; return `โดนท่า: ${r.length ? r.map(([m, x]) => `${MOVES[m][0]} ${x.n}`).join(' · ') : 'ไม่โดนเลย'} · กลิ้งพ้น ${this.rolled} · ล้ม ${this.downs}${this.downs && MOVES[this.last] ? ` (ท่าสุดท้ายที่โดน: ${MOVES[this.last][0]})` : ''}`; }
}
