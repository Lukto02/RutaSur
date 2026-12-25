// Vuelca lo que usa el tránsito (city.js) alrededor de varios puntos: calles con sus carriles y manos,
// semáforos, paradas y lo sólido (estacionados, postes, paredes), a survey/cache/transito-real/<nombre>.json,
// para simularlo en node con la red de verdad (survey/transito-real.mjs), sin GPU y mil veces más rápido.
//   GPU=1 PUERTO=5197 node survey/volcar-transito.mjs nombre,lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const dir = new URL("./cache/transito-real/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 500, height: 320 } });
for (const punto of process.argv.slice(2)) {
  const [name, lat, lon] = punto.split(","),
    t0 = Date.now(),
    p = await context.newPage();
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&rumbo=0&calidad=baja`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
    // Los estacionados y las teselas vecinas llegan después.
    await p.waitForTimeout(1000 * (process.env.ESPERA || 12));
    const data = await p.evaluate(() => {
      const w = globalThis.__world,
        tiles = [];
      for (const [key, t] of w.tiles) {
        const ids = new Map((t.roads || []).map((r, i) => [r, i]));
        tiles.push({
          key, mx: t.mx, mz: t.mz,
          roads: (t.roads || []).map((r) => ({
            p: r.slice(0, 10), oneway: r.oneway, lanes: r.lanes, laneCount: r.laneCount, maxspeed: r.maxspeed, ramp: r.ramp, dirt: !!r.dirt,
            narrow: r.narrow, pasillo: r.pasillo, bridge: r.bridge, start: r.start, end: r.end, lengthM: r.lengthM, ring: !!r.ring, name: r.name,
          })),
          signals: (t.signals || []).map((s) => ({ x: s.x, z: s.z, offset: s.offset, approaches: s.approaches.map((a) => ({ road: ids.get(a.road), ex: a.ex, ez: a.ez, group: a.group, back: a.back })) })),
          busStops: (t.busStops || []).map((b) => b.slice(0, 2)),
        });
      }
      // Lo sólido, sin repetir, a 420 m a la redonda.
      const solids = new Map();
      for (let x = -420; x <= 420; x += 12)
        for (let z = -420; z <= 420; z += 12)
          for (const o of w.obstacles(x, z, 10)) solids.set([o[0], o[1], o[2], o[3]].map((v) => v.toFixed(1)).join(), [...o].slice(0, 5).map((v) => +(+v).toFixed(2)));
      return { ll: w.ll(0, 0), tiles, solids: [...solids.values()] };
    });
    writeFileSync(new URL(name + ".json", dir), JSON.stringify(data));
    console.log(name, data.tiles.reduce((s, t) => s + t.roads.length, 0), "tramos,", data.solids.length, "sólidos,", Math.round((Date.now() - t0) / 1000) + " s");
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await browser.close();
