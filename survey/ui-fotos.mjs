// Las pantallas de la interfaz: carga, manejo y cada una del menú.  GPU=1 node survey/ui-fotos.mjs carpeta [lat,lon]   (PUERTO, ANCHO, ALTO, HORA)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, q = "-34.6048,-58.3813"] = process.argv.slice(2), [lat, lon] = q.split(","), E = process.env;
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: +(E.ANCHO || 1440), height: +(E.ALTO || 810) } });
// Sin GPU sale un rectángulo negro en el espejo vertical de cada panel opaco: es del dibujo por software, no de la interfaz.
if (!E.GPU) console.log("sin GPU: los rectángulos negros arriba de los paneles son de la captura");
p.on("pageerror", (e) => console.log("ERROR", e.message));
const foto = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 90 });
await p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${lat}&lon=${lon}&hora=${E.HORA || 14}`, { waitUntil: "commit" });
await p.waitForTimeout(3500);
await foto("0-carga");
await p.waitForFunction(() => globalThis.__world && !document.body.matches(".cargando,.flying") && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
await p.waitForTimeout(8000);
await foto("1-hud");
await p.keyboard.press("Escape");
await p.waitForTimeout(1200);
await foto("2-pausa");
let k = 3;
for (const t of ["mapa", "viajes", "rally", "garaje", "taller", "ajustes", "controles", "creditos"]) {
  await p.evaluate((t) => __menu.open(t), t);
  await p.waitForTimeout(["mapa", "viajes", "rally"].includes(t) ? 4000 : 1500);
  await foto(`${k++}-${t}`);
}
await b.close();
