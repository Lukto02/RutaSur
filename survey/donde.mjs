// En qué calle aparece el auto con esa dirección, y las calles de tierra que hay cerca:
//   PUERTO=5197 node survey/donde.mjs lat,lon,rumbo ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const q of process.argv.slice(2)) {
  const [lat, lon, rumbo = 0] = q.split(","),
    p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => {
    let r;
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
  });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.roads, undefined, { timeout: 60000 });
  console.log(q, await p.evaluate(() => {
    const c = __car, t = __world.tile(c.x, c.z),
      d = (r) => { const a = r[2] - r[0], e = r[3] - r[1], k = Math.max(0, Math.min(1, ((c.x - r[0]) * a + (c.z - r[1]) * e) / (a * a + e * e || 1))); return Math.hypot(c.x - r[0] - a * k, c.z - r[1] - e * k); },
      f = (r) => `${r.name || "sin nombre"} (${r[5]}, ${r.dirt ? "TIERRA" : "asfalto"}, mapa: ${r.surface || "no dice"}) a ${d(r).toFixed(0)} m, tramo en ${__world.ll((r[0] + r[2]) / 2, (r[1] + r[3]) / 2).map((v) => v.toFixed(5)).join(",")}`,
      l = [...t.roads].sort((a, e) => d(a) - d(e));
    return "auto en " + __world.ll(c.x, c.z).map((v) => v.toFixed(5)).join(",") + "\n  las más cercanas:\n    " + l.slice(0, 5).map(f).join("\n    ") + "\n  de tierra a menos de 600 m:\n    " + l.filter((r) => r.dirt && d(r) < 600).slice(0, 14).map(f).join("\n    ");
  }));
  await p.close();
}
await b.close();
