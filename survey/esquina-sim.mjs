// Depuración de una esquina (city.js): una calle chica de mano única que cruza una avenida, un
// auto en cada una llegando a la vez. Imprime posición, velocidad y estado cada medio segundo.
//   node survey/esquina-sim.mjs
import { City } from "../src/transito/city.js";

function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const roads = [road(0, 200, 0, 0, "minor", 8, 1), road(0, 0, 0, -200, "minor", 8, 1), road(-200, 0, 0, 0, "primary", 14, 1), road(0, 0, 200, 0, "primary", 14, 1)];
const world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
const far = { x: 150, z: -150, h: 0, vx: 0, vz: 0 };
const city = new City(null, { count: 0 });
city.tick(0, world, far);
const [m1, , p1] = roads.map((r) => city.graph.edges.get(r));
const minor = city.spawn({ e: m1, dir: 1, lane: 0, t0: 0, t1: m1.len }, 140, { x: -1, z: 60, fx: 0, fz: -1 });
const main = city.spawn({ e: p1, dir: 1, lane: 0, t0: 0, t1: p1.len }, 140, { x: -60, z: 4, fx: 1, fz: 0 });
minor.v = main.v = 12;
// Los dos siguen derecho.
const m2 = city.graph.edges.get(roads[1]),
  p2 = city.graph.edges.get(roads[3]);
minor.route.push({ e: m2, dir: 1, lane: 0, t0: 0, t1: m2.len, turn: 0 });
main.route.push({ e: p2, dir: 1, lane: 0, t0: 0, t1: p2.len, turn: 0 });
const f = (c) => `(${c.x.toFixed(1)}, ${c.z.toFixed(1)}) ${(c.v * 3.6).toFixed(0)} km/h ${c.state} ruta ${c.route.length} fin ${!!c.end} espera ${c.wait.toFixed(1)}`;
for (let i = 1; i <= 30 * 12; i++) {
  city.tick(1 / 30, world, far);
  if (i % 15 === 0) console.log((i / 30).toFixed(1), "chica", f(minor), "| avenida", f(main));
}
