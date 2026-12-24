// El centro porteño nivelado. District.js y el tránsito relevado de la 9 de Julio están hechos sobre un plano a 22 m: a
// menos de 3 teselas del Obelisco el suelo es ése; de 3 a 5 (unos 4 km) pasa de a poco al terreno de verdad. Con el corte
// por tesela entera quedaba un escalón de ~20 m alrededor, en las calles y en el Río de la Plata.
export const NIVEL = 22,
  LLANO = 3,
  AFUERA = 5;
// El Obelisco en teselas z14 (project(-34.603709, -58.381627)).
export const U = ((-58.381627 + 180) * 16384) / 360,
  V = ((1 - Math.asinh(Math.tan((-34.603709 * Math.PI) / 180)) / Math.PI) * 16384) / 2;
/** Cuánto manda el plano (1) o el terreno (0) en (u, v), posición en teselas z14: igual para todas las teselas. */
export function pesoCentro(u, v) {
  const t = Math.min(1, Math.max(0, (Math.hypot(u - U, v - V) - LLANO) / (AFUERA - LLANO)));
  return 1 - t * t * (3 - 2 * t);
}
/** Distancia al Obelisco en teselas z14. */
export const distCentro = (u, v) => Math.hypot(u - U, v - V);
/** null si la tesela (i, j) queda afuera de la mezcla; si no, su peso más chico y más grande. */
export function centroDe(i, j) {
  const cerca = Math.hypot(Math.max(i - U, 0, U - i - 1), Math.max(j - V, 0, V - j - 1));
  if (cerca >= AFUERA) return null;
  return { max: cerca <= LLANO ? 1 : pesoCentro(U + cerca, V), min: pesoCentro(U + Math.hypot(Math.max(U - i, i + 1 - U), Math.max(V - j, j + 1 - V)), V) };
}
export const mezclaCentro = (k, h) => (k >= 1 ? NIVEL : h + (NIVEL - h) * k);
