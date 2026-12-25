// Lo que se le agrega a la carrocería en el taller (estetica.js): labio, faldones, difusor, alerones, tomas del capó y salidas de escape. Cada pieza se
// arma con las medidas de la chapa que tiene abajo (molde.js), así la misma cuenta sirve para un Gol, la Hilux y el furgón. Ejes del auto propio.
import { Malla, TERM, entre, paso } from "./molde.js";

const X = [1, 0, 0],
  // El filete rojo de las piezas de pista.
  FILO = { c: [0.32, 0.012, 0.014], r: 0.35, m: 0 };

/** Un perfil que sigue un borde: secciones [afuera, alto] en cada punto { x, y, z, nx, nz }. */
const sigue = (m, B, seccion, term, o) => m.cano(B.map((q) => seccion(q).map(([a, y]) => [q.x + q.nx * a, q.y + y, q.z + q.nz * a])), term, o);
const cerca = (B, x) => B.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
// Sólo lo que mira para atrás del borde de la cola: los costados tienen el mismo x.
const deCola = (B) => B.filter((q) => q.nz > 0.5);

export function labio(M, m, tipo) {
  const B = M.borde(-1),
    // Afina hacia los pasarruedas.
    k = (q) => 0.3 + 0.7 * paso(0, 0.16, Math.min(q.t, 1 - q.t));
  if (tipo === 1) {
    sigue(m, B, (q) => { const e = k(q); return [[-0.07, 0.022], [0.002, 0.03 * e + 0.004], [0.011 * e, 0.026 * e], [0.027 * e, 0.004], [0.036 * e, -0.014], [0.031 * e, -0.023], [-0.07, -0.02]]; }, TERM.negro, { pliegue: 0.5 });
    return;
  }
  // La base que une la tabla con el paragolpes.
  sigue(m, B, () => [[-0.07, 0.02], [0.001, 0.022], [0.004, -0.02], [-0.07, -0.02]], TERM.mate, { pliegue: 0.5 });
  sigue(m, B, (q) => { const e = 0.45 + 0.55 * k(q); return [[-0.12, -0.014], [0.07 * e, -0.016], [0.078 * e, -0.02], [0.074 * e, -0.027], [-0.12, -0.027]]; }, TERM.negro, { pliegue: 0.4 });
  sigue(m, B, (q) => { const e = 0.45 + 0.55 * k(q); return [[0.0775 * e, -0.0175], [0.0805 * e, -0.0195], [0.0805 * e, -0.0235], [0.0765 * e, -0.0255]]; }, FILO, { pliegue: 0.4 });
  // Los tensores, del borde de la tabla al paragolpes, y las aletas de las puntas.
  const F = M.v("frente");
  for (const s of [-1, 1]) {
    const q = cerca(B, s * 0.33), y1 = q.y + 0.135;
    let z = F.en(q.x, y1);
    if (Number.isNaN(z)) z = q.z;
    m.barra([q.x + q.nx * 0.056, q.y - 0.016, q.z + q.nz * 0.056], [q.x, y1, z + 0.004], 0.008, 0.008, TERM.cromo);
    m.torno([q.x, y1, z - 0.002], [0, 0, -1], [[0.011, 0], [0.011, 0.004], [0, 0.006]], TERM.acero, { seg: 12 });
    const e = B[s < 0 ? 2 : B.length - 3], d = B[s < 0 ? 5 : B.length - 6], n = (p, a, y) => [p.x + p.nx * a, p.y + y, p.z + p.nz * a];
    m.cano([[n(e, 0.018, -0.016), n(e, 0.018, 0.05), n(e, 0.024, 0.05), n(e, 0.024, -0.016)], [n(d, 0.036, -0.016), n(d, 0.036, 0.028), n(d, 0.042, 0.028), n(d, 0.042, -0.016)]], TERM.negro);
  }
}

export function faldon(M, m, tipo) {
  const Z = M.zocalo(), lados = (f, term, o) => m.par(Z.map((q) => f(q).map(([a, y]) => [q.x + a, q.y + y, q.z])), term, o);
  if (M.eje0.r > 0.35) {
    // Una camioneta: estribos de caño, cromados o negros.
    const q = Z[Z.length >> 1], y = q.y - 0.015, x = q.x + 0.075, a = Z[0].z + 0.1, b = Z.at(-1).z - 0.1, R = 0.036, n = 14,
      aro = (cx, cy, cz, dx, dz) => Array.from({ length: n }, (_, i) => { const g = (i / n) * 2 * Math.PI; return [cx + Math.cos(g) * R * dx, cy + Math.sin(g) * R, cz + Math.cos(g) * R * dz]; }),
      filas = [aro(x - 0.13, y + 0.02, a, 0.2, -1), aro(x - 0.06, y + 0.01, a + 0.012, 0.6, -0.8), aro(x - 0.015, y + 0.002, a + 0.05, 0.92, -0.4), aro(x, y, a + 0.12, 1, 0)];
    filas.push(...filas.map((f) => f.map(([p, h, z]) => [p, h, a + b - z])).reverse());
    m.par(filas, tipo === 1 ? TERM.cromo : TERM.negro, { pliegue: 0.9 });
    for (const [p, h] of [[0.14, 0.4], [0.58, 0.84]]) {
      const S = (z) => [[x - 0.03, y + 0.034, z], [x + 0.03, y + 0.034, z], [x + 0.026, y + 0.041, z], [x - 0.026, y + 0.041, z]];
      m.par([S(a + (b - a) * p), S(a + (b - a) * h)], TERM.mate);
    }
    for (const t of [0.12, 0.5, 0.88]) for (const s of [-1, 1]) m.barra([s * x, y, a + (b - a) * t], [s * (x - 0.17), y + 0.06, a + (b - a) * t], 0.03, 0.012, TERM.mate);
    return;
  }
  // Nace detrás de la rueda de adelante y sale un poco más contra la de atrás.
  const e = (q) => 0.55 + 0.45 * paso(0, 0.1, Math.min(q.t, 1 - q.t)), c = (q) => 0.012 * paso(0.8, 1, q.t);
  lados((q) => { const k = e(q), s = c(q); return [[-0.04, 0.1], [0.001, 0.098], [0.011 * k, 0.085], [0.019 * k + s, 0.04], [0.03 * k + s, 0.008], [0.031 * k + s, -0.022], [0.022 * k + s, -0.032], [-0.06, -0.03]]; }, tipo === 1 ? TERM.chapa : TERM.negro, { pliegue: 0.5 });
  if (tipo === 1) return void lados((q) => { const k = e(q), s = c(q); return [[-0.06, -0.029], [0.034 * k + s, -0.027], [0.037 * k + s, -0.032], [0.034 * k + s, -0.038], [-0.06, -0.037]]; }, TERM.negro, { pliegue: 0.4 });
  lados((q) => { const k = e(q), s = c(q); return [[-0.06, -0.029], [0.058 * k + s, -0.03], [0.061 * k + s, -0.034], [0.058 * k + s, -0.039], [-0.06, -0.037]]; }, TERM.negro, { pliegue: 0.4 });
  lados((q) => { const k = e(q), s = c(q); return [[0.0605 * k + s, -0.031], [0.0635 * k + s, -0.033], [0.0635 * k + s, -0.036], [0.0605 * k + s, -0.038]]; }, FILO, { pliegue: 0.4 });
  // La aleta de atrás.
  const q = Z.at(-3), p = Z.at(-8), S = (z, h, a) => [[q.x + 0.05, q.y - 0.034, z], [q.x + 0.05 + a, q.y - 0.034 + h, z + 0.03], [q.x + 0.055 + a, q.y - 0.034 + h, z + 0.03], [q.x + 0.056, q.y - 0.034, z]];
  m.par([S(p.z, 0.014, 0), S((p.z + q.z) / 2, 0.055, 0.003), S(q.z, 0.1, 0.006)], TERM.negro);
}

export function difusor(M, m) {
  const B = M.borde(1), C = deCola(B), y = Math.max(...C.filter((q) => Math.abs(q.x) < 0.45).map((q) => q.y)),
    zc = Math.min(...[-0.45, 0, 0.45].map((x) => cerca(C, x).z)), k = (q) => 0.35 + 0.65 * paso(0, 0.12, Math.min(q.t, 1 - q.t)),
    // En los autos muy bajos (el Uno), menos hondo: con la suspensión al mínimo no toca.
    H = Math.min(1, (y - 0.09) / 0.115);
  // La pollera de abajo del paragolpes, de rueda a rueda, y en el medio la rampa con sus aletas.
  sigue(m, B, (q) => { const e = k(q), a = Math.abs(q.x) < 0.5 ? 0.35 : 1; return [[-0.09, 0.03], [0.001, 0.034 * e], [0.009 * e, 0.026 * e], [0.016 * e, -0.012 * a], [0.01 * e, -0.03 * a * e], [-0.09, -0.024 * a]]; }, TERM.negro, { pliegue: 0.5 });
  const w = 0.47, rampa = (x) => [[x, y + 0.012, zc - 0.006], [x, y - 0.002, zc - 0.004], [x, y - 0.092 * H, zc - 0.4], [x, y - 0.078 * H, zc - 0.4]];
  m.cano([rampa(-w), rampa(w)], TERM.mate);
  for (const x of [-0.47, -0.29, -0.115, 0.115, 0.29, 0.47]) {
    const S = (a) => [[a, y + 0.004, zc + 0.012], [a, y - 0.035 * H, zc + 0.03], [a, y - 0.078 * H, zc + 0.012], [a, y - 0.112 * H, zc - 0.2], [a, y - 0.115 * H, zc - 0.4], [a, y - 0.08 * H, zc - 0.4]];
    m.cano([S(x - 0.0045), S(x + 0.0045)], TERM.negro, { pliegue: 0.3 });
  }
  // La luz de lluvia del medio, apagada.
  m.cano([-0.045, 0.045].map((x) => [[x, y + 0.012, zc + 0.002], [x, y + 0.012, zc + 0.014], [x, y - 0.016, zc + 0.014], [x, y - 0.016, zc + 0.002]]), { c: [0.2, 0.006, 0.008], r: 0.14, m: 0 });
}

/** El alerón alto y derecho de los autos de pista de acá: una tabla parada en el filo, con placas a los costados y tirantes atrás. */
function tabla(M, m, B, baul) {
  let W = 0.74;
  const y = (x) => M.arriba(x, B.z - 0.1);
  while (W > 0.42 && !(Math.min(y(W), y(-W)) > B.y - 0.09)) W -= 0.02;
  const L = M.filo(B, W - 0.01), H = baul ? 0.17 : 0.11, cae = 0.1,
    // Pegada al filo por abajo, y derecha por arriba.
    alto = Math.max(...L.map((q) => q.y)) + H, zt = L[L.length >> 1].z + cae;
  m.cano(L.map((q) => [[q.x, q.y - 0.012, q.z - 0.035], [q.x, alto, zt - 0.007], [q.x, alto + 0.004, zt], [q.x, alto - 0.004, zt + 0.004], [q.x, q.y - 0.014, q.z - 0.018]]), TERM.chapa, { pliegue: 0.4 });
  m.cano(L.map((q) => [[q.x, alto - 0.003, zt - 0.01], [q.x, alto + 0.012, zt + 0.004], [q.x, alto + 0.009, zt + 0.012], [q.x, alto - 0.006, zt + 0.004]]), FILO, { pliegue: 0.4 });
  for (const q of [L[0], L.at(-1)]) {
    const s = Math.sign(q.x), S = (x) => [[x, q.y - 0.016, q.z - 0.13], [x, q.y - 0.02, q.z - 0.01], [x, alto - 0.02, zt + 0.035], [x, alto + 0.02, zt + 0.03], [x, alto + 0.014, zt - 0.06]];
    m.cano([S(q.x), S(q.x + s * 0.006)], TERM.negro, { pliegue: 0.3 });
  }
  for (const f of [0.22, 0.5, 0.78]) { const q = L[Math.round((L.length - 1) * f)]; m.barra([q.x, q.y - 0.022, q.z - 0.004], [q.x, alto - 0.03, zt - 0.006], 0.007, 0.012, TERM.acero); }
}

/** tipo: 1 discreto, 2 deportivo, 3 de competición, 4 cola de pato, 5 la tabla de pista. */
export function ala(M, m, tipo) {
  const D = M.bordes(), b = D.baul, enCaja = !!b?.caja,
    // La camioneta lleva los chicos en el techo de la cabina; el grande, en el portón.
    B = b && !(enCaja && tipo !== 3) ? b : D.techo,
    baul = B === b;
  if (tipo === 5) return tabla(M, m, B, baul);
  if (tipo !== 3) {
    let ancho = 0.75;
    const y = (x) => M.arriba(x, B.z - 0.1);
    while (ancho > 0.4 && !(Math.min(y(ancho), y(-ancho)) > B.y - 0.09)) ancho -= 0.02;
    const L = M.filo(B, ancho - 0.015),
      largo = baul ? [0, 0.028, 0.055, 0, 0.085][tipo] : [0, 0.07, 0.15, 0, 0.19][tipo],
      alto = baul ? [0, 0.034, 0.085, 0, 0.12][tipo] : [0, 0.004, 0.012, 0, 0.05][tipo],
      atras = tipo === 4 ? 0.2 : 0.13;
    const filas = L.map((q) => {
      const s = Math.abs(2 * q.t - 1), k = Math.sqrt(Math.max(0.06, 1 - s ** 7)),
        // Apoya en la chapa de adelante y sigue su caída.
        h = (d) => { const v = M.arriba(q.x, q.z - d, 0.01); return Number.isNaN(v) ? q.y : entre(v, q.y - 0.02, q.y + 0.06); },
        h1 = h(atras), h2 = h(atras / 2), cae = baul ? 0 : entre((q.y - h1) / atras, -0.35, 0.05) * 0.55,
        // El arco del borde: en el medio sale un poco más.
        l = largo * (0.78 + 0.22 * (1 - s * s)) * k, y1 = q.y + cae * largo + alto * k;
      return [[-atras, h1 + 0.0015], [-atras / 2, h2 + 0.004 + (baul ? alto * 0.16 * k : 0.003)], [-0.015, q.y + 0.006 + (baul ? alto * 0.55 * k : alto * 0.5)], [l * 0.6, q.y + (y1 - q.y) * 0.9 + 0.003], [l, y1], [l + 0.002, y1 - 0.008], [l * 0.75, y1 - 0.02 - (baul ? alto * 0.3 : 0)], [baul ? -0.004 : -0.002, q.y - (baul ? 0.016 : 0.03)], [-0.03, q.y - 0.02], [-atras, h1 - 0.012]].map(([z, v]) => [q.x, v, q.z + z]);
    });
    m.cano(filas, TERM.chapa, { pliegue: 0.5 });
    // El labio negro del filo.
    if (!baul && tipo === 2) m.cano(filas.map((f) => { const [x, v, z] = f[4]; return [[x, v + 0.001, z - 0.03], [x, v + 0.012, z + 0.006], [x, v + 0.009, z + 0.012], [x, v - 0.008, z + 0.004], [x, v - 0.008, z - 0.03]]; }), TERM.negro, { pliegue: 0.5 });
    return;
  }
  // El ala grande: perfil con curva, un segundo plano chico atrás, placas en las puntas y soportes.
  // Sobre el techo (208, Uno, furgón) va del ancho del techo: con el de los guardabarros sobraba 20 cm por lado.
  const techo = () => {
    let x = 0.75;
    while (x > 0.42 && !(Math.min(M.arriba(x, B.z - 0.12), M.arriba(-x, B.z - 0.12)) > B.y - 0.1)) x -= 0.02;
    return x + 0.03;
  };
  const W = Math.min(0.78, M.zocalo()[4].x - 0.03, baul ? 9 : techo()),
    G = baul ? 1 : 0.72,
    alto = baul ? (enCaja ? 0.3 : 0.27) : 0.13,
    zc = baul ? B.z - (enCaja ? 0.1 : 0.06) : B.z - 0.02,
    yc = B.y + alto,
    C = 0.24;
  const perfil = (c, e, curva, ang) => {
    const l = [], N = 9, q = Math.sin(ang), k = Math.cos(ang);
    for (let i = 0; i < 2 * N; i++) {
      const arriba = i <= N, u = (arriba ? i : 2 * N - i) / N,
        g = 5.2 * e * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4),
        y = -curva * 4 * u * (1 - u) + ((arriba ? 1 : -1) * g) / 2, z = (u - 0.35) * c;
      l.push([z * k - y * q, y * k + z * q]);
    }
    return l;
  };
  const tramo = (P, z, y) => [-W, W].map((x) => P.map(([a, h]) => [x, y + h, z + a]));
  m.cano(tramo(perfil(C, 0.024, 0.016, 0.13), zc, yc), TERM.negro, { pliegue: 0.6 });
  m.cano(tramo(perfil(0.075, 0.008, 0.006, 0.42), zc + C * 0.68, yc + 0.05), TERM.negro, { pliegue: 0.6 });
  for (const s of [-1, 1]) {
    const placa = (x) => [[-0.075, -0.075], [0.02, -0.115], [0.085, -0.04], [0.09, 0.215], [-0.03, 0.215], [-0.08, 0.12]].map(([h, z]) => [x, yc + h * G, zc + z]);
    m.cano([placa(s * W), placa(s * (W + 0.006))], TERM.chapa, { pliegue: 0.3 });
    // Los soportes, de la chapa al ala.
    const x = s * (baul ? 0.36 : Math.min(0.33, W * 0.6)), pie = (z) => { const v = enCaja ? B.y - 0.03 : M.arriba(x, z, 0.01); return Number.isNaN(v) || v < B.y - 0.1 ? B.y - 0.03 : v; },
      za = zc - (baul ? 0.1 : 0.17), zb = zc + (baul ? 0.045 : -0.02),
      S = (a) => [[a, pie(za) - 0.006, za], [a, pie(zb) - 0.006, zb], [a, yc - 0.012, zc + 0.075], [a, yc - 0.012, zc - 0.03]];
    m.cano([S(x - 0.005), S(x + 0.005)], TERM.negro, { pliegue: 0.3 });
    m.cano([za - 0.012, zb + 0.012].map((z) => [[x - 0.024, pie(z) - 0.004, z], [x - 0.02, pie(z) + 0.005, z], [x + 0.02, pie(z) + 0.005, z], [x + 0.024, pie(z) - 0.004, z]]), TERM.negro);
  }
}

/** cuello: la base del parabrisas (z). */
export function toma(M, m, tipo, cuello) {
  const a0 = M.z0 + 0.34, b0 = cuello - 0.1, medio = a0 + (b0 - a0) * 0.56, y = (x, z) => { const v = M.arriba(x, z, 0.015); return Number.isNaN(v) ? M.arriba(0, z, 0.03) : v; };
  if (tipo === 4) {
    // Cuatro trompetas que asoman por un corte del capó, sobre una chapa negra, con su malla.
    const z = (i) => medio - 0.02 + (i - 0.5) * 0.15, w = 0.17, l = 0.17,
      F = (k, sube) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6), x = w * k * c * q, zz = medio - 0.02 + l * k * s * q; return [x, y(x, zz) + sube, zz]; });
    m.cano([F(1.05, -0.006), F(1.04, 0.006), F(0.97, 0.009), F(0.93, 0.003)], TERM.negro, { pliegue: 0.4 });
    for (const x of [-0.075, 0.075]) for (const i of [0, 1]) {
      const p = [x, y(x, z(i)) - 0.004, z(i)];
      m.torno(p, [0, 1, 0], [[0.031, 0], [0.032, 0.035], [0.037, 0.055], [0.05, 0.066], [0.053, 0.0655], [0.052, 0.063]], TERM.cromo, { seg: 26, pliegue: 1 });
      m.torno(p, [0, 1, 0], [[0.052, 0.0655], [0.044, 0.063], [0.035, 0.05], [0.029, 0.03], [0.028, 0.012]], TERM.acero, { seg: 26, pliegue: 1, ve: -1 });
      m.torno(p, [0, 1, 0], [[0, 0.02], [0.03, 0.02]], TERM.hondo, { seg: 18 });
    }
    return;
  }
  if (tipo === 1 || tipo === 3) {
    const grande = tipo === 3, l = Math.min(grande ? 0.62 : 0.46, (b0 - a0) * (grande ? 0.9 : 0.72)), za = medio - l / 2, zb = medio + l / 2, w = Math.min(grande ? 0.27 : 0.2, l * 0.5), h = grande ? 0.1 : 0.062, n = 12,
      fila = (z, k, e = 0, sube = 0) => { const ww = w * (0.82 + 0.18 * k) - e; return Array.from({ length: n + 1 }, (_, i) => { const u = (2 * i) / n - 1, x = u * ww; return [x, y(x, z) - 0.006 + sube + Math.max(0, (h * k - e) * (1 - Math.abs(u) ** 5)), z]; }); },
      cierra = (f, z) => [...f, [f.at(-1)[0], y(f.at(-1)[0], z) - 0.03, z], [f[0][0], y(f[0][0], z) - 0.03, z]],
      en = (f, z) => f.map(([x, v]) => [x, v, z]),
      filas = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, z = za + (zb - za) * t; filas.push(cierra(fila(z, i ? 1 - paso(0.12, 1.02, t) : 0.97), z)); }
    m.cano(filas, TERM.chapa, { pliegue: 0.5 });
    // La boca: el marco, y el hueco negro con su rejilla.
    const b1 = cierra(fila(za, 0.97), za), b2 = cierra(fila(za, 0.97, 0.011, 0.008), za).map(([x, v, z], i) => [x, i > n ? v + 0.032 : v, z]);
    m.cano([en(b1, za - 0.006), en(b1, za + 0.004)], TERM.chapa, { pliegue: 0.4 });
    m.cano([en(b2, za - 0.0085), en(b2, za - 0.004)], TERM.hondo);
    for (const u of [-0.66, -0.33, 0, 0.33, 0.66]) { const x = u * w, v = y(x, za), t = v + h * 0.86 * (1 - Math.abs(u) ** 5); m.cano([-0.0025, 0.0025].map((d) => [[x + d, v + 0.004, za - 0.013], [x + d, t, za - 0.013], [x + d, t, za - 0.008], [x + d, v + 0.004, za - 0.008]]), TERM.mate); }
    return;
  }
  // Dos juegos de persianas a los costados del capó, levantadas hacia atrás.
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const z = medio - 0.11 + i * 0.056, w0 = 0.105 - 0.006 * i, xc = s * (0.265 - 0.006 * i),
        P = (d, u) => { const x = xc + d * w0; return [x, y(x, z + u), z + u]; },
        fila = (d) => { const a = P(d, -0.024), b = P(d, 0.02), k = 1 - Math.abs(d) ** 8; return [[a[0], a[1] - 0.004, a[2]], [a[0], a[1] + 0.0015, a[2]], [b[0], b[1] + 0.003 + 0.013 * k, b[2]], [b[0], b[1] + 0.0005 + 0.0115 * k, b[2] + 0.001], [b[0], b[1] - 0.004, b[2] - 0.006]]; };
      m.cano([-1, -0.94, -0.6, 0, 0.6, 0.94, 1].map(fila), TERM.chapa, { pliegue: 0.5 });
      m.cano([-0.95, 0, 0.95].map((d) => { const a = P(d, 0.006), b = P(d, 0.03); return [[a[0], a[1] - 0.004, a[2]], [a[0], a[1] + 0.0035, a[2]], [b[0], b[1] + 0.0014, b[2]], [b[0], b[1] - 0.004, b[2]]]; }), TERM.hondo);
    }
}

/** Devuelve por dónde sale la llama: [{ x, y, z, lado }]; lado: 1 si tira para el costado. */
export function escape(M, m, tipo, conFaldon = false) {
  const bocas = [],
    boca = (c, d, R, largo, R2 = R) => {
      const o = { seg: 28, pliegue: 0.7 };
      m.torno(c, d, [[R * 0.86, -largo], [R * 0.9, -largo * 0.6], [R2, -0.012], [R2 + 0.001, -0.003], [R2 - 0.001, 0], [R2 - 0.0045, -0.001]], TERM.cromo, { ...o, ve: 1 });
      m.torno(c, d, [[R2 - 0.0045, -0.001], [R * 0.84, -0.03], [R * 0.8, -0.1]], { c: [0.05, 0.047, 0.044], r: 0.6, m: 0.5 }, { ...o, ve: -1 });
      m.torno(c.map((v, i) => v - d[i] * 0.1), d, [[0, 0], [R * 0.82, 0]], TERM.hondo, { seg: 16, ve: 1 });
    };
  if (tipo === 3) {
    // Lateral, delante de la rueda de atrás y por debajo del zócalo, del lado derecho.
    const Z = M.zocalo(), q = Z[Math.round(Z.length * 0.8)], a = Z[Math.round(Z.length * 0.28)], R = 0.034, fuera = conFaldon && M.eje0.r < 0.35 ? 1 : 0, x = q.x - 0.028 + 0.012 * fuera, y = q.y - 0.016 - 0.045 * fuera, n = 14,
      aro = (cx, cz, g) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, u = Math.cos(t) * R; return [cx + u * Math.cos(g), y + Math.sin(t) * R, cz - u * Math.sin(g)]; });
    m.cano([aro(x - 0.05, a.z - 0.1, 0.5), aro(x - 0.008, a.z, 0.2), aro(x, a.z + 0.08, 0), aro(x, q.z - 0.09, 0), aro(x + 0.012 + 0.02 * fuera, q.z - 0.045, 0.45)], TERM.acero, { pliegue: 0.9, tapas: false });
    boca([x + 0.055 + 0.025 * fuera, y - 0.004, q.z + 0.012], [Math.sin(0.75), -0.06, Math.cos(0.75)], 0.036, 0.075, 0.04);
    // La chapita contra el calor, con sus ranuras.
    const arco = (z, l, r) => l.map((t) => [x + Math.cos(t) * (R + r), y + Math.sin(t) * (R + r), z]), T = [-0.9, -0.3, 0.3, 0.9],
      S = (z) => [...arco(z, T, 0.009), ...arco(z, T.slice().reverse(), 0.006)];
    m.cano([S(a.z + 0.12), S(q.z - 0.14)], TERM.negro, { pliegue: 0.6 });
    for (let z = a.z + 0.15; z < q.z - 0.17; z += 0.036) m.cano([0, 0.014].map((d) => [...arco(z + d, [-0.45, 0, 0.45], 0.0102), ...arco(z + d, [0.45, -0.45], 0.007)]), TERM.hondo);
    bocas.push({ x: x + 0.07, y, z: q.z + 0.03, lado: 1 });
    return bocas;
  }
  const B = deCola(M.borde(1)), F = M.v("cola"), y0 = M.piso(1);
  const alMedio = tipo === 5, dobles = tipo === 2 || alMedio;
  for (const s of tipo === 2 ? [-1, 1] : [1]) {
    // Al costado de la patente y de la rampa del difusor, o las dos juntas en el medio.
    const x = alMedio ? 0 : s * (M.eje0.r > 0.35 ? 0.5 : 0.56), q = cerca(B, x);
    let z = q.z;
    for (let y = y0 - 0.02; y < y0 + 0.16; y += 0.01) { const v = F.en(x, y); if (v > z) z = v; }
    // Tan ancho como deje el piso con el auto bajado del todo.
    const R = Math.min(tipo === 4 ? 0.058 : dobles ? 0.036 : 0.044, (Math.min(q.y, y0 + 0.02) - 0.095) / 1.8), y = Math.min(q.y, y0 + 0.02) - R * 0.72, d = [0, 0.02, 1];
    for (const o of alMedio ? [-0.052, 0.052] : dobles ? [-0.043, 0.043] : [0]) {
      boca([x + o, y, z + 0.014], d, R, 0.17, R * 1.06);
      m.torno([x + o, y - 0.004, z - 0.12], d, [[R * 0.7, -Math.min(0.4, z - 0.17 - M.eje1.z - M.eje1.r)], [R * 0.72, 0]], TERM.acero, { seg: 14, ve: 1 });
      bocas.push({ x: x + o, y, z: z + 0.04, lado: 0, r: R });
    }
    // El silenciador.
    m.torno([alMedio ? 0 : s * Math.min(Math.abs(x) - 0.15, M.eje1.x - 0.31), y + 0.045, z - 0.32], X, [[0, -0.19], [0.07, -0.18], [0.078, -0.16], [0.078, 0.16], [0.07, 0.18], [0, 0.19]], TERM.acero, { seg: 18, ve: 1 });
  }
  return bocas;
}

/** Los faros auxiliares, parados en el paragolpes: 1 dos redondos, 2 cuatro, 3 una barra larga. */
export function auxiliares(M, m, tipo) {
  const F = M.v("frente");
  // Hasta dónde sube el paragolpes: lo que más sale de la trompa, en el medio.
  let yb = M.piso(-1) + 0.1;
  for (let y = 0.3; y < 0.85; y += 0.01) { const z = Math.min(...[-0.3, 0, 0.3].map((x) => F.en(x, y)).filter((q) => !Number.isNaN(q))); if (z < M.z0 + 0.06) yb = y; }
  const R = tipo === 1 ? 0.082 : 0.074, alto = tipo === 3 ? 0.034 : R,
    capo = M.arriba(0, M.z0 + 0.32) || 0.8;
  yb = Math.min(yb, capo - 2 * alto - 0.06);
  const y = yb + alto + 0.016, atras = (x) => { const l = []; for (let a = -alto; a <= alto; a += alto / 2) for (const b of [-0.05, 0, 0.05]) { const z = F.en(x + b, y + a); if (!Number.isNaN(z)) l.push(z); } return Math.min(...l); },
    xs = tipo === 1 ? [-0.31, 0.31] : tipo === 2 ? [-0.4, -0.2, 0.2, 0.4] : [-0.4, 0, 0.4],
    z = Math.max(M.z0 - 0.02, Math.min(...xs.map(atras)) - 0.012),
    ancho = tipo === 3 ? 0.5 : Math.max(...xs) + 0.05;
  // El caño que los lleva, y sus patas a la chapa.
  m.barra([-ancho, yb + 0.004, z - 0.012], [ancho, yb + 0.004, z - 0.012], 0.022, 0.016, TERM.negro);
  for (const x of [-ancho * 0.72, ancho * 0.72]) { const q = F.en(x, yb - 0.02); m.barra([x, yb, z - 0.012], [x, yb - 0.02, Number.isNaN(q) ? z + 0.05 : Math.max(z, q) + 0.02], 0.026, 0.008, TERM.negro); }
  if (tipo === 3) {
    const S = (x, k) => [[x, y - alto * k, z + 0.004], [x, y - alto * k, z - 0.05], [x, y + alto * k, z - 0.05], [x, y + alto * k, z + 0.004]];
    m.cano([S(-0.5, 0.9), S(-0.49, 1), S(0.49, 1), S(0.5, 0.9)], TERM.negro, { pliegue: 0.3 });
    for (let i = 0; i < 12; i++) { const x = -0.44 + i * 0.08; m.torno([x, y, z - 0.0505], [0, 0, -1], [[0.029, 0], [0.026, 0.0035], [0, 0.005]], TERM.auxiliar, { seg: 14, pliegue: 0.8 }); }
    return;
  }
  for (const x of xs) {
    m.torno([x, y, z], [0, 0, -1], [[0, -0.004], [R * 0.45, 0], [R * 0.86, 0.022], [R, 0.05], [R, 0.066], [R * 0.93, 0.069]], TERM.negro, { seg: 28, pliegue: 0.6 });
    m.torno([x, y, z], [0, 0, -1], [[R * 0.99, 0.0655], [R * 0.985, 0.071], [R * 0.9, 0.0715]], TERM.cromo, { seg: 28, pliegue: 0.6 });
    m.torno([x, y, z], [0, 0, -1], [[R * 0.91, 0.069], [R * 0.6, 0.0755], [0, 0.0785]], TERM.auxiliar, { seg: 28, pliegue: 1.2 });
  }
}
/** Los barreros: una goma detrás de cada rueda. */
export function barrero(M, m, tipo) {
  const term = [null, { ...TERM.negro, r: 0.7 }, { c: [0.42, 0.012, 0.014], r: 0.55, m: 0 }, { c: [0.68, 0.68, 0.66], r: 0.55, m: 0 }][tipo];
  for (const w of [M.eje0, M.eje1]) {
    const z = w.z + w.r + 0.045;
    // Adentro del guardabarros: el ancho, de la chapa que tiene al lado.
    let lado = 0;
    for (let y = w.y; y < w.y + 0.12; y += 0.02) lado = Math.max(lado, M.lado(z + 0.03, y) || 0);
    const x1 = Math.min(lado || w.x + 0.08, w.x + 0.16) - 0.012, x0 = w.x - 0.09,
      // Hasta la panza, que en la camioneta está bien arriba.
      panza = [0.02, 0.05, 0.08].map((d) => M.panza((x0 + x1) / 2, z + d)).filter((q) => q > 0),
      y1 = Math.min(w.y + 0.9 * w.r, (panza.length ? Math.min(...panza) : 0.3) + 0.05), y0 = Math.max(0.1, 0.36 * w.r),
      S = (y, k) => [[x0, y, z + k], [x1, y, z + k], [x1 - 0.002, y, z + k + 0.007], [x0, y, z + k + 0.007]];
    m.par([S(y1, 0), S(y0 + 0.4 * (y1 - y0), 0.008), S(y0 + 0.01, 0.024), S(y0, 0.026)], term, { pliegue: 0.5 });
    // La planchuela de abajo, que lo tiene derecho.
    m.par([S(y0 + 0.03, 0.0195), S(y0 + 0.018, 0.0215)].map((f, i) => f.map(([x, y, q], k) => [x + (k === 0 || k === 3 ? 0.008 : -0.008), y, q + (k > 1 ? 0.003 : -0.003)])), TERM.acero);
  }
}
/** El portaequipaje: 1 dos barras, 2 la parrilla, 3 cargada para las vacaciones. */
export function portaequipaje(M, m, tipo) {
  const D = M.bordes().techo, y = (x, z) => { const v = M.arriba(x, z); return Number.isNaN(v) ? D.y : v; };
  // El techo: de donde ya no sube el parabrisas a un palmo del borde de atrás.
  // Se busca desde lo más alto, para los dos lados: en los que caen hacia el portón, desde atrás no se llegaba y quedaba parado en la luneta.
  let cima = 0;
  for (let z = -0.2; z < 0.7; z += 0.02) if (y(0, z) > y(0, cima)) cima = z;
  let z0 = cima, z1 = cima;
  while (z0 > -1.5 && y(0, z0 - 0.02) > D.alto - 0.045) z0 -= 0.02;
  while (z1 < Math.min(D.z - 0.22, z0 + 1.3) && y(0, z1 + 0.02) > D.alto - 0.07) z1 += 0.02;
  z0 += 0.08;
  let W = 0.72;
  while (W > 0.42 && !(Math.min(y(W, z0), y(-W, z0), y(W, z1), y(-W, z1)) > D.alto - 0.085)) W -= 0.02;
  const zs = tipo === 1 ? [z0 + 0.1, Math.max(z0 + 0.5, z1 - 0.12)] : [z0 + 0.05, (z0 + z1) / 2, z1 - 0.05], piso = D.alto + 0.036, C = tipo === 1 ? TERM.negro : TERM.acero;
  for (const z of zs) {
    m.barra([-W + 0.01, piso, z], [W - 0.01, piso, z], 0.026, 0.018, C);
    // Las patas, abrazadas a la canaleta.
    for (const s of [-1, 1]) m.cano([[z - 0.03, 1], [z + 0.03, 1]].map(([q]) => [[s * (W - 0.035), piso + 0.01, q], [s * (W + 0.008), piso + 0.004, q], [s * (W + 0.02), y(s * W, z) - 0.004, q], [s * (W - 0.02), y(s * (W - 0.02), z) - 0.004, q]]), TERM.negro, { pliegue: 0.4 });
  }
  if (tipo === 1) return;
  const tubo = (P, r, term) => m.cano(P.map(([x, h, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, u = [(b[2] - a[2]) / l, -(b[0] - a[0]) / l]; return Array.from({ length: 8 }, (_, k) => { const g = (k / 8) * 2 * Math.PI; return [x + Math.cos(g) * r * u[0], h + Math.sin(g) * r, z + Math.cos(g) * r * u[1]]; }); }), term, { pliegue: 1 }),
    w = W - 0.03, e = 0.07,
    aro = (h) => { const P = []; for (const [cx, cz, a0] of [[w - e, z1 - e, 0], [-w + e, z1 - e, 1], [-w + e, z0 + e, 2], [w - e, z0 + e, 3]]) for (let k = 0; k <= 4; k++) { const g = ((a0 + k / 4) * Math.PI) / 2; P.push([cx + Math.cos(g) * e, h, cz + Math.sin(g) * e]); } P.push(P[0]); return P; };
  tubo(aro(piso + 0.016), 0.009, C);
  tubo(aro(piso + 0.1), 0.01, C);
  for (let x = -w + 0.1; x < w - 0.05; x += (2 * w - 0.2) / 6) tubo([[x, piso + 0.014, z0 + 0.005], [x, piso + 0.014, z1 - 0.005]], 0.006, C);
  for (let t = 0; t < 12; t++) { const s = t % 2 ? 1 : -1, z = z0 + e + ((z1 - z0 - 2 * e) * (t >> 1)) / 5; m.barra([s * w, piso + 0.016, z], [s * w, piso + 0.1, z], 0.009, 0.009, C); }
  if (tipo < 3) return;
  // Las valijas, la heladerita y la sombrilla, atadas.
  const bulto = (x, z, a, l, h, c, giro = 0, brillo = 0.6) => {
    const S = (k, q) => [[-a, -l], [a, -l], [a, l], [-a, l]].flatMap(([u, v]) => { const r = 0.025, su = Math.sign(u), sv = Math.sign(v), d = su * sv > 0; return (d ? [[u, v - sv * r], [u - su * r, v]] : [[u - su * r, v], [u, v - sv * r]]).map(([p, n]) => { const c1 = Math.cos(giro), s1 = Math.sin(giro); return [x + (p * c1 - n * s1) * k, q, z + (p * s1 + n * c1) * k]; }); }),
      b = piso + 0.022;
    m.cano([S(0.97, b), S(1, b + 0.015), S(1, b + h - 0.015), S(0.96, b + h)], { c, r: brillo, m: 0 }, { pliegue: 0.6 });
    return b + h;
  };
  const zm = (z0 + z1) / 2, L = (z1 - z0) / 2 - 0.06, a = w / 2 - 0.04;
  bulto(-w / 2 + 0.01, zm - L * 0.42, a, L * 0.5, 0.13, [0.16, 0.055, 0.02], 0.03);
  bulto(w / 2 - 0.02, zm - L * 0.36, a * 0.92, L * 0.52, 0.12, [0.02, 0.045, 0.11], -0.04);
  bulto(-w / 2, zm + L * 0.52, a * 0.8, L * 0.34, 0.14, [0.55, 0.56, 0.55], 0, 0.4);
  bulto(w / 2 - 0.02, zm + L * 0.55, a * 0.9, L * 0.32, 0.1, [0.12, 0.13, 0.05], 0.08);
  const ys = piso + 0.155;
  m.torno([0.02, ys - 0.02, z0 + 0.09], [0.02, 0, 1], [[0, 0], [0.022, 0.01], [0.034, 0.06], [0.036, (z1 - z0) * 0.72], [0.012, (z1 - z0) * 0.76], [0.011, (z1 - z0) * 0.82], [0, (z1 - z0) * 0.82]], { c: [0.5, 0.06, 0.03], r: 0.7, m: 0 }, { seg: 12, pliegue: 0.7 });
  // Los pulpos elásticos.
  for (const z of [zm - L * 0.42, zm + L * 0.5]) tubo([[-w, piso + 0.05, z], [-w * 0.8, ys + 0.002, z + 0.004], [-0.05, ys + 0.022, z], [0.08, ys + 0.022, z], [w * 0.8, ys - 0.01, z - 0.004], [w, piso + 0.05, z]].map(([x, h, q]) => [x, h, q]), 0.0045, { c: [0.55, 0.4, 0.01], r: 0.6, m: 0 });
}
/** La bocha para el tráiler, con su enchufe. */
export function enganche(M, m) {
  const y = Math.max(M.piso(1) + 0.03, 0.27), q = cerca(deCola(M.borde(1)), 0), z = q.z;
  const P = [[z - 0.16, y - 0.02], [z + 0.02, y - 0.02], [z + 0.055, y - 0.01], [z + 0.065, y + 0.02]], S = ([a, b], i) => Array.from({ length: 10 }, (_, k) => { const g = (k / 10) * 2 * Math.PI, u = i > 1 ? [0.7, -0.7] : [1, 0]; return i === 3 ? [Math.cos(g) * 0.015, b, a + Math.sin(g) * 0.015] : [Math.cos(g) * 0.018, b + Math.sin(g) * 0.018 * u[0], a + Math.sin(g) * 0.018 * u[1]]; });
  m.cano(P.map(S), TERM.negro, { pliegue: 1 });
  m.torno([0, y + 0.012, z + 0.065], [0, 1, 0], [[0.024, 0], [0.024, 0.006], [0.014, 0.01], [0.014, 0.016], ...Array.from({ length: 9 }, (_, i) => { const g = -1.05 + (i / 8) * 2.62; return [0.025 * Math.cos(g), 0.038 + 0.025 * Math.sin(g)]; })], TERM.cromo, { seg: 20, pliegue: 0.8 });
  // La planchuela con el enchufe del tráiler.
  m.barra([0, y - 0.028, z - 0.03], [0.1, y - 0.028, z - 0.03], 0.05, 0.005, TERM.negro);
  m.torno([0.085, y - 0.01, z - 0.02], [0, 0, 1], [[0, -0.02], [0.02, -0.02], [0.02, 0.02], [0.024, 0.021], [0.024, 0.027], [0, 0.028]], TERM.mate, { seg: 14 });
}

/** El marco y la chapa de una patente propia, encima de la del modelo. ancho: 0,4 (Mercosur) o 0,294 m. */
export function placas(M, m, ancho) {
  for (const p of M.patentes) {
    const W = Math.max(p.w, ancho) / 2 + 0.008, H = Math.max(p.h, 0.13) / 2 + 0.008, z = p.z + p.s * 0.004, S = (w, h, dz) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [p.x + a, p.y + b, z + p.s * dz]);
    m.cano([S(W, H, -0.012), S(W, H, 0), S(W - 0.003, H - 0.003, 0.002)], TERM.mate, { pliegue: 0.3 });
    m.cano([S(ancho / 2, 0.065, 0.001), S(ancho / 2, 0.065, 0.0035)], { c: [0.8, 0.8, 0.8], r: Math.fround(0.46), m: 0 }, { pliegue: 0.3 });
  }
}

/** Todo lo elegido. Devuelve { malla, bocas, de }. cual: el alerón, 0 a 3 (alaDe). */
export function arma(M, e, { uv, cuello, cual = 0, conCapo = true, tambien = null }) {
  const malla = new Malla(uv),
    de = {},
    // Qué vértices se van con el paragolpes o el capó cuando se sueltan (chapa.js).
    pieza = (nombre, f) => {
      const n = () => malla.partes.reduce((s, q) => s + q.p.length / 3, 0), a = n();
      f();
      (de[nombre] ||= []).push([a, n()]);
    };
  let bocas = null;
  if (e.labio) pieza("paragolpesD", () => labio(M, malla, e.labio));
  if (e.faldon) faldon(M, malla, e.faldon);
  if (e.difusor) pieza("paragolpesT", () => difusor(M, malla));
  if (cual) ala(M, malla, cual);
  if (e.toma && conCapo) pieza("capo", () => toma(M, malla, e.toma, cuello));
  if (e.cano) bocas = escape(M, malla, e.cano, !!e.faldon);
  if (tambien) pieza("paragolpesT", () => tambien(malla));
  if (e.auxiliares) pieza("paragolpesD", () => auxiliares(M, malla, e.auxiliares));
  if (e.barrero) barrero(M, malla, e.barrero);
  if (e.portaequipaje) portaequipaje(M, malla, e.portaequipaje);
  if (e.enganche) enganche(M, malla);
  if (e.patente) placas(M, malla, e.patente.length === 9 ? 0.4 : 0.294);
  return { malla, bocas, de };
}
