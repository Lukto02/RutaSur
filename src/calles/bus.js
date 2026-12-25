// Metrobús y carriles exclusivos de colectivo (OpenStreetMap, survey/bus-datos.py → public/bus/). Ver README, "Metrobús".
//
// Una calzada exclusiva es una calle `service` con `r.bus`. `marcarBus` la reconoce y le pone su ancho; `BusTesela` arma, con los anchos
// ya decididos, los andenes (que después nadie pisa: `pisa`), los separadores, la pintura y los refugios. Todo se apoya en `libre`: cuánto
// lugar hay de verdad entre el borde del carril y la calzada de al lado. Donde no hay lugar no se pone nada: ni un cordón sobre un carril.
// En las calles comunes con un carril para colectivos (bus:lanes, busway=lane), sólo la pintura (`r.carrilBus`).
import { remember } from "../mapa/lru.js";
import { matchLines } from "../mapa/osm-details.js";
import { cadenas } from "./continuidad.js";
import { closest } from "../fisica/physics.js";
import { Ground } from "../fisica/ground.js";

const { abs, min, max, hypot, floor, ceil, round, sign } = Math;
const archivos = new Map();
let indice = null;
const pedir = (f) => fetch("/bus/" + f, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null));

/** Lo de la tesela z14 (i, j) en metros del mundo (`at`, como osmDetails), o null si no hay nada. */
export async function busDatos(i, j, at) {
  if (/[?&]bus=0/.test(globalThis.location?.search || "")) return null;
  indice ??= pedir("indice.json").then((l) => new Set(l || [])).catch(() => ((indice = null), new Set()));
  const k = (i >> 3) + "-" + (j >> 3);
  if (!(await indice).has(k)) return null;
  const d = await remember(archivos, k, () => pedir(k + ".json").catch(() => null), 6);
  return d && leer(d, i, j, at);
}
export function leer(d, i, j, at, margen = 0.05) {
  const i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / 65536,
    nombre = (n) => (n < 0 ? "" : d.n[n]);
  const linea = (v) => {
    let toca = false;
    const out = [];
    for (let n = 0; n < v.length; n += 2) {
      const u = i0 + v[n] * k,
        w = j0 + v[n + 1] * k;
      toca ||= u >= i - margen && u <= i + 1 + margen && w >= j - margen && w <= j + 1 + margen;
      out.push(at(u, w));
    }
    return toca ? out : null;
  };
  const out = { calles: [], pintados: [], estaciones: [] };
  for (const [n, carriles, piso, mano, ...v] of d.c || []) {
    const points = linea(v);
    if (points) out.calles.push({ nombre: nombre(n), carriles, piso, mano: mano & 1, elevada: mano > 1, points });
  }
  for (const [ida, mi, vuelta, mv, ...v] of d.p || []) {
    const points = linea(v);
    if (points) out.pintados.push({ ida, mi, vuelta, mv, points });
  }
  for (const [c, n, x, z, rumbo, lado, largo, ancho, refugio, eje] of d.e || []) {
    const u = i0 + x * k,
      w = j0 + z * k;
    if (u < i - margen || u > i + 1 + margen || w < j - margen || w > j + 1 + margen) continue;
    const [a, b] = at(u, w),
      r = (rumbo * Math.PI) / 180;
    out.estaciones.push({ corredor: nombre(c), nombre: nombre(n), x: a, z: b, dx: Math.sin(r), dz: -Math.cos(r), lado, largo: largo / 10, ancho: ancho / 10, refugio: !!refugio, eje: eje / 10 });
  }
  return out.calles.length || out.pintados.length ? out : null;
}

const CARRIL = 3.6, // m de un carril exclusivo solo; con dos, 7
  AIRE = 0.35; // lo que queda entre el carril y la avenida: el lugar del separador
export const anchoBus = (r) => r.bus?.ancho;
const paralelos = (r, dx, dz) => {
  const L = hypot(r[2] - r[0], r[3] - r[1]) || 1;
  return ((r[2] - r[0]) * dx + (r[3] - r[1]) * dz) / L;
};
const alto = (r) => !!(r.bridge || r.start || r.end || r.base);

/**
 * Los pedazos del corredor que el mapa base no trae (descarta calles `service` cortas: en Santa Fe quedaban parches de pasto en medio del
 * carril): donde la línea de OSM no tiene ninguna calle encima, el tramo que falta, enganchado en las puntas de lo que hay.
 */
export function rellenar(roads, segments, datos, adentro) {
  let n = 0;
  const cerca = (x, z, dx, dz) => {
    let best = null;
    for (const r of segments.get(floor(x / 32) + "," + floor(z / 32)) || []) {
      if (r.ramp || abs(paralelos(r, dx, dz)) < 0.8) continue;
      const q = closest(x, z, r);
      if (q.d < (best?.d ?? 2.6)) best = { d: q.d, r };
    }
    return best;
  };
  for (const w of datos.calles) {
    if (w.elevada) continue; // va por un viaducto: a esa altura, sólo lo que trae el mapa base
    const P = w.points,
      q = [];
    for (let k = 1; k < P.length; k++) {
      const [a, b] = P[k - 1],
        [c, d] = P[k],
        L = hypot(c - a, d - b);
      if (L < 0.1) continue;
      const m = max(1, ceil(L / 2));
      for (let i = k === 1 ? 0 : 1; i <= m; i++) {
        const x = a + ((c - a) * i) / m,
          z = b + ((d - b) * i) / m;
        q.push({ x, z, vertice: i === m || i === 0, esta: adentro(x, z) ? cerca(x, z, (c - a) / L, (d - b) / L) : { afuera: true } });
      }
    }
    for (let k = 0; k < q.length; k++) {
      if (q[k].esta) continue;
      let j = k;
      while (j + 1 < q.length && !q[j + 1].esta) j++;
      const lados = [q[k - 1], q[j + 1]].filter(Boolean);
      // Colgado de un puente no: no se sabe a qué altura va.
      if (hypot(q[j].x - q[k].x, q[j].z - q[k].z) > 3 && !lados.some((o) => o.esta.r && alto(o.esta.r))) {
        // Hasta la punta más cercana de lo que ya hay (menos de 5 m), así es la misma calle.
        const engancha = (o) => {
            let best = null;
            for (const r of o?.esta.r ? [o.esta.r] : []) for (const i of [0, 2]) if (hypot(r[i] - o.x, r[i + 1] - o.z) < (best?.d ?? 5)) best = { d: hypot(r[i] - o.x, r[i + 1] - o.z), p: [r[i], r[i + 1]] };
            return best?.p || (o ? [o.x, o.z] : null);
          },
          linea = [engancha(q[k - 1]), ...q.slice(k, j + 1).filter((o, i, l) => o.vertice || (!i && k === 0) || (i === l.length - 1 && j === q.length - 1)).map((o) => [o.x, o.z]), engancha(q[j + 1])].filter(Boolean);
        for (let i = 1; i < linea.length; i++) {
          const [x, z] = linea[i - 1],
            [u, v] = linea[i];
          if (hypot(u - x, v - z) < 0.3) continue;
          const r = Object.assign([x, z, u, v, 5, "service", min(x, u), max(x, u), min(z, v), max(z, v)], { ramp: false, oneway: w.mano ? 1 : 0, dirt: false, bridge: 0, private: true });
          roads.push(r);
          n++;
          for (let a = floor((r[6] - 12) / 32); a <= floor((r[7] + 12) / 32); a++) for (let b = floor((r[8] - 12) / 32); b <= floor((r[9] + 12) / 32); b++) (segments.get(a + "," + b) || segments.set(a + "," + b, []).get(a + "," + b)).push(r);
        }
      }
      k = j;
    }
  }
  return n;
}

/** Reconoce las calzadas exclusivas (`r.bus`) y los carriles pintados (`r.carrilBus`). Antes de los anchos. */
export function marcarBus(roads, datos, segments = null, adentro = () => true) {
  if (!datos) return 0;
  if (segments) datos.rellenos = rellenar(roads, segments, datos, adentro);
  const n = matchLines(roads, datos.calles, (r, w, k) => {
    r.bus = { nombre: w.nombre, carriles: w.carriles || 1, ancho: w.carriles >= 2 || !w.mano ? 7 : CARRIL };
    if (w.carriles > 2) r.bus.ancho = min(4, w.carriles) * 3.4;
    if (w.mano && !r.oneway) r.oneway = k || 1;
    r.dirt = false;
    // Sin dato, hormigón: es lo que usan casi todos los corredores por el peso de los coches.
    if (!r.paving) r.paving = w.piso || 1;
    r.private = true; // sin vereda ni cordón de calle común: los suyos los pone BusTesela
  }, 3, (r) => r[5] === "service");
  matchLines(roads, datos.pintados, (r, w, k) => (r.carrilBus = k < 0 ? { ida: w.vuelta, mi: w.mv, vuelta: w.ida, mv: w.mi } : { ida: w.ida, mi: w.mi, vuelta: w.vuelta, mv: w.mv }), 4, (r) => r[5] !== "service" && !r.ramp);
  // Dos manos pegadas sin nada en el medio: cada una llega hasta la mitad.
  const bus = roads.filter((r) => r.bus);
  for (const r of bus) {
    if (r.bus.carriles > 1) continue;
    const L = hypot(r[2] - r[0], r[3] - r[1]) || 1,
      dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L,
      x = (r[0] + r[2]) / 2,
      z = (r[1] + r[3]) / 2;
    for (const o of bus) {
      if (o === r || x < o[6] - 8 || x > o[7] + 8 || z < o[8] - 8 || z > o[9] + 8 || abs(paralelos(o, dx, dz)) < 0.95) continue;
      const q = closest(x, z, o);
      if (q.d > 2.4 && q.d < 4.6 && abs((q.x - x) * dx + (q.z - z) * dz) < 1) r.bus.ancho = max(3.2, min(r.bus.ancho, q.d));
    }
  }
  for (const r of bus) r[4] = r.bus.ancho;
  return n;
}

/**
 * Las avenidas que por sus carriles salen más anchas que el lugar que hay hasta el carril exclusivo se angostan (hasta 2,7 m por carril),
 * parejas en toda la calle: la mediana de lo que falta. Donde un tramo suelto necesita más, ese tramo.
 */
export function angostarJuntoAlBus(roads) {
  const bus = roads.filter((r) => r.bus);
  if (!bus.length) return 0;
  const celdas = new Map();
  for (const r of bus) for (let a = floor((r[6] - 14) / 32); a <= floor((r[7] + 14) / 32); a++) for (let b = floor((r[8] - 14) / 32); b <= floor((r[9] + 14) / 32); b++) (celdas.get(a + "," + b) || celdas.set(a + "," + b, []).get(a + "," + b)).push(r);
  const grupos = new Map();
  for (const r of roads) {
    if (r.bus || r.ramp) continue;
    const L = hypot(r[2] - r[0], r[3] - r[1]);
    if (L < 1) continue;
    const dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L;
    let falta = 0,
      junto = false;
    for (let t = min(4, L / 2); t <= L; t += 8) {
      const x = r[0] + dx * t,
        z = r[1] + dz * t;
      for (const b of celdas.get(floor(x / 32) + "," + floor(z / 32)) || []) {
        if (abs(paralelos(b, dx, dz)) < 0.93 || !!r.bridge !== !!b.bridge) continue;
        const q = closest(x, z, b);
        if (abs((q.x - x) * dx + (q.z - z) * dz) > 1 || q.d > r[4] / 2 + b[4] / 2 + 6) continue;
        junto = true;
        // Encima del eje de la avenida (OSM los dibuja juntos al empezar) no se arregla con el ancho.
        if (q.d > b[4] / 2 + 2) falta = max(falta, r[4] / 2 + b[4] / 2 + AIRE - q.d);
      }
    }
    if (!junto) continue;
    const k = r.cadena ?? r;
    (grupos.get(k) || grupos.set(k, []).get(k)).push({ r, L, falta });
  }
  let n = 0;
  for (const g of grupos.values()) {
    const total = g.reduce((s, q) => s + q.L, 0);
    let suma = 0,
      medio = 0;
    for (const q of [...g].sort((a, b) => a.falta - b.falta)) if ((suma += q.L) * 2 >= total) {
      medio = q.falta;
      break;
    }
    for (const { r, falta } of g) {
      const f = max(medio, falta);
      if (f <= 0) continue;
      const piso = max(3, (r.laneCount || (r.oneway ? 1 : 2)) * (r[5] === "motorway" ? 3.2 : 2.7) + 0.4);
      r[4] = max(min(r[4], piso), r[4] - 2 * f);
      n++;
    }
  }
  return n;
}

/**
 * El suelo al costado del corredor no puede quedar más alto que el carril: entre las dos manos el relieve sigue al terreno crudo y en La
 * Matanza asomaba una loma por el medio del andén. Para `relief.playas` (relieve.js): sólo baja, nunca sube, y no toca lo que está debajo
 * de otra calle. `antes`: lo que ya había ahí (los peajes).
 */
export function suelo(relief, roads, antes) {
  const celdas = new Map(),
    R = 6.5;
  let hay = false;
  for (const r of roads) {
    if (alto(r) && !r.bus) continue;
    if (r.bus && (r.bridge || r.foso)) continue;
    hay ||= !!r.bus;
    for (let a = floor((r[6] - 14) / 32); a <= floor((r[7] + 14) / 32); a++) for (let b = floor((r[8] - 14) / 32); b <= floor((r[9] + 14) / 32); b++) (celdas.get(a + "," + b) || celdas.set(a + "," + b, []).get(a + "," + b)).push(r);
  }
  if (!hay) return antes;
  for (const [k, l] of celdas) if (!l.some((r) => r.bus)) celdas.delete(k);
  const crudo = (x, z, list) => {
      relief.sinPlayas = true;
      const h = relief.eval(x, z, list);
      relief.sinPlayas = false;
      return h;
    },
    perfiles = new Map(),
    nivel = (r, q) => {
      let p = perfiles.get(r);
      const L = hypot(r[2] - r[0], r[3] - r[1]);
      if (!p) {
        const n = max(1, ceil(L / 6));
        perfiles.set(r, (p = []));
        for (let k = 0; k <= n; k++) {
          const x = r[0] + ((r[2] - r[0]) * k) / n,
            z = r[1] + ((r[3] - r[1]) * k) / n;
          p.push(crudo(x, z, relief.candidates(x, z)));
        }
      }
      const t = (hypot(q.x - r[0], q.z - r[1]) / (L || 1)) * (p.length - 1),
        i = min(p.length - 2, floor(t));
      return p[i] + (p[i + 1] - p[i]) * (t - i);
    };
  return (x, z, list) => {
    const h = antes ? antes(x, z, list) : null,
      l = celdas.get(floor(x / 32) + "," + floor(z / 32));
    if (!l) return h;
    let best = null;
    for (const r of l) {
      if (!r.bus || x < r[6] - 9 || x > r[7] + 9 || z < r[8] - 9 || z > r[9] + 9) continue;
      const q = closest(x, z, r),
        e = q.d - r[4] / 2;
      if (e < (best?.e ?? R)) best = { e, r, q };
    }
    if (!best || best.e < 0.3) return h;
    // Debajo de otra calle, no; pero en la malla que se dibuja (`abierto`) sí en su borde: con la avenida medio metro más alta, el triángulo
    // que iba de su asfalto al andén salía por arriba. La pared que falta la pone el andén o la isleta (`desnivel`).
    for (const r of l) if (!r.bus && closest(x, z, r).d < r[4] / 2 + (relief.abierto ? -3.2 : 0.3)) return h;
    const y = h ?? crudo(x, z, list),
      t = max(0, min(1, (best.e - 4) / (R - 4))),
      abajo = nivel(best.r, best.q);
    return y > abajo ? y + (abajo - y) * (1 - t * t * (3 - 2 * t)) : h;
  };
}

// Aspecto por corredor (fotos de Wikimedia Commons): marco oscuro y techo naranja en casi todos; verde en Cabildo y el Bajo; el de la 9 de
// Julio es negro, en V, con el andén en el medio.
export const ESTILOS = [
  [/9 de julio/i, { alas: true, abajo: 0x24262a, banda: "#f0b020" }],
  [/norte|bajo/i, { abajo: 0x6cc296, banda: "#f0b020" }],
  [/./, { abajo: 0xffb84a, banda: "#f08a1c" }],
];
export const estilo = (corredor) => ESTILOS.find(([re]) => re.test(corredor || "-"))[1];
/** "Metrobus Juan Bautista Justo" → ["metrobús", "Juan Bautista Justo"]. */
export function marca(corredor) {
  if (/metrofe/i.test(corredor)) return ["MetroFe", corredor.replace(/metrofe\s*/i, "")];
  if (/trasbordo/i.test(corredor)) return ["centro de trasbordo", corredor.replace(/centro de trasbordo\s*/i, "")];
  const q = corredor.replace(/^metrob[uú]s\s*/i, "").replace(/^s[oó]lo bus$/i, "").replace(/\s*\((norte|sur)\)/i, "").replace(/ - (ramal|salida).*$/i, "").replace("Juan Bautista", "Juan B.");
  return [/^metrob/i.test(corredor) || !corredor ? "metrobús" : "parada", q];
}

const ALTO = 0.24, // el andén
  GRIS = 0x98958d,
  AMARILLO = 0xc98f1c,
  MARCO = 0x2a2c30;
// Letras de la leyenda, en una grilla de 3 × 5 (x a la derecha, y para adelante): barras [x0, y0, x1, y1].
const LETRAS = {
  S: [[0, 0, 3, 1], [2, 1, 3, 2], [0, 2, 3, 3], [0, 3, 1, 4], [0, 4, 3, 5]],
  O: [[0, 0, 3, 1], [0, 1, 1, 4], [2, 1, 3, 4], [0, 4, 3, 5]],
  L: [[0, 0, 3, 1], [0, 1, 1, 5]],
  B: [[0, 0, 2.7, 1], [0, 1, 1, 4], [2, 1, 3, 2.2], [1, 2.1, 2.7, 3], [2, 2.9, 3, 4], [0, 4, 2.7, 5]],
  U: [[0, 0, 3, 1], [0, 1, 1, 5], [2, 1, 3, 5]],
};

export class BusTesela {
  ground = new Ground(); // andenes y separadores: se pisan
  estaciones = [];
  carteles = []; // [x, z, y, dx, dz]
  postes = [];
  sinLugar = 0;
  /**
   * roads y segments (por celdas de 32 m) con los anchos definitivos; alturaDe(seg, x, z): la calzada como se dibuja; adentro(x, z): si es de
   * esta tesela; cruces: las sendas de OSM; solido(x, z): si ahí hay una casa.
   */
  constructor({ roads, segments, datos, alturaDe, adentro, cruces = [] }) {
    Object.assign(this, { segments, alturaDe, adentro, rellenos: datos.rellenos || 0 });
    const cads = (f) => cadenas(roads, f).map((cad) => this.cadena(cad));
    this.cadenas = cads((r) => r.bus && !r.foso);
    this.pintadas = cads((r) => r.carrilBus && !r.foso && !r.dirt);
    this.sendas = cruces;
    for (const c of this.cadenas) this.medir(c);
    for (const e of datos.estaciones) this.ubicar(e);
    this.celdas = new Map();
    for (const e of this.estaciones)
      for (let a = floor((e.caja[0] - 6) / 32); a <= floor((e.caja[1] + 6) / 32); a++)
        for (let b = floor((e.caja[2] - 6) / 32); b <= floor((e.caja[3] + 6) / 32); b++) (this.celdas.get(a + "," + b) || this.celdas.set(a + "," + b, []).get(a + "," + b)).push(e);
  }
  cadena(cad) {
    const L = cad.at(-1).s + cad.at(-1).L;
    // En el sentido de marcha (la de mano única).
    const r0 = cad[0].r,
      alReves = r0.oneway && r0.oneway > 0 !== cad[0].va;
    const t = alReves ? [...cad].reverse().map((q) => ({ ...q, va: !q.va, s: L - q.s - q.L })) : cad;
    return { t, L, k: 0 };
  }
  // Punto de la cadena a s metros: { x, z, dx, dz, r } con el rumbo suavizado en los quiebres (como el inglete de pave).
  en(c, s) {
    const crudo = (s) => {
      let k = c.k;
      while (k > 0 && s < c.t[k].s) k--;
      while (k + 1 < c.t.length && s > c.t[k].s + c.t[k].L) k++;
      c.k = k;
      const { r, va, s: s0, L } = c.t[k],
        f = va ? (s - s0) / L : 1 - (s - s0) / L;
      return [r[0] + (r[2] - r[0]) * f, r[1] + (r[3] - r[1]) * f, r];
    };
    const [x, z, r] = crudo(s),
      a = crudo(max(0, s - 2)),
      b = crudo(min(c.L, s + 2)),
      d = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x, z, r, dx: (b[0] - a[0]) / d, dz: (b[1] - a[1]) / d };
  }
  /** Calzada que hay en (x, z) a menos de `aire`, que no sea de `propias`. */
  calzada(x, z, aire, propias) {
    for (const r of this.segments.get(floor(x / 32) + "," + floor(z / 32)) || []) {
      if (propias?.has(r) || r.foso?.tapa) continue;
      const q = r[4] / 2 + aire;
      if (x < r[6] - q || x > r[7] + q || z < r[8] - q || z > r[9] + q) continue;
      if (closest(x, z, r).d < q) return r;
    }
    return null;
  }
  // Muestras cada 2 m: `cruza` (hay una bocacalle o una senda) y, de cada lado, { d: m libres desde el borde, r: qué calzada hay después }.
  medir(c) {
    const propias = (c.propias = new Set(c.t.map((q) => q.r)));
    c.n = max(2, ceil(c.L / 2) + 1);
    c.paso = c.L / (c.n - 1);
    c.m = [];
    for (let k = 0; k < c.n; k++) {
      const p = this.en(c, k * c.paso),
        w = p.r[4] / 2;
      // La altura es lo caro (cada una mira el relieve en cuatro puntos): al final, sólo de lo que ya se sabe que está al lado, y una vez
      // por calle. Preguntándola primero eran 7 de los 41 s de procesador de llegar al Obelisco.
      const altos = new Map(),
        alto = (r) => altos.get(r) ?? (altos.set(r, this.nivel(r, p)), altos.get(r)),
        otroPiso = (r) => abs(alto(r) - alto(p.r)) > 2.5;
      let cruza = false;
      for (const o of [0, w * 0.8, -w * 0.8])
        for (const r of this.segments.get(floor((p.x - p.dz * o) / 32) + "," + floor((p.z + p.dx * o) / 32)) || []) {
          if (propias.has(r) || r.foso?.tapa) continue;
          const igual = abs(paralelos(r, p.dx, p.dz)) > 0.85;
          // Encima de otra calzada (una bocacalle, el empalme con la avenida): ahí no va nada.
          if (closest(p.x - p.dz * o, p.z + p.dx * o, r).d < r[4] / 2 + (igual ? -0.4 : 0.9) && !otroPiso(r)) cruza = true;
        }
      const lado = {};
      for (const s of [-1, 1]) {
        let d = 7,
          r = null;
        for (let q = -1.2; q <= 6.5; q += 0.1) {
          const o = s * (w + q);
          r = this.calzada(p.x - p.dz * o, p.z + p.dx * o, 0, propias);
          if (r && otroPiso(r)) r = null;
          if (r) {
            d = q;
            break;
          }
        }
        if (r && abs(paralelos(r, p.dx, p.dz)) < 0.8 && d < 1.2) cruza = true;
        lado[s] = { d, r };
      }
      c.m.push({ ...p, w, cruza, lado, senda: false });
    }
    for (const [x, z] of this.sendas)
      for (const q of c.m) if (abs(q.x - x) < 6 && abs(q.z - z) < 6) {
        const a = (x - q.x) * q.dx + (z - q.z) * q.dz,
          o = -(x - q.x) * q.dz + (z - q.z) * q.dx;
        if (abs(o) < q.w + 0.6 && abs(a) < 2.4) q.senda = true;
      }
  }
  nivel(r, p) {
    return this.alturaDe(r, p.x, p.z);
  }
  /** El andén va de la muestra `a` a la `b`, con el ancho que deja la calzada de al lado. */
  ubicar(e) {
    let best = null;
    for (const c of this.cadenas)
      c.m.forEach((q, k) => {
        const d = hypot(q.x - e.x, q.z - e.z),
          cos = q.dx * e.dx + q.dz * e.dz;
        if (d < (best?.d ?? 6) && (q.r.oneway ? cos > 0.7 : abs(cos) > 0.7)) best = { c, k, d, lado: e.lado * sign(cos) };
      });
    if (!best || !this.adentro(e.x, e.z)) return;
    const { c, k, lado } = best,
      medio = max(4, round(e.largo / 2 / c.paso)),
      // Con el eje del andén en OSM (y el carril del juego) sale el ancho; nunca más de lo que mide un andén de verdad.
      quiere = max(2.3, min(6, e.ancho || min(3.6, 2 * (e.eje - c.m[k].w)))),
      sirve = (j) => {
        const q = c.m[j];
        return q && !q.cruza && !q.senda && q.lado[lado].d >= 1.75 && j >= 2 && j < c.n - 2;
      };
    // El tramo libre más cercano al centro (OSM pone la parada en la esquina y el andén arranca después de la senda).
    let ini = -1;
    for (let j = 0; j <= medio + 6 && ini < 0; j++) for (const s of [j, -j]) if (sirve(k + s)) {
      ini = k + s;
      break;
    }
    if (ini < 0) return void this.sinLugar++;
    let a = ini,
      b = ini;
    while (b - a < 2 * medio) {
      const A = sirve(a - 1),
        B = sirve(b + 1);
      if (!A && !B) break;
      // Hacia el lado que centra; si de uno no se puede, del otro.
      if (A && (!B || k - a <= b - k)) a--;
      else b++;
    }
    // Sin pegarse a otro andén del mismo lado.
    for (const o of this.estaciones) if (o.c === c && o.lado === lado) {
      if (a <= o.b + 2 && b >= o.b) a = o.b + 3;
      if (b >= o.a - 2 && a <= o.a) b = o.a - 3;
    }
    if ((b - a) * c.paso < 9) return void this.sinLugar++;
    let P = quiere;
    for (let j = a; j <= b; j++) P = min(P, c.m[j].lado[lado].d - 0.12);
    const caja = [Infinity, -Infinity, Infinity, -Infinity];
    for (let j = a; j <= b; j++) {
      const q = c.m[j];
      caja[0] = min(caja[0], q.x), (caja[1] = max(caja[1], q.x)), (caja[2] = min(caja[2], q.z)), (caja[3] = max(caja[3], q.z));
      (q.anden ||= {})[lado] = true;
    }
    this.estaciones.push({ ...e, c, a, b, lado, P, caja, s0: a * c.paso, s1: b * c.paso });
  }
  /** Punto del andén a s metros de la cadena y o metros del borde del carril. */
  borde(e, s, o) {
    const p = this.en(e.c, s),
      q = e.lado * (p.r[4] / 2 + o);
    return [p.x - p.dz * q, p.z + p.dx * q, p];
  }
  /** El andén bajo (x, z), con `aire` de más, o null. Para `overlaps`: que nadie ponga un árbol ni un poste encima. */
  pisa(x, z, aire = 0) {
    for (const e of this.celdas.get(floor(x / 32) + "," + floor(z / 32)) || []) {
      const R = aire + e.P + 6;
      if (x < e.caja[0] - R || x > e.caja[1] + R || z < e.caja[2] - R || z > e.caja[3] + R) continue;
      for (let j = e.a; j <= e.b; j++) {
        const q = e.c.m[j],
          a = (x - q.x) * q.dx + (z - q.z) * q.dz,
          o = (-(x - q.x) * q.dz + (z - q.z) * q.dx) * e.lado - q.w;
        if (abs(a) < 1.2 + (j === e.a || j === e.b ? aire : 0) && o > -aire && o < e.P + aire) return e;
      }
    }
    return null;
  }
  /** ¿La parada de (x, z) es del corredor? (más cerca del carril exclusivo que de una calle común): el poste común quedaba en el andén o en el carril. */
  parada(x, z) {
    let suya = 9,
      otra = 9;
    for (const r of this.segments.get(floor(x / 32) + "," + floor(z / 32)) || []) {
      const d = closest(x, z, r).d - r[4] / 2;
      if (r.bus) suya = min(suya, d);
      else otra = min(otra, d);
    }
    return suya < 8 && suya <= otra + 1;
  }
  /** El `each` de las capas del mapa base sin las paradas del corredor. */
  sinParadas(each) {
    return (capa, fn) => each(capa, capa === "poi" ? (p, r, t) => (p.subclass === "bus_stop" && this.parada(...r[0][0]) ? undefined : fn(p, r, t)) : fn);
  }
  /** ¿Pasa el corredor entre a y b (los bordes de las dos manos de una avenida)? */
  entre([ax, az], [bx, bz]) {
    const n = max(1, ceil(hypot(bx - ax, bz - az) / 1.5));
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n,
        z = az + ((bz - az) * k) / n;
      if ((this.segments.get(floor(x / 32) + "," + floor(z / 32)) || []).some((r) => r.bus && closest(x, z, r).d < r[4] / 2 + 0.5)) return true;
    }
    return false;
  }
  /** Un lugar en un andén a menos de R de (x, z) para el que espera (gente.js): { x, z, h: mirando al carril, ring: el andén }. */
  espera(azar, x, z, R) {
    const l = this.estaciones.filter((e) => x > e.caja[0] - R && x < e.caja[1] + R && z > e.caja[2] - R && z < e.caja[3] + R);
    if (!l.length) return null;
    const e = l[floor(azar() * l.length)],
      a = e.s0 + 2.8,
      b = e.s1 - 2.8,
      [px, pz, p] = this.borde(e, a + azar() * (b - a), 0.65 + azar() * max(0, e.P - 1.9));
    if (!e.ring) {
      const n = max(1, ceil((b - a) / 12)),
        ida = [],
        vuelta = [];
      for (let k = 0; k <= n; k++) {
        const s = a + ((b - a) * k) / n;
        ida.push(this.borde(e, s, 0.5).slice(0, 2));
        vuelta.unshift(this.borde(e, s, max(0.7, e.P - 1.1)).slice(0, 2));
      }
      e.ring = [...ida, ...vuelta];
    }
    return { x: px, z: pz, h: Math.atan2(p.dz * e.lado, p.dx * e.lado) + (azar() - 0.5) * 1.5, ring: e.ring };
  }
  obstacles(x, z, R, out) {
    for (const e of this.vecinas(x, z, R)) for (const m of e.muros || []) if (x > min(m[0], m[2]) - R && x < max(m[0], m[2]) + R && z > min(m[1], m[3]) - R && z < max(m[1], m[3]) + R) out.push(m);
  }
  vecinas(x, z, R) {
    return this.estaciones.filter((e) => x > e.caja[0] - R - 8 && x < e.caja[1] + R + 8 && z > e.caja[2] - R - 8 && z < e.caja[3] + R + 8);
  }
  hit(x, z) {
    return this.vecinas(x, z, 2).some((e) => (e.muros || []).some((m) => closest(x, z, m).d < 1.15));
  }

  /**
   * Dibuja: lotes = { pintura, solido, vidrio, luz, rotulos } (Batch de world.js). `fila(clave)` da [u0, v0, u1, v1] del cartel en el atlas
   * (bus-vista.js). Es un generador: cede entre cadenas.
   */
  *dibujar(lotes, fila) {
    lotes.solido.ground = lotes.techado.ground = this.ground;
    for (const c of this.cadenas) {
      this.separadores(c, lotes);
      yield;
      this.leyendas(c, lotes.pintura);
      this.sendasDe(c, lotes.pintura);
      yield;
    }
    for (const c of this.pintadas) {
      this.carril(c, lotes.pintura);
      yield;
    }
    for (const e of this.estaciones) {
      this.estacion(e, lotes, fila);
      yield true;
    }
    for (const q of this.carteles) this.cartel(q, lotes, fila);
    lotes.solido.ground = lotes.techado.ground = null;
  }
  /** Cuánto más alta (o baja) está la calzada de al lado que la del corredor, a s metros; 0 si no hay. */
  desnivel(c, s, lado) {
    const k = max(0, min(c.n - 1, round(s / c.paso))),
      q = c.m[k],
      { d, r } = q.lado[lado];
    if (!r || r.bus || alto(q.r)) return 0;
    const o = lado * (q.w + d + 0.2);
    return max(-1.5, min(1.5, this.alturaDe(r, q.x - q.dz * o, q.z + q.dx * o) - this.pt(c, s, lado * q.w, 0)[1]));
  }
  // Punto a s de la cadena, o a la derecha del eje, h sobre la calzada (más allá del borde, a la altura del borde).
  pt(c, s, o, h) {
    const p = this.en(c, max(0, min(c.L, s))),
      x = p.x - p.dz * o,
      z = p.z + p.dx * o;
    return [x, this.alturaDe(p.r, x, z) + h, z];
  }
  // Prisma a lo largo de la cadena: de sa a sb, de oa a ob, de ya a yb (yb2: el alto del lado de ob). Trozos de hasta 4 m.
  barra(B, c, sa, sb, oa, ob, ya, yb, color, { lados = color, yb2 = yb, ya2 = ya, borde = null, puntas = true, abajo = null, trozo = 4 } = {}) {
    const n = max(1, ceil((sb - sa) / trozo));
    let p = null;
    for (let k = 0; k <= n; k++) {
      const s = sa + ((sb - sa) * k) / n,
        // borde(s): alto del lado de ob, de abajo y de arriba.
        [b0, b1] = borde ? borde(s) : [ya2, yb2],
        q = [this.pt(c, s, oa, ya), this.pt(c, s, oa, yb), this.pt(c, s, ob, b1), this.pt(c, s, ob, b0)];
      if (p) {
        B.quad(p[1], q[1], q[2], p[2], color);
        B.quad(p[0], q[0], q[1], p[1], lados);
        B.quad(p[2], q[2], q[3], p[3], lados);
        if (abajo != null) B.quad(p[3], q[3], q[0], p[0], abajo);
      }
      if (puntas && (k === 0 || k === n)) B.quad(q[0], q[1], q[2], q[3], lados);
      p = q;
    }
  }
  separadores(c, { solido, pintura }) {
    for (const s of [-1, 1]) {
      // Tramos seguidos con lo mismo al costado.
      const tipo = (q) => {
        if (q.cruza || q.senda || q.anden?.[s]) return "";
        const { d, r } = q.lado[s];
        // En un viaducto (la 25 de Mayo) las defensas son del puente: sólo las rayas.
        if (alto(q.r)) return r?.bus && d < 0.5 ? (paralelos(r, q.dx, q.dz) * (r.oneway || 1) < 0 ? (q.dx + q.dz * 0.37 > 0 ? "doble" : "") : "carril") : "raya";
        // La otra mano del corredor, pegada: doble amarilla. La pinta una sola de las dos.
        if (r?.bus) return d < 0.5 ? (paralelos(r, q.dx, q.dz) * (r.oneway || 1) < 0 ? (q.dx + q.dz * 0.37 > 0 ? "doble" : "") : "carril") : d < 4 ? "isla" : "cordon";
        // La avenida se mete un poco en el carril (no entra más angosta): el separador va del lado de los colectivos.
        if (r && d < 0.32) return d < -0.8 ? "" : "tortuga";
        return r && d < 4 ? "isla" : "cordon";
      };
      let k = 0;
      while (k < c.n) {
        const t = tipo(c.m[k]);
        let j = k;
        while (j + 1 < c.n && tipo(c.m[j + 1]) === t) j++;
        if (t && j > k) this.costado(c, s, t, k, j, solido, pintura);
        k = j + 1;
      }
    }
    // Entre los dos carriles de una calzada ancha, trazos; si es de doble mano, doble amarilla.
    for (let k = 0; k + 1 < c.n; k++) {
      const q = c.m[k];
      if (q.w < 3 || q.cruza || q.senda || c.m[k + 1].cruza || c.m[k + 1].senda) continue;
      const a = k * c.paso;
      if (!q.r.oneway) for (const o of [-0.13, 0.13]) this.raya(pintura, c, a, a + c.paso, o, 0.06, 0xd9ae4c);
      else if (k % 4 === 0) this.raya(pintura, c, a, a + 2.6, 0, 0.07, 0xecece3);
    }
  }
  raya(B, c, a, b, o, r, color, h = 0.045) {
    B.quad(this.pt(c, a, o - r, h), this.pt(c, b, o - r, h), this.pt(c, b, o + r, h), this.pt(c, a, o + r, h), color);
  }
  costado(c, s, t, k, j, solido, pintura) {
    const a = k * c.paso,
      b = j * c.paso,
      w = (x) => this.en(c, x).r[4] / 2;
    if (t === "doble") {
      for (let i = k; i < j; i++) {
        const q = c.m[i],
          o = s * (q.w + q.lado[s].d / 2);
        for (const e of [-0.13, 0.13]) this.raya(pintura, c, i * c.paso, (i + 1) * c.paso, o + e, 0.06, 0xd9ae4c);
      }
      return;
    }
    if (t === "carril") return;
    // La línea amarilla del borde, 25 cm adentro.
    const entra = (i) => min(0, c.m[i].lado[s].d, c.m[min(j, i + 1)].lado[s].d);
    for (let i = k; i < j; i++) this.raya(pintura, c, i * c.paso, (i + 1) * c.paso, s * (c.m[i].w - (t === "tortuga" ? 0.45 - entra(i) : 0.22)), 0.055, 0xd9ae4c);
    if (t === "raya") return;
    if (t === "tortuga") {
      // Separadores amarillos de hormigón, redondeados, uno pegado al otro (Metrobús San Martín): adentro del carril exclusivo, no en la avenida.
      for (let q = a + 0.8; q + 2.2 < b - 0.4; q += 2.6) {
        const o = s * (w(q) - 0.18 + min(entra(floor(q / c.paso)), entra(min(j, ceil((q + 2.2) / c.paso)))));
        this.barra(solido, c, q, q + 2.2, o - 0.16, o, -0.02, 0.05, AMARILLO, { yb2: 0.14, puntas: false, trozo: 3 });
        this.barra(solido, c, q, q + 2.2, o, o + 0.16, -0.02, 0.14, AMARILLO, { yb2: 0.05, puntas: false, trozo: 3 });
      }
      return;
    }
    // Cordón o isla: lo que hay de lugar, menos el cordón de la avenida. Por trozos con el mismo ancho.
    const ancho = (i) => (t === "cordon" ? 0.3 : max(0.16, c.m[i].lado[s].r?.bus ? c.m[i].lado[s].d / 2 : c.m[i].lado[s].d - 0.1));
    for (let i = k; i < j; ) {
      let e = i,
        lo = ancho(i),
        hi = lo;
      while (e < j && e - i < 12) {
        const q = ancho(e + 1);
        if (max(hi, q) - min(lo, q) > 0.35) break;
        lo = min(lo, q);
        hi = max(hi, q);
        e++;
      }
      if (e === i) {
        e++;
        lo = min(lo, ancho(e));
      }
      const o0 = s * (c.m[i].w + 0.01),
        sa = i * c.paso + (i === k ? 0.5 : 0),
        sb = e * c.paso - (e === j ? 0.5 : 0);
      if (lo > 0.5) {
        this.barra(solido, c, sa, sb, o0, o0 + s * 0.18, -0.4, 0.155, AMARILLO, { lados: 0xc9962a, puntas: i === k || e === j });
        // Hasta la avenida, a la altura que tenga: con desnivel, la isleta es el talud.
        const borde = (x) => {
          const h = this.desnivel(c, x, s);
          return abs(h) < 0.08 ? [-0.4, 0.15] : [min(-0.4, h - 0.4), h + 0.15];
        };
        this.barra(solido, c, sa, sb, o0 + s * 0.18, o0 + s * lo, -0.4, 0.15, GRIS, { lados: 0x99958c, puntas: i === k || e === j, borde });
      } else this.barra(solido, c, sa, sb, o0, o0 + s * lo, -0.4, 0.155, AMARILLO, { lados: 0xc9962a, puntas: i === k || e === j });
      i = e;
    }
  }
  leyendas(c, B) {
    // Al entrar a cada cuadra y cada 130 m; el cartel redondo, donde hay isla para el poste.
    let desde = 0;
    const libre = (a, b) => {
      for (let k = floor(a / c.paso); k <= ceil(b / c.paso); k++) if (!c.m[k] || c.m[k].cruza || c.m[k].senda) return false;
      return true;
    };
    let ultima = -200;
    for (let k = 1; k < c.n; k++) {
      const q = c.m[k],
        s = k * c.paso;
      if (q.cruza || q.senda) {
        desde = s;
        continue;
      }
      if ((s - desde > 7 && s - desde < 7 + c.paso && s - ultima > 45) || s - ultima > 130) {
        if (!libre(s - 1, s + 8)) continue;
        for (const [o, d] of q.r.oneway ? (q.w > 3 ? [[-q.w / 2, 1], [q.w / 2, 1]] : [[0, 1]]) : [[q.w / 2, 1], [-q.w / 2, -1]]) this.texto(B, c, d > 0 ? s : s + 7.4, o, d, ["SOLO", "BUS"]);
        ultima = s;
        const lado = q.lado[1].d > 0.7 && !q.anden?.[1] ? 1 : q.lado[-1].d > 0.7 && !q.anden?.[-1] ? -1 : 0;
        if (lado && this.adentro(q.x, q.z)) {
          const o = lado * (q.w + min(0.45, q.lado[lado].d / 2));
          this.carteles.push([q.x - q.dz * o, q.z + q.dx * o, this.alturaDe(q.r, q.x, q.z) + 0.15, q.dx, q.dz, q.r.oneway !== 0]);
        }
      }
    }
  }
  // Leyenda en la calzada: la primera palabra es la que se pisa primero. d: 1 hacia donde crece s.
  texto(B, c, s, o, d, palabras, color = 0xe9e7dd) {
    const ux = 0.135,
      uy = 0.6;
    palabras.forEach((p, n) => {
      const ancho = p.length * 4 * ux - ux;
      [...p].forEach((l, i) => {
        for (const [x0, y0, x1, y1] of LETRAS[l]) {
          const a = s + d * (n * 4.4 + y0 * uy),
            b = s + d * (n * 4.4 + y1 * uy),
            u = o + d * (-ancho / 2 + (i * 4 + x0) * ux),
            v = o + d * (-ancho / 2 + (i * 4 + x1) * ux);
          B.quad(this.pt(c, a, u, 0.047), this.pt(c, b, u, 0.047), this.pt(c, b, v, 0.047), this.pt(c, a, v, 0.047), color);
        }
      });
    });
  }
  // Las sendas que cruzan el corredor: signals.js no pinta las de las calles `service`.
  sendasDe(c, B) {
    for (const [x, z] of this.sendas) {
      let best = null;
      c.m.forEach((q, k) => {
        const d = hypot(q.x - x, q.z - z);
        if (d < (best?.d ?? 3)) best = { d, k };
      });
      if (!best || !this.adentro(x, z)) continue;
      const q = c.m[best.k],
        s = best.k * c.paso + (x - q.x) * q.dx + (z - q.z) * q.dz;
      if (abs(-(x - q.x) * q.dz + (z - q.z) * q.dx) > q.w || q.cruza || s < 2 || s > c.L - 2) continue;
      for (let o = -q.w + 0.3; o + 0.5 <= q.w; o += 1.05) B.quad(this.pt(c, s - 1.5, o, 0.046), this.pt(c, s + 1.5, o, 0.046), this.pt(c, s + 1.5, o + 0.5, 0.046), this.pt(c, s - 1.5, o + 0.5, 0.046), 0xe9e7dd);
    }
  }
  // Carril pintado en una calle común: línea amarilla llena (a trazos cerca de la esquina, donde se entra para doblar) y la leyenda.
  carril(c, B) {
    let ultima = -200;
    const n = max(2, ceil(c.L / 3) + 1),
      paso = c.L / (n - 1),
      propias = new Set(c.t.map((q) => q.r));
    const cruce = [];
    for (let k = 0; k < n; k++) {
      const p = this.en(c, k * paso);
      let si = false;
      for (const r of this.segments.get(floor(p.x / 32) + "," + floor(p.z / 32)) || []) if (!propias.has(r) && !r.foso?.tapa && abs(paralelos(r, p.dx, p.dz)) < 0.85 && closest(p.x, p.z, r).d < r[4] / 2 + 1.5) si = true;
      for (const [x, z] of this.sendas) if (abs((x - p.x) * p.dx + (z - p.z) * p.dz) < 3.2 && abs(-(x - p.x) * p.dz + (z - p.z) * p.dx) < p.r[4] / 2) si = true;
      cruce.push(si);
    }
    const lejos = (k) => {
      for (let q = -6; q <= 6; q++) if (cruce[k + q]) return false;
      return true;
    };
    for (let k = 0; k + 1 < n; k++) {
      if (cruce[k] || cruce[k + 1]) continue;
      const p = this.en(c, (k + 0.5) * paso),
        // La máscara va con el dibujo del tramo; la cadena puede ir al revés.
        q = c.t[c.k],
        m = p.r.carrilBus,
        w = p.r[4] / 2 - 0.36,
        una = p.r.oneway,
        total = p.r.lanes || p.r.laneCount || (una ? m.ida || m.vuelta || 2 : max(2, m.ida + m.vuelta));
      if (!this.adentro(p.x, p.z)) continue;
      for (const [ida, mascara, nn] of [[1, m.mi, m.ida], [-1, m.mv, m.vuelta]]) {
        if (!mascara) continue;
        const d = ida * (q.va ? 1 : -1), // hacia dónde se anda, en metros de la cadena
          carriles = una ? total : max(1, round(total / 2)),
          lw = (una ? 2 * w : w) / carriles;
        if (lw < 2) continue; // no entra un colectivo: el dato no es de esta calle
        for (let b = 0; b < 6; b++) {
          if (!(mascara & (1 << b))) continue;
          // Contado desde la derecha; el de la izquierda de todo, desde la izquierda (OSM y el juego pueden contar distinto los carriles).
          const carril = b === nn - 1 && b > 0 ? carriles - 1 : min(b, carriles - 1),
            der = d * (w - carril * lw),
            izq = d * (w - (carril + 1) * lw),
            raya = carril === carriles - 1 && carriles > 1 && b > 0 ? der : izq;
          if (carriles > 1 && (lejos(k) || k % 2 === 0)) this.raya(B, c, k * paso, (k + (lejos(k) ? 1 : 0.6)) * paso, raya, 0.1, 0xd9ae4c, 0.05);
          if (lejos(k) && (k * paso - ultima > 70 || k * paso === ultima)) {
            const s = k * paso + (d > 0 ? 0 : 7.4);
            if (k * paso + 9 < c.L && lejos(k + 3)) {
              this.texto(B, c, s, (der + izq) / 2, d, ["SOLO", "BUS"]);
              ultima = k * paso;
            }
          }
        }
      }
    }
  }

  estacion(e, { solido, techado, vidrio, luz, rotulos, menudo }, fila) {
    const { c, lado: l, s0, s1, P } = e,
      E = estilo(e.corredor),
      o = (q, s = s0) => l * (this.en(c, s).r[4] / 2 + q),
      rampa = min(2.4, (s1 - s0) / 6),
      a = s0 + rampa,
      b = s1 - rampa,
      wb = o(0, (s0 + s1) / 2);
    // Andén: losa gris, borde táctil amarillo, el frente amarillo del cordón y una rampa en cada punta.
    const O = (q) => wb + l * q;
    const piso = e.refugio ? techado : solido;
    this.barra(piso, c, a, b, O(0.02), O(0.3), -0.45, ALTO, AMARILLO, { lados: 0xd29a20, puntas: false });
    this.barra(piso, c, a, b, O(0.3), O(P), -0.45, ALTO, 0x96938b, { lados: 0x827e76, puntas: false });
    for (const [x, y, ha, hb] of [[s0, a, 0.02, ALTO], [b, s1, ALTO, 0.02]]) {
      const p = [this.pt(c, x, O(0.02), ha), this.pt(c, y, O(0.02), hb), this.pt(c, y, O(P), hb), this.pt(c, x, O(P), ha)],
        f = [this.pt(c, x, O(0.02), -0.4), this.pt(c, y, O(0.02), -0.4), this.pt(c, y, O(P), -0.4), this.pt(c, x, O(P), -0.4)];
      solido.quad(p[0], p[1], p[2], p[3], 0x8b8880);
      solido.quad(f[0], f[1], p[1], p[0], 0xc9962a);
      solido.quad(f[3], f[2], p[2], p[3], 0x8f8b82);
    }
    // Con la avenida más alta o más baja, el murito de atrás.
    const orilla = (s) => {
      const h = this.desnivel(c, s, l);
      return h > ALTO - 0.05 ? [-0.45, h + 0.12] : [min(-0.45, h - 0.3), ALTO - 0.01];
    };
    if ([a, (a + b) / 2, b].some((s) => abs(this.desnivel(c, s, l) - 0.1) > 0.15)) this.barra(solido, c, s0, s1, O(P) - l * 0.12, O(P) + l * 0.04, -0.45, ALTO, 0x9d998f, { lados: 0x8f8b82, borde: orilla });
    e.y = this.pt(c, (s0 + s1) / 2, O(P / 2), ALTO)[1];
    const fondo = O(P - 0.28),
      caja = (B, s, q, ds, dq, y0, y1, color) => this.barra(B, c, s - ds, s + ds, min(q - dq, q + dq), max(q - dq, q + dq), y0, y1, color, { abajo: color });
    e.lamparas = [];
    e.muros = [];
    const muro = (sa, sb, q) => {
      for (let s = sa; s < sb - 0.1; s += 6) {
        const p = this.pt(c, s, q, 0),
          r = this.pt(c, min(sb, s + 6), q, 0);
        e.muros.push([p[0], p[2], r[0], r[2], 0.12]);
      }
    };
    // Baranda en las puntas del fondo, hacia la avenida (y en todo el andén si no lleva refugio).
    const baranda = (sa, sb) => {
      for (const y of [0.55, 1.02]) this.barra(menudo, c, sa, sb, fondo - 0.025, fondo + 0.025, ALTO + y - 0.025, ALTO + y + 0.025, 0x777b7e, { trozo: 6 });
      for (let s = sa; s <= sb + 0.01; s += max(1.2, (sb - sa) / ceil((sb - sa) / 2))) caja(menudo, s, fondo, 0.025, 0.025, ALTO, ALTO + 1.02, 0x777b7e);
    };
    const vanos = max(2, floor((b - a - 1) / 4)),
      V = min(4.4, (b - a - 1) / vanos),
      t0 = (a + b) / 2 - (vanos * V) / 2,
      t1 = t0 + vanos * V;
    if (!e.refugio) {
      baranda(a, b);
      muro(a, b, fondo);
      this.poste(e, a + 1, O(0.5 + (P - 0.8) / 2), menudo, rotulos, fila);
      return;
    }
    baranda(a - rampa * 0.6, t0);
    baranda(t1, b + rampa * 0.6);
    muro(a - rampa * 0.6, b + rampa * 0.6, fondo);
    const alas = E.alas && P > 2.6,
      medio = alas ? O(P / 2) : fondo,
      // Alto del techo a q metros del borde: sube hacia el carril; en alas, hacia los dos lados.
      techo = (q) => ALTO + (alas ? 2.75 + (1.05 * abs(q - P / 2)) / (P / 2) : 3.25 - (0.55 * q) / P);
    for (let k = 0; k <= vanos; k++) {
      const s = t0 + k * V;
      caja(techado, s, medio, 0.09, 0.11, ALTO, techo(alas ? P / 2 : P - 0.28), MARCO);
      // La ménsula que lleva el techo.
      for (const [q0, q1] of alas ? [[0.05, P / 2], [P / 2, P - 0.05]] : [[0.12, P - 0.2]]) this.barra(techado, c, s - 0.06, s + 0.06, O(q0), O(q1), techo(q0) - 0.2, techo(q0), MARCO, { ya2: techo(q1) - 0.2, yb2: techo(q1), abajo: MARCO });
    }
    // Techo: arriba oscuro, abajo del color del corredor; con las líneas de luz.
    for (const [q0, q1] of alas ? [[-0.1, P / 2], [P / 2, P + 0.02]] : [[0.05, P - 0.02]])
    {
      this.barra(solido, c, t0 - 0.7, t1 + 0.7, O(q0), O(q1), techo(q0), techo(q0) + 0.09, 0x3a3d41, { ya2: techo(q1), yb2: techo(q1) + 0.09, lados: MARCO });
      this.barra(techado, c, t0 - 0.68, t1 + 0.68, O(q0), O(q1), techo(q0) - 0.012, techo(q0) - 0.002, E.abajo, { ya2: techo(q1) - 0.012, yb2: techo(q1) - 0.002, lados: MARCO, abajo: E.abajo, puntas: false });
    }
    for (const q of alas ? [P * 0.2, P * 0.8] : [P * 0.3, P * 0.68]) this.barra(luz, c, t0 - 0.4, t1 + 0.4, O(q - 0.045), O(q + 0.045), techo(q) - 0.05, techo(q) - 0.02, 0xffffff, { abajo: 0xffffff, trozo: 8 });
    for (let s = t0 + 5; s < t1; s += 17) {
      const p = this.pt(c, s, O(P * 0.4), 3);
      e.lamparas.push(p[0], p[1], p[2]);
    }
    // Fondo: banda con el nombre arriba, paños de vidrio y rejilla, y los asientos.
    const atras = alas ? medio : fondo;
    for (let k = 0; k < vanos; k++) {
      const sa = t0 + k * V + 0.12,
        sb = t0 + (k + 1) * V - 0.12;
      if (k % 3 !== 2 || !alas) {
        const p = [this.pt(c, sa, atras, ALTO + 0.45), this.pt(c, sb, atras, ALTO + 0.45), this.pt(c, sb, atras, ALTO + 1.95), this.pt(c, sa, atras, ALTO + 1.95)];
        if ((k + e.a) % 4 === 1) {
          // Panel lleno: el mapa de la línea o un aviso, sin marcas.
          this.barra(techado, c, sa + 0.1, sb - 0.1, atras - 0.035, atras + 0.035, ALTO + 0.4, ALTO + 2, MARCO, { trozo: 5 });
          const tono = [0x2c6f8c, 0xb9b6ac, 0x8a3d3a, 0x3c5f49][(k * 7 + e.a) & 3];
          for (const m of [-0.045, 0.045]) {
            const y = (h) => ALTO + 0.5 + h,
              cara = (a, b, h0, h1, color, q = m) => techado.quad(this.pt(c, a, atras + q, y(h0)), this.pt(c, b, atras + q, y(h0)), this.pt(c, b, atras + q, y(h1)), this.pt(c, a, atras + q, y(h1)), color);
            cara(sa + 0.2, sb - 0.2, 0, 1.4, tono);
            // El plano de la línea: una raya con sus paradas; en los otros, una franja y el texto como renglones.
            const claro = tono === 0xb9b6ac ? 0x33363a : 0xe6e3da;
            cara(sa + 0.5, sb - 0.5, 1.12, 1.24, claro, m * 1.12);
            for (let i = 0; i < 4; i++) cara(sa + 0.5, sb - 0.9 - 0.35 * (i & 1), 0.25 + 0.2 * i, 0.3 + 0.2 * i, claro, m * 1.12);
          }
        } else {
          vidrio.quad(p[0], p[1], p[2], p[3], 0xb8c8c8);
          for (const y of [0.45, 1.2, 1.95]) this.barra(menudo, c, sa, sb, atras - 0.02, atras + 0.02, ALTO + y - 0.02, ALTO + y + 0.02, MARCO, { trozo: 5 });
        }
      }
      const y0 = ALTO + 2.1,
        y1 = ALTO + 2.5;
      this.barra(solido, c, sa - 0.1, sb + 0.1, atras - 0.05, atras + 0.05, y0 - 0.03, y1 + 0.03, MARCO, { abajo: MARCO, trozo: 5 });
      for (const m of [1, -1]) this.rotulo(rotulos, c, sa, sb, atras - l * m * 0.062, y0, y1, -l * m, fila((k & 1 ? "c:" : "e:") + (k & 1 ? e.corredor : e.nombre || e.corredor)));
      if (k % 2 === 0) {
        // Asientos negros de a cuatro, contra el fondo.
        const q = atras - l * 0.42,
          largo = min(1.05, V / 2 - 0.4);
        caja(menudo, (sa + sb) / 2, q, largo, 0.2, ALTO + 0.42, ALTO + 0.47, 0x1d1e21);
        caja(menudo, (sa + sb) / 2, atras - l * 0.2, largo, 0.025, ALTO + 0.5, ALTO + 0.88, 0x1d1e21);
        for (const x of [-0.7, 0.7]) caja(menudo, (sa + sb) / 2 + x * largo, q, 0.03, 0.16, ALTO, ALTO + 0.42, 0x55585b);
      } else if (k % 4 === 1) caja(menudo, sa + 0.3, atras - l * 0.32, 0.17, 0.17, ALTO, ALTO + 0.85, 0x37503f); // cesto
    }
    // El nombre, de frente al que llega.
    const q0 = O(0.25),
      q1 = O(P - 0.15);
    for (const [s, d] of [[t0 - 0.72, -1], [t1 + 0.72, 1]]) {
      const y = ALTO + (alas ? 2.35 : 2.6),
        u = fila("e:" + (e.nombre || e.corredor)),
        h = min(0.42, (P - 0.4) / 8.2 + 0.12);
      this.barra(solido, c, s - 0.03, s + 0.03, min(q0, q1), max(q0, q1), y - 0.03, y + h + 0.03, MARCO, { abajo: MARCO });
      const x = s + d * 0.042,
        [p, q] = d < 0 ? [min(q0, q1), max(q0, q1)] : [max(q0, q1), min(q0, q1)];
      rotulos.quad4(this.pt(c, x, p, y), this.pt(c, x, q, y), this.pt(c, x, q, y + h), this.pt(c, x, p, y + h), u);
    }
  }
  // Cartel a lo largo del andén; hacia: el lado (+ a la derecha de la cadena) desde el que se lee.
  rotulo(B, c, sa, sb, o, y0, y1, hacia, u) {
    // Mirando desde la derecha hacia el eje, la cadena corre de izquierda a derecha.
    const [a, b] = hacia > 0 ? [sa, sb] : [sb, sa];
    B.quad4(this.pt(c, a, o, y0), this.pt(c, b, o, y0), this.pt(c, b, o, y1), this.pt(c, a, o, y1), u);
  }
  poste(e, s, o, B, rotulos, fila) {
    this.barra(B, e.c, s - 0.03, s + 0.03, o - 0.03, o + 0.03, ALTO, ALTO + 2.7, 0x55585b);
    this.rotulo(rotulos, e.c, s - 1, s + 1, o - e.lado * 0.05, ALTO + 2.3, ALTO + 2.55, -e.lado, fila("e:" + (e.nombre || e.corredor)));
  }
  // Cartel redondo azul de circulación exclusiva, de frente al que llega; el dorso, gris.
  cartel([x, z, y, dx, dz], { solido: menudo, rotulos }, fila) {
    const q = (a, o, h) => [x + dx * a - dz * o, y + h, z + dz * a + dx * o],
      r = 0.035;
    for (const [a, b, u, v] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) menudo.quad(q(a, b, -0.3), q(u, v, -0.3), q(u, v, 2.75), q(a, b, 2.75), 0x7d8184);
    const R = 0.36;
    rotulos.quad4(q(-0.05, -R, 2.05), q(-0.05, R, 2.05), q(-0.05, R, 2.05 + 2 * R), q(-0.05, -R, 2.05 + 2 * R), fila("exclusivo"));
    menudo.quad(q(0.045, -R * 0.7, 2.05), q(0.045, R * 0.7, 2.05), q(0.045, R * 0.7, 2.05 + 2 * R), q(0.045, -R * 0.7, 2.05 + 2 * R), 0x9a9da0);
    this.postes.push([x, z]);
  }
}
