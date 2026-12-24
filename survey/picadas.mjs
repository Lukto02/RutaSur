// Una picada en ruta, en pantalla: aparece el rival (forzado), se acepta con la bocina y se corre hasta el final.
//    GPU=1 PUERTO=5197 node survey/picadas.mjs carpeta [lat lon rumbo hora]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { conductor } from "./conductor.mjs";
const [dir = "survey/cache/picadas", lat = -32.87402, lon = -61.18204, rumbo = 280, hora = 20] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 640 } })).newPage();
const errores = new Map();
page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=media&hora=${hora}&picadas=1`, { waitUntil: "commit", timeout: 60000 });
await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 180000 });
await page.waitForTimeout(5000);
await page.evaluate(() => void ((__picadas.prob = () => 1), (__picadas.ruta = 15)));
for (let i = 0; i < 3; i++) await page.click("#camera"); // la de seguimiento: se ven los dos autos
const panel = () => page.evaluate(() => (document.querySelector("#picada").hidden ? null : { t: document.querySelector("#raceText").textContent, d: document.querySelector("#raceMore").textContent, n: document.querySelector("#raceNumbers").textContent, m: document.querySelector("#raceBest").textContent, fin: document.querySelector("#picada").dataset.fin, kmh: document.querySelector("#speed").textContent }));
let ultimo = "",
  n = 0,
  toco = false,
  corre = false;
const t0 = Date.now();
await conductor(page).manejar(() => (corre ? 250 : 88), 110000, undefined, async (v) => {
  const h = await panel();
  corre = !!h && /faltan/.test(h.n);
  const clave = h ? h.t + "|" + h.fin : "";
  if (clave !== ultimo) {
    ultimo = clave;
    console.log(((Date.now() - t0) / 1000).toFixed(1), Math.round(v), JSON.stringify(h));
    if (h && n < 7) await page.screenshot({ path: `${dir}/${n++}.jpg`, type: "jpeg", quality: 88 });
  }
  if (h && !toco) {
    toco = true;
    await page.keyboard.down("KeyQ");
    await page.waitForTimeout(300);
    await page.keyboard.up("KeyQ");
  }
  if (!h) toco = false;
  return !!h?.fin;
});
await page.screenshot({ path: `${dir}/final.jpg`, type: "jpeg", quality: 88 });
console.log("errores", JSON.stringify([...errores]));
await browser.close();
