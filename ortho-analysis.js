// Medición de techos sobre la ortofoto. Funciones puras para poder probarlas con node --test.

export const ROOF = {
  unknown: 0,
  tile: 1, // teja colonial o francesa: rojiza, a dos aguas o cuatro aguas
  slab: 2, // losa plana con carga y tanque
  metal: 3, // chapa o membrana clara de galpón
  pool: 4, // la huella es una pileta, no una casa
  trees: 5, // tapado por copas
};

function inside(ring, x, y) {
  let hit = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = ring[2 * i],
      b = ring[2 * i + 1],
      c = ring[2 * j],
      d = ring[2 * j + 1];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}

function shrink(ring, by) {
  const n = ring.length / 2;
  let cx = 0,
    cy = 0;
  for (let i = 0; i < n; i++) {
    cx += ring[2 * i];
    cy += ring[2 * i + 1];
  }
  cx /= n;
  cy /= n;
  const out = new Float32Array(ring.length);
  for (let i = 0; i < n; i++) {
    const dx = ring[2 * i] - cx,
      dy = ring[2 * i + 1] - cy,
      L = Math.hypot(dx, dy) || 1,
      k = Math.max(0.3, 1 - by / L);
    out[2 * i] = cx + dx * k;
    out[2 * i + 1] = cy + dy * k;
  }
  return { ring: out, cx, cy };
}

export const isPoolColor = (r, g, b) =>
  b > 105 && b > r + 38 && g > r + 18 && b > g - 30 && r < 170;

const median = (h, total) => {
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += h[i];
    if (acc * 2 >= total) return i;
  }
  return 255;
};

/**
 * Píxeles de la ortofoto (RGBA, size × size) dentro de una huella en píxeles.
 * pxPerM: píxeles por metro; okAt(x, y): si hay vuelo en ese píxel.
 */
export function roofStats(d, size, ring, pxPerM, okAt = () => true) {
  let { ring: inner, cx, cy } = shrink(ring, 0.9 * pxPerM);
  const pixels = [];
  const collect = (poly) => {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (let i = 0; i < poly.length; i += 2) {
      x0 = Math.min(x0, poly[i]);
      x1 = Math.max(x1, poly[i]);
      y0 = Math.min(y0, poly[i + 1]);
      y1 = Math.max(y1, poly[i + 1]);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(size - 1, Math.ceil(x1));
    y1 = Math.min(size - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if (inside(poly, x + 0.5, y + 0.5)) pixels.push(x, y);
  };
  collect(inner);
  if (pixels.length < 6) collect(ring);
  if (pixels.length < 2) {
    const x = Math.round(cx),
      y = Math.round(cy);
    if (x >= 0 && y >= 0 && x < size && y < size) pixels.push(x, y);
  }
  const n = pixels.length / 2;
  const stats = { area: n, valid: 0, veg: 0, pool: 0, shadow: 0, r: -1, g: -1, b: -1 };
  if (!n) return stats;
  const hr = new Uint32Array(256),
    hg = new Uint32Array(256),
    hb = new Uint32Array(256);
  const roof = [],
    lit = [];
  for (let k = 0; k < n; k++) {
    const x = pixels[2 * k],
      y = pixels[2 * k + 1];
    if (!okAt(x, y)) continue;
    stats.valid++;
    const p = 4 * (y * size + x),
      r = d[p],
      g = d[p + 1],
      b = d[p + 2],
      l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isPoolColor(r, g, b)) stats.pool++;
    else if (2 * g - r - b > 18 && g > r) stats.veg++;
    else if ((lit.push(x, y, l), l < 38)) stats.shadow++;
    else {
      hr[r]++;
      hg[g]++;
      hb[b]++;
      roof.push(x, y, l);
    }
  }
  const m = roof.length / 3;
  if (stats.valid) {
    stats.veg /= stats.valid;
    stats.pool /= stats.valid;
    stats.shadow /= stats.valid;
  }
  stats.valid /= n;
  if (m < 2) return stats;
  stats.r = median(hr, m);
  stats.g = median(hg, m);
  stats.b = median(hb, m);
  // Ejes principales de lo que se ve del techo y contraste entre mitades: una losa es pareja,
  // un techo a dos aguas tiene un faldón al sol y otro a la sombra.
  let mx = 0,
    my = 0;
  for (let k = 0; k < m; k++) {
    mx += roof[3 * k];
    my += roof[3 * k + 1];
  }
  mx /= m;
  my /= m;
  let sxx = 0,
    syy = 0,
    sxy = 0;
  for (let k = 0; k < m; k++) {
    const dx = roof[3 * k] - mx,
      dy = roof[3 * k + 1] - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy),
    ux = Math.cos(angle),
    uy = Math.sin(angle);
  const side = [0, 0, 0, 0],
    sum = [0, 0, 0, 0];
  let mean = 0;
  for (let k = 0; k < m; k++) {
    const dx = roof[3 * k] - mx,
      dy = roof[3 * k + 1] - my,
      l = roof[3 * k + 2];
    mean += l;
    const along = dx * ux + dy * uy,
      across = -dx * uy + dy * ux;
    // Se deja afuera la franja del medio, donde cae la cumbrera.
    if (Math.abs(across) > 0.4) {
      side[across > 0 ? 0 : 1]++;
      sum[across > 0 ? 0 : 1] += l;
    }
    if (Math.abs(along) > 0.4) {
      side[along > 0 ? 2 : 3]++;
      sum[along > 0 ? 2 : 3] += l;
    }
  }
  mean /= m;
  const diff = (a, b) => (side[a] > 2 && side[b] > 2 ? Math.abs(sum[a] / side[a] - sum[b] / side[b]) : 0);
  // El salto tiene que estar en la cumbrera: a cada lado del medio (hasta 45 % del medio ancho) el
  // brillo cambia igual que entre las mitades. En una losa la sombra del pretil del lado norte
  // oscurece sólo una franja del borde y las mitades también daban distinto (25 de Mayo en
  // Escobar, foto e20: una losa con pretil salía a dos aguas).
  let A = 0,
    B = 0;
  for (let k = 0; k < m; k++) {
    const dx = roof[3 * k] - mx,
      dy = roof[3 * k + 1] - my;
    A = Math.max(A, Math.abs(-dx * uy + dy * ux));
    B = Math.max(B, Math.abs(dx * ux + dy * uy));
  }
  const near = [0, 0, 0, 0],
    nsum = [0, 0, 0, 0];
  for (let k = 0; k < m; k++) {
    const dx = roof[3 * k] - mx,
      dy = roof[3 * k + 1] - my,
      l = roof[3 * k + 2];
    const along = dx * ux + dy * uy,
      across = -dx * uy + dy * ux;
    if (Math.abs(across) > Math.max(0.4, 0.06 * A) && Math.abs(across) < 0.45 * A) {
      near[across > 0 ? 0 : 1]++;
      nsum[across > 0 ? 0 : 1] += l;
    }
    if (Math.abs(along) > Math.max(0.4, 0.06 * B) && Math.abs(along) < 0.45 * B) {
      near[along > 0 ? 2 : 3]++;
      nsum[along > 0 ? 2 : 3] += l;
    }
  }
  const step = (a, b) => (near[a] > 2 && near[b] > 2 ? Math.abs(nsum[a] / near[a] - nsum[b] / near[b]) : 0);
  stats.stepMajor = step(0, 1);
  stats.stepMinor = step(2, 3);
  stats.mean = mean;
  stats.ridgeMajor = diff(0, 1); // cumbrera a lo largo del eje mayor
  stats.ridgeMinor = diff(2, 3); // cumbrera a lo largo del eje menor
  stats.elong = Math.sqrt(Math.max(sxx, syy, 1e-6) / Math.max(Math.min(sxx, syy), 1e-6));
  stats.angle = angle;
  // Diente de sierra (o claraboyas corridas) de las fábricas viejas: rayas oscuras parejas a lo largo
  // de un eje, la sombra de cada diente. Se mira el brillo en franjas de 1 m, sombras incluidas.
  // Cada mitad por separado también: en una nave con dos aguas de claraboyas (San Isidro, si1) las
  // rayas ocupan media planta y, promediadas con la otra mitad, no llegaban al umbral.
  const saw = (axis) => {
    const maps = [new Map(), new Map(), new Map()];
    for (let k = 0; k < lit.length; k += 3) {
      const dx = lit[k] - mx,
        dy = lit[k + 1] - my,
        along = dx * ux + dy * uy,
        across = -dx * uy + dy * ux,
        t = axis ? across : along,
        o = axis ? along : across,
        i = Math.floor(t / pxPerM);
      for (const bins of [maps[0], maps[o > 0 ? 1 : 2]]) {
        const e = bins.get(i) || [0, 0];
        e[0] += lit[k + 2];
        e[1]++;
        bins.set(i, e);
      }
    }
    let best = null;
    for (const bins of maps) {
      const r = sawtooth(bins);
      if (r && (!best || r.n > best.n)) best = r;
    }
    return best;
  };
  const s0 = saw(0),
    s1 = saw(1);
  const best = s0 && (!s1 || s0.n >= s1.n) ? [0, s0] : s1 ? [1, s1] : null;
  if (best) stats.saw = { axis: best[0], period: best[1].period, n: best[1].n };
  return stats;
}

/**
 * Rayas periódicas en un perfil de brillo (Map de franja de 1 m → [suma, cuenta]): 5 o más bajones
 * (menos del 68 % de la mediana) separados entre 3,5 y 14 m con un paso parejo (desvío menor al 18 %
 * del paso) y angostos (en total, menos del 40 % del largo). Con 4 bajones y un desvío del 30 %
 * salían dientes en terrazas escalonadas, filas de casas de teja con su huella unida y losas con
 * sombras de vecinos (San Isidro). Devuelve { period, n } o null.
 */
export function sawtooth(bins) {
  const keys = [...bins.keys()].sort((a, b) => a - b);
  if (keys.length < 14) return null;
  const P = keys.map((k) => {
    const [sum, count] = bins.get(k);
    return count >= 3 ? sum / count : null;
  });
  const vals = P.filter((v) => v != null).sort((a, b) => a - b);
  if (vals.length < 12) return null;
  const med = vals[vals.length >> 1];
  const centers = [];
  let start = -1,
    dips = 0;
  // Sin el metro de cada punta: ahí cae la sombra del pretil o del vecino.
  for (let i = 1; i < P.length - 1; i++) {
    const dip = P[i] != null && P[i] < 0.68 * med;
    if (dip) dips++;
    if (dip && start < 0) start = i;
    if (!dip && start >= 0) {
      centers.push((start + i - 1) / 2);
      start = -1;
    }
  }
  if (start >= 0) centers.push((start + P.length - 2) / 2);
  if (centers.length < 5 || dips > 0.4 * (P.length - 2)) return null;
  const gaps = centers.slice(1).map((c, i) => c - centers[i]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length,
    sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length);
  if (mean < 3.5 || mean > 14 || sd > 0.18 * mean) return null;
  return { period: mean, n: centers.length };
}

/** [r, g, b, tipo, caída, cobertura]: color 0..1 (−1 si no se midió), tipo de ROOF, caída 0 plana,
 *  1 cumbrera por el eje mayor, 2 por el menor, 3 cuatro aguas. */
export function classifyRoof(s, area) {
  const out = [-1, -1, -1, ROOF.unknown, 0, s.valid || 0];
  if (!s.area || s.valid < 0.5) return out;
  if (s.pool > 0.42 && area < 260) {
    out[3] = ROOF.pool;
    return out;
  }
  if (s.veg > 0.55 || s.r < 0) {
    out[3] = ROOF.trees;
    return out;
  }
  const { r, g, b } = s;
  out[0] = r / 255;
  out[1] = g / 255;
  out[2] = b / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    sat = max ? (max - min) / max : 0,
    lum = 0.299 * r + 0.587 * g + 0.114 * b;
  let hue = 0;
  if (max > min) {
    if (max === r) hue = (60 * (g - b)) / (max - min);
    else if (max === g) hue = 120 + (60 * (b - r)) / (max - min);
    else hue = 240 + (60 * (r - g)) / (max - min);
    if (hue < 0) hue += 360;
  }
  const reddish = (hue < 38 || hue > 345) && sat > 0.22 && r > 70;
  if (reddish) out[3] = ROOF.tile;
  else if (lum > 150 && sat < 0.22 && area > 350) out[3] = ROOF.metal;
  else out[3] = ROOF.slab;
  const ref = Math.max(30, s.mean || lum);
  // Diente de sierra: pitch 5 si las rayas cortan el eje mayor (los dientes cruzan la nave), 6 si
  // corren a lo largo; el paso de los dientes va en out[5].
  if (s.saw && area > 500) {
    if (out[3] === ROOF.slab) out[3] = reddish ? ROOF.tile : ROOF.metal;
    out[4] = s.saw.axis ? 6 : 5;
    out[5] = s.saw.period;
    return out;
  }
  // Bóveda (techo parabólico de chapa de galpón, club o gimnasio, como el de la foto s1 en Escobar):
  // gris, alargado, de 150 m² o más y con un degradé de un lado al otro sin salto en el medio. Junto a
  // la cumbrera el brillo cambia entre un cuarto y el 72 % de lo que cambia entre las mitades (en un
  // arco, el faldón gira más rápido en los bordes: 0,45 en uno circular, 0,5 en uno parabólico); en un
  // techo a dos aguas cambia todo (0,9 o más) y en una losa con la sombra del pretil, nada. La
  // ortofoto de 2013 es oscura: los galpones de chapa dan brillo 90 a 115.
  const all = s.ridgeMajor || 0,
    inner = all ? (s.stepMajor ?? all) / all : 0;
  if (
    !reddish &&
    lum > 80 &&
    sat < 0.3 &&
    area > 150 &&
    area < 4000 &&
    (s.elong || 1) >= 1.2 &&
    all / ref > 0.15 &&
    all > 12 &&
    inner >= 0.25 &&
    inner < 0.72
  ) {
    out[3] = ROOF.metal;
    out[4] = 4;
    return out;
  }
  // Contraste entre faldones contado sólo si también está junto a la cumbrera (stepMajor/Minor):
  // la sombra de un pretil, de un vecino o de un árbol sobre una losa oscurece el borde y no el medio.
  const ridge = (all, near) => ((near ?? all) >= 0.6 * all ? all : 0);
  const rMajor = ridge(s.ridgeMajor || 0, s.stepMajor),
    rMinor = ridge(s.ridgeMinor || 0, s.stepMinor);
  const major = rMajor / ref,
    minor = rMinor / ref;
  // Umbral alto: la sombra de un vecino o de un árbol sobre una losa también da contraste.
  const sloped = Math.max(major, minor) > 0.2 && Math.max(rMajor, rMinor) > 17;
  // Rojizo y parejo: teja sólo si es bien rojo. Muchas losas del conurbano llevan membrana
  // líquida color teja, más apagada; sin salto en la cumbrera quedan planas.
  const brightTile = out[3] === ROOF.tile && sat > 0.42 && r > 130;
  if (out[3] === ROOF.tile && !sloped && !brightTile) out[3] = ROOF.slab;
  if (sloped || (out[3] === ROOF.tile && area < 400)) {
    if (major > 0.2 && minor > 0.2 && (s.elong || 1) < 1.6) out[4] = 3;
    else out[4] = minor > major ? 2 : 1;
    if (out[3] === ROOF.slab && sloped) out[3] = lum > 150 ? ROOF.metal : ROOF.tile;
  }
  if (out[3] === ROOF.metal && area > 350 && !sloped) out[4] = 0;
  return out;
}

/**
 * Rellena los huecos de una imagen RGBA con el color de alrededor (pirámide "push-pull": se
 * achica promediando sólo lo válido y se vuelve a agrandar completando lo que falta).
 * mask: 0 = píxel válido, 1 = hueco a rellenar, 2 = no sirve de fuente pero no se toca
 * (las calles, que se dibujan encima). Sirve para sacar del piso de la ortofoto los techos y
 * las copas que ya están en 3D.
 */
export function fillHoles(d, size, mask) {
  const levels = [];
  let n = size >> 1;
  // Primer nivel desde la imagen: color medio de los hijos válidos y peso = cuántos (tope 1).
  let cur = new Float32Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let r = 0,
        g = 0,
        b = 0,
        w = 0;
      for (let v = 0; v < 2; v++)
        for (let u = 0; u < 2; u++) {
          const m = (2 * y + v) * size + 2 * x + u;
          if (mask[m]) continue;
          r += d[4 * m];
          g += d[4 * m + 1];
          b += d[4 * m + 2];
          w++;
        }
      const o = 4 * (y * n + x);
      if (w) {
        cur[o] = r / w;
        cur[o + 1] = g / w;
        cur[o + 2] = b / w;
      }
      cur[o + 3] = Math.min(1, w);
    }
  levels.push(cur);
  while (n > 1) {
    const prev = cur,
      pn = n;
    n >>= 1;
    cur = new Float32Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let r = 0,
          g = 0,
          b = 0,
          w = 0;
        for (let v = 0; v < 2; v++)
          for (let u = 0; u < 2; u++) {
            const o = 4 * ((2 * y + v) * pn + 2 * x + u),
              k = prev[o + 3];
            r += prev[o] * k;
            g += prev[o + 1] * k;
            b += prev[o + 2] * k;
            w += k;
          }
        const o = 4 * (y * n + x);
        if (w) {
          cur[o] = r / w;
          cur[o + 1] = g / w;
          cur[o + 2] = b / w;
        }
        cur[o + 3] = Math.min(1, w);
      }
    levels.push(cur);
  }
  // Muestra bilineal del nivel más grueso (lado cn) en el centro del píxel (x, y) de un lado 2·cn.
  const sample = (c, cn, x, y, out) => {
    const fx = Math.min(cn - 1, Math.max(0, (x + 0.5) / 2 - 0.5)),
      fy = Math.min(cn - 1, Math.max(0, (y + 0.5) / 2 - 0.5)),
      x0 = Math.floor(fx),
      y0 = Math.floor(fy),
      x1 = Math.min(cn - 1, x0 + 1),
      y1 = Math.min(cn - 1, y0 + 1),
      ax = fx - x0,
      ay = fy - y0;
    for (let ch = 0; ch < 3; ch++)
      out[ch] =
        (c[4 * (y0 * cn + x0) + ch] * (1 - ax) + c[4 * (y0 * cn + x1) + ch] * ax) * (1 - ay) +
        (c[4 * (y1 * cn + x0) + ch] * (1 - ax) + c[4 * (y1 * cn + x1) + ch] * ax) * ay;
  };
  const up = [0, 0, 0];
  for (let L = levels.length - 2; L >= 0; L--) {
    const c = levels[L],
      cn = size >> (L + 1),
      coarse = levels[L + 1];
    for (let y = 0; y < cn; y++)
      for (let x = 0; x < cn; x++) {
        const o = 4 * (y * cn + x),
          w = c[o + 3];
        if (w >= 1) continue;
        sample(coarse, cn >> 1, x, y, up);
        for (let ch = 0; ch < 3; ch++) c[o + ch] = c[o + ch] * w + up[ch] * (1 - w);
        c[o + 3] = 1;
      }
  }
  let filled = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const m = y * size + x;
      if (mask[m] !== 1) continue;
      sample(levels[0], size >> 1, x, y, up);
      d[4 * m] = up[0];
      d[4 * m + 1] = up[1];
      d[4 * m + 2] = up[2];
      filled++;
    }
  return filled;
}

export const SURFACE = { unknown: 0, asphalt: 1, concrete: 2, dirt: 3 };
// Costado de una calle medido en la foto (ortho.worker.js): vereda, pasto o tierra; 0 = sin dato.
export const SIDE = { unknown: 0, paved: 1, grass: 2, dirt: 3 };

/**
 * Pasa a cada tramo lo medido a sus costados: r.sides = [lado o < 0, lado o > 0] con valores de
 * SIDE. Un costado sin dato toma el de los tramos de la misma calle que siguen del mismo lado
 * (el lado se conserva si el vecino va en el mismo sentido y se invierte si no). Devuelve cuántos
 * costados se midieron.
 */
export function applySides(roads, sides) {
  if (!sides || sides.length !== roads.length * 2) return 0;
  let measured = 0;
  roads.forEach((r, n) => {
    r.sides = [sides[2 * n], sides[2 * n + 1]];
    measured += (r.sides[0] > 0) + (r.sides[1] > 0);
  });
  const key = (x, z) => Math.round(x * 2) + "," + Math.round(z * 2);
  const ends = new Map();
  for (const r of roads)
    for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(r);
    }
  for (let pass = 0; pass < 2; pass++)
    for (const r of roads) {
      if (r.sides[0] && r.sides[1]) continue;
      const dx = r[2] - r[0],
        dz = r[3] - r[1];
      for (const k of [key(r[0], r[1]), key(r[2], r[3])])
        for (const q of ends.get(k)) {
          if (q === r || q[5] !== r[5] || !q.sides) continue;
          const ex = q[2] - q[0],
            ez = q[3] - q[1],
            cos = (dx * ex + dz * ez) / (Math.hypot(dx, dz) * Math.hypot(ex, ez) || 1);
          if (Math.abs(cos) < 0.94) continue;
          const same = cos > 0;
          for (let s = 0; s < 2; s++) if (!r.sides[s]) r.sides[s] = q.sides[same ? s : 1 - s];
        }
    }
  return measured;
}

const MAJOR = new Set(["trunk", "primary", "secondary", "tertiary"]);

/**
 * Color de referencia del pavimento en esta foto: la mediana de las calzadas principales (casi
 * siempre pavimentadas). Cada vuelo del IGN tiene su balance de blancos; en Córdoba el asfalto
 * sale tan cálido como la tierra de Escobar. measured: [[clase, r, g, b], ...]. null si no alcanza.
 */
export function pavedReference(measured, min = 6) {
  const major = measured.filter((m) => MAJOR.has(m[0]));
  if (major.length < min) return null;
  const med = (k) => {
    const v = major.map((m) => m[k]).sort((p, q) => p - q);
    return v[v.length >> 1];
  };
  const ref = [med(1), med(2), med(3)];
  // Si la "referencia" ya es marrón (pueblo de calles de tierra), no sirve para corregir.
  if (ref[0] - ref[2] > 40) return null;
  return ref;
}

/** Ajustes de classifySurface (survey/calzadas-ajuste.mjs los busca contra OSM). */
export const SURFACE_RULE = { warm: 18, sat: 0.15, concrete: 138 };

/**
 * Calzada medida a partir de la mediana de los píxeles sobre el eje (sin copas ni sombras). Con
 * ref, primero se corrige el balance de blancos para que el pavimento de referencia quede gris.
 */
export function classifySurface(r, g, b, samples, ref = null, rule = SURFACE_RULE) {
  if (samples < 10) return SURFACE.unknown;
  if (ref) {
    const mean = (ref[0] + ref[1] + ref[2]) / 3;
    r *= mean / Math.max(1, ref[0]);
    g *= mean / Math.max(1, ref[1]);
    b *= mean / Math.max(1, ref[2]);
  }
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    sat = max ? (max - min) / max : 0,
    lum = 0.299 * r + 0.587 * g + 0.114 * b;
  let hue = 0;
  if (max > min && max === r) hue = (60 * (g - b)) / (max - min);
  else if (max > min && max === g) hue = 120 + (60 * (b - r)) / (max - min);
  // Tierra: marrón o arena, más cálida que el pavimento de la misma foto.
  if (r > b + rule.warm && hue > 12 && hue < 55 && sat > rule.sat) return SURFACE.dirt;
  if (lum > rule.concrete && sat < 0.15) return SURFACE.concrete;
  return SURFACE.asphalt;
}

const CANDIDATE = new Set(["minor", "service"]);

/**
 * Calibración de la tesela con sus propias etiquetas de OSM: mismo vuelo, misma luz. Ningún umbral
 * de color sirve para todo el país (en Santa Rosa la tierra es más oscura que el hormigón, en
 * Córdoba más clara, en Posadas todo es rojizo); medido contra 14.500 tramos etiquetados en 11
 * ciudades, una regla fija marcaba tierra el 57 % del pavimento. Con ejemplos locales y 7 vecinos
 * en color: 71 % de precisión y 1,9 % de pavimento marcado (survey/calzadas-ajuste.mjs).
 * Con 7 vecinos, 3 de cada 10 calles que pasaba a tierra eran asfaltadas (Don Bosco, en Escobar). Ver tierra donde hay asfalto molesta
 * mucho más que lo contrario: con 11 vecinos y 10 de tierra acierta el 91 % (survey/calzadas-umbral.mjs), aunque encuentre menos.
 * Devuelve null si no hay al menos `min` ejemplos de cada clase.
 */
export function calibrateSurfaces(roads, min = 5, tope = 11) {
  const ex = roads.filter(
    (r) => r.color && CANDIDATE.has(r[5]) && (r.surface === "paved" || r.surface === "unpaved"),
  );
  const dirt = ex.filter((r) => r.surface === "unpaved").length;
  if (dirt < min || ex.length - dirt < min) return null;
  // Con pocos ejemplos de tierra, menos vecinos (nunca podrían ser 10 de 11), pero todos.
  const K = Math.min(tope, dirt);
  // Los K más cercanos sin ordenar todos los ejemplos: antes era filter + map + sort de todos por cada
  // tramo, 0,4 s de un tirón en Córdoba al llegar la foto (rendimiento, tanda 6). Mismo resultado que el
  // sort estable: entra sólo lo estrictamente más cercano que el último y va detrás de sus empates.
  const cols = Float64Array.from(ex.flatMap((r) => r.color.slice(0, 3))),
    unpaved = ex.map((r) => r.surface === "unpaved");
  const bestD = new Float64Array(K),
    bestU = new Array(K);
  return (color, self = null) => {
    let n = 0;
    for (let i = 0; i < ex.length; i++) {
      if (ex[i] === self) continue;
      const d = (cols[3 * i] - color[0]) ** 2 + (cols[3 * i + 1] - color[1]) ** 2 + (cols[3 * i + 2] - color[2]) ** 2;
      if (n === K && d >= bestD[K - 1]) continue;
      let j = n < K ? n++ : K - 1;
      while (j > 0 && bestD[j - 1] > d) {
        bestD[j] = bestD[j - 1];
        bestU[j] = bestU[j - 1];
        j--;
      }
      bestD[j] = d;
      bestU[j] = unpaved[i];
    }
    let u = 0;
    for (let j = 0; j < n; j++) if (bestU[j]) u++;
    const frac = u / n;
    return K === tope ? frac > 0.85 : frac === 1;
  };
}

/**
 * Aplica la superficie medida a los tramos sin "surface" en OSM. Lo etiquetado en OSM manda
 * (la foto puede ser vieja). La tierra sale sólo de la calibración local (calibrateSurfaces); sin
 * ejemplos en la tesela, lo cálido queda como pavimento. Los tramos sin medida heredan la de sus
 * vecinos y un tramo corto que contradice a todos sus vecinos toma la de ellos. Devuelve si
 * cambió algo.
 */
export function measureSurfaces(roads, surfaces, colors) {
  if (!surfaces || surfaces.length !== roads.length) return false;
  if (colors)
    roads.forEach((r, n) => {
      if (surfaces[n]) r.color = [colors[3 * n], colors[3 * n + 1], colors[3 * n + 2]];
    });
  const isDirt = calibrateSurfaces(roads);
  // Las calles de tierra vienen en grupos: el color sólo vale si el mapa confirma alguna a menos de 350 m. Don Bosco, en el centro de
  // Escobar, no tiene ninguna a 600 m y salía de tierra.
  const medio = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2],
    deTierra = roads.filter((r) => r.surface === "unpaved" && CANDIDATE.has(r[5])).map(medio),
    hayCerca = (r) => {
      const [x, z] = medio(r);
      return deTierra.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 350 * 350);
    };
  // El hormigón no sale de la foto: contra 4.700 avenidas etiquetadas en OSM, el gris claro
  // marcaba hormigón al 17 % del asfalto y encontraba menos del 3 % del hormigón (el viejo se ve
  // oscuro y el asfalto gastado, claro). Viene sólo de OSM (osm-details.js, r.paving).
  const key = (x, z) => Math.round(x * 2) + "," + Math.round(z * 2);
  const ends = new Map();
  roads.forEach((r, n) => {
    for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(n);
    }
  });
  const value = roads.map((r, n) => {
    let v = surfaces[n] ? SURFACE.asphalt : 0;
    if (v && isDirt && r.color && CANDIDATE.has(r[5]) && isDirt(r.color) && hayCerca(r)) v = SURFACE.dirt;
    return v;
  });
  const neighbors = (n) => {
    const r = roads[n],
      out = [];
    for (const k of [key(r[0], r[1]), key(r[2], r[3])])
      for (const m of ends.get(k)) if (m !== n && roads[m][5] === r[5]) out.push(m);
    return out;
  };
  const vote = (n) => {
    const c = [0, 0, 0, 0];
    for (const m of neighbors(n)) c[value[m]]++;
    let best = 0;
    for (let s = 1; s < 4; s++) if (c[s] > c[best] || (best === 0 && c[s])) best = s;
    return { best, count: c[best], total: c[1] + c[2] + c[3] };
  };
  for (let pass = 0; pass < 3; pass++)
    roads.forEach((r, n) => {
      const v = vote(n);
      if (!value[n] && v.best) value[n] = v.best;
      else if (
        value[n] &&
        v.total >= 2 &&
        v.count === v.total &&
        v.best !== value[n] &&
        Math.hypot(r[2] - r[0], r[3] - r[1]) < 25
      )
        value[n] = v.best;
    });
  let changed = false;
  roads.forEach((r, n) => {
    if (r.surface || r.paving || ["motorway", "trunk", "primary", "track"].includes(r[5])) return;
    const dirt = value[n] === SURFACE.dirt;
    if (dirt !== !!r.dirt) changed = true;
    r.dirt = dirt;
    // Color real de la tierra o la tosca, sólo si ese tramo se midió.
    if (dirt && r.color) {
      r.tint = r.color;
      changed = true;
    }
  });
  return changed;
}

// Tono del hormigón medido en la foto. En el juego el hormigón era un gris claro fijo, el doble
// de luminoso que el asfalto. En la ortofoto, contra el asfalto de la misma tesela, las calles de
// hormigón de OSM dan entre 0,84 (Escobar) y 1,1 (Mendoza): hormigón viejo y adoquín de cemento
// oscuro, como Pedro Molina en la foto de Mendoza. La razón con el asfalto (mitad la del tramo,
// mitad la mediana del hormigón de la tesela, por las sombras de los árboles) va de un gris oscuro
// (0,8 o menos) al claro de antes (1,25 o más). Deja r.slab (0xRRGGBB); devuelve si cambió algo.
export function shadeSlabs(roads) {
  const L = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  const asphalt = roads.filter((r) => r.color && !r.concrete && !r.sett && !r.dirt && r[5] !== "track").map((r) => L(r.color));
  const slabs = roads.filter((r) => r.concrete && r[5] !== "track");
  const measured = slabs.filter((r) => r.color).map((r) => L(r.color));
  if (asphalt.length < 20 || !measured.length) return false;
  const la = median(asphalt),
    lc = median(measured);
  if (!(la > 0)) return false;
  const dark = [0x75, 0x73, 0x6e],
    light = [0x9b, 0x98, 0x90];
  let changed = false;
  for (const r of slabs) {
    const ratio = (0.5 * (r.color ? L(r.color) : lc) + 0.5 * lc) / la,
      t = Math.max(0, Math.min(1, (ratio - 0.8) / 0.45));
    const c = dark.map((d, k) => Math.round(d + (light[k] - d) * t));
    const slab = (c[0] << 16) | (c[1] << 8) | c[2];
    if (slab !== r.slab) changed = true;
    r.slab = slab;
  }
  return changed;
}
