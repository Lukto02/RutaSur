// Dónde están las estrellas y la luna (sin three; lo dibuja noche.js). Ejes del juego: x este, y arriba, z sur. Fórmulas de baja precisión del
// Astronomical Almanac: la luna, a menos de medio grado.
const G = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;
/** Días desde J2000 para el mes del juego (0 a 12) y la hora de Argentina, en el año de `hoy`. */
export function dias(mes, hora, hoy = new Date()) {
  const m = Math.floor(mes), dia = (mes - m) * 31;
  return (Date.UTC(hoy.getFullYear(), m, 1) - Date.UTC(2000, 0, 1, 12)) / 864e5 + Math.floor(dia + 1e-6) + (hora + 3) / 24;
}
/** De ecuatorial (x al equinoccio, z al polo norte) al lugar: nueve números por filas. */
export function giro(d, lat, lon) {
  const L = mod(280.46062 + 360.98564737 * d + lon, 360) * G, l = lat * G, c = Math.cos(L), s = Math.sin(L), C = Math.cos(l), S = Math.sin(l);
  return [-s, c, 0, C * c, C * s, S, S * c, S * s, -C];
}
export const girar = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const deEcliptica = (l, b) => {
  const e = 23.439 * G, x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
  return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)];
};
export function solEcuatorial(d) {
  const g = (357.528 + 0.9856003 * d) * G;
  return deEcliptica((280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * G, 0);
}
export function lunaEcuatorial(d) {
  const T = d / 36525, s = (a, b) => Math.sin((a + b * T) * G);
  const l = 218.32 + 481267.881 * T + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03);
  const b = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21);
  return deEcliptica(l * G, b * G);
}
/** Parte iluminada de la luna, de 0 (nueva) a 1 (llena). */
export function fase(d) {
  const a = solEcuatorial(d), b = lunaEcuatorial(d);
  return (1 - (a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / 2;
}
