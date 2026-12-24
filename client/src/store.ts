/** localStorage ที่ไม่พังแม้เบราว์เซอร์ปิดไว้ */
const mem = new Map<string, string>();
export const store = {
  get(k: string): string | null { try { return localStorage.getItem('mekha.' + k) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
  /** เบราว์เซอร์นี้จำค่าข้ามการปิดหน้าได้ไหม */
  get keeps() { try { localStorage.setItem('mekha.?', '1'); localStorage.removeItem('mekha.?'); return true; } catch { return false; } },
  set(k: string, v: string) { mem.set(k, v); try { localStorage.setItem('mekha.' + k, v); } catch { /* ใช้ค่าในหน่วยความจำแทน */ } },
};
/** กุญแจกลับเข้าห้องเดิม แยกตามช่องทาง เพราะห้องบน claude.ai คนในห้องมองเห็นกุญแจนี้ได้ */
export function playerKey(slot = 'key') {
  let k = store.get(slot); if (k && /^[0-9a-f]{32}$/.test(k)) return k;
  k = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); store.set(slot, k); return k;
}
