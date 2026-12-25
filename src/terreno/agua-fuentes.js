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
  TAPA = 0xc9c4b7,
  PASO = 1.5, // m entre dos apoyos del murete
  CAIDA = 1, // m de desnivel que aguanta una sola pileta
  SALTO = 0.7; // m entre dos terrazas
/** Un anillo entre dos rectas: lo que queda con u·x + v·z entre a y b. */
function franja(r, u, v, a, b) {
  const corta = (q, f) =>
    q.flatMap((p, k) => {
      const w = q[(k + 1) % q.length],
        s = f(p),
        t = f(w);
      return [...(s >= 0 ? [p] : []), ...(s >= 0 !== t >= 0 ? [[p[0] + ((w[0] - p[0]) * s) / (s - t), p[1] + ((w[1] - p[1]) * s) / (s - t)]] : [])];
    });
  return corta(corta(r, ([x, z]) => u * x + v * z - a), ([x, z]) => b - u * x - v * z);
}
/**
 * Los anillos de una fuente, partidos en terrazas si está en una barranca: a un solo nivel, las del Pasaje Juramento (Rosario) eran un paredón
 * de cuatro metros. Se corta a lo ancho de la bajada; la que tiene una isla queda entera.
 */
export function terrazas(rings, suelo) {
  const r = rings[0],
    n = r.length,
    h = r.map((p) => suelo(...p)),
    cae = Math.max(...h) - Math.min(...h);
  if (rings.length > 1 || cae < CAIDA) return [rings];
  // Para dónde baja: el plano que mejor pasa por el contorno.
  const m = (f) => r.reduce((s, p, k) => s + f(p, k), 0) / n,
    X = m((p) => p[0]), Z = m((p) => p[1]), H = m((_, k) => h[k]),
    xx = m((p) => (p[0] - X) ** 2), zz = m((p) => (p[1] - Z) ** 2), xz = m((p) => (p[0] - X) * (p[1] - Z)),
    xh = m((p, k) => (p[0] - X) * (h[k] - H)), zh = m((p, k) => (p[1] - Z) * (h[k] - H)),
    D = xx * zz - xz * xz || 1,
    [a, b] = [(xh * zz - zh * xz) / D, (zh * xx - xh * xz) / D],
    L = Math.hypot(a, b);
  if (!(L > 1e-4)) return [rings];
  const [u, v] = [a / L, b / L],
    s = r.map(([x, z]) => u * x + v * z),
    [s0, s1] = [Math.min(...s), Math.max(...s)],
    N = Math.min(24, Math.ceil(cae / SALTO));
  return Array.from({ length: N }, (_, k) => [franja(r, u, v, s0 + ((s1 - s0) * k) / N, s0 + ((s1 - s0) * (k + 1)) / N)]).filter(([q]) => q.length > 2 && formaDe(q).area > 0.5);
}
/** Sin puntos repetidos: un lado sin largo da una dirección 0/0 y la malla sale con NaN. */
const limpiar = (rings) => rings.map((r) => r.filter((p, k) => Math.hypot(p[0] - r[(k + 1) % r.length][0], p[1] - r[(k + 1) % r.length][1]) > 0.05)).filter((r) => r.length > 2);
/**
 * Arma una fuente: el borde de hormigón en `quad` y el agua en `agua(posiciones [[x, y, z], ...], índices)`. suelo(x, z): la altura dibujada; triangula: earcut;
 * tope(ax, az, bx, bz, r, y): contra qué choca el auto. Devuelve la altura del agua.
 */
export function armarFuente(rings, { quad, agua, suelo, triangula, tope }) {
  const limpios = limpiar(rings);
  if (!limpios.length) return null;
  // El corte en terrazas deja dos puntos en el mismo lugar donde pasa por una esquina: se limpia otra vez.
  const partes = terrazas(limpios, suelo).map(limpiar).filter((q) => q.length);
  if (!partes.length) return null;
  if (partes.length > 1) return partes.map((q) => pileta(q, { quad, agua, suelo, triangula, tope })).at(-1);
  return pileta(partes[0], { quad, agua, suelo, triangula, tope });
}
function pileta(limpios, { quad, agua, suelo, triangula, tope }) {
  // El suelo a lo largo de cada lado, no sólo en las esquinas: entre dos vértices la plaza sube o baja, y el murete quedaba en el aire.
  const partir = ([a, b], [c, d]) => {
      const m = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / PASO));
      return Array.from({ length: m + 1 }, (_, i) => [a + ((c - a) * i) / m, b + ((d - b) * i) / m]);
    },
    alturas = limpios[0].flatMap((p, k) => partir(p, limpios[0][(k + 1) % limpios[0].length]).map((q) => suelo(...q))),
    y = Math.max(...alturas) + ALTO, // a nivel: en una plaza en pendiente el murete es más alto del lado de abajo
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
        L = Math.hypot(r[m][0] - p[0], r[m][1] - p[1]) || 1,
        [nx, nz] = [(r[m][1] - p[1]) / L, (p[0] - r[m][0]) / L],
        // Lo más bajo a los dos lados de la cara: la malla del suelo tiene triángulos de metros.
        pie = partir(p, r[m]).map(([x, z]) => [x, Math.min(y - ALTO, suelo(x, z), suelo(x + nx * 0.4, z + nz * 0.4), suelo(x - nx * 0.4, z - nz * 0.4)) - 0.3, z]);
      for (let i = 1; i < pie.length; i++) {
        const [a, b] = [pie[i - 1], pie[i]];
        quad(a, b, [b[0], y, b[2]], [a[0], y, a[2]], BORDE);
      }
      quad(en(k, 0, y), en(m, 0, y), en(m, grueso, y), en(k, grueso, y), TAPA);
      quad(en(k, grueso, y), en(m, grueso, y), en(m, grueso, y - ALTO), en(k, grueso, y - ALTO), BORDE);
      if (!n) tope?.(...p, ...r[m], grueso, y);
    });
    // La isla es el pedestal: va tapada, un escalón más arriba que el borde.
    if (n) {
      const P = r.map(([x, z]) => [x, y + 0.35, z]),
        tri = triangula(r.flat());
      for (let k = 0; k < tri.length; k += 3) quad(P[tri[k]], P[tri[k + 1]], P[tri[k + 2]], P[tri[k + 2]], TAPA);
      P.forEach((p, k) => quad([p[0], y, p[2]], [P[(k + 1) % P.length][0], y, P[(k + 1) % P.length][2]], P[(k + 1) % P.length], p, BORDE));
    }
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
