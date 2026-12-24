// El GPS en el juego de verdad: marca un destino, espera los giros de OSM y muestra la indicación.   GPU=1 PUERTO=5197 node survey/giros-web.mjs lat,lon destLat,destLon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [[lat, lon], [a, b]] = process.argv.slice(2, 4).map((s) => s.split(",").map(Number));
const nav = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await nav.newPage({ viewport: { width: 900, height: 520 } }), errores = [];
p.on("pageerror", (e) => errores.push(e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__gps && globalThis.__police?.city?.graph?.edges.size, undefined, { timeout: 100000 });
await p.waitForTimeout(12000);
console.log(JSON.stringify(await p.evaluate(async ([a, b]) => {
  __gps.set(a, b, "Prueba");
  await new Promise((r) => setTimeout(r, 2500));
  const g = __police.city.graph;
  return { cuenta: g.giros?.cuenta, rev: g.giroRev, cola: g.giros?.cola.size, info: __gps.info, dichos: __gps.dichos.map((m) => m.texto), cartel: document.querySelector("#turnText").textContent, abajo: document.querySelector("#turnLeft").textContent, msTransito: __police.city.ms };
}, [a, b]), null, 1), "errores", errores);
if (process.argv[4]) await p.screenshot({ path: process.argv[4], quality: 90, type: "jpeg" });
await nav.close();
