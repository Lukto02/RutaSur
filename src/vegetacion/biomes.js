// Biomas de la Argentina: qué crece, de qué color es la tierra y qué hay en el campo en cada lugar.
//
// Dos fuentes, las dos públicas:
// - **Ecorregiones** (RESOLVE 2017, la actualización de las de WWF; CC BY 4.0), rasterizadas a una
//   grilla de 0,025° (~2,5 km) por survey/biomas-ecorregiones.py en public/biomas/ecorregiones.bin
//   (~40 KB). Dicen el bioma: pampa, espinal, monte, estepa, bosque andino, Chaco, yungas, selva,
//   delta, Iberá, Puna, altos Andes, campos; más un bit de costa atlántica. La altura afina (Puna y
//   prepuna en el NOA, límite del bosque en la cordillera) y la longitud separa los oasis de Cuyo.
// - **Cobertura real** (ESA WorldCover 2021, 10 m, CC BY 4.0) por tesela z14, del tiler de
//   Planetary Computer (con CORS, sin clave): árboles, arbustos, pastizal, cultivo, construido,
//   suelo desnudo, nieve, agua, humedal. Dice dónde va cada cosa; el bioma dice cuál.
//
// Todo lo de este archivo es puro (sin three) para poder probarlo con node (biomes.test.js). Lo que
// se dibuja está en campo.js.
import { geologia } from "../terreno/geologia.js";

// Ids de la grilla (los mismos que survey/biomas-ecorregiones.py).
export const PAMPA = 1,
  ESPINAL = 2,
  MONTE = 3,
  ESTEPA = 4,
  BOSQUE = 5,
  CHACO_SECO = 6,
  CHACO_HUMEDO = 7,
  YUNGAS = 8,
  SELVA = 9,
  DELTA = 10,
  IBERA = 11,
  PUNA = 12,
  ALTOS_ANDES = 13,
  CAMPOS = 14,
  // No está en la grilla: el Chaco serrano de las sierras de Córdoba y San Luis sale de la altura.
  SERRANO = 15,
  // Ni el pastizal de altura de Pampa de Achala, Los Gigantes y los Comechingones: también por la altura.
  PASTIZAL = 16,
  COSTA = 64;

// Clases de WorldCover llevadas a un índice chico (0: sin dato).
export const ARBOL = 1,
  ARBUSTO = 2,
  PASTO = 3,
  CULTIVO = 4,
  CONSTRUIDO = 5,
  DESNUDO = 6,
  NIEVE = 7,
  AGUA = 8,
  HUMEDAL = 9;
const WC = { 10: ARBOL, 20: ARBUSTO, 30: PASTO, 40: CULTIVO, 50: CONSTRUIDO, 60: DESNUDO, 70: NIEVE, 80: AGUA, 90: HUMEDAL, 95: HUMEDAL, 100: PASTO };
export const wcClass = (v) => WC[v] || 0;

/**
 * Cada bioma. Colores sRGB. Mezclas [nombre, peso].
 * - tierra: camino de tierra y suelo pelado; banquina: pasto del costado de un camino de tierra; calle: la
 *   calle de tierra en una tesela urbana, si es otra (tosca en el conurbano, no la tierra negra del campo).
 * - arboles: especies de foliage.js para los píxeles de árboles; denso: árboles por píxel de 10 m
 *   (con el radio de copa `copa` [mín, máx] en m); monte: 1 si el monte es cerrado (copas altas).
 * - arbustos: especies de campo.js para los píxeles de arbustos (y `ralo` por píxel de pastizal).
 * - matas: lo chico que se ve al lado del auto (campo.js): pasto, coirón, paja, junco, tola.
 * - campo: por km² de pastizal o de cultivo (molinos, rodeos, rollos).
 */
export const BIOMAS = {
  [PAMPA]: {
    id: "pampa", yuyal: 1,
    pastoBanquina: 0.45, // el pasto llega al asfalto (RP 46, RP 14: fotos)
    nombre: "Pampa húmeda",
    tierra: 0x6e5d4b,
    // Tosca: beige grisáceo (Escobar, survey/cache/biomas/tanda8c/tierra-escobar.jpg). El lote de la calle la
    // aclara ~1,3 veces: 0xa39885 salía casi blanca.
    calle: 0x85796a,
    banquina: 0x6d8448,
    arboles: [["eucalipto", 55], ["pino", 12], ["alamo", 10], ["paraiso", 8], ["acacia", 8], ["sauce", 7]],
    denso: 0.55,
    copa: [3, 4.6],
    arbustos: [["cardo", 60], ["espinillo", 40]],
    ralo: 0.004,
    matas: "pasto",
    campo: { molinos: 0.35, rodeos: 0.6, rollos: 0.5 },
  },
  [ESPINAL]: {
    id: "espinal", yuyal: 0.9,
    pastoBanquina: 0.35,
    nombre: "Espinal y caldenal",
    tierra: 0x8c7358,
    banquina: 0x7f8a4f,
    arboles: [["calden", 50], ["algarrobo", 20], ["chanar", 15], ["eucalipto", 10], ["tala", 5]],
    denso: 0.35,
    copa: [2.6, 4.4],
    arbustos: [["chanar", 30], ["piquillin", 35], ["jarilla", 20], ["espinillo", 15]],
    ralo: 0.02,
    matas: "paja",
    campo: { molinos: 0.6, rodeos: 0.9, rollos: 0.6 },
  },
  [MONTE]: {
    id: "monte", yuyal: 0.45,
    pedregullo: 0x918273, // entre el rosado de la RN 143 y el gris de la RN 25
    nombre: "Monte",
    // `pasto` (tanda 16): sin él la banquina y los taludes salían del verde de la pampa, en la Puna y la estepa también.
    pasto: 0x9b9270,
    aire: 0.42, // las sierras a 40 km se ven pardas y nítidas (RN 25)
    tierra: 0xa48b6b,
    banquina: 0xa89478,
    arboles: [["algarrobo", 55], ["chanar", 25], ["alamo", 20]],
    denso: 0.25,
    copa: [2, 3.6],
    arbustos: [["jarilla", 60], ["zampa", 15], ["chanar", 10], ["piquillin", 15]],
    ralo: 0.06,
    tupido: 3.5,
    satFoto: 0.55, // la tierra de la foto aérea salía más amarilla que en las de la ruta
    // al lado de la ruta: jarillal bajo y cerrado (RN 150 y RN 74, fotos)
    matas: "coiron",
    campo: { molinos: 0.12, rodeos: 0.15, rollos: 0.05 },
  },
  [ESTEPA]: {
    id: "estepa", yuyal: 0.5,
    pedregullo: 0x968a76, // ripio gris (RN 251, RN 40 en Esquel)
    nombre: "Estepa patagónica",
    pasto: 0xa3966c,
    aire: 0.42,
    tierra: 0x9a9282,
    banquina: 0xa09478,
    arboles: [["alamo", 70], ["sauce", 20], ["pino", 10]],
    denso: 0.3,
    copa: [2.2, 3.4],
    arbustos: [["neneo", 40], ["calafate", 10], ["mata_negra", 50]],
    ralo: 0.05,
    // Matas chicas y tupidas sobre ripio pardo (foto de la RN 25 en la meseta): con pocas y grandes sobre el verde del satélite parecía un
    // prado con arbustos. paja: el color del piso y cuánto manda sobre la foto (world.js).
    tupido: 6,
    menuda: 0.66,
    paja: [0x8d7c66, 0.62],
    satFoto: 0.52,
    matas: "coiron",
    campo: { molinos: 0.08, rodeos: 0.05, rollos: 0.02 },
  },
  [BOSQUE]: {
    id: "bosque",
    nombre: "Bosque andino-patagónico",
    pasto: 0x8a9159, // Siete Lagos (foto): pasto corto apenas amarillento en la banquina
    aire: 0.7,
    tierra: 0x76695a,
    banquina: 0x6c7a48,
    arboles: [["renuevo", 45], ["coihue", 22], ["lenga", 13], ["cipres", 12], ["nire", 8]],
    denso: 1.15,
    copa: [3, 5.2],
    monte: 1,
    renoval: 0.6, // árboles por los píxeles de arbustos junto al camino (campo.js)
    arbustos: [["nire", 40], ["calafate", 30], ["retamo", 30]],
    ralo: 0.01,
    matas: "pasto",
    campo: { molinos: 0, rodeos: 0.2, rollos: 0.1 },
  },
  [CHACO_SECO]: {
    id: "chaco", yuyal: 0.9,
    nombre: "Chaco seco",
    tierra: 0x9c8263,
    banquina: 0x7e8650,
    arboles: [["quebracho", 40], ["algarrobo", 25], ["palo_santo", 10], ["mistol", 15], ["chanar", 10]],
    denso: 0.75,
    copa: [2.6, 4.4],
    monte: 1,
    arbustos: [["vinal", 35], ["chanar", 30], ["jarilla", 15], ["piquillin", 20]],
    ralo: 0.02,
    matas: "paja",
    campo: { molinos: 0.25, rodeos: 0.5, rollos: 0.2 },
  },
  [CHACO_HUMEDO]: {
    id: "chacoHumedo", yuyal: 1.15,
    plantaciones: [["eucalipto", 60], ["pino", 40]],
    pasto: 0x8f965a,
    nombre: "Chaco húmedo",
    tierra: 0x7a6250,
    banquina: 0x66843f,
    arboles: [["quebracho", 30], ["algarrobo", 15], ["timbo", 15], ["palmera", 25], ["lapacho", 15]],
    denso: 0.7,
    copa: [2.8, 4.8],
    monte: 1,
    palmares: 0.4,
    arbustos: [["espinillo", 50], ["chanar", 50]],
    ralo: 0.01,
    matas: "paja",
    campo: { molinos: 0.25, rodeos: 0.9, rollos: 0.2 },
  },
  [YUNGAS]: {
    id: "yungas", yuyal: 1, // el capín de las rutas del norte, alto y verde casi todo el año
    nombre: "Yungas",
    aire: 0.78, // en los valles de Salta y Jujuy los cerros se ven de su color
    tierra: 0x7d5d45,
    banquina: 0x557a36,
    arboles: [["selva", 35], ["tipa", 20], ["cebil", 20], ["laurel", 15], ["aliso", 10]],
    denso: 1.1,
    copa: [3.6, 6],
    monte: 1,
    arbustos: [["helecho", 50], ["selva_baja", 50]],
    tacuaras: 0.15,
    sotobosque: 4,
    helechos: 0.3,
    ralo: 0.01,
    matas: "pasto",
    campo: { molinos: 0, rodeos: 0.1, rollos: 0 },
  },
  [SELVA]: {
    id: "selva", yuyal: 1.15,
    plantaciones: [["pino", 75], ["eucalipto", 25]],
    nombre: "Selva paranaense",
    tierra: 0xa44a2c,
    // Pasto ralo sobre la tierra colorada y la cuneta pelada, roja.
    banquina: 0x7a6a38,
    cuneta: 0x8e3f24,
    tacuaras: 0.3,
    sotobosque: 5,
    helechos: 0.25,
    arboles: [["selva", 45], ["timbo", 15], ["laurel", 15], ["lapacho", 10], ["pindo", 8], ["araucaria", 7]],
    denso: 1.15,
    copa: [3.6, 6.2],
    monte: 1,
    arbustos: [["helecho", 40], ["selva_baja", 60]],
    ralo: 0.01,
    matas: "pasto",
    campo: { molinos: 0, rodeos: 0.15, rollos: 0 },
  },
  [DELTA]: {
    id: "delta", yuyal: 1.1,
    pastoBanquina: 0.45,
    // En las islas casi todo lo arbolado son plantaciones de álamo y sauce, y OSM casi no las tiene.
    arbolEnFilas: true,
    plantaciones: [["alamo", 45], ["sauce", 30], ["eucalipto", 25]],
    nombre: "Delta e islas del Paraná",
    tierra: 0x675a4b,
    banquina: 0x5e8240,
    arboles: [["sauce", 45], ["alamo", 35], ["ceibo", 10], ["aliso", 10]],
    denso: 0.75,
    copa: [2.8, 4.4],
    arbustos: [["ceibo", 50], ["espinillo", 50]],
    ralo: 0.004,
    matas: "junco",
    campo: { molinos: 0.05, rodeos: 0.4, rollos: 0.1 },
  },
  [IBERA]: {
    id: "ibera", yuyal: 1.1,
    plantaciones: [["pino", 55], ["eucalipto", 45]],
    pasto: 0x93965a,
    nombre: "Esteros del Iberá y campos de Corrientes",
    tierra: 0x8a7458,
    banquina: 0x6b8845,
    arboles: [["palmera", 30], ["timbo", 15], ["ceibo", 15], ["eucalipto", 25], ["pino", 15]],
    denso: 0.5,
    copa: [2.6, 4.2],
    palmares: 0.3,
    arbustos: [["espinillo", 60], ["chanar", 40]],
    ralo: 0.006,
    matas: "paja",
    campo: { molinos: 0.15, rodeos: 0.9, rollos: 0.2 },
  },
  [PUNA]: {
    id: "puna",
    nombre: "Puna",
    // Cuesta de Lipán (fotos de Commons, 3.500 a 4.170 m): pedregal pardo grisáceo con matas doradas sueltas, sin pasto.
    pedregullo: 0x8f7d6e,
    satFoto: 0.4, // las fotos de Lipán dan 126,115,102 y salía arena amarilla (171,149,115)
    tierra: 0x9c8570,
    banquina: 0x978570,
    pasto: 0xa4906a,
    paja: [0x7f7366, 0.55],
    roca: 0x8f7c6e,
    rocas: 0.05,
    mata: 0x9a8a58,
    matasK: 1.2,
    aire: 0.4,
    arboles: [["queñoa", 70], ["alamo", 30]],
    denso: 0.15,
    copa: [1.6, 2.6],
    arbustos: [["tola", 80], ["cardon", 20]],
    ralo: 0.05,
    matas: "tola",
    campo: { molinos: 0, rodeos: 0.25, rollos: 0 },
  },
  [ALTOS_ANDES]: {
    id: "altosAndes",
    nombre: "Altos Andes",
    pedregullo: 0x8f7d6e,
    satFoto: 0.4,
    pasto: 0xa0916e,
    paja: [0x8c806c, 0.45],
    roca: 0x8a8078,
    rocas: 0.08,
    aire: 0.4,
    tierra: 0x9b8f80,
    banquina: 0x9e9474,
    arboles: [["alamo", 100]],
    denso: 0.1,
    copa: [1.6, 2.4],
    arbustos: [["tola", 60], ["neneo", 40]],
    ralo: 0.02,
    matas: "coiron",
    campo: { molinos: 0, rodeos: 0, rollos: 0 },
  },
  [CAMPOS]: {
    id: "campos", yuyal: 1.05,
    pastoBanquina: 0.35,
    plantaciones: [["pino", 50], ["eucalipto", 50]],
    // Pastizal de Corrientes: verde amarillento y desparejo, no césped (parches de OSM en world.js).
    pasto: 0x93965a,
    nombre: "Campos y malezales",
    tierra: 0x8e5f43,
    banquina: 0x688a42,
    arboles: [["eucalipto", 35], ["pino", 30], ["palmera", 15], ["timbo", 10], ["ceibo", 10]],
    denso: 0.6,
    copa: [2.8, 4.4],
    palmares: 0.15,
    arbustos: [["espinillo", 60], ["chanar", 40]],
    ralo: 0.004,
    matas: "paja",
    campo: { molinos: 0.2, rodeos: 0.9, rollos: 0.3 },
  },
  [SERRANO]: {
    id: "serrano", yuyal: 0.85,
    nombre: "Monte serrano (sierras de Córdoba y San Luis)",
    tierra: 0x9a7d62,
    banquina: 0x827c5c,
    mata: 0x857d5a,
    arboles: [["molle", 40], ["coco", 20], ["espinillo_arbol", 20], ["tala", 15], ["pino", 5]],
    denso: 0.45,
    copa: [2, 3.4],
    arbustos: [["romerillo", 40], ["espinillo", 30], ["molle_bajo", 30]],
    // Monte serrano: el verde de los arbustos tira a pajizo (fuera del verano, todo el año).
    pajizo: 0.45,
    // Color de los parches de pasto y monte de OSM (world.js): el verde de jardín no va en la sierra.
    pasto: 0x9a9468,
    ralo: 0.03,
    matas: "paja",
    // Roca granítica que asoma en el pastizal (campo.js).
    rocas: 0.12,
    roca: 0x998e7c,
    paja: [0x7f7857, 0.45],
    matasK: 1.6,
    aire: 0.55,
    campo: { molinos: 0.1, rodeos: 0.3, rollos: 0.05 },
  },
  // Arriba de ~1.400 m no hay monte (en la foto del camino de los puentes colgantes, a 1.640 m, no se ve un árbol): pajonal, bochas y paredones de granito y algún tabaquillo en las quebradas. Con la
  // ficha del monte serrano la ruta de las Altas Cumbres (2.200 m) cruzaba un bosque.
  [PASTIZAL]: {
    id: "pastizal",
    nombre: "Pastizal de altura (Pampa de Achala, Comechingones)",
    tierra: 0x94836c,
    banquina: 0x857a60,
    mata: 0x877b5c,
    arboles: [["molle", 100]],
    denso: 0.05,
    copa: [1.2, 2],
    arbustos: [["romerillo", 70], ["molle_bajo", 30]],
    pajizo: 0.7,
    pasto: 0xa59a6c,
    ralo: 0.008,
    matas: "paja",
    rocas: 0.12,
    // Granito de Achala: gris pardo, dorado al sol en los cortes de la ruta (fotos c3 y c5, tanda 16).
    roca: 0x9a917f,
    // Color del pajonal y cuánto manda sobre la foto satelital (world.js, suelo): la foto trae manchas violáceas y
    // sombras de quebradas que de cerca se leían como barro.
    paja: [0x877c5e, 0.85],
    // Matas por manchón respecto de los otros biomas: el pajonal tapa el piso hasta la banquina.
    matasK: 2.6,
    // Aire seco de altura: qué parte de la niebla de siempre (daylight.js, airFog).
    aire: 0.4,
    // Qué parte de las copas medidas en la foto aérea se planta: casi todas son sombras de rocas y matas.
    copasFoto: 0,
    campo: { molinos: 0, rodeos: 0.35, rollos: 0 },
  },
};
// Costa atlántica: médanos con tamariscos y pinos encima del bioma de la zona.
export const COSTERO = {
  id: "costa",
  nombre: "Costa atlántica (médanos)",
  tierra: 0xc8b48e,
  banquina: 0x9a9a62,
  arboles: [["pino", 55], ["tamarisco", 30], ["acacia", 15]],
  denso: 0.7,
  copa: [2.4, 4],
  arbustos: [["tamarisco", 60], ["retamo", 40]],
  ralo: 0.01,
  matas: "pasto_duna",
  // Pinamar, Cariló, Gesell: pinos en las veredas de arena de las calles de tierra.
  calleArbolada: [["pino", 80], ["acacia", 20]],
};

// ------------------------------------------------------------------ grilla de ecorregiones
let grid = null;
/** Lee public/biomas/ecorregiones.bin (ver survey/biomas-ecorregiones.py). */
export function parseGrid(buffer) {
  const b = new Uint8Array(buffer),
    v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== "BIO1") throw new Error("ecorregiones.bin: formato desconocido");
  const w = v.getUint16(4, true),
    h = v.getUint16(6, true),
    lon0 = v.getFloat32(8, true),
    lat0 = v.getFloat32(12, true),
    step = v.getFloat32(16, true);
  const data = new Uint8Array(w * h);
  let o = 0;
  for (let p = 20; p + 1 < b.length; p += 2) {
    data.fill(b[p], o, o + b[p + 1]);
    o += b[p + 1];
  }
  if (o !== w * h) throw new Error("ecorregiones.bin: largo " + o + " en vez de " + w * h);
  return { w, h, lon0, lat0, step, data };
}
export function setBiomeGrid(g) {
  grid = g;
}
let loading = null;
/** Baja la grilla una sola vez (en el navegador). */
export function loadBiomes(url = "/biomas/ecorregiones.bin") {
  if (grid) return Promise.resolve(grid);
  loading ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error("ecorregiones " + r.status);
      return r.arrayBuffer();
    })
    .then((buf) => (grid = parseGrid(buf)))
    .catch((e) => {
      loading = null;
      console.warn("biomas:", e.message);
      return null;
    });
  return loading;
}
/** Valor crudo de la grilla (bioma | COSTA) en (lat, lon); 0 fuera de la grilla o en el mar. */
export function rawBiome(lat, lon) {
  if (!grid) return 0;
  const c = Math.floor((lon - grid.lon0) / grid.step),
    r = Math.floor((grid.lat0 - lat) / grid.step);
  if (c < 0 || r < 0 || c >= grid.w || r >= grid.h) return 0;
  return grid.data[r * grid.w + c];
}
// En el mar o fuera de la grilla, la celda de tierra más cercana (hasta ~10 km): un punto de la
// costa o de una isla cae a veces en una celda de mar.
function nearestLand(lat, lon) {
  for (let k = 1; k <= 4; k++)
    for (let a = -k; a <= k; a++)
      for (let b = -k; b <= k; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== k) continue;
        const v = rawBiome(lat + a * grid.step, lon + b * grid.step);
        if (v & 63) return v;
      }
  return 0;
}

/**
 * Bioma en (lat, lon), con la altura del terreno en metros si se sabe. Devuelve { code, costa,
 * prepuna, oasis, ...BIOMAS[code] } (costa: médanos de la costa atlántica; prepuna: cardones;
 * oasis: valle regado de Cuyo o del NOA, con viñedos y álamos).
 */
// Pisos de altura adentro de un mismo bioma: arriba cambian las especies y el pasto, no sólo en el límite con el bioma que sigue.
function pisoDeAltura(code, lat, elev) {
  if (code === YUNGAS && elev > 2500) // pastizal de neblina: pasto alto y algún aliso o queñoa en las quebradas
    return { piso: "neblina", pasto: 0x989a5f, banquina: 0x86894f, monte: 0, tacuaras: 0, helechos: 0, matas: "paja", denso: 0.2, copa: [1.8, 3], arboles: [["aliso", 60], ["queñoa", 40]], ralo: 0.006 };
  if (code === YUNGAS && elev > 1600) // bosque montano: alisos y laureles
    return { piso: "montano", copa: [3, 4.8], arboles: [["aliso", 45], ["laurel", 25], ["selva", 20], ["cebil", 10]] };
  // Los últimos 350 m del bosque andino: lengas y, arriba, ñires achaparrados.
  if (code === BOSQUE && elev > 1400 + (lat + 41) * 60) return { piso: "lengas", copa: [2.2, 3.8], arboles: [["lenga", 75], ["nire", 25]], arbustos: [["nire", 80], ["calafate", 20]] };
  // Desierto de altura de Cuyo (Uspallata arriba): sin algarrobos, matas bajas y ralas.
  if (code === MONTE && lat < -30.5 && elev > 2300) return { piso: "alto", pasto: 0x9d8f70, ralo: 0.04, denso: 0.05, arboles: [["alamo", 100]], arbustos: [["mata_negra", 40], ["tola", 35], ["jarilla", 25]] };
  return null;
}
export function biome(lat, lon, elev) {
  let v = rawBiome(lat, lon);
  if (!(v & 63) && grid) v = nearestLand(lat, lon);
  let code = v & 63 || fallback(lat, lon);
  const costa = !!(v & COSTA);
  const known = Number.isFinite(elev);
  // Cordillera y NOA: la altura manda más que la grilla de 2,5 km.
  if (known) {
    // En los valles la grilla dice Altos Andes hasta el pie de la cordillera: la RN 40 de Malargüe, a 1.600 m, salía de piedra y sin una mata.
    // El piso baja hacia el sur: ~3.200 m en el NOA, 2.600 en Mendoza, 2.000 en el norte de Neuquén.
    if (code === ALTOS_ANDES && lat < -22 && lat > -40 && elev < Math.min(3200, 2600 + (lat + 32) * 150)) code = lat < -34.5 ? ESTEPA : MONTE;
    if (elev > 4300) code = ALTOS_ANDES;
    else if (lat > -30 && elev > 3400 && code !== ALTOS_ANDES) code = PUNA;
    // Límite del bosque en la cordillera patagónica (~1.600 m en Bariloche, más bajo al sur).
    else if (code === BOSQUE && elev > 1750 + (lat + 41) * 60) code = ALTOS_ANDES;
    // Sierras de Córdoba y San Luis: en la grilla son Chaco seco, arriba de ~750 m es monte serrano.
    else if ((code === CHACO_SECO || code === ESPINAL) && lat < -29.4 && lat > -33.8 && lon > -66.6 && lon < -63.9 && elev > 750)
      code = elev > 1400 ? PASTIZAL : SERRANO;
  }
  // Prepuna (cardonales): laderas secas del NOA entre ~1.800 y 3.400 m. Las Salinas Grandes (3.410 m) quedan afuera.
  const alto = known ? pisoDeAltura(code, lat, elev) : null;
  const prepuna = lat > -30.5 && known && elev > 1700 && elev < 3380 && [MONTE, PUNA, YUNGAS, CHACO_SECO].includes(code);
  // Oasis regados de Cuyo y de los valles del NOA: lo que WorldCover marca como cultivo en el monte.
  const oasis = code === MONTE || (prepuna && code !== PUNA);
  return { code, costa, prepuna, oasis, ...BIOMAS[code], ...alto, geo: geologia(lat, lon, code) }; // geo: la roca de los cortes y las laderas (geologia.js)
}
// Sin la grilla (todavía no bajó, o en las pruebas sin archivo): una aproximación por latitud,
// longitud y la diagonal árida, para que nunca quede sin bioma.
export function fallback(lat, lon) {
  if (lat < -39.5) return lon < -71.2 ? BOSQUE : ESTEPA;
  if (lat > -28 && lon > -56.2) return SELVA;
  if (lat > -24.8 && lon < -65.8) return PUNA;
  if (lon < -67.5) return MONTE;
  if (lat > -30 && lon < -64.6) return lon < -65.3 ? MONTE : YUNGAS;
  if (lat > -29.5) return lon > -60 ? CHACO_HUMEDO : CHACO_SECO;
  if (lat > -31.5 && lon > -59.5) return IBERA;
  if (lon < -64.5 || (lat < -36 && lon < -63)) return lon < -66 ? MONTE : ESPINAL;
  return PAMPA;
}
export const biomeOf = (o) => (o.costa ? { ...o, ...COSTERO, base: o.id, campo: o.campo } : o);

/** Sorteo de una mezcla [[nombre, peso]] con un número de 0 a 1. */
export function pick(mix, u) {
  let x = u * mix.reduce((s, [, w]) => s + w, 0);
  for (const [name, w] of mix) if ((x -= w) < 0) return name;
  return mix[mix.length - 1][0];
}

// ------------------------------------------------------------------ cobertura (WorldCover)
// La baja cobertura.js (agente "datos": `tile.cover` = { n, classes } con la clase cruda 10..100).
export { worldcoverItem as worldCoverItem } from "../mapa/cobertura.js";
/** Clase chica (ARBOL…HUMEDAL) de la cobertura de la tesela en (x, z); 0 sin dato. */
export function coverAt(cover, X, Z, S, x, z) {
  if (!cover) return 0;
  const n = cover.n,
    a = Math.floor(((x - X) / S) * n),
    b = Math.floor(((z - Z) / S) * n);
  if (a < 0 || b < 0 || a >= n || b >= n) return 0;
  return wcClass(cover.classes[b * n + a]);
}

// ------------------------------------------------------------------ lotes
// Rellena con `val` los píxeles de la grilla cuyos centros caen dentro de los anillos (par-impar).
// Orden para llenar un tope (plantaciones, viñedos): primero los píxeles a menos de 8 de una ruta (main), más
// cerca primero; después el resto por la distancia a cualquier calle (road).
/**
 * Los píxeles "construido" pegados a una ruta de campo son la calzada mezclada con lo de al lado (10 m por píxel): toman la clase más común
 * a menos de `R` píxeles que no sea construido ni agua. Sin esto, en la RN 40 de Mendoza quedaba una franja pelada. cerca(p): junto a una ruta de campo.
 */
export function limpiarRuta(cls, G, cerca, R = 5) {
  const out = [];
  for (let p = 0; p < G * G; p++) {
    if (cls[p] !== CONSTRUIDO || !cerca(p)) continue;
    const x = p % G, y = (p - x) / G, n = new Map();
    for (let b = Math.max(0, y - R); b <= Math.min(G - 1, y + R); b++)
      for (let a = Math.max(0, x - R); a <= Math.min(G - 1, x + R); a++) {
        const c = cls[b * G + a];
        if (c && c !== CONSTRUIDO && c !== AGUA) n.set(c, (n.get(c) || 0) + 1);
      }
    let mejor = 0, k = 7; // en un pueblo casi todo es construido: queda como está
    for (const [c, v] of n) if (v > k) (mejor = c), (k = v);
    if (mejor) out.push([p, mejor]);
  }
  for (const [p, c] of out) cls[p] = c;
  return out.length;
}
export const roadsideFirst = (main, road) => (a, c) => (main[a] < 8 ? main[a] - 100 : road[a]) - (main[c] < 8 ? main[c] - 100 : road[c]);
export function rasterRings(rings, mask, val, X, Z, px, G) {
  for (let gy = 0; gy < G; gy++) {
    const z = Z + (gy + 0.5) * px,
      xs = [];
    for (const ring of rings)
      for (let k = 0, n = ring.length; k < n; k++) {
        const [x0, z0] = ring[k],
          [x1, z1] = ring[(k + 1) % n];
        if (z0 <= z !== z1 <= z) xs.push(x0 + ((z - z0) * (x1 - x0)) / (z1 - z0));
      }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil((xs[k] - X) / px - 0.5)),
        b = Math.min(G - 1, Math.floor((xs[k + 1] - X) / px - 0.5));
      for (let gx = a; gx <= b; gx++) mask[gy * G + gx] = val;
    }
  }
}
/** Rumbo dominante (0..π/2, módulo 90°) de una lista de tramos [x, z, u, v] pesado por largo. */
export function gridAngle(segs) {
  let c = 0,
    s = 0;
  for (const [x, z, u, v] of segs) {
    const L = Math.hypot(u - x, v - z);
    if (L < 1) continue;
    const a = 4 * Math.atan2(v - z, u - x);
    c += L * Math.cos(a);
    s += L * Math.sin(a);
  }
  return c || s ? (((Math.atan2(s, c) / 4) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) : 0;
}

/** Azar determinista de un entero (para que la misma tesela salga igual siempre). */
export function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
