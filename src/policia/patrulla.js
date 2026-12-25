// Cómo maneja un patrullero que persigue (police.js decide quién hace qué; acá, el camino, el volante y los pedales).
// Es un sedán preparado y nada más: acelera, frena y dobla con lo que da la goma (menos en tierra y en el pasto), elige por
// dónde pasar entre el tránsito y lo fijo mirando varios corrimientos, tarda en reaccionar y a veces se pasa de largo en la
// esquina donde doblaste. Nada de esto depende del navegador.
import { crash, flat, resolve, segments } from "../fisica/collide.js";
import { MOVILES, pisoDe } from "./moviles.js";
import { deckAt } from "../calles/rasante.js";
import { busqueda } from "./reparto.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

// El motor de cada móvil está en moviles.js; el Corolla: tope, ~190 km/h; 0-100 en ~8,5 s.
// Por piso: doblar, frenar y traccionar (m/s²), cuánto tarda la velocidad en ir para donde mira la trompa (1/s) y hasta cuánto va.
const PISO = {
  asfalto: { lat: 8.3, freno: 7.8, tira: 4.9, sigue: 7, vmax: 60 },
  tierra: { lat: 4.8, freno: 4.8, tira: 3, sigue: 3.8, vmax: 27 },
  pasto: { lat: 4.6, freno: 4.4, tira: 2.6, sigue: 3.4, vmax: 24 },
};

/** ¿Hay pared en el medio? obstacles: las cápsulas de world.obstacles; sólo tapan casas, edificios y muros. */
export function clear(world, ax, az, bx, bz) {
  if (!world.obstacles) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 24));
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n,
      p = [ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1];
    for (const o of world.obstacles((p[0] + p[2]) / 2, (p[1] + p[3]) / 2, 13)) {
      // Los postes y los autos estacionados no tapan.
      if (o[5] || o[4] > 0.2 || Math.hypot(o[2] - o[0], o[3] - o[1]) < 2) continue;
      if (segments(...p, o[0], o[1], o[2], o[3]).d < 0.05) return false;
    }
  }
  return true;
}

// Suaviza las esquinas de un camino de rectas (Chaikin) y lo deja con un punto cada ~4 m.
export function smooth(pts, rounds = 2, step = 4) {
  let p = pts;
  // Primero se acorta lo largo, para que la curva sea del tamaño de la esquina y no de la cuadra.
  const near = [];
  for (let i = 0; i < p.length; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const cut = (q) => {
      const d = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1,
        k = Math.min(0.5, 12 / d);
      return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k];
    };
    if (a && c) near.push(cut(a), b, cut(c));
    else near.push(b);
  }
  p = near;
  for (let r = 0; r < rounds; r++) {
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(p.at(-1));
    p = out;
  }
  const even = [p[0]];
  let left = step;
  for (let i = 1; i < p.length; i++) {
    let [x, z] = p[i - 1];
    let d = Math.hypot(p[i][0] - x, p[i][1] - z);
    while (d >= left) {
      const k = left / d;
      x += (p[i][0] - x) * k;
      z += (p[i][1] - z) * k;
      even.push([x, z]);
      d -= left;
      left = step;
    }
    left -= d;
  }
  if (Math.hypot(even.at(-1)[0] - p.at(-1)[0], even.at(-1)[1] - p.at(-1)[1]) > 0.5) even.push(p.at(-1));
  return even;
}

const project = (e, x, z) => {
  const t = clamp(((x - e.ax) * (e.bx - e.ax) + (z - e.az) * (e.bz - e.az)) / (e.len * e.len || 1), 0, 1),
    px = e.ax + (e.bx - e.ax) * t,
    pz = e.az + (e.bz - e.az) * t;
  return { e, t, x: px, z: pz, d: Math.hypot(px - x, pz - z) };
};
/** La calle más cercana. Con `lift` (a qué altura del suelo se anda), la que pasa por arriba o por abajo queda para el final. */
export function nearestEdge(graph, x, z, r = 40, lift = null) {
  let best = null,
    menor = Infinity;
  for (const e of graph.near(x, z, r)) {
    const q = project(e, x, z),
      alto = lift === null ? 0 : e.high && e.seg?.lengthM ? deckAt(e.seg, q.x, q.z) || 0 : 0,
      d = q.d + (lift !== null && Math.abs(alto - lift) > 2.5 ? 60 : 0);
    if (d < menor) (menor = d), (best = q);
  }
  return best;
}

/** ¿Calzada de autopista o de avenida partida? Del otro lado hay un cantero: no se pasa ni se va de contramano. */
export const partida = (e) => !!e.oneway && (e.rank >= 4.5 || e.ramp);

/**
 * Camino más corto por las calles (sin mirar las manos: van con la sirena). Puntos [x, z] o null.
 * h: para dónde mira el que sale. Con eso cuenta también lo que cuesta pegar la vuelta, y no toma una autopista de contramano.
 * evita: tramos (Set) por los que conviene no ir (los tuyos, para el que va por la paralela).
 */
export function route(graph, x, z, gx, gz, limit = 4000, lift = null, glift = null, h = null, evita = null) {
  const from = nearestEdge(graph, x, z, 40, lift),
    to = nearestEdge(graph, gx, gz, 40, glift);
  if (!from || !to) return null;
  const pesa = (e, dir) => (h === null || !e.oneway || e.oneway === dir ? 1 : partida(e) ? 9 : 1.3) * (evita?.has(e) ? 2.6 : 1),
    avance = h === null ? 0 : Math.sin(h) * from.e.ux - Math.cos(h) * from.e.uz,
    vuelta = (dir) => (h === null || avance * dir > -0.3 ? 0 : 80);
  if (from.e === to.e && (h === null || !partida(from.e) || (to.t - from.t) * from.e.oneway >= 0)) return [[x, z], [to.x, to.z]];
  // Montículo: la lista de abiertos se recorría entera en cada paso y en el centro son miles de esquinas.
  const best = new Map(),
    open = [];
  const push = (n, d, via) => {
    if (d >= (best.get(n)?.d ?? Infinity)) return;
    best.set(n, { d, via });
    const q = { n, f: d + Math.hypot(n.x - gx, n.z - gz) };
    let i = open.length;
    while (i > 0) {
      const k = (i - 1) >> 1;
      if (open[k].f <= q.f) break;
      open[i] = open[k];
      i = k;
    }
    open[i] = q;
  };
  const pop = () => {
    const top = open[0],
      q = open.pop();
    if (open.length) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= open.length) break;
        if (k + 1 < open.length && open[k + 1].f < open[k].f) k++;
        if (open[k].f >= q.f) break;
        open[i] = open[k];
        i = k;
      }
      open[i] = q;
    }
    return top;
  };
  push(from.e.a, from.t * from.e.len * pesa(from.e, -1) + vuelta(-1), null);
  push(from.e.b, (1 - from.t) * from.e.len * pesa(from.e, 1) + vuelta(1), null);
  const done = new Set();
  let end = null,
    total = Infinity;
  for (let k = 0; k < limit && open.length; k++) {
    const { n, f } = pop();
    if (f >= total) break;
    if (done.has(n)) continue;
    done.add(n);
    const d = best.get(n).d;
    if (n === to.e.a || n === to.e.b) {
      const all = d + (n === to.e.a ? to.t * pesa(to.e, 1) : (1 - to.t) * pesa(to.e, -1)) * to.e.len;
      if (all < total) [total, end] = [all, n];
    }
    for (const e of n.edges) push(e.a === n ? e.b : e.a, d + e.len * pesa(e, e.a === n ? 1 : -1), n);
  }
  if (!end) return null;
  const pts = [[to.x, to.z]];
  for (let n = end; n; n = best.get(n).via) pts.unshift([n.x, n.z]);
  pts.unshift([x, z]);
  return pts;
}

// El camino por las calles sale del eje de la suya y no de donde está el auto (corrido a un costado, daba un quiebre).
function calles(pts, graph, c) {
  if (!pts) return null;
  const q = nearestEdge(graph, c.x, c.z, 20, c.lift || 0);
  if (q && Math.hypot(pts[1][0] - q.x, pts[1][1] - q.z) > 3) pts[0] = [q.x, q.z];
  return smooth(pts);
}
// El camino hasta la meta. Cerca y habiéndote visto, tu propio recorrido. Deja c.huella (sigue tus pasos) y c.meta.
function plan(pol, c, me) {
  const graph = pol.city.graph,
    // Unos segundos después de perderte de vista todavía saben para dónde doblaste.
    near = pol.seen || pol.lost < 3;
  c.huella = false;
  if (near && c.corta) {
    const p = route(graph, c.x, c.z, c.corta.x, c.corta.z, 4000, c.lift || 0, null, c.h);
    if (p) return calles(p, graph, c);
    c.corta = null;
  }
  if (near && c.flanco) {
    const p = route(graph, c.x, c.z, c.flanco.x, c.flanco.z, 1500, c.lift || 0, null, c.h, c.flanco.evita);
    // Si para ir por la paralela hay que pegar la vuelta, no conviene: en una calle de 7 m son dos maniobras y quedaba atravesado.
    const n = p && p.length > 2 ? p.find((q) => Math.hypot(q[0] - c.x, q[1] - c.z) > 4) : null;
    if (p && !(n && (n[0] - c.x) * Math.sin(c.h) - (n[1] - c.z) * Math.cos(c.h) < -2)) return calles(p, graph, c);
    c.flanco = null;
    c.sinFlanco = pol.city.clock + 5;
  }
  if (pol.seen || pol.lost < 6) {
    let best = -1,
      bd = 13;
    for (let i = pol.trail.length - 1; i >= 0; i--) {
      const d = Math.hypot(pol.trail[i][0] - c.x, pol.trail[i][1] - c.z);
      if (d < bd) [bd, best] = [d, i];
      // La pasada más nueva: si volviste sobre tus pasos, no repite toda la vuelta.
      else if (best >= 0 && d > bd + 5) break;
    }
    if (best >= 0 && best < pol.trail.length - 2) {
      c.huella = true;
      // Desde la huella y no desde el auto: ese primer quiebre parecía una curva cerrada y frenaba en plena recta.
      return smooth([...pol.trail.slice(Math.max(0, best - 1)), ...(near ? [[me.x + me.vx * 0.8, me.z + me.vz * 0.8]] : [])], 1);
    }
  }
  let to = near ? me : pol.last;
  if (!near) {
    // Buscan adentro de la zona, cada uno por su lado: primero donde te vieron, después las cuadras para donde ibas.
    const llego = c.busca && Math.hypot(c.busca.x - c.x, c.busca.z - c.z) < 22;
    if (llego && !c.busca.visto) (c.busca.visto = true), pol.revisado.push([c.busca.x, c.busca.z]);
    if (c.busca && ((llego && !c.busca.guarda) || pol.time > c.busca.until)) c.busca = null;
    if (!c.busca) {
      const Z = pol.zona || { ...pol.last, r: 80 },
        // Al lugar donde te vieron va el que está más cerca; los demás, derecho a las otras cuadras.
        lejos = Math.hypot(pol.last.x - c.x, pol.last.z - c.z) > 45 && !c.llego && !(c.orden > 0),
        q = lejos ? pol.last : busqueda(pol, c, Z);
      if (!lejos) c.llego = true;
      c.busca = { x: q.x, z: q.z, guarda: !!q.guarda, until: pol.time + (q.guarda ? 20 : 12) };
      if (q.guarda) pol.radio?.("guarda", c);
    }
    to = c.busca;
  } else c.busca = c.llego = null;
  return calles(route(graph, c.x, c.z, to.x, to.z, 4000, c.lift || 0, to.lift ?? null, c.h), graph, c);
}

// Por dónde pasar: varios corrimientos del camino, cada uno con lo que estorba. Deja c.corre (m a la derecha) y c.tope (m/s).
const CORRE = [0, -0.33, 0.33, -0.66, 0.66, -1, 1];
function elegir(pol, c, me, P, i0) {
  const city = pol.city,
    world = city.world,
    v = c.v,
    mirar = Math.min(P.length - 2, i0 + 3 + Math.ceil((8 + v * 2.2) / 4));
  // Lo fijo cambia poco: cuatro veces por segundo.
  if (world.obstacles && (!c.fijos || c.fijosAt < city.clock || c.fijosDe !== P)) {
    c.fijosAt = city.clock + 0.25;
    c.fijosDe = P;
    c.fijos = [];
    const R = clamp(7 + v * 0.55, 9, 24),
      k = Math.min(P.length - 1, i0 + Math.round(R / 4)),
      hasta = Math.min(P.length - 2, i0 + Math.ceil((2 * R) / 4) + 1);
    for (const o of world.obstacles(P[k][0], P[k][1], R, c.lift || 0)) {
      const largo = Math.hypot(o[2] - o[0], o[3] - o[1]);
      for (const u of largo < 1.2 ? [0.5] : largo < 7 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]) {
        const x = o[0] + (o[2] - o[0]) * u,
          z = o[1] + (o[3] - o[1]) * u;
        let j = -1,
          jd = 7;
        for (let i = i0 + 1; i <= hasta; i++) {
          const d = Math.hypot(P[i][0] - x, P[i][1] - z);
          if (d < jd) [jd, j] = [d, i];
        }
        if (j > 0) c.fijos.push(j, lateral(P, j, x, z), 1.3 + o[4]);
      }
    }
  }
  // El tránsito y los otros patrulleros, y vos cuando no te están encima a propósito.
  const autos = [];
  const mirarAuto = (o, wid) => {
    const dx = o.x - c.x,
      dz = o.z - c.z,
      f = dx * Math.sin(c.h) - dz * Math.cos(c.h);
    if (f < -2 || f > 12 + v * 2.4 || Math.abs((o.lift || 0) - (c.lift || 0)) > 2.5) return;
    let j = i0,
      jd = 12;
    for (let i = i0; i <= mirar; i++) {
      const d = Math.hypot(P[i][0] - o.x, P[i][1] - o.z);
      if (d < jd) [jd, j] = [d, i];
    }
    if (jd >= 12) return;
    const a = P[Math.max(0, j - 1)],
      b = P[Math.min(P.length - 1, j + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      va = (o.vx * (b[0] - a[0]) + o.vz * (b[1] - a[1])) / l;
    autos.push([Math.max(0, f), lateral(P, j, o.x, o.z), va, wid]);
  };
  for (const o of city.cars) if (o !== c && Math.abs(o.x - c.x) < 90 && Math.abs(o.z - c.z) < 90) mirarAuto(o, o.wid || 0.9);
  mirarAuto(me, 0.9);
  if (pol.propio) mirarAuto(pol.propio, 0.9); // corre al rival de la picada (caza.js): vos sos uno más a esquivar
  const m = Math.max(0.3, Math.min((c.ancho || 8) / 2 - 1.15, 5.5)),
    // Cuánto está tu huella corrida del eje de la calle (a la derecha), para no esquivar por el pasto. El otro camino va por el eje.
    base = c.huella ? clamp(corrida(c.route[0].e, P, i0), -m, m) : 0;
  let mejor = null;
  for (const k of CORRE) {
    const off = k * m - (k ? base : 0);
    let costo = Math.abs(off - (c.corre || 0)) * 0.35 + Math.abs(off) * 0.12,
      tope = 99;
    for (let i = 0; i < (c.fijos?.length || 0); i += 3) {
      const falta = c.fijos[i + 2] - Math.abs(c.fijos[i + 1] - off),
        lejos = (c.fijos[i] - i0) * 4;
      if (falta <= 0 || lejos < 0) continue;
      costo += (falta * 24) / (1 + lejos / Math.max(6, v));
      if (falta > 0.3) tope = Math.min(tope, 3.5 + Math.sqrt(2 * 5.5 * Math.max(0, lejos - 6)));
    }
    for (const [f, lat, va, wid] of autos) {
      const falta = 1 + wid + 0.3 - Math.abs(lat - off),
        cierra = v - va,
        t = Math.max(0, f - 4.6) / Math.max(0.5, cierra);
      if (falta <= 0 || cierra < 0 || t > 3.5) continue;
      costo += (10 * Math.min(1, falta)) / (0.3 + t);
      if (falta > 0.25) tope = Math.min(tope, Math.max(0, va) + Math.sqrt(2 * 5.5 * Math.max(0, f - 6)));
    }
    if (!mejor || costo < mejor.costo) mejor = { off, costo, tope };
  }
  c.busco = mejor.off;
  c.tope = mejor.tope;
}
function corrida(e, P, i) {
  const a = P[Math.max(0, i - 1)],
    b = P[Math.min(P.length - 1, i + 1)],
    d = (b[0] - a[0]) * e.ux + (b[1] - a[1]) * e.uz < 0 ? -1 : 1;
  return ((P[i][0] - e.ax) * -e.uz + (P[i][1] - e.az) * e.ux) * d;
}
// ¿Algo fijo pegado a la trompa (sentido 1) o a la cola (-1)? Para pegar la vuelta en varias maniobras sin comerse la pared.
function tapado(c, sentido) {
  const s = Math.sin(c.h) * sentido,
    co = Math.cos(c.h) * sentido;
  for (const o of c.solids || []) {
    const L2 = (o[2] - o[0]) ** 2 + (o[3] - o[1]) ** 2 || 1,
      k = clamp(((c.x + s * 3 - o[0]) * (o[2] - o[0]) + (c.z - co * 3 - o[1]) * (o[3] - o[1])) / L2, 0, 1);
    const x = o[0] + (o[2] - o[0]) * k - c.x,
      z = o[1] + (o[3] - o[1]) * k - c.z,
      f = x * s - z * co;
    if (f > 0 && f < 3.4 + o[4] + 0.75 * Math.abs(c.v) && Math.abs(x * co + z * s) < 1.05 + o[4]) return true;
  }
  return false;
}
// Corrimiento de un punto a la derecha del camino, a la altura del punto j.
function lateral(P, j, x, z) {
  const a = P[Math.max(0, j - 1)],
    b = P[Math.min(P.length - 1, j + 1)],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return ((x - P[j][0]) * -(b[1] - a[1]) + (z - P[j][1]) * (b[0] - a[0])) / l;
}

/** Un paso de un patrullero que persigue (city.js drive, por Police.drive). */
export function manejar(pol, c, dt, me) {
  const city = pol.city,
    world = city.world,
    clock = city.clock;
  if (!c.edgeAt || c.edgeAt < clock) {
    // Sobre qué calle está (el alto de los puentes, el piso, dibujarlo).
    c.edgeAt = clock + 0.35;
    const q = nearestEdge(city.graph, c.x, c.z, 30, c.lift || 0);
    if (q) c.route = [{ e: q.e, dir: 1, lane: 0, t0: 0, t1: q.e.len }];
    c.t = q ? q.t * q.e.len : 0;
    c.ancho = q?.e.w || 8;
    c.piso = !q || q.d > q.e.w / 2 + (q.e.rural ? 1.6 : 6) ? "pasto" : q.e.seg?.dirt ? "tierra" : "asfalto";
    c.solids = null;
  }
  if (c.blocking) {
    c.v = c.vx = c.vz = c.yaw = 0;
    if (c.post) return;
    // Pasaste el corte: salen atrás tuyo.
    const d = Math.hypot(me.x - c.x, me.z - c.z);
    if (d < 30) c.near = true;
    if (c.near && d > 34) c.blocking = false;
    return;
  }
  const s = Math.sin(c.h),
    co = Math.cos(c.h),
    dx = me.x - c.x,
    dz = me.z - c.z,
    dist = Math.hypot(dx, dz),
    ms = Math.sin(me.h),
    mc = -Math.cos(me.h),
    mv = Math.hypot(me.vx, me.vz),
    asfalto = !PISO[c.piso] || c.piso === "asfalto",
    F = pisoDe(c.movil || "corolla", asfalto ? "asfalto" : c.piso, PISO[c.piso] || PISO.asfalto),
    MOTOR = (MOVILES[c.movil] || MOVILES.corolla).motor,
    lluvia = 1 - 0.25 * (pol.mojado || 0);
  // Reaccionan: tu velocidad les llega con medio segundo de demora. Si clavás los frenos, se pasan.
  c.creo = (c.creo ?? mv) + (mv - (c.creo ?? mv)) * Math.min(1, dt / (0.32 + 0.3 * (1 - (c.maña ??= 0.35 + 0.65 * ((c.id * 0.7548) % 1)))));
  if (!(c.miraAt > clock)) {
    c.miraAt = clock + 0.22;
    c.libre = pol.seen && dist < 42 && Math.abs((me.lift || 0) - (c.lift || 0)) < 2.5 && clear(world, c.x, c.z, me.x, me.z);
  }
  let tx,
    tz,
    vt = F.vmax,
    suelto = false; // sin camino: esquiva lo fijo a mano
  const maniobra = c.maniobra && c.libre && dist < 34 && !(c.larga > 0) ? c.maniobra : null,
    parar = c.libre && mv < 4.5 && dist < 17 && !(c.larga > 0);
  // Dónde está respecto de tu auto: adelante (m) y a tu derecha (m).
  const f = -dx * ms - dz * mc,
    r = dx * mc - dz * ms;
  if (parar) {
    // Casi quieto: uno adelante y otro atrás, de a poco y sin tocarte.
    suelto = true;
    const adelante = c.puesto === "delante",
      lado = c.lado || (c.lado = r < 0 ? -1 : 1);
    if (adelante && f < 2.5) {
      // Pasa por el costado.
      tx = me.x + ms * (f + 9) - mc * 3 * lado;
      tz = me.z + mc * (f + 9) + ms * 3 * lado;
      vt = Math.abs(r) < 2.3 && f > -7.5 ? 2.5 : 6;
    } else {
      const lead = adelante ? 6.2 : -6.4,
        off = adelante ? 0.7 * lado : 0.3 * lado;
      tx = me.x + ms * lead - mc * off;
      tz = me.z + mc * lead + ms * off;
      const gap = Math.hypot(tx - c.x, tz - c.z),
        por = (tx - c.x) * s - (tz - c.z) * co;
      vt = por < 0.6 || gap < 1.3 ? 0 : Math.min(8, Math.sqrt(2 * 2.8 * Math.max(0, gap - 0.8)));
    }
    // Que no te choque al llegar.
    if (dx * s - dz * co > 0 && Math.abs(dx * co + dz * s) < 2.1) vt = Math.min(vt, Math.sqrt(2 * 3.2 * Math.max(0, dist - 5.7)));
  } else if (maniobra) {
    suelto = true;
    const lado = maniobra.lado;
    let lead,
      off,
      sobra;
    if (maniobra.tipo === "empuja") {
      // La trompa contra tu guardabarros de atrás, apenas más rápido.
      const pegado = f > -4.6 && f < -1 && Math.abs(r) < 2.4;
      lead = -2.6;
      off = lado * (pegado ? 0.1 : 1.5);
      sobra = 2.6;
    } else if (maniobra.tipo === "cierra") {
      if (f > 5.6) maniobra.paso = true;
      lead = 7.5;
      off = maniobra.paso ? 0 : lado * 2.9;
      sobra = maniobra.paso ? -3 : 6;
    } else {
      lead = 0.3;
      off = lado * 2.9;
      sobra = 5;
    }
    // Apunta más adelante que el lugar: llega en paralelo y no de punta.
    const L = 5 + 0.3 * c.v;
    tx = me.x + me.vx * 0.3 + ms * (f + L) - mc * off;
    tz = me.z + me.vz * 0.3 + mc * (f + L) + ms * off;
    vt = c.creo + clamp((lead - f) * 0.7, -5, sobra > 0 ? sobra : 4);
    if (maniobra.paso) vt = Math.min(vt, Math.max(3, c.creo - (pol.level > 2 ? 3.8 : 2.8)));
    // Todavía atrás y sin correrse al costado: no lo atropella.
    if (maniobra.tipo !== "empuja" && f < -1 && Math.abs(r) < 2.1) vt = Math.min(vt, c.creo + Math.max(-4, (-f - 6.5) * 0.7));
  } else {
    if ((c.planAt -= dt) <= 0 || !c.path) {
      c.planAt = (dist > 120 ? 1.1 : 0.6) + 0.1 * (c.id % 4);
      c.path = plan(pol, c, me);
      c.at = 0;
      c.miroAt = 0;
      if (c.path?.length > 2) {
        // Sigue por el mismo costado en que venía.
        let j = 0;
        for (let k = 1; k < Math.min(c.path.length, 14); k++) if (Math.hypot(c.path[k][0] - c.x, c.path[k][1] - c.z) < Math.hypot(c.path[j][0] - c.x, c.path[j][1] - c.z)) j = k;
        c.at = j;
        c.corre = clamp(lateral(c.path, j, c.x, c.z), -2.4, 2.4);
      }
    }
    const P = c.path;
    if (P?.length > 2) {
      let i = c.at || 0,
        bd = Infinity;
      for (let k = i; k < Math.min(P.length, i + 14); k++) {
        const d = Math.hypot(P[k][0] - c.x, P[k][1] - c.z);
        if (d < bd) [bd, i] = [d, k];
      }
      c.at = i;
      // La velocidad que dejan las curvas que vienen.
      // El que va por la paralela dobla dos esquinas de más por cuadra ganada y no te está corriendo: entra más despacio.
      const sereno = c.flanco && !c.huella,
        lat = F.lat * (sereno ? 0.55 : 0.78) * lluvia,
        fr = F.freno * 0.78 * lluvia;
      let run = 0,
        curva = 99;
      // Rápido se mira la curva en tramos largos: tus correcciones de volante, de punto a punto, parecían curvas cerradas.
      const n = c.v > 20 ? 3 : c.v > 12 ? 2 : 1;
      for (let k = i + 1; k < P.length - 1 && run < 130; k++) {
        const A = P[Math.max(0, k - n)],
          B = P[Math.min(P.length - 1, k + n)],
          ax = P[k][0] - A[0],
          az = P[k][1] - A[1],
          bx = B[0] - P[k][0],
          bz = B[1] - P[k][1],
          d1 = Math.hypot(ax, az) || 1,
          d2 = Math.hypot(bx, bz) || 1,
          bend = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / ((d1 + d2) / 2);
        run += d1 / Math.min(k, n);
        if (bend > 0.004) curva = Math.min(curva, Math.sqrt(lat / bend + 2 * fr * Math.max(0, run - 8)));
      }
      // Llegando a una esquina a la que hay que frenar: a veces frena tarde y sigue de largo.
      if (c.v > 10.5 && curva < c.v + 1.5 && !(c.larga > 0) && !(c.esquina > clock) && esquina(P, i)) {
        c.esquina = clock + 4;
        const p = sereno ? 0 : 0.08 + 0.24 * (1 - c.maña) + (pol.fase === "aire" ? 0.1 : 0) + (asfalto ? 0 : 0.12);
        if (pol.random() < p && derecho(world, c, s, co)) {
          c.larga = 1 + 0.7 * pol.random();
          c.maniobra = null;
          pol.radio?.("largo", c, dist < 60);
        }
      }
      vt = Math.min(vt, curva);
      // Fuera de su línea (salió ancho de una esquina): afloja hasta volver.
      if (bd > 4.5) vt = Math.min(vt, Math.max(7, c.v - 3));
      if (!(c.miroAt > clock)) {
        c.miroAt = clock + 0.1;
        elegir(pol, c, me, P, i);
      }
      const paso = (1.4 + c.v * 0.12) * dt;
      c.corre = (c.corre || 0) + clamp((c.busco || 0) - (c.corre || 0), -paso, paso);
      vt = Math.min(vt, c.tope ?? 99);
      const look = clamp(4 + 0.4 * c.v, 5, 20);
      let j = i;
      run = 0;
      while (j < P.length - 1 && run < look) run += Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j++][1]);
      const a = P[Math.max(0, j - 1)],
        b = P[j],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      tx = b[0] - ((b[1] - a[1]) / l) * c.corre;
      tz = b[1] + ((b[0] - a[0]) / l) * c.corre;
      if (c.corta && c.path && !c.huella && (pol.seen || pol.lost < 3)) {
        // Llega a la esquina donde te va a cruzar y espera ahí.
        vt = Math.min(vt, Math.sqrt(2 * 5 * Math.max(0, (P.length - 1 - i) * 4 - 5)));
      } else if (c.flanco && !c.huella && (pol.seen || pol.lost < 3)) {
        // Por la paralela, a la par: apura si viene atrás y no se te adelanta más de una cuadra.
        vt = Math.min(vt, Math.max(9, c.creo + clamp((40 - f) * 0.12, -5, 9)));
      } else if (pol.seen || pol.lost < 3) {
        // De cerca, casi a tu ritmo y dejando aire: `pol.aire` metros (más cuando aflojan: ahí no te recuperan la ventaja que saques).
        const G = pol.aire + (c.orden || 0) * 9;
        vt = Math.min(vt, Math.max(dist > 30 ? 10 : 5, c.creo + clamp((dist - G) * 0.32, -7, pol.fase === "aire" ? 3 : 40)));
      } else vt = c.busca?.guarda && c.busca.visto ? 0 : Math.min(vt, pol.lost > 6 ? 14 : 26, 4 + Math.sqrt(2 * 5 * Math.max(0, (P.length - 1 - i) * 4)));
    } else {
      suelto = true;
      tx = me.x;
      tz = me.z;
      vt = Math.min(8, Math.max(0, dist - 7));
    }
  }
  // Te perdió recién: llega adonde te vio por última vez, clava los frenos y mira para los costados antes de elegir para dónde seguir.
  if (!pol.seen && pol.lost > 0.9 && pol.lost < 7 && pol.last && !(c.larga > 0)) {
    if (c.dudo !== pol.last && Math.hypot(pol.last.x - c.x, pol.last.z - c.z) < 16 + c.v * 0.9) (c.dudo = pol.last), (c.duda = clock + 1.5 + 0.8 * (1 - c.maña));
    if (c.duda > clock) vt = Math.min(vt, 4.5);
  }
  // Se pasó: sigue derecho frenando y después busca otro camino.
  if (c.larga > 0) {
    c.larga -= dt;
    suelto = true;
    tx = c.x + s * 20;
    tz = c.z - co * 20;
    vt = Math.min(c.v, 5 + 9 * Math.max(0, c.larga));
    if (c.larga <= 0) c.planAt = 0;
  }
  if (suelto && world.obstacles && !(parar && c.v < 1)) {
    // Lo fijo (postes, estacionados, paredes) que asoma en la trayectoria: el más cercano manda.
    const watch = 5 + c.v * 0.6;
    if (!c.ahead || c.scanAt < clock) {
      c.scanAt = clock + 0.12;
      c.ahead = world.obstacles(c.x + (s * watch) / 2, c.z - (co * watch) / 2, watch / 2 + 2, c.lift || 0);
    }
    let first = watch,
      shift = 0;
    for (const o of c.ahead) {
      const k = clamp(((c.x + s * 4 - o[0]) * (o[2] - o[0]) + (c.z - co * 4 - o[1]) * (o[3] - o[1])) / ((o[2] - o[0]) ** 2 + (o[3] - o[1]) ** 2 || 1), 0, 1);
      for (const q of [k, 0, 1]) {
        const ox = o[0] + (o[2] - o[0]) * q - c.x,
          oz = o[1] + (o[3] - o[1]) * q - c.z,
          fo = ox * s - oz * co,
          ro = ox * co + oz * s,
          room = 1.25 + o[4];
        if (fo < 1.2 || fo > first || Math.abs(ro) > room) continue;
        first = fo;
        shift = (ro > 0 ? -1 : 1) * (room + 0.35 - Math.abs(ro)) * Math.max(1, Math.hypot(tx - c.x, tz - c.z) / fo);
      }
    }
    if (first < watch) {
      shift = clamp(shift, -5, 5);
      tx += co * shift;
      tz += s * shift;
      vt = Math.min(vt, 4 + Math.sqrt(2 * F.freno * 0.8 * Math.max(0, first - 3)));
      if (c.maniobra) c.maniobra = null;
    }
  }

  // Haciendo una maniobra no iba por `elegir`, que es el que mira el tránsito: ponérsete al lado en la autopista terminaba contra el auto de
  // ese carril, a 90. Si lo que hay adelante va más despacio, la deja.
  if (maniobra)
    for (const o of city.cars) {
      if (o === c || o.cop || Math.abs(o.x - c.x) > 75 || Math.abs(o.z - c.z) > 75 || Math.abs((o.lift || 0) - (c.lift || 0)) > 2.5) continue;
      for (const q of o.tr ? [o, o.tr] : [o]) {
        const ox = q.x - c.x,
          oz = q.z - c.z,
          fo = ox * s - oz * co - c.half - (q === o ? o.half : o.trShape.A),
          vo = o.vx * s - o.vz * co;
        if (fo < -2 || Math.abs(ox * co + oz * s) > c.wid + o.wid + 0.7 || c.v < vo) continue;
        vt = Math.min(vt, vo + Math.sqrt(2 * F.freno * 0.7 * Math.max(0, fo - 2)));
        if (fo < 3 + (c.v - vo) * 1.8) (c.maniobra = null), (c.descanso = clock + 2.5);
      }
    }

  // Trabado contra algo: marcha atrás un rato.
  if (c.rev > 0) {
    c.rev -= dt;
    if (c.v < -0.5 && tapado(c, -1)) c.rev = Math.min(c.rev, 0.05);
    c.v += clamp(-3.6 - c.v, -5 * dt, 5 * dt);
    c.yaw += (0.75 * c.side - c.yaw) * Math.min(1, dt * 4);
  } else {
    const lx = tx - c.x,
      lz = tz - c.z,
      lat = lx * co + lz * s,
      ahead = lx * s - lz * co,
      d2 = lx * lx + lz * lz || 1;
    // El radio mínimo, 5 m; después, lo que agarra la goma.
    const kMax = Math.min(0.2, (F.lat * lluvia) / Math.max(1, c.v * c.v)),
      k = ahead < 0 && d2 > 9 ? Math.sign(lat || 1) * kMax : clamp((2 * lat) / d2, -kMax, kMax);
    if (ahead < 0 && d2 > 9 && !(parar && vt === 0)) {
      vt = Math.min(vt, 5.5);
      if (c.v < 7 && tapado(c, 1)) {
        vt = 0;
        if (c.v < 1.2) {
          c.rev = 1.5;
          c.side = Math.sign(lat || 1);
        }
      }
    }
    const dv = vt - c.v,
      tira = Math.max(0, Math.min(MOTOR.a, F.tira, MOTOR.w / Math.max(3, c.v)) - MOTOR.aire * c.v * c.v - MOTOR.roce);
    c.brake = dv < -1;
    c.v = Math.max(0, c.v + clamp(dv, -F.freno * lluvia * dt, tira * dt));
    c.yaw += (k * c.v - c.yaw) * Math.min(1, dt * 7);
    c.jam = c.v < 1.2 && vt > 3 && !parar ? (c.jam || 0) + dt : 0;
    if (c.jam > 1.1) {
      c.jam = 0;
      c.stuck = clock - (c.stuckAt ?? -99) < 14 ? (c.stuck || 0) + 1 : 1;
      c.stuckAt = clock;
      // Primero gira la cola para apuntar al camino; si vuelve a trabarse, para el otro lado y más largo.
      c.side = (lat > 0 ? 1 : -1) * (c.stuck % 2 ? 1 : -1);
      c.rev = 1 + 0.5 * Math.min(3, c.stuck);
      c.planAt = c.rev + 0.1;
      if (c.stuck > 2 && pol.hidden(c, me)) pol.unstick(c);
    }
  }
  c.h += c.yaw * dt;
  const fx = Math.sin(c.h),
    fz = -Math.cos(c.h),
    // La velocidad se alinea con la trompa a lo que da la goma: doblando fuerte se va un poco de cola, y en tierra más.
    g = Math.min(1, dt * F.sigue);
  c.vx += (fx * c.v - c.vx) * g;
  c.vz += (fz * c.v - c.vz) * g;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  // Paredes, postes, estacionados y defensas: el mismo choque que el auto propio (collide.js).
  if (world.obstacles) {
    if (!c.solids || Math.hypot(c.x - c.sx, c.z - c.sz) > 3) {
      c.solids = world.obstacles(c.x, c.z, 7, c.lift || 0);
      c.sx = c.x;
      c.sz = c.z;
    }
    const v = c.solids.length ? resolve(c, c.solids, { car: c.shape, body: flat(c, c.m, c.iz), push: pol.push }) : 0;
    if (v > 0) c.v = c.vx * fx + c.vz * fz;
    pol.hurt(c, v);
  }
  // Los demás autos.
  for (const o of city.cars) {
    if (o === c || Math.abs(o.x - c.x) > 7 || Math.abs(o.z - c.z) > 7 || Math.abs((o.lift || 0) - (c.lift || 0)) > 2.5) continue;
    const log = [],
      ux = o.vx,
      uz = o.vz,
      v = crash(c, o, { mp: c.m, ip: c.iz, mq: o.m, iq: o.iz, carP: c.shape, carQ: o.shape, log });
    if (!v) continue;
    c.v = c.vx * fx + c.vz * fz;
    if (v > 2 && log[0]) city.dented(o, log[0], v, false, o.vx - ux, o.vz - uz);
    if (!o.cop && v > 1.5) o.state = "crash";
    pol.hurt(c, v * 0.8);
  }
}
// ¿Dobla de verdad (más de 45°) en los próximos 45 m?
function esquina(P, i) {
  const j = Math.min(P.length - 2, i + 11);
  if (j <= i) return false;
  const ax = P[i + 1][0] - P[i][0],
    az = P[i + 1][1] - P[i][1],
    bx = P[j + 1][0] - P[j][0],
    bz = P[j + 1][1] - P[j][1];
  return ax * bx + az * bz < 0.7 * Math.hypot(ax, az) * Math.hypot(bx, bz);
}
// ¿Hay lugar para seguir derecho unos 30 m? (para pasarse de largo sin terminar adentro de una casa)
function derecho(world, c, s, co) {
  const L = 14 + c.v * 1.3;
  return clear(world, c.x, c.z, c.x + s * L, c.z - co * L);
}
