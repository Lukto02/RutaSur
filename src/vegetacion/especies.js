// Los árboles: cómo es cada especie (color, porte, hoja, corteza) y en qué anda según el mes: brotando, en flor, amarilla o pelada.
// Sin three, para las pruebas. Los dibuja foliage.js; los nombres los usan regional.js (veredas), biomes.js (campo) y los hitos.

// Clases de hoja: cada una es una capa de la textura (hojas-textura.js).
export const HOJA = { ancha: 0, fina: 1, larga: 2, aguja: 3, menuda: 4 };

// color: lineal, en el espacio del color medido en la foto aérea × 2,1. size: por cuánto se agranda la copa. trunk: por cuánto el alto del
// tronco. fuste: el grosor. porte: cómo se reparte la copa (PORTES, foliage.js):
//   redonda, copon (plátano: abierto arriba), sombrilla (chata y ancha), columna (álamo criollo), cono (pinos), caida (sauce), manojos
//   (eucalipto: ramilletes separados en ramas altas), pisos (araucaria, coihue).
// caduca: pierde la hoja. otono: el color antes de caer. (El dibujo de la hoja ya tira a verde: con el amarillo de la foto, salía limón.) flor: [color, desde, hasta (meses; puede dar la vuelta al año), qué parte de los
// árboles florece a la vez, si florece sin hojas].
export const ESPECIES = {
  fresno: { color: [0.105, 0.17, 0.045], caduca: 1, otono: [0.46, 0.235, 0.025] },
  platano: { color: [0.14, 0.205, 0.055], size: 1.12, porte: "copon", fuste: 1.45, caduca: 1, otono: [0.36, 0.165, 0.045] },
  pelado: { color: [0.13, 0.185, 0.055], size: 1.1, porte: "copon", fuste: 1.2, caduca: 1.4, otono: [0.34, 0.15, 0.045] }, // brota tarde y se pela antes
  tipa: { color: [0.09, 0.145, 0.04], size: 1.25, porte: "sombrilla", hoja: "fina", fuste: 1.4, flor: [[1.25, 0.86, 0.05], 10.8, 12.7, 0.4] },
  jacaranda: { color: [0.085, 0.145, 0.07], porte: "sombrilla", hoja: "fina", caduca: 0.5, otono: [0.3, 0.26, 0.05], flor: [[0.84, 0.5, 1.6], 10.3, 12.4, 0.8, 1] },
  paraiso: { color: [0.105, 0.165, 0.045], size: 0.85, hoja: "fina", caduca: 1, otono: [0.45, 0.26, 0.035], flor: [[0.62, 0.5, 0.85], 9.6, 10.8, 0.6] },
  morera: { color: [0.125, 0.2, 0.04], size: 0.95, caduca: 1, otono: [0.48, 0.29, 0.03] },
  alamo: { color: [0.125, 0.18, 0.05], size: 1.15, porte: "columna", caduca: 1, otono: [0.62, 0.35, 0.02] },
  lapacho: { color: [0.075, 0.14, 0.04], size: 1.05, caduca: 0.6, otono: [0.2, 0.18, 0.04], flor: [[1.45, 1.0, 0.06], 8.4, 9.9, 0.75, 1] },
  lapachoRosa: { color: [0.075, 0.14, 0.04], size: 1.05, caduca: 0.6, otono: [0.2, 0.18, 0.04], flor: [[1.3, 0.4, 0.85], 7.6, 9.4, 0.85, 1] },
  naranjo: { color: [0.05, 0.1, 0.032], size: 0.6, hoja: "menuda" },
  borracho: { color: [0.08, 0.15, 0.045], size: 1.1, porte: "sombrilla", fuste: 1.7, caduca: 0.5, otono: [0.24, 0.22, 0.05], flor: [[1.15, 0.42, 0.72], 1.6, 5, 0.7] },
  sauce: { color: [0.15, 0.215, 0.055], size: 1.1, porte: "caida", hoja: "larga", caduca: 0.9, otono: [0.4, 0.36, 0.05] },
  // De campo y de monte, por bioma: el eucalipto de los montes de estancia pasa los 20 m; el caldén y el algarrobo son chatos y bajos.
  eucalipto: { color: [0.095, 0.135, 0.08], size: 1.35, trunk: 1.9, porte: "manojos", hoja: "larga", fuste: 1.25 },
  // Pino de plantación (taeda, elliotti) y de la costa: tronco recto y único hasta arriba.
  pino: { color: [0.066, 0.115, 0.052], size: 1.1, porte: "cono", hoja: "aguja", trunk: 2.4 },
  acacia: { color: [0.085, 0.135, 0.04], size: 0.9, hoja: "fina", flor: [[1.3, 0.95, 0.06], 7.6, 9.6, 0.7] }, // aromo
  calden: { color: [0.112, 0.145, 0.048], size: 1.1, porte: "sombrilla", hoja: "fina", trunk: 0.65, fuste: 1.7, caduca: 0.9, otono: [0.24, 0.22, 0.07] },
  algarrobo: { color: [0.11, 0.15, 0.055], size: 0.85, porte: "sombrilla", hoja: "fina", trunk: 0.6, fuste: 1.2, caduca: 0.6, otono: [0.22, 0.2, 0.07] },
  chanar: { color: [0.115, 0.145, 0.065], size: 0.6, hoja: "menuda", trunk: 0.7, caduca: 0.9, otono: [0.25, 0.21, 0.08], flor: [[1.2, 0.85, 0.08], 9, 10.6, 0.8] },
  tala: { color: [0.075, 0.12, 0.042], size: 0.65, porte: "sombrilla", hoja: "menuda", trunk: 0.6, caduca: 0.6, otono: [0.3, 0.27, 0.05] },
  quebracho: { color: [0.08, 0.12, 0.048], size: 1.05, hoja: "menuda", trunk: 1.1 },
  palo_santo: { color: [0.11, 0.16, 0.06], size: 0.8, hoja: "menuda" },
  mistol: { color: [0.08, 0.125, 0.042], size: 0.7, hoja: "menuda" },
  timbo: { color: [0.075, 0.145, 0.045], size: 1.5, porte: "sombrilla", hoja: "fina", fuste: 1.4, caduca: 0.9, otono: [0.26, 0.22, 0.05] },
  selva: { color: [0.055, 0.12, 0.035], size: 1.3, trunk: 1.4 },
  cebil: { color: [0.075, 0.13, 0.042], size: 1.2, porte: "sombrilla", hoja: "fina", caduca: 0.6, otono: [0.22, 0.19, 0.05] },
  laurel: { color: [0.048, 0.105, 0.034], size: 1.1, hoja: "menuda" },
  aliso: { color: [0.085, 0.14, 0.052], size: 0.9, porte: "columna", caduca: 0.8, otono: [0.28, 0.22, 0.06] },
  araucaria: { color: [0.058, 0.108, 0.042], size: 1.2, trunk: 2.2, porte: "pisos", hoja: "aguja" },
  coihue: { color: [0.062, 0.122, 0.043], size: 1.45, trunk: 1.4, porte: "pisos", hoja: "menuda", fuste: 1.2 },
  lenga: { color: [0.08, 0.14, 0.042], size: 1.1, hoja: "menuda", caduca: 1.2, otono: [0.62, 0.13, 0.03] },
  // Coihue joven: en el borde de la ruta 40 de los Siete Lagos es una pared cónica, en pisos y con ramas casi desde el suelo.
  renuevo: { color: [0.07, 0.13, 0.042], size: 0.95, porte: "cono", hoja: "menuda", trunk: 0.75 },
  nire: { color: [0.09, 0.135, 0.05], size: 0.7, hoja: "menuda", trunk: 0.6, caduca: 1.2, otono: [0.6, 0.22, 0.04] },
  cipres: { color: [0.066, 0.118, 0.054], size: 1, porte: "columna", hoja: "aguja", trunk: 0.8 },
  ceibo: { color: [0.1, 0.16, 0.052], size: 0.75, porte: "sombrilla", caduca: 0.9, otono: [0.35, 0.3, 0.05], flor: [[1.2, 0.09, 0.05], 10, 13.8, 0.55] },
  tamarisco: { color: [0.115, 0.15, 0.085], size: 0.7, hoja: "aguja", trunk: 0.5, flor: [[0.75, 0.42, 0.5], 9.5, 12, 0.4] },
  queñoa: { color: [0.08, 0.11, 0.052], size: 0.55, hoja: "menuda", trunk: 0.5 },
  molle: { color: [0.08, 0.13, 0.045], size: 0.75, porte: "sombrilla", hoja: "larga", trunk: 0.6 },
  coco: { color: [0.07, 0.115, 0.042], size: 0.8, hoja: "fina", trunk: 0.8 },
  // De vereda, por ciudad (regional.js). palm: fuste solo y penacho.
  pindo: { color: [0.1, 0.16, 0.05], palm: 1 },
  chivato: { color: [0.1, 0.17, 0.045], size: 1.1, porte: "sombrilla", hoja: "fina", trunk: 0.8, caduca: 0.4, otono: [0.25, 0.22, 0.05], flor: [[1.12, 0.17, 0.05], 10.7, 13.2, 0.7] },
  ficus: { color: [0.045, 0.095, 0.03], size: 0.9, hoja: "menuda", trunk: 0.8 },
  siempreverde: { color: [0.06, 0.112, 0.034], size: 0.75, hoja: "menuda", trunk: 0.8 },
  olmo: { color: [0.09, 0.155, 0.04], size: 0.95, hoja: "menuda", caduca: 1, otono: [0.44, 0.25, 0.03] },
  serbal: { color: [0.1, 0.155, 0.055], size: 0.6, hoja: "fina", trunk: 0.85, caduca: 1.1, otono: [0.6, 0.2, 0.03], flor: [[0.75, 0.2, 0.08], 12.6, 16.5, 0.6] }, // los frutos
  // Ciruelo de hoja púrpura (Prunus cerasifera), el árbol de vereda de los pueblos de la cordillera.
  ciruelo: { color: [0.21, 0.045, 0.07], size: 0.72, hoja: "menuda", trunk: 0.8, caduca: 1, otono: [0.3, 0.06, 0.05], flor: [[1.2, 0.8, 0.9], 8.3, 9.6, 0.9, 1] },
  espinillo_arbol: { color: [0.11, 0.15, 0.052], size: 0.6, porte: "sombrilla", hoja: "fina", trunk: 0.5, flor: [[1.25, 0.8, 0.06], 7.8, 9.5, 0.8] },
};
const TONO = { platano: 1, pelado: 1, eucalipto: 2, alamo: 3, lenga: 3, serbal: 3, coihue: 3, borracho: 4, lapacho: 5, lapachoRosa: 5, tipa: 5, algarrobo: 5, quebracho: 5, pino: 6, araucaria: 6, molle: 6 };
for (const [k, e] of Object.entries(ESPECIES)) {
  e.nombre = k;
  e.tono = TONO[k] || 0; // la corteza (CORTEZA, foliage.js)
  e.capa = HOJA[e.hoja || "ancha"];
  e.porte ||= "redonda";
}

const clamp = (x) => Math.max(0, Math.min(1, x)),
  suave = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  // ¿Está mes (1 a 13) entre a y b? b puede pasar de 13 (da la vuelta al año). De 0 a 1, entrando y saliendo de a poco.
  entre = (a, b, m) => Math.max(...[m, m + 12].map((x) => suave(a, a + 0.5, x) * (1 - suave(b - 0.5, b, x))));

/**
 * Cómo está un árbol en `mes` (1 a 12,99: 1 es el 1 de enero) a la latitud `lat`; azar (0 a 1) es el de ese árbol: unos se adelantan.
 * Devuelve { hoja: cuánta tiene (0 a 1), tono: el color de la hoja o null si es el de siempre, seca: 0 a 1 cuánto de ese tono, flor: color o null }.
 */
export function temporada(e, mes, lat = -34, azar = 0.5) {
  const m = mes + (azar - 0.5) * 0.7,
    // Al sur el otoño llega antes y la primavera después; en el norte casi no hay invierno.
    frio = suave(-24, -33, lat),
    corre = (Math.min(-30, lat) + 34) * 0.04,
    out = { hoja: 1, tono: null, seca: 0, flor: null };
  if (e.caduca) {
    const c = Math.min(1, e.caduca) * (0.35 + 0.65 * frio),
      cae = 5.4 + corre - (e.caduca > 1 ? 0.5 : 0),
      brota = 9.1 - corre + (e.caduca > 1 ? 0.4 : 0),
      pelado = suave(cae, cae + 1.2, m) * (1 - suave(brota, brota + 0.9, m));
    out.hoja = 1 - c * pelado;
    if (out.hoja < 0.25) out.hoja = 0;
    out.seca = c * suave(cae - 1.3, cae + 0.1, m) * (1 - suave(brota - 0.6, brota - 0.1, m));
    if (out.seca > 0.02) out.tono = e.otono;
    // Recién brotada es verde limón.
    const tierna = c * suave(brota, brota + 0.6, m) * (1 - suave(brota + 1, brota + 2.3, m));
    if (!out.tono && tierna > 0.05) (out.tono = [e.color[0] * 1.45, e.color[1] * 1.4, e.color[2]]), (out.seca = tierna);
  }
  if (e.flor) {
    const [color, a, b, parte, sinHoja] = e.flor;
    // Otro sorteo con el mismo azar: que los adelantados no sean siempre los que florecen.
    if ((azar * 7.31) % 1 < parte && entre(a, b, m) > 0.5) {
      out.flor = color;
      if (sinHoja) out.hoja = Math.max(out.hoja, 0.85); // la copa es de flores
    }
  }
  return out;
}

/** Cuántas hojas secas andan sueltas por el piso y el aire, de 0 a 1: empiezan con las copas amarillas y se terminan de ir a fin del invierno. */
export function hojarasca(mes, lat = -34) {
  const m = mes < 3 ? mes + 12 : mes;
  return m > 12 ? 0 : temporada(ESPECIES.platano, mes, lat).seca * (1 - suave(6.7, 8.2, mes));
}

/**
 * Portes: cómo se reparten las seis matas de hojas de una copa. Cada una es [cuánto se aparta del eje, altura, medio ancho, medio alto] en
 * partes del medio ancho y del medio alto de la copa (de -1, abajo, a 1, arriba). ancho y alto corrigen la copa entera; eje: hasta qué parte
 * de la copa sube el tronco; recto: un solo tronco hasta arriba, sin abrirse. Con las mismas matas se pinta la silueta de lejos.
 */
export const PORTES = {
  redonda: { ancho: 1, alto: 1, eje: 0.35, matas: [[0.46, -0.3, 0.52, 0.56], [0.44, -0.12, 0.54, 0.56], [0.48, -0.34, 0.5, 0.52], [0.42, 0.02, 0.5, 0.56], [0.3, 0.32, 0.5, 0.5], [0.1, 0.52, 0.46, 0.46]] },
  copon: { ancho: 1.06, alto: 1.05, eje: 0.45, matas: [[0.56, 0.12, 0.44, 0.6], [0.52, -0.3, 0.42, 0.5], [0.58, 0.2, 0.44, 0.58], [0.54, -0.18, 0.42, 0.52], [0.4, 0.42, 0.46, 0.5], [0.14, 0.2, 0.42, 0.5]] },
  sombrilla: { ancho: 1.14, alto: 0.84, eje: 0.45, matas: [[0.6, -0.16, 0.42, 0.44], [0.58, 0, 0.44, 0.46], [0.62, -0.1, 0.42, 0.42], [0.56, 0.06, 0.44, 0.46], [0.3, 0.34, 0.5, 0.46], [0.08, 0.3, 0.5, 0.5]] },
  columna: { ancho: 0.5, alto: 1.55, recto: 1, eje: 0.5, matas: [[0.12, -0.72, 0.74, 0.3], [0.16, -0.42, 0.86, 0.32], [0.14, -0.1, 0.84, 0.32], [0.14, 0.2, 0.74, 0.32], [0.1, 0.5, 0.58, 0.3], [0.04, 0.78, 0.36, 0.26]] },
  cono: { ancho: 1, alto: 1.3, recto: 1, eje: 0.9, matas: [[0.1, -0.66, 0.92, 0.3], [0.1, -0.36, 0.78, 0.28], [0.08, -0.06, 0.62, 0.28], [0.06, 0.24, 0.47, 0.26], [0.04, 0.53, 0.31, 0.24], [0, 0.8, 0.16, 0.22]] },
  caida: { ancho: 1.08, alto: 1, eje: 0.45, matas: [[0.56, -0.18, 0.4, 0.74], [0.52, -0.06, 0.4, 0.74], [0.6, -0.24, 0.36, 0.68], [0.5, 0, 0.42, 0.76], [0.26, 0.36, 0.5, 0.56], [0.08, 0.5, 0.46, 0.44]] },
  manojos: { ancho: 0.96, alto: 1.2, eje: 0.75, matas: [[0.46, -0.5, 0.42, 0.36], [0.5, -0.18, 0.46, 0.4], [0.42, 0.1, 0.48, 0.42], [0.46, 0.32, 0.44, 0.38], [0.2, 0.52, 0.48, 0.38], [0.08, 0.7, 0.4, 0.32]] },
  pisos: { ancho: 1.02, alto: 1.1, recto: 1, eje: 0.88, matas: [[0.16, -0.66, 0.72, 0.17], [0.2, -0.36, 0.84, 0.18], [0.16, -0.06, 0.8, 0.18], [0.16, 0.24, 0.66, 0.18], [0.1, 0.52, 0.48, 0.18], [0.04, 0.78, 0.28, 0.17]] },
};
/** Las casillas de la silueta de lejos: los portes, el árbol pelado y la palmera. */
export const LEJOS = [...Object.keys(PORTES), "pelado", "palma", "techo", "techoPalma"];
/** La casilla con la que se ve desde arriba la copa de cada silueta (el pelado es la misma maraña de ramitas de todos lados). */
export const techoDe = (silueta) => LEJOS.indexOf({ palma: "techoPalma", pelado: "pelado" }[LEJOS[silueta]] || "techo");
