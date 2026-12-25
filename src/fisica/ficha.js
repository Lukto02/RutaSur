// La ficha de un auto medida manejándolo con la física del juego (rigid.js), sin dibujar nada: la muestran el garaje y el taller (menu.js), y
// survey/garaje.mjs las saca en una lista. Antes el garaje hacía su propia cuenta, sin embrague ni cambios: al Argo le daba 9,0 s de 0 a 100 y
// manejando hacía 10,2.
import { step, vehicle } from "./physics.js";
import { drive, place } from "./rigid.js";
import { SURFACES } from "./surface.js";

const plano = () => 0, rapidez = (p) => Math.hypot(p.vx, p.vz);
const pisos = (s) => ({ s: new Array(4).fill(s), wet: 0 });
const ASFALTO = pisos(SURFACES.asfalto), TIERRA = pisos(SURFACES.tierra);
/** Un auto en un llano, ya andando a `v` m/s en la marcha que va con esa velocidad a unas 3500 vueltas (o la última). */
export function andando(C, v = 0) {
  const p = vehicle(0, 0, 0, false, C), rpm = (g) => (v / C.r) * C.gears[g] * C.final * (30 / Math.PI), g = C.gears.findIndex((_, i) => rpm(i) < 3500);
  p.vz = -v;
  if (v) p.gear = g < 0 ? C.gears.length : g + 1;
  place(p, plano);
  return p;
}
/** Dos minutos a fondo desde parado: segundos de 0 a 100 (null si no llega) y velocidad final en km/h. A 40 pasos por segundo da lo mismo que a 120
 * (0,03 s) y se arma en unos 10 ms. Después de los 100 sigue con la cuenta liviana de physics.js, que en recta da la misma final. */
export function aFondo(C) {
  const p = andando(C), W = { KeyW: true };
  let t = 0, t100 = null;
  while (t < 120) {
    const h = t100 === null && t < 60 ? 1 / 40 : 1 / 30, antes = rapidez(p);
    if (t100 === null && t < 60) drive(p, W, h, ASFALTO, plano);
    else step(p, W, h, true, 0);
    t += h;
    const v = rapidez(p);
    if (t100 === null && v >= 100 / 3.6) t100 = t - (h * (v - 100 / 3.6)) / (v - antes);
  }
  return { t100, final: rapidez(p) * 3.6 };
}
/** De 100 a 0 pisando a fondo: metros, si traba y cuánto gira. */
export function frenada(C, asfalto = true) {
  const p = andando(C, 100 / 3.6), S = { KeyS: true };
  let metros = 0, traba = false;
  for (let i = 0; i < 20 * 120 && rapidez(p) > 0.1 && p.vz < 0; i++) {
    const { x, z } = p;
    drive(p, S, 1 / 120, asfalto ? ASFALTO : TIERRA, plano);
    metros += Math.hypot(p.x - x, p.z - z);
    traba ||= p.locked;
  }
  return { metros, traba, gira: Math.abs(p.h) };
}
/** Lo que muestra el garaje. Lo que hay que manejar se hace la primera vez que se pide: los dieciséis botones sólo quieren la potencia. */
export function figures(C) {
  const power = Math.max(...C.torque.map(([n, q]) => (q * n) / 7023.5));
  let corrida, freno;
  return {
    // sae: la potencia publicada era bruta (el motor pelado, sin ventilador ni escape); la que rinde puesto en el auto es menos.
    // publicada: lo mismo, cuando la ficha rebaja el par para dar los tiempos medidos.
    power: Math.round(power * (C.sae || C.publicada || 1)), sae: !!C.sae, mass: Math.round(C.m),
    get t100() { return (corrida ||= aFondo(C)).t100; },
    get top() { return Math.round((corrida ||= aFondo(C)).final); },
    // Metros de 100 a 0 y aceleración lateral, en asfalto seco.
    get stop() { return (freno ??= frenada(C).metros); },
    grip: C.mu * 0.88,
  };
}
