import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

// Las texturas de foliage.js se pintan al importarse: un lienzo que acepta todo.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { measuredTrees, verArboles } = await import("./foliage.js");
const { PERFILES, ajustes, dibujo } = await import("../graficos/graficos.js");

const monte = () => {
  let s = 1;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647,
    arboles = Array.from({ length: 60 }, () => ({ x: 20 + 200 * rand(), z: 20 + 200 * rand(), radius: 3, color: [0.2, 0.3, 0.15], forest: 1 }));
  return measuredTrees(new T.Group(), arboles, () => 0, rand, null, 12)[0];
};
const triangulos = (m) => ((m.geometry.index || m.geometry.attributes.position).count / 3) * m.count,
  deSombra = (c) => [...c.near, ...c.far].filter((m) => m.visible && m.castShadow);

test("en Baja y Media la sombra del monte pesa menos de un sexto; en Alta y Ultra es la del árbol entero", () => {
  const pesa = {};
  for (const n of ["baja", "media", "alta", "ultra"]) {
    const g = ajustes(PERFILES[n]);
    Object.assign(dibujo, g.detalle, { copa: !!g.sombra.copa });
    const c = monte();
    verArboles(c, 100, dibujo.copa, g.limite + 180);
    pesa[n] = deSombra(c).reduce((s, m) => s + triangulos(m), 0);
    assert.ok(pesa[n] > 0, n + " sin sombra");
  }
  assert.equal(pesa.alta, pesa.ultra);
  assert.equal(pesa.baja, pesa.media);
  assert.ok(pesa.baja < pesa.alta / 6, `${pesa.baja} contra ${pesa.alta}`);
});

test("con la sombra simple, al cambiar del árbol de cerca al de lejos la sombra es la misma y las tarjetas no se dibujan encima del árbol", () => {
  Object.assign(dibujo, { arbol: 270, copa: true });
  const c = monte(),
    [far] = c.far,
    enLaImagen = () => {
      far.onBeforeRender();
      const n = far.count;
      far.onAfterRender();
      return n;
    };
  verArboles(c, 260, true, 740);
  const cerca = deSombra(c);
  assert.equal(enLaImagen(), 0);
  assert.ok(c.near.every((m) => m.visible));
  verArboles(c, 280, true, 740);
  assert.deepEqual(deSombra(c), cerca);
  assert.equal(enLaImagen(), 120);
  assert.equal(far.count, 120);
  // De vuelta a Alta: todo como estaba.
  verArboles(c, 260, false, 740);
  assert.ok(!far.visible && c.near.every((m) => m.visible && m.castShadow));
});
