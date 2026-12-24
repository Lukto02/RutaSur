// La repetición de las texturas del suelo desde arriba y a lo lejos.  GPU=1 PUERTO=5245 node survey/mosaico.mjs carpeta lat,lon,rumbo...
import { chromium } from "playwright"; import { mkdirSync } from "node:fs"; import "./turno-gpu.mjs";
const [dir, ...qs] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const [i, q] of qs.entries()) {
  const [lat, lon, rumbo] = q.split(","), p = await b.newPage({ viewport: { width: 900, height: 500 } }); p.on("pageerror", (e) => console.log(e.message.slice(0, 200))); p.on("console", (m) => /Shader Error|ERROR:/.test(m.text()) && console.log(m.text().slice(0, 500)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 }); await p.waitForTimeout(9000);
  for (let k = 0; k < 3; k++) { await p.screenshot({ path: `${dir}/${i}-${k}.jpg`, type: "jpeg", quality: 88 }); await p.keyboard.press("KeyC"); if (k) await p.keyboard.press("KeyC"); await p.waitForTimeout(1500); }
  await p.close();
}
await b.close();
