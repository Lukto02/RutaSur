// La entrada de Escobar desde la Panamericana: las dos torres de oficinas (la del SportClub y la de 12 pisos), el pórtico con los
// mástiles, las flores rojas, el reloj de la terminal y la ermita. Fuentes en escobar.js.
import * as T from "three";
import { cerco, palmera, reloj } from "./escobar-piezas.js";

const al = (n) => ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1; // azar fijo
const VIDRIO = { mat: "vidrio" };

/** Edificio PROA: proa al noroeste, costado curvo a la autopista; el SportClub ocupa la planta baja y el entrepiso. */
export function* proa(o) {
  const A = [-3.7, -22.4],
    B = [4.2, -20.6],
    C = [10.4, 19.4],
    D = [-14.5, 14.6],
    curva = [],
    n = o.fino ? 9 : 4;
  // Costado curvo de D a A (cuerda de 38 m, panza de 2,6 m).
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      f = 4 * 2.6 * t * (1 - t);
    curva.push([D[0] + (A[0] - D[0]) * t - f * 0.96, D[1] + (A[1] - D[1]) * t - f * 0.28]);
  }
  const planta = [A, B, C, ...curva.slice(0, -1)],
    adentro = (m) => planta.map(([x, z]) => [x * (1 - m / 13) + 0.4 * (m / 13), z * (1 - m / 22)]),
    base = 8.2,
    piso = 3.55,
    pisos = 10,
    techo = base + piso * pisos;
  // Planta baja de doble altura, retirada, con columnas redondas; losa clara abajo de la torre.
  o.l.prisma(adentro(-0.8), 0, 0.9, 0x9d988c);
  o.l.prisma(adentro(2.6), 0.9, base - 0.9, 0x2d3840);
  o.l.prisma(planta, base - 0.55, 0.55, 0xd9d5c8, { foco: 0.5 });
  o.l.prisma(adentro(0.25), base, piso * pisos, 0x1c252b);
  yield;
  let k = 0;
  const caras = [];
  o.caras(planta, (c, L, i) => caras.push([c, L, i]));
  // Tres frentes de vidrio gris con fajas blancas (0 la proa, 1 Larghi, 2 el sudeste) y el curvo, verde agua.
  for (const [c, L, i] of caras) {
    const p = c.p(L / 2, 0),
      curvo = p[0] < -5 && L < 14,
      faja = curvo ? 0xb4c2c4 : 0xeef0ee;
    for (let f = 0; f < pisos; f++) {
      const y = base + f * piso;
      if (o.fino || f % 2 === 0 || !curvo) c.caja(L / 2, y, L, curvo ? 0.5 : 0.85, 0, 0.12, faja);
      if (!o.fino) {
        c.placa(L / 2, y + 0.85, L, piso - 0.85, 0.02, curvo ? 0x41656f : 0x3a444c);
        continue;
      }
      const m = Math.max(1, Math.round(L / (i === 1 ? 2.7 : 1.45))),
        w = L / m;
      for (let j = 0; j < m; j++) {
        const r = al(++k),
          prende = r > 0.72 ? 0.5 : 0.03,
          y0 = y + (curvo ? 0.5 : 0.85),
          h = piso - (curvo ? 0.5 : 0.85);
        c.placa((j + 0.5) * w, y0 + 0.03, w - 0.07, h * 0.6 - 0.05, 0.03, curvo ? (r < 0.12 ? 0x24343c : r < 0.35 ? 0x5f8d98 : 0x426c78) : r < 0.2 ? 0x2c353c : 0x414c55, { ...VIDRIO, foco: prende });
        c.placa((j + 0.5) * w, y0 + h * 0.6 + 0.02, w - 0.07, h * 0.4 - 0.04, 0.03, curvo ? 0x55808b : 0x4a5660, { ...VIDRIO, foco: prende });
      }
      if (f % 3 === 2) yield;
    }
    c.caja(L / 2, techo, L, 1.3, -0.2, 0.32, faja);
    // Vidrio de la doble altura.
    o.det(() => {
      const m = Math.max(1, Math.round(L / 2.6));
      for (let j = 0; j < m; j++) {
        c.placa(((j + 0.5) * L) / m, 1, L / m - 0.14, 3.5, -2.3, 0x5b6c74, { ...VIDRIO, foco: 0.75 });
        c.placa(((j + 0.5) * L) / m, 4.65, L / m - 0.14, 2.9, -2.3, 0x51626b, { ...VIDRIO, foco: 0.6 });
      }
    });
    yield;
  }
  // Las esquinas del curvo son una franja de vidrio oscuro sin faja.
  o.det(() => {
    for (const [x, z] of [A, D]) o.l.cilindro(x, base, z, 0.55, 0.55, piso * pisos + 1.2, 0x222c33, { lados: 6 });
  });
  for (const [c, L] of caras) for (let u = L < 9 ? L / 2 : 3; u < L; u += 7) {
    const [x, z] = c.p(u, -1.1);
    o.l.cilindro(x, 0.9, z, 0.48, 0.48, base - 1.4, 0xb3aea2, { lados: o.fino ? 10 : 4 });
  }
  // Azotea: losa clara, núcleo de ascensores y equipos de aire del lado de Larghi.
  o.l.prisma(adentro(0.3), techo, 0.3, 0xdcdad3);
  o.l.caja(4.6, techo, 3, 5, 3.4, 11, 0x6f7376, { giro: -8 });
  o.det(() => {
    for (let i = 0; i < 4; i++) o.l.caja(4.6 - (i % 2) * 1.7, techo + 3.4, 1 + Math.floor(i / 2) * 1.8, 1.3, 0.9, 1.3, 0xc9cbca);
  });
  yield;
  // Escalinata y puertas en la proa, sendero con canteros, banderas y palmeras.
  for (let i = 0; i < 4; i++) o.l.caja(0.4, 0, -23.6 - i * 0.4, 7.4, 0.9 - i * 0.22, 1.2 + i * 0.1, 0xa9a396, { giro: 13 });
  if (!o.fino) return;
  o.l.caja(-2.4, 0.03, -29.7, 13.6, 0.05, 12.6, 0xb8b2a2);
  for (let i = 0; i < 4; i++) {
    o.l.caja(-2.2, 0.05, -26.5 - i * 2.6, 6.2, 0.1, 1.7, 0x5e7a3a);
    for (let j = 0; j < 4; j++) o.l.malla(new T.IcosahedronGeometry(0.32, 0), 0x3c5a2b, { x: -4.6 + j * 1.6 + (i % 2) * 0.5, y: 0.3, z: -26.5 - i * 2.6 });
  }
  palmera(o, 3.8, -28.4, 6.5, 1);
  palmera(o, -7.4, -32, 5.8, 4);
  palmera(o, 3.6, -34.8, 5.2, 9);
  yield;
  // Banderas gota de vereda, negras con el borde naranja.
  for (const [x, z] of [[-5.6, -25], [-5.9, -28.4], [2.2, -30.5], [2.6, -25.6]]) {
    const c = o.cara(x, z, 25);
    c.caja(0, 0, 0.05, 3.6, 0, 0.05, 0xc8ccd0);
    const gota = [[0, 0.8], [0.62, 1.5], [0.8, 2.7], [0.6, 3.4], [0.2, 3.7], [0, 3.6]];
    c.chapa(gota, 0.02, 0x15171c);
    c.chapa(gota.map(([u, y]) => [-u, y]).reverse(), 0.02, 0x15171c); // la otra mitad
    c.chapa([[0.1, 1.15], [0.42, 1.5], [0.42, 1.8], [0.1, 1.5]], 0.04, 0xe8622a);
    c.chapa([[0.2, 1.9], [0.5, 2], [0.5, 3.2], [0.2, 3.1]], 0.04, 0xf0f0ee);
  }
  o.l.cartel("SportClub", 0.45, base - 1.35, -23.1, 6.4, 1.15, { giro: 13, color: "#ffffff", fondo: "#17191e", fuente: "italic 800 92px sans-serif", luz: 0.35 });
  const [q, L] = caras.find(([c, L]) => c.p(L / 2)[0] < -10 && L < 14),
    [x, z] = q.p(L / 2, 0.3);
  o.l.cartel("SportClub", x, base - 1.35, z, L * 0.9, 1.15, { giro: q.giro, color: "#ffffff", fondo: "#17191e", fuente: "italic 800 92px sans-serif", luz: 0.35 });
}

/** Torre de 12 pisos: prisma de vidrio azul con fajas claras; el frente largo mira a la autopista. */
export function* torre(o) {
  const W = 36,
    P = 19.6,
    base = 7.4,
    piso = 3.95,
    pisos = 12,
    techo = base + piso * pisos,
    rect = (m) => [[-W / 2 + m, -P / 2 + m], [W / 2 - m, -P / 2 + m], [W / 2 - m, P / 2 - m], [-W / 2 + m, P / 2 - m]];
  o.l.prisma(rect(-0.8), 0, 0.5, 0x8f8b80);
  o.l.prisma(rect(1.8), 0.5, base - 0.5, 0x20282d);
  o.l.prisma(rect(0), base - 0.5, 0.5, 0xc4c8c6);
  o.l.prisma(rect(0.2), base, piso * pisos, 0x16284a);
  yield;
  let k = 0;
  const caras = [];
  o.caras(rect(0), (c, L) => caras.push([c, L]));
  for (const [c, L] of caras) {
    for (let f = 0; f < pisos; f++) {
      const y = base + f * piso;
      c.caja(L / 2, y, L + 0.2, 1.05, 0, 0.12, 0xc3ccd0);
      if (!o.fino) {
        c.placa(L / 2, y + 1.05, L, piso - 1.05, 0.02, 0x2a5296);
        continue;
      }
      const m = Math.round(L / 1.5),
        w = L / m;
      for (let j = 0; j < m; j++) {
        const r = al(++k + 900);
        c.placa((j + 0.5) * w, y + 1.07, w - 0.06, piso - 1.1, 0.03, r < 0.05 ? 0x1c3566 : r < 0.4 ? 0x2b569e : 0x244b8d, { ...VIDRIO, foco: r > 0.76 ? 0.45 : 0.02 });
      }
      if (f % 4 === 3) yield;
    }
    c.caja(L / 2, techo, L + 0.2, 1.5, -0.2, 0.32, 0xc3ccd0);
    o.det(() => {
      const m = Math.round(L / 3);
      for (let j = 0; j < m; j++) c.placa(((j + 0.5) * L) / m, 0.6, L / m - 0.16, base - 1.3, -1.7, 0x2b3a40, { ...VIDRIO, foco: 0.5 });
      for (let u = 1; u <= L - 0.9; u += (L - 2) / Math.round(L / 7)) {
        const [x, z] = c.p(u, -0.9);
        o.l.cilindro(x, 0.5, z, 0.42, 0.42, base - 1, 0x9a9a94, { lados: 8 });
      }
    });
    yield;
  }
  o.l.prisma(rect(0.3), techo, 0.3, 0xbfb29a);
  o.l.caja(-4, techo, 4.5, 11, 3.6, 7.5, 0x9ba1a3);
  o.l.caja(-3, techo + 0.3, -0.6, 6, 2.6, 3, 0xb5543c);
}

/** Pórtico de reticulado sobre la avenida y los dos mástiles. x > 0: el lado de la ermita. */
export function* portico(o, k) {
  const y = (x, z) => k.altura(x, z),
    GRIS = 0x5d6468,
    b0 = 6.5,
    b1 = 8.2,
    x1 = 15;
  for (const s of [-1, 1]) {
    const x = s * x1,
      p = y(x, 0) - 0.1;
    // Pata: cuatro caños con diagonales.
    for (const a of [-0.6, 0.6])
      for (const b of [-0.6, 0.6]) o.barra([x + a, p, b], [x + a, b1, b], 0.13, GRIS);
    o.det(() => {
      for (let h = 0; h < 5; h++) {
        const h0 = p + (h * (b0 - p)) / 5,
          h1 = p + ((h + 1) * (b0 - p)) / 5,
          q = h % 2 ? 1 : -1;
        for (const a of [-0.6, 0.6]) {
          o.barra([x + a, h0, -0.6 * q], [x + a, h1, 0.6 * q], 0.07, GRIS);
          o.barra([x - 0.6 * q, h0, a], [x + 0.6 * q, h1, a], 0.07, GRIS);
        }
      }
    });
  }
  // Viga: cuatro cordones con montantes y diagonales.
  for (const z of [-0.6, 0.6])
    for (const h of [b0, b1]) o.barra([-x1 - 0.6, h, z], [x1 + 0.6, h, z], 0.13, GRIS);
  o.det(() => {
    for (let i = 0; i < 15; i++) {
      const a = -x1 + i * 2,
        q = i % 2;
      for (const z of [-0.6, 0.6]) {
        o.barra([a, b0, z], [a, b1, z], 0.08, GRIS);
        o.barra([a, q ? b1 : b0, z], [a + 2, q ? b0 : b1, z], 0.08, GRIS);
      }
      o.barra([a, b0, -0.6], [a + 2, b0, 0.6], 0.06, GRIS);
    }
  });
  yield;
  // En cada cara: escudo redondo sobre negro, chapa celeste con las letras y la pantalla.
  for (const [giro, dos] of [[0, "PARANA DE LAS PALMAS"], [180, "CIUDAD DE MATHEU"]]) {
    const c = o.cara(0, 0, giro); // el que maneja ve el escudo a su izquierda en las dos caras
    c.caja(12.5, b0, 2.5, b1 - b0, 0.66, 0.1, 0x17191b);
    c.caja(7.3, b0, 7.3, b1 - b0, 0.66, 0.1, 0x2f86c4);
    c.caja(-5.5, b0 - 0.1, 8, b1 - b0 + 0.25, 0.66, 0.25, 0x26231f);
    o.det(() => {
      c.geo(new T.RingGeometry(0.52, 0.62, 20).rotateY(Math.PI).translate(12.5, b0 + 0.85, -0.78), 0xe8e8e4);
      for (let i = 0; i < 6; i++) c.geo(new T.CircleGeometry(0.2, 6).scale(0.7, 1.3, 1).translate(0, 0.24, 0).rotateZ((i * Math.PI) / 3).rotateY(Math.PI).translate(12.5, b0 + 0.85, -0.79), 0xe8e8e4);
      // La pantalla, apagada de día y con renglones de luz de noche.
      for (let i = 0; i < 3; i++) c.placa(-5.5, b0 + 0.3 + i * 0.45, 6.6 - i * 1.3, 0.2, 0.93, 0x4a3420, { foco: 1 });
      for (const [t, h] of [["BELEN DE ESCOBAR", b0 + 1.25], [dos, b0 + 0.48]]) {
        const [x, z] = c.p(7.3, 0.8);
        o.l.cartel(t, x, h, z, 6.6, 0.72, { giro, color: "#f2f4f4", fuente: "800 84px sans-serif", luz: 0.25 });
      }
    });
  }
  yield;
  // Mástiles de 20 m con la bandera grande.
  o.bandera(6, y(6, 6.4), 6.4, 20, 5.4);
  o.bandera(-18.8, y(-18.8, -7), -7, 18.5, 5.4);
  o.det(() => {
    for (const [x, z] of [[6, 6.4], [-18.8, -7]]) o.l.cilindro(x, y(x, z) - 0.1, z, 0.9, 0.8, 0.5, 0xc9c4b6, { lados: 8 });
  });
}

/** Monumento a las Flores: tallos rojos de chapa que se doblan, con pétalos grandes, entre ligustrinas y palmeras. */
export function* flores(o) {
  const ROJO = 0x9c2a1e,
    petalo = (x, y, z, giro, cae, L, color) => {
      const g = new T.OctahedronGeometry(1, o.fino ? 1 : 0).scale(L * 0.5, 0.07, L * 0.27).translate(L * 0.5, 0, 0).rotateZ(cae).rotateY(giro);
      o.l.malla(g, color, { x, y, z, foco: 0.3 });
    };
  o.l.caja(0, 0, 0.4, 14, 0.14, 4.6, 0x8d8a82);
  let n = 0;
  for (const [x, lado, h] of [[-5.4, 0.5, 4.3], [-2.2, 0.75, 4.9], [0.6, -0.45, 4.6], [3.2, 0.3, 4], [5.2, -0.9, 5.3]]) {
    // Tallo curvo de cuatro tramos.
    let p = [x, 0.1, 0.4 * (n % 3) - 0.3];
    for (let i = 1; i <= 4; i++) {
      const t = i / 4,
        q = [x + lado * t * t * 2, 0.1 + h * t, p[2]];
      o.barra(p, [q[0], q[1] + 0.05, q[2]], 0.34 - t * 0.12, ROJO);
      p = q;
    }
    const m = o.fino ? 8 : 5;
    for (let i = 0; i < m; i++) petalo(p[0], p[1] + (i % 2) * 0.22, p[2], (i * 6.283) / m + n, i % 2 ? 0.32 : -0.38, 2.1 + ((i + n) % 3) * 0.25, i % 3 ? ROJO : 0x74190f);
    n++;
    yield;
  }
  for (const x of [-5, 0.2, 5.2]) cerco(o, x, -2.3, 3.6, 0.8);
  cerco(o, 0, 3.4, 14, 0.8);
  for (let i = 0; i < 6; i++) palmera(o, -7 + i * 2.7, 2.6 + (i % 2) * 1.1, 6.8 + ((i * 3) % 4) * 0.6, i);
}

/** Puente de la Panamericana sobre la avenida: las dos vigas de borde pintadas de azul, con el nombre y las dos flores. */
export function* puente(o) {
  for (const [giro, x, z, L, u0] of [[0, -4.65, -14.2, 29, -3.5], [179, 5.1, 14.6, 41, 0]]) {
    const c = o.cara(x, z, giro);
    c.caja(0, 5.65, L, 1.75, 0, 0.3, 0x1d5796);
    c.caja(0, 7.4, L, 0.16, 0, 0.36, 0x9a988f);
    c.caja(0, 5.6, L, 0.12, 0, 0.36, 0x174a82);
    o.det(() => {
      // La flor de las dos puntas, de tres pétalos.
      for (const u of [u0 - 8.2, u0 + 8.2])
        for (const [a, color] of [[-0.7, 0xd8432f], [0, 0xe9e6dc], [0.7, 0x5fa14a]]) c.geo(new T.CircleGeometry(0.24, 7).scale(0.75, 1.7, 1).translate(0, 0.32, 0).rotateZ(a).rotateY(Math.PI).translate(u, 6.2, -0.32), color);
      const [a, b] = c.p(u0, 0.33);
      o.l.cartel("BELEN DE ESCOBAR", a, 6.52, b, 13.6, 1.1, { giro, color: "#dfe3e4", fuente: "800 92px sans-serif", luz: 0.12 });
    });
    yield;
  }
}

/** Reloj de la terminal: cubo de cuatro esferas sobre cuatro patas de caños. */
export function* reloj_(o) {
  const M = 0x74787b,
    a = 1.15;
  cerco(o, 0, 0, 4.4, 4.4, 0.55);
  for (const x of [-a, a])
    for (const z of [-a, a]) {
      if (!o.fino) o.barra([x, 0, z], [x, 9, z], 0.3, M);
      else for (const [u, v] of [[0, 0], [0.2, 0], [0, 0.2]]) o.barra([x - Math.sign(x) * u, 0, z - Math.sign(z) * v], [x - Math.sign(x) * u, 9, z - Math.sign(z) * v], 0.11, M);
    }
  for (const y of [3.6, 6]) for (const s of [-a, a]) {
    o.l.caja(0, y, s, a * 2, 0.32, 0.12, 0x8b8f91);
    o.l.caja(s, y, 0, 0.12, 0.32, a * 2, 0x8b8f91);
  }
  yield;
  o.l.caja(0, 6.75, 0, 2.5, 2.35, 2.5, 0x45474a);
  o.l.caja(0, 9.1, 0, 2.1, 0.2, 2.1, 0x37393b);
  for (const g of [0, 90, 180, 270]) {
    const c = o.cara(0, 0, g);
    reloj(c, 0, 7.92, 0.86, 1.27);
    o.det(() => {
      for (const u of [-1.12, 1.12]) for (const y of [6.85, 8.72]) c.caja(u, y, 0.34, 0.34, 1.2, 0.14, 0x5d6063);
    });
  }
  o.barra([0, 9.2, 0], [0, 13, 0], 0.09, 0x6b5a50);
}
export { reloj_ as reloj };

/** Ermita: casilla de vidrio con la Virgen, techo gris de cuatro aguas con el alero quebrado. */
export function* ermita(o) {
  o.l.cilindro(0, 0, 0, 2.7, 2.7, 0.12, 0x9a958a, { lados: o.fino ? 18 : 6 });
  o.l.caja(0, 0.1, 0, 1.75, 0.6, 1.75, 0xe4e2da);
  for (const x of [-0.72, 0.72]) for (const z of [-0.72, 0.72]) o.l.caja(x, 0.7, z, 0.2, 2.2, 0.2, 0xe9e7df);
  o.l.caja(0, 2.75, 0, 1.75, 0.5, 1.75, 0xe9e7df);
  o.tronco(0, 3.2, 0, 2.7, 2.7, 1.7, 1.7, 0.45, 0x5a7076);
  o.tronco(0, 3.65, 0, 1.7, 1.7, 0.1, 0.1, 0.95, 0x627980);
  yield;
  o.figura(0, 0.75, 0, 1.3, 0xf2efe8, { foco: 0.8 });
  o.det(() => {
    for (let i = 0; i < 8; i++) o.l.malla(new T.IcosahedronGeometry(0.13, 0), [0xe05a6a, 0xf2d24a, 0xf4f0ea, 0xd8407a][i % 4], { x: Math.cos(i * 0.785) * 0.5, y: 0.85, z: Math.sin(i * 0.785) * 0.5 });
    for (let i = 0; i < 12; i++) if (i % 6) cerco(o, Math.cos(i * 0.5236) * 2.9, Math.sin(i * 0.5236) * 2.9, 0.7, 1.5, 0.5, i * 30);
  });
  palmera(o, 2.4, 1.7, 6, 2);
  palmera(o, -2.5, 1.2, 5.4, 5);
}
