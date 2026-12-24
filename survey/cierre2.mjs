// Por qué se cierra la pestaña: carga, y si aguanta, mira la memoria del proceso de la página y del de la placa cada 6 s.
//   GPU=1 [SEG=75] node survey/cierre2.mjs puerto lat lon calidad[,calidad...]   (varias calidades: una página cada una en el mismo navegador)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { execFile } from "node:child_process";
const [puerto, lat, lon, cals] = process.argv.slice(2), SEG = +(process.env.SEG || 75);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-logging=stderr", "--log-level=1", "--enable-precise-memory-info"] });
const s = await b.newBrowserCDPSession(), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + "s";
const ps = [];
let cayo = false;
for (const c of cals.split(",")) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("crash", () => ((cayo = true), console.log(T(), "SE CERRÓ", c)));
  p.on("console", (m) => /CONTEXT_LOST|context lost|alloc|memory|out of/i.test(m.text()) && console.log(T(), c, m.text().slice(0, 160)));
  p.on("pageerror", (e) => console.log(T(), c, "ERROR", e.message.slice(0, 160)));
  await p.goto(`http://localhost:${puerto}/?lat=${lat}&lon=${lon}&calidad=${c}&hora=14&trafico=0&policia=0`, { waitUntil: "commit" });
  ps.push([c, p]);
}
const mem = (ids) => new Promise((ok) => execFile("powershell", ["-NoProfile", "-Command", `Get-Process -Id ${ids.join(",")} -EA SilentlyContinue | % { "$($_.Id)=$([int]($_.PrivateMemorySize64/1MB))" }`], (e, o) => ok(Object.fromEntries((o || "").trim().split(/\s+/).map((l) => l.split("="))))));
while ((Date.now() - t0) / 1000 < SEG && !cayo) {
  await new Promise((r) => setTimeout(r, 4000));
  const { processInfo } = await s.send("SystemInfo.getProcessInfo"), m = await mem(processInfo.map((q) => q.id));
  const l = processInfo.filter((q) => /renderer|GPU/.test(q.type) && +m[q.id] > 60).map((q) => `${q.type} ${m[q.id]}MB`).join(" · ");
  const j = await Promise.all(ps.map(([c, p]) => Promise.race([p.evaluate(() => `${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)}JS geo${globalThis.__renderer?.info.memory.geometries} tex${globalThis.__renderer?.info.memory.textures} tes${globalThis.__world?.tiles.size}`).catch(() => "x"), new Promise((r) => setTimeout(() => r("ocupada"), 1500))]).then((r) => c + ":" + r)));
  console.log(T(), l, "|", j.join(" | "));
}
if (!cayo) console.log("aguantó", SEG, "s");
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 5000))]);
process.exit();
