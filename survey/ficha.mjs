// Ficha de los autos (frente, costado y atrás) con la luz, el cielo y el post-proceso del juego, sin mapa.
// Sin GPU=1 usa el procesador (segundos por modelo) y no ocupa turno de la placa.
//   PUERTO=5197 node survey/ficha.mjs salida.jpg "m=gol,p208&nivel=lod|completo|caja|propio&hora=14.5&color=a01818&vistas=frente,lado,atras"
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const args = process.argv.slice(2);
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  for (let i = 0; i < args.length; i += 2) {
    const p = await b.newPage({ viewport: { width: 1700, height: 900 } });
    p.on("pageerror", (e) => console.error("ERR", e.message));
    p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.error(m.text().slice(0, 300)));
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/vitrina/ficha.html?${args[i + 1] || ""}`);
    await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 90000 });
    console.log(await p.evaluate(() => globalThis.__medidas));
    await p.screenshot({ path: args[i], type: "jpeg", quality: 90, fullPage: true });
    await p.close();
  }
} finally {
  await b.close();
}
