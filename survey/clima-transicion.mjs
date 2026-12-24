// Una tormenta entera: se ve venir, llega, pasa y se va, con el clima de la región. El reloj del clima se adelanta entre foto y foto.
//   GPU=1 PUERTO=5197 node survey/clima-transicion.mjs carpeta [lat lon rumbo hora mes]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, lat = -36.73473, lon = -56.70293, rumbo = 180, hora = 16, mes = 1] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  p = await b.newPage({ viewport: { width: 1100, height: 620 } });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 3).join(" | ")));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}&mes=${mes}&clima=despejado&calidad=${process.env.CALIDAD || "alta"}`, { timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent && globalThis.__clima.aire, undefined, { timeout: 90000 });
await p.waitForTimeout(6000);
await p.evaluate((r) => { const W = globalThis.__clima.weather; W.auto = true; W.set("despejado", true); W.asoma(); W.frente.rumbo = r; W.random = () => 0.5; }, +rumbo + 12);
let t = 0;
for (const [hasta, nombre] of [[8, "1-asoma"], [70, "2-se-acerca"], [92, "3-se-nubla"], [106, "4-llega"], [135, "5-encima"], [205, "6-afloja"], [260, "7-se-va"], [330, "8-despejado"]]) {
  await p.evaluate((n) => { const W = globalThis.__clima.weather; for (let k = 0; k < n * 10; k++) W.tick(0.1); }, hasta - t);
  t = hasta;
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${dir}/${nombre}.jpg`, type: "jpeg", quality: 88 });
  console.log(t + " s", nombre, await p.evaluate(() => { const C = globalThis.__clima, W = C.weather; return JSON.stringify({ t: C.texto, id: W.id, km: W.frente && +W.frente.d.toFixed(1), nubes: +W.state.cloud.toFixed(2), llueve: +W.falling.toFixed(2), mojado: +W.wet.toFixed(2), viento: W.soplo().map((v) => +v.toFixed(1)) }); }));
}
await b.close();
process.exit();
