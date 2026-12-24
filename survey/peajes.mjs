// Capturas de cuatro peajes, de día y de noche: de lejos, en el embudo y en la cabina, manejando por una vía de TelePASE.
//    GPU=1 PUERTO=5197 node survey/peajes.mjs [carpeta]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { conductor } from "./conductor.mjs";
import { porLaVia } from "./peaje-via.mjs";
const dir = process.argv[2] || "survey/cache/peajes/despues";
fs.mkdirSync(dir, { recursive: true });
const { peajes } = JSON.parse(fs.readFileSync("public/peajes.json", "utf8"));
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await b.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
const { manejar } = conductor(page);
const falta = () => page.evaluate(() => Math.round(Math.min(...__world.tolls().map((t) => Math.hypot(t.x - __car.x, t.z - __car.z)))));
for (const [n, lat, lon] of [["hudson", -34.7743, -58.1638], ["carcarana", -32.8762, -61.1698], ["lagos", -33.1288, -60.578], ["dominguez", -33.1564, -60.7203]])
  for (const hora of [15, 22]) {
    const t = peajes.slice().sort((p, q) => Math.hypot(p[0] - lat, p[1] - lon) - Math.hypot(q[0] - lat, q[1] - lon))[0],
      a = (t[2] * Math.PI) / 180,
      la = t[0] - (Math.cos(a) * 330) / 111320,
      lo = t[1] - (Math.sin(a) * 330) / (111320 * Math.cos((lat * Math.PI) / 180));
    await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${la}&lon=${lo}&rumbo=${t[2]}&calidad=media&hora=${hora}&vida=1`, { waitUntil: "commit", timeout: 60000 });
    await page.waitForFunction(() => document.querySelector("#coords")?.textContent && __world.tolls().length, undefined, { timeout: 180000 });
    await page.waitForTimeout(6000);
    await porLaVia(page);
    for (const [k, d, v] of [["lejos", 230, 60], ["embudo", 95, 40], ["cabina", 14, 35]]) {
      await manejar(v, 40000, new Function(`return Math.min(...__world.tolls().map((t) => Math.hypot(t.x - __car.x, t.z - __car.z))) < ${d + 10}`));
      await page.screenshot({ path: `${dir}/${n}-${hora}-${k}.jpg`, type: "jpeg", quality: 88 });
      console.log(n, hora, k, "a", await falta(), "m");
    }
    await manejar(35, 6000);
    console.log(n, hora, "motor dañado:", await page.evaluate(() => __car.damage?.engine ?? 0), "eventos:", await page.evaluate(() => JSON.stringify(__vida.eventos)));
  }
await b.close();
