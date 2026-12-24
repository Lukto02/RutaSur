// Puerto Madero: los docks de ladrillo, las grúas del muelle, los veleros del dique 4 y la Fragata Sarmiento (formato en hitos.js).
// Es una regla más que un lugar: los docks son todos iguales (cuatro pisos, unos 27 m de fondo, 94 a 117 de largo, uno atrás de
// otro contra el agua) y salen de esta tabla. La huella pide 14 m más del lado del agua: el contorno de satélite es más ancho y
// recortado al ras dejaba una tira de casa de dos pisos pegada al dock. Plantas y puntos de OpenStreetMap (© colaboradores, ODbL);
// el primero del dique 2 no está en la consulta y va a la misma distancia que los demás. La huella de la fragata: el satélite la tomó por un
// edificio de seis pisos en el medio del agua.
const provincia = "Ciudad de Buenos Aires",
  M = 111320,
  K = 91630; // metros por grado de longitud
// [lat, lon, largo, fondo, piel]: ladrillo, o el del dique 3 revestido en hormigón claro.
const DOCKS = [
  [-34.600105, -58.367201, 116, 27], [-34.601427, -58.367056, 116, 27], [-34.602739, -58.366909, 117, 27], [-34.604055, -58.366745, 117, 29],
  [-34.606436, -58.366488, 94, 26.5], [-34.60756, -58.36637, 105, 27.5], [-34.609799, -58.366106, 94, 26.4], [-34.610924, -58.365972, 96, 29.5, 1],
  [-34.613204, -58.365765, 113, 27], [-34.614439, -58.365622, 113, 27], [-34.615674, -58.365479, 113, 27], [-34.616881, -58.365415, 106, 40], [-34.621505, -58.364824, 115, 25.6],
];
const GRUAS = [
  [-34.61033, -58.36578], [-34.60697, -58.36615], [-34.61626, -58.36509], [-34.61752, -58.36337], [-34.61963, -58.36472], [-34.60486, -58.36508], [-34.60484, -58.3648],
  [-34.6117, -58.36429], [-34.61168, -58.36401], [-34.6094, -58.36405], [-34.62209, -58.36445], [-34.60533, -58.36451], [-34.6138, -58.36538], [-34.60073, -58.36687], [-34.60338, -58.36657],
];
const AGUA = 19.4; // el pelo de agua de los diques: NIVEL (centro.js) menos BAJA_CENTRO (agua.js)
const lejos = (lat, lon, m) => [lat, +(lon - m / K).toFixed(6)];
export default [
  ...DOCKS.map(([lat, lon, w, d, piel = 0], i) => ({
    id: "dock-" + (i + 1), nombre: "Docks de Puerto Madero", menu: false, provincia, lat, lon, rumbo: 265, alto: 19, radio: 1100, cerca: 125, mirador: lejos(lat, lon, 40),
    talud: 4, dock: { w, d, piel }, huella: [{ x: 0, z: 7, w: w + 4, d: d + 15 }], choques: [{ x: 0, z: 0, w, d }], fuente: "OSM (planta, 4 pisos); reparto del frente, fotos de Commons",
  })),
  ...GRUAS.map(([lat, lon], i) => ({
    id: "grua-madero-" + (i + 1), nombre: "Grúa de Puerto Madero", menu: false, provincia, lat, lon, rumbo: i % 3 ? 85 : 265, alto: 26, radio: 700, cerca: 110, mirador: lejos(lat, lon, 40),
    plano: false, giro: ((i * 47) % 60) - 30, choques: [{ x: 0, z: 0, w: 5.4, d: 5 }], fuente: "OSM (portal_crane); forma, fotos de Commons",
  })),
  { id: "veleros-madero", nombre: "Yacht Club Puerto Madero", menu: false, provincia, lat: -34.60172, lon: -58.36612, rumbo: 265, alto: 14, radio: 700, cerca: 230, mirador: [-34.60172, -58.3667], plano: false, nivel: AGUA, fuente: "OSM w26190623 (marina del dique 4)" },
  { id: "fragata-sarmiento", nombre: "Fragata Sarmiento", provincia, lat: -34.60893, lon: -58.36566, rumbo: 355, alto: 36, radio: 1100, cerca: 200, mirador: [-34.60893, -58.36661], plano: false, nivel: AGUA, huella: [{ x: 0, z: 0, w: 22, d: 96 }], choques: [{ x: 0, z: 0, w: 13, d: 80 }], fuente: "OSM w173065810 (81 m de eslora con el bauprés, 13,3 de manga); fotos de Commons" },
];
