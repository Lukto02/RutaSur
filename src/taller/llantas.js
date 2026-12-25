// Llantas y frenos del auto propio (taller, estetica.js). La cubierta conserva el radio y el ancho de la de fábrica: con un rodado más grande lo que
// se achica es el flanco, y así entra en el mismo guardabarros. El freno va aparte: el disco y el caliper no giran con la rueda.
// Eje en x, la cara hacia +x, centrada en el eje.
import * as T from "three";
import { Malla, TERM } from "./molde.js";

const lin = (hex) => new T.Color(hex).toArray(),
  X = [1, 0, 0],
  O = [0, 0, 0];
/** El color de las llantas cuando no se eligió ninguno. */
export const PLATA = 0xb9bdc1;
/** Cuánto de la rueda es llanta: la de fábrica y lo que suma cada pulgada, sin dejar menos de 5 cm de flanco. */
export const parte = (r, rim, mas) => Math.min(rim + (mas * 0.0127) / r, 1 - 0.05 / r);
/** El rodado en pulgadas, como se lee en el flanco. */
export const pulgadas = (r, rim, mas) => Math.round((2 * r * parte(r, rim, mas)) / 0.0254);

/** Un rayo: secciones del centro al borde [radio, x de la cara, medio ancho, espesor, corrimiento de costado], con los cantos matados. */
function rayo(m, path, ang, term, filo = 0.0035) {
  const s = Math.sin(ang), c = Math.cos(ang);
  m.cano(
    path.map(([r, x, w, e, u0 = 0]) =>
      [[x - e, -w * 0.72], [x - filo * 1.4, -w], [x, -w + filo], [x, w - filo], [x - filo * 1.4, w], [x - e, w * 0.72]].map(([px, t]) => [px, r * s + (t + u0) * c, r * c - (t + u0) * s]),
    ),
    term,
    { pliegue: 0.5, tapas: false },
  );
}
/** r: radio de la rueda; rim: parte que es llanta; ancho: el de la cubierta; estilo: OPCIONES.llanta; bulones: 4 a 6. Devuelve la Malla. */
export function llanta({ r, rim, ancho = 0.19, estilo = 1, color = PLATA, bulones = 4, uv }) {
  const m = new Malla(uv), R = r * rim, h = ancho / 2, cara = h - 0.012, seg = 56,
    c = lin(color), claro = Math.max(...c),
    // Lo claro es aluminio; lo oscuro y los colores, pintura.
    gris = Math.max(...c) - Math.min(...c) < 0.08,
    metal = { c: c.map((v) => v * (gris && claro > 0.2 ? 0.62 : 0.9)), r: claro < 0.02 ? 0.3 : 0.24, m: gris && claro > 0.05 ? 0.75 : 0.25 },
    pulido = { c: [0.55, 0.56, 0.57], r: 0.17, m: 0.92 },
    f = r - R, // flanco
    t = (perfil, term, o = {}) => m.torno(O, X, perfil, term, { seg, ...o });
  // Cubierta: talón, flanco apenas panzón con el protector de la llanta, hombro y banda.
  const lado = [[R - 0.002, h - 0.016], [R + 0.006, h - 0.006], [R + 0.014, h - 0.0015], [R + 0.4 * f, h], [r - 0.024, h - 0.001], [r - 0.011, h - 0.008], [r - 0.003, h - 0.021], [r, h - 0.036]];
  t([...lado, ...lado.slice().reverse().map(([q, x]) => [q, -x])], TERM.goma, { pliegue: 0.9 });
  // El aro y la garganta, hasta el fondo; el fondo, oscuro (atrás del freno).
  const hondoAro = estilo === 5 ? 0.05 : 0.012,
    aro = estilo === 5 || estilo === 3 ? pulido : metal;
  t([[R + 0.001, cara - 0.004], [R + 0.001, cara + 0.002], [R - 0.004, cara + 0.004], [R - 0.0095, cara + 0.002]], aro, { pliegue: 0.9, ve: 1 });
  t([[R - 0.0095, cara + 0.002], [R - 0.013, cara - hondoAro], [R - 0.02, cara - hondoAro - 0.004]], aro, { pliegue: 0.4, ve: -1 });
  t([[R - 0.02, cara - hondoAro - 0.004], [R - 0.026, -h + 0.03]], { ...metal, c: metal.c.map((v) => v * 0.45) }, { ve: -1 });
  t([[0, -h + 0.032], [R - 0.02, -h + 0.032]], TERM.hondo, { seg: 28, ve: 1 });
  const maza = Math.min(0.074, 0.36 * R),
    // La cara es cóncava: la maza, más adentro que el aro.
    x0 = cara - 0.034,
    borde = R - 0.012;
  if (estilo === 1) for (let i = 0; i < 5; i++) rayo(m, [[maza * 0.45, x0, 0.034, 0.03], [maza * 1.05, x0 + 0.002, 0.03, 0.03], [0.6 * R, x0 + 0.014, 0.027, 0.026], [0.86 * R, cara - 0.007, 0.031, 0.024], [borde, cara - 0.003, 0.04, 0.026]], (i / 5) * 2 * Math.PI, metal);
  if (estilo === 2) for (let i = 0; i < 10; i++) rayo(m, [[maza * 0.55, x0, 0.017, 0.028], [maza * 1.1, x0 + 0.003, 0.0125, 0.026], [0.65 * R, x0 + 0.017, 0.0105, 0.022], [0.9 * R, cara - 0.006, 0.0115, 0.02], [borde, cara - 0.003, 0.0165, 0.022]], (i / 10) * 2 * Math.PI, metal);
  if (estilo === 3)
    // Malla: dos juegos de rayos finos que se cruzan.
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
      const w = 0.0066, q = (k) => s * (k - 0.42) * 0.3 * R, e = s * 0.0004;
      rayo(m, [[maza * 0.8, x0 + 0.002 + e, w * 1.25, 0.022, q(0.24)], [0.42 * R, x0 + 0.008 + e, w, 0.02, q(0.42)], [0.72 * R, x0 + 0.019 + e, w, 0.018, q(0.72)], [0.955 * R - 0.004, cara - 0.012 + e, w * 1.3, 0.018, q(0.93)]], (i / 12) * 2 * Math.PI, metal, 0.002);
    }
  if (estilo === 4)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI;
      rayo(m, [[maza * 0.5, x0, 0.025, 0.03], [maza * 1.1, x0 + 0.002, 0.019, 0.028], [0.56 * R, x0 + 0.013, 0.0165, 0.025]], a, metal);
      for (const s of [-1, 1]) rayo(m, [[0.5 * R, x0 + 0.0108, 0.0095, 0.0245, s * 0.0065], [0.7 * R, x0 + 0.02, 0.0095, 0.022, s * 0.026], [borde, cara - 0.003, 0.0125, 0.022, s * 0.056]], a, metal);
    }
  if (estilo === 5) {
    // Ocho gajos cortos y el borde hondo: la de los autos de carrera de los setenta.
    const x5 = cara - hondoAro - 0.006, b5 = R - 0.02;
    for (let i = 0; i < 8; i++) rayo(m, [[maza * 0.7, x5 + 0.004, 0.0185, 0.03], [0.6 * b5, x5 + 0.002, 0.0135, 0.028], [0.82 * b5, x5 - 0.001, 0.0155, 0.026], [b5 + 0.004, x5 - 0.005, 0.028, 0.026]], (i / 8) * 2 * Math.PI, metal);
    t([[b5 - 0.014, x5 - 0.004], [b5 + 0.004, x5 + 0.002]], metal, { ve: 1 });
  }
  if (estilo === 6) {
    // Tres rayos anchos, cada uno partido al medio.
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) rayo(m, [[maza * 0.35, x0, 0.024, 0.032, s * 0.016], [maza * 1.05, x0 + 0.003, 0.022, 0.032, s * 0.026], [0.62 * R, x0 + 0.016, 0.022, 0.028, s * 0.034], [0.88 * R, cara - 0.006, 0.03, 0.025, s * 0.045], [borde, cara - 0.003, 0.04, 0.026, s * 0.05]], (i / 3) * 2 * Math.PI, metal);
  }
  if (estilo === 7)
    // Turbina: muchas aletas torcidas para el mismo lado.
    for (let i = 0; i < 18; i++) rayo(m, [[maza * 0.8, x0 + 0.001, 0.0085, 0.024, 0], [0.5 * R, x0 + 0.01, 0.0095, 0.022, 0.012], [0.75 * R, x0 + 0.021, 0.0125, 0.02, 0.034], [borde, cara - 0.005, 0.0165, 0.02, 0.062]], (i / 18) * 2 * Math.PI, metal, 0.002);
  if (estilo === 8) {
    // De rally: un plato casi lleno con quince agujeros en el borde.
    const n = 15;
    for (let i = 0; i < n; i++) rayo(m, [[0.62 * R, x0 + 0.017, 0.0275 * (R / 0.2), 0.02], [0.76 * R, x0 + 0.022, 0.0115, 0.02], [0.86 * R, cara - 0.009, 0.0125, 0.02], [borde, cara - 0.004, 0.034 * (R / 0.2), 0.02]], (i / n) * 2 * Math.PI, metal);
    t([[maza * 0.98, x0 - 0.002], [0.5 * R, x0 + 0.011], [0.66 * R, x0 + 0.018]], metal, { pliegue: 0.9, ve: 1 });
    t([[0.66 * R, x0 + 0.018], [0.665 * R, x0 + 0.002]], metal, { ve: 1 });
  }
  if (estilo === 9) {
    // La de chapa, con ocho ventanas y la taza cromada del medio.
    for (let i = 0; i < 8; i++) rayo(m, [[0.6 * R, x0 + 0.006, 0.05 * (R / 0.2), 0.02], [0.72 * R, x0 + 0.003, 0.034 * (R / 0.2), 0.02], [0.84 * R, x0 + 0.004, 0.036 * (R / 0.2), 0.02], [borde, cara - 0.012, 0.066 * (R / 0.2), 0.02]], (i / 8) * 2 * Math.PI, metal);
    t([[maza * 0.9, x0 + 0.004], [0.44 * R, x0 + 0.014], [0.54 * R, x0 + 0.013], [0.66 * R, x0 + 0.005]], metal, { pliegue: 1.2, ve: 1 });
    t([[0, x0 + 0.043], [0.24 * R, x0 + 0.041], [0.36 * R, x0 + 0.033], [0.42 * R, x0 + 0.021], [0.44 * R, x0 + 0.008]], pulido, { pliegue: 1.2, ve: 1 });
    for (const q of [0.14, 0.3]) t([[q * R, x0 + 0.0415 - 0.03 * q * q], [q * R + 0.003, x0 + 0.0435 - 0.034 * q * q], [q * R + 0.006, x0 + 0.041 - 0.034 * q * q]], pulido, { pliegue: 0.6, ve: 1 });
  }
  if (estilo === 10)
    // Veinte rayos de a pares, finos y rectos hasta el borde.
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) rayo(m, [[maza * 0.8, x0 + 0.001, 0.0075, 0.026, s * 0.007], [0.6 * R, x0 + 0.013, 0.0062, 0.022, s * 0.0125], [0.88 * R, cara - 0.008, 0.0068, 0.02, s * 0.018], [borde, cara - 0.003, 0.0105, 0.021, s * 0.021]], (i / 10) * 2 * Math.PI, metal, 0.002);
  if (estilo === 11) {
    // Cuatro rayos anchos que se abren hacia el borde, con las ventanas redondeadas: la de los deportivos chicos de los 90.
    const k = R / 0.18;
    for (let i = 0; i < 4; i++) rayo(m, [[maza * 0.45, x0, 0.05 * k, 0.03], [0.46 * R, x0 + 0.006, 0.054 * k, 0.03], [0.62 * R, x0 + 0.013, 0.046 * k, 0.028], [0.76 * R, x0 + 0.02, 0.05 * k, 0.026], [0.88 * R, cara - 0.007, 0.074 * k, 0.025], [borde, cara - 0.003, 0.112 * k, 0.025]], (i / 4) * 2 * Math.PI, metal, 0.006);
    t([[maza * 0.9, x0 - 0.001], [0.49 * R, x0 + 0.0055], [0.51 * R, x0 - 0.004]], metal, { pliegue: 0.8, ve: 1 });
    t([[0.9 * R, cara - 0.02], [borde, cara - 0.006]], metal, { ve: 1 });
  }
  // La taza tapa la maza y los bulones.
  if (estilo === 9) {
    m.barra([cara - hondoAro - 0.012, 0, R - 0.028], [cara - hondoAro + 0.004, 0, R - 0.046], 0.006, 0.006, TERM.negro);
    return m;
  }
  // La maza, los bulones hundidos y el centro.
  const xm = estilo === 5 ? cara - hondoAro + 0.002 : x0 + 0.001,
    rb = maza * 0.64;
  t([[0.021, xm - 0.004], [0.024, xm], [maza - 0.004, xm], [maza, xm - 0.005]], metal, { seg: 36, pliegue: 0.5, ve: 1 });
  t([[maza, xm - 0.005], [maza + 0.002, xm - 0.034]], metal, { seg: 36, ve: 1 });
  t([[0, xm + 0.0035], [0.016, xm + 0.003], [0.0205, xm + 0.0005], [0.021, xm - 0.004]], estilo === 5 ? pulido : estilo === 11 ? { c: [0.42, 0.012, 0.012], r: 0.3, m: 0 } : TERM.negro, { seg: 24, pliegue: 0.7, ve: 1 });
  for (let i = 0; i < bulones; i++) {
    const a = ((i + 0.5) / bulones) * 2 * Math.PI, p = [xm, Math.sin(a) * rb, Math.cos(a) * rb];
    m.torno([xm + 0.0006, p[1], p[2]], X, [[0, 0], [0.0125, 0]], TERM.hondo, { seg: 14, ve: 1 });
    m.torno(p, X, [[0, 0.0065], [0.0065, 0.0065], [0.0082, 0.004], [0.0086, -0.002]], TERM.cromo, { seg: 6, pliegue: 0.3, ve: 1 });
  }
  // La válvula.
  m.barra([cara - hondoAro - 0.012, 0, R - 0.028], [cara - hondoAro + 0.004, 0, R - 0.046], 0.006, 0.006, TERM.negro);
  return m;
}

/** El disco ventilado con su campana y el caliper, detrás de los rayos. abierta: con llantas nuevas; delante: el caliper va atrás del disco. */
export function freno({ r, rim, ancho = 0.19, color = null, delante = true, chico = false, uv, abierta = true }) {
  const m = new Malla(uv), R = r * rim, h = ancho / 2, cara = h - 0.012,
    // Con las de fábrica hay un disco dibujado casi contra la cara: el caliper asoma apenas adelante de ése.
    x = abierta ? cara - 0.092 : cara - 0.07,
    D = Math.min(abierta ? 0.8 * R : 0.72 * R, chico ? 0.125 : 0.165),
    disco = { c: [0.2, 0.2, 0.205], r: 0.3, m: 0.85 };
  if (abierta) {
    m.torno(O, X, [[0.43 * D, x], [0.97 * D, x], [D, x - 0.001]], disco, { seg: 48, pliegue: 0.3, ve: 1 });
    m.torno(O, X, [[D, x - 0.001], [D, x - 0.02]], { ...disco, c: [0.05, 0.05, 0.05] }, { seg: 48, ve: 1 });
    m.torno(O, X, [[0.02, x + 0.02], [0.38 * D, x + 0.02], [0.43 * D, x]], { c: [0.09, 0.09, 0.092], r: 0.55, m: 0.6 }, { seg: 32, pliegue: 0.4, ve: 1 });
    // Las ranuras del disco.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI, p = (q, da) => [x + 0.0006, Math.sin(a + da) * q * D, Math.cos(a + da) * q * D];
      m.barra(p(0.55, 0), p(0.92, 0.35), 0.0035, 0.0016, TERM.hondo);
    }
  }
  const cc = lin(color ?? 0x33363a),
    pinza = { c: cc.map((v) => v * 0.9), r: 0.28, m: color === null ? 0.5 : 0.08 },
    filas = [],
    abre = chico ? 0.42 : 0.52,
    medio = delante ? 0.15 : Math.PI - 0.15, // el ángulo desde z: atrás del eje adelante, adelante del eje atrás
    frente = x + (abierta ? 0.036 : 0.03);
  for (let i = 0; i <= 10; i++) {
    const q = i / 10, a = medio + (q - 0.5) * 2 * abre, k = 1 - Math.abs(2 * q - 1) ** 5 * 0.22, S = Math.sin(a), C = Math.cos(a),
      ri = 0.6 * D, re = Math.min(D + 0.013, R - 0.03);
    filas.push([[x - 0.03, re], [frente - 0.008, re], [frente, re - 0.012], [frente, ri + 0.012], [frente - 0.006, ri], [x + 0.004, ri], [x - 0.03, ri]].map(([px, rr]) => [x + (px - x) * k, rr * S, rr * C]));
  }
  m.cano(filas, pinza, { pliegue: 0.45 });
  // Los dos resaltes de los pistones.
  for (const s of [-1, 1]) {
    const a = medio + s * abre * 0.42;
    m.torno([frente - 0.002, Math.sin(a) * 0.79 * D, Math.cos(a) * 0.79 * D], X, [[0, 0.0045], [0.0135, 0.0045], [0.016, 0.0015], [0.0165, -0.002]], pinza, { seg: 18, pliegue: 0.5, ve: 1 });
  }
  return m;
}
