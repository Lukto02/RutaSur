// Calzadas que se enciman en planta con distinta altura: el borde de una adentro (1,5 m o más) de otra. Los pasos de verdad
// (más de 3,5 m) no cuentan. Imprime cuántos metros de borde por diferencia y los peores lugares.
//   PUERTO=5245 node survey/encimadas.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const q of process.argv.slice(2)) {
  const [n, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
  const ok = await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.roads, undefined, { timeout: 150000 }).catch(() => 0);
  if (!ok) { console.log(n, "SIN MEDIR"); await p.close(); continue; }
  console.log(n, await p.evaluate(async () => {
    const { deckAt } = await import("/src/calles/rasante.js"), H = {}, peor = [], vistos = new Set();
    for (const t of new Set([__world.tile(__car.x, __car.z)])) for (const r of t.roads) {
      const L = r.lengthM || Math.hypot(r[2] - r[0], r[3] - r[1]), dx = (r[2] - r[0]) / L, dz = (r[3] - r[1]) / L;
      for (let s = 1; s < L; s += 2) for (const e of [-1, 1]) {
        const x = r[0] + dx * s - dz * e * r[4] / 2, z = r[1] + dz * s + dx * e * r[4] / 2;
        for (const o of t.roads) {
          if (o === r || o.foso || r.foso) continue; const a = o[2] - o[0], c = o[3] - o[1], l2 = a * a + c * c || 1, k = ((x - o[0]) * a + (z - o[1]) * c) / l2;
          if (k < 0 || k > 1) continue; const d = Math.abs((x - o[0]) * c - (z - o[1]) * a) / Math.sqrt(l2); if (d > o[4] / 2 - 1.5) continue;
          const D = deckAt(r, x, z) - deckAt(o, x, z); if (D < 0.12 || D > 3.5) continue;
          const g = D < .3 ? "0,1-0,3" : D < 1 ? "0,3-1" : D < 2 ? "1-2" : "2-3,5"; H[g] = (H[g] || 0) + 2;
          if (D >= .3) peor.push([D.toFixed(1), __world.ll(x, z).map((v) => v.toFixed(6)).join(","), r[5] + (r.ramp ? "·rama" : "") + (r.bridge ? "·puente" : "") + "/" + (r.level || 0), "sobre", o[5] + (o.ramp ? "·rama" : "") + (o.bridge ? "·puente" : "") + "/" + (o.level || 0)]);
        }
      }
    }
    const lug = []; for (const q of peor.sort((a, b) => b[0] - a[0])) { const [la, lo] = q[1].split(",").map(Number); if (!lug.some((w) => Math.hypot(w[0] - la, w[1] - lo) < 4e-4)) lug.push([la, lo, q.join(" ")]); }
    return JSON.stringify(H) + " metros\n   " + lug.slice(0, 7).map((w) => w[2]).join("\n   ");
  })); await p.close();
}
await b.close();
