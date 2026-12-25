// De qué color se ve un cerro según lo lejos que está, para las filas pintadas de horizon.js. Sin three.js (bruma.test.js).
//
// El aire pone su propia luz entre el cerro y el ojo: cada fila es más clara y más celeste que la de adelante. En aire seco (Cuyo, la Puna,
// la estepa) hace falta más distancia, pero también pasa: sin eso la última fila era un cartón marrón (Cuesta de Miranda, 24/12).
// Colores sRGB de 0 a 1.
const suave = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
export const CELESTE = [0.64, 0.75, 0.86];
// El azulado de la ladera en sombra, por distancia, en aire húmedo (lo de siempre).
const FILAS = [[8000, [0.43, 0.46, 0.42]], [25000, [0.4, 0.46, 0.5]], [90000, [0.4, 0.48, 0.6]]];
const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const humedo = (d) => {
  if (d <= FILAS[0][0]) return FILAS[0][1];
  for (let k = 1; k < 3; k++) if (d < FILAS[k][0]) return mezcla(FILAS[k - 1][1], FILAS[k][1], (d - FILAS[k - 1][0]) / (FILAS[k][0] - FILAS[k - 1][0]));
  return FILAS[2][1];
};
/** Cuánto tapa el aire a d metros, de 0 a 1. aire: el del bioma, de 0,4 (seco) a 1. */
export function velo(d, aire) {
  const s = Math.min(1, Math.max(0, (1 - aire) / 0.6));
  return (0.38 + 0.46 * (1 - Math.exp(-d / 22000))) * (1 - s) + (0.1 + 0.76 * (1 - Math.exp(-d / 20000))) * s;
}
// Lo mismo para la malla lejana de horizon.js, que llega a 7 km: con otra cuenta, en aire seco tapaba la mitad que la fila pintada de atrás
// y el valle de Copina se veía amarillo y liso contra sierras celestes.
export const VELO_GLSL = `float veloAire(float d,float aire){ float s=clamp((1.-aire)/.6,0.,1.);
  return (.38+.46*(1.-exp(-d/22000.)))*(1.-s)+(.1+.76*(1.-exp(-d/20000.)))*s; }`;
/** Color de una ladera a d metros. tierra: la del bioma. */
export function colorDeCerro(d, aire, tierra) {
  const s = Math.min(1, Math.max(0, (1 - aire) / 0.6)),
    // Cerca, del color de su tierra al sol; lejos se le va: los marrones son lo primero que se pierde.
    propia = mezcla(tierra, [0.55, 0.6, 0.68], 0.8 * suave(5000, 32000, d));
  return mezcla(mezcla(humedo(d), propia, s), CELESTE, velo(d, aire));
}
/**
 * La distancia con la que se colorea cada rumbo del perfil: la de su cresta, promediada con las de al lado (`radio` columnas de medio grado).
 * Donde la cresta pasa de un cerro a 10 km a otro a 40, el color saltaba de una columna a la otra y se veía un corte vertical en la sierra.
 */
export function distanciaPareja(dist, radio = 16) {
  const n = dist.length,
    out = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    let suma = 0, pesos = 0;
    for (let k = -radio; k <= radio; k++) {
      const d = dist[(c + k + n) % n],
        w = radio + 1 - Math.abs(k);
      if (d > 0) (suma += w * Math.log(d)), (pesos += w);
    }
    out[c] = pesos ? Math.exp(suma / pesos) : 1;
  }
  return out;
}
