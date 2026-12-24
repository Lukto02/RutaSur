// Qué tesela trae luces y cuántas columnas de ruta dibujó.  PUERTO=5245 node survey/luces-ruta.mjs lat,lon
import { chromium } from "playwright";
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 240, height: 140 } }), [lat, lon] = process.argv[2].split(",");
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&hora=22&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 80000 });
console.log(await p.evaluate(() => JSON.stringify({ via: __roadside, t: [...__world.tiles].map(([k, t]) => [k, t.lamps?.length, t.lamps?.slice(0, 6), t.tolls?.length]), auto: [__car.x, __car.z] })));
await b.close();
