// Los edificios del centro porteño, sin three ni navegador (district.worker.js y las pruebas): qué tipología le toca a cada
// huella según la altura, la calle y una semilla que sale de su posición; qué caras dan a la calle, cuáles son contrafrente y
// cuáles medianera; ochavas y retiros. Metros relativos al Obelisco: x al este, z al sur.
// Medidas de fotos de Commons (Corrientes y Callao, Talcahuano, Diagonal Norte, Av. de Mayo): piso de 3,7 m en el
// academicista y 2,85 en los departamentos de los 60, un vano cada 2,9 a 3,5 m, basamento de 4 a 4,6 m.
export const ACADEMICISTA = 1,
  RACIONALISTA = 2,
  DEPARTAMENTOS = 3,
  VIDRIO = 4,
  BAJO = 5,
  LADRILLO = 6;
// Material de cada cara (skin.z; lo lee centro-muros.js). 1 a 6: el frente de cada tipología, de la planta baja para arriba.
export const LISO = 0,
  CONTRAFRENTE = 7,
  MEDIANERA = 8,
  LOCALES_LEJOS = 9,
  ATLAS = 10,
  ATLAS_LUZ = 11,
  HIERRO = 12,
  BALAUSTRES = 13,
  PIZARRA = 14,
  AZOTEA = 15,
  FUME = 16,
  CHAPA = 17;
// pb: planta baja; piso: de losa a losa; vano: ancho de cada módulo de ventanas.
export const MEDIDAS = {
  [ACADEMICISTA]: { pb: 4.6, piso: 3.75, vano: 2.9 },
  [RACIONALISTA]: { pb: 4.1, piso: 3.2, vano: 3.2 },
  [DEPARTAMENTOS]: { pb: 3.6, piso: 2.85, vano: 3.5 },
  [VIDRIO]: { pb: 4.6, piso: 3.6, vano: 1.5 },
  [BAJO]: { pb: 4.2, piso: 4, vano: 3.1 },
  [LADRILLO]: { pb: 3.6, piso: 2.85, vano: 3.5 },
};
// Ejes de las calles con carácter propio (OSM): deciden la tipología y los comercios. La geometría de la calle la pone world.js.
export const CALLES = {
  corrientes: [[-1349, 90], [-859, 73], [-450, 32], [-155, 9], [35, -10], [712, -53], [1228, -97]],
  mayo: [[-642, 595], [-295, 622], [-4, 596], [512, 551], [750, 525]],
  diagonal: [[51, 30], [276, 175], [604, 385], [741, 473]],
  florida: [[566, -828], [570, -690], [586, -44], [608, 473]],
  // La City: bancos y compañías de seguros con columnas (Reconquista, San Martín y Bartolomé Mitre).
  reconquista: [[850, -60], [868, 470]],
  sanmartin: [[709, -60], [726, 473]],
  mitre: [[300, 362], [868, 318]],
  lavalle: [[-720, -78], [-328, -115], [53, -136], [519, -161], [1019, -201]],
  // Alem y Paseo Colón: las recovas van en la vereda oeste.
  bajo: [[766, -1018], [920, -734], [980, -577], [1019, -204], [1070, 75], [1091, 245], [1099, 574], [1131, 700], [1112, 1097]],
};
/** Distancia de un punto a una de esas calles. */
export function aCalle(nombre, x, z) {
  let d = Infinity;
  const l = CALLES[nombre];
  for (let k = 1; k < l.length; k++) {
    const [ax, az] = l[k - 1],
      ux = l[k][0] - ax,
      uz = l[k][1] - az,
      t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t));
  }
  return d;
}
/** Azar con semilla (mulberry32), igual en todas las PC: sale de la posición en decímetros. */
export function azar(x, z) {
  let s = (Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const elegir = (r, pesos) => {
  let t = r * pesos.reduce((s, [, p]) => s + p, 0);
  for (const [v, p] of pesos) if ((t -= p) < 0) return v;
  return pesos[0][0];
};
/** Tipología según la altura (m), el lugar y un número al azar. */
/** ¿Da a una calle de bancos? El centro de la huella, a menos de 24 m del eje. */
export const enCity = (x, z) => aCalle("reconquista", x, z) < 24 || aCalle("sanmartin", x, z) < 24 || aCalle("mitre", x, z) < 24;
export function tipologia(h, x, z, r) {
  if (h < 9.5) return elegir(r, [[BAJO, 74], [RACIONALISTA, 26]]);
  // Av. de Mayo y las diagonales se hicieron de un tirón, con ordenanza de altura y estilo.
  if (h < 46 && (aCalle("mayo", x, z) < 42 || aCalle("diagonal", x, z) < 45)) return elegir(r, [[ACADEMICISTA, 78], [RACIONALISTA, 17], [VIDRIO, 5]]);
  if (h > 11 && h < 46 && enCity(x, z)) return elegir(r, [[ACADEMICISTA, 58], [RACIONALISTA, 26], [VIDRIO, 16]]);
  // Catalinas y el Bajo: las torres son de vidrio.
  if (h > 44 && x > 620 && z < -330) return elegir(r, [[VIDRIO, 78], [DEPARTAMENTOS, 12], [RACIONALISTA, 10]]);
  if (h < 20) return elegir(r, [[ACADEMICISTA, 38], [RACIONALISTA, 34], [DEPARTAMENTOS, 18], [LADRILLO, 4], [VIDRIO, 6]]);
  return elegir(r, [[ACADEMICISTA, h < 42 ? 24 : 0], [RACIONALISTA, 29], [DEPARTAMENTOS, 24], [LADRILLO, 5], [VIDRIO, 18]]);
}
// Símil piedra gris o beige (medianas de las fotos: 166,154,140 · 166,162,161 · 155,140,97 en sRGB), en lineal.
const TONOS = [[0.43, 0.385, 0.33], [0.47, 0.45, 0.42], [0.5, 0.45, 0.385], [0.38, 0.36, 0.335], [0.55, 0.52, 0.47], [0.43, 0.37, 0.3]];
const TONOS_BAJO = [[0.55, 0.5, 0.41], [0.52, 0.42, 0.27], [0.5, 0.36, 0.29], [0.42, 0.45, 0.42], [0.58, 0.56, 0.52], [0.36, 0.4, 0.44]];
export function tono(tipo, r1, r2) {
  const l = tipo === BAJO ? TONOS_BAJO : TONOS,
    c = tipo === LADRILLO ? [0.42, 0.42, 0.4] : tipo === VIDRIO ? [0.26, 0.28, 0.29] : l[Math.floor(r1 * l.length)];
  return c.map((v) => v * (0.82 + 0.3 * r2));
}
const areaCon = (ring) => {
  let A = 0;
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    A += a[0] * b[1] - b[0] * a[1];
  }
  return A / 2;
};
export const superficie = (ring) => Math.abs(areaCon(ring));
/**
 * El contorno limpio y girando siempre para el mismo lado: el afuera de (a, b) es (-dz, dx). Saca los puntos repetidos y los que
 * están sobre la recta de sus vecinos (a menos de 20 cm): clipRing parte cada 2 m las caras que cruzan una calle y cada frente
 * quedaba en diez pedacitos, sin lugar para una ventana entera.
 */
export function orientar(ring) {
  const out = ring.slice();
  for (let k = 0, quietos = 0; out.length > 3 && quietos < out.length; ) {
    k %= out.length;
    const a = out[(k + out.length - 1) % out.length],
      p = out[k],
      b = out[(k + 1) % out.length],
      ux = b[0] - a[0],
      uz = b[1] - a[1],
      L = Math.hypot(ux, uz) || 1e-6,
      lado = Math.abs((p[0] - a[0]) * uz - (p[1] - a[1]) * ux) / L,
      t = ((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / L;
    if (Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.3 || (lado < 0.2 && t > -0.2 && t < L + 0.2)) {
      out.splice(k, 1);
      quietos = 0;
    } else {
      k++;
      quietos++;
    }
  }
  return areaCon(out) > 0 ? out.reverse() : out;
}
export function caras(ring) {
  return ring.map((a, k) => {
    const b = ring[(k + 1) % ring.length],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6,
      tx = (b[0] - a[0]) / len,
      tz = (b[1] - a[1]) / len;
    return { a, b, len, tx, tz, nx: -tz, nz: tx };
  });
}
/** Cuánto se mueve cada esquina para que la cara k quede corrida d[k] metros para afuera (ingletes). */
export function ingletes(caras, d) {
  return caras.map((c, k) => {
    const j = (k + caras.length - 1) % caras.length,
      p = caras[j],
      det = p.nx * c.nz - p.nz * c.nx;
    if (Math.abs(det) < 0.25) {
      const m = Math.abs(d[k]) > Math.abs(d[j]) ? d[k] : d[j];
      return [c.nx * m, c.nz * m];
    }
    return [(d[j] * c.nz - d[k] * p.nz) / det, (d[k] * p.nx - d[j] * c.nx) / det];
  });
}
/** Contorno corrido (negativo, para adentro) o null si se cruza o queda una lonja. */
export function correr(ring, lista, d) {
  const w = ingletes(lista, d),
    out = ring.map((p, k) => [p[0] + w[k][0], p[1] + w[k][1]]);
  for (let k = 0; k < out.length; k++) {
    const a = out[k],
      b = out[(k + 1) % out.length];
    if ((b[0] - a[0]) * lista[k].tx + (b[1] - a[1]) * lista[k].tz < 0.3) return null;
  }
  return superficie(out) < superficie(ring) * 0.4 ? null : out;
}
export function adentro(ring, x, z) {
  let si = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) si = !si;
  }
  return si;
}
export const CALLE = 0,
  FONDO = 1,
  PARED = 2;
/**
 * Los tramos de cada cara: { s0, s1 (m desde a), tipo: CALLE | FONDO | PARED, base: hasta qué altura la tapa el vecino }.
 * alto(x, z): altura del edificio vecino en ese punto, 0 si no hay; via(x, z, c): metros hasta la vereda de la calle de adelante
 * (Infinity si no hay).
 * Medianera es la cara con un vecino pegado (a 0,5 o 1,5 m); fondo, la que tiene otro edificio enfrente a menos de 9 m.
 */
export function tramos(c, alto, via) {
  const n = Math.max(1, Math.min(10, Math.round(c.len / 4))),
    out = [];
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * c.len,
      x = c.a[0] + c.tx * s,
      z = c.a[1] + c.tz * s,
      en = (d) => alto(x + c.nx * d, z + c.nz * d),
      tapa = (q) => {
        const u = x + c.tx * q,
          w = z + c.tz * q;
        return Math.max(alto(u + c.nx * 0.5, w + c.nz * 0.5), alto(u + c.nx * 1.5, w + c.nz * 1.5));
      };
    // Lo que tapa el vecino, en el medio y en las dos puntas del tramo: con el medio solo, el costado de una torre que
    // sobresale 2 m del de al lado no se dibujaba y quedaba una rendija por la que se veía el fondo (Av. Santa Fe).
    const medio = tapa(0);
    let base = medio;
    if (base) base = Math.min(base, tapa((0.46 * c.len) / n), tapa((-0.46 * c.len) / n));
    let tipo = PARED;
    if (!medio) {
      const v = via(x, z, c);
      // Con calle adelante es frente si no hay nada en el medio; sin calle (peatonales, plazas), si está despejado.
      if (v < Infinity) tipo = (v > 4 && en(4)) || (v > 8 && en(8)) || (v > 12 && en(12)) ? FONDO : CALLE;
      else tipo = en(5) || en(9) || en(14) || en(20) || en(27) ? FONDO : CALLE;
    }
    const u = out.at(-1);
    if (u && u.tipo === tipo && Math.abs(u.base - base) < 1) {
      u.s1 = ((i + 1) / n) * c.len;
      u.base = Math.min(u.base, base);
    } else out.push({ s0: (i / n) * c.len, s1: ((i + 1) / n) * c.len, tipo, base });
  }
  return out;
}
/** Ochava: en la esquina de dos calles la línea municipal se corta; acá, a 2,8 m de cada lado. */
export function ochavar(ring, lista, frente) {
  const out = [],
    n = ring.length;
  let alguna = false;
  for (let k = 0; k < n; k++) {
    const j = (k + n - 1) % n,
      p = lista[j],
      c = lista[k],
      giro = p.tx * c.tz - p.tz * c.tx;
    if (frente[j] && frente[k] && p.len > 7 && c.len > 7 && giro < -0.75) {
      out.push([ring[k][0] - p.tx * 2.8, ring[k][1] - p.tz * 2.8], [ring[k][0] + c.tx * 2.8, ring[k][1] + c.tz * 2.8]);
      alguna = true;
    } else out.push(ring[k]);
  }
  return alguna ? out : null;
}
