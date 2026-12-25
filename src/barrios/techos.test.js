import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseTechos, setTechos, techoAt } from "../mapa/censo.js";
import { regional, houseStyle, houseLook, ESTILOS } from "./regional.js";
import { techoPara, faldones, mediaAgua, chapaMedida, cubiertaDe, TECHOS } from "./techos.js";

const grilla = parseTechos(readFileSync("public/regiones/techos.bin"));
const con = (f) => (setTechos(grilla), f());
const CIUDADES = { posadas: [-27.38, -55.91], ushuaia: [-54.808, -68.32], corrientes: [-27.48, -58.826], areco: [-34.376, -59.823], mendoza: [-32.902, -68.86], sanjuan: [-31.545, -68.552], cordoba: [-31.41, -64.19] };
const caja = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];

test("el censo: chapa en el NEA y el sur, losa y membrana en Cuyo, barro en la Quebrada", () =>
  con(() => {
    assert.ok(techoAt(...CIUDADES.posadas).chapa > 0.7);
    assert.ok(techoAt(...CIUDADES.ushuaia).chapa > 0.7);
    assert.ok(techoAt(...CIUDADES.mendoza).chapa < 0.1);
    assert.ok(techoAt(-23.577, -65.396).paja > 0.35);
    assert.equal(techoAt(-40, -50), null); // el mar
    for (const [n, [a, b]] of Object.entries(CIUDADES)) {
      const t = techoAt(a, b);
      assert.ok(Math.abs(t.cubierta + t.losa + t.chapa + t.paja - 1) < 0.02, n);
    }
  }));

test("todos los estilos tienen techo", () => {
  for (const k of Object.keys(ESTILOS)) assert.ok(TECHOS[k], k);
});

// Proporción de casas sin medir que salen de chapa, y de chapa a la vista.
function reparto(lat, lon) {
  const region = regional(lat, lon);
  let chapa = 0,
    vista = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const seed = i * 7919 + 13,
      look = houseLook(houseStyle(region, seed), seed, { floors: 1, area: 90 }),
      t = techoPara({ censo: region.censo, look, seed, house: { h: 3.5, vertices: caja(9, 10) }, area: 90 });
    if (t) chapa++;
    if (t?.pitch) vista++;
  }
  return [chapa / N, vista / N];
}
test("las casas siguen la proporción del censo", () =>
  con(() => {
    assert.ok(reparto(...CIUDADES.posadas)[1] > 0.7);
    assert.ok(reparto(...CIUDADES.ushuaia)[1] > 0.85);
    assert.ok(reparto(...CIUDADES.mendoza)[0] < 0.12);
    assert.ok(reparto(...CIUDADES.sanjuan)[0] < 0.08);
    const [chapa, vista] = reparto(...CIUDADES.areco); // pueblo pampeano: mucha chapa, la mitad detrás del pretil
    assert.ok(chapa > 0.6 && vista < chapa * 0.65, `${chapa} ${vista}`);
  }));

test("lo medido manda: gris con dos faldones es chapa; los edificios y lo especial no se tocan", () =>
  con(() => {
    const look = houseLook("capital", 5, { floors: 1, area: 90 }),
      base = { h: 3.5, vertices: caja(8, 11) };
    assert.equal(techoPara({ look, seed: 5, area: 88, house: { ...base, roof: [0.5, 0.5, 0.5, 1, 2] } }).pitch, 2);
    for (const extra of [{ h: 12 }, { church: true }, { station: [1] }, { shop: 2 }, { box: true }, { roof: [0.5, 0.5, 0.5, 3, 5] }])
      assert.equal(techoPara({ look, seed: 5, area: 88, house: { ...base, roof: [0.5, 0.5, 0.5, 1, 2], ...extra } }), null);
  }));

test("faldones: 8 caras, el alero sale y baja; a un agua cierra las paredes", () => {
  const caras = [];
  const add = (p) => caras.push(p);
  const q = [[0, 3, 0], [10, 3, 0], [10, 3, 6], [0, 3, 6]];
  for (const cuatro of [false, true]) {
    caras.length = 0;
    faldones(add, q, [cuatro ? 3 : 0, 4.5, 3], [cuatro ? 7 : 10, 4.5, 3], 3, 0.5, 1, 2, cuatro);
    assert.equal(caras.length, 8);
    const z = caras.flat().map((p) => p[2]),
      y = caras.flat().map((p) => p[1]);
    assert.ok(Math.min(...z) < -0.49 && Math.max(...z) > 6.49);
    assert.ok(Math.max(...y) < 4.56 && Math.min(...y) > 2.5);
    assert.ok(caras.flat(2).every(Number.isFinite));
  }
  caras.length = 0;
  mediaAgua(add, caja(6, 6), [0, 1, 2, 0, 2, 3], 3, 0, -1, 1, 1, 2);
  assert.equal(caras.length, 2 + 3); // faldón y tres paredes (la del frente queda a ras)
});

test("chapa medida: la galvanizada queda gris, la pintada guarda el tono", () => {
  const g = chapaMedida(0.5, 0.47, 0.44),
    r = chapaMedida(0.55, 0.2, 0.15);
  assert.ok(Math.max(...g) - Math.min(...g) < 0.03);
  assert.ok(r[0] > r[2] * 2);
});

test("un techo inclinado es de teja o de chapa, nunca un plano liso", () => {
  const c = (o) => cubiertaDe({ tc: null, pitch: 1, teja: false, industrial: false, metal: false, ...o });
  assert.equal(c({}), "chapa"); // el local de techo rojo de Esquel, que techoPara no decide
  assert.equal(c({ teja: true }), "teja");
  assert.equal(c({ teja: true, industrial: true }), "chapa");
  assert.equal(c({ pitch: 0, tc: { chapa: true } }), "chapa"); // detrás de un pretil
  assert.equal(c({ pitch: 0, teja: true }), "losa");
});
