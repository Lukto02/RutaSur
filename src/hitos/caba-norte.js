// Fichas de la zona (formato en hitos.js). Los modelos, en caba-norte-modelos.js.
// Plantas, rumbos y coordenadas: OpenStreetMap (los números de vía van en cada fuente).
const CABA = "Ciudad de Buenos Aires";
/** Patas del Planetario: a `a` grados del frente, entre los radios r0 y r1. */
const pata = (a, r0, r1, w) => ({ x: ((r0 + r1) / 2) * Math.sin((a * Math.PI) / 180), z: (-(r0 + r1) / 2) * Math.cos((a * Math.PI) / 180), w, d: r1 - r0, giro: a });
export default [
  {
    id: "planetario", nombre: "Planetario Galileo Galilei", provincia: CABA, lat: -34.56965, lon: -58.411723, rumbo: 207, alto: 24, radio: 1300, mirador: [-34.570495, -58.41251],
    huella: [{ x: 0, z: 0, r: 28 }, { x: 0, z: -31, r: 9.5 }],
    choques: [{ x: 0, z: 0, r: 7 }, { x: 0, z: -14.5, w: 4.6, d: 17 }, ...[63, -63, 180].flatMap((a) => [pata(a, 14, 20, 8), pata(a, 20, 27, 4.6)]), { x: -6, z: -21, r: 1.6 }, { x: 6, z: -21, r: 1.6 }],
    fuente: "OSM vías 1224777740 (anillo, 34 m, 10 de alto), 1224777739 (cúpula, 23,4 m, 24 de alto) y las tres patas (1224777738, 1225006822 y 1225006823)",
  },
  {
    id: "floralis", nombre: "Floralis Genérica", provincia: CABA, lat: -34.581696, lon: -58.394001, rumbo: 209, alto: 23, radio: 1300, mirador: [-34.582606, -58.393991],
    huella: [{ x: 0, z: 0, r: 24 }], choques: [{ x: 0, z: 0, r: 22.6 }],
    fuente: "OSM vías 711393382 (estanque, 44 m) y 176336341 (isla, 18 m); 23 m de alto, 32 abierta y pétalos de 13 × 7 m, de memoria de la ficha de la obra",
  },
  {
    id: "espanoles", nombre: "Monumento de los Españoles", provincia: CABA, lat: -34.57494, lon: -58.415025, rumbo: 209, alto: 24.5, radio: 1300, mirador: [-34.57532, -58.41511],
    huella: [{ x: 0, z: 0, r: 18 }], choques: [{ x: 0, z: 0, r: 17.2 }],
    fuente: "OSM vía 711146386 (base de 10,1 × 11,9 m); 24,5 m de alto con la figura de arriba (Kiddle)",
  },
  {
    id: "puente-rosedal", nombre: "Puente Blanco del Rosedal", provincia: CABA, lat: -34.56977, lon: -58.417903, rumbo: 332.7, alto: 5.8, radio: 700, plano: false, mirador: [-34.569318, -58.418222],
    huella: [{ x: 0, z: 0, w: 7, d: 34 }], choques: [{ x: 0, z: 0, w: 5.8, d: 31.6 }],
    fuente: "OSM vías 463188319 (tablero, 18,4 m), 52527423 y 463188318 (escaleras); lo demás, por fotos",
  },
  {
    id: "arco-chino", nombre: "Arco del Barrio Chino", provincia: CABA, lat: -34.556353, lon: -58.451564, rumbo: 324.8, alto: 11.3, radio: 600, mirador: [-34.556137, -58.451749],
    huella: [{ x: 0, z: -0.5, w: 15, d: 10 }], choques: [-1, 1].flatMap((s) => [{ x: s * 4.7, z: 0, w: 1.7, d: 1.9 }, { x: s * 4.9, z: -3.4, w: 1.1, d: 1.5 }]),
    fuente: "11 m de alto (Argentina.travel e Interpatagonia); el lugar, por los dos leones (OSM nodos 4344517692 y 4344517693); el ancho, por fotos",
  },
  {
    id: "facultad-derecho", nombre: "Facultad de Derecho", provincia: CABA, lat: -34.582649, lon: -58.391959, rumbo: 208.9, alto: 27.5, radio: 1600, cerca: 230, mirador: [-34.583327, -58.392413],
    huella: [{ x: 0, z: 21, w: 131, d: 84 }, { x: 0, z: 65, w: 110, d: 7 }, { x: 0, z: -39, w: 78, d: 37 }],
    // Entre la escalinata y el edificio queda libre el paso de la calle interna (z -35 a -27).
    choques: [{ x: 0, z: 21, w: 129, d: 82 }, { x: 0, z: 65, w: 109, d: 6.4 }, { x: 0, z: -46, w: 77, d: 22 }, { x: 0, z: -21, w: 98, d: 5 }],
    fuente: "OSM relación 18164209 (planta) y vías 1324007608 a 1324007621 (14 columnas cada 5 m, 20 de alto), 1324007701 y 1324007702 (24 y 26,5 m)",
  },
  {
    id: "monumental-river", nombre: "Estadio Monumental", provincia: CABA, lat: -34.5453, lon: -58.449734, rumbo: 10.4, alto: 38, radio: 2500, cerca: 420, mirador: [-34.545016, -58.451124],
    huella: [{ x: 0, z: 0, w: 210, d: 90 }, { x: 0, z: 0, w: 190, d: 130 }, { x: 0, z: 0, w: 160, d: 170 }, { x: 0, z: 0, w: 120, d: 218 }, { x: 0, z: 0, w: 62, d: 253 }, { x: 121, z: 0, w: 33, d: 54 }, ...[[107, -45], [107, 43], [-52, -112], [54, -110], [-54, 112], [58, 110]].map(([x, z]) => ({ x, z, r: 6 }))],
    choques: [{ x: 0, z: 0, w: 207, d: 60 }, { x: 0, z: 0, w: 188, d: 110 }, { x: 0, z: 0, w: 156, d: 166 }, { x: 0, z: 0, w: 112, d: 212 }, { x: 0, z: 0, w: 54, d: 246 }, { x: 122, z: 0, w: 30, d: 52 }, ...[[107, -45], [107, 43], [-52, -112], [54, -110], [-54, 112], [58, 110]].map(([x, z]) => ({ x, z, r: 5.6 }))],
    fuente: "OSM relación 1646999 (óvalo de 208 × 252 m, 33 de alto); las bandas y las torres, por fotos aéreas de Commons anteriores a la obra de 2023",
  },
  {
    id: "biblioteca-nacional", nombre: "Biblioteca Nacional", provincia: CABA, lat: -34.584392, lon: -58.397965, rumbo: 226.4, alto: 36, radio: 1300, mirador: [-34.584914, -58.397967],
    huella: [{ x: 0, z: 0, w: 41, d: 71 }],
    choques: [...[-1, 1].flatMap((x) => [-1, 1].map((z) => ({ x: x * 11, z: z * 17.5, w: 4.8, d: 7.5 }))), { x: 0, z: 0, w: 16, d: 29 }, { x: 8.6, z: 10, w: 3, d: 3 }],
    fuente: "OSM vía 18514760 (70,7 × 41 m); las alturas, a ojo por fotos: no hay un dato publicado",
  },
  {
    id: "basilica-lujan", nombre: "Basílica de Luján", provincia: "Buenos Aires", lat: -34.564351, lon: -59.121366, rumbo: 18.9, alto: 106, radio: 2500, cerca: 330, mirador: [-34.563026, -59.120255],
    huella: [{ x: 0, z: 1, w: 44, d: 78 }, { x: 0, z: 28, w: 70, d: 24 }, { x: 0, z: 44, r: 23 }, { x: -4.5, z: -116, w: 95, d: 148 }, { x: -73.6, z: -90, w: 7.5, d: 77 }, { x: 60.8, z: -89.5, w: 7.6, d: 70 }],
    choques: [{ x: 0, z: -4, w: 43, d: 68 }, { x: 0, z: 28, w: 62, d: 19 }, { x: 0, z: 44, r: 21.5 }, { x: -74.2, z: -90, w: 6.5, d: 76.4 }, { x: 61.4, z: -89.5, w: 6.5, d: 69.4 }, ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => ({ x: -4.5 + s * 40, z: -60 - i * 34, r: 0.2 })))],
    fuente: "106 m de torres, 104 de largo, 42 de frente y 68,5 de crucero (campaners.com, La Nación); OSM vía 186577050 (planta) y 48926251 (plaza)",
  },
  {
    id: "catedral-san-isidro", nombre: "Catedral de San Isidro", provincia: "Buenos Aires", lat: -34.467165, lon: -58.509144, rumbo: 297.6, alto: 68.65, radio: 1800, mirador: [-34.467179, -58.509644],
    huella: [{ x: 0, z: -1, w: 24.5, d: 78 }, { x: 0, z: 8, w: 28, d: 12 }],
    choques: [{ x: 0, z: -31.4, w: 11, d: 11 }, { x: 0, z: -12, w: 22.5, d: 33 }, { x: 0, z: 8, w: 27, d: 10.5 }, { x: 0, z: 24.4, w: 23.6, d: 23.8 }],
    fuente: "60 m de largo, 18,5 de ancho, 29 de crucero y 68,65 de torre (P. Oeyen, La Catedral de San Isidro); OSM vía 129970084 y sus partes",
  },
];
