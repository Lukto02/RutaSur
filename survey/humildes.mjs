// Barrios humildes que el RENABAP marca sólo en parte: cuántas casas de la tesela arma villa.js, y cómo son las calles.
//   PUERTO=5197 node survey/humildes.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const q of process.argv.slice(2)) {
  const [n, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=14&policia=0`, { waitUntil: "commit" });
  const ok = await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.barrio, undefined, { timeout: 60000 }).catch(() => 0);
  if (!ok) { console.log(n, "SIN MEDIR"); await p.close(); continue; }
  console.log(n, await p.evaluate(() => {
    const c = __car, t = __world.tile(c.x, c.z), V = t.barrio.villa, near = (h) => Math.hypot(h.x - c.x, h.z - c.z) < 600, hs = (t.neighborhood?.data || []).filter(near), v = hs.filter((h) => h.villa).length;
    const area = (v) => Math.abs(v.reduce((s, [a, d], k) => { const [e, f] = v[(k + 1) % v.length]; return s + a * f - d * e; }, 0)) / 2, no = hs.filter((h) => !h.villa).map((h) => area(h.vertices)).sort((a, b) => a - b);
    const R = t.roads.filter((r) => near({ x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2 }) && r[5] !== "service"), L = (l) => l.reduce((s, r) => s + Math.hypot(r[2] - r[0], r[3] - r[1]), 0), k = L(R);
    return `a 600 m: ${hs.length} casas, ${((100 * v) / (hs.length || 1)).toFixed(0)} % de villa · zonas ${(V?.zones || []).map((z) => z.kind[0] + z.id).join(" ") || "ninguna"} · las otras: mediana ${no[no.length >> 1]?.toFixed(0)} m² · calles ${(k / 1000).toFixed(1)} km, tierra ${((100 * L(R.filter((r) => r.dirt))) / (k || 1)).toFixed(0)} % · claves ${Object.keys(hs.find((h) => !h.villa) || {}).join(",")}`;
  })); await p.close();
}
await b.close();
