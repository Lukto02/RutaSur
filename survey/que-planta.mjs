// Clase del satélite alrededor de cada punto (cuántos puntos de cada una en 200 m).   node survey/que-planta.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } }); p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:5197/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" }); await p.waitForFunction(() => globalThis.__world?.tile(__car.x, __car.z)?.cover, undefined, { timeout: 60000 }).catch(() => {});
  console.log(a, await p.evaluate(() => { const o = {}; for (let x = -200; x <= 200; x += 20) for (let z = -200; z <= 200; z += 20) { const c = __world.cover(__car.x + x, __car.z + z); o[c] = (o[c] || 0) + 1; } return JSON.stringify(o); }).catch((e) => e.message.slice(0, 200))); }));
await b.close(); process.exit();
