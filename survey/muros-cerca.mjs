// Muros de contención a menos de 45 m de un punto.   node survey/muros-cerca.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (q) => { const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 80000 }).catch(() => {}); await p.waitForTimeout(3000);
  console.log(nombre, await p.evaluate(([lat, lon]) => { const W = __world, o = W.local?.(+lat, +lon) || W.xy?.(+lat, +lon) || [__car?.x ?? 0, __car?.z ?? 0], X = o.x ?? o[0], Z = o.z ?? o[1], out = []; let n = 0, tapa = 0;
    for (const t of W.tiles.values()) for (const c of t.neighborhood?.cells.values() || []) for (const m of c.muros || []) { n++; const L = Math.hypot(m.q[0] - m.p[0], m.q[1] - m.p[1]); if (!m.baja) tapa += L * (m.fondo[0] + m.fondo[1]) / 2; const d = Math.hypot(m.p[0] - X, m.p[1] - Z); if (d < 45) out.push(`${d.toFixed(0)} m: largo ${L.toFixed(0)} alto ${m.alto.map((v) => v.toFixed(1))} fondo ${m.fondo.map((v) => v.toFixed(1))} ${m.baja ? "baja" : ""}`); }
    return `${n} muros, ${tapa.toFixed(0)} m² de relleno\n  ` + out.slice(0, 12).join("\n  "); }, [lat, lon]).catch((e) => e.message.slice(0, 200))); await p.close(); }));
await b.close(); process.exit();
