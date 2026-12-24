// "Edificios" que son copas de árboles: el raster de alturas y las huellas de satélite toman por techo la arboleda de una plaza. Sin three
// ni document (copas.test.js). Nació en la 9 de Julio, donde esas copas tenían planta baja con negocios.
const contiene = (v, x, z) => {
  let c = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
  return c;
};
const superficie = (v) => Math.abs(v.reduce((s, [x, z], k) => s + x * v[(k + 1) % v.length][1] - z * v[(k + 1) % v.length][0], 0)) / 2;
const caja = (v) => v.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);

/**
 * Saca de `casas` las bajas (menos de 10 m) que están casi enteras adentro de una plaza de `plazas` y que OSM no tiene como edificio.
 * `osm`: [{ vertices }]. Los parques de más de 20 ha no cuentan: un parque nacional tiene pueblos adentro.
 */
export function sinCopas(casas, plazas, osm) {
  const P = plazas.filter((r) => r.length > 3 && superficie(r) < 2e5).map((r) => ({ r, b: caja(r) })),
    O = osm.map((h) => ({ r: h.vertices, b: caja(h.vertices) })),
    en = (L, x, z) => L.some(({ r, b }) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && contiene(r, x, z));
  if (!P.length) return casas;
  return casas.filter((h) => {
    if (h.osm || h.h >= 10 || !en(P, h.x, h.z)) return true;
    const adentro = h.vertices.filter(([x, z]) => en(P, h.x + (x - h.x) * 0.85, h.z + (z - h.z) * 0.85)).length;
    return adentro < h.vertices.length * 0.7 || en(O, h.x, h.z) || h.vertices.some(([x, z]) => en(O, h.x + (x - h.x) * 0.5, h.z + (z - h.z) * 0.5));
  });
}
