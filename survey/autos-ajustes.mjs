// Cómo se pule cada modelo (survey/autos-pulir.mjs). L: largo real (el de MODELS, models.js). de: su carpeta en survey/cache/sketchfab.
// fuera: materiales que no van. pliegue: grados desde los que una arista queda marcada. quietos: materiales que no se curvan. propias: con las normales
// del modelo (las del Gol, el 208 y el 504 vienen por cara). cintura: abajo de esa altura (m) un vidrio es la tapa de un faro.
// juntas (survey/pulir.mjs): se marcan en píxeles sobre los planos a 250 px/m que saca survey/propio.mjs (cámara a 60 m, de lado con el auto
// centrado en 625 px y de arriba en 250 px) y acá pasan a metros.
const lado = (y0, solo, ...p) => ({ de: "lado", solo, p: p.map(([x, y]) => [(625 - x) / 250, 1.7 - (y - y0) / 250]) }),
  arriba = (y0, ...p) => ({ de: "arriba", p: p.map(([x, y]) => [(x - 250) / 250, 2.2 - (y - y0) / 250]) }),
  atras = (y0, solo, ...p) => ({ de: "atras", solo, p: p.map(([x, y]) => [(x - 1250) / 250, 1.9 - (y - y0) / 250]) });
export const AUTOS = {
  gol: { L: 3.89, parejo: {}, cintura: 0.7, fuera: /^(carpete|plastico)_spec1/, juntas: [lado(0, 0, [452, 197], [436, 214], [430, 290], [440, 352], [700, 352])] },
  p208: { L: 4.06, pliegue: 40, parejo: { vueltas: 8, tope: 14 },
    juntas: [
      lado(0, 0, [436, 185], [431, 230], [433, 300], [441, 353], [862, 353]),
      lado(0, 0, [690, 176], [691, 250], [696, 353]),
      lado(0, 0, [912, 168], [910, 215], [893, 262]),
      lado(0, -1, [975, 190], [1002, 190], [1002, 219], [972, 219], [972, 190], [980, 190]),
    ] },
  r12: { de: "r12b", L: 4.35, propias: true, parejo: {},
    juntas: [
      lado(900, 0, [404, 1080], [398, 1140], [400, 1200], [406, 1241], [818, 1241]),
      lado(900, 0, [657, 985], [657, 1085], [654, 1140], [655, 1241]),
      lado(900, 0, [868, 1078], [872, 1120], [862, 1155], [845, 1185]),
      arriba(1000, [75, 1035], [72, 1262], [250, 1262]),
      { de: "arriba", p: [[0, -1.5], [0.62, -1.5], [0.6, -2.03]] },
    ] },
  uno: { L: 3.69, propias: true, parejo: {}, cintura: 0.7, fuera: /^nterior/, alto: 1.12, juntas: [arriba(500, [84, 625], [81, 880])] },
  // tope: con más, lo negro de abajo se mete en el pasarruedas de atrás y frena a la rueda dibujada (ruedas.test.js).
  corolla: { L: 4.27, tope: 0.005, propias: true, parejo: {}, cintura: 0.65 },
  hilux: { L: 4.7, propias: true, parejo: {}, cintura: 1, yaw: 180, alto: 1.1,
    juntas: [
      lado(450, 0, [334, 575], [328, 640], [334, 700], [345, 739], [588, 739], [770, 739], [777, 700], [776, 600], [768, 520], [752, 464]),
      lado(450, 0, [588, 456], [588, 575], [588, 739]),
      arriba(500, [70, 524], [70, 680], [84, 726], [160, 712], [250, 707]),
      atras(500, 0, [1087, 680], [1087, 806], [1250, 806]),
    ] },
  // Las ruedas, de código (models.js): trae una sola, en el medio, para copiarla.
  ka: { L: 3.62, cintura: 0.8, propias: true, fuera: /^fh_(tire|rim3)/, saca: (p) => p.every((q) => Math.abs(q[0]) < 0.35 && q[1] < 0.5 && Math.abs(q[2]) < 1) },
  // Sin asientos, tablero ni pasamanos: no se ven detrás de los vidrios.
  o405: { L: 11.6, cintura: 0.9, propias: true, lado: 1600, minimo: 0.12, fuera: /interior|dash|gauges|pribor|tkan|salon/,
    // El frente está injertado: sus tiras de arriba se meten 2,5 m en la caja y la atravesaban en flecos.
    saca: (p) => { const z = p.map((q) => q[2]); return Math.min(...p.map((q) => q[1])) > 1.8 && Math.min(...z) < 2.1 && Math.min(...z) > 1.4 && Math.max(...z) > 3.9; } },
  p504: { L: 4.8, yaw: 180, parejo: {},
    juntas: [arriba(1500, [76, 1470], [76, 1742], [110, 1757], [250, 1757]), atras(1500, 0, [1108, 1712], [1104, 1800], [1110, 1828], [1250, 1828])] },
  furgon: { de: "doblo", L: 4.2, propias: true, parejo: {}, cintura: 0.95,
    // Una tabla de espejo a espejo, a la altura del volante.
    saca: (p, m) => !/GLASS/.test(m) && Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])) > 1.2 && Math.min(...p.map((q) => q[1])) > 0.6 && Math.max(...p.map((q) => q[1])) < 1.4 && Math.abs(p[0][2] - 0.95) < 0.4,
    fuera: /^(CAR_AND_ENGINE_PARTS|MATTE_GREY)/,
    juntas: [
      lado(1350, 0, [410, 1522], [405, 1600], [410, 1692], [845, 1692]),
      lado(1350, 0, [675, 1352], [675, 1692]),
      lado(1350, 0, [886, 1352], [886, 1520], [872, 1580], [838, 1642]),
      atras(1500, 1, [1286, 1538], [1286, 1865]),
      atras(1500, 0, [1250, 1538], [1090, 1538], [1090, 1866], [1250, 1866]),
    ] },
};
// Los livianos (survey/autos-livianos.mjs): tris, los de la carrocería sin ruedas (models.js suma ~1.600 de ruedas y unos 600 de pasarruedas y piso).
// uv: cuánto pesa no correr el dibujo de la textura (el 208, el R12 y el Corolla traen ópticas y molduras pintadas).
export const LIVIANOS = {
  gol: { tris: 4800 },
  p208: { tris: 5000, uv: 1.2, modo: ["Prune", "Permissive"] },
  r12: { tris: 4000, uv: 1 },
  uno: { tris: 5200, visto: 3.69, saca: (p, n) => n === "reja" }, // de lejos, el fondo negro de la parrilla alcanza
  spazio: { tris: 5200, visto: 3.68 },
  fuego: { tris: 5600, visto: 4.36, modo: ["Prune", "Permissive"] },
  p405: { tris: 5600, visto: 4.41, modo: ["Prune", "Permissive"] },
  p404: { tris: 5800, visto: 4.44, modo: ["Prune", "Permissive"] },
  duster: { tris: 6000, visto: 4.32 },
  argo: { tris: 7600, visto: 4 },
  r9: { tris: 5000, visto: 4.06 },
  r4: { tris: 6200, visto: 3.67, modo: ["Prune", "Permissive"], saca: (p, n) => n === "reja" },
  corolla: { tris: 4600, uv: 0.8 },
  hilux: { tris: 4400 },
  p504: { tris: 4000 },
  furgon: { tris: 4800 },
  ka: { tris: 4600 },
  // Con sus ruedas: las de código son de auto.
  o405: { tris: 9500, ruedas: false, uv: 1 },
};
/**
 * Los modelos densos (survey/autos-denso.mjs): L, el largo real; yaw, si la trompa viene al revés; ruedas: [x, y, z, radio] de un eje de cada punta;
 * es: qué es cada pieza suelta ({ nombre: el material del modelo, medio, lo, hi, n }) con los nombres de PIEZAS (models.js), o nada para sacarla;
 * textura: las que conservan su dibujo; tris: cuántos triángulos quedan; corta: [qué piezas, eje, valor], por dónde partir caras grandes antes de
 * `cara` (es, x, y, z, normal), que le cambia el nombre a una cara sola ("nada" la saca).
 */
// Los de un mismo autor (boitaloran) usan siempre los mismos nombres de material, en francés. Lo de adentro no va nunca.
const ADENTRO = /^(Cuir|Tissu|Moket|Moquette|Case_base|Compteur|Cristaux|Centre|Carb|Vert_clair|Moutarde|Brun|Ciel|Ceinture|oRANGE|material$|Plak)/i,
  EN_FRANCES = { Carrosserie: "chapa", Noir: "plastico", Noir_brillant: "negro", Chrome: "cromo", Argent: "metal", Vitre: "vidrio", pNEU: "negro", Phare: "faro", Cligno: "faro", Clignolat: "ambar", Antibr: "faro", Feu_Arr: "trasera", Blanc: "blanca" };
const en = (c, x0, x1, y0, y1, z0, z1) => c.lo[0] > x0 && c.hi[0] < x1 && c.lo[1] > y0 && c.hi[1] < y1 && c.lo[2] > z0 && c.hi[2] < z1;
// Una tira entre dos alturas que sigue la comba del frente: [y, z en el medio, cuánto cae por metro cuadrado de ancho] de cada borde.
const tira = (x, n, [y0, z0, c0], [y1, z1, c1], es) => Array.from({ length: n }, (_, i) => {
  const a = -x + (2 * x * i) / n, b = a + (2 * x) / n;
  return [[a, y0, z0 - c0 * a * a], [b, y0, z0 - c0 * b * b], [b, y1, z1 - c1 * b * b], [a, y1, z1 - c1 * a * a], es];
});
export const DENSOS = {
  uno: {
    de: "uno-mk2", L: 3.69, tris: 24000, fuera: ADENTRO, ruedas: [[0.72, 0.272, 1.09, 0.272], [0.72, 0.272, -1.29, 0.272]],
    es: (c) => {
      const x = Math.abs(c.medio[0]), y = c.medio[1], z = c.medio[2];
      // La antena (un palo de medio metro), las leyendas (de la versión Turbo) y los ganchos de remolque.
      if (c.hi[1] > 1.4 || en(c, -0.03, 0.03, 1.36, 1.4, 0, 0.2)) return null;
      if (en(c, 0.2, 0.33, 0.64, 0.685, 1.68, 1.78) || (x > 0.768 && en(c, -1, 1, 0.555, 0.59, 0.64, 0.82)) || en(c, -0.66, -0.43, 0.765, 0.81, -1.795, -1.755) || en(c, 0.35, 0.52, 0.77, 0.815, -1.8, -1.77) || (x > 0.734 && x < 0.745 && c.hi[1] < 0.27 && y > 0.22)) return null;
      // El caño lo arma bajos.js (escapes.js); los marcos de las patentes son los europeos, más largos.
      if (c.nombre === "Argent" || (y < 0.25 && z < -1.2 && x > 0.45 && c.hi[0] - c.lo[0] < 0.15)) return null;
      if (c.nombre === "Noir_brillant" && c.hi[1] - c.lo[1] > 0.09 && c.hi[1] - c.lo[1] < 0.12 && c.hi[0] - c.lo[0] > 0.45) return null;
      if (c.nombre === "Eclair" || c.nombre === "Bleu") return null;
      // Los limpiaparabrisas de adelante: los pone el juego, que barren. El de la luneta queda.
      if (z > 0.6 && y > 0.9 && c.hi[1] < 1 && Math.max(Math.abs(c.lo[0]), c.hi[0]) < 0.56) return null;
      // Las dos rejillas de panal: 130 mil triángulos de agujeritos. Van de barras (rejas).
      if (en(c, -0.33, 0.33, 0.54, 0.65, 1.66, 1.7) || en(c, -0.43, 0.43, 0.39, 0.52, 1.78, 1.82)) return null;
      // El filete rojo de los paragolpes es de la Turbo.
      if (c.nombre === "Carrosserie" && y < 0.37 && c.hi[1] - c.lo[1] < 0.05) return "plastico";
      // Los burletes de los vidrios y las gomas de las puertas.
      if (c.nombre === "Noir" && y > 0.85 && c.hi[1] - c.lo[1] > 0.3) return "goma";
      return EN_FRANCES[c.nombre];
    },
    textura: ["trasera"],
    // [x, y0, y1, z en el medio, cuánto se va para atrás en la punta, barras acostadas, paradas, grueso, qué es, cuánto atrás va el fondo]
    rejas: [[0.312, 0.55, 0.644, 1.69, 0.02, 7, 0, 0.0045, "reja"], [0.416, 0.402, 0.509, 1.8, 0.02, 7, 17, 0.0032, "reja", 0.008], [0.42, 0.17, 0.27, 1.76, 0.03, 0, 0, 0, "plastico"]],
    // El rebaje donde iba la chapita de la Turbo, tapado con chapa: las cuatro puntas (el panel es curvo; del otro lado está entero) y qué es.
    tapas: [[[0.216, 0.648, 1.7399], [0.318, 0.648, 1.7358], [0.318, 0.6765, 1.7257], [0.216, 0.6765, 1.7305], "chapa"]],
  },
  // Fiat 147 Spazio TR. Las piezas se llaman por su nombre.
  spazio: {
    // El caño lo arma bajos.js; los limpiaparabrisas de adelante, el juego. El reflector y el fondo de los faros, el sombreador.
    L: 3.68, tris: 24000, fuera: /^nada$/, fueraNodo: /^(escape|frontlight_int|front_direclight_int|backlight_int|limpiaparabrisas1?_mat)/,
    ruedas: [[0.65, 0.287, 1.184, 0.287], [0.65, 0.287, -1.08, 0.287]],
    es: (c) => ({ body: "chapa", bodydown_147_tex: "chapa", mat_glass: "vidrio", mat_chrome: "cromo", tex_details: "detalle", lights_147: /^back/.test(c.nodo) ? "trasera" : /^front_dire/.test(c.nodo) ? "ambar" : "faro" })[c.nombre] || (/^bodywork/.test(c.nodo) ? "goma" : /light_ext/.test(c.nodo) ? "negro" : "plastico"),
    // El piso y lo que queda atrás de los paragolpes.
    cara: (es, x, y) => es === "chapa" && Math.abs(x) < 0.55 && y < 0.495 && "negro",
    textura: ["trasera", "detalle"],
    rejas: [[0.352, 0.51, 0.712, 1.722, 0.006, 0, 0, 0, "reja", 0.02]],
  },
  // Renault Fuego GTX, la de paragolpes negro (1982 a 1987).
  fuego: {
    // Afuera: el interior, los limpiaparabrisas, la antena, el caño, el tanque, los hilos de la luneta y las letras de 2 cm.
    L: 4.36, tris: 24000, fuera: /^(compteur|Horloge|bLANC|Rouge|Bleu|Cuir|Tissu|Vert|SVGMat|material_20)/, fueraNodo: /^Object_(1[02468]|21|3\d|4[01235-7]|6[2-58])$/,
    ruedas: [[0.735, 0.29, 1.224, 0.29], [0.735, 0.29, -1.181, 0.29]],
    es: (c) => {
      const x = Math.abs(c.medio[0]), z = c.medio[2];
      if (/^Object_[467]$/.test(c.nodo) || (c.nodo === "Object_29" && z < 1.9) || (c.nodo === "Object_69" && z < 1.9) || (c.nodo === "Object_56" && c.hi[1] - c.lo[1] < 0.02) || (/^Object_(11|13|70)$/.test(c.nodo) && x < 0.7)) return null;
      return ({ Object_69: "reja", Object_56: "goma", Object_57: "goma" })[c.nodo] || ({ Material: "chapa", Noir: "plastico", Noir_brillant: "negro", Chrome: "cromo", "Chrome.002": "cromo", Vitre: "vidrio", Phare_avt: "faro", Cligno: "ambar", "feu-arr": "trasera" })[c.nombre];
    },
    // El vidrio del espejo, un poco para adentro de la carcasa: simplificada, la atravesaba.
    mueve: (c) => c.nodo === "Object_13" && [0, 0, -0.008],
    textura: ["trasera"],
  },
  // Peugeot 405, el de paragolpes del color (1992 a 1999).
  p405: {
    // modo: la malla viene cortada por las normales en casi cada arista, y sin esto no baja de 340 mil.
    L: 4.41, tris: 25000, asoma: 0.0008, modo: ["Prune", "Permissive"], forro: /plastico/, fuera: /^(DashboardHigh|RerlDashboard|material_15|Material\.00[1235]$)/,
    // Por pieza y no por nodo (fueraNodo): el autor partió la chapa en cuatro nodos, y uno trae también las lamas de la toma de aire.
    ruedas: [[0.76, 0.306, 1.4, 0.306], [0.76, 0.306, -1.24, 0.306]],
    es: (c) => {
      const y = c.medio[1], z = c.medio[2];
      // Las letras de la cola, los limpiaparabrisas (los pone el juego, que barren) y el caño (escapes.js).
      if (z < -2.09 && y > 0.93 && y < 0.98) return null;
      if (c.nodo === "Object_12" && z > 0.9 && c.hi[0] > 0.7) return null;
      if (y < 0.36 && z < -1.7 && c.hi[0] - c.lo[0] < 0.3) return null;
      if (/^Object_(3|14|32|42|43)$/.test(c.nodo)) return null;
      if (c.nodo === "Object_49") return "ambar";
      if (c.nodo === "Object_45") return "negro";
      if (/^Object_(15|19)$/.test(c.nodo) && c.lo[1] > 0.7) return "goma";
      if (c.nodo === "Object_9") return "goma";
      return ({ Car_Paint: "chapa", Car_Textured_Rough_Plastic: "plastico", Extra_Reflect: "cromo", Glass: "vidrio", RedGlass: "roja", WhiteGlass: "faro", "Material.004": "ambar", "Material.006": "ambar" })[c.nombre];
    },
    // La óptica de atrás: afuera el guiño, adentro la marcha atrás, abajo de la tira roja (y ésta, un poco para afuera).
    mueve: (c) => c.nodo === "Object_45" && [0, 0, 0.008],
    // Y el forro de abajo del capó, que tapaba el vano al abrirlo.
    cara: (es, x, y, z) => es === "negro" && z < -1.85 ? (Math.abs(x) > 0.64 ? "ambar" : "blanca") : es === "plastico" && z > 1.13 && z < 2.03 && Math.abs(x) < 0.675 && y > 0.55 && "nada",
    // Lo que se ve por las ranuras de la parrilla y por las tomas del paragolpes.
    rejas: [[0.37, 0.605, 0.71, 2.135, 0.03, 0, 0, 0, "reja", 0.03], [0.37, 0.415, 0.505, 2.15, 0.03, 5, 0, 0.004, "reja", 0.04], [0.49, 0.35, 0.405, 2.11, 0.05, 0, 0, 0, "reja", 0.02]],
  },
  // Peugeot 404. Del mismo autor que el Uno.
  p404: {
    L: 4.44, yaw: 180, tris: 25000, asoma: 0.006, fuera: /^(SVGMat|nOIR|Comp|comp|Gris|AUTOR|Caout\.001|Chrome\.002)/,
    ruedas: [[0.741, 0.312, 1.572, 0.312], [0.741, 0.312, -1.078, 0.312]],
    es: (c) => {
      const x = Math.abs(c.medio[0]), y = c.medio[1], z = c.medio[2], alto = c.hi[1] - c.lo[1];
      // La rejilla de abajo del parabrisas y las barras de la parrilla van en rejas: 300 mil triángulos.
      if (c.nodo === "Object_20" || (c.nombre === "Chrome" && z > 2.08 && c.hi[0] - c.lo[0] < 0.01)) return null;
      // Los números de la trompa y los marcos de las patentes.
      if (c.nodo === "Object_4" && (z > 2 || c.hi[0] - c.lo[0] > 0.35)) return null;
      // Lo de adentro que se cuela por los vidrios.
      if (c.nombre === "Chrome" && z < 1.03 && z > -0.95 && x < 0.69 && alto < 0.3) return null;
      if (c.nombre === "Blanc" || (c.nombre === "Caout" && z < 1.1 && z > -1 && alto < 0.12)) return null;
      return ({ Material: "chapa", Chrome: "cromo", calandre: "cromo", Vitre: "vidrio", "Op-avt": "faro", Rouge: "roja", Orange: "ambar", bLANC: "blanca", Caout: "goma", Insigne: "negro", Noir: /^Object_17$/.test(c.nodo) ? "goma" : "negro" })[c.nombre];
    },
    // El forro de abajo del capó, que tapaba el vano al abrirlo.
    cara: (es, x, y, z) => es === "goma" && z > 1.14 && z < 1.87 && Math.abs(x) < 0.64 && y > 0.4 && "nada",
    // [.., cuánto atrás va el fondo, cuánto se va para adelante por metro de alto]
    rejas: [[0.505, 0.494, 0.745, 2.128, 0.026, 0, 74, 0.0022, "cromo", 0.03, 0.18, 0.09], [0.5, 0.505, 0.735, 2.105, 0.03, 0, 0, 0, "reja", 0.02, 0.18], [0.34, 0.943, 0.957, 1.13, 0.02, 1, 40, 0.0035, "reja", 0.004, -6.5]],
  },
  // Fiat Argo 1.8, con el paquete deportivo que trae el modelo.
  argo: {
    L: 4, tris: 26000, asoma: 0.01, modo: ["Permissive"], fuera: /^(Interno|Badge|Placas|Disco|Tambor|Pisca|Bico|Roda|Parafusos)/,
    ruedas: [[0.755, 0.32, 1.17, 0.32], [0.755, 0.32, -1.345, 0.32]],
    es: (c) => {
      const x = Math.max(Math.abs(c.lo[0]), Math.abs(c.hi[0])), [, y, z] = c.medio;
      // Las letras (atrás y adentro del redondel de la trompa) y los limpiaparabrisas de adelante, que los pone el juego.
      if (/Metais|Lentes_sdr/.test(c.nombre) && ((x < 0.07 && z < -1.9) || (x < 0.05 && z > 1.9) || (z < -1.86 && y > 0.78 && y < 0.81))) return null;
      if (/Superiores/.test(c.nombre) && z > 0.8 && c.lo[1] > 1 && c.hi[1] < 1.08 && c.hi[0] - c.lo[0] < 0.7) return null;
      if (/Reflexivos/.test(c.nombre)) return z > 1.5 && y < 0.5 ? "faro" : null; // de lo de adentro de los faros, sólo los antiniebla
      return ({ Lataria: "chapa", Teto: "chapa", Aerofolio: "chapa", Colunas: "negro", Lentes_Vermelhas: "roja", Lentes: c.medio[2] < -1.4 ? "blanca" : c.medio[2] < 1 ? "ambar" : "faro", Vidro: "vidrio", Bottom: "negro", Escape_Hgt: "cromo",
      Fundo: "negro", Moldura_Parachoque: "metal", Metais: "cromo", Grade: "plastico", Plasticos_Superiores: "plastico", Plasticos_HGT: "plastico", Pneu: "goma" })[c.nombre.replace("_sdr", "")];
    },
    // El redondel de la trompa, sin las letras, quedaba vacío: un disco liso.
    discos: [[0.667, 1.9675, 0.042, 0.049, 0.07, 0.004, "metal"]],
    // El guiño de atrás, la mitad de afuera de la lente clara. Y la punta del panel del radiador, que se iba con el capó.
    corta: [[/blanca/, 0, 0.6], [/blanca/, 0, -0.6]],
    cara: (es, x, y, z) => es === "blanca" ? z < -1.4 && Math.abs(x) > 0.6 && "ambar" : es === "negro" && Math.abs(x) < 0.45 && y > 0.7 && z > 1.7 && z < 1.88 && "nada",
  },
  // Renault 9 (el modelo es el Broadway, el mismo auto hecho en Turquía).
  r9: {
    L: 4.06, tris: 16000, asoma: 0.004, fuera: /^(Interior|Seats|Plate)$/,
    ruedas: [[0.655, 0.28, 1.29, 0.28], [0.655, 0.28, -1.17, 0.28]],
    // Las ópticas de atrás son una sola pieza con el dibujo en la textura: se parten como las de verdad (roja abajo; arriba, ámbar afuera y blanca
    // adentro). Los guiños de adelante, la esquina.
    // El de adelante es un rectángulo por lado (así vino el de acá), con su marco negro. El paragolpes de atrás llega hasta el arco de la rueda: el
    // modelo dejaba ahí una punta de chapa. Y el hundido de la patente era una rampa que de costado hacía un triángulo oscuro: va al ras.
    corta: [[/faro/, 1, 0.594], [/faro/, 0, 0.505], [/faro/, 0, -0.505], ...[0.367, -0.367, 0.617, -0.617].map((v) => [/faro/, 0, v]), [/faro/, 1, 0.523], [/faro/, 1, 0.648], [/chapa/, 1, 0.435]],
    cara: (es, x, y, z, N) => es === "plastico" && z < -1.87 && Math.abs(x) < 0.45 && y < 0.7 && y > 0.5 && Math.abs(N[0]) > 0.7 ? "chapa" // el costado de las ópticas de atrás
      : es === "chapa" && z < -1.86 && Math.abs(x) < 0.4 && y > 0.51 && y < 0.69 && (N[1] > 0.3 || N[1] < -0.9) ? "nada"
      : es === "chapa" && z < -1.36 && y < 0.435 && Math.abs(x) > 0.5 ? "plastico"
      : es === "faro" && (z > 0 ? (Math.abs(x) > 0.63 ? "ambar" : (Math.abs(x) < 0.367 || Math.abs(x) > 0.617 || y < 0.523 || y > 0.648) && "negro") : y < 0.594 ? "roja" : Math.abs(x) > 0.505 ? "ambar" : "blanca"),
    tapas: [[[0.397, 0.512, -1.9545], [-0.397, 0.512, -1.9545], [-0.397, 0.682, -1.968], [0.397, 0.682, -1.968], "chapa"]],
    // El costado venía doblado en seco a la altura de la moldura y se veía como una franja más oscura: en el auto es una curva.
    alisa: (es, x, y, z, N) => {
      if (es !== "chapa" || Math.abs(N[0]) < 0.9 || y < 0.425 || y > 0.74 || z > 1.68) return null;
      const C = [[0.425, -0.19], [0.495, -0.12], [0.632, 0.02], [0.7, 0.13], [0.74, 0.17]], i = Math.max(1, C.findIndex(([h]) => y <= h)), [a, b] = [C[i - 1], C[i]];
      return [N[0], a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]), N[2]];
    },
    // Los limpiaparabrisas y el caño los arma el juego.
    es: (c) => c.nombre === "Plastic" && c.lo[1] > 0.83 && c.lo[2] > 0.86 && c.hi[2] < 0.95 ? null : c.nombre === "Metal" && c.medio[2] < 0 ? null
      : c.nombre === "Paint" && c.hi[1] - c.lo[1] < 0.02 && c.hi[1] < 0.46 ? "metal" // los filetes de los paragolpes
      : ({ Paint: "chapa", Plastic: "plastico", Metal: "metal", Lights: "faro", Mirror: "cromo", Window: "vidrio" })[c.nombre],
  },
  // Renault Duster, la primera (2011 a 2015): el modelo es la Dacia, que es la misma chapa con otra parrilla.
  duster: {
    // Sin el escudo de adelante ni el de atrás, y sin poner otro.
    L: 4.32, tris: 24000, asoma: 0.004, fuera: /^(sits_leather|interior|panel|brakes)$/, fueraNodo: /interior/,
    ruedas: [[0.785, 0.34, 1.332, 0.34], [0.785, 0.34, -1.342, 0.34]],
    es: (c) => {
      const x = Math.abs(c.medio[0]), y = c.medio[1], z = c.medio[2];
      if (c.nombre === "chrome" && x < 0.05 && Math.abs(z) > 1.8 && c.hi[0] - c.lo[0] < 0.25) return null;
      if (c.nombre === "black_plastic" && x < 0.045 && c.hi[1] - c.lo[1] < 0.02 && c.hi[0] - c.lo[0] < 0.02 && y < 1.3) return null; // las letras del escudo
      if (c.nombre === "black_plastic" && z > 0.85 && z < 1.4 && y > 1 && y < 1.12) return null; // los limpiaparabrisas
      if (c.nombre === "black_plastic" && z < -2 && y > 1.18 && y < 1.21) return "goma"; // el limpialuneta
      if (c.nombre === "glass") return /backlights/.test(c.nodo) ? "faro" : "vidrio";
      return ({ varnish: "chapa", black_plastic: "plastico", chrome: "cromo", metal: "metal", metal_dark: "metal", mirror_left: "cromo", mirror_right: "cromo", blinker_lamps: "ambar", back_blinkers: "ambar", front_lamps: "faro", brakelights_red: "roja", rearlights_white: "blanca" })[c.nombre];
    },
    // Las ópticas de atrás vienen en la misma pieza que las de adelante. El hueco del escudo se cierra siguiendo la parrilla: la barra
    // cromada, la ranura y la rejilla de un lado al otro, sin nada en el medio. Y el forro de adentro, que
    // pasaba en dientes por el borde de los vidrios, afuera.
    corta: [[/faro/, 1, 0.965], [/metal/, 0, 0.19], [/metal/, 0, -0.19], [/plastico/, 0, 0.19], [/plastico/, 0, -0.19]],
    // Los vidrios vienen dobles y los de adentro tapados a medias: sólo los que miran para afuera.
    cara: (es, x, y, z, N) => es === "vidrio" ? N[0] * x + N[1] * (y - 1) + N[2] * (z + 0.4) < 0 && "nada" : es === "faro" && z < -1.5 ? (y < 0.965 ? "blanca" : "roja") : (es === "metal" || es === "plastico") && Math.abs(x) < 0.089 && y > 0.757 && y < 0.905 && z > 2.03 ? "nada"
      : (es === "metal" || es === "plastico") && Math.abs(x) < 0.19 && y > (es === "metal" ? 0.775 : 0.822) && y < 0.8995 && z > 1.99 ? "nada"
      : es === "plastico" && y > (z > 0.6 ? 1.125 : 1.08) && y < 1.525 && z > -2.1 && z < 1 && Math.abs(x) < 0.8 - 0.4 * (y - 1.05) - (z > 0.2 ? 0.07 : 0.03) && "nada",
    tapas: [...tira(0.19, 6, [0.822, 2.087, 0.27], [0.85, 2.0765, 0.24], "metal"), ...tira(0.19, 6, [0.85, 2.0765, 0.24], [0.856, 2.053, 0.22], "metal"), ...tira(0.19, 6, [0.854, 2.053, 0.22], [0.9, 2.033, 0.2], "plastico"),
      ...tira(0.19, 6, [0.895, 2.035, 0.2], [0.9005, 2.0565, 0.2], "metal"), ...tira(0.12, 4, [0.9, 2.0558, 0.2], [0.9238, 2.0473, 0.3], "metal"), [[-0.1, 0.756, 2.06], [0.1, 0.756, 2.06], [0.1, 0.822, 2.05], [-0.1, 0.822, 2.05], "plastico"]],
  },
  // Renault 4 GTL. Del mismo autor que el Uno, pero acá cada parte es una pieza con número (Object_N) y las molduras son de "tela" roja.
  r4: {
    // Afuera: lo de adentro (volante, tablero, asientos, tapizados, espejo), la antena, los limpiaparabrisas, el caño y las llantas (los arma el
    // juego), las patentes con marco europeo, el motor, la suspensión, la chapita con letras de 2 cm y las dos rejillas (580 mil triángulos: rejas).
    L: 3.67, tris: 24000, fuera: /^(Tissu-2|Moket|compteur|Radio|Clock|material|Rouge_int|bLEU|jAUNE|Bleu)/,
    fueraNodo: /^Object_(5|1[5-8]|2[356]|3[56]|3[89]|4[0-37]|5[68]|6[4689]|7[56]|8[1568]|9[0-245]|1(0[0-9]|1[0-24578-9]|2[0135-9]|31|33|39|4[15]|5[3-9]|6[1-4])|97)$/,
    ruedas: [[0.65, 0.265, 1.305, 0.265], [0.65, 0.265, -1.085, 0.265]],
    // El filete del guardabarros de atrás venía a ras y la chapa simplificada lo tapaba de a pedazos.
    mueve: (c) => c.nodo === "Object_71" && [Math.sign(c.medio[0]) * 0.006, 0, -0.002],
    es: (c) => c.nodo === "Object_14" && c.medio[1] > 0.8 ? null : c.nombre === "Tissu-1" && c.hi[1] < 0.49 && Math.abs(c.medio[0]) > 0.7 ? "metal" : ({ Carros: "chapa", Noir: "plastico", Chrome: "cromo", Phare_avt: "faro", Cligno: "ambar", Cligoran: "ambar", Rouge: "roja", Vitre: "vidrio", Caoutchouc: "goma", Caout: "goma", Pneu: "goma", Blanc: "blanca", "Tissu-1": "plastico", Baguettes: "plastico" })[c.nombre],
    // Los restos de la parrilla y de la rejilla de abajo del parabrisas que quedan pegados a sus marcos.
    // Y el lado de adentro de los guardabarros, que asomaba claro arriba de la rueda.
    cara: (es, x, y, z, N) => (es === "chapa" && Math.abs(x) < 0.7 && N[0] * x < 0.3 * Math.abs(x) && N[2] < 0.6 && Math.hypot(y - 0.265, z - 1.305) < 0.43 && "negro") || es === "plastico" && ((Math.abs(x) < 0.36 && y > 0.58 && y < 0.78 && z > 1.6) || (Math.abs(x) < 0.3 && y > 0.97 && y < 1.035 && z > 0.5)) && "nada",
    rejas: [[0.372, 0.588, 0.774, 1.738, 0.004, 6, 21, 0.0035, "reja", 0.024], [0.5, 0.58, 0.782, 1.722, 0, 0, 0, 0, "plastico", 0.004], [0.3, 0.985, 1.028, 0.6, 0.01, 3, 24, 0.0028, "reja", 0.014]],
    // Atrás de la rejilla del parabrisas: desde adentro se veía para afuera.
    tapas: [[[-0.36, 0.96, 0.575], [0.36, 0.96, 0.575], [0.36, 1.045, 0.53], [-0.36, 1.045, 0.53], "chapa"]],
  },
};
