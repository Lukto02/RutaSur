// Ubicación y choques de los talleres (taller-lote.js).
import test from "node:test";
import assert from "node:assert/strict";
import { placeWorkshop, Workshop, LOT } from "./taller-lote.js";
import { closest } from "../fisica/physics.js";

// Barrio en damero de 2 km con casas de 10 × 14.
const roads = [],
  buildings = [];
for (let k = 0; k <= 20; k++) {
  const kind = k % 5 ? "minor" : "tertiary";
  roads.push({ path: [[k * 100, 0], [k * 100, 2000]], w: 7, kind, ok: true }, { path: [[0, k * 100], [2000, k * 100]], w: 7, kind, ok: true });
}
for (let a = 0; a < 20; a++)
  for (let b = 0; b < 20; b++)
    for (let c = 0; c < 8; c++) {
      const x = a * 100 + 8 + c * 10.5, z = b * 100 + 8;
      buildings.push({ ring: [[x, z], [x + 10, z], [x + 10, z + 14], [x, z + 14]], h: c === 3 ? 30 : 4 });
    }
const base = { roads, buildings, blocked: [], sites: [], level: () => 0, box: [0, 0, 2000] };

test("uno por tesela en unas tres de cada cuatro, siempre en el mismo lugar", () => {
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const s = placeWorkshop({ ...base, i: 5500 + i, j: 9800 - 3 * i });
    if (!s) continue;
    n++;
    const again = placeWorkshop({ ...base, i: 5500 + i, j: 9800 - 3 * i });
    assert.deepEqual([s.x, s.z, s.angle], [again.x, again.z, again.angle]);
    // Fuera de toda calzada, con el frente hacia una calle a pocos metros.
    let front = Infinity;
    for (const r of roads) {
      const seg = [...r.path[0], ...r.path[1]];
      for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) assert.ok(closest(...s.point(u * s.aw, v * s.ad), seg).d > r.w / 2 + 2);
      front = Math.min(front, closest(...s.point(0, s.ad), seg).d);
    }
    assert.ok(front < 7, "frente a " + front);
    // Sin tirar torres.
    for (const b of buildings) if (b.h > 10) assert.ok(b.ring.every(([x, z]) => s.edge(x, z) > 0.7));
  }
  assert.ok(n >= 24 && n <= 36, n + " de 40");
});
test("sin calle buena, en el agua o en ladera, no hay taller", () => {
  const all = { ...base, i: 1, j: 1, chance: 1 };
  assert.ok(placeWorkshop(all));
  assert.equal(placeWorkshop({ ...all, roads: roads.map((r) => ({ ...r, ok: false })) }), null);
  assert.equal(placeWorkshop({ ...all, blocked: [[[-9, -9], [2009, -9], [2009, 2009], [-9, 2009]]] }), null);
  assert.equal(placeWorkshop({ ...all, level: (x) => x * 0.3 }), null);
});
test("se entra por la boca abierta y no se atraviesan las paredes", () => {
  const s = new Workshop(50, 80, 0.7);
  const free = (a, b) => !s.hit(...s.point(a, b));
  for (let z = 10; z > -7; z -= 0.5) assert.ok(free(-3.75, z), "boca en " + z);
  assert.ok(!free(3.75, 0.2) && !free(-7.4, -4) && !free(0, -9.4));
  const a = s.arrival();
  assert.ok(s.parked(a.x, a.z) && !s.parked(...s.point(0, LOT.d)));
  // Entra derecho: adelante (sin h, -cos h) apunta al fondo del galpón.
  const [bx, bz] = s.point(-3.75, -5), L = Math.hypot(bx - a.x, bz - a.z);
  assert.ok(((bx - a.x) * Math.sin(a.h) - (bz - a.z) * Math.cos(a.h)) / L > 0.999);
});
test("la persiana abre al acercarse, frena al que llega antes y baja al irse", () => {
  const s = new Workshop(50, 80, 0.7),
    boca = s.point(-3.75, 0.3);
  s.abrir(...s.point(-3.75, 60), 0.1);
  assert.ok(s.puerta === 0 && s.hit(...boca), "cerrada, tapa");
  for (let k = 0; k < 30; k++) s.abrir(...s.point(-3.75, 12), 0.05);
  assert.ok(s.puerta === 1 && !s.hit(...boca), "abierta, se pasa");
  for (let k = 0; k < 60; k++) s.abrir(...s.point(-3.75, -5), 0.05);
  assert.equal(s.puerta, 1, "con el auto adentro no baja");
  for (let k = 0; k < 60; k++) s.abrir(...s.point(-3.75, 60), 0.05);
  assert.equal(s.puerta, 0);
});

test("el lote queda a la altura de la calle, no a la del centro: sin escalón en la entrada", async () => {
  const { Workshop, LOT } = await import("./taller-lote.js"),
    w = new Workshop(100, 50, 0.7),
    ladera = (x, z) => 0.1 * x + 0.04 * z,
    [x, z] = w.point(0, LOT.d / 2 + 5);
  assert.ok(Math.abs(w.nivel(ladera) - ladera(x, z)) < 1e-6);
});
