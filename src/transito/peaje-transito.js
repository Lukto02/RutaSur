// El tránsito en las playas de peaje (peaje.js): al llegar al embudo cada auto elige una vía de las que le tocan a su
// carril, se corre de a poco hasta ella, paga (o pasa con el TelePASE) y vuelve a su carril del otro lado. city.js sigue
// manejando como siempre sobre los carriles del grafo: acá sólo se corre de costado el punto que sigue (`correr`) y se
// piden las frenadas de la fila (`frenar`).
import { MESA, BARRERA } from "../calles/peaje.js";

const AVISO = 130, // m antes del embudo en que elige
  CEDE = 16; // desde acá después de la barrera se miran entre los que vuelven al mismo carril
const S = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const dS = (t) => (t <= 0 || t >= 1 ? 0 : 6 * t * (1 - t));

/** Las playas con cabinas cargadas (ninguna con los peajes apagados: ahí se sigue derecho por el medio). */
export function playasDe(world) {
  if (world.sinPeajes) return [];
  const out = [];
  for (const t of world.tiles?.values?.() || []) for (const p of t.tolls || []) if (!p.libre && p.lanes.length) out.push(p);
  return out;
}
/** ¿Cae en una playa, o tan cerca que no llega a elegir? Ahí no aparecen autos. */
export const enZona = (playas, x, z) => playas.some((p) => p.edge(x, z) < 25);

const mano = (T, h) => (T.mano ? 1 : Math.sin(h) * T.ux - Math.cos(h) * T.uz > 0 ? 1 : -1);

/** Una vez por avance (city.js, progress): le pone o le saca `c.caja` = { T, via, back, g, a, a0, a1, tele, pago }. */
export function mirar(c, city) {
  const playas = city.playas;
  if (c.caja) {
    const K = c.caja,
      q = playas.includes(K.T) ? K.T.locate(c.x, c.z) : null;
    if (!q || q[0] * K.back > K.a1 + 3 || c.state !== "drive") return void (c.caja = null);
    K.a = q[0] * K.back;
    // Si se va por una rama antes de que termine el embudo, vuelve al carril antes.
    K.a1 = K.T.A;
    for (let i = 0; i + 1 < c.route.length; i++)
      if (c.route[i].e.seg?.playa === K.T && c.route[i + 1].e.seg?.playa !== K.T) {
        const r = c.route[i],
          e = r.e,
          f = K.T.locate(r.dir > 0 ? e.bx : e.ax, r.dir > 0 ? e.bz : e.az);
        if (f && f[0] * K.back > MESA) K.a1 = Math.min(K.T.A, Math.max(MESA + 30, f[0] * K.back));
        break;
      }
    return;
  }
  if (!playas.length || city.clock < (c.peajeAt || 0)) return;
  c.peajeAt = city.clock + 0.3 + (c.id % 5) * 0.03;
  c.aDerecha = false;
  for (const T of playas) {
    const d = Math.hypot(T.x - c.x, T.z - c.z);
    if (d > 520) continue;
    const s = Math.sin(c.h),
      co = -Math.cos(c.h);
    // Los anchos se van arrimando a la derecha, a las vías anchas.
    if (d > T.A && (T.x - c.x) * s + (T.z - c.z) * co > 0.8 * d && Math.abs(s * T.ux + co * T.uz) > 0.7) c.aDerecha = c.wid > 1.1;
    if (d > T.A + AVISO + 30 || c.pass) continue;
    // Tiene que andar por un tramo de la playa (o estar por entrar a uno).
    let en = false,
      m = 0;
    for (let i = 0; i < c.route.length && m < AVISO; i++) {
      if (c.route[i].e.seg?.playa === T) {
        en = i === 0 || m < 60;
        break;
      }
      m += c.route[i].t1 - (i ? c.route[i].t0 : c.t);
    }
    if (!en) continue;
    const q = T.locate(c.x, c.z);
    if (!q || Math.abs(q[1]) > T.der - T.izq) continue;
    const back = mano(T, c.h),
      a = q[0] * back;
    if (a < -T.A - AVISO || a > T.A - 10) continue;
    if (a > MESA) continue; // ya pasó: sigue por donde va
    elegir(c, city, T, back, a, q[1] * back);
    return;
  }
}
function elegir(c, city, T, back, a, r) {
  const g = Math.min(T.carriles - 1, c.route[0].lane || 0),
    tarde = a > -MESA - 14,
    ancho = c.wid > 1.1;
  let van = tarde ? T.vias(back) : T.grupo(back, g);
  // Con más carriles que vías en el grupo (o sin ninguna), la que quede enfrente.
  if (!van.length) van = T.vias(back);
  const u = (c.id * 0.7548) % 1,
    conTele = c.kind !== "semi" && c.kind !== "acoplado" ? u < 0.62 : u < 0.8;
  let best = null,
    min = Infinity;
  for (const l of van) {
    const off = l.off * back;
    let n = tarde ? Math.abs(off - r) * 9 : Math.abs(off - T.carril(g)) * 0.03;
    if (ancho && !l.ancha) n += 40;
    if (!ancho && l.ancha) n += 1.2;
    if (l.telepase && !conTele) n += van.every((q) => q.telepase) ? 0 : 30;
    if (!l.telepase && conTele) n += 0.8;
    for (const o of city.cars) if (o.caja?.via === l && o.caja.a < BARRERA + 3) n += (o.caja.tele ? 1 : 2.2) * (o.wid > 1.1 ? 1.6 : 1);
    const p = city.yo;
    if (p) {
      const q = T.locate(p.x, p.z);
      if (q && Math.abs(q[1] - l.off) < 2.4 && q[0] * back > -90 && q[0] * back < 6) n += 2.5;
    }
    if (n < min) [best, min] = [l, n];
  }
  c.caja = { T, via: best, back, g, a, a0: Math.max(-T.A, Math.min(a, -MESA - 14)), a1: T.A, tele: best.telepase || conTele, pago: false, llego: 0 };
  if (tarde) c.caja.a0 = -1e5; // apareció adentro: ya está corrido
  if (a > BARRERA) c.caja.pago = true;
}
/** Corre `out` (punto del carril con su rumbo fx, fz) hacia la vía. */
export function correr(c, r, out) {
  const K = c.caja;
  if (!K || r.e.seg?.playa !== K.T) return out;
  const T = K.T,
    q = T.locate(out.x, out.z);
  if (!q) return out;
  const a = q[0] * K.back;
  let k, dk;
  if (a < -MESA) {
    const D = -MESA - K.a0,
      t = (a - K.a0) / D;
    k = S(t);
    dk = dS(t) / D;
  } else if (a > MESA) {
    const D = K.a1 - MESA,
      t = (K.a1 - a) / D;
    k = S(t);
    dk = -dS(t) / D;
  } else (k = 1), (dk = 0);
  if (k <= 0) return out;
  const [x, z, ux, uz] = Math.abs(q[0]) < 16 ? [...T.point(q[0], K.via.off), T.ux, T.uz] : T.punto(q[0], K.via.off),
    gx = x - out.x,
    gz = z - out.z;
  out.x += gx * k;
  out.z += gz * k;
  let fx = out.fx + (ux * K.back - out.fx) * k + gx * dk,
    fz = out.fz + (uz * K.back - out.fz) * k + gz * dk;
  const L = Math.hypot(fx, fz) || 1;
  out.fx = fx / L;
  out.fz = fz / L;
  return out;
}
/** Lo que frena en la playa: pagar, la barrera y el que vuelve al mismo carril. ask, stopAt: los de city.js `drive`. */
export function frenar(c, city, dt, ask, stopAt, follow) {
  const K = c.caja,
    v = c.v;
  if (!K) return Infinity;
  const falta = BARRERA - 1 - (K.a + c.half); // de la trompa a un metro antes de la barrera
  let v0 = Infinity;
  if (K.a < BARRERA + c.half) v0 = Math.sqrt(9.2 * 9.2 + 3.2 * Math.max(0, -K.a - 24));
  else v0 = 9 + Math.max(0, K.a - 6) * 0.22; // sale de a poco
  if (falta > -1.2 && !(K.via.open > 0.85 && (K.tele || K.pago)) && !roto(K.via)) {
    if (!K.tele && !K.pago) {
      stopAt(Math.max(0.1, falta + c.P.s0), 0, "peaje");
      if (v < 0.4 && falta < 2.5) {
        // Entre 3 y 7 segundos en la ventanilla.
        K.llego += dt;
        if (K.llego > 3 + ((c.id * 0.37) % 1) * 4) K.pago = true;
      }
    } else if (falta < (v * v) / 6 + 1.5) stopAt(Math.max(0.1, falta + c.P.s0), 0, "peaje");
  }
  // A la salida, de a uno por carril: el de atrás se acomoda detrás del que va adelante.
  if (K.a > -4)
    for (const o of city.cars) {
      const Q = o.caja;
      if (!Q || o === c || Q.T !== K.T || Q.back !== K.back || Q.g !== K.g || Q.via === K.via) continue;
      if (Q.a < K.a || (Q.a === K.a && o.id > c.id) || Q.a < CEDE) continue;
      const cola = o.tr ? o.len - o.half : o.half,
        gap = Q.a - K.a - c.half - cola;
      if (gap > 60) continue;
      // Todavía en vías separadas: sin apuro, que alcance para el final del embudo.
      const lejos = Math.max(0, MESA + 14 - K.a) * 0.35;
      ask(gap > 1 ? Math.max(-2.5, follow(v, 99, gap + lejos, o.v, o.acc || 0, c.P)) : Math.max(-2.5, Math.min(0.3, o.v - 1.5 - v + lejos * 0.2)), gap, o.v, "peaje");
    }
  return v0;
}
const roto = (l) => l.roto !== null && l.roto !== undefined;
/** ¿Le abre la barrera? (vida.js): con TelePASE al llegar; en efectivo, después de pagar. */
export const paso = (c, l) => !c.caja || c.caja.via !== l || c.caja.tele || c.caja.pago;
