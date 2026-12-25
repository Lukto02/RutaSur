// La costura entre el suelo de las teselas y la malla lejana de horizon.js, sin three.js ni navegador (cosido.test.js).
//
// La malla lejana sale de un relieve de ~230 m por píxel cada 120 m; el suelo cercano, de uno de ~16 m con las calles niveladas. En una
// ladera fuerte difieren en decenas de metros: donde la lejana quedaba más alta se veía cielo por debajo del cerro (RP 65, 24/12).
// Dos arreglos juntos: la lejana toma la altura del suelo cercano en el borde y vuelve a la suya de a poco, y una pared cuelga del
// borde y cierra lo que quede.
const suave = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));

export const ANCHO = 700, // metros en los que la malla lejana vuelve a su propia altura
  FALDA = 4; // cuánto pasa la pared por debajo del más bajo de los dos (el faldón de la tesela mide 2 m)

/** Altura de una grilla de (M + 1)² sobre el triángulo que se dibuja (los mismos dos de horizon.js). a, b: en celdas. */
export function enGrilla(y, M, a, b) {
  const i = Math.min(M - 1, Math.max(0, Math.floor(a))),
    j = Math.min(M - 1, Math.max(0, Math.floor(b))),
    f = a - i,
    g = b - j,
    p = j * (M + 1) + i,
    h00 = y[p], h10 = y[p + 1], h01 = y[p + M + 1], h11 = y[p + M + 2];
  return f + g <= 1 ? h00 + (h10 - h00) * f + (h01 - h00) * g : h11 + (h01 - h11) * (1 - f) + (h10 - h11) * (1 - g);
}

/**
 * base: alturas propias de la malla lejana, (M + 1)²; (x0, z0): su esquina; paso: metros entre puntos. cajas: las teselas con el suelo
 * dibujado, { x0, z0, x1, z1, alto(x, z) }. Devuelve { y: las alturas cosidas, pared: [{ x, z, arriba, abajo }...] por tramos de dos
 * puntos seguidos (un cuadro cada par), en el borde de afuera de las cajas }.
 */
export function cose({ base, M, x0, z0, paso, cajas }) {
  const y = Float32Array.from(base),
    pared = [];
  if (!cajas.length) return { y, pared };
  const lim = cajas.reduce((l, c) => [Math.min(l[0], c.x0), Math.min(l[1], c.z0), Math.max(l[2], c.x1), Math.max(l[3], c.z1)], [Infinity, Infinity, -Infinity, -Infinity]),
    celda = (v, o) => Math.min(M, Math.max(0, Math.round((v - o) / paso))),
    a0 = celda(lim[0] - ANCHO, x0), a1 = celda(lim[2] + ANCHO, x0), b0 = celda(lim[1] - ANCHO, z0), b1 = celda(lim[3] + ANCHO, z0);
  for (let b = b0; b <= b1; b++)
    for (let a = a0; a <= a1; a++) {
      const p = b * (M + 1) + a,
        x = x0 + a * paso,
        z = z0 + b * paso;
      let suma = 0, pesos = 0, cerca = ANCHO;
      for (const c of cajas) {
        const u = Math.min(c.x1, Math.max(c.x0, x)),
          v = Math.min(c.z1, Math.max(c.z0, z)),
          d = Math.hypot(x - u, z - v);
        if (d >= ANCHO) continue;
        const h = c.alto(u, v);
        if (!Number.isFinite(h)) continue;
        // La diferencia en el borde más cercano, repartida entre las teselas de alrededor.
        const w = 1 / (1 + d) ** 2;
        suma += w * (h - enGrilla(base, M, (u - x0) / paso, (v - z0) / paso));
        pesos += w;
        cerca = Math.min(cerca, d);
        if (!d) break;
      }
      if (pesos) y[p] = base[p] + (suma / pesos) * (1 - suave(cerca / ANCHO));
    }
  // La pared: por cada lado de una caja que no da a otra.
  const EPS = 0.05,
    tapa = (x, z, yo) => cajas.some((c) => c !== yo && x > c.x0 - 0.02 && x < c.x1 + 0.02 && z > c.z0 - 0.02 && z < c.z1 + 0.02);
  for (const c of cajas)
    for (const [xa, za, xb, zb, nx, nz] of [
      [c.x0, c.z0, c.x1, c.z0, 0, -1],
      [c.x1, c.z0, c.x1, c.z1, 1, 0],
      [c.x1, c.z1, c.x0, c.z1, 0, 1],
      [c.x0, c.z1, c.x0, c.z0, -1, 0],
    ]) {
      if (tapa((xa + xb) / 2 + nx, (za + zb) / 2 + nz, c)) continue;
      const L = Math.hypot(xb - xa, zb - za),
        n = Math.max(1, Math.ceil(L / (paso / 5)));
      let antes = null;
      for (let k = 0; k <= n; k++) {
        const x = xa + ((xb - xa) * k) / n,
          z = za + ((zb - za) * k) / n,
          lejos = enGrilla(y, M, (x - x0) / paso, (z - z0) / paso),
          h = c.alto(Math.min(c.x1 - EPS, Math.max(c.x0 + EPS, x)), Math.min(c.z1 - EPS, Math.max(c.z0 + EPS, z))),
          junto = Number.isFinite(h) ? h : lejos,
          q = { x: x + nx * EPS, z: z + nz * EPS, arriba: Math.max(lejos, junto - 0.3), abajo: Math.min(lejos, junto) - FALDA };
        if (antes) pared.push(antes, q);
        antes = q;
      }
    }
  return { y, pared };
}
