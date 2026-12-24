// Temperatura y desgaste de las gomas del auto propio (rigid.js), una por rueda. No hay nada que administrar: con las
// comunes casi no se nota; las slick frías agarran menos hasta que calientan y cualquiera, recalentada de tanto
// derrapar, resbala de a poco y se recupera sola andando normal.
import { clamp } from "./physics.js";

const AIRE = 22;
/**
 * Por goma, en el orden de PARTS.gomas (tune.js). [desde, hasta]: °C en los que agarra todo; frio y caliente: lo que
 * pierde a temperatura ambiente y 70 °C arriba de `hasta`; arranca: a cuánto está al aparecer; calor: cuánto se
 * calienta al resbalar; vida: cuánto se gasta; gastada: lo que pierde lisa del todo.
 */
export const GOMAS = [
  { desde: 30, hasta: 120, frio: 0.03, caliente: 0.1, arranca: 45, calor: 1, vida: 1, gastada: 0.06 },
  { desde: 38, hasta: 122, frio: 0.04, caliente: 0.12, arranca: 40, calor: 1, vida: 1.6, gastada: 0.07 },
  { desde: 50, hasta: 118, frio: 0.07, caliente: 0.15, arranca: 34, calor: 1.4, vida: 3, gastada: 0.1 },
  { desde: 60, hasta: 115, frio: 0.12, caliente: 0.18, arranca: 34, calor: 1.7, vida: 5, gastada: 0.14 },
  { desde: 28, hasta: 110, frio: 0.03, caliente: 0.12, arranca: 45, calor: 1, vida: 1.6, gastada: 0.1 },
];
const suave = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));

/** Cuánto del agarre de siempre le queda a la goma `G` a `t` °C con `uso` de 0 (nueva) a 1 (lisa). En temperatura, 1 justo. */
export function agarre(G, t, uso = 0) {
  const T = t < G.desde ? 1 - G.frio * suave((G.desde - t) / (G.desde - AIRE)) : t > G.hasta ? 1 - G.caliente * suave((t - G.hasta) / 70) : 1;
  // Hasta un cuarto de uso no pierde nada.
  return uso > 0.25 ? T * (1 - G.gastada * suave((uso - 0.25) / 0.75)) : T;
}

/** Juego nuevo (o el que ya tiene, si es del mismo tipo): { tipo, t, uso, k }, con k el agarre de cada rueda. */
export function gomas(p, tipo = 0) {
  if (p.goma?.tipo === tipo) return p.goma;
  const G = GOMAS[tipo] || GOMAS[0];
  return (p.goma = { tipo, t: [0, 0, 0, 0].fill(G.arranca), uso: [0, 0, 0, 0], k: [0, 0, 0, 0].fill(agarre(G, G.arranca)) });
}
/** Para el taller: gomas nuevas, del mismo tipo que tenía. */
export function gomasNuevas(p) {
  if (p.goma) p.goma.uso.fill(0), p.goma.tipo = -1;
}

/**
 * Un paso de la rueda `i`. roce: metros por segundo que resbala por cuánto empuja, sobre su carga de reposo (la
 * potencia que se va en calor); carga: sobre la de reposo; v: velocidad del auto; suelto: tierra, ripio o pasto.
 * El desgaste corre sólo con p.desgaste = true.
 */
export function calentar(p, i, roce, carga, v, dt, wet = 0, suelto = false) {
  const g = p.goma,
    G = GOMAS[g.tipo] || GOMAS[0],
    // Trabada o patinando a fondo la banda se derrite y ya no toma más calor.
    q = Math.min(roce, 9) * (suelto ? 0.35 : 1);
  // Pasada de temperatura larga el calor mucho más rápido: se queda en ~60 °C de más y vuelve en unos segundos.
  const pasada = Math.max(0, g.t[i] - G.hasta);
  g.t[i] += dt * (G.calor * q + 0.034 * Math.min(carga, 2) * v - (g.t[i] - AIRE) * (0.012 + 0.0009 * v + 0.05 * wet) - 0.002 * pasada * pasada);
  if (p.desgaste && q > 0.15) g.uso[i] = Math.min(1, g.uso[i] + dt * 1e-4 * G.vida * q * (g.t[i] > G.hasta ? 1.6 : 1));
  g.k[i] = agarre(G, g.t[i], g.uso[i]);
}

/** Resumen para mostrar o sonar: fria y caliente (0 a 1, la peor rueda) y uso (0 a 1). */
export function estadoGomas(p) {
  const g = p.goma;
  if (!g) return { fria: 0, caliente: 0, uso: 0 };
  const G = GOMAS[g.tipo] || GOMAS[0];
  return {
    fria: clamp((G.desde - Math.min(...g.t)) / (G.desde - AIRE), 0, 1),
    caliente: clamp((Math.max(...g.t) - G.hasta) / 70, 0, 1),
    uso: Math.max(...g.uso),
  };
}
