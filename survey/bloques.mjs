// ¿Se ve de cerca un auto dibujado con la versión de lejos? Anda por las calles a `V` km/h con la cámara de siempre (y la de la foto a 30 m) y anota en cada
// cuadro a cuántos metros de la cámara está el más cercano de los estacionados dibujados como silueta, y qué hay del tránsito sin modelo.
//   GPU=1 TURNOS_GPU=5 node survey/bloques.mjs carpeta nombre,lat,lon …      V=90  PERFIL=alta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log(n, "ERR", (e.stack || e.message).slice(0, 600)));
  p.on("console", (m) => /modelo |404|Failed/.test(m.text()) && console.log(n, m.text().slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.PERFIL || "alta"}&hora=12&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__camera && globalThis.__car && globalThis.__traffic?.graph?.edges && !__world.pending.size && !document.body.classList.contains("flying"), undefined, { timeout: 240000 }).catch(() => console.log(n, "sin terminar de cargar"));
  await p.waitForTimeout(6000);
  const r = await p.evaluate(async (V) => {
    const g = __traffic.graph, me = __car, E = [...(g.edges.values?.() || g.edges)].filter((e) => e.len > 60 && Math.hypot(e.ax - me.x, e.az - me.z) < 500).slice(0, 14);
    const H = {}, sin = {}, peor = { d: 1e9 };
    let cuadros = 0, t0 = performance.now(), antes = t0, k = 0, d = 0;
    const camara = __camera.position;
    while (k < E.length && performance.now() - t0 < 45000) {
      const t = await new Promise((ok) => requestAnimationFrame(ok)), dt = Math.min(0.1, (t - antes) / 1000);
      antes = t;
      const e = E[k];
      d += V * dt;
      if (d > e.len) { k++; d = 0; continue; }
      me.x = e.ax + e.ux * d; me.z = e.az + e.uz * d; me.h = Math.atan2(e.ux, -e.uz); me.vx = e.ux * V; me.vz = e.uz * V; me.v = V;
      if (d < 15) continue; // el salto de una calle a otra
      cuadros++;
      let min = 1e9, quien = null;
      __camera.parent?.traverseVisible?.(() => {});
      for (const m of siluetas()) for (let i = 0; i < m.count; i++) {
        const a = m.instanceMatrix.array, q = Math.hypot(a[16 * i + 12] - camara.x, a[16 * i + 14] - camara.z);
        if (q < min) (min = q), (quien = [a[16 * i + 12], a[16 * i + 14]]);
      }
      const c = min > 1e8 ? "ninguna" : 5 * Math.floor(min / 5);
      H[c] = (H[c] || 0) + 1;
      if (min < peor.d) Object.assign(peor, { d: min, quien, yo: [me.x, me.z] });
      for (const q of __traffic.cars) { const key = q.slot?.g ? (q.slot.g.model ? "con modelo" : "sin modelo: " + q.kind) : "sin lugar: " + q.kind; sin[key] = (sin[key] || 0) + 1; }
    }
    function siluetas() { const o = []; for (const t of __world.tiles.values()) { for (const c of t.barrio?.cells.values() || []) if (c.mesh?.visible) for (const m of c.parked || []) m.userData.impostor && m.visible && m.count && o.push(m); for (const c of t.neighborhood?.cells?.values() || []) for (const m of c.autos || []) m.userData.impostor && m.visible && m.count && o.push(m); } return o; }
    return { cuadros, calles: k, metros: H, peor, transito: sin };
  }, +(process.env.V || 90) / 3.6);
  console.log(n, JSON.stringify(r));
  await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 85, type: "jpeg" });
  await p.close();
}
await b.close();
process.exit();
