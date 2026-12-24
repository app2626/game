/** localStorage ที่ไม่พังแม้เบราว์เซอร์ปิดไว้ */
const mem = new Map<string, string>();
export const store = {
  get(k: string): string | null { try { return localStorage.getItem('mekha.' + k) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
  set(k: string, v: string) { mem.set(k, v); try { localStorage.setItem('mekha.' + k, v); } catch { /* ใช้ค่าในหน่วยความจำแทน */ } },
};
export function playerKey() {
  let k = store.get('key'); if (k && /^[0-9a-f]{32}$/.test(k)) return k;
  k = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); store.set('key', k); return k;
}
