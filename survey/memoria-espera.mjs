// Cuánta geometría que se podría soltar sigue en JavaScript porque nunca entró en cuadro (soltar.js), con el auto quieto después de llegar.
//   GPU=1 PUERTO=5197 node survey/memoria-espera.mjs lat,lon version1 version2 ...     (versiones de ab.mjs congelar, o "actual")
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { readdirSync } from "node:fs";
const { PUERTO = 5197, CALIDAD = "alta" } = process.env, [lugar, ...versiones] = process.argv.slice(2), [lat, lon] = lugar.split(","), COPIAS = "survey/cache/rendimiento/copias";
const ruta = (n) => (n === "actual" ? "/" : `/${COPIAS}/${encodeURIComponent(readdirSync(COPIAS).filter((f) => f === n || f.startsWith(n + "--")).sort().at(-1))}/index.html`);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"] });
for (const v of versiones) {
  const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
  p.on("pageerror", (e) => console.log(v, "ERROR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${PUERTO}${ruta(v)}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 300 });
  for (const s of [5, 25, 60]) {
    await p.waitForTimeout(s === 5 ? 5000 : s === 25 ? 20000 : 35000);
    console.log(v.padEnd(12), `a los ${s} s:`, await p.evaluate(async () => {
      gc(); await new Promise((r) => setTimeout(r, 300)); gc();
      let falta = 0, mallas = 0, total = 0;
      const ya = new Set();
      __scene.traverse((o) => {
        const g = o.geometry;
        if (!g?.attributes) return;
        let suya = 0;
        for (const a of [...Object.values(g.attributes), g.index]) {
          if (!a || ya.has(a)) continue;
          ya.add(a);
          const d = a._arreglo;
          if (!d) continue;
          total += d.byteLength;
          if (a.vuelta && !a.vuelta.bufer) suya += d.byteLength;
        }
        if (suya) mallas++, (falta += suya);
      });
      return `JS ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB · geometría en JS ${(total / 1048576).toFixed(0)} MB, de eso esperando entrar en cuadro ${(falta / 1048576).toFixed(0)} MB en ${mallas} mallas · teselas ${__world.tiles.size}`;
    }));
  }
  await p.close();
}
await b.close();
process.exit();
