// Giros prohibidos y obligados, flechas de los carriles y carteles de las salidas de OpenStreetMap (survey/osm-giros.py, un JSON
// por tesela z11 en public/osm-giros/), puestos sobre los nudos y arcos del grafo de calles (city.js). Los respetan el GPS
// (camino.js) y el tránsito (city.js `next`). Sin nada del navegador (giros.test.js). Datos © OpenStreetMap contributors, ODbL.
import { remember } from "../mapa/lru.js";

const files = new Map();
/** De dónde sale cada archivo; las herramientas de survey/ ponen acá el suyo (en node no hay servidor). */
export const lector = {
  leer: (key) =>
    fetch("/osm-giros/" + key + ".json", { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)),
};
const cargar = (key) => remember(files, key, () => Promise.resolve().then(() => lector.leer(key)).catch(() => null), 8);

/** Lo de la tesela z14 (i, j) en metros del mundo; at(fi, fj): coordenadas z14 a metros. Cada cosa sale en una sola tesela. */
export async function girosDe(i, j, at) {
  const data = await cargar((i >> 3) + "-" + (j >> 3)),
    k = 8 / 65536,
    i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    out = [];
  for (const [clave, ancla] of [["g", 1], ["c", 1], ["s", 0]])
    for (const [que, ...xz] of data?.[clave] || []) {
      if (Math.floor(i0 + xz[ancla * 2] * k) !== i || Math.floor(j0 + xz[ancla * 2 + 1] * k) !== j) continue;
      const p = [];
      for (let n = 0; n < xz.length; n += 2) p.push(at(i0 + xz[n] * k, j0 + xz[n + 1] * k));
      out.push({ clave, que, p });
    }
  return out;
}

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const rumbo = (e, dir) => Math.atan2(e.ux * dir, -e.uz * dir);
const legal = (e, dir) => !e.dead && (!e.oneway || e.oneway === dir);
const punta = (e, dir) => (dir > 0 ? e.b : e.a);
/** Salidas de un nudo por donde se puede ir: [arco, sentido]. */
export function* salidas(n) {
  for (const o of n.edges) for (const d of o.a === o.b ? [1, -1] : [o.a === n ? 1 : -1]) if (legal(o, d)) yield [o, d];
}

const CERCA = 8, // m entre la esquina de OSM y el nudo del mapa base (que simplifica las calles)
  BORDE = 60;
let ids = 0;

export class Giros {
  teselas = new Map(); // tesela → sus datos
  cola = new Set(); // datos por ubicar
  cuenta = { g: [0, 0], c: [0, 0], s: [0, 0] }; // [ubicados, sin lugar] (para medir)
  constructor(graph) {
    this.graph = graph;
  }
  /** Una tesela nueva en el grafo: pide lo suyo y vuelve a ubicar lo de las vecinas que da a su borde. */
  entra(t, key, size) {
    this.bordes(t, size);
    const [i, j] = (key ?? "").split(",").map(Number);
    if (!size || t.X === undefined || !Number.isInteger(i) || !Number.isInteger(j)) return;
    girosDe(i, j, (fi, fj) => [t.X + (fi - i) * size, t.Z + (fj - j) * size]).then((datos) => this.poner(t, datos));
  }
  /** Los datos de una tesela ya en metros. */
  poner(t, datos) {
    if (!this.graph.tiles.has(t)) return;
    this.teselas.set(t, datos);
    for (const r of datos) this.cola.add(r);
  }
  sale(t, size) {
    for (const r of this.teselas.get(t) || []) {
      this.quitar(r);
      this.cola.delete(r);
    }
    this.teselas.delete(t);
    this.bordes(t, size);
  }
  bordes(t, size) {
    if (!size || t.X === undefined) return;
    for (const [u, datos] of this.teselas) {
      if (u === t || Math.abs(u.X - t.X) > size * 1.5 || Math.abs(u.Z - t.Z) > size * 1.5) continue;
      for (const r of datos) {
        const [x, z] = r.p[0];
        if (x > t.X - BORDE && x < t.X + size + BORDE && z > t.Z - BORDE && z < t.Z + size + BORDE) this.cola.add(r);
      }
    }
  }
  /** Ubica lo pendiente, `ms` por llamada. */
  paso(ms = Infinity) {
    if (!this.cola.size) return;
    const hasta = performance.now() + ms;
    for (const r of this.cola) {
      this.cola.delete(r);
      this.quitar(r);
      const c = this.cuenta[r.clave];
      if (r.anduvo !== undefined) c[r.anduvo ? 0 : 1]--;
      c[(r.anduvo = this[r.clave](r)) ? 0 : 1]++;
      if (performance.now() > hasta) break;
    }
    this.graph.giroRev = (this.graph.giroRev || 0) + 1;
  }
  quitar(r) {
    r.sacar?.();
    r.sacar = null;
  }
  /** Los arcos que llegan a la esquina q viniendo desde p (o que salen hacia p, sale = true), del mejor al peor. */
  arcos(q, p, sale) {
    const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1,
      // El rumbo con que se anda.
      ux = ((p[0] - q[0]) / L) * (sale ? 1 : -1),
      uz = ((p[1] - q[1]) / L) * (sale ? 1 : -1),
      vistos = new Set(),
      out = [];
    for (const c of this.graph.near(q[0], q[1], CERCA))
      for (const n of [c.a, c.b]) {
        const lejos = Math.hypot(n.x - q[0], n.z - q[1]);
        if (vistos.has(n) || lejos > CERCA) continue;
        vistos.add(n);
        for (const e of n.edges)
          for (const dir of [1, -1]) {
            if (!legal(e, dir) || (sale ? punta(e, -dir) : punta(e, dir)) !== n) continue;
            const cos = (e.ux * ux + e.uz * uz) * dir,
              lado = Math.abs(-(p[0] - e.ax) * e.uz + (p[1] - e.az) * e.ux);
            if (cos > 0.8 && lado < 5) out.push({ e, dir, n, s: Math.acos(Math.min(1, cos)) * 10 + lado + lejos * 0.6 });
          }
      }
    return out.sort((a, b) => a.s - b.s);
  }
  g(r) {
    const p = r.p,
      [q, fin] = [p[1], p.at(-2)];
    let tramos = null,
      nota = Infinity;
    for (const a of this.arcos(q, p[0], false)) {
      if (a.s > nota) break;
      if (p.length === 3) {
        for (const b of this.arcos(q, p[2], true)) if (b.n === a.n && a.s + b.s < nota) [tramos, nota] = [[a, b], a.s + b.s];
      } else {
        const medio = this.medio(a.n, p.slice(1, -1), this.arcos(fin, p.at(-1), true));
        if (medio && a.s + medio.s < nota) [tramos, nota] = [[a, ...medio.tramos], a.s + medio.s];
      }
    }
    if (!tramos) return false;
    const regla = { id: ++ids, tipo: r.que, tramos: tramos.map(({ e, dir }) => ({ e, dir })) },
      e = tramos[0].e;
    (e.vedas ||= []).push(regla);
    r.sacar = () => (e.vedas = e.vedas.filter((q) => q !== regla));
    return true;
  }
  /** Por qué arcos se va de n por la calle del medio (puntos pts) hasta alguna de las salidas. */
  medio(n, pts, salen) {
    let best = null;
    const cerca = (m) => {
      let d = Infinity;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1],
          ux = pts[i][0] - ax,
          uz = pts[i][1] - az,
          t = Math.max(0, Math.min(1, ((m.x - ax) * ux + (m.z - az) * uz) / (ux * ux + uz * uz || 1)));
        d = Math.min(d, Math.hypot(ax + ux * t - m.x, az + uz * t - m.z));
      }
      return d < CERCA;
    };
    const buscar = (m, tramos, vistos) => {
      for (const b of salen)
        if (b.n === m) {
          const s = b.s + (tramos.length ? 0 : 6);
          if (!best || s < best.s) best = { tramos: [...tramos, b], s };
        }
      if (tramos.length > 7) return;
      for (const [e, dir] of salidas(m)) {
        const k = punta(e, dir);
        if (!vistos.has(k) && cerca(k)) buscar(k, [...tramos, { e, dir }], new Set(vistos).add(k));
      }
    };
    buscar(n, [], new Set([n]));
    return best;
  }
  c(r) {
    const a = this.arcos(r.p[1], r.p[0], false)[0];
    if (!a) return false;
    const campo = a.dir > 0 ? "flechasIda" : "flechasVuelta";
    a.e[campo] = r.que.split("|").map((f) => f.split(";").filter((v) => v && v !== "none"));
    r.sacar = () => (a.e[campo] = undefined);
    return true;
  }
  s(r) {
    const a = this.arcos(r.p[0], r.p[1], true).find((q) => q.e.ramp);
    if (!a) return false;
    const [numero, destino] = r.que.split(";");
    a.e.cartel = { numero, destino };
    r.sacar = () => (a.e.cartel = undefined);
    return true;
  }
}

/** Flechas pintadas de los carriles de e yendo para dir, de izquierda a derecha: [["left"], ["through", "right"]] o undefined. */
export const flechas = (e, dir) => (dir > 0 ? e.flechasIda : e.flechasVuelta);

/**
 * Pasar de (e, dir) a (o, d): { malo: ¿lo prohíbe OSM?, pend } con las prohibiciones que pasan por una calle del medio y siguen
 * vivas (se le dan a la llamada siguiente).
 */
export function seguir(pend, e, dir, o, d) {
  let malo = false,
    out = null;
  const mirar = (r, i) => {
    const q = r.tramos[i + 1],
      es = q.e === o && q.dir === d;
    if (i + 2 === r.tramos.length) malo ||= es === (r.tipo === 1);
    else if (es) (out ||= []).push({ r, i: i + 1 });
  };
  for (const r of e.vedas || []) if (r.tramos[0].dir === dir) mirar(r, 0);
  for (const { r, i } of pend || []) mirar(r, i);
  return { malo, pend: out };
}

/**
 * La regla argentina (ley 24.449, art. 44): en un semáforo de avenida de doble mano no se dobla a la izquierda (ni se pega la
 * vuelta), salvo que esté habilitado: flecha pintada a la izquierda en OSM, o que no haya otra salida. Con cantero en el medio
 * también es doble mano: la calle por la que se dobla llega a la otra mano a menos de 45 m.
 */
export function izquierdaVedada(e, dir, o, d) {
  if (!e.lights?.[dir] || e.ramp || e.ring || (e.rank < 2.5 && e.lanes < 2) || !doblaIzquierda(e, dir, o, d)) return false;
  if (e.oneway && !dobleConCantero(e, dir, o, d)) return false;
  if (flechas(e, dir)?.some((c) => c.some((f) => /left|reverse/.test(f)))) return false;
  for (const [q, k] of salidas(punta(e, dir))) if (q !== e && !doblaIzquierda(e, dir, q, k) && !seguir(null, e, dir, q, k).malo) return true;
  return false;
}
const doblaIzquierda = (e, dir, o, d) => o === e || wrap(rumbo(o, d) - rumbo(e, dir)) < -0.6;
function dobleConCantero(e, dir, o, d) {
  let largo = 0;
  for (let k = 0; k < 4 && (largo += o.len) < 45; k++) {
    const n = punta(o, d);
    let sigue = null;
    for (const [q, s] of salidas(n)) {
      if (q === o) continue;
      const cos = (q.ux * e.ux + q.uz * e.uz) * s * dir;
      if (cos < -0.9 && q.oneway && q.kind === e.kind) return true;
      if ((q.ux * o.ux + q.uz * o.uz) * s * d > 0.9) sigue = [q, s];
    }
    if (!sigue) return false;
    [o, d] = sigue;
  }
  return false;
}
