// ¿Se cae la página? Abre un lugar, espera y anota memoria cada 5 s: GPU=1 node survey/caida.mjs "lat,lon[&extra=…]" [segundos] [veces]   (PUERTO, CALIDAD)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const [q, seg = 45, veces = 1] = process.argv.slice(2), [donde, ...ex] = q.split("&"), [lat, lon] = donde.split(",");
for (let v = 0; v < +veces; v++) {
  const reg = [];
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--enable-logging=stderr", "--v=0"], logger: { isEnabled: (n) => n === "browser", log: (n, sev, m) => (reg.push(String(m).slice(0, 400)), reg.length > 400 && reg.shift()) } }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), t0 = Date.now(), l = [];
  let caida = 0;
  const raiz = await b.newBrowserCDPSession();
  await raiz.send("Target.setDiscoverTargets", { discover: true });
  raiz.on("Target.targetCrashed", (e) => l.push(`CÓDIGO ${e.status} ${e.errorCode} 0x${(e.errorCode >>> 0).toString(16)}`));
  p.on("crash", () => (caida = (Date.now() - t0) / 1000));
  p.on("console", (m) => /CONTEXT_LOST|out of memory|lost/i.test(m.text()) && l.push(m.text().slice(0, 120)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=14${ex.map((e) => "&" + e).join("")}`, { waitUntil: "commit" });
  while (!caida && Date.now() - t0 < seg * 1000) {
    await new Promise((r) => setTimeout(r, 5000));
    const js = await Promise.race([p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576)).catch(() => "?"), new Promise((r) => setTimeout(r, 3000, "ocupada"))]);
    l.push(js);
  }
  let mem = "";
  try { mem = execSync(`powershell -NoProfile -Command "(Get-Process chrome-headless-shell,chrome -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*ms-playwright*' } | Sort-Object PrivateMemorySize64 -Descending | Select-Object -First 3 | ForEach-Object { [int]($_.PrivateMemorySize64/1MB) }) -join ' '"`).toString().trim(); } catch {}
  console.log(q, caida ? `SE CAYÓ a los ${caida.toFixed(0)} s` : "aguantó", "| JS MB", l.join(" "), "| procesos MB", mem);
  if (caida) console.log(reg.filter((x) => /ERROR|FATAL|crash|exit|Check failed|OOM|memory/i.test(x)).slice(-14).join("\n"));
  await b.close();
}
