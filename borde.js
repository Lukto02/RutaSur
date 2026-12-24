// El borde de un pueblo: cuánto de ciudad tiene un punto, de 0 (campo) a 1 (barrio cerrado de casas), por las casas que
// hay a 130 m. La vereda y la arboleda aparecían enteras en el primer tramo con cinco casas cerca: se pasaba de la
// banquina a la calle de ciudad en una línea. Con esto van de a lotes, cada vez más seguidos (barrio.js y world.js).
const R = 130,
  // Casas a 130 m (5,3 ha): con 5 recién empieza; 32 son 6 por hectárea, un barrio con lotes vacíos.
  FEW = 5,
  FULL = 32;

/**
 * limits: [x0, z0, x1, z1] de la tesela. Las casas de la de al lado no se conocen: cerca del borde se compara con la parte
 * del círculo que cae adentro (si no, en el medio de una ciudad faltaban veredas en cada costura).
 */
export function urbanidad(houses, limits = null) {
  const inside = (c, lo, hi) => Math.max(0.5, (Math.min(c + R, hi) - Math.max(c - R, lo)) / (2 * R));
  const cells = new Map();
  for (const h of houses) {
    const k = Math.floor(h.x / R) + "," + Math.floor(h.z / R);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(h);
  }
  return (x, z) => {
    const part = limits ? inside(x, limits[0], limits[2]) * inside(z, limits[1], limits[3]) : 1;
    let n = 0;
    const a = Math.floor(x / R),
      b = Math.floor(z / R);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (const h of cells.get(a + u + "," + (b + v)) || [])
          if ((h.x - x) ** 2 + (h.z - z) ** 2 < R * R && ++n >= FULL * part) return 1;
    return Math.max(0, (n / part - FEW) / (FULL - FEW));
  };
}

/**
 * Cómo es el frente de este lote (de unos 11 m): 0 banquina de pasto, 1 cordón con pasto atrás (la cuadra que ya tiene
 * cordón cuneta y todavía no vereda), 2 vereda. u: urbanidad ahí. Siempre lo mismo en el mismo lugar.
 */
export function frente(u, x, z) {
  if (u >= 1) return 2;
  let s = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453;
  s -= Math.floor(s);
  return s < u * 1.15 ? 2 : s < u * 2.2 ? 1 : 0;
}
