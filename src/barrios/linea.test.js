// node --test linea.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { aPie, anchos, cerrarFrentes, lineaDe, parcelar, superficie } from "./linea.js";
import { armarLote } from "./lotes.js";

// Una manzana de 100 m con sus cuatro calles de 8 m y casas a 5 m de la vereda, con huecos.
const M = 100,
  W = 8;
const calles = [[-60, 0, 0, 0], [0, 0, M, 0], [M, 0, M + 60, 0], [0, M, M, M], [0, 0, 0, M], [M, 0, M, M]].map((q) => [...q, W, "minor"]);
const distancia = (x, z, [a, b, c, d]) => {
  const L2 = (c - a) ** 2 + (d - b) ** 2,
    t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / L2));
  return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
};
const calle = (x, z, pad = 0, ignorar) => calles.find((r) => r !== ignorar && distancia(x, z, r) < r[4] / 2 + pad);
const caja = (x0, z0, x1, z1, h = 6) => ({ vertices: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], x: (x0 + x1) / 2, z: (z0 + z1) / 2, h, coverage: 0.5 });
const manzana = () => {
  const out = [];
  for (let x = 10; x < 88; x += 13) if (x !== 49) out.push(caja(x, 9.5, x + 11, 26, 6 + (x % 3) * 3), caja(x, 74, x + 11, 91, 6));
  for (let z = 30; z < 66; z += 13) out.push(caja(9.5, z, 26, z + 11, 9), caja(74, z, 91, z + 11, 6));
  out.push(caja(35, 40, 62, 60, 5));
  // Las manzanas de enfrente, para que la zona cuente como densa.
  for (let k = -40; k < 140; k += 30) out.push(caja(k, -60, k + 29, -20), caja(k, 120, k + 29, 160), caja(-60, k, -20, k + 29), caja(120, k, 160, k + 29));
  return out;
};
const correr = (casas, o = {}) => {
  const g = cerrarFrentes(casas, calles, { calle, capital: true, ...o });
  let r;
  do r = g.next();
  while (!r.done);
  return r.value;
};

test("anchos: suman el largo y van de 8 a 25 m en un frente normal", () => {
  for (const [largo, pisos] of [[40, 1], [70, 3], [100, 8], [33, 6]])
    for (let s = 0; s < 40; s++) {
      const w = anchos(largo, s * 977, pisos);
      assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - largo) < 1e-6);
      assert.ok(w.every((q) => q > 6 && q < 25), w.join(" "));
    }
});

test("un edificio de 70 m sin dato se parte con alturas distintas; el que tiene altura en OSM, no", () => {
  const h = { ...caja(10, 7, 80, 25, 18), area: 70 * 18 };
  const p = parcelar(h, (x, z) => calle(x, z, 1));
  assert.ok(p.length >= 4);
  assert.ok(new Set(p.map((q) => q.h)).size > 1);
  assert.ok(Math.abs(p.reduce((s, q) => s + q.area, 0) - 70 * 18) < 1);
  assert.equal(parcelar({ ...h, tagged: true }, (x, z) => calle(x, z, 1)).length, 1);
});

test("el frente queda cerrado sobre la línea, sin pisar la calle, y da siempre lo mismo", () => {
  const a = correr(manzana()),
    b = correr(manzana()),
    linea = W / 2 + lineaDe(true);
  assert.deepEqual(a, b);
  assert.ok(a.casas.some((h) => h.relleno));
  for (const h of a.casas) {
    assert.ok(Math.abs(superficie(h.vertices)) > 1);
    for (const [x, z] of h.vertices) assert.ok(Number.isFinite(x + z) && !calle(x, z, 1), `pisa la calle ${x},${z}`);
  }
  for (const l of a.lotes) for (const [x, z] of l.p) assert.ok(!calle(x, z, 1));
  // A 30 cm adentro de la línea del frente sur siempre hay algo: casa o lote.
  const todo = [...a.casas.map((h) => h.vertices), ...a.lotes.map((l) => l.p)];
  const adentro = (v, x, z) => {
    let c = false;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
    return c;
  };
  let abiertos = 0;
  for (let x = 14.2; x < 86; x += 0.5) if (!todo.some((v) => adentro(v, x, linea + 0.3))) abiertos++;
  assert.ok(abiertos <= 2, `${abiertos} puntos abiertos`);
  assert.ok(a.casas.filter((h) => h.ochava).length >= 1);
});

test("una plaza no se cierra y una escuela va con reja", () => {
  const plaza = correr([], { uso: () => "libre" });
  assert.equal(plaza.casas.length + plaza.lotes.length, 0);
  const media = manzana().filter((h) => h.z > 30 || h.z < 0);
  const escuela = correr(media, { uso: (x, z) => (z < 40 ? "predio" : null) });
  assert.ok(escuela.lotes.some((l) => l.tipo === "reja"));
  assert.ok(!escuela.casas.some((h) => h.relleno && h.z > 0 && h.z < 30));
});

test("cada lote se arma sin NaN y choca en su frente", () => {
  for (const tipo of ["tapia", "playon", "obra", "reja"])
    for (let seed = 1; seed < 60; seed++) {
      const l = { tipo, p: [[0, 0], [14, 0], [14, 15], [0, 15]], n: [0, -1], seed: seed * 7919 };
      let n = 0;
      const ver = (p) => {
        n++;
        assert.equal(p.length, 4);
        for (const v of p) assert.ok(v.every(Number.isFinite));
        for (const v of p) assert.ok(v[2] > -0.35, "sobresale a la vereda");
      };
      const q = armarLote(l, (x) => x * 0.05, { liso: ver, pared: ver, tapiaDeLadrillo: 1 });
      assert.ok(n > 3 && q.choques.length);
      for (const a of q.autos) assert.ok(a.P.every(Number.isFinite));
    }
});

test("ninguna pared nueva queda en la vereda ni cruza la boca de una peatonal", () => {
  // Una peatonal que sale de la calle de abajo a mitad de cuadra, por un hueco entre dos casas.
  const peatonal = aPie([{ v: [[55, 0], [55, M]], medio: 3 }]),
    todas = (x, z, pad, no) => calle(x, z, pad, no) || peatonal(x, z, pad),
    casas = manzana().filter((h) => Math.abs(h.x - 55) > 14 || h.z < 0 || h.z > M),
    antes = new Set(casas.flatMap((h) => h.vertices.map((p) => p.join())));
  const probar = (r) => {
    let mal = 0;
    for (const v of [...r.casas.map((h) => h.vertices), ...r.lotes.map((l) => l.p)])
      v.forEach(([a, b], k) => {
        const [c, d] = v[(k + 1) % v.length],
          m = Math.ceil(Math.hypot(c - a, d - b));
        if (antes.has(a + "," + b) && antes.has(c + "," + d)) return;
        for (let i = 0; i <= m; i++) if (todas(a + ((c - a) * i) / m, b + ((d - b) * i) / m, 2.35)) return mal++;
      });
    return mal;
  };
  assert.ok(probar(correr(casas)) > 0, "sin decirle de la peatonal, la tapa");
  assert.equal(probar(correr(casas, { calle: todas })), 0);
});

test("la ochava de un edificio de esquina no queda detrás de una tapia", () => {
  const casas = manzana().filter((h) => !(h.x < 28 && h.z > 0 && h.z < 45));
  casas.push({ ...caja(6.8, 6.8, 30, 40, 7), vertices: [[14, 6.8], [30, 6.8], [30, 40], [6.8, 40], [6.8, 14]] });
  const r = correr(casas);
  // Sobre la diagonal, entre la esquina y la ochava, no hay nada nuevo.
  for (const v of [...r.lotes.map((l) => l.p), ...r.casas.filter((h) => h.relleno).map((h) => h.vertices)]) assert.ok(!v.some(([x, z]) => x > 0 && z > 0 && x + z < 20), JSON.stringify(v));
});
