// Plaza General San Martín de Escobar: lo medido, sin geometría. Lo usan la ficha (escobar.js: árboles, choques, luces) y el modelo
// (escobar-plaza.js). Todo sale de la foto cenital de dron de la nota de DIA 32 sobre la arboleda (marzo de 2025; 2000 × 1400 px, fuente
// en 1045, 718). Escala: 6,8 cm por píxel, sacada de la distancia entre la fuente y la pirámide de OSM; da lo mismo en los dos ejes.
// Ejes del lugar: -z hacia la avenida Tapia de Cruz (la iglesia), +z hacia Estrada, -x hacia Yrigoyen y +x hacia Asborno.
const M = 0.068;
/** Punto del piso en la foto → [x, z]. */
export const piso = (X, Y) => [(Y - 718) * M, (1045 - X) * M];
/** Lo mismo para algo de `h` metros de alto: desde 95 m, la copa sale corrida hacia afuera del centro de la foto. */
const copa = (X, Y, h) => {
  const k = 1 - h / 95;
  return piso(1000 + (X - 1000) * k, 700 + (Y - 700) * k);
};

// Las ocho palmeras (Phoenix canariensis) que rodean el centro: [x, z, alto del tronco].
export const PALMERAS = [[887, 403, 10.5], [1205, 403, 11.5], [683, 577, 11], [690, 840, 10], [880, 1045, 11], [1222, 1043, 11.5], [1403, 823, 10], [1383, 597, 10.5]].map(([X, Y, h]) => [...copa(X, Y, h + 1.5), h]);

// Arbolado: [x, z, radio, especie de foliage.js, tinte]. El tinte es el color de la copa en la foto.
const ROSA = [0.72, 0.27, 0.43], // palo borracho en flor (febrero a abril), como en la foto
  A_MEDIAS = [0.34, 0.24, 0.17], // con menos flor que hoja
  LIMA = [0.22, 0.29, 0.05],
  AMARILLO = [0.4, 0.34, 0.06],
  OSCURO = [0.065, 0.12, 0.035],
  VERDE = [0.1, 0.17, 0.045]; // los que no tienen un color propio en la foto
const T = (lista, especie, h, tinte = VERDE) => lista.map(([X, Y, r, q]) => [...copa(X, Y, h), r * M * (1 - h / 95) * 1.02, especie, q === undefined ? tinte : q || VERDE]);
const PLANTADOS = [
  // El túnel de olmos de la vereda de Estrada: una hilera junto al cordón y otra del lado del jardín.
  ...Array.from({ length: 10 }, (_, i) => [-37.5 + i * 8.3, 64.4, 5.2, "olmo", OSCURO]),
  ...Array.from({ length: 10 }, (_, i) => [-33.6 + i * 8, 57.2, 5.2, "olmo", OSCURO]),
  ...T([[195, 1175, 115], [130, 200, 90], [255, 130, 80], [225, 330, 70]], "olmo", 9),
  // Los palos borrachos del eje Estrada – Tapia de Cruz, a los dos lados del sendero.
  ...T([[855, 625, 100], [850, 815, 95, A_MEDIAS], [730, 620, 95, A_MEDIAS], [715, 805, 100], [590, 640, 85, null], [560, 815, 100], [450, 640, 90, A_MEDIAS], [440, 800, 85, null]], "borracho", 11, ROSA),
  ...T([[290, 640, 105, null], [300, 800, 100, null]], "borracho", 11),
  ...T([[1470, 640, 90], [1480, 800, 80], [1600, 630, 105, A_MEDIAS], [1600, 800, 105], [1715, 640, 90], [1700, 790, 85, A_MEDIAS]], "borracho", 11, ROSA),
  // Los pinos viejos de la diagonal de la iglesia y las coníferas altas que se ven a los lados de la torre.
  ...T([[1480, 1200, 95], [1595, 1270, 105], [1880, 1000, 100], [1900, 1140, 85], [1850, 460, 105]], "pino", 20, [0.07, 0.115, 0.045]),
  ...T([[1760, 560, 62], [1775, 905, 62]], "cipres", 19, [0.06, 0.1, 0.04]),
  ...T([[1545, 245, 100], [740, 1230, 95], [690, 1320, 65]], "pino", 17, [0.085, 0.13, 0.05]),
  ...T([[500, 1240, 70], [600, 1250, 62], [1590, 370, 60]], "araucaria", 15),
  ...T([[465, 380, 70, [0.17, 0.24, 0.19]]], "renuevo", 9), // el cedro azulado
  // Cuadrante de Estrada e Yrigoyen: liquidámbares, roble del pantano, alcanfor.
  ...T([[750, 140, 85], [835, 245, 85], [700, 335, 80], [885, 165, 65]], "morera", 9, LIMA),
  ...T([[320, 325, 70]], "acacia", 8, AMARILLO),
  ...T([[585, 180, 80]], "laurel", 13, [0.15, 0.22, 0.13]),
  ...T([[935, 290, 90], [455, 150, 52]], "ficus", 9, OSCURO),
  ...T([[320, 455, 98], [480, 560, 75], [560, 480, 70]], "tipa", 11),
  // Los árboles de Judea de los dos lados del sendero de Yrigoyen y los amarillos de la vereda.
  ...T([[1030, 235, 42], [1110, 225, 48]], "ficus", 6, OSCURO),
  ...T([[925, 82, 48], [1000, 88, 44], [1100, 90, 48], [1178, 90, 44], [505, 90, 36], [1690, 85, 40], [1750, 92, 42]], "acacia", 6, AMARILLO),
  ...T([[345, 28, 42], [530, 28, 45], [940, 18, 48], [1145, 24, 58], [1455, 24, 40], [1560, 22, 48]], "fresno", 7),
  // Cuadrante de la pirámide: el jacarandá grande de la esquina, magnolia, lapachos y donados del Bicentenario.
  ...T([[1390, 145, 80]], "morera", 9, LIMA),
  ...T([[1600, 130, 118]], "jacaranda", 13, [0.08, 0.15, 0.04]),
  ...T([[1690, 350, 112]], "tipa", 13, [0.17, 0.24, 0.13]),
  ...T([[1265, 215, 46], [1225, 295, 56], [1320, 340, 58], [1345, 520, 58]], "ficus", 8, OSCURO),
  ...T([[1390, 375, 40], [1490, 520, 45], [1430, 480, 40]], "lapacho", 6),
  ...T([[1965, 180, 70]], "tipa", 10),
  // Hacia Asborno.
  ...T([[785, 1140, 98]], "tipa", 10, [0.1, 0.19, 0.04]),
  ...T([[590, 1060, 78], [810, 930, 85], [1295, 890, 82], [1285, 965, 70], [1410, 1040, 92], [470, 1090, 50], [380, 1170, 56]], "ficus", 9, OSCURO),
  ...T([[680, 990, 66]], "lapacho", 8),
  ...T([[1005, 1080, 46], [1230, 1250, 80], [890, 1280, 26]], "ceibo", 6, [0.13, 0.15, 0.05]),
  ...T([[1550, 980, 32], [1640, 960, 42], [1630, 1022, 36], [1562, 1052, 32]], "lapacho", 5),
  ...T([[1512, 878, 68]], "morera", 8, LIMA),
  ...T([[1870, 640, 68], [1862, 800, 78]], "morera", 9),
  // Los crespones que escoltan el busto de Eugenia Tapia de Cruz.
  ...T([[1895, 1240, 55], [1665, 1345, 50]], "ceibo", 6, [0.45, 0.14, 0.22]),
  // La vereda de Tapia de Cruz: copas chicas y claras junto al cordón.
  ...[-31, -22.5, -13, -4.5, 6, 14.5, 23].map((x) => [x, -62.6, 3.1, "morera", LIMA]),
];

// Senderos: [desde, hasta, ancho, solado]. Los solados, en hitos-kit.js.
export const SENDEROS = [
  { a: piso(1047, 470), b: piso(1047, 86), w: 2.6, s: "gris" }, // a Yrigoyen
  { a: piso(1048, 960), b: piso(1048, 1384), w: 2.6, s: "gris" }, // a Asborno
  { a: piso(1300, 724), b: piso(1938, 724), w: 2.3, s: "dameroZ" }, // a Tapia de Cruz
  { a: piso(925, 724), b: piso(60, 724), w: 2.3, s: "dameroZ" }, // a Estrada
  { a: piso(945, 610), b: piso(325, 132), w: 2.9, s: "dameroA" },
  { a: piso(1250, 565), b: piso(1735, 185), w: 2.9, s: "dameroB" },
  { a: piso(1235, 860), b: piso(1815, 1318), w: 2.9, s: "dameroA" },
  { a: piso(915, 815), b: piso(200, 1335), w: 2.9, s: "dameroB" },
];
/** Un punto corrido al borde del sendero o del centro si cae encima (`aire` m de luz). */
export function alCostado([x, z, ...resto], aire) {
  for (const { a, b, w } of SENDEROS) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
      t = (x - a[0]) * u[0] + (z - a[1]) * u[1],
      o = (z - a[1]) * u[0] - (x - a[0]) * u[1],
      lim = w / 2 + aire;
    if (t > -1 && t < L + 1 && Math.abs(o) < lim) {
      const q = (o < 0 ? -lim : lim) - o;
      (x -= u[1] * q), (z += u[0] * q);
    }
  }
  const r = Math.hypot(x, z),
    R = (z < 1 ? 18.6 : 11.3) + aire;
  return r < R ? [(x * R) / r, (z * R) / r, ...resto] : [x, z, ...resto];
}
// Faroles de la plaza (los puntos blancos de la foto).
export const FAROLES = [[1287, 135], [1080, 290], [352, 213], [607, 412], [755, 972], [1018, 1140], [1447, 1000], [1733, 1213], [1300, 1325], [1205, 972], [983, 905], [1400, 440], [470, 340], [1530, 335], [600, 1075], [330, 1240], [1190, 455], [1320, 640], [900, 560], [1840, 745], [1560, 742], [500, 690], [250, 745], [1890, 330], [1885, 930]].map(([X, Y]) => alCostado(piso(X, Y), 0.45));

// Bancos de hormigón (44 según las notas de la obra): [x, z, giro]. Repartidos a los dos lados de cada sendero.
export const BANCOS = [];
SENDEROS.forEach(({ a, b, w }, k) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
    n = k < 4 ? 2 : 3;
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      if (k === 1 && s < 0) continue; // ahí van los bustos
      const t = 7 + ((i + (s > 0 ? 0.62 : 0.3)) * (L - 11)) / n,
        o = s * (w / 2 + 0.55);
      BANCOS.push([a[0] + u[0] * t - u[1] * o, a[1] + u[1] * t + u[0] * o, (Math.atan2(u[1], u[0]) * 180) / Math.PI]);
    }
});
for (const x of [-22, 6, 27]) BANCOS.push([x, 58.6, 0]);
for (const x of [-27, -9, 19]) BANCOS.push([x, -59.9, 0]);
export const ARBOLES = PLANTADOS.map((t) => alCostado(t, 0.9));
// Bolardos de hormigón de la calle Yrigoyen, a nivel desde 2017.
export const BOLARDOS = Array.from({ length: 41 }, (_, i) => [-48.2, 52 - i * 2.6]);
// Los de enfrente, en los ejes del lugar "escobar-esquina".
export const BOLARDOS_ESQUINA = Array.from({ length: 11 }, (_, i) => [13.3, -12 + i * 2.6]);
// Los bustos del sendero de Asborno: Perón, Eva Perón, Kirchner y Alfonsín, con el de adentro mirando al centro.
export const BUSTOS = [[1095, 1139], [1095, 1172], [1095, 1293], [1095, 1326]].map(([X, Y]) => piso(X, Y));
export const MASTIL = piso(1293, 722);
export const MASTILES = [piso(1334, 683), piso(1334, 765)];
export const MADRE = [16, 56.2]; // sobre la vereda de Estrada: rumbo y alto medidos en Panoramax 491bd594 (10/5/2025)
export const BOMBERO = [-14, 56.2]; // la nota lo ubica en otro tramo de esa misma vereda; el punto justo no está confirmado
export const EUGENIA = piso(1733, 1318);
export const GARITA = [39.8, 60.4]; // el banco solar de la esquina de la Municipalidad (Panoramax 8dd45372)
