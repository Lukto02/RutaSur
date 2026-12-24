// El mismo lugar a varias horas y con lluvia, con una sola carga: la cámara de atrás (el auto propio y la calle) y
// la del capó. Escribe <carpeta>/<nombre>-<hora>[-lluvia][-capo].jpg.
//   GPU=1 PUERTO=5197 HORAS=8.5,14.5,17.7,22 node survey/luz-horas.mjs carpeta nombre,lat,lon,rumbo[,auto] ...
// auto: modelo del garaje (gol, r12...). LLUVIA=0 no saca las de lluvia. DIA=1: estacionado cerca, visto de 6 m.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...points] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const horas = (process.env.HORAS || "8.5,14.5,17.7,22").split(",").map(Number);
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const context = await b.newContext({ viewport: { width: 1100, height: 640 } });
try {
  for (const point of points) {
    const [name, lat, lon, rumbo = 0, auto] = point.split(",");
    const p = await context.newPage();
    p.on("pageerror", (e) => console.error(name, "ERR", e.message.slice(0, 300)));
    p.on("console", (m) => /CONTEXT_LOST|Shader Error/.test(m.text()) && console.error(name, m.text().slice(0, 600)));
    if (auto) await p.addInitScript((a) => localStorage.setItem("auto", a), auto);
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__ownModel && document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 25000 }).catch(() => {});
    await p.waitForTimeout(3000);
    await p.keyboard.press("KeyH");
    const shot = async (tag) => {
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `${dir}/${name}-${tag}.jpg`, type: "jpeg", quality: 88 });
    };
    for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
    for (const h of horas) {
      await p.evaluate((h) => __setHour(h), h);
      await shot(h);
    }
    if (process.env.LLUVIA !== "0")
      for (const h of [14.5, 22]) {
        await p.evaluate((h) => (__setHour(h), __lluvia(true)), h);
        await shot(h + "-lluvia");
        await p.evaluate(() => __lluvia(false));
      }
    await p.keyboard.press("KeyC");
    for (const h of horas) {
      await p.evaluate((h) => __setHour(h), h);
      await shot(h + "-capo");
    }
    console.log(name, "ok");
    await p.close();
  }
} finally {
  await b.close();
}
