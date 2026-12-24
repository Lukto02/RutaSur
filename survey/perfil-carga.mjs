// Qué funciones se llevan el tiempo de carga de un lugar (perfil de CPU): node survey/perfil-carga.mjs lat,lon salida.json
import { chromium } from "playwright"; import fs from "node:fs";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } }), c = await p.context().newCDPSession(p);
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 2000 }); await c.send("Profiler.start"); const t0 = Date.now();
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction("globalThis.__world && __world.tile(0,0)", undefined, { timeout: 100000 }).catch(() => console.log("no terminó"));
const s = (Date.now() - t0) / 1000, { profile: f } = await c.send("Profiler.stop"), id = new Map(f.nodes.map((n) => [n.id, n])), propio = new Map(), total = new Map(), padre = new Map();
for (const n of f.nodes) for (const h of n.children || []) padre.set(h, n.id);
const k = (n) => n.callFrame.functionName + " " + n.callFrame.url.split("/").pop().split("?")[0];
f.samples.forEach((x, i) => { const d = f.timeDeltas[i] / 1000; let n = id.get(x); propio.set(k(n), (propio.get(k(n)) || 0) + d); const v = new Set(); for (let q = x; q; q = padre.get(q)) { const a = k(id.get(q)); if (!v.has(a)) v.add(a), total.set(a, (total.get(a) || 0) + d); } });
const o = { s, propio: Object.fromEntries(propio), total: Object.fromEntries(total) }; fs.writeFileSync(process.argv[3], JSON.stringify(o)); console.log(process.argv[3], s.toFixed(0) + " s");
await b.close(); process.exit();
