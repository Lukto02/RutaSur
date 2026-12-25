/**
 * El colectivo en la parada, como acá: se arrima al cordón si no hay estacionados, abre las puertas, espera a que suban, las cierra y arranca
 * metiéndose: pone el guiño, deja pasar al que ya tiene encima y al siguiente se le cruza. Los de atrás aflojan, o lo pasan antes de que salga.
 *
 * Lo que queda para los demás: `c.puertas` (0 cerradas, 1 abiertas; puertas-colectivo.js las dibuja y sound.js las hace sonar con `c.aire`),
 * `puertaEn(c)` (dónde está la de adelante, para el que sube) y `c.mete` (está saliendo de la parada).
 */
import { contact } from "../fisica/collide.js";
import { lanePoint } from "./city.js";

const { abs, cos, max, min, sin } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
const ABRE = 0.9, // s que tardan las puertas
  ARRIMA = 40; // m antes de la parada desde donde se va tirando al cordón

/** La puerta de adelante (o la del medio, por donde se baja), en la vereda: { x, z }. */
export function puertaEn(c, afuera = 0.5, medio = false) {
  const s = sin(c.h),
    k = cos(c.h),
    V = c.slot?.g?.model?.vanos?.[medio ? 1 : 0], // cada carrocería tiene las suyas (urbanos.js)
    a = V ? -(V.z0 + V.z1) / 2 : c.half * (medio ? -0.2 : 0.81),
    l = c.wid + afuera;
  return { x: c.x + s * a + k * l, z: c.z - k * a + s * l };
}

/** Cuánto se puede arrimar al cordón en la parada (m a la derecha de su carril), sin tocar estacionados ni el poste. */
function arrimarse(city, c, r, t) {
  if (r.e.metro) return 0;
  const p = lanePoint(r, clamp(t, 0, r.e.len), city.world, {}),
    e = r.e,
    o = -(p.x - e.ax) * e.uz * r.dir + (p.z - e.az) * e.ux * r.dir,
    // De un cordón al otro en mano única: el derecho siempre es el de w / 2.
    hay = e.w / 2 - c.wid - 0.3 - o;
  if (hay < 0.15) return 0;
  const solidos = city.world?.obstacles?.(p.x, p.z, c.half + 8) || [],
    caja = { A: c.half + 0.2, W: c.wid + 0.12, rr: 0.3 },
    h = Math.atan2(p.fx, -p.fz);
  // Entra y sale en diagonal: libre también unos metros antes y después.
  for (let d = hay; d > 0.15; d -= 0.3)
    if ([-7, 0, 5].every((a) => { const q = { x: p.x + p.fx * a - p.fz * d, z: p.z + p.fz * a + p.fx * d, h }; return solidos.every((s) => !contact(q, s, caja)); })) return d;
  return 0;
}

/** ¿Alguien a la par o llegando por donde va a salir? apuro: sólo el que ya no puede frenar. */
function tapado(city, c, me, apuro) {
  const s = sin(c.h),
    k = cos(c.h),
    corre = abs(c.shift) + 0.4,
    viene = (x, z, vx, vz, half, wid) => {
      const dx = x - c.x,
        dz = z - c.z,
        rel = dx * s - dz * k,
        lado = -(dx * k + dz * s) - c.wid - wid, // aire entre los dos costados (+: está a la izquierda)
        u = vx * s - vz * k;
      if (lado > corre || lado < -2 * c.wid || rel > c.half + half + 4 || u < -1) return false;
      const cola = rel + c.half + half; // cuánto le falta al otro para llegar a mi cola (negativo: todavía no)
      if (cola > 0) return !apuro || rel < 2 || u < 3; // a la par; con apuro, al que ya va por la trompa no lo espera
      return u > 0.5 && -cola < (apuro ? 1.5 + (u * u) / 7 : 4 + u * 2.6);
    };
  if (me && abs((me.lift || 0) - (c.lift || 0)) < 2.5 && viene(me.x, me.z, me.vx || 0, me.vz || 0, 2.2, 0.98)) return true;
  return city.cars.some((o) => o !== c && abs(o.x - c.x) < 70 && abs(o.z - c.z) < 70 && abs((o.lift || 0) - (c.lift || 0)) < 2.5 && viene(o.x, o.z, o.vx, o.vz, o.half, o.wid));
}

/**
 * Un paso de la parada. Devuelve { stop, blink, frena } (stop: la parada que tiene por delante o null; blink: guiño pedido; frena: tope de velocidad).
 */
export function parada(city, c, r0, me, dt, stopAt, s0) {
  const v = c.v,
    G = (c.parada ??= { arrima: 0 });
  c.puertas = clamp((c.puertas || 0) + (G.abiertas ? dt : -dt) / ABRE, 0, 1);
  // Saliendo: espera el hueco con las puertas ya cerradas y se manda.
  if (c.mete) {
    const M = c.mete;
    if (c.puertas > 0) return stopAt(0.1, 0, "parada"), { stop: null, blink: 0, frena: 0 };
    if (!M.va) {
      M.espera += dt;
      const paciencia = 3.2 - 2.4 * c.temper;
      if (!tapado(city, c, me, M.espera > paciencia)) (M.va = true), (M.t = 0), (G.arrima = 0);
      // Con el tránsito parado al lado asoma la trompa igual.
      else if (M.espera > 14) (M.va = true), (M.t = 0), (G.arrima = 0);
      else return stopAt(0.1, 0, "saliendo"), { stop: null, blink: -1, frena: 0 };
    }
    M.t += dt;
    if ((abs(c.shift) < 0.15 && M.t > 1.5) || M.t > 9) c.mete = null;
    return { stop: null, blink: -1, frena: 2 + 1.6 * M.t };
  }
  let blink = 0;
  if (!c.served?.has(r0.e))
    for (const st of (c.exclusivo && city.metrobus?.paradas(c)) || r0.e.stops || []) {
      const d = st.t - c.t;
      if (st.dir !== r0.dir || d < -3 || d > 150) continue;
      // Aparece tarde (el tramo empieza cerca de la parada) y venía rápido: sigue de largo, no clava los frenos.
      if (c.stopFor !== st && (v * v) / 2 > 2.2 * max(1, d - 2)) continue;
      if (c.stopFor !== st) (c.stopFor = st), (G.arrima = null);
      if (r0.lane !== 0) return { stop: st, blink, frena: Infinity };
      if (d < 50) blink = 1;
      if (d < ARRIMA && G.arrima == null) G.arrima = arrimarse(city, c, r0, st.t);
      stopAt(max(0.1, d + s0), 0, "parada");
      if (d < 4 && v < 0.3) {
        if (!G.abiertas && !c.dwell) (G.abiertas = true), (c.aire = 1); // el soplido de las puertas
        c.dwell = (c.dwell || 0) + dt;
        const dura = 6 + (c.id % 6) + (G.gente || 0);
        if (c.dwell > dura - ABRE && G.abiertas) (G.abiertas = false), (c.aire = 0.7);
        if (c.dwell > dura) {
          (c.served ||= new Set()).add(st.e || r0.e);
          c.dwell = 0;
          G.gente = 0;
          G.subio = false; // pasajeros.js
          c.mete = { espera: 0, va: false, t: 0 };
        }
      }
      return { stop: st, blink, frena: Infinity };
    }
  // Pasó de largo o cambió de tramo: vuelve al carril.
  if (G.arrima) G.arrima = 0;
  G.abiertas = false;
  return { stop: null, blink, frena: Infinity };
}

/**
 * El colectivo que tengo adelante está saliendo de la parada: uno tranquilo lo deja meterse; el apurado, sólo si ya lo tiene encima.
 * Devuelve { v, right } (como City.courtesy) o null.
 */
export function dejarlo(city, c) {
  const s = sin(c.h),
    k = cos(c.h);
  for (const o of city.saliendo || []) {
    if (o === c || !o.mete) continue;
    const dx = o.x - c.x,
      dz = o.z - c.z,
      hay = dx * s - dz * k - c.half - o.half;
    if (hay < 0.5 || hay > 6 + c.v * 2.2 || abs(dx * k + dz * s) > c.wid + o.wid + abs(o.shift) + 0.6 || cos(o.h - c.h) < 0.8) continue;
    if (!o.mete.va && c.temper > 0.45) continue;
    // Sólo si frena cómodo.
    if ((c.v * c.v) / (2 * max(0.5, hay - 2)) > 3) continue;
    return { v: hay < 5 ? min(1.5, o.v + 0.5) : max(2, min(c.v, hay * 0.45)), right: 0 };
  }
  return null;
}
