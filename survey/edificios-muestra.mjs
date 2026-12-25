// Capturas del muestrario (edificios-muestra-pagina.js): GPU=1 TURNOS_GPU=4 PUERTO=5197 node survey/edificios-muestra.mjs carpeta [manzana ...]
//   LL=-31.42,-64.19 la región; HORA=noche; LEJOS=1 sin el relieve de cerca; CAL=ultra.  Una captura por vista: calle, aire y costado de cada manzana.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...pedidas] = process.argv.slice(2), que = pedidas.length ? pedidas : ["casas", "medios", "torres", "industria", "escuela", "hospital", "hiper"];
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | ")));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 900)));
const VISTAS = { calle: [[-6, 1.7, 2], [40, 5, -4]], aire: [[-14, 26, 26], [38, 3, -14]], frente: [[34, 1.7, 3.5], [22, 5.5, -14]] };
try {
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/edificios-muestra.html?que=${que}&ll=${process.env.LL || "-34.35,-58.79"}&hora=${process.env.HORA || "dia"}&calidad=${process.env.CAL || "alta"}`, { waitUntil: "commit", timeout: 60000 });
  await p.waitForFunction(() => globalThis.__listo, undefined, { timeout: 90000 });
  for (const k of que) for (const [v, [ojo, mira]] of Object.entries(VISTAS)) {
    if (process.env.SOLO && !process.env.SOLO.split(",").includes(v)) continue;
    console.log(await p.evaluate(([k, o, m, c]) => __vista(k, o, m, 60, c), [k, ojo, mira, !process.env.LEJOS]));
    await p.locator("canvas").screenshot({ path: `${dir}/${k}-${v}${process.env.SUF || ""}.jpg`, type: "jpeg", quality: 88 });
  }
} catch (e) { console.log("FALLÓ", e.message.split("\n")[0]); }
await b.close();
