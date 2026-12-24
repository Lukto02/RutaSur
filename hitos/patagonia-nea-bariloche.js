// Bariloche: Centro Cívico, Catedral y Hotel Llao Llao. Plantas de OSM; piedra, madera y tejas sin texturas.
import { arcada, azar, cuerpo, marco, ojiva, piedra, quad, roca, tri, tubo, ventana } from "./patagonia-nea-piezas.js";

const TOBA = [0x8f897b, 0x7d776a, 0x9d9686, 0x716c61, 0x8a806c, 0xa39a88],
  PIZARRA = 0x3d4650,
  CIPRES = 0xb3793f,
  TEJUELA = 0x8a5a35;
const chimenea = (l, x, z, y0, y1, a, c = TOBA[1]) => l.caja(x, y0, z, a, y1 - y0, a * 0.8, c, { foco: 0.3 }).caja(x, y1, z, a * 1.2, 0.25, a, TOBA[3]);

/** El general Roca a caballo, con el poncho y la cabeza del caballo gacha. */
function jinete(l, x, y, z, lados) {
  const B = 0x4f5249,
    t = (p, o) => tubo(l, p.map(([a, b, c, ...r]) => [x + a, y + b, z + c, ...r]), B, { lados, foco: 0.6, ...o }),
    PARADO = { fuera: [0, 0, 1] };
  t([[0, 1.5, 1.25, 0.2, 0.25], [0, 1.6, 1, 0.38, 0.42], [0, 1.52, 0.3, 0.36, 0.42], [0, 1.55, -0.5, 0.36, 0.43], [0, 1.7, -0.9, 0.24, 0.34], [0, 1.75, -1.35, 0.16, 0.25], [0, 1.6, -1.7, 0.13, 0.2], [0, 1.4, -1.9, 0.12, 0.17], [0, 1.15, -2.05, 0.08, 0.1]]);
  for (const k of [-1, 1]) {
    t([[k * 0.22, 1.5, -0.6, 0.15, 0.18], [k * 0.22, 0.85, -0.68, 0.09, 0.1], [k * 0.22, 0.4, -0.62, 0.06, 0.06], [k * 0.22, 0.02, -0.68, 0.09, 0.1]], PARADO);
    t([[k * 0.22, 1.5, 0.95, 0.18, 0.24], [k * 0.22, 0.9, 1.05, 0.1, 0.12], [k * 0.22, 0.5, 1.2, 0.06, 0.07], [k * 0.22, 0.02, 1.1, 0.09, 0.1]], PARADO);
    t([[k * 0.2, 2.05, 0.1, 0.14, 0.15], [k * 0.45, 1.7, -0.22, 0.11, 0.12], [k * 0.46, 1.15, -0.05, 0.08, 0.09], [k * 0.46, 1.02, -0.25, 0.08, 0.05]]);
  }
  t([[0, 1.55, 1.3, 0.09], [0, 1.2, 1.5, 0.1], [0, 0.7, 1.5, 0.05]]);
  t([[0, 1.85, 0.15, 0.36, 0.34], [0, 2.3, 0.15, 0.3, 0.25], [0, 2.68, 0.13, 0.28, 0.19], [0, 2.8, 0.12, 0.1, 0.1], [0, 2.95, 0.1, 0.12, 0.13], [0, 3.1, 0.1, 0.11, 0.12], [0, 3.16, 0.1, 0.03, 0.03]], PARADO);
  t([[0, 3.07, 0.08, 0.2, 0.22], [0, 3.11, 0.08, 0.2, 0.22]], PARADO);
}
/** Cuerpos del Centro Cívico, en el orden de la planta: los comparten el modelo completo y el de lejos. */
function* civico(l, det, r) {
  const F = marco(), // mira a la plaza desde el sur (municipalidad y turismo)
    O = marco(57.6, 0, -90), // mira a la plaza desde el este: u = -z, w hacia adentro
    base = { piedras: TOBA, madera: CIPRES, techo: PIZARRA, borde: TEJUELA, det, r, lados: "fail" };
  // Municipalidad: ala con mansardas, hastial de madera y la torre.
  cuerpo(l, F, { ...base, u0: 28.5, u1: 46.4, w0: 22.4, w1: 33.8, h: 5.9, cum: 9.6, lados: "fa" });
  cuerpo(l, F, { ...base, u0: 46, u1: 52.3, w0: 21.6, w1: 34, h: 6.2, cum: 10.4, eje: "w", hp: 3.3 });
  cuerpo(l, F, { ...base, u0: 22.5, u1: 28.9, w0: 28, w1: 41.9, h: 4.6, cum: 7.6, eje: "w", lados: "ail" });
  yield;
  for (const k of "fail") {
    const Q = { f: marco(25.7, 21.6), l: marco(28.9, 24.8, 90), a: marco(25.7, 28, 180), i: marco(22.5, 24.8, -90) }[k];
    const ancho = (v) => (v < 17 ? [-3.2, 3.2] : [-3.2 * (1 - (v - 17) / 4.2), 3.2 * (1 - (v - 17) / 4.2)]);
    if (det) piedra(l, Q, 0, 17, 0, ancho, TOBA, { t: 0.72, r, foco: 0.9 }), piedra(l, Q, 17, 21.1, 0, ancho, TOBA, { t: 0.72, r, foco: 0.9 });
    else quad(l, Q(-3.2, 0, 0), Q(-3.2, 17, 0), Q(3.2, 17, 0), Q(3.2, 0, 0), TOBA[0], { foco: 0.9 }), tri(l, Q(-3.2, 17, 0), Q(0, 21.2, 0), Q(3.2, 17, 0), TOBA[0], { foco: 0.9 });
    yield;
  }
  if (det) l.caja(25.7, -1.5, 24.8, 6.3, 1.5, 6.3, TOBA[3]);
  // Techo de la torre: dos a dos aguas cruzados.
  cuerpo(l, F, { ...base, u0: 22.5, u1: 28.9, w0: 21.6, w1: 28, h: 17, cum: 21.4, lados: "", alero: 0.8, franjas: 5 });
  cuerpo(l, F, { ...base, u0: 22.5, u1: 28.9, w0: 21.6, w1: 28, h: 17, cum: 21.4, lados: "", alero: 0.8, eje: "w", franjas: 5 });
  // Museo y biblioteca: remate sur, ala, dos arcos, ala, hastial y el salón grande del norte.
  cuerpo(l, O, { ...base, u0: -19.8, u1: -11, w0: -2.3, w1: 11.3, h: 6.2, cum: 11, eje: "w", hp: 3.2 });
  yield;
  cuerpo(l, O, { ...base, u0: -11.4, u1: 0, w0: 0, w1: 9.8, h: 5.9, cum: 9.4, hp: 3.2, lados: "fa" });
  yield;
  cuerpo(l, O, { ...base, u0: 14.8, u1: 22, w0: 0, w1: 9.8, h: 5.9, cum: 9.4, lados: "fa" });
  cuerpo(l, O, { ...base, u0: 21.7, u1: 28.9, w0: -6, w1: 9.8, h: 6.6, cum: 11.6, eje: "w", hp: 3.4 });
  yield;
  cuerpo(l, O, { ...base, u0: 28.7, u1: 47, w0: -11.8, w1: 9.8, h: 6, cum: 13.2, hp: 6 });
  yield;
  for (const [u, a] of [[3.6, 3.3], [11.05, 11.2]]) {
    const m = 3.75;
    arcada(l, O, u - m, u + m, 9.8, a - 2.6, a + 2.6, 1.9, (s) => 5.2 + 4.2 * Math.max(0, 1 - Math.abs(s - u) / m), TOBA, { det, r, foco: 0.7 });
    cuerpo(l, O, { ...base, u0: u - m, u1: u + m, w0: 0, w1: 9.8, h: 5.2, cum: 9.45, eje: "w", lados: "", alero: 0.4 });
    yield;
  }
  // Turismo, policía y correo, al sudoeste.
  const s = { ...base, t: 1.5, franjas: 4 };
  cuerpo(l, F, { ...s, u0: -29.2, u1: 3.9, w0: 19.6, w1: 27.4, h: 5.2, cum: 8.6 });
  cuerpo(l, F, { ...s, u0: -4, u1: 3.4, w0: 18.9, w1: 31.5, h: 5.8, cum: 9.8, eje: "w", hp: 3 });
  yield;
  cuerpo(l, F, { ...s, u0: -20, u1: -8, w0: 26, w1: 36.4, h: 5, cum: 9, eje: "w", lados: "ail" });
  cuerpo(l, F, { ...s, u0: -41, u1: -28.6, w0: 19.8, w1: 35.7, h: 6, cum: 10.6, eje: "w", hp: 3.2 });
  yield;
  cuerpo(l, F, { ...s, u0: -55.6, u1: -43.7, w0: 23.6, w1: 40.5, h: 5.8, cum: 10, eje: "w" });
  cuerpo(l, F, { ...s, u0: -44, u1: -40.6, w0: 27.8, w1: 35.6, h: 4.8, cum: 7, lados: "fa" });
  cuerpo(l, F, { ...s, u0: -37.5, u1: -26.4, w0: 35.4, w1: 50.7, h: 5.4, cum: 9, eje: "w", lados: "ail" });
  yield;
  // Monumento a Roca: basamento de granito.
  l.caja(12.4, 0, -3.4, 5.4, 0.45, 6.6, 0x9a958a).caja(12.4, 0.45, -3.4, 4, 0.4, 5.2, 0x8f8b82).caja(12.4, 0.85, -3.4, 2.7, 2.5, 4, 0xa09b91, { foco: 0.6 }).caja(12.4, 3.35, -3.4, 2.9, 0.2, 4.2, 0x8f8b82);
  jinete(l, 12.4, 3.55, -3.4, det ? 8 : 4);
  for (const [x, z, y0, y1, a] of [[38, 28, 8.5, 11, 1], [62.5, 8, 8, 11, 1.1], [62.5, -19, 8, 11, 1.1], [62, -38, 12, 14.4, 1.3], [-12, 23.5, 7.5, 10, 1]]) chimenea(l, x, z, y0, y1, a);
}

const LLAO_TEJA = 0xa4664c,
  LLAO_MADERA = 0x96603a,
  REVOQUE = 0xe6e0cf;
function* llao(l, det, r) {
  const F = marco(),
    base = { zocalo: 6, piedras: TOBA, madera: LLAO_MADERA, techo: LLAO_TEJA, borde: 0x7a4226, det, r, t: 1.3, tabla: 0.45, alero: 1.2, franjas: 7 },
    blanca = { ...base, liso: REVOQUE, hp: 1.6 };
  // Cuerpo central: hastial enorme de troncos sobre basamento de piedra.
  cuerpo(l, F, { ...base, u0: -5.3, u1: 23.8, w0: -10.6, w1: 22.5, h: 8.2, cum: 21.5, eje: "w", hp: 4, alero: 1.6, franjas: 12 });
  yield;
  cuerpo(l, F, { ...base, u0: 3.7, u1: 18.4, w0: 20, w1: 26.4, h: 7, cum: 12.5, eje: "w", hp: 4, lados: "ail" });
  // Alas de madera que lo unen con los dos pabellones blancos.
  cuerpo(l, F, { ...base, u0: -24.6, u1: -5, w0: -5.4, w1: 18.9, h: 7.6, cum: 14.6, hp: 3.6, lados: "fa" });
  yield;
  cuerpo(l, F, { ...base, u0: 23.6, u1: 42.8, w0: -5.3, w1: 18.9, h: 7.6, cum: 14.6, hp: 3.6, lados: "fa" });
  for (const u of [-19, 37.5]) cuerpo(l, F, { ...base, u0: u - 4, u1: u + 4, w0: -7.4, w1: 6, h: 7.6, cum: 13.4, eje: "w", hp: 3.6 });
  yield;
  cuerpo(l, F, { ...blanca, u0: -47.5, u1: -24.2, w0: -21, w1: 42, h: 8.4, cum: 15.4, eje: "w", lados: "ail" });
  cuerpo(l, F, { ...blanca, u0: -47.5, u1: -20.5, w0: -32.7, w1: -19.2, h: 8.4, cum: 14.6 });
  yield;
  cuerpo(l, F, { ...blanca, u0: -55.2, u1: -46, w0: 3.6, w1: 26, h: 7, cum: 11, eje: "w" });
  cuerpo(l, F, { ...blanca, u0: 42.3, u1: 57.7, w0: -20, w1: 42.6, h: 8.4, cum: 14.6, eje: "w", lados: "ail" });
  yield;
  cuerpo(l, F, { ...blanca, u0: 37.7, u1: 69.6, w0: -33.7, w1: -18.6, h: 8.4, cum: 14.8 });
  cuerpo(l, F, { ...blanca, u0: 57, u1: 62.5, w0: -4.1, w1: 9.3, h: 7, cum: 10, lados: "fal" });
  // Chimeneas de piedra, altas, a los costados del cuerpo central y en las puntas de las alas.
  for (const [x, z, y1, a] of [[-7.4, -4, 21.5, 2], [25.8, -4, 21.5, 2], [-3, 12, 23, 1.8], [21, 12, 23, 1.8], [-22.5, -8, 17.5, 1.7], [41, -8, 17.5, 1.7]]) chimenea(l, x, z, 0, y1, a, TOBA[0]);
  yield;
}

const ARENISCA = [0xa2967d, 0x918671, 0xafa38a, 0x857b69, 0x9b8f77, 0xb3a88f];
function* catedral(l, det, r) {
  const X = 1.3, // eje de la nave
    F = marco(X, 0),
    base = { piedras: ARENISCA, techo: 0x343b42, borde: 0x8d826d, det, r, t: 1.15, alero: 0.35, foco: 0.75, franjas: 4 };
  if (det) l.caja(X, -1.5, -12, 23.8, 1.5, 22.5, ARENISCA[3]).caja(X, -1.5, -25.6, 9.2, 1.5, 9.2, ARENISCA[3]).caja(X, -1.5, 20, 19, 1.5, 17, ARENISCA[3]);
  // Nave alta y naves laterales con techo de una sola caída.
  cuerpo(l, F, { ...base, u0: -6.2, u1: 6.2, w0: -21, w1: 0, h: 18.5, cum: 25, eje: "w", lados: "il" });
  yield;
  for (const s of [-1, 1]) {
    const Q = s < 0 ? marco(X - 12, -12, -90) : marco(X + 12, -12, 90);
    if (det) piedra(l, Q, 0, 8, 0, () => [-11.3, 11.3], ARENISCA, { t: 1.15, r, foco: 0.75 });
    else quad(l, Q(-11.3, 0, 0), Q(-11.3, 8, 0), Q(11.3, 8, 0), Q(11.3, 0, 0), ARENISCA[0], { foco: 0.75 });
    quad(l, Q(-11.6, 7.9, -0.4), Q(-11.6, 11.8, 5.9), Q(11.3, 11.8, 5.9), Q(11.3, 7.9, -0.4), base.techo);
    // Tímpano del frente de la nave lateral.
    const a = [X + s * 12, 0, -23.3],
      b = [X + s * 6, 0, -23.3],
      c = [X + s * 6, 11.8, -23.3],
      d = [X + s * 12, 8, -23.3];
    s < 0 ? quad(l, a, d, c, b, ARENISCA[1], { foco: 0.75 }) : quad(l, b, c, d, a, ARENISCA[1], { foco: 0.75 });
    if (det)
      for (let i = 0; i < 4; i++) {
        const z = -20.6 + i * 5.6;
        l.caja(X + s * 12.5, 0, z, 1.5, 7, 1.1, ARENISCA[2], { foco: 0.75 }).caja(X + s * 12.3, 7, z, 0.9, 1.2, 0.9, ARENISCA[3]);
        l.caja(X + s * 6.5, 10.5, z, 0.8, 7.6, 0.9, ARENISCA[2], { foco: 0.75 });
      }
    yield;
  }
  // Crucero y ábside de seis lados.
  cuerpo(l, F, { ...base, u0: -16, u1: 16, w0: -1.1, w1: 13, h: 18.5, cum: 25.2, eje: "u" });
  yield;
  const planta = [[-7.2, 12.5], [-9.5, 17], [-7.5, 23.5], [-3, 26.5], [3, 26.5], [7.5, 23.5], [9.5, 17], [7.2, 12.5]];
  const baja = [[-11.6, 13.5], [-11.6, 23.6], [-4.9, 30.3], [4.9, 30.3], [11.6, 23.6], [11.6, 13.5]];
  for (const [p, h, cz, cy, y] of [[planta, 18.5, 15, 25, 0], [baja, 7.5, 18, 11.5, 0]])
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i + 1], p[i]],
        m = Math.hypot(b[0] - a[0], b[1] - a[1]),
        Q = marco(X + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
      if (det) piedra(l, Q, y, h, 0, () => [-m / 2, m / 2], ARENISCA, { t: 1.2, r, foco: 0.75 });
      else quad(l, Q(-m / 2, y, 0), Q(-m / 2, h, 0), Q(m / 2, h, 0), Q(m / 2, y, 0), ARENISCA[0], { foco: 0.75 });
      tri(l, [X + a[0] * 1.04, h, a[1] + 0.3], [X, cy, cz], [X + b[0] * 1.04, h, b[1] + 0.3], base.techo);
      if (det && m > 4) ojiva(l, Q, 0, h > 10 ? 10.5 : 2.4, 0, 1.6, h > 10 ? 6 : 3.6, ARENISCA[5], { foco: 0.75 });
    }
  yield;
  // Torre: fuste con contrafuertes que se achican por tramos, campanario, gabletes y aguja.
  const Z = -25.6,
    R = 4.6;
  for (const [k, g] of [["f", 0], ["l", 90], ["a", 180], ["i", -90]]) {
    const Q = marco(X + (g === 90 ? R : g === -90 ? -R : 0), Z + (g === 0 ? -R : g === 180 ? R : 0), g),
      ancho = () => [-R, R];
    if (det) piedra(l, Q, k === "a" ? 18 : 0, 43, 0, ancho, ARENISCA, { t: 1.05, r, foco: 0.95 });
    else quad(l, Q(-R, 0, 0), Q(-R, 43, 0), Q(R, 43, 0), Q(R, 0, 0), ARENISCA[0], { foco: 0.95 });
    tri(l, Q(-3.3, 43.6, 0.3), Q(0, 51.5, 0.9), Q(3.3, 43.6, 0.3), ARENISCA[2], { foco: 0.95 });
    for (const s of [-1, 1]) {
      const a = Q(s * 3.4, 43.6, 0.2),
        b = Q(0, 51.7, 0.8),
        c = Q(0, 51.7, 4),
        d = Q(s * 3.4, 43.6, 3);
      s > 0 ? quad(l, a, b, c, d, base.techo) : quad(l, d, c, b, a, base.techo);
    }
    if (det) {
      for (const u of [-2.5, 0, 2.5]) ojiva(l, Q, u, 29, -0.05, 1.35, 11.5, ARENISCA[5], { luz: false, vidrio: 0x23262a, foco: 0.95 });
      for (const u of [-2.5, 0, 2.5]) for (let y = 30.5; y < 38; y += 1.3) quad(l, Q(u - 0.6, y, -0.26), Q(u - 0.6, y + 0.35, -0.22), Q(u + 0.6, y + 0.35, -0.22), Q(u + 0.6, y, -0.26), ARENISCA[3], { foco: 0.95 });
      if (k !== "a") ojiva(l, Q, 0, 12.5, -0.05, 2, 6.5, ARENISCA[5], { foco: 0.95 });
    }
    yield;
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) for (const [h0, h1, w] of [[0, 14, 2.6], [14, 28, 2.1], [28, 42.4, 1.6]]) l.caja(X + a * (R + 0.35), h0, Z + b * (R + 0.35), w, h1 - h0, w, ARENISCA[(h0 / 14) * 2], { foco: 0.95 });
  l.caja(X, 24.6, Z, 11.4, 0.5, 11.4, ARENISCA[3]).caja(X, 42.4, Z, 11.6, 1.2, 11.6, ARENISCA[5], { foco: 0.95 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) l.cilindro(X + a * 4.6, 43.6, Z + b * 4.6, 0.75, 0.05, 6, base.techo, { lados: det ? 8 : 4 });
  l.cilindro(X, 43.6, Z, 4.3, 0.12, 24.2, base.techo, { lados: 8, foco: 0.4 });
  l.caja(X, 67.4, Z, 0.16, 1.9, 0.16, 0x2a2d30).caja(X, 68.4, Z, 1, 0.14, 0.14, 0x2a2d30);
  yield;
}

export default {
  *"centro-civico"({ cerca, lejos }) {
    const r = azar(41);
    yield* civico(cerca, true, r);
    yield* civico(lejos, false, r);
    const F = marco(),
      O = marco(57.6, 0, -90);
    // Laja de la plaza, en paños irregulares, y su cordón amarillo.
    const col = [0x8d8583, 0x9a918c, 0x7f7a7a, 0xa0958e, 0x8a7f7d];
    for (let i = 0; i < 29; i++)
      for (let j = 0; j < 10; j++) {
        const u = -18.5 + i * 2.2,
          w = -15.6 + j * 2.2;
        quad(cerca, F(u + 2.2, 0.12, w + 2.2), F(u + 2.2, 0.12, w), F(u, 0.12, w), F(u, 0.12, w + 2.2), col[Math.floor(r() * 5)], { f: 0.92 + r() * 0.16 });
      }
    for (const z of [-15.7, 6.5]) cerca.caja(13.4, 0, z, 64.2, 0.17, 0.22, 0xc9a136).caja(13.4, -2, z, 64.1, 2, 0.2, TOBA[1]);
    for (const x of [-18.6, 45.4]) cerca.caja(x, 0, -4.6, 0.22, 0.17, 22.2, 0xc9a136).caja(x, -2, -4.6, 0.2, 2, 22.1, TOBA[1]);
    yield;
    // Reloj, escudo, balcón y portón de la torre.
    for (const Q of [marco(25.7, 21.6), marco(28.9, 24.8, 90), marco(22.5, 24.8, -90)]) {
      const disco = (R, w, c, o) => {
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2,
            b = ((i + 1) / 20) * Math.PI * 2;
          tri(cerca, Q(0, 17.2, w), Q(Math.cos(b) * R, 17.2 + Math.sin(b) * R, w), Q(Math.cos(a) * R, 17.2 + Math.sin(a) * R, w), c, o);
        }
      };
      disco(1.15, -0.1, 0x55514a);
      disco(1, -0.14, 0xe9e6da, { mat: "luz", foco: 0.5 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2,
          p = (R, d) => Q(Math.cos(a) * R - Math.sin(a) * d, 17.2 + Math.sin(a) * R + Math.cos(a) * d, -0.17);
        quad(cerca, p(0.72, -0.04), p(0.72, 0.04), p(0.92, 0.04), p(0.92, -0.04), 0x22252a);
      }
      for (const [a, R] of [[2.2, 0.55], [0.35, 0.8]]) {
        const p = (q, d) => Q(Math.cos(a) * q - Math.sin(a) * d, 17.2 + Math.sin(a) * q + Math.cos(a) * d, -0.18);
        quad(cerca, p(-0.1, -0.05), p(-0.1, 0.05), p(R, 0.05), p(R, -0.05), 0x22252a);
      }
      ventana(cerca, Q, 0, 11.2, 0, 0.6, 0.9, CIPRES);
      ventana(cerca, Q, 0, 8.6, 0, 0.6, 0.9, CIPRES);
      for (const u of [-0.45, 0, 0.45]) ventana(cerca, Q, u, 19, 0, 0.18, 0.7, 0x55514a, { luz: false });
    }
    yield;
    cerca.caja(25.7, 13.6, 21.45, 1.2, 1.4, 0.2, 0xe4e0d2, { foco: 0.9 }).caja(25.7, 13.85, 21.32, 0.7, 0.9, 0.1, 0x5c6b64);
    cerca.caja(25.7, 5.6, 21.4, 1.1, 1.5, 0.2, CIPRES).caja(25.7, 3.85, 20.95, 4.6, 0.18, 1.3, TEJUELA);
    for (let i = 0; i <= 18; i++) cerca.caja(23.5 + i * 0.245, 4, 20.4, 0.13, 0.95, 0.07, CIPRES, { foco: 0.7 });
    cerca.caja(25.7, 4.95, 20.4, 4.6, 0.1, 0.12, TEJUELA);
    ojiva(cerca, marco(25.7, 21.6), 0, 0.45, 0, 1.9, 3, TOBA[5], { vidrio: CIPRES, luz: false });
    for (let i = 0; i < 3; i++) cerca.caja(25.7, 0, 21.2 - i * 0.18, 4 + i * 0.7, 0.42 - i * 0.14, 1 + i * 0.4, 0x8d887c);
    // Ventanas y mansardas.
    const mansarda = (P, u, w, y) => cuerpo(cerca, P, { u0: u - 0.75, u1: u + 0.75, w0: w, w1: w + 2.6, h: y + 1.05, cum: y + 1.9, y0: y - 0.3, eje: "w", hp: 0, piedras: TOBA, madera: CIPRES, techo: PIZARRA, borde: TEJUELA, r, alero: 0.25, franjas: 1, lados: "fil" });
    for (let i = 0; i < 4; i++) {
      const u = 31 + i * 4;
      ventana(cerca, F, u, 1.4, 22.4, 1.1, 1.3, CIPRES, { postigos: 0.45 });
      ventana(cerca, F, u, 3.9, 22.4, 1.1, 1.2, CIPRES);
      cerca.caja(u, 3.65, 22.1, 1.6, 0.22, 0.4, TEJUELA);
      mansarda(F, u, 22.9, 6.5);
      ventana(cerca, F, u, 6.55, 22.9, 0.6, 0.75, CIPRES, { e: 0.05 });
    }
    ventana(cerca, F, 49.1, 1.2, 21.6, 1.2, 1.4, CIPRES, { postigos: 0.45 });
    for (const u of [47.8, 50.4]) ventana(cerca, F, u, 4, 21.6, 0.9, 1.2, TEJUELA);
    ventana(cerca, F, 49.1, 7.4, 21.6, 0.8, 1, TEJUELA);
    yield;
    for (const [u0, u1, w, n, alto] of [[-19, -12, -2.3, 3, true], [-10.5, -1.5, 0, 4, true], [15.6, 21.4, 0, 3, false], [22.4, 28.2, -6, 2, true], [30, 46, -11.8, 6, false]])
      for (let i = 0; i < n; i++) {
        const u = u0 + ((i + 0.5) * (u1 - u0)) / n;
        ventana(cerca, O, u, 1, w, 1.1, 1.5, CIPRES);
        ventana(cerca, O, u, 3.9, w, 1, 1.25, alto ? TEJUELA : CIPRES);
      }
    for (const u of [-8.5, -4, 18.5]) mansarda(O, u, 0.5, 6.4);
    for (const u of [32, 37.8, 43.6]) mansarda(O, u, -9.8, 7.4);
    // Balcón corrido del ala sur y del salón del norte.
    for (const [u, a, w] of [[-5.6, 10, 0], [37.8, 16, -11.8]]) {
      const [x, y, z] = O(u, 3.2, w - 0.7);
      cerca.caja(x, y, z, 1.5, 0.16, a, TEJUELA);
      for (let i = 0; i <= a / 0.5; i++) {
        const [p, , q] = O(u - a / 2 + i * 0.5, 0, w - 1.35);
        cerca.caja(p, 3.3, q, 0.09, 0.9, 0.12, CIPRES);
      }
      cerca.caja(x - 0.65, 4.2, z, 0.12, 0.12, a, TEJUELA);
      for (let i = 0; i <= 3; i++) cerca.caja(x - 0.65, 0, z - a / 2 + (i * a) / 3, 0.2, 3.2, 0.2, TEJUELA);
    }
    for (const u of [3.6, 11.05]) ventana(cerca, O, u, 6.2, 0, 0.8, 1.1, CIPRES);
    yield;
    for (const [u0, u1, w, n] of [[-26, -5, 19.6, 7], [-3, 2.6, 18.9, 2], [-39, -30.5, 19.8, 3], [-54, -45.2, 23.6, 3]])
      for (let i = 0; i < n; i++) {
        const u = u0 + ((i + 0.5) * (u1 - u0)) / n;
        ventana(cerca, F, u, 1.1, w, 1.2, 1.4, CIPRES, { postigos: 0.4 });
        ventana(cerca, F, u, 3.7, w, 1.1, 1.1, CIPRES);
      }
    // Calzada bajo el arco de Mitre: en el mapa es un túnel y el juego la corta.
    cerca.caja(62.5, -0.25, -3.3, 14, 0.29, 5, 0x55575a).caja(62.5, -0.25, -11.2, 12, 0.29, 5, 0x8d8583);
    yield;
    // Faroles de madera y la bandera.
    for (const [x, z] of [[-17, -14], [4, -14.4], [25, -14.4], [44, -14], [-17, 5], [4, 5.2], [22, 5.2], [44, 5]]) {
      cerca.caja(x, 0, z, 0.42, 0.9, 0.42, TEJUELA).caja(x, 0.9, z, 0.22, 3.4, 0.22, CIPRES);
      cerca.caja(x, 4.3, z, 0.42, 0.5, 0.42, 0xf2e3b4, { mat: "luz", foco: 1 }).cilindro(x, 4.8, z, 0.42, 0.05, 0.3, PIZARRA, { lados: 4 });
    }
    cerca.cilindro(20, 0, -13, 0.09, 0.05, 13, 0xeeeeea, { lados: 7 });
    for (const [y, c] of [[12.2, 0x74b5dc], [11.7, 0xf4f4ee], [11.2, 0x74b5dc]])
      for (let i = 0; i < 4; i++) {
        const p = (k) => [20.1 + k * 0.55, y - k * 0.05, -13 + Math.sin(k * 1.3) * 0.16],
          s = ([a, b, d]) => [a, b + 0.5, d];
        quad(cerca, p(i), s(p(i)), s(p(i + 1)), p(i + 1), c);
        quad(cerca, p(i + 1), s(p(i + 1)), s(p(i)), p(i), c);
      }
    lejos.cilindro(20, 0, -13, 0.1, 0.08, 13, 0xeeeeea, { lados: 3 });
  },
  *"llao-llao"({ cerca, lejos }) {
    const r = azar(51);
    yield* llao(cerca, true, r);
    yield* llao(lejos, false, r);
    const F = marco();
    // Balcones y ventanales del hastial central.
    const fila = (P, u0, u1, n, v, w, a, h, m, o) => {
      for (let i = 0; i < n; i++) ventana(cerca, P, u0 + ((i + 0.5) * (u1 - u0)) / n, v, w, a, h, m, o);
    };
    fila(F, 0, 18.5, 5, 0.6, -10.6, 2.7, 2.7, 0x8a6b4c);
    fila(F, -4, 22.5, 9, 5.2, -10.6, 1.3, 1.7, REVOQUE);
    fila(F, 1, 17.5, 6, 9, -10.6, 1.3, 1.6, REVOQUE);
    fila(F, 4, 14.5, 4, 12.6, -10.6, 1.2, 1.5, REVOQUE);
    fila(F, 7.4, 11.1, 2, 16, -10.6, 0.9, 1.1, REVOQUE);
    for (const [u, a, v] of [[9.25, 27, 4.1], [9.25, 17, 8], [9.25, 11, 11.7]]) {
      cerca.caja(u, v, -11.7, a, 0.2, 2.2, 0x7a4226).caja(u, v + 0.35, -12.7, a, 0.75, 0.12, LLAO_MADERA, { foco: 0.5 });
      for (let i = 0; i <= a / 3; i++) cerca.caja(u - a / 2 + i * 3, v, -12.7, 0.22, 1.25, 0.22, 0x7a4226);
    }
    for (let i = 0; i < 6; i++) cerca.caja(-3 + i * 4.9, 0, -12.4, 0.9, 4.1, 0.9, TOBA[i % 5]);
    yield;
    // Alas de madera, pabellones blancos y buhardillas.
    for (const [u0, u1] of [[-14.6, -5.8], [24.4, 33.2]]) fila(F, u0, u1, 4, 0.8, -5.4, 1.4, 1.8, REVOQUE), fila(F, u0, u1, 4, 4.7, -5.4, 1.2, 1.5, REVOQUE);
    for (const u of [-19, 37.5]) fila(F, u - 3.5, u + 3.5, 3, 0.8, -7.4, 1.2, 1.7, REVOQUE), fila(F, u - 3.5, u + 3.5, 3, 4.7, -7.4, 1.1, 1.5, REVOQUE), ventana(cerca, F, u, 8.8, -7.4, 1.1, 1.4, REVOQUE);
    for (const [u0, u1, w, n] of [[-46.5, -21.5, -32.7, 9], [38.7, 68.6, -33.7, 11]]) {
      fila(F, u0, u1, n, 2.1, w, 1.2, 1.5, LLAO_MADERA);
      fila(F, u0, u1, n, 5.3, w, 1.2, 1.5, LLAO_MADERA);
      cerca.caja((u0 + u1) / 2, 4.6, w - 0.7, u1 - u0, 0.16, 1.4, 0x7a4226).caja((u0 + u1) / 2, 4.9, w - 1.35, u1 - u0, 0.6, 0.1, LLAO_MADERA);
    }
    yield;
    const lados = [[marco(-47.5, 0, -90), -40, 31, 20], [marco(57.7, 0, 90), 10, 41, 9], [marco(57.7, 0, 90), -17, -5, 4], [marco(-24.2, 0, 90), 20, 41, 6], [marco(42.3, 0, -90), -41, -20, 6], [marco(-47.5, 42, 180), -22, -1, 6], [marco(57.7, 42.6, 180), 1, 14, 4], [marco(69.6, -26, 90), -6.5, 6.5, 4]];
    for (const [P, u0, u1, n] of lados) {
      fila(P, u0, u1, n, 2.1, 0, 1.2, 1.5, LLAO_MADERA);
      fila(P, u0, u1, n, 5.3, 0, 1.2, 1.5, LLAO_MADERA);
      yield;
    }
    const bu = (P, u, w, y, m) => {
      cuerpo(cerca, P, { u0: u - 1, u1: u + 1, w0: w, w1: w + 3, h: y + 1.3, cum: y + 2.3, y0: y - 0.5, eje: "w", hp: 0, piedras: TOBA, madera: LLAO_MADERA, liso: m, techo: LLAO_TEJA, borde: 0x7a4226, r, alero: 0.35, franjas: 1, lados: "fil" });
      ventana(cerca, P, u, y, w, 1, 1, LLAO_MADERA, { e: 0.05 });
    };
    for (let i = 0; i < 5; i++) bu(F, -44 + i * 5.2, -31.2, 9.8), bu(F, 41 + i * 6.3, -32.2, 9.8);
    for (const u of [-12, -8.6, 26.5, 30]) bu(F, u, -2.6, 9.4);
    yield;
    for (let i = 0; i < 6; i++) bu(marco(-47.5, 0, -90), -27 + i * 7, 2, 9.6);
    for (let i = 0; i < 5; i++) bu(marco(57.7, 0, 90), -14 + i * 11, 1.4, 9.6);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bu(s < 0 ? marco(-5.3, 0, -90) : marco(23.8, 0, 90), s < 0 ? -18 + i * 7 : -3 + i * 7, 3.4, 11.4);
    yield;
    // Terraza de piedra con escalinata y canteros del lado del jardín.
    cerca.caja(9.25, -5, -15.5, 40, 5.05, 6.5, 0x8d887c);
    for (let i = 0; i < 34; i++) roca(cerca, -11 + i * 1.24, 0.25, -19.2 + r() * 0.6, 1.5, 1.1, 1.3, [0x4c6b35, 0x5d7a3e, 0x3e5a30, 0x7a7d45][i % 4], { r });
    for (const u of [2, 9.25, 16.5]) cerca.cilindro(u, 2.2, -15.8, 1.6, 0.06, 0.5, 0xe9e4d6, { lados: 8 }).cilindro(u, 0, -15.8, 0.05, 0.05, 2.4, 0x6b5a48, { lados: 4 });
  },
  *"catedral-bariloche"({ cerca, lejos }) {
    const r = azar(61),
      X = 1.3;
    yield* catedral(cerca, true, r);
    yield* catedral(lejos, false, r);
    // Portal: gablete de piedra, arquivolta en ojiva y puerta de madera.
    cerca.caja(X, 0, -30.7, 7.4, 5.2, 1.6, ARENISCA[1], { foco: 0.95 });
    const Q = marco(X, -31.5);
    tri(cerca, Q(-4, 5.2, 0), Q(0, 11.4, 0), Q(4, 5.2, 0), ARENISCA[2], { foco: 0.95 });
    for (const s of [-1, 1]) {
      const a = Q(s * 4.3, 4.9, -0.2),
        b = Q(0, 11.8, -0.2),
        c = Q(0, 11.8, 2),
        d = Q(s * 4.3, 4.9, 2);
      s > 0 ? quad(cerca, a, b, c, d, ARENISCA[5], { foco: 0.95 }) : quad(cerca, d, c, b, a, ARENISCA[5], { foco: 0.95 });
    }
    ojiva(cerca, Q, 0, 0.6, 0, 4, 7.4, ARENISCA[5], { vidrio: ARENISCA[3], luz: false, foco: 0.95 });
    ojiva(cerca, Q, 0, 0.6, -0.2, 2.9, 6, ARENISCA[2], { vidrio: 0x38454e, foco: 0.95 });
    cerca.caja(X, 0.6, -31.95, 2.5, 3, 0.2, 0x6b4230, { foco: 0.8 });
    for (let i = 0; i < 4; i++) cerca.caja(X, 0, -32.4 - i * 0.2, 6 + i * 0.9, 0.6 - i * 0.15, 1.6 + i * 0.4, 0x8f887a);
    yield;
    // Ventanas: naves laterales, claristorio y crucero, con sus contrafuertes.
    for (const s of [-1, 1]) {
      const L = (d) => (s < 0 ? marco(X - d, 0, -90) : marco(X + d, 0, 90));
      for (let i = 0; i < 3; i++) {
        const z = -17.8 + i * 5.6;
        ojiva(cerca, L(12), s * z, 2.2, 0, 1.6, 4.4, ARENISCA[5], { foco: 0.75 });
        ojiva(cerca, L(6.2), s * z, 12.4, 0, 1.5, 4.6, ARENISCA[5], { foco: 0.75 });
      }
      // Hastial del crucero: tres ventanas altas y una puerta con gablete.
      for (const [u, v, h] of [[-3, 8.5, 6.5], [0, 9, 9], [3, 8.5, 6.5]]) ojiva(cerca, L(16), s * 6 + u, v, 0, 1.6, h, ARENISCA[5], { foco: 0.75 });
      for (const z of [-0.9, 12.8]) cerca.caja(X + s * 16.3, 0, z, 1.8, 17, 1.8, ARENISCA[2], { foco: 0.75 }).cilindro(X + s * 16.3, 17, z, 0.9, 0.1, 3, ARENISCA[3], { lados: 4 });
      for (const w of [-1.1]) for (const u of [9, 13]) ojiva(cerca, marco(X, w), s * u, 10, 0, 1.4, 5.5, ARENISCA[5], { foco: 0.75 });
      // Porches bajos junto al crucero, con hastial propio.
      cuerpo(cerca, L(16), { u0: s * 6 - 2.6, u1: s * 6 + 2.6, w0: -1.6, w1: 2, h: 4, cum: 7.4, eje: "w", piedras: ARENISCA, techo: 0x343b42, borde: ARENISCA[3], r, alero: 0.25, franjas: 2, lados: "fil" });
      ojiva(cerca, L(17.6), s * 6, 0.3, 0, 1.8, 4, ARENISCA[5], { vidrio: 0x6b4230, luz: false });
      yield;
    }
    for (const [x, z] of [[-9.8, 17], [-7.8, 24], [-3.1, 27], [3.1, 27], [7.8, 24], [9.8, 17]]) cerca.caja(X + x, 0, z, 1.3, 16, 1.3, ARENISCA[2], { foco: 0.75 });
    // Gabletes de las capillas del ábside.
    for (const [x, z, g] of [[-8.6, 27.2, 225], [8.6, 27.2, 135], [0, 30.5, 180]]) {
      const G = marco(X + x, z, g);
      tri(cerca, G(-3, 6.8, -0.1), G(0, 11, -0.1), G(3, 6.8, -0.1), ARENISCA[2], { foco: 0.75 });
      for (const s of [-1, 1]) {
        const q = [G(s * 3.2, 6.6, -0.3), G(0, 11.2, -0.3), G(0, 11.2, 4.5), G(s * 3.2, 6.6, 4.5)];
        s > 0 ? quad(cerca, ...q, 0x343b42) : quad(cerca, q[3], q[2], q[1], q[0], 0x343b42);
      }
    }
  },
};
