// Qué calles y árboles hay en un punto: node survey/mira-punto.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), pts = process.argv.slice(2);
const p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); v.compileAsync = async (o) => o; } }); });
const [la, lo] = pts[0].split(",");
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${la}&lon=${lo}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && __world.tile(__car.x, __car.z)?.cover, undefined, { timeout: 110000 });
await p.waitForTimeout(9000);
console.log(JSON.stringify(await p.evaluate((pts) => pts.map((q) => {
  const [lat, lon] = q.split(",").map(Number); let c = __car; const l0 = __world.ll(c.x, c.z), k = 111320;
  const x = c.x + (lon - l0[1]) * k * Math.cos(lat * Math.PI / 180), z = c.z - (lat - l0[0]) * k, out = { q, ll: __world.ll(x, z), arboles: [], calles: [] };
  for (const t of __world.tiles.values()) {
    for (const l of t.treePosts?.values() || []) for (const a of l) if (Math.hypot(a[0] - x, a[1] - z) < 4) out.arboles.push({ dx: +(a[0] - x).toFixed(1), dz: +(a[1] - z).toFixed(1), est: a[3]?.estimated, bosque: a[3]?.forest, lean: a[3]?.lean });
    for (const s of t.roads) { const dx = s[2] - s[0], dz = s[3] - s[1], f = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - s[0] - f * dx, z - s[1] - f * dz); if (d < s[4] / 2 + 6) out.calles.push({ d: +d.toFixed(2), medio: +(s[4] / 2).toFixed(2), clase: s[5], L: +Math.hypot(dx, dz).toFixed(1), f: +f.toFixed(2), puente: s.bridge, mano: s.oneway, datos: Object.keys(s).filter((k) => isNaN(k)).join() }); }
  }
  return out;
}), pts), null, 0).replace(/\{"d"/g, '\n {"d"'));
await b.close();
