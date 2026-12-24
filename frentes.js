// Distribución de los frentes de casa del atlas de paredes (suburb.js, franjas 0 a 5), en píxeles de
// la franja (1024 de ancho = un módulo de hasta 11 m; 256 de alto = un piso, y crece hacia abajo).
// La misma tabla dibuja la textura y pone el relieve (frontage.js), así el dintel, el umbral y
// las rejas caen sobre lo pintado. Antes los seis frentes tenían la misma distribución (portón o
// ventana a la izquierda, puerta al medio, dos ventanas a la derecha) y una cuadra entera se veía
// repetida.
//
// gate: portón de cochera [x0, x1]; open: cochera abierta (hueco oscuro) [x0, x1];
// door: puerta [x]; win: ventanas [x, y, ancho, alto, persiana] con persiana 0 abierta,
// 1 de enrollar a media altura, 2 postigos de madera; bars: rejas en las ventanas.
export const FRONTS = [
  // Portón a la izquierda, puerta y dos ventanas (la de siempre).
  { gate: [12, 307], door: 401, win: [[575, 62, 167, 110, 0], [807, 62, 134, 110, 1]], bars: false },
  // Ventana, puerta y dos ventanas, con rejas.
  { door: 401, win: [[78, 58, 169, 121, 0], [575, 62, 167, 110, 1], [807, 62, 134, 110, 0]], bars: true },
  // Casa chorizo: dos puertas-ventana altas con postigos, puerta a la derecha.
  { door: 742, win: [[96, 40, 150, 190, 2], [380, 40, 150, 190, 2], [880, 70, 96, 90, 0]], bars: true },
  // Puerta a la izquierda, ventanal y portón de chapa a la derecha.
  { door: 70, gate: [640, 1000], win: [[230, 62, 300, 118, 1]], bars: false },
  // Cochera abierta, puerta y ventana grande con rejas.
  { open: [16, 410], door: 520, win: [[690, 58, 260, 124, 0]], bars: true },
  // Portón, ventana con persiana baja, puerta y ventanita.
  { gate: [12, 307], door: 690, win: [[400, 62, 200, 110, 1], [840, 70, 110, 90, 0]], bars: false },
  // Adobe de la Puna y los valles: mucha pared, la puerta y dos ventanas chicas. Sólo en las franjas regionales.
  { door: 470, win: [[150, 92, 92, 88, 2], [770, 92, 92, 88, 2]], bars: true },
];

/** Dónde van el medidor (a la izquierda de la puerta, o a la derecha si no entra) y el timbre. */
export function frontParts(F) {
  const D = F.door;
  return {
    meter: D >= 75 ? D - 62 : D + 100,
    bell: D + 111 <= 1000 ? D + 111 : D - 24,
  };
}
