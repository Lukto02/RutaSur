// Franjas de más del atlas de paredes (suburb.js, siding): medianeras, cuatro frentes de edificio, galpones y escuelas, y los rótulos de
// los edificios que no son casas ni comercios. Aparte, qué franja le toca a cada edificio (fachadas.test.js).
import { pick } from "./regional.js";
import { CARTEL, PORTON } from "./vidrios.js";

export const MEDIANERA = 20, // ciega y corrida: sin la faja oscura en cada losa
  VENTILUZ = 21, // lo mismo, con la columna de ventiluces y el conducto de los baños
  CORRIDA = 22, // ventana corrida entre antepechos (oficinas y departamentos de los 60 y 70)
  MODERNA = 23, // ventanales de aluminio oscuro (de 2000 para acá)
  PERSIANAS = 24, // living, dormitorio, cocina y baño, cada uno con su ventana y su persiana
  CHAPA = 25, // galpón de chapa con la faja traslúcida arriba
  BLOQUE = 26, // galpón de mampostería entre columnas, con las ventanas de hierro altas
  NAVE = 27, // el paño del portón de un galpón, con la puerta y la ventana de la oficina
  AULAS = 28, // ventanales en grupos con parasol: escuelas, hospitales, oficinas públicas
  ROTULOS = 29, // 4 × 4 carteles de edificios públicos e industrias
  FRANJAS = 30;
// Franjas sin el oscurecido de arriba y de abajo de cada piso: una medianera es un paño solo hasta la terraza.
export const SIN_SOMBRA = new Set([MEDIANERA, VENTILUZ, MODERNA, CHAPA, BLOQUE, NAVE, ROTULOS]);

export const NOMBRES = [
  ["ESCUELA", "#f3f1ea", "#24476e"], ["JARDÍN DE INFANTES", "#f0c94a", "#7a2b26"], ["HOSPITAL", "#f4f5f4", "#1b5d8c"], ["GUARDIA", "#c2322b", "#fff"],
  ["COMISARÍA", "#2a3d5c", "#fff"], ["BOMBEROS", "#a8241f", "#fff"], ["BIBLIOTECA", "#ece6d6", "#4a3324"], ["DEPÓSITO", "#e8e6df", "#33373a"],
  ["METALÚRGICA", "#24476e", "#fff"], ["TRANSPORTE", "#e6b93a", "#23262a"], ["FRIGORÍFICO", "#f2f4f5", "#b3261f"], ["MADERERA", "#355a3a", "#f3ead0"],
  ["SUPERMERCADO", "#c2322b", "#fff"], ["MAYORISTA", "#1f4f86", "#ffd43a"], ["MATERIALES", "#e8e6df", "#a8441f"], ["DISTRIBUIDORA", "#3b7a5a", "#fff"],
];
export const ROTULO = Object.fromEntries(NOMBRES.map(([n], i) => [n, i]));
/** El rótulo de una nave según su semilla: sólo rubros de galpón. */
export const rotuloDeNave = (seed) => [7, 8, 9, 10, 11, 14, 15, 7, 9][pick(seed, 231, 9)];

/**
 * Franja de los pisos altos de un edificio. pisos: los que tiene; vidriado: zona de torres de vidrio (Puerto Madero); institucion.
 * 0 si es de casa o de menos de tres pisos: sigue la franja 6 (ventanas comunes). Los de tres, sin balcones a la fuerza.
 */
export function franjaAlta({ seed, pisos, vidriado, institucion, industrial }) {
  if (industrial) return 0;
  if (institucion) return AULAS;
  if (pisos < 3) return 0;
  const p = pick(seed, 17, 100);
  if (pisos >= 8 && p < (vidriado ? 80 : 14)) return 13;
  if (pisos === 3) return p < 40 ? PERSIANAS : p < 62 ? 12 : p < 72 ? MODERNA : 0;
  // Los más altos son más nuevos: menos ventana corrida y más ventanal.
  const nuevo = pisos >= 10 ? 14 : 0;
  return p < 42 ? 12 : p < 62 - nuevo / 2 ? PERSIANAS : p < 78 + nuevo / 2 ? MODERNA : p < 88 ? CORRIDA : 0;
}
/** Tinte del muro cortina: todos eran del mismo celeste. Cristal azul, gris, verdoso, bronce o casi negro. */
export const tinteCortina = (seed) => [0xf2f4f5, 0xf2f4f5, 0xe2dcd2, 0xbfd0b8, 0xd2a87c, 0x8b9096, 0xb9c3c9][pick(seed, 234, 7)];
/** ¿Lleva balcones? Con ventana corrida o muro cortina, no; con puertas-ventana o ventanales, siempre. */
export const conBalcones = (franja, seed) => franja !== 13 && franja !== CORRIDA && franja !== AULAS && (franja === 12 || franja === MODERNA || pick(seed, 232, 10) < 7);
/** Franja de una pared sin frente: medianera o costado. `nivel`: el piso; k: qué pared. */
export function franjaCiega(seed, k, nivel, pisos) {
  // La columna de ventiluces es la misma en todos los pisos de esa pared.
  if (pisos >= 3) return pick(seed, 233 + k, 10) < 4 ? VENTILUZ : MEDIANERA;
  return nivel ? (pick(seed, 9 + k * 3 + nivel, 3) ? MEDIANERA : VENTILUZ) : pick(seed, 9 + k * 3, 3) ? 8 : 9;
}

/** Dibuja la franja `i` con su esquina de arriba en `y`. rect y windowAt: los de siding. Devuelve true si era suya. */
export function pintarFachada(g, i, y, rect, windowAt, rec) {
  let s = 700 + i;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const vidrio = (x, t, w, h, claro = 0) => {
    const q = g.createLinearGradient(0, y + t, 0, y + t + h);
    q.addColorStop(0, claro ? "#8ba0ab" : "#6e808a");
    q.addColorStop(0.55, claro ? "#4c5f6a" : "#33424c");
    q.addColorStop(1, claro ? "#33424b" : "#1c2628");
    rect(x, y + t, w, h, q);
    rec?.vidrio(x, y + t, w, h);
  };
  // Persiana de enrollar que baja `baja` px desde el dintel.
  const persiana = (x, t, w, baja, c = "#c4beb0", raya = "#9d978a") => {
    rect(x, y + t, w, baja, c);
    for (let k = 5; k < baja; k += 6) rect(x, y + t + k, w, 1.5, raya);
  };
  if (i === MEDIANERA || i === VENTILUZ) {
    rect(0, y, 1024, 256, "#fff");
    // Se adivina la losa: una línea apenas más clara. Y paños de revoque de distinta tanda.
    rect(0, y + 2, 1024, 4, "#efece5");
    for (let k = 0; k < 7; k++) rect(rnd() * 900, y + 12 + rnd() * 150, 60 + rnd() * 190, 30 + rnd() * 70, rnd() < 0.5 ? "#f2efe9" : "#f8f6f2");
    if (i === VENTILUZ) {
      for (const [x, t] of [[420, 66], [508, 66]]) {
        rect(x - 5, y + t - 5, 56, 58, "#e6e1d7");
        rect(x, y + t, 46, 48, "#20282c");
        rec?.hueco(x, y + t, 46, 48);
        for (let k = 0; k < 4; k++) vidrio(x + 3, t + 3 + k * 11, 40, 9);
      }
      // El conducto de los baños: chapa galvanizada, corrido de abajo arriba.
      rect(585, y, 5, 256, "#8f8d88");
      rect(590, y, 24, 256, "#c9cbca");
      rect(594, y, 5, 256, "#e6e8e7");
      rect(614, y, 4, 256, "#a3a19b");
      rect(586, y + 120, 32, 5, "#8a8c8b");
    }
    return true;
  }
  if (i === CORRIDA) {
    rect(0, y, 1024, 256, "#fff");
    rect(0, y + 40, 1024, 132, "#20282c");
    rec?.hueco(0, y + 40, 1024, 132);
    for (let k = 0; k < 10; k++) {
      const x = k * 102.4;
      vidrio(x + 4, 45, 95, 122);
      const c = rnd();
      // Cortinas venecianas a distintas alturas, alguna cerrada.
      if (c < 0.55) persiana(x + 5, 46, 93, 18 + rnd() * (c < 0.15 ? 98 : 50), "#d8d4c9", "#b1ac9f");
      rect(x - 3, y + 40, 7, 132, "#b9bbb8");
      rect(x + 4, y + 132, 95, 3, "#b9bbb8");
    }
    rect(0, y + 34, 1024, 7, "#d6d0c4");
    rect(0, y + 171, 1024, 9, "#d9d3c7");
    rect(0, y + 180, 1024, 5, "#8f8a80");
    for (let x = 204; x < 1024; x += 205) rect(x, y + 186, 2, 70, "#d5d0c5"); // junta de los antepechos premoldeados
    return true;
  }
  if (i === MODERNA) {
    rect(0, y, 1024, 256, "#fff");
    for (const [n, x, w] of [[0, 46, 400], [1, 560, 250], [2, 870, 96]]) {
      const t = n === 2 ? 64 : 30, h = n === 2 ? 110 : 212;
      rect(x, y + t, w, h, "#17191b");
      rec?.hueco(x, y + t, w, h);
      const hojas = n === 0 ? 3 : n === 1 ? 2 : 1, a = (w - 8) / hojas;
      for (let k = 0; k < hojas; k++) vidrio(x + 6 + k * a, t + 6, a - 5, h - 12, 1);
      // Cortinas claras recogidas a un costado.
      if (n < 2) for (let k = 0; k < (n ? 7 : 12); k++) rect(x + 9 + k * 9, y + t + 7, 7, h - 15, k % 2 ? "#c9c9c4" : "#b5b6b2");
      for (let k = 1; k < hojas; k++) rect(x + 3 + k * a, y + t, 6, h, "#24272a");
      rect(x, y + t, w, 5, "#101213");
    }
    rect(0, y, 1024, 9, "#e2dfd8");
    rect(0, y + 250, 1024, 6, "#d8d4cb");
    return true;
  }
  if (i === PERSIANAS) {
    rect(0, y, 1024, 256, "#fff");
    // [x, arriba, ancho, alto, cuánto baja la persiana]
    for (const [x, t, w, h, b] of [[44, 62, 236, 124, 0.32], [352, 62, 150, 124, 0.95], [572, 62, 150, 124, 0.12], [792, 74, 92, 86, 0], [926, 62, 46, 50, 0]]) {
      rect(x - 8, y + t - 14, w + 16, h + 22, "#ece7dc");
      rect(x, y + t, w, h, "#192329");
      rec?.hueco(x, y + t, w, h);
      const hojas = w > 200 ? 3 : w > 60 ? 2 : 1, a = w / hojas;
      for (let k = 0; k < hojas; k++) vidrio(x + 4 + k * a, t + 4, a - 7, h - 8);
      if (b) persiana(x + 2, t + 2, w - 4, (h - 4) * b);
      rect(x - 12, y + t + h + 2, w + 24, 8, "#ddd6c9");
      rect(x - 10, y + t + h + 10, w + 20, 5, "#a49e92");
    }
    rect(0, y, 1024, 8, "#d5cfc3");
    return true;
  }
  if (i === CHAPA) {
    // Chapa trapezoidal: un piso entero de 6 a 9 m, así que acá 1 m son unos 35 px de alto y 93 de ancho.
    for (let x = 0, k = 0; x < 1024; x += 16, k++) {
      rect(x, y, 16, 256, k % 7 === 6 ? "#e9ebea" : "#f6f7f6");
      rect(x, y, 3, 256, "#b9bdbc");
      rect(x + 3, y, 3, 256, "#ffffff");
      rect(x + 11, y, 3, 256, "#d3d7d5");
    }
    for (const t of [92, 178]) rect(0, y + t, 1024, 2, "#a6aaa8");
    // Chapas traslúcidas bajo el alero y el zócalo de material.
    for (let k = 0; k < 4; k++) rect(16 + k * 256, y + 16, 176, 34, "#b9cbbf"), rect(16 + k * 256, y + 32, 176, 2, "#94a69b");
    rect(0, y + 218, 1024, 38, "#b7b1a6");
    rect(0, y + 218, 1024, 3, "#8c877d");
    return true;
  }
  if (i === BLOQUE || i === NAVE) {
    rect(0, y, 1024, 256, "#fff");
    for (let t = 8; t < 250; t += 7) rect(0, y + t, 1024, 1, "#eae7e0"); // hiladas del bloque
    const ventanas = i === BLOQUE ? [70, 330, 580, 840] : [700, 860];
    for (const x of ventanas) {
      const w = i === BLOQUE ? 120 : 110;
      rect(x - 6, y + 34, w + 12, 54, "#d2ccc0");
      rect(x, y + 38, w, 44, "#20282c");
      rec?.hueco(x, y + 38, w, 44);
      // Paños chicos de hierro, algunos tapados o pintados.
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) {
        const px = x + 3 + a * (w / 4), pw = w / 4 - 5;
        if (rnd() < 0.18) rect(px, y + 41 + b * 20, pw, 17, "#a9a69c");
        else vidrio(px, 41 + b * 20, pw, 17);
      }
      rect(x - 8, y + 83, w + 16, 4, "#b1ab9f");
    }
    for (const x of [0, 512, 1004]) rect(x, y, 20, 256, "#dcd7cd"), rect(x + 20, y, 3, 256, "#a9a498");
    rect(0, y, 1024, 12, "#d8d3c9");
    rect(0, y + 232, 1024, 24, "#a7a196");
    if (i === NAVE) {
      // Portón corredizo de chapa de unos 5 m con su puerta de escape, y la oficina: puerta y ventana con reja.
      rect(46, y + 78, 448, 178, "#4a4e51");
      rec?.hueco(46, y + 78, 448, 178, PORTON);
      for (let k = 0; k < 28; k++) rect(52 + k * 15.6, y + 86, 12, 170, k % 2 ? "#9a9e9f" : "#8d9193");
      rect(46, y + 72, 470, 7, "#33373a");
      rect(268, y + 86, 5, 170, "#3e4245");
      rect(52, y + 168, 436, 4, "#5c6163");
      rect(190, y + 184, 52, 72, "#7b7f80");
      rect(232, y + 216, 5, 8, "#22272a");
      rect(560, y + 180, 78, 76, "#3b4144");
      rec?.hueco(560, y + 180, 78, 76, PORTON);
      rect(566, y + 185, 66, 71, "#5d6a72");
      rect(690, y + 178, 262, 46, "#e6e1d7");
      rect(698, y + 182, 246, 38, "#192329");
      rec?.hueco(698, y + 182, 246, 38);
      for (let k = 0; k < 3; k++) vidrio(702 + k * 82, 185, 74, 32);
      for (let x = 702; x < 944; x += 12) rect(x, y + 180, 2, 42, "#2b2f31");
    }
    return true;
  }
  if (i === AULAS) {
    rect(0, y, 1024, 256, "#fff");
    for (let q = 0; q < 3; q++) {
      const x = 40 + q * 341;
      rect(x - 10, y + 40, 282, 150, "#e2ddd2");
      rect(x, y + 50, 262, 128, "#1b2429");
      rec?.hueco(x, y + 50, 262, 128);
      for (let k = 0; k < 4; k++) {
        vidrio(x + 4 + k * 65, 54, 58, 34);
        vidrio(x + 4 + k * 65, 93, 58, 81);

      }
      // Parasol de hormigón y su sombra.
      rect(x - 16, y + 34, 294, 9, "#d3cdc1");
      rect(x - 16, y + 43, 294, 5, "#77736b");
      rect(x - 12, y + 179, 286, 8, "#cfc9bd");
    }
    for (const x of [0, 341, 682]) rect(x - 4, y, 12, 256, "#ece8df");
    return true;
  }
  if (i === ROTULOS) {
    NOMBRES.forEach(([texto, fondo, tinta], k) => {
      const x = (k % 4) * 256, t = y + (k >> 2) * 64;
      rect(x, t, 256, 64, fondo);
      rec?.hueco(x, t, 256, 64, CARTEL);
      g.fillStyle = "#00000022";
      g.fillRect(x, t + 58, 256, 6);
      g.fillStyle = tinta;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `bold ${texto.length > 14 ? 21 : texto.length > 10 ? 27 : 34}px Arial`;
      g.fillText(texto, x + 128, t + 31);
    });
    g.textBaseline = "alphabetic";
    return true;
  }
  return false;
}
