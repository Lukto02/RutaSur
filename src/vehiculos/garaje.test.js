import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { GARAGE, NUEVOS, PROPIOS, suma } from "./garaje.js";
import { DEL_ARRANQUE, FOR_KIND, MODELS } from "./models.js";
import { OPTICAS } from "./opticas.js";
import { ESCAPES } from "./escapes.js";
import { ABERTURAS, UA } from "./aberturas.js";
import { MOTORES } from "./motores.js";
import { TABLEROS } from "./tableros.js";
import { SEDAN, specFor } from "../fisica/physics.js";
import { figures } from "../fisica/ficha.js";
import { TANQUE } from "../rutas/vida.js";
import { AUTOS } from "../../public/sonido/motores.js";

const creditos = readFileSync("public/autos/creditos.json", "utf8");
for (const id of PROPIOS)
  test(`${id}: tiene todo lo que necesita un auto del garaje`, () => {
    const falta = Object.entries({ MODELS, OPTICAS, ESCAPES, ABERTURAS, MOTORES, TABLEROS, TANQUE, "el sonido (public/sonido/motores.js)": AUTOS }).filter(([, t]) => !t[id]).map(([n]) => n);
    assert.deepEqual(falta, [], "sin fila en " + falta.join(", "));
    assert.notEqual(specFor(id), SEDAN, "sin ficha física");
    for (const [n, tope] of [[id, 3e6], [id + "-lod", 0.75e6]]) {
      assert.ok(existsSync(`public/autos/${n}.glb`), `falta public/autos/${n}.glb`);
      const b = statSync(`public/autos/${n}.glb`).size;
      assert.ok(b < tope, `${n}.glb pesa ${b}`);
    }
    // El largo del modelo y el de la ficha física (con el que choca) son el mismo auto.
    if (NUEVOS[id]) assert.ok(Math.abs(MODELS[id].L - specFor(id).len) < 0.05, `${MODELS[id].L} y ${specFor(id).len} m`);
  });
test("las fichas nuevas: completas, con su crédito y en la calle que dicen", () => {
  for (const [id, f] of Object.entries(NUEVOS)) {
    for (const k of ["nombre", "color", "corto", "radio", "calle", "modelo", "opticas", "escape", "aberturas", "fisica", "tanque", "mide"]) assert.ok(f[k] !== undefined, `${id}: falta ${k}`);
    for (const k of ["t100", "freno", "rolido", "ciudad", "ruta"]) assert.ok(f.mide[k], `${id}: falta mide.${k}`);
    for (const t of f.calle) assert.ok(FOR_KIND[t].includes(id), `${id} no sale como ${t}`);
    assert.ok(creditos.includes(`"${id}"`), `${id} sin crédito`);
  }
  assert.equal(new Set(PROPIOS).size, GARAGE.length, "un auto dos veces");
});
test("al arrancar no baja ninguno de los nuevos: son los nueve livianos de siempre", () => {
  assert.deepEqual(DEL_ARRANQUE.filter((n) => NUEVOS[n]), []);
  assert.equal(DEL_ARRANQUE.filter((n) => existsSync(`public/autos/${n}-lod.glb`)).length, 9, DEL_ARRANQUE.join(", "));
});
test("los contornos del capó y la puerta entran en los uniforms", () => {
  // Con un punto de más el contorno se cerraba antes y al abrir quedaba una punta de chapa colgando en el vano (Argo).
  for (const [n, A] of Object.entries(ABERTURAS)) assert.ok(A.capo.length <= UA.capoQ.value.length && A.puerta.length <= UA.puertaQ.value.length, `${n}: capó ${A.capo.length}, puerta ${A.puerta.length}`);
});
test("suma: la fila de otro auto, o la propia sobre la base", () => {
  const de = NUEVOS.uno, t = { gol: { a: 1 } };
  try {
    de._x = "gol";
    assert.equal(suma(t, "_x").uno, t.gol);
    de._x = { b: 2 };
    assert.deepEqual(suma({}, "_x", { a: 1 }), { uno: { a: 1, b: 2 } });
    // Como otro, con cambios: lo de adentro se mezcla, las listas se reemplazan, y la fila del otro queda como estaba.
    const otro = { gol: { a: 1, c: { d: 2, e: 3 }, l: [1, 2] } };
    de._x = { como: "gol", c: { e: 4 }, l: [5] };
    assert.deepEqual(suma(otro, "_x").uno, { a: 1, c: { d: 2, e: 4 }, l: [5] });
    assert.deepEqual(otro.gol, { a: 1, c: { d: 2, e: 3 }, l: [1, 2] });
    delete de._x;
    assert.deepEqual(suma({}, "_x"), {});
  } finally { delete de._x; }
});
test("el garaje muestra la potencia publicada, aunque la ficha lleve otra para dar los tiempos medidos", () => {
  // Las de Parabrisas (404 y Duster) y Auto-Data (Argo). La cuenta es la de `figures` (ficha.js).
  for (const [id, cv] of [["p404", 73], ["duster", 143], ["argo", 130]]) assert.equal(figures(specFor(id)).power, cv, id);
});
