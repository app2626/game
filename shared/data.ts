/** ตัวเลขทั้งหมดของเกม ปรับสมดุลที่ไฟล์นี้ที่เดียว */
export type ClassId = 'sword' | 'bow' | 'fan' | 'qin' | 'spear' | 'brush';
export type SkillKey = 's1' | 's2' | 's3';
export type ActKey = 'atk' | SkillKey | 'dodge' | 'form';
/** pearl = ไข่มุกพลังของเต่าทมิฬ อยู่กับที่และไม่โจมตี */
export type MobKind = 'leaf' | 'lantern' | 'wolf' | 'pearl';
export type EnemyKind = MobKind | 'boss';

export interface SkillDef { name: string; cd: number; hint: string }
export interface ClassDef {
  name: string; role: string; hp: number; atk: number; range: number; blurb: string;
  skills: Record<SkillKey, SkillDef>;
}

/** คนต่อห้อง รวมเพื่อน AI: จำกัดจากขนาดข้อมูลของห้องบน claude.ai และจำนวนตัวละครที่มือถือวาดไหว */
export const MAX_PARTY = 8;
/** เพื่อน AI สูงสุดที่ขอได้ มีสายละหนึ่งคน จึงไม่ซ้ำหน้ากัน */
export const MAX_BOTS = 4;
export const CLASS_IDS: ClassId[] = ['sword', 'bow', 'fan', 'qin', 'spear', 'brush'];
export const CLASSES: Record<ClassId, ClassDef> = {
  sword: {
    name: 'หลิงเซวีย', role: 'กระบี่', hp: 1200, atk: 60, range: 3.6, blurb: 'ประชิด อึดที่สุด กันดาเมจให้เพื่อน',
    skills: {
      s1: { name: 'พุ่งฟัน', cd: 6, hint: 'พุ่งไปข้างหน้าแล้วฟันทุกตัวในแนว' },
      s2: { name: 'ม่านกระบี่', cd: 14, hint: 'ทีมรับดาเมจน้อยลง 30% นาน 4 วิ' },
      s3: { name: 'กระบี่พันเงา', cd: 40, hint: 'เรียกกระบี่นับพันถล่มรอบเป้าหมาย' },
    },
  },
  bow: {
    name: 'ไป๋ลู่', role: 'ธนู', hp: 900, atk: 70, range: 16, blurb: 'ระยะไกล แรงที่สุด แต่ตัวบาง',
    skills: {
      s1: { name: 'ศรสามดอก', cd: 6, hint: 'ยิงสามดอกติดกันใส่เป้าหมาย' },
      s2: { name: 'ฝนศร', cd: 12, hint: 'ฝนลูกศรลงเป็นวงกว้าง' },
      s3: { name: 'ศรดาวตก', cd: 40, hint: 'ดาวตกลงใส่เป้าหมาย แรงมาก' },
    },
  },
  fan: {
    name: 'อวิ๋นซี', role: 'พัด', hp: 1000, atk: 56, range: 9, blurb: 'รักษาเพื่อนและเพิ่มพลังให้ทีม',
    skills: {
      s1: { name: 'สายลมเยียวยา', cd: 10, hint: 'ฟื้น HP 20% ให้เพื่อนรอบตัว' },
      s2: { name: 'พายุหมุน', cd: 12, hint: 'ดูดลูกน้องมารวมแล้วระเบิด' },
      s3: { name: 'บัวสวรรค์', cd: 45, hint: 'ฟื้น 50% ทั้งทีม และแรงขึ้น 20% นาน 8 วิ' },
    },
  },
  qin: {
    name: 'โม่อิน', role: 'พิณ', hp: 1000, atk: 62, range: 11, blurb: 'คุมจังหวะบอส และสร้างเกราะให้ทีม',
    skills: {
      s1: { name: 'สายพันธนาการ', cd: 9, hint: 'มัดลูกน้องรอบเป้าหมาย 2.5 วิ บอสเดินช้าลง' },
      s2: { name: 'เกราะทำนอง', cd: 15, hint: 'เกราะรับดาเมจแทน 18% ของ HP ทั้งทีม นาน 6 วิ' },
      s3: { name: 'เพลงหยุดฟ้า', cd: 45, hint: 'บอสและลูกน้องหยุดออกท่าใหม่ 3 วิ' },
    },
  },
  spear: {
    name: 'ลี่หยา', role: 'ทวน', hp: 1100, atk: 60, range: 5.4, blurb: 'แทงทะลุแถว และเจาะเกราะให้ทั้งทีมตีแรงขึ้น',
    skills: {
      s1: { name: 'ทะลวงเกราะ', cd: 9, hint: 'แทงเป็นแนวยาว ตัวที่โดนรับดาเมจจากทั้งทีมเพิ่ม 15% นาน 6 วิ' },
      s2: { name: 'มังกรสะบัดหาง', cd: 11, hint: 'กวาดรอบตัวสองครั้ง ลูกน้องกระเด็นและชะงัก' },
      s3: { name: 'ทวนผ่าสวรรค์', cd: 42, hint: 'กระโดดพ้นดาเมจ แล้วทวนยักษ์ปักลงใส่เป้าหมาย เจาะเกราะทุกตัวในวง' },
    },
  },
  brush: {
    name: 'เหวินฮว่า', role: 'พู่กัน', hp: 1050, atk: 60, range: 10, blurb: 'วาดอสูรหมึกมาช่วยสู้ และขังศัตรูในสระหมึก',
    skills: {
      s1: { name: 'สระหมึก', cd: 10, hint: 'สาดสระหมึกค้างบนพื้น 5 วิ ศัตรูในสระเดินช้าลงครึ่งหนึ่งและโดนกัดกร่อน' },
      s2: { name: 'พยัคฆ์หมึก', cd: 16, hint: 'วาดเสือหมึกออกมาไล่กัดศัตรูเอง 8 วิ ลูกน้องที่โดนกัดชะงัก' },
      s3: { name: 'มังกรหมึกทะยาน', cd: 42, hint: 'ปล่อยมังกรหมึกพุ่งทะลุแนวยาวตรงหน้า ศัตรูที่รอดเดินช้าลง' },
    },
  },
};
/** สายพู่กัน: สระหมึก (แต่ละจังหวะแรงเท่าไร ทุกกี่วินาที) เสือหมึก (อยู่นานเท่าไร กระโจนทุกกี่วินาที ออกห่างเจ้าของได้แค่ไหน) และมังกร */
export const INK = { pool: { r: 4, time: 5, gap: 0.5, mul: 0.3 }, beast: { time: 8, gap: 0.8, mul: 0.5, leash: 15, fly: 0.28, stun: 0.35 }, dragon: { len: 16, w: 6, at: [0.75, 1, 1.25, 1.5], mul: 1.7, slow: 3 } } as const;
/** สายทวน: เกราะแตกแล้วรับดาเมจเพิ่มเท่าไร นานแค่ไหน (ทวนสองคนไม่ซ้อนกัน แค่ต่อเวลา) รัศมีกวาด ระยะผลัก และเวลาชะงัก */
export const CRACK = 0.15, CRACK_TIME = 6, SWEEP = { r: 4.6, push: 3, stun: 0.9 }, LEAP = 1;
/** สายพิณ: เวลามัด ความเร็วบอสที่เหลือ เกราะ และเวลาหยุดของไม้ตาย */
export const BIND = 2.5, BOSS_SLOW = 0.5, SHIELD = 0.18, SHIELD_TIME = 6, STILL = 3;

/** ร่างเซียน: ตีโดนศัตรู โดนตี หรือชุบเพื่อน จะได้ปราณ เต็ม 100 แล้วกดแปลงร่างได้
 *  gap คือเวลาขั้นต่ำระหว่างการได้ปราณจากการตี สายที่ตีโดนหลายตัวพร้อมกันจะได้ไม่เร็วเกินสายอื่น */
export const FORM = { hit: 1.5, gap: 0.3, hurt: 2, save: 25, time: 8, atk: 1.5, r: 5, burst: 2 };

export const SPEED = 6;
export const ATK_CD = 0.6;
export const DODGE_CD = 3;
export const DODGE_IFRAME = 0.4;
export const DODGE_DIST = 5;
export const DASH_DIST = 6;
export const CRIT = 0.1;
export const CRIT_MUL = 1.5;
export const REVIVE_TIME = 3;
export const REVIVE_HP = 0.4;
export const REVIVE_RANGE = 2.6;
/** ไม่โดนตีครบ REGEN_WAIT วิ จะฟื้น REGEN ของ HP สูงสุดต่อวินาที */
export const REGEN_WAIT = 4;
export const REGEN = 0.015;
export const RUN_LIMIT = 20 * 60;
/** ระยะเผื่อให้คนเน็ตช้า: วงแดงระเบิดช้ากว่าที่เห็นบนจอเล็กน้อย */
export const GRACE = 0.12;

export interface MobDef { name: string; hp: number; dmg: number; speed: number; radius: number }
export const MOBS: Record<MobKind, MobDef> = {
  leaf: { name: 'ภูตใบไม้', hp: 800, dmg: 24, speed: 3.4, radius: 0.6 },
  lantern: { name: 'ภูตโคมไฟ', hp: 600, dmg: 28, speed: 2.6, radius: 0.6 },
  wolf: { name: 'หมาป่าหิน', hp: 1100, dmg: 45, speed: 4.2, radius: 0.9 },
  pearl: { name: 'ไข่มุกพลัง', hp: 300, dmg: 0, speed: 0, radius: 1.1 },
};
export const BOSS = {
  name: 'พยัคฆ์เถ้าอัคคี', hp: 28600, speed: 4.2, radius: 2.4,
  phases: [0.7, 0.35] as const,
  swipe: { warn: 1.2, dmg: 130, r: 8, half: Math.PI / 3 },
  leap: { warn: 1.4, dmg: 170, r: 6 },
  breath: { warn: 1.5, dmg: 190, len: 24, w: 5.4 },
  ringOut: { warn: 1.6, dmg: 170, r0: 6, r1: 19 },
  ringIn: { warn: 1.3, dmg: 170, r: 6.5 },
};
/** จิ้งจอกเก้าหาง เน้นอ่านช่องว่างและแยกกันยืน ต่างจากพยัคฆ์ที่เน้นออกจากวง */
export const FOX = {
  name: 'จิ้งจอกจันทราเก้าหาง', hp: 28600, speed: 4.8,
  tail: { warn: 1.3, dmg: 130, r: 7, half: 1.9 },
  spikes: { warn: 1.4, dmg: 150, len: 22, w: 2, n: 5, gap: 0.5 },
  blink: { warn: 1.25, dmg: 150, r: 5 },
  moon: { warn: 1.6, dmg: 160, r: 3.4 },
  tideIn: { warn: 1.5, dmg: 170, r: 6.5 },
  tideOut: { warn: 1.4, dmg: 170, r0: 6, r1: 19 },
};
/** มังกรเมฆา เน้นขยับไม่หยุด: สายฟ้าไล่ตาม พุ่งผ่าลาน ลมเป็นช่องสลับ และตาพายุที่ย้ายที่ */
export const DRAGON = {
  name: 'มังกรเมฆาอัสนี', hp: 25300, speed: 4.6,
  /** กวาดหน้าและหลังพร้อมกัน ข้างลำตัวปลอดภัย */
  lash: { warn: 1.3, dmg: 130, r: 9, half: 0.85 },
  /** ผ่าลงที่เท้าทุกคนซ้ำๆ */
  bolts: { warn: 1.2, dmg: 110, r: 2.8, n: 4, gap: 0.7 },
  dive: { warn: 1.5, dmg: 170, w: 6 },
  /** ช่องลม แล้วสลับช่อง */
  gale: { warn: 1.6, again: 1.4, dmg: 150, w: 4, pitch: 7.8 },
  /** ทั้งลานโดน ยกเว้นในตาพายุ */
  storm: { warn: 2.6, again: 2, dmg: 170, eye: 4.6, n: 3 },
};
/** ขุนพลศิลา เน้นแย่งพื้นที่: อุกกาบาตทิ้งบ่อลาวาไว้บนลาน รอยแยกวิ่งใส่ทุกคน และคลื่นลาวาสามวงไล่ออกไป */
export const GOLEM = {
  name: 'ขุนพลศิลาอเวจี', hp: 25300, speed: 3.6,
  /** ทุบค้อนลงข้างหน้า ด้านหลังปลอดภัย */
  slam: { warn: 1.3, dmg: 150, r: 5.6, ahead: 4 },
  /** ตกใส่ทุกคน กับจุดสุ่มอีก more จุด */
  meteor: { warn: 1.6, dmg: 140, r: 3.1, more: 3 },
  rift: { warn: 1.3, dmg: 140, len: 26, w: 3, n: 3, gap: 1 },
  /** วงใน วงกลาง วงนอก ทีละวง ก้าวเข้าวงที่เพิ่งระเบิดแล้วปลอดภัย */
  surge: { warn: 1.6, again: 1.3, dmg: 170, r: [6.5, 12.5] as const },
};
/** บ่อลาวาที่ค้างบนลาน: ยืนแช่แล้วโดนเป็นจังหวะ */
export const POOL = { r: 2.6, time: 7, dmg: 40, every: 0.8, max: 8 };
/** เต่าทมิฬ เน้นแยกกันทำงาน: ลำน้ำกวาดรอบตัว คลื่นใหญ่ที่เหลือช่องให้ยืน และหดเข้ากระดองจนกว่าจะทุบไข่มุกครบ */
export const TORTOISE = {
  name: 'เต่าทมิฬเจ้าบาดาล', hp: 23000, speed: 3.3,
  /** กระทืบรอบตัว */
  stomp: { warn: 1.3, dmg: 165, r: 6.8 },
  /** ลำน้ำกวาดไปทีละก้าว n ก้าว ก้าวละ step เรเดียน ช่วงสุดท้ายงูที่หางพ่นด้านหลังด้วย ยืนใกล้โดนได้หลายก้าว */
  jet: { warn: 1.2, dmg: 100, len: 40, w: 4, n: 6, gap: 0.5, step: 0.42 },
  /** ท่วมทั้งลานเว้นช่องกว้าง gap แล้วซัดอีกครั้งจากด้านข้าง */
  tide: { warn: 2.3, again: 1.9, dmg: 180, gap: 5.4 },
  /** หดเข้ากระดองตอนเปลี่ยนช่วง: เหลือไข่มุกเมื่อหมดเวลาโดนทั้งลานตามจำนวนลูก ทุบครบบอสมึน */
  shell: { time: 15, warn: 3, dmg: 100, soak: 0.12, stun: 4.5, at: 12 },
};
/** จอมดาบเงา เน้นช่วยกันยืน: ฟันหน้าแล้วย้อนหลัง ดาบบินกากบาท แถวดาบเดินข้ามลาน และผนึกที่ต้องมีคนยืนให้ครบทุกวง */
export const SHADE = {
  name: 'จอมดาบเงาไร้นาม', hp: 25000, speed: 4.4,
  /** ฟันกว้างข้างหน้า ช่วง 2 ขึ้นไปตวัดกลับไปข้างหลังทันที */
  cleave: { warn: 1.3, again: 1, dmg: 195, r: 10, half: 1.3 },
  /** ดาบสองเล่มไขว้กันที่เท้าคนส่วน share ของทีม */
  cross: { warn: 1.35, dmg: 190, len: 18, w: 2.4, share: 0.75 },
  /** แถวดาบไล่จากขอบหนึ่งไปอีกขอบ ก้าวเข้าแถวที่เพิ่งปักแล้วปลอดภัย */
  march: { warn: 1.5, dmg: 190, rows: 6, gap: 0.8 },
  /** วงผนึก: ต้องมีคนยืนอย่างน้อยวงละคนตอนหมดเวลา ครบแล้วบอสถูกตรึง ขาดวงไหนโดนทั้งลาน */
  seal: { time: 5.5, dmg: 260, r: 2.6, at: 9, stun: 4.5 },
};
/** จำนวนวงผนึกตามคนที่ยังยืนอยู่: คนเดียว 1 วง แปดคน 5 วง เหลือคนไว้ตีบอสเสมอเมื่อเล่นสามคนขึ้นไป */
export const sealCount = (n: number) => 1 + Math.floor(Math.max(1, n) / 2);
/** วิหคตะวัน เน้นยืนรวมกัน: ปีกกวาดสองข้าง ขนนกรัศมีที่สลับช่อง แสงผลาญที่ต้องหลบหลังเสาหิน และตะวันร่วงที่ต้องช่วยกันรับ */
export const SUNBIRD = {
  name: 'วิหคตะวันสามขา', hp: 24500, speed: 4.8,
  /** ปีกฟาดซ้ายและขวาพร้อมกัน ข้างหน้าและข้างหลังปลอดภัย */
  wing: { warn: 1.3, dmg: 195, r: 10.5, half: 0.95 },
  /** ขนนกพุ่งเป็นรัศมี n แนว แล้วหมุนมาลงในช่องที่เคยว่าง */
  plume: { warn: 1.5, again: 1.15, dmg: 185, len: 26, w: 2.6, n: 7 },
  /** บินไปกลางลานแล้วเปล่งแสงทั้งลาน เหลือเงาหลังเสา n ต้น เสาอยู่ห่างกลางลาน at เงากว้างข้างละ half เรเดียน */
  glare: { warn: 3.2, dmg: 260, n: 3, at: 5, half: 0.34 },
  /** ตะวันดวงเล็กร่วงลงวงเดียว ดาเมจรวม dmg ต่อคนที่ยังยืนอยู่ แบ่งเท่ากันให้ทุกคนที่อยู่ในวง ต้องมีคนอย่างน้อย need ของทีม คนที่ไม่ช่วยโดน miss */
  sun: { time: 5.5, dmg: 70, miss: 210, r: 4, need: 0.75, stun: 4.5 },
};
/** จำนวนคนที่ต้องช่วยกันรับตะวัน */
export const sunNeed = (n: number) => Math.max(1, Math.ceil(n * SUNBIRD.sun.need));
/** ด่านให้เลือก ทุกด่านใช้เส้นทางและลานบอสรูปเดียวกัน ต่างที่ฉาก ลำดับศัตรู และบอส */
export type Foe = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const FOES: Record<Foe, { name: string; task: string }> = {
  1: { name: BOSS.name, task: 'ปราบพยัคฆ์เถ้าอัคคี' }, 2: { name: FOX.name, task: 'ปราบจิ้งจอกจันทราเก้าหาง' }, 3: { name: DRAGON.name, task: 'ปราบมังกรเมฆาอัสนี' }, 4: { name: GOLEM.name, task: 'ปราบขุนพลศิลาอเวจี' }, 5: { name: TORTOISE.name, task: 'ปราบเต่าทมิฬเจ้าบาดาล' }, 6: { name: SHADE.name, task: 'ปราบจอมดาบเงาไร้นาม' }, 7: { name: SUNBIRD.name, task: 'ปราบวิหคตะวันสามขา' },
};
/** foes = บอสที่ต้องสู้ตามลำดับ bonus = ตัวคูณ EXP และหยก ด่านที่ไม่มีระลอกเริ่มหน้าลานบอสเลย */
export interface StageDef { name: string; boss: string; blurb: string; foes: Foe[]; bonus: number; waves: MobKind[][]; /** ศัตรูมาเป็นฝูง: ตัวคูณจำนวน HP และดาเมจต่อตัว */ horde?: { n: number; hp: number; dmg: number } }
export const STAGES: StageDef[] = [
  { name: 'หุบเขาใบไม้แดง', boss: BOSS.name, blurb: 'บอสพ่นไฟและกระโดดทับ ออกจากวงให้ทัน', foes: [1], bonus: 1, waves: [['leaf', 'leaf', 'lantern'], ['leaf', 'wolf', 'lantern'], ['wolf', 'leaf', 'wolf', 'lantern']] },
  { name: 'ทะเลสาบจันทร์เยือกแข็ง', boss: FOX.name, blurb: 'บอสหายตัวและปักหนามน้ำแข็ง ยืนในช่องว่าง แยกกันยืน', foes: [2], bonus: 1, waves: [['wolf', 'leaf', 'leaf'], ['lantern', 'leaf', 'wolf'], ['wolf', 'lantern', 'wolf', 'leaf']] },
  { name: 'ศึกสองอสูร', boss: 'พยัคฆ์ แล้วต่อด้วยจิ้งจอก', blurb: 'เจอบอสทันที ล้มตัวแรกแล้วพักสั้นๆ ก่อนตัวที่สองลงมา', foes: [1, 2], bonus: 1.5, waves: [] },
  { name: 'ยอดเขาเหนือเมฆ', boss: DRAGON.name, blurb: 'สายฟ้าไล่ตามและพายุทั้งลาน ขยับตลอดและวิ่งเข้าตาพายุ', foes: [3], bonus: 1, waves: [['lantern', 'leaf', 'leaf'], ['wolf', 'lantern', 'leaf'], ['wolf', 'lantern', 'wolf', 'leaf']] },
  { name: 'หุบเหวลาวาราตรี', boss: GOLEM.name, blurb: 'ศัตรูมาเป็นฝูงใหญ่ บอสทิ้งบ่อลาวาไว้บนลาน อย่ายืนแช่', foes: [4], bonus: 1, waves: [['leaf', 'leaf', 'leaf', 'lantern'], ['leaf', 'leaf', 'wolf', 'leaf', 'lantern'], ['wolf', 'leaf', 'leaf', 'lantern', 'leaf']], horde: { n: 1.7, hp: 0.5, dmg: 0.6 } },
  { name: 'วังบาดาลมรกต', boss: TORTOISE.name, blurb: 'บอสหดเข้ากระดอง แยกกันทุบไข่มุกให้ครบก่อนหมดเวลา', foes: [5], bonus: 1, waves: [['leaf', 'lantern', 'leaf'], ['wolf', 'leaf', 'lantern'], ['wolf', 'lantern', 'wolf', 'leaf']] },
  { name: 'ป่าไผ่จันทร์ดับ', boss: SHADE.name, blurb: 'บอสกางวงผนึก แบ่งกันไปยืนให้ครบทุกวงก่อนหมดเวลา', foes: [6], bonus: 1, waves: [['leaf', 'leaf', 'lantern'], ['wolf', 'lantern', 'leaf'], ['wolf', 'leaf', 'lantern', 'wolf']] },
  { name: 'นครทรายตะวันลับ', boss: SUNBIRD.name, blurb: 'ตะวันร่วงให้ยืนรวมกันในวงเดียว แสงผลาญให้หลบหลังเสา', foes: [7], bonus: 1, waves: [['leaf', 'leaf', 'lantern'], ['wolf', 'leaf', 'wolf'], ['lantern', 'wolf', 'leaf', 'lantern']] },
];
/** ความยาก 10 ระดับ: เลเวลที่ปลดล็อก ตัวคูณศัตรู และรางวัลเมื่อชนะ */
export const TIERS = [
  { lv: 1, boss: 1, mob: 1, xp: 800, jade: 100, core: 1 }, { lv: 6, boss: 2, mob: 1.8, xp: 1500, jade: 160, core: 1 },
  { lv: 11, boss: 3.4, mob: 3, xp: 2500, jade: 240, core: 2 }, { lv: 16, boss: 5.6, mob: 4.8, xp: 4000, jade: 350, core: 2 },
  { lv: 21, boss: 8.8, mob: 7.3, xp: 6500, jade: 480, core: 3 }, { lv: 31, boss: 14.5, mob: 13, xp: 10000, jade: 650, core: 3 },
  { lv: 41, boss: 30, mob: 22, xp: 16000, jade: 850, core: 4 }, { lv: 56, boss: 53, mob: 37, xp: 24000, jade: 1100, core: 4 },
  { lv: 71, boss: 87, mob: 58, xp: 34000, jade: 1400, core: 5 }, { lv: 86, boss: 140, mob: 88, xp: 46000, jade: 1800, core: 6 },
];
/** HP ศัตรูตามจำนวนคน ปาร์ตี้ใหญ่มีคนรักษาและเสริมพลังกัน จึงเพิ่มมากกว่าจำนวนหัวนิดหน่อย */
export const partyScale = (n: number) => 1 + 0.95 * (Math.max(1, Math.min(MAX_PARTY, n)) - 1);
/** HP ลูกน้องต่อตัว: เกินสี่คนจำนวนตัวเพิ่มช้าลง จึงเพิ่มให้พอดีกับจำนวนคนแทน */
export const mobScale = (n: number) => (n <= 4 ? partyScale(n) : (partyScale(4) * waveSize(4) * Math.min(MAX_PARTY, n)) / 4 / waveSize(n));
/** ดาเมจศัตรูตามจำนวนคน มาน้อยไม่มีใครช่วยชุบหรือรักษา จึงโดนเบาลง มาเกินสี่มีคนรักษาหลายคนช่วยกัน จึงโดนหนักขึ้น */
export const hurtScale = (n: number) => [0.65, 0.8, 1, 1, 1.25, 1.45, 1.65, 1.8][Math.max(1, Math.min(MAX_PARTY, n)) - 1];
/** เวลาพักระหว่างบอสสองตัว */
export const BREAK = 6;
/** ห้าคนขึ้นไปเพิ่มทีละตัว มือถือจะได้ไม่ต้องวาดศัตรูเต็มจอ */
export const waveSize = (n: number) => (n <= 4 ? 6 + 2 * (n - 1) : 8 + n);
export const HORDE_MAX = 24;
/** ท่าที่เล็งใส่ทุกคน เล็งพร้อมกันได้ไม่เกินเท่านี้ ลานจะได้ยังเหลือที่ยืน */
export const AIMED = 5;

export const SAYS = ['ช่วยด้วย!', 'หลบ!', 'รวมกัน', 'เก่งมาก!', 'รอแป๊บ', 'ลุยเลย!', 'ขอโทษที', 'ขอบคุณนะ'];
export const EMOTES = ['โบกมือ', 'คารวะ', 'ดีใจ', 'รำกระบี่'];
