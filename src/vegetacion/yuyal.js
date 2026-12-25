// El pasto de la zona de camino en las rutas de llanura: corto junto al asfalto (lo que corta Vialidad) y alto y desparejo hacia el alambrado,
// en manchones. Sale de la calle y no de la cobertura del satélite: en la pampa, al lado de la ruta, los píxeles de 10 m dicen "cultivo" o
// "construido" y campo.js no ponía ninguna mata (vuelta 9 contra fotos: RN 226, RP 36, autopista Córdoba - Villa María). Sin three.
import { FENCE } from "../rutas/roadside-plan.js";

const azar = (i, j, k = 0) => {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mancha = (x, z, s, k) => {
  const i = Math.floor(x / s), j = Math.floor(z / s), f = (t) => t * t * (3 - 2 * t), u = f(x / s - i), v = f(z / s - j);
  return (azar(i, j, k) * (1 - u) + azar(i + 1, j, k) * u) * (1 - v) + (azar(i, j + 1, k) * (1 - u) + azar(i + 1, j + 1, k) * u) * v;
};
// Verde, verde oscuro, paja y el colorado del pasto en semilla.
const TONOS = [0x7d8a60, 0x6e7c54, 0x9a9472, 0x92836c];
// Seco: el del invierno pampeano, y todo el año el de la sierra (pajoso) y el de la estepa y el monte (coirón, gris amarillento).
const SECO = [0x9c9270, 0x8a8260, 0xaa9d78, 0x988468],
  COIRON = [0xa59b7a, 0x8f886c, 0xb0a27c, 0x9a8a6a];
const entre = (a, b, t) => [16, 8, 0].reduce((s, k) => s | (Math.round(((a >> k) & 255) + (((b >> k) & 255) - ((a >> k) & 255)) * t) << k), 0);
/** Los cuatro tonos del pasto de banquina según el bioma y el mes (1 a 12,99): verde en primavera, espigado en verano, seco de junio a septiembre. */
export function tonosDe(id, mes) {
  if (id === "estepa" || id === "monte") return COIRON;
  // En el norte y el litoral el invierno seca menos.
  const fuerza = id === "serrano" ? 0.95 : id === "selva" || id === "yungas" ? 0.3 : id === "chacoHumedo" || id === "campos" || id === "ibera" || id === "delta" ? 0.5 : 0.8,
    d = Math.abs(((mes - 8 + 18) % 12) - 6), // meses hasta agosto
    t = fuerza * Math.max(id === "serrano" ? 0.45 : 0.04, 1 - Math.max(0, d - 1.5) / 1.5);
  return TONOS.map((c, k) => entre(c, SECO[k], Math.min(1, t)));
}

/**
 * roads: [x, z, u, v, ancho, clase] con campo (0 a 1), ancho, bridge. libre(x, z, pad): ni calzada ni lote. dentro(x, z): en la tesela.
 * alto: cuánto crece (1 = pampa). tope: cuántas matas a lo sumo; si no entran, todas más ralas (no se corta por orden).
 * Devuelve [{ x, z, w, h, color }], siempre igual para la misma calle.
 */
export function yuyal(roads, { libre, dentro, alto = 1, tonos = TONOS, tope = 24000 }) {
  const out = [], tramos = [];
  let area = 0;
  for (const r of roads) {
    const hasta = FENCE[r[5]];
    if (!hasta || r[5] === "tertiary" || r.bridge || r.tunnel || r.dirt || r.ramp || !(r.campo > 0.5)) continue;
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    if (L < 1) continue;
    const de = (r.ancho || r[4]) / 2 + (r[5] === "motorway" ? 4.2 : 1.1), // la autopista tiene banquina asfaltada
      a = Math.max(de + 3, Math.min(hasta, de + 17) - 0.8);
    tramos.push([r, L, de, a]);
    area += L * 2 * (Math.min(4, a - de) * 0.42 + Math.max(0, a - de - 4) * 0.42);
  }
  const k = Math.min(1, tope / Math.max(1, area));
  for (const [r, L, de, a] of tramos) {
    const dx = (r[2] - r[0]) / L, dz = (r[3] - r[1]) / L, A = Math.round(r[0] * 3), B = Math.round(r[1] * 3), n = Math.round(L * 2 * (Math.min(4, a - de) * 0.42 + Math.max(0, a - de - 4) * 0.42) * k);
    for (let q = 0; q < n; q++) {
      const u = (m) => azar(A + q * 7, B - q * 13, m), cerca = u(1) < (Math.min(4, a - de) * 0.42) / (Math.min(4, a - de) * 0.42 + Math.max(0, a - de - 4) * 0.42),
        o = cerca ? de + 4 * u(2) : de + 4 + (a - de - 4) * u(2), t = L * u(3), lado = u(4) < 0.5 ? -1 : 1,
        x = r[0] + dx * t - dz * o * lado, z = r[1] + dz * t + dx * o * lado;
      if (!dentro(x, z)) continue;
      const m = mancha(x, z, 9, 1) * 0.65 + mancha(x, z, 3.1, 2) * 0.35;
      const lejos = Math.min(1, Math.max(0, (o - de - 2.5) / 3)), // la franja cortada termina de a poco
        fondo = Math.min(1, Math.max(0, (o - de - 4) / Math.max(3, a - de - 6))); // y contra el alambrado es un pastizal cerrado
      if (u(5) > 0.45 + 1.1 * m + 0.35 * fondo || !libre(x, z, 0.9)) continue;
      const h = alto * (0.16 + 0.1 * u(6) + lejos * (0.2 + 0.3 * fondo + 0.6 * m * (0.5 + 0.7 * u(6)))),
        c = mancha(x, z, 14, 3) + (u(7) - 0.5) * 0.35;
      out.push({ x, z, h, w: (1.1 + 1.5 * h) * (0.8 + 0.5 * u(8)), color: tonos[c < 0.42 - 0.12 * fondo ? 0 : c < 0.56 - 0.2 * fondo ? 1 : c < 0.72 + 0.08 * fondo || lejos < 0.6 ? 2 : 3] });
    }
  }
  return out;
}
