// El tránsito en ruta dentro del juego: maneja 50 s y dice cuántos hay adelante de cada mano y cuántos pasó; captura al final.
//   GPU=1 PUERTO=5197 node survey/filtrar-vivo.mjs salida.jpg lat lon rumbo km/h
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { conductor } from "./conductor.mjs";
const [sale, lat, lon, rumbo, kmh] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1120, height: 630 } });
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=media&hora=15&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__police, undefined, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(1500);
const antes = new Map(); let pasados = 0, frente = 0, V = 0, n = 0, va = 0, viene = 0, ult = 0;
await conductor(p).manejar(+kmh, 50000, undefined, async () => {
  if (Date.now() - ult < 400) return; ult = Date.now();
  const q = await p.evaluate(() => { const c = __car, s = Math.sin(c.h), k = Math.cos(c.h); return { v: Math.hypot(c.vx, c.vz) * 3.6, l: __police.city.cars.map((o) => [o.id, (o.x - c.x) * s - (o.z - c.z) * k, o.vx * s - o.vz * k >= 0, Math.hypot(o.x - c.x, o.z - c.z)]) }; });
  V += q.v; n++;
  for (const [id, a, m, d] of q.l) { if (a > 0) m ? va++ : viene++; if (antes.get(id) > 0 && a <= 0 && d < 60) m ? pasados++ : frente++; antes.set(id, a); }
});
await p.screenshot({ path: sale, type: "jpeg", quality: 88 });
console.log(sale.split("/").pop(), `media ${(V / n).toFixed(0)} km/h, adelante ${(va / n).toFixed(1)} van y ${(viene / n).toFixed(1)} vienen; pasó ${pasados}, se cruzó ${frente}`);
await b.close(); process.exit();
