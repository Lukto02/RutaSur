// Los edificios públicos de un pueblo, en pasos (generadores: ceden entre partes) y sin navegador. Las medidas salen de la planta de
// OpenStreetMap o de la huella, y las proporciones, de fotos de cada región (README, "Centros de pueblos").
//   modelo(k, l, e): k, la Obra de cerca; l, la de lejos (sólo los volúmenes); los dos ya en el marco del edificio.
//   e: { w (frente), d (fondo), seed, estilo (regional.js), marcas, poblacion, nombre, pueblo, bajo (m que baja el suelo), cartel(...) }
import { MAT } from "./pueblos-kit.js";
import { pick } from "../barrios/regional.js";

const { revoque: REV, ladrillo: LAD, piedra: PIE, tabla: TAB, chapa: CHA, teja: TEJ, vidrio: VID, luz: LUZ } = MAT;
const de = (seed, sal, lista) => lista[pick(seed, sal, lista.length)];
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const PIZARRA = 0x565b60,
  COBRE = 0x6f9486,
  MADERA = 0x5a3b26,
  HUECO = 0x17191b;

/** Qué iglesia le toca: por la región, la época y el tamaño. */
// Casi todas las catedrales son de antes de 1940: neoclásicas o italianizantes, de dos torres y cúpula (La Rioja, Catamarca, Tucumán, Santiago,
// Paraná, Corrientes, Salta, Posadas, San Luis). Son modernas donde la vieja la tiró el terremoto (San Juan y Mendoza) y en la Patagonia (Neuquén).
const CATEDRAL_NUEVA = new Set(["valle", "patagonia", "andino"]);
/** ¿Zona de los terremotos de 1861 y 1944? */
export const sismica = (lat, lon) => lat < -30.5 && lat > -34 && lon < -67.6;
export const CIUDAD = 60000; // habitantes: de acá para arriba la iglesia principal es una catedral
export function iglesiaDe({ estilo, seed, marcas = 0, w, poblacion = 0, sismo = false }) {
  const u = pick(seed, 71, 100),
    grande = marcas & 2 && w >= 13;
  // La de La Rioja (35 × 73 m) salía como una capilla de adobe estirada: un galpón blanco sobre la calle.
  if (grande && poblacion > CIUDAD) return !sismo && !CATEDRAL_NUEVA.has(estilo) ? (u < 88 ? "dostorres" : "clasica") : u < 70 ? "moderna" : "romanica";
  if (marcas & 32) return "colonial";
  if (estilo === "quebrada") return "colonial";
  if (estilo === "noa") return u < 70 ? "colonial" : u < 90 ? "romanica" : "moderna";
  if (estilo === "patagonia") return grande ? (u < 60 ? "romanica" : "moderna") : u < 40 ? "chapa" : u < 70 ? "madera" : "moderna";
  if (estilo === "andino") return u < 80 ? "madera" : "moderna";
  if (estilo === "nea") return u < 45 ? "romanica" : u < 70 ? "gotica" : "moderna";
  if (estilo === "cuyo") return u < 35 ? "colonial" : u < 75 ? "romanica" : "moderna";
  if (grande) return u < (poblacion > 15000 ? 35 : 10) ? "dostorres" : u < 60 ? "gotica" : u < 88 ? "clasica" : "romanica";
  return u < 30 ? "gotica" : u < 50 ? "clasica" : u < 75 ? "romanica" : "moderna";
}

// Aguja de cuatro u ocho lados con cruz.
function aguja(k, x, y, z, lado, h, color, lados = 4, foco = 0.5) {
  k.torno(x, y, z, [[lado * (lados === 4 ? 0.74 : 0.56), 0], [0, h]], color, { lados, facetas: true, giro: 45, mat: MAT.liso, foco });
  k.cruz(x, y + h - 0.15, z, Math.min(2, lado * 0.45), 0x3a3631, { foco });
}
// Cuatro caras de una torre: llama a f(lado, x, z) con el medio de cada una.
function caras(x, z, w, f, d = w) {
  f(0, x, z - d / 2);
  f(90, x + w / 2, z);
  f(180, x, z + d / 2);
  f(270, x - w / 2, z);
}
function reloj(k, x, y, z, r, lado) {
  const a = (lado * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    P = (u, v, f) => [x - u * c + f * s, y + v, z - u * s - f * c],
    ro = (r, f, col, mat) => k.cara(Array.from({ length: 12 }, (_, i) => P(r * Math.cos((i / 6) * Math.PI), r * Math.sin((i / 6) * Math.PI), f)), col, { mat, foco: 0.6 });
  ro(r * 1.14, 0.06, 0x2c2d2e, 0);
  ro(r, 0.1, 0xf1ecdb, LUZ);
  k.cara([P(-0.05, -0.05, 0.14), P(0.05, -0.05, 0.14), P(0.03, r * 0.8, 0.14), P(-0.03, r * 0.8, 0.14)], 0x18191a);
  k.cara([P(0, 0.06, 0.14), P(0, -0.06, 0.14), P(r * 0.55, r * 0.22, 0.14), P(r * 0.53, r * 0.3, 0.14)], 0x18191a);
}
// Cornisa que vuela alrededor de un cuerpo.
const cornisa = (k, x, y, z, w, d, color, alto = 0.35, vuela = 0.25, o = {}) => k.caja(x, y, z, w + vuela * 2, alto, d + vuela * 2, color, { abajo: true, ...o });

export function* iglesia(k, l, e) {
  const { w, d, seed } = e,
    tipo = e.tipo ?? iglesiaDe(e),
    b = e.bajo ?? 0.6,
    F = -d / 2, // el frente
    foco = 0.55;
  if (tipo === "colonial") {
    // Adobe o ladrillo encalado, muros anchos sin molduras, pocas aberturas chicas; una o dos torres bajas con cupulín o espadaña.
    const cal = de(seed, 1, [0xf3efe3, 0xf3efe3, 0xefe3c4, 0xeed9a4, 0xe8d3b6]),
      H = lim(w * 0.52, 3.6, 8.5),
      o = { mat: REV, foco },
      chica = w < 9 || (!(e.marcas & 2) && pick(seed, 2, 3) > 0),
      dos = !chica && pick(seed, 3, 5) < 3,
      T = lim(w * 0.27, 2.6, 5.2),
      adobe = e.estilo === "quebrada" && pick(seed, 4, 3) === 0;
    k.caja(0, -b, 0.4, w, H + b, d - 0.8, cal, o);
    k.dosAguas(0, H, 0.6, w, w * 0.2, d - 1.2, adobe ? 0xa5855f : 0xa3543a, { alero: 0.3, mat: adobe ? REV : TEJ, pared: cal, focoPared: foco });
    l.caja(0, -b, 0.4, w, H + b, d - 0.8, cal, { foco }).dosAguas(0, H, 0.6, w, w * 0.2, d - 1.2, 0xa3543a, { alero: 0.3, mat: 0, pared: cal, matPared: 0 });
    yield;
    // Frontis con el remate curvo entre las torres.
    const an = dos ? w - T * 2 : chica ? w : w - T,
      cx = chica || dos ? 0 : T / 2;
    k.caja(cx, -b, F + 0.45, an + 0.1, H + b + 0.5, 0.9, cal, o);
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push([an * 0.36 * Math.cos((i / 10) * Math.PI), H + 0.5 + w * 0.13 * Math.sin((i / 10) * Math.PI)]);
    k.cara(pts.map(([x, y]) => [cx - x, y, F]), cal, o).cara(pts.map(([x, y]) => [cx + x, y, F + 0.9]), cal, o);
    for (let i = 0; i < 10; i++) {
      const [p, q] = pts[i],
        [r, s] = pts[i + 1];
      k.cara([[cx + p, q, F + 0.9], [cx + p, q, F], [cx + r, s, F], [cx + r, s, F + 0.9]], cal, o);
    }
    k.abertura(cx, 0.15, F, lim(w * 0.17, 1.5, 2.6), lim(H * 0.5, 2.4, 4), { forma: pick(seed, 5, 2) ? "medio" : "recto", pano: MADERA, mat: TAB, marco: cal, ancho: 0.25, sale: 0.14, foco });
    k.caja(cx, 0, F - 0.5, lim(w * 0.3, 2.6, 5), 0.15, 1, 0xa89a84, { mat: PIE });
    k.abertura(cx, H * 0.68, F, 1, 1.3, { pano: HUECO, mat: 0, marco: cal, ancho: 0.15 });
    k.cruz(cx, H + 0.4 + w * 0.13, F + 0.45, 1.3, 0x4a3a2c, { foco });
    yield;
    if (chica) {
      // Espadaña: el paño de las campanas sobre un costado del frente.
      const sx = -w * 0.28,
        y = H + 0.4;
      k.arqueria(sx, y, F + 0.45, 2.6, 2.4, 0.7, [[0, 1.2, 1.9]], cal, o);
      k.dosAguas(sx, y + 2.4, F + 0.45, 2.6, 0.7, 0.7, cal, { alero: 0.15, mat: REV, pared: cal, foco });
      k.torno(sx, y + 0.75, F + 0.45, [[0.36, 0], [0.24, 0.3], [0.16, 0.6], [0, 0.68]], 0x5b4a2c, { lados: 8, foco });
      k.cruz(sx, y + 3, F + 0.45, 0.9, 0x4a3a2c);
      l.caja(sx, y, F + 0.45, 2.6, 2.6, 0.7, cal, { foco });
    } else
      for (const s of dos ? [-1, 1] : [-1]) {
        const x = s * (w / 2 - T / 2),
          z = F + T / 2 - 0.15,
          y1 = H + 1.1,
          y2 = y1 + T * 0.95;
        k.caja(x, -b, z, T + 0.3, y1 + b, T + 0.3, cal, o);
        cornisa(k, x, y1 - 0.2, z, T + 0.3, T + 0.3, cal, 0.3, 0.2, { foco });
        // Cuerpo de campanas: cuatro pilares y los arcos.
        const q = T * 0.86;
        for (const g of [0, 180]) k.arqueria(x, y1 + 0.1, z + (g ? q / 2 - 0.25 : -q / 2 + 0.25), q, y2 - y1, 0.5, [[0, q * 0.42, (y2 - y1) * 0.72]], cal, o);
        for (const g of [-1, 1]) {
          k.caja(x + g * (q / 2 - 0.25), y1 + 0.1, z, 0.5, y2 - y1, q - 1, cal, o);
          k.abertura(x + (g * q) / 2, y1 + 0.3, z, q * 0.4, (y2 - y1) * 0.68, { forma: "medio", pano: HUECO, mat: 0, ancho: 0, lado: g > 0 ? 90 : 270 });
        }
        k.torno(x, y1 + 0.7, z, [[0.5, 0], [0.34, 0.45], [0.2, 0.85], [0, 0.95]], 0x5b4a2c, { lados: 8, foco });
        cornisa(k, x, y2, z, q, q, cal, 0.3, 0.2, { foco });
        const r = q * 0.47;
        k.torno(x, y2 + 0.3, z, [[r, 0], [r, 0.4], [r * 0.93, r * 0.45], [r * 0.7, r * 0.85], [r * 0.3, r * 1.1], [0.12, r * 1.2], [0.12, r * 1.4], [0, r * 1.5]], cal, { lados: 12, mat: REV, foco });
        k.cruz(x, y2 + 0.2 + r * 1.45, z, 1, 0x4a3a2c);
        l.caja(x, -b, z, T + 0.3, y1 + b, T + 0.3, cal, { foco }).caja(x, y1, z, q, y2 - y1, q, cal, { foco }).torno(x, y2, z, [[r, 0], [r * 0.75, r * 0.8], [0, r * 1.4]], cal, { lados: 6, foco });
        yield;
      }
    for (const s of [90, 270]) {
      const x = s === 90 ? w / 2 : -w / 2,
        n = Math.max(1, Math.floor((d - 5) / 6));
      for (let i = 0; i < n; i++) {
        const z = F + 5 + (i + 0.5) * ((d - 6) / n);
        k.abertura(x, H * 0.55, z, 0.9, 1.3, { pano: HUECO, marco: cal, ancho: 0.18, lado: s, sale: 0.05 });
        if (w > 9) k.caja(x + (s === 90 ? 0.35 : -0.35), -b, z + (d - 6) / n / 2, 0.7, H * 0.7 + b, 0.9, cal, o); // contrafuerte
      }
    }
    return;
  }
  if (tipo === "chapa" || tipo === "madera") {
    // Capilla patagónica: nave chica de techo empinado, campanario angosto sobre el frente.
    const piedra = tipo === "madera",
      H = lim(w * 0.42, 3, 5.5),
      R = w * (piedra ? 0.75 : 0.48),
      m = piedra ? TAB : CHA,
      col = piedra ? de(seed, 1, [0x8a5d38, 0x74492c, 0x9b7248]) : de(seed, 1, [0x9aa1a3, 0xe6e4da, 0xc9d2cf, 0xd8c79c]),
      te = piedra ? de(seed, 2, [0x4a4f53, 0x5e3a2b, 0x3f5146]) : de(seed, 2, [0x8d3a30, 0x7f8689, 0x3f6150]),
      ma = piedra ? 0x4a2f1d : 0xf2efe6,
      T = lim(w * 0.3, 2, 3.4),
      o = { mat: m, foco };
    k.caja(0, -b, 0, w + 0.12, b + (piedra ? 1.3 : 0.4), d + 0.12, piedra ? 0x8b857b : 0x9d978c, { mat: PIE });
    k.caja(0, 0, 0, w, H, d, col, o);
    k.dosAguas(0, H, 0, w, R, d, te, { alero: 0.6, mat: piedra ? TEJ : CHA, pared: col, matPared: m, focoPared: foco });
    l.caja(0, -b, 0, w, H + b, d, col, { foco }).dosAguas(0, H, 0, w, R, d, te, { alero: 0.6, mat: 0, pared: col, matPared: 0 });
    yield;
    const y = H + R * 0.45,
      z = F + T / 2 - (piedra ? 0.5 : 0.1),
      top = H + R + T * 0.9;
    k.caja(0, piedra ? -b : y, z, T, top - (piedra ? -b : y), T, piedra ? 0x8b857b : col, piedra ? { mat: PIE, foco } : o);
    l.caja(0, piedra ? -b : y, z, T, top - (piedra ? -b : y), T, piedra ? 0x8b857b : col, { foco });
    caras(0, z, T, (s, x, zz) => k.abertura(x, top - T * 0.75, zz, T * 0.42, T * 0.6, { pano: HUECO, mat: 0, marco: ma, ancho: 0.1, lado: s }));
    k.torno(0, top, z, [[T * 0.86, 0], [T * 0.3, T * 0.7], [0, T * 1.9]], te, { lados: 4, facetas: true, giro: 45, mat: 0, foco });
    l.torno(0, top, z, [[T * 0.86, 0], [0, T * 1.8]], te, { lados: 4, facetas: true, giro: 45, foco });
    k.cruz(0, top + T * 1.8, z, 1.2, 0x2e2b28, { foco });
    const zp = piedra ? F - 0.5 : F;
    k.abertura(0, 0.1, piedra ? z - T / 2 : zp, 1.5, 2.6, { forma: piedra ? "ojiva" : "recto", pano: MADERA, mat: TAB, marco: ma, ancho: 0.15, foco });
    if (w > 6) for (const s of [-1, 1]) k.abertura(s * w * 0.32, 1.2, F, 0.8, 1.7, { forma: piedra ? "ojiva" : "recto", marco: ma, ancho: 0.12 });
    if (!piedra) k.abertura(0, H + 0.2, F, 0.9, 1.2, { forma: "ojiva", marco: ma, ancho: 0.12 });
    const n = Math.max(2, Math.floor(d / 3.6));
    for (let i = 0; i < n; i++) for (const s of [90, 270]) k.abertura(s === 90 ? w / 2 : -w / 2, 1.25, F + ((i + 0.5) * d) / n, 0.8, 1.6, { forma: piedra ? "ojiva" : "recto", marco: ma, ancho: 0.12, lado: s });
    return;
  }
  if (tipo === "moderna") {
    // Las de los años 60 y 70: techo casi hasta el piso o caja de ladrillo con el campanario de hormigón aparte.
    const V = w < 17 && pick(seed, 1, 2), // la de techo hasta el piso, sólo chica: en una de 35 m era una carpa roja de media cuadra
      hor = 0xb9b4a9,
      te = de(seed, 2, [0xa3543a, 0x6b6f72, 0x8a5a44]),
      o = { mat: REV, foco };
    if (V) {
      const R = lim(w * 0.85, 6, 14);
      k.caja(0, -b, 0, w, b + 0.8, d, hor, o);
      k.dosAguas(0, 0.8, 0, w, R, d, te, { alero: 0.5, frente: 1.6, mat: TEJ, pared: 0xa4664c, matPared: LAD, focoPared: foco });
      l.dosAguas(0, 0.2, 0, w, R + 0.6, d, te, { alero: 0.5, frente: 1.6, mat: 0, pared: 0x8f5842, matPared: 0 });
      // Vitral a lo alto del frente.
      const a = w * 0.13;
      k.cara([[a, 3.1, F - 0.06], [-a, 3.1, F - 0.06], [0, 0.8 + R * 0.86, F - 0.06]], 0x35566b, { mat: VID });
      for (let y = 3.6; y < R * 0.75; y += 1.1) k.caja(0, y, F - 0.08, a * 2 * (1 - (y - 3.1) / (R * 0.86 - 2.3)), 0.08, 0.08, hor);
      k.caja(0, 2.9, F - 0.7, w * 0.4, 0.16, 1.7, hor, { abajo: true, foco });
    } else {
      const H = lim(w * 0.5, 4.5, 9);
      k.caja(0, -b, 0, w, H + b, d, 0xa4664c, { mat: LAD, foco, tapa: 0x8b8780 });
      k.caja(0, H, 0, w + 0.8, 0.45, d + 0.8, hor, { ...o, abajo: true });
      l.caja(0, -b, 0, w, H + b + 0.4, d, 0x8f5842, { foco });
      for (let i = 0; i < 5; i++) k.abertura((i - 2) * w * 0.16, 3.1, F, w * 0.07, H - 3.8, { pano: [0x3b6a8c, 0x8a5a2c, 0x3b7a5a, 0x8a5a2c, 0x3b6a8c][i], marco: hor, ancho: 0.1 });
      k.caja(0, 2.75, F - 0.9, w * 0.5, 0.18, 2, hor, { abajo: true, foco });
      const n = Math.max(2, Math.floor(d / 4));
      for (let i = 0; i < n; i++) for (const s of [90, 270]) k.abertura(s === 90 ? w / 2 : -w / 2, 1.2, F + ((i + 0.5) * d) / n, 0.5, H - 2.2, { marco: hor, ancho: 0.1, lado: s });
    }
    yield;
    k.abertura(0, 0, F - 0.04, 2.2, 2.6, { pano: 0x5b3c26, mat: TAB, marco: hor, ancho: 0.15 });
    // Dos láminas de hormigón con la campana entre medio y la cruz.
    const x = -w / 2 + 1.1,
      z = F + 1.2,
      h = lim(w * 1.15, 10, 19);
    for (const s of [-1, 1]) {
      k.caja(x + s * 0.8, -b, z, 0.35, h + b + (s > 0 ? 0 : 1.2), 1.6, hor, o);
      l.caja(x + s * 0.8, -b, z, 0.35, h + b, 1.6, hor, { foco });
    }
    for (const y of [h * 0.6, h * 0.86]) k.caja(x, y, z, 1.6, 0.3, 1.2, hor, { ...o, abajo: true });
    k.torno(x, h * 0.67, z, [[0.45, 0], [0.3, 0.4], [0.18, 0.75], [0, 0.85]], 0x5b4a2c, { lados: 8, foco });
    k.cruz(x, h - 0.2, z, 2.4, 0x2e2b28, { foco: 1 });
    return;
  }
  // Las de la inmigración (1880-1930): góticas de ladrillo, clásicas con torre en el eje o románicas con la torre al costado.
  const gotica = tipo === "gotica",
    dos = tipo === "dostorres",
    lateral = tipo === "romanica",
    catedral = !gotica && e.marcas & 2 && e.poblacion > CIUDAD && w >= 13,
    vista = gotica ? pick(seed, 1, 5) < 4 : lateral ? pick(seed, 1, 5) < 2 : !catedral && pick(seed, 1, 5) < 1,
    col = vista ? de(seed, 2, [0x9c5f49, 0x91563f, 0xa66f55]) : de(seed, 2, catedral ? [0xc9ad8c, 0xd8c3a0, 0xcdb597, 0xe0c9a8, 0xd6b9a4] : [0xe9dfc6, 0xf1eadb, 0xe6cfa6, 0xe9c9b6, 0xd9d3c6, 0xe8d58f]),
    mol = vista ? (pick(seed, 3, 3) ? 0xe9e1cf : col) : de(seed, 3, [0xf7f3e8, 0xf7f3e8, 0xc99b86, 0xb9a688]),
    m = vista ? LAD : REV,
    forma = gotica ? "ojiva" : "medio",
    o = { mat: m, foco },
    // La cúpula de una catedral es de azulejo o de teja vieja, no roja (Paraná, La Rioja).
    ch = gotica ? de(seed, 4, [PIZARRA, PIZARRA, COBRE]) : de(seed, 4, [PIZARRA, COBRE, catedral ? 0x86604c : 0x9a4a34]),
    H = lim(w * 0.5, 4.5, 11),
    R = w * (gotica ? 0.42 : 0.26),
    T = dos ? lim(w * 0.25, 3, 6) : lateral ? lim(w * 0.28, 2.8, 5.5) : lim(w * 0.33, 2.8, 6.5),
    te = de(seed, 5, [0x8e9295, 0x8e9295, 0xa3543a]);
  k.caja(0, -b, 0, w + 0.24, b + 0.7, d + 0.24, vista ? 0xb9b0a0 : 0xa79f91, { mat: PIE });
  k.caja(0, 0, 0, w, H, d, col, o);
  k.dosAguas(0, H, 0, w, R, d, te, { alero: 0.35, frente: -0.4, mat: te === 0xa3543a ? TEJ : CHA, pared: col, matPared: m, focoPared: foco });
  l.caja(0, -b, 0, w, H + b, d, col, { foco }).dosAguas(0, H, 0, w, R, d, te, { alero: 0.35, frente: 0, mat: 0, pared: col, matPared: 0 });
  yield;
  // Piñón del frente con su moldura, por delante del techo.
  k.cara([[w / 2 + 0.2, H, F - 0.12], [-w / 2 - 0.2, H, F - 0.12], [0, H + R + 0.55, F - 0.12]], col, o);
  for (const s of [-1, 1]) k.barra([s * (w / 2 + 0.3), H + 0.05, F - 0.1], [0, H + R + 0.6, F - 0.1], 0.24, mol, { foco });
  if (!gotica) cornisa(k, 0, H - 0.25, F + 0.2, w, 0.6, mol, 0.4, 0.2, { foco });
  // Pilastras o contrafuertes, y ventanas de la nave.
  const n = Math.max(2, Math.round((d - 4) / 4.2)),
    pa = (d - 3) / n;
  for (const s of [90, 270]) {
    const x = s === 90 ? w / 2 : -w / 2,
      q = Math.sign(x);
    for (let i = 0; i < n; i++) {
      const z = F + 3 + (i + 0.5) * pa;
      k.abertura(x, H * 0.34, z, Math.min(1.5, pa * 0.34), H * 0.48, { forma, marco: mol, lado: s, ancho: 0.16 });
      k.caja(x + q * 0.25, -b, z + pa / 2 - 0.3, 0.5, H * 0.82 + b, 0.7, gotica ? col : mol, { mat: gotica ? m : 0 });
    }
    cornisa(k, x * 0.98, H - 0.3, 0, 0.5, d - 0.6, mol, 0.3, 0.15);
    yield;
  }
  if (catedral) {
    // La cúpula sobre el crucero, con su tambor de ventanas y la linterna; y el segundo orden de ventanas y puertas de la nave, que en 70 m de largo
    // es la pared que se ve desde la calle.
    const z = F + d * 0.68,
      r = lim(w * 0.2, 3, 6.5),
      y = H + R * 0.55,
      y1 = y + r * 1.05;
    k.torno(0, y, z, [[r, 0], [r, r * 1.05]], col, { lados: 16, mat: m, foco });
    k.torno(0, y1, z, [[r * 1.12, 0], [r * 1.12, 0.45], [r, 0.5]], mol, { lados: 16, foco });
    k.torno(0, y1 + 0.45, z, [[r, 0], [r * 0.96, r * 0.38], [r * 0.8, r * 0.72], [r * 0.52, r * 0.95], [r * 0.2, r * 1.06]], ch, { lados: 16, foco });
    k.torno(0, y1 + 0.4 + r * 1.04, z, [[r * 0.2, 0], [r * 0.2, r * 0.32], [r * 0.24, r * 0.34], [0, r * 0.6]], mol, { lados: 8, foco });
    k.cruz(0, y1 + r * 1.6, z, 1.8, 0x3a3631, { foco });
    for (let i = 0; i < 8; i++) k.girado(0, z, i * 45 + 22.5, () => k.abertura(0, y + r * 0.22, -r * 0.985, r * 0.3, r * 0.62, { forma: "medio", marco: mol, ancho: 0.12 }));
    l.torno(0, y, z, [[r, 0], [r, r * 1.2], [r * 0.8, r * 1.95], [0, r * 2.5]], ch, { lados: 8, foco });
    yield;
    for (const s of [90, 270]) {
      const x = s === 90 ? w / 2 : -w / 2;
      k.caja(x, H * 0.24, 0, 0.36, 0.22, d - 0.6, mol, { foco }); // la faja que ata las ventanas
      k.caja(x, H - 0.05, 0, 0.5, 0.9, d - 0.4, col, o); // pretil sobre la cornisa: tapa el techo de chapa
      k.abertura(x, 0.2, z, 2.2, Math.min(4, H * 0.42), { forma, pano: MADERA, mat: TAB, marco: mol, ancho: 0.3, sale: 0.2, lado: s, foco });
    }
    yield;
  }
  const puerta = lim(w * 0.15, 1.7, 3),
    altoP = lim(H * 0.55, 3, 5.2);
  const portal = (x, z, a, h) => {
    k.abertura(x, 0.3, z, a, h, { forma, pano: MADERA, mat: TAB, marco: mol, ancho: 0.35, sale: 0.3, foco });
    k.caja(x, 0, z - 0.8, a + 2.2, 0.15, 1.7, 0xb4ac9d, { mat: PIE }).caja(x, 0.15, z - 0.5, a + 1.4, 0.15, 1.1, 0xb4ac9d, { mat: PIE });
  };
  const torre = (x, z, alto, conReloj) => {
    // Base, cuerpo del reloj, campanas y remate; cada uno un poco más angosto.
    const y1 = alto * 0.52,
      y2 = alto * 0.8,
      a = T * 0.92;
    k.caja(x, -b, z, T, y1 + b, T, col, o);
    cornisa(k, x, y1 - 0.1, z, T, T, mol, 0.4, 0.22, { foco });
    k.caja(x, y1, z, a, y2 - y1, a, col, o);
    cornisa(k, x, y2, z, a, a, mol, 0.45, 0.32, { foco });
    l.caja(x, -b, z, T, y1 + b, T, col, { foco }).caja(x, y1, z, a, y2 - y1 + 0.4, a, col, { foco });
    const hc = y2 - y1;
    caras(x, z, a, (s, cx, cz) => {
      for (const u of [-1, 1]) {
        const c = Math.cos((s * Math.PI) / 180),
          v = Math.sin((s * Math.PI) / 180);
        k.abertura(cx - u * a * 0.19 * c, y1 + hc * (conReloj ? 0.42 : 0.28), cz - u * a * 0.19 * v, a * 0.24, hc * (conReloj ? 0.46 : 0.56), { forma, pano: HUECO, mat: 0, marco: mol, ancho: 0.12, lado: s });
      }
      if (conReloj && s !== 180) reloj(k, cx, y1 + hc * 0.22, cz, Math.min(0.95, a * 0.2), s);
    });
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      k.caja(x + (u * a) / 2, y1 + 0.3, z + (v * a) / 2, 0.45, hc - 0.3, 0.45, mol, { foco });
      if (gotica) k.torno(x + u * a * 0.46, y2 + 0.45, z + v * a * 0.46, [[0.32, 0], [0.32, 0.7], [0, 2.4]], ch, { lados: 4, facetas: true, giro: 45, foco });
      else k.torno(x + u * a * 0.47, y2 + 0.45, z + v * a * 0.47, [[0.14, 0], [0.3, 0.35], [0.12, 0.7], [0, 1]], mol, { lados: 6, foco });
    }
    const f = alto * (gotica ? 0.52 : 0.34);
    if (gotica || (ch !== COBRE && !lateral)) {
      aguja(k, x, y2 + 0.45, z, a * 0.94, f, ch, gotica ? 8 : 4, foco);
      l.torno(x, y2 + 0.4, z, [[a * 0.56, 0], [0, f]], ch, { lados: 6, facetas: true, foco });
    } else if (lateral) {
      k.cuatroAguas(x, y2 + 0.45, z, a, a * 0.55, a, te === 0xa3543a ? te : ch, { alero: 0.45, mat: TEJ, foco });
      k.cruz(x, y2 + 0.3 + a * 0.55, z, 1.6, 0x3a3631, { foco });
      l.cuatroAguas(x, y2 + 0.45, z, a, a * 0.55, a, ch, { mat: 0 });
    } else {
      const r = a * 0.46;
      k.torno(x, y2 + 0.45, z, [[r, 0], [r, r * 0.35], [r * 0.96, r * 0.7], [r * 0.72, r * 1.2], [r * 0.28, r * 1.55], [0.2, r * 1.6], [0.2, r * 2], [0, r * 2.3]], ch, { lados: 12, foco });
      k.cruz(x, y2 + 0.35 + r * 2.25, z, 1.5, 0x3a3631, { foco });
      l.torno(x, y2 + 0.45, z, [[r, 0], [r * 0.8, r * 1.1], [0, r * 2.1]], ch, { lados: 6, foco });
    }
  };
  const alto = lim(H + R + T * (gotica ? 0.9 : 1.3), 11, 27) * (e.marcas & 2 ? 1.12 : 0.92);
  if (dos) {
    const x = w / 2 - T / 2 + 0.3,
      z = F + T / 2 - 0.7;
    for (const s of [-1, 1]) {
      torre(s * x, z, alto, s < 0);
      k.abertura(s * x, 0.3, z - T / 2, puerta * 0.62, altoP * 0.8, { forma, pano: MADERA, mat: TAB, marco: mol, ancho: 0.25, sale: 0.2, foco });
      k.abertura(s * x, H * 0.75, z - T / 2, T * 0.25, H * 0.3, { forma, marco: mol });
      yield;
    }
    portal(0, F - 0.12, puerta, altoP);
    roseton(k, 0, H * 0.86, F - 0.12, w * 0.09, mol);
    if (catedral) {
      // El paño entre las torres es ancho: pilastras de piso a cornisa, dos puertas más y sus nichos.
      const m = w / 2 - T;
      for (const s of [-1, 1]) {
        for (const u of [0.36, 0.94]) k.caja(s * m * u, -b, F - 0.22, 0.75, H + b - 0.25, 0.4, mol, { foco });
        portal(s * m * 0.65, F - 0.12, puerta * 0.72, altoP * 0.82);
        k.abertura(s * m * 0.65, H * 0.62, F - 0.12, m * 0.17, H * 0.25, { forma, marco: mol, ancho: 0.2 });
      }
    }
  } else if (lateral) {
    torre(-w / 2 + T / 2 - 0.4, F + T / 2 + 0.8, alto * 1.05, pick(seed, 6, 2) === 0);
    yield;
    const x = T * 0.3;
    portal(x, F - 0.12, puerta, altoP);
    roseton(k, x, H * 0.95, F - 0.12, w * 0.1, mol);
    for (const s of [-1, 1]) k.abertura(x + s * w * 0.26, H * 0.36, F - 0.12, w * 0.07, H * 0.42, { forma, marco: mol, ancho: 0.18 });
  } else {
    const z = F + T / 2 - 0.9;
    torre(0, z, alto, true);
    yield;
    portal(0, z - T / 2, puerta, altoP);
    roseton(k, 0, altoP + 1.5 + T * 0.18, z - T / 2, T * 0.18, mol);
    for (const s of [-1, 1]) {
      k.abertura(s * w * 0.34, H * 0.26, F - 0.12, w * 0.09, H * 0.5, { forma, marco: mol, ancho: 0.2 });
      k.caja(s * (w / 2 - 0.2), -b, F - 0.1, 0.8, H + 0.6 + b, 0.7, gotica ? col : mol, { mat: gotica ? m : 0, foco });
      if (gotica) k.torno(s * (w / 2 - 0.2), H + 0.6, F - 0.1, [[0.45, 0], [0, 2]], ch, { lados: 4, facetas: true, giro: 45, foco });
    }
  }
}
function roseton(k, x, y, z, r, mol) {
  r = lim(r, 0.55, 1.9);
  const N = 14,
    ro = (r, f) => Array.from({ length: N }, (_, i) => [x - r * Math.cos((i / N) * 2 * Math.PI), y + r * Math.sin((i / N) * 2 * Math.PI), z - f]);
  k.cara(ro(r * 1.25, 0.05), mol, { foco: 0.55 });
  k.cara(ro(r, 0.09), 0x30505f, { mat: VID });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    k.barra([x - r * Math.cos(a), y - r * Math.sin(a), z - 0.12], [x + r * Math.cos(a), y + r * Math.sin(a), z - 0.12], 0.05, mol);
  }
}

/** Qué municipalidad le toca. */
export function municipioDe({ estilo, seed, marcas = 0, w, poblacion = 0 }) {
  if (marcas & 4) return "salamone";
  const u = pick(seed, 81, 100);
  if (estilo === "quebrada" || (estilo === "noa" && u < 65)) return "cabildo";
  if (estilo === "patagonia" || estilo === "andino") return poblacion > 25000 || u < 45 ? "moderna" : "sureña";
  if (w >= 14 && u < (poblacion > 4000 ? 62 : 35)) return "italiana";
  return "moderna";
}
export function* municipio(k, l, e) {
  const { w, d, seed } = e,
    tipo = e.tipo ?? municipioDe(e),
    b = e.bajo ?? 0.6,
    F = -d / 2,
    foco = 0.6,
    texto = e.letrero || "MUNICIPALIDAD";
  // Ventanas en fila en las cuatro caras (menos el hueco del medio del frente).
  const filas = (W, D, pisos, hp, y0, marco, { forma = "recto", an = 1.1, al = 1.7, libre = 0, paso = 3, frente = 0, panel = null } = {}) => {
    caras(0, 0, W, (s, cx, cz) => {
      const L = s % 180 ? D : W,
        n = (s === 0 && frente) || Math.max(1, Math.round((L - 1) / paso)),
        c = Math.cos((s * Math.PI) / 180),
        v = Math.sin((s * Math.PI) / 180);
      for (let p = 0; p < pisos; p++)
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) * (L / n) - L / 2;
          if (s === 0 && (Math.abs(u) < libre || (panel && Math.abs(-u - panel[0]) < panel[1]))) continue;
          k.abertura(cx - u * c, y0 + p * hp, cz - u * v, an, al, { forma, marco, lado: s, ancho: 0.14 });
        }
    }, D);
  };
  if (tipo === "salamone") {
    // Francisco Salamone, 1936-1940: cuerpo bajo y simétrico con aletas y la torre del reloj en el eje (30 m; Carhué, 36).
    const cal = de(seed, 1, [0xe9e3d3, 0xe4cfa9, 0xf0ece0]),
      o = { mat: REV, foco },
      H = 7.6,
      TT = e.torre || 30,
      A = lim(w * 0.32, 9, 15),
      T = lim(A * 0.36, 3.6, 5);
    k.caja(0, -b, 0, w, H + b, d, cal, { ...o, tapa: 0x9a958b });
    l.caja(0, -b, 0, w, H + b, d, cal, { foco });
    // Aletas que pasan el pretil, de a pares.
    const n = Math.max(6, Math.round(w / 2.6));
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (i * w) / n;
      if (Math.abs(x) < A / 2 + 0.4) continue;
      for (const q of [-0.28, 0.28]) k.caja(x + q, H - 2.2, F - 0.12, 0.3, 3.3, 0.6, cal, { ...o, abajo: true });
    }
    filas(w, d, 2, 3.5, 1.2, cal, { an: 1.5, al: 1.5, libre: A / 2 + 0.6, paso: 3.4 });
    yield;
    // Cuerpo central escalonado.
    const z = F + 2.4;
    k.caja(0, -b, z, A, H + 3 + b, 6.4, cal, o);
    k.caja(0, H + 3, z + 0.3, A * 0.66, 3, 5.2, cal, o);
    l.caja(0, -b, z, A, H + 3 + b, 6.4, cal, { foco }).caja(0, H + 3, z + 0.3, A * 0.66, 3, 5.2, cal, { foco });
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) k.caja(s * (A / 2 - 0.4 - i * 0.95), H - 1, z - 3.35, 0.42, 5.4 + i * 1.3, 0.7, cal, { ...o, abajo: true });
    k.abertura(0, 0.6, z - 3.2, 3.2, 4.2, { forma: pick(seed, 2, 2) ? "medio" : "recto", pano: 0x2b3034, marco: cal, ancho: 0.5, sale: 0.5, foco });
    k.caja(0, 5.1, z - 4.3, 5.6, 0.35, 2.4, cal, { ...o, abajo: true });
    for (let i = 0; i < 3; i++) k.caja(0, i * 0.2, z - 4.2 - (2 - i) * 0.45, 7 - i * 0.8, 0.2, 2 + 0, 0xc9c2b2, { mat: PIE });
    e.cartel?.(texto, 0, 5.75, z - 3.55, Math.min(A * 0.95, 13), 1.35, { color: "#3b3a36" });
    yield;
    // La torre: fuste con ranuras y las aletas del remate, más altas que el reloj.
    const y0 = H + 6,
      yr = TT - 5.2;
    k.caja(0, y0, z + 0.2, T, TT - 2.6 - y0, T, cal, o);
    l.caja(0, y0, z + 0.2, T, TT - 2.6 - y0, T, cal, { foco });
    caras(0, z + 0.2, T, (s, cx, cz) => {
      const c = Math.cos((s * Math.PI) / 180),
        v = Math.sin((s * Math.PI) / 180);
      k.abertura(cx, y0 + 1, cz, 0.8, yr - y0 - 2.6, { pano: 0x2b3034, marco: cal, ancho: 0.3, lado: s, sale: 0.25, foco });
      reloj(k, cx, yr, cz, T * 0.31, s);
      for (const u of [-0.44, 0.44]) k.caja(cx - u * T * c, y0 + 1.4, cz - u * T * v, 0.5, TT - y0 - 1.4 - (Math.abs(u) - 0.44) * 2, 0.5, cal, o);
      for (const u of [-0.15, 0.15]) k.caja(cx - u * T * c, yr + T * 0.36, cz - u * T * v, 0.36, TT + 1 - yr - T * 0.36, 0.5, cal, { ...o, abajo: true });
    });
    l.caja(0, TT - 2.6, z + 0.2, T * 0.8, 3, T * 0.8, cal, { foco });
    return;
  }
  if (tipo === "cabildo") {
    // Colonial del NOA: recova de arcos, balcón corrido y torre central baja, todo encalado y con teja.
    const cal = de(seed, 1, [0xf4f0e4, 0xf4f0e4, 0xefdca8, 0xe9b98e]),
      o = { mat: REV, foco },
      pisos = e.estilo === "noa" && w > 13 && pick(seed, 2, 2) ? 2 : 1,
      H = pisos * 4,
      R = 2.6;
    k.caja(0, -b, R / 2, w, H + b, d - R, cal, o);
    l.caja(0, -b, 0, w, H + b, d, cal, { foco }).dosAguas(0, H, 0, w, 1.6, d, 0xa3543a, { mat: 0, pared: cal, matPared: 0 });
    const n = Math.max(3, Math.round(w / 3.2)) | 1,
      a = w / n;
    for (let p = 0; p < pisos; p++) {
      k.arqueria(0, p * 4 - (p ? 0 : 0), F + 0.3, w, 4, 0.6, Array.from({ length: n }, (_, i) => [(i + 0.5) * a - w / 2, a * 0.68, 3.2]), cal, o);
      k.caja(0, p * 4 - (p ? 0.1 : b), F + R / 2, w, p ? 0.2 : b + 0.12, R, 0xb08a6a, { mat: p ? TAB : PIE, abajo: !!p });
      yield;
    }
    for (let p = 0; p < pisos; p++)
      for (let i = 0; i < n; i++) k.abertura((i + 0.5) * a - w / 2, p * 4 + (i === n >> 1 && !p ? 0.12 : 0.5), F + R, 1.2, i === n >> 1 && !p ? 2.8 : 2.2, { pano: i % 2 ? 0x26323a : 0x4d6a4a, mat: i % 2 ? VID : TAB, marco: cal, ancho: 0.12 });
    if (pisos > 1) k.caja(0, 4.9, F - 0.05, w, 0.12, 0.12, MADERA).caja(0, 4.4, F - 0.05, w, 0.08, 0.08, MADERA);
    k.cuatroAguas(0, H, 0, w, lim(d * 0.16, 1.2, 2.6), d, 0xa3543a, { alero: 0.5, mat: TEJ });
    const T = lim(w * 0.18, 2.6, 3.8);
    if (w > 12) {
      k.caja(0, H - 0.2, F + T / 2 + 0.2, T, 3.2, T, cal, o);
      k.abertura(0, H + 0.9, F + 0.2, T * 0.4, 1.5, { forma: "medio", pano: HUECO, mat: 0, marco: cal });
      k.cuatroAguas(0, H + 3, F + T / 2 + 0.2, T, 1.2, T, 0xa3543a, { alero: 0.3, mat: TEJ });
      l.caja(0, H, F + T / 2, T, 3.6, T, cal, { foco });
    }
    e.cartel?.(texto, 0, 3.55 + (pisos - 1) * 4, F - 0.06, Math.min(w * 0.7, 9), 0.7, { color: "#4a3524" });
    return;
  }
  if (tipo === "italiana") {
    // 1880-1920: basamento, pilastras, balaustrada y, en las cabeceras, torre con reloj.
    const col = de(seed, 1, [0xe9dcc0, 0xf0e8d6, 0xe3c79b, 0xe4bfa9, 0xd6cfc0, 0xb9544a]),
      mol = 0xf6f1e5,
      o = { mat: REV, foco },
      pisos = w > 18 && e.poblacion > 5000 ? 2 : 1,
      hp = 4.6,
      H = pisos * hp + 0.6;
    k.caja(0, -b, 0, w + 0.2, b + 0.8, d + 0.2, 0xa89f90, { mat: PIE });
    k.caja(0, 0, 0, w, H, d, col, { ...o, tapa: 0x99948a });
    l.caja(0, -b, 0, w, H + b + 0.9, d, col, { foco });
    const n = Math.max(3, Math.round(w / 3.4)) | 1,
      a = w / n;
    for (let i = 0; i <= n; i++) k.caja(-w / 2 + i * a, 0.8, F - 0.1, 0.5, H - 0.8, 0.4, mol, { foco });
    for (let p = 0; p < pisos; p++) {
      filas(w, d, 1, hp, p * hp + 1.3, mol, { forma: pick(seed, 2, 2) ? "medio" : "recto", an: 1.3, al: 2.5, libre: p ? 0 : a / 2, paso: 3.4, frente: n });
      if (p) cornisa(k, 0, p * hp + 0.4, 0, w, d, mol, 0.3, 0.2, { foco });
      yield;
    }
    cornisa(k, 0, H, 0, w, d, mol, 0.45, 0.45, { foco });
    // Balaustrada: pasamanos y balaustres.
    k.caja(0, H + 1.05, F, w, 0.14, 0.24, mol, { foco, abajo: true });
    for (let x = -w / 2 + 0.3; x < w / 2; x += 0.55) if (Math.abs(x) > a * 0.8) k.caja(x, H + 0.45, F, 0.14, 0.6, 0.14, mol, { foco });
    for (let i = 0; i <= n; i++) k.caja(-w / 2 + i * a, H + 0.45, F, 0.42, 0.95, 0.42, mol, { foco });
    k.caja(0, H + 0.45, F + 0.1, a * 1.5, 1.5, 0.5, mol, { foco }).dosAguas(0, H + 1.95, F + 0.1, a * 1.5, 0.9, 0.5, mol, { mat: 0, alero: 0.2, pared: mol, matPared: 0, foco });
    k.abertura(0, 0.3, F, 2, 3.4, { forma: "medio", pano: MADERA, mat: TAB, marco: mol, ancho: 0.4, sale: 0.4, foco });
    for (let i = 0; i < 3; i++) k.caja(0, i * 0.15 - 0.1, F - 0.9 + i * 0.3, 4 - i * 0.4, 0.15, 1.6, 0xc4bcad, { mat: PIE });
    if (pisos > 1) {
      k.caja(0, hp + 0.35, F - 0.7, a * 1.2, 0.25, 1.4, mol, { abajo: true, foco });
      for (let x = -a * 0.55; x <= a * 0.56; x += a * 0.11) k.barra([x, hp + 0.6, F - 1.3], [x, hp + 1.55, F - 1.3], 0.025, 0x26282a);
      k.caja(0, hp + 1.5, F - 1.3, a * 1.2, 0.07, 0.07, 0x26282a);
    }
    e.cartel?.(texto, 0, H + 0.75, F - 0.17, a * 1.4, 0.62, { color: "#5a5144" });
    if (e.poblacion > 7000 || pick(seed, 3, 3) === 0) {
      const T = lim(w * 0.17, 3, 4.6),
        y = H + 0.4,
        z = F + T / 2 + 0.6;
      k.caja(0, y, z, T, 5.4, T, col, o);
      cornisa(k, 0, y + 5.4, z, T, T, mol, 0.4, 0.35, { foco });
      caras(0, z, T, (s, cx, cz) => {
        reloj(k, cx, y + 4.1, cz, T * 0.24, s);
        k.abertura(cx, y + 1, cz, T * 0.3, 1.8, { forma: "medio", marco: mol, lado: s });
      });
      k.torno(0, y + 5.8, z, [[T * 0.72, 0], [T * 0.6, 1.1], [T * 0.42, 2], [T * 0.36, 2.2], [0, 2.3]], PIZARRA, { lados: 4, facetas: true, giro: 45, foco });
      l.caja(0, y, z, T, 6, T, col, { foco }).torno(0, y + 5.9, z, [[T * 0.7, 0], [T * 0.35, 2.2], [0, 2.3]], PIZARRA, { lados: 4, facetas: true, giro: 45 });
      k.barra([0, y + 8, z], [0, y + 11.5, z], 0.05, 0xdddddd);
    }
    return;
  }
  // Moderna (1950-1980) o sureña (chapa y tirantes): baja, horizontal, con pórtico y mástil.
  const sur = tipo === "sureña",
    pisos = w > 20 && e.poblacion > 8000 ? 2 : 1,
    H = pisos * 3.4 + 0.5,
    col = sur ? de(seed, 1, [0xe9e4d6, 0xc7d3d2, 0xd9c79a]) : de(seed, 1, [0xf0ede4, 0xe5dcc8, 0xd8dcdc, 0xeee4d0]),
    ac = sur ? de(seed, 2, [0x8b857b, 0x7a5436]) : de(seed, 2, [0xa4664c, 0x8b857b, 0x3f6f8f, 0xa4664c]),
    o = { mat: sur ? CHA : REV, foco };
  k.caja(0, -b, 0, w, H + b, d, col, { ...o, tapa: 0x8f8a82 });
  l.caja(0, -b, 0, w, H + b, d, col, { foco });
  if (sur) {
    const te = de(seed, 3, [0x8d3a30, 0x3f6150, 0x5d6468]);
    k.cuatroAguas(0, H, 0, w, lim(d * 0.28, 1.8, 4), d, te, { alero: 0.7, mat: CHA });
    l.cuatroAguas(0, H, 0, w, lim(d * 0.28, 1.8, 4), d, te, { mat: 0 });
  } else k.caja(0, H, 0, w + 1, 0.4, d + 1, 0xf4f2ec, { abajo: true, foco });
  filas(w, d, pisos, 3.4, 1, sur ? 0xf6f3ea : 0xd8d5cc, { an: 1.9, al: 1.6, libre: 3, paso: 3, panel: [-w * 0.3, w * 0.08 + 1] });
  yield;
  k.caja(-w * 0.3, 0, F - 0.12, w * 0.16, H + (sur ? 0 : 0.9), 0.3, ac, { mat: { [0xa4664c]: LAD, [0x8b857b]: PIE, [0x7a5436]: TAB }[ac] ?? REV, foco });
  k.caja(0, 3, F - 1.6, 6.4, 0.28, 3.2, sur ? MADERA : 0xf4f2ec, { abajo: true, foco });
  for (const x of [-2.9, 2.9]) k.cilindro(x, -b, F - 2.9, 0.13, 0.13, 3 + b, sur ? MADERA : 0xd8d5cc, { lados: 6 });
  k.abertura(0, 0.1, F, 3.2, 2.5, { marco: 0x3a3d40, ancho: 0.1, pano: 0x2a3a42 });
  e.cartel?.(texto, 0, 3.32, F - 3.24, 6.2, 0.8, { color: "#2b3a4a" });
}

/** Estación de las compañías inglesas: el frente (-z) da al andén y a la vía. e.via: metros del frente al borde de la vía. */
export function* estacion(k, l, e) {
  const { w, d, seed } = e,
    b = e.bajo ?? 0.6,
    F = -d / 2,
    vista = pick(seed, 1, 4) < 3,
    col = vista ? de(seed, 2, [0x985a45, 0xa1664d]) : de(seed, 2, [0xe8d6a8, 0xefe6d0]),
    mol = vista ? 0xe6dcc6 : 0x9c4a36,
    te = de(seed, 3, [0x8e9295, 0xa3543a, 0x7f8689]),
    m = vista ? LAD : REV,
    H = 4.4,
    an = lim(e.via ?? 4.5, 3, 7),
    ver = de(seed, 4, [0x3d5a46, 0x6b2f28, 0x3c4f5e]);
  k.caja(0, -b, 0, w, H + b, d, col, { mat: m });
  // La cumbrera va a lo largo del andén.
  k.girado(0, 0, 90, () => k.dosAguas(0, H, 0, d, d * 0.36, w, te, { alero: 0.4, mat: CHA, pared: col, matPared: m }));
  l.caja(0, -b, 0, w, H + b, d, col).cuatroAguas(0, H, 0, w, d * 0.36, d, te, { mat: 0 });
  yield;
  for (const s of [0, 180]) {
    const n = Math.max(3, Math.round(w / 3.1));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * (w / n) - w / 2,
        pu = i % 2 === 1;
      k.abertura(u, pu ? 0.15 : 1.1, s ? d / 2 : F, 1.15, pu ? 3 : 2, { forma: vista ? "medio" : "recto", marco: mol, lado: s, ancho: 0.2, pano: pu ? ver : 0x26323a, mat: pu ? TAB : VID });
    }
  }
  for (const x of [-w * 0.28, w * 0.3]) k.caja(x, H + 0.6, d * 0.12, 0.7, d * 0.36 + 1, 0.7, col, { mat: m }).caja(x, H + 1.6 + d * 0.36, d * 0.12, 0.9, 0.18, 0.9, mol);
  // Andén con borde claro, y el alero sobre columnas con cenefa de madera.
  const L = Math.min(110, e.anden || Math.max(60, w + 16)),
    z = F - an / 2;
  k.caja(0, -b, z, L, b + 0.12, an, 0x9b948a, { mat: PIE }).caja(0, 0.12, F - an + 0.2, L, 0.03, 0.4, 0xe6e2d6);
  const q = an - 1.1,
    yb = 3.2;
  k.cara([[-w / 2 - 1, H - 0.35, F], [w / 2 + 1, H - 0.35, F], [w / 2 + 1, yb, F - q], [-w / 2 - 1, yb, F - q]].reverse(), te, { mat: CHA });
  k.cara([[-w / 2 - 1, H - 0.4, F], [w / 2 + 1, H - 0.4, F], [w / 2 + 1, yb - 0.05, F - q], [-w / 2 - 1, yb - 0.05, F - q]], 0xcfc8b6);
  for (let x = -w / 2 - 0.9; x < w / 2 + 0.9; x += 0.3) k.cara([[x + 0.26, yb, F - q - 0.02], [x, yb, F - q - 0.02], [x, yb - 0.32, F - q - 0.02], [x + 0.13, yb - 0.46, F - q - 0.02], [x + 0.26, yb - 0.32, F - q - 0.02]], 0xe9e4d6);
  const nc = Math.max(3, Math.round(w / 4.2));
  for (let i = 0; i <= nc; i++) {
    const x = -w / 2 + (i * w) / nc;
    k.caja(x, 0.1, F - q + 0.15, 0.14, yb - 0.1, 0.14, ver);
    for (const s of [-1, 1]) k.barra([x, yb - 0.75, F - q + 0.15], [x + s * 0.6, yb - 0.1, F - q + 0.15], 0.04, ver);
  }
  yield;
  // Nomencladores: tablero negro con letras blancas sobre dos postes, en las puntas del andén.
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 4);
    for (const u of [-1.7, 1.7]) k.caja(x + u, 0.1, F - 0.9, 0.12, 2.5, 0.12, 0xf0ede4);
    k.caja(x, 1.5, F - 0.9, 3.7, 0.95, 0.08, 0x16181a);
    e.cartel?.(e.letrero || "ESTACIÓN", x, 1.98, F - 0.96, 3.5, 0.8, { color: "#f4f2ea", fondo: "#16181a", doble: true });
  }
  for (let x = -L / 2 + 10; x < L / 2 - 8; x += 14) if (Math.abs(x) > w / 2 + 1) farol(k, x, F - an + 1.2, 0.12, seed);
  k.caja(-1.4, 2.35, F - 0.35, 0.3, 0.36, 0.3, 0x7d6426).barra([-1.4, 2.9, F], [-1.4, 2.7, F - 0.4], 0.03, 0x2a2a2a); // la campana
}
/** Galpón de cargas del ferrocarril: chapa y portones corredizos. */
export function galpon(k, l, { w, d, seed, bajo = 0.6 }) {
  const col = de(seed, 11, [0x9a9f9f, 0x8f7f70, 0xa7a9a4]);
  k.caja(0, -bajo, 0, w, 0.9 + bajo, d, 0x9b948a, { mat: PIE }).caja(0, 0.9, 0, w - 0.3, 3.8, d - 0.3, col, { mat: CHA });
  k.girado(0, 0, 90, () => k.dosAguas(0, 4.7, 0, d, d * 0.22, w, 0x8b8f90, { alero: 0.5, mat: CHA, pared: col, matPared: CHA }));
  for (const s of [0, 180]) for (const x of [-w * 0.27, w * 0.27]) k.abertura(x, 0.95, s ? d / 2 - 0.15 : -d / 2 + 0.15, 3, 3.2, { pano: 0x6b4a34, mat: TAB, marco: 0x5a5f60, ancho: 0.08, lado: s });
  l.caja(0, -bajo, 0, w, 4.8 + bajo, d, col);
}
/** Tanque de agua de la estación (hierro sobre base de ladrillo) o del pueblo (copa de hormigón o sobre pilares). */
export function tanque(k, l, { alto = 0, seed, ferroviario = false, bajo = 0.6, cartel, letrero }) {
  if (ferroviario) {
    k.caja(0, -bajo, 0, 4.6, 5.2 + bajo, 4.6, 0x985a45, { mat: LAD });
    k.abertura(0, 0, -2.3, 1.1, 2.3, { forma: "medio", pano: MADERA, mat: TAB });
    for (const s of [90, 270]) k.abertura(s === 90 ? 2.3 : -2.3, 2.6, 0, 0.9, 1.5, { forma: "medio", lado: s });
    cornisa(k, 0, 5.2, 0, 4.6, 4.6, 0x3b3f41, 0.25, 0.35);
    k.caja(0, 5.45, 0, 5, 2.2, 5, 0x5b4038, { mat: 0 });
    for (const s of [-1, 1]) for (const u of [-1.25, 0, 1.25]) k.caja(s * 2.52, 5.45, u, 0.08, 2.2, 0.08, 0x3b2a25).caja(u, 5.45, s * 2.52, 0.08, 2.2, 0.08, 0x3b2a25);
    l.caja(0, -bajo, 0, 4.6, 5.3 + bajo, 4.6, 0x985a45).caja(0, 5.4, 0, 5, 2.2, 5, 0x5b4038);
    return;
  }
  const H = alto > 10 ? alto : 22 + pick(seed, 1, 9),
    V = pick(seed, 2, 3),
    c = de(seed, 3, [0xc9c5ba, 0xdedbd1, 0xb9b6ad, 0xcfd9dc]),
    R = V === 2 ? 4.2 : 5,
    o = { mat: REV, foco: 0.15 };
  if (V < 2) {
    // Copa: fuste angosto, cono invertido y tambor.
    k.torno(0, -bajo, 0, [[2.1, 0], [1.7, bajo + 2], [1.5, H * 0.66 + bajo]], c, { lados: 14, ...o });
    k.torno(0, H * 0.66, 0, [[1.5, 0], [R, H * 0.13], [R, H * 0.27], [R * 0.9, H * 0.3], [0.8, H * 0.34], [0, H * 0.345]], c, { lados: 18, ...o });
    l.torno(0, -bajo, 0, [[1.9, 0], [1.5, H * 0.66 + bajo], [R, H * 0.79 + bajo], [R, H * 0.95 + bajo], [0, H + bajo]], c, { lados: 8 });
    k.torno(0, H * 0.82, 0, [[R + 0.03, 0], [R + 0.03, 0.8]], de(seed, 4, [0x3c7fb0, 0x3c7fb0, 0xb0483c, 0x4b8a55]), { lados: 18 });
  } else {
    // Seis pilares con riostras y el tambor arriba.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI,
        x = Math.cos(a) * R * 0.86,
        z = Math.sin(a) * R * 0.86;
      k.caja(x, -bajo, z, 0.55, H * 0.72 + bajo, 0.55, c, o);
      for (const f of [0.24, 0.48]) k.barra([x, H * f, z], [Math.cos(a + Math.PI / 3) * R * 0.86, H * f, Math.sin(a + Math.PI / 3) * R * 0.86], 0.2, c, o);
      l.caja(x, -bajo, z, 0.55, H * 0.72 + bajo, 0.55, c);
    }
    k.torno(0, H * 0.72, 0, [[0.5, 0], [R, 0.3], [R, H * 0.24], [R * 0.6, H * 0.28], [0, H * 0.29]], c, { lados: 18, ...o });
    l.torno(0, H * 0.72, 0, [[R, 0], [R, H * 0.24], [0, H * 0.29]], c, { lados: 8 });
  }
  k.barra([R * 0.5, -bajo, 0], [R * 0.5 - 0.4, H * 0.7, 0], 0.06, 0x7a7f80);
  k.barra([0, H * 0.99, 0], [0, H + 2.5, 0], 0.05, 0xa0a4a5).caja(0, H + 2.4, 0, 0.3, 0.3, 0.3, 0xe03a2c, { mat: LUZ });
  if (letrero) cartel?.(letrero, 0, H * 0.72 + H * 0.16, -R - 0.12, R * 0.95, 0.8, { color: "#f6f6f2", fondo: "#3c7fb0" });
}
/** Portal de cementerio: el muro sale de roadside.js; esto va encima de su portón (6,4 m de luz). */
export function portal(k, l, { seed, estilo, salamone, bajo = 0.4, cartel }) {
  const cal = salamone ? 0xeceade : de(seed, 1, [0xf0ebdc, 0xe6d9bd, 0xf4f1e8, 0xd9b48c]),
    o = { mat: REV, foco: 0.3 },
    H = salamone ? 10 : 5.6 + pick(seed, 2, 3) * 0.7,
    A = salamone ? 3.4 : 1.8;
  for (const s of [-1, 1]) {
    k.caja(s * (3 + A / 2), -bajo, 0, A, H * 0.82 + bajo, 1.7, cal, o);
    l.caja(s * (3 + A / 2), -bajo, 0, A, H * 0.82 + bajo, 1.7, cal);
    if (salamone) for (let i = 0; i < 3; i++) k.caja(s * (3.4 + i * 1.2), -bajo, 0, 0.55, H * (1 - i * 0.12) + bajo, 2.3, cal, o);
    else cornisa(k, s * (3 + A / 2), H * 0.82, 0, A, 1.7, 0xf6f3ea, 0.3, 0.2);
    for (let x = 0.3; x < 2.9; x += 0.3) k.caja(s * 2.9, 0.05, x + 0.7, 0.04, 2.8, 0.04, 0x23272a); // las hojas, abiertas hacia adentro
    for (const y of [0.25, 2.6]) k.caja(s * 2.9, y, 2.2, 0.07, 0.07, 2.9, 0x23272a);
  }
  k.caja(0, 3.05, 0, 6.1, H * 0.82 - 3.05, 1.5, cal, { ...o, abajo: true });
  l.caja(0, 3.05, 0, 6.1, H * 0.82 - 3.05, 1.5, cal);
  if (salamone) k.cruz(0, 3, -1, H - 1, cal, { foco: 0.7 });
  else {
    k.dosAguas(0, H * 0.82, 0, 6.6, H * 0.2, 1.5, cal, { mat: REV, alero: 0.25, pared: cal });
    k.cruz(0, H, 0, 1.5, 0x3a3631);
  }
  if (salamone) cartel?.("R", 1.7, H * 0.62, -0.8, 1, 1.5, { color: "#4a463e" }), cartel?.("P", -1.7, H * 0.62, -0.8, 1, 1.5, { color: "#4a463e" });
  else cartel?.("CEMENTERIO", 0, H * 0.62 + 0.4, -0.8, 5.4, 0.8, { color: "#4a463e" });
}
/** Farol de plaza: fuste de hierro con uno, dos o tres globos, o el farol colonial de cuatro vidrios. */
export function farol(k, x, z, y, seed, estilo) {
  if (estilo === "noa" || estilo === "quebrada") {
    k.barra([x, y, z], [x, y + 3, z], 0.05, 0x23272a).torno(x, y + 3, z, [[0.13, 0], [0.23, 0.45]], 0xffe2ae, { lados: 4, facetas: true, giro: 45, mat: LUZ }).torno(x, y + 3.45, z, [[0.27, 0], [0, 0.25]], 0x23272a, { lados: 4, facetas: true, giro: 45 });
    return;
  }
  const n = 1 + pick(seed, 21, 3),
    c = pick(seed, 22, 2) ? 0x1f3a2c : 0xe9e7df;
  k.torno(x, y, z, [[0.16, 0], [0.13, 0.5], [0.06, 0.6], [0.045, 3.2]], c, { lados: 6 });
  const globo = (a, h) => k.torno(a, h, z, [[0.07, 0], [0.2, 0.12], [0.2, 0.26], [0, 0.4]], 0xfff3d6, { lados: 6, mat: LUZ });
  if (n !== 2) globo(x, y + 3.2);
  if (n > 1) {
    k.barra([x - 0.45, y + 2.85, z], [x + 0.45, y + 2.85, z], 0.03, c);
    globo(x - 0.45, y + 2.88);
    globo(x + 0.45, y + 2.88);
  }
}
