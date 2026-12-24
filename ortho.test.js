import test from "node:test";
import assert from "node:assert/strict";
import { roofStats, classifyRoof,
  sawtooth, ROOF } from "./ortho-analysis.js";
import { orthoLayers, orthoUrl } from "./ortho.js";
import { fillHoles, shadeSlabs } from "./ortho-analysis.js";

test("piso: el techo se rellena con el pasto de alrededor y no con la calle", () => {
  const size = 32,
    d = new Uint8ClampedArray(size * size * 4),
    mask = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const m = y * size + x;
      // Pasto verde, una calle gris a la izquierda y un techo rojo en el medio.
      let c = [70, 110, 50];
      if (x < 6) ((c = [90, 90, 90]), (mask[m] = 2));
      if (x >= 12 && x < 20 && y >= 12 && y < 20) ((c = [200, 60, 50]), (mask[m] = 1));
      d.set([...c, 255], 4 * m);
    }
  assert.equal(fillHoles(d, size, mask), 64);
  const at = (x, y) => Array.from(d.subarray(4 * (y * size + x), 4 * (y * size + x) + 3));
  for (const [x, y] of [[12, 12], [15, 16], [19, 19]])
    at(x, y).forEach((c, k) => assert.ok(Math.abs(c - [70, 110, 50][k]) <= 2, `${x},${y}: ${at(x, y)}`));
  // Lo demás no se toca.
  assert.deepEqual(at(2, 2), [90, 90, 90]);
  assert.deepEqual(at(25, 25), [70, 110, 50]);
});

const size = 64;
function image(paint) {
  const d = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b] = paint(x, y);
      const p = 4 * (y * size + x);
      d[p] = r;
      d[p + 1] = g;
      d[p + 2] = b;
      d[p + 3] = 255;
    }
  return d;
}
// Casa de 20 × 10 m a 1 px por metro, eje mayor horizontal.
const house = new Float32Array([20, 25, 40, 25, 40, 35, 20, 35]);

test("losa gris pareja: plana", () => {
  const d = image(() => [150, 148, 142]);
  const s = roofStats(d, size, house, 1);
  const [, , , kind, pitch] = classifyRoof(s, 200);
  assert.equal(kind, ROOF.slab);
  assert.equal(pitch, 0);
});

test("teja con un faldón al sol: dos aguas con cumbrera por el lado largo", () => {
  const d = image((x, y) => (y < 30 ? [190, 95, 70] : [120, 58, 44]));
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 200);
  assert.equal(out[3], ROOF.tile);
  assert.equal(out[4], 1);
  assert.ok(out[0] > 0.4 && out[0] < 0.8);
});

test("losa con la sombra del pretil en un borde: plana", () => {
  // Gris parejo con una franja oscura de 2 m a lo largo del borde de arriba (sombra del pretil).
  const d = image((x, y) => (y < 28 ? [70, 68, 64] : [160, 157, 150]));
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 200);
  assert.equal(out[4], 0);
});

test("losa con membrana color teja, pareja: plana", () => {
  const d = image(() => [140, 100, 88]);
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 120);
  assert.equal(out[3], ROOF.slab);
  assert.equal(out[4], 0);
});

test("chapa clara con degradé de un lado al otro: bóveda", () => {
  // Arco circular de 10 m de luz con el sol de costado: el brillo sigue al ángulo del faldón, que
  // cambia más rápido en los bordes.
  const d = image((x, y) => {
    const t = Math.max(-0.999, Math.min(0.999, (y - 30) / 5));
    const l = 175 + 45 * (Math.asin(t) / (Math.PI / 2));
    return [l, l, l * 1.02];
  });
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 200);
  assert.equal(out[3], ROOF.metal);
  assert.equal(out[4], 4);
});

test("chapa gris a dos aguas (salto en la cumbrera): no es bóveda", () => {
  const d = image((x, y) => (y < 30 ? [170, 170, 172] : [105, 105, 107]));
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 200);
  assert.equal(out[4], 1);
});

test("rayas oscuras parejas: diente de sierra con su paso", () => {
  const bins = new Map();
  for (let i = 0; i < 40; i++) bins.set(i, [(i % 8 === 3 ? 20 : 110) * 10, 10]);
  const saw = sawtooth(bins);
  assert.ok(saw);
  assert.equal(Math.round(saw.period), 8);
  // Dos manchas sueltas (un árbol, un tanque) no son dientes.
  const two = new Map();
  for (let i = 0; i < 40; i++) two.set(i, [(i === 9 || i === 25 ? 20 : 110) * 10, 10]);
  assert.equal(sawtooth(two), null);
});

test("faldones a izquierda y derecha: cumbrera por el lado corto", () => {
  const d = image((x) => (x < 30 ? [175, 172, 168] : [110, 108, 104]));
  const s = roofStats(d, size, house, 1);
  const out = classifyRoof(s, 200);
  assert.equal(out[4], 2);
});

test("huella celeste: pileta", () => {
  const d = image(() => [110, 200, 215]);
  const s = roofStats(d, size, house, 1);
  assert.equal(classifyRoof(s, 40)[3], ROOF.pool);
});

test("huella tapada por copas", () => {
  const d = image((x, y) => ((x + y) % 2 ? [60, 95, 40] : [45, 80, 35]));
  const s = roofStats(d, size, house, 1);
  assert.equal(classifyRoof(s, 200)[3], ROOF.trees);
});

test("sin vuelo: sin dato", () => {
  const d = image(() => [150, 150, 150]);
  const s = roofStats(d, size, house, 1, () => false);
  assert.equal(classifyRoof(s, 200)[3], ROOF.unknown);
});

test("capas del IGN: Escobar sí, mar abierto no", () => {
  // Tesela z14 de Belén de Escobar y una en el Atlántico.
  assert.ok(orthoLayers(5516, 9855).some((l) => l.includes("amba")));
  assert.equal(orthoUrl(6000, 9900), null);
  const url = orthoUrl(5516, 9855);
  assert.match(url, /srs=EPSG:3857/);
  // La capa más nueva va última, así queda arriba.
  const layers = new URL(url).searchParams.get("layers").split(",");
  assert.ok(layers.at(-1).includes("2019") || layers.at(-1).includes("2015"));
});

import { classifySurface, calibrateSurfaces, measureSurfaces, SURFACE } from "./ortho-analysis.js";

test("calzadas: asfalto, hormigón y tierra por color", () => {
  assert.equal(classifySurface(78, 80, 82, 40), SURFACE.asphalt);
  assert.equal(classifySurface(118, 112, 104, 40), SURFACE.asphalt);
  assert.equal(classifySurface(176, 174, 168, 40), SURFACE.concrete);
  assert.equal(classifySurface(150, 122, 92, 40), SURFACE.dirt);
  assert.equal(classifySurface(150, 122, 92, 4), SURFACE.unknown);
  // Con la referencia del pavimento de la foto, un gris cálido de Córdoba no es tierra.
  assert.equal(classifySurface(137, 122, 106, 40, [132, 120, 104]), SURFACE.asphalt);
});

// Tramo de prueba: extremos, ancho y clase como en world.js.
const seg = (x, z, u, v, surface, kind = "minor") => {
  const r = [x, z, u, v, 7, kind];
  if (surface) r.surface = surface;
  return r;
};
const brown = [150, 122, 92],
  gray = [92, 94, 96];

test("sin ejemplos de tierra en la tesela, la foto no pone tierra", () => {
  const roads = [seg(0, 0, 40, 0), seg(40, 0, 80, 0)];
  const colors = new Uint8Array([...brown, ...brown]);
  measureSurfaces(roads, new Uint8Array([3, 3]), colors);
  assert.deepEqual(
    roads.map((r) => !!r.dirt),
    [false, false],
  );
});

test("calibrada con OSM: lo marrón pasa a tierra, lo gris no; OSM manda", () => {
  const roads = [],
    colors = [],
    measured = [];
  // Doce de tierra y doce pavimentadas etiquetadas en OSM, en otra parte de la tesela.
  for (let k = 0; k < 24; k++) {
    roads.push(seg(0, 100 + 10 * k, 40, 100 + 10 * k, k < 12 ? "unpaved" : "paved"));
    colors.push(...(k < 12 ? brown : gray).map((c) => c + (k % 3)));
    measured.push(1);
  }
  // Sin etiqueta: una marrón, una gris, una sin medir entre dos de tierra y una pavimentada en OSM.
  roads.push(seg(0, 0, 40, 0), seg(0, 50, 40, 50), seg(40, 0, 50, 0), seg(50, 0, 90, 0));
  colors.push(...brown, ...gray, 0, 0, 0, ...brown);
  measured.push(1, 1, 0, 1);
  roads.push(seg(90, 0, 130, 0, "paved"));
  colors.push(...brown);
  measured.push(1);
  assert.equal(measureSurfaces(roads, new Uint8Array(measured), new Uint8Array(colors)), true);
  assert.deepEqual(
    roads.slice(24).map((r) => !!r.dirt),
    [true, false, true, true, false],
  );
  assert.deepEqual(roads[24].tint, brown);
});

test("una calle de tierra por el color, lejos de cualquiera confirmada, queda asfaltada", () => {
  const arma = (lejos) => {
    const roads = [], colors = [];
    for (let k = 0; k < 24; k++) {
      roads.push(seg(0, 100 + 10 * k, 40, 100 + 10 * k, k < 12 ? "unpaved" : "paved"));
      colors.push(...(k < 12 ? brown : gray));
    }
    roads.push(seg(lejos, 100, lejos + 90, 100));
    colors.push(...brown);
    measureSurfaces(roads, new Uint8Array(25).fill(1), new Uint8Array(colors));
    return !!roads[24].dirt;
  };
  assert.equal(arma(200), true);
  assert.equal(arma(700), false);
});

test("en la duda, asfalto: del mismo color hay calles de tierra y asfaltadas (Don Bosco, Escobar)", () => {
  const calle = (surface, k) => Object.assign([0, 0, 40, 0, 7, "minor"], { surface, color: brown.map((c) => c + (k % 3)) });
  const roads = [...Array.from({ length: 14 }, (_, k) => calle("unpaved", k)), ...Array.from({ length: 6 }, (_, k) => calle("paved", k))];
  assert.equal(calibrateSurfaces(roads)(brown), false);
  assert.equal(calibrateSurfaces([...roads.slice(0, 14), ...Array.from({ length: 6 }, (_, k) => Object.assign(calle("paved", k), { color: gray }))])(brown), true);
});

test("hormigón: tan oscuro como el asfalto en la foto sale gris oscuro, más claro sale claro", () => {
  const road = (color, concrete) => Object.assign([0, 0, 10, 0, 7, "minor"], { color, concrete });
  const roads = Array.from({ length: 30 }, () => road([100, 100, 100], false));
  const dark = road([76, 76, 76], true),
    light = road([140, 140, 140], true);
  assert.equal(shadeSlabs([...roads, dark]), true);
  assert.equal(dark.slab, 0x75736e);
  shadeSlabs([...roads, light]);
  assert.equal(light.slab, 0x9b9890);
  // Sin asfalto medido no se toca.
  const alone = road([84, 84, 84], true);
  assert.equal(shadeSlabs([alone]), false);
  assert.equal(alone.slab, undefined);
});
