// Cuántos autos hay de verdad en el juego (no en node) unos segundos después de cargar, y a qué distancia.
//   GPU=1 PUERTO=5197 node survey/transito-vivo.mjs nombre,lat,lon,rumbo ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const a of process.argv.slice(2)) {
  const [n, lat, lon, r] = a.split(","),
    p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${r || 0}`);
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0), undefined, { timeout: 90000 });
  for (const s of [5, 15, 15]) {
    await p.waitForTimeout(s * 1000);
    console.log(n, await p.evaluate(() => {
      const c = globalThis.__traffic, d = c.cars.map((o) => Math.round(Math.hypot(o.x, o.z))).sort((x, y) => x - y);
      return `autos ${c.cars.length} pide ${c.target} tope ${c.max} hora ${c.hour} reloj ${c.clock.toFixed(0)} tramos ${c.pool.length} alcance ${Math.round(c.reach)} | a menos de 200 m: ${d.filter((x) => x < 200).length}`;
    }));
  }
  await p.screenshot({ path: `survey/cache/pantallas/v3/vivo-${n}.png` });
  await p.close();
}
await b.close();
