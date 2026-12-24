// Por qué cada estación mira para donde mira: GPU=1 node survey/orienta.mjs lat lon
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const [lat, lon] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 }).catch(() => {});
await p.waitForTimeout(8000);
console.log(await p.evaluate(async () => {
  const { closest } = await import("/src/fisica/physics.js"), out = [];
  for (const [clave, q] of __world.frentes || []) out.push("decidido " + clave + " " + JSON.stringify(q && { ang: +q.angle.toFixed(2), dx: +q.dx.toFixed(1), dz: +q.dz.toFixed(1) }));
  for (const [k, t] of __world.tiles) for (const s of t.stations || []) {
    if (s.taller || s.costado || !s.point) continue;
    let m = null;
    for (const u of __world.tiles.values()) for (const l of u.segments?.values?.() || []) for (const r of l) { if (r[5] === "service") continue; const c = closest(s.x, s.z, r), d = c.d - r[4] / 2; if (!m || d < m.d) m = { d, x: c.x - s.x, z: c.z - s.z, r5: r[5] }; }
    const F = s.point(0, 1), f = [F[0] - s.x, F[1] - s.z];
    out.push([k, s.brand, s.source, s.id, "en", Math.round(s.x), Math.round(s.z), "ang", s.angle?.toFixed(2), "calle a", m?.d.toFixed(1), m?.r5, "mira", ((f[0] * m.x + f[1] * m.z) / Math.hypot(m.x, m.z)).toFixed(2)].join(" "));
  }
  return out.join("\n");
}));
await b.close(); process.exit();
