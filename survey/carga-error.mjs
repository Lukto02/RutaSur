// Errores de consola y cuánto tarda en cargar un lugar: node survey/carga-error.mjs lat,lon
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } }), t0 = Date.now();
const di = (s) => console.log(((Date.now() - t0) / 1000).toFixed(0) + " s", String(s).slice(0, 300));
p.on("pageerror", (e) => di("ERROR " + e.stack)); p.on("console", (m) => m.type() === "error" && di("consola " + m.text())); p.on("requestfailed", (r) => di("falló " + r.url().slice(0, 120)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" });
for (const [n, f] of [["mundo", "!!globalThis.__world"], ["tesela", "!!__world.tile(0,0)"], ["todo", "!__world.pending.size"]]) await p.waitForFunction(f, undefined, { timeout: 1000 * (process.env.SEG || 60) }).then(() => di(n), (e) => di(n + " no: " + e.message.slice(0, 80)));
await b.close(); process.exit();
