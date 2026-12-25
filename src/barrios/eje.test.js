import test from "node:test";
import assert from "node:assert/strict";
import { dePaso, eje, sinComercios } from "./eje.js";

const calle = (clase, name = "") => Object.assign([-300, 0, 300, 0, 10, clase], { name });
const cuadra = (poiNear, coverage = 0.45, mas = {}) => Array.from({ length: 60 }, (_, k) => ({ x: (k >> 1) * 10 - 150, z: k & 1 ? 14 : -14, poiNear: typeof poiNear === "function" ? poiNear(k) : poiNear, coverage, ...mas }));

test("una avenida con locales en toda la cuadra es de locales; una con pocos, no", () => {
  assert.ok(eje(cuadra(5.3), calle("primary", "Chiclana"), 0, 5) > 0.75);
  assert.ok(eje(cuadra(0.2, 0.21), calle("primary", "Boulogne Sur Mer"), 0, 5) < 0.2);
  const media = eje(cuadra(1.5, 0.3), calle("secondary", "Avenida Alvear"), 0, 5);
  assert.ok(media > 0.35 && media < 0.6, String(media));
  assert.ok(eje(cuadra(1.3, 0.42), calle("primary", "Bulevar España"), 0, 5) > 0.7, "Villa María: uno de cada diez cargado");
});
test("un hueco en el dato no corta la cuadra: los vecinos valen lo mismo", () => {
  const casas = cuadra((k) => (k % 6 < 2 ? 0 : 8));
  const v = casas.slice(20, 40).map((h) => eje(casas, calle("primary"), h.x, h.z));
  assert.ok(Math.min(...v) > 0.7 && Math.max(...v) - Math.min(...v) < 0.1, `${Math.min(...v)} ${Math.max(...v)}`);
});
test("sin ningún comercio cargado manda la clase de la avenida; con datos, casi no", () => {
  const nunez = calle("primary", "Avenida Rafael Núñez"), casas = cuadra(0, 0.34);
  assert.ok(eje(casas, nunez, 0, 5, true) > 0.55);
  assert.ok(eje(casas, nunez, 0, 5, false) < 0.35);
  assert.ok(sinComercios(3, 2500) && !sinComercios(180, 2500) && !sinComercios(6, 300));
});
test("sin comercios cargados pero en manzanas llenas, el bulevar sigue siendo comercial", () => {
  assert.ok(eje(cuadra(0.4, 0.45), calle("primary", "Bulevar España"), 0, 5) > 0.6);
  assert.ok(eje(cuadra(0.4, 0.3), calle("tertiary", "Los Álamos"), 0, 5) < 0.25);
});
test("una calle de barrio y una avenida de quintas no son comerciales por la clase", () => {
  assert.equal(eje(cuadra(6), calle("minor"), 0, 5), 0);
  assert.equal(eje(cuadra(0, 0.12), calle("primary", "Avenida del Parque"), 0, 5, true), 0);
});
test("la ruta que pasa por el pueblo tiene comercios sueltos aunque no haya datos; sin casas, no", () => {
  const rp = calle("primary", "Ruta Provincial 63");
  assert.ok(dePaso(rp) && !dePaso(calle("primary", "Avenida Colón")) && !dePaso(calle("minor", "Ruta 2")));
  assert.ok(eje(cuadra(0, 0.05).slice(20, 26), rp, 0, 5) >= 0.5);
  assert.equal(eje([], rp, 0, 5), 0);
  // La colectora sin nombre, pegada y paralela a la ruta, vale como la ruta; la que la cruza, no.
  const colectora = Object.assign([-300, 12, 300, 12, 6, "tertiary"], {}), cruza = Object.assign([0, 0, 0, 200, 7, "minor"], {});
  assert.ok(dePaso(colectora, [rp, colectora]) && !dePaso(cruza, [rp]) && !dePaso({ ...colectora, name: "Belgrano" }, [rp]));
});
test("lo de la otra cuadra no cuenta", () => {
  const atras = cuadra(9).map((h) => ({ ...h, z: h.z + 100 }));
  assert.ok(eje([...cuadra(0), ...atras], calle("secondary", "Sarmiento"), 0, 5) < 0.25);
});
