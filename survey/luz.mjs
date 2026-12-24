// Variantes de luz en un mismo lugar, sin recargar el mapa: cada variante es código que se corre en
// la página (con __renderer, __sun, __hemi, __scene, __sky) y después se saca una captura.
//   node survey/luz.mjs nombre lat lon rumbo variantes.json
// variantes.json: [["nombre", "código"], ...]. Escribe survey/cache/luz/<nombre>-<variante>.jpg.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
const [name, lat, lon, rumbo, file] = process.argv.slice(2);
const variants = JSON.parse(readFileSync(file, "utf8"));
mkdirSync("survey/cache/luz", { recursive: true });
const browser = await chromium.launch({
  // GPU=1: la GPU de la PC (ANGLE sobre D3D11) en vez de swiftshader; CALIDAD=alta|baja fija la calidad.
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
p.on("console", (m) => m.text().startsWith("[[") && console.log(m.text()));
await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : ""}`);
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
// Como comparar.mjs: hasta que el mapa y la ortofoto estén cargados.
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(6000);
await p.addStyleTag({ content: "body > *:not(canvas):not(#view){visibility:hidden !important}" });
for (const [v, code] of variants) {
  await p.evaluate(code);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `survey/cache/luz/${name}-${v}.jpg`, type: "jpeg", quality: 88 });
  console.log(v);
}
await browser.close();
