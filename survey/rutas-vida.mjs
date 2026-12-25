// Capturas de los modelos de rutas-vida.js en su página propia (survey/rutas-vida.html), de día y de noche.
//   GPU=1 [CARPETA=] [PUERTO=5197] node survey/rutas-vida.mjs [que,d,lado,alto[,noche] ...]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = process.env.CARPETA || "survey/cache/rutas-vida";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 400)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/rutas-vida.html`);
  await p.waitForFunction(() => window.lista, undefined, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const args = process.argv.slice(2);
  for (const a of args.length ? args : ["parador0,34,0.3,3", "parador0,34,0.3,3,1", "salame,9,0.3,1.7", "gauchito,8,0.3,1.7", "difunta,8,0.3,1.7", "parada,9,0.4,1.7", "vaca,8,0,1.6"]) {
    const [que, d, lado, alto, noche = 0] = a.split(",");
    const o = { que, d: +d, lado: +lado, alto: +alto, noche: +noche };
    await p.evaluate((q) => window.ver(q), o);
    await p.waitForTimeout(300);
    const r = await p.evaluate((q) => new Promise((ok) => requestAnimationFrame(() => ok(window.ver(q)))), o);
    await p.screenshot({ path: `${dir}/${a.replace(/[,.]/g, "_")}.jpg`, type: "jpeg", quality: 88 });
    console.log(a, JSON.stringify(r));
  }
  if (process.env.VOCES) console.log("voces [rms, pico, s]:", JSON.stringify(await p.evaluate(() => window.voces())));
} finally {
  await browser.close();
}
