// Dejar un viaje a medio camino: Esc vuelve al auto, M va al mapa, y en la primera carga cerrar el mapa la retoma.
// Después de cada uno el juego tiene que andar. También la pantalla chica (390 x 780).
//   GPU=1 PUERTO=5197 node survey/cancelar-viaje.mjs [carpeta de capturas]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = process.argv[2],
  quiet = (ms) => new Promise((r) => setTimeout(r, ms));
if (dir) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ headless: false, // --headless=new: con ventana, al apagarse o bloquearse la pantalla Chromium dibuja un cuadro por segundo.
  args: [...(process.env.VENTANA ? [] : ["--headless=new"]), "--use-angle=d3d11", "--ignore-gpu-blocklist", "--window-position=-3000,40", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-features=CalculateNativeWinOcclusion"] });
let bad = 0;
const ok = (x, what) => (console.log(x ? "ok " : "MAL", what), x || bad++);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => ok(false, "error: " + e.message));
  const state = () => page.evaluate(() => ({ fly: document.body.classList.contains("flying"), on: document.getElementById("flight").classList.contains("on"), menu: document.querySelector("dialog").open, car: globalThis.__car ? [__car.x, __car.z] : null, t: globalThis.__time || 0, ll: globalThis.__car && __world.ll(__car.x, __car.z), place: document.getElementById("flightTitle").textContent }));
  const until = async (f, ms = 90000) => {
    for (const end = Date.now() + ms; Date.now() < end; await quiet(100)) if (f(await state())) return true;
    return false;
  };
  const shot = (n) => dir && page.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 80 });
  await page.goto(`http://localhost:${process.env.PUERTO || 5197}/`, { timeout: 120000 });
  await until((s) => s.fly);
  await quiet(2500);
  await page.keyboard.press("m");
  ok(await until((s) => s.menu && !s.fly, 3000), "primera carga: M abre el mapa");
  await quiet(500);
  await shot("primera-mapa");
  await page.keyboard.press("Escape");
  ok(await until((s) => s.fly && !s.menu, 2000), "cerrar el mapa retoma el viaje");
  ok(await until((s) => s.car && !s.fly), "y llega");
  await quiet(1500);
  const here = (await state()).ll;
  const go = async () => {
    await page.keyboard.press("m");
    await quiet(700);
    await page.fill("#point", "-31.4190, -64.1870");
    await page.click("#go");
    await until((s) => s.fly);
    await quiet(5000);
  };
  await go();
  await shot("viajando");
  await page.keyboard.press("Escape");
  const t = Date.now();
  await quiet(700);
  await shot("volviendo");
  ok(await until((s) => !s.fly, 25000), `Esc vuelve al auto (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  const s1 = await state();
  ok(Math.hypot(s1.ll[0] - here[0], s1.ll[1] - here[1]) < 1e-3 && !s1.menu && !s1.on, "en el mismo lugar");
  await page.keyboard.down("w");
  await quiet(2500);
  await page.keyboard.up("w");
  const s2 = await state();
  ok(Math.hypot(s2.car[0] - s1.car[0], s2.car[1] - s1.car[1]) > 1, "y se maneja");
  await shot("de-vuelta");
  await go();
  await page.click("#flightMap");
  ok(await until((s) => s.menu && !s.fly, 3000), "Otro destino abre el mapa");
  await quiet(600);
  await page.fill("#point", "-34.6000, -58.3850");
  await page.click("#go");
  ok(await until((s) => s.fly, 2000) && (await until((s) => !s.fly, 60000)), "y se elige otro (uno que ya está cargado)");
  await page.setViewportSize({ width: 390, height: 780 });
  await page.keyboard.press("m");
  await quiet(900);
  await shot("chica-mapa");
  await page.fill("#point", "-34.3496, -58.7932");
  await page.click("#go");
  await quiet(5000);
  await shot("chica-viaje");
  await page.keyboard.press("Escape");
  ok(await until((s) => !s.fly, 25000), "pantalla chica: vuelve");
  await quiet(700);
  await shot("chica-juego");
} finally {
  await browser.close();
}
console.log(bad ? bad + " mal" : "todo bien");
process.exitCode = bad ? 1 : 0;
