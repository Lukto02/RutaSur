// Graba el recorrido del conductor de prueba: velocidad, desvío del carril, ángulo, cuadros por segundo y golpes, cada medio segundo.
//    [GPU=1] PUERTO=5197 node survey/recorrido.mjs lat lon rumbo [kmh] [segundos]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { conductor } from "./conductor.mjs";
const [lat, lon, rumbo, kmh = 88, seg = 45] = process.argv.slice(2);
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=baja&hora=15`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
await p.waitForTimeout(2000);
await p.evaluate(() => {
  globalThis.__n = 0;
  const f = () => (globalThis.__n++, requestAnimationFrame(f));
  f();
});
let t = Date.now(), n = 0;
const t0 = t;
await conductor(p).manejar(+kmh, seg * 1000, () => document.querySelector("#notice, #note")?.textContent?.includes("Volcaste"), async () => {
  if (Date.now() - t < 500) return;
  const q = await p.evaluate(() => {
    const c = __car, o = __carril(0.1), s = Math.sin(c.h), k = Math.cos(c.h), near = __world.obstacles(c.x, c.z, 4, c.lift || 0).length, a = (__police.city.cars || []).map((v) => Math.hypot(v.x - c.x, v.z - c.z)).sort((x, y) => x - y)[0];
    return { n: __n, v: +(Math.hypot(c.vx, c.vz) * 3.6).toFixed(0), lado: o && +((c.x - o.x) * k + (c.z - o.z) * s).toFixed(1), giro: +(c.yaw || 0).toFixed(2), yaw: +(c.steer ?? c.rb?.steer ?? 0).toFixed(2), cosas: near, auto: a && +a.toFixed(0), y: c.rb && +c.rb.P[1].toFixed(2), vuelco: c.rb?.Q && +(1 - 2 * (c.rb.Q[0] ** 2 + c.rb.Q[2] ** 2)).toFixed(2), daño: +(c.damage?.engine ?? 0).toFixed(2), ll: __world.ll(c.x, c.z).map((x) => x.toFixed(5)).join(",") };
  });
  const u = Date.now();
  console.log(((u - t0) / 1000).toFixed(1), "fps", ((q.n - n) / ((u - t) / 1000)).toFixed(0), JSON.stringify(q));
  (t = u), (n = q.n);
  return q.vuelco < 0.3;
});
await b.close();
