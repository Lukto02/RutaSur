// Estación más cercana: sus islas, su cartel y las calles que las tocan: node survey/estacion-de.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 40000 });
    await p.waitForFunction(() => globalThis.__world && __world.tile(0, 0), undefined, { timeout: 60000 });
    console.log(a, await p.evaluate(async () => {
      const { closest } = await import("/src/fisica/physics.js"), t = __world.tile(0, 0), l = Object.entries(t).filter(([k, v]) => Array.isArray(v) && v.some((s) => s?.islands)).flatMap(([, v]) => v.filter((s) => s?.islands));
      const s = l.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0];
      if (!s) return "sin estación";
      const calles = (x, z) => t.roads.filter((r) => closest(x, z, r).d < r[4] / 2 + 0.6).map((r) => `${r[5]} ${r.name || "-"} ${(closest(x, z, r).d - r[4] / 2).toFixed(1)}`).join(" / ");
      return [`${s.brand} id ${s.id} ${s.source} en ${s.x.toFixed(1)},${s.z.toFixed(1)} w ${s.width} d ${s.depth} sin ${[...(s.sin || [])]} de ${s.todas().length}`, ...s.islands().map(([i, j]) => `  isla ${i.toFixed(1)},${j.toFixed(1)}: ` + [-2.5, 0, 2.5].map((v) => calles(...s.point(i, j + v)) || "libre").join(" | ")), "  cartel: " + (calles(...s.point(s.px, s.pz)) || "libre")].join("\n");
    }));
  } catch (e) { console.log(a, e.message.slice(0, 200)); }
}));
await b.close(); process.exit();
