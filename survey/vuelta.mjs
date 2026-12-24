// Una vuelta entera en Termas manejada con las teclas: cronómetro, parciales, marca y el fantasma en la segunda.
//    GPU=1 PUERTO=5197 node survey/vuelta.mjs carpeta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { conductor } from "./conductor.mjs";
const dir = process.argv[2] || "survey/cache/autodromo";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 640 } })).newPage();
const errores = new Map();
page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
const foto = (n) => page.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-27.511356&lon=-64.918517&calidad=media&hora=15`, { waitUntil: "commit", timeout: 60000 });
await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
await page.waitForTimeout(5000);
await page.evaluate(async () => {
  const m = await import("/src/modos/autodromo-pista.js"), q = m.pistaEn(__world, __car.x, __car.z), V = q.vuelta.slice(0, -1), n = V.length, paso = V[1].s;
  // La máxima en cada corte: por la curva y por lo que hace falta frenar para la que viene.
  const v = V.map((c, i) => { const a = V[(i + n - 2) % n], b = V[(i + 2) % n], g = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / (4 * paso); return Math.min(42, Math.sqrt(5.5 / Math.max(g, 1e-3))); });
  for (let k = 0; k < 2; k++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * 4.5 * paso));
  let i = Math.floor(n * 0.93);
  const c = V[i], h = Math.atan2(c.tx, -c.tz);
  Object.assign(__car, { x: c.x, z: c.z, h, vx: 0, vz: 0, yaw: 0, rb: null });
  globalThis.__objetivo = (L) => {
    for (let k = 0; k < 12; k++) { const a = V[i], b = V[(i + 1) % n]; if (Math.hypot(b.x - __car.x, b.z - __car.z) < Math.hypot(a.x - __car.x, a.z - __car.z)) i = (i + 1) % n; else break; }
    const o = V[(i + Math.max(1, Math.round(L / paso))) % n];
    return { x: o.x, z: o.z, kmh: Math.min(v[i], v[(i + 1) % n]) * 3.6 };
  };
});
const tablero = () => page.evaluate(() => document.querySelector("#lap").innerText.replace(/\s+/g, " "));
const c = conductor(page), t0 = Date.now();
let antes = 0, k = 0;
const ok = await c.manejar(250, 300000, () => /última|\d:\d\d[.,]\d+/i.test(document.querySelector("#lapLast").textContent), async (v) => {
  if (Date.now() - antes > 25000) {
    antes = Date.now();
    console.log(((Date.now() - t0) / 1000).toFixed(0) + " s", Math.round(v), await tablero());
    if (k < 4) await foto("vuelta-" + k++);
  }
});
console.log("vuelta terminada:", ok, await tablero());
await foto("vuelta-fin");
await page.click("#camera"); await page.click("#camera"); await page.click("#camera");
await c.manejar(250, 15000);
await foto("fantasma");
console.log(await tablero(), "fantasma:", await page.evaluate(() => JSON.stringify(__autodromos.ghost ?? __autodromos.logica?.ghost ?? Object.keys(__autodromos))), JSON.stringify([...errores]));
await browser.close();
