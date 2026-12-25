import { FRONTS, frontParts } from "./frentes.js";
import { techoPB } from "./cuadra.js";
// Architectural additions for unphotographed elevations only. Track each face
// separately since a panorama can cover just one side of a corner building.
const covered = new WeakMap();
export function photoCoverage(mesh, change) {
  for (const { house, a, b } of mesh.userData.faces || []) {
    let counts = covered.get(house);
    if (!counts) {
      counts = new Map();
      covered.set(house, counts);
    }
    const key = a + "," + b;
    counts.set(key, (counts.get(key) || 0) + change);
    house.frontVersion = (house.frontVersion || 0) + 1;
  }
}
export const isCovered = (house, a, b) => covered.get(house)?.get(a + "," + b) > 0;
/** Relieve de cerca de los frentes de casa que armó Neighborhood.build (house.frentes: uno por pared a la calle, o uno por lote). */
export function detailHouse(house, chunk) {
  const { base, shop } = house,
    h = house.pared ?? house.h; // con techo de chapa o de teja, la pared es más baja que lo medido: las rejas asomaban
  // Sin puerta ni rejas de casa en relieve: locales, iglesias, escuelas y monoblocks (suburb.js).
  // Tampoco en un galpón ni en un hospital: las rejas y las jambas quedaban encima de las persianas de chapa.
  if (h > 12 || (shop >= 0 && !house.sinVidriera) || house.church || house.school || house.block || house.galpon || (house.institucion && house.uso !== "pisos") || house.roof?.[3] === 4) return;
  for (const frente of house.frentes || []) {
    const { a, b, c, d, len, ox: nx, oz: nz, seed, mirror, foot } = frente;
    // Local o planta baja de edificio, demasiado chico o largo, o con la foto de la calle encima.
    if (frente.storefront || len < 4 || len > 32 || isCovered(house, ...frente.key)) continue;
    const copies = Math.max(1, Math.round(len / 11)),
      top = base + h / Math.max(1, Math.round(h / 3.4));
    const variant = frente.frontStrip,
      F = FRONTS[variant],
      { meter } = frontParts(F),
      D = F.door;
    for (let j = 0; j < copies; j++) {
      const lo = foot ? foot[j] : base,
        H = techoPB(lo, top, top - base) - lo;
      const P = (u, t, r) => {
        const f = (j + (mirror ? 1024 - u : u) / 1024) / copies;
        return [a + (c - a) * f + nx * r, lo + H * (1 - t / 256), b + (d - b) * f + nz * r];
      };
      function box(l, t, r, y, out, color, Z = 0.005) {
        const A = P(l, t, out),
          B = P(r, t, out),
          C = P(r, y, out),
          D = P(l, y, out);
        const E = P(l, t, Z),
          F = P(r, t, Z),
          G = P(r, y, Z),
          I = P(l, y, Z);
        chunk.add([A, B, C, D], color);
        chunk.add([A, E, F, B], color);
        chunk.add([C, D, I, G], 0x494339);
        chunk.add([D, A, E, I], color);
        chunk.add([B, F, G, C], color);
      }
      // Alero de la puerta, jambas, umbral, medidor y caño (según frentes.js).
      // Con zaguán (regional-piezas.js: portal, banderola y rejas salientes) sin alero, sin el aire
      // acondicionado sobre la puerta y sin las rejas planas.
      if (!frente.zaguan) box(D - 15, 48, D + 104, 57, 0.27, 0x958873);
      box(D - 6, 56, D + 2, 253, 0.062, 0x928675);
      box(D + 89, 56, D + 97, 253, 0.062, 0x928675);
      box(D - 8, 239, D + 97, 251, 0.29, 0x9d988b);
      box(meter - 1, 140, meter + 33, 187, 0.06, 0xaba99e);
      box(meter + 5, 148, meter + 25, 162, 0.064, 0x36413e, 0.06);
      box(986, 0, 996, 255, 0.085, 0x837b70);
      for (const [u, t, W, H] of F.win) {
        box(u - 12, t + H + 2, u + W + 12, t + H + 11, 0.16, 0xd5c9b6);
        box(u - 8, t - 10, u + W + 8, t - 3, 0.1, 0xb6aa95);
        if ((F.bars || seed % 5 === 0) && !frente.zaguan) {
          for (const y of [t + 11, t + H - 10])
            box(u - 7, y, u + W + 7, y + 2.5, 0.105, 0x2f3434, 0.08);
          for (let l = u; l < u + W; l += 14)
            chunk.add(
              [
                P(l, t, 0.11),
                P(l + 2.2, t, 0.11),
                P(l + 2.2, t + H, 0.11),
                P(l, t + H, 0.11),
              ],
              0x292c2a,
            );
        }
      }
      if (F.gate) box(F.gate[0] - 4, 43, F.gate[1] + 6, 53, 0.34, 0x938673);
      if (F.open) box(F.open[0], 38, F.open[1], 54, 0.32, 0xa39b8d);
      if (seed % 3 === 0 && !frente.zaguan && !frente.rustico) {
        box(718, 17, 794, 52, 0.32, 0xc1bdae);
        for (let y = 22; y < 50; y += 4)
          chunk.add(
            [
              P(722, y, 0.325),
              P(772, y, 0.325),
              P(772, y + 2, 0.325),
              P(722, y + 2, 0.325),
            ],
            0x485052,
          );
      }
    }
  }
}
