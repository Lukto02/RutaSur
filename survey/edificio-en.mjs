// Edificios a menos de R m de un punto: planta, alto, uso y si algún lado da a la calle. node survey/edificio-en.mjs lat,lon[,R] ...  (PUERTO)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (q) => {
  const [lat, lon, R = 30] = q.split(",").map(Number), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0&gente=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 80000 }).catch(() => {});
  await p.waitForTimeout(4000);
  console.log(q + "\n" + await p.evaluate((R) => {
    const o = globalThis.__arrivalXZ || [__car.x, __car.z], L = [];
    for (const t of __world.tiles.values()) for (const c of t.neighborhood?.cells?.values?.() || []) for (const h of c.houses || []) {
      const d = Math.hypot(h.x - o[0], h.z - o[1]);
      if (d > R + 40) continue;
      const v = (h.outline || h.points || h.poly || []), F = Object.fromEntries(Object.entries(h).filter(([, x]) => ["string", "number", "boolean"].includes(typeof x)).map(([k, x]) => [k, typeof x === "number" ? +x.toFixed(1) : x]));
      L.push([d, d.toFixed(0) + " m " + JSON.stringify(F).slice(0, 420) + " | " + Object.keys(h).filter((k) => typeof h[k] === "object" && h[k]).join(",")]);
    }
    return L.sort((a, b) => a[0] - b[0]).slice(0, 14).map((x) => x[1]).join("\n");
  }, R));
}));
await b.close();
