import test from "node:test";
import assert from "node:assert/strict";
import { Relief } from "./relieve.js";
import { gradeRoads, withNeighbors } from "../calles/rasante.js";
import { betweenLegs, byTile, mountainField, solveProfile } from "./montana.js";

const finish = (g) => {
  let r;
  while (!(r = g.next()).done);
  return r.value;
};
const S = 2000,
  box = { X: 0, Z: 0, S };
// Cerro parejo del 40 % que sube hacia +z, con lomadas de 5 m que el DEM pone a lo largo.
const cerro = (x, z) => 500 + 0.4 * z + 5 * Math.sin(x / 45);
const ruta = (pts, cls = "primary", w = 12) => pts.slice(1).map((p, k) => [pts[k][0], pts[k][1], p[0], p[1], w, cls]);
const recta = (x0, x1, z, dz = 0) => Array.from({ length: 41 }, (_, k) => [x0 + ((x1 - x0) * k) / 40, z + dz * k]);

test("montaña: la llanura no es montaña y el cerro sí", () => {
  assert.equal(finish(mountainField((x, z) => 100 + 25 * Math.sin(x / 150) + 0.001 * z, box)), null);
  const k = finish(mountainField(cerro, box));
  assert.equal(k(1000, 1000), 1);
});

test("montaña: rasante bajo el máximo de la clase, sin quiebres, y la ladera corrida con la ruta", () => {
  const r = new Relief(cerro, box);
  r.setRoads(ruta(recta(100, 1900, 700, 10)));
  let last = null,
    grade = null;
  for (let x = 300; x < 1700; x += 10) {
    const h = r.at(x, 700 + ((x - 100) / 1800) * 400);
    if (last !== null) {
      const g = (h - last) / 10.24;
      assert.ok(Math.abs(g) < 0.105, `pendiente ${g} en ${x}`);
      if (grade !== null) assert.ok(Math.abs(g - grade) < 0.03, `quiebre en ${x}: ${g - grade}`);
      grade = g;
    }
    last = h;
  }
});

test("montaña: corte parado arriba, talud abajo y la calzada sin escalones de 5 cm", () => {
  const r = new Relief(cerro, box);
  r.setRoads(ruta(recta(100, 1900, 1000)));
  const h = r.at(1000, 1000);
  assert.ok(r.at(1000, 1012) - h > 2, "pared del corte");
  assert.ok(h - r.at(1000, 988) > 2, "vacío del otro lado");
  assert.ok(Math.abs(r.at(1000, 1005.5) - r.at(1000, 994.5)) < 0.05, "calzada pareja");
  // Lejos, el dato: el corrimiento llega a 110 m.
  assert.ok(Math.abs(r.at(1000, 1130) - cerro(1000, 1130)) < 1e-6);
  let worst = 0;
  for (let d = -60; d < 60; d += 0.05) worst = Math.max(worst, Math.abs(r.at(777, 1000 + d) - r.at(777, 1000 + d + 0.05)));
  assert.ok(worst < 0.15, "salto a 5 cm: " + worst);
});

test("montaña: herradura en bajada, sin escalones por afuera ni por adentro de la curva", () => {
  const pts = [];
  for (let k = 0; k <= 30; k++) pts.push([500 + k * 15, 1000 - k * 1.2]);
  for (let a = 1; a <= 9; a++) pts.push([950 + 15 * Math.sin((a * Math.PI) / 9), 949 + 15 * Math.cos((a * Math.PI) / 9)]);
  for (let k = 1; k <= 30; k++) pts.push([950 - k * 15, 934 - k * 1.2]);
  const r = new Relief(cerro, box);
  r.setRoads(ruta(pts));
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      dx = (b[0] - a[0]) / L,
      dz = (b[1] - a[1]) / L;
    for (const o of [-3, -1, 0, 1, 3]) {
      let last = null;
      for (let d = 0; d < L; d += 0.05) {
        const h = r.at(a[0] + dx * d - dz * o, a[1] + dz * d + dx * o);
        if (last !== null) assert.ok(Math.abs(h - last) < 0.04, `escalón de ${h - last} en el tramo ${k} a ${o} m`);
        last = h;
      }
    }
  }
});

test("montaña: una huella empinada no levanta la ruta en el empalme", () => {
  const nodes = [],
    edges = [];
  for (let k = 0; k <= 40; k++) nodes.push({ x: k * 10, z: 0, b: 100, w: 1 });
  for (let k = 1; k <= 40; k++) edges.push({ i: k - 1, j: k, len: 10, G: 0.1 });
  for (let k = 1; k <= 20; k++) {
    nodes.push({ x: 200 + k * 3, z: k * 9.5, b: 100 + k * 6, w: 1 });
    edges.push({ i: k === 1 ? 20 : 40 + k - 1, j: 40 + k, len: 10, G: 0.18 });
  }
  const h = finish(solveProfile(nodes, edges));
  for (let k = 0; k <= 40; k++) assert.ok(Math.abs(h[k] - 100) < 0.01, `nudo ${k}: ${h[k]}`);
});

test("montaña: las dos teselas de un borde le dan la misma altura a la ruta", () => {
  // Sube cruzando x = 2000 en diagonal; cada tesela trae su recorte con 31 m de margen.
  const pts = Array.from({ length: 61 }, (_, k) => [1400 + k * 20, 900 + k * 4 + 20 * Math.sin(k / 4)]),
    all = ruta(pts),
    clip = (lo, hi) =>
      all.flatMap((r) => {
        const at = (x) => (x - r[0]) / (r[2] - r[0]),
          t = Math.max(0, at(lo)),
          u = Math.min(1, at(hi));
        if (t >= u) return [];
        const p = (f) => [r[0] + (r[2] - r[0]) * f, r[1] + (r[3] - r[1]) * f];
        return [[...p(t), ...p(u), r[4], r[5]]];
      });
  const A = clip(-31.25, 2031.25),
    B = clip(1968.75, 4031.25),
    build = (own, others, X) => {
      gradeRoads(withNeighbors(own, others, (x) => Math.abs(x - X + 31.25) < 0.01 || Math.abs(x - X - 2031.25) < 0.01));
      const r = new Relief(cerro, { X, Z: 0, S });
      r.setRoads(own);
      return r;
    };
  const a = build(A.map((r) => [...r]), B.map((r) => [...r]), 0),
    b = build(B.map((r) => [...r]), A.map((r) => [...r]), 2000);
  let worst = 0;
  for (let z = 900; z < 1160; z += 2) worst = Math.max(worst, Math.abs(a.at(2000, z) - b.at(2000, z)));
  assert.ok(worst < 0.1, "tajo en el borde: " + worst);
});

test("montaña: reparto de las vecinas y muro entre dos ramas", () => {
  const w = [-500, 500, -400, 500, 12, "primary"],
    s = [500, 2300, 600, 2300, 12, "primary"],
    e = [2300, 500, 2400, 500, 12, "primary"];
  const out = byTile([w, s, e], box);
  assert.deepEqual(out, [[w], [], [s], [e]]);
  // Sólo relleno, sólo corte y los dos.
  assert.equal(betweenLegs(0, 3, 2, 0, 2), 3);
  assert.equal(betweenLegs(0, 0, 2, -3, 2), -3);
  assert.equal(betweenLegs(0, 4, 2, -4, 2), 0);
});
