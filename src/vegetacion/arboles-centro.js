// Los árboles de vereda según qué parte de la ciudad es, mirando fotos de calle de los centros (README, "Centros de otras ciudades contra fotos"):
// - tilos y plátanos que cierran la calle como un túnel: el casco de La Plata. Las acequias de Cuyo ya lo hacían (world.js, arch);
// - la calle angosta de comercios casi no tiene: Jujuy y Humberto Primo en Córdoba, Entre Ríos en Rosario.
// Sin three, para las pruebas.

// Cuadrado girado: centro y medio lado en metros, con las calles a 45 grados del norte. Es la traza fundacional, de la 1 a la 31 y de la 32 a la 72.
const CASCOS = [{ lat: -34.9242, lon: -57.9576, medio: 2550 }];
/** ¿Las copas cierran la calle en (lat, lon)? */
export const tunel = (lat, lon) =>
  CASCOS.some((c) => {
    const n = (lat - c.lat) * 111200, e = (lon - c.lon) * 111320 * Math.cos((c.lat * Math.PI) / 180);
    return Math.max(Math.abs(n + e), Math.abs(n - e)) * Math.SQRT1_2 <= c.medio;
  });

const C = 48;
/**
 * comercio(x, z), de 0 a 1: cuánto de calle de comercios es ese punto, por los locales de alrededor (poiNear, suburb.js) y las casas de más de
 * un piso de las celdas vecinas. Con pocas casas no opina (0).
 */
export function comercio(casas) {
  const celdas = new Map();
  for (const h of casas) {
    const k = Math.floor(h.x / C) + "," + Math.floor(h.z / C);
    let c = celdas.get(k);
    if (!c) celdas.set(k, (c = [0, 0, 0]));
    c[0]++;
    c[1] += Math.min(1, ((h.poiNear || 0) + (h.pois || 0) * 2) / 5);
    c[2] += h.h >= 5.5 ? 1 : 0;
  }
  return (x, z) => {
    let n = 0, locales = 0, altas = 0;
    const a = Math.floor(x / C), b = Math.floor(z / C);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        const c = celdas.get(a + u + "," + (b + v));
        if (c) (n += c[0]), (locales += c[1]), (altas += c[2]);
      }
    if (n < 6) return 0;
    const suave = (t) => Math.max(0, Math.min(1, t));
    return suave((locales / n - 0.35) / 0.4) * suave((altas / n - 0.2) / 0.3);
  };
}
/** Por cuánto se multiplica la chance de un árbol de vereda: ancho de calzada, comercio de 0 a 1. Hasta 9 m, de 1 a 0,2; en 13 m, sin cambio. */
export const ralea = (ancho, c) => 1 - 0.8 * c * Math.max(0, Math.min(1, (13 - ancho) / 4));
