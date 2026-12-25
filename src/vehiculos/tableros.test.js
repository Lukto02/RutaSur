// Lo de adentro y el motor de cada auto son filas de datos (tableros.js, motores.js, aberturas.js): que estén todas, que no haya dos iguales, y que
// un auto nuevo sin fila arranque con algo.
import test from "node:test";
import assert from "node:assert/strict";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";
import { cabinaDe } from "../graficos/cine-autos.js";
import { ABERTURAS } from "./aberturas.js";
import { armar } from "./interior.js";
import { MOTORES } from "./motores.js";
import { TABLEROS, tableroDe } from "./tableros.js";

test("cada auto del garaje tiene su fila de tablero, de motor y de aberturas", () => {
  for (const n of GARAJE) {
    assert.ok(ABERTURAS[n] && MOTORES[n], n);
    for (const k of ["epoca", "tapiz", "perfil", "color", "cuadro", "lamina", "agujas", "salidas", "centro", "guantera", "palanca", "volante"]) assert.ok(TABLEROS[n]?.[k] !== undefined, `${n}: falta ${k}`);
  }
});
test("no hay dos tableros ni dos tapizados iguales", () => {
  for (const f of [(t) => JSON.stringify([t.perfil, t.cuadro.w, t.lamina.relojes]), (t) => JSON.stringify(t.tapiz)]) assert.equal(new Set(GARAJE.map((n) => f(TABLEROS[n]))).size, GARAJE.length);
  assert.ok(new Set(GARAJE.map((n) => JSON.stringify([MOTORES[n].tipo, MOTORES[n].filtro]))).size >= 7, "motores repetidos");
});
test("un auto sin fila se arma igual, con lo de uno común", async () => {
  assert.equal(tableroDe("nuevo"), TABLEROS.gol);
  const m = await auto("corolla"), { P, g } = armar("nuevo", cabinaDe(m.body), m.body.clone().rotateY(Math.PI));
  assert.ok(P.dial.length === 2 && g.index.count > 60000);
});
