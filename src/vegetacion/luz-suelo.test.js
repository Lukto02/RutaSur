import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

// Las texturas de foliage.js se pintan al importarse: un lienzo que acepta todo.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { luzDeSuelo } = await import("./foliage.js");

test("los yuyos parados toman la luz del suelo, sin perder lo que el material ya cambiaba", () => {
  const m = new T.MeshStandardMaterial(),
    otro = new T.MeshStandardMaterial();
  m.onBeforeCompile = (s) => (s.vertexShader += "//viento");
  luzDeSuelo(m);
  // La línea existe en el sombreador de three: si una versión nueva la saca, esto avisa.
  const s = { vertexShader: "", fragmentShader: T.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(s);
  assert.equal(s.vertexShader, "//viento");
  assert.match(s.fragmentShader, /#include <normal_fragment_maps>\n normal = normalize\(normal \* \.25/);
  // Con la misma clave que un material común, three reusaría el programa sin el cambio.
  assert.notEqual(m.customProgramCacheKey(), otro.customProgramCacheKey());
});
