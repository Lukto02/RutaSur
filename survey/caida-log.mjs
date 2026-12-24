// Por qué se cae la página: registro de Chromium.  node survey/caida-log.mjs lat,lon [segundos]   (PUERTO, GPU, PARAMS)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [q, seg = "35"] = process.argv.slice(2), [lat, lon] = q.split(",");
const b = await chromium.launch({ args: [...(process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"]), "--enable-logging=stderr", "--log-level=0"], logger: { isEnabled: (n) => n === "browser", log: (n, s, m) => { const t = String(m); if (/crash|fatal|out of memory|oom|exit|terminated|killed|OnProcess/i.test(t) && !/ServiceWorker/.test(t)) console.log(t.slice(0, 400)); } } });
const p = await b.newPage({ viewport: { width: +(process.env.ANCHO || 640), height: +(process.env.ALTO || 360) } });
let cayo = false;
p.on("crash", () => ((cayo = true), console.log("CAYÓ a los", ((Date.now() - t0) / 1000).toFixed(1), "s")));
p.on("console", (m) => /error|warn/.test(m.type()) && console.log("consola", m.text().slice(0, 200)));
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
p.on("framenavigated", (f) => console.log("navega", f.url().slice(0, 90)));
const cdp = await p.context().newCDPSession(p);
cdp.on("Inspector.targetCrashed", (e) => console.log("motivo", JSON.stringify(e)));
await cdp.send("Performance.enable");
const t0 = Date.now();
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&hora=14${process.env.PARAMS || ""}`, { waitUntil: "commit", timeout: 60000 });
while (!cayo && Date.now() - t0 < seg * 1000) {
  await new Promise((r) => setTimeout(r, 2500));
  const m = await Promise.race([cdp.send("Performance.getMetrics").catch(() => null), new Promise((r) => setTimeout(r, 2000))]);
  if (m) { const v = Object.fromEntries(m.metrics.map((x) => [x.name, x.value])); console.log(((Date.now() - t0) / 1000).toFixed(0) + " s", "heap MB", (v.JSHeapUsedSize / 1e6).toFixed(0), "de", (v.JSHeapTotalSize / 1e6).toFixed(0), "nodos", v.Nodes, JSON.stringify(await Promise.race([p.evaluate(() => ({ teselas: globalThis.__world?.tiles.size, faltan: globalThis.__world?.pending.size, coords: document.querySelector("#coords")?.textContent })).catch((e) => e.message.slice(0, 80)), new Promise((r) => setTimeout(() => r("no contesta"), 2000))]))); }
}
await b.close();
