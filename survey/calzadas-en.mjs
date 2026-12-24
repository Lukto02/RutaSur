// Todas las calzadas que pasan por un punto, con su altura ahí: PUERTO=5197 node survey/calzadas-en.mjs lat,lon [lat,lon ...] (cerca unas de otras)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), pts = process.argv.slice(2), [la, lo] = pts[0].split(",");
const p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${la}&lon=${lo}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.roads, undefined, { timeout: 100000 });
console.log(await p.evaluate(async (pts) => {
  const { deckAt } = await import("/src/calles/rasante.js"), l0 = __world.ll(0, 0), k = 111319.5, out = [];
  for (const q of pts) {
    const [la, lo] = q.split(",").map(Number); let x = (lo - l0[1]) * k * Math.cos(l0[0] * Math.PI / 180), z = -(la - l0[0]) * k;
    for (let i = 0; i < 4; i++) { const g = __world.ll(x, z); x += (lo - g[1]) * k * Math.cos(la * Math.PI / 180); z -= (la - g[0]) * k; }
    out.push(q);
    for (const r of __world.tile(x, z).roads) { const a = r[2] - r[0], c = r[3] - r[1], L = Math.hypot(a, c) || 1, t = ((x - r[0]) * a + (z - r[1]) * c) / L, d = Math.abs((x - r[0]) * c - (z - r[1]) * a) / L; if (t < -1 || t > L + 1 || d > r[4] / 2 + 1.5) continue;
      out.push(`   ${r[5]}${r.ramp ? " rama" : ""}${r.bridge ? " PUENTE" + r.bridge : ""}${r.viaduct ? " viad" : ""}${r.bajo ? " bajo" : ""}${r.level ? " nivel" + r.level : ""} ancho ${r[4].toFixed(1)} a ${d.toFixed(1)} m del eje · alto ${deckAt(r, x, z).toFixed(2)} · t ${t.toFixed(0)}/${L.toFixed(0)} puntas ${(r.start || 0).toFixed(1)}→${(r.end || 0).toFixed(1)} mano ${r.oneway || 0} rumbo ${Math.round(Math.atan2(a, -c) * 57.3)} ${r.name || ""}`); }
  }
  return out.join("\n");
}, pts)); await b.close();
