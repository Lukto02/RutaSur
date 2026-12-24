// Árboles adentro de la calzada y de qué calle: node survey/arbol-de.mjs lat,lon
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && __world.tile(0, 0), undefined, { timeout: 80000 });
console.log(await p.evaluate(async () => {
  const { closest } = await import("/src/fisica/physics.js"), t = __world.tile(0, 0), o = [], claves = Object.keys(t).filter((k) => /tree|arbol|trunk/i.test(k)); o.push("claves " + claves);
  for (const a of t.trees || []) { const x = a.x ?? a[0], z = a.z ?? a[1]; for (const r of t.roads) { const q = closest(x, z, r); if (q.d < r[4] / 2 - 0.1 && !r.bridge) { o.push(`${x.toFixed(1)},${z.toFixed(1)} ${a.kind || a[2]} adentro ${(r[4] / 2 - q.d).toFixed(1)} de ${r[5]} ${r.name || ""} ancho ${r[4].toFixed(1)} campo ${r.campo} · ${JSON.stringify(a).slice(0, 140)}`); break; } } }
  return o.length + " · árboles " + (t.trees || []).length + "\n" + o.slice(0, 14).join("\n");
}).catch((e) => e.message.slice(0, 300)));
await b.close(); process.exit();
