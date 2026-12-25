// La bruma de las teselas y la de la malla lejana (horizon.js) tienen que dar lo mismo a la misma distancia: cuando sólo la segunda tenía
// techo, la ladera de una tesela a 2 km salía blanca y el cerro de atrás, oscuro.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { colorDeCerro, distanciaPareja, velo, VELO_GLSL } from "./aire.js";
import { BIOMAS } from "../vegetacion/biomes.js";
const lod = readFileSync(new URL("./lod.js", import.meta.url), "utf8"),
  hor = readFileSync(new URL("./horizon.js", import.meta.url), "utf8");
const sm = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
  G = { exp: Math.exp, pow: Math.pow, min: Math.min, max: Math.max, veloAire: velo, abs: Math.abs, clamp: (x, a, b) => Math.min(b, Math.max(a, x)), mix: (a, b, k) => a + (b - a) * k, smoothstep: sm };
const cuenta = (glsl, args) => new Function(...Object.keys(G), ...args, "return " + glsl).bind(null, ...Object.values(G));
const cerca = cuenta(/f=(min\(f,mix\(max\(\(\.5.*?cerrada\)\));/.exec(lod)[1], ["f", "r", "d", "cerrada"]),
  lejos = cuenta(/farF=(min\(1\.-exp.*?farC\)\));/.exec(hor)[1], ["hazeDensity", "farD", "farC"]),
  tesela = (r, d) => cerca(1 - Math.exp(-r * r * d * d), r, d, sm(0.0012, 0.003, r)),
  malla = (r, d) => lejos(r, d, sm(0.0012, 0.003, r));
test("la bruma no hace un escalón entre la tesela y el relieve de atrás", () => {
  for (const r of [0.0003, 0.0005, 0.0009, 0.0016, 0.004]) for (const d of [300, 1200, 2400, 5000, 9000]) assert.ok(Math.abs(tesela(r, d) - malla(r, d)) < 1e-9, `${r} ${d}`);
});
test("en aire seco los cerros se ven; con niebla cerrada, nada", () => {
  assert.ok(tesela(0.00038, 5000) < 0.3 && tesela(0.0009, 5000) > 0.5 && tesela(0.004, 2000) > 0.99);
});

test("donde termina la malla lejana y empiezan los cerros pintados la bruma sigue: el valle de Copina salía amarillo contra sierras celestes", () => {
  for (const aire of [0.4, 0.42, 0.55, 0.7]) for (const d of [4500, 7000]) assert.ok(malla(0.0009 * aire, d) >= velo(d, aire) - 0.01, `aire ${aire} a ${d} m: ${malla(0.0009 * aire, d).toFixed(2)} contra ${velo(d, aire).toFixed(2)}`);
});
test("VELO_GLSL es la misma cuenta que velo", () => {
  const f = new Function("exp", "clamp", "d", "aire", /\{([^]*)\}/.exec(VELO_GLSL)[1].replace("float s", "const s")).bind(null, Math.exp, G.clamp);
  for (const d of [500, 5000, 30000]) for (const a of [0.4, 0.7, 1]) assert.ok(Math.abs(f(d, a) - velo(d, a)) < 1e-9);
});

// ---- los cerros pintados (aire.js)

const luz = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2],
  hexa = (n) => [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255),
  D = [4500, 7000, 8000, 12000, 18000, 25000, 40000, 60000, 90000];
test("en todos los biomas una fila de cerros más lejana nunca es más oscura que la de adelante, y es más celeste", () => {
  for (const b of Object.values(BIOMAS)) {
    let antes = null;
    for (const d of D) {
      const c = colorDeCerro(d, b.aire ?? 1, hexa(b.tierra));
      if (antes) {
        assert.ok(luz(c) >= luz(antes) - 1e-6, `${b.id} a ${d} m: ${luz(c).toFixed(3)} contra ${luz(antes).toFixed(3)}`);
        assert.ok(c[2] - c[0] >= antes[2] - antes[0] - 1e-6, `${b.id} a ${d} m, menos celeste`);
      }
      antes = c;
    }
    assert.ok(antes[2] > antes[0] + 0.1, `${b.id}: a 90 km ya es celeste`);
  }
});
test("en aire seco los cerros cercanos conservan el color de su tierra", () => {
  const c = colorDeCerro(5000, 0.42, hexa(0xa48b6b));
  assert.ok(c[0] > c[2] + 0.05, c.join());
  assert.ok(velo(5000, 0.42) < 0.3 && velo(5000, 1) > 0.4);
});
test("donde la cresta salta de un cerro cercano a uno lejano el color cambia de a poco, sin corte vertical", () => {
  const dist = Float32Array.from({ length: 720 }, (_, c) => (c > 200 && c < 260 ? 9000 : 45000)),
    salto = (d) => Math.max(...Array.from(d, (_, c) => Math.abs(luz(colorDeCerro(d[c], 0.7, hexa(0x8c7358))) - luz(colorDeCerro(d[(c + 1) % 720], 0.7, hexa(0x8c7358))))));
  assert.ok(salto(dist) > 0.05, "el perfil crudo sí salta");
  assert.ok(salto(distanciaPareja(dist)) < 0.012, salto(distanciaPareja(dist)).toFixed(3));
  const p = distanciaPareja(dist);
  assert.ok(p[230] < 9500 && p[500] > 44000, "lejos del salto, cada cerro conserva su distancia");
});
