import { Forecourt, RN9 } from "./forecourt.js";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const records = JSON.parse(
  readFileSync(new URL("../../public/escobar/fuel.json", import.meta.url)),
);
test("Las playas admiten el paso central y los surtidores sí tienen colisión", () => {
  assert.ok(records.length > 50);
  for (const record of records) {
    const s = new Forecourt(record, 13, -7);
    const p = s.arrival();
    assert.ok(!s.hit(p.x, p.z));
    for (let z = -s.depth / 2; z < s.depth / 2; z += 0.35)
      assert.equal(
        s.hit(...s.point(0, z)),
        false,
        record.brand + " " + record.id,
      );
    for (const island of s.islands()) assert.ok(s.hit(...s.point(...island)));
  }
});
test("La YPF de la RN 9 permite entrar por la colectora, girar y salir por la calle de servicio", () => {
  const s = new Forecourt(
    records.find((o) => o.id === RN9),
    0,
    0,
  );
  for (let z = -32; z < -0.8; z += 0.25)
    assert.equal(s.hit(...s.point(-9.6, z)), false);
  for (let x = -9.6; x < 32; x += 0.25)
    assert.equal(s.hit(...s.point(x, -1.6)), false);
  assert.ok(s.hit(...s.point(s.shop.x, s.shop.z)));
});
test("una estación que no entra: las islas sobre la calle no van y el cartel cambia de punta", () => {
  const s = new Forecourt({ id: 1, w: 34, d: 10, angle: 0 }, 0, 0),
    todas = s.islands().length,
    calle = (x) => x > 5;
  s.recortar(calle);
  assert.ok(s.islands().length < todas && s.islands().length > 0);
  for (const [i, j] of s.islands()) assert.ok(!calle(s.point(i, j)[0]));
  assert.ok(!calle(s.point(s.px, s.pz)[0]));
  s.recortar(() => true);
  assert.equal(s.islands().length, 1);
});
