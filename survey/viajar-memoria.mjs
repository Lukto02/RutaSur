// Memoria al saltar de lugar sin recargar, como un jugador: GPU=1 node survey/viajar-memoria.mjs lat,lon lat,lon ...   (PUERTO, CALIDAD, EXTRA=tejido=0)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const L = process.argv.slice(2).map((s) => s.split(",").map(Number)), E = process.env, t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(0) + " s";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
let caida = false;
p.on("crash", () => ((caida = true), console.log(seg(), "SE CAYÓ")));
p.on("console", (m) => /CONTEXT_LOST|out of memory/i.test(m.text()) && console.log(seg(), m.text().slice(0, 120)));
const mira = async (n) => {
  const j = await p.evaluate(() => { globalThis.gc?.(); return { js: Math.round(performance.memory.usedJSHeapSize / 1048576), geo: __renderer.info.memory.geometries, tex: __renderer.info.memory.textures, teselas: __world.tiles.size }; }).catch((e) => e.message.slice(0, 60));
  let m = "";
  try { m = execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"Name like 'chrome%'\\" | Where-Object { $_.CommandLine -like '*ms-playwright*' -and $_.CommandLine -match 'type=(renderer|gpu-process)' } | ForEach-Object { $Matches[1].Substring(0,3) + ' ' + [int]($_.PrivatePageCount/1MB) }) -join ', '"`).toString().trim(); } catch {}
  console.log(seg(), n, JSON.stringify(j), "|", m);
};
await p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${L[0][0]}&lon=${L[0][1]}&calidad=${E.CALIDAD || "alta"}&hora=14&${E.EXTRA || ""}`, { waitUntil: "commit" });
for (let k = 0; k < L.length && !caida; k++) {
  if (k) await p.evaluate(([a, o]) => __viajar(a, o), L[k]).catch((e) => console.log(seg(), e.message.slice(0, 100)));
  await p.waitForFunction(([a, o]) => { const c = document.querySelector("#coords")?.textContent.match(/-?\d+[.,]\d+/g); return c && Math.abs(+c[0].replace(",", ".") - a) < 0.02 && !!globalThis.__world?.tile(__car.x, __car.z); }, L[k], { timeout: 60000 }).catch((e) => console.log(seg(), e.message.slice(0, 80)));
  await new Promise((r) => setTimeout(r, +(E.PARADA || 9000)));
  await mira(L[k].join(","));
}
await b.close();
