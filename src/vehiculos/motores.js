// El motor de cada auto, para el vano (aberturas.js). Cada uno con la mecánica de su época, mirando fotos de vanos de verdad (docs/ronda/autos.md): el de
// varillas con carburador del 12, el 504 con su filtro acostado, el Uno con la caja del filtro arriba y la rueda de auxilio, el doble árbol del
// Corolla, el gasoil de la Hilux con sus caños de inyección, y el 208, que es una tapa de plástico. Sin marcas.
// En los ejes del motor: u a lo largo del cigüeñal (+u, el lado de las correas), y para arriba, v al través.
import * as T from "three";
import { TERM } from "../taller/molde.js";
import { suma } from "./garaje.js";

export const FONDO = { c: [0.02, 0.02, 0.022], r: 0.75, m: 0.1 },
  ALUMINIO = { c: [0.42, 0.42, 0.42], r: 0.42, m: 0.7 },
  FUNDICION = { c: [0.13, 0.13, 0.135], r: 0.6, m: 0.5 },
  PLASTICO = { c: [0.03, 0.03, 0.033], r: 0.5, m: 0 },
  ROJO = { c: [0.4, 0.02, 0.02], r: 0.35, m: 0.1 },
  AZUL = { c: [0.03, 0.1, 0.35], r: 0.4, m: 0 },
  BIDON = { c: [0.62, 0.6, 0.5], r: 0.45, m: 0 },
  AMARILLO = { c: [0.7, 0.45, 0.02], r: 0.45, m: 0 },
  PINTURA = { ...TERM.chapa, r: 0.34, m: 0.2 },
  OXIDO = { c: [0.2, 0.11, 0.07], r: 0.7, m: 0.5 },
  ZINCADO = { c: [0.5, 0.42, 0.2], r: 0.4, m: 0.7 },
  ROSADO = { c: [0.6, 0.28, 0.32], r: 0.4, m: 0 };
/** atras: el motor va a lo largo. dos: dos baterías. bateria: de qué lado. */
export const MOTORES = {
  r12: { atras: true, tipo: "varillas", filtro: "cacerola", ventilador: "correa" },
  p504: { atras: true, tipo: "aletas", filtro: "tacho", ventilador: "correa" },
  uno: { tipo: "fire", filtro: "encima", auxilio: true },
  gol: { tipo: "simple", filtro: "caja" },
  corolla: { tipo: "doble", filtro: "caja" },
  hilux: { atras: true, tipo: "gasoil", filtro: "caja", ventilador: "viscoso", dos: true },
  p208: { tipo: "tapado", filtro: "tapado" },
  furgon: { tipo: "integrado", filtro: "encima" },
};
suma(MOTORES, "motor");
/** Un tubo parejo por puntos. */
export function manguera(m, P, r, term, n = 9, anillos = 0) {
  const C = new T.CatmullRomCurve3(P.map((q) => new T.Vector3(...q))).getPoints(anillos ? Math.max(12, anillos * 2) : 4 * (P.length - 1)),
    filas = C.map((q, i) => {
      const t = C[Math.min(C.length - 1, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize(),
        u = Math.abs(t.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(t).normalize(),
        v = t.clone().cross(u), R = anillos ? r * (i % 2 ? 1.08 : 0.9) : r;
      return Array.from({ length: n }, (_, k) => { const g = (k / n) * 2 * Math.PI; return q.clone().addScaledVector(u, Math.cos(g) * R).addScaledVector(v, Math.sin(g) * R).toArray(); });
    });
  m.cano(filas, term, { pliegue: anillos ? 0.3 : 1 });
}
export const caja = (m, [x, y, z], [w, h, l], term, b = 0.012) => {
  b = Math.min(b, 0.9 * Math.min(w, h, l));
  const S = (k, q) => [[-w + q, -h], [w - q, -h], [w, -h + b], [w, h - b], [w - b, h], [-w + b, h], [-w, h - b], [-w, -h + b]].map(([a, c]) => [x + a * k, y + c * k, 0]),
    en = (f, d) => f.map(([a, c]) => [a, c, z + d]);
  m.cano([en(S(0.94, b), -l), en(S(1, b), -l + b), en(S(1, b), l - b), en(S(0.94, b), l)], term, { pliegue: 0.5 });
};
const perno = (m, q, dir = [0, 1, 0], r = 0.007) => m.torno(q, dir, [[r, 0], [r, r * 0.8], [0, r * 0.8]], ZINCADO, { seg: 6, pliegue: 0.3 });
/** Un filtro cónico, el de los preparados. */
const cono = (m, q, dir) => m.torno(q, dir, [[0.042, -0.05], [0.042, 0], [0.07, 0.005], [0.066, 0.02], ...Array.from({ length: 12 }, (_, i) => [(i % 2 ? 0.066 : 0.058) - 0.0016 * i, 0.025 + i * 0.0085]), [0.044, 0.135], [0, 0.14]], ROJO, { seg: 22, pliegue: 0.3 });

/** X: lo del vano (medidas y techo(x, z), hasta dónde deja el capó). prep: 0 a 3, cuánto se lo tocó. */
export function motor(m, nombre, X, prep = 0) {
  const { zc, z0, z1, zr, zt, W, Wr, yr, yB, esc, techo } = X, E = MOTORES[nombre] || MOTORES.gol, { atras, tipo } = E,
    L = tipo === "gasoil" ? 0.27 : tipo === "fire" || tipo === "tapado" ? 0.2 : 0.23, a = 0.115,
    xm = atras ? 0 : 0.08 * esc, zm = atras ? Math.min(zc + 0.04, z1 - L - 0.08) : zc,
    // u a lo largo del cigüeñal: en los que van a lo largo, para adelante.
    P = (u, y, v) => (atras ? [xm + v, y, zm - u] : [xm + u, y, zm + v]),
    en = ([u, y, v], [w, h, l], term, b) => caja(m, P(u, y, v), atras ? [l, h, w] : [w, h, l], term, b),
    ejeU = atras ? [0, 0, -1] : [1, 0, 0], ejeV = atras ? [1, 0, 0] : [0, 0, 1], menos = (d) => d.map((q) => -q),
    // Lo que va arriba de la tapa (el filtro, la cubierta) necesita su lugar.
    arriba = { varillas: 0.085, aletas: 0.05, fire: 0.1, simple: 0.05, doble: 0.05, gasoil: 0.1, tapado: 0.065, integrado: 0.09 }[tipo],
    ym = Math.min(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => { const q = P(i * L, 0, k * a); return techo(q[0], q[2]); }))) - arriba,
    topo = ym + arriba, color = prep >= 3 ? ROJO : prep ? { c: [0.03, 0.03, 0.035], r: 0.35, m: 0.3 } : null, N = tipo === "tapado" ? 3 : 4, cil = Array.from({ length: N }, (_, k) => (k - (N - 1) / 2) * ((1.7 * L) / N)),
    cable = prep ? ROJO : TERM.negro, bajo = (yB + ym - 0.09) / 2;
  // El block con sus nervios, la junta y la tapa de cilindros.
  en([0, bajo, 0], [L, (ym - 0.09 - yB) / 2, a], tipo === "tapado" ? ALUMINIO : FUNDICION, 0.02);
  for (const k of [-0.7, -0.25, 0.25, 0.7]) en([k * L, ym - 0.17, -a - 0.004], [0.006, 0.07, 0.008], tipo === "tapado" ? ALUMINIO : FUNDICION, 0.003);
  en([0, ym - 0.0935, 0], [L * 0.985, 0.003, a * 0.965], TERM.negro, 0.001);
  en([0, ym - 0.065, 0], [L, 0.027, a * 0.95], ALUMINIO, 0.01);
  for (const k of [-0.85, -0.3, 0.3, 0.85]) perno(m, P(k * L, ym - 0.04, -a * 0.86)), perno(m, P(k * L, ym - 0.04, a * 0.86));

  // ---------- La tapa ----------
  const tapon = (u, v, y = ym + 0.008, t = TERM.negro) => m.torno(P(u, y, v), [0, 1, 0], [[0.026, 0], [0.026, 0.014], ...Array.from({ length: 1 }, () => [0.02, 0.02]), [0, 0.02]], t, { seg: 10, pliegue: 0.3 });
  if (tipo === "varillas") {
    // Chapa estampada, angosta, con dos tuercas mariposa.
    en([0, ym - 0.016, 0], [L * 0.93, 0.026, a * 0.6], color || { c: [0.05, 0.075, 0.12], r: 0.35, m: 0.2 }, 0.02);
    for (const k of [-0.6, 0.6]) m.torno(P(k * L, ym + 0.009, 0), [0, 1, 0], [[0.014, 0], [0.012, 0.004], [0.007, 0.005], [0.006, 0.014], [0, 0.015]], ZINCADO, { seg: 12 });
    tapon(-L * 0.68, 0.02, ym + 0.006);
  } else if (tipo === "aletas") {
    // Aluminio con aletas a lo largo.
    en([0, ym - 0.018, 0], [L * 0.95, 0.022, a * 0.72], color || ALUMINIO, 0.014);
    for (let k = -4; k <= 4; k++) en([0, ym + 0.006, k * a * 0.14], [L * 0.86, 0.006, 0.0035], color || ALUMINIO, 0.002);
    tapon(-L * 0.62, 0, ym + 0.01, TERM.acero);
  } else if (tipo === "fire" || tipo === "integrado") {
    en([0, ym - 0.018, 0], [L * 0.94, 0.024, a * 0.75], color || { ...ALUMINIO, c: [0.3, 0.3, 0.31] }, 0.012);
    if (prep) for (let k = -3; k <= 3; k++) en([k * 0.052, ym + 0.008, 0], [0.005, 0.004, a * 0.55], color, 0.002);
    tapon(L * 0.7, -a * 0.35);
  } else if (tipo === "simple") {
    en([0, ym - 0.016, 0], [L * 0.95, 0.024, a * 0.7], color || ALUMINIO, 0.013);
    for (const k of [-0.8, -0.27, 0.27, 0.8]) perno(m, P(k * L, ym + 0.006, -a * 0.52)), perno(m, P(k * L, ym + 0.006, a * 0.52));
    en([-L * 0.1, ym + 0.01, 0], [L * 0.5, 0.004, a * 0.3], color || ALUMINIO, 0.002);
    tapon(L * 0.66, 0);
  } else if (tipo === "doble") {
    // Dos árboles: dos lomos y el valle de las bujías al medio.
    for (const s of [-1, 1]) {
      m.torno(P(0, ym - 0.028, s * a * 0.5), ejeU, [[0, -L * 0.94], [0.03, -L * 0.94], [0.036, -L * 0.9], [0.036, L * 0.9], [0.03, L * 0.94], [0, L * 0.94]], color || { c: [0.2, 0.2, 0.21], r: 0.4, m: 0.5 }, { seg: 20 });
      for (const k of [-0.75, -0.25, 0.25, 0.75]) perno(m, P(k * L, ym + 0.006, s * a * 0.5));
    }
    en([0, ym - 0.03, 0], [L * 0.92, 0.012, a * 0.3], color || { c: [0.16, 0.16, 0.17], r: 0.45, m: 0.4 }, 0.006);
    tapon(L * 0.62, a * 0.5, ym + 0.004);
  } else if (tipo === "gasoil") {
    en([0, ym - 0.012, 0], [L * 0.95, 0.03, a * 0.66], color || { ...ALUMINIO, c: [0.32, 0.32, 0.33] }, 0.012);
    for (let k = -4; k <= 4; k++) en([k * 0.056, ym + 0.02, 0], [0.004, 0.004, a * 0.5], color || ALUMINIO, 0.002);
    tapon(-L * 0.7, 0, ym + 0.018);
  }

  // ---------- Bujías, inyectores, múltiples ----------
  const colector = (v, r, term) => m.torno(P(0, ym - 0.08, v), ejeU, [[0, -L * 0.98], [r * 0.9, -L * 0.98], [r, -L * 0.9], [r, L * 0.9], [r * 0.9, L * 0.98], [0, L * 0.98]], term, { seg: 16 });
  if (tipo === "gasoil") {
    // La bomba inyectora, y un caño de acero a cada inyector.
    const vb = -a - 0.07, yb = ym - 0.2;
    m.torno(P(L * 0.55, yb, vb), ejeU, [[0, -0.17], [0.03, -0.17], [0.036, -0.13], [0.055, -0.12], [0.058, 0.02], [0.05, 0.05], [0.07, 0.055], [0.07, 0.075], [0, 0.08]], ALUMINIO, { seg: 20 });
    cil.forEach((u, k) => {
      const v0 = -a * 0.62;
      m.torno(P(u, ym - 0.045, v0 - 0.016), atras ? [-0.35, 0.93, 0] : [0, 0.93, -0.35], [[0.013, 0], [0.013, 0.025], [0.009, 0.03], [0.009, 0.055], [0.012, 0.058], [0.011, 0.068], [0, 0.07]], TERM.acero, { seg: 10 });
      manguera(m, [P(L * 0.55 - 0.155, yb + 0.01 * k, vb + (k - 1.5) * 0.014), P(L * 0.2 - 0.03 * k, yb + 0.06, vb - 0.02 - 0.006 * k), P(u, ym - 0.03, -a * 1.12 - 0.008 * k), P(u, ym + 0.022, v0 - 0.035)], 0.0045, TERM.acero, 7);
      manguera(m, [P(u, ym - 0.05, a * 0.8), P(u, ym - 0.045, a * 1.3), P(u * 0.96, ym - 0.075, a * 1.75)], 0.024, ALUMINIO, 12);
    });
    colector(a * 1.95, 0.044, ALUMINIO);
    // La barra de las bujías de precalentar y el filtro de gasoil con su bombita.
    manguera(m, [P(-L * 0.85, ym - 0.055, -a * 0.97), P(0, ym - 0.055, -a * 0.99), P(L * 0.85, ym - 0.055, -a * 0.97)], 0.004, ZINCADO, 6);
    const q = [-W + 0.16, techo(-W + 0.16, zt - 0.2) - 0.1, zt - 0.2];
    m.torno(q, [0, 1, 0], [[0, -0.12], [0.03, -0.12], [0.042, -0.11], [0.042, -0.005], [0.03, 0], [0.034, 0.004], [0.034, 0.03], [0.018, 0.034], [0.022, 0.05], [0, 0.055]], { c: [0.5, 0.5, 0.47], r: 0.35, m: 0.2 }, { seg: 20 });
    manguera(m, [[q[0] + 0.03, q[1] + 0.02, q[2]], P(-0.05, yb + 0.1, vb - 0.05), P(L * 0.45, yb + 0.055, vb)], 0.007, TERM.negro, 7);
    // El escape, del otro lado, con el turbo de fábrica.
    const t = P(-L * 0.25, ym - 0.13, a * 1.9);
    m.torno([t[0] + (atras ? 0.05 : 0), t[1] - 0.05, t[2]], ejeU, [[0.026, -0.08], [0.03, -0.03], [0.062, -0.025], [0.068, 0], [0.062, 0.025], [0.04, 0.03], [0.034, 0.07], [0.028, 0.07]], OXIDO, { seg: 20 });
    // El intercooler, acostado arriba de la tapa, con sus aletas y los dos codos.
    const yi = topo - 0.03;
    en([0.02, yi, 0.005], [0.12, 0.022, 0.1], ALUMINIO, 0.006);
    for (let k = -8; k <= 8; k++) en([0.02 + k * 0.0135, yi + 0.0235, 0.005], [0.0018, 0.0025, 0.088], TERM.acero, 0.0008);
    for (const s of [-1, 1]) en([0.02, yi, 0.005 + s * 0.112], [0.125, 0.026, 0.014], prep >= 2 ? ROJO : PLASTICO, 0.008);
    manguera(m, [P(0.05, yi, 0.12), P(0.06, yi - 0.01, a * 1.5), P(0, ym - 0.05, a * 1.95)], 0.027, prep ? AZUL : TERM.negro, 14);
  } else {
    const v0 = tipo === "doble" ? 0 : -a * 0.9, dir = tipo === "doble" ? [0, 1, 0] : atras ? [-0.5, 0.86, 0] : [0, 0.86, -0.5];
    if (tipo !== "tapado") {
      cil.forEach((u, k) => {
        m.torno(P(u, tipo === "doble" ? ym - 0.018 : ym - 0.05, v0), dir, [[0.012, 0], [0.014, 0.03], [0.009, 0.05], [0, 0.052]], cable, { seg: 8 });
        // Los cables, hasta el distribuidor (los viejos) o la bobina.
        const vieja = tipo === "varillas" || tipo === "aletas", fin = vieja ? P(-L * 0.4, ym - 0.07, -a - 0.09) : tipo === "doble" ? P(-L - 0.045, ym - 0.03, 0) : P(-L * 0.92, ym - 0.03, -a * 0.75);
        const y1 = tipo === "doble" ? ym + 0.034 : ym - 0.005 + 0.006 * k;
        manguera(m, [P(u, y1, v0 - (tipo === "doble" ? 0 : 0.028)), P(u * 0.7 - 0.05, y1 + 0.02, v0 + (vieja ? -0.04 : 0.012 * (k - 1.5))), [fin[0] + 0.01 * (k - 1.5), fin[1] + 0.035, fin[2]], [fin[0] + 0.008 * (k - 1.5), fin[1] + 0.012, fin[2]]], 0.0043, cable, 6);
      });
      if (tipo === "varillas" || tipo === "aletas") {
        // El distribuidor, parado al costado del block, y la bobina.
        const q = P(-L * 0.4, ym - 0.19, -a - 0.075);
        m.torno(q, [0, 1, 0], [[0.016, -0.02], [0.018, 0.02], [0.034, 0.03], [0.036, 0.07], [0.034, 0.075]], ALUMINIO, { seg: 18 });
        m.torno([q[0], q[1] + 0.075, q[2]], [0, 1, 0], [[0.037, 0], [0.036, 0.022], [0.024, 0.035], [0.012, 0.037], [0.01, 0.05], [0, 0.05]], { c: [0.1, 0.03, 0.015], r: 0.35, m: 0 }, { seg: 18 });
        const b = [W * 0.62, techo(W * 0.62, z1 - 0.1) - 0.1, z1 - 0.08];
        m.torno(b, [0, 1, 0.25], [[0, -0.06], [0.026, -0.06], [0.027, 0.04], [0.02, 0.048], [0.009, 0.052], [0.009, 0.07], [0, 0.07]], AZUL, { seg: 16 });
        manguera(m, [[b[0], b[1] + 0.07, b[2]], [b[0] * 0.6, b[1] + 0.1, b[2] - 0.05], [q[0], q[1] + 0.16, q[2]], [q[0], q[1] + 0.12, q[2]]], 0.0045, TERM.negro, 6);
      } else if (tipo === "doble") m.torno(P(-L - 0.01, ym - 0.05, 0), menos(ejeU), [[0.036, -0.02], [0.038, 0.012], [0.03, 0.034], [0, 0.036]], { ...PLASTICO, c: [0.05, 0.03, 0.02] }, { seg: 18 });
      else en([-L * 0.86, ym - 0.035, -a * 0.72], [0.045, 0.03, 0.03], PLASTICO, 0.006);
    }
    // Admisión de un lado, escape del otro (en los de carburador, los dos del mismo).
    const plastica = tipo === "tapado" || tipo === "integrado" || (tipo === "simple" && !prep), va = tipo === "doble" ? 1 : 1;
    cil.forEach((u) => {
      const T_ = prep ? ALUMINIO : plastica ? PLASTICO : ALUMINIO;
      if (tipo === "doble") manguera(m, [P(u, ym - 0.06, a * 0.85), P(u, ym - 0.01, a * 1.25), P(u, ym - 0.015, a * 1.6), P(u * 0.95, ym - 0.06, a * 1.85)], 0.019, T_, 12);
      else manguera(m, [P(u, ym - 0.06, a * 0.8), P(u, ym - 0.035, a * 1.35), P(u * (N === 3 ? 1 : 0.9), ym - 0.075, a * 1.9)], tipo === "varillas" || tipo === "aletas" ? 0.017 : 0.021, T_, 12);
      manguera(m, [P(u, ym - 0.075, -a * 0.9), P(u * 0.85, ym - 0.13, -a * 1.35), P(u * 0.4, ym - 0.24, -a * 1.3)], 0.019, OXIDO, 10);
    });
    colector(a * 1.95, tipo === "varillas" || tipo === "aletas" ? 0.026 : 0.038, prep ? ALUMINIO : plastica ? PLASTICO : ALUMINIO);
    if (tipo === "simple" || tipo === "doble" || tipo === "integrado" || tipo === "fire") {
      // El riel de los inyectores.
      manguera(m, [P(-L * 0.8, ym - 0.03, a * 1.18), P(0, ym - 0.03, a * 1.2), P(L * 0.8, ym - 0.03, a * 1.18)], 0.0085, prep ? AZUL : TERM.acero, 8);
      cil.forEach((u, k) => caja(m, P(u, ym - 0.038, a * 1.06), [0.009, 0.014, 0.009], k % 2 ? { c: [0.3, 0.3, 0.28], r: 0.5, m: 0 } : PLASTICO, 0.003));
    }
  }

  // ---------- El filtro de aire ----------
  const xf = -W + 0.13, zf = zt - 0.24, yf = techo(xf, Math.max(zf, z0 + 0.25)) - 0.07;
  let boca = P(-L * 0.6, ym - 0.05, a * 1.95);
  if (tipo === "varillas" || tipo === "aletas") {
    // El carburador, con su vaso y sus varillas, parado en el múltiple.
    const q = P(0.02, ym - 0.055, a * 1.95);
    caja(m, [q[0], q[1] + 0.045, q[2]], [0.032, 0.03, 0.04], { ...ZINCADO, c: [0.42, 0.38, 0.28] }, 0.006);
    m.torno([q[0], q[1] + 0.07, q[2]], [0, 1, 0], [[0.03, 0], [0.03, 0.02], [0.027, 0.022], [0.022, 0.01], [0, 0.004]], ALUMINIO, { seg: 18 });
    manguera(m, [[q[0] + 0.03, q[1] + 0.045, q[2]], [q[0] + 0.08, q[1] + 0.02, q[2] + 0.05], [q[0] + 0.05, q[1] - 0.12, q[2] + 0.02]], 0.005, TERM.negro, 6);
    boca = [q[0], q[1] + 0.09, q[2]];
  }
  if (prep) {
    cono(m, [xf + 0.02, yf, zf + 0.02], [-0.25, 0.1, -1]);
    manguera(m, [[xf + 0.02, yf - 0.01, zf + 0.07], [xf + 0.13, yf + 0.005, zf + 0.14], boca], 0.034, ALUMINIO, 14);
  } else if (E.filtro === "cacerola") {
    // La cacerola redonda, con la mariposa y la trompa que toma aire de adelante.
    const q = [P(0, 0, a * 0.95)[0], Math.min(topo - 0.02, boca[1] + 0.06), boca[2]];
    m.torno(q, [0, 1, 0], [[0, -0.05], [0.12, -0.05], [0.135, -0.044], [0.135, -0.004], [0.138, -0.003], [0.138, 0.003], [0.128, 0.012], [0.05, 0.015], [0.04, 0.01], [0.012, 0.01], [0.011, 0.02], [0, 0.022]], { ...PLASTICO, r: 0.3 }, { seg: 34, pliegue: 0.5 });
    for (let k = 0; k < 3; k++) { const g = k * 2.1 + 0.5; caja(m, [q[0] + 0.138 * Math.cos(g), q[1] - 0.005, q[2] + 0.138 * Math.sin(g)], [0.006, 0.016, 0.006], ZINCADO, 0.002); }
    manguera(m, [[q[0], q[1] - 0.026, q[2] - 0.12], [q[0] + 0.02, q[1] - 0.026, q[2] - 0.2], [q[0] + 0.05, q[1] - 0.035, Math.max(z0 + 0.16, q[2] - 0.3)]], 0.026, { ...PLASTICO, r: 0.3 }, 14);
  } else if (E.filtro === "tacho") {
    // Un tacho acostado contra el guardabarros, y el codo hasta el carburador.
    const q = [W - 0.15, techo(W - 0.15, zc - 0.05) - 0.09, zc - 0.1];
    m.torno(q, [0, 0, 1], [[0, -0.16], [0.07, -0.16], [0.082, -0.15], [0.082, 0.1], [0.085, 0.102], [0.085, 0.112], [0.075, 0.125], [0.02, 0.128], [0, 0.135]], { ...PLASTICO, r: 0.32 }, { seg: 28 });
    for (const d of [-0.09, 0.05]) m.torno([q[0], q[1], q[2] + d], [0, 0, 1], [[0.0835, -0.009], [0.0845, 0], [0.0835, 0.009]], ZINCADO, { seg: 28 });
    manguera(m, [[q[0] - 0.05, q[1] + 0.03, q[2] + 0.06], [(q[0] + boca[0]) / 2, boca[1] + 0.045, (q[2] + boca[2]) / 2 + 0.04], [boca[0], boca[1] + 0.035, boca[2]], [boca[0], boca[1] - 0.01, boca[2]]], 0.032, TERM.negro, 14);
  } else if (E.filtro === "encima") {
    // La caja plástica cuadrada arriba del motor, con sus nervios, sus tornillos y la trompa al frente.
    const y = topo - 0.032, v = a * 0.25, w = Math.min(L * 1.02, 0.21), l = 0.125;
    en([-0.02, y - 0.02, v], [w, 0.03, l], PLASTICO, 0.018);
    en([-0.02, y + 0.012, v], [w * 0.97, 0.012, l * 0.95], { ...PLASTICO, r: 0.42, c: [0.036, 0.036, 0.039] }, 0.01);
    for (let k = -4; k <= 4; k++) en([-0.02 + k * w * 0.19, y + 0.026, v + 0.01], [0.004, 0.003, l * 0.66], PLASTICO, 0.0015);
    for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) perno(m, P(-0.02 + i * w * 0.84, y + 0.024, v + k * l * 0.8));
    manguera(m, [P(-w * 0.6, y - 0.015, v - l), P(-w * 0.7, y - 0.03, v - l - 0.09), [P(-w * 0.8, 0, 0)[0], y - 0.05, Math.max(z0 + 0.15, zm - 0.3)]], 0.03, PLASTICO, 12);
  } else if (E.filtro === "tapado") {
    // Una sola cubierta de plástico, con sus nervios y el conducto que viene del filtro.
    const y = topo - 0.022, w = 0.235, F = [];
    for (let i = 0; i <= 8; i++) { const k = i / 8, v = -a * 1.15 + k * a * 2.5, h = y - 0.028 * (2 * k - 1) ** 4 - 0.02 * (1 - k), q = w * (1 - 0.1 * (2 * k - 1) ** 4); F.push([P(-q, y - 0.075, v), P(-q * 0.99, h - 0.012, v), P(-q * 0.93, h, v), P(q * 0.93, h, v), P(q * 0.99, h - 0.012, v), P(q, y - 0.075, v)]); }
    m.cano(F, { ...PLASTICO, r: 0.46 }, { pliegue: 0.45 });
    for (const k of [-0.62, -0.31, 0.31, 0.62]) manguera(m, [-0.75, -0.2, 0.45].map((v) => P(k * w, y + 0.002 - 0.02 * (0.5 - v / 2.4) * 0.6, v * a)), 0.0055, { ...PLASTICO, r: 0.3 }, 6);
    en([0, y + 0.003, -a * 0.05], [0.055, 0.004, 0.022], { c: [0.16, 0.165, 0.17], r: 0.3, m: 0.5 }, 0.002);
    tapon(w * 0.6, a * 0.75, y - 0.004, AMARILLO);
    caja(m, [xf, yf - 0.05, zf + 0.03], [0.1, 0.075, 0.13], PLASTICO, 0.02);
    manguera(m, [[xf + 0.05, yf, zf + 0.1], [xf + 0.13, yf + 0.004, zf + 0.17], P(-w * 0.75, y - 0.03, a * 1.2)], 0.034, { ...PLASTICO, r: 0.4 }, 14, 9);
  } else {
    // La caja al costado, con sus grapas y el fuelle.
    caja(m, [xf, yf - 0.07, zf + 0.03], [0.1, 0.05, 0.12], PLASTICO, 0.018);
    caja(m, [xf, yf + 0.0, zf + 0.03], [0.102, 0.02, 0.122], { ...PLASTICO, r: 0.42 }, 0.014);
    for (const [i, k] of [[1, -0.5], [1, 0.5], [0, 1]]) caja(m, [xf + i * 0.104, yf - 0.02, zf + 0.03 + k * (i ? 0.13 : 0.124)], [0.004, 0.02, 0.01], ZINCADO, 0.002);
    for (let k = -3; k <= 3; k++) caja(m, [xf + k * 0.026, yf + 0.0215, zf + 0.03], [0.004, 0.003, 0.09], PLASTICO, 0.0015);
    if (tipo !== "gasoil") manguera(m, [[xf + 0.09, yf - 0.01, zf + 0.09], [xf + 0.17, yf + 0.004, zf + 0.15], [(xf + boca[0]) / 2, boca[1] + 0.035, (zf + boca[2]) / 2 + 0.1], boca], 0.034, TERM.negro, 14, 13);
    else manguera(m, [[xf + 0.09, yf - 0.02, zf + 0.09], P(-0.12, ym - 0.05, a * 2.6), P(-L * 0.25, ym - 0.18, a * 2.1)], 0.036, TERM.negro, 14, 11);
  }

  // ---------- Lo de adelante: correas, alternador, ventilador ----------
  const xb = L + 0.03;
  for (const [y, v, r] of [[ym - 0.27, 0, 0.062], [ym - 0.15, -0.075, 0.036], [ym - 0.13, 0.06, 0.048]]) m.torno(P(L, y, v), ejeU, [[0, 0.045], [r * 0.4, 0.045], [r * 0.45, 0.034], [r, 0.036], [r, 0.018], [r * 0.9, 0.0]], TERM.acero, { seg: 18, pliegue: 0.4 });
  m.cano([[ym - 0.335, 0], [ym - 0.17, -0.108], [ym - 0.115, -0.08], [ym - 0.085, 0.05], [ym - 0.12, 0.105], [ym - 0.29, 0.058], [ym - 0.335, 0]].map(([y, v]) => [P(xb - 0.006, y, v), P(xb + 0.012, y, v), P(xb + 0.012, y + 0.004, v * 0.97), P(xb - 0.006, y + 0.004, v * 0.97)]), TERM.goma, { tapas: false });
  // La tapa de la distribución (los de correa dentada).
  if (tipo !== "varillas" && tipo !== "aletas") en([L + 0.012, ym - 0.1, 0], [0.016, 0.085, a * 0.82], PLASTICO, 0.012);
  m.torno(P(L - 0.09, ym - 0.14, -a - 0.055), ejeU, [[0, -0.06], [0.045, -0.055], [0.055, -0.03], [0.055, 0.04], [0.045, 0.06], [0, 0.065]], ALUMINIO, { seg: 16 });
  for (let k = 0; k < 8; k++) { const g = (k / 8) * 2 * Math.PI, q = P(L - 0.155, ym - 0.14 + 0.034 * Math.sin(g), -a - 0.055 + 0.034 * Math.cos(g)); caja(m, q, [0.004, 0.004, 0.004], TERM.negro, 0.001); }
  {
    // El ventilador: movido por el motor (los que van a lo largo) o eléctrico, con su tobera, contra el radiador.
    const yv = (yB + yr) / 2 - 0.02, R = Math.min(0.17, (yr - yB) / 2 - 0.02), propio = !!E.ventilador, zv = zr + (propio ? 0.09 : 0.055), xv = propio ? xm : -Wr * 0.18, n = E.ventilador === "correa" ? 6 : 9, term = E.ventilador === "correa" ? { c: [0.55, 0.36, 0.03], r: 0.5, m: 0 } : PLASTICO;
    if (!propio) { m.torno([xv, yv, zr + 0.03], [0, 0, 1], [[R + 0.012, -0.006], [R + 0.014, 0.05], [R + 0.004, 0.052], [R + 0.004, 0]], PLASTICO, { seg: 30 }); for (let k = 0; k < 3; k++) { const g = k * 2.094 + 0.5; m.barra([xv, yv, zv + 0.03], [xv + R * Math.cos(g), yv + R * Math.sin(g), zr + 0.07], 0.012, 0.006, PLASTICO); } }
    m.torno([xv, yv, zv], [0, 0, 1], [[0, -0.02], [0.04, -0.02], [0.05, -0.012], [0.05, 0.02], [0.03, 0.035], [0, 0.035]], propio ? TERM.acero : PLASTICO, { seg: 18 });
    const t = [];
    for (let k = 0; k < n; k++) {
      const g = (k / n) * 2 * Math.PI, pala = (r, d) => [-1, 1].map((s) => { const h = g + (s * d) / r; return [xv + r * Math.cos(h), yv + r * Math.sin(h), zv + s * 0.018]; }), [A, B] = pala(0.045, 0.02), [C, D] = pala(R, 0.045);
      t.push(...A, ...B, ...D, ...A, ...D, ...C);
    }
    m.pone(t, term, { cerrada: false });
    // El manguito de arriba y el de abajo.
    manguera(m, [[Wr * 0.42, yr - 0.01, zr + 0.02], [Wr * 0.4, yr + 0.004, zr + 0.1], P(L * 0.7, ym - 0.06, -a * 0.9)], 0.017, prep >= 2 ? AZUL : TERM.negro, 10);
    for (const q of [[Wr * 0.42, yr - 0.008, zr + 0.03]]) m.torno(q, [0, 0.2, 1], [[0.0185, 0], [0.0195, 0.002], [0.0195, 0.008], [0.0185, 0.01]], ZINCADO, { seg: 16 });
    manguera(m, [[-W * 0.4, yB + 0.1, zr + 0.02], [-W * 0.3, yB + 0.12, zr + 0.12], P(L * 0.3, yB + 0.16, -a)], 0.019, TERM.negro, 10);
  }
  // La varilla del aceite.
  { const q = P(-L * 0.25, ym - 0.12, -a - 0.03); manguera(m, [q, [q[0] + 0.012, ym - 0.02, q[2] - 0.01], [q[0] + 0.02, ym + 0.028, q[2] - 0.012]], 0.004, TERM.acero, 6); const g = [q[0] + 0.02, ym + 0.036, q[2] - 0.012]; m.torno(g, [0, 0, 1], [[0.009, -0.002], [0.014, -0.002], [0.014, 0.002], [0.009, 0.002], [0.009, -0.002]], AMARILLO, { seg: 14 }); }
  if (prep >= 3 && tipo !== "gasoil") {
    // El turbo, al frente del motor, y su caño al intercooler.
    const q = P(-0.05, ym - 0.17, -a * 1.75);
    m.torno(q, ejeU, [[0.026, -0.07], [0.028, -0.03], [0.07, -0.025], [0.078, 0], [0.07, 0.025], [0.04, 0.03], [0.036, 0.075], [0.03, 0.075], [0.028, 0.04]], ALUMINIO, { seg: 22 });
    manguera(m, [q, [q[0] - 0.12, q[1] + 0.02, q[2] - 0.03], [-Wr * 0.6, yr - 0.02, zr + 0.06]], 0.026, ALUMINIO, 12);
  }
  // La rueda de auxilio, acostada atrás a la derecha, como en los Fiat.
  let lugarAuxilio = null;
  if (E.auxilio) {
    const R = Math.min(0.235, W * 0.42), x = W - R - 0.02, z = z1 - R - 0.05, y = Math.min(techo(x + R * 0.8, z), techo(x - R * 0.8, z), techo(x, z + R * 0.8), techo(x, z - R * 0.8)) - 0.075;
    m.torno([x, y, z], [0, 1, 0], [[R * 0.6, -0.055], [R * 0.86, -0.062], [R * 0.985, -0.045], [R, -0.02], [R, 0.02], [R * 0.985, 0.045], [R * 0.86, 0.062], [R * 0.62, 0.052]], TERM.goma, { seg: 40 });
    m.torno([x, y, z], [0, 1, 0], [[R * 0.63, 0.05], [R * 0.6, 0.054], [R * 0.57, 0.03], [R * 0.36, 0.012], [R * 0.3, 0.03], [R * 0.12, 0.034], [R * 0.11, 0.0], [0, 0]], { c: [0.4, 0.41, 0.42], r: 0.4, m: 0.6 }, { seg: 32 });
    for (let k = 0; k < 4; k++) { const g = k * Math.PI / 2 + 0.3; m.torno([x + R * 0.21 * Math.cos(g), y + 0.03, z + R * 0.21 * Math.sin(g)], [0, 1, 0], [[0.008, 0], [0.008, 0.004], [0, 0.004]], TERM.negro, { seg: 8 }); }
    m.barra([x - 0.03, y + 0.045, z], [x + 0.03, y + 0.045, z], 0.02, 0.008, TERM.negro);
    lugarAuxilio = [x, z, R];
  }
  return { P, ym, L, a, E, auxilio: lugarAuxilio };
}
