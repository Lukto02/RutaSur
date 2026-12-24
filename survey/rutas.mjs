// Capturas de las entradas a pueblos y ciudades (survey/rutas.json) para revisar lo que rodea la
// ruta (roadside.js). Uso (con el servidor en 5194 o PUERTO=...):
//   node survey/rutas.mjs carpeta [nombre1 nombre2 ...]
// Escribe survey/cache/rutas/<carpeta>/<nombre>.jpg. Sin nombres, todas las de la lista. Cada una
// se repite si vite recarga la página en el medio (otro agente guardó un archivo): survey/juego.mjs.
// AEREA=1 suma una vista desde arriba detrás del auto (<nombre>-a.jpg); SIN=1 apaga roadside.js
// (?rutas=0) para la captura de antes.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { intentos, gameWait } from "./juego.mjs";

const [folder = "prueba", ...names] = process.argv.slice(2);
const all = JSON.parse(readFileSync(new URL("./rutas.json", import.meta.url), "utf8"));
const list = names.length ? all.filter((e) => names.includes(e.nombre)) : all;
const dir = new URL(`./cache/rutas/${folder}/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("  error:", e.message));
for (const e of list) {
  const url = `http://localhost:${port}/?lat=${e.lat}&lon=${e.lon}&rumbo=${e.rumbo}&calidad=${process.env.CALIDAD || "baja"}${process.env.SIN ? "&rutas=0" : ""}`;
  try {
    const info = await intentos(p, url, async () => {
      // Ortofoto (si hay vuelo del IGN: si no, queda Sentinel-2 y se sigue a los 60 s).
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 60000 }).catch(() => {});
      await gameWait(p, 3);
      await p.keyboard.press("KeyH");
      await gameWait(p, 0.5);
      await p.screenshot({ path: fileURLToPath(new URL(`${e.nombre}.jpg`, dir)), type: "jpeg", quality: 86, timeout: 120000 });
      const info = await p.evaluate(() => {
        const r = globalThis.__renderer?.info.render;
        return { calls: r?.calls, tri: r?.triangles };
      });
      if (process.env.AEREA) {
        await p.keyboard.press("KeyF");
        await gameWait(p, 2.5);
        await p.screenshot({ path: fileURLToPath(new URL(`${e.nombre}-a.jpg`, dir)), type: "jpeg", quality: 86, timeout: 120000 });
      }
      await gameWait(p, 0.1);
      return { ...info, roadside: await p.evaluate(() => globalThis.__roadside) };
    });
    console.log(e.nombre, "ok", JSON.stringify(info));
  } catch (err) {
    console.log(e.nombre, "falló:", err.message.split("\n")[0]);
  }
}
await browser.close();
