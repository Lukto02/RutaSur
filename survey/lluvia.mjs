// Lluvia (rain.js): captura un punto con y sin lluvia y mide cuánto cuesta dibujar el cuadro en cada caso.
// Uso: PUERTO=5197 GPU=1 CALIDAD=alta [HORA=21] node survey/lluvia.mjs carpeta nombre lat lon rumbo
// Deja carpeta/nombre-seco.jpg y carpeta/nombre-lluvia.jpg. El costo: __draw() 60 veces seguidas
// (con un readPixels para esperar a la GPU), alternando seco y lluvia cuatro veces. Agente gráficos.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [dir, name, lat, lon, rumbo = 0] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU
    ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"]
    : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
p.on("console", (m) => m.type() === "error" && /THREE|shader/i.test(m.text()) && console.error(m.text().slice(0, 2000)));
const q = (process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : "") + (process.env.HORA ? "&hora=" + process.env.HORA : "");
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${q}`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 300000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(6000);
await p.keyboard.press("KeyH");
// EVAL="código": corre en la página antes de las capturas; INFO="expresión": se imprime con la lluvia prendida.
if (process.env.EVAL) await p.evaluate(process.env.EVAL);
for (const on of [0, 1]) {
  await p.evaluate((on) => globalThis.__lluvia(on), on);
  await p.waitForTimeout(4000);
  await p.screenshot({ path: `${dir}/${name}-${on ? "lluvia" : "seco"}.jpg`, type: "jpeg", quality: 88, timeout: 180000 });
  if (on && process.env.INFO) console.log(JSON.stringify(await p.evaluate(process.env.INFO)));
}
const cost = (on) =>
  p.evaluate((on) => {
    globalThis.__lluvia(on);
    const gl = globalThis.__renderer.getContext(),
      px = new Uint8Array(4);
    for (let i = 0; i < 5; i++) globalThis.__draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t = performance.now();
    for (let i = 0; i < 60; i++) {
      globalThis.__draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    return (performance.now() - t) / 60;
  }, on);
const ms = { seco: [], lluvia: [] };
for (let k = 0; k < 4; k++) {
  ms.seco.push(await cost(0));
  ms.lluvia.push(await cost(1));
}
const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)].toFixed(2);
console.log(JSON.stringify({ seco: med(ms.seco), lluvia: med(ms.lluvia), todo: ms }));
await browser.close();
