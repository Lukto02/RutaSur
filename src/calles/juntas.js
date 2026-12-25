// Lo que se cruza en el piso mirando desde el auto: las juntas de dilatación de los puentes y las zanjas de los servicios (gas, agua, cloaca) tapadas
// con asfalto nuevo. Sin nada del navegador (juntas.test.js); las dibuja pave (world.js) trozo por trozo.
//
// - Puente: el tablero termina en una junta en cada estribo y tiene otra cada 20 a 30 m (el largo de una viga): una goma negra entre dos perfiles
//   de acero, de cordón a cordón. Es la línea que se ve venir y el tac-tac al pasar.
// - Zanja: en una calle de asfalto de ciudad la conexión de cada casa cruza la calzada, o media calzada, de través, de 50 a 80 cm de ancho y con la
//   brea de los bordes; y la del caño va a lo largo, junto a un cordón, una cuadra entera.

const VIGA = 25; // m entre juntas

/** Dónde van las juntas de un puente r (m desde el arranque del tramo). abutA/abutB: las puntas con estribo (rasante.js). */
export function juntasDe(r, L = r.lengthM) {
  if (!r.bridge || L < 6) return [];
  const n = Math.max(1, Math.round(L / VIGA)),
    out = [];
  for (let k = 1; k < n; k++) out.push((L * k) / n);
  if (r.abutA) out.unshift(0.35);
  if (r.abutB) out.push(L - 0.35);
  return out;
}

const azar = (x, z, k) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Las zanjas del trozo de calle que va de t a end: [{ a, b, o0, o1 }] en m a lo largo (a..b) y a lo ancho (o0..o1, + a la derecha).
 * (x, z): el arranque del tramo; w: el ancho; vieja: 0 a 1, cuánto trabajaron en ese barrio.
 */
export function zanjas({ x, z, t, end, L, w, vieja }) {
  const out = [],
    borde = w / 2 - 0.62; // no pisa la cuneta de hormigón
  if (end - t < 4 || borde < 1.5) return out;
  // De través: una cada ~80 m donde más trabajaron, y casi la mitad llega sólo hasta el medio.
  if (azar(x + t, z, 1) < 0.075 * vieja) {
    const an = 0.45 + 0.35 * azar(x, z + t, 2),
      a = t + 0.5 + (end - t - 1 - an) * azar(x + t, z, 3),
      q = azar(x, z + t, 4);
    out.push({ a, b: a + an, o0: q < 0.25 ? 0 : -borde, o1: q > 0.75 ? 0 : borde });
  }
  // A lo largo: el tramo entero, siempre del mismo lado.
  if (L > 30 && azar(x, z, 5) < 0.16 * vieja) {
    const s = azar(x, z, 6) < 0.5 ? -1 : 1,
      o = s * (borde - 0.75),
      h = 0.28 + 0.1 * azar(x, z, 7),
      a = Math.max(t, 8),
      b = Math.min(end, L - 8);
    if (b - a > 0.5) out.push({ a, b, o0: o - h, o1: o + h, largo: true });
  }
  return out;
}
