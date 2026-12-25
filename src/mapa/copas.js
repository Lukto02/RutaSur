// "Edificios" que son copas de árboles: el raster de alturas y las huellas de satélite toman por techo la arboleda de una plaza. Sin three
// ni document (copas.test.js). Nació en la 9 de Julio, donde esas copas tenían planta baja con negocios.
const contiene = (v, x, z) => {
  let c = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
  return c;
};
const superficie = (v) => Math.abs(v.reduce((s, [x, z], k) => s + x * v[(k + 1) % v.length][1] - z * v[(k + 1) % v.length][0], 0)) / 2;
const caja = (v) => v.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);

/** Planta redonda u octogonal de 8 a 300 m² (en una plaza, la glorieta de la banda; de menos de 20, un quiosco): área sobre la del círculo del mismo perímetro. */
export function redonda(v) {
  const area = superficie(v), P = v.reduce((s, [x, z], k) => s + Math.hypot(v[(k + 1) % v.length][0] - x, v[(k + 1) % v.length][1] - z), 0);
  return v.length >= 6 && area >= 8 && area <= 300 && (4 * Math.PI * area) / P ** 2 > 0.88;
}
/**
 * Saca de `casas` las bajas (menos de 10 m) que están casi enteras adentro de una plaza de `plazas` y que OSM no tiene como edificio.
 * `osm`: [{ vertices }]. Los de 20 a 150 ha (el Sarmiento de Córdoba, 32) cuentan si casi no hay nada
 * construido adentro; los más grandes no: un parque nacional tiene pueblos.
 */
export function sinCopas(casas, plazas, osm) {
  const P = plazas.filter((r) => r.length > 3 && superficie(r) < 15e5).map((r) => ({ r, b: caja(r) })).filter(({ r, b }) => {
      const total = superficie(r);
      if (total < 2e5) return true;
      let hay = 0;
      for (const h of casas) if (h.x >= b[0] && h.x <= b[1] && h.z >= b[2] && h.z <= b[3] && contiene(r, h.x, h.z)) hay += superficie(h.vertices);
      return hay < total * 0.05;
    }),
    O = osm.map((h) => ({ r: h.vertices, b: caja(h.vertices) })),
    en = (L, x, z) => L.some(({ r, b }) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && contiene(r, x, z));
  if (!P.length) return casas;
  return casas.filter((h) => {
    if (!en(P, h.x, h.z)) return true;
    const area = superficie(h.vertices);
    // Lo de OSM queda, pero un kiosco o un monumento sin alto en el mapa no mide 17 m: es la copa que tiene arriba (Resistencia).
    if (h.osm) {
      // La redonda es la glorieta: columnas y cupolín (suburb.js). En la 9 de Julio de Salta era un edificio de tres pisos con ventanas.
      if (redonda(h.vertices)) h.glorieta = true;
      else if (!h.tagged && area < 60 && h.h > 3.6) h.h = 3.4;
      return true;
    }
    // Una copa llega a 22 m y va en manchas chicas; más alto o más grande es un edificio.
    if (h.h >= 22 || (h.h >= 10 && area > 260)) return true;
    const adentro = h.vertices.filter(([x, z]) => en(P, h.x + (x - h.x) * 0.85, h.z + (z - h.z) * 0.85)).length;
    return adentro < h.vertices.length * 0.7 || en(O, h.x, h.z) || h.vertices.some(([x, z]) => en(O, h.x + (x - h.x) * 0.5, h.z + (z - h.z) * 0.5));
  });
}
