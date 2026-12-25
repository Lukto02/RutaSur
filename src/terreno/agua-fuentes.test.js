import test from "node:test";
import assert from "node:assert/strict";
import earcut from "earcut";
import { adentro, armarFuente, cercania, esFuente, formaDe, terrazas } from "./agua-fuentes.js";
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
  // El borde va para adentro del agua (el de la isla, para afuera de la isla), y arriba sólo el pedestal pasa de la altura del borde.
  for (const c of caras) for (const p of c.slice(0, 4)) assert.ok(p[1] <= Y + 0.12 + 1e-6 + (Math.hypot(p[0], p[2]) < 2.01 ? 0.35 : 0) && Math.hypot(p[0], p[2]) < 8.01 && Math.hypot(p[0], p[2]) > 1.84); // 1,85: el medio de un lado de la isla
});

test("el murete llega al suelo en todo el contorno, no sólo en las esquinas", () => {
  // Una plaza con un bajo entre dos esquinas y una loma entre otras dos.
  const suelo = (x, z) => 10 - 1.2 * Math.exp(-(((x - 10) / 3) ** 2) - (z / 3) ** 2) + 0.4 * Math.exp(-(((x - 10) / 3) ** 2) - ((z - 12) / 3) ** 2),
    caras = [];
  const Y = armarFuente([[[0, 0], [20, 0], [20, 12], [0, 12]]], { quad: (...c) => caras.push(c), agua: () => {}, suelo, triangula: (v, h) => earcut(v, h) }),
    pared = caras.filter((c) => c[0][1] < 10.2 && Math.abs(c[0][0] - c[3][0]) < 1e-9 && Math.abs(c[0][2] - c[3][2]) < 1e-9 && (Math.abs(c[0][2]) < 1e-9 || Math.abs(c[0][2] - 12) < 1e-9 || Math.abs(c[0][0]) < 1e-9 || Math.abs(c[0][0] - 20) < 1e-9));
  let largo = 0;
  for (const [a, b, , d] of pared) {
    largo += Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let t = 0; t <= 1; t += 0.25) {
      const g = suelo(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
      assert.ok(a[1] + (b[1] - a[1]) * t < g - 0.05, `en (${a[0]}, ${a[2]}) el pie queda en ${a[1]} y el suelo en ${g}`);
      assert.ok(d[1] > g + 0.3, "ni la loma tapa el borde");
    }
  }
  assert.ok(Math.abs(largo - 64) < 1e-6, "todo el contorno: " + largo);
  assert.ok(Math.abs(Y + 0.12 - 10.85) < 0.02);
});

test("en una barranca la fuente baja en terrazas, y no es un paredón", () => {
  // La del Pasaje Juramento: 44 m que bajan 4.
  const r = [[0, 0], [44, 12], [40, 26], [-4, 14]], suelo = (x) => 20 - x * 0.09,
    T = terrazas([r], suelo);
  assert.ok(T.length >= 5 && T.length <= 8, T.length + " terrazas");
  assert.ok(Math.abs(T.reduce((s, [q]) => s + formaDe(q).area, 0) - formaDe(r).area) < 0.01, "entre todas, la fuente entera");
  const caras = [], aguas = [];
  armarFuente([r], { quad: (...c) => caras.push(c), agua: (p, i) => aguas.push([p, i]), suelo, triangula: (v, h) => earcut(v, h) });
  assert.equal(aguas.length, T.length);
  for (const [a, , , d] of caras) if (Math.abs(a[0] - d[0]) < 1e-9 && Math.abs(a[2] - d[2]) < 1e-9) assert.ok(d[1] - suelo(a[0]) < 1.6, "murete de " + (d[1] - suelo(a[0])));
  for (const [p, i] of aguas) assert.ok(i.length >= 3 && p.every((q) => q.every(Number.isFinite)));
  assert.equal(terrazas([r], (x) => 20 - x * 0.01).length, 1, "en una plaza casi plana, una sola");
  assert.equal(terrazas([r, [[10, 8], [12, 8], [12, 10]]], suelo).length, 1, "con isla queda entera");
});

test("una terraza que corta justo por una esquina no deja puntos repetidos ni NaN", () => {
  // Córdoba, -31.4124,-64.2067: el borde salía con NaN. Una elipse en barranca, con la bajada a lo largo.
  let caras = 0;
  for (let n = 0; n < 40; n++) {
    const g = n * 0.08, c = Math.cos(g), s = Math.sin(g),
      r = Array.from({ length: 24 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 23, Math.sin((i / 12) * Math.PI) * 7]).map(([x, z]) => [x * c - z * s, x * s + z * c]),
      suelo = (x, z) => 20 + 0.053 * (x * c + z * s),
      sano = (p) => (caras++, assert.ok(p.every(Number.isFinite), `giro ${g.toFixed(2)}: ${p}`));
    armarFuente([r], { quad: (...q) => q.slice(0, 4).forEach(sano), agua: (p) => p.forEach(sano), suelo, triangula: (v, h) => earcut(v, h) });
  }
  assert.ok(caras > 1000);
});
