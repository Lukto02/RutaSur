import { test } from "node:test";
import assert from "node:assert/strict";
import { anclasDeBorde, entreBarrancas, GRANDES, PuentesGrandes, riel, tablero } from "./puentes-grandes.js";
import { gradeRoads, rise } from "./rasante.js";

// Metros, con el puente en el origen.
const solo = (g) => new PuentesGrandes(() => [0, 0], () => true, [g]);
const punto = (g, s) => [Math.sin((g.rumbo * Math.PI) / 180) * s, -Math.cos((g.rumbo * Math.PI) / 180) * s];

test("perfil: la altura real al medio, pendiente de ruta y sin quiebres", () => {
  for (const g of GRANDES) {
    assert.ok(Math.abs(tablero(g, 0) - g.alto) < 1.5, g.id);
    let peor = 0,
      quiebre = 0;
    for (let s = -g.fin[0]; s < g.fin[1] - 20; s += 10) {
      const a = (tablero(g, s + 10) - tablero(g, s)) / 10,
        b = (tablero(g, s + 20) - tablero(g, s + 10)) / 10;
      peor = Math.max(peor, Math.abs(a));
      quiebre = Math.max(quiebre, Math.abs(a - b));
    }
    assert.ok(peor <= g.pend + 0.002, `${g.id}: ${peor}`);
    assert.ok(quiebre < 0.012, `${g.id}: quiebre ${quiebre}`);
  }
});
test("la vía comparte el tablero en la luz y después baja más suave", () => {
  for (const g of GRANDES.filter((g) => g.tren)) {
    assert.equal(riel(g, 100), tablero(g, 100));
    for (let s = -2500; s < 2500; s += 10) assert.ok(Math.abs(riel(g, s + 10) - riel(g, s)) / 10 <= g.pend + 0.002, g.id);
  }
});
test("partir: dos teselas que ven pedazos distintos cortan en los mismos puntos", () => {
  const g = GRANDES[0],
    P = solo(g),
    marco = { S: 2028, ox: 317, oz: -141 },
    largo = P.partir([punto(g, -1200), punto(g, 1400)], g.clases[0], marco),
    otro = P.partir([punto(g, -700), punto(g, 1400)], g.clases[0], marco),
    m = ([x, z]) => Math.hypot(x, z) * Math.sign(-z);
  const comun = largo.filter((p) => m(p) > -680 && m(p) < 1390);
  assert.ok(comun.length > 8);
  for (const p of comun) assert.ok(otro.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6), String(m(p)));
});
test("gradeRoads con el tablero de la tabla: igual en el borde desde las dos teselas", () => {
  const g = GRANDES[0],
    P = solo(g),
    marco = { S: 2028, ox: 317, oz: -141 },
    calle = (a, b) => {
      const p = P.partir([punto(g, a), punto(g, b)], g.clases[0], marco);
      return p.slice(1).map((q, i) => Object.assign([...p[i], ...q, 9, g.clases[0]], { bridge: true, level: 1 }));
    },
    alturas = (roads) => {
      gradeRoads(roads, undefined, { tablero: (x, z, r) => P.sube(x, z, r[5], () => g.cota) });
      return new Map(roads.flatMap((r) => [[r.slice(0, 2).map((v) => v.toFixed(2)) + "", r.start], [r.slice(2, 4).map((v) => v.toFixed(2)) + "", r.end]]));
    },
    A = alturas(calle(-1300, 300)),
    B = alturas(calle(-300, 1300));
  let n = 0;
  for (const [k, y] of A)
    if (B.has(k) && Math.hypot(...k.split(",").map(Number)) < 290) {
      n++;
      assert.ok(Math.abs(y - B.get(k)) < 1e-6, `${k}: ${y} ${B.get(k)}`);
    }
  assert.ok(n >= 2);
});
test("anclas de borde: las dos teselas eligen el mismo nudo", () => {
  const nodos = [-900, -400, 0, 300, 1100].map((x) => ({ x, z: 50 })),
    S = 2000;
  assert.deepEqual(anclasDeBorde(nodos, { X: -S, Z: 0, S }), [2]);
  assert.deepEqual(anclasDeBorde(nodos, { X: 0, Z: 0, S }), [2]);
  // Un puente corto que las dos ven entero no la necesita.
  assert.deepEqual(anclasDeBorde([-15, 0, 12].map((x) => ({ x, z: 50 })), { X: 0, Z: 0, S }), []);
});
test("entre barrancas: en medio del río, la recta entre las dos orillas, sin importar el sentido", () => {
  const crudo = (x) => (x < -60 ? 8 : x > 120 ? 5 : 1),
    y = entreBarrancas({ x: 0, z: 0 }, { x: -50, z: 0 }, { x: 80, z: 0 }, crudo);
  assert.ok(y > 6.5 && y < 7.3, String(y));
  assert.equal(y, entreBarrancas({ x: 0, z: 0 }, { x: 80, z: 0 }, { x: -50, z: 0 }, crudo));
  assert.equal(entreBarrancas({ x: 0, z: 0 }, { x: -50, z: 0 }, { x: 80, z: 0 }, () => 1), null);
});
test("estribo: la base pasa del terreno al agua sin loma ni pozo en la calzada", () => {
  const g = GRANDES.find((g) => g.id === "rosario-victoria"),
    P = solo(g),
    suelo = () => g.cota + 21.6,
    path = P.partir([punto(g, -g.fin[0]), punto(g, 0)], g.clases[0], { S: 2028, ox: 317, oz: -141 }),
    roads = path.slice(1).map((q, i) => Object.assign([...path[i], ...q, 9, g.clases[0]], { bridge: 1 }));
  roads.unshift(Object.assign([...punto(g, -g.fin[0] - 240), ...punto(g, -g.fin[0]), 9, g.clases[0]], {}));
  gradeRoads(roads, undefined, { tablero: (x, z, r) => P.sube(x, z, r[5], suelo), base: (x, z, r) => P.base(x, z, r[5], suelo) });
  for (const r of roads.filter((r) => r.bridge)) {
    const [a, b] = [0, 2].map((k) => P.base(r[k], r[k + 1], r[5], suelo)),
      y = (t) => a + ((b - a) * t) / r.lengthM + rise(r, t);
    for (let t = 1; t < r.lengthM; t++) assert.ok(Math.abs(y(t) - y(t - 1)) < 0.05, `${t}: ${y(t) - y(t - 1)}`);
  }
});
test("separar: las dos manos se alejan y dos vías que comparten un nudo lo mueven igual", () => {
  const g = GRANDES.find((g) => g.id === "urquiza"),
    P = solo(g),
    A = [punto(g, -500), punto(g, 40)],
    B = [punto(g, 40), punto(g, 420), [punto(g, 900)[0] + 60, punto(g, 900)[1]]],
    ida = P.separar(A, "trunk", 1),
    vuelta = P.separar([...A].reverse(), "trunk", 1);
  assert.deepEqual(ida[1], P.separar(B, "trunk", 1)[0]);
  assert.ok(Math.abs(Math.hypot(ida[1][0] - vuelta[0][0], ida[1][1] - vuelta[0][1]) - 2 * g.manos.corre) < 1e-6);
  assert.deepEqual(P.separar(A, "trunk", 0), A);
});
