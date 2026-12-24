// Las cuñas de ramales pavimentadas (cunas.js) más anchas alrededor de cada punto.   node survey/cunas-de.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 }).catch(() => {});
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size, undefined, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(2000);
  console.log(a + "\n" + await p.evaluate(async () => { const { cunas } = await import("/src/calles/cunas.js"), W = __world, g = new Map(); let n = 0, m2 = 0;
    for (const t of W.tiles.values()) for (const q of cunas(t.roads || [], (r, x, z) => t.height(x, z), (x, z) => x >= t.X && z >= t.Z && x < t.X + W.size && z < t.Z + W.size)) { const w = Math.hypot(q[0][0] - q[3][0], q[0][2] - q[3][2]); n++; m2 += w * 2; const c = Math.round(q[0][0] / 60) + "," + Math.round(q[0][2] / 60), o = g.get(c) || { m2: 0, w: 0 }; o.m2 += w * 2; if (w > o.w) { o.w = w; o.en = W.ll(q[0][0], q[0][2]).map((v) => v.toFixed(5)).join(","); } g.set(c, o); }
    return `${n} trozos, ${m2.toFixed(0)} m2\n` + [...g.values()].sort((a, b) => b.m2 - a.m2).slice(0, 7).map((o) => `  ${o.en} ancho ${o.w.toFixed(1)} area ${o.m2.toFixed(0)}`).join("\n"); }).catch((e) => e.message.slice(0, 300))); await p.close(); }));
await b.close(); process.exit();
