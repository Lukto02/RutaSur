import test from "node:test";
import assert from "node:assert/strict";
import { piezas } from "./piezas.js";
const P = piezas(),
  caja = (g) => (g.computeBoundingBox(), g.boundingBox),
  tri = (g) => g.attributes.position.count / 3;
test("las piezas del campo apoyan en el suelo, miden lo que deben y no pesan de más", () => {
  // [pieza, alto mínimo, alto máximo, triángulos]
  const M = [[P.molino, 10, 11, 1500], [P.tanque, 1.2, 2, 2600], [P.rollo, 1.3, 1.6, 700], [P.vaca[0], 1.25, 1.6, 420], [P.vaca[1], 1.2, 1.5, 420], [P.oveja[0], 0.75, 1, 420], [P.guanaco[0], 1.6, 2, 420]];
  for (const [k, [g, a, b, n]] of M.entries()) {
    const c = caja(g);
    assert.ok(c.max.y >= a && c.max.y <= b, `${k}: alto ${c.max.y}`);
    assert.ok(c.min.y > -0.35 && c.min.y < 0.06, `${k}: pie ${c.min.y}`);
    assert.ok(tri(g) <= n, `${k}: ${tri(g)} triángulos`);
    for (const q of ["position", "normal", "color", "marca"]) assert.ok(g.attributes[q].array.every(Number.isFinite), `${k} ${q}`);
  }
});
test("sólo la rueda del molino gira, y entera por encima de la plataforma", () => {
  const p = P.molino.attributes.position, m = P.molino.attributes.marca;
  let n = 0;
  for (let i = 0; i < p.count; i++) if (m.getY(i)) (n++, assert.ok(Math.hypot(p.getY(i) - 9.4, p.getZ(i)) < 1.35));
  assert.ok(n > 300);
  for (const g of [P.tanque, P.rollo, P.vaca[0]]) assert.ok(g.attributes.marca.array.every((v, i) => i % 2 === 0 || !v));
});
