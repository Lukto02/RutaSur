// Quién retiene la memoria de JS de un lugar: muestreo de lo que sigue vivo después de juntar la basura, por función y por archivo. Sin placa.
// PUERTO=5197 node survey/memoria-quien.mjs lat,lon
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
const c = await p.context().newCDPSession(p);
await c.send("HeapProfiler.enable");
await c.send("HeapProfiler.startSampling", { samplingInterval: 65536 });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.barrio, undefined, { timeout: 75000 }).catch(() => console.log("(no terminó de cargar)"));
await p.waitForTimeout(8000);
await c.send("HeapProfiler.collectGarbage");
const { profile } = await c.send("HeapProfiler.getSamplingProfile"), F = {}, A = {};
let total = 0;
(function va(n, padre) {
  const f = n.callFrame, arch = f.url.split("/").pop().split("?")[0] || "(motor)", k = `${f.functionName || "(anónima)"} ${arch}:${f.lineNumber + 1}`;
  const quien = arch === "(motor)" ? `${f.functionName} ← ${padre}` : k;
  F[quien] = (F[quien] || 0) + n.selfSize; A[arch] = (A[arch] || 0) + n.selfSize; total += n.selfSize;
  n.children.forEach((h) => va(h, arch === "(motor)" ? padre : k));
})(profile.head, "");
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `  ${(v / 1e6).toFixed(1).padStart(7)} MB  ${k}`).join("\n");
console.log(`vivo ${(total / 1e6).toFixed(0)} MB (muestreado) · heap ${await p.evaluate(() => (performance.memory.usedJSHeapSize / 1e6).toFixed(0))} MB · ${await p.evaluate(() => __world.tiles.size)} teselas\nPOR ARCHIVO\n${top(A, 14)}\nPOR FUNCIÓN\n${top(F, 28)}`);
await b.close();
