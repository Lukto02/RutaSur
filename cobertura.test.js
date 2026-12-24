import test from "node:test";
import assert from "node:assert/strict";
import { worldcoverItem, itemsFor, mergeClasses, sampleClass, histogram, coverUrl } from "./cobertura.js";

test("WorldCover: nombre de la tesela de 3° × 3°", () => {
  // Escobar: −34,35, −58,79 → S36W060 (de −36 a −33 y de −60 a −57).
  assert.equal(worldcoverItem(-34.35, -58.79), "ESA_WorldCover_10m_2021_v200_S36W060");
  assert.equal(worldcoverItem(-24.19, -65.3), "ESA_WorldCover_10m_2021_v200_S27W066");
  assert.equal(worldcoverItem(-33, -57), "ESA_WorldCover_10m_2021_v200_S33W057");
});

test("una tesela z14 lejos del borde pide un ítem; sobre el meridiano −57, dos", () => {
  const tile = (lat, lon) => {
    const n = 2 ** 14,
      x = Math.floor(((lon + 180) / 360) * n),
      r = (lat * Math.PI) / 180,
      y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
    return [x, y];
  };
  assert.equal(itemsFor(...tile(-34.35, -58.79)).length, 1);
  const [x, y] = tile(-34.35, -57.0001);
  // La tesela que contiene el meridiano −57 lo cruza: lado oeste en W060, lado este en W057.
  const items = itemsFor(x, y);
  assert.ok(items.includes("ESA_WorldCover_10m_2021_v200_S36W060") && items.includes("ESA_WorldCover_10m_2021_v200_S36W057"), items.join());
  assert.ok(coverUrl(14, x, y, items[0]).includes("collection=esa-worldcover"));
});

test("clases: gana el primer ítem con dato y se muestrea el píxel correcto", () => {
  const n = 4,
    a = new Uint8ClampedArray(n * n * 4),
    b = new Uint8ClampedArray(n * n * 4);
  // a: mitad oeste con pasto (30), mitad este sin dato; b: todo cultivo (40).
  for (let p = 0; p < n * n; p++) {
    if (p % n < 2) a.set([30, 30, 30, 255], 4 * p);
    b.set([40, 40, 40, 255], 4 * p);
  }
  const c = mergeClasses([a, b], n);
  assert.equal(sampleClass(c, n, 0, 0, 100, 10, 10), 30);
  assert.equal(sampleClass(c, n, 0, 0, 100, 90, 10), 40);
  assert.equal(sampleClass(c, n, 0, 0, 100, 500, 500), 40); // afuera: el borde
  assert.deepEqual(histogram(c), { pasto: 0.5, cultivo: 0.5 });
});
