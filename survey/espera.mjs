// Cuánto se espera hasta poder manejar y cuántas teselas entran antes: PRIMERAS=500 PUERTO=5245 node survey/espera.mjs lat,lon ...
// Con PRIMERAS=980 mide como era antes, con el mismo código: alternar los dos valores para comparar. Una página nueva por medición.
import { chromium } from "playwright";
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
let vez = 0;
for (const q of process.argv.slice(2)) for (const r of (process.env.PRIMERAS || "980,500").split(",")) {
  const [lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.route("**/world.js*", async (ruta) => { const a = await ruta.fetch(); ruta.fulfill({ response: a, body: (await a.text()).replace(/primeras = \d+/, "primeras = " + r) }); });
  const t0 = Date.now();
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=alta&hora=${process.env.HORA || 14}&policia=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 170000, polling: 200 });
    console.log(q, "hasta", r, "m:", ((Date.now() - t0) / 1000).toFixed(1), "s,", await p.evaluate(() => __world.tiles.size), "teselas");
    // MANEJAR=25: después, acelerando esos segundos, los cuadros largos y cuándo terminó de entrar el resto.
    if (process.env.MANEJAR) {
      // TOPES=24,14: ms por cuadro para armar teselas, uno por medición, alternados.
      const tope = (process.env.TOPES || "").split(",")[vez++ % (process.env.TOPES || "").split(",").length];
      if (tope) await p.evaluate((t) => (__turns.budget = +t), tope), console.log("    tope", tope);
      await p.keyboard.down("KeyW");
      console.log("    manejando", await p.evaluate(async (seg) => {
        const t0 = performance.now(), d = []; let a = t0, n = __world.tiles.size, cuando = 0;
        while (a - t0 < seg * 1000) { const t = await new Promise(requestAnimationFrame); d.push(t - a); a = t; if (__world.tiles.size !== n) (n = __world.tiles.size), (cuando = (t - t0) / 1000); }
        d.sort((x, y) => x - y); const q = (f) => d[Math.floor(d.length * f)].toFixed(0);
        return `${(d.length / seg).toFixed(0)} fps, mediana ${q(0.5)} ms, p95 ${q(0.95)}, peor ${d.at(-1).toFixed(0)}, ${d.filter((x) => x > 100).length} de más de 100 ms; ${n} teselas a los ${cuando.toFixed(0)} s`;
      }, +process.env.MANEJAR));
    }
  } catch (e) { console.log(q, r, "FALLÓ", e.message.slice(0, 140)); }
  await p.close();
}
await b.close();
