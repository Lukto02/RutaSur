// Perfil de CPU de armar la primera tesela (sin manejar): qué funciones pesan.   GPU=1 PUERTO=5245 node survey/perfil-tesela.mjs lat,lon [cuántas]
import { chromium } from "playwright";
const [q, top = 45] = process.argv.slice(2), [lat, lon] = q.split(",");
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }), c = await p.context().newCDPSession(p);
await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 1000 });
await c.send("Profiler.start");
const t0 = Date.now();
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 170000, polling: 500 });
const { profile } = await c.send("Profiler.stop");
console.log("llegó a los", (Date.now() - t0) / 1000, "s");
const dt = profile.timeDeltas, self = new Map(), N = new Map(profile.nodes.map((n) => [n.id, n]));
profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + dt[i] / 1000));
const padre = new Map(); for (const n of profile.nodes) for (const h of n.children || []) padre.set(h, n.id);
const nom = (n) => { const f = n.callFrame; return (f.functionName || "(anónima)") + " " + f.url.split("/").pop().split("?")[0] + ":" + (f.lineNumber + 1); };
const propio = new Map(), total = new Map();
for (const [id, ms] of self) {
  const k = nom(N.get(id)); propio.set(k, (propio.get(k) || 0) + ms);
  const vistos = new Set(); for (let x = id; x !== undefined; x = padre.get(x)) { const m = nom(N.get(x)); if (!vistos.has(m)) (vistos.add(m), total.set(m, (total.get(m) || 0) + ms)); }
}
const lista = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => v.toFixed(0).padStart(7) + " ms  " + k).join("\n");
console.log("PROPIO\n" + lista(propio, +top) + "\nTOTAL\n" + lista(total, +top * 1.4));
await b.close();
