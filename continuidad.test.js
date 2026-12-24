import test from "node:test";
import assert from "node:assert/strict";
import { anchosCorridos, cadenas, pisoCorrido, veredasCorridas } from "./continuidad.js";

// Cuadras seguidas de 100 m hacia el este; `al` las dibuja al revés.
const cuadra = (n, extra = {}, al = false) => Object.assign(al ? [n * 100 + 100, 0, n * 100, 0, 7, "minor"] : [n * 100, 0, n * 100 + 100, 0, 7, "minor"], { name: "Mitre", ...extra });

test("la cadena sigue la calle aunque los tramos estén dibujados al revés, y no dobla ni cambia de nombre", () => {
  const r = [cuadra(1), cuadra(0, {}, true), cuadra(2), cuadra(3, { name: "Otra" }), Object.assign([100, 0, 100, 80, 7, "minor"], { name: "Mitre" })],
    c = cadenas(r).sort((a, b) => b.length - a.length);
  assert.equal(c[0].length, 3);
  assert.deepEqual(c[0].map((t) => Math.round(t.s)), [0, 100, 200]);
  assert.equal(new Set(c.flat().map((t) => t.r)).size, 5);
});

test("un costado de pasto suelto no corta la vereda; una calle sin vereda sigue sin; OSM manda", () => {
  const con = [1, 1, 2, 1, 1].map((v, n) => (n === 3 ? cuadra(n, { sides: [2, v] }, true) : cuadra(n, { sides: [v, 2] })));
  con[3].sides = [2, 1]; // dibujada al revés: el lado 0 de las demás es el 1 de ésta
  veredasCorridas(cadenas(con), () => [0, 0]);
  assert.deepEqual(con.map((r) => r.sides), [[1, 2], [1, 2], [1, 2], [2, 1], [1, 2]]);
  const sin = [2, 2, 1, 2, 2].map((v, n) => cuadra(n, { sides: [v, v] }));
  veredasCorridas(cadenas(sin), () => [0, 0]);
  assert.ok(sin.every((r) => r.sides[0] === 2), "una suelta tampoco aparece");
  const osm = [2, 2, 2].map((v, n) => cuadra(n, { sides: [v, v], acera: 2 }));
  veredasCorridas(cadenas(osm), () => [0, 0]);
  assert.ok(osm.every((r) => r.sides[0] === 2 && r.sides[1] === 1));
});

test("con las paredes sobre la línea municipal hay vereda aunque la foto vea copas", () => {
  const r = [2, 2, 2].map((v, n) => cuadra(n, { sides: [v, v] }));
  veredasCorridas(cadenas(r), () => [0.7, 1]);
  assert.ok(r.every((q) => q.sides.join() === "1,1"));
});

test("si enfrente hay vereda y de este lado hay casas, lo que la foto vio era la sombra", () => {
  const arma = (casa) => { const r = [0, 1, 2].map((n) => cuadra(n, { sides: [1, 2] })); veredasCorridas(cadenas(r), () => [0, casa]); return r.map((q) => q.sides.join()).join(" "); };
  assert.equal(arma(0.8), "1,1 1,1 1,1");
  assert.equal(arma(0), "1,2 1,2 1,2");
});

test("la tierra medida en una cuadra suelta no corta el asfalto, y lo etiquetado no se toca", () => {
  const r = [0, 0, 1, 0, 0].map((d, n) => cuadra(n, { dirt: !!d }));
  assert.equal(pisoCorrido(cadenas(r)), true);
  assert.ok(r.every((q) => !q.dirt));
  const e = [0, 0, 1, 0, 0].map((d, n) => cuadra(n, { dirt: !!d, surface: d ? "unpaved" : undefined }));
  pisoCorrido(cadenas(e));
  assert.ok(e[2].dirt);
});

test("el cambio de categoría reparte el angostamiento; otro carril por mano es un cambio de verdad", () => {
  const r = [9, 9, 9, 9, 9, 7].map((w, n) => Object.assign(cuadra(n), { 4: w }));
  anchosCorridos(cadenas(r));
  for (let k = 1; k < 6; k++) assert.ok(Math.abs(r[k][4] - r[k - 1][4]) <= 0.5);
  assert.equal(r[0][4], 9);
  const v = [14.2, 9].map((w, n) => Object.assign(cuadra(n), { 4: w }));
  anchosCorridos(cadenas(v));
  assert.equal(v[0][4], 14.2);
});
