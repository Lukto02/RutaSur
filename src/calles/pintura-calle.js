// Lo que se pinta en una esquina: las sendas de los cruces con semáforo que OpenStreetMap no trae (tiene cargadas las de uno de
// cada seis), la línea de detención de cada mano que llega y las flechas de los carriles (las de OSM, turn:lanes, o las que salen
// de por dónde se puede seguir). Sólo decide qué va y dónde; lo dibuja signals.js. Sin nada del navegador (pintura-calle.test.js).

import { apagado } from "./asfalto-ciudad.js";

const CALLES = new Set(["trunk", "primary", "secondary", "tertiary", "minor"]);
const AVENIDAS = new Set(["trunk", "primary", "secondary"]);
export const SENDA = 1.5; // m del eje de la senda a cada borde
const RETIRO = 2.6, // del cordón de la transversal al eje de la senda: queda detrás del arco de la esquina
  DETENCION = SENDA + 1.2, // del eje de la senda a la línea de detención
  ENTRE = 14; // m de la senda a la esquina siguiente: con menos (el paso entre las dos manos de una avenida) no entra una senda

const clave = (x, z) => Math.round(x / 1.5) * 1e5 + Math.round(z / 1.5);
const plana = (r) => !r.bridge && !r.foso && !((r.start || 0) > 0.3) && !((r.end || 0) > 0.3);
/** Si la calle puede llevar senda: calle de ciudad, a nivel, de asfalto u hormigón. */
const llevaSenda = (r) => CALLES.has(r[5]) && plana(r) && !r.dirt && !r.sett && !r.ramp && !r.ring && !r.bus;
const llega = (b) => (b.fin ? b.seg.oneway !== -1 : b.seg.oneway !== 1);
const sale = (b) => (b.fin ? b.seg.oneway !== 1 : b.seg.oneway !== -1);

/** Los nudos de la red: { x, z, brazos: [{ seg, L, dx, dz (alejándose del nudo), fin (si el tramo termina acá) }] }. */
export function red(roads) {
  const nudos = new Map();
  for (const seg of roads) {
    if (!CALLES.has(seg[5]) || seg.bus) continue;
    const [x, z, u, v] = seg,
      L = Math.hypot(u - x, v - z);
    if (L < 0.5) continue;
    for (const [px, pz, s, fin] of [[x, z, 1, 0], [u, v, -1, 1]]) {
      const k = clave(px, pz);
      if (!nudos.has(k)) nudos.set(k, { x: px, z: pz, brazos: [] });
      nudos.get(k).brazos.push({ seg, L, dx: (s * (u - x)) / L, dz: (s * (v - z)) / L, fin });
    }
  }
  return nudos;
}
/** El brazo que sigue derecho pasando la otra punta, si ahí no hay esquina. */
function sigue(nudos, b) {
  const [x, z, u, v] = b.seg,
    n = nudos.get(b.fin ? clave(x, z) : clave(u, v));
  if (!n || n.brazos.length !== 2) return null;
  const o = n.brazos.find((q) => q.seg !== b.seg);
  return o && o.dx * b.dx + o.dz * b.dz > 0.9 && Math.abs(o.seg[4] - b.seg[4]) < 2.5 && !o.seg.oneway === !b.seg.oneway ? o : null;
}
/** El punto a d metros del nudo por el brazo b: { x, z, dx, dz, seg, b }; null si antes hay otra esquina o se corta. */
export function andar(nudos, b, d) {
  for (let k = 0; b && k < 12; k++) {
    if (d <= b.L) {
      const [x, z, u, v] = b.seg,
        [px, pz] = b.fin ? [u, v] : [x, z];
      return { x: px + b.dx * d, z: pz + b.dz * d, dx: b.dx, dz: b.dz, seg: b.seg, b };
    }
    d -= b.L;
    b = sigue(nudos, b);
  }
  return null;
}
/** Metros por el brazo hasta la esquina siguiente (o hasta `tope`). */
function hastaOtra(nudos, b, tope) {
  let l = 0;
  for (let k = 0; b && k < 12 && l < tope; k++) (l += b.L), (b = sigue(nudos, b));
  return l;
}
/** A cuántos metros del nudo va el eje de la senda del brazo b: pasando el cordón de las que cruzan. */
export function retiro(n, b) {
  let d = 0;
  for (const o of n.brazos) {
    const sen = Math.abs(b.dx * o.dz - b.dz * o.dx),
      cos = b.dx * o.dx + b.dz * o.dz;
    if (o === b || sen < 0.35) continue;
    // La que cruza en diagonal hacia este lado tapa más de un costado que del otro.
    d = Math.max(d, (o.seg[4] / 2 + (Math.max(0, cos) * b.seg[4]) / 2) / sen);
  }
  return d && d + RETIRO;
}

/**
 * roads: tramos. signals, crossings: puntos [x, z] de OSM. pintan(n): si se pinta también esa esquina, que no tiene semáforo.
 * adentro(x, z): si es de esta tesela. ocupada(x, z, segs): si ahí hay otra calzada o algo que no se pinta.
 * Devuelve { sendas: [[x, z]] (las que faltan), detenciones: [{ x, z, ux, uz, o0, o1, seg }] } con (ux, uz) el sentido en que se
 * anda y o0..o1 lo que cubre a lo ancho, positivo hacia la derecha.
 */
export function esquinas({ roads, signals, crossings, nudos = red(roads), pintan = () => false, adentro = () => true, ocupada = () => false }) {
  const conLuz = new Set(),
    out = { sendas: [], detenciones: [] };
  if (apagado) return out;
  // El semáforo de OSM está en el nudo o sobre cada calle, unos metros antes.
  const cruces = [...nudos.values()].filter((n) => n.brazos.length >= 3),
    celda = new Map(),
    de = (x, z) => Math.floor(x / 25) + "," + Math.floor(z / 25);
  for (const n of cruces) celda.has(de(n.x, n.z)) ? celda.get(de(n.x, n.z)).push(n) : celda.set(de(n.x, n.z), [n]);
  for (const [x, z] of signals) {
    let mejor = null,
      d = 22;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of celda.get(de(x + a * 25, z + b * 25)) || []) {
      const e = Math.hypot(n.x - x, n.z - z);
      if (e < d) (d = e), (mejor = n);
    }
    if (mejor) conLuz.add(mejor);
  }
  for (const n of cruces) {
    const luz = conLuz.has(n);
    if (!adentro(n.x, n.z) || (!luz && !pintan(n))) continue;
    n.luz = luz;
    for (const b of n.brazos) {
      if (!llevaSenda(b.seg)) continue;
      const hw = b.seg[4] / 2,
        d = retiro(n, b);
      if (!d || d > 24) continue;
      // La que ya está en el mapa manda, donde esté.
      let ya = 0;
      for (const [x, z] of crossings) {
        const a = (x - n.x) * b.dx + (z - n.z) * b.dz;
        if (a > 1 && a < d + 10 && Math.abs((z - n.z) * b.dx - (x - n.x) * b.dz) < hw + 1.5) ya = Math.max(ya, a);
      }
      if (!ya) {
        if (hastaOtra(nudos, b, d + ENTRE) < d + ENTRE) continue;
        const p = andar(nudos, b, d);
        if (!p || !llevaSenda(p.seg)) continue;
        const segs = n.brazos.map((o) => o.seg);
        if ([-1, 0, 1].some((k) => ocupada(p.x - k * p.dz * (hw - 0.6), p.z + k * p.dx * (hw - 0.6), p.seg, b.seg, segs))) continue;
        out.sendas.push([p.x, p.z]);
        ya = d;
      }
      if (!luz || !llega(b)) continue; // sin semáforo no se pinta: la que tiene paso no frena
      const p = andar(nudos, b, ya + DETENCION);
      if (!p || !llevaSenda(p.seg)) continue;
      const w = p.seg[4] / 2 - 0.35;
      out.detenciones.push({ x: p.x, z: p.z, ux: -p.dx, uz: -p.dz, o0: p.seg.oneway ? -w : 0.25, o1: w, seg: p.seg });
    }
  }
  return out;
}

const GIRO = { left: "izquierda", sharp_left: "izquierda", reverse: "izquierda", right: "derecha", sharp_right: "derecha", through: "derecho", slight_left: "abre-izquierda", slight_right: "abre-derecha", merge_to_left: "abre-izquierda", merge_to_right: "abre-derecha" };
/** turn:lanes de OSM ("left|through;right") a flechas por carril, de izquierda a derecha. */
export const deOsm = (texto) => texto.split("|").map((c) => [...new Set(c.split(";").map((f) => GIRO[f]).filter(Boolean))]);
/** Flechas de n carriles según por dónde se puede seguir: { izquierda, derecho, derecha }. */
export function carriles(n, { izquierda, derecho, derecha }) {
  const out = Array.from({ length: n }, () => (derecho ? ["derecho"] : []));
  if (!derecho) {
    if (izquierda && derecha) for (let k = 0; k < n; k++) n === 1 ? out[k].push("izquierda", "derecha") : out[k].push(k < n / 2 ? "izquierda" : "derecha");
    else for (const c of out) c.push(izquierda ? "izquierda" : "derecha");
    return izquierda || derecha ? out : out.map(() => []);
  }
  // Una sola flecha con tres puntas no existe: con un carril y las tres salidas no se pinta nada.
  if (n === 1 && izquierda && derecha) return [[]];
  if (izquierda) out[0].push("izquierda");
  if (derecha) out[n - 1].push("derecha");
  return out;
}

/**
 * Las flechas: giros: [{ que, p: [[x, z] 12 m antes, [x, z] el final] }] de OSM (giros.js); carrilesDe(seg): cuántos carriles;
 * lleva(seg): si a esa calle se le pintan aunque OSM no diga nada. Devuelve [{ x, z, ux, uz, tipos, seg }].
 */
export function flechas({ roads, nudos = red(roads), giros = [], carrilesDe, lleva, adentro = () => true, ocupada = () => false }) {
  const out = [];
  const poner = (p, lista, n, dobleMano) => {
    const inner = p.seg[4] / 2 - 0.36,
      ux = -p.dx,
      uz = -p.dz;
    lista.forEach((tipos, k) => {
      if (!tipos.length) return;
      const o = dobleMano ? (inner * (k + 0.5)) / n : -inner + (2 * inner * (k + 0.5)) / n,
        x = p.x - o * uz,
        z = p.z + o * ux;
      if (adentro(x, z) && !ocupada(x, z, p.seg, p.seg, [])) out.push({ x, z, ux, uz, tipos, seg: p.seg });
    });
  };
  const usados = new Set();
  for (const n of nudos.values()) {
    if (n.brazos.length < 3) continue;
    for (const b of n.brazos) {
      const r = b.seg;
      if (!llega(b) || !CALLES.has(r[5]) || r.dirt || r.sett || r.ring || r.bridge) continue;
      const osm = giros.find((g) => {
        const [a, c] = g.p,
          l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return Math.hypot(c[0] - n.x, c[1] - n.z) < 10 && ((a[0] - c[0]) * b.dx + (a[1] - c[1]) * b.dz) / l > 0.85 && Math.abs((a[1] - n.z) * b.dx - (a[0] - n.x) * b.dz) < r[4] / 2 + 1;
      });
      if (osm) usados.add(osm);
      if (!osm && !lleva(r)) continue;
      const total = carrilesDe(r),
        m = r.oneway ? total : total >> 1;
      if (m < 1) continue;
      const largo = hastaOtra(nudos, b, 90),
        d = Math.max(15, retiro(n, b) + DETENCION + 3);
      if (largo < d + 13) continue;
      let lista;
      if (osm) lista = deOsm(osm.que);
      else {
        const sal = { izquierda: false, derecho: false, derecha: false };
        for (const o of n.brazos) {
          if (o === b || !sale(o)) continue;
          const g = Math.atan2(-b.dx * o.dz + b.dz * o.dx, -b.dx * o.dx - b.dz * o.dz);
          if (Math.abs(g) < 0.6) sal.derecho = true;
          else if (g > 0 && g < 2.6) sal.derecha = true;
          // En la avenida de doble mano no se dobla a la izquierda (ley 24.449, art. 44), y el brazo corto que da a la otra mano
          // del cantero es lo mismo.
          else if (g < 0 && g > -2.6 && (r.oneway || !AVENIDAS.has(r[5])) && hastaOtra(nudos, o, 30) >= 30) sal.izquierda = true;
        }
        lista = carriles(m, sal);
      }
      // Dos juegos en la cuadra larga de una avenida, como se pintan.
      for (const e of AVENIDAS.has(r[5]) && largo > d + 48 ? [d, d + 32] : [d]) {
        const p = andar(nudos, b, e);
        if (p && Math.abs(p.seg[4] - r[4]) < 1.2) poner(p, lista, lista.length, !r.oneway);
      }
    }
  }
  // Las de OSM que no terminan en una esquina: el carril que se abre hacia una salida.
  for (const g of giros) {
    if (usados.has(g)) continue;
    const [a, c] = g.p,
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
      ux = (c[0] - a[0]) / l,
      uz = (c[1] - a[1]) / l;
    let mejor = null,
      d = 4;
    for (const r of roads) {
      if (!r.oneway || r.dirt || r.ring || r.bus || r[5] === "service" || r[5] === "track") continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
        dx = (r[2] - r[0]) / L,
        dz = (r[3] - r[1]) / L,
        t = (a[0] - r[0]) * dx + (a[1] - r[1]) * dz;
      if (t < 5 || t > L - 5 || (dx * ux + dz * uz) * r.oneway < 0.95) continue;
      const e = Math.abs((a[1] - r[1]) * dx - (a[0] - r[0]) * dz);
      if (e < d) (d = e), (mejor = { x: r[0] + dx * t, z: r[1] + dz * t, dx: -dx * r.oneway, dz: -dz * r.oneway, seg: r });
    }
    const lista = deOsm(g.que);
    if (mejor && carrilesDe(mejor.seg) === lista.length) poner(mejor, lista, lista.length, false);
  }
  return out;
}

const tira = (P, r) => {
  // Una franja de medio ancho r por los puntos P, con inglete.
  const out = [],
    lados = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = (-(b[1] - a[1]) / l) * r,
        ny = ((b[0] - a[0]) / l) * r;
      return [[p[0] + nx, p[1] + ny], [p[0] - nx, p[1] - ny]];
    });
  for (let i = 1; i < P.length; i++) out.push([lados[i - 1][0], lados[i][0], lados[i][1]], [lados[i - 1][0], lados[i][1], lados[i - 1][1]]);
  return out;
};
const punta = ([a, b], ang, largo, medio) => {
  const c = Math.cos(ang),
    s = Math.sin(ang);
  return [[a + c * largo, b + s * largo], [a - s * medio, b + c * medio], [a + s * medio, b - c * medio]];
};
const hechas = new Map();
/** Triángulos de una flecha en metros [adelante, derecha], de 0 (la cola) a 5 (la punta). */
export function figura(tipos) {
  const k = [...tipos].sort().join();
  if (hechas.has(k)) return hechas.get(k);
  const T = [],
    solo = tipos.length === 1;
  if (tipos.includes("derecho")) T.push(...tira([[0, 0], [3.5, 0]], 0.09), punta([3.45, 0], 0, 1.55, 0.38));
  for (const [t, s] of [["derecha", 1], ["izquierda", -1]])
    if (tipos.includes(t)) {
      const a = solo ? 2.5 : 1.3;
      T.push(...tira([[solo ? 0 : a - 0.9, 0], [a, 0], [a + 0.5, s * 0.12], [a + 0.75, s * 0.42], [a + 0.8, s * 0.6]], 0.09), punta([a + 0.8, s * 0.55], (s * Math.PI) / 2, 0.75, solo ? 0.62 : 0.5));
    }
  for (const [t, s] of [["abre-derecha", 1], ["abre-izquierda", -1]])
    if (tipos.includes(t)) {
      const a = solo ? 2 : 1.2;
      T.push(...tira([[solo ? 0 : a - 0.8, 0], [a, 0], [a + 1.3, s * 0.65]], 0.09), punta([a + 1.25, s * 0.62], s * 0.46, 1.35, 0.36));
    }
  hechas.set(k, T);
  return T;
}
