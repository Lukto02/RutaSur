// Depuración de esquivar estacionados (city.js): calle de 10 m de doble mano con dos autos
// estacionados contra el cordón derecho. Imprime el corrimiento del carril y cada 0,2 s la x del
// auto y si toca alguno.
//   node survey/estacionados-sim.mjs
import { City } from "../src/transito/city.js";
import { contact } from "../src/fisica/collide.js";

function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const solids = [
  [3.88, -148, 3.88, -152.4, 0.88],
  [3.88, -160, 3.88, -164.4, 0.88],
];
const world = { tiles: new Map([["0,0", { roads: [road(0, 0, 0, -400, "secondary", 10)], signals: [], mx: 0, mz: 0 }]]), obstacles: () => solids, height: () => 0, bump: () => null, clock: 0 };
const far = { x: 150, z: -150, h: 0, vx: 0, vz: 0 };
const city = new City(null, { count: 0 });
city.tick(0, world, far);
const e = [...city.graph.edges.values()][0];
const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: 2.5, z: -100, fx: 0, fz: -1 });
c.v = 10;
city.tick(1 / 30, world, far);
const prof = e.prof.get(16) || e.prof.get(116);
console.log("corrimiento 120-190 m:", [...prof.off.slice(40, 64)].map((v) => v.toFixed(2)).join(" "));
console.log("medio ancho", c.wid, "medio largo", c.half);
for (let i = 1; i <= 30 * 9; i++) {
  city.tick(1 / 30, world, far);
  const t = solids.map((o) => contact(c, o, c.shape)).filter(Boolean);
  if (c.z < -135 && c.z > -180 && (i % 3 === 0 || t.length)) console.log(`z ${c.z.toFixed(1)} x ${c.x.toFixed(2)} v ${c.v.toFixed(1)}${t.length ? " TOCA " + t[0].depth.toFixed(2) : ""}`);
}
