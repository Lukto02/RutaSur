// El camino del GPS por las calles cargadas: el más rápido respetando la mano, por la mano propia y sin vueltas en U a mitad de
// cuadra, sin los giros prohibidos de OSM ni la izquierda en los semáforos de las avenidas (giros.js). (police.js `route` no mira las manos: es para los patrulleros con sirena.) Sin nada del navegador (camino.test.js).
import { flechas, izquierdaVedada, salidas, seguir } from "../calles/giros.js";
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const rumbo = (e, dir) => Math.atan2(e.ux * dir, -e.uz * dir);
const legal = (e, dir) => !e.shut && (!e.oneway || e.oneway === dir);
const fin = (e, dir) => (dir > 0 ? e.b : e.a);
/** Segundos que se suman: doblar, cruzar la mano contraria, pegar la vuelta. */
export const COSTO = { derecha: 3, izquierda: 8, avenida: 25, vuelta: 90, arranque: 45, regla: 900, prohibido: 3600 };
// Un giro prohibido no se descarta: cuesta más que cualquier rodeo por lo cargado. Así, si no hay otra forma, igual hay camino.

function proyectar(e, x, z) {
  const t = Math.max(0, Math.min(e.len, (x - e.ax) * e.ux + (z - e.az) * e.uz)),
    px = e.ax + e.ux * t,
    pz = e.az + e.uz * t;
  return { e, t, x: px, z: pz, d: Math.hypot(px - x, pz - z) };
}
/**
 * En qué calle está el auto y para qué lado va: { e, dir, t, contramano } o null. Entre calzadas paralelas gana la que pisa, y
 * entre las que pisa, la más alineada con él. h: rumbo del auto.
 */
export function ubicar(graph, x, z, h, r = 40) {
  let best = null,
    puntos = Infinity;
  for (const e of graph.near(x, z, r)) {
    if (e.shut) continue;
    const q = proyectar(e, x, z),
      dir = h === undefined ? e.oneway || 1 : Math.cos(wrap(h - rumbo(e, 1))) < 0 ? -1 : 1,
      giro = h === undefined ? 0 : Math.abs(wrap(h - rumbo(e, dir))),
      s = Math.max(0, q.d - e.w / 2) + q.d * 0.1 + giro * 4 + (legal(e, dir) ? 0 : 1.5);
    if (s < puntos) [best, puntos] = [{ ...q, dir, contramano: !legal(e, dir) }, s];
  }
  return best;
}
/** Segundos de pasar de (e, dir) a (o, d) por el nudo. */
function giro(e, dir, o, d) {
  if (o === e) return COSTO.vuelta;
  const b = wrap(rumbo(o, d) - rumbo(e, dir)),
    a = Math.abs(b);
  if (a < 0.6) return 0;
  // Un tramo corto entre las dos calzadas de una avenida se dobla dos veces a la izquierda: ya cuesta lo de una vuelta.
  if (a > 2.7) return COSTO.vuelta;
  return b > 0 ? COSTO.derecha : COSTO.izquierda + (!e.oneway && e.lanes > 1 ? COSTO.avenida : 0);
}

/** Corrimiento a la derecha del eje para ir por la mano propia: en doble mano, el medio de su mitad. */
const corrido = (e) => (e.oneway ? 0 : e.w / 4);

/**
 * Camino de (x, z) con rumbo h hasta (gx, gz). Devuelve { puntos: [[x, z]...], tramos: [{ e, dir }], llega, contramano } o null.
 * Con el destino lejos de lo cargado (llega: false), hasta la salida que menos tarda en total.
 */
export function camino(graph, x, z, h, gx, gz, { limite = 60000, cerca = 120, desde = ubicar(graph, x, z, h) } = {}) {
  if (!desde) return null;
  // Destinos: la calle más cercana y las que están casi igual de cerca (si a una no se puede llegar, la de al lado).
  const metas = new Map();
  let minimo = Infinity;
  const lista = [...graph.near(gx, gz, cerca)].filter((e) => !e.shut).map((e) => proyectar(e, gx, gz)).filter((q) => q.d < cerca);
  for (const q of lista) minimo = Math.min(minimo, q.d);
  for (const q of lista) if (q.d < minimo + 25) metas.set(q.e, q);
  const llega = metas.size > 0,
    recto = Math.hypot(gx - x, gz - z);

  const heap = [],
    mejor = new Map(); // arco → [costo hacia -1, hacia 1]
  const menor = (i, j) => heap[i].f < heap[j].f,
    cambiar = (i, j) => ([heap[i], heap[j]] = [heap[j], heap[i]]);
  // pend: prohibiciones que pasan por una calle del medio (entrar por acá prohíbe la salida siguiente). Llegar al mismo arco con
  // y sin ellas son dos cosas distintas: si no, el que llegaba primero con la prohibición tapaba al que podía seguir.
  const clave = (dir, pend) => (pend ? (dir > 0 ? "+" : "-") + pend.map((q) => q.r.id + "." + q.i) : dir > 0 ? 1 : 0);
  const poner = (e, dir, g, antes, pend = null, malo = 0) => {
    let m = mejor.get(e);
    if (!m) mejor.set(e, (m = [Infinity, Infinity]));
    const k = clave(dir, pend);
    if (g >= m[dir > 0 ? 1 : 0] || g >= m[k]) return;
    m[k] = g;
    const n = fin(e, dir);
    // Cota: en línea recta a 130 km/h. Sin destino cargado no hay cota (se recorre todo).
    heap.push({ e, dir, g, antes, n, pend, k, malo, f: g + (llega ? Math.max(0, Math.hypot(n.x - gx, n.z - gz) - cerca) / 36 : 0) });
    for (let i = heap.length - 1; i && menor(i, (i - 1) >> 1); i = (i - 1) >> 1) cambiar(i, (i - 1) >> 1);
  };
  const sacar = () => {
    const a = heap[0],
      b = heap.pop();
    if (heap.length) {
      heap[0] = b;
      for (let i = 0; ; ) {
        let k = i;
        for (const j of [2 * i + 1, 2 * i + 2]) if (j < heap.length && menor(j, k)) k = j;
        if (k === i) break;
        cambiar(i, k);
        i = k;
      }
    }
    return a;
  };
  let gana = null,
    total = Infinity;
  const terminar = (paso, g) => {
    if (g < total) [gana, total] = [paso, g];
  };
  const s0 = desde.e;
  for (const dir of [1, -1]) {
    if (!legal(s0, dir)) continue;
    const quieto = dir === desde.dir ? 0 : COSTO.arranque,
      falta = dir > 0 ? s0.len - desde.t : desde.t,
      q = metas.get(s0);
    if (q && (q.t - desde.t) * dir >= 0) terminar({ e: s0, dir, antes: null, meta: q }, quieto + Math.abs(q.t - desde.t) / s0.speed + (q.d - minimo) / 1.4);
    poner(s0, dir, quieto + falta / s0.speed, null);
  }
  for (let k = 0; k < limite && heap.length; k++) {
    const p = sacar();
    if (p.f >= total) break;
    if (p.g > mejor.get(p.e)[p.k]) continue;
    // Afuera de lo cargado: una esquina desde la que ninguna calle acerca más (casi siempre, el borde). Lo que falta se cuenta
    // lento (32 km/h): si no, convenía quedarse en el barrio antes que ir hasta el borde.
    if (!llega) {
      const lejos = (n) => Math.hypot(n.x - gx, n.z - gz),
        d = lejos(p.n);
      if (d < recto && p.n.edges.every((o) => lejos(o.a === p.n ? o.b : o.a) >= d - 0.5)) terminar(p, p.g + d / 9);
    }
    for (const o of p.n.edges)
      for (const d of o.a === o.b ? [1, -1] : [o.a === p.n ? 1 : -1]) {
        if (!legal(o, d)) continue;
        // Volver por donde vino, sólo donde la calle termina.
        if (o === p.e && p.n.edges.length > 1) continue;
        const s = seguir(p.pend, p.e, p.dir, o, d),
          malo = s.malo ? 2 : izquierdaVedada(p.e, p.dir, o, d) ? 1 : 0,
          // Dos izquierdas seguidas por el cantero son una vuelta en U.
          enU = p.antes && p.e.len < 45 && o !== p.e && Math.abs(wrap(rumbo(o, d) - rumbo(p.antes.e, p.antes.dir))) > 2.7,
          g = p.g + giro(p.e, p.dir, o, d) + (enU ? COSTO.vuelta / 2 : 0) + [0, COSTO.regla, COSTO.prohibido][malo],
          q = metas.get(o);
        if (q) terminar({ e: o, dir: d, antes: p, meta: q, malo }, g + (d > 0 ? q.t : o.len - q.t) / o.speed + (q.d - minimo) / 1.4);
        poner(o, d, g + o.len / o.speed, p, s.pend, malo);
      }
  }
  if (!gana) return null;
  const tramos = [];
  for (let p = gana; p; p = p.antes) tramos.unshift(p);
  const { pts: puntos, nudos } = linea(tramos, x, z),
    limpios = tramos.map(({ e, dir }) => ({ e, dir }));
  // nudos[i]: en qué punto de la línea está la esquina entre el tramo i y el que sigue. prohibidos: los que no pudo evitar.
  return { puntos, nudos, tramos: limpios, llega, contramano: desde.contramano, prohibidos: tramos.filter((t) => t.malo === 2).length, reglas: tramos.filter((t) => t.malo === 1).length, segundos: total };
}

const ORDINAL = ["", "1ª", "2ª", "3ª", "4ª", "5ª", "6ª", "7ª", "8ª"];
const grados = (a) => Math.round((a * 180) / Math.PI);
/**
 * Lo que hay que decirle al que maneja, sacado de los tramos del camino (no de la forma de la línea: una curva sin otra salida
 * no se anuncia, y una avenida con cantero, que son dos esquinas a 10 m, es una sola doblada). Cada una: { i (tramo por el que se
 * llega), j (tramo por el que se sigue), tipo: "doblar" | "vuelta" | "salida" | "mantener" | "rotonda" | "incorporar",
 * side: "derecha" | "izquierda" | "vuelta", angulo (grados, + a la derecha), name, texto, salida (rotonda), carril }.
 */
export function maniobras(tramos) {
  const out = [];
  for (let i = 0; i + 1 < tramos.length; i++) {
    const a = tramos[i];
    let j = i + 1;
    if (tramos[j].e.ring && !a.e.ring) {
      // Rotonda: cuántas salidas se dejan pasar.
      let salida = 1;
      while (j + 1 < tramos.length && tramos[j].e.ring) {
        if (tramos[j + 1].e.ring) for (const [o] of salidas(fin(tramos[j].e, tramos[j].dir))) if (!o.ring) salida++;
        j++;
      }
      if (tramos[j].e.ring) break; // el destino está en la rotonda
      const b = desvio(a, tramos, j),
        name = nombre(tramos, j),
        side = Math.abs(b) > 2.6 ? "vuelta" : b < -0.6 ? "izquierda" : "derecha";
      out.push({ i, j, tipo: "rotonda", side, angulo: grados(b), name, salida, texto: `En la rotonda, tomá la ${ORDINAL[salida] || salida + "ª"} salida${name ? " a " + name : ""}`, carril: null });
      i = j - 1;
      continue;
    }
    // La esquina entera: hasta el primer tramo de 25 m (o hasta juntar 25).
    let largo = tramos[j].e.len;
    while (largo < 25 && j + 1 < tramos.length && !tramos[j + 1].e.ring) largo += tramos[++j].e.len;
    const b = desvio(a, tramos, j),
      z = tramos[j],
      otras = [];
    for (let k = i; k < j; k++)
      for (const [o, d] of salidas(fin(tramos[k].e, tramos[k].dir)))
        if (o !== tramos[k].e && (o !== tramos[k + 1].e || d !== tramos[k + 1].dir) && !o.shut) otras.push({ e: o, b: wrap(rumbo(o, d) - rumbo(a.e, a.dir)) });
    if (!otras.length && (Math.abs(b) < 2.6 || tramos[i + 1].e !== a.e)) continue;
    const dice = decir(a, z, b, otras, nombre(tramos, j));
    if (!dice) continue;
    // Donde se dobla: el primer nudo de la esquina en el que cambia el rumbo o hay otra salida.
    out.push({ i, j, ...dice, angulo: grados(b), carril: carril(tramos, i, dice) });
    i = j - 1;
  }
  return out;
}
/** Cuánto dobla de a al tramo j. En tramos cortos (una curva), con el rumbo de los 25 m que siguen. */
function desvio(a, tramos, j) {
  let x = 0,
    z = 0,
    l = 0;
  for (let k = j; k < tramos.length && l < 25; k++) {
    const { e, dir } = tramos[k];
    if (k > j && Math.abs(wrap(rumbo(e, dir) - rumbo(tramos[j].e, tramos[j].dir))) > 0.5) break;
    x += e.ux * dir * e.len;
    z += e.uz * dir * e.len;
    l += e.len;
  }
  return wrap(Math.atan2(x, -z) - rumbo(a.e, a.dir));
}
/** El nombre de la calle a la que se dobla; si el primer pedazo no lo trae, el de los 60 m que siguen por la misma. */
function nombre(tramos, j) {
  for (let k = j, l = 0; k < tramos.length && l < 60; l += tramos[k++].e.len) {
    if (k > j && Math.abs(wrap(rumbo(tramos[k].e, tramos[k].dir) - rumbo(tramos[j].e, tramos[j].dir))) > 0.6) break;
    if (tramos[k].e.seg?.name) return tramos[k].e.seg.name;
  }
  return "";
}
function decir(a, z, b, otras, name) {
  const lado = b > 0 ? "derecha" : "izquierda",
    en = name ? " en " + name : "",
    mismo = !!name && a.e.seg?.name === name;
  if (Math.abs(b) > 2.6) return { tipo: "vuelta", side: "vuelta", name, texto: "Pegá la vuelta" + (mismo ? "" : en) };
  if (z.e.ramp && !a.e.ramp && Math.abs(b) < 1.2) {
    const { numero, destino } = z.e.cartel || {},
      // De qué lado sale: respecto de lo que sigue derecho.
      sigue = otras.filter((o) => !o.e.ramp).sort((p, q) => Math.abs(p.b) - Math.abs(q.b))[0],
      side = sigue ? (b > sigue.b ? "derecha" : "izquierda") : lado,
      hacia = destino || name;
    return { tipo: "salida", side, name: hacia, texto: `Tomá la salida${numero ? " " + numero : ""}${hacia ? " a " + hacia : ""} por la ${side}` };
  }
  if (Math.abs(b) > 0.6) {
    // La misma calle que pega una curva, con una transversal que no sigue más derecho que ella: no se dobla.
    if (mismo && Math.abs(b) < 1.3 && otras.every((o) => Math.abs(o.b) > Math.abs(b) - 0.1)) return null;
    return { tipo: "doblar", side: lado, name, texto: `Doblá ${Math.abs(b) < 0.95 ? "apenas " : ""}a la ${lado}${en}` };
  }
  if (a.e.ramp && !z.e.ramp) return { tipo: "incorporar", side: otras.some((o) => o.b > b) ? "izquierda" : lado, name, texto: "Incorporate" + (name ? " a " + name : "") };
  // Bifurcación: hay otra que también sigue más o menos derecho y podría confundirse.
  const otra = otras.filter((o) => Math.abs(o.b) < 0.7 && o.e.kind !== "service" && o.e.rank >= z.e.rank - 0.1).sort((p, q) => Math.abs(p.b - b) - Math.abs(q.b - b))[0];
  if (!otra || (mismo && otra.e.seg?.name !== name)) return null;
  const side = b > otra.b ? "derecha" : "izquierda";
  return { tipo: "mantener", side, name, texto: `Mantenete a la ${side}${name && !mismo ? " hacia " + name : ""}` };
}
/** Los carriles que sirven: los de las flechas de OSM y, sin ellas, el del lado al que se dobla. usar: índices desde la izquierda. */
function carril(tramos, i, { tipo, side }) {
  // Las flechas pueden estar unos metros antes de la esquina (la calle viene partida).
  let a = tramos[i];
  const total0 = a.e.lanes,
    lado = side === "vuelta" ? "izquierda" : side,
    pide = lado === "izquierda" ? /left|reverse/ : /right/;
  let f = null;
  for (let k = i, l = 0; k >= 0 && l < 40 && !f; l += tramos[k--].e.len) f = flechas(tramos[k].e, tramos[k].dir);
  if (tipo === "incorporar") return null;
  let total = total0,
    usar = null;
  if (f) {
    const van = f.map((c, k) => (c.some((v) => pide.test(v)) ? k : -1)).filter((k) => k >= 0);
    if (van.length) [total, usar] = [f.length, van];
  }
  if (total < 2) return null;
  usar ||= [lado === "izquierda" ? 0 : total - 1];
  const der = usar[0] > 0,
    izq = usar.at(-1) < total - 1;
  if (!der && !izq) return null;
  const donde = !der ? "izquierda" : !izq ? "derecha" : "del medio";
  return { total, usar, texto: donde === "del medio" ? "Por el medio" : usar.length > 1 ? `Por los ${usar.length} carriles de la ${donde}` : `Por el carril de la ${donde}` };
}

/** La línea por la mano propia: cada nudo, donde se cruzan los dos carriles. */
function linea(tramos, x, z) {
  const pts = [[x, z]],
    nudos = [];
  const der = (t) => [-t.e.uz * t.dir, t.e.ux * t.dir];
  for (let i = 0; i + 1 < tramos.length; i++) {
    const p = tramos[i],
      o = tramos[i + 1],
      n = p.n,
      [ax, az] = der(p),
      [bx, bz] = der(o),
      ca = corrido(p.e),
      cb = corrido(o.e),
      det = ax * bz - az * bx;
    let ox, oz;
    if (Math.abs(det) > 0.35) {
      // (ox, oz)·a = ca y (ox, oz)·b = cb
      ox = (ca * bz - cb * az) / det;
      oz = (cb * ax - ca * bx) / det;
    } else {
      const c = (ca + cb) / 2;
      ox = ((ax + bx) / 2) * c;
      oz = ((az + bz) / 2) * c;
      if (ax * bx + az * bz < -0.5) {
        // Pega la vuelta: de una mano a la otra.
        pts.push([n.x + ax * ca, n.z + az * ca]);
        [ox, oz] = [bx * cb, bz * cb];
      }
    }
    nudos.push(pts.length);
    pts.push([n.x + ox, n.z + oz]);
  }
  const u = tramos.at(-1),
    [rx, rz] = der(u),
    c = corrido(u.e),
    fin_ = u.meta || u.n;
  pts.push([fin_.x + rx * c, fin_.z + rz * c]);
  return { pts, nudos };
}
