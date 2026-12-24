// Sonda rápida de roadside.js en una entrada de survey/rutas.json: espera la tesela, imprime
// globalThis.__roadside, los errores de la página y los draw calls. Uso:
//   node survey/rutas-sonda.mjs nombre [segundos]
// Con CENITAL=radio saca además una foto desde arriba (survey/cache/rutas/sonda-<nombre>.jpg).
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [name = "areco8", secs = "240"] = process.argv.slice(2);
const e = JSON.parse(readFileSync(new URL("./rutas.json", import.meta.url), "utf8")).find((x) => x.nombre === name);
const port = process.env.PUERTO || 5194;
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", ...a);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (err) => log("error:", err.message));
p.on("console", (m) => {
  const t = m.text();
  if (m.type() === "warning" || m.type() === "error") if (/roadside|rutas/i.test(t) || m.type() === "error") log(m.type(), t.slice(0, 300));
});
const url = `http://localhost:${port}/?lat=${e.lat}&lon=${e.lon}&rumbo=${e.rumbo}&calidad=baja${process.env.SIN ? "&rutas=0" : ""}`;
log(url);
try {
  await p.goto(url, { timeout: 180000 });
  log("cargó la página");
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0), undefined, { timeout: +secs * 1000 });
  log("tesela lista");
  await p.waitForTimeout(4000);
  const info = await p.evaluate(() => ({ roadside: globalThis.__roadside, calls: globalThis.__renderer?.info.render.calls, tri: globalThis.__renderer?.info.render.triangles }));
  log(JSON.stringify(info));
  if (process.env.CENITAL) {
    await p.evaluate((r) => (globalThis.cenital = +r), process.env.CENITAL);
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(4000);
    mkdirSync(new URL("./cache/rutas/", import.meta.url), { recursive: true });
    await p.screenshot({ path: fileURLToPath(new URL(`./cache/rutas/sonda-${name}${process.env.SIN ? "-sin" : ""}.jpg`, import.meta.url)), type: "jpeg", quality: 85 });
    log("foto");
  }
} catch (err) {
  log("falló:", err.message.split("\n")[0]);
}
await browser.close();
