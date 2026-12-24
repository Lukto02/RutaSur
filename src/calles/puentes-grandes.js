// Puentes navegables grandes: a qué altura del agua va el tablero, con el gálibo real, y por dónde se corta un puente largo
// para que las dos teselas de un borde le den la misma altura. Sin three.js ni navegador (puentes-grandes.test.js).
//
// La regla general (rasante.js: 6,2 m por piso sobre la recta entre las dos puntas) alcanza para un paso sobre una calle. En
// Zárate dejaba el tablero a 9 m del agua, cuando por abajo pasan barcos de ultramar. Acá cada puente de la tabla tiene un
// perfil que depende sólo de la distancia al medio de la luz navegable (`d`, en metros) y de qué lado: una cresta en parábola,
// una pendiente pareja hasta el viaducto bajo o el estribo, y otra curva al pie. Al salir de la posición y no de la red
// cargada, todas las teselas dan lo mismo.
//
//   lat, lon    medio de la luz navegable; rumbo: a lo largo del puente, hacia el lado B
//   luz         distancia entre las dos pilas del medio (ahí no van pilas)
//   alto        de la calzada al agua en el medio: el gálibo publicado más 3 m de viga
//   pend        pendiente de los accesos; cresta: largo de media curva de arriba
//   cota        nivel del agua en el juego en ese lugar (survey/puentes-agua.mjs)
//   bajo, fin   de cada lado [A, B]: altura sobre el agua del viaducto bajo o del estribo, y a cuántos metros termina
//   costado     tramos de compensación al lado de la luz, también sin pilas (0)
//   manos       dos manos que OSM dibuja más juntas que su ancho: cuánto se corre cada una hacia su derecha y el ancho (m)
//   tren        vía al costado: hasta dónde comparte el tablero de cada lado y con qué pendiente baja después; rojo: la viga del tramo principal (puentes-tren.js)
//   clases      calles del mapa que van por el puente; pilas: metros entre pilas del viaducto alto
const RAD = Math.PI / 180;
export const GRANDES = [
  {
    id: "mitre", lat: -34.103256, lon: -59.002597, rumbo: 13.5, luz: 330, alto: 53, pend: 0.032, cresta: 300, cota: 2.55,
    bajo: [31.3, 7.5], fin: [1488, 2013], clases: ["trunk"], costado: 110, pilas: 60, manos: { corre: 1, ancho: 8 }, tren: { comun: [275, 275], pend: 0.016, rojo: true },
    fuente: "Es Wikipedia (330 m de luz, 110 a cada lado, 50 m de alto, torres a 122 m del agua, viaductos de 1.214 y 1.735 m); OSM w1135991343",
  },
  {
    id: "urquiza", lat: -33.910135, lon: -58.884973, rumbo: 61.1, luz: 330, alto: 53, pend: 0.032, cresta: 300, cota: -0.23,
    bajo: [10, 10], fin: [2022, 1911], clases: ["trunk"], costado: 110, pilas: 60, manos: { corre: 2, ancho: 8 }, tren: { comun: [275, 275], pend: 0.016, rojo: true },
    fuente: "Igual que el Mitre (Es Wikipedia); pilones OSM w825055398 y w825055399",
  },
  {
    id: "rosario-victoria", lat: -32.870121, lon: -60.685593, rumbo: 81.1, luz: 350, alto: 57, pend: 0.03, cresta: 200, cota: 3.78,
    bajo: [28, 9], fin: [1430, 2688], clases: ["motorway"], costado: 110, pilas: 60,
    fuente: "Pliego de la obra: 50,30 m libres sobre la cota de creciente de 7,63 m (santafe.gob.ar); luz de 350 m; pilones OSM w368369442 y w368369457",
  },
  {
    id: "belgrano", lat: -27.47019, lon: -58.86004, rumbo: 135, luz: 245, alto: 39, pend: 0.035, cresta: 130, cota: 42.75,
    bajo: [11.5, 20.8], fin: [1282, 925], clases: ["trunk"], pilas: 50,
    fuente: "Gálibo de 36,92 m (argentina.gob.ar, resumen ejecutivo del segundo puente Chaco-Corrientes)",
  },
  {
    id: "san-martin", lat: -33.10057, lon: -58.24845, rumbo: 169.5, luz: 222, alto: 45, pend: 0.032, cresta: 130, cota: -0.25,
    bajo: [8.5, 25], fin: [2635, 800], clases: ["trunk"], pilas: 71,
    fuente: "CARU, Informe de Inventario 2010: 45 m de gálibo máximo y 40 mínimo, 3.408 m de largo, viaducto argentino de 2.353 m con tramos de 71 m; luz de 222 m",
  },
  {
    id: "artigas", lat: -32.26476, lon: -58.10028, rumbo: 92, luz: 140, alto: 37, pend: 0.035, cresta: 110, cota: 1.75,
    bajo: [9, 17.6], fin: [1735, 635], clases: ["trunk"], pilas: 46,
    fuente: "Es Wikipedia: 34 m de gálibo, luces de 97,5 + 140 + 97,5 m y 44 tramos de 46 (34 argentinos y 10 uruguayos)",
  },
  {
    // Sin gálibo publicado: los 25 m de tablero salen de las proporciones en fotos (torres de 88 m sobre el agua).
    id: "san-roque", lat: -27.36921, lon: -55.86187, rumbo: 66.2, luz: 330, alto: 30, pend: 0.03, cresta: 200, cota: 79.75,
    bajo: [7, 27.9], fin: [2009, 667], clases: ["trunk"], costado: 115, pilas: 55, tren: { comun: [2005, 660], pend: 0.015 },
    fuente: "Luz de 330 m (Structurae); pilones OSM n624127331 y n3211892940; altura estimada: la barranca de Encarnación está a 24 m del agua y no hay gálibo publicado",
  },
  {
    id: "avellaneda", lat: -34.63801, lon: -58.35576, rumbo: 134, luz: 80, alto: 23.5, pend: 0.045, cresta: 60, cota: 20.6,
    bajo: [7.6, 7.6], fin: [508, 725], clases: ["secondary"], pilas: 30,
    fuente: "21 m de gálibo con el tramo cerrado (Grace's Guide, Nicolas Avellaneda Lifting Bridge)",
  },
];

const porId = new Map(GRANDES.map((g) => [g.id, g]));
/** Nivel del agua en el juego bajo ese puente: el cero de los modelos de hitos/. */
export const cotaDe = (id) => porId.get(id).cota;
/** Altura de la calzada sobre el agua a `s` metros del medio (negativo: lado A). */
export function tablero(g, s) {
  if (typeof g === "string") g = porId.get(g);
  const d = Math.abs(s),
    bajo = g.bajo[s < 0 ? 0 : 1],
    y = g.alto - (d < g.cresta ? (g.pend * d * d) / (2 * g.cresta) : g.pend * (d - g.cresta / 2)),
    k = g.pend * PIE; // al pie, una parábola de PIE metros a cada lado
  return y > bajo + k ? y : y < bajo - k ? bajo : bajo + (y - bajo + k) ** 2 / (4 * k);
}
const PIE = 70;
/** Altura del riel sobre el agua: la de la calzada mientras comparten el tablero; después, su propia pendiente. */
export function riel(g, s) {
  const { comun, pend } = g.tren,
    c = comun[s < 0 ? 0 : 1],
    d = Math.abs(s);
  return d <= c ? tablero(g, s) : Math.max(1.5, tablero(g, Math.sign(s) * c) - pend * (d - c));
}
/** Distancias al medio donde el perfil dobla: ahí el tramo se parte (entre nudos la rasante es recta). */
export function cortes(g) {
  const out = [];
  for (let d = 20; d < g.cresta + 30; d += 40) out.push(d);
  for (const bajo of new Set(g.bajo)) {
    const pie = (g.alto - bajo) / g.pend + g.cresta / 2;
    for (let d = pie - PIE; d <= pie + PIE + 1; d += 35) if (d > out[0] + 30) out.push(d);
  }
  if (g.manos) out.push(...g.fin.map((f) => f - 150)); // donde empiezan a separarse las manos
  return [...new Set(out)].sort((a, b) => a - b).filter((d, i, l) => !i || d - l[i - 1] > 8);
}

/** Los de la tabla en el mundo cargado. pon(lat, lon) → [x, z]; k: unidades del mundo por metro. */
export class PuentesGrandes {
  constructor(pon, cerca = () => true, lista = GRANDES) {
    this.lista = lista
      .map((g) => {
        const [x, z] = pon(g.lat, g.lon);
        return { g, x, z, ux: Math.sin(g.rumbo * RAD), uz: -Math.cos(g.rumbo * RAD), cortes: cortes(g), R: Math.max(...g.fin) + 60 };
      })
      .filter((p) => cerca(p.x, p.z, p.R));
  }
  /** El puente al que pertenece el punto de una calle de esa clase, o null: { p, s } con s, los metros desde el medio. */
  en(x, z, clase) {
    for (const p of this.lista) {
      if (!p.g.clases.includes(clase)) continue;
      const a = x - p.x,
        b = z - p.z,
        d = Math.hypot(a, b),
        lado = a * p.ux + b * p.uz < 0 ? 0 : 1;
      if (d < p.g.fin[lado] + 25) return { p, s: lado ? d : -d, d, estribo: d > p.g.fin[lado] - 15 };
    }
    return null;
  }
  /** Lo que sube la calzada sobre su base en un nudo de puente (rasante.js, `tablero`), o null. suelo(x, z): el terreno. */
  sube(x, z, clase, suelo) {
    const q = this.en(x, z, clase);
    if (!q) return null;
    const y = tablero(q.p.g, q.s);
    return q.estribo ? Math.max(4, y - (suelo(x, z) - q.p.g.cota)) : y;
  }
  /** Base (la altura desde la que se cuenta `sube`) en un nudo de puente, o null si no es de la tabla. */
  base(x, z, clase, suelo) {
    const q = this.en(x, z, clase);
    return q ? (q.estribo ? suelo(x, z) : q.p.g.cota) : null;
  }
  /** Ancho (m) de una mano de la tabla en ese punto, o Infinity. */
  ancho(x, z, clase) {
    return this.en(x, z, clase)?.p.g.manos?.ancho ?? Infinity;
  }
  /**
   * Separa las dos manos (`manos`): cada punto se corre a la derecha de la marcha, y en los 150 m de cada punta de a poco. En el
   * Urquiza OSM las trae a 4 a 7 m una de otra con dos carriles cada una: se pisaban y el tránsito se trababa de frente. Se corre
   * de costado al eje del puente y no al del tramo: así dos vías que comparten un nudo lo mueven igual y no se cortan.
   */
  separar(path, clase, sentido) {
    if (!sentido || path.length < 2 || !this.lista.some((p) => p.g.manos && p.g.clases.includes(clase))) return path;
    const a = path[0],
      b = path.at(-1);
    return path.map((q) => {
      const m = this.en(q[0], q[1], clase);
      if (!m?.p.g.manos) return q;
      const { g, ux, uz } = m.p,
        va = ((b[0] - a[0]) * ux + (b[1] - a[1]) * uz) * sentido < 0 ? -1 : 1,
        e = va * g.manos.corre * Math.max(0, Math.min(1, (g.fin[m.s < 0 ? 0 : 1] - m.d) / 150));
      return [q[0] - uz * e, q[1] + ux * e];
    });
  }
  /** Parte un camino de puente [[x, z], ...] en los cortes del perfil y en los bordes de las teselas (cada S desde `ox`, `oz`). */
  partir(path, clase, { S, ox, oz }) {
    const out = [path[0]];
    for (let k = 1; k < path.length; k++) {
      const [x, z] = path[k - 1],
        [u, v] = path[k],
        dx = u - x,
        dz = v - z,
        L = Math.hypot(dx, dz);
      if (L < 0.1) {
        out.push(path[k]);
        continue;
      }
      const ts = [];
      // Bordes: la misma línea para las dos teselas.
      for (const [a, d, o, eje] of [[x, dx, ox, 0], [z, dz, oz, 1]])
        if (Math.abs(d) > 1e-6)
          for (let n = Math.ceil((Math.min(a, a + d) - o) / S); o + n * S < Math.max(a, a + d); n++) {
            const t = (o + n * S - a) / d;
            ts.push([t, eje, o + n * S]);
          }
      for (const p of this.lista) {
        if (!p.g.clases.includes(clase)) continue;
        const a = x - p.x,
          b = z - p.z,
          m = (a * dx + b * dz) / L, // el pie de la perpendicular, a -m del comienzo
          h2 = a * a + b * b - m * m;
        if (Math.sqrt(Math.max(0, h2)) > p.R) continue;
        for (const d of p.cortes) {
          if (d * d <= h2) continue;
          const q = Math.sqrt(d * d - h2);
          for (const t of [(-m - q) / L, (-m + q) / L]) ts.push([t]);
        }
      }
      ts.sort((p, q) => p[0] - q[0]);
      let last = 0;
      for (const [t, eje, val] of ts) {
        // Muy cerca de un vértice no hace falta (el perfil apenas cambia); en un borde sí, salvo que el vértice esté justo ahí.
        const min = (eje === undefined ? 6 : 0.12) / L;
        if (t < min || t > 1 - min || t - last < (eje === undefined ? min : 1e-9)) continue;
        const q = [x + dx * t, z + dz * t];
        if (eje !== undefined) q[eje] = val;
        out.push(q);
        last = t;
      }
      out.push(path[k]);
    }
    return out;
  }
}

/**
 * Base de una cadena de puente que cruza el borde de la tesela: ahí va al suelo (o al agua) de ese punto, que las dos teselas
 * ven igual. Antes cada una tiraba la recta entre las dos puntas que veía: en el Rosario-Victoria una medía desde la barranca y
 * la otra desde el río, y en el borde el tablero tenía un escalón de 9,9 m (6,6 en Colón-Paysandú, 4,6 en Corrientes).
 * nodos: [{ x, z }] de la cadena; devuelve los índices que son ancla. Si la cadena entra entera en el margen de las dos (no pasa
 * del borde más de `margen` de ningún lado), las dos la ven completa y no hace falta.
 */
export function anclasDeBorde(nodos, { X, Z, S }, margen = (S * 64) / 4096 - 0.6) {
  const out = [];
  for (let i = 1; i < nodos.length - 1; i++) {
    const { x, z } = nodos[i];
    for (const [v, eje] of [[X, "x"], [X + S, "x"], [Z, "z"], [Z + S, "z"]]) {
      if (Math.abs((eje === "x" ? x : z) - v) > 0.01) continue;
      let a = 0,
        b = 0;
      for (const n of nodos) {
        a = Math.max(a, v - n[eje]);
        b = Math.max(b, n[eje] - v);
      }
      if (Math.min(a, b) > 0.5 && Math.max(a, b) >= margen) out.push(i);
      break;
    }
  }
  return out;
}

/**
 * Altura (m) de la recta entre las dos barrancas en el nudo `n` de un puente que está sobre el agua, o null si no hay barrancas
 * a menos de 900 m. antes, despues: los nudos vecinos (dan el rumbo). crudo(x, z): el relieve de datos, que no depende de la
 * tesela que lo pide.
 */
export function entreBarrancas(n, antes, despues, crudo) {
  // El rumbo, del tramo más largo de los dos: el corto es el margen de la tesela, redondeado a medio metro.
  const la = Math.hypot(n.x - antes.x, n.z - antes.z),
    lb = Math.hypot(despues.x - n.x, despues.z - n.z),
    [p, q, L] = la > lb ? [antes, n, la] : [n, despues, lb || 1],
    ux = (q.x - p.x) / L,
    uz = (q.z - p.z) / L,
    en = (d) => crudo(n.x + ux * d, n.z + uz * d),
    alto = en(0) + 1.5,
    // Dónde sale del agua, y lo más alto de los 60 m que siguen.
    lado = (s) => {
      let y = en(0);
      for (let d = 15; d <= 900; d += 15) {
        const h = en(s * d);
        if (h > alto) {
          const d0 = d - 15 * ((h - alto) / (h - y));
          let m = h;
          for (let k = 5; k <= 60; k += 5) m = Math.max(m, en(s * (d0 + k)));
          return { d: d0 + 20, h: m };
        }
        y = h;
      }
      return null;
    },
    a = lado(-1),
    b = lado(1);
  return a && b ? a.h + ((b.h - a.h) * a.d) / (a.d + b.d) : null;
}
