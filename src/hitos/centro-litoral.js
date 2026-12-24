// Fichas de la zona (formato en hitos.js). Los modelos, en centro-litoral-modelos.js. Plantas y rumbos: OpenStreetMap.
import { cotaDe } from "../calles/puentes-grandes.js";
export default [
  {
    id: "bandera", nombre: "Monumento Nacional a la Bandera", provincia: "Santa Fe", lat: -32.947828, lon: -60.629786, rumbo: 104.5, alto: 70, radio: 2200, cerca: 260,
    mirador: [-32.94693, -60.630502],
    huella: [{ x: 0, z: 2, w: 31, d: 44 }, { x: 0, z: 71, w: 46.5, d: 94 }],
    choques: [{ x: 0, z: 5, w: 30, d: 37 }, { x: 0, z: -16, w: 6, d: 7 }, { x: 0, z: 68, w: 42, d: 57 }, { x: 0, z: 107.5, w: 45, d: 21 }, { x: 1.8, z: -59.6, r: 0.5 }, ...[-22, 22].flatMap((x) => [25, 31.2, 37.4].map((z) => ({ x, z, r: 0.2 })))],
    fuente: "OSM (vías 238911535, 239013389, relación 5295124: torre de 70 m, propileo de 17 m); fotos de Wikimedia Commons",
  },
  {
    id: "catedral-la-plata", nombre: "Catedral de La Plata y Plaza Moreno", provincia: "Buenos Aires", lat: -34.922811, lon: -57.956102, rumbo: 43, alto: 112, radio: 2500, cerca: 280,
    mirador: [-34.921214, -57.956481],
    huella: [{ x: 0, z: 5, w: 54, d: 126 }, { x: 0, z: 6.8, w: 78, d: 26 }],
    choques: [{ x: 0, z: 8, w: 47, d: 112 }, { x: 0, z: 6.8, w: 75, d: 19 }, { x: 19.75, z: -44.5, w: 14, d: 14 }, { x: -19.75, z: -44.5, w: 14, d: 14 }, { x: 0, z: -51.5, w: 24, d: 6 }],
    fuente: "OSM (vía 119950663 y sus partes); torres de 112 m, 120 × 76 m (varias fuentes); fotos de Wikimedia Commons",
  },
  {
    id: "casino-mar-del-plata", nombre: "Casino, Hotel Provincial y lobos marinos", provincia: "Buenos Aires", lat: -38.00523, lon: -57.5415, rumbo: 77, alto: 25, radio: 1800, cerca: 330,
    mirador: [-38.00605, -57.542207],
    huella: [
      { x: 7, z: 17, w: 72, d: 98 }, { x: -72, z: 22, w: 54, d: 62 }, { x: -118, z: 12, w: 46, d: 78, giro: 16 }, { x: -158, z: -2, w: 44, d: 66, giro: 25 }, { x: -193, z: -18, w: 38, d: 60, giro: 30 },
      { x: 74, z: 20, w: 40, d: 66, giro: -20 }, { x: 112, z: 0, w: 46, d: 76, giro: -28 }, { x: 150, z: -22, w: 46, d: 80, giro: -36 }, { x: 188, z: -48, w: 46, d: 56, giro: -42 },
    ],
    choques: [
      { x: -37, z: 26.5, w: 20, d: 78, giro: -1 }, { x: -72, z: 22, w: 52, d: 58, giro: 6 }, { x: -118, z: 11, w: 44, d: 72, giro: 16 }, { x: -158, z: -2, w: 40, d: 62, giro: 25 }, { x: -193, z: -19, w: 34, d: 52, giro: 30 },
      { x: 51, z: 26, w: 16, d: 78, giro: 2 }, { x: 74, z: 20, w: 34, d: 60, giro: -20 }, { x: 112, z: -1, w: 42, d: 70, giro: -28 }, { x: 150, z: -21, w: 42, d: 76, giro: -36 }, { x: 188, z: -49, w: 42, d: 50, giro: -42 },
      { x: -36.6, z: -31.7, w: 5.4, d: 13 }, { x: 36.6, z: -31.7, w: 5.4, d: 13 },
    ],
    fuente: "OSM (vías 26150349 y 26150351); lobos de 6 × 13 m (argentina.gob.ar, Escultura - Lobos marinos); alturas estimadas de fotos de Wikimedia Commons",
  },
  {
    id: "puente-rosario-victoria", nombre: "Puente Rosario-Victoria", provincia: "Santa Fe", lat: -32.870121, lon: -60.685593, rumbo: 81.1, nivel: cotaDe("rosario-victoria"), alto: 130, radio: 2500, cerca: 450, plano: false,
    mirador: [-32.870525, -60.688336],
    choques: [-1, 1].flatMap((s) => [-175, 175].map((z) => ({ x: s * 14.4, z, w: 3, d: 6 }))),
    fuente: "Es Wikipedia y La Nación (luz de 350 m, tramo atirantado de 608 m, pilones de 126 m sobre el agua); OSM (pilares 368369442 y 368369457)",
  },
  {
    id: "puente-mitre", nombre: "Puente Zárate-Brazo Largo: Bartolomé Mitre", provincia: "Buenos Aires", lat: -34.103256, lon: -59.002597, rumbo: 13.5, nivel: cotaDe("mitre"), alto: 122, radio: 2500, cerca: 450, plano: false,
    mirador: [-34.10726, -59.00375],
    choques: [-1, 1].flatMap((s) => [-165, 165].map((z) => ({ x: 0.2 + s * 14.8, z, w: 3.6, d: 6 }))),
    fuente: "Es Wikipedia (330 m de luz, torres a 122 m del agua, 50 m de altura libre); OSM (vía 1135991343); proporciones de fotos de Wikimedia Commons",
  },
  {
    id: "puente-urquiza", nombre: "Puente Zárate-Brazo Largo: Justo José de Urquiza", provincia: "Entre Ríos", lat: -33.910135, lon: -58.884973, rumbo: 61.1, nivel: cotaDe("urquiza"), alto: 122, radio: 2500, cerca: 450, plano: false,
    mirador: [-33.9121, -58.88927],
    choques: [-1, 1].flatMap((s) => [-165, 165].map((z) => ({ x: -1 + s * 14.8, z, w: 3.6, d: 6 }))),
    fuente: "Igual que el Mitre; pilones de OSM (vías 825055398 y 825055399)",
  },
  {
    id: "puente-colgante", nombre: "Puente Colgante Ing. Marcial Candioti", provincia: "Santa Fe", lat: -31.640085, lon: -60.681181, rumbo: 103.9, alto: 41, radio: 1800, cerca: 300, plano: false,
    mirador: [-31.639814, -60.682464],
    choques: [-1, 1].flatMap((s) => [-77.2, 77.2].map((z) => ({ x: s * 5.8, z, w: 1.6, d: 3.2 }))),
    fuente: "Luz central de 153,7 m y 295 m de largo (ficha de la rehabilitación, mepandco.com.ar); OSM (vía 66986314); altura de las torres, de fotos",
  },
  {
    id: "arco-de-cordoba", nombre: "Arco de Córdoba", provincia: "Córdoba", lat: -31.438232, lon: -64.128512, rumbo: 151.8, alto: 21, radio: 1000, cerca: 180,
    mirador: [-31.438804, -64.128116],
    huella: [{ x: 0, z: 0, w: 23, d: 9.5 }],
    choques: [{ x: -7.1, z: 0, r: 3.25 }, { x: 7.1, z: 0, r: 3.25 }],
    fuente: "Torres de 6 m de diámetro y 18,6 m de alto (Es Wikipedia); OSM (relación 13797670)",
  },
  {
    id: "catedral-cabildo-cordoba", nombre: "Catedral y Cabildo de Córdoba", provincia: "Córdoba", lat: -31.41667, lon: -64.184633, rumbo: 110, alto: 39, radio: 1300, cerca: 230,
    mirador: [-31.417213, -64.184022],
    huella: [{ x: 14, z: 6.5, w: 32, d: 78 }, { x: -7.8, z: 9.5, w: 13, d: 72 }, { x: -56.3, z: -9.5, w: 65, d: 48 }, { x: -26.9, z: -96.7, w: 9, d: 9 }],
    choques: [{ x: 13.9, z: 8.8, w: 31.5, d: 73 }, { x: -7.8, z: 17, w: 12.6, d: 56 }, { x: -4, z: -18.6, w: 5, d: 15.6 }, { x: -56.3, z: -9.5, w: 64, d: 47 }, { x: -26.9, z: -96.7, w: 6, d: 7 }],
    fuente: "OSM (vía 1149552632 y sus partes, relación 14325072); alturas estimadas de fotos de Wikimedia Commons",
  },
  {
    id: "faro-bicentenario", nombre: "Faro del Bicentenario", provincia: "Córdoba", lat: -31.428424, lon: -64.18205, rumbo: 0, alto: 102, radio: 2500, cerca: 260,
    mirador: [-31.428187, -64.183787],
    huella: [{ x: 0, z: 0, r: 8.5 }],
    choques: [{ x: 0, z: 0, r: 4.2 }],
    fuente: "Es Wikipedia y Cadena 3 (80 m de hormigón y 22 de mástil); OSM (vías 417139372 y 1118710330)",
  },
  {
    id: "cucu-carlos-paz", nombre: "Reloj Cucú", provincia: "Córdoba", lat: -31.4153, lon: -64.503091, rumbo: 212, alto: 8.4, radio: 500, cerca: 110,
    mirador: [-31.415707, -64.503313],
    huella: [{ x: 0, z: 0.2, r: 3.6 }],
    choques: [{ x: 0, z: 0, w: 2.7, d: 2.5 }, { x: 0, z: 2.9, w: 7, d: 0.7 }],
    fuente: "7,5 m de alto y esfera de ~1,4 m (Cadena 3, La Jornada Web, Tripin); OSM (nodo 11356833105)",
  },
  {
    id: "torreon-del-monje", nombre: "Torreón del Monje", provincia: "Buenos Aires", lat: -38.008003, lon: -57.53333, rumbo: 208, alto: 18, radio: 1200, cerca: 180,
    mirador: [-38.008416, -57.532954],
    huella: [{ x: 1.4, z: -1.2, w: 36.4, d: 24 }],
    choques: [{ x: -9.4, z: -1.4, w: 14.2, d: 20.8 }, { x: 11.6, z: 0.2, w: 15.6, d: 18 }, { x: 1, z: -0.4, w: 8, d: 16.4 }, { x: 10, z: -10.8, w: 11, d: 2.6 }],
    fuente: "OSM (vía 156359179); alturas estimadas de fotos de Wikimedia Commons",
  },
];
