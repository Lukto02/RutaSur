import test from "node:test";
import assert from "node:assert/strict";
import earcut from "earcut";
import { adentro, armarFuente, cercania, esFuente, formaDe } from "./agua-fuentes.js";
import { Relief } from "./relieve.js";

const redondo = (x, z, r, n = 16) => Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos((k / n) * 2 * Math.PI), z + r * Math.sin((k / n) * 2 * Math.PI)]),
  caja = { X: 0, Z: 0, S: 2000 },
  lugar = (calle, casa) => ({ caja, calle: () => calle, casa: () => casa }),
  // Una lagunita de barrio cerrado: larga y con entradas.
  laguna = [[500, 500], [530, 505], [548, 520], [540, 531], [522, 519], [510, 528], [496, 519], [500, 500]];

test("una fuente se separa de una laguna por la forma: la redonda de una plaza sí, la lagunita de un barrio cerrado no", () => {
  assert.equal(esFuente([redondo(900, 900, 15)], "pond", lugar(102, 86)), true, "la de la plaza Independencia, 791 m2");
  assert.equal(esFuente([[[900, 900], [912, 900], [912, 913], [900, 913], [900, 900]]], "lake", lugar(9, 6)), true, "la de Neuquén, un rectángulo");
  assert.ok(formaDe(laguna).redondez < 0.8 && formaDe(laguna).llena < 0.8);
  assert.equal(esFuente([laguna], "pond", lugar(60, 11)), false);
  assert.equal(esFuente([redondo(900, 900, 40)], "lake", lugar(10, 10)), false, "5.000 m2 es un lago");
  assert.equal(esFuente([redondo(900, 900, 15)], "pond", lugar(400, 300)), false, "un tajamar en el campo");
  assert.equal(esFuente([redondo(900, 900, 5)], "river", lugar(5, 5)), false);
  assert.equal(esFuente([redondo(1995, 900, 8)], "pond", lugar(5, 5)), false, "la que corta el borde de la tesela la vería distinta la vecina");
  assert.equal(cercania([[0, 0, 10, 0]])(5, 3), 3);
});

test("la fuente no es agua del relieve: no cava la plaza ni le deja orilla, y se sabe que está", () => {
  const plaza = redondo(1000, 1000, 8),
    lago = redondo(400, 400, 90, 40),
    each = (name, f) => {
      if (name === "water") f({ class: "lake" }, [plaza], 3), f({ class: "lake" }, [lago], 3);
      if (name === "building") f({}, [[[1030, 1000], [1045, 1000], [1045, 1015], [1030, 1000]]], 3);
    },
    r = new Relief(() => 50, caja),
    lagos = r.fromLayers(each, [[960, 900, 960, 1100, 8]]);
  assert.equal(lagos.length, 1);
  assert.equal(r.fuentes.length, 1);
  assert.equal(r.enFuente(1000, 1000), true);
  assert.equal(r.enFuente(1012, 1000), false);
  assert.equal(r.aguaEn(1000, 1000), null, "el auto no se hunde en una fuente");
  assert.ok(Math.abs(r.at(1000, 1000) - 50) < 0.05, "el piso de la plaza queda como estaba");
  assert.ok(r.agua.orilla(400, 400) > 0, "el lago sigue siendo lago");
});

test("el borde queda a nivel y el agua adentro, 12 cm abajo; la isla del medio no lleva agua", () => {
  const isla = redondo(0, 0, 2, 8), caras = [], topes = [];
  let pos, idx;
  const Y = armarFuente([redondo(0, 0, 8), isla], {
    quad: (...c) => caras.push(c), agua: (p, i) => ((pos = p), (idx = i)), suelo: (x) => 10 + x * 0.05, triangula: (v, h) => earcut(v, h), tope: (...t) => topes.push(t),
  });
  assert.ok(Math.abs(Y - (10 + 0.4 + 0.45 - 0.12)) < 1e-6);
  assert.equal(topes.length, 16, "choca con el contorno, no con la isla");
  let area = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const [a, b, c] = [pos[idx[k]], pos[idx[k + 1]], pos[idx[k + 2]]];
    assert.ok(!adentro(isla, (a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3));
    area += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
  }
  assert.ok(Math.abs(area - (formaDe(redondo(0, 0, 8)).area - formaDe(isla).area)) < 1);
  // El borde va para adentro del agua, y arriba ninguna cara pasa de la altura del borde.
  for (const c of caras) for (const p of c.slice(0, 4)) assert.ok(p[1] <= Y + 0.12 + 1e-6 && Math.hypot(p[0], p[2]) < 8.01);
});
