/**
 * Cómo doblan los largos (colectivos, camiones y articulados) en las esquinas de verdad.
 *
 * Un auto cabe en la esquina siguiendo el medio de su carril; un colectivo de 11,6 m no: el eje de atrás corta por adentro y la trompa barre por
 * afuera. Lo que hace el chofer es abrirse antes, seguir derecho unos metros de más y entrar ancho a la calle nueva, usando el otro
 * carril si está libre. Acá se prueba eso mismo: unas cuantas maneras de tomar la esquina (`MANERAS`), cada una andada entera con el
 * vehículo real, su eje de atrás y su remolque, contra lo que hay (estacionados, postes, paredes) y contra el cordón. Queda la que no toca
 * nada invadiendo lo menos posible. La cuenta se hace una vez por esquina y por medida, y de a poco (`PRESUPUESTO`).
 */
import { contact, pair } from "../fisica/collide.js";
import { deckAt } from "../calles/bridges.js";
import { trailerFollow } from "../vehiculos/trucks.js";
import { corner, lanePoint, nominal } from "./city.js";

const { abs, atan2, cos, hypot, max, min, sin, sign } = Math;
const clamp = (x, a, b) => max(a, min(b, x));

// Dónde va el eje de atrás (del centro de la pieza que dobla, en largos de ella) y cuánto hay entre ejes. El O 405: 5,85 m entre ejes.
const EJES = { bus: [0.235, 0.505], truck: [0.2, 0.55], semi: [0.3, 0.58], acoplado: [0.19, 0.55] };
const TOPE = 1.03; // tangente de lo que gira la rueda de adelante (46°)
/** Medidas para manejarlo: { eje, bat, k, A, W } o null si es un auto o una moto. */
export function medidas(kind, L, W, art) {
  const E = EJES[kind];
  if (!E) return null;
  const bat = E[1] * L,
    trailer = art ? { A: art.trailer.L / 2, W: W / 2, rr: 0.3 } : null;
  return { eje: E[0] * L, bat, k: min(0.27, TOPE / bat), A: L / 2, W: W / 2, art, trailer, clase: `${kind}${L.toFixed(1)}${art ? "+" + art.trailer.L.toFixed(1) : ""}` };
}

/**
 * Curvatura del volante para ir del eje de atrás a un punto del camino a la distancia `mira` (más allá del eje de adelante, así la trompa
 * va por el camino y la cola corta por adentro, como en la calle).
 */
export function volante(G, x, z, h, tx, tz) {
  const s = sin(h),
    c = cos(h),
    dx = tx - (x - s * G.eje),
    dz = tz - (z + c * G.eje);
  return clamp((1.5 * 2 * (dx * c + dz * s)) / (dx * dx + dz * dz || 1), -G.k, G.k);
}
/** Cuánto más allá del centro mira a la velocidad v. */
export const mira = (G, v) => G.bat - G.eje + 0.8 + 0.42 * max(0, v - 2);

// Maneras de tomar la esquina: cuánto se abre antes (para el lado de afuera), cuánto sigue de largo y qué tan ancho entra, en metros. Ordenadas
// por lo que molestan: la primera que pasa limpia es la que queda.
const MANERAS = [];
for (const abre of [0, 0.8, 1.6, 2.6, 4]) for (const late of [0, -1.5, 1.2, -3, 2.5, -5, 4, 5.5]) for (const ancho of [0, 0.8, -1.2, 1.6, -2.4, 2.6, 3.6]) MANERAS.push({ abre, late, ancho, nota: 0.7 * abre + 0.35 * abs(late) + 0.55 * abs(ancho) });
MANERAS.sort((a, b) => a.nota - b.nota);
const PRESUPUESTO = 1.2, // ms por cuadro, entre todos
  ANTES = 30, // m antes de la esquina desde donde se la prueba
  LEJOS = 75; // desde dónde se empieza a pensar

const costado = (e, dir, x, z) => -(x - e.ax) * e.uz * dir + (z - e.az) * e.ux * dir; // + a la derecha del eje, yendo en `dir`
/** Cuánto se sale (x, z) de la calzada de estas calles, contando el arco del cordón en la esquina (world.js cornerFillets). */
export function afuera(calles, x, z) {
  let u = 9,
    A = null;
  for (const e of calles) {
    const t = (x - e.ax) * e.ux + (z - e.az) * e.uz,
      o = abs(-(x - e.ax) * e.uz + (z - e.az) * e.ux) - e.w / 2,
      a = max(-t, t - e.len);
    if (o <= 0 && a <= 0) return 0;
    const d = hypot(max(0, o), max(0, a));
    // Entre dos calles que se cruzan, lo que falta para el arco.
    if (a <= 0) {
      if (A && abs(e.ux * A.e.ux + e.uz * A.e.uz) < 0.8) {
        const r = clamp(0.45 * max(e.w, A.e.w), 3, 6);
        if (o < r && A.o < r) u = min(u, max(0, r - hypot(r - o, r - A.o)));
      }
      if (!A || o < A.o) A = { e, o };
    }
    u = min(u, d);
  }
  return u;
}

/** Los dos tramos de una esquina con una manera puesta (copias: el recorrido no se toca). */
function trazar(r, nx, n, M, W) {
  const s = -sign(nx.side) || 1, // para dónde se abre: doblando a la derecha, a la izquierda
    tope = (e, lane, inv, s) => {
      const o = nominal(e, lane);
      return s > 0 ? max(0, e.w / 2 - W - 0.25 - o) : max(0, o + (e.oneway ? e.w / 2 - W - 0.25 : inv));
    },
    // En doble mano, abriéndose pisa el otro carril hasta un metro; entrando, lo que haga falta.
    a = s * min(M.abre, tope(r.e, r.lane, 1 - W + r.e.w * 0.08, s)),
    // Negativo: entra por adentro (doblando a la izquierda desde una calle angosta, corta por la mano contraria).
    m = M.ancho < 0 ? -s : s,
    b = m * min(abs(M.ancho), tope(nx.e, nx.lane, nx.e.w / 2 - W - 0.3, m));
  const p = { ...r, va: null, abre: null, cierra: r.cierra },
    q = { ...nx, abre: null, cierra: null };
  corner(p, q, n, M.late, a, b);
  if (a) p.abre = { d: a, a: max(p.t0, p.t1 - 27), b: max(p.t0 + 0.1, p.t1 - 9) };
  if (b) q.cierra = { d: b, a: q.t0 + 3, b: min(q.e.len, q.t0 + 20) };
  return { p, q, a, b };
}

/** Anda la esquina entera con esta manera: { nota, poses } (nota Infinity: ni vale la pena). */
export function ensayar(G, r, nx, n, M, world, solidos, calles, corte = Infinity) {
  const { p, q, a, b } = trazar(r, nx, n, M, G.W),
    V = 3.2,
    ds = 0.7,
    caja = { A: G.A + 0.05, W: G.W + 0.12, rr: 0.3 },
    cola = G.trailer && { ...G.trailer, W: G.W + 0.12 },
    pt = {},
    st = {},
    poses = [];
  let i = 0,
    rr = p,
    t = max(p.t0, p.t1 - ANTES);
  lanePoint(p, t, world, pt);
  let { x, z } = pt,
    h = atan2(pt.fx, -pt.fz),
    nota = M.nota * 0.1,
    toca = 0,
    sube = 0,
    invade = 0;
  if (G.art) trailerFollow(G.art, x, z, h, st);
  const D = min(q.e.len - q.t0, 20 + (G.trailer ? 10 : 0)),
    al = (r, x, z) => ((x - (r.dir > 0 ? r.e.ax : r.e.bx)) * r.e.ux + (z - (r.dir > 0 ? r.e.az : r.e.bz)) * r.e.uz) * r.dir;
  for (let k = 0; k < 110; k++) {
    t = al(rr, x, z);
    if (!i) {
      const t2 = al(q, x, z);
      if (t >= p.t1 - 0.3 || (t > p.t1 - 12 && t2 >= q.t0 + 0.5 && abs(costado(q.e, q.dir, x, z)) < abs(costado(p.e, p.dir, x, z)))) (i = 1), (rr = q), (t = t2);
    }
    if (i && t > q.t0 + D) break;
    let d = t + mira(G, V);
    if (!i && d > p.t1) lanePoint(q, min(q.e.len, d - p.t1 + q.t0), world, pt);
    else lanePoint(rr, min(d, rr.t1), world, pt);
    // Al final de la calle nueva sigue derecho: el punto no se queda clavado en la punta.
    if (i && d > rr.t1) (pt.x += pt.fx * (d - rr.t1)), (pt.z += pt.fz * (d - rr.t1));
    const w = volante(G, x, z, h, pt.x, pt.z);
    let ex = x - sin(h) * G.eje + sin(h + (w * ds) / 2) * ds,
      ez = z + cos(h) * G.eje - cos(h + (w * ds) / 2) * ds;
    h += w * ds;
    x = ex + sin(h) * G.eje;
    z = ez - cos(h) * G.eje;
    const yo = { x, z, h },
      tr = G.art ? trailerFollow(G.art, x, z, h, st) : null;
    poses.push(tr ? { ...yo, tr } : yo);
    for (const o of solidos) {
      // Un metro de más alrededor: casi todo queda afuera.
      const R = G.A + G.W + o[4];
      let c = null;
      if (min(o[0], o[2]) < x + R && max(o[0], o[2]) > x - R && min(o[1], o[3]) < z + R && max(o[1], o[3]) > z - R) c = contact(yo, o, caja);
      if (tr) {
        const c2 = contact(tr, o, cola);
        if (c2 && c2.depth > (c?.depth || 0)) c = c2;
      }
      if (c) (toca = max(toca, c.depth)), (nota += 2 + 14 * c.depth);
    }
    // La rueda de atrás de adentro y la punta de afuera de la trompa, contra el cordón: la rueda no se sube; el voladizo puede pasar por arriba.
    const lado = sign(nx.side),
      der = [cos(h) * lado, sin(h) * lado],
      f = [sin(h), -cos(h)];
    let u = afuera(calles, ex + der[0] * G.W, ez + der[1] * G.W) - 0.15;
    u = max(u, afuera(calles, x + f[0] * G.A - der[0] * G.W, z + f[1] * G.A - der[1] * G.W) - 0.75);
    if (tr) {
      const e = G.art.trailer.axleZ,
        c = [cos(tr.h) * lado, sin(tr.h) * lado];
      u = max(u, afuera(calles, tr.x + sin(tr.h) * e + c[0] * G.W, tr.z - cos(tr.h) * e + c[1] * G.W) - 0.25);
    }
    if (u > 0) (sube = max(sube, u)), (nota += 1.2 + 6 * u);
    // Lo que pisa del otro carril.
    if (!rr.e.oneway) {
      const o = costado(rr.e, rr.dir, x, z) - G.W * abs(cos(h - atan2(rr.e.ux * rr.dir, -rr.e.uz * rr.dir)));
      if (o < 0 && (i ? t > q.e.w / 2 : t < p.t1 - 2)) (invade = max(invade, -o)), (nota += 0.12 * -o);
    }
    if (nota > corte) return { nota: Infinity };
  }
  return { nota, toca, sube, invade, a, b, poses, M, p: { t1: p.t1, abre: p.abre }, q: { t0: q.t0, cierra: q.cierra } };
}

/** Calcula la esquina de a poco: { listo, ancho, cerrado }. `ancho`: la mejor. `cerrado`: la mejor sin entrar por el otro carril. */
export class Esquina {
  constructor(G, r, nx, n, world) {
    Object.assign(this, { G, r: { ...r, from: null }, nx: { ...nx, from: null }, n, world, i: 0, listo: false, ancho: null, cerrado: null, hechas: new Set() });
    const alto = r.e.high && deckAt(r.e.seg, n.x, n.z) > 1.5;
    this.solidos = alto || !world?.obstacles ? [] : world.obstacles(n.x, n.z, 34).filter((o) => !o.peaje);
    const C = new Set([r.e, nx.e, ...n.edges, ...r.e.a.edges, ...r.e.b.edges, ...nx.e.a.edges, ...nx.e.b.edges]);
    this.calles = [...C].filter((e) => hypot(e.ax + e.ux * clamp((n.x - e.ax) * e.ux + (n.z - e.az) * e.uz, 0, e.len) - n.x, e.az + e.uz * clamp((n.x - e.ax) * e.ux + (n.z - e.az) * e.uz, 0, e.len) - n.z) < 40);
  }
  paso() {
    const M = MANERAS[this.i++];
    if (!M) return (this.listo = true);
    const { p, a, b, q } = trazar(this.r, this.nx, this.n, M, this.G.W),
      // Con el tope del ancho de la calle muchas dan lo mismo.
      k = `${a.toFixed(1)},${b.toFixed(1)},${p.t1.toFixed(1)},${q.t0.toFixed(1)}`;
    if (this.hechas.has(k)) return false;
    this.hechas.add(k);
    const e = ensayar(this.G, this.r, this.nx, this.n, M, this.world, this.solidos, this.calles, max(this.ancho?.nota ?? 1e9, this.cerrado?.nota ?? 1e9));
    if (e.nota < (this.ancho?.nota ?? Infinity)) this.ancho = e;
    if (e.invade < 0.3 && e.nota < (this.cerrado?.nota ?? Infinity)) this.cerrado = e;
    // Las que faltan molestan más que ésta y ésta no toca nada.
    const w = this.ancho;
    if (w && !w.toca && !w.sube && !w.invade) this.listo = true;
    return this.listo;
  }
}
/** ¿Ni la mejor manera pasa sin rozar algo o subirse al cordón? */
export const noEntra = (E) => E.listo && !!E.ancho && (E.ancho.toca > 0.13 || E.ancho.sube > 0.3);
const clave = (G, r, nx) => `${G.clase}|${r.dir}|${r.lane}|${nx.dir}|${nx.lane}|${r.t0 > 1 ? r.t0.toFixed(0) : 0}`;
export function esquina(G, r, nx, n, world) {
  const W = (r.e.esquinas ??= new WeakMap());
  let m = W.get(nx.e);
  if (!m) W.set(nx.e, (m = new Map()));
  const k = clave(G, r, nx);
  let E = m.get(k);
  if (!E) m.set(k, (E = new Esquina(G, r, nx, n, world)));
  return E;
}

/**
 * Antes de una esquina: elige cómo la toma y se la pone al recorrido. Devuelve { d, why } si tiene que esperar antes de abrirse (hay alguien
 * donde va a pasar) o null. queda: metros hasta el final del tramo; ms: { n } presupuesto que queda en el cuadro.
 */
export function encarar(city, c, me, dt) {
  const G = c.largo;
  let queda = c.route[0].t1 - c.t,
    i = 0;
  for (; i + 1 < c.route.length && queda < LEJOS; i++) {
    if (c.route[i + 1].turn > 0.4) break;
    queda += c.route[i + 1].t1 - c.route[i + 1].t0;
  }
  const r = c.route[i],
    nx = c.route[i + 1];
  if (!nx || queda >= LEJOS || nx.turn <= 0.4 || r.e.metro || (r.from != null && i === 0 && c.t < r.ts + r.tl)) return null;
  const n = r.dir > 0 ? r.e.b : r.e.a,
    E = (c.esquina = c.esquina?.nx === nx ? c.esquina : { nx, E: esquina(G, r, nx, n, city.world), espera: 0 }),
    P = E.E;
  if (!P.listo) {
    const t0 = performance.now();
    // Si ya la tiene encima, lo que haya.
    while (!P.listo && (city.pensado || 0) < PRESUPUESTO) {
      P.paso();
      if (performance.now() - t0 > 0.4) break;
    }
    city.pensado = (city.pensado || 0) + performance.now() - t0;
    if (!P.listo) return null;
  }
  const e = E.puesta || P.ancho;
  if (!E.puesta && noEntra(P) && queda > 12) {
    // Ni abriéndose del todo: no dobla ahí. Queda anotado para los que vengan, y éste busca por dónde seguir mientras haya otra salida.
    const V = (r.e.noCabe ??= new Map());
    if (!V.has(nx.e)) V.set(nx.e, new Set());
    V.get(nx.e).add(G.clase + r.dir);
    const salidas = n.edges.filter((o) => o !== r.e && o !== nx.e && !o.dead && !V.get(o)?.has(G.clase + r.dir)).length;
    if (salidas && !E.probo) {
      E.probo = true;
      c.route.length = i + 1;
      r.t1 = r.e.len;
      c.end = false;
      city.extend(c, 60 + c.v * 5);
      // Si no había otra se rearmó con la misma esquina: el cuadro que viene la toma como se pueda.
      if (c.route[i + 1]?.e === nx.e) E.nx = c.route[i + 1];
      else c.esquina = undefined;
      return null;
    }
  }
  if (!e?.poses) return null;
  const poner = (e) => {
    E.puesta = e;
    r.abre = e.p.abre;
    r.t1 = e.p.t1;
    nx.t0 = e.q.t0;
    nx.cierra = e.q.cierra;
  };
  if (!E.puesta) {
    // Tarde para abrirse de una: sigue como venía.
    if (i === 0 && c.t > e.p.t1 - 12 && e.a) return null;
    poner(e);
  }
  return espera(city, c, me, dt, E, P, queda, poner);
}

/** ¿Alguien donde va a pasar el cuerpo? Antes de empezar, espera; si es en la calle nueva y no se va, entra cerrado. */
function espera(city, c, me, dt, E, P, queda, poner) {
  const e = E.puesta,
    G = c.largo;
  if (E.va || (!e.invade && !e.a && !e.b)) return null;
  const faltan = queda - (e.a ? 27 : 9), // dónde empieza a abrirse o a doblar
    v = max(c.v, 2);
  if (faltan > 6 + (c.v * c.v) / 3) return null;
  const quien = ocupado(city, c, me, e, queda, v);
  if (!quien) {
    if (faltan < 0.5) E.va = true;
    E.frena = false;
    return null;
  }
  // Ya no frena cómodo: sigue, y el que está ahí lo ve venir (clavaba los frenos en el medio de la maniobra).
  if (!E.frena && faltan < (c.v * c.v) / 5) return (E.va = true), null;
  E.frena = true;
  if (c.v < 0.4) E.espera += dt;
  if (E.espera > 5 && P.cerrado?.poses && e !== P.cerrado && !ocupado(city, c, me, P.cerrado, queda, v)) {
    poner(P.cerrado);
    E.va = true;
    return null;
  }
  // Nadie espera para siempre: el otro ya lo vio.
  if (E.espera > 14 + (c.id % 4)) return (E.va = true), null;
  return { d: max(0.1, faltan), why: "se abre" };
}
function ocupado(city, c, me, e, queda, v) {
  const G = c.largo,
    N = e.poses.length,
    caja = { A: G.A, W: G.W + 0.15, rr: 0.3 },
    f0 = [sin(c.h), -cos(c.h)];
  const pisa = (x, z, h, vx, vz, forma, R) => {
    const vel = hypot(vx, vz);
    for (let i = 0; i < N; i += 3) {
      const p = e.poses[i],
        d = queda - ANTES + i * 0.7;
      if (d < 1) continue;
      const t = min(4, d / v),
        ox = x + vx * t,
        oz = z + vz * t;
      if (abs(ox - p.x) > R || abs(oz - p.z) > R) continue;
      if (vel < 0.5 && i > N - 8) continue; // parado bien adentro de la calle nueva: lo ve después
      if (pair(p, { x: ox, z: oz, h }, caja, forma)) return true;
    }
    return false;
  };
  for (const o of city.cars) {
    if (o === c || abs(o.x - c.x) > 90 || abs(o.z - c.z) > 90 || abs((o.lift || 0) - (c.lift || 0)) > 2.5) continue;
    // Al que va adelante por la misma mano se lo sigue.
    if (o.route?.[0].e === c.route[0].e && o.route[0].dir === c.route[0].dir && (o.x - c.x) * f0[0] + (o.z - c.z) * f0[1] > 0 && o.route[0].lane === c.route[0].lane) continue;
    if (pisa(o.x, o.z, o.h, o.vx, o.vz, o.shape, G.A + o.half + 4)) return o;
  }
  if (me && abs((me.lift || 0) - (c.lift || 0)) < 2.5 && pisa(me.x, me.z, me.h || 0, me.vx || 0, me.vz || 0, undefined, G.A + 7)) return me;
  return null;
}
