// La gente de los lotes de la ruta (rutas-vida-lote.js): el que atiende el puesto y quien le compra, las mesas y el parrillero del parador a la hora de
// comer, los que esperan en la garita y alguno que para en el altar. Quietos, cada uno en lo suyo; los dibuja gente-dibujo.js. Sin three.
//
// Como todos, se salvan: el auto que se les acerca los corre a un costado, y vuelven a lo suyo cuando se fue.
import { POSE } from "../gente/gente.js";
import { MESAS, PARRILLA, alturaLote } from "./rutas-vida-lote.js";

const { sin, cos, hypot, atan2, max, min, sign } = Math;
const CERCA = 100, // m
  AIRE = 0.45; // m entre el auto y la persona
const azar = (s) => ((s = (s % 2147483646) + 1), () => (s = (s * 16807) % 2147483647) / 2147483647);
const aComer = (h) => (h > 11.3 && h < 15.6) || h > 19.6 || h < 0.8;

/** Quiénes están en el lote `s` a la hora `h`: [{ u, v (m, ejes del lote), a: hacia dónde mira (0: la ruta), pose, oficio, mate }]. */
export function quienes(s, h) {
  const q = azar((s.seed || 0) * 7919 + Math.floor(h / 3) * 131 + 17),
    dia = h > 7.5 && h < 20.5,
    out = [];
  if (s.costado === "puesto" && dia) {
    out.push(q() < 0.6 ? { u: -3.4, v: -0.88, a: 0.2, pose: POSE.sentado, oficio: q() < 0.5 ? "mayor" : "adulto", mate: q() < 0.7 } : { u: -3, v: 0.3, a: 0.5, pose: q() < 0.5 ? POSE.mate : POSE.cruzado, oficio: "adulto" });
    if (q() < 0.4) {
      out.push({ u: 0.4, v: 0.45, a: Math.PI, pose: POSE.charla, oficio: "adulto" });
      if (q() < 0.5) out.push({ u: 1.1, v: 0.5, a: Math.PI + 0.3, pose: 0, oficio: q() < 0.4 ? "chico" : "adulto" });
    }
  } else if (s.costado === "parador" && h > 7) {
    if (aComer(h)) {
      MESAS.forEach(([x, z]) => {
        if (q() < 0.3) return;
        for (const [a, b] of [[-0.45, 1], [0.45, -1], [0.45, 1], [-0.45, -1]])
          if (q() < 0.7) out.push({ u: x + a, v: z + b * 0.74, a: b > 0 ? Math.PI : 0, pose: POSE.sentado, oficio: q() < 0.15 ? "chico" : q() < 0.5 ? "obrero" : "adulto" });
      });
    }
    if (h > 10 && h < 23.5) out.push({ u: PARRILLA.x - 0.4, v: PARRILLA.z + 1.05, a: Math.PI, pose: q() < 0.5 ? POSE.charla : 0, oficio: "adulto" });
  } else if (s.costado === "parada" && h > 6 && h < 21) {
    const n = Math.floor(q() * 3.4) - 1;
    for (let k = 0; k < n; k++) out.push({ u: -1.1 + k * 0.95, v: k ? 0.55 : -0.72, a: (q() - 0.5) * 0.8, pose: k ? (q() < 0.5 ? POSE.celular : POSE.cruzado) : POSE.sentado, oficio: null });
  } else if (s.costado === "altar" && dia && q() < 0.3) {
    out.push({ u: 0.35, v: 0.75, a: Math.PI, pose: 0, oficio: "adulto" });
    if (q() < 0.5) out.push({ u: -0.4, v: 0.95, a: Math.PI - 0.15, pose: 0, oficio: q() < 0.4 ? "chico" : "adulto" });
  }
  return out;
}

export class Lugarenos {
  constructor() {
    this.gente = []; // para el dibujo
    this.lotes = new Map();
    this.mira = 0;
  }
  tick(dt, { p, world, gente, hour }) {
    if (!(dt > 0) || !gente?.mundo || !world) return;
    if (world !== this.mundo) this.lotes.clear(), (this.mundo = world), (this.mira = 0);
    if ((this.mira -= dt) <= 0) {
      this.mira = 0.8;
      this.buscar(p, world, gente, hour);
    }
    const V = hypot(p.vx || 0, p.vz || 0);
    for (const a of this.gente) this.uno(a, dt, p, V, gente);
  }
  buscar(p, world, gente, hour) {
    const vistos = new Set();
    for (const t of world.tiles?.values?.() || [])
      for (const s of t.costados || []) {
        const d = hypot(s.x - p.x, s.z - p.z);
        if (d > CERCA + (this.lotes.has(s) ? 25 : 0)) continue;
        vistos.add(s);
        if (!this.lotes.has(s)) this.lotes.set(s, quienes(s, hour).map((k) => this.nace(k, s, gente)));
      }
    for (const s of this.lotes.keys()) if (!vistos.has(s)) this.lotes.delete(s);
    this.gente = [...this.lotes.values()].flat();
  }
  nace(k, s, gente) {
    const [x, z] = s.point(k.u, k.v),
      [a, b] = s.point(k.u + sin(k.a), k.v + cos(k.a)),
      h = atan2(a - x, -(b - z)),
      p = gente.nuevo(x, z, h, k.oficio);
    gente.list.pop();
    p.ropa.paraguas = p.ropa.baston = false;
    p.ropa.mate = !!k.mate;
    // La losa y el banco de la garita están a la altura del lote, no del terreno de abajo.
    return Object.assign(p, { e: "lugareño", pose: k.pose, gesto: k.pose ? 1 : 0, suya: k.pose, hx: x, hz: z, hq: h, y: alturaLote(s, (a, b) => gente.mundo.height(a, b)) + (s.costado === "parada" ? 0.06 : 0.02), va: 0 });
  }
  uno(p, dt, me, V, gente) {
    const dx = p.x - me.x,
      dz = p.z - me.z,
      fx = sin(me.h),
      fz = -cos(me.h),
      A = max(2.2, (me.spec?.len ?? 4.41) / 2) + AIRE,
      W = max(0.98, (me.spec?.track ?? 1.6) / 2 + 0.15) + AIRE,
      a = dx * fx + dz * fz,
      l = -dx * fz + dz * fx,
      viene = (dx * (me.vx || 0) + dz * (me.vz || 0)) / max(V, 0.1), // m hasta él, a lo largo de la marcha
      cruz = V > 1 ? Math.abs(-dx * me.vz + dz * me.vx) / V : 9;
    let vx = 0,
      vz = 0;
    if ((me.lift || 0) < 1 && V > 1.5 && viene > 0 && viene < A + V * 1.6 && cruz < W + 1) {
      // Afuera, de costado a la marcha.
      const s = sign(-dx * me.vz + dz * me.vx) || 1,
        v = min(7, (W + 1.2 - cruz) / max(0.15, (viene - A) / V) + 2);
      (vx = (-me.vz / V) * s * v), (vz = (me.vx / V) * s * v);
      p.susto = 3;
    } else if ((p.susto = max(0, (p.susto || 0) - dt)) <= 0) {
      const q = hypot(p.hx - p.x, p.hz - p.z);
      // Vuelve a su lugar si el auto no quedó encima.
      if (q > 0.05 && hypot(p.hx - me.x, p.hz - me.z) > A + 0.8) (vx = ((p.hx - p.x) / q) * min(1.3, q * 3)), (vz = ((p.hz - p.z) / q) * min(1.3, q * 3));
    }
    p.x += vx * dt;
    p.z += vz * dt;
    // Y nunca adentro del auto.
    if ((me.lift || 0) < 1 && Math.abs(a) < A && Math.abs(l) < W) {
      const s = sign(l) || 1;
      p.x += -fz * s * (W - s * l);
      p.z += fx * s * (W - s * l);
      p.susto = 3;
    }
    const v = hypot(vx, vz),
      quieto = v < 0.05;
    p.v = p.va = v;
    p.fase = (p.fase + v * 4.2 * dt) % (2 * Math.PI);
    p.pose = quieto && !p.susto ? p.suya : p.susto > 2 ? POSE.salto : POSE.nada;
    p.gesto += ((p.pose ? 1 : 0) - p.gesto) * min(1, dt * 6);
    const to = quieto ? (p.susto ? atan2(-dx, dz) : p.hq) : atan2(vx, -vz);
    p.h += max(-6 * dt, min(6 * dt, atan2(sin(to - p.h), cos(to - p.h))));
    // Miran pasar el auto.
    const mira = hypot(dx, dz) < 32 && V > 3 ? max(-1.1, min(1.1, atan2(sin(atan2(-dx, dz) - p.h), cos(atan2(-dx, dz) - p.h)))) : 0;
    p.mira += (mira - p.mira) * min(1, dt * 4);
  }
}
