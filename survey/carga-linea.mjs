// Cuánto tarda en armarse un lugar: cada 5 s, teselas listas, pendientes y calles dibujadas. GPU=1 PUERTO=… node survey/carga-linea.mjs lat,lon [segundos]
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const [l, seg = 45] = process.argv.slice(2), [lat, lon] = l.split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 900, height: 520 } }), t0 = Date.now();
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
const L = [];
while (Date.now() - t0 < seg * 1000) { await p.waitForTimeout(5000); L.push(((Date.now() - t0) / 1000).toFixed(0) + "s " + await p.evaluate(() => { const T = [...(globalThis.__world?.tiles.values() || [])]; return T.length + "t/" + T.filter((t) => t.group && t.stations).length + "ok/" + (globalThis.__world?.pending.size ?? "-") + "p"; }).catch(() => "x")); }
console.log(process.env.PUERTO || 5197, L.join("  ")); await b.close(); process.exit();
