import test from "node:test";
import assert from "node:assert/strict";
import { enEntrada, rebaje, cortarVereda, rampaTaller, nivelEstacion, pisoEstacion, PLAYON } from "./rampa.js";
import { Forecourt, orientar } from "../barrios/forecourt.js";
import { Workshop } from "../taller/taller-lote.js";
import { Ground } from "../fisica/ground.js";

for (const [nombre, calle] of [["llano", () => 0], ["calle en subida", (x, z) => x * 0.03 + z * 0.01]])
  test(`del asfalto al taller sin escalones (${nombre})`, () => {
    for (const ang of [0, 1.1, -2.4]) {
      const s = new Workshop(30, -20, ang), g = new Ground();
      s.level = s.nivel(calle);
      const quad = (a, b, c, d) => (g.add(a, b, c), g.add(a, c, d));
      rampaTaller(s, calle, quad, g, true);
      for (const u of [-6.5, -3.75, 0, 3.75, 6.5]) {
        let antes = null;
        for (let v = s.ad + 2.55; v > -8; v -= 0.05) {
          const [x, z] = s.point(u, v), y = g.at(x, z, s.level);
          assert.ok(Number.isFinite(y), `hueco en u ${u} v ${v}`);
          if (antes !== null) assert.ok(Math.abs(y - antes) < 0.02, `escalón de ${y - antes} en u ${u} v ${v}`);
          antes = y;
        }
      }
    }
  });
test("la vereda se corta en el taller y sigue a los costados", () => {
  const s = new Workshop(0, 0, 0), que = (t) => rebaje([s], t, s.ad + 1.2);
  const { enteros, tapa } = cortarVereda(-20, 20, que);
  assert.ok(tapa);
  assert.equal(enteros.length, 2);
  assert.ok(Math.abs(enteros[0][1] + 8) < 1.1 && Math.abs(enteros[1][0] - 8) < 1.1);
});
test("frente a la estación baja y vuelve a subir de a poco", () => {
  const { bajan, enteros } = cortarVereda(0, 10, (t) => (t > 3.5 && t < 6.5 ? "baja" : null));
  assert.equal(enteros.length, 2);
  assert.deepEqual(bajan.map((q) => q.slice(2)), [[0.15, 0.03], [0.03, 0.03], [0.03, 0.03], [0.03, 0.15]]);
});
test("nada plantado ni estacionado en la entrada", () => {
  const s = new Workshop(0, 0, 0.6), marca = { x: 0, z: 0, taller: true, yardEdge: () => 0 };
  assert.ok(enEntrada([marca, s], ...s.point(3, s.ad + 1)));
  assert.ok(!enEntrada([marca, s], ...s.point(3, s.ad + 5)));
  assert.ok(enEntrada([marca, s], ...s.point(3, s.ad + 5), 3));
  assert.ok(!enEntrada([marca, s], ...s.point(13, s.ad + 1), 3));
});
test("el playón de la estación queda apenas por debajo de su calle", () => {
  const s = new Forecourt({ id: 5, w: 20, d: 10, angle: 0 }, 0, 0), g = new Ground();
  s.level = -0.16;
  s.level = nivelEstacion(s, () => 0, (x, z) => z > s.ad && z < s.ad + 8);
  let abajo = 0;
  pisoEstacion(s, g, () => 0, (a, b, c, d) => {
    if ((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) <= 0) abajo++;
    g.add(a, b, c), g.add(a, c, d);
  });
  assert.equal(abajo, 0, "caras para el lado correcto");
  let antes = g.at(0, 0, s.level);
  for (let z = 0; z < s.ad + 1.4; z += 0.1) { const y = g.at(1, z, s.level); assert.ok(Math.abs(y - antes) < 0.02, "canto en " + z); antes = y; }
  assert.ok(Math.abs(g.at(0, 0, s.level) + 0.04) < 1e-6);
  assert.equal(nivelEstacion({ ...s, point: (u, v) => [u, v], level: 3 }, () => 0, () => false), 3);
  assert.equal(PLAYON, 0.064);
});
test("la estación mira a su calle", () => {
  const calle = [{ path: [[-80, -20], [80, -20]], w: 8, kind: "primary" }], mira = (s) => { const [x, z] = s.point(0, 1); return [x - s.x, z - s.z]; };
  const s = new Forecourt({ id: 5, w: 20, d: 10, angle: 0, yard: [[-9, -3], [9, -3], [9, 8]] }, 0, 0), q = orientar(s, calle);
  assert.ok(mira(new Forecourt({ ...s, ...q }, 0, 0))[1] < -0.99);
  assert.deepEqual(q.yard[0], [9, 3]);
  assert.equal(orientar(new Forecourt({ ...s, ...q }, 0, 0), calle), null, "ya está bien");
  const p = new Forecourt({ source: "estimated", w: 18, d: 12, angle: 0 }, 0, -8), r = orientar(p, [{ path: [[-60, -80], [60, 40]], w: 8, kind: "minor" }]), t = new Forecourt({ ...p, angle: r.angle }, p.x + r.dx, p.z + r.dz);
  assert.ok(mira(t)[0] * Math.SQRT1_2 - mira(t)[1] * Math.SQRT1_2 > 0.99, String(mira(t)));
  assert.equal(orientar(p, []), null);
});
test("la estación de la esquina no mira a la calle que termina antes de llegar", () => {
  const s = new Forecourt({ source: "estimated", w: 18, d: 12, angle: 0 }, 0, 0);
  // La que termina a 14 m por el norte (de punta) y la que pasa a 20 m por el oeste.
  const q = orientar(s, [{ path: [[0, -90], [0, -14]], w: 7, kind: "minor" }, { path: [[-20, -90], [-20, 90]], w: 7, kind: "minor" }]);
  const t = new Forecourt({ ...s, angle: q.angle }, 0, 0), [x, z] = t.point(0, 1);
  assert.ok(x < -0.99 && Math.abs(z) < 0.01, `${x} ${z}`);
});
