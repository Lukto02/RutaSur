// Arquitectura de los pueblos por zona (regional.js, regional-piezas.js, frentes.js, techos.js): quebrada, valles, llanos, cordillera, galeses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { regional, houseLook, houseStyle, cercoDe, mixAt, familia, ESTILOS } from "../barrios/regional.js";
import { MATERIALES, REGION_STRIPS } from "../barrios/regional-piezas.js";
import { FRONTS } from "../barrios/frentes.js";
import { TECHOS } from "../barrios/techos.js";

const PUEBLOS = {
  purmamarca: [-23.7455, -65.4998, "quebrada"], tilcara: [-23.5772, -65.3965, "quebrada"], humahuaca: [-23.2055, -65.349, "quebrada"], iruya: [-22.7915, -65.215, "quebrada"],
  susques: [-23.3985, -66.367, "quebrada"], cobres: [-24.217, -66.3195, "quebrada"],
  cachi: [-25.1205, -66.163, "calchaqui"], molinos: [-25.443, -66.311, "calchaqui"], cafayate: [-26.073, -65.976, "calchaqui"], sancarlos: [-25.896, -65.938, "calchaqui"],
  larioja: [-29.4131, -66.8558, "riojano"], chilecito: [-29.1657, -67.4966, "riojano"], villaunion: [-29.317, -68.225, "riojano"],
  sanmartin: [-40.157, -71.353, "andino"], angostura: [-40.7628, -71.646, "andino"], bolson: [-41.964, -71.535, "andino"], chalten: [-49.3315, -72.886, "andino"],
  gaiman: [-43.2895, -65.4925, "gales"], trelew: [-43.253, -65.309, "patagonia"], comodoro: [-45.865, -67.481, "patagonia"], gallegos: [-51.6226, -69.2181, "patagonia"], deseado: [-47.75, -65.894, "patagonia"],
  ushuaia: [-54.8071, -68.3077, "fueguino"], tolhuin: [-54.511, -67.194, "fueguino"], areco: [-34.2485, -59.4723, "pampeano"], carhue: [-37.179, -62.76, "pampeano"],
  obera: [-27.486, -55.12, "misiones"], sanignacio: [-27.2575, -55.54, "misiones"],
};
const looks = (ll, n = 600) => Array.from({ length: n }, (_, k) => {
  const r = regional(...ll), s = k * 7919 + 13;
  return houseLook(houseStyle(r, s), s, { floors: 1, area: 100 });
});
const parte = (l, f) => l.filter(f).length / l.length;

test("cada pueblo cae en el estilo de su zona", () => {
  for (const [k, [lat, lon, estilo]] of Object.entries(PUEBLOS)) assert.equal(regional(lat, lon).main, estilo, k);
});

test("La Rioja y Trelew no comparten materiales, colores ni techos", () => {
  const de = (p) => {
    const c = {};
    for (const l of looks(PUEBLOS[p])) { const q = (l.material || "revoque") + (l.pitched ? " inclinado" : " losa") + l.color; c[q] = (c[q] || 0) + 1 / 600; }
    return c;
  }, a = de("larioja"), b = de("trelew");
  let comun = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) comun += Math.min(a[k] || 0, b[k] || 0);
  assert.ok(comun < 0.35, `en común ${comun.toFixed(2)}`);
});

test("en los pueblos de adobe el comercio no tiene vidriera de ciudad ni hay cordón amarillo ni línea central", () => {
  for (const p of ["purmamarca", "tilcara", "cachi", "molinos"]) {
    const { calle } = regional(...PUEBLOS[p]);
    assert.ok(calle.amarillo < 0.15, `${p}: cordón amarillo ${calle.amarillo}`);
    assert.ok(calle.raya < 0.5, `${p}: raya ${calle.raya}`);
    assert.ok(parte(looks(PUEBLOS[p]), (l) => l.vidriera) < 0.35, p);
    assert.ok(parte(looks(PUEBLOS[p]), (l) => l.rustico) > 0.5, p);
  }
  for (const p of ["larioja", "areco", "sanmartin"]) assert.ok(regional(...PUEBLOS[p]).calle.raya > 0.5, p);
});

test("fuera de estas zonas la calle sigue como estaba", () => {
  for (const ll of [[-34.65, -58.62], [-34.5885, -58.4245], [-31.417, -64.188], [-32.947, -60.639]]) {
    const { calle } = regional(...ll);
    assert.ok(calle.amarillo > 0.9 && calle.raya > 0.99 && calle.banquina < 0.01 && calle.valla < 0.01, JSON.stringify([ll, calle]));
    assert.ok(parte(looks(ll), (l) => l.vidriera && !l.rustico && !l.farol && !l.parral && !l.bajo) > 0.95);
  }
});

test("los bordes de los estilos nuevos no cortan de golpe", () => {
  for (const k of ["cachi", "cafayate", "larioja", "chilecito", "gaiman", "chalten", "purmamarca", "cobres"])
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7]]) {
      let prev = null;
      for (let i = 0; i < 900; i++) {
        const m = Object.fromEntries(mixAt(PUEBLOS[k][0] + u * i * 0.0009, PUEBLOS[k][1] + v * i * 0.0009));
        if (prev) for (const q of new Set([...Object.keys(m), ...Object.keys(prev)])) assert.ok(Math.abs((m[q] || 0) - (prev[q] || 0)) < 0.13, `${k} hacia ${u},${v} a ${i * 100} m: ${q} ${prev[q] || 0} a ${m[q] || 0}`);
        prev = m;
      }
    }
});

test("todos los materiales de los estilos tienen franja y techo", () => {
  for (const [k, S] of Object.entries(ESTILOS)) assert.ok(TECHOS[k] || k === "capital" || k === "conurbano", k), assert.ok(ESTILOS[familia(k)], k);
  for (const [k, m] of Object.entries(MATERIALES)) for (const c of ["front", "upper", "side"]) assert.ok(m[c] == null || (m[c] >= 0 && m[c] < REGION_STRIPS), `${k}.${c}`);
  for (const k of ["encalada", "campo", "gales"]) assert.ok(MATERIALES[k], k);
  for (const [x, , w] of FRONTS[6].win) assert.ok(x + w < 1024 && (x + w < FRONTS[6].door || x > FRONTS[6].door + 90));
});

test("el cerco es determinista y sale de la paleta de la región", () => {
  const r = regional(...PUEBLOS.gallegos);
  for (let s = 0; s < 200; s++) assert.equal(cercoDe(r, s * 31), cercoDe(r, s * 31)), assert.ok(cercoDe(r, s).length && cercoDe(r, s).every(Number.isInteger));
});
