// Capturas del clima en varias regiones con un solo Chromium.
//   GPU=1 PUERTO=5197 node survey/clima-vistas.mjs carpeta "nombre,lat,lon,rumbo,hora,mes,clima[,código]" ...
// El código corre en la página con `C` (globalThis.__clima) y `W` (su weather) después de cargar; p. ej. "W.asoma();W.frente.d=22".
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...puntos] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] }),
  context = await browser.newContext({ viewport: { width: 1100, height: 620 } });
for (const s of puntos) {
  const [nombre, lat, lon, rumbo, hora, mes, clima, ...cod] = s.split(","),
    p = await context.newPage(),
    t0 = Date.now(),
    err = new Set();
  p.on("pageerror", (e) => err.add(e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => /CONTEXT_LOST|Shader Error|ERROR:/.test(m.text()) && err.add(m.text().slice(0, 900)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&mes=${mes}&clima=${clima}&calor=1`, { timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 40000 }).catch(() => {});
    if (cod.length) await p.evaluate((c) => new Function("C", "W", c)(globalThis.__clima, globalThis.__clima.weather), cod.join(","));
    await p.waitForTimeout(1000 * (process.env.ESPERA || 6));
    if (!process.env.HUD) await p.keyboard.press("KeyH");
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${dir}/${nombre}.jpg`, type: "jpeg", quality: 88 });
    console.log(nombre, Math.round((Date.now() - t0) / 1000) + " s", await p.evaluate(() => JSON.stringify({ t: globalThis.__clima.texto, ...Object.fromEntries(Object.entries(globalThis.__clima.weather.state).map(([k, v]) => [k, +v.toFixed(2)])), manto: +globalThis.__clima.weather.manto.toFixed(2), calor: +globalThis.__clima.calor.toFixed(2) })), [...err].join("\n"));
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0], [...err].join("\n"));
  }
  await p.close();
}
await browser.close();
