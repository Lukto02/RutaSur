// Qué se siembra en cada zona del país, cómo está en cada mes y cómo se parte el campo en lotes. Sólo cuentas, sin three.js
// (cultivos.test.js); lo dibuja cultivos-malla.js.
//
// Zonas, porcentajes y fechas son aproximados, de conocimiento general (qué se siembra en cada zona y cuándo se cosecha); no salen de una
// estadística: el que tenga la tabla por departamento, que la ponga en ZONAS. Lo medido es dónde hay cultivo (WorldCover), los bordes de los
// lotes (foto satelital y caminos) y los montes frutales y viñedos dibujados en OSM.
import { CULTIVO, PASTO, ARBUSTO, DESNUDO, HUMEDAL, hash, pick } from "../vegetacion/biomes.js";

/**
 * Mes con fracción: 0 es el 1 de enero y 11,5 mediados de diciembre. Sale de la fecha de la PC o de `?mes=1` a `12`: el juego no
 * tiene calendario propio, y así el campo es el de la época en que se juega.
 */
export function mesDelJuego(search = globalThis.location?.search || "", hoy = new Date()) {
  const m = +(/[?&]mes=([\d.]+)/.exec(search)?.[1] || 0);
  return m >= 1 && m < 13 ? (m - 0.5) % 12 : hoy.getMonth() + (hoy.getDate() - 1) / 31;
}

// ------------------------------------------------------------------ zonas
// [nombre, sur, norte, oeste, este, mezcla, lado de lote [mín, máx] en m, biomas (vacío: cualquiera)]. Vale la primera que da.
const SECO = ["monte", "estepa", "puna", "altosAndes"];
const ZONAS = [
  // Cinturones hortícolas: lotes chicos, verdura al aire libre e invernaderos.
  ["quintas de La Plata", -35.12, -34.83, -58.22, -57.9, { huerta: 52, invernadero: 30, flores: 6, pastura: 12 }, [55, 170]],
  ["quintas de Escobar y Pilar", -34.5, -34.2, -59, -58.7, { huerta: 45, invernadero: 25, flores: 12, pastura: 18 }, [55, 170]],
  ["quintas de Mar del Plata", -38.12, -37.88, -57.86, -57.58, { huerta: 58, invernadero: 16, papa: 14, trigo: 6, pastura: 6 }, [70, 260]],
  ["quintas de Bella Vista", -28.72, -28.3, -59.12, -58.85, { invernadero: 26, huerta: 26, citrico: 28, pastura: 20 }, [60, 220]],
  ["quintas de Goya y Lavalle", -29.35, -28.85, -59.4, -59.02, { invernadero: 24, huerta: 26, tabaco: 25, pastura: 25 }, [60, 220]],
  ["quintas de Rosario", -33.12, -32.98, -60.78, -60.62, { huerta: 70, invernadero: 6, soja: 14, pastura: 10 }, [60, 200]],
  ["quintas de Santa Fe", -31.58, -31.3, -60.78, -60.6, { huerta: 70, invernadero: 5, pastura: 25 }, [60, 200]],
  // Economías regionales.
  ["cañaverales de Tucumán", -27.75, -26.5, -65.65, -64.85, { cana: 64, citrico: 12, soja: 12, trigo: 5, maiz: 5, huerta: 2 }, [90, 380], ["yungas", "chaco", "espinal", "chacoHumedo"]],
  ["ramal de Jujuy y Salta", -24.8, -22.9, -65.15, -64.1, { cana: 58, citrico: 14, soja: 14, huerta: 10, tabaco: 4 }, [120, 450], ["yungas", "chaco"]],
  ["tabaco del valle de Lerma y Perico", -25.4, -24.25, -65.7, -65, { tabaco: 46, maiz: 18, soja: 12, huerta: 14, alfalfa: 10 }, [90, 320]],
  ["té y yerba de Oberá", -27.65, -26.95, -55.5, -54.65, { te: 36, yerba: 40, maiz: 6, pastura: 18 }, [80, 300], ["selva", "campos"]],
  ["yerba de Misiones", -28.35, -25.5, -56.2, -53.6, { yerba: 58, te: 8, tabaco: 6, maiz: 8, pastura: 20 }, [80, 320], ["selva", "campos"]],
  ["citrus de Concordia y Federación", -31.6, -30, -58.3, -57.6, { citrico: 62, arroz: 8, soja: 12, pastura: 18 }, [120, 400]],
  ["arroz de Entre Ríos", -32.2, -30.3, -59.4, -58.2, { arroz: 34, soja: 30, maiz: 16, trigo: 10, sorgo: 4, pastura: 6 }, [160, 520]],
  ["arroz de Corrientes", -30.3, -27.2, -59.2, -56, { arroz: 62, soja: 8, maiz: 6, pastura: 24 }, [180, 600]],
  ["algodón del Chaco", -29.6, -25.8, -62.2, -59, { algodon: 32, soja: 24, maiz: 20, girasol: 14, sorgo: 6, pastura: 4 }, [220, 700]],
  ["frutales del Alto Valle", -39.35, -38.4, -68.7, -66.9, { pepita: 74, alfalfa: 12, vid: 5, carozo: 6, huerta: 3 }, [80, 240], SECO],
  ["frutales del Valle Medio", -39.7, -39, -66.4, -65, { pepita: 38, papa: 12, huerta: 14, alfalfa: 26, maiz: 10 }, [90, 300], SECO],
  ["chacras del valle del Chubut", -43.6, -43.1, -66.3, -65, { alfalfa: 62, huerta: 18, carozo: 6, pastura: 14 }, [90, 300], SECO],
  ["Valle de Uco", -34.1, -33.2, -69.4, -68.8, { vid: 48, carozo: 14, nogal: 10, pepita: 6, huerta: 14, papa: 8 }, [100, 380], SECO],
  ["oasis sur de Mendoza", -35.1, -34.2, -68.7, -67.4, { vid: 40, carozo: 38, olivo: 6, huerta: 8, alfalfa: 8 }, [90, 280], SECO],
  ["oasis norte de Mendoza", -33.3, -32.5, -69.1, -67.2, { vid: 66, olivo: 10, carozo: 10, huerta: 10, alfalfa: 4 }, [80, 300], SECO],
  ["San Juan", -32.3, -30.8, -69, -67.8, { vid: 62, olivo: 20, huerta: 10, alfalfa: 8 }, [90, 320], SECO],
  ["olivares de La Rioja y Catamarca", -30.8, -27.5, -68.3, -65.4, { olivo: 60, vid: 18, nogal: 12, huerta: 4, alfalfa: 6 }, [100, 420], [...SECO, "chaco"]],
  ["valles Calchaquíes", -27.5, -24.8, -66.6, -65.6, { vid: 62, huerta: 20, alfalfa: 18 }, [70, 240], SECO],
  ["quebrada de Humahuaca", -24.2, -22.8, -65.7, -65.1, { huerta: 70, alfalfa: 18, vid: 4, maiz: 8 }, [40, 140]],
  // Secano: la pampa y sus bordes.
  ["sudeste bonaerense", -39, -37, -60.6, -57.4, { trigo: 42, soja: 22, girasol: 14, maiz: 10, papa: 6, pastura: 6 }, [260, 800]],
  ["sudoeste bonaerense", -40.9, -37, -64, -60.6, { trigo: 48, girasol: 10, maiz: 8, soja: 6, pastura: 28 }, [300, 900]],
  ["oeste arenoso", -37, -34, -66, -62.2, { maiz: 28, soja: 30, girasol: 16, trigo: 12, alfalfa: 8, pastura: 6 }, [300, 900]],
  ["zona núcleo", -34.8, -31.9, -62.8, -59, { soja: 52, maiz: 22, trigo: 23, alfalfa: 3 }, [240, 800]],
  ["Córdoba", -34.8, -30, -65, -62.2, { soja: 50, maiz: 30, trigo: 13, sorgo: 4, alfalfa: 3 }, [280, 850]],
  ["cuenca lechera", -31.9, -29.6, -62.4, -60.2, { soja: 34, alfalfa: 26, maiz: 18, trigo: 14, sorgo: 5, girasol: 3 }, [240, 700]],
  ["noroeste agrícola", -28, -22, -65.6, -61.5, { soja: 48, maiz: 26, sorgo: 6, trigo: 8, algodon: 4, pastura: 8 }, [400, 1000]],
];
const GENERAL = { nombre: "secano", mezcla: { soja: 40, maiz: 22, trigo: 20, girasol: 6, pastura: 12 }, lote: [240, 800] };
const REGADO = { nombre: "oasis", mezcla: { vid: 40, alfalfa: 25, huerta: 20, carozo: 15 }, lote: [80, 260] };

/** Zona agrícola de (lat, lon): { nombre, mezcla: [[cultivo, peso]], lote: [mín, máx] }. bioma: el `id` de biomes.js. */
export function zonaDe(lat, lon, bioma) {
  for (const [nombre, s, n, w, e, mezcla, lote, biomas] of ZONAS)
    if (lat >= s && lat < n && lon >= w && lon < e && (!biomas || biomas.includes(bioma))) return { nombre, mezcla: Object.entries(mezcla), lote };
  const z = SECO.includes(bioma) ? REGADO : bioma === "delta" || bioma === "bosque" || bioma === "serrano" || bioma === "pastizal" ? { nombre: "pasturas", mezcla: { pastura: 1 }, lote: [150, 500] } : GENERAL;
  return { nombre: z.nombre, mezcla: Object.entries(z.mezcla), lote: z.lote };
}

// ------------------------------------------------------------------ calendario
// Capas del atlas (cultivos-malla.js las pinta en este orden): vistas de arriba y, desde LADO, de costado con recorte.
export const CAPAS = ["surcos", "paja", "chala", "hoja", "cereal", "espiga", "maiz", "maizSeco", "girasol", "girasolSeco", "cana", "algodon", "huerta", "te",
  "_hoja", "_cereal", "_espiga", "_maiz", "_maizSeco", "_girasol", "_girasolSeco", "_cana", "_algodon", "_chala", "_huerta"];
export const LADO = CAPAS.indexOf("_hoja");
/**
 * Fases de cada cultivo: [mes en que empieza, etapa, alto en m, capa, tono sRGB, meses que se reparte entre lotes]. El alto va de una fase a la
 * otra de a poco mientras crece. El reparto grande de la cosecha es lo que hace que en marzo haya un lote en pie al lado de uno levantado.
 */
const TIERRA = 0x8a7358;
const CICLOS = {
  soja: [[10.2, "siembra", 0.03, "surcos", TIERRA, 1], [10.9, "verde", 0.12, "hoja", 0x7f9a4c, 1], [11.9, "verde", 0.5, "hoja", 0x5f8a3a, 0.6], [1, "verde", 0.85, "hoja", 0x5a8238, 0.6], [2.5, "amarilla", 0.85, "hoja", 0xa89c62, 0.7], [3, "seco", 0.75, "hoja", 0x9a7d50, 0.6], [3.5, "rastrojo", 0.05, "paja", 0xb09c74, 1.3], [7.5, "barbecho", 0.04, "paja", 0x9c8a68, 1]],
  // Trigo y cebada, con soja de segunda atrás (la mitad de los lotes; ver `estado`).
  trigo: [[5, "siembra", 0.03, "surcos", TIERRA, 0.9], [5.9, "verde", 0.1, "cereal", 0x7f9f4a, 0.6], [8, "verde", 0.35, "cereal", 0x66913f, 0.4], [9.4, "verde", 0.8, "cereal", 0x7a9a4c, 0.5], [10.4, "maduro", 0.85, "espiga", 0xcfae62, 0.5], [11.2, "rastrojo", 0.16, "paja", 0xd2b878, 1], [1.5, "barbecho", 0.08, "paja", 0xb09f78, 1]],
  segunda: [[11.5, "rastrojo", 0.16, "paja", 0xcdb478, 0.3], [0, "verde", 0.12, "hoja", 0x7f9a4c, 0.4], [1.4, "verde", 0.55, "hoja", 0x5f8a3a, 0.4], [3, "amarilla", 0.55, "hoja", 0xa89c62, 0.5], [3.4, "seco", 0.5, "hoja", 0x9a7d50, 0.4], [4, "rastrojo", 0.05, "paja", 0xb09c74, 0.8]],
  maiz: [[8.6, "siembra", 0.03, "surcos", TIERRA, 1.4], [9.6, "verde", 0.25, "maiz", 0x7d9c48, 0.7], [10.6, "verde", 1.1, "maiz", 0x6b9240, 0.7], [11.7, "verde", 2.1, "maiz", 0x668a3e, 0.6], [2, "seco", 2.1, "maizSeco", 0xb79d66, 0.8], [3.2, "rastrojo", 0.35, "chala", 0xbba77a, 3], [7, "barbecho", 0.12, "chala", 0xa4926c, 1]],
  sorgo: [[9.5, "siembra", 0.03, "surcos", TIERRA, 1], [10.5, "verde", 0.4, "maiz", 0x7d9c48, 0.6], [11.8, "verde", 1.3, "maiz", 0x6d8f42, 0.6], [1.7, "maduro", 1.4, "espiga", 0x9a5a38, 0.6], [3.2, "rastrojo", 0.3, "chala", 0xb7a074, 1.6]],
  girasol: [[9, "siembra", 0.03, "surcos", TIERRA, 1], [9.9, "verde", 0.25, "hoja", 0x7a9a48, 0.6], [10.8, "verde", 1.1, "hoja", 0x648a3c, 0.4], [11.5, "flor", 1.7, "girasol", 0xffffff, 0.5], [0.7, "seco", 1.55, "girasolSeco", 0xffffff, 0.6], [1.9, "rastrojo", 0.3, "chala", 0xa89672, 1], [5, "barbecho", 0.05, "paja", 0x9c8a68, 1]],
  // Zafra de mayo a octubre: lotes en pie, maloja recién cortada y soca que rebrota, todo junto.
  cana: [[4.6, "rastrojo", 0.14, "paja", 0xc9b27a, 5], [6.6, "verde", 0.4, "cana", 0x86a052, 4.6], [10.6, "verde", 1.3, "cana", 0x6f9444, 0.8], [0, "verde", 2.4, "cana", 0x688c40, 0.6], [2.5, "maduro", 2.9, "cana", 0x7f9350, 0.6]],
  arroz: [[9.2, "inundado", 0.04, "surcos", 0x6f7468, 0.8], [10, "verde", 0.2, "cereal", 0x7ba548, 0.6], [11.2, "verde", 0.65, "cereal", 0x6fa03e, 0.5], [1, "maduro", 0.9, "espiga", 0xc4aa58, 0.7], [2, "rastrojo", 0.2, "paja", 0xb8a468, 1], [5, "barbecho", 0.06, "paja", 0x8f8462, 1]],
  algodon: [[9.6, "siembra", 0.03, "surcos", 0x9c6f50, 1], [10.6, "verde", 0.25, "hoja", 0x6f9244, 0.6], [11.8, "verde", 0.7, "hoja", 0x5c8238, 0.5], [2, "capullo", 0.95, "algodon", 0xffffff, 0.8], [4, "rastrojo", 0.3, "chala", 0x9d8a70, 1.6]],
  tabaco: [[8.2, "siembra", 0.05, "surcos", TIERRA, 0.8], [9, "verde", 0.4, "huerta", 0x86a04a, 0.7], [10.2, "verde", 1.2, "huerta", 0x86a046, 0.7], [1, "rastrojo", 0.3, "chala", 0xa3936c, 1.4], [3, "barbecho", 0.03, "surcos", TIERRA, 1]],
  papa: [[9.2, "siembra", 0.05, "surcos", TIERRA, 1], [10.2, "verde", 0.3, "hoja", 0x6c9040, 0.6], [11.4, "verde", 0.6, "hoja", 0x5c843a, 0.5], [1.6, "seco", 0.3, "hoja", 0x9c8656, 0.6], [2.5, "barbecho", 0.04, "surcos", TIERRA, 1.2]],
  // De hoja todo el año: lechuga, acelga, repollo; siempre hay un lote recién dado vuelta.
  huerta: [[0, "verde", 0.3, "huerta", 0xffffff, 0]],
  flores: [[0, "verde", 0.45, "huerta", 0xffffff, 0]],
  alfalfa: [[8, "verde", 0.4, "hoja", 0x5f8e3c, 0.6], [4.5, "verde", 0.18, "hoja", 0x7d9550, 0.6]],
  te: [[0, "verde", 0.85, "te", 0x6f9a3a, 0]],
};
// Lo que queda en pie todo el año: hileras (cultivos-malla.js), no manto.
export const HILERAS = new Set(["vid", "olivo", "pepita", "carozo", "nogal", "citrico", "yerba"]);
const vuelta = (d) => ((d % 12) + 12) % 12;

/**
 * Cómo está un lote: { cultivo, etapa, h, capa, tono }, o null si no se siembra (pastura). u y v: sorteos del lote de 0 a 1 (cuándo se
 * hizo cada tarea y, en trigo, si atrás viene soja).
 */
export function estado(cultivo, mes, u = 0.5, v = 0.5) {
  if (cultivo === "trigo" && v < 0.55 && vuelta(mes - 11.5) < 5.4) cultivo = "segunda"; // de mediados de diciembre a fin de abril
  if (HILERAS.has(cultivo)) {
    // Entre las filas: pasto cortado en los montes frutales (amarillento en invierno), tierra rastreada en viñas, olivares y yerbales.
    const [capa, tono] = cultivo === "yerba" ? ["surcos", 0xa5623f] : cultivo === "vid" || cultivo === "olivo" ? ["surcos", 0xb39c7c] : ["hoja", mes > 4.5 && mes < 8.3 ? 0xa39a68 : 0x7d9350];
    return { cultivo, etapa: follaje(cultivo, mes), h: 0.05, capa, tono };
  }
  const F = CICLOS[cultivo];
  if (!F) return null;
  let k = 0,
    menor = Infinity;
  F.forEach((f, n) => {
    const d = vuelta(mes - f[0] - f[5] * (u - 0.5));
    if (d < menor) (menor = d), (k = n);
  });
  const [m0, etapa, h0, capa, tono] = F[k],
    [m1, , h1] = F[(k + 1) % F.length],
    crece = h1 > h0 ? h0 + (h1 - h0) * Math.min(1, menor / Math.max(0.1, vuelta(m1 - m0))) : h0;
  // Quintas: un lote de cada cinco, tierra dada vuelta; las flores y las verduras, de varios colores.
  if (cultivo === "huerta" || cultivo === "flores") {
    if (u < 0.2) return { cultivo, etapa: "arado", h: 0.05, capa: "surcos", tono: 0x8a7056 };
    const T = cultivo === "flores" ? [0xe7d6b0, 0xe0a0a8, 0xf0e27c, 0xd8c4e0] : [0xffffff, 0xd8f0b8, 0xb8d0b0, 0xe8e0a0];
    return { cultivo, etapa, h: 0.18 + 0.3 * v, capa, tono: T[Math.floor(v * 3.99)] };
  }
  return { cultivo, etapa, h: Math.round(crece * 100) / 100, capa, tono };
}
/** Follaje de lo que pierde la hoja: "verde", "flor", "otoño" o "pelado". */
export function follaje(cultivo, mes) {
  if (cultivo === "olivo" || cultivo === "citrico" || cultivo === "yerba") return "verde";
  if (mes >= 4.8 && mes < 8.4) return "pelado";
  if ((cultivo === "pepita" || cultivo === "carozo") && mes >= 8.4 && mes < 9.4) return "flor";
  return mes >= 3.2 && mes < 4.8 ? "otoño" : "verde";
}
/** Trabajo que toca en un lote: "cosecha", "siembra", "pulverizada" o null. Mira qué cambió en los últimos 15 días o cambia en los próximos. */
export function labor(cultivo, mes, u, v) {
  const antes = estado(cultivo, vuelta(mes - 0.35), u, v),
    ahora = estado(cultivo, mes, u, v),
    luego = estado(cultivo, vuelta(mes + 0.35), u, v);
  if (!ahora || HILERAS.has(cultivo) || ["huerta", "flores", "te", "alfalfa", "cana"].includes(cultivo)) return null;
  const pie = (e) => e && ["seco", "maduro", "capullo"].includes(e.etapa),
    corto = (e) => e && ["rastrojo", "barbecho"].includes(e.etapa);
  if (pie(ahora) && corto(luego)) return "cosecha";
  if (pie(antes) && corto(ahora)) return "cosecha";
  if ((corto(antes) && ahora.etapa === "siembra") || (corto(ahora) && luego?.etapa === "siembra")) return "siembra";
  return ahora.etapa === "verde" && ahora.h > 0.1 && ahora.h < 0.9 ? "pulverizada" : null;
}

// ------------------------------------------------------------------ lotes
/**
 * Parte lo cultivado de una tesela en lotes rectangulares alineados con los caminos (`angulo`), cortando donde cambia el color de la foto
 * satelital o pasa una calle: los alambrados de verdad. Es un árbol de cortes sobre la foto girada; cada corte sale de sumas acumuladas.
 * cls: clase chica (biomes.js) de G × G; rgb: RGBA de G × G o null; calle: 1 en los píxeles con calle; fijo: 1 donde no va nada (casas,
 * vías, agua). Devuelve { lotes: [{ u0, u1, v0, v1 (m, en ejes girados desde el centro de la tesela), n, u, v, cultivo }], angulo, ca, sa,
 * siembra(x, z): si (x, z), en metros desde el centro, es tierra cultivada }.
 */
export function lotear({ cls, rgb, calle, fijo, G = 256, S, angulo, lado = [240, 800], mezcla, semilla = 0 }) {
  const px = S / G,
    n = Math.ceil((G * (Math.abs(Math.cos(angulo)) + Math.abs(Math.sin(angulo)))) / 2) * 2,
    ca = Math.cos(angulo),
    sa = Math.sin(angulo),
    W = n + 1;
  // Sumas acumuladas en ejes girados: siembra, r, g, b, r² + g² + b² (de lo sembrado), calle, tapado y adentro de la tesela.
  const A = Array.from({ length: 8 }, () => new Float64Array(W * W)),
    crudo = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    const fila = new Float64Array(8);
    for (let i = 0; i < n; i++) {
      const a = i + 0.5 - n / 2,
        b = j + 0.5 - n / 2,
        x = Math.floor(a * ca - b * sa + G / 2),
        y = Math.floor(a * sa + b * ca + G / 2);
      if (x >= 0 && y >= 0 && x < G && y < G) {
        const p = y * G + x,
          c = cls[p];
        fila[7]++;
        if (calle?.[p]) fila[5]++;
        if (fijo?.[p]) (fila[6]++, (crudo[j * n + i] = 3));
        else if (c === CULTIVO) {
          crudo[j * n + i] = 1;
          fila[0]++;
          if (rgb) {
            const r = rgb[4 * p],
              g = rgb[4 * p + 1],
              l = rgb[4 * p + 2];
            fila[1] += r;
            fila[2] += g;
            fila[3] += l;
            fila[4] += r * r + g * g + l * l;
          }
        } else crudo[j * n + i] = c === PASTO || c === ARBUSTO || c === DESNUDO || c === HUMEDAL ? 2 : 3;
      }
      for (let k = 0; k < 8; k++) A[k][(j + 1) * W + i + 1] = A[k][j * W + i + 1] + fila[k];
    }
  }
  const suma = (k, a0, a1, b0, b1) => A[k][b1 * W + a1] - A[k][b0 * W + a1] - A[k][b1 * W + a0] + A[k][b0 * W + a0];
  // Error cuadrático del color adentro de un rectángulo.
  const sse = (a0, a1, b0, b1) => {
    const m = suma(0, a0, a1, b0, b1);
    if (m < 1) return 0;
    const r = suma(1, a0, a1, b0, b1),
      g = suma(2, a0, a1, b0, b1),
      b = suma(3, a0, a1, b0, b1);
    return suma(4, a0, a1, b0, b1) - (r * r + g * g + b * b) / m;
  };
  const min = Math.max(3, Math.round(lado[0] / px)),
    max = Math.max(min * 2, Math.round(lado[1] / px)),
    lotes = [],
    pila = [[0, n, 0, n]];
  while (pila.length) {
    const [a0, a1, b0, b1] = pila.pop(),
      m = suma(0, a0, a1, b0, b1),
      w = a1 - a0,
      h = b1 - b0;
    if (m < 12) continue;
    const base = sse(a0, a1, b0, b1),
      grande = w > max || h > max;
    let mejor = null,
      gana = grande ? -Infinity : Math.max(m * 26, 900);
    const mira = (k, eje, desde, hasta) => {
      const largo = eje ? w : h,
        // Una calle a lo largo del corte pesa más que cualquier cambio de color.
        ruta = (eje ? suma(5, a0, a1, Math.max(b0, k - 1), Math.min(b1, k + 1)) : suma(5, Math.max(a0, k - 1), Math.min(a1, k + 1), b0, b1)) / largo;
      let g = eje ? base - sse(a0, a1, b0, k) - sse(a0, a1, k, b1) : base - sse(a0, k, b0, b1) - sse(k, a1, b0, b1);
      if (ruta > 0.55) g += m * 400 * ruta;
      if (grande) {
        // Sin nada que lo diga, cerca del medio y corrido un poco, distinto en cada lote; y siempre por el lado largo.
        const medio = desde + (hasta - desde) * (0.38 + 0.24 * hash(semilla + a0 * 7 + b0 * 131 + (eje ? 5 : 0)));
        g -= (m * 14 * Math.abs(k - medio)) / largo;
        if ((eje ? h : w) <= max) g -= m * 60;
      }
      if (g > gana) (gana = g), (mejor = [eje, k]);
    };
    if (w >= 2 * min) for (let k = a0 + min; k <= a1 - min; k++) mira(k, 0, a0, a1);
    if (h >= 2 * min) for (let k = b0 + min; k <= b1 - min; k++) mira(k, 1, b0, b1);
    if (mejor) {
      const [eje, k] = mejor;
      pila.push(eje ? [a0, a1, b0, k] : [a0, k, b0, b1], eje ? [a0, a1, k, b1] : [k, a1, b0, b1]);
      continue;
    }
    // Poco cultivo en el rectángulo: es un borde, un bajo o un error de 10 m del satélite.
    const util = suma(7, a0, a1, b0, b1) - suma(6, a0, a1, b0, b1);
    if (m < util * 0.3) continue;
    const K = semilla * 13 + a0 * 7919 + b0 * 104729 + a1 * 31 + b1;
    lotes.push({ u0: (a0 - n / 2) * px, u1: (a1 - n / 2) * px, v0: (b0 - n / 2) * px, v1: (b1 - n / 2) * px, n: m, lleno: m / util, u: hash(K), v: hash(K + 77), cultivo: mezcla ? pick(mezcla, hash(K + 991)) : "soja" });
  }
  // Sembrado de a manchas: lo que el satélite da como pasto en medio de un lote es cultivo, y un píxel suelto de cultivo en el pasto, no.
  const siembra = (x, z) => {
    const i = Math.floor((x * ca + z * sa) / px + n / 2),
      j = Math.floor((-x * sa + z * ca) / px + n / 2);
    if (i < 0 || j < 0 || i >= n || j >= n) return false;
    const c = crudo[j * n + i];
    if (!c || c === 3) return false;
    const a0 = Math.max(0, i - 3),
      a1 = Math.min(n, i + 4),
      b0 = Math.max(0, j - 3),
      b1 = Math.min(n, j + 4);
    return suma(0, a0, a1, b0, b1) > (suma(7, a0, a1, b0, b1) - suma(6, a0, a1, b0, b1)) * 0.42;
  };
  return { lotes, angulo, ca, sa, siembra };
}
