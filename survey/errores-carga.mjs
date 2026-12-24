// Qué falla al cargar un lugar: errores de consola, pedidos caídos o lentos por servidor, y una foto desde arriba. GPU=1 node survey/errores-carga.mjs lat,lon salida.jpg [segundos] [extra]
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const [l, out, seg = 45, extra = ""] = process.argv.slice(2), [lat, lon] = l.split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
const E = new Map(), H = new Map(), suma = (m, k) => m.set(k, (m.get(k) || 0) + 1), host = (u) => { try { const q = new URL(u); return q.host + (q.host.startsWith("localhost") ? q.pathname : ""); } catch { return u; } };
p.on("console", (m) => ["error", "warning"].includes(m.type()) && suma(E, m.text().slice(0, 200))); p.on("pageerror", (e) => suma(E, "EXCEPCIÓN " + String(e.stack).slice(0, 300)));
p.on("requestfailed", (r) => suma(H, "caído " + host(r.url()) + " " + r.failure()?.errorText)); p.on("response", (r) => r.status() >= 400 && suma(H, r.status() + " " + host(r.url())));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0&trafico=0${extra}`, { waitUntil: "commit" });
await p.waitForTimeout(seg * 1000);
console.log(await p.evaluate(() => ({ teselas: __world.tiles.size, pendientes: __world.pending.size, hitos: Object.keys(__world.hitos || {}).slice(0, 12) })));
for (const [k, n] of [...E].slice(0, 14)) console.log(n, k); for (const [k, n] of [...H].slice(0, 20)) console.log(n, k);
await p.screenshot({ path: out, type: "jpeg", quality: 80 }); await b.close(); process.exit();
