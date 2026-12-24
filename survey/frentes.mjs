// Cuadras de mentira con los frentes de suburb.js (survey/vitrina/frentes.js), sin mapa.
//   GPU=1 PUERTO=5197 node survey/frentes.mjs salida.jpg "e=centro-cba,echesortu&hora=14.5"
// "5231:e=..." usa otro puerto para esa imagen (antes y después desde dos copias, en un solo turno).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const args = process.argv.slice(2);
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  for (let i = 0; i < args.length; i += 2) {
    const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
    p.on("pageerror", (e) => console.error("ERR", e.stack));
    p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.error(m.text().slice(0, 900)));
    const [, puerto, pedido] = /^(?:(\d+):)?(.*)$/.exec(args[i + 1] || "");
    await p.goto(`http://localhost:${puerto || process.env.PUERTO || 5197}/survey/vitrina/frentes.html?${pedido}`);
    await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 90000 });
    console.log(await p.evaluate(() => globalThis.__medidas));
    await p.screenshot({ path: args[i], type: "jpeg", quality: 90, fullPage: true });
    await p.close();
  }
} finally {
  await b.close();
}
