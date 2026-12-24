// Varias capturas del juego con un solo Chromium (captura.mjs abre uno por punto: 45 a 170 s cada una).
// Las páginas comparten la caché, así que del segundo punto en adelante casi no se baja nada de nuevo.
//   GPU=1 PUERTO=5197 node survey/capturas.mjs carpeta nombre,lat,lon,rumbo[,hora[,clima]] ...
// Espera la ortofoto a lo sumo ORTO segundos (40): si no llegó lo dice (SIN ORTOFOTO) y la captura no sirve
// para juzgar el suelo. Imprime cuánto tardó cada una.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";

const [dir, ...points] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const registro = []; // lo último que dijo el navegador, por si la página se cae
const browser = await chromium.launch({
  logger: { isEnabled: (n) => n === "browser", log: (n, g, x) => (registro.push(String(x).slice(0, 300)), registro.length > 300 && registro.shift()) },
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
// Con qué código se cae una página (Page crashed no dice nada).
const raiz = await browser.newBrowserCDPSession();
await raiz.send("Target.setDiscoverTargets", { discover: true });
raiz.on("Target.targetCrashed", (e) => console.log("  CAÍDA", e.status, "código", e.errorCode, "0x" + (e.errorCode >>> 0).toString(16)));
const context = await browser.newContext({ viewport: { width: 1100, height: 640 } });
for (const point of points) {
  const [name, lat, lon, rumbo = 0, hora, clima] = point.split(","),
    t0 = Date.now();
  const p = await context.newPage();
  // Un error de sintaxis deja la página sin arrancar: se corta ahí y no a los 90 s.
  const errores = new Map();
  const roto = new Promise((_, no) =>
    p.on("pageerror", (e) => {
      // Uno por cuadro llenaba la salida: el primero con su pila; los demás se cuentan.
      const k = errores.get(e.message) || 0;
      errores.set(e.message, k + 1);
      if (!k) console.error(name, "ERROR", e.stack.split("\n").slice(0, 5).join(" | "));
      if (e.name === "SyntaxError") no(e);
    }),
  );
  roto.catch(() => {});
  p.on("console", (m) => /CONTEXT_LOST|Shader Error/.test(m.text()) && console.error(name, m.text().slice(0, 300)));
  try {
    await p.goto(
      `http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}${hora ? "&hora=" + hora : ""}${clima ? "&clima=" + clima : ""}`,
      { timeout: 60000 },
    );
    await Promise.race([roto, p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 90000 })]);
    const orto = await p
      .waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 40) })
      .then(() => true, () => false);
    await p.addStyleTag({ content: "vite-error-overlay{display:none}" }); // el cartel de un archivo ajeno a medio editar
    await p.waitForTimeout(5000);
    // Los lugares hechos a mano se arman de a ratos: con la PC cargada tardan más que esos 5 s y no salían en la foto.
    await p.waitForFunction(() => { const v = globalThis.__hitos; return !v || (!v.armando && ![...v.vivos.values()].some((q) => q.cargando)); }, undefined, { timeout: 25000 }).catch(() => console.log("un lugar quedó sin armar"));
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${dir}/${name}.jpg`, type: "jpeg", quality: 88 });
    console.log(name, "ok", Math.round((Date.now() - t0) / 1000) + " s", orto ? "" : "SIN ORTOFOTO", [...errores].map(([m, k]) => `${k} × ${m}`).join("; "));
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0]);
    if (/crash|closed/i.test(e.message)) console.log("  navegador> " + registro.slice(-8).join("\n  navegador> "));
  }
  await p.close();
}
await browser.close();
