// La picada en ruta: por qué aparece o no el rival. Maneja solo y cuenta en qué condición corta cada intento.
//    GPU=1 PUERTO=5245 node survey/picada-ruta.mjs lat,lon,rumbo [segundos]
import { chromium } from "playwright"; import "./turno-gpu.mjs"; import { conductor } from "./conductor.mjs";
const [q, seg = 60] = process.argv.slice(2), [lat, lon, rumbo] = q.split(",");
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errores = new Set(); p.on("pageerror", (e) => errores.add(e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=22&picadas=1`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 });
await p.waitForTimeout(3000);
await p.evaluate(() => {
  const P = __picadas, C = (globalThis.__cuenta = {}), n = (k) => (C[k] = (C[k] || 0) + 1);
  P.prob = () => 1; P.ruta = 15; globalThis.__fases = [];
  for (const m of ["enRuta", "traer", "adelante", "carrilLibre", "preparar"]) { const f = P[m].bind(P); P[m] = (...a) => { const r = f(...a); n(m + (r === undefined ? "" : r ? " sí" : " NO")); if (m === "enRuta") { const y = a[1]; C.ultima = `carriles ${y.e.lanes}, máxima ${(y.e.speed * 3.6).toFixed(0)}, largo ${y.e.len?.toFixed(0)}, t ${y.t?.toFixed(0)}, rampa ${!!y.e.ramp}, ruta ${P.ruta}`; } return r; }; }
  const ir = P.ir.bind(P); P.ir = (f) => (__fases.push(f), ir(f));
});
await conductor(p).manejar(95, seg * 1000);
console.log(JSON.stringify(await p.evaluate(() => ({ on: __picadas.on, v: Math.round(Math.hypot(__car.vx, __car.vz) * 3.6), rival: !!__picadas.rival, modo: __picadas.rival?.picada.modo, lejos: __picadas.rival && Math.round(Math.hypot(__picadas.rival.x - __car.x, __picadas.rival.z - __car.z)), fases: __fases, ...__cuenta }))), [...errores]);
await b.close();
