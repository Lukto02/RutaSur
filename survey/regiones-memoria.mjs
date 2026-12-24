// Memoria y geometría de los estilos regionales en un lugar (agente regiones): carga el juego quieto y
// cada 10 s mide el heap de JS, las geometrías y texturas vivas de three, las mallas de la escena y los
// vértices de las paredes regionales (material de regional-piezas.js) y de todo lo demás. Sirve para ver
// si algo crece sin parar (una celda que se rearma en cada cuadro, una malla por casa).
// Uso: node survey/regiones-memoria.mjs lat lon [segundos=60] [puerto=5197]
// SIN=1 apaga los estilos (globalThis.__sinRegion, que leen suburb.js y barrio.js).
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [lat, lon, secs = 60, port = 5197] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("error:", e.message));
p.on("crash", () => console.log("PAGE CRASHED"));
if (process.env.SIN) await p.addInitScript(() => (globalThis.__sinRegion = true));
await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
const t0 = Date.now();
for (let s = 0; s <= +secs; s += 10) {
  const m = await p
    .evaluate(() => {
      const info = globalThis.__renderer?.info;
      let meshes = 0,
        regional = 0,
        other = 0,
        houses = 0;
      globalThis.__scene?.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        const n = o.geometry?.attributes?.position?.count || 0;
        if (o.material?.userData?.regional) regional += n;
        else other += n;
      });
      for (const t of globalThis.__world?.tiles?.values?.() || [])
        for (const c of t.neighborhood?.cells?.values?.() || []) if (c.built) houses += c.houses.length;
      return {
        heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6),
        geo: info?.memory.geometries,
        tex: info?.memory.textures,
        meshes,
        regional,
        other,
        houses,
      };
    })
    .catch((e) => ({ error: e.message }));
  console.log(Math.round((Date.now() - t0) / 1000) + " s", JSON.stringify(m));
  if (m.error) break;
  await p.waitForTimeout(10000);
}
await browser.close();
