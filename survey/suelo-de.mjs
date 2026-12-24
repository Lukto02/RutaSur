// Qué piso y qué cultivo le tocó a cada punto (cobertura satelital, clase del campo, color): node survey/suelo-de.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 }).catch(() => {});
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size, undefined, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(3000);
  console.log(a, await p.evaluate(() => { const W = __world, t = W.tile(__car.x, __car.z), esc = (v, d = 0) => v == null ? v : typeof v === "function" ? "fn" : ArrayBuffer.isView(v) ? v.constructor.name + v.length : Array.isArray(v) ? "Array" + v.length : typeof v === "object" ? (d ? "{…}" : "{" + Object.keys(v).slice(0, 14).join(",") + "}") : v;
    const o = {}; for (const k in t) o[k] = esc(t[k]); return JSON.stringify(o); }).catch((e) => e.message.slice(0, 200))); }));
await b.close(); process.exit();
