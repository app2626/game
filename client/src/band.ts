/** วงดนตรีของเกม แต่งและสังเคราะห์สดทั้งหมด ใช้ได้ทั้งตอนเล่นจริงและตอนเรนเดอร์ออกมาตรวจ */
export type Song = 'calm' | 'fight' | 'boss' | 'fox' | 'dragon' | 'golem' | 'tortoise' | 'shade' | 'sunbird';
/** โน้ตหนึ่งตัว: เริ่มที่ช่องไหน (16 ช่องต่อห้อง) ขั้นเสียง และยาวกี่ช่อง */
type Note = [at: number, deg: number, len: number];
type Chord = [root: number, minor: 0 | 1];

const SCALE = [0, 2, 4, 7, 9];
/** ขั้นเสียงในบันไดห้าเสียง เป็นครึ่งเสียงนับจากลา (220 Hz) */
export const semi = (n: number) => SCALE[((n % 5) + 5) % 5] + Math.floor(n / 5) * 12;
const hz = (s: number) => 220 * 2 ** (s / 12);

interface Sheet { step: number; chords: Chord[]; lead: Note[][]; /** จำนวนห้องก่อนวนกลับ ห้องที่เกินทำนองจะให้เครื่องสายเดินแทน */ loop: number }
export const SHEETS: Record<Song, Sheet> = {
  // ลอยๆ ช้าๆ เหนือทะเลเมฆ
  calm: {
    step: 0.29, loop: 16, chords: [[0, 0], [-3, 1], [-7, 0], [-5, 0], [0, 0], [-8, 1], [-7, 0], [-5, 0]],
    lead: [[[0, 8, 6], [6, 7, 2], [8, 5, 7]], [[0, 4, 4], [4, 5, 4], [8, 7, 8]], [[0, 9, 6], [6, 8, 2], [8, 6, 6]], [[0, 8, 11]], [[0, 10, 6], [6, 9, 2], [8, 8, 4], [12, 7, 4]], [[0, 8, 8], [8, 7, 4], [12, 6, 4]], [[0, 5, 4], [4, 6, 4], [8, 9, 8]], [[0, 6, 12]]],
  },
  // ออกเดินทางผ่านหุบเขา
  fight: {
    step: 0.138, loop: 16, chords: [[-3, 1], [-7, 0], [0, 0], [-5, 0], [-7, 0], [-5, 0], [-3, 1], [-3, 1]],
    lead: [[[0, 9, 3], [3, 8, 1], [4, 9, 4], [8, 7, 2], [10, 8, 2], [12, 9, 4]], [[0, 10, 4], [4, 9, 2], [6, 8, 2], [8, 9, 8]], [[0, 8, 3], [3, 7, 1], [4, 8, 4], [8, 10, 4], [12, 8, 4]], [[0, 6, 4], [4, 7, 2], [6, 8, 2], [8, 6, 8]], [[0, 9, 3], [3, 10, 1], [4, 11, 4], [8, 10, 4], [12, 9, 4]], [[0, 8, 4], [4, 9, 2], [6, 10, 2], [8, 11, 8]], [[0, 9, 2], [2, 8, 2], [4, 7, 4], [8, 5, 2], [10, 6, 2], [12, 7, 4]], [[0, 4, 12]]],
  },
  // เผชิญหน้าพยัคฆ์ ซอนำ
  boss: {
    step: 0.12, loop: 16, chords: [[-3, 1], [-3, 1], [-7, 0], [-5, 0], [-3, 1], [0, 0], [2, 1], [-8, 1]],
    lead: [[[0, 4, 6], [6, 5, 2], [8, 7, 8]], [[0, 8, 2], [2, 7, 2], [4, 5, 4], [8, 4, 8]], [[0, 9, 6], [6, 8, 2], [8, 7, 4], [12, 5, 4]], [[0, 6, 8], [8, 8, 8]], [[0, 9, 4], [4, 10, 4], [8, 9, 4], [12, 8, 4]], [[0, 10, 6], [6, 8, 2], [8, 7, 8]], [[0, 6, 4], [4, 7, 4], [8, 9, 8]], [[0, 7, 4], [4, 8, 4], [8, 7, 8]]],
  },
  // มังกรเหนือเมฆ ขลุ่ยกับซอเดินคู่กัน เสียงกว้างและฮึกเหิม
  dragon: {
    step: 0.122, loop: 16, chords: [[-3, 1], [-7, 0], [-5, 0], [0, 0], [-7, 0], [-5, 0], [-8, 1], [-3, 1]],
    lead: [[[0, 5, 3], [3, 7, 1], [4, 9, 8], [12, 8, 2], [14, 9, 2]], [[0, 10, 6], [6, 9, 2], [8, 8, 8]], [[0, 7, 3], [3, 8, 1], [4, 9, 4], [8, 11, 4], [12, 10, 4]], [[0, 9, 12]], [[0, 10, 3], [3, 11, 1], [4, 10, 4], [8, 9, 4], [12, 8, 4]], [[0, 7, 4], [4, 8, 4], [8, 10, 6], [14, 9, 2]], [[0, 8, 3], [3, 7, 1], [4, 6, 4], [8, 7, 2], [10, 8, 2], [12, 6, 4]], [[0, 5, 14]]],
  },
  // ขุนพลศิลา กลองศึกหนักๆ ซอเสียงต่ำเดินทำนอง เหมือนกองทัพย่ำเท้า
  golem: {
    step: 0.128, loop: 16, chords: [[-3, 1], [-3, 1], [-8, 1], [-5, 0], [-3, 1], [-7, 0], [-8, 1], [-3, 1]],
    lead: [[[0, 4, 3], [3, 4, 1], [4, 5, 4], [8, 7, 6], [14, 5, 2]], [[0, 5, 4], [4, 4, 4], [8, 5, 8]], [[0, 6, 3], [3, 6, 1], [4, 7, 4], [8, 8, 6], [14, 7, 2]], [[0, 6, 6], [6, 5, 2], [8, 6, 8]], [[0, 9, 4], [4, 8, 2], [6, 7, 2], [8, 5, 4], [12, 7, 4]], [[0, 8, 3], [3, 7, 1], [4, 5, 4], [8, 8, 8]], [[0, 6, 2], [2, 7, 2], [4, 8, 4], [8, 6, 4], [12, 5, 4]], [[0, 4, 14]]],
  },
  // เต่าทมิฬใต้บาดาล ขลุ่ยทอดเสียงยาวเหนือพิณที่ไหลเป็นคลื่น
  tortoise: {
    step: 0.132, loop: 16, chords: [[-8, 1], [-3, 1], [-7, 0], [-5, 0], [-8, 1], [0, 0], [-7, 0], [-3, 1]],
    lead: [[[0, 6, 6], [6, 7, 2], [8, 9, 8]], [[0, 8, 3], [3, 7, 1], [4, 5, 10]], [[0, 7, 4], [4, 8, 4], [8, 10, 6], [14, 9, 2]], [[0, 8, 12]], [[0, 11, 6], [6, 10, 2], [8, 9, 4], [12, 8, 4]], [[0, 7, 4], [4, 9, 2], [6, 10, 2], [8, 8, 8]], [[0, 5, 3], [3, 7, 1], [4, 8, 4], [8, 10, 4], [12, 7, 4]], [[0, 9, 14]]],
  },
  // จอมดาบเงาในป่าไผ่ ขลุ่ยเดี่ยวสลับพิณคมๆ เว้นช่องเงียบเหมือนรอจังหวะชักดาบ
  shade: {
    step: 0.118, loop: 16, chords: [[-3, 1], [-5, 0], [-8, 1], [-3, 1], [-7, 0], [-8, 1], [2, 1], [-3, 1]],
    lead: [[[0, 9, 2], [2, 10, 1], [3, 9, 5], [10, 7, 2], [12, 8, 4]], [[0, 6, 6], [8, 8, 2], [10, 7, 2], [12, 6, 4]], [[0, 5, 3], [3, 6, 1], [4, 8, 6], [12, 9, 2], [14, 8, 2]], [[0, 7, 4], [6, 5, 2], [8, 4, 6]], [[0, 10, 2], [2, 11, 1], [3, 10, 5], [10, 8, 2], [12, 9, 4]], [[0, 8, 4], [4, 6, 4], [10, 7, 2], [12, 8, 4]], [[0, 11, 3], [3, 10, 1], [4, 9, 4], [8, 8, 2], [10, 6, 2], [12, 7, 4]], [[0, 4, 3], [3, 5, 1], [4, 4, 9]]],
  },
  // วิหคตะวันกลางทะเลทราย ซอนำเหนือกลองเดินทางไกล ขลุ่ยรับท้ายวรรค
  sunbird: {
    step: 0.122, loop: 16, chords: [[-3, 1], [-7, 0], [-5, 0], [-3, 1], [0, 0], [-5, 0], [-8, 1], [-3, 1]],
    lead: [[[0, 4, 3], [3, 5, 1], [4, 7, 4], [8, 9, 5], [14, 8, 2]], [[0, 7, 3], [3, 8, 1], [4, 7, 2], [6, 5, 2], [8, 7, 8]], [[0, 8, 3], [3, 9, 1], [4, 10, 4], [8, 9, 2], [10, 8, 2], [12, 7, 4]], [[0, 9, 10], [12, 7, 2], [14, 8, 2]], [[0, 10, 3], [3, 9, 1], [4, 10, 2], [6, 11, 6], [14, 9, 2]], [[0, 10, 4], [4, 8, 4], [8, 9, 3], [11, 8, 1], [12, 7, 4]], [[0, 5, 3], [3, 7, 1], [4, 8, 4], [8, 10, 2], [10, 8, 2], [12, 6, 4]], [[0, 7, 3], [3, 5, 1], [4, 4, 10]]],
  },
  // จิ้งจอกใต้จันทร์ ขลุ่ยนำ พิณระรัว ลึกลับกว่าเพลงพยัคฆ์
  fox: {
    step: 0.126, loop: 16, chords: [[-3, 1], [-8, 1], [-7, 0], [-3, 1], [2, 1], [-3, 1], [-7, 0], [-8, 1]],
    lead: [[[0, 9, 3], [3, 8, 1], [4, 7, 6], [12, 5, 4]], [[0, 7, 2], [2, 8, 2], [4, 9, 8]], [[0, 10, 3], [3, 9, 1], [4, 8, 4], [8, 7, 2], [10, 8, 2], [12, 5, 4]], [[0, 4, 10]], [[0, 11, 4], [4, 10, 2], [6, 9, 2], [8, 8, 8]], [[0, 9, 3], [3, 10, 1], [4, 9, 4], [8, 7, 8]], [[0, 5, 4], [4, 7, 4], [8, 8, 3], [11, 9, 1], [12, 10, 4]], [[0, 9, 6], [6, 8, 2], [8, 7, 8]]],
  },
};

export class Band {
  private noise: AudioBuffer; private string: AudioBuffer; private wet: GainNode;
  /** room คือห้องเสียงก้องที่ใช้ร่วมกันได้ มีชุดเดียวพอ เพราะกินแรงเครื่องที่สุดในวง */
  constructor(private ac: BaseAudioContext, private out: AudioNode, readonly room: AudioNode = Band.hall(ac, out)) {
    const sr = ac.sampleRate, fill = (b: AudioBuffer, f: (i: number, n: number) => number) => { for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = f(i, d.length); const dc = d.reduce((a, x) => a + x, 0) / d.length; for (let i = 0; i < d.length; i++) d[i] -= dc; } return b; }, rnd = () => Math.random() * 2 - 1;
    this.noise = fill(ac.createBuffer(1, sr, sr), rnd);
    this.wet = ac.createGain(); this.wet.connect(room);
    // สายพิณ: เสียงสั่นในวงแหวนที่ค่อยๆ ทุ้มลง
    const N = Math.round(sr / 220), ring = Float32Array.from({ length: N }, rnd); for (let i = 1; i < N; i++) ring[i] = ring[i] * 0.55 + ring[i - 1] * 0.45;
    this.string = fill(ac.createBuffer(1, sr * 2, sr), (i) => { const k = i % N, v = ring[k]; ring[k] = (v + ring[(k + 1) % N]) * 0.4985; return v * Math.min(1, i / 60); });
  }
  /** หน่วงเสียงสามเส้นวนกลับหากัน ได้หางก้องโดยใช้แรงเครื่องน้อยกว่าคอนโวลูชันมาก */
  static hall(ac: BaseAudioContext, out: AudioNode): AudioNode {
    const inn = ac.createGain(), end = ac.createGain(); end.gain.value = 0.3; end.connect(out); const taps = [0.0437, 0.0613, 0.0829].map((d) => { const l = ac.createDelay(0.2), f = ac.createBiquadFilter(), g = ac.createGain(); l.delayTime.value = d; f.type = 'lowpass'; f.frequency.value = 2900; inn.connect(l); l.connect(f).connect(g); l.connect(end); return { l, g }; });
    // แต่ละเส้นป้อนให้อีกสองเส้น ผลรวมต่อรอบไม่เกิน 0.8 จึงจางลงเสมอ
    taps.forEach((a, i) => { a.g.gain.value = 0.4; taps.forEach((b, j) => { if (i !== j) a.g.connect(b.l); }); }); return inn;
  }
  private env(t: number, up: number, hold: number, down: number, g: number) { const v = this.ac.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + up); v.gain.setValueAtTime(g, t + Math.max(up, hold)); v.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(up, hold) + down); return v; }
  private osc(type: OscillatorType, f: number, t: number, end: number) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o; }
  private hissSrc(t: number, end: number) { const s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(end); return s; }
  private band(type: BiquadFilterType, f: number, q: number) { const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  private send(n: AudioNode, wet = true) { n.connect(this.out); if (wet) n.connect(this.wet); }

  /** ดีดสาย */
  pluck(s: number, t: number, g: number, bend = 0) { const b = this.ac.createBufferSource(), v = this.ac.createGain(), f = 2 ** (s / 12); b.buffer = this.string; b.playbackRate.setValueAtTime(f * (1 - bend), t); b.playbackRate.linearRampToValueAtTime(f, t + 0.09); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + 1.9); b.connect(v); this.send(v); b.start(t); b.stop(t + 2); }
  /** สั่นเสียงที่ค่อยๆ ชัดขึ้นเมื่อลากยาว */
  private vibrato(o: OscillatorNode[], t: number, dur: number, rate: number, cents: number) { if (dur < 0.3) return; const l = this.osc('sine', rate, t, t + dur + 0.4), d = this.ac.createGain(); d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(0, t + dur * 0.3); d.gain.linearRampToValueAtTime(cents, t + dur * 0.7); l.connect(d); for (const x of o) d.connect(x.detune); }
  /** ขลุ่ยไม้ไผ่: เสียงกลมปนลมหายใจ มีสะบัดขึ้นก่อนเข้าโน้ต */
  flute(s: number, t: number, dur: number, g: number, grace = false) {
    const f = hz(s), end = t + dur + 0.25, v = this.env(t, Math.min(0.07, dur * 0.3), dur * 0.88, 0.16, g), a = this.osc('sine', f, t, end), b = this.osc('triangle', f, t, end), h = this.osc('sine', f * 2, t, end), gb = this.ac.createGain(), gh = this.ac.createGain(); gb.gain.value = 0.35; gh.gain.value = 0.16;
    if (grace) for (const [o, k] of [[a, 1], [b, 1], [h, 2]] as const) { o.frequency.setValueAtTime(f * k * 0.892, t); o.frequency.setTargetAtTime(f * k, t + 0.045, 0.018); }
    a.connect(v); b.connect(gb).connect(v); h.connect(gh).connect(v); this.vibrato([a, b, h], t, dur, 5.1, 16);
    const air = this.env(t, 0.03, dur * 0.6, 0.2, g * 0.5); this.hissSrc(t, end).connect(this.band('bandpass', Math.min(9000, f * 2.1), 3)).connect(air).connect(v); this.send(v);
  }
  /** ซอ: เสียงสีผ่านกล่องไม้ รูดเข้าหาโน้ต */
  fiddle(s: number, t: number, dur: number, g: number, from = s) {
    const f = hz(s), end = t + dur + 0.2, v = this.env(t, Math.min(0.06, dur * 0.3), dur * 0.92, 0.12, g), a = this.osc('sawtooth', hz(from), t, end), b = this.osc('sawtooth', hz(from) * 1.004, t, end); for (const [o, k] of [[a, 1], [b, 1.004]] as const) o.frequency.setTargetAtTime(f * k, t, 0.028);
    const lo = this.band('lowpass', 2600, 0.7), wood = this.band('peaking', 950, 1.4), nose = this.band('peaking', 1800, 2); wood.gain.value = 8; nose.gain.value = 5; a.connect(lo); b.connect(lo); lo.connect(wood).connect(nose).connect(v); this.vibrato([a, b], t, dur, 6, 24); this.send(v);
  }
  /** พื้นเสียงเครื่องสายคลออยู่ข้างหลัง */
  pad(s: number, t: number, dur: number, g: number, cut = 700) { const v = this.env(t, dur * 0.35, dur * 0.8, dur * 0.4, g), lo = this.band('lowpass', cut, 0.5); for (const d of [0.997, 1.003]) this.osc('sawtooth', hz(s) * d, t, t + dur * 1.25).connect(lo); lo.connect(v); this.send(v); }
  drum(t: number, f: number, g: number) { const o = this.osc('sine', f * 2.2, t, t + 0.36), v = this.ac.createGain(); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.16); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(v); this.send(v); }
  hiss(t: number, g: number, dur: number, f: number, f2 = f, q = 1.2, type: BiquadFilterType = 'bandpass') { const b = this.band(type, f, q), v = this.ac.createGain(); b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(0.03, dur * 0.25)); v.gain.exponentialRampToValueAtTime(0.001, t + dur); this.hissSrc(t, t + dur + 0.02).connect(b).connect(v); this.send(v, false); }
  tone(t: number, f: number, f2: number, dur: number, g: number, type: OscillatorType = 'sine', echo = true) { const o = this.osc(type, f, t, t + dur + 0.02), v = this.ac.createGain(); o.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.012); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v); this.send(v, echo); }
  /** ฆ้อง */
  gong(t: number, g: number) { for (const [k, w, d] of [[1, 1, 2.6], [1.48, 0.5, 2], [2.09, 0.4, 1.5], [2.93, 0.25, 0.9]]) this.tone(t, 98 * k, 95 * k, d, g * w); }

  /** เล่นช่องที่ n ของเพลง heat 1–3 คือความเดือดของบอส คืนเวลาที่ช่องนี้กินไป */
  play(song: Song, n: number, t: number, heat = 1): number {
    const S = SHEETS[song], b = n % 16, bar = Math.floor(n / 16) % S.loop, i = bar % 8, sung = bar < 8 || (song !== 'calm' && song !== 'fight' && heat > 1), [root, minor] = S.chords[i], tri = [0, minor ? 3 : 4, 7, 12], step = S.step * (song !== 'calm' && song !== 'fight' ? [1, 0.96, 0.91][heat - 1] : 1);
    if (sung) for (const [at, d, len] of S.lead[i]) if (at === b) {
      const long = len * step, hi = semi(d);
      if (song === 'fox') { this.flute(hi, t, long, 0.085, at === 0 || len >= 4); if (heat > 1) this.fiddle(hi - 12, t, long, 0.028, at ? semi(d - 1) - 12 : hi - 12); if (heat > 2) this.pluck(hi + 12, t, 0.07, 0.04); }
      else if (song === 'dragon') { this.flute(hi, t, long, 0.075, len >= 6); this.fiddle(hi - 12, t, long, 0.034, at ? semi(d - 1) - 12 : hi - 12); if (heat > 2) this.fiddle(hi, t, long, 0.026, hi); }
      else if (song === 'tortoise') { this.flute(hi, t, long, 0.08, len >= 6); this.fiddle(hi - 12, t, long, 0.03, at ? semi(d - 1) - 12 : hi - 12); if (heat > 2) this.fiddle(hi, t, long, 0.028, hi); }
      else if (song === 'shade') { this.flute(hi, t, long, 0.088, len >= 4); this.pluck(hi - 12, t, 0.1, at ? 0 : 0.05); if (heat > 1) this.fiddle(hi - 12, t, long, 0.03, at ? semi(d - 1) - 12 : hi - 12); if (heat > 2) this.pluck(hi + 12, t, 0.06, 0.03); }
      else if (song === 'sunbird') { this.fiddle(hi, t, long, 0.05, at ? semi(d - 1) : hi); this.pluck(hi - 12, t, 0.07); if (heat > 1 || len >= 5) this.flute(hi, t, long, 0.05, len >= 5); if (heat > 2) this.fiddle(hi - 12, t, long, 0.03, hi - 12); }
      else if (song === 'golem') { this.fiddle(hi - 12, t, long, 0.06, at ? semi(d - 1) - 12 : hi - 12); if (heat > 1) this.fiddle(hi, t, long, 0.026, hi); if (heat > 2) this.flute(hi + 12, t, long, 0.03); }
      else if (song === 'boss') { this.fiddle(hi, t, long, 0.05, at ? semi(d - 1) : hi); if (heat > 2) this.flute(hi + 12, t, long, 0.035); } else this.flute(hi, t, long, song === 'calm' ? 0.105 : 0.085, len >= 4 && (at === 0 || at === 8));
    }
    if (song === 'calm') {
      if (b === 0) { this.pad(root - 12, t, step * 16, 0.028); this.pad(root + tri[1], t, step * 16, 0.013); this.pad(root + 7, t, step * 16, 0.013); this.pluck(root - 12, t, 0.15); }
      // พิณกระจายคอร์ด ช่วงไม่มีขลุ่ยจะเดินถี่ขึ้น
      if (b % 4 === 2 || (!sung && b % 2 === 0 && b)) this.pluck(root + tri[[1, 2, 3, 2, 1, 3, 2, 1][(b >> 1) % 8]], t, sung ? 0.075 : 0.105);
      if (!sung && b === 12) this.pluck(root + 24, t, 0.07, 0.05); return step;
    }
    const fox = song === 'fox', dragon = song === 'dragon', golem = song === 'golem', sea = song === 'tortoise', shade = song === 'shade', dune = song === 'sunbird', boss = song === 'boss' || fox || dragon || golem || sea || shade || dune;
    if (golem) { if (b % 4 === 0) this.drum(t, 48, b % 8 ? 0.24 : 0.16); if (b === 7 || b === 15 || (heat > 1 && (b === 5 || b === 13))) this.drum(t, 128, 0.12); if (b === 4 || b === 12) this.hiss(t, 0.05, 0.12, 2400, 900); if (b === 0 && i === 4) this.gong(t, 0.06); }
    if (sea) { if (b % 2 === 0) this.pluck(root + tri[[0, 1, 2, 3, 2, 1, 2, 1][b >> 1]] + (b > 7 ? 12 : 0), t, 0.055); if (b === 0) this.hiss(t, 0.05, step * 14, 300, 1500, 0.6); if (heat > 1 && b === 12) this.drum(t, 52, 0.26); if (b === 0 && i === 4) this.gong(t, 0.055); }
    if (shade) { if (b === 6 || b === 14 || (heat > 1 && b === 10)) this.hiss(t, 0.055, 0.07, 5200, 2600, 3); if (b === 0 && i % 4 === 3) this.tone(t, 1760, 1720, 1.4, 0.016); if (heat > 1 && (b === 4 || b === 12)) this.drum(t, 74, 0.22); if (heat > 2 && b % 4 === 3) this.pluck(root + tri[(b >> 2) % 4] + 12, t, 0.05); }
    if (dune) { if (b === 3 || b === 6 || b === 11 || b === 14) this.drum(t, 150, 0.13); if (b === 10 || (heat > 1 && b === 5)) this.drum(t, 92, 0.2); if (b % 4 === 0) this.hiss(t, 0.035, 0.09, 7400, 5200); if (heat > 1 && b % 2) this.pluck(root + tri[[2, 3, 1, 2, 3, 2, 1, 0][b >> 1]] + 12, t, 0.042); if (b === 0 && i === 4) this.gong(t, 0.06); }
    if (dragon && b === 8 && heat > 1) this.pad(root + 7, t, step * 8, 0.022, 900); if (dragon && (b === 4 || b === 12)) this.drum(t, 88, 0.2);
    if (fox && b % 2 && (heat > 1 || b % 4 === 3)) this.pluck(root + tri[[3, 1, 2, 0][(b >> 1) % 4]] + 12, t, 0.045);
    if (b === 0 || b === 8 || (boss && (b === 3 || b === 11)) || (heat > 2 && b === 14)) this.drum(t, 62, b ? 0.32 : 0.42); if (b === 6 || (boss && b === 14)) this.drum(t, 105, 0.17); if (b % 4 === 2) this.hiss(t, 0.04, 0.05, 6200); if (heat > 1 && b % 2) this.hiss(t, 0.022, 0.035, 8200);
    if (boss && b === 0 && i === 0) this.gong(t, 0.07); if (b === 0) this.pad(root - 12, t, step * 16, boss ? 0.04 : 0.024, boss ? 520 : 650);
    if (b % 2 === 0) this.pluck(root + (b % 8 === 6 ? -5 : -12), t, 0.12); if (b % 4 === 1 || b % 4 === 3) this.pluck(root + tri[(b >> 1) % 4], t, sung ? 0.05 : 0.09);
    // ช่วงขลุ่ยพัก พิณรับทำนองต่อในเสียงสูง
    if (!sung) for (const [at, d] of S.lead[i]) if (at === b) this.pluck(semi(d), t, 0.13, at === 0 ? 0.05 : 0);
    return step;
  }
}
