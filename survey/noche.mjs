// Hora del día: capturas de un mismo punto a varias horas y cuántas luminarias hay cerca.
// Uso (servidor en 5194): node survey/noche.mjs carpeta lat lon rumbo [horas separadas por coma]
// GPU=1 y CALIDAD=alta|baja como en captura.mjs. Agente gráficos.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [dir, lat, lon, rumbo = 0, horas = "8.5,17.7,22"] = process.argv.slice(2);
const args = process.env.GPU ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ args });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
const q = process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : "";
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${q}`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 300000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(5000);
await p.keyboard.press("KeyH");
// EVAL="código": se corre en la página antes de las capturas (para probar variantes de luz).
if (process.env.EVAL) await p.evaluate(process.env.EVAL);
// INFO="expresión": se imprime su valor (JSON) antes de las capturas.
if (process.env.INFO) console.log(JSON.stringify(await p.evaluate(process.env.INFO)));
for (const h of horas.split(",")) {
  await p.evaluate((h) => globalThis.__setHour(+h), h);
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => ({
    hora: globalThis.__hora,
    luminarias: [...globalThis.__world.tiles.values()].reduce((s, t) => s + (t.lamps?.length || 0) / 3, 0),
  }));
  console.log(JSON.stringify(info));
  await p.screenshot({ path: `${dir}/${h}.jpg`, type: "jpeg", quality: 88 });
  // VARIANTES="código1;;código2": cada una se corre después de poner la hora y se captura aparte
  // (${h}-v1.jpg...). La hora se vuelve a poner antes de cada una.
  const variants = (process.env.VARIANTES || "").split(";;").filter(Boolean);
  for (const [n, code] of variants.entries()) {
    await p.evaluate((h) => globalThis.__setHour(+h), h);
    await p.evaluate(code);
    await p.evaluate(() => (globalThis.__renderer.shadowMap.needsUpdate = true));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${dir}/${h}-v${n + 1}.jpg`, type: "jpeg", quality: 88 });
  }
}
await browser.close();
