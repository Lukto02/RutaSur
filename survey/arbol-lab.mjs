// Árboles sin cargar el juego: node survey/arbol-lab.mjs salida.png '{"especies":["platano","tipa"],"mes":1}' ... Un archivo por vista (-0, -1...).
// M=foliage.js (de src/vegetacion), TAM=1400x520, DIBUJO=1 para ver la textura de las hojas.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [salida, ...v] = process.argv.slice(2), E = process.env, [w, h] = (E.TAM || "1400x520").split("x");
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] }),
  p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("console", (m) => /error|warn/.test(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 1500)));
await p.goto(`http://localhost:${E.PUERTO || 5197}/survey/arbol-lab.html?w=${w}&h=${h}&m=${E.M || "foliage.js"}`);
await p.waitForFunction(() => globalThis.listo, undefined, { timeout: 60000 });
for (const [i, x] of v.entries()) {
  console.log(JSON.stringify(await p.evaluate((x) => globalThis.foto(x), JSON.parse(x))));
  await p.screenshot({ path: salida.replace(/(\.\w+)$/, `-${i}$1`) });
}
if (E.DIBUJO) {
  console.log("ms", await p.evaluate(() => globalThis.dibujo()));
  await p.screenshot({ path: salida.replace(/(\.\w+)$/, "-dibujo$1"), fullPage: true });
}
await b.close();
