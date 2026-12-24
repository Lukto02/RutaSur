// Mis faros de noche, de atrás y desde el capó, solos y con el charco del tránsito.  GPU=1 node survey/faros.mjs carpeta lat,lon,rumbo [lat,lon,rumbo...]
import { chromium } from "playwright"; import { mkdirSync } from "node:fs"; import "./turno-gpu.mjs";
const [dir, ...qs] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
for (const [i, q] of qs.entries()) {
  const [lat, lon, rumbo] = q.split(","), p = await b.newPage({ viewport: { width: 900, height: 500 } }); p.on("pageerror", (e) => console.log(e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=22`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 }); await p.waitForTimeout(9000);
  const foto = (n) => p.screenshot({ path: `${dir}/${i}-${n}.jpg`, type: "jpeg", quality: 90 });
  await foto("a-capo"); for (let k = 0; k < 3; k++) await p.keyboard.press("KeyC"); await p.waitForTimeout(1500); await foto("b-atras");
  if (process.env.CHARCO) { await p.evaluate(() => { const c = __car; globalThis.__farosPrueba = [{ x: c.x, y: __world.height(c.x, c.z), z: c.z, h: c.h, len: 4.2 }]; }); await p.waitForTimeout(600); await foto("c-charco"); }
  await p.close();
}
await b.close();
