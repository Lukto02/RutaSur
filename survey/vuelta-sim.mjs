// Depuración de una vuelta de 90° (city.js): un auto que viene por una calle y dobla a la derecha
// o a la izquierda en una de doble mano. Imprime cada 0,2 s posición, velocidad, rumbo y de qué
// lado del eje anda.
//   node survey/vuelta-sim.mjs [derecha|izquierda] [ancho de la calle nueva=9]
import { City } from "../src/transito/city.js";

const [way = "derecha", width = 9] = process.argv.slice(2);
function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
// Viene hacia -z por x = 0 y dobla en (0, 0) hacia +x (derecha) o -x (izquierda).
const into = road(0, 100, 0, 0, "minor", 8, 1);
const out = way === "derecha" ? road(0, 0, 100, 0, "minor", +width) : road(0, 0, -100, 0, "minor", +width);
// Sin otra salida en el nudo, el recorrido sigue por `out` (lo arma city.js, como en el juego).
const roads = [into, out];
const world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
const city = new City(null, { count: 0 });
city.tick(0, world, { x: 150, z: -150, h: 0, vx: 0, vz: 0 });
const a = city.graph.edges.get(into),
  b = city.graph.edges.get(out);
const c = city.spawn({ e: a, dir: 1, lane: 0, t0: 0, t1: a.len }, 50, { x: 2, z: 50, fx: 0, fz: -1 });
c.v = 9;
for (let i = 1; i <= 30 * 9; i++) {
  city.tick(1 / 30, world, { x: 150, z: -150, h: 0, vx: 0, vz: 0 });
  if (i % 6) continue;
  const r = c.route[0],
    fx = r.e.ux * r.dir,
    fz = r.e.uz * r.dir,
    sx = r.dir > 0 ? r.e.ax : r.e.bx,
    sz = r.dir > 0 ? r.e.az : r.e.bz,
    side = -(c.x - sx) * fz + (c.z - sz) * fx;
  console.log(`${(i / 30).toFixed(1)} (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) ${(c.v * 3.6).toFixed(0)} km/h rumbo ${((c.h * 180) / Math.PI).toFixed(0)}° tramo ${r.e === a ? "a" : "b"} t ${c.t.toFixed(1)} lado ${side.toFixed(2)} giro ${c.yaw.toFixed(2)}`);
}
