// El perfil de un escalón: calles que pasan a menos de 14 m del punto, con la altura de su rasante junto al punto, y World.height cada metro a lo largo de cada una.
//   PUERTO=5197 node survey/escalon-perfil.mjs lat0,lon0 lat,lon [lat,lon ...]     (lat0,lon0: dónde aparece el auto)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } }), [o, ...pts] = process.argv.slice(2).map((s) => s.split(",").map(Number));
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${o[0]}&lon=${o[1]}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 80000 }).catch(() => {});
await p.waitForTimeout(2000);
console.log(await p.evaluate(([o, pts]) => { const W = __world, X0 = __car.x, Z0 = __car.z, R = Math.PI / 180 * 6371000, out = [];
  for (const [la, lo] of pts) { const x = X0 + (lo - o[1]) * R * Math.cos(o[0] * Math.PI / 180), z = Z0 - (la - o[0]) * R; out.push(`== ${la},${lo} suelo ${W.height(x, z).toFixed(2)}`);
    for (const t of W.tiles.values()) for (const s of t.terrain?.segs || []) { const k = Math.max(0, Math.min(s.L, (x - s.x) * s.dx + (z - s.z) * s.dz)), px = s.x + s.dx * k, pz = s.z + s.dz * k, d = Math.hypot(px - x, pz - z); if (d > 14 || !s.prof) continue;
      const f = Math.min(s.n - 1, Math.floor(k / s.step)), q = k / s.step - f, h = s.prof[f] * (1 - q) + s.prof[f + 1] * q, l = [];
      for (let a = -8; a <= 8; a += 2) l.push(k + a >= 0 && k + a <= s.L ? W.height(s.x + s.dx * (k + a), s.z + s.dz * (k + a)).toFixed(2) : "  -  ");
      out.push(`${t.terrain.key || ""} ${(s.r.name || s.r[5]).slice(0, 20).padEnd(20)} d ${d.toFixed(1).padStart(4)} hw ${s.hw.toFixed(1)} largo ${s.L.toFixed(0).padStart(3)} en ${k.toFixed(0).padStart(3)} rasante ${h.toFixed(2)} pend ${((s.prof[f + 1] - s.prof[f]) / s.step * 100).toFixed(0)}% punta ${[s.x, s.z].map((v) => v.toFixed(0))} | ${l.join(" ")}`); } }
  return out.join("\n"); }, [o, pts]));
await b.close(); process.exit();
