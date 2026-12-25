// De qué está hecha la montaña en cada lugar: tipo de roca, sus colores, cuánto se le ven los estratos y desde qué pendiente asoma;
// y hasta dónde baja la nieve según la latitud, la orientación y el mes. Sin three.js: lo usan el suelo cercano (roca.js), el relieve
// lejano (lod-malla.js, en el trabajador), la malla de horizon.js y las piedras (montana-plan.js), para que todos digan lo mismo.
//
// El color fino no sale de acá: donde hay foto satelital, `foto` dice qué parte del tono lo pone ella (en Purmamarca o en
// Uspallata cada cerro es de un color). Esto es la base: la roca que se ve en los cortes de ruta de cada región.

const lineal = (k) => (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4),
  hex = (h) => [16, 8, 0].map((q) => lineal(((h >> q) & 255) / 255));
/**
 * color y color2 (sRGB): los dos tonos que se alternan en los estratos; estrato: cuánto se notan (0 a 1); umbral: pendiente (1 − cos)
 * desde la que asoma (0,13: ~30°; 0,3: ~46°); foto: qué parte del tono pone la foto satelital; forma: 0 bochas redondas (granito),
 * 1 lajas (sedimento), 2 bloques parados (basalto en columnas).
 */
export const ROCAS = {
  granito: { color: 0x9a917f, color2: 0x857d70, estrato: 0.05, umbral: 0.13, foto: 0.15, forma: 0 },
  granodiorita: { color: 0x8f8d87, color2: 0x7b7a74, estrato: 0.1, umbral: 0.3, foto: 0.15, forma: 0 },
  arenisca: { color: 0x9b5a40, color2: 0xba8a66, estrato: 0.95, umbral: 0.15, foto: 0.3, forma: 1 },
  // Fotos del Cerro de los Siete Colores: capas anaranjadas y rosadas contra otras gris verdosas. Con dos ocres salía todo del mismo tono.
  multicolor: { color: 0xab5d42, color2: 0x9d9f8b, estrato: 1, umbral: 0.13, foto: 0.4, forma: 1 },
  ocre: { color: 0xb18e6d, color2: 0x9a735a, estrato: 0.8, umbral: 0.15, foto: 0.4, forma: 1 },
  pizarra: { color: 0x857a70, color2: 0x6f6d66, estrato: 0.6, umbral: 0.13, foto: 0.15, forma: 1 },
  volcanica: { color: 0x8b7566, color2: 0x777a70, estrato: 0.55, umbral: 0.15, foto: 0.4, forma: 1 },
  basalto: { color: 0x6c645d, color2: 0x827567, estrato: 0.35, umbral: 0.17, foto: 0.35, forma: 2 },
  esquisto: { color: 0x74746f, color2: 0x625f59, estrato: 0.55, umbral: 0.28, foto: 0.2, forma: 1 },
  laterita: { color: 0x7e4632, color2: 0x4f3a33, estrato: 0.3, umbral: 0.3, foto: 0.1, forma: 2 },
  cuarcita: { color: 0x9c978c, color2: 0x848077, estrato: 0.6, umbral: 0.2, foto: 0.15, forma: 1 },
  comun: { color: 0x8e8068, color2: 0x7c7263, estrato: 0.25, umbral: 0.3, foto: 0.3, forma: 1 },
};
// Formaciones conocidas: [roca, lat sur, lat norte, lon oeste, lon este]. La primera que da, gana.
const ZONAS = [
  ["arenisca", -26.2, -25.5, -66.05, -65.4], // Quebrada de las Conchas, Cafayate
  ["multicolor", -24.05, -22.75, -65.72, -65.15], // Humahuaca, Purmamarca
  ["arenisca", -29.55, -29.05, -67.98, -67.5], // Cuesta de Miranda, Los Colorados
  ["arenisca", -30.35, -29.55, -68.35, -67.5], // Talampaya, Ischigualasto
  ["ocre", -26, -24.9, -66.6, -65.95], // Valles Calchaquíes, Angastaco
  ["multicolor", -25.35, -24.95, -66, -65.55], // Cuesta del Obispo
  ["arenisca", -32.8, -32.25, -67.25, -66.85], // Sierra de las Quijadas
  ["ocre", -39.8, -36.8, -70.2, -67], // bardas del Neuquén y el Alto Valle
  ["ocre", -46.3, -43.2, -69.6, -66.6], // Los Altares, cañadones del Chubut y Sarmiento
  ["cuarcita", -38.4, -37.8, -62.5, -61.6], // Sierra de la Ventana
  ["granito", -37.75, -37, -59.7, -58.7], // Tandil
  ["pizarra", -33.2, -30, -69.25, -68.65], // Precordillera: Villavicencio, Potrerillos
];
// Biomas (ids de biomes.js) donde no hay formación con nombre.
const POR_BIOMA = { 3: "ocre", 4: "basalto", 5: "granodiorita", 8: "esquisto", 9: "laterita", 12: "pizarra", 13: "volcanica", 14: "laterita", 15: "granito", 16: "granito" };

/** La roca en (lat, lon): code, el bioma de biomes.js; roca: el color de su ficha, si lo trae. */
export function geologia(lat, lon, code) {
  let id = POR_BIOMA[code] || "comun";
  if (lat < -52.5) id = "esquisto";
  else if (lon < -69 && lat < -27 && lat > -37.5) id = "volcanica";
  const z = ZONAS.find(([, s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
  // El monte y la selva tapan: ahí asoma sólo en lo más parado.
  if (z) id = z[0];
  const r = ROCAS[id];
  return { id, ...r, umbral: code === 8 || code === 5 || code === 9 ? Math.max(r.umbral, 0.28) : r.umbral };
}
/** Lo mismo en números para un sombreador o el trabajador: [r, g, b, r2, g2, b2 (lineal), estrato, umbral, foto]. */
export const enNumeros = (g) => [...hex(g.color), ...hex(g.color2), g.estrato, g.umbral, g.foto];

// ------------------------------------------------------------------ estratos
// La columna de capas, de abajo hacia arriba: COLUMNA texeles para LARGO m, que se repiten. Cuatro valores de 0 a 1: tono de la capa,
// saliente (0,5: al ras; la dura sale y la blanda se mete), junta oscura y cuál de los dos colores.
export const COLUMNA = 1024,
  LARGO = 64,
  BUZ = [0.16, 0.07], // inclinación de las capas (m por metro)
  VUELTA = 65536; // las coordenadas absolutas se dan módulo esto
let columna = null;
export function columnaDeCapas() {
  if (columna) return columna;
  columna = new Float32Array(COLUMNA * 4);
  let s = 41,
    duro = 0,
    color = 0,
    k = 0;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    dureza = new Float32Array(COLUMNA);
  while (k < COLUMNA) {
    // De 25 cm a 5 m, casi todas finas; el color cambia cada dos o tres capas.
    const n = Math.min(COLUMNA - k, Math.round(4 + 76 * r() ** 2.4)),
      tono = 0.2 + 0.6 * r();
    duro = duro > 0.5 ? 0.45 * r() : 0.55 + 0.45 * r();
    if (r() < 0.45) color = r();
    for (let q = 0; q < n; q++, k++) {
      columna[4 * k] = tono;
      dureza[k] = duro;
      columna[4 * k + 2] = q < 2 ? 0 : 1;
      columna[4 * k + 3] = color;
    }
  }
  for (let p = 0; p < COLUMNA; p++) {
    // Cantos gastados: la dureza suavizada en unos 25 cm, y su pendiente.
    const w = (o) => { let v = 0; for (let q = -2; q <= 2; q++) v += dureza[(p + o + q + COLUMNA) % COLUMNA] / 5; return v; };
    columna[4 * p + 1] = Math.min(1, Math.max(0, 0.5 + 1.1 * (w(1) - w(-1))));
  }
  return columna;
}
/** Altura en la columna de capas de un punto (x, z absolutos en m): las capas buzan y ondulan. Igual en CAPAS_GLSL. */
export const enCapa = (x, y, z) => y + x * BUZ[0] + z * BUZ[1] + 14 * Math.sin(x / 170) * Math.cos(z / 230) + 5 * Math.sin((x + z) / 71);
/** Las capas gruesas (de ~2 a 40 m), lo que se lee de lejos: cuál de los dos colores (0 a 1) y el tono. */
export function capaGruesa(h) {
  const c = columnaDeCapas(),
    p = 4 * Math.floor((((h / (LARGO * 8)) % 1) + 1) % 1 * COLUMNA);
  return [c[p + 3], c[p]];
}

// ------------------------------------------------------------------ nieve
// Línea de verano: la de siempre (nieve.js). En invierno baja: ~2.500 m en Mendoza, ~950 en Bariloche, ~300 en El Calafate, casi al
// mar en Ushuaia. En las sierras de Córdoba nieva de vez en cuando y no queda.
const INVIERNO = [[-22, 5200], [-26, 4600], [-30, 3300], [-33, 2450], [-36, 1750], [-39, 1150], [-41, 900], [-45, 550], [-50, 300], [-55, 60]];
// Cuánto de invierno tiene cada mes (el manto se acumula: agosto y septiembre tienen más que junio).
const MANTO = [0.05, 0, 0, 0.08, 0.35, 0.75, 1, 1, 0.85, 0.55, 0.28, 0.12];
/** El mes elegido en Ajustes (0: el de hoy). */
export const calendario = { mes: 0 };
/** El mes que se ve (1 a 12): ?mes=7 en la dirección, el elegido o el de hoy. */
export function mesActual() {
  const m = globalThis.location ? +new URLSearchParams(globalThis.location.search).get("mes") : 0;
  return m >= 1 && m <= 12 ? Math.round(m) : calendario.mes || new Date().getMonth() + 1;
}
/** Línea de nieve (m) en un mes; verano: la de enero para esa latitud. */
export function lineaDeNieve(lat, mes, verano) {
  let k = 1;
  while (k < INVIERNO.length - 1 && lat < INVIERNO[k][0]) k++;
  const [a, ha] = INVIERNO[k - 1],
    [b, hb] = INVIERNO[k],
    t = Math.min(1, Math.max(0, (lat - a) / (b - a))),
    w = Math.min(verano, ha + (hb - ha) * t);
  return verano + (w - verano) * MANTO[mes - 1];
}
export const LADERA_SUR = 330, // cuánto más abajo llega en una ladera de 45° al sur (y cuánto más arriba al norte)
  BANDA = 170; // de los primeros manchones a tapado (m)
const sm = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
/** Cuánta nieve hay (0 a 1). (nx, ny, nz): la normal (z al sur); x, z absolutos: la línea ondula. Igual en NIEVE_GLSL, sin las manchas chicas. */
export function nieve(x, y, z, nx, ny, nz, linea) {
  const h = y - linea + LADERA_SUR * 1.4 * nz + 45 * Math.sin(x / 210 + 1.3 * Math.sin(z / 330)) * Math.cos(z / 260);
  return sm(-BANDA, BANDA, h) * (1 - sm(0.32, 0.5, 1 - ny));
}
