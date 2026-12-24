// Materiales de los glb de los autos: nombre, color, aspereza/metal, textura, triángulos y caja (en unidades
// del modelo, 0 a 1 de su largo) para saber qué es cada uno y ponerlo en MODELS (models.js).
//   PUERTO=5197 node survey/piezas.mjs gol,p208 [lod]
import { chromium } from "playwright";
const [names, lod] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage();
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/vitrina/piezas.html`);
  await p.waitForFunction(() => globalThis.__piezas, undefined, { timeout: 60000 });
  for (const n of names.split(",")) console.log("== " + n + "\n" + (await p.evaluate(([n, l]) => globalThis.__piezas(n, l), [n, !!lod])));
} finally {
  await b.close();
}
