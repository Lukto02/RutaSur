// Entradas de auto: el rebaje del cordón y la vereda frente a un taller o una estación. El cordón de 15 cm seguía de largo y el auto,
// más si estaba bajo, golpeaba al subir y otra vez al bajar al lote.

/** Alto del piso del lote del taller sobre su nivel (taller.js). */
export const PISO = 0.07;
const MITAD = 7.2, // medio ancho de la rampa: las dos bocas del galpón
  ALETA = 0.9, // lo que tarda la vereda en bajar, a cada costado
  VEREDA = 2.62; // del borde del lote al cordón

/** Qué pasa con la vereda en (x, z): "rampa" (la pone rampaTaller), "baja" (frente de estación) o null. */
export function rebaje(sites, x, z) {
  for (const s of sites) {
    if (Math.abs(s.x - x) > 80 || Math.abs(s.z - z) > 80) continue;
    if (s.taller) {
      const [u, v] = s.local(x, z);
      if (Math.abs(u) < MITAD + ALETA && v > s.ad - 1 && v < s.ad + 4) return "rampa";
    } else if (s.yardEdge && !s.costado && s.yardEdge(x, z) < 3.4) return "baja";
  }
  return null;
}

/**
 * ¿(x, z) tapa una entrada de auto? El lote del taller y su rampa, y con `calle` metros más sobre la calzada (estacionados), también el
 * frente de las estaciones. Un semáforo y una columna de luz quedaban plantados en el medio de la rampa.
 */
export function enEntrada(sites, x, z, calle = 0) {
  for (const s of sites) {
    if (!s.local || s.costado || Math.abs(s.x - x) > 80 || Math.abs(s.z - z) > 80) continue;
    if (s.taller) {
      const [u, v] = s.local(x, z);
      if (Math.abs(u) < MITAD + ALETA + (calle ? 2 : 0.3) && v > -s.ad && v < s.ad + VEREDA + 0.6 + calle) return true;
    } else if (calle && s.yardEdge(x, z) < calle) return true;
  }
  return false;
}

/**
 * Corta la vereda [a, b] (en metros sobre la calle) de a un metro contra los rebajes. que(t): rebaje en ese punto.
 * Devuelve los trozos enteros y los que bajan: [a, b, alto en a, alto en b].
 */
export function cortarVereda(a, b, que, alta = 0.15, baja = 0.03) {
  const n = Math.max(1, Math.ceil(b - a)),
    en = (k) => a + ((b - a) * k) / n,
    q = Array.from({ length: n + 1 }, (_, k) => que(en(k))),
    enteros = [],
    bajan = [];
  let tapa = false;
  for (let k = 0; k < n; k++) {
    const p = en(k), r = en(k + 1);
    if (q[k] === "rampa" && q[k + 1] === "rampa") tapa = true;
    else if (q[k] === "baja" || q[k + 1] === "baja") bajan.push([p, r, q[k] === "baja" ? baja : alta, q[k + 1] === "baja" ? baja : alta]);
    else if (enteros.length && enteros.at(-1)[1] === p) enteros.at(-1)[1] = r;
    else enteros.push([p, r]);
  }
  return { enteros, bajan, tapa };
}

/** Alto del hormigón del playón de una estación sobre su nivel (fuel.js). */
export const PLAYON = 0.064;
/**
 * Nivel de una estación: el playón, 4 cm por debajo de la calle de adelante (la mediana de lo que hay de calzada alrededor del lote). Salía
 * del terreno crudo, y la calle ya nivelada le quedaba 10 a 20 cm arriba. enCalle(x, z): ¿hay calzada? Sin calle cerca, el que tenía.
 */
export function nivelEstacion(s, alto, enCalle) {
  const ys = [];
  for (const d of [2, 5, 8])
    for (let t = -1; t <= 1.001; t += 0.2)
      for (const [u, v] of [[t * s.aw, s.ad + d], [t * s.aw, -s.ad - d], [s.aw + d, t * s.ad], [-s.aw - d, t * s.ad]]) {
        const [x, z] = s.point(u, v);
        if (enCalle(x, z)) ys.push(alto(x, z));
      }
  if (ys.length < 4) return s.level;
  ys.sort((a, b) => a - b);
  const y = ys[ys.length >> 1] - 0.04 - PLAYON;
  return Math.abs(y - s.level) < 0.8 ? y : s.level;
}
/** El playón se pisa a la altura en que se dibuja, y su borde baja en rampa al suelo de alrededor: era un canto de 6 a 16 cm. */
export function pisoEstacion(s, piso, alto, quad) {
  const E = 1.5,
    y = s.level + PLAYON,
    P = (u, v, h) => { const [x, z] = s.point(u, v); return [x, h ?? alto(x, z) + 0.012, z]; };
  // Cada lado con las esquinas en inglete, de a unos 2 m.
  for (const [a, b, c, d, nu, nv] of [[-1, -1, 1, -1, 0, -1], [1, -1, 1, 1, 1, 0], [1, 1, -1, 1, 0, 1], [-1, 1, -1, -1, -1, 0]]) {
    const n = Math.max(2, Math.round((nu ? s.ad : s.aw)));
    const en = (k, e) => [(a + ((c - a) * k) / n) * (s.aw + e), (b + ((d - b) * k) / n) * (s.ad + e)];
    for (let k = 0; k < n; k++) quad(P(...en(k, E)), P(...en(k + 1, E)), P(...en(k + 1, -0.05), y), P(...en(k, -0.05), y), 0xa19d94);
  }
  const [a, b, c, d] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const [x, z] = s.point(u * s.aw, v * s.ad); return [x, s.level + PLAYON, z]; });
  piso.add(a, b, c);
  piso.add(a, c, d);
}

/** La rampa del taller, del asfalto al piso del lote. alto(x, z): la calle; quad: Batch.quad; piso: Ground, para apoyar el lote. */
export function rampaTaller(s, alto, quad, piso, vereda) {
  const suelo = s.level + PISO,
    abajo = s.ad - 0.05,
    arriba = s.ad + VEREDA;
  const P = (u, v, y) => { const [x, z] = s.point(u, v); return [x, y, z]; },
    borde = (u, h) => { const [x, z] = s.point(u, arriba); return [x, alto(x, z) + h, z]; },
    pano = (u, w, hu, hw, col, su = 0, sw = 0) => quad(P(u, abajo, suelo + 0.004 + su), P(w, abajo, suelo + 0.004 + sw), borde(w, hw), borde(u, hu), col);
  const N = 12;
  for (let k = 0; k < N; k++) {
    const u = -MITAD + (2 * MITAD * k) / N, w = u + (2 * MITAD) / N;
    pano(u, w, 0.012, 0.012, k % 2 ? 0xa5a198 : 0xa09c93);
  }
  // Las aletas: hasta la altura de la vereda, o a ras donde no hay.
  const h = vereda ? 0.15 : 0.012, d = vereda ? 0.15 - PISO : 0;
  pano(-MITAD - ALETA, -MITAD, h, 0.012, 0xb3aea3, d, 0);
  pano(MITAD, MITAD + ALETA, 0.012, h, 0xb3aea3, 0, d);
  if (piso) {
    const a = P(-s.aw, -s.ad, suelo), b = P(s.aw, -s.ad, suelo), c = P(s.aw, s.ad, suelo), e = P(-s.aw, s.ad, suelo);
    piso.add(a, b, c);
    piso.add(a, c, e);
  }
}
