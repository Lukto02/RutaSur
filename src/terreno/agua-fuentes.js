// Las fuentes y los espejos de agua de una plaza. El mapa base los trae como un lago cualquiera (pierde el `water=fountain` de OSM), y el juego les
// cavaba la orilla: una lámina de agua sobre barro al lado de la vereda (Neuquén) y juncos en una plaza seca (Córdoba). Lo que las separa de una
// laguna es la forma: o son redondas o llenan su caja; las lagunas, aun las de un barrio cerrado, no.

/** Metros cuadrados, redondez (1, un círculo) y cuánto llena la caja más chica que lo encierra (1, un rectángulo). */
export function formaDe(r) {
  let a = 0,
    p = 0,
    caja = Infinity;
  for (let k = 0; k < r.length; k++) {
    const [x, z] = r[k],
      [u, v] = r[(k + 1) % r.length];
    a += x * v - u * z;
    p += Math.hypot(u - x, v - z);
  }
  a = Math.abs(a / 2);
  for (let g = 0; g < 90; g += 3) {
    const c = Math.cos((g * Math.PI) / 180),
      s = Math.sin((g * Math.PI) / 180);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of r) {
      const u = x * c + z * s,
        v = z * c - x * s;
      (x0 = Math.min(x0, u)), (x1 = Math.max(x1, u)), (z0 = Math.min(z0, v)), (z1 = Math.max(z1, v));
    }
    caja = Math.min(caja, (x1 - x0) * (z1 - z0));
  }
  return { area: a, redondez: p ? (4 * Math.PI * a) / (p * p) : 0, llena: caja ? a / caja : 0 };
}
const alTramo = (x, z, a, b, c, d) => {
  const u = c - a,
    v = d - b,
    t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(a + u * t - x, b + v * t - z);
};
/**
 * ¿Este espejo del mapa es una fuente? rings: sus anillos; cls: su clase; caja: { X, Z, S }, la tesela (lo que toca el borde se ve cortado y la vecina
 * decidiría otra cosa); calle(x, z), casa(x, z): metros a la calle asfaltada y al edificio más cercanos.
 */
export function esFuente(rings, cls, { caja, calle, casa }) {
  if (/ocean|river|canal|stream|dock/.test(cls || "")) return false;
  const r = rings[0];
  if (r.some(([x, z]) => x < caja.X + 1 || z < caja.Z + 1 || x > caja.X + caja.S - 1 || z > caja.Z + caja.S - 1)) return false;
  if (rings.slice(1).some((q) => !adentro(r, ...q[0]))) return false; // varios espejos en una sola figura
  const f = formaDe(r);
  if (f.area > 1300 || f.area < 2) return false;
  const c = calle(...r[0]);
  // De forma rara, sólo si es chica y está pegada a la calle: la del centro de Córdoba.
  if (f.redondez >= 0.9 || f.llena >= 0.9 || f.area < 60) return c < 110 || casa(...r[0]) < 60;
  return f.area < 300 && c < 40;
}
/** Metros al segmento más cercano de una lista [[ax, az, bx, bz], ...]. */
export const cercania = (tramos) => (x, z) => {
  let m = Infinity;
  for (const [a, b, c, d] of tramos) m = Math.min(m, alTramo(x, z, a, b, c, d));
  return m;
};
export const adentro = (r, x, z) => {
  let si = false;
  for (let k = 0, j = r.length - 1; k < r.length; j = k++) if (r[k][1] > z !== r[j][1] > z && x < ((r[j][0] - r[k][0]) * (z - r[k][1])) / (r[j][1] - r[k][1]) + r[k][0]) si = !si;
  return si;
};

const ALTO = 0.45, // m del borde; el de la de Neuquén mide medio metro (OSM)
  BORDE = 0xb9b3a6,
  TAPA = 0xc9c4b7;
/**
 * Arma una fuente: el borde de hormigón en `quad` y el agua en `agua(posiciones [[x, y, z], ...], índices)`. suelo(x, z): la altura dibujada; triangula: earcut;
 * tope(ax, az, bx, bz, r, y): contra qué choca el auto. Devuelve la altura del agua.
 */
export function armarFuente(rings, { quad, agua, suelo, triangula, tope }) {
  const limpios = rings.map((r) => r.filter((p, k) => Math.hypot(p[0] - r[(k + 1) % r.length][0], p[1] - r[(k + 1) % r.length][1]) > 0.05)).filter((r) => r.length > 2);
  if (!limpios.length) return null;
  const alturas = limpios[0].map((p) => suelo(...p)),
    y = Math.max(...alturas) + ALTO, // a nivel: en una plaza en pendiente el borde de abajo es más alto
    grueso = Math.min(0.35, 0.08 * Math.sqrt(formaDe(limpios[0]).area));
  limpios.forEach((r, n) => {
    let s = 0;
    r.forEach(([x, z], k) => (s += x * r[(k + 1) % r.length][1] - r[(k + 1) % r.length][0] * z));
    // Hacia el agua: adentro del contorno, y afuera de la isla del medio.
    const lado = (s > 0 ? 1 : -1) * (n ? -1 : 1),
      dir = r.map(([x, z], k) => {
        const [a, b] = r[(k + r.length - 1) % r.length],
          [c, d] = r[(k + 1) % r.length],
          L = Math.hypot(x - a, z - b),
          M = Math.hypot(c - x, d - z),
          u = -((z - b) / L + (d - z) / M),
          v = (x - a) / L + (c - x) / M,
          m = Math.max(0.7, Math.hypot(u, v) / 2);
        const q = Math.hypot(u, v) || 1;
        return [((u / q) * lado) / m, ((v / q) * lado) / m];
      }),
      en = (k, o, h) => [r[k][0] + dir[k][0] * o, h, r[k][1] + dir[k][1] * o];
    r.forEach((p, k) => {
      const m = (k + 1) % r.length,
        abajo = (e) => Math.min(suelo(...r[e]), y - ALTO) - 0.3;
      quad(en(k, 0, abajo(k)), en(m, 0, abajo(m)), en(m, 0, y), en(k, 0, y), BORDE);
      quad(en(k, 0, y), en(m, 0, y), en(m, grueso, y), en(k, grueso, y), TAPA);
      quad(en(k, grueso, y), en(m, grueso, y), en(m, grueso, y - ALTO), en(k, grueso, y - ALTO), BORDE);
      if (!n) tope?.(...p, ...r[m], grueso, y);
    });
  });
  const huecos = [],
    plano = [];
  limpios.forEach((r, n) => {
    if (n) huecos.push(plano.length / 2);
    for (const p of r) plano.push(...p);
  });
  const Y = y - 0.12,
    pos = [];
  for (let k = 0; k < plano.length; k += 2) pos.push([plano[k], Y, plano[k + 1]]);
  // Las caras, para arriba: al revés three le da vuelta la normal y el agua queda sin sol.
  const tri = triangula(plano, huecos);
  for (let k = 0; k < tri.length; k += 3) {
    const [a, b, c] = [pos[tri[k]], pos[tri[k + 1]], pos[tri[k + 2]]];
    if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [tri[k + 1], tri[k + 2]] = [tri[k + 2], tri[k + 1]];
  }
  agua(pos, tri);
  return Y;
}
