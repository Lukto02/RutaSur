// La línea municipal: cierra el frente de las cuadras densas. Las huellas de satélite (GlobalBuildingAtlas) son manchones
// corridos, con huecos entre casa y casa y a 4, 6 u 8 m de la vereda; una cuadra argentina es al revés: medianera con
// medianera, sobre la línea, con la ochava en la esquina, y lo que no está construido tiene tapia, cerco o portón.
// Sin three ni document (linea.test.js). Todo sale de la semilla del lugar. Ver README, "Cuadras argentinas".
import { pick } from "./regional.js";

/** De la cara del cordón a la línea: la vereda de pave (la Capital) mide 2,8 m y la de barrio.js, 3; la pared nace en la baldosa. */
export const lineaDe = (capital) => (capital ? 2.76 : 2.96);
// Hasta dónde se mira hacia adentro de la manzana.
const HONDO = 17,
  OCHAVA = 3,
  DERECHO = 0.6, // m que se puede apartar un cruce de la recta de su calle: nudos.js lo corre hasta el vértice de la otra
  VEREDA = 2.4, // lo que tiene que quedar libre entre el cordón de cualquier calle y una pared nueva
  CELDA = 32;
const CALLES = new Set(["minor", "tertiary", "secondary", "primary"]);

// La baldosa de cada frentista: la del lugar, un poco más vainilla, gris o rosada. Poca diferencia: se lee como remiendo y no como franja.
const TONOS = [[1, 1, 1], [1, 1, 1], [1.03, 1, 0.92], [0.92, 0.93, 0.95], [1.02, 0.94, 0.88], [0.96, 0.96, 0.93]];
/** color de la vereda del lote que tiene su frente en (x, z). */
export function baldosa(color, x, z) {
  const t = TONOS[pick(semilla(x, z), 341, TONOS.length)],
    c = (k, s) => Math.min(255, Math.round(((color >> s) & 255) * t[k])) << s;
  return c(0, 16) | c(1, 8) | c(2, 0);
}

export const superficie = (v) => {
  let s = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length];
    s += a * d - b * c;
  }
  return s / 2;
};
const semilla = (x, z) => Math.abs(Math.round(x * 31.7 + z * 17.3));

// Recorte de un polígono por la recta (px, pz) con normal (nx, nz): lo que queda del lado de la normal.
function recorte(v, px, pz, nx, nz) {
  const out = [];
  for (let k = 0; k < v.length; k++) {
    const p = v[k],
      q = v[(k + 1) % v.length],
      f = (p[0] - px) * nx + (p[1] - pz) * nz,
      g = (q[0] - px) * nx + (q[1] - pz) * nz;
    if (f >= 0) out.push(p);
    if (f >= 0 !== g >= 0) out.push([p[0] + ((q[0] - p[0]) * f) / (f - g), p[1] + ((q[1] - p[1]) * f) / (f - g)]);
  }
  return out;
}

/** Anchos de los lotes de un frente de `largo` metros: entre 8 y 25 (los bajos, angostos), que sumados dan el largo. */
export function anchos(largo, seed, pisos = 2) {
  const medio = pisos >= 5 ? 14 : pisos >= 3 ? 11.5 : 9,
    n = Math.max(1, Math.round(largo / medio)),
    w = Array.from({ length: n }, (_, k) => 0.75 + pick(seed + k * 13, 301, 100) / 160),
    s = w.reduce((a, b) => a + b, 0);
  return w.map((q) => (q * largo) / s);
}

/**
 * Un edificio de frente largo partido en parcelas a lo largo de la calle, cada una con su altura (los colores y el
 * estilo salen de la semilla de cada una en suburb.js). Devuelve [h] si es angosto, si OSM le dio la altura (ahí es uno
 * solo) o si es un galpón o un hipermercado. calle(x, z): ¿hay calle ahí?
 */
export function parcelar(h, calle, sem = semilla) {
  if (h.box || h.canopy || h.tagged || h.villa || h.zone === "industrial" || (h.area || 0) < 260 || (h.coverage ?? 0) < 0.38) return [h];
  const v = h.vertices,
    s = Math.sign(superficie(v)) || 1;
  // El frente: la pared más larga que da a una calle.
  let best = null;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length],
      L = Math.hypot(c - a, d - b);
    if (L < (best?.L ?? 1)) continue;
    const nx = (s * (d - b)) / L,
      nz = (-s * (c - a)) / L;
    if ([3, 6, 9].some((r) => calle((a + c) / 2 + nx * r, (b + d) / 2 + nz * r))) best = { L, a, b, ux: (c - a) / L, uz: (d - b) / L };
  }
  // Un contorno dibujado en OSM suele ser un lote de verdad: sólo los muy largos.
  if (!best || best.L < (h.osm ? 32 : 22)) return [h];
  const { a, b, ux, uz } = best,
    pisos = Math.max(1, Math.round(h.h / 3.1)),
    seed = sem(h.x, h.z);
  let t0 = Infinity,
    t1 = -Infinity;
  for (const [x, z] of v) {
    const t = (x - a) * ux + (z - b) * uz;
    t0 = Math.min(t0, t);
    t1 = Math.max(t1, t);
  }
  const out = [];
  let t = t0;
  anchos(t1 - t0, seed, pisos).forEach((w, i) => {
    const q = recorte(recorte(v, a + ux * t, b + uz * t, ux, uz), a + ux * (t + w), b + uz * (t + w), -ux, -uz);
    t += w;
    if (q.length < 3) return;
    const area = Math.abs(superficie(q));
    if (area < 14) return;
    const [x, z] = medio(q),
      r = pick(seed + i * 7, 302, 100);
    // Casi todas parecidas al dato; alguna baja entre las altas.
    const f = Math.max(1, pisos + (r < 45 ? 0 : r < 65 ? -1 : r < 78 ? 1 : r < 92 ? -Math.ceil(pisos * 0.35) : -Math.ceil(pisos * 0.6)));
    out.push({ ...h, vertices: q, x, z, area, h: f * 3.1 + 0.4, parcela: true });
  });
  return out.length > 1 ? out : [h];
}
function medio(v) {
  let x = 0,
    z = 0;
  for (const p of v) (x += p[0]), (z += p[1]);
  return [x / v.length, z / v.length];
}

/**
 * Las peatonales y los pasajes a pie no están entre las calles de la tesela (no son para autos): sin esto la línea seguía de
 * largo y les tapaba la boca con una tapia o una casa. vias: [{ v: [[x, z]...], medio: media calzada en m }].
 * Devuelve (x, z, pad) => ¿pasa una a menos de pad de su borde?
 */
export function aPie(vias) {
  const grilla = new Map();
  for (const { v, medio } of vias)
    for (let k = 1; k < v.length; k++) {
      const s = [...v[k - 1], ...v[k], medio];
      for (let i = Math.floor((Math.min(s[0], s[2]) - 10) / CELDA); i <= Math.floor((Math.max(s[0], s[2]) + 10) / CELDA); i++)
        for (let j = Math.floor((Math.min(s[1], s[3]) - 10) / CELDA); j <= Math.floor((Math.max(s[1], s[3]) + 10) / CELDA); j++) {
          const q = i + "," + j;
          if (!grilla.has(q)) grilla.set(q, []);
          grilla.get(q).push(s);
        }
    }
  return (x, z, pad = 0) =>
    (grilla.get(Math.floor(x / CELDA) + "," + Math.floor(z / CELDA)) || []).some(([a, b, c, d, m]) => {
      const l = (c - a) ** 2 + (d - b) ** 2,
        t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)) : 0;
      return Math.hypot(x - a - t * (c - a), z - b - t * (d - b)) < m + pad;
    });
}

/**
 * Los tramos que son la misma calle: { tramo → el primero de los suyos }. nudos.js le pone un vértice a cada cruce y la calle llega en cuadras;
 * antes venía de corrido. Se juntan los que siguen derecho en un cruce (cuatro brazos o más), con la misma clase y el mismo ancho: van para el
 * mismo lado, así que la mano izquierda de uno es la del otro.
 */
export function deCorrido(calles) {
  const nudo = (x, z) => Math.round(x * 20) + "," + Math.round(z * 20),
    en = new Map(),
    de = new Map();
  for (const r of calles) for (const k of [nudo(r[0], r[1]), nudo(r[2], r[3])]) en.has(k) ? en.get(k).push(r) : en.set(k, [r]);
  for (const primero of calles) {
    if (de.has(primero)) continue;
    de.set(primero, primero);
    // Para adelante y para atrás. Contra la recta entera, no contra el último: una curva hecha de a poco no es la misma cuadra.
    for (const fin of [2, 0]) {
      const [a, b] = [primero[2 - fin], primero[3 - fin]];
      for (let r = primero; r; ) {
        const [x, z] = [r[fin], r[fin + 1]],
          brazos = en.get(nudo(x, z));
        r = brazos.length > 3 && brazos.find((o) => {
          if (de.has(o) || o[5] !== primero[5] || Math.abs(o[4] - primero[4]) > 0.05 || nudo(o[2 - fin], o[3 - fin]) !== nudo(x, z)) return false;
          const [u, v] = [o[fin], o[fin + 1]],
            l = Math.hypot(u - a, v - b);
          return (x - a) * (u - x) + (z - b) * (v - z) > 0 && Math.abs((x - a) * (v - b) - (z - b) * (u - a)) < DERECHO * l;
        });
        if (r) de.set(r, primero);
      }
    }
  }
  return de;
}

/**
 * ¿Es un frente continuo? De metros de vereda (vale), con pared a menos de 13 m (hay), ya sobre la línea (enLinea), pisos de esas paredes y lo
 * construido alrededor (cov). Casi llena y, afuera de la Capital, con la mayoría ya sobre la línea (o de edificios).
 */
function continuo({ vale, hay, enLinea, pisos, cov }, capital) {
  if (!vale || !hay) return false;
  // Donde hay torres no quedan manzanas peladas: el satélite sólo vio las altas y Mar del Plata salía de prismas sueltos en el pasto.
  // Tienen que estar cerca de la línea: las de un complejo (Lugano, Fuerte Apache) están adentro del parque.
  if (pisos > 4 && hay / vale > 0.2 && enLinea / hay > 0.25) return true;
  // Lo construido alrededor sale de una grilla de 50 m y salta un par de centésimas según dónde cae: a la cuadra que ya está casi toda sobre la
  // línea (Trelew, patios grandes atrás) se le pide menos.
  const piso = capital ? 0.22 : hay / vale > 0.7 && enLinea / hay > 0.65 ? 0.25 : pisos > 2.6 && hay / vale > 0.65 ? 0.28 : 0.3;
  if (cov < piso) return false;
  if (capital) return hay / vale > 0.25;
  // El satélite dibuja cuadras enteras a 6 u 8 m de la línea, y debajo de los árboles no ve la mitad. Contra la foto aérea de las peores cuadras de
  // Mendoza, Mar del Plata, Córdoba, Rosario y Quilmes: casi llena y de edificios, o en una zona donde el 44 % es techo (contando la calle, que se lleva un cuarto), no
  // hay jardín al frente; y con edificios que en su mayoría ya están sobre la línea, lo que falta es lo que no se vio. Los chalets quedan abajo de eso.
  if (hay / vale > 0.65 && (pisos > 2.6 || cov > 0.44)) return true;
  if (hay / vale > 0.25 && pisos > 2.6 && enLinea / hay > 0.5) return true;
  return hay / vale > 0.45 && (enLinea / hay > 0.45 || (pisos > 2.6 && cov > 0.42));
}

/** Dos medidas en una: los metros se suman; los pisos van por metro con pared y lo construido, por metro de vereda. */
const sumar = (a, b) => ({
  vale: a.vale + b.vale,
  hay: a.hay + b.hay,
  enLinea: a.enLinea + b.enLinea,
  pisos: (a.pisos * a.hay + b.pisos * b.hay) / (a.hay + b.hay || 1),
  cov: (a.cov * a.vale + b.cov * b.vale) / (a.vale + b.vale || 1),
});

/**
 * Cierra los frentes de una tesela. De a pasos (yield) para repartirlo entre cuadros.
 * - calle(x, z, pad, ignorar): la calle que pasa a menos de pad, o nada (`overlaps` de world.js).
 * - uso(x, z): "libre" (plaza, vía, agua, un lugar hecho a mano: no se toca), "predio" (escuela, hospital, club: el
 *   hueco se cierra con reja) o nada.
 * - adentro(x, z): si el punto es de esta tesela (con margen).
 * - origen: la esquina de la tesela, para que salga lo mismo se cargue donde se cargue.
 * - capital: la Capital, donde casi no hay jardín al frente fuera de los barrios parque.
 * Devuelve { casas, lotes }: las casas llevadas a la línea y las que tapan los huecos (relleno), y los lotes sin
 * construir [{ tipo, p: [cuatro puntas, las dos primeras al frente], n: hacia la calle, seed }].
 */
export function* cerrarFrentes(entrada, calles, { calle, uso = () => null, adentro = () => true, capital = false, origen = [0, 0] }) {
  // Desde la esquina de la tesela: con las coordenadas del juego, que arrancan donde se carga, la misma cuadra se cerraba o no según de dónde se venía.
  const [ox, oz] = origen,
    sem = (x, z) => semilla(Math.round(x - ox), Math.round(z - oz)); // al metro: entre una carga y otra hay centímetros de diferencia
  const LINEA = lineaDe(capital);
  const casas = [];
  for (const h of entrada) {
    yield;
    for (const q of parcelar(h, (x, z) => calle(x, z, 1), sem)) casas.push(q.vertices === h.vertices ? { ...h, vertices: h.vertices.map((p) => [...p]) } : q);
  }
  const lotes = [];
  // Casas por celda de 32 m (por su caja) y lo construido en 150 m alrededor.
  const grilla = new Map(),
    masa = new Map();
  const anotar = (h) => {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of h.vertices) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
    for (let i = Math.floor((x0 - 9) / CELDA); i <= Math.floor((x1 + 9) / CELDA); i++)
      for (let j = Math.floor((z0 - 9) / CELDA); j <= Math.floor((z1 + 9) / CELDA); j++) {
        const k = i + "," + j;
        if (!grilla.has(k)) grilla.set(k, []);
        grilla.get(k).push(h);
      }
  };
  for (const h of casas) {
    anotar(h);
    const k = Math.floor((h.x - ox) / 50) + "," + Math.floor((h.z - oz) / 50);
    masa.set(k, (masa.get(k) || 0) + (h.area ??= Math.abs(superficie(h.vertices))));
  }
  yield;
  // Qué parte de cada celda cuenta. Del otro lado del borde de la tesela no se sabe qué hay, y como vacío dejaba abiertas las cuadras del borde. La
  // plaza o el río de enfrente tampoco dicen nada de la cuadra (Colón, Mar del Plata, a 170 m del centro); de su mismo lado sí: es una cancha o un club.
  const muestras = new Map(),
    muestra = (i, j) => {
      const k = i + "," + j;
      if (!muestras.has(k)) {
        const m = [];
        for (const u of [12.5, 37.5])
          for (const w of [12.5, 37.5]) {
            const a = ox + i * 50 + u,
              b = oz + j * 50 + w;
            if (adentro(a, b)) m.push([a, b, uso(a, b) === "libre"]);
          }
        muestras.set(k, m);
      }
      return muestras.get(k);
    };
  const lleno = (x, z, enfrente) => {
    const i = Math.floor((x - ox) / 50),
      j = Math.floor((z - oz) / 50);
    let s = 0,
      n = 0;
    for (let u = -1; u <= 1; u++)
      for (let w = -1; w <= 1; w++) {
        s += masa.get(i + u + "," + (j + w)) || 0;
        for (const [a, b, libre] of muestra(i + u, j + w)) if (!libre || !enfrente(a, b)) n++;
      }
    return s / (625 * Math.max(n, 12)); // con menos de tres celdas es puro azar
  };
  const tocadas = new Set(),
    turnoDe = new Map(), // casa → cuándo se tocó por última vez
    enteras = new Map(); // calle → sus cuadras
  for (const [r, primero] of deCorrido(calles)) enteras.has(primero) ? enteras.get(primero).push(r) : enteras.set(primero, [r]);
  // De a una calle y una mano: se miden todas sus cuadras y después se cierran, cada una si alcanza sola o si alcanza la calle. Mirando cuadra por
  // cuadra, en Mar del Plata quedaban abiertas 303 que de corrido se cerraban. Una calle por vez, y no todas medidas al principio: lo que
  // cerró la transversal en la esquina cuenta para ésta. Por lo mismo, al final se mira otra vez lo que quedó abierto: si no, dependía de qué
  // calle venía primero. Lo cerrado conserva su
  // primera medida, para que media avenida cerrada no arrastre a la otra media. Donde no hay casi nada, ni alrededor, la
  // calle no alcanza: es un lote de verdad.
  let turno = 0;
  const tocar = (h) => (tocadas.add(h), turnoDe.set(h, ++turno));
  const manos = [...enteras.values()].flatMap((cuadras) => [-1, 1].map((s) => ({ cuadras, s, medidas: new Map(), cerradas: new Set(), cierres: new Map() })));
  for (const vuelta of [0, 1]) for (const { cuadras, s, medidas, cerradas, cierres } of manos) {
    if (vuelta && cerradas.size === medidas.size) continue;
    let calleEntera = { vale: 0, hay: 0, enLinea: 0, pisos: 0, cov: 0 };
    for (const cerrar of [false, true]) for (const r of cuadras) {
      const [x, z, u, w, ancho, clase] = r,
        L = Math.hypot(u - x, w - z);
      if (!CALLES.has(clase) || L < 9 || r.bridge || r.ramp || ((r.start || r.end) && !r.lisa) || r.private || r.dirt || r.foso || r.quinta) continue;
      const dx = (u - x) / L,
        dz = (w - z) / L;
      yield;
      if (r.facing?.[s < 0 ? 0 : 1] || r.island === s) continue;
      const medida = medidas.get(r);
      if (cerradas.has(r)) {
        if (!cerrar) calleEntera = sumar(calleEntera, medida);
        continue;
      }
      if (cerrar && !(medida && (!medida.vale || continuo(medida, capital) || ((medida.hay > 0.1 * medida.vale || medida.cov > 0.4) && continuo(calleEntera, capital))))) continue;
      const P = (t, o) => [x + t * dx - s * (ancho / 2 + o) * dz, z + t * dz + s * (ancho / 2 + o) * dx],
        T = ([a, b]) => (a - x) * dx + (b - z) * dz,
        O = ([a, b]) => s * ((b - z) * dx - (a - x) * dz) - ancho / 2;
      const [mx, mz] = P(L / 2, 10),
        cov = lleno(mx, mz, (a, b) => O([a, b]) < 0);
      if (cov < (capital ? 0.22 : 0.12)) continue;
      const n = Math.ceil(L),
        cerca = new Set();
      for (let t = 0; t <= L; t += 14)
        for (const o of [4, 16]) {
          const [a, b] = P(t, o);
          for (const h of grilla.get(Math.floor(a / CELDA) + "," + Math.floor(b / CELDA)) || []) cerca.add(h);
        }
      // En la segunda mirada, lo que no tiene cerca ninguna casa tocada desde entonces mide lo mismo.
      if (!cerrar && medida && ![...cerca].some((h) => turnoDe.get(h) > medida.turno)) {
        calleEntera = sumar(calleEntera, medida);
        continue;
      }
      // Lo primero que se encuentra desde la calle en cada metro.
      const mirar = () => {
        const fondo = new Float64Array(n + 1).fill(99),
          quien = new Array(n + 1);
        for (const h of cerca) {
          const v = h.vertices.map((p) => [T(p), O(p)]);
          for (let k = 0; k < v.length; k++) {
            let [a, b] = v[k],
              [c, d] = v[(k + 1) % v.length];
            if (a > c) [a, b, c, d] = [c, d, a, b];
            for (let t = Math.max(0, Math.ceil(a)); t <= Math.min(n, c); t++) {
              const o = c - a < 1e-6 ? Math.min(b, d) : b + ((d - b) * (t - a)) / (c - a);
              if (o > -1 && o < fondo[t]) (fondo[t] = o), (quien[t] = h);
            }
          }
        }
        return { fondo, quien };
      };
      let { fondo, quien } = mirar();
      // Donde no hay frente: la transversal con su vereda, o lo que no es de casas.
      // Es siempre lo mismo: se pregunta una vez por cuadra.
      let cierre = cierres.get(r);
      if (!cierre) {
        cierres.set(r, (cierre = new Uint8Array(n + 1)));
        for (let t = 0; t <= n; t++) {
          const [a, b] = P(t, LINEA + 0.3);
          if (!adentro(a, b) || calle(a, b, 2.85, r)) cierre[t] = 1;
          else {
            // A 12 m, sólo lo libre: con vereda ancha la plaza empieza a 11 (Independencia, Mendoza) y se le hacían casas en el borde. Un colegio a esa
            // distancia sí tiene su pared en la línea.
            const que = uso(...P(t, 7)) || uso(a, b) || (uso(...P(t, 12)) === "libre" && "libre");
            if (que) cierre[t] = que === "predio" ? 2 : 1;
          }
        }
      }
      let vale = 0,
        hay = 0,
        enLinea = 0,
        pisos = 0;
      const alturas = [];
      for (let t = 0; t <= n; t++) {
        if (cierre[t]) continue;
        vale++;
        if (fondo[t] < 13) {
          hay++;
          if (fondo[t] < LINEA + 2.2) enLinea++;
          pisos += quien[t].h / 3.2;
          if (t % 3 === 0) alturas.push(quien[t].h);
        }
      }
      if (!cerrar) {
        const m = { vale, hay, enLinea, pisos: pisos / (hay || 1), cov, turno };
        medidas.set(r, m);
        calleEntera = sumar(calleEntera, m);
        continue;
      }
      cerradas.add(r);
      if (!vale) {
        rejas();
        continue;
      }
      const lim = capital ? 9 : cov > 0.45 ? 6 : 3.5;
      // 1. Cada casa a la línea: se corre su pared del frente, la que está sobre la vereda para atrás y la hundida para adelante.
      for (const h of new Set(quien)) {
        if (!h || h.canopy || h.box || h.villa || h.zone === "industrial" || uso(h.x, h.z)) continue;
        const v = h.vertices.map((p) => [T(p), O(p)]),
          min = Math.min(...v.map((p) => p[1])),
          max = Math.max(...v.map((p) => p[1]));
        if (max < LINEA + 3.5) continue;
        let k0 = -1,
          mejor = 1.8;
        for (let k = 0; k < v.length; k++) {
          const [a, b] = v[k],
            [c, d] = v[(k + 1) % v.length],
            l = Math.abs(c - a),
            q = l - 2 * ((b + d) / 2 - min);
          if (Math.abs(d - b) < 0.5 * l && q > mejor) (mejor = q), (k0 = k);
        }
        if (k0 < 0) continue;
        const k1 = (k0 + 1) % v.length,
          o = (v[k0][1] + v[k1][1]) / 2;
        if (o > LINEA + lim) continue;
        const [a, c] = [Math.min(v[k0][0], v[k1][0]), Math.max(v[k0][0], v[k1][0])];
        // Que en el medio no haya otra cosa.
        let libre = true;
        for (let t = Math.ceil(a); t <= c && libre; t++) if (t >= 0 && t <= n && (cierre[t] || (quien[t] !== h && fondo[t] < o - 0.3))) libre = false;
        if (!libre) continue;
        (h.previas ||= []).push(h.vertices.map((p) => [...p]));
        for (let k = 0; k < v.length; k++)
          if (k === k0 || k === k1 || v[k][1] < LINEA) h.vertices[k] = P(v[k][0], LINEA);
        tocar(h);
      }
      // 2. Tramos ocupados de la línea y huecos entre uno y otro.
      const frentes = [];
      for (const h of cerca) {
        const v = h.vertices.map((p) => [T(p), O(p)]);
        for (let k = 0; k < v.length; k++) {
          const p = v[k],
            q = v[(k + 1) % v.length];
          if (Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > L) continue;
          if (Math.max(p[1], q[1]) > LINEA + 2.6 || Math.min(p[1], q[1]) < -1 || Math.abs(p[0] - q[0]) < 0.3) continue;
          const m = p[0] < q[0] ? [k, (k + 1) % v.length] : [(k + 1) % v.length, k];
          frentes.push({ a: Math.max(0, Math.min(p[0], q[0])), b: Math.min(L, Math.max(p[0], q[0])), h, m });
        }
      }
      for (let t = 0; t <= n; t++) if (cierre[t]) frentes.push({ a: t - 0.5, b: t + 0.5, cierre: 1 });
      frentes.sort((p, q) => p.a - q.a);
      ({ fondo, quien } = mirar());
      const correr = (f, punta, t) => {
        // La punta del frente que está sobre la línea se corre a lo largo; un poco alcanza para tapar la rendija.
        const k = f.m[punta],
          p = f.h.vertices[k];
        if (Math.abs(O(p) - LINEA) > 0.05) return false;
        (f.h.previas ||= []).push(f.h.vertices.map((p) => [...p]));
        f.h.vertices[k] = P(t, LINEA);
        tocar(f.h);
        return true;
      };
      let ult = { a: -1, b: 0, borde: 1 };
      for (const f of [...frentes, { a: L, b: L + 1, borde: 1 }]) {
        const g = f.a - ult.b;
        if (g > 0.12) {
          if (g < 3.2 && !(ult.borde && f.borde)) {
            const m = ult.h && f.h ? ult.b + g / 2 : ult.h ? f.a : ult.b;
            const i = ult.h && correr(ult, 1, m),
              d = f.h && correr(f, 0, m);
            // Una sola de las dos llega: que la otra mitad no quede abierta.
            if (ult.h && f.h && i !== d && g < 2.2) i ? correr(ult, 1, f.a) : correr(f, 0, ult.b);
          } else if (g >= 3.2) hueco(ult.b, f.a, ult.cierre || ult.borde, f.cierre || f.borde);
        }
        if (f.b > ult.b) ult = f;
      }
      rejas();
      // Un hueco de la línea, partido en lotes: casi todos casas y edificios como los de la cuadra; alguno, tapia,
      // playón de estacionamiento u obra.
      // e0 y e1: si de ese lado está la esquina.
      function hueco(a, b, e0, e1) {
        const seed0 = sem(...P((a + b) / 2, 5)),
          tipico = alturas.length ? alturas[pick(seed0, 303, alturas.length)] : 6;
        const ws = anchos(b - a, seed0, tipico / 3.1);
        let t = a;
        ws.forEach((ww, i) => {
          const t0 = t,
            t1 = (t += ww);
          let o1 = HONDO;
          for (let q = Math.max(0, Math.ceil(t0 + 0.4)); q <= Math.min(n, t1 - 0.4); q++) o1 = Math.min(o1, fondo[q] - 0.15);
          for (const [tt, oo] of [[t0 + 0.4, o1], [(t0 + t1) / 2, o1], [t1 - 0.4, o1], [(t0 + t1) / 2, (LINEA + o1) / 2]])
            while (o1 > LINEA + 2 && (calle(...P(tt, Math.min(oo, o1)), 1.2, r) || uso(...P(tt, Math.min(oo, o1))) || !adentro(...P(tt, Math.min(oo, o1))))) o1 -= 1.5;
          const D = o1 - LINEA,
            seed = sem(...P((t0 + t1) / 2, 6)),
            q = pick(seed, 304, 100),
            p = [P(t0, LINEA), P(t1, LINEA), P(t1, Math.max(o1, LINEA + 0.6)), P(t0, Math.max(o1, LINEA + 0.6))];
          const lote = (tipo) => lotes.push({ tipo, p, n: [s * dz, -s * dx], seed, x: (p[0][0] + p[2][0]) / 2, z: (p[0][1] + p[2][1]) / 2 });
          // Con un edificio pegado atrás no se cierra nada: la tapia le tapaba el frente. En la esquina, menos: ahí está su
          // ochava (Yrigoyen y Rivadavia, Quilmes: un paredón cruzado sobre la vereda) o la de la casa que va a ir.
          const esquina = (i === 0 && e0) || (i === ws.length - 1 && e1);
          if (D < (esquina ? 5 : 2.1) || D * ww < 10) return;
          if (!esquina && ww > 6.5 && D > 8 && q < 5) return lote("playon");
          if (!esquina && ww > 6.5 && D > 7 && q < 8) return lote("obra");
          if (!esquina && q < 13) return lote("tapia");
          const alto = alturas.length ? Math.min(alturas[pick(seed, 305, alturas.length)], alturas[pick(seed, 307, alturas.length)]) : 3.4 + 3.1 * pick(seed, 306, 2);
          const f = Math.max(1, Math.min(Math.round(alto / 3.1), D < 5 ? 2 : D < 8 ? 5 : 14)),
            [cx, cz] = medio(p);
          const h = { vertices: p, x: cx, z: cz, h: f * 3.1 + 0.4, area: Math.abs(superficie(p)), coverage: cov, known: true, relleno: true, towers: false };
          casas.push(h);
          tocar(h);
          cerca.add(h);
          anotar(h);
        });
      }
      // Escuela, hospital, club: reja sobre la línea donde no hay edificio.
      function rejas() {
        let a = null;
        for (let t = 0; t <= n + 1; t++) {
          const si = t <= n && cierre[t] === 2 && fondo[t] > LINEA + 1.5;
          if (si && a === null) a = t;
          if (!si && a !== null) {
            for (let q = a; q < t - 1; q += 12) {
              const e = Math.min(t - 1, q + 12);
              if (e - q > 1) lotes.push({ tipo: "reja", p: [P(q, LINEA), P(e, LINEA), P(e, LINEA + 0.6), P(q, LINEA + 0.6)], n: [s * dz, -s * dx], seed: sem(...P(a, 3)), x: P((q + e) / 2, LINEA)[0], z: P((q + e) / 2, LINEA)[1] });
            }
            a = null;
          }
        }
      }
    }
  }
  // Red: ninguna pared nueva o corrida puede quedar en la vereda ni en la calzada de otra calle (cruces en diagonal, bocas de
  // peatonal, calles que se angostan). La casa corrida vuelve a donde estaba sana; lo que se agregó se saca.
  const pisa = (v, pad) => {
    for (let k = 0; k < v.length; k++) {
      const [a, b] = v[k],
        [c, d] = v[(k + 1) % v.length],
        m = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 1.5));
      for (let i = 0; i < m; i++) if (calle(a + ((c - a) * i) / m, b + ((d - b) * i) / m, pad)) return true;
    }
    return false;
  };
  const sobran = new Set();
  for (const h of tocadas) {
    yield;
    if (!pisa(h.vertices, VEREDA)) continue;
    // En una esquina la corren dos calles: si la segunda la metió en la vereda, vale lo que había hecho la primera.
    const sana = h.previas?.findLast((v) => !pisa(v, VEREDA));
    if (sana) {
      h.vertices = sana;
      continue;
    }
    if (h.relleno) sobran.add(h);
    else if (h.previas) h.vertices = h.previas[0];
    delete h.previas;
    tocadas.delete(h);
  }
  for (const h of tocadas) delete h.previas;
  if (sobran.size) casas.splice(0, casas.length, ...casas.filter((h) => !sobran.has(h)));
  for (let k = lotes.length - 1; k >= 0; k--) if (pisa(lotes[k].p, VEREDA)) lotes.splice(k, 1);
  // 3. La ochava: la punta que da a dos calles se corta a 45°.
  for (const h of tocadas) {
    yield;
    const v = h.vertices,
      n = v.length,
      s = Math.sign(superficie(v)) || 1;
    if (n > 8 || h.canopy) continue;
    const lado = v.map(([a, b], k) => {
      const [c, d] = v[(k + 1) % n],
        L = Math.hypot(c - a, d - b) || 1;
      return [(c - a) / L, (d - b) / L, L];
    });
    const out = [];
    for (let k = 0; k < n; k++) {
      const [ux, uz, L1] = lado[(k + n - 1) % n],
        [wx, wz, L2] = lado[k],
        [x, z] = v[k],
        dot = ux * wx + uz * wz,
        giro = (ux * wz - uz * wx) * s;
      // Convexa, entre 50 y 130 grados, con dos lados largos y calle afuera de los dos.
      const esquina = giro > 0.6 && Math.abs(dot) < 0.65 && L1 > 6.5 && L2 > 6.5 &&
        calle(x + s * uz * 4.2 - ux * 2, z - s * ux * 4.2 - uz * 2, 0.6) && calle(x + s * wz * 4.2 + wx * 2, z - s * wx * 4.2 + wz * 2, 0.6);
      if (esquina) out.push([x - ux * OCHAVA, z - uz * OCHAVA], [x + wx * OCHAVA, z + wz * OCHAVA]);
      else out.push(v[k]);
    }
    if (out.length > n) (h.vertices = out), (h.ochava = true);
    [h.x, h.z] = medio(h.vertices);
    h.area = Math.abs(superficie(h.vertices));
  }
  return { casas, lotes };
}
