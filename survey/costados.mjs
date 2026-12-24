// Lo medido y lo dibujado en los costados de las calles cerca de un punto: `sidesAt` de world.js (clase,
// ancho, sides de la ortofoto [0 sin dato, 1 vereda, 2 pasto, 3 tierra], walk de pave, verge, facing).
// Para ver por qué un lado sale sin vereda. Uso: PUERTO=5197 node survey/costados.mjs lat lon [radio=40]
// Agente mapa (tanda 6).
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [lat, lon, radius = 40] = process.argv.slice(2).map(Number);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 800, height: 500 } });
p.on("pageerror", (e) => console.error("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 300000 });
// La ortofoto mide los costados después de armar la tesela.
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(8000);
const out = await p.evaluate(([a, b, r]) => globalThis.sidesAt?.(a, b, r) || [], [lat, lon, radius]);
// sidesAt lo pone world.js recién con la ortofoto medida.
if (!out.length) console.log("sin datos: no llegó la ortofoto (o no hay calles a menos de", radius, "m)");
for (const o of out)
  console.log(
    o.lat.toFixed(6),
    o.lon.toFixed(6),
    o.kind.padEnd(9),
    "ancho",
    o.w,
    "lados",
    JSON.stringify(o.sides || null),
    "vereda",
    JSON.stringify(o.walk || null),
    "pasto",
    JSON.stringify(o.verge || null),
    o.oneway ? "mano " + o.oneway : "",
    o.dirt ? "tierra" : "",
    o.facing ? "da a autopista " + JSON.stringify(o.facing) : "",
    // Casas por hectárea de cada lado (quinta.js; -1: hay galpones) y si es calle de quinta.
    o.density ? "casas/ha " + JSON.stringify(o.density) + (o.quinta ? " quinta " + JSON.stringify(o.quinta) : "") : "",
  );
await browser.close();
