// Capturas y costo de las figuras de gente-dibujo.js solas (survey/gente.html), sin cargar el juego.
//   GPU=1 PUERTO=5197 node survey/gente.mjs [vista ...]     vistas: poses ropa cara lejos noche   (GRADOS=5 LLUVIA=1)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("./cache/gente/", import.meta.url));
mkdirSync(dir, { recursive: true });
const vistas = process.argv.slice(2);
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("  consola:", m.text().slice(0, 600)));
page.on("pageerror", (e) => console.log("  error:", e.message));
for (const v of vistas.length ? vistas : ["poses", "ropa", "cara", "lejos", "noche", "cuerpos", "acciones"]) {
  await page.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/gente.html?vista=${v}&grados=${process.env.GRADOS || 20}&lluvia=${process.env.LLUVIA || 0}&medir=${process.env.MEDIR || ""}&${process.env.EXTRA || ""}`);
  await page.waitForFunction(() => globalThis.__listo, undefined, { timeout: 60000 });
  console.log(v, JSON.stringify(await page.evaluate(() => globalThis.__listo)));
  await page.screenshot({ path: `${dir}${v}${process.env.SUFIJO || ""}${process.env.GRADOS || ""}${process.env.LLUVIA ? "-lluvia" : ""}.jpg`, type: "jpeg", quality: 90 });
}
await browser.close();
