// El reloj del tablero: el arco de las vueltas con la escala del motor que se maneja, la velocidad en el medio y la marcha abajo.
// El dibujo se arma una vez por auto; en cada cuadro del tablero sólo cambian --power (main.js, showHud) y los textos.
export const DESDE = 600; // las vueltas del principio del arco (main.js usa la misma cuenta para la aguja)
export const ROJO = 0.84; // desde dónde va en rojo
const ABRE = 125, // grados a cada lado de arriba
  R = 100,
  C = 112;
const punto = (k, r) => {
  const a = ((-ABRE + 2 * ABRE * k) * Math.PI) / 180;
  return [+(C + r * Math.sin(a)).toFixed(2), +(C - r * Math.cos(a)).toFixed(2)];
};
/** El arco entre dos fracciones, para un <path>. */
export function arco(a, b, r = R) {
  const [x0, y0] = punto(a, r),
    [x1, y1] = punto(b, r);
  return `M${x0} ${y0}A${r} ${r} 0 ${(b - a) * 2 * ABRE > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}
/** Las marcas de un motor que corta a `corte` vueltas: [{ k: 0 a 1, n: miles, o 0 si es de las chicas }]. */
export function marcas(corte) {
  const l = [];
  for (let v = 1000; v <= corte + 1; v += 500) l.push({ k: (v - DESDE) / (corte - DESDE), n: v % 1000 ? 0 : v / 1000 });
  return l;
}
let puesto = 0;
/** Arma la escala en `svg` si cambió el motor. */
export function escala(svg, corte) {
  corte = Math.round(corte / 100) * 100;
  if (corte === puesto) return false;
  puesto = corte;
  const raya = ({ k, n }) => {
      const [x0, y0] = punto(k, R - 8),
        [x1, y1] = punto(k, R - (n ? 17 : 13));
      return `<path class="raya${n ? "" : " chica"}${k > ROJO ? " roja" : ""}" d="M${x0} ${y0}L${x1} ${y1}"/>`;
    },
    numero = ({ k, n }) => {
      if (!n) return "";
      const [x, y] = punto(k, R - 28);
      return `<text class="${k > ROJO ? "roja" : ""}" x="${x}" y="${y}">${n}</text>`;
    },
    l = marcas(corte);
  svg.innerHTML =
    `<path class="riel-v" d="${arco(0, 1)}"/><path class="zona" d="${arco(ROJO, 1)}"/><path class="va" pathLength="100" d="${arco(0, 1)}"/>` + l.map(raya).join("") + l.map(numero).join("");
  return true;
}
