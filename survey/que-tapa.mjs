// Qué mallas hay adelante del auto parado frente al taller más cercano.  GPU=1 node survey/que-tapa.mjs lat lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.waitForTimeout(12000);
console.log(JSON.stringify(await p.evaluate(() => {
  const T = __T, W = __world;
  let s = null, best = 1e9;
  for (const t of W.tiles.values()) for (const q of t.stations || []) if (q.taller && Math.hypot(q.x - __car.x, q.z - __car.z) < best) (best = Math.hypot(q.x - __car.x, q.z - __car.z)), (s = q);
  const y0 = W.height(s.x, s.z), out = [];
  for (const [u, h] of [[-3.75, 1.5], [0, 4], [5, 1.5]]) {
    const [x, z] = s.point(u, 14), [x2, z2] = s.point(u, -14), d = new T.Vector3(x2 - x, 0, z2 - z).normalize();
    const R = new T.Raycaster(new T.Vector3(x, y0 + h, z), d, 0, 28);
    const hits = [];
    __scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible) try { for (const i of R.intersectObject(o, false).slice(0, 1)) { const c = []; for (let q = o; q && c.length < 4; q = q.parent) c.push(q.name || q.type); hits.push([+(14 - i.distance).toFixed(1), c.join(" < "), o.material.name || o.material.type, Object.keys(o.userData).join()]); } } catch {} });
    out.push({ u, h, hits: hits.sort((a, b) => b[0] - a[0]).slice(0, 6) });
  }
  return { y0, nivel: s.level, modelo: !!s.model, out };
}), null, 1));
await b.close();
