// Carga un punto y muestra todo lo que la página escribe en la consola y los errores (para cuando una
// captura no llega a cargar la zona). Uso: PUERTO=5197 node survey/consola.mjs lat lon [segundos]
// INIT="código" corre en la página antes de cargar (p. ej. una bandera global para apagar algo).
// Agente gráficos.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [lat, lon, secs = 90] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.log("ERROR", e.message, (e.stack || "").split("\n").slice(0, 4).join(" | ")));
p.on("console", (m) => console.log(m.type(), m.text().slice(0, 600)));
p.on("requestfailed", (r) => console.log("FALLÓ", r.url().slice(0, 200), r.failure()?.errorText));
if (process.env.INIT) await p.addInitScript(process.env.INIT);
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}`, { timeout: 120000 });
await p.waitForTimeout(+secs * 1000);
console.log("aviso:", await p.evaluate(() => document.querySelector("#notice")?.textContent));
await browser.close();
