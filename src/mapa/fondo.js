// Cliente de fondo.worker.js: baja y decodifica las alturas, los edificios y los comercios de una tesela fuera del
// hilo principal. Manejando a 120 km/h eran los tirones de 130 a 250 ms que no venían de armar nada (README,
// "Rendimiento"). Sin Worker (node) o si el worker no arranca, corre lo mismo acá.
import { DEM_SOURCES, loadDem } from "../terreno/dem.js";
import { gbaFootprints } from "./gba.js";
import { places } from "./places.js";

// Los edificios en tres arreglos con tipo (que se pasan sin copiar): dónde empieza cada contorno en `xz`, los
// vértices, y x, z, h, raw de cada uno. Con miles de objetos sueltos, recibirlos era otro tirón.
export function packHouses(list) {
  if (!list) return null;
  const at = new Uint32Array(list.length + 1);
  list.forEach((h, k) => (at[k + 1] = at[k] + h.vertices.length));
  const xz = new Float64Array(at[list.length] * 2),
    data = new Float64Array(list.length * 4);
  let p = 0;
  list.forEach((h, k) => {
    for (const [x, z] of h.vertices) ((xz[p++] = x), (xz[p++] = z));
    data.set([h.x, h.z, h.h, h.raw], k * 4);
  });
  return { at, xz, data };
}
/** Lo de `gbaFootprints` de vuelta: [{ vertices, x, z, h, raw, gba }]. */
export function unpackHouses(packed) {
  if (!packed) return null;
  const { at, xz, data } = packed,
    out = [];
  for (let k = 0; k + 1 < at.length; k++) {
    const vertices = [];
    for (let v = at[k]; v < at[k + 1]; v++) vertices.push([xz[2 * v], xz[2 * v + 1]]);
    out.push({ vertices, x: data[4 * k], z: data[4 * k + 1], h: data[4 * k + 2], raw: data[4 * k + 3], gba: true });
  }
  return out;
}

const here = { dem: loadDem, gba: gbaFootprints, places };
let worker = null,
  broken = typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined",
  next = 0;
const waiting = new Map();
function start() {
  worker = new Worker(new URL("./fondo.worker.js", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if (!job) return;
    if (data.error !== undefined) job.fail(Error(data.error));
    else job.ok(job.kind === "gba" ? unpackHouses(data.result) : data.result);
  };
  // El módulo no cargó: lo que esperaba y lo que venga después, en la página.
  worker.onerror = (e) => {
    console.warn("fondo", e.message);
    broken = true;
    worker.terminate();
    worker = null;
    const jobs = [...waiting.values()];
    waiting.clear();
    for (const { kind, args, ok, fail } of jobs) here[kind](...args).then(ok, fail);
  };
}
function run(kind, args) {
  if (broken) return here[kind](...args);
  if (!worker) start();
  return new Promise((ok, fail) => {
    const id = ++next;
    waiting.set(id, { kind, args, ok, fail });
    worker.postMessage({ id, kind, args });
  });
}
/** { h, n, source } del DEM z12 (x, z); falla si no responde ninguna fuente. */
export const demTile = (x, z) => run("dem", [x, z, DEM_SOURCES]);
/** Como `gbaFootprints` (gba.js). */
export const houses = (...args) => run("gba", args);
/** Como `places` (places.js). */
export const shopsAt = (...args) => run("places", args);
