// Modelos de Belén de Escobar: { id: function* (k) { ... } } (herramientas en hitos-kit.js).
// Cada uno se arma dos veces con el mismo código, de cerca (`o.fino`) y de lejos, así la silueta es la misma.
import { Obra } from "./caba-centro-piezas.js";
import * as entrada from "./escobar-entrada.js";
import * as plaza from "./escobar-plaza.js";

const dos = (fn) =>
  function* (k) {
    yield* fn(new Obra(k.cerca, true), k);
    yield;
    yield* fn(new Obra(k.lejos, false), k);
  };
export default Object.fromEntries(
  Object.entries({ ...entrada, ...plaza }).map(([nombre, fn]) => ["escobar-" + nombre, dos(fn)]),
);
