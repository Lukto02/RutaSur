// Alturas del taller más cercano y de su calle: node survey/taller-nivel.mjs lat,lon
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.ready !== false && __world.tile(__car.x, __car.z)?.stations, undefined, { timeout: 80000 });
await p.waitForTimeout(5000);
console.log(await p.evaluate(() => { const t = __world.tile(__car.x, __car.z), s = t.stations.find((q) => q.taller); if (!s) return "sin taller";
  return JSON.stringify({ level: s.level, modeloY: s.model?.position?.y, frente: [-6, 0, 6].map((u) => [0, 5, 10.5, 12, 13.5, 15.5, 18].map((v) => { const [x, z] = s.point(u, v); return +__world.height(x, z).toFixed(2); })) }); }));
await b.close();
