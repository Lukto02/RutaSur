// Pasar por un lugar a fondo y registrar qué hace volcar al auto: ruedas, alturas, choques.  GPU=1 node survey/subida-puente.mjs lat,lon,rumbo kmh [segundos]
import { chromium } from "playwright"; import "./turno-gpu.mjs"; import { conductor } from "./conductor.mjs";
const [q, kmh = 130, seg = 40] = process.argv.slice(2), [lat, lon, rumbo] = q.split(",");
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errores = new Set(); p.on("pageerror", (e) => errores.add(e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 });
await p.waitForTimeout(4000); for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
await p.evaluate(() => {
  globalThis.__R = []; let y0 = null, t0 = performance.now();
  const f = (t) => { const a = __car, w = __world, V = Math.hypot(a.vx, a.vz), y = a.rb?.X?.[1] ?? a.y, Q = a.rb?.Q;
    const up = Q ? 1 - 2 * (Q[0] * Q[0] + Q[2] * Q[2]) : 1;
    __R.push([((t - t0) / 1000).toFixed(2), (V * 3.6).toFixed(0), a.x.toFixed(1), a.z.toFixed(1), y?.toFixed(2), w.height(a.x, a.z).toFixed(2), (a.lift || 0).toFixed(2), up.toFixed(2), (a.steer ?? 0).toFixed?.(2), a.h.toFixed(3), JSON.stringify(w.ll(a.x, a.z).map((v) => +v.toFixed(5)))]); requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const cae = () => __R.length > 5 && +__R.at(-1)[7] < 0.6;
await conductor(p).manejar(+kmh, seg * 1000, cae);
await p.screenshot({ path: "survey/cache/subida.jpg", type: "jpeg", quality: 85 });
const R = await p.evaluate(() => __R), i = R.findIndex((r) => r[7] < 0.92);
console.log("t kmh x z y suelo lift arriba volante rumbo", i < 0 ? "NO volcó; máx " + Math.max(...R.map((r) => +r[1])) : "ladeado en " + i);
for (const r of i < 0 ? R.filter((_, k) => k % 60 === 0) : R.slice(Math.max(0, i - 40), i + 6)) console.log(r.join(" "));
console.log([...errores]); await b.close();
