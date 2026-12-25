import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { aguaDeTesela, materiales } from "./agua-vista.js";
import { finish, Relief } from "./relieve.js";
import { marcaAgua } from "./agua-reflejo.js";
import { encaje } from "../vehiculos/estela-agua.js";

// Lo que three resuelve solo: sus uniforms y los que vienen de los trozos de siempre.
const deThree = (s) => new Set([...Object.keys(s.uniforms), "modelMatrix", "modelViewMatrix", "projectionMatrix", "viewMatrix", "normalMatrix", "cameraPosition", "isOrthographic"]);
const pelado = (t) => t.replace(/\/\/[^\n]*/g, "");

for (const [tipo, m] of Object.entries(materiales))
  test("sombreador del agua, " + tipo + ": todo lo que declara existe y los reemplazos entraron", () => {
    const base = T.ShaderLib.lambert,
      s = { uniforms: T.UniformsUtils.clone(base.uniforms), vertexShader: base.vertexShader, fragmentShader: base.fragmentShader };
    m.onBeforeCompile(s);
    const hay = deThree(s);
    for (const txt of [s.vertexShader, s.fragmentShader].map(pelado)) {
      for (const [, lista] of txt.matchAll(/\buniform\s+\w+\s+([^;]+);/g))
        for (const u of lista.split(",")) {
          const n = u.trim().replace(/\[.*/, "");
          assert.ok(hay.has(n), "uniform sin valor: " + n);
          assert.notEqual(s.uniforms[n]?.value, undefined, "uniform indefinido: " + n);
        }
      for (const [a, b] of ["{}", "()"]) assert.equal(txt.split(a).length, txt.split(b).length, "sin cerrar: " + a);
      assert.ok(!/undefined|NaN|\[object/.test(txt));
    }
    // Una varying que el fragmento lee y el vértice no escribe no enlaza.
    const vs = (t) => [...pelado(t).matchAll(/\bvarying\s+\w+\s+([^;]+);/g)].flatMap((q) => q[1].split(",").map((v) => v.trim())),
      escritas = vs(s.vertexShader);
    for (const v of vs(s.fragmentShader)) assert.ok(escritas.includes(v), v);
    // El brillo del sol va con las luces de verdad: el sol del juego es un SunLight, no una direccional.
    assert.match(s.fragmentShader, /sunLights\[0\]/);
    assert.equal(s.fragmentShader.split("+=aguaBrillo").length, 2);
    // Lo opaco marca escribiendo el alfa; lo blando, con la mezcla.
    assert.equal(/gl_FragColor\.a=mix\(1\.,/.test(s.fragmentShader), !m.transparent);
  });

test("sombreadores del agua: ninguno usa una varying, un atributo, un uniform o una función propia sin declararla", () => {
  // El 24/12 "agua", "orilla" y "agua lejos" quedaron sin compilar (vAgua y aguaPos sin declarar): la página carga igual y no salta sola.
  const partes = Object.entries(materiales).flatMap(([tipo, m]) => {
    const base = T.ShaderLib.lambert,
      s = { uniforms: T.UniformsUtils.clone(base.uniforms), vertexShader: base.vertexShader, fragmentShader: base.fragmentShader };
    m.onBeforeCompile(s);
    return [[tipo, "vértice", pelado(s.vertexShader)], [tipo, "fragmento", pelado(s.fragmentShader)]];
  });
  const declara = (t) => {
    const out = new Set();
    for (const [, lista] of t.matchAll(/\b(?:varying|uniform|attribute)\s+(?:(?:high|medium|low)p\s+)?\w+\s+([^;]+);/g)) for (const n of lista.split(",")) out.add(n.trim().replace(/\[.*/s, ""));
    for (const [, n] of t.matchAll(/(?:^|[;}\n])\s*(?:float|int|bool|[bi]?vec[234]|mat[234])\s+(\w+)\s*\(/g)) out.add(n);
    return out;
  };
  // Todo lo que declara algún sombreador del agua, menos lo que three ya trae en los suyos.
  const deTres = new Set([...declara(pelado(T.ShaderLib.lambert.vertexShader)), ...declara(pelado(T.ShaderLib.lambert.fragmentShader))]),
    nombres = new Set(partes.flatMap(([, , t]) => [...declara(t)]).filter((n) => !deTres.has(n) && n !== "main"));
  for (const n of ["vAgua", "aguaPos", "vCorre", "vOrla", "vLado", "vBrazo", "agua", "aguaOlas", "aguaCielo", "cantosRodados"]) assert.ok(nombres.has(n), n);
  for (const [tipo, parte, t] of partes) {
    const hay = declara(t),
      // Una variable local puede llamarse igual (`corre`, `agua`); en el fragmento, también la que sigue a una coma. Las varyings empiezan con v o son aguaPos.
      local = new Set([...t.matchAll(/\b(?:float|int|bool|vec[234]|mat[234])\s+(\w+)/g), ...(parte === "fragmento" ? t.matchAll(/,\s*(\w+)\s*=(?!=)/g) : [])].map((q) => q[1]).filter((n) => !/^(v[A-Z]\w*|aguaPos)$/.test(n)));
    for (const n of nombres) if (!hay.has(n) && !local.has(n)) assert.ok(!new RegExp("(?<![.\\w])" + n + "\\b").test(t), `${tipo} (${parte}) usa ${n} sin declararlo`);
  }
});

test("la marca del reflejo: negativa sólo donde hay agua, y sin reflejos el alfa no cambia", () => {
  const { orla, playo } = materiales;
  const alfa = (m, a, antes) => {
    const f = { [T.ZeroFactor]: 0, [T.OneFactor]: 1, [T.OneMinusSrcAlphaFactor]: 1 - a, [T.ConstantAlphaFactor]: m.blendAlpha },
      src = a * f[m.blendSrcAlpha],
      dst = antes * f[m.blendDstAlpha];
    return m.blendEquationAlpha === T.ReverseSubtractEquation ? dst - src : dst + src;
  };
  for (const m of [orla, playo]) {
    marcaAgua(true);
    assert.ok(alfa(m, 1, 1) < -0.5 && alfa(m, 0, 1) === 1 && alfa(m, 0.2, 1) > 0);
    marcaAgua(false);
    for (const a of [0, 0.4, 1]) assert.equal(alfa(m, a, 1), 1);
  }
});

test("espuma de la estela: encaje que llega a negro antes del borde del parche", () => {
  const e = encaje(),
    n = Math.sqrt(e.length);
  for (let k = 0; k < n; k++) for (const p of [k, k * n, (n - 1) * n + k, k * n + n - 1]) assert.ok(e[p] < 0.05, "se vería el cuadrado: " + e[p]);
  assert.ok(e.every((v) => v >= 0 && v <= 1) && e.some((v) => v > 0.9));
});

test("la orilla no se dibuja sobre una calzada, un puente ni su vereda, y la cinta de un cauce no se levanta", () => {
  // Un río que baja de norte a sur, un arroyo ancho aparte y una calle a x = 1000 que cruza los dos sobre un puente a nivel del suelo.
  const S = 2048,
    r = new Relief(() => 5, { X: 0, Z: 0, S }),
    rio = [[-32, 900], [S + 32, 900], [S + 32, 960], [-32, 960], [-32, 900]];
  r.fromLayers((n, f) => {
    if (n === "water") f({ class: "river" }, [rio], 3);
    if (n === "waterway") f({ class: "river" }, [[[-32, 300], [S + 32, 300]]], 2);
  }, []);
  const g = new T.Group(),
    tapado = (x) => Math.abs(x - 1000) < 10;
  finish(aguaDeTesela({ relief: r, group: g, ll: () => [-24.8, -65.4], solid: { quad() {} }, defensas: null, inside: () => true, piso: () => 5 - 0.16, tapado }));
  const orla = g.children.find((m) => m.material === materiales.orla).geometry.attributes;
  let bajo = 0,
    levantados = 0,
    cinta = 0;
  for (let k = 0; k < orla.position.count; k++) {
    const x = orla.position.getX(k),
      y = orla.position.getY(k),
      z = orla.position.getZ(k),
      quieta = orla.orla.getX(k) < 0,
      L = z > 600 ? r.agua.nivel(x, z) : null;
    if (L == null) {
      cinta++;
      assert.ok(quieta, "la cinta se adelanta en " + [x, z]);
    } else if (tapado(x)) {
      bajo++;
      assert.ok(quieta && Math.abs(y - L) < 1e-3, "agua sobre la calzada en " + [x, z]);
    } else if (y > L + 0.05) levantados++;
  }
  assert.ok(bajo > 10 && cinta > 10 && levantados > 100, [bajo, cinta, levantados].join());
  // Y el vértice le saca el adelanto de profundidad.
  const s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  materiales.orla.onBeforeCompile(s);
  assert.match(s.vertexShader, /\*step\(0\.,orla\.x\)/);
});

test("toda el agua mira para arriba: con la cara al revés three le da vuelta la normal y queda sin sol", () => {
  const S = 2048,
    r = new Relief(() => 5, { X: 0, Z: 0, S });
  r.fromLayers((n, f) => {
    if (n === "water") f({ class: "river" }, [[[-32, 900], [S + 32, 900], [S + 32, 960], [-32, 960], [-32, 900]]], 3);
    if (n === "waterway") {
      f({ class: "river" }, [[[-32, 300], [S + 32, 300]]], 2);
      f({ class: "stream" }, [[[600, 1200], [500, 1700]]], 2);
    }
  }, []);
  const g = new T.Group();
  finish(aguaDeTesela({ relief: r, group: g, ll: () => [-24.2, -65.3], solid: { quad() {} }, defensas: null, inside: () => true }));
  const vistos = new Set();
  for (const m of g.children) {
    if (!m.userData.agua) continue;
    vistos.add(m.material.name);
    const p = m.geometry.attributes.position,
      i = m.geometry.index;
    let abajo = 0;
    for (let k = 0; k < i.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => i.getX(k + q));
      if ((p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) < -1e-3) abajo++;
    }
    assert.equal(abajo, 0, m.material.name + ": triángulos boca abajo de " + i.count / 3);
  }
  assert.deepEqual([...vistos].sort(), ["agua", "arroyo", "orilla"]);
});
test("el agua opaca no se corre para atrás: al ras y de lejos asomaba el fondo", () => {
  for (const [tipo, m] of Object.entries(materiales)) assert.ok(!m.polygonOffset || m.polygonOffsetFactor <= 0, tipo + ": factor " + m.polygonOffsetFactor);
  assert.ok(materiales.hondo, "el material opaco");
});

test("con el cielo tapado el agua pierde el color, cerca y lejos: con lluvia el Nahuel Huapi seguía de un azul de verano", () => {
  for (const tipo of ["hondo", "lejos", "playo", "orla"]) {
    const s = { uniforms: {}, vertexShader: "#include <common>\n#include <begin_vertex>\n#include <project_vertex>", fragmentShader: "#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <opaque_fragment>" };
    materiales[tipo].onBeforeCompile(s);
    assert.match(s.fragmentShader, /body=mix\(body,vec3\(dot\(body,vec3\(\.3,\.59,\.11\)\)\),\.55\*smoothstep\(\.4,1\.,aguaNubes\)\)/, tipo);
  }
});

test("la textura de olas se adelanta de a poco y sale igual que de un tirón, también si alguien la pide a la mitad", async () => {
  // Cada import con otro nombre es un módulo sin estrenar: la textura se guarda al terminarla.
  const [a, b, c] = await Promise.all(["entera", "pasos", "mitad"].map((k) => import("./agua-vista.js?" + k))),
    entera = a.texturaOlas().image.data;
  let pasos = 0;
  await b.pideOlas(async () => void pasos++);
  assert.ok(pasos > 60, "en muchos pasos: " + pasos);
  assert.ok(Buffer.compare(b.texturaOlas().image.data, entera) === 0);
  let otra = null;
  await c.pideOlas(async () => void (otra ??= c.texturaOlas()));
  assert.ok(Buffer.compare(otra.image.data, entera) === 0);
  assert.equal(c.texturaOlas(), otra, "una sola textura");
});

test("donde el lugar de la textura salta de una ola a la otra va con la pendiente a mano: quedaba una raya punteada en la rompiente", () => {
  let vistas = 0;
  for (const tipo of ["hondo", "orla"]) {
    const s = { uniforms: {}, vertexShader: "#include <common>\n#include <begin_vertex>\n#include <project_vertex>", fragmentShader: "#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <opaque_fragment>" };
    materiales[tipo].onBeforeCompile(s);
    assert.doesNotMatch(s.fragmentShader, /texture2D\([^;]*?\bid\b[^;]*?\)\./, tipo);
    vistas += (s.fragmentShader.match(/textureGrad\([^;]*?\bid\b/g) || []).length;
  }
  assert.ok(vistas >= 3, "la rompiente en los dos y la resaca en la orla: " + vistas);
});
