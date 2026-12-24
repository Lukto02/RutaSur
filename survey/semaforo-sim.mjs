// Depuración de un semáforo en rojo (city.js): un auto que llega a 47 km/h a una esquina con
// semáforo (línea a 6 m del nudo). Imprime cada medio segundo posición, velocidad y estado.
//   node survey/semaforo-sim.mjs
import { City } from "../src/transito/city.js";
import { signalState } from "../src/calles/signals.js";

function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const roads = [road(0, 0, 0, -300, "secondary", 10), road(0, -300, 0, -400, "secondary", 10), road(-100, -300, 0, -300, "minor", 8), road(0, -300, 100, -300, "minor", 8)];
const sig = { x: 0, z: -300, offset: 18, approaches: [{ road: roads[0], ex: 0, ez: -300, group: 0, back: 6 }] };
const world = { tiles: new Map([["0,0", { roads, signals: [sig], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
const me = { x: 150, z: -150, h: 0, vx: 0, vz: 0 };
const city = new City(null, { count: 0 });
city.tick(0, world, me);
const e = city.graph.edges.get(roads[0]);
console.log("luz en el tramo:", !!e.lights?.[1], "estado", signalState(0, 18, 0));
const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 150, { x: 2.5, z: -150, fx: 0, fz: -1 });
c.v = 13;
for (let i = 1; i <= 30 * 16; i++) {
  city.tick(1 / 30, world, me);
  if (i % 30 === 0) console.log(`${i / 30} s: z ${c.z.toFixed(1)} v ${c.v.toFixed(2)} ${c.state} ruta ${c.route.length} t1 ${c.route[0].t1.toFixed(1)} esperando ${c.committed ? "no (comprometido)" : "sí"}`);
}
