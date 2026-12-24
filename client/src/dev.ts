import * as T from 'three';
import { Hero, loadHero } from './gfx/hero';
import type { ClassId } from '../../shared/data';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const s = new T.Scene(); s.background = new T.Color('#8d97ab');
const c = new T.PerspectiveCamera(num('fov', 20), innerWidth / innerHeight, 0.1, 100); c.position.set(num('cx', 0), num('cy', 1.1), num('cz', 8.5)); c.lookAt(num('tx', 0), num('ty', 0.88), 0);
s.add(new T.HemisphereLight('#eef2ff', '#a89aa8', 2.0)); const d = new T.DirectionalLight('#fff4e6', 2.2); d.position.set(2, 3, 3); s.add(d);
const ids = (q.get('c') ?? 'sword,bow,fan').split(',') as ClassId[], acts = (q.get('a') ?? 'idle').split(','), tt = (q.get('t') ?? '1.2').split(',').map(Number), n = Math.max(ids.length, acts.length, tt.length);
for (let i = 0; i < n; i++) {
  const id = ids[i % ids.length], act = acts[i % acts.length], h = new Hero(id, await loadHero(id)); s.add(h.group);
  h.pos.set((i - (n - 1) / 2) * num('gap', 1.15), 0, 0); h.yaw = num('yaw', 0);
  for (let k = 0; k < 40; k++) h.update(1 / 30);
  if (act === 'run') h.speed = 6; else if (act === 'down') h.down = true; else if (act === 'help') h.help = true; else if (act !== 'idle') h.play(act);
  for (let k = 0; k < tt[i % tt.length] * 60; k++) h.update(1 / 60);
}
if (q.get('hide')) s.traverse((o) => { const m = (o as T.Mesh).material as T.Material; if (m && q.get('hide')!.split(',').includes((o as T.Mesh).name || (m as any).type)) o.visible = false; });
if (q.get('dbg')) { const l: string[] = []; s.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) l.push(o.name + ':' + ((o as T.Mesh).material as any).type + ':' + JSON.stringify((o as T.Mesh).morphTargetInfluences)); }); document.title = l.join(' '); }
r.render(s, c); console.log(r.info.render.calls, r.info.render.triangles); (window as any).info = r.info.render; (window as any).ready = true;
