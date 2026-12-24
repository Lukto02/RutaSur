// Dónde está el sol de verdad según la hora de Argentina (UTC−3), el mes y el lugar. Antes salía a las 6 y se ponía a las 18 todo el año y en todo
// el país: en diciembre a las 19 ya era de noche. mes: 0 a 12 (mesDelJuego de cultivos.js). Sin three.
const G = Math.PI / 180;
const declinacion = (mes) => -23.44 * G * Math.cos((2 * Math.PI * (mes * 30.44 + 10)) / 365.25);
// Ecuación del tiempo, en horas: hasta un cuarto de hora de más o de menos.
const ecuacion = (mes) => {
  const b = (2 * Math.PI * (mes * 30.44 - 81)) / 365;
  return (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
};
const mediodia = ({ mes, lon }) => 9 - lon / 15 - ecuacion(mes); // hora de reloj con el sol en lo más alto

/** Dirección hacia el sol: [este, arriba, sur], unitaria. Muy alto se lo baja un poco: con el sol a 79° del mediodía de verano nada tiene sombra. */
export function haciaElSol(hora, lugar) {
  const d = declinacion(lugar.mes), l = lugar.lat * G, H = (hora - mediodia(lugar)) * 15 * G;
  const este = -Math.cos(d) * Math.sin(H), norte = Math.cos(l) * Math.sin(d) - Math.sin(l) * Math.cos(d) * Math.cos(H), alto = Math.asin(Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(H)) / G;
  const e = (alto > 45 ? 45 + (alto - 45) * 0.45 : alto) * G, k = Math.cos(e) / (Math.hypot(este, norte) || 1);
  return [este * k, Math.sin(e), -norte * k];
}
/** { sale, pone } en horas de reloj. */
export function jornada(lugar) {
  const c = -Math.tan(lugar.lat * G) * Math.tan(declinacion(lugar.mes)), h = Math.acos(Math.max(-1, Math.min(1, c))) / G / 15, m = mediodia(lugar);
  return { sale: m - h, pone: m + h };
}
/** Las paradas de la tecla N: mañana, mediodía, tarde, atardecer y noche de ese día y lugar. */
export function paradas(lugar) {
  const { sale, pone } = jornada(lugar), m = (sale + pone) / 2;
  return [Math.max(8.5, sale + 1.6), m, m + (pone - m) * 0.45, pone - 0.3, Math.min(23.9, Math.max(21, pone + 1.4))];
}
