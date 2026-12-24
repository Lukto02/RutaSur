// Qué casas quedan cerca de un punto si una fuente no responde: node survey/sin-fuente.mjs lat,lon radio [texto-de-la-url-a-cortar]
import { chromium } from "playwright";
const [q, radio = 60, corte] = process.argv.slice(2), [lat, lon] = q.split(",").map(Number);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } });
const hosts = {}, malas = [];
if (corte) await p.route((u) => u.href.includes(corte), (r) => r.abort());
p.on("requestfinished", (r) => { const h = new URL(r.url()).host; hosts[h] = (hosts[h] || 0) + 1; });
p.on("requestfailed", (r) => malas.push(new URL(r.url()).host));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.neighborhood, undefined, { timeout: 90000 });
await p.waitForTimeout(+(process.env.ESPERA || 12) * 1000);
console.log(corte || "todo", await p.evaluate((R) => { const c = __car, t = __world.tile(c.x, c.z), n = t.neighborhood, d = n.data.filter((h) => Math.hypot(h.x - c.x, h.z - c.z) < R), en = [...n.cells.values()].flatMap((q) => q.houses).filter((h) => Math.hypot(h.x - c.x, h.z - c.z) < R);
  return JSON.stringify({ datos: d.length, puestas: en.length, area: Math.round(en.reduce((s, h) => s + (h.area || 0), 0)), quienes: en.map((h) => [Math.round(h.x - c.x), Math.round(h.z - c.z), Math.round(h.area || 0), +(h.h || 0).toFixed(1)].join("/")).join(" ") }); }, +radio), JSON.stringify(hosts), "fallaron", [...new Set(malas)].join(" "));
await b.close();
