// Lo de abajo del auto propio: los modelos traen una chapa lisa y negra, y en un vuelco (o en el elevador del taller) no había nada. Largueros y
// costillas, cárter y caja, brazos de suspensión, palieres o cardan, eje trasero, tanque, la línea de escape hasta su punta (escapes.js) y el
// auxilio en las chatas. Se arma con las medidas de cada panza (molde.js). Ejes del auto propio.
import { Malla, TERM, entre } from "../taller/molde.js";
import { ESCAPES } from "./escapes.js";

const CHASIS = { c: [0.03, 0.031, 0.034], r: 0.72, m: 0.1 },
  HIERRO = { c: [0.11, 0.105, 0.1], r: 0.62, m: 0.55 },
  CARTER = { c: [0.3, 0.3, 0.3], r: 0.5, m: 0.6 },
  OXIDO = { c: [0.17, 0.105, 0.07], r: 0.75, m: 0.4 },
  TANQUE = { c: [0.022, 0.022, 0.025], r: 0.5, m: 0 },
  PANTALLA = { c: [0.42, 0.43, 0.44], r: 0.42, m: 0.8 };
// atras: tracción trasera, con cardan y diferencial. auxilio: colgado abajo. cuadro: chasis de largueros a la vista.
const FICHA = { p504: { atras: true }, hilux: { atras: true, auxilio: true, cuadro: true } };

/** Un tubo por puntos [x, y, z, r]; achata: cuánto se aplasta de alto. */
function tubo(m, P, term, { n = 10, achata = 1, tapas = true } = {}) {
  const filas = P.map(([x, y, z, r], i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = [0, 1, 2].map((k) => (b[k] - a[k]) / l);
    // Dos direcciones a través del tubo: una acostada y la otra casi para arriba.
    let u = [t[2], 0, -t[0]], q = Math.hypot(...u);
    u = q < 1e-3 ? [1, 0, 0] : u.map((v) => v / q);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    return Array.from({ length: n }, (_, k) => { const g = (k / n) * 2 * Math.PI, c = Math.cos(g) * r, s = Math.sin(g) * r * achata; return [x + u[0] * c + v[0] * s, y + u[1] * c + v[1] * s, z + u[2] * c + v[2] * s]; });
  });
  m.cano(filas, term, { pliegue: 0.9, tapas });
}
/** Una caja con la panza biselada: de z0 a z1, medio ancho w alrededor de x, de `arriba` a `abajo`. */
const caja = (m, x, w, z0, z1, arriba, abajo, term, b = 0.02) => {
  const S = (z, k, y) => [[x - w * k, arriba, z], [x - w * k, y + b, z], [x - w * k + b, y, z], [x + w * k - b, y, z], [x + w * k, y + b, z], [x + w * k, arriba, z]];
  m.cano([S(z0, 0.9, abajo + b), S(z0 + b, 1, abajo), S(z1 - b, 1, abajo), S(z1, 0.9, abajo + b)], term, { pliegue: 0.4 });
};

const alFondo = (e, q) => { const l = Math.hypot(...e.dir); return [e.x - (e.dir[0] / l) * q, e.y - (e.dir[1] / l) * q, e.z - (e.dir[2] / l) * q]; };
/** La punta del escape de fábrica en los que no la traen: siempre a la vista (vestidor.js), lo de abajo no. false si no hace falta. */
export function cola(m, nombre) {
  const e = ESCAPES[nombre], seg = 16, o = { seg, pliegue: 0.7 };
  if (!e || e.trae) return false;
  tubo(m, [[...alFondo(e, 0.22), e.r], [...alFondo(e, 0.02), e.r]], HIERRO, { n: seg, tapas: false });
  m.torno([e.x, e.y, e.z], e.dir, [[e.r, -0.03], [e.r + 0.0015, -0.003], [e.r, 0], [e.r - 0.003, -0.001]], TERM.acero, { ...o, ve: 1 });
  m.torno([e.x, e.y, e.z], e.dir, [[e.r - 0.003, -0.001], [e.r - 0.004, -0.09]], { c: [0.03, 0.028, 0.026], r: 0.8, m: 0.2 }, { ...o, ve: -1 });
  m.torno(alFondo(e, 0.09), e.dir, [[0, 0], [e.r - 0.003, 0]], TERM.hondo, { seg, ve: 1 });
  return true;
}

/** M: el Molde del auto; nombre: el de models.js; conEscape: con la línea de fábrica hasta su punta. Devuelve la Malla. */
export function bajos(M, nombre, { uv, conEscape = true } = {}) {
  const m = new Malla(uv),
    f = FICHA[nombre] || {},
    e = ESCAPES[nombre],
    { eje0: a, eje1: b } = M,
    piso = (x, z) => { const y = M.panza(x, z); return Number.isNaN(y) ? 0.25 : y; },
    // Lo que puede colgar: con la suspensión al mínimo queda a 6 cm del piso por lo menos.
    cuelga = (x, z, d) => Math.max(0.135, piso(x, z) - d),
    r = a.r,
    z0 = a.z + r + 0.06,
    z1 = b.z - b.r - 0.06;
  // Largueros y travesaños.
  for (const s of [-1, 1]) {
    const x = s * (f.cuadro ? 0.36 : 0.44), w = f.cuadro ? 0.045 : 0.035, Z = [z0, z0 + (z1 - z0) / 3, z0 + (2 * (z1 - z0)) / 3, z1];
    m.cano(Z.map((z) => { const y = piso(x, z), h = f.cuadro ? 0.06 : 0.022; return [[x - w, y + 0.03, z], [x - w, y - h + 0.006, z], [x - w + 0.008, y - h, z], [x + w - 0.008, y - h, z], [x + w, y - h + 0.006, z], [x + w, y + 0.03, z]]; }), CHASIS, { pliegue: 0.4 });
  }
  for (const t of [0.04, 0.36, 0.68, 0.97]) {
    const z = z0 + (z1 - z0) * t, y = piso(0, z);
    m.cano([-0.6, 0.6].map((x) => [[x, y + 0.02, z - 0.045], [x, y - 0.008, z - 0.035], [x, y - 0.012, z], [x, y - 0.008, z + 0.035], [x, y + 0.02, z + 0.045]]), CHASIS, { pliegue: 0.5 });
  }
  // Costillas de la chapa del piso, a lo largo.
  for (const s of [-1, 1]) for (const x of [0.21, 0.29, 0.53]) {
    const S = (z, k) => { const y = piso(s * x, z); return [-0.014, -0.007, 0.007, 0.014].map((d, i) => [s * x + d, y + 0.006 - (i % 3 ? 0.012 * k : 0), z]); };
    m.cano([S(z0 + 0.12, 0.2), S(z0 + 0.16, 1), S(z1 - 0.12, 1), S(z1 - 0.08, 0.2)], CHASIS, { pliegue: 0.6 });
  }
  // Túnel del medio.
  m.cano([z0 - 0.02, z1 + 0.04].map((z) => { const y = piso(0, z); return [[-0.1, y + 0.01, z], [-0.085, y - 0.014, z], [0.085, y - 0.014, z], [0.1, y + 0.01, z]]; }), PANTALLA, { pliegue: 0.4 });
  // Motor: el cárter con sus aletas y el tapón, y la caja al lado (tracción adelante) o atrás.
  const zm = f.atras ? a.z - 0.06 : a.z - 0.2, xm = f.atras ? 0 : 0.17, ym = cuelga(xm, zm, 0.05), alto = piso(xm, zm) + 0.05;
  caja(m, xm, 0.155, zm - 0.17, zm + 0.17, alto, ym, CARTER, 0.022);
  for (let i = 0; i < 6; i++) { const z = zm - 0.12 + i * 0.048; m.cano([xm - 0.12, xm + 0.12].map((x) => [[x, ym + 0.004, z - 0.006], [x, ym - 0.007, z - 0.003], [x, ym - 0.007, z + 0.003], [x, ym + 0.004, z + 0.006]]), CARTER, { pliegue: 0.3 }); }
  m.torno([xm + 0.1, ym - 0.001, zm + 0.13], [0, -1, 0], [[0.013, -0.004], [0.013, 0.006], [0.011, 0.008], [0, 0.008]], HIERRO, { seg: 6, pliegue: 0.3 });
  const zg = f.atras ? zm + 0.42 : zm + 0.04, xg = f.atras ? 0 : -0.17, yg = cuelga(xg, zg, 0.035);
  caja(m, xg, 0.125, zg - 0.16, zg + 0.18, piso(xg, zg) + 0.05, yg, CARTER, 0.035);
  // Cuna, brazos de adelante y barra de dirección. Los brazos van hasta un palmo de la rueda.
  const ya = piso(0, a.z + 0.05) + 0.012, xw = Math.abs(a.x) - 0.13;
  caja(m, 0, 0.36, a.z + 0.1, a.z + 0.2, ya + 0.04, cuelga(0, a.z + 0.15, 0.03), CHASIS, 0.014);
  for (const s of [-1, 1]) {
    const yr = entre(a.y - 0.09, 0.15, 0.45);
    tubo(m, [[s * 0.3, ya, a.z + 0.15, 0.022], [s * 0.45, (ya + yr) / 2, a.z + 0.1, 0.026], [s * xw, yr, a.z + 0.005, 0.02]], HIERRO, { achata: 0.6, n: 8 });
    tubo(m, [[s * 0.27, ya + 0.01, a.z - 0.13, 0.016], [s * 0.45, (ya + yr) / 2, a.z - 0.06, 0.02], [s * xw, yr, a.z - 0.005, 0.018]], HIERRO, { achata: 0.6, n: 8 });
    tubo(m, [[s * 0.24, a.y - 0.03, a.z + 0.16, 0.011], [s * xw, a.y - 0.03, a.z + 0.14, 0.011]], HIERRO, { n: 6 });
    // Palieres, con sus fuelles; en los de tracción trasera, no.
    if (!f.atras) {
      tubo(m, [[s * 0.2, a.y - 0.02, a.z, 0.014], [s * xw, a.y, a.z, 0.014]], HIERRO, { n: 8 });
      for (const [x, d] of [[0.31, 1], [xw - 0.03, -1]]) m.torno([s * x, a.y - 0.015, a.z], [s, 0, 0], [0, 1, 2, 3, 4].flatMap((i) => [[0.044 - 0.006 * i, (i * 0.014 - 0.02) * d], [0.034 - 0.005 * i, (i * 0.014 - 0.013) * d]]), TERM.goma, { seg: 12, pliegue: 0.3 });
    }
    // Amortiguador de atrás con su resorte.
    const x = s * (Math.abs(b.x) - 0.2), h = b.y + 0.24;
    tubo(m, [[x, b.y - 0.03, b.z + 0.07, 0.02], [x * 0.96, h, b.z + 0.05, 0.02]], TERM.negro, { n: 8 });
    if (!f.cuadro) {
      const R = 0.046, V = 5, n = V * 12, P = Array.from({ length: n + 1 }, (_, i) => { const g = (i / 12) * 2 * Math.PI, k = i / n; return [x * (1 - 0.04 * k) - s * 0.09 + Math.cos(g) * R, b.y + 0.01 + (h - b.y - 0.02) * k, b.z + Math.sin(g) * R, 0.006]; });
      tubo(m, P, TERM.negro, { n: 5 });
    } else {
      // Elásticos: cuatro hojas y sus grampas.
      for (let i = 0; i < 4; i++) { const L = 0.56 - 0.12 * i, y = b.y - 0.075 - 0.011 * i, xh = s * (Math.abs(b.x) - 0.13); m.cano([-L, -L / 2, 0, L / 2, L].map((z) => { const q = y + 0.09 * (z / 0.56) ** 2; return [[xh - 0.03, q, b.z + z], [xh + 0.03, q, b.z + z], [xh + 0.03, q + 0.009, b.z + z], [xh - 0.03, q + 0.009, b.z + z]]; }), HIERRO, { pliegue: 0.4 }); }
      for (const d of [-0.05, 0.05]) m.barra([s * (Math.abs(b.x) - 0.13), b.y - 0.125, b.z + d], [s * (Math.abs(b.x) - 0.13), b.y + 0.06, b.z + d], 0.075, 0.012, HIERRO);
    }
  }
  // Eje de atrás: rígido con diferencial, o la barra de torsión con sus brazos.
  const xb = Math.abs(b.x) - 0.11;
  if (f.atras) {
    tubo(m, [[-xb, b.y, b.z, 0.038], [-0.16, b.y, b.z, 0.042], [0.16, b.y, b.z, 0.042], [xb, b.y, b.z, 0.038]], CHASIS);
    m.torno([0, b.y, b.z], [0, 0, 1], [[0, -0.15], [0.05, -0.15], [0.07, -0.1], [0.125, -0.05], [0.14, 0], [0.13, 0.06], [0.1, 0.1], [0.04, 0.115], [0, 0.115]], CHASIS, { seg: 18, pliegue: 0.5 });
    const yc = Math.min(yg + 0.05, cuelga(0, zg, 0.02));
    tubo(m, [[0, yc, zg + 0.17, 0.032], [0, yc, zg + 0.24, 0.036], [0, yc, zg + 0.26, 0.032], [0, (yc + b.y) / 2, (zg + b.z) / 2, 0.034], [0, b.y, b.z - 0.17, 0.032], [0, b.y, b.z - 0.14, 0.04]], HIERRO);
  } else {
    const y = Math.max(b.y - 0.07, piso(0, b.z - 0.1) - 0.02);
    tubo(m, [[-xb, b.y - 0.02, b.z - 0.02, 0.03], [-0.5, y, b.z - 0.11, 0.034], [0.5, y, b.z - 0.11, 0.034], [xb, b.y - 0.02, b.z - 0.02, 0.03]], CHASIS, { achata: 0.8 });
    for (const s of [-1, 1]) tubo(m, [[s * 0.52, piso(s * 0.44, z1) + 0.01, z1 - 0.02, 0.026], [s * (xb - 0.06), y, b.z - 0.12, 0.03]], CHASIS, { achata: 0.7, n: 8 });
  }
  // El tanque, del lado contrario al escape, con sus flejes.
  const lado = e && e.x < 0 ? 1 : -1, zt = z1 - 0.2, xt = lado * 0.29, yt = cuelga(xt, zt, 0.045);
  caja(m, xt, 0.2, zt - 0.26, zt + 0.2, piso(xt, zt) + 0.03, yt, TANQUE, 0.03);
  for (const d of [-0.14, 0.08]) m.cano([d - 0.012, d + 0.012].map((q) => [[xt - 0.204, piso(xt, zt) + 0.01, zt + q], [xt - 0.203, yt + 0.026, zt + q], [xt - 0.174, yt - 0.003, zt + q], [xt + 0.174, yt - 0.003, zt + q], [xt + 0.203, yt + 0.026, zt + q], [xt + 0.204, piso(xt, zt) + 0.01, zt + q]]), HIERRO, { pliegue: 0.4 });
  // La línea de escape: del múltiple al catalizador, el silenciador del medio y el de atrás, y la cola por arriba del eje.
  if (e && conEscape) {
    const s = Math.sign(e.x), R = 0.021, y = (x, z, d = 0.012) => cuelga(x, z, d), zf = b.z + b.r + 0.12, largo = Math.min(0.17, (M.z1 - zf - 0.14) / 2);
    if (nombre !== "p504") {
      const x1 = 0.055 * s, xs = s * Math.min(Math.abs(e.x) - 0.08, 0.36), zs = Math.min(M.z1 - 0.3, zf + largo), ys = Math.max(y(xs, zs, 0.02), e.y - 0.02);
      tubo(m, [[xm * 0.6, piso(xm, zm) + 0.03, zm + 0.16, R], [x1, y(x1, zm + 0.3), zm + 0.3, R], [x1, y(x1, z0 + 0.02), z0 + 0.02, R]], OXIDO);
      tubo(m, [[x1, y(x1, z0), z0, R], [x1, y(x1, z0), z0 + 0.05, 0.05], [x1, y(x1, z0 + 0.3), z0 + 0.27, 0.05], [x1, y(x1, z0 + 0.3), z0 + 0.32, R]], PANTALLA, { achata: 0.62, n: 14 });
      const zc = (z0 + z1) / 2 + 0.12;
      tubo(m, [[x1, y(x1, z0 + 0.3), z0 + 0.3, R], [x1, y(x1, zc), zc - 0.2, R]], HIERRO);
      tubo(m, [[x1, y(x1, zc), zc - 0.21, R], [x1, y(x1, zc), zc - 0.18, 0.062], [x1, y(x1, zc), zc + 0.18, 0.062], [x1, y(x1, zc), zc + 0.21, R]], HIERRO, { achata: 0.66, n: 16 });
      // Sube para pasar por arriba del eje y baja al silenciador de atrás.
      tubo(m, [[x1, y(x1, zc), zc + 0.2, R], [x1, y(x1, z1), z1, R], [x1 + 0.04 * s, b.y + 0.05, b.z - 0.12, R], [x1 + 0.1 * s, b.y + 0.05, b.z + 0.1, R], [xs, ys + 0.01, zs - largo, R]], HIERRO);
      if (nombre !== "r12" && nombre !== "corolla") {
        tubo(m, [[xs, ys, zs - largo, R], [xs, ys, zs - largo + 0.03, 0.085], [xs, ys, zs + largo - 0.03, 0.085], [xs, ys, zs + largo, R]], HIERRO, { achata: 0.72, n: 16 });
        // La punta la pone `cola`, con las demás piezas.
        if (!e.trae) tubo(m, [[xs, ys, zs + largo - 0.01, e.r], [...alFondo(e, 0.12), e.r]], HIERRO, { tapas: false });
      }
    }
  }
  if (f.auxilio) {
    const z = b.z + b.r + 0.42, y = piso(0, z) - 0.03;
    m.torno([0, y - 0.045, z], [0, -1, 0], [[0.12, -0.05], [0.2, -0.05], [0.2, 0.03], [0.225, 0.045], [0.31, 0.055], [0.33, 0.02], [0.33, -0.05], [0.3, -0.075]], TERM.goma, { seg: 30, pliegue: 0.6 });
    m.torno([0, y - 0.045, z], [0, -1, 0], [[0, 0.0], [0.05, 0.0], [0.07, 0.012], [0.17, 0.004], [0.2, 0.03]], HIERRO, { seg: 24, pliegue: 0.4 });
  }
  return m;
}
