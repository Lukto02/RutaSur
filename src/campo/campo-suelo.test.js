// Lo que se pone en el campo pisa el suelo que se ve, no la altura calculada (la malla va 16 cm más abajo).
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === "createImageData" ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === "measureText" ? () => ({ width: 1 }) : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { campo, enManchon, reparto } = await import("./campo.js"),
  { BIOMAS, biomeOf } = await import("../vegetacion/biomes.js");

test("vacas, molinos y rollos apoyan en el suelo dibujado", () => {
  const group = new T.Group(),
    tile = { group, cover: { n: 256, classes: new Uint8Array(256 * 256).fill(30) } }, // todo pasto
    S = 2000;
  campo(tile, { i: 3, j: 5, X: 0, Z: 0, S, ll: () => [-36.3, -57.7], height: () => 10, suelo: () => 9.84, bioma: { ...biomeOf("pampa"), campo: { molinos: 6, rodeos: 6, rollos: 6 } }, roads: [[0, 900, 2000, 900, 7, "minor"]], segments: new Map() });
  const st = tile.biome.stats;
  assert.ok(st.vacas > 0 && st.molinos > 0 && st.rollos > 0, JSON.stringify(st));
  let n = 0;
  group.traverse((k) => {
    if (!k.isInstancedMesh || !k.geometry.attributes.marca) return;
    const Y = k.position.y;
    for (let i = 0; i < k.count; i++) (n++, assert.ok(Math.abs(Y + k.instanceMatrix.array[16 * i + 13] - 9.84) < 1e-3, `a ${Y + k.instanceMatrix.array[16 * i + 13]}`));
  });
  assert.ok(n >= st.vacas + 2 * st.molinos + st.rollos, `${n}`);
});

test("los arbustos del pastizal van juntos y dejan claros, sin sumar plantas", () => {
  let suma = 0, vacio = 0, n = 0;
  for (let x = 0; x < 6000; x += 37) for (let z = 0; z < 6000; z += 41) n++, (suma += enManchon(x, z)), (vacio += enManchon(x, z) === 0);
  assert.ok(Math.abs(suma / n - 1) < 0.1, `promedio ${(suma / n).toFixed(2)}`);
  assert.ok(vacio / n > 0.25, `claros ${(vacio / n).toFixed(2)}`);
});

test("en la selva cerrada el sotobosque llega a toda la tesela, no sólo al norte", () => {
  for (const [c, l] of [[500, 800], [9000, 9000], [20000, 20000]]) {
    const [a, b] = reparto(c, l, 5, 19600);
    assert.ok(c * a + l * b <= 19601 && a >= b, `${c}: ${a.toFixed(2)} y ${b.toFixed(2)}`);
  }
  // Selva entera con caminos: el borde de una calle del sur tiene tanto como una del norte.
  const group = new T.Group(), S = 2000,
    tile = { group, cover: { n: 256, classes: new Uint8Array(256 * 256).fill(10) } },
    roads = [];
  for (let q = 100; q < 2000; q += 150) roads.push([0, q, 2000, q, 6, "track"]);
  campo(tile, { i: 3, j: 5, X: 0, Z: 0, S, ll: () => [-27.35, -55.04], height: () => 10, bioma: { ...Object.values(BIOMAS).find((b) => b.id === "selva") }, roads, segments: new Map() });
  const z = [];
  const m = new T.Matrix4();
  // Las matas de tacuara van en la misma vuelta que los arbustos.
  group.traverse((k) => { if (k.isInstancedMesh && k.geometry.attributes.position.count === 16) for (let i = 0; i < k.count; i++) k.getMatrixAt(i, m), z.push(m.elements[14]); });
  const sur = z.filter((v) => v > 1000).length;
  assert.ok(sur > 0.35 * z.length && z.length > 50, `${sur} de ${z.length} en la mitad sur`);
});
