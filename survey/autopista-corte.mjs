// Qué hay en el medio de una autopista en un punto sin división: GPU=1 node survey/autopista-corte.mjs lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(",").map(Number), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(7000);
  console.log(l + "\n" + await p.evaluate(async ([lat, lon]) => {
    const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/fisica/physics.js"); let x, z, best = 1e9, S;
    const c = __coche.position, [a0, o0] = __world.ll(c.x, c.z); x = c.x + (lon - o0) * 111320 * Math.cos(lat * Math.PI / 180); z = c.z - (lat - a0) * 111320;
    const t = __world.tile(x, z); if (!t?.roads) return "sin tesela";
    for (const r of t.roads) if (r[5] === "motorway" && r.partner) { const q = closest(x, z, r); if (q.d < best) (best = q.d), (S = r); }
    if (!S) return "sin autopista";
    const q = closest(x, z, S), k = closest(q.x, q.z, S.partner), mx = (q.x + k.x) / 2, mz = (q.z + k.z) / 2, f = (r) => `${r[5]}${r.ramp ? "+rama" : ""}${r.bridge ? "+puente" + r.bridge : ""} ancho ${r[4].toFixed(1)} mano ${r.oneway} largo ${Math.hypot(r[2] - r[0], r[3] - r[1]).toFixed(0)} isla ${r.island} d ${r.islandD?.toFixed(1)} carriles ${r.laneCount} ${r.name || ""}`;
    const D = []; for (const d of t.defensas || []) for (const h of [0, 1.4, -1.4]) d.near(mx, mz, 12, __world.height(mx, mz) + deckAt(S, q.x, q.z) + h, D);
    return "tramo " + f(S) + "\npareja " + f(S.partner) + "\ncerca del medio:\n" + t.roads.filter((r) => closest(mx, mz, r).d < r[4] / 2 + 5).map((r) => "   a " + closest(mx, mz, r).d.toFixed(1) + " alto " + deckAt(r, mx, mz).toFixed(1) + " " + f(r)).join("\n") + "\ndefensas a: " + [...new Set(D)].map((o) => closest(mx, mz, o).d.toFixed(1)).join(" ");
  }, [lat, lon]));
  await p.close();
}
await b.close(); process.exit();
