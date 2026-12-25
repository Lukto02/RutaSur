// SIN=regex responde 404 a esos pedidos (SIN=/hogar/: sin las casas del censo).
// Memoria de JS y geometría de un lugar, sin dibujar: PUERTO=5197 node survey/memoria.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"] });
for (const q of process.argv.slice(2)) {
  const [n, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } }); let cayo = ""; p.on("crash", () => (cayo = " SE CERRÓ"));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  if (process.env.SIN) await p.route(new RegExp(process.env.SIN), (r) => r.fulfill({ status: 404, body: "" }));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.barrio, undefined, { timeout: 70000 }).catch(() => {});
  await p.waitForTimeout(8000).catch(() => {});
  // Lo retenido de verdad: sin esto contaba también la basura.
  await (await p.context().newCDPSession(p)).send("HeapProfiler.collectGarbage").catch(() => {});
  console.log(process.env.PUERTO, n, await p.evaluate(() => { let t = 0, by = 0; const v = new Set(); for (const c of __world.tiles.values()) c.group?.traverse((o) => { const g = o.geometry; if (!g || v.has(g)) return; v.add(g); t += (g.index?.count || g.attributes.position?.count || 0) / 3; for (const a of Object.values(g.attributes)) by += a.array?.byteLength || 0; }); const M = {}; const w = new Set(); for (const c of __world.tiles.values()) c.group?.traverse((o) => { const g = o.geometry; if (!g || w.has(g)) return; w.add(g); const k = (o.material?.name || o.material?.type || "?").slice(0, 22) + "/" + (o.name || o.parent?.name || "").slice(0, 14); let b = 0; for (const a of Object.values(g.attributes)) b += a.array?.byteLength || 0; const e = (M[k] ||= [0, 0]); e[0] += b / 1e6; e[1] += (g.index?.count || g.attributes.position?.count || 0) / 3e6; });
    const top = Object.entries(M).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([k, v]) => `${k} ${v[0].toFixed(0)}MB ${v[1].toFixed(2)}M`).join(" | ");
    return top + ` ·· JS ${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)} MB · geometría ${(by / 1e6).toFixed(0)} MB · ${(t / 1e6).toFixed(1)} M triángulos · ${__world.tiles.size} teselas · casas ${[...__world.tiles.values()].map((t) => t.neighborhood?.data?.length + "/" + t.neighborhood?.data?.filter((h) => h.villa).length)}`; }).catch((e) => e.message.slice(0, 80)), cayo); await p.close().catch(() => {});
}
await b.close();
