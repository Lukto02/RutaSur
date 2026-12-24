// Huellas de edificios del centro contra las calles (footprint.js): una huella que se mete en la calzada
// se corre hasta el borde de la vereda, del lado del edificio; una que cae sobre el eje no se dibuja y
// una que no toca la calle queda igual.
import test from "node:test";
import assert from "node:assert/strict";
import { along, clipRing } from "./footprint.js";

// Calle a lo largo de x, de 0 a 100, 7 m de calzada + 2,6 m de vereda de cada lado: hw = 6,1.
const street = [0, 0, 100, 0, 6.1];
const box = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const cen = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

test("una huella que pisa la calle se corre al borde de la vereda", () => {
  // Edificio de 20 × 20 al sur de la calle con la fachada 3 m adentro de la calzada (z = -3 en vez de < -6,1).
  const ring = box(30, 17, 50, -3);
  const out = clipRing(ring, ...cen(ring), [street]);
  assert.ok(out, "sigue dibujándose");
  for (const p of out) assert.ok(along(street, p[0], p[1]).d >= 6.1 - 1e-6, `vértice ${p} fuera de la calle`);
  // La pared de atrás no se movió.
  assert.ok(out.some((p) => Math.abs(p[1] - 17) < 1e-9));
});

test("una huella que cruza la calle queda del lado de su centro", () => {
  // De z = -4 a z = 30: casi toda al sur (z positiva), con una punta del otro lado del eje.
  const ring = box(40, 30, 60, -4);
  const out = clipRing(ring, ...cen(ring), [street]);
  assert.ok(out);
  for (const p of out) assert.ok(p[1] >= 6.1 - 1e-6);
});

test("una esquina que corta la calle con los dos vértices afuera también se corre", () => {
  // Triángulo con los tres vértices fuera de la calle y un lado que la cruza en diagonal por la punta.
  const ring = [
    [10, 7],
    [18, 7],
    [10, -0.5 + 7.5 + 12],
  ];
  const ok = clipRing(ring, ...cen(ring), [street]);
  assert.deepEqual(ok, ring, "no toca la calle: queda igual");
  const corner = [
    [10, 20],
    [14, 4.5],
    [22, 20],
  ];
  const out = clipRing(corner, ...cen(corner), [street]);
  assert.ok(out);
  for (const p of out) assert.ok(p[1] >= 6.1 - 1e-6);
});

test("una huella centrada sobre la calle no se dibuja", () => {
  const ring = box(40, -8, 60, 8);
  assert.equal(clipRing(ring, ...cen(ring), [street]), null);
});

test("pasado el fin del tramo (una calle que termina en T) el edificio de enfrente no se toca", () => {
  const ring = box(110, -10, 130, 10);
  assert.deepEqual(clipRing(ring, ...cen(ring), [street]), ring);
});
