/**
 * La caja en manos del que maneja (el auto propio, rigid.js). `p.caja` dice cuál:
 * - undefined o "automatica": la de siempre (`marcha` en rigid.js). Nada de acá corre.
 * - "secuencial": se pide la marcha y el embrague lo hace la caja. No se cala nunca.
 * - "manual": con embrague. Hay que pisarlo para cambiar, soltarlo con el motor arriba para salir y volver a pisarlo para parar.
 *
 * `p.gear`: -1 marcha atrás, 0 punto muerto, 1..n. Sin navegador: lo prueba caja.test.js.
 */
import { SEDAN, clamp, torque } from "./physics.js";

const RPM = 30 / Math.PI;
const CALA = 480; // vueltas a las que el motor ya no se sostiene
const tope = new WeakMap(); // ficha → par máximo
const PISADO = 0.6; // de acá para arriba el pedal separa el disco

export const manual = (p) => p.caja === "secuencial" || p.caja === "manual";

const relacion = (C, g) => (g < 0 ? C.reverse : g ? C.gears[g - 1] : 0) * C.final;

/**
 * Pide la marcha `g`. Devuelve null si entró, o por qué no:
 * "andando" (atrás yendo para adelante, o al revés), "pasada" (el motor se pasaría de vueltas), "rasca" (sin pisar el embrague).
 */
export function poner(p, g) {
  const C = p.spec || SEDAN,
    u = Math.sin(p.h) * p.vx - Math.cos(p.h) * p.vz;
  g = clamp(Math.round(g), -1, C.gears.length);
  if (g === p.gear) return null;
  if ((g < 0 && u > 1.5) || (g > 0 && u < -1.5)) return "andando";
  // A las vueltas a las que quedaría el motor. Con el corte más un poco: un rebaje justo entra, uno a 9.000 no.
  const giro = (Math.abs(u) / C.r) * relacion(C, g) * RPM;
  if (g > 0 && giro > C.cut * 1.04) return "pasada";
  if (p.caja === "manual" && g !== 0 && (p.embrague || 0) < PISADO) {
    // Sin embrague entra sólo si el motor ya gira como la caja (el rebaje con la vuelta justa que hacen los camioneros).
    const igual = p.gear === 0 && Math.abs((p.rpm || 0) - giro) < 220;
    if (!igual) return "rasca";
  }
  p.shift = p.caja === "secuencial" ? (g > p.gear ? 0.22 : 0.15) : 0;
  p.gear = g;
  p.enMarcha = 0;
  return null;
}

/** Una más (d = 1) o una menos (d = -1). La secuencial saltea el punto muerto: de primera, parado, va derecho a marcha atrás. */
export function mover(p, d) {
  let g = p.gear + d;
  if (g === 0 && p.caja === "secuencial") g += d;
  return poner(p, g);
}

/** El pedal: baja en una décima; sube en algo más de medio segundo, que es lo que tarda el pie en encontrar el punto. Con un eje analógico, el pie es el del que juega. */
export function pedal(p, pide, dt) {
  const quiere = typeof pide === "number" ? clamp(pide, 0, 1) : pide ? 1 : 0,
    e = p.embrague || 0;
  // Saliendo en primera (o atrás) el que maneja lo suelta más despacio que entre marcha y marcha.
  const sube = typeof pide === "number" ? 8 : Math.abs(p.gear) === 1 && Math.hypot(p.vx, p.vz) < 4 ? 1.15 : 2.6;
  p.embrague = e + clamp(quiere - e, -sube * dt, 11 * dt);
}

/**
 * Motor y embrague de la caja manual. rueda: giro de las tractoras (rad/s, + adelante). El disco pasa como mucho su capacidad (Coulomb):
 * mientras patina, motor y ruedas giran cada uno por su lado; cuando se igualan queda trabado y empuja como en la automática.
 * Devuelve { par, junto }: lo que entra a la caja (N·m, + empuja para el lado de la marcha) y si el motor gira con las ruedas.
 */
export function motor(p, C, { rueda, dt, salud = 1, gas = false }) {
  if (!p.motor) {
    // Recién aparecido o recién elegida esta caja: andando sigue en la marcha que traía; parado, en punto muerto (en primera se calaba solo).
    const w = Math.sign(p.gear) * rueda * relacion(C, p.gear),
      anda = w * RPM > CALA * 1.5;
    if (!anda) p.gear = 0;
    p.embrague = 0;
    p.motor = { w: anda ? w : C.idle / RPM, junto: anda, calado: false, arranca: 0 };
  }
  const M = p.motor,
    ratio = relacion(C, p.gear),
    caja = Math.sign(p.gear) * rueda * ratio, // a cuánto gira el eje de entrada
    maximo = tope.get(C) || Math.max(...C.torque.map((t) => t[1])),
    // El disco empieza a morder a tres cuartos del recorrido y agarra del todo cerca del final.
    agarra = p.gear ? 2.1 * maximo * clamp((0.78 - (p.embrague || 0)) / 0.62, 0, 1) ** 1.7 : 0;
  if (!tope.has(C)) tope.set(C, maximo);
  let v = M.w * RPM;
  // Arrancar: con el embrague pisado (o en punto muerto) y el acelerador. O empujado: en una bajada, soltando el embrague.
  if (M.calado) {
    M.arranca = gas && (!p.gear || (p.embrague || 0) > PISADO) ? M.arranca + dt : 0;
    if (M.arranca > 0.7 || (M.junto && v > 750)) {
      M.calado = false;
      M.arranca = 0;
      if (v < C.idle) M.w = (C.idle * 1.25) / RPM;
      M.junto = false;
      v = M.w * RPM;
    }
  }
  // Suelto baja de vueltas más rápido que empujado por las ruedas.
  const roce = (10 + 0.0045 * Math.max(v, 0)) * (M.junto ? 1 : 1.7);
  let par;
  if (M.calado) par = -Math.sign(M.w || caja) * 28;
  else {
    const abierto = v > C.cut ? 0 : p.throttle;
    // El regulador del ralentí da para moverse despacio soltando el embrague de a poco, no para salir de golpe.
    par = abierto * torque(v, C) * salud - (1 - abierto) * roce + (v < C.idle + 60 ? clamp((C.idle + 60 - v) * 0.16, 0, 30) + (1 - abierto) * roce : 0);
  }
  if (!agarra) {
    M.junto = false;
    M.w += (par / C.ie) * dt;
    if (M.calado) M.w *= Math.exp(-6 * dt);
    if (M.w < 0) M.w = 0;
    return termina(p, M, C, 0);
  }
  if (M.junto && Math.abs(par) <= agarra) {
    M.w = caja;
    return termina(p, M, C, par);
  }
  // Lo que haría falta para igualarlos en este paso; si el disco no llega, patina con lo que da.
  const falta = ((M.w - caja) * C.ie) / dt + par,
    pasa = clamp(falta, -agarra, agarra);
  M.junto = pasa === falta;
  M.w = M.junto ? caja : M.w + ((par - pasa) / C.ie) * dt;
  return termina(p, M, C, pasa);
}
function termina(p, M, C, par) {
  const v = M.w * RPM;
  if (!M.calado && v < CALA) {
    M.calado = true;
    M.arranca = 0;
    (p.cajaDice ??= []).push("calado");
  }
  return { par, junto: M.junto, rpm: Math.max(0, v) };
}
