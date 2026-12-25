import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { overcast, Rain, rainUniforms, WET_GLSL } from "./rain.js";
import { AMBIENT, daylight } from "./daylight.js";

const TIEMPOS = { nublado: [0.7, { wet: 0, fog: 0.04 }], lluvia: [1, {}], niebla: [0.6, { wet: 0, fog: 1 }], nevada: [0.95, { wet: 0, fog: 0.12, nieve: 1 }], polvo: [0.15, { wet: 0, polvo: 1 }] },
  // Luz sobre el suelo plano: sol, hemisferio y el cielo que se refleja (scene.environment, ~0,5 de luminancia por AMBIENT).
  enElSuelo = (l) => (l.sunIntensity * Math.max(0, l.dir.y) + l.hemiIntensity + Math.PI * AMBIENT * 0.5) * l.exposure;

test("con el sol tapado la luz llega pareja del cielo: el suelo no queda negro", () => {
  for (const h of [10, 14, 17]) {
    const claro = enElSuelo(daylight(h));
    for (const [n, [k, o]] of Object.entries(TIEMPOS)) {
      const r = enElSuelo(overcast(daylight(h), k, o)) / claro;
      // Más de 1 no: el piso mojado, que se oscurece aparte, puede recibir casi lo mismo.
      assert.ok(r > 0.55 && r < 1.1, `${n} a las ${h}: ${r.toFixed(2)} de la luz de un día claro`);
    }
  }
});
test("de noche y con el sol en el horizonte el mal tiempo no aclara nada de más", () => {
  for (const [k, o] of Object.values(TIEMPOS)) {
    assert.ok(overcast(daylight(23), k, o).hemiIntensity < 0.07);
    assert.ok(overcast(daylight(18), k, o).hemiIntensity < 0.45);
  }
});

test("los charcos y el agua se mueven con lo que llueve ahora, no con lo mojado que quedó el piso", () => {
  const r = new Rain(new T.Scene(), 10),
    cam = new T.PerspectiveCamera(),
    v = new T.Vector3(),
    luz = { night: 0, day: 1 };
  rainUniforms.wet.value = 1;
  r.update(0.016, cam, 1, v, luz);
  assert.equal(rainUniforms.gotas.value, 1);
  r.update(0.016, cam, 0, v, luz);
  assert.equal(rainUniforms.gotas.value, 0);
  rainUniforms.wet.value = 0;
  // Y el sombreador de la calle pone los anillos sólo con gotas.
  assert.match(WET_GLSL, /if\(gotas>0\.[^;]*tilt\+=wetRipple/);
});

test("al atardecer la capa cubierta es gris y se apaga con el sol", () => {
  const h = 17.7,
    claro = daylight(h).cloud,
    [r, g, b] = overcast(daylight(h), 1).cloud;
  assert.ok(claro[0] / claro[2] > 1.5, "sin nubes, el naranja del ocaso");
  assert.ok(r / b < 1.3, `rosada: ${[r, g, b].map((v) => v.toFixed(2))}`);
  assert.ok(g < 0.3 && overcast(daylight(13), 1).cloud[1] > 0.33);
});

test("lloviendo el cielo es plomo y el asfalto conserva su reflejo", () => {
  const seco = daylight(14), lluvia = overcast(daylight(14), 1), nublado = overcast(daylight(14), 0.7, { wet: 0 });
  // Contra la capa cerrada sin bajar (0,55 del gris de nubes): un tercio menos. Y el nublado seco sigue claro.
  const gris = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  assert.ok(gris(lluvia.cloud) < 0.42 * gris(seco.cloud), `nubes a ${(gris(lluvia.cloud) / gris(seco.cloud)).toFixed(2)}`);
  assert.ok(gris(nublado.cloud) > 0.55 * gris(seco.cloud), `nublado a ${(gris(nublado.cloud) / gris(seco.cloud)).toFixed(2)}`);
  assert.ok(gris(lluvia.wetSky) > 0.25, "lo que refleja el asfalto no baja");
});

test("nublado sin lluvia deja ver tan lejos como con sol; con lluvia menos, y con tormenta menos todavía", () => {
  const de = (k, o) => overcast(daylight(14), k, o).fogDensity,
    sol = daylight(14).fogDensity ?? 0.0009, nublado = de(0.7, { wet: 0, fog: 0.04 }), llovizna = de(0.9, { fog: 0.1 }), lluvia = de(1), tormenta = de(1, { storm: 1 });
  assert.ok(nublado < 1.05 * Math.max(sol, 0.0009), `${nublado}`); // 0,00095: el límite del aire seco en horizon.js
  assert.ok(nublado < llovizna && llovizna < lluvia && lluvia < 0.6 * tormenta, `${llovizna} ${lluvia} ${tormenta}`);
});
