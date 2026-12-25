// Por dónde sale el escape de cada auto como viene de fábrica, en los ejes del auto propio (metros, trompa a -z, la derecha +x, el piso en
// y = 0). x, y, z: la punta del caño; dir: hacia dónde tira; r: radio. trae: el caño ya está en el modelo (box: lo que ocupa, para sacarlo
// cuando se le pone otro en el taller); a los demás se lo arma bajos.js. ancho: el tramo de adentro, para que el caño de abajo llegue a la punta.
import { suma } from "./garaje.js";

export const ESCAPES = {
  gol: { x: 0.44, y: 0.235, z: 1.86, r: 0.022, dir: [0, -0.12, 1] },
  p208: { x: 0.35, y: 0.305, z: 1.99, r: 0.026, dir: [0, 0, 1], doble: 0.065, trae: true },
  r12: { x: -0.515, y: 0.34, z: 2.11, r: 0.02, dir: [-0.1, 0.05, 1], trae: true, caja: [-0.57, -0.36, 0.27, 0.38, 1.6, 2.13] },
  corolla: { x: 0.475, y: 0.28, z: 2.02, r: 0.021, dir: [0, -0.1, 1], trae: true, caja: [0.43, 0.525, 0.255, 0.34, 1.53, 2.03] },
  hilux: { x: 0.6, y: 0.47, z: 2.12, r: 0.027, dir: [0.45, -0.18, 1] },
  p504: { x: 0.515, y: 0.41, z: 2.37, r: 0.02, dir: [0.05, 0.05, 1], trae: true, caja: [0.2, 0.57, 0.3, 0.436, -1.2, 2.39] },
  furgon: { x: 0.5, y: 0.225, z: 1.99, r: 0.023, dir: [0.05, -0.14, 1] },
};
suma(ESCAPES, "escape");
const POR_DEFECTO = { x: 0.45, y: 0.27, z: 2.1, r: 0.022, dir: [0, 0, 1] };
const uno = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
/**
 * Lo que car.js deja en `car.userData.escape`: { bocas: [{ x, y, z, dir, r, lado }], tipo, trae }. bocas: cada punta de caño, en los ejes del
 * auto con la suspensión de fábrica (sumar `spec.ride`); dir, unitario; lado: 1 si tira para el costado. tipo: el de estetica.js (0, de fábrica).
 */
export function escapeDe(nombre, bocas = null, tipo = 0) {
  const e = ESCAPES[nombre] || POR_DEFECTO;
  if (bocas?.length) return { bocas: bocas.map((b) => ({ r: 0.035, ...b, dir: uno(b.dir || (b.lado ? [0.9, 0, 0.44] : [0, 0, 1])) })), tipo, trae: false };
  const una = (dx) => ({ x: e.x + dx, y: e.y, z: e.z, r: e.r, dir: uno(e.dir), lado: 0 });
  return { bocas: e.doble ? [una(-e.doble / 2), una(e.doble / 2)] : [una(0)], tipo: 0, trae: !!e.trae };
}
