import test from "node:test";
import assert from "node:assert/strict";
import { City } from "./city.js";
import { densidad } from "./ritmo.js";
const S = 1000,
  seg = (x, z, u, v, kind, w, oneway) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway });
function mundo(kind) {
  const tiles = new Map();
  for (let k = -9; k <= 2; k++) {
    const roads = [];
    for (let z = k * S; z < (k + 1) * S; z += 100) {
      if (kind === "primary") roads.push(seg(0, z + 100, 0, z, kind, 7.3, 0));
      else roads.push(seg(8, z + 100, 8, z, kind, 7.5, 1), seg(-8, z, -8, z + 100, kind, 7.5, 1));
    }
    tiles.set("0," + k, { roads, signals: [], X: -500, Z: k * S });
  }
  return { tiles, size: S, obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
}
function andar(kind, kmh, secs) {
  const w = mundo(kind),
    c = new City(null, { count: 42, seed: 3 }),
    v = kmh / 3.6,
    me = { x: kind === "primary" ? 1.8 : 9.8, z: 500, h: 0, vx: 0, vz: -v },
    antes = new Map(),
    vistos = new Set();
  c.hour = 14.5;
  let pasados = 0,
    cerca = Infinity;
  for (let i = 0; i < secs * 15; i++) {
    me.z -= v / 15;
    c.tick(1 / 15, w, me, { x: me.x, z: me.z + 6, fx: 0, fz: -1 });
    for (const o of c.cars) {
      const d = o.z - me.z;
      if (i > 60 && !vistos.has(o.id) && d < 0) cerca = Math.min(cerca, Math.hypot(d, o.x - me.x));
      vistos.add(o.id);
      if (o.vz < 0 && antes.get(o.id) < 0 && d >= 0) pasados++;
      antes.set(o.id, d);
    }
    assert.ok(c.cars.length <= c.max + 2, "se pasa del cupo: " + c.cars.length);
  }
  return { pasados, cerca };
}
test("en autopista y en ruta hay a quién pasar, y nadie aparece adelante cerca", () => {
  const a = andar("motorway", 150, 60),
    r = andar("primary", 130, 60);
  assert.ok(a.pasados >= 6 && a.pasados <= 30, "autopista " + a.pasados);
  assert.ok(r.pasados >= 2 && r.pasados <= 12, "ruta " + r.pasados);
  assert.ok(a.cerca > 450 && r.cerca > 380, `aparece a ${a.cerca.toFixed(0)} y ${r.cerca.toFixed(0)} m`);
});
test("en doble mano vienen de frente menos de los que van: queda hueco para pasar", () => {
  const d = densidad({ kind: "primary", rural: true, lanes: 1 });
  assert.ok(d.viene < d.va / 2);
  assert.ok(densidad({ kind: "motorway", oneway: 1, rural: true, lanes: 2 }, 0.1).va > 5, "de noche no queda vacía");
});

test("en doble mano los de frente vienen en tandas: hay ratos largos de ruta libre", () => {
  const w = mundo("primary"),
    c = new City(null, { count: 42, seed: 5 }),
    me = { x: 1.8, z: 500, h: 0, vx: 0, vz: -30 };
  c.hour = 14.5;
  let libre = 0,
    mayor = 0,
    vienen = new Set();
  for (let i = 0; i < 15 * 120; i++) {
    me.z -= 2;
    c.tick(1 / 15, w, me, { x: me.x, z: me.z + 6, fx: 0, fz: -1 });
    const cerca = c.cars.filter((o) => o.vz > 5 && o.z < me.z && o.z > me.z - 420);
    for (const o of cerca) vienen.add(o.id);
    libre = cerca.length ? 0 : libre + 1 / 15;
    mayor = Math.max(mayor, libre);
  }
  assert.ok(vienen.size >= 5 && vienen.size < 30, "vienen " + vienen.size);
  assert.ok(mayor > 5, "libre " + mayor.toFixed(1) + " s");
});
