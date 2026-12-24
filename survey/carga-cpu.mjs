// Tareas largas del hilo principal al cargar una tesela andando, sin dibujar (render y compileAsync vacíos): mide sólo
// lo que cuesta armarla, sin la placa ni el turno de la GPU, y se repite mucho mejor que los fps. Alterna los
// servidores (uno con cada versión) y al final da la mediana de cada uno.
//   node survey/carga-cpu.mjs 5211,5212 [repeticiones=3] [lat lon]
import { chromium } from "playwright";

const [ports, times = "3", lat = "-31.4189363", lon = "-64.1935255"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const rows = {};
const median = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
for (let k = 0; k < +times; k++)
  for (const port of ports.split(",")) {
    const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
    page.on("pageerror", (e) => console.error(port, "error:", e.message));
    await page.addInitScript(() => {
      let R;
      Object.defineProperty(globalThis, "__renderer", {
        configurable: true,
        get: () => R,
        set(r) {
          R = r;
          r.render = () => {};
          r.compileAsync = async () => {};
        },
      });
      globalThis.__largas = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) globalThis.__largas.push([e.startTime, e.duration]);
      }).observe({ type: "longtask" });
    });
    await page.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14.5`, { timeout: 120000 });
    await page.waitForFunction(() => document.querySelector("#coords")?.textContent && !globalThis.__world.pending.size, undefined, { timeout: 200000 });
    await page.waitForTimeout(12000);
    const r = await page.evaluate(async () => {
      const w = globalThis.__world,
        c = globalThis.__car,
        t0 = performance.now(),
        before = w.tiles.size;
      let worst = 0,
        last = t0,
        on = true;
      const tick = () => {
        const t = performance.now();
        worst = Math.max(worst, t - last);
        last = t;
        if (on) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      // Dos teselas a la vez, como al pasar por una esquina de la grilla.
      await Promise.race([w.stream(c.x + 1200, c.z), 0]);
      w.stream(c.x, c.z + 1200);
      while (w.pending.size || w.tiles.size === before) await new Promise((ok) => setTimeout(ok, 50));
      const loaded = performance.now() - t0;
      await new Promise((ok) => setTimeout(ok, 8000)); // la ortofoto y campo.js
      on = false;
      const long = globalThis.__largas.filter((l) => l[0] >= t0).map((l) => l[1]);
      return {
        nuevas: w.tiles.size - before,
        cargaMs: Math.round(loaded),
        largas50: long.length,
        largas100: long.filter((d) => d > 100).length,
        sumaMs: Math.round(long.reduce((a, b) => a + b, 0)),
        peorTarea: Math.round(Math.max(0, ...long)),
        peorCuadro: Math.round(worst),
      };
    });
    await page.close();
    console.log(port, JSON.stringify(r));
    (rows[port] ||= []).push(r);
  }
for (const [port, list] of Object.entries(rows))
  console.log("mediana", port, JSON.stringify(Object.fromEntries(Object.keys(list[0]).map((q) => [q, median(list.map((r) => r[q]))]))));
await browser.close();
