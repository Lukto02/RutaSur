// El campo armado: los datos de OSM en el mundo, los lotes hasta el alambrado y los mantos con sus copas.
import test from "node:test";
import assert from "node:assert/strict";
import { CULTIVO } from "../vegetacion/biomes.js";
import { lotear, estado } from "./cultivos.js";
import { alcance, calles, mantoSteps } from "./cultivos-malla.js";
import { enPredio, ruralAt, sinInvernaderos } from "./rural-datos.js";

// Las vistas se pintan en un canvas; acá alcanza con uno que no haga nada.
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

test("lo de OSM cae donde va, y sólo en las teselas que toca", async () => {
  // Un cuadrado en el medio de la tesela z14 (8, 8), que es la esquina de la z11 (1, 1).
  const k = 262144 / 8,
    q = [0.4 * k, 0.4 * k, 0.6 * k, 0.4 * k, 0.6 * k, 0.6 * k, 0.4 * k, 0.6 * k],
    leer = async (a, b) => (assert.deepEqual([a, b], [1, 1]), { i: [[0, ...q]], s: [q], f: [[2, ...q]] }),
    at = (a, b) => [(a - 8) * 2000, (b - 8) * 2000],
    d = await ruralAt(8, 8, at, leer);
  assert.equal(d.frutales[0].que, "vid");
  assert.ok(d.invernaderos[0].entero && d.solares.length === 1);
  assert.ok(Math.abs(d.invernaderos[0].ring[0][0] - 800) < 0.1);
  assert.equal((await ruralAt(9, 8, at, leer)).invernaderos.length, 0);
  assert.deepEqual(sinInvernaderos([{ x: 1000, z: 1000 }, { x: 100, z: 100 }], d), [{ x: 100, z: 100 }]);
  assert.ok(enPredio(d, 1000, 1000) && !enPredio(d, 100, 100) && !enPredio(null, 1, 1));
  assert.deepEqual(await ruralAt(8, 8, at, async () => null), { invernaderos: [], solares: [], frutales: [] });
});

const G = 256,
  S = 2000,
  // Una ruta que va 6° torcida respecto de los lotes.
  t = 0.105,
  ruta = [-1200 * Math.sin(t), -1200 * Math.cos(t), 1200 * Math.sin(t), 1200 * Math.cos(t), 7.3, "primary"],
  lejos = (x, z) => Math.abs(x * Math.cos(t) - z * Math.sin(t));
function arma(cultivo, copa) {
  const cls = new Uint8Array(G * G).fill(CULTIVO),
    calle = new Uint8Array(G * G);
  for (let k = -1000; k < 1000; k += 3) {
    const a = Math.floor(((k * Math.sin(t) + 1000) * G) / S),
      b = Math.floor(((k * Math.cos(t) + 1000) * G) / S);
    if (a >= 0 && b >= 0 && a < G && b < G) calle[b * G + a] = 1;
  }
  const lotes = lotear({ cls, rgb: null, calle, G, S, angulo: 0, lado: [300, 800], mezcla: [[cultivo, 1]], semilla: 4 }),
    metido = calles([ruta]),
    base = { lotes: (lotes.lotes.forEach((q) => (q.lejos = 0)), lotes), metido, lejos, X: -S / 2, Z: -S / 2, S },
    estados = lotes.lotes.map((q) => ({ ...estado(cultivo, 0.5, q.u, q.v), ...(copa ? { copa } : {}) })),
    pasos = mantoSteps({ ...base, estados, suelo: () => 0, fijo: () => false, alcanza: alcance(base) });
  for (;;) {
    const q = pasos.next();
    if (q.done) return q.value;
  }
}
const puntos = (r) => r.mallas.filter((m) => !m.userData.plantas).flatMap((m) => Array.from({ length: m.geometry.attributes.position.count }, (_, k) => [0, 1, 2].map((e) => m.geometry.attributes.position.array[3 * k + e])));

test("el lote llega al alambrado de una ruta torcida y no lo pasa", () => {
  const r = arma("maiz"),
    P = puntos(r);
  assert.ok(P.every(([x, , z]) => lejos(x, z) > 21), "nada del lado de la ruta");
  // De punta a punta, de los dos lados, hay cultivo a menos de 40 m del eje.
  let huecos = 0;
  for (let k = -850; k < 850; k += 50)
    for (const s of [-1, 1]) if (!P.some(([x, , z]) => Math.abs(x * Math.sin(t) + z * Math.cos(t) - k) < 25 && Math.sign(x * Math.cos(t) - z * Math.sin(t)) === s && lejos(x, z) < 40)) huecos++;
  assert.ok(huecos <= 3, "huecos: " + huecos);
  assert.ok(r.plantas > 1000 && r.plantas < 15100);
});
test("monte frutal: pasto cerca, copas altas atrás", () => {
  const P = puntos(arma("pepita", { h: 3.6, tono: 0x5f8040, desde: (x, z) => lejos(x, z) > 90 }));
  assert.ok(P.filter(([x, , z]) => lejos(x, z) < 70).every(([, y]) => y < 0.2));
  assert.ok(P.filter(([x, , z]) => lejos(x, z) > 130 && Math.abs(x) < 990).filter(([, y]) => y > 3).length > 1000);
});
test("ninguna celda cruza una calle angosta", () => {
  const camino = [-1200 * Math.sin(t), -1200 * Math.cos(t), 1200 * Math.sin(t), 1200 * Math.cos(t), 5, "minor"],
    cls = new Uint8Array(G * G).fill(CULTIVO),
    lotes = lotear({ cls, rgb: null, G, S, angulo: 0, lado: [300, 800], mezcla: [["soja", 1]], semilla: 4 });
  lotes.lotes.forEach((q) => (q.lejos = 0));
  const base = { lotes, metido: calles([camino]), lejos, X: -S / 2, Z: -S / 2, S },
    pasos = mantoSteps({ ...base, estados: lotes.lotes.map((q) => estado("soja", 0.5, q.u, q.v)), suelo: () => 0, fijo: () => false, alcanza: alcance(base) });
  let r;
  while (!(r = pasos.next()).done);
  let n = 0;
  for (const { geometry: g } of r.value.mallas.filter((m) => !m.userData.plantas)) {
    const p = g.attributes.position.array,
      ix = g.index.array;
    for (let k = 0; k < ix.length; k += 3, n++) {
      const lado = [0, 1, 2].map((q) => { const v = 3 * ix[k + q]; return Math.sign(p[v] * Math.cos(t) - p[v + 2] * Math.sin(t)); });
      assert.ok(lado[0] === lado[1] && lado[1] === lado[2], "triángulo de los dos lados");
    }
  }
  assert.ok(n > 10000);
});
