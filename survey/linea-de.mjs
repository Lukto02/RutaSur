// Por qué una ruta lleva la línea central que lleva y si tiene vereda.   node survey/linea-de.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(",").slice(-2), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:5197/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" }); await p.waitForFunction(() => globalThis.__world && !__world.pending.size && __world.tile(0, 0), undefined, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(1500);
  console.log(a + "\n" + await p.evaluate(async () => { const { closest } = await import("/src/fisica/physics.js"), o = [];
    for (const t of __world.tiles.values()) for (const r of t.roads || []) { const q = closest(0, 0, r); if (q.d < 30) o.push([q.d, `  ${r[5]} ${r.name || r.ref || ""} d${q.d.toFixed(0)} ancho ${r[4].toFixed(2)} tramos ${t.roads.length} ${r.wild?'wild ':''}${r.start||r.end?`rasante ${(r.start||0).toFixed(2)}..${(r.end||0).toFixed(2)} `:''}${r.private?'privada ':''} largo ${Math.hypot(r[2] - r[0], r[3] - r[1]).toFixed(0)} campo ${r.campo?.toFixed?.(2)} sinPaso ${JSON.stringify(r.sinPaso)?.slice(0, 90)} vereda ${JSON.stringify(r.walk)} lados ${JSON.stringify(r.sides)?.slice(0, 60)} urb ${r.urb} pueblo ${r.town} carriles ${r.laneCount} mano ${r.oneway}`]); }
    return o.sort((x, y) => x[0] - y[0]).slice(0, 3).map((x) => x[1]).join("\n"); }).catch((e) => e.message.slice(0, 200))); }));
await b.close(); process.exit();
