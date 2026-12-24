import test from "node:test";
import assert from "node:assert/strict";
import { admitidos, angostar, boca, hondura, Huecos, marcar, partir, trinchera } from "./bajonivel.js";
import { compatible, deckAt, rise } from "./rasante.js";

// Una calle este-oeste: rampas de 40 m, tapada de x = 100 a 130, 4 m de hondo.
const h = [0, 0, 2, 4, 4, 2, 0, 0],
  xs = [0, 60, 80, 100, 130, 150, 170, 230],
  bajo = () => ({ hondo: 1, ancho: 7, bocas: [3, 4], points: xs.map((x) => [x, 0]), h, cortes: [1, 3, 4, 6].map((n) => [n, [xs[n], 0]]) });
const calle = (x, z, u, v, w = 9, extra = {}) => Object.assign([x, z, u, v, w, "tertiary", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { lengthM: Math.hypot(u - x, v - z), start: 0, end: 0 }, extra);

test("el túnel corto se admite, el que no está en la lista no, y la calle se parte en rampas y bocas", () => {
  const b = bajo();
  assert.deepEqual(admitidos([[98, 0.4], [132, 0.4]], [b]), [[[98, 0.4], [132, 0.4]]]);
  assert.deepEqual(admitidos([[98, 40], [132, 40]], [b]), []);
  assert.deepEqual(admitidos([[110, -20], [110, 20]], [b]), [], "uno que cruza no es el mismo");
  assert.deepEqual(partir([[0, 0], [98, 0]], [b]).map((p) => p[0]), [0, 60, 98]);
  assert.deepEqual(partir([[110, -30], [110, 30]], [b]).length, 2);
});

test("la calzada baja sin escalones, pasa por debajo de la que cruza y el auto sigue en la suya", () => {
  const b = bajo(),
    tramos = [calle(0, 0, 60, 0), calle(60, 0, 100, 0), calle(130, 0, 100, 0), calle(130, 0, 170, 0), calle(170, 0, 230, 0)],
    cruza = calle(115, -50, 115, 50, 10);
  marcar([...tramos, cruza], [b]);
  assert.deepEqual(tramos.map((r) => !!r.foso), [false, true, true, true, false]);
  assert.equal(cruza.foso, undefined);
  assert.equal(tramos[2].foso.tapa, true);
  const y = (x) => { const r = tramos.find((q) => x >= q[6] && x <= q[7]); return deckAt(r, x, 0); };
  for (let x = 0; x < 230; x += 0.5) assert.ok(Math.abs(y(x + 0.5) - y(x)) < 0.08, "escalón en " + x);
  assert.ok(Math.abs(y(115) + 4) < 1e-6);
  assert.equal(rise(cruza, 50), 0);
  assert.equal(compatible(cruza, deckAt(cruza, 115, 0), -4, 0), false);
  assert.equal(compatible(tramos[2], deckAt(tramos[2], 115, 0), 0, 0), false);
  assert.ok(tramos[1].start && tramos[1].end, "para barrio.js y el tránsito es una calzada a otra altura");
});

test("la trinchera y la colectora de al lado no se pisan", () => {
  const b = bajo(),
    r = calle(60, 0, 100, 0),
    lado = calle(60, 7, 100, 7, 7),
    lejos = calle(60, 30, 100, 30, 7);
  marcar([r, lado, lejos], [b]);
  angostar([r, lado, lejos]);
  assert.equal(r[4], 7);
  assert.ok(7 - lado[4] / 2 > r[4] / 2 + 0.3 && lado[4] >= 2.8);
  assert.deepEqual(lado.facing, [true], "de ese lado va la baranda y no una vereda");
  assert.equal(lejos[4], 7);
});

test("muros que chocan abajo y arriba, y el suelo abierto sólo en la rampa", () => {
  const b = bajo(),
    rampa = calle(60, 0, 100, 0),
    tapa = calle(100, 0, 130, 0),
    quads = [],
    solid = { quad: (...p) => quads.push(p) };
  marcar([rampa, tapa], [b]);
  const armar = (r) => {
    const def = [], hueco = new Huecos(), pt = (t, o, y) => [r[0] + t, y + rise(r, t), o];
    for (let t = 0; t < r.lengthM; t += 3) trinchera(r, t, Math.min(r.lengthM, t + 3), pt, solid, { add: (...a) => def.push(a) }, hueco);
    return { def, hueco, pt };
  };
  const A = armar(rampa), B = armar(tapa);
  assert.ok(A.hueco.lista.length > 10 && !B.hueco.lista.length);
  assert.ok(A.def.some((d) => d[5] < -3) && A.def.some((d) => Math.abs(d[5]) < 0.3));
  assert.ok(B.def.every((d) => d[5] < -3.9));
  const def = [];
  boca(tapa, 0, B.pt, solid, { add: (...a) => def.push(a) });
  assert.ok(Math.abs(def[0][5]) < 0.01, "la baranda de la boca frena al que viene por arriba");
  assert.ok(quads.flat().every((p) => !Array.isArray(p) || p.every(Number.isFinite)));
});

test("abrir el suelo conserva el área de afuera y las alturas", () => {
  const H = new Huecos();
  H.push([[2, 2], [4, 2], [4, 5], [2, 5]]);
  H.push([[4, 2], [6, 2], [6, 5], [4, 5]]);
  const pos = [0, 0, 0, 10, 10, 0, 10, 10, 10, 0, 0, 10],
    m = H.malla([0, 1, 2, 0, 2, 3], { position: [Float32Array.from(pos), 3] }),
    p = m.atributos.position[0];
  let area = 0;
  for (let k = 0; k < m.index.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => m.index[k + n] * 3);
    area += Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])) / 2;
  }
  assert.ok(Math.abs(area - (100 - 12)) < 1e-3, "quedó " + area);
  for (let k = 0; k < p.length; k += 3) assert.ok(Math.abs(p[k + 1] - p[k]) < 1e-4);
  assert.equal(H.malla([0, 1, 2], { position: [Float32Array.from(pos.map((v) => v + 50)), 3] }), null);
  const lote = { pos: [...pos.slice(0, 9)], col: Array(9).fill(0.5), uv: [] };
  H.lote(lote);
  assert.equal(lote.pos.length, lote.col.length);
  assert.ok(lote.pos.length > 9);
});

test("hondura fuera del tramo: la de la punta", () => {
  const r = calle(60, 0, 100, 0);
  marcar([r], [bajo()]);
  assert.ok(Math.abs(hondura(r, 99) - 4) < 1e-6 && hondura(r, -5) < 1e-6);
});
