// Rebufo del auto propio (rigid.js): el hueco de aire que deja el de adelante.
import { clamp } from "./physics.js";

// [cuánta resistencia saca pegado atrás, hasta cuántos metros llega, medio largo si el auto no lo trae]
const ESTELA = { moto: [0.15, 14, 1], suv: [0.5, 42, 2.3], pickup: [0.52, 44, 2.6], van: [0.58, 48, 2.6], bus: [0.7, 65, 6], truck: [0.7, 65, 4.4], semi: [0.72, 75, 8.7], acoplado: [0.72, 75, 10] },
  AUTO = [0.45, 40, 2.2];

/**
 * Parte de la resistencia del aire que se ahorra (0 a 0,72) en este instante. autos: lista de { x, z, h, v, kind }
 * (kind y half opcionales); p puede estar en la lista. Hace falta ir rápido, en el mismo sentido y en la misma línea.
 */
export function rebufo(p, autos) {
  const v2 = p.vx * p.vx + p.vz * p.vz;
  if (!autos || v2 < 196) return 0;
  const largo = (p.spec?.len ?? 4.45) / 2;
  let best = 0;
  for (const o of autos) {
    if (o === p || !(o.v > 14)) continue;
    const dx = o.x - p.x,
      dz = o.z - p.z;
    if (dx * dx + dz * dz > 8100) continue;
    const s = Math.sin(o.h),
      c = -Math.cos(o.h);
    if (p.vx * s + p.vz * c < 0.9 * Math.sqrt(v2)) continue;
    const [k, lejos, medio] = ESTELA[o.kind] || AUTO,
      gap = dx * s + dz * c - (o.half ?? medio) - largo;
    if (gap < -1 || gap > lejos) continue;
    // De costado: todo hasta 0,7 m, nada a 2 m (corrido un carril ya no hay reparo).
    const lado = clamp((2 - Math.abs(dx * c - dz * s)) / 1.3, 0, 1);
    best = Math.max(best, k * lado * clamp((lejos - gap) / (lejos - 6), 0, 1) * clamp((o.v - 14) / 8, 0, 1));
  }
  return best;
}
