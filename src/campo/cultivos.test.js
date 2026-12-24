// Lo sembrado: zonas, calendario, partición en lotes, y las cuentas de invernaderos, máquinas y aerogeneradores.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CULTIVO, PASTO } from "../vegetacion/biomes.js";
import { zonaDe, estado, labor, lotear, follaje, mesDelJuego, CAPAS, HILERAS } from "./cultivos.js";
import { vuelta } from "./labores.js";
import { cerca, tapado } from "./eolicos.js";
import { naves, tramos, Obra, cosechadora, tractor, silobolsa, corral } from "./campo-piezas.js";
import { calles, retiro } from "./cultivos-malla.js";

const principal = (lat, lon, bioma) => zonaDe(lat, lon, bioma).mezcla.slice().sort((a, b) => b[1] - a[1])[0][0];
test("cada región, con lo suyo", () => {
  assert.equal(principal(-33.9, -60.5, "pampa"), "soja"); // Pergamino
  assert.equal(principal(-27.07, -65.41, "yungas"), "cana"); // Famaillá
  assert.equal(principal(-39.03, -67.69, "monte"), "pepita"); // General Roca
  assert.equal(principal(-33.63, -69.02, "monte"), "vid"); // Valle de Uco
  assert.equal(principal(-27.35, -55.05, "selva"), "yerba"); // Oberá
  assert.equal(principal(-26.84, -60.35, "chaco"), "algodon"); // Sáenz Peña
  assert.equal(principal(-38.1, -60.2, "pampa"), "trigo"); // Tres Arroyos
  assert.equal(principal(-28.9, -58.1, "ibera"), "arroz"); // Mercedes, Corrientes
  assert.ok(zonaDe(-35.02, -58.07, "pampa").mezcla.some(([c]) => c === "invernadero")); // Olmos
  assert.deepEqual(zonaDe(-41.1, -71.3, "bosque").mezcla, [["pastura", 1]]);
});
test("el calendario: cada cosa en su mes", () => {
  const e = (c, m, v = 0.9) => estado(c, m, 0.5, v);
  assert.equal(e("trigo", 9.9).etapa, "verde");
  assert.equal(e("trigo", 10.9).etapa, "maduro");
  assert.equal(e("trigo", 11.9).etapa, "rastrojo");
  assert.equal(e("trigo", 1.8, 0.2).capa, "hoja"); // soja de segunda
  assert.equal(e("soja", 0.5).etapa, "verde");
  assert.equal(e("soja", 3.2).etapa, "seco");
  assert.equal(e("soja", 6).etapa, "rastrojo");
  assert.equal(e("girasol", 11.8).etapa, "flor");
  assert.ok(e("maiz", 0.5).h > 2);
  assert.equal(e("maiz", 2.5).etapa, "seco");
  assert.equal(e("cana", 3).h, 2.9);
  assert.equal(estado("pastura", 3), null);
  assert.equal(follaje("pepita", 6), "pelado");
  assert.equal(follaje("pepita", 8.8), "flor");
  assert.equal(follaje("olivo", 6), "verde");
  assert.equal(labor("trigo", 11, 0.5, 0.9), "cosecha");
  assert.equal(labor("soja", 6, 0.5, 0.5), null);
  assert.equal(labor("vid", 6, 0.5, 0.5), null);
  assert.equal(mesDelJuego("?mes=1"), 0.5);
  assert.equal(Math.floor(mesDelJuego("", new Date(2026, 11, 23))), 11);
});
test("todos los estados de todo el año tienen su vista y un alto razonable", () => {
  for (const c of ["soja", "trigo", "maiz", "sorgo", "girasol", "cana", "arroz", "algodon", "tabaco", "papa", "huerta", "flores", "alfalfa", "te"])
    for (let m = 0; m < 12; m += 0.25)
      for (const u of [0, 0.5, 0.99]) {
        const e = estado(c, m, u, u);
        assert.ok(CAPAS.includes(e.capa), c + " " + m);
        assert.ok(e.h > 0 && e.h <= 2.9, c + " " + m + " " + e.h);
      }
});
const G = 64,
  S = 600;
test("lotes: cortan donde cambia el color de la foto y siguen el rumbo de los caminos", () => {
  const cls = new Uint8Array(G * G).fill(CULTIVO),
    rgb = new Uint8ClampedArray(G * G * 4);
  for (let p = 0; p < G * G; p++) rgb.set(p % G < 20 ? [60, 110, 50, 255] : [170, 150, 100, 255], 4 * p);
  const L = lotear({ cls, rgb, G, S, angulo: 0, lado: [100, 700], mezcla: [["maiz", 1]], semilla: 3 });
  assert.equal(L.lotes.length, 2);
  const borde = Math.max(...L.lotes.map((q) => q.u0)); // el lote de la derecha
  assert.ok(Math.abs(borde - (20 - 32) * (S / G)) < 10, "borde " + borde);
  assert.ok(L.siembra(0, 0) && !L.siembra(400, 0));
  assert.deepEqual(lotear({ cls, rgb, G, S, angulo: 0, lado: [100, 700], mezcla: [["maiz", 1]], semilla: 3 }).lotes, L.lotes); // siempre igual
});
test("lotes: sin foto se parte por tamaño, y un manchón de pasto no se siembra", () => {
  const cls = new Uint8Array(G * G).fill(CULTIVO);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) cls[y * G + x] = PASTO;
  const L = lotear({ cls, rgb: null, G, S, angulo: 0.4, lado: [80, 200], mezcla: [["soja", 1]] });
  for (const q of L.lotes) assert.ok(q.u1 - q.u0 < 215 && q.v1 - q.v0 < 215);
  assert.ok(L.lotes.length > 6);
  assert.ok(!L.siembra(-250, -250) && L.siembra(200, 200));
});
test("retiro: el lote empieza del otro lado del alambrado", () => {
  const ruta = [0, -500, 0, 500, 7.3, "primary"],
    m = calles([ruta]);
  assert.equal(retiro(ruta), 21.5);
  assert.ok(m(10, 0).d > 11 && m(30, 0).d < 0);
  assert.deepEqual([m(10, 0).nx, m(10, 0).nz], [1, 0]);
});
test("invernaderos: las naves quedan adentro del anillo y no se pisan", () => {
  let s = 1;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647,
    ring = [[0, 0], [90, 0], [90, 60], [0, 60]];
  assert.deepEqual(tramos(ring, 1, 0, 30), [[0, 90]]);
  for (const entero of [true, false]) {
    const N = naves(ring, entero, azar);
    assert.ok(N.length >= 6);
    for (const q of N) assert.ok(q.x - q.largo / 2 > -0.1 && q.x + q.largo / 2 < 90.1 && q.z - q.ancho / 2 > -0.1 && q.z + q.ancho / 2 < 60.1);
    for (const p of N) for (const q of N) if (p !== q) assert.ok(Math.abs(p.x - q.x) >= (p.largo + q.largo) / 2 - 0.01 || Math.abs(p.z - q.z) >= p.ancho - 0.01);
  }
});
test("la vuelta de una máquina cierra, no salta y queda en su rectángulo", () => {
  const largo = 300,
    ancho = 20,
    total = 2 * (largo - ancho) + Math.PI * ancho;
  let [x, z] = vuelta(largo, ancho, 0);
  for (let s = 1; s <= total + 1; s++) {
    const [a, b, h] = vuelta(largo, ancho, s);
    assert.ok(Math.hypot(a - x, b - z) < 1.01 && Math.hypot(a - x, b - z) > 0.95);
    assert.ok(Math.cos(h) * (a - x) + Math.sin(h) * (b - z) > 0.95); // va para donde mira
    assert.ok(Math.abs(a) < 150.1 && Math.abs(b) < 10.1);
    [x, z] = [a, b];
  }
});
test("piezas: sin huecos en los datos y con pocos triángulos", () => {
  for (const f of [(o) => cosechadora(0), (o) => tractor(1), (o) => (silobolsa(o, 60), o), (o) => (corral(o), o)]) {
    const g = f(new Obra()).geometria();
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.equal(g.attributes.dato.count, g.attributes.position.count);
    assert.ok(g.index.count / 3 < 2600, "triángulos " + g.index.count / 3);
  }
});
test("aerogeneradores: los de OSM, con medidas de verdad, y los cerros los tapan", () => {
  const { v } = JSON.parse(readFileSync(new URL("../../public/campo/eolicos.json", import.meta.url)));
  assert.ok(v.length > 1000);
  for (const [lat, lon, buje, rotor] of v) assert.ok(lat < -21 && lat > -56 && lon < -53 && lon > -74 && buje >= rotor / 2 + 7 && buje < 180, [lat, lon, buje, rotor].join());
  // Desde la RN 3 al sur de Trelew se ve el parque de Rawson.
  const N = 16384,
    lat = -43.35,
    m = { x: ((-65.2 + 180) / 360) * N, z: ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N, size: (40075017 * Math.cos((lat * Math.PI) / 180)) / N };
  const c = cerca(v, m, 0, 0);
  assert.ok(c.length > 20 && c[0].d < 12000 && c[0].d <= c[1].d);
  const capa = { angle: new Float32Array(360).fill(0.05), dist: new Float32Array(360).fill(4000) };
  assert.ok(Math.abs(tapado([capa], 1, 9000) - Math.tan(0.05)) < 1e-6);
  assert.equal(tapado([capa], 1, 3000), -1);
});
test("las hileras son las de todo el año", () => assert.ok(HILERAS.has("vid") && !HILERAS.has("soja")));
