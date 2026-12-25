// Detalles de OpenStreetMap que el mapa base no trae (semáforos, PARE, CEDA EL PASO, sendas
// peatonales, calles de hormigón o adoquín, carriles, lomos de burro, pasos a nivel, columnas de
// luz y árboles), precalculados por survey/osm-detalles.py en un
// JSON por tesela z11 (public/osm/). Datos © OpenStreetMap contributors, ODbL.
import { remember } from "./lru.js";
const files = new Map();

function load(i11, j11) {
  const key = i11 + "-" + j11;
  // Con tope (lru.js): las teselas z11 de los últimos lugares, no las de todos los viajes.
  return remember(
    files,
    key,
    () =>
      fetch("/osm/" + key + ".json", { signal: AbortSignal.timeout(15000) })
        .then((r) => (r.ok ? r.json() : null))
        // Sin archivo (zona sin nada etiquetado) o sin red: sin detalles.
        .catch(() => null),
    8,
  );
}

/** Los semáforos de la tesela z14 (i, j) y de margin teselas alrededor (sin pasar de la z11): para saber dónde está el centro (costados.js). */
export async function semaforosCerca(i, j, at, margin = 0.25) {
  const s = (await load(i >> 3, j >> 3))?.s || [],
    k = 8 / 65536,
    out = [];
  for (let n = 0; n < s.length; n += 2) {
    const fi = (i >> 3) * 8 + s[n] * k,
      fj = (j >> 3) * 8 + s[n + 1] * k;
    if (fi >= i - margin && fi <= i + 1 + margin && fj >= j - margin && fj <= j + 1 + margin) out.push(at(fi, fj));
  }
  return out;
}

export const PAVING = { concrete: 1, sett: 2, asphalt: 3 };

/**
 * Detalles de la tesela z14 (i, j). at(fi, fj) pasa coordenadas z14 fraccionarias al mundo.
 * Devuelve { signals, stops, yields, crossings, bumps, rail, railBarrier, lamps, trees:
 * [[x, z], ...], ways: [{ paving, points }], lanes: [{ lanes, points }], rows: [{ points }],
 * footbridges: [{ points }] } con
 * los puntos que caen en la tesela (más un margen) y las líneas que la tocan.
 */
export async function osmDetails(i, j, at, margin = 0.05) {
  const data = await load(i >> 3, j >> 3);
  const out = {
    signals: [],
    stops: [],
    yields: [],
    crossings: [],
    bumps: [],
    badenes: [],
    bandas: [],
    malas: [],
    rail: [],
    railBarrier: [],
    lamps: [],
    trees: [],
    ways: [],
    estimadas: [],
    lanes: [],
    rows: [],
    footbridges: [],
    bajos: [],
    corridos: [],
    veredas: [],
  };
  if (!data) return out;
  const i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / 65536;
  const inside = (fi, fj) =>
    fi >= i - margin && fi <= i + 1 + margin && fj >= j - margin && fj <= j + 1 + margin;
  for (const [key, name] of [
    ["s", "signals"],
    ["p", "stops"],
    ["g", "yields"],
    ["c", "crossings"],
    ["b", "bumps"],
    ["bd", "badenes"],
    ["br", "bandas"],
    ["x", "rail"],
    ["xb", "railBarrier"],
    ["l", "lamps"],
    ["t", "trees"],
  ]) {
    const list = data[key] || [];
    for (let n = 0; n < list.length; n += 2) {
      const fi = i0 + list[n] * k,
        fj = j0 + list[n + 1] * k;
      if (inside(fi, fj)) out[name].push(at(fi, fj));
    }
  }
  const line = (xz) => {
    let touches = false;
    const points = [];
    for (let n = 0; n < xz.length; n += 2) {
      const fi = i0 + xz[n] * k,
        fj = j0 + xz[n + 1] * k;
      touches ||= inside(fi, fj);
      points.push(at(fi, fj));
    }
    return touches ? points : null;
  };
  for (const [paving, ...xz] of data.w || []) {
    const points = line(xz);
    if (points) out.ways.push({ paving, points });
  }
  // Sin piso cargado, de hormigón según sus vecinas (survey/osm-piso.py).
  for (const xz of data.we || []) {
    const points = line(xz);
    if (points) out.estimadas.push({ paving: PAVING.concrete, points });
  }
  for (const [lanes, ...xz] of data.n || []) {
    const points = line(xz);
    if (points) out.lanes.push({ lanes, points });
  }
  // Calles en mal estado (smoothness): nivel 1 a 3.
  for (const [nivel, ...xz] of data.bm || []) {
    const points = line(xz);
    if (points) out.malas.push({ nivel, points });
  }
  for (const xz of data.tr || []) {
    const points = line(xz);
    if (points) out.rows.push({ points });
  }
  for (const xz of data.fb || []) {
    const points = line(xz);
    if (points) out.footbridges.push({ points });
  }
  // Carriles corregidos a lo largo de la calle y veredas etiquetadas (survey/osm-calles.py).
  for (const [lanes, ...xz] of data.nc || []) {
    const points = line(xz);
    if (points) out.corridos.push({ lanes, points });
  }
  for (const [lados, ...xz] of data.sw || []) {
    const points = line(xz);
    if (points) out.veredas.push({ lados, points });
  }
  // Pasos bajo nivel (bajonivel.js).
  for (const [hondo, ...d] of data.bn || []) {
    if (!hondo) {
      const points = line(d);
      if (points) out.bajos.push({ hondo, points });
      continue;
    }
    const [ancho, a, b, ...v] = d,
      points = line(v.filter((_, n) => n % 3 < 2));
    if (!points) continue;
    const h = v.filter((_, n) => n % 3 === 2).map((y) => y / 100),
      ini = Math.max(0, h.findIndex((y) => y > 0) - 1),
      fin = Math.min(h.length - 1, h.findLastIndex((y) => y > 0) + 1);
    out.bajos.push({ hondo, ancho: ancho / 10, bocas: [a, b], points, h, cortes: [ini, a, b, fin].map((n) => [n, points[n]]) });
  }
  return out;
}

/**
 * Marca en cada tramo del juego la superficie de OSM (r.paving = 1 hormigón, 2 adoquín) si una
 * calle etiquetada corre encima: su punto medio y sus dos extremos a menos de `near` metros.
 */
export function applyPaving(roads, ways, near = 4) {
  return matchLines(roads, ways, (r, w) => (r.paving = w.paving), near, (r) => !r.dirt && !r.paving);
}

/** Cantidad de carriles de OSM (r.lanes) en los tramos que tienen una calle con "lanes" encima. */
export function applyLanes(roads, lanes, near = 4) {
  return matchLines(roads, lanes, (r, w) => (r.lanes = w.lanes), near);
}

/**
 * Para cada tramo, la primera línea de `ways` que corre encima (punto medio y extremos a menos de
 * `near` m, y paralela): llama a set(tramo, línea). Devuelve cuántos tramos marcó.
 * OSM corta las calles en las esquinas donde el mapa base sigue con un solo tramo: si ninguna línea lo cubre entero, vale la
 * del punto medio con las puntas sobre otras líneas paralelas. Sin esto el tramo quedaba sin dato y la copia de la tesela
 * de al lado, cortada en el borde, sí lo tenía: en Luján la avenida medía 10 m de un lado de la costura y 14,2 del
 * otro, y la pared y los postes que respetaban los 10 quedaban adentro de la calzada.
 */
export function matchLines(roads, ways, set, near = 4, accept = () => true) {
  if (!ways.length) return 0;
  const dist = (x, z, a, b, c, d) => {
    const dx = c - a,
      dz = d - b,
      L2 = dx * dx + dz * dz || 1,
      t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / L2));
    return Math.hypot(x - a - t * dx, z - b - t * dz);
  };
  const lines = ways.map((way) => {
    const { points } = way;
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1]);
    return {
      way,
      points,
      box: [Math.min(...xs) - near, Math.max(...xs) + near, Math.min(...zs) - near, Math.max(...zs) + near],
    };
  });
  // Distancia a la calle y dirección del tramo más cercano.
  let dir = [1, 0];
  const from = (x, z, { points }) => {
    let best = Infinity;
    for (let n = 1; n < points.length; n++) {
      const d = dist(x, z, ...points[n - 1], ...points[n]);
      if (d < best) {
        best = d;
        dir = [points[n][0] - points[n - 1][0], points[n][1] - points[n - 1][1]];
      }
    }
    return best;
  };
  let marked = 0;
  for (const r of roads) {
    if (!accept(r)) continue;
    const mx = (r[0] + r[2]) / 2,
      mz = (r[1] + r[3]) / 2,
      L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    // La línea pasa por (x, z) y paralela al tramo (una transversal corta pegada a la esquina no cuenta).
    const along = (x, z, l) => {
      const [x0, x1, z0, z1] = l.box;
      if (x < x0 || x > x1 || z < z0 || z > z1 || from(x, z, l) >= near) return false;
      return Math.abs((r[2] - r[0]) * dir[0] + (r[3] - r[1]) * dir[1]) / (L * Math.hypot(...dir) || 1) > 0.9;
    };
    let whole = null,
      middle = null;
    for (const l of lines) {
      if (!along(mx, mz, l)) continue;
      if (from(r[0], r[1], l) < near && from(r[2], r[3], l) < near) {
        whole = l;
        break;
      }
      middle ||= l;
    }
    if (!whole && middle && [0, 2].every((k) => lines.some((l) => along(r[k], r[k + 1], l)))) whole = middle;
    if (!whole) continue;
    // Tercer dato: +1 si la línea va en el sentido del tramo, -1 al revés.
    from(mx, mz, whole);
    set(r, whole.way, Math.sign((r[2] - r[0]) * dir[0] + (r[3] - r[1]) * dir[1]));
    marked++;
  }
  return marked;
}
