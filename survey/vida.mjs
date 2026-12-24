// Vida de ruta en pantalla: el peaje al llegar y al cruzar, un control que aparece y una goma pinchada con su cambio.
//    GPU=1 PUERTO=5197 node survey/vida.mjs carpeta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { conductor } from "./conductor.mjs";
import { porLaVia } from "./peaje-via.mjs";
const dir = process.argv[2] || "survey/cache/vida";
fs.mkdirSync(dir, { recursive: true });
const { peajes } = JSON.parse(fs.readFileSync("public/peajes.json", "utf8"));
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 640 } })).newPage();
const errores = new Map();
page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
const foto = (n) => page.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
const abrir = async (lat, lon, rumbo, atras) => {
  const a = (rumbo * Math.PI) / 180;
  lat -= (Math.cos(a) * atras) / 111320;
  lon -= (Math.sin(a) * atras) / (111320 * Math.cos((lat * Math.PI) / 180));
  await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=media&hora=15&vida=1&policia=1`, { waitUntil: "commit", timeout: 60000 });
  await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 180000 });
  await page.waitForTimeout(6000);
};
const estado = () =>
  page.evaluate(() => {
    const t = __world.tolls().map((t) => Math.hypot(t.x - __car.x, t.z - __car.z)).sort((a, b) => a - b)[0];
    return { kmh: document.querySelector("#speed").textContent, peaje: t && Math.round(t), vida: document.querySelector("#vidaText").textContent, prompt: document.querySelector("#prompt").hidden ? "" : document.querySelector("#promptText").textContent, tanque: document.querySelector("#tankText").textContent, control: !!__vida.control, ruedas: __car.rueda?.map((r) => +r.agarre.toFixed(2)) };
  });
const { manejar } = conductor(page);
const cerca = (lat, lon) => peajes.slice().sort((a, b) => Math.hypot(a[0] - lat, a[1] - lon) - Math.hypot(b[0] - lat, b[1] - lon))[0];
for (const [n, lat, lon] of [["hudson", -34.7743, -58.1638], ["carcarana", -32.8762, -61.1698]]) {
  const t = cerca(lat, lon);
  await abrir(t[0], t[1], t[2], 75);
  console.log(n, t[4], JSON.stringify(await estado()));
  await foto(n + "-llegada");
  await porLaVia(page); // por una vía de la playa (peaje.js)
  if (!(await manejar(35, 30000, () => Math.min(...__world.tolls().map((t) => Math.hypot(t.x - __car.x, t.z - __car.z))) < 14))) console.log(n, "no llegó a la cabina");
  await foto(n + "-cabina");
  await manejar(35, 5000);
  console.log(n, "chapa", await page.evaluate(() => JSON.stringify(__car.damage?.engine ?? 0)));
  console.log(n, "después", JSON.stringify(await estado()));
}
// Un control, en una ruta de dos manos derecha (RN 35, La Pampa): en autopista no hay.
await abrir(-36.35, -64.27928, 0, 0);
await page.evaluate(() => (__vida.proximo = 0));
const hay = await manejar(80, 60000, () => !!__vida.control);
console.log("control", hay);
if (hay) {
  if (!(await manejar(70, 40000, () => !__vida.control || Math.hypot(__vida.control.x - __car.x, __vida.control.z - __car.z) < 130))) console.log("no se acercó al control");
  await foto("control-lejos");
  await manejar(35, 25000, () => !__vida.control || Math.hypot(__vida.control.x - __car.x, __vida.control.z - __car.z) < 28);
  await foto("control");
  console.log("en el control", JSON.stringify(await estado()));
}
await page.evaluate(() => __vida.pinchar(1, true, "golpe"));
// A la banquina: 4 m a la derecha del carril, despacio, y parar.
await page.evaluate(() => {
  globalThis.__objetivo = (L) => {
    const q = __carril(L), h = Math.atan2(q.x - __car.x, -(q.z - __car.z));
    return { x: q.x + Math.cos(h) * 4, z: q.z + Math.sin(h) * 4 };
  };
});
await manejar(30, 9000);
await manejar(0, 12000);
await page.waitForTimeout(1200);
console.log("goma", JSON.stringify(await estado()));
await foto("goma");
await page.keyboard.press("KeyE", { delay: 200 });
await page.waitForTimeout(1800);
await foto("cambiando");
await page.waitForTimeout(9000);
console.log("cambio", JSON.stringify(await estado()));
await foto("cambio");
console.log("errores", JSON.stringify([...errores]));
await browser.close();
