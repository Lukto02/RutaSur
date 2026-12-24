// Tránsito en el juego (city.js; GPU=1 y PUERTO=5197 para el servidor de pruebas, si no 5194): carga el lugar, espera tiempo de juego y
// cada 2 s imprime cuántos autos hay, la velocidad media, cuántos están parados, chocados o fuera de
// su carril, los que andan del lado izquierdo de una calle de doble mano y los que se tocan.
// Al final, una captura desde donde quedó el auto propio y otra 14 m detrás del auto del tránsito más cercano.
//   node survey/transito.mjs nombre lat lon [segundos=30]
// Escribe survey/cache/transito/<nombre>-*.jpg (o en la carpeta CARPETA).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const [name, lat, lon, secs = 30] = process.argv.slice(2);
const dir = process.env.CARPETA ? new URL("../" + process.env.CARPETA + "/", import.meta.url) : new URL("./cache/transito/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  // Otros agentes guardan archivos y vite recarga la página: se repite desde acá (juego.mjs).
  await intentos(p, `http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=0`, async () => {
  const t0 = performance.now();
  for (let k = 0; k < secs / 2; k++) {
    await gameWait(p, 2);
    console.log(
      await p.evaluate(async () => {
        const { pair } = await import("/src/fisica/collide.js");
        const city = globalThis.__traffic,
          me = globalThis.__car;
        const cars = city.cars;
        const side = (c) => {
          const r = c.route[0],
            e = r.e,
            fx = e.ux * r.dir,
            fz = e.uz * r.dir;
          return -(c.x - (r.dir > 0 ? e.ax : e.bx)) * fz + (c.z - (r.dir > 0 ? e.az : e.bz)) * fx;
        };
        const left = cars.filter((c) => c.state === "drive" && !c.route[0].e.oneway && c.t > 15 && c.t < c.route[0].t1 - 15 && side(c) < 0.3);
        let touch = 0;
        for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) if (Math.abs((cars[a].lift || 0) - (cars[b].lift || 0)) < 2.5 && pair(cars[a], cars[b], cars[a].shape, cars[b].shape)) touch++;
        const v = cars.reduce((s, c) => s + c.v, 0) / (cars.length || 1);
        const near = cars.map((c) => Math.hypot(c.x - me.x, c.z - me.z)).sort((a, b) => a - b);
        return `${globalThis.__time.toFixed(0)} s (${city.ms?.toFixed(2)} ms): ${cars.length}/${city.target} autos (${city.graph.edges.size} tramos), media ${(v * 3.6).toFixed(0)} km/h, parados ${cars.filter((c) => c.v < 0.2 && c.state === "drive").length}, chocados ${cars.filter((c) => c.state !== "drive").length}, fuera del carril ${cars.filter((c) => c.off > 2.5).length}, a la izquierda ${left.length}, tocándose ${touch}, el más cerca a ${near[0]?.toFixed(0)} m`;
      }),
    );
  }
  console.log(`(${((performance.now() - t0) / 1000).toFixed(0)} s reales)`);
  writeFileSync(new URL(name + "-auto.jpg", dir), await p.screenshot({ type: "jpeg", quality: 85 }));
  // Al auto del tránsito más cercano, desde atrás del auto propio mirando hacia él.
  await p.evaluate(() => {
    const city = globalThis.__traffic,
      me = globalThis.__car;
    const c = city.cars.filter((c) => c.state === "drive").sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
    if (!c) return;
    // El auto propio 14 m detrás del del tránsito, en su carril, mirando para el mismo lado.
    const fx = Math.sin(c.h),
      fz = -Math.cos(c.h);
    Object.assign(me, { x: c.x - fx * 14, z: c.z - fz * 14, h: c.h, vx: 0, vz: 0, yaw: 0 });
  });
  await gameWait(p, 1.5);
  writeFileSync(new URL(name + "-detras.jpg", dir), await p.screenshot({ type: "jpeg", quality: 85 }));
  });
} finally {
  await browser.close();
}
