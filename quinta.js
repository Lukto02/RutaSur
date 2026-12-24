// Calles de quinta y de barrio parque del conurbano (mapa, tanda 8). Lotes de 1.000 a 2.500 m² (Escobar,
// Maschwitz, Pilar, Moreno, Ituzaingó), casi siempre con calle de tierra. En la foto de Horacio Quiroga en
// Escobar (Panoramax, t5/tierra-escobar) la calle va encerrada entre cercos vivos de ligustro de 2 a 3 m
// sobre la línea municipal, con pilares de ladrillo y portón, y árboles grandes que la cierran desde las
// banquinas; el juego la mostraba como un parque abierto con casas chicas lejos.
//
// Se decide por la densidad de casas, no por coordenadas: casas (de 40 m² o más) por hectárea a 20 m de
// la calle, de cada lado. Un barrio de lotes de 10 m da 20 a 40; una quinta, 3 a 12. Con nada de casas es
// campo y con galpones grandes, un parque industrial: ninguna de las dos es quinta.
// world.js marca r.quinta = [izquierda, derecha] (markQuintas) antes de plantar los árboles de vereda;
// barrio.js dibuja los frentes (lote por lote, quintaLots) y world.js deja libre la entrada de cada uno.

export const QUINTA = {
  max: 14, // casas por hectárea: hasta acá es quinta o barrio parque
  min: 1.5, // menos es campo
  R: 60, // radio de la cuenta (m)
  back: 20, // a cuántos metros del borde de la calzada se cuenta
  big: 800, // m²: una construcción así cerca (galpón, fábrica, escuela grande) no es de quinta
  line: 3.8, // de la línea municipal al borde de la calzada (m): banquina con zanja
  // Parte del suelo edificada, como mucho: 14 casas de 150 m² por hectárea son 0,21. En el centro de un pueblo (Luján,
  // 25 de Mayo) la mancha del satélite junta la cuadra en pocas "casas" y la densidad daba de quinta.
  built: 0.25,
  gate: 3.4, // ancho del portón (m)
};

// Casas en una grilla de 32 m: [x, z, área] seguidos.
export function houseGrid(houses) {
  const grid = new Map();
  for (const h of houses || []) {
    if (h.villa || !Number.isFinite(h.x)) continue;
    const k = Math.floor(h.x / 32) + "," + Math.floor(h.z / 32);
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push(h.x, h.z, h.area ?? 100);
  }
  return grid;
}

// Casas por hectárea a menos de R de (X, Z) y si hay alguna construcción grande.
export function houseDensity(grid, X, Z, R = QUINTA.R) {
  let n = 0,
    m2 = 0,
    big = false;
  for (let i = Math.floor((X - R) / 32); i <= Math.floor((X + R) / 32); i++)
    for (let j = Math.floor((Z - R) / 32); j <= Math.floor((Z + R) / 32); j++) {
      const list = grid.get(i + "," + j);
      if (!list) continue;
      for (let k = 0; k < list.length; k += 3) {
        if (Math.hypot(list[k] - X, list[k + 1] - Z) >= R) continue;
        m2 += list[k + 2];
        if (list[k + 2] >= QUINTA.big) big = true;
        else if (list[k + 2] >= 40) n++;
      }
    }
  return { density: n / ((Math.PI * R * R) / 1e4), built: m2 / (Math.PI * R * R), big };
}

// Marca r.quinta (por lado) y r.density (casas por hectárea; -1 con galpones, para survey/quintas.mjs).
export function markQuintas(roads, houses) {
  const grid = houseGrid(houses);
  if (!grid.size) return 0;
  let marked = 0;
  for (const r of roads) {
    r.quinta = null;
    const [x, z, u, v, w, kind] = r;
    if (!["minor", "tertiary", "secondary"].includes(kind) || r.private || r.ramp || r.bridge || r.island) continue;
    if (kind === "secondary" && !r.dirt) continue;
    const L = Math.hypot(u - x, v - z);
    if (L < 20) continue;
    const dx = (u - x) / L,
      dz = (v - z) / L,
      o = w / 2 + QUINTA.back,
      k = Math.max(1, Math.round(L / 30));
    const full = [];
    r.density = [-1, 1].map((s) => {
      let sum = 0,
        built = 0,
        big = false;
      for (let i = 0; i < k; i++) {
        const t = ((i + 0.5) * L) / k,
          q = houseDensity(grid, x + t * dx - s * o * dz, z + t * dz + s * o * dx);
        sum += q.density;
        built += q.built;
        big ||= q.big;
      }
      full.push(built / k > QUINTA.built);
      return big ? -1 : Math.round((10 * sum) / k) / 10;
    });
    // Con el centro enfrente tampoco: en Luján el otro lado era una plaza (9 casas/ha, 0,20 edificado contra 0,27).
    r.quinta = r.density.map((d) => !full[0] && !full[1] && d >= QUINTA.min && d <= QUINTA.max);
    if (r.quinta[0] || r.quinta[1]) marked++;
    else r.quinta = null;
  }
  return marked;
}

// De la línea municipal al eje de la calle, del lado s (-1 o 1): medio ancho dibujado más la banquina.
export function lineOffset(r) {
  return Math.max(r[4], r.ancho || 0) / 2 - r[4] / 2 + QUINTA.line;
}

// Lotes de un lado de la calle, de 18 a 30 m de frente, a lo largo de toda la calle (iguales en todas las
// celdas de barrio.js que la cortan): [a, d] desde el comienzo, el portón [g0, g1] y cómo es el frente.
// kind: "ligustro" (cerco vivo con portón entre pilares), "alambrado" (alambrado con ligustro detrás) o
// "reja" (murete y rejas entre pilares de ladrillo). Se guardan en r.lots.
export function quintaLots(r, s) {
  const side = s < 0 ? 0 : 1;
  r.lots ??= [];
  if (r.lots[side]) return r.lots[side];
  const [x, z, u, v] = r,
    L = Math.hypot(u - x, v - z);
  const seed = (Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663) ^ (s > 0 ? 83492791 : 0)) >>> 0;
  const rnd = (t, k) => {
    let h = (seed ^ Math.imul(Math.round(t * 10) + 1, 2654435761) ^ Math.imul(k + 1, 40503)) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 3266489917) >>> 0;
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const lots = [];
  for (let a = 1.5; a < L - 7.5; ) {
    let d = Math.min(L - 1.5, a + 18 + Math.floor(rnd(a, 1) * 13));
    if (L - 1.5 - d < 8) d = L - 1.5;
    const pick = rnd(a, 2),
      kind = pick < 0.62 ? "ligustro" : pick < 0.85 ? "alambrado" : "reja";
    let g0 = null;
    if (d - a >= QUINTA.gate + 4)
      g0 = rnd(a, 3) < 0.5 ? a + 1.2 + rnd(a, 4) * 2.5 : d - 1.2 - QUINTA.gate - rnd(a, 4) * 2.5;
    lots.push({
      a,
      d,
      g0,
      g1: g0 == null ? null : g0 + QUINTA.gate,
      kind,
      wood: rnd(a, 5) < 0.55, // portón de madera; si no, de reja
      H: 1.8 + rnd(a, 6) * 1.2, // alto del cerco vivo
      lamps: rnd(a, 7) < 0.55, // faroles sobre los pilares
      post: 2.1 + rnd(a, 8) * 0.4, // alto de los pilares
      seed: Math.floor(rnd(a, 9) * 1e6),
    });
    a = d;
  }
  return (r.lots[side] = lots);
}

// Si t (m desde el comienzo) cae a menos de pad de un portón de ese lado.
export function nearGate(r, s, t, pad) {
  return quintaLots(r, s).some((l) => l.g0 != null && t > l.g0 - pad && t < l.g1 + pad);
}
