// Dónde está trabado el juego (agente regiones): carga un lugar y, a los N segundos, pausa el hilo
// principal con el depurador (CDP) e imprime la pila. Para cargas que no terminan nunca.
// Uso: node survey/regiones-pausa.mjs lat lon [segundos=60] [puerto=5197]
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [lat, lon, secs = 60, port = 5197] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("error:", e.message));
const cdp = await p.context().newCDPSession(p);
await cdp.send("Debugger.enable");
p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 120000 }).catch(() => {});
await new Promise((r) => setTimeout(r, secs * 1000));
console.log(
  await p.evaluate(() => ({
    coords: document.querySelector("#coords")?.textContent,
    aviso: [...document.querySelectorAll("div")].find((d) => /Cargando/.test(d.textContent) && d.children.length === 0)?.textContent,
    tiles: globalThis.__world?.tiles?.size,
  })),
);
for (let k = 0; k < 3; k++) {
  const paused = new Promise((r) => cdp.once("Debugger.paused", r));
  await cdp.send("Debugger.pause");
  const ev = await paused;
  console.log("--- pausa", k);
  for (const f of ev.callFrames.slice(0, 8)) console.log(f.functionName || "(anónima)", f.url.split("/").pop(), f.location.lineNumber + 1);
  await cdp.send("Debugger.resume");
  await new Promise((r) => setTimeout(r, 3000));
}
await browser.close();
