// Fachadas de Ultra (vidrios.js): la ficha de aberturas, la vereda iluminada y que el sombreador encuentre todas sus anclas.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { cine } from "../graficos/cine.js";
import { CARTEL, VENTANA, charcos, fichas } from "./vidrios.js";
import { weathered } from "./walls.js";

test("la ficha trae centro, tamaño y tipo exactos en todo el hueco", () => {
  const { w, data } = fichas(1024, 512, [[70, 57, 142, 122, VENTANA], [16, 264, 480, 58, CARTEL]]);
  const lee = (x, y) => [...data.slice(4 * ((y >> 2) * w + (x >> 2)), 4 * ((y >> 2) * w + (x >> 2)) + 4)];
  for (const [x, y] of [[70, 57], [211, 178], [140, 100]]) assert.deepEqual(lee(x, y), [282, 236, 142, 122]);
  const [, , an, al] = lee(300, 300);
  assert.deepEqual([an, al & 8191, al >> 13], [480, 58, CARTEL]);
  assert.deepEqual(lee(600, 100), [0, 0, 0, 0]);
});

test("sólo las vidrieras tiran luz a la vereda", () => {
  const cara = (franja, u) => {
    const lo = 1 - (franja + 0.995) / 20, hi = 1 - (franja + 0.005) / 20;
    return [u, lo, u + 0.5, lo, u + 0.5, hi, u, hi];
  };
  const p = [0, 0, 0, 5, 0, 0, 5, 3, 0, 0, 3, 0], n = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
  const g = (uv, k) => ({
    position: new T.Float32BufferAttribute(Array(k).fill(p).flat(), 3), normal: new T.Float32BufferAttribute(Array(k).fill(n).flat(), 3), uv: new T.Float32BufferAttribute(uv, 2),
  });
  const { pos } = charcos(g([...cara(10, 0), ...cara(11, 0), ...cara(16, 0.5), ...cara(15, 0.5)], 4), 20);
  assert.equal(pos.length, 2 * 18);
  assert.ok(Math.max(...pos.filter((_, i) => i % 3 === 2)) > 3);
});

test("en los demás perfiles el programa de las paredes no cambia; en Ultra entran todos los reemplazos", () => {
  const m = weathered(new T.MeshLambertMaterial());
  const arma = () => {
    const s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(s);
    return s.fragmentShader;
  };
  // Las texturas de three piden un documento.
  globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  const alta = arma(), clave = m.customProgramCacheKey();
  cine.on = true;
  const ultra = arma(), otra = m.customProgramCacheKey();
  cine.on = false;
  assert.ok(!alta.includes("muHueco"));
  assert.equal(arma(), alta);
  assert.equal(m.customProgramCacheKey(), clave);
  assert.notEqual(otra, clave);
  for (const t of ["muMarco(normalize(wallN))", "glass*=1.-muK", "&& muK < 1.", "(1.-muK) * glassN * night", "vec3 nM=", "directDiffuse*=mix(1.,muSol,muK)"]) assert.ok(ultra.includes(t), t);
});

test("el centro porteño conserva las anclas que usa Ultra", async () => {
  // centroCine tira si no encuentra un ancla: alcanza con armar el programa. El atlas se dibuja en un lienzo de mentira.
  const lapiz = new Proxy({}, { get: () => () => ({ addColorStop() {}, width: 10, data: [] }), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => lapiz }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  const { materialCentro } = await import("../centro/centro-muros.js");
  const m = materialCentro(() => {});
  cine.on = true;
  const s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  m.onBeforeCompile(s);
  cine.on = false;
  assert.ok(s.fragmentShader.includes("muVidrio(cityPos,muQ"));
});
