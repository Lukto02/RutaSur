const tau = 2 * Math.PI;
export function panoUV(photo, x, y, z) {
  const dx = x - photo.x,
    dz = z - photo.z;
  return [
    0.5 + Math.atan2(dx, -dz) / tau - photo.az / 360,
    0.5 + Math.atan2(y - photo.y, Math.hypot(dx, dz)) / Math.PI,
  ];
}
export function parsePhoto(f) {
  const p = f.properties,
    [lon, lat] = f.geometry.coordinates;
  const url = f.assets?.sd?.href;
  if (
    p?.license !== "CC-BY-SA-4.0" ||
    p["pers:interior_orientation"]?.field_of_view !== 360 ||
    !Number.isFinite(p["view:azimuth"]) ||
    !p["geovisio:producer"] ||
    !url?.startsWith("https://") ||
    !Number.isFinite(lon + lat) ||
    p["quality:horizontal_accuracy"] > 10
  )
    return;
  return {
    lat,
    lon,
    url,
    hd: f.assets.hd?.href?.startsWith("https://")
      ? f.assets.hd.href
      : undefined,
    az: p["view:azimuth"],
    id: f.id,
    author: p["geovisio:producer"],
    collection: f.collection,
  };
}
export function edges(house) {
  const v = house.vertices;
  return v
    .map(([a, b], k) => {
      const [c, d] = v[(k + 1) % v.length];
      return {
        a,
        b,
        c,
        d,
        x: (a + c) / 2,
        z: (b + d) / 2,
        len: Math.hypot(c - a, d - b),
        house,
      };
    })
    .filter((e) => e.len > 0.2);
}
export function score(e, p) {
  const { a, b, c, d, x, z, len, house } = e;
  const dx = p.x - x,
    dz = p.z - z,
    dist = Math.hypot(dx, dz);
  if (dist < 4 || dist > 32 || len < 2.8 || len > 41 || len > dist * 2.55)
    return Infinity;
  const across = (c - a) * dz - (d - b) * dx;
  if (across * ((c - a) * (house.z - z) - (d - b) * (house.x - x)) >= 0)
    return Infinity;
  const facing = Math.abs(across) / (len * dist);
  if (facing < 0.63) return Infinity;
  return dist + 28 * (1 - facing) + Math.max(0, 8 - dist) * 2;
}
export function blocked(wall, p, all, samples = [0.5, 0.14, 0.86]) {
  // Trace the middle and both ends to avoid seeing through an intervening building.
  for (const u of samples) {
    const dx = wall.a + (wall.c - wall.a) * u - p.x,
      dz = wall.b + (wall.d - wall.b) * u - p.z;
    for (const e of all) {
      if (
        e === wall ||
        Math.abs(e.x - p.x) > 34 + e.len / 2 ||
        Math.abs(e.z - p.z) > 34 + e.len / 2
      )
        continue;
      const vx = e.c - e.a,
        vz = e.d - e.b,
        det = dx * vz - dz * vx;
      if (Math.abs(det) < 0.0001) continue;
      const ax = e.a - p.x,
        az = e.b - p.z,
        t = (ax * vz - az * vx) / det,
        s = (ax * dz - az * dx) / det;
      if (t > 0.001 && t < 0.99 && s >= 0 && s <= 1) return true;
    }
  }
  return false;
}
// SegFormer Cityscapes IDs. Keep a contiguous vertical band of masonry, wall or fence.
export function facadeRange(labels, p, w, base, top) {
  const rows = 14,
    cols = 18;
  let best = 0,
    start = 0,
    range;
  for (let j = 0; j < rows; j++) {
    let good = 0,
      vehicles = 0,
      road = 0;
    for (let i = 0; i < cols; i++) {
      const t = (i + 0.5) / cols;
      const [u, v] = panoUV(
        p,
        w.a + (w.c - w.a) * t,
        base + ((top - base) * (j + 0.5)) / rows,
        w.b + (w.d - w.b) * t,
      );
      const Y = Math.floor((0.8 - v) * 80);
      const label = labels[Y * 160 + Math.floor(((u + 2) % 1) * 160)];
      if (label === 2 || label === 3 || label === 4) good++;
      if (label >= 11) vehicles++;
      if (label === 0 || label === 1) road++;
    }
    if (good < 11 || vehicles > 1 || road > 2) {
      start = j + 1;
      continue;
    }
    if (j - start + 1 > best) {
      best = j - start + 1;
      range = [start / rows, (j + 1) / rows];
    }
  }
  return best >= 8 ? range : null;
}

/**
 * ¿Sirve el pedazo de foto que va a cubrir una pared? uv(t, s) da el punto de la panorámica para t (0 a 1 a lo
 * largo) y s (0 a 1 hacia arriba), ya con la corrección del relieve. facadeRange tolera hasta un 39 % de la fila
 * fuera del edificio y mira antes de esa corrección: en el centro de Córdoba una pared salía con media foto de
 * cielo y en Rosario con la calle y un taxi pintados. Pide casi todo edificio, y casi nada de cielo, autos,
 * gente o calzada.
 */
export function patchClean(labels, uv) {
  let good = 0,
    sky = 0,
    moving = 0,
    road = 0,
    n = 0;
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 12; j++) {
      const [u, v] = uv((i + 0.5) / 20, (j + 0.5) / 12),
        row = Math.floor((0.8 - v) * 80);
      if (row < 0 || row >= 48) continue;
      const l = labels[row * 160 + Math.floor(((u + 2) % 1) * 160)];
      n++;
      if (l >= 2 && l <= 7) good++;
      else if (l === 10) sky++;
      else if (l >= 11) moving++;
      else if (l < 2) road++;
    }
  return n >= 120 && good >= 0.68 * n && sky <= 0.05 * n && moving <= 0.06 * n && road <= 0.08 * n;
}

/**
 * Cuánto aclarar (o apagar) la foto en una pared, según el brillo (0 a 255) de muestras del pedazo, o null si
 * está tan quemada o tan oscura que no se ve el frente: contraluz y sombra dura daban paredes negras y paredes
 * blancas lisas en Rosario.
 */
export function patchGain(lums) {
  if (lums.length < 20) return 1;
  const s = lums.slice().sort((a, b) => a - b),
    q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))];
  if (q(0.5) < 26 || q(0.85) < 48 || q(0.55) > 240) return null;
  return Math.min(2, Math.max(1, 92 / q(0.6)));
}

// Estimate the bottom edge from many wall-to-sidewalk transitions. A parked
// vehicle or tree does not supply evidence for moving a doorway.
export function alignBand(labels, p, w, range, fit) {
  const H = Math.min(16, w.house.h),
    base = w.house.base;
  const lo = H * range[0],
    hi = H * range[1],
    feet = [],
    eaves = [];
  const depth = fit?.depth || 0;
  for (let i = 0; i < 21; i++) {
    const t = 0.07 + (0.86 * i) / 20;
    const x = w.a + (w.c - w.a) * t + (fit?.nx || 0) * depth;
    const z = w.b + (w.d - w.b) * t + (fit?.nz || 0) * depth;
    const [u, v] = panoUV(p, x, base + (lo + hi) / 2, z);
    const col = Math.floor(((u + 2) % 1) * 160);
    const at = (k) => labels[k * 160 + col],
      wall = (k) => [2, 3, 4].includes(at(k));
    const row = Math.floor((0.8 - v) * 80);
    if (row < 0 || row >= 48 || !wall(row)) continue;
    let a = row,
      b = row;
    while (a > 0 && wall(a - 1)) a--;
    while (b < 47 && wall(b + 1)) b++;
    const y = (k) =>
      p.y -
      base +
      Math.hypot(x - p.x, z - p.z) * Math.tan((0.3 - k / 80) * Math.PI);
    if ([0, 1, 9].includes(at(b + 1)) && Math.abs(y(b + 1)) < 2.1)
      feet.push(y(b + 1));
    if (at(a - 1) === 10 && y(a) > 2 && y(a) < H + 2.2) eaves.push(y(a));
  }
  function edge(values, otherwise) {
    if (values.length < 6) return otherwise;
    values.sort((a, b) => a - b);
    const mid = values[values.length >> 1];
    return values.filter((v) => Math.abs(v - mid) < 0.55).length >=
      Math.ceil(values.length * 0.55)
      ? mid
      : otherwise;
  }
  let bottom = edge(feet, null),
    roof = edge(eaves, null);
  if (bottom != null && bottom < lo - 1.5) bottom = null;
  const first = bottom == null ? lo : Math.max(lo - 0.7, bottom + 0.07);
  const last = roof == null ? hi : Math.min(hi + 0.55, roof - 0.06);
  if (last - first < 1.9) return { lo, hi, ground: false };
  return { lo: first, hi: last, ground: bottom != null };
}

// Altura del frente medida en la foto. En cada columna de la pared se parte de la fila del
// edificio a 1,6 m y se sube mientras siga siendo edificio; si arriba está el cielo, ese borde es
// el alero o la cornisa. Devuelve la altura sobre la base (mediana) cuando 5 o más columnas la
// miden y la mayoría coincide en ±0,8 m; si no, null. Un árbol, un poste o el borde del recorte
// arriba cortan la columna.
export function photoRoof(labels, p, w) {
  const base = w.house.base,
    tops = [];
  for (let i = 0; i < 15; i++) {
    const t = 0.1 + (0.8 * i) / 14;
    const x = w.a + (w.c - w.a) * t,
      z = w.b + (w.d - w.b) * t;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 3) continue;
    const [u, v] = panoUV(p, x, base + 1.6, z);
    const col = Math.floor(((u + 2) % 1) * 160);
    const at = (k) => labels[k * 160 + col],
      wall = (k) => at(k) === 2 || at(k) === 3;
    const row = Math.floor((0.8 - v) * 80);
    if (row < 1 || row >= 48 || !wall(row)) continue;
    let a = row;
    while (a > 0 && wall(a - 1)) a--;
    // Las dos primeras filas son el borde del recorte: ahí la segmentación corta cualquier cosa.
    if (a < 3 || at(a - 1) !== 10) continue;
    tops.push(p.y - base + d * Math.tan((0.3 - a / 80) * Math.PI));
  }
  if (tops.length < 5) return null;
  tops.sort((a, b) => a - b);
  const mid = tops[tops.length >> 1];
  return tops.filter((v) => Math.abs(v - mid) < 0.8).length >= Math.ceil(tops.length * 0.6)
    ? mid
    : null;
}

/**
 * ¿Ve la foto la copa de un árbol? Mira la segmentación (160 × 48, del 20 al 80 % de la altura) en
 * dos alturas de la copa (cy y entre el tronco y cy) y una columna a cada lado. "si" con un tercio o
 * más de vegetación; "no" si casi todo es cielo o pared (un árbol de vereda está delante de las
 * casas, así que una pared ahí quiere decir que no hay copa); null si no se puede decir (fuera del
 * recorte, autos, postes, demasiado cerca o lejos).
 */
export function photoTree(labels, p, t) {
  const d = Math.hypot(t.x - p.x, t.z - p.z);
  if (d < 5 || d > 45) return null;
  let veg = 0,
    open = 0,
    n = 0;
  for (const y of [t.cy, (t.cy + t.low) / 2]) {
    const [u, v] = panoUV(p, t.x, y, t.z);
    const col = Math.floor(((u + 2) % 1) * 160),
      row = Math.floor((0.8 - v) * 80);
    if (row < 3 || row >= 46) continue;
    for (let dc = -1; dc <= 1; dc++)
      for (let dr = -1; dr <= 1; dr++) {
        const l = labels[(row + dr) * 160 + ((col + dc + 160) % 160)];
        n++;
        if (l === 8) veg++;
        else if (l === 10 || l === 2 || l === 3) open++;
      }
  }
  if (n < 9) return null;
  if (veg >= n / 3) return "si";
  return open >= n * 0.8 ? "no" : null;
}
