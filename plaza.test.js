import test from "node:test";
import assert from "node:assert/strict";
import { gated, gatedAt, plazas } from "./plaza.js";

// Calle [x, z, u, v, ancho, tipo] con sus propiedades, como las arma world.js.
const road = (x, z, u, v, w, kind, extra = {}) => Object.assign([x, z, u, v, w, kind], extra);
// Cuadrado cerrado de lado s desde (o, o), en sentido horario con z hacia el sur (exterior de una tesela MVT).
const square = (o, s) => [
  [o, o],
  [o + s, o],
  [o + s, o + s],
  [o, o + s],
  [o, o],
];
// 400 × 400 m: 16 ha (el umbral es de 8 ha).
const ring = square(0, 400);
const inside = () => true;
const priv = [80, 160, 240, 320].map((z) => road(40, z, 360, z, 6, "minor", { private: true }));

test("barrio cerrado: anillo residencial con calles privadas adentro, paredón con la entrada abierta", () => {
  const roads = [
    ...priv,
    // La entrada: una calle pública que cruza el lado de arriba (z = 0) en x = 200.
    road(200, -60, 200, 20, 7, "minor"),
    // Calle pública paralela al lado de la izquierda, sobre su eje (x = 0).
    road(0, -50, 0, 450, 8, "minor"),
  ];
  const { rings, pieces } = gated({ rings: [ring], roads, inside });
  assert.equal(rings.length, 1);
  assert.ok(gatedAt(rings, 200, 200));
  assert.ok(!gatedAt(rings, 500, 200));
  // Tramos de 4 m como mucho, con la normal hacia adentro.
  assert.ok(pieces.length > 300);
  for (const p of pieces) assert.ok(Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) <= 4.01);
  const top = pieces.filter((p) => Math.abs(p.a[1]) < 1e-6 && Math.abs(p.b[1]) < 1e-6);
  assert.ok(top.length > 0 && top.every((p) => p.nz > 0.99));
  // Abertura en la entrada: ningún tramo de arriba toca x = 200 ± 3.
  assert.ok(!top.some((p) => Math.min(p.a[0], p.b[0]) < 203 && Math.max(p.a[0], p.b[0]) > 197));
  // Sobre la calle de la izquierda, el paredón se corre hacia adentro detrás de la vereda (4 + 3,3 m).
  const left = pieces.filter((p) => p.nx > 0.99 && p.a[1] > 20 && p.a[1] < 380);
  assert.ok(left.length > 0 && left.every((p) => Math.abs(p.a[0] - 7.3) < 0.01));
});

test("barrio cerrado: no lo es con calles públicas adentro, en un barrio popular ni con menos de 8 ha", () => {
  const pub = [120, 200, 280, 60].map((x) => road(x, 40, x, 360, 7, "minor"));
  assert.equal(gated({ rings: [ring], roads: [...priv, ...pub], inside }).rings.length, 0);
  assert.equal(gated({ rings: [ring], roads: priv, inside, skip: () => true }).rings.length, 0);
  // 250 × 250 m = 6,25 ha: una manzana con pasajes privados, no un country.
  const block = [100, 140, 180, 220].map((z) => road(20, z, 230, z, 6, "minor", { private: true }));
  assert.equal(gated({ rings: [square(0, 250)], roads: block, inside }).rings.length, 0);
});

test("barrio cerrado: el anillo dibujado adentro de otro cuenta pero no lleva paredón propio", () => {
  // 300 × 300 m (9 ha) adentro del de 400 × 400.
  const both = gated({ rings: [ring, square(50, 300)], roads: priv, inside });
  assert.equal(both.rings.length, 2);
  assert.ok(!both.pieces.some((p) => p.a[0] > 45 && p.a[0] < 355 && p.a[1] > 45 && p.a[1] < 355));
});

// Los bancos: pocos, separados y adentro.
{
  const lote = { quad() {}, tri() {} },
    arma = (rings) => {
      const bancos = [];
      plazas({ rings, height: () => 0, batch: lote, bancos });
      return bancos;
    },
    cerca = (l) => Math.min(...l.flatMap(([a, b], i) => l.slice(i + 1).map(([c, d]) => Math.hypot(a - c, b - d))));
  const manzana = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]],
    // Contorno irregular: 9 vértices, como los que amontonaban bancos en el centro.
    irregular = [[0, 0], [40, -6], [80, 2], [104, 30], [98, 70], [70, 96], [30, 100], [4, 80], [-6, 40]];

  test("una plaza de manzana tiene algunos bancos, separados y adentro", () => {
    const l = arma([manzana]);
    assert.ok(l.length >= 6 && l.length <= 16, l.length + " bancos");
    assert.ok(cerca(l) >= 7);
    assert.ok(l.every(([x, z]) => x > 0 && x < 100 && z > 0 && z < 100));
  });
  test("un contorno con muchos vértices no amontona bancos en el medio", () => {
    const l = arma([irregular]);
    assert.ok(l.length >= 4 && l.length <= 16, l.length + " bancos");
    assert.ok(cerca(l) >= 7);
    assert.ok(l.filter(([x, z]) => Math.hypot(x - 49, z - 47) < 15).length <= 4);
  });
  test("la misma plaza repetida en el mapa no repite los bancos", () => {
    assert.equal(arma([manzana, manzana]).length, arma([manzana]).length);
  });
}
