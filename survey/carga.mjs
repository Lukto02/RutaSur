// ¿Carga un lugar nuevo? node survey/carga.mjs lat lon [segundos]
// Imprime errores de la página, pedidos de red fallidos o lentos (> 20 s) y cada cuánto el texto de
// #coords / del aviso de carga, para ver dónde se queda trabada la carga de una tesela.
import { chromium } from "playwright";

const [lat, lon, secs = 240] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 800, height: 500 } });
const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(0) + "s";
p.on("pageerror", (e) => console.log(at(), "ERROR", e.message));
p.on("console", (m) => m.type() === "error" && console.log(at(), "consola", m.text().slice(0, 300)));
p.on("requestfailed", (r) => console.log(at(), "FALLÓ", r.url().slice(0, 160), r.failure()?.errorText));
const start = new Map();
p.on("request", (r) => start.set(r, Date.now()));
p.on("requestfinished", (r) => {
  const d = (Date.now() - (start.get(r) || Date.now())) / 1000;
  if (d > 20) console.log(at(), "LENTO", d.toFixed(0) + "s", r.url().slice(0, 160));
});
await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&calidad=baja`, { timeout: 180000 });
let last = "";
for (let i = 0; i < Number(secs) / 5; i++) {
  const s = await p
    .evaluate(() => [document.querySelector("#coords")?.textContent, !!globalThis.__world, document.body.innerText.match(/Cargando[^\n]*/)?.[0]].join(" | "))
    .catch(() => "sin página");
  if (s !== last) console.log(at(), s);
  last = s;
  if (s.split(" | ")[0]) break;
  await p.waitForTimeout(5000);
}
await browser.close();
