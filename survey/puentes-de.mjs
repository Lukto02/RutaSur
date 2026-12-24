// Calles cerca de un punto con lo que decide su altura (puente, nivel, rasante): node survey/puentes-de.mjs lat,lon [radio]
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), R = +(process.argv[3] || 60);
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
try {
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 40000 });
  await p.waitForFunction(() => globalThis.__world && __world.tile(0, 0), undefined, { timeout: 80000 });
  console.log(await p.evaluate(async (R) => {
    const { closest } = await import("/src/fisica/physics.js"), { rise } = await import("/src/calles/rasante.js"), t = __world.tile(0, 0), f = (v) => (v ?? 0).toFixed(1);
    return t.roads.map((r) => ({ r, d: closest(0, 0, r).d })).filter((q) => q.d < R).sort((a, b) => a.d - b.d).slice(0, 34).map(({ r, d }) => {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      return `${f(d)} ${r[5]} ${r.name || "-"} [${r.slice(0, 4).map((v) => Math.round(v))}] an ${f(r[4])} L ${f(L)} ${["bridge", "level", "bajo", "tunnel", "layer", "ramp", "oneway", "terraplen", "foso"].filter((k) => r[k]).map((k) => k + ":" + r[k]).join(" ")} alto ${f(rise(r, 0))}→${f(rise(r, L))} suelo ${f(__world.height(r[0], r[1]))}→${f(__world.height(r[2], r[3]))}`;
    }).join("\n");
  }, R));
} catch (e) { console.log(e.message.slice(0, 300)); }
await b.close(); process.exit();
