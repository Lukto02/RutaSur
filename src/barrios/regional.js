// Estilos regionales: qué arquitectura y qué calle tiene cada ciudad y región de la Argentina.
// Ningún dato de mapa dice que una casa de Mar del Plata es un chalet de piedra o que en Comodoro
// las casas son de chapa de colores: sale de dónde está. `regional(lat, lon)` devuelve la mezcla de
// estilos del lugar (con transición suave entre regiones: en el borde las casas de una y otra se
// mezclan, no hay un corte) y los parámetros de la calle ya mezclados. `houseStyle` elige el estilo
// de cada casa con su semilla, pesado por la mezcla, y `houseLook` lo baja a decisiones concretas
// (color, techo, franja de la pared, galería, balcón…) que lee suburb.js.
//
// Sin three ni document: lo usan las pruebas (regional.test.js). Las piezas 3D están en
// regional-piezas.js.

import { techoAt } from "../mapa/censo.js";

// Hash determinista (mismo que `trait` de suburb.js, con otra sal): un número de 0 a n-1.
export const pick = (seed, salt, n) => (Math.imul(seed ^ (salt * 0x9e3779b9), 0x85ebca6b) >>> 7) % n;
const unit = (seed, salt) => pick(seed, salt, 100000) / 100000;
// Elige de una lista [[valor, peso], ...] con un número de 0 a 1.
function weighted(list, u) {
  let total = 0;
  for (const [, w] of list) total += w;
  let x = u * total;
  for (const [v, w] of list) if ((x -= w) < 0) return v;
  return list[list.length - 1][0];
}

// ---------------------------------------------------------------------------------------------
// Estilos. Colores en sRGB (hex). Pesos relativos.
// - walls: color de la pared [[hex, peso]]; roofs: color del techo sin medir en la ortofoto.
// - pitched: probabilidad de techo inclinado en una casa baja sin techo medido; steep: cuánto más
//   empinado que el de siempre (1); flat: probabilidad de pasar a losa un techo medido inclinado
//   que el clasificador dio dudoso (no se usa para bajar lo medido).
// - fronts: pesos de las seis franjas de frente del atlas (frentes.js): portón, rejas, chorizo,
//   ventanal y portón de chapa, cochera abierta, portón con persiana.
// - material: [[nombre, peso]] de la pared en las casas de hasta dos pisos: "revoque" (el atlas
//   de siempre) o una franja del atlas regional (regional-piezas.js): "piedra" (piedra Mar del
//   Plata), "colonial", "adobe", "chapa" (acanalada), "madera" (alpina, zócalo de piedra),
//   "italiano" (frente italianizante con molduras), "mixta" (revoque con zócalo, esquineros y marcos
//   de piedra Mar del Plata).
// - chalet: probabilidad de que una casa baja de cuatro lados sea chalet: una planta (la de abajo de
//   lo medido: el alto medido llega a la cumbrera) con techo de teja siempre inclinado (suburb.js).
// - galeria: casa baja con galería de columnas sobre el frente; recova: local con recova (NEA);
//   balcon: balcón colonial de madera en las de dos pisos; cornisa: cornisa saliente y
//   balaustrada en el pretil; chimenea; molduras: pilastras, imposta entre pisos, zócalo y, de
//   cerca, marcos de las ventanas de arriba en relieve (regional-piezas.js; casas de losa).
// - calle: vereda (color), cordon (alto del cordón en m), cerco: { hedge (ligustro), alto [min,
//   max], colores de reja o muro bajo }.
//   Además, opcionales: pasto (franja de pasto junto al cordón), amarillo (cordón pintado en las esquinas), raya (línea
//   central en las calles), banquina (lotes de calle de barrio sin vereda, con pasto o ripio hasta el cerco), abierto (lotes sin
//   cerco), valla (cercos de varas de madera). De 0 a 1. franja: color de la tierra o el pasto junto al cordón.
// - arbolado: especies de vereda (nombres de foliage.js) para quien elija los árboles (gráficos).
// - bajo: qué parte de las casas de "dos pisos" es de uno alto (el alto del satélite se pasa en los pueblos de adobe).
// - vidriera: qué parte de los comercios de una casa baja tiene vidriera (el resto, la puerta de siempre y un letrero);
//   rustico: sin aire acondicionado en el frente; farol: farol de pared; parral: qué parte de las galerías es un parral.
export const ESTILOS = {
  // Capital y primer cordón: casa chorizo, PH, edificios de los 60-70 entre medianeras, petit
  // hôtel. Revoque símil piedra, grises, ocres y rosas viejos; azoteas.
  capital: {
    walls: [[0xd9d0c1, 4], [0xc4bdb1, 3], [0xece6da, 3], [0xe2cfa6, 2], [0xd8b6a5, 2], [0xc9cfcf, 1], [0xc7906f, 1], [0xb9ada0, 2]],
    roofs: [0x8e8780, 0x9a5a40, 0x77736d],
    pitched: 0.06,
    steep: 1,
    fronts: [1, 3, 6, 1, 1, 1],
    material: [["revoque", 5], ["italiano", 4]],
    galeria: 0,
    cornisa: 0.55,
    molduras: 0.6,
    calle: { vereda: 0xc9c2b3, cordon: 0.15, cerco: { hedge: 0.05, alto: [1.6, 2.1], colores: [0x2b2d2e, 0x3a3e40, 0xd4cdbb] } },
    arbolado: [["fresno", 40], ["platano", 25], ["tipa", 20], ["jacaranda", 15]],
  },
  // Conurbano de clase media: chalets californianos de teja, cocheras, ligustros, rejas bajas.
  conurbano: {
    walls: [[0xf1ece2, 4], [0xe6d6bb, 3], [0xdfb79a, 2], [0xc9c0b3, 2], [0xe8d29a, 1], [0xd6dfc8, 1], [0xb0705a, 1]],
    roofs: [0xa4492f, 0x8f3d27, 0xb4583a, 0x6b625a],
    pitched: 0.45,
    steep: 1,
    fronts: [3, 1, 0.5, 2, 3, 2],
    material: [["revoque", 8], ["ladrillo", 1.5]],
    galeria: 0.06,
    cornisa: 0,
    calle: { vereda: 0xb4afa4, cordon: 0.15, cerco: { hedge: 0.55, alto: [0.9, 1.4], colores: [0xd4cdbb, 0xb69d84, 0x2f3335, 0xffffff] } },
    arbolado: [["fresno", 45], ["platano", 15], ["paraiso", 15], ["jacaranda", 10], ["tipa", 15]],
  },
  // Pueblo pampeano: casas bajas sobre la línea con galería, frentes de pretil, chapa atrás.
  pampeano: {
    walls: [[0xf2eee5, 5], [0xeee0bf, 3], [0xe3c98e, 2.5], [0xd2dac2, 1.5], [0xc9d9dd, 1.5], [0xe0b6a4, 2], [0xd9cdb8, 3], [0xb9ac98, 2]],
    roofs: [0x8e9295, 0xa4492f, 0x7c8084, 0x9d4a32],
    pitched: 0.2,
    steep: 0.9,
    fronts: [1, 3, 4, 1, 1, 1],
    // "campo": el ladrillo asentado en barro, sin revocar, con pilastras y cornisa (Areco, Carhué, los pueblos de estación).
    material: [["revoque", 5], ["italiano", 2.5], ["campo", 2.4]],
    galeria: 0.3,
    cornisa: 0.45,
    vidriera: 0.7,
    calle: { vereda: 0xbab2a5, cordon: 0.17, amarillo: 0.6, cerco: { hedge: 0.3, alto: [1.0, 1.5], colores: [0xf0ece2, 0x2f3335, 0xd4cdbb] } },
    arbolado: [["fresno", 30], ["paraiso", 25], ["platano", 15], ["tipa", 15], ["jacaranda", 15]],
  },
  // Mar del Plata y la costa: chalet marplatense de piedra Mar del Plata con techo de teja; pinos.
  costa: {
    walls: [[0xf2ede2, 4], [0xe9dfc9, 3], [0xddd2bd, 2], [0xf5f2ea, 2]],
    roofs: [0x9c4128, 0x7a3424, 0xb0532f, 0x5b3a2e],
    pitched: 0.75,
    steep: 1.25,
    fronts: [2, 3, 1, 1, 2, 1],
    material: [["piedra", 3], ["mixta", 4], ["revoque", 3]],
    chalet: 0.8,
    galeria: 0.08,
    cornisa: 0,
    chimenea: 0.35,
    calle: { vereda: 0xbcb5a8, cordon: 0.16, cerco: { hedge: 0.5, alto: [0.8, 1.3], colores: [0xb79e7c, 0x9c8a70, 0xf0ece2] } },
    arbolado: [["pino", 40], ["fresno", 25], ["platano", 20], ["tipa", 15]],
  },
  // Centro de Córdoba: denso y alto; casas de los barrios viejos con pretil y algo italianizante.
  cordoba: {
    walls: [[0xe9e2d4, 4], [0xd9cbb0, 3], [0xe3c999, 2], [0xc9b8a2, 2], [0xd8a98c, 1], [0xc4c8c6, 2]],
    roofs: [0x8a8580, 0xa4492f, 0x6f6a64],
    pitched: 0.12,
    steep: 1,
    // (Tanda 5) Más casa chorizo con zaguán y frente italianizante con cornisa (Alberdi, San Vicente,
    // General Paz): antes 2 de cada 10 frentes eran chorizo.
    fronts: [1, 3, 4, 1, 1, 1],
    material: [["revoque", 4], ["italiano", 3]],
    galeria: 0.04,
    cornisa: 0.45,
    molduras: 0.5,
    calle: { vereda: 0xbdb6a8, cordon: 0.16, cerco: { hedge: 0.15, alto: [1.4, 1.9], colores: [0x2f3335, 0xd4cdbb] } },
    arbolado: [["platano", 22], ["fresno", 26], ["siempreverde", 18], ["olmo", 10], ["paraiso", 10], ["pelado", 6], ["jacaranda", 8]],
  },
  // Rosario: arquitectura de principios del siglo XX, frentes italianizantes, cornisas, ladrillo.
  rosario: {
    walls: [[0xd8cbb4, 4], [0xcdb89a, 3], [0xe0d3bd, 3], [0xb9a48a, 2], [0xc98f6d, 1], [0xbfb8ab, 2]],
    roofs: [0x86807a, 0x9a5a40],
    pitched: 0.06,
    steep: 1,
    fronts: [1, 3, 5, 1, 1, 1],
    // (Tanda 7) Echesortu: casi todo frente italianizante, y el de revoque también con molduras.
    material: [["italiano", 7], ["revoque", 3]],
    galeria: 0,
    cornisa: 0.75,
    molduras: 0.9,
    calle: { vereda: 0xc2bbab, cordon: 0.16, cerco: { hedge: 0.1, alto: [1.6, 2.0], colores: [0x2b2d2e, 0xd4cdbb] } },
    arbolado: [["platano", 30], ["fresno", 30], ["tipa", 20], ["jacaranda", 20]],
  },
  // Santa Fe y Paraná: casonas italianizantes, galerías, el río.
  litoral: {
    walls: [[0xeee6d6, 4], [0xe5d3ae, 3], [0xd7c3a4, 2], [0xcfd7c6, 2], [0xe6c7b4, 2]],
    roofs: [0x8e9295, 0xa4492f, 0x86807a],
    pitched: 0.15,
    steep: 1,
    fronts: [1, 3, 4, 1, 1, 1],
    material: [["italiano", 4], ["revoque", 5]],
    galeria: 0.15,
    cornisa: 0.45,
    molduras: 0.4,
    calle: { vereda: 0xbcb4a6, cordon: 0.17, cerco: { hedge: 0.25, alto: [1.2, 1.7], colores: [0x2f3335, 0xf0ece2] } },
    arbolado: [["fresno", 25], ["tipa", 20], ["lapacho", 20], ["jacaranda", 20], ["paraiso", 15]],
  },
  // Mendoza y San Juan: casas bajas antisísmicas, losa, ladrillo visto, rejas; veredas anchas con
  // acequia (world.js / barrio.js ya la ponen por región) y túnel de plátanos y moreras.
  cuyo: {
    walls: [[0xf1ece1, 4], [0xe7dcc6, 3], [0xd9c6a6, 2], [0xb8785a, 2], [0xd5d7cd, 2], [0xe3cfa3, 1]],
    roofs: [0x9c4f35, 0x8a8580, 0xa4512f, 0x76726c],
    pitched: 0.18,
    steep: 0.8,
    fronts: [1, 4, 2, 1, 2, 1],
    material: [["revoque", 7], ["ladrillo", 3]],
    galeria: 0.12,
    cornisa: 0.1,
    calle: { vereda: 0xb8afa3, cordon: 0.17, cerco: { hedge: 0.15, alto: [1.5, 2.0], colores: [0x2f3335, 0x3a3e40, 0xd4cdbb] } },
    // Censo de Unicipio (2018): morera 42 %, plátano 21 %, fresno europeo 19 %.
    arbolado: [["morera", 42], ["platano", 21], ["fresno", 20], ["paraiso", 7], ["acacia", 6], ["alamo", 4]],
  },
  // NOA (Salta, Jujuy, Tucumán, Catamarca): colonial, paredes blancas, rejas, balcones de madera,
  // teja colonial; Salta con veredas y cordones altos (en su ancla), Tucumán con naranjos.
  noa: {
    walls: [[0xf4f0e7, 6], [0xf8f5ee, 4], [0xeadcc0, 2], [0xe9d9a8, 1], [0xe8cfc0, 1], [0xd8d2c0, 2]],
    roofs: [0xa4512f, 0x8e4027, 0xb3633b],
    pitched: 0.35,
    steep: 0.85,
    fronts: [1, 3, 6, 1, 1, 1],
    material: [["colonial", 5], ["revoque", 5], ["ladrillo", 1.5]],
    galeria: 0.12,
    balcon: 0.4,
    cornisa: 0.15,
    calle: { vereda: 0xb9b1a4, cordon: 0.18, cerco: { hedge: 0.1, alto: [1.6, 2.1], colores: [0x2b2d2e, 0xf4f0e7] } },
    arbolado: [["naranjo", 35], ["tipa", 25], ["lapacho", 20], ["borracho", 10], ["jacaranda", 10]],
  },
  // La Rioja, el oeste de Catamarca y el norte de San Juan (Chilecito, Villa Unión, Barreal): casas bajas de revoque gris o de cal
  // sobre la línea, bloque y ladrillo a la vista, techo plano, parral al frente, moreras y paraísos en la vereda, álamos, acequia.
  riojano: {
    walls: [[0xe9e1d2, 4], [0xcdbfa9, 3], [0xb7b0a4, 3], [0xdca888, 2], [0xe6cf9a, 2], [0xc9836a, 1], [0xd3dacb, 1]],
    roofs: [0x8a8580, 0x76726c, 0x9c4f35],
    pitched: 0.08,
    steep: 0.75,
    fronts: [2, 3, 1.5, 1, 2, 3],
    material: [["revoque", 6], ["ladrillo", 2.6], ["encalada", 1.2], ["adobe", 0.8]],
    galeria: 0.4,
    parral: 0.7,
    cornisa: 0.12,
    vidriera: 0.5,
    bajo: 0.65,
    calle: { vereda: 0xb9ada1, cordon: 0.17, franja: 0x998a74, raya: 0.4, cerco: { hedge: 0.05, alto: [1.0, 1.7], colores: [0x9a5a40, 0xb7b0a4, 0x2f3335, 0xe9e1d2] } },
    arbolado: [["morera", 26], ["paraiso", 18], ["naranjo", 14], ["olmo", 12], ["alamo", 12], ["algarrobo", 10], ["fresno", 8]],
    arboleda: 0.85,
  },
  // Valles Calchaquíes (Cachi, Molinos, San Carlos, Cafayate, Santa María): adobe encalado de blanco o crema, ventanas chicas con reja,
  // teja o torta de barro, recova y galería de columnas gordas, vereda de laja, farol en la pared.
  calchaqui: {
    walls: [[0xf4f0e6, 7], [0xefe6d2, 4], [0xe8d6b2, 2], [0xe3c4a4, 1.2], [0xd9cfbc, 1]],
    roofs: [0xa4512f, 0x8e4027, 0x9a7a5c],
    pitched: 0.35,
    steep: 0.7,
    fronts: [0.5, 3, 5, 0.3, 0.3, 0.5],
    material: [["encalada", 5.5], ["colonial", 3], ["adobe", 0.8]],
    galeria: 0.18,
    recova: 0.3,
    cornisa: 0.12,
    vidriera: 0.04,
    rustico: true,
    bajo: 0.75,
    farol: 0.5,
    calle: { vereda: 0xb3aa9c, cordon: 0.27, pasto: 0, amarillo: 0, raya: 0, cerco: { hedge: 0, alto: [1.5, 2.1], colores: [0xf0e9da, 0xb59a7a] } },
    arbolado: [["molle", 28], ["algarrobo", 20], ["paraiso", 16], ["naranjo", 12], ["alamo", 14], ["sauce", 10]],
    arboleda: 0.5,
  },
  // Quebrada de Humahuaca y Puna: adobe revocado con barro o encalado, techo de torta de barro plano, pocas aberturas y chicas.
  quebrada: {
    // En las fotos de Humahuaca y Purmamarca casi ningún frente es adobe pelado: es cal, salmón, ocre o tierra, gastado abajo.
    walls: [[0xefe8da, 6], [0xe6d6bc, 3], [0xd8a888, 2.5], [0xc98f6c, 2], [0xd9bd92, 2.5], [0xa9c3cf, 0.4]],
    roofs: [0x8a7458, 0x7c6a52, 0x9a8466],
    pitched: 0.05,
    steep: 0.6,
    fronts: [0.3, 3, 5, 0.3, 0.3, 0.3],
    material: [["encalada", 6.5], ["adobe", 3.5]],
    galeria: 0.06,
    cornisa: 0.1,
    vidriera: 0.03,
    rustico: true,
    bajo: 0.75,
    farol: 0.3,
    calle: { vereda: 0xaea597, cordon: 0.2, pasto: 0, amarillo: 0, raya: 0, cerco: { hedge: 0, alto: [1.2, 1.8], colores: [0xa68a6a, 0xb59a7a] } },
    arbolado: [["molle", 40], ["alamo", 25], ["sauce", 20], ["algarrobo", 15]],
    arboleda: 0.4,
  },
  // NEA (Corrientes, Posadas, Resistencia, Formosa): galerías y recovas, colores vivos, lapachos,
  // tierra roja (la pone la ortofoto); Resistencia con esculturas en las veredas (en su ancla).
  nea: {
    walls: [[0xf3efe5, 4], [0xe9d48f, 2], [0xc4dbd8, 2], [0xe3b8a6, 2], [0xcfe0b8, 1], [0xf0c98a, 1], [0xbcd0e0, 1]],
    roofs: [0xa4492f, 0x8e9295, 0x9a4630],
    pitched: 0.35,
    steep: 0.9,
    fronts: [1, 3, 3, 1, 1, 1],
    material: [["revoque", 6], ["ladrillo", 2], ["italiano", 1]],
    galeria: 0.4,
    recova: 0.55,
    cornisa: 0.15,
    calle: { vereda: 0xb4aa9d, cordon: 0.18, franja: 0x8b7650, cerco: { hedge: 0.25, alto: [1.2, 1.8], colores: [0x2f3335, 0xf3efe5, 0x3c6a4a] } },
    // Resistencia: domina el fresno en las veredas y el lapacho en las plazas (Ortiz y Luna, 2019); el pindó
    // y el chivato son lo que se ve en las fotos de la calle.
    arbolado: [["fresno", 22], ["lapacho", 24], ["lapachoRosa", 6], ["pindo", 16], ["chivato", 10], ["ficus", 12], ["naranjo", 10]],
  },
  // Misiones y el nordeste de Corrientes: casas de tabla pintada o ladrillo, chapa a dos aguas de mucha caída
  // con alero ancho, corredor adelante, jardín abierto.
  misiones: {
    walls: [[0xf3efe5, 4], [0x8fb7a2, 2], [0xe9d48f, 2], [0xa9c4d4, 2], [0xe3b8a6, 2], [0xb0573f, 1], [0x6f9a78, 1]],
    roofs: [0x8b5a44, 0x9da3a5, 0x9a4630],
    pitched: 0.7,
    steep: 1.1,
    fronts: [1, 5, 1, 2, 2, 0.5],
    material: [["revoque", 4.5], ["tabla", 4], ["ladrillo", 2.5]],
    galeria: 0.5,
    recova: 0.3,
    cornisa: 0,
    calle: { vereda: 0xb4a99c, cordon: 0.17, franja: 0x9a6040, abierto: 0.2, valla: 0.25, cerco: { hedge: 0.45, alto: [0.8, 1.3], colores: [0xf3efe5, 0x2f3335, 0x7a5a3c] } },
    arbolado: [["lapacho", 20], ["lapachoRosa", 7], ["chivato", 18], ["pindo", 22], ["ficus", 13], ["jacaranda", 10], ["naranjo", 10]],
  },
  // Alto Valle y Neuquén: ladrillo y bloque, chapa a la vista, cerco bajo, álamos en fila contra el viento.
  valle: {
    walls: [[0xefe9dd, 4], [0xe2d3b8, 3], [0xd2bfa2, 2], [0xc7cbc6, 2], [0xc98f6c, 1]],
    roofs: [0x9da3a5, 0x7c8084, 0x9d4a32],
    pitched: 0.55,
    steep: 1.05,
    fronts: [3, 2, 0.5, 2, 3, 1],
    material: [["revoque", 6], ["ladrillo", 4]],
    galeria: 0.08,
    cornisa: 0,
    chimenea: 0.12,
    calle: { vereda: 0xb5afa4, cordon: 0.16, cerco: { hedge: 0.35, alto: [0.9, 1.5], colores: [0xd4cdbb, 0x2f3335, 0x8b6a4a] } },
    arbolado: [["alamo", 38], ["fresno", 25], ["olmo", 22], ["sauce", 8], ["pelado", 7]],
  },
  // Valle inferior del Chubut (Gaiman, Dolavon, Trelew): la casa galesa de ladrillo rojo con dinteles, esquinas y marcos claros y techo de
  // chapa a dos aguas con chimenea, entre casas de revoque; el valle está regado y tiene olmos y álamos grandes.
  gales: {
    walls: [[0xece6da, 4], [0xd9cfbf, 3], [0xc7c2b8, 3], [0xb9745a, 2], [0xe3d3a8, 1], [0xbccad0, 1]],
    roofs: [0x7a4236, 0x9da3a5, 0x4d6b57, 0x5b5f63],
    pitched: 0.65,
    steep: 1.2,
    fronts: [2, 4, 0.3, 2, 2, 1.5],
    material: [["gales", 4.5], ["revoque", 4], ["ladrillo", 1.5], ["chapa", 0.6]],
    galeria: 0.03,
    cornisa: 0,
    chimenea: 0.5,
    calle: { vereda: 0xb0aca3, cordon: 0.16, franja: 0x83835a, raya: 0, cerco: { hedge: 0.3, alto: [0.7, 1.2], colores: [0x9c5038, 0xf0ece2, 0xb0aca3] }, abierto: 0.1 },
    arbolado: [["olmo", 34], ["alamo", 26], ["fresno", 18], ["sauce", 12], ["tamarisco", 10]],
    arboleda: 0.7,
  },
  // Patagonia (Comodoro, Río Gallegos, Puerto Deseado, Río Grande): chapa acanalada pintada, techo de
  // chapa a dos aguas, galpones, chimeneas, poco árbol.
  patagonia: {
    walls: [[0xa85044, 2], [0x67896f, 1.5], [0x5f7896, 1.5], [0xd6b869, 1.5], [0xeeeeea, 5], [0x9db7c4, 1.5], [0xc98256, 1], [0xc9c3b6, 4], [0xb3b1ab, 2]],
    roofs: [0x8a463b, 0x3f6b4c, 0x3c5a85, 0x8a8f93, 0x5b5f63],
    pitched: 0.8,
    steep: 1.25,
    fronts: [2, 3, 1, 2, 1, 2],
    material: [["chapa", 4], ["tabla", 1.5], ["revoque", 4], ["ladrillo", 1]],
    galeria: 0,
    cornisa: 0,
    chimenea: 0.45,
    calle: { vereda: 0xb2ada3, cordon: 0.17, franja: 0x9c917c, abierto: 0.12, valla: 0.2, cerco: { hedge: 0.05, alto: [0.9, 1.5], colores: [0x8b6a4a, 0xeeeeea, 0x5b5f63, 0xb2ada3] } },
    // Pocos árboles, achaparrados y volcados por el viento: la vereda de Comodoro o Gallegos se ve pelada.
    arbolado: [["tamarisco", 35], ["alamo", 25], ["olmo", 25], ["sauce", 15]],
    arboleda: 0.3,
  },
  // Tierra del Fuego: chapa y tabla de colores, techos muy empinados para la nieve, jardincito con cerco de
  // madera, lengas, ñires y serbales chicos.
  fueguino: {
    walls: [[0xe9e6de, 4], [0xb5473a, 2], [0x5e8a6a, 2], [0x5b7fa6, 2], [0xe0b75c, 2], [0xb98a5e, 2], [0x8fb4c9, 1]],
    roofs: [0x8a463b, 0x3f6b4c, 0x3c5a85, 0x5b5f63],
    pitched: 0.95,
    steep: 1.5,
    fronts: [2, 5, 0.3, 2, 1, 1],
    material: [["tabla", 5], ["chapa", 3], ["revoque", 3], ["madera", 1]],
    losaRara: true,
    galeria: 0,
    cornisa: 0,
    chimenea: 0.6,
    calle: { vereda: 0xaeaaa2, cordon: 0.17, franja: 0x84865e, abierto: 0.25, valla: 0.6, banquina: 0.2, cerco: { hedge: 0.05, alto: [0.8, 1.1], colores: [0xeeeeea, 0x8b6a4a, 0x7a5a3c] } },
    arbolado: [["lenga", 40], ["nire", 25], ["serbal", 35]],
    arboleda: 0.35,
  },
  // Cordillera patagónica (Bariloche, Villa La Angostura, San Martín de los Andes, El Bolsón):
  // piedra y madera (estilo Centro Cívico), alpino, techos empinados oscuros.
  andino: {
    walls: [[0x9a7150, 3], [0xb48a5f, 2], [0xd8cdb8, 3], [0x8c6446, 2], [0xe8e1d2, 3], [0xc9b48c, 1], [0x8a9a86, 0.7]],
    roofs: [0x3f4a3f, 0x5a3a2c, 0x3d3f42, 0x6b2f26, 0x2f4436],
    pitched: 0.92,
    steep: 1.6,
    fronts: [2, 3, 1, 1, 1, 1],
    material: [["madera", 4.5], ["piedra", 1.8], ["tabla", 1.6], ["revoque", 2.6]],
    chalet: 0.75,
    losaRara: true,
    galeria: 0.05,
    cornisa: 0,
    chimenea: 0.6,
    // En las fotos de Angostura, El Bolsón y San Martín el jardín llega abierto a la calle o tiene una valla baja de varas; en las calles
    // de barrio, muchas veces no hay vereda. El ciruelo de hoja púrpura está en la vereda de todos los pueblos de la cordillera.
    calle: { vereda: 0xb0aaa0, cordon: 0.17, abierto: 0.4, valla: 0.7, banquina: 0.45, cerco: { hedge: 0.25, alto: [0.8, 1.15], colores: [0x7a5a3c, 0x5e4630] } },
    arbolado: [["ciruelo", 20], ["cipres", 16], ["pino", 16], ["serbal", 13], ["fresno", 12], ["alamo", 9], ["coihue", 8], ["sauce", 6]],
    arboleda: 0.7,
  },
};

// ---------------------------------------------------------------------------------------------
// Dónde va cada estilo.
// Ciudad Autónoma de Buenos Aires: General Paz, Riachuelo y el río ([lat, lon]).
const CABA = [
  [-34.5355, -58.4635], [-34.5455, -58.4860], [-34.5530, -58.4970], [-34.5620, -58.5110], [-34.5770, -58.5240],
  [-34.5950, -58.5310], [-34.6150, -58.5300], [-34.6330, -58.5290], [-34.6470, -58.5180], [-34.6620, -58.5040],
  [-34.6800, -58.4850], [-34.7055, -58.4605], [-34.6930, -58.4440], [-34.6750, -58.4300], [-34.6620, -58.4160],
  [-34.6590, -58.3980], [-34.6560, -58.3800], [-34.6480, -58.3650], [-34.6390, -58.3540], [-34.6250, -58.3500],
  [-34.6050, -58.3570], [-34.5900, -58.3610], [-34.5780, -58.3880], [-34.5630, -58.4100], [-34.5500, -58.4310],
  [-34.5400, -58.4500],
];
function inside(poly, lat, lon) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ya, xa] = poly[i],
      [yb, xb] = poly[j];
    if (ya > lat !== yb > lat && lon < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) c = !c;
  }
  return c;
}
// Distancia en km de (lat, lon) al borde de un polígono (aproximada, plana).
function edgeKm(poly, lat, lon) {
  const k = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][1] * k,
      ay = poly[j][0],
      bx = poly[i][1] * k,
      by = poly[i][0],
      px = lon * k,
      py = lat;
    const dx = bx - ax,
      dy = by - ay,
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t) * 111.2);
  }
  return best;
}
export const enCABA = (lat, lon) => inside(CABA, lat, lon);

// Anclas: [lat, lon, r0 km (peso entero), r1 km (peso 0), mezcla {estilo: peso}, calle (opcional)].
// Entre r0 y r1 el peso baja suave (smoothstep). Lo que no cubren las anclas es la región de base.
const ANCLAS = [
  // AMBA: el conurbano alrededor de la Capital (la Capital va por su polígono).
  [-34.6037, -58.3816, 30, 46, { conurbano: 1 }],
  [-34.9214, -57.9545, 4, 8, { capital: 0.5, conurbano: 0.5 }], // La Plata
  // Rosario: centro de principios del siglo XX y el resto de la ciudad.
  [-32.9468, -60.6393, 2.5, 5, { rosario: 1 }],
  [-32.9468, -60.6600, 9, 14, { rosario: 0.35, conurbano: 0.45, pampeano: 0.2 }],
  // Córdoba.
  [-31.4167, -64.1880, 2.2, 4.5, { cordoba: 1 }],
  [-31.4100, -64.1900, 10, 15, { cordoba: 0.45, conurbano: 0.55 }],
  // Litoral.
  [-31.6350, -60.7000, 4, 8, { litoral: 1 }], // Santa Fe
  [-31.7330, -60.5290, 4, 8, { litoral: 1 }], // Paraná
  // Cuyo.
  [-32.8895, -68.8440, 10, 17, { cuyo: 1 }], // Gran Mendoza
  // Gran San Juan: seis de cada diez árboles son moreras (censo del arbolado, 200.841 árboles).
  [-31.5375, -68.5250, 8, 13, { cuyo: 1 }, { arbolado: [["morera", 60], ["paraiso", 12], ["fresno", 10], ["platano", 8], ["olmo", 6], ["cipres", 4]] }],
  [-34.6170, -68.3300, 4, 7, { cuyo: 1 }], // San Rafael
  // Costa atlántica.
  [-38.0000, -57.5500, 8, 13, { costa: 1 }], // Mar del Plata
  [-38.2700, -57.8400, 2.5, 5, { costa: 1 }], // Miramar
  [-38.5550, -58.7400, 3, 6, { costa: 0.7, pampeano: 0.3 }], // Necochea
  [-37.2600, -56.9700, 3, 6, { costa: 1 }], // Villa Gesell
  [-37.1100, -56.8600, 3, 6, { costa: 1 }], // Pinamar
  [-36.5500, -56.7000, 18, 24, { costa: 0.8, pampeano: 0.2 }], // Partido de la Costa
  [-38.8900, -62.0800, 2, 4, { costa: 0.6, pampeano: 0.4 }], // Monte Hermoso
  [-42.7700, -65.0400, 4, 7, { patagonia: 0.35, gales: 0.3, valle: 0.35 }], // Puerto Madryn
  // NOA. Salta: veredas y cordones altos.
  [-24.7880, -65.4110, 3.5, 7, { noa: 1 }, { cordon: 0.27, pasto: 0 }],
  [-24.1860, -65.2990, 3, 6, { noa: 1 }, { cordon: 0.22, pasto: 0 }], // San Salvador de Jujuy
  [-26.8300, -65.2050, 3, 7, { noa: 0.6, rosario: 0.25, conurbano: 0.15 }, { pasto: 0, arbolado: [["naranjo", 40], ["lapacho", 18], ["lapachoRosa", 6], ["jacaranda", 16], ["tipa", 12], ["fresno", 8]] }], // San Miguel de Tucumán: colonial e italianizante
  [-28.4690, -65.7790, 3, 6, { noa: 1 }], // Catamarca
  [-27.7830, -64.2640, 3, 6, { noa: 0.35, pampeano: 0.4, cuyo: 0.25 }, { pasto: 0, arbolado: [["naranjo", 25], ["algarrobo", 20], ["tipa", 15], ["borracho", 12], ["lapacho", 14], ["paraiso", 14]] }], // Santiago del Estero
  [-29.4130, -66.8560, 3, 6, { riojano: 0.8, noa: 0.2 }], // La Rioja
  // Quebrada y valles: adobe.
  [-23.7450, -65.4990, 1.5, 3.5, { quebrada: 1 }], // Purmamarca
  [-23.5770, -65.3960, 2, 4, { quebrada: 1 }], // Tilcara
  [-23.6230, -65.4070, 1.2, 3, { quebrada: 1 }], // Maimará
  [-23.2050, -65.3490, 2, 4, { quebrada: 1 }], // Humahuaca
  [-22.1050, -65.5970, 2, 4, { quebrada: 0.8, noa: 0.2 }], // La Quiaca
  [-24.2180, -66.3180, 1.5, 3, { quebrada: 1 }], // San Antonio de los Cobres
  [-25.1200, -66.1640, 1.5, 3, { calchaqui: 1 }], // Cachi
  [-26.0730, -65.9760, 2, 4, { calchaqui: 0.7, noa: 0.3 }], // Cafayate
  // NEA. Resistencia: la ciudad de las esculturas.
  [-27.4690, -58.8300, 4, 8, { nea: 1 }], // Corrientes
  [-27.4510, -58.9870, 5, 9, { nea: 1 }, { esculturas: 0.45 }], // Resistencia
  [-27.3670, -55.8960, 5, 9, { misiones: 0.7, nea: 0.3 }], // Posadas
  [-26.1850, -58.1750, 4, 7, { nea: 1 }], // Formosa
  [-28.5380, -57.1720, 3, 8, { nea: 0.45, misiones: 0.55 }], // Carlos Pellegrini (Iberá): madera, galería y chapa
  // Patagonia de chapa.
  [-45.8650, -67.4810, 9, 15, { patagonia: 1 }], // Comodoro Rivadavia
  [-46.4400, -67.5280, 3, 6, { patagonia: 1 }], // Caleta Olivia
  [-51.6230, -69.2160, 6, 10, { patagonia: 1 }], // Río Gallegos
  [-53.7870, -67.7090, 5, 9, { fueguino: 0.6, patagonia: 0.4 }], // Río Grande
  [-54.8070, -68.3080, 4, 8, { fueguino: 1 }], // Ushuaia
  [-43.2550, -65.3100, 4, 8, { patagonia: 0.42, gales: 0.3, valle: 0.28 }], // Trelew
  [-43.2890, -65.4920, 4, 9, { gales: 1 }], // Gaiman
  [-43.3060, -65.7100, 4, 9, { gales: 0.9, patagonia: 0.1 }], // Dolavon
  [-43.3000, -65.1050, 3, 6, { gales: 0.4, patagonia: 0.6 }], // Rawson
  [-38.9520, -68.0600, 6, 10, { valle: 0.85, conurbano: 0.15 }], // Neuquén
  [-39.0330, -67.5800, 4, 7, { valle: 1 }], // General Roca
  [-38.9400, -67.9950, 5, 9, { valle: 1 }], // Cipolletti
  [-39.1000, -67.0900, 3, 7, { valle: 1 }], // Villa Regina
  // Cordillera: piedra y madera.
  [-41.1335, -71.3050, 6, 12, { andino: 1 }], // San Carlos de Bariloche
  [-40.7620, -71.6450, 4, 8, { andino: 1 }], // Villa La Angostura
  [-40.1570, -71.3530, 3, 7, { andino: 1 }], // San Martín de los Andes
  [-41.9650, -71.5350, 3, 6, { andino: 1 }], // El Bolsón
  [-42.9110, -71.3190, 3, 6, { andino: 0.45, patagonia: 0.25, valle: 0.3 }], // Esquel
  [-43.0920, -71.4650, 3, 7, { gales: 0.5, andino: 0.5 }], // Trevelin, la otra colonia galesa
  [-49.3310, -72.8860, 3, 6, { andino: 0.45, patagonia: 0.3, fueguino: 0.25 }], // El Chaltén
  [-50.3380, -72.2650, 3, 6, { andino: 0.6, patagonia: 0.4 }], // El Calafate
  [-39.9400, -71.0700, 2, 4, { andino: 0.7, pampeano: 0.3 }], // Junín de los Andes
  // Ciudades medianas de la pampa: un poco de conurbano en los barrios.
  [-38.7180, -62.2660, 5, 9, { conurbano: 0.5, pampeano: 0.3, capital: 0.2 }], // Bahía Blanca
  [-37.3270, -59.1370, 3, 6, { conurbano: 0.5, pampeano: 0.5 }], // Tandil
  [-36.6200, -64.2900, 3, 6, { conurbano: 0.4, pampeano: 0.6 }], // Santa Rosa
  [-33.1230, -64.3490, 3, 6, { conurbano: 0.4, pampeano: 0.4, cordoba: 0.2 }], // Río Cuarto
];

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// Escalón suave: 0 antes de `edge - width/2`, 1 después de `edge + width/2`.
const soft = (v, edge, width) => smooth((v - edge) / width + 0.5);
const kmBetween = (la, lo, lb, ob) =>
  Math.hypot((la - lb) * 111.2, (lo - ob) * 111.2 * Math.cos(((la + lb) * Math.PI) / 360));

// Región de base por latitud y longitud (provincias, a grandes rasgos), con bordes de ~50 km.
function base(lat, lon) {
  const out = {};
  const add = (k, w) => w > 0 && (out[k] = (out[k] || 0) + w);
  const south = soft(-lat, 39.4, 1.2); // de Río Negro para abajo
  const cordillera = soft(-lon, 70.9, 0.6);
  const fuego = soft(-lat, 52.6, 0.4);
  add("andino", south * cordillera * (1 - fuego));
  add("fueguino", south * fuego);
  add("patagonia", south * (1 - cordillera) * (1 - fuego));
  let rest = 1 - south;
  // Quebrada y Puna: del río Grande para arriba, y todo el oeste. Los valles de abajo (El Carmen, Perico) y las yungas, no.
  const puna = Math.max(soft(lat, -24, 0.3) * soft(-lon, 65.1, 0.3), soft(lat, -24.9, 0.6) * soft(-lon, 65.85, 0.3));
  add("quebrada", rest * puna);
  rest *= 1 - puna;
  // Valles Calchaquíes y Santa María.
  const valles = soft(lat, -27.1, 0.5) * soft(-lat, 24.8, 0.4) * soft(-lon, 65.8, 0.25);
  add("calchaqui", rest * valles);
  rest *= 1 - valles;
  // La Rioja, el oeste de Catamarca y el norte de San Juan.
  const llanos = soft(-lat, 27.4, 0.6) * soft(lat, -32, 0.8) * soft(-lon, 66.2, 0.6);
  add("riojano", rest * llanos);
  rest *= 1 - llanos;
  const noa = soft(lat, -28.8, 0.8) * soft(-lon, 64.0, 0.8);
  add("noa", rest * noa);
  rest *= 1 - noa;
  const nea = soft(lat, -30.0, 0.8) * soft(lon, -61.0, 0.8);
  const misiones = soft(lon, -56.2, 0.6);
  add("nea", rest * nea * (1 - misiones));
  add("misiones", rest * nea * misiones);
  rest *= 1 - nea;
  const cuyo = soft(-lon, 66.2, 0.8) * soft(lat, -37.0, 1);
  add("cuyo", rest * cuyo);
  rest *= 1 - cuyo;
  add("pampeano", rest);
  return out;
}

// Mezcla de estilos en (lat, lon): [[estilo, peso]] con pesos que suman 1, de mayor a menor.
export function mixAt(lat, lon) {
  const mix = {};
  const add = (k, w) => w > 0 && (mix[k] = (mix[k] || 0) + w);
  let used = 0;
  // La Capital pesa entera adentro y se desvanece en el primer cordón (3 a 6 km afuera).
  const inCaba = enCABA(lat, lon);
  const cap = inCaba ? 1 : 1 - smooth(edgeKm(CABA, lat, lon) / 6);
  if (cap > 0) {
    add("capital", cap);
    used = cap;
  }
  const anchors = [];
  for (const [la, lo, r0, r1, styles] of ANCLAS) {
    if (Math.abs(la - lat) > r1 / 100 || Math.abs(lo - lon) > r1 / 70) continue;
    const d = kmBetween(lat, lon, la, lo);
    const w = 1 - smooth((d - r0) / (r1 - r0));
    if (w > 0) anchors.push([w, styles]);
  }
  // Las anclas llenan lo que deja la Capital; si se superponen se reparten por peso.
  const room = 1 - used,
    sum = anchors.reduce((s, [w]) => s + w, 0),
    scale = sum > 1 ? room / sum : room;
  for (const [w, styles] of anchors) for (const [k, v] of Object.entries(styles)) add(k, w * scale * v);
  const left = room * (1 - Math.min(1, sum));
  if (left > 1e-6) for (const [k, v] of Object.entries(base(lat, lon))) add(k, left * v);
  // Adobe con torta de barro donde el censo cuenta techos de caña y barro (Puna, valles y quebradas del oeste):
  // la parte que no dicen las anclas. En San Juan y Mendoza también hay, pero en el campo, no en la ciudad.
  const barro = lon < -64.8 && lat > -30.5 ? smooth(((techoAt(lat, lon)?.paja || 0) - 0.06) / 0.3) * 0.75 * left : 0;
  // Al sur de los valles (La Rioja, San Juan) el adobe es el de su propio estilo: sólo una parte cambia.
  if (barro > 0) {
    let pasa = 0;
    for (const k of Object.keys(mix)) {
      const p = k === "quebrada" || k === "calchaqui" ? 0 : k === "riojano" ? barro * 0.25 : barro;
      pasa += mix[k] * p;
      mix[k] *= 1 - p;
    }
    add(lat > -24.8 ? "quebrada" : "calchaqui", pasa);
  }
  const kept = Object.entries(mix).filter(([, w]) => w > 0.004);
  const total = kept.reduce((s, [, w]) => s + w, 0) || 1;
  return kept.map(([k, w]) => [k, w / total]).sort((a, b) => b[1] - a[1]);
}

// Parámetros de la calle de las anclas que los tienen (cordón alto de Salta, esculturas de
// Resistencia), con el mismo peso suave.
function anchorStreet(lat, lon) {
  const out = {};
  for (const [la, lo, r0, r1, , street] of ANCLAS) {
    if (!street) continue;
    const d = kmBetween(lat, lon, la, lo);
    const w = 1 - smooth((d - r0) / (r1 - r0));
    if (w > 0) for (const [k, v] of Object.entries(street)) if (typeof v === "number") out[k] = [(out[k]?.[0] || 0) + w * v, (out[k]?.[1] || 0) + w];
  }
  return out;
}

// Arbolado propio de una ciudad (sus censos o lo que se ve en las fotos) y con qué peso manda sobre el del estilo.
function anchorTrees(lat, lon) {
  for (const [la, lo, r0, r1, , street] of ANCLAS) {
    if (!street?.arbolado) continue;
    const w = 1 - smooth((kmBetween(lat, lon, la, lo) - r0) / (r1 - r0));
    if (w > 0) return [w, street.arbolado];
  }
  return [0, []];
}

const toLin = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};
const toSrgb = (l) => Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055));
// Mezcla de colores hex en espacio lineal.
export function mixColor(list) {
  let r = 0,
    g = 0,
    b = 0,
    t = 0;
  for (const [hex, w] of list) {
    r += toLin((hex >> 16) & 255) * w;
    g += toLin((hex >> 8) & 255) * w;
    b += toLin(hex & 255) * w;
    t += w;
  }
  if (!t) return 0;
  return (toSrgb(r / t) << 16) | (toSrgb(g / t) << 8) | toSrgb(b / t);
}

/**
 * Estilo del lugar. Devuelve:
 * - mix: [[estilo, peso]] (suma 1, el primero es el principal);
 * - main: el estilo principal;
 * - caba: si está dentro de la Capital (chapas de calle negras);
 * - calle: { vereda (hex), cordon (m), hedge, alto [min, max], colores, esculturas } mezclado;
 * - chapa: "caba" o "azul" (carteles con el nombre de la calle);
 * - arbolado: [[especie, peso]] mezclado; arboleda: proporción de los árboles de vereda estimados que van;
 * - censo: proporciones de techos y viviendas del departamento (censo.js) o null.
 */
export function regional(lat, lon) {
  const mix = mixAt(lat, lon);
  const caba = enCABA(lat, lon);
  const S = (k) => ESTILOS[k];
  const street = anchorStreet(lat, lon);
  const blend = (f) => mix.reduce((s, [k, w]) => s + f(S(k)) * w, 0);
  let cordon = blend((s) => s.calle.cordon);
  if (street.cordon) {
    const [sum, w] = street.cordon;
    cordon = cordon * (1 - Math.min(1, w)) + sum;
  }
  let pasto = blend((s) => s.calle.pasto ?? 1);
  if (street.pasto) {
    const [sum, w] = street.pasto;
    pasto = pasto * (1 - Math.min(1, w)) + sum;
  }
  const main = mix[0][0];
  const trees = {};
  const [own, city] = anchorTrees(lat, lon);
  // Jacarandá y tipa no aguantan las heladas: Santa Rosa los heredaba del conurbano y en la foto hay olmos. El límite va por -36,6 en la
  // costa y sube hasta -35 tierra adentro.
  const helada = soft(-lat, 36.6 - 1.6 * soft(-lon, 61.5, 4), 1.2);
  for (const [k, w] of mix)
    for (const [sp, v] of S(k).arbolado) {
      const cae = sp === "jacaranda" || sp === "tipa" ? helada : 0;
      trees[sp] = (trees[sp] || 0) + w * v * (1 - own) * (1 - cae);
      if (cae) trees.olmo = (trees.olmo || 0) + w * v * (1 - own) * cae;
    }
  for (const [sp, v] of city) trees[sp] = (trees[sp] || 0) + v * own;
  return {
    mix,
    main,
    caba,
    calle: {
      vereda: mixColor(mix.map(([k, w]) => [S(k).calle.vereda, w])),
      cordon: Math.round(cordon * 1000) / 1000,
      // Franja de pasto junto al cordón (world.js `pave` y barrio.js): en el centro de Salta y Jujuy la
      // vereda es de baldosa o laja hasta el cordón alto.
      pasto: pasto > 0.5,
      hedge: blend((s) => s.calle.cerco.hedge),
      alto: [blend((s) => s.calle.cerco.alto[0]), blend((s) => s.calle.cerco.alto[1])],
      colores: S(main).calle.cerco.colores,
      franja: mixColor(mix.map(([k, w]) => [S(k).calle.franja ?? 0x77804b, w])),
      amarillo: blend((s) => s.calle.amarillo ?? 1),
      raya: blend((s) => s.calle.raya ?? 1),
      banquina: blend((s) => s.calle.banquina ?? 0),
      abierto: blend((s) => s.calle.abierto ?? 0),
      valla: blend((s) => s.calle.valla ?? 0),
      esculturas: street.esculturas ? street.esculturas[0] : 0,
    },
    chapa: caba ? "caba" : "azul",
    arbolado: Object.entries(trees).filter(([, v]) => v > 0.2).sort((a, b) => b[1] - a[1]),
    // De los árboles de vereda que se estiman (sin foto), cuántos van: pocos en la Patagonia y la Puna.
    // Al sur de los 47° el viento no deja crecer nada alto en la calle, tampoco en la cordillera (El Chaltén).
    arboleda: blend((s) => s.arboleda ?? 1) * (1 - 0.5 * soft(-lat, 47, 2)),
    // Techos y tipo de vivienda del departamento (censo.js), o null si no se bajó.
    censo: techoAt(lat, lon),
  };
}

/** Colores del cerco de un lote: los del estilo que le toca por su semilla, así en un borde se mezclan. */
export const cercoDe = (region, seed) => ESTILOS[houseStyle(region, seed)].calle.cerco.colores;

// Familia de cada estilo para lo que tiene pocos modelos: iglesias, municipios y plazas (pueblos.js).
export const familia = (k) => ({ calchaqui: "noa", riojano: "cuyo", gales: "patagonia", fueguino: "patagonia" })[k] || k;

// Materiales de aberturas chicas (la distribución 6 de frentes.js).
const RUSTICAS = new Set(["adobe", "encalada"]);

// Estilo de una casa: el de la mezcla que le toca por su semilla (en el borde entre dos regiones
// las casas de una y otra se mezclan en la proporción del lugar).
export function houseStyle(region, seed) {
  if (!region) return null;
  return weighted(region.mix, unit(seed, 101));
}

/**
 * Decisiones concretas para una casa de un estilo. info: { floors, area, pitchMeasured (el techo
 * medido en la ortofoto, o undefined), industrial, plan }. Devuelve:
 * - color (hex de la pared), roof (hex sin medir), pitched (si una casa sin techo medido va
 *   inclinada), steep (multiplicador de la pendiente);
 * - frontStrip (0-5, franja de frentes.js);
 * - material: null (revoque, el atlas de siempre) o el nombre de la franja regional;
 * - galeria, recova, balcon, cornisa, chimenea: booleanos.
 */
export function houseLook(style, seed, info = {}) {
  const S = ESTILOS[style];
  if (!S) return null;
  const floors = info.floors || 1,
    low = floors <= 2 && !info.industrial && (info.area ?? 100) < 600;
  const material = low ? weighted(S.material, unit(seed, 102)) : "revoque";
  const fronts = S.fronts.map((w, i) => [i, w]);
  let frontStrip = weighted(fronts, unit(seed, 103));
  // El frente colonial y el de adobe van con la distribución de la casa chorizo (puertas-ventana
  // altas con postigos): el relieve de frontage.js cae sobre las aberturas pintadas.
  if (material === "colonial" || material === "italiano" || material === "campo") frontStrip = 2;
  else if (RUSTICAS.has(material)) frontStrip = 6;
  else if (material !== "revoque") frontStrip = 1;
  const color = weighted(S.walls, unit(seed, 104));
  const chalet = low && (info.area ?? 100) < 320 && unit(seed, 112) < (S.chalet || 0);
  return {
    style,
    color,
    roof: S.roofs[pick(seed, 105, S.roofs.length)],
    pitched: low && (chalet || unit(seed, 106) < S.pitched),
    steep: S.steep,
    frontStrip,
    material: material === "revoque" ? null : material,
    galeria: low && floors === 1 && unit(seed, 107) < (S.galeria || 0),
    recova: floors <= 3 && unit(seed, 108) < (S.recova || 0),
    balcon: floors === 2 && unit(seed, 109) < (S.balcon || 0),
    cornisa: floors <= 3 && !info.industrial && unit(seed, 110) < (S.cornisa || 0),
    molduras: floors <= 3 && !info.industrial && unit(seed, 113) < (S.molduras || 0),
    vidriera: floors > 2 || unit(seed, 114) < (S.vidriera ?? 1),
    rustico: !!S.rustico,
    bajo: unit(seed, 117) < (S.bajo || 0),
    farol: low && unit(seed, 115) < (S.farol || 0),
    parral: unit(seed, 116) < (S.parral || 0),
    // El chalet lleva chimenea más seguido (la de piedra es parte del tipo).
    chimenea: low && unit(seed, 111) < (chalet ? Math.max(0.6, S.chimenea || 0) : S.chimenea || 0),
    chalet,
  };
}

/**
 * Lo que usa suburb.js por casa: el estilo y las decisiones de una casa en la región de su celda, o
 * null (iglesia, escuela, estación de servicio, casa de barrio popular: las arman otros). Un plan de
 * vivienda (house.plan, de `planes`) usa la semilla del plan: mismo techo y frente en todas, y 7 de
 * cada 10 con el color original (las demás, repintadas por el dueño). Con el color medido en la foto
 * (house.paint) no cambia el material de la pared: la foto manda.
 */
export function lookFor(region, seed, house) {
  if (!region || house.church || house.school || house.station || house.villa || house.box) return null;
  const v = house.vertices;
  let area = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length];
    area += a * d - b * c;
  }
  area = Math.abs(area) / 2;
  const s = house.plan || seed;
  const look = houseLook(houseStyle(region, s), s, {
    floors: Math.max(1, Math.round(house.h / 3.4)),
    area,
    industrial: house.zone === "industrial" && area > 300,
  });
  if (PROPIO[look.material] && !house.paint) look.color = PROPIO[look.material];
  if (look.material === "piedra" && look.style === "andino") look.tint = PIEDRA_ANDINA;
  if (house.plan && !PROPIO[look.material] && pick(seed, 120, 10) < 3) look.color = weighted(ESTILOS[look.style].walls, unit(seed, 121));
  if (house.paint) {
    // Con el color medido en la foto: si es de piedra (en una región de piedra) o de ladrillo, la
    // franja de ese material teñida para dar el color medido; si no, revoque liso del color medido.
    const kind = paintKind(house.paint),
      low = Math.round(house.h / 3.4) <= 2 && area < 600;
    const stoneLand = ESTILOS[look.style].material.some(([m]) => m === "piedra" || m === "mixta");
    // Las franjas que se tiñen con el color de la casa (colonial, italianizante, chapa) se quedan: el
    // color medido pinta la franja y el estilo se sigue viendo (tanda 6: en Echesortu, Rosario, las
    // casas con color medido salían cajas lisas).
    look.material =
      low && (kind === "ladrillo" || (kind === "piedra" && stoneLand))
        ? kind
        : TINTED.has(look.material)
          ? look.material
          : null;
    // Las franjas de piedra y ladrillo tienen la distribución del frente 1 (frentes.js): el relieve
    // de frontage.js tiene que caer sobre las mismas aberturas.
    // (Sólo piedra y ladrillo: una franja que se tiñe sola toma el color medido de suburb.js. Con
    // kind null esto tiraba una excepción y la celda entera no se armaba: Echesortu, tanda 6.)
    if (!look.material && look.frontStrip === 6) look.frontStrip = 2; // sin la franja rústica, el frente liso
    if (look.material && look.material === kind) (look.tint = tintFor(house.paint, MEDIO[kind])), (look.frontStrip = 1);
  }
  return look;
}

// Materiales cuya franja toma el color de la casa (regional-piezas.js, MATERIALES con tint).
const TINTED = new Set(["colonial", "italiano", "chapa", "tabla", "encalada"]);

// Color del pretil, el mojinete y la planta alta de una casa cuya franja ya trae su color: con el de la pintura, sobre un frente de adobe
// quedaba un pretil blanco (Humahuaca). La piedra de la cordillera es gris verdosa (Centro Cívico), no el beige de Mar del Plata.
const PROPIO = { adobe: 0xb09070, ladrillo: 0xa4624a, madera: 0x85603f, campo: 0x9a705a, gales: 0x9a4f3c };
const PIEDRA_ANDINA = 0xcae2ff;

// Color medio de la piedra y del ladrillo del atlas regional (regional-piezas.js, sRGB, con la junta).
export const MEDIO = { piedra: [0xb0, 0x9a, 0x78], ladrillo: [0xb4, 0x7a, 0x62] };

/**
 * Qué es un color de pared medido en la foto ([r, g, b] sRGB 0-255): "ladrillo" (rojo anaranjado,
 * ni muy claro ni muy oscuro), "piedra" (beige u ocre apagado, cálido) o null (revoque pintado).
 */
export function paintKind([r, g, b]) {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  if (r > g * 1.22 && r > b * 1.45 && r > 95 && r < 215 && max - min > 45) return "ladrillo";
  if (r >= g && g >= b && r - b >= 22 && r - b <= 75 && r > 115 && r < 215 && g > b * 1.05) return "piedra";
  return null;
}

// Tinte (hex sRGB) que, multiplicado por la franja de color medio `medio`, da el color medido. Se
// aplana hacia el blanco a la mitad (la foto trae sombra y el atlas ya tiene su tono) y no pasa de 1.
export function tintFor(paint, medio) {
  const c = [0, 1, 2].map((k) => {
    const q = paint[k] / medio[k];
    return Math.round(255 * Math.min(1, Math.max(0.45, 0.5 + 0.5 * q)));
  });
  return (c[0] << 16) | (c[1] << 8) | c[2];
}

/**
 * Si el techo medido en la ortofoto (house.roof de suburb.js: [r, g, b, clase, caída], r < 0 sin
 * medir) deja que la casa sea chalet: sin medir, medido inclinado (caída 1 a 3) o medido plano pero
 * rojizo de teja. Una losa gris medida sigue siendo losa: lo medido manda.
 */
export function chaletRoof(info, style) {
  if (!info || !(info[0] >= 0) || info[3] === 5) return true;
  // En la cordillera (andino) casi no hay losas: la chapa oscura empinada vista desde arriba no da
  // contraste entre faldones y el clasificador la daba plana (Melipal, tanda 6). Sólo la bóveda o el
  // diente de sierra medidos se respetan.
  if (ESTILOS[style]?.losaRara) return !(info[4] >= 4);
  if (info[4] >= 1 && info[4] <= 3) return true;
  return !info[4] && info[0] > 0.3 && info[0] > info[2] * 1.35;
}

/**
 * Barrios de planes de vivienda (FONAVI, PROCREAR, Techo Digno): muchas casas iguales en fila. En
 * una celda, si hay 8 o más casas bajas de 30 a 110 m² con la misma superficie (±7 %) y el mismo
 * rumbo (±6°), son del mismo plan: toman todas la misma semilla de estilo (mismo color, techo y
 * frente). Marca `house.plan` (la semilla compartida). Devuelve cuántas marcó.
 */
export function planes(houses) {
  const cand = [];
  for (const h of houses) {
    if (h.h > 7.5 || h.box || h.church || h.school || h.canopy || h.vertices.length < 4 || h.vertices.length > 6) continue;
    const v = h.vertices;
    let area = 0,
      best = 0,
      angle = 0;
    for (let k = 0; k < v.length; k++) {
      const [a, b] = v[k],
        [c, d] = v[(k + 1) % v.length];
      area += a * d - b * c;
      const L = Math.hypot(c - a, d - b);
      if (L > best) (best = L), (angle = Math.atan2(d - b, c - a));
    }
    area = Math.abs(area) / 2;
    if (area < 30 || area > 110) continue;
    // Rumbo módulo 90°: un rectángulo da lo mismo por cualquier lado largo.
    const dir = ((angle % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    cand.push({ h, area, dir });
  }
  cand.sort((a, b) => a.area - b.area);
  let marked = 0;
  const used = new Set();
  for (let i = 0; i < cand.length; i++) {
    if (used.has(i)) continue;
    const group = [i];
    for (let j = i + 1; j < cand.length && cand[j].area <= cand[i].area * 1.07; j++) {
      if (used.has(j)) continue;
      let dd = Math.abs(cand[j].dir - cand[i].dir);
      dd = Math.min(dd, Math.PI / 2 - dd);
      if (dd < 0.105) group.push(j);
    }
    if (group.length < 8) continue;
    const shared = Math.round(cand[i].area * 1000 + cand[i].dir * 977) | 0;
    for (const j of group) {
      used.add(j);
      cand[j].h.plan = Math.abs(shared) + 1;
      marked++;
    }
  }
  return marked;
}
