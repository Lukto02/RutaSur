// Un tramo de rally en pantalla: la lista del menú, la largada con la E, las notas del copiloto y volver con la R.
//    GPU=1 PUERTO=5197 node survey/rally.mjs carpeta [tramo]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir = "survey/cache/rally", id = "pintos"] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 640 } })).newPage();
const errores = new Map();
page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
const foto = (n) => page.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
const { largada } = await (async () => {
  const s = JSON.parse(fs.readFileSync(`public/rally/${id}.json`, "utf8"));
  return { largada: [s.pts[0] / 1e6, s.pts[1] / 1e6] };
})();
console.log("largada", JSON.stringify(largada));
await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${largada[0]}&lon=${largada[1]}&calidad=media&hora=16&vuelo=0`, { waitUntil: "commit", timeout: 60000 });
await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
await page.waitForFunction(() => globalThis.__rally, undefined, { timeout: 20000 });
await page.waitForTimeout(3000);
await page.keyboard.press("KeyM");
await page.waitForTimeout(500);
await page.evaluate(() => __menu.open("rally"));
await page.waitForTimeout(1200);
await foto("0-lista");
const nombres = await page.evaluate(() => [...document.querySelectorAll("#tramos .lista button")].map((b) => b.textContent));
console.log("botones", JSON.stringify(nombres));
const orden = await page.evaluate((id) => (__rally.stages || []).findIndex((s) => s.id === id), id);
await page.evaluate((k) => document.querySelectorAll("#tramos .lista button")[k].click(), Math.max(0, orden));
await page.waitForTimeout(800);
await page.click("#tramoGo");
await page.waitForFunction(() => __rally.phase === "cerca", undefined, { timeout: 90000 }).catch(() => console.log("no quedó en la largada"));
await page.waitForTimeout(6000);
await foto("1-largada");
const st = () => page.evaluate(() => ({ fase: __rally.phase, kmh: document.querySelector("#speed").textContent, panel: document.querySelector("#rally").innerText.replace(/\s+/g, " ").slice(0, 160), aviso: document.querySelector("#prompt").hidden ? "" : document.querySelector("#promptText").textContent }));
console.log(JSON.stringify(await st()));
await page.keyboard.press("KeyE", { delay: 200 });
await page.waitForFunction(() => __rally.phase === "tramo", undefined, { timeout: 20000 }).catch(() => console.log("no largó"));
// El conductor: apunta 14 m adelante sobre el camino y va a 45.
let abajo = {};
const tecla = async (k, si) => abajo[k] !== si && ((abajo[k] = si), await page.keyboard[si ? "down" : "up"](k));
const t0 = Date.now();
let n = 2;
while (Date.now() - t0 < 32000) {
  const m = await page.evaluate(() => {
    const v = Math.hypot(__car.vx, __car.vz), L = 9 + v, q = __world.nearest(__car.x + Math.sin(__car.h) * L, __car.z - Math.cos(__car.h) * L, 40), a = Math.atan2(q.x - __car.x, -(q.z - __car.z)) - __car.h;
    return { v: v * 3.6, d: Math.atan2(Math.sin(a), Math.cos(a)) };
  });
  await tecla("KeyD", m.d > 0.05);
  await tecla("KeyA", m.d < -0.05);
  await tecla("KeyW", m.v < 45);
  if (Date.now() - t0 > (n - 1) * 8000) {
    await foto(n++ + "-tramo");
    console.log(JSON.stringify(await st()));
  }
  await page.waitForTimeout(60);
}
for (const k of ["KeyW", "KeyA", "KeyD"]) await tecla(k, false);
await page.keyboard.press("KeyR");
await page.waitForTimeout(1200);
await foto("9-volver");
console.log("con R", JSON.stringify(await st()), "errores", JSON.stringify([...errores]));
await browser.close();
