import test from "node:test";
import assert from "node:assert/strict";
import { City, Graph } from "./city.js";
import { signalState } from "../calles/signals.js";
import { closest } from "../fisica/physics.js";
import { BusTransito } from "./bus-transito.js";
import { armar, avenida, calle } from "../calles/bus.test.js";

// Una tesela de 2 km con el corredor de `avenida`, que termina en una avenida común a cada lado, y semáforo en cada transversal.
function mundo() {
  const q = avenida({ hueco: 13, largo: 1400 });
  const bus = armar(q);
  // Al final, el corredor desemboca en la avenida (de acá en más, una sola calzada).
  q.roads.push(calle(1400, 1.9, 1440, 13, 6, "primary", { oneway: 1 }), calle(1440, 13, 1900, 13, 10, "primary", { oneway: 1 }), calle(1400, 13, 1440, 13, 10, "primary", { oneway: 1 }));
  const signals = [];
  for (let x = 200; x < 1400; x += 200) {
    const approaches = [];
    for (const r of q.roads) for (const [ex, ez, ok] of [[r[2], r[3], (r.oneway || 1) > 0], [r[0], r[1], !r.oneway]])
      if (ok && r[5] === "primary" && Math.hypot(ex - x, ez) < 16) approaches.push({ ex, ez, dx: Math.sign(r[2] - r[0]), dz: 0, w: r[4], road: r, group: 0, back: 7 });
    for (const r of q.roads) if (r[5] === "minor" && r[0] === x) approaches.push({ ex: x, ez: 80, dx: 0, dz: 1, w: 9, road: r, group: 1, back: 12 });
    signals.push({ x, z: 0, offset: x / 40, approaches });
  }
  const t = { X: 0, Z: -1000, i: 0, j: 0, roads: q.roads, signals, busStops: [[1e9, 1e9]], bus };
  return { tiles: new Map([["0,0", t]]), size: 2000, clock: 0, obstacles: () => [], height: () => 0, t, bus };
}

test("andan por el corredor, paran en la estación, esperan el rojo y al final salen a la avenida", () => {
  const w = mundo(),
    city = new City(null, { count: 28, seed: 7 }),
    m = new BusTransito(city),
    me = { x: 400, z: 60, h: 0, vx: 0, vz: 0 }; // cerca de la estación y después cerca de la salida
  let paro = 0,
    salio = 0,
    maximo = 0,
    enRojo = 0,
    autos = 0;
  const era = new Set(),
    antes = new Map();
  for (let k = 0; k < 240 * 20; k++) {
    w.clock += 0.05;
    if (k > 2400) me.x = 1300;
    m.tick(0.05, w, me, null);
    city.tick(0.05, w, me, null);
    const l = city.cars.filter((c) => c.exclusivo);
    maximo = Math.max(maximo, l.length);
    for (const c of city.cars) {
      if (c.exclusivo) {
        era.add(c);
        assert.equal(c.kind, "bus");
        // Por el carril, no por el cordón ni la avenida.
        const d = Math.min(...w.t.roads.filter((r) => r.bus).map((r) => closest(c.x, c.z, r).d));
        if (c.route[0].e.metro && c.x > 15 && c.x < 1385) assert.ok(d < 1.1, "se fue del carril " + d.toFixed(2));
        if (c.dwell > 0 && Math.abs(c.x - 300) < 45) paro++;
        // Pasa la línea de la bocacalle (la trompa va 6 m adelante): no en rojo.
        for (const s of w.t.signals) {
          const a = antes.get(c),
            linea = s.x - Math.sign(Math.sin(c.h)) * 6;
          if (a !== undefined && (a - linea) * (c.x - linea) < 0 && signalState(w.clock, s.offset, 0) === 2) enRojo++;
        }
        antes.set(c, c.x);
      } else {
        if (era.has(c)) salio++;
        else autos += w.t.roads.some((r) => r.bus && r[2] !== 1400 && Math.abs(c.z) < 3 && c.state === "drive" && Math.abs(Math.sin(c.h)) > 0.9 && closest(c.x, c.z, r).d < 1);
      }
    }
  }
  assert.ok(maximo >= 2 && maximo <= 4, "hubo " + maximo);
  assert.ok(paro > 60, "parados " + paro);
  assert.ok(enRojo <= 1, "en rojo " + enRojo); // el que apareció justo antes de la línea con el amarillo encima
  assert.ok(salio > 0, "ninguno salió a la avenida");
  assert.equal(autos, 0);
});

test("el grafo de los autos (tránsito, GPS y policía) no tiene ninguna calzada exclusiva", () => {
  const w = mundo(),
    g = new Graph();
  g.build([w.t], w.size);
  assert.ok(g.edges.size > 10);
  for (const e of g.edges.values()) assert.ok(!e.seg.bus);
});
