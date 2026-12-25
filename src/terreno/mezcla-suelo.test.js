import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Costado, TIPOS } from "../rutas/rutas-vida-lote.js";
import { buildCostado } from "../rutas/rutas-vida.js";
import { MEZCLA_GLSL } from "./mezcla-suelo.js";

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

test("lo que cada material derivado de la calle reemplaza por texto existe tal cual en ese sombreador", () => {
  // Cambiar una condición de roadMat sin tocar estos reemplazos dejó el manto sin compilar: el juego cargaba igual, sin pasto.
  const lee = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8").replaceAll("\r\n", "\n"),
    entre = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a))),
    world = lee("mapa/world.js"),
    calle = entre(world, "roadMat.onBeforeCompile = ", "conCine(roadMat") + lee("terreno/mezcla-suelo.js") + lee("calles/cuneta-tierra.js") + lee("calles/borde-ruta.js"),
    three = T.ShaderLib.lambert.vertexShader + T.ShaderLib.lambert.fragmentShader,
    derivados = {
      tierraMat: entre(world, "tierraMat.onBeforeCompile = ", "tierraMat.customProgramCacheKey"),
      coverMat: entre(world, "coverMat.onBeforeCompile = ", "coverMat.customProgramCacheKey"),
      veredas: entre(lee("calles/veredas.js"), "material.onBeforeCompile = ", "material.customProgramCacheKey"),
      calleCine: entre(lee("graficos/cine-suelo.js"), "export function calleCine", "\n}\n"),
    };
  for (const [quien, trozo] of Object.entries(derivados)) {
    const buscan = [...trozo.matchAll(/(?:\.replace\(|cambia\(\s*f,)\s*"((?:[^"\\]|\\.)*)"/g)].map(([, s]) => JSON.parse(`"${s}"`));
    assert.ok(buscan.length > 0, quien + ": no encontró ningún reemplazo");
    for (const b of buscan) assert.ok(calle.includes(b) || three.includes(b) || (quien === "coverMat" && b === "}else if(true){"), `${quien} busca «${b}»`);
  }
});

test("los caminos de tierra, las playas y las vías (tierraMat, world.js) se mezclan con lo de al lado; nada se corta con un discard duro", () => {
  const src = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8"),
    trozo = src.slice(src.indexOf("const tierraMat"), src.indexOf("conCine(tierraMat"));
  assert.match(trozo, /^const tierraMat = blando\(/);
  assert.ok(trozo.includes("mezclaSuelo(worldXZ,adentro,franja") && trozo.includes("diffuseColor.a=tapa"));
  assert.ok(!trozo.includes("if(borde>H+.1) discard"), "seguía el recorte duro");
  // Todo lo que usa ese material va en el orden de ORDEN: si no, tapa el borde del asfalto o queda abajo del manto.
  for (const lote of ["zanja", "tierra"]) assert.ok(src.includes(`B.${lote}.addSoft(into, tierraMat, ORDEN.${lote}, rest)`), lote);
  assert.ok(src.includes("balasto.addSoft(group, tierraMat, ORDEN.tierra, relax)"));
});
