import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Costado, TIPOS } from "../rutas/rutas-vida-lote.js";
import { buildCostado } from "../rutas/rutas-vida.js";
import { materialPlaya, MEZCLA_GLSL } from "./mezcla-suelo.js";

const lote = (tipo) => new Costado(tipo, 0, 0, 0.7, { gap: TIPOS[tipo].gap, seed: 5, vende: "salame", santo: "gauchito" });
function playaDe(tipo) {
  const s = lote(tipo),
    g = new T.Group(),
    calle = [...s.point(-90, s.ad + s.gap + 5), ...s.point(90, s.ad + s.gap + 5), 10],
    suelo = new T.MeshLambertMaterial();
  buildCostado(s, g, { height: () => 100, roads: [calle], suelo });
  const m = g.children.find((o) => o.name === "playa");
  return { s, m, suelo };
}

test("la playa de cada lote sabe a cuántos metros está de su borde: cero en el contorno, entera en el medio y contra el asfalto", () => {
  for (const tipo of ["parada", "puesto", "altar", "parador"]) {
    const { s, m, suelo } = playaDe(tipo);
    assert.ok(m && m.material === suelo, tipo + ": va con el material que se mezcla, en el mundo");
    const p = m.geometry.attributes.position,
      uv = m.geometry.attributes.uv,
      n = m.geometry.attributes.normal;
    let fondo = -Infinity,
      frente = 0,
      medio = 0;
    for (let i = 0; i < p.count; i++) {
      const [u, v] = s.local(p.getX(i), p.getZ(i)),
        d = 404.5 - uv.getY(i);
      assert.equal(uv.getX(i), 34);
      assert.ok(d >= 0 && d <= 4.5 && n.getY(i) > 0.9, tipo);
      if (v < -s.ad - 1.2) fondo = Math.max(fondo, d);
      if (Math.abs(u) < s.aw / 2 && v > s.ad + s.gap - 0.6) frente = Math.max(frente, d);
      if (Math.hypot(u, v) < 1.5) medio = Math.max(medio, d);
    }
    assert.ok(fondo >= 0 && fondo < 0.2, tipo + ": el fondo termina en cero, " + fondo);
    assert.ok(frente > 2.6, tipo + ": contra el asfalto no se deshace, " + frente);
    assert.ok(medio > 2.6, tipo + ": tapa entera en el medio, " + medio);
  }
});

// mezclaSuelo en JavaScript, con el mismo texto del sombreador: lo exacto en las puntas es lo que hace que la malla termine sin verse.
test("mezclaSuelo: 0 en el borde de la malla y 1 adentro, con cualquier ruido y cualquier grano", () => {
  const f = /return smoothstep\(\.5-s,\.5\+s,t\+e\*\(n\*(\.\d+)-alto\*(\.\d+)\)\)/.exec(MEZCLA_GLSL);
  assert.ok(f, "cambió la fórmula: rehacer esta prueba");
  const ss = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
    tapa = (t, n, alto, s) => { const e = 4 * t * (1 - t); return ss(0.5 - s, 0.5 + s, t + e * (n * +f[1] - alto * +f[2])); };
  for (const n of [-1, 0, 1]) for (const alto of [-1, 0, 1]) for (const s of [0.13, 0.5]) {
    assert.equal(tapa(0, n, alto, s), 0);
    assert.equal(tapa(1, n, alto, s), 1);
  }
  assert.ok(tapa(0.5, 0, 0.6, 0.13) < 0.05 && tapa(0.5, 0, -0.6, 0.13) > 0.95, "en el medio manda la altura del grano");
});

test("materialPlaya encuentra en el sombreador de la tierra (world.js) todo lo que reemplaza", () => {
  const src = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8"),
    trozo = src.slice(src.indexOf("const tierraMat"), src.indexOf("conCine(tierraMat")),
    base = new T.MeshLambertMaterial(),
    avisos = [],
    antes = console.warn;
  base.onBeforeCompile = (s) => {
    s.fragmentShader = "void main() {\n#include <color_fragment>\n" + trozo + "\n#include <emissivemap_fragment>\n}";
  };
  base.customProgramCacheKey = () => "tierra";
  console.warn = (...a) => avisos.push(a.join(" "));
  const sh = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "" };
  try {
    materialPlaya(base).onBeforeCompile(sh);
  } finally {
    console.warn = antes;
  }
  assert.deepEqual(avisos, []);
  assert.ok(sh.fragmentShader.includes("diffuseColor.a=tapa"));
  assert.ok(!sh.fragmentShader.includes("if(borde>H+.1) discard"), "seguía el recorte duro");
});
