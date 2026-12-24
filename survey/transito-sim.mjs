// Tránsito sin navegador (city.js) en una cuadrícula de manzanas de 100 m: calles norte-sur de doble
// mano, este-oeste de mano única alternada y una avenida en z = 0. Imprime cada 5 s cuántos autos
// hay, la velocidad media, cuántos están parados, los toques entre ellos y los que andan del lado
// equivocado (con detalle).
//   node survey/transito-sim.mjs [segundos=60] [autos=30]
import { City } from "../src/transito/city.js";
import { pair } from "../src/fisica/collide.js";

const [secs = 60, count = 30] = process.argv.slice(2).map(Number);
function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const roads = [];
for (let i = -3; i <= 3; i++) for (let j = -3; j < 3; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "minor", 9));
for (let j = -3; j <= 3; j++)
  for (let i = -3; i < 3; i++)
    roads.push(j === 0 ? road(i * 100, 0, (i + 1) * 100, 0, "primary", 14) : road(i * 100, j * 100, (i + 1) * 100, j * 100, "minor", 8, j % 2 ? 1 : -1));
const world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
const city = new City(null, { count });
const me = { x: 0, z: 40, h: 0, vx: 0, vz: 0 };
let touches = 0;
const side = (c) => {
  const r = c.route[0],
    e = r.e,
    fx = e.ux * r.dir,
    fz = e.uz * r.dir,
    sx = r.dir > 0 ? e.ax : e.bx,
    sz = r.dir > 0 ? e.az : e.bz;
  return -(c.x - sx) * fz + (c.z - sz) * fx;
};
for (let i = 1; i <= secs * 30; i++) {
  world.clock += 1 / 30;
  city.tick(1 / 30, world, me);
  for (let a = 0; a < city.cars.length; a++)
    for (let b = a + 1; b < city.cars.length; b++) if (pair(city.cars[a], city.cars[b], city.cars[a].shape, city.cars[b].shape)) touches++;
  if (i % 15 === 0)
    for (const c of city.cars) {
      const r = c.route[0];
      if (c.state === "drive" && !r.e.oneway && c.t > 15 && c.t < r.t1 - 15 && side(c) < 0.5 && !c.told) {
        c.told = true;
        const h = (Math.atan2(r.e.ux * r.dir, -r.e.uz * r.dir) - c.h) * 57.3;
        console.log(`  #${c.id} del lado izquierdo: lado ${side(c).toFixed(2)} t ${c.t.toFixed(1)} v ${(c.v * 3.6).toFixed(0)} km/h, rumbo respecto del tramo ${(((h + 540) % 360) - 180).toFixed(0)}°, carril ${r.lane}/${r.e.lanes} ancho ${r.e.w}, vuelta ${c.lastTurn?.toFixed(2)}`);
      }
    }
  if (i % 150) continue;
  const bad = city.cars.filter((c) => {
    const r = c.route[0];
    return c.state === "drive" && ((r.e.oneway && r.e.oneway !== r.dir) || (!r.e.oneway && c.t > 15 && c.t < r.t1 - 15 && side(c) < 0.5));
  });
  const v = city.cars.reduce((s, c) => s + c.v, 0) / (city.cars.length || 1);
  console.log(
    `${(i / 30).toFixed(0)} s: ${city.cars.length} autos, media ${(v * 3.6).toFixed(0)} km/h, parados ${city.cars.filter((c) => c.v < 0.2).length}, toques ${touches}, mal ${bad.length}`,
    bad.slice(0, 3).map((c) => `#${c.id} lado ${side(c).toFixed(1)} t ${c.t.toFixed(0)}/${c.route[0].t1.toFixed(0)} dir ${c.route[0].dir} ow ${c.route[0].e.oneway} off ${c.off?.toFixed(1)}`).join(" | "),
  );
}
