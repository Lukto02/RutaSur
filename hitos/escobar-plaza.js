// La plaza General San Martín y lo que la rodea: la fuente con el busto, la Pirámide de Mayo, la parroquia, la Municipalidad de
// Salamone, y la estación con la locomotora 907. Fuentes en escobar.js.
import * as T from "three";
import { puntos } from "./caba-centro-piezas.js";
import { SOLADO } from "../hitos-kit.js";
import { BANCOS, BOLARDOS, BOLARDOS_ESQUINA, BOMBERO, BUSTOS, EUGENIA, FAROLES, GARITA, MADRE, MASTIL, MASTILES, PALMERAS, SENDEROS } from "./escobar-plaza-datos.js";
import { banco, cerco, reloj } from "./escobar-piezas.js";

/** Piso de planta convexa, cortado en cuadros de `lado` m para que siga el terreno (se acuesta al final). */
function piso(o, planta, y, color, solado, lado = 6) {
  const xs = planta.map((q) => q[0]),
    zs = planta.map((q) => q[1]),
    p = [],
    corta = (q, e, v, s) => {
      const r = [];
      q.forEach((a, i) => {
        const b = q[(i + 1) % q.length],
          da = (a[e] - v) * s,
          db = (b[e] - v) * s;
        if (da >= 0) r.push(a);
        if (da >= 0 !== db >= 0) r.push([0, 1].map((k) => a[k] + ((b[k] - a[k]) * da) / (da - db)));
      });
      return r;
    };
  if (!o.fino) lado = 200;
  for (let i = Math.floor(Math.min(...xs) / lado); i * lado < Math.max(...xs); i++) {
    const tira = corta(corta(planta, 0, i * lado, 1), 0, (i + 1) * lado, -1);
    if (tira.length > 2)
      for (let j = Math.floor(Math.min(...zs) / lado); j * lado < Math.max(...zs); j++) {
        const q = corta(corta(tira, 1, j * lado, 1), 1, (j + 1) * lado, -1);
        for (let k = 2; k < q.length; k++) {
          const [a, b, c] = [q[0], q[k - 1], q[k]],
            s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          if (Math.abs(s) > 1e-6) for (const v of s < 0 ? [a, b, c] : [a, c, b]) p.push(v[0], y, v[1]);
        }
      }
  }
  o.l.malla(puntos(p), color, { mat: "suelo", foco: solado });
}
const arco = (r, a0, a1, n, x = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180).map((a) => [x + r * Math.sin(a), z - r * Math.cos(a)]);
/** Murito que sigue una línea: tope y las dos caras. */
function muro(o, linea, ancho, y, h, color, opt) {
  for (let i = 1; i < linea.length; i++) {
    const [a, b] = [linea[i - 1], linea[i]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    o.l.caja((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, L + ancho * 0.3, h, ancho, color, { giro: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, ...opt });
  }
}
const VERDE = { mat: "suelo", foco: SOLADO.follaje };
/** Mata redonda y baja. */
function mata(o, x, z, r, h, color, y = 0.05) {
  const g = new T.IcosahedronGeometry(1, 1),
    P = g.attributes.position,
    p = [];
  // Cada vértice corrido según dónde está: el contorno sale abollado y no de bola podada.
  const f = (i) => {
    const [a, b, c] = [P.getX(i), P.getY(i), P.getZ(i)],
      q = Math.sin(a * 91.7 + b * 47.3 + c * 71.9 + x * 3.1 + z * 5.3) * 43758.5,
      e = 0.74 + 0.5 * (q - Math.floor(q));
    return [a * e * r, b * e * h * 0.62 + h * 0.4, c * e * r];
  };
  for (let i = 0; i < P.count; i += 3) if (P.getY(i) + P.getY(i + 1) + P.getY(i + 2) > -0.9) p.push(...f(i), ...f(i + 1), ...f(i + 2));
  o.l.malla(puntos(p), color, { x, y, z, ...VERDE });
}
/** Cerco podado a mano: perfil con los hombros caídos y el alto y el ancho que varían a lo largo. */
function seto(o, x, z, w, d, h, color) {
  const largo = Math.max(w, d), ancho = Math.min(w, d), n = Math.max(2, Math.round(largo / 1.6)), p = [],
    az = (i) => { const q = Math.sin(i * 12.9898 + x * 7.3 + z * 3.1) * 43758.5; return q - Math.floor(q); },
    corte = (i) => {
      const t = -largo / 2 + (largo * i) / n, A = ancho * (0.42 + 0.22 * az(i)), H = h * (0.82 + 0.36 * az(i + 50)), s = 0.12 * (az(i + 90) - 0.5);
      return [[s - A, 0], [s - A * 1.08, H * 0.7], [s - A * 0.45, H], [s + A * 0.5, H * 0.98], [s + A * 1.08, H * 0.66], [s + A, 0]].map(([u, y]) => (w > d ? [x + t, 0.05 + y, z - u] : [x + u, 0.05 + y, z + t]));
    };
  for (let i = 0; i < n; i++) {
    const [a, b] = [corte(i), corte(i + 1)];
    for (let k = 0; k < 5; k++) p.push(...a[k], ...b[k], ...b[k + 1], ...a[k], ...b[k + 1], ...a[k + 1]);
  }
  for (const [c, r] of [[corte(0), 0], [corte(n), 1]]) for (let k = 1; k < 5; k++) p.push(...c[0], ...c[r ? k : k + 1], ...c[r ? k + 1 : k]);
  // Las puntas toman la luz de arriba: de canto salían negras.
  const g = puntos(p),
    N = g.attributes.normal;
  for (let i = n * 30; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
  o.l.malla(g, color, VERDE);
}

/** Phoenix canariensis: fuste grueso, la "piña" bajo la copa, hojas con sus folíolos, las secas colgando y los racimos naranjas. */
function* canaria(o, x, z, h, s) {
  o.l.malla(new T.CylinderGeometry(0.3, 0.42, h, o.fino ? 9 : 4, 1, true).translate(0, h / 2, 0), 0x6d6256, { x, z });
  if (o.fino) o.l.malla(new T.SphereGeometry(0.72, 9, 4).scale(1, 1.15, 1), 0x6b5133, { x, y: h - 0.1, z });
  // Hojas: nervadura arqueada con los folíolos en punta a los dos lados. Un triángulo por folíolo (el material es de dos caras).
  const n = o.fino ? 50 : 7;
  for (const seca of o.fino ? [false, true] : [false]) {
    const p = [];
    for (let i = 0; i < (seca ? 11 : n); i++) {
      const a = i * 2.39996 + s,
        t = i / n,
        alza = seca ? -1.15 - 0.12 * (i % 3) : 1.32 - 1.95 * t ** 1.15, // las nuevas, paradas al medio; las viejas, colgando
        L = seca ? 2.3 : 3.9 + 0.13 * ((i * 7) % 5),
        cae = seca ? 0.1 : 1.1 + 0.9 * Math.cos(alza),
        [c, d] = [Math.cos(a), Math.sin(a)],
        P = (k, l, y = 0) => {
          const r = 0.25 + L * k * Math.cos(alza) + (seca ? 0 : 0.35 * k * k * Math.sin(Math.max(0, alza)));
          return [x + r * c - l * d, h + 0.3 + L * k * Math.sin(alza) - cae * k * k + y, z + r * d + l * c];
        },
        m = o.fino ? (seca ? 5 : 11) : 3;
      for (let j = 0; j < m; j++) {
        const k0 = 0.1 + (0.9 * j) / m,
          k1 = 0.1 + (0.9 * (j + 1)) / m,
          w = 0.62 * Math.sin(0.5 + 2.3 * ((j + 0.5) / m));
        for (const q of [-1, 1]) p.push(...P(k0, 0), ...P(k1, 0), ...P(k1 + 0.09, q * w, -0.3 * w));
      }
    }
    // Normales para arriba: que la copa tome la luz como un techo.
    const g = puntos(p),
      N = g.attributes.normal;
    for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.4, 0.8, N.getZ(i) * 0.4);
    o.l.malla(g, seca ? 0x7d6640 : 0x48662f, VERDE);
  }
  o.det(() => {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + s;
      o.l.malla(new T.ConeGeometry(0.34, 1.15, 5).rotateX(Math.PI).rotateZ(0), 0xc8761f, { x: x + 1.05 * Math.cos(a), y: h - 0.05, z: z + 1.05 * Math.sin(a) });
    }
  });
  yield;
}
/** Busto de bronce sobre lo que haya en `y`. */
function busto(o, x, y, z, giro, e = 1, color = 0x2f2c27) {
  const c = o.cara(x, z, giro);
  if (!o.fino) return c.geo(new T.BoxGeometry(0.5 * e, 0.85 * e, 0.3 * e).translate(0, y + 0.42 * e, 0), color);
  c.geo(new T.CylinderGeometry(0.44, 0.2, 0.46, 10).scale(e, e, 0.6 * e).translate(0, y + 0.23 * e, 0), color);
  for (const s of [-1, 1]) c.geo(new T.BoxGeometry(0.24, 0.05, 0.2).rotateZ(-s * 0.25).scale(e, e, e).translate(s * 0.34 * e, y + 0.45 * e, 0), 0x4a4231); // charreteras
  c.geo(new T.CylinderGeometry(0.1, 0.13, 0.2, 7).scale(e, e, e).translate(0, y + 0.53 * e, 0), color);
  c.geo(new T.IcosahedronGeometry(0.19, 1).scale(0.86 * e, 1.2 * e, e).translate(0, y + 0.8 * e, -0.02), color);
  c.geo(new T.BoxGeometry(0.05, 0.1, 0.08).scale(e, e, e).translate(0, y + 0.77 * e, -0.21 * e), color);
}
/** Farol de la obra de 2017: columna gris, copa de cuatro brazos y sombrero chato. */
function farolCopa(o, x, z) {
  o.det(() => {
    const c = 0x4d5257;
    o.l.malla(new T.CylinderGeometry(0.05, 0.07, 3.7, 6, 1, true).translate(0, 1.85, 0), c, { x, z });
    o.l.malla(new T.CylinderGeometry(0.3, 0.09, 0.42, 6, 1, true).translate(0, 3.88, 0), 0xdfe4e4, { x, z, mat: "luz", foco: 0.9 });
    o.l.malla(new T.CylinderGeometry(0.34, 0.36, 0.07, 8).translate(0, 4.13, 0), 0xc9cdcd, { x, z });
  });
}

/** Acuesta el modelo sobre el terreno: cada vértice sube o baja lo que el piso en ese punto. */
function* acostar(o, k) {
  let n = 0;
  for (const p of o.l.partes.values())
    for (let i = 0; i < p.pos.length; i += 3) {
      p.pos[i + 1] += k.altura(p.pos[i], p.pos[i + 2]);
      if (!(++n % 3000)) yield;
    }
  for (const c of o.l.carteles) c.y += k.altura(c.x, c.z);
}
/** Plaza General San Martín, como quedó con la obra de 2017. Medidas en escobar-plaza-datos.js; fotos en escobar.js. */
export function* plaza(o, k) {
  const GRIS = 0x8f867b,
    BORDO = 0x7d6059,
    LOSA = 0x928880,
    CREMA = 0xa5987f,
    PASTO = 0x3d5a24,
    S = SOLADO,
    // El borde de la manzana es el cordón de las cuatro calles.
    // El borde es el del cordón que hace el juego, medido con rayos sobre su malla: las calles del mapa no son del todo paralelas.
    borde = (m, n = o.fino ? 4 : 1) => {
      const x1 = 48.06 - m, x0 = -48.88 + m,
        esq = (x, z, r, a) => arco(r, a, a + 90, n, x + (a < 180 ? -r : r), z + (a % 270 ? -r : r));
      return [
        [...esq(x1, -64.4 + m, 4.2, 0), ...esq(x1, 67.2 - m, 3.7, 90), [0, 67.06 - m]],
        [...esq(x0, 66.9 - m, 2.4, 180), ...esq(x0, -65 + m, 2, 270)],
        [[0, -64.67 + m]],
      ];
    },
    manzana = borde(0.12).flat();
  piso(o, manzana, 0.1, PASTO, S.pasto, 6);
  yield;
  // Veredas: bordó en Yrigoyen, Tapia de Cruz y Asborno; en Estrada, el sendero con el canto rodado de los olmos contra el cordón.
  const banda = (f) => manzana.reduce((r, a, i) => { // recorta la manzana (convexa) contra un semiplano f(x, z) >= 0
    const b = manzana[(i + 1) % manzana.length], da = f(a), db = f(b);
    if (da >= 0) r.push(a);
    if (da >= 0 !== db >= 0) r.push([0, 1].map((e) => a[e] + ((b[e] - a[e]) * da) / (da - db)));
    return r;
  }, []);
  piso(o, banda(([x]) => -42.6 - x), 0.24, BORDO, S.gris);
  piso(o, banda(([x]) => x - 44.8), 0.24, BORDO, S.gris);
  piso(o, banda(([, z]) => -60.5 - z), 0.235, BORDO, S.gris);
  piso(o, banda(([, z]) => z - 62.4), 0.23, 0x77705f, S.grava);
  piso(o, [[-44, 59.8], [46, 59.8], [46, 62.4], [-44, 62.4]], 0.225, 0x77665c, S.gris);
  yield;
  // Explanadas de las esquinas: la de la pirámide, la de la Municipalidad, la de Eugenia Tapia de Cruz y la de Estrada e Yrigoyen.
  for (const e of [
    [[-34.2, -44.6], [-35.8, -57.4], [-35.8, -61], [-43.5, -61], [-43.5, -45.6], [-37.4, -46.8]],
    [[45, -44], [41.5, -51.2], [38.9, -51.3], [37.2, -56.8], [37.2, -61], [45, -61]],
    [[45, 53], [41.6, 57.2], [36.8, 58.6], [36.8, 62.6], [45, 62.6]],
    [[-43.5, 49.2], [-39.4, 49.2], [-37, 52], [-37, 62.6], [-43.5, 62.6]],
  ])
    piso(o, e, 0.25, BORDO, S.gris);
  const bordes = (a, b, w) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(-(b[1] - a[1]) / L) * (w / 2 + 0.06), ((b[0] - a[0]) / L) * (w / 2 + 0.06)],
      N = Math.ceil(L / 9);
    for (const s of [-1, 1]) muro(o, Array.from({ length: N + 1 }, (_, i) => [0, 1].map((e) => a[e] + ((b[e] - a[e]) * i) / N + s * n[e])), 0.12, 0, 0.21, CREMA);
  };
  SENDEROS.forEach(({ a, b, w, s }, i) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(-(b[1] - a[1]) / L) * (w / 2), ((b[0] - a[0]) / L) * (w / 2)];
    piso(o, [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], 0.175 + 0.004 * i, i < 2 ? GRIS : 0x857568, S[s]);
    o.det(() => bordes(a, b, w));
  });
  yield;
  // El centro: media luna de 18,6 m hacia la iglesia y anillo de 10,7 m del lado de Estrada, partidos por el sendero de Yrigoyen a Asborno.
  piso(o, [...arco(18.6, -94, 94, o.fino ? 36 : 14)], 0.23, LOSA, S.losa);
  piso(o, [...arco(10.7, 90, 270, o.fino ? 24 : 8), [-10.7, -1], [10.7, -1]], 0.225, LOSA, S.losa);
  yield;
  // Los bancos de hormigón que abrazan el anillo, con las siluetas de hierro blanco detrás.
  const PLOMO = 0x565b61;
  for (const s of [-1, 1]) {
    muro(o, [[s * 18.4, 1.5], [s * 10.8, 1.5]], 0.5, 0.1, 0.62, PLOMO); // el tramo recto junto al sendero
    muro(o, arco(10.95, 180 - s * 81, 180 - s * 48, o.fino ? 7 : 2), 0.5, 0.1, 0.62, PLOMO);
    muro(o, arco(10.95, 180 - s * 30, 180 - s * 9, o.fino ? 5 : 2), 0.5, 0.1, 0.62, PLOMO);
    o.det(() => {
      for (const g of [72, 57, 20]) {
        const a = ((180 - s * g) * Math.PI) / 180,
          c = o.cara(12 * Math.sin(a), -12 * Math.cos(a), 180 - s * g);
        c.geo(new T.TorusGeometry(0.78, 0.035, 3, 18).translate(0, 1.42, 0), 0xe6e8e6);
        // Cada una lleva un dibujo distinto de caños finos.
        for (const [p, q, r, t] of g > 60 ? [[-0.5, 1.2, 0.4, 1.9], [-0.4, 1.9, 0.5, 1.2], [-0.3, 1, 0.3, 1.05]] : g > 40 ? [[-0.6, 1.1, 0.1, 1.6], [0.1, 1.6, 0.6, 1.3], [-0.2, 1.9, 0.1, 1.6]] : [[0, 0.7, 0, 1.6], [0, 1.6, -0.4, 1.95], [0, 1.6, 0.4, 1.95]])
          o.barra([...c.p(p)].toSpliced(1, 0, q), [...c.p(r)].toSpliced(1, 0, t), 0.035, 0xe6e8e6);
        for (const u of [-0.72, 0.72]) o.barra([...c.p(u)].toSpliced(1, 0, 0), [...c.p(u)].toSpliced(1, 0, 1.2), 0.04, 0xe6e8e6);
      }
    });
    yield;
  }
  // Fuente: pileta redonda al medio y cuatro piletas bajas en gajo; por fuera, los canteros altos. Entre los gajos se pasa derecho.
  const AGUA = 0x23766e,
    MURO = 0xc6bba8,
    gajo = (r0, r1, q, m) => {
      // Sector entre dos rectas paralelas a los ejes, a `m` metros del centro.
      const f = (r) => Math.asin(m / r) * (180 / Math.PI);
      return [...arco(r1, q * 90 + f(r1), q * 90 + 90 - f(r1), o.fino ? 8 : 3), ...arco(r0, q * 90 + f(r0), q * 90 + 90 - f(r0), o.fino ? 6 : 2).reverse()];
    };
  for (let q = 0; q < 4; q++) {
    o.l.prisma(gajo(3.5, 5.75, q, 1.75), 0.1, 0.5, MURO, { foco: 0.2 });
    o.l.prisma(gajo(3.6, 5.5, q, 1.95), 0.42, 0.2, AGUA, { foco: 0.6 });
    o.l.prisma(gajo(5.78, 7.5, q, 1.8), 0.1, 0.22, 0x6a5a44);
    const cx = q === 0 || q === 1 ? 1 : -1,
      cz = q === 0 || q === 3 ? -1 : 1;
    o.det(() => {
      // Pastos y arbustos altos, en mechones de hojas finas que se abren.
      for (const [tono, color] of [[0, 0x55702a], [1, 0x7d8f35]]) {
        const p = [];
        for (let i = tono; i < 190; i += 2) {
          const u = (i * 0.618034) % 1, v = (i * 0.754878) % 1,
            a = ((16.5 + u * 57) * Math.PI) / 180, r = 5.95 + v * 1.4,
            [X, Z] = [cx * r * Math.sin(a), cz * r * Math.cos(a)],
            g = i * 2.4, H = 0.75 + 0.75 * ((i * 0.569) % 1), e = 0.3 + 0.3 * v, l = 0.17;
          p.push(X - l * Math.sin(g), 0.25, Z + l * Math.cos(g), X + l * Math.sin(g), 0.25, Z - l * Math.cos(g), X + e * Math.cos(g), 0.3 + H, Z + e * Math.sin(g));
        }
        const g = puntos(p), N = g.attributes.normal;
        for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.5, 0.75, N.getZ(i) * 0.5);
        o.l.malla(g, color, VERDE);
      }
      for (let i = 0; i < 6; i++) {
        const a = ((21 + i * 9.6) * Math.PI) / 180;
        mata(o, cx * 6.62 * Math.sin(a), cz * 6.62 * Math.cos(a), 0.72, 0.85, 0x3f5a22, 0.2);
      }
      // Chorro.
      o.l.malla(new T.ConeGeometry(0.1, 1.25, 6, 1, true).translate(0, 0.62, 0), 0xc4dcff, { x: cx * 3.25, y: 0.6, z: cz * 3.25, foco: 0.9 });
      o.l.malla(new T.CylinderGeometry(0.42, 0.42, 0.02, 10), 0xc6e6e4, { x: cx * 3.25, y: 0.62, z: cz * 3.25, foco: 0.7 });
    });
    yield;
  }
  o.l.cilindro(0, 0.1, 0, 3.55, 3.55, 0.78, MURO, { lados: o.fino ? 32 : 10, foco: 0.2 });
  o.l.cilindro(0, 0.8, 0, 3.16, 3.16, 0.1, AGUA, { lados: o.fino ? 32 : 10, foco: 0.6 });
  // La losa de granito que entra desde la explanada, los escalones y el pedestal negro con el busto (1944), de cara a la iglesia.
  o.l.caja(0, 0.1, -1.9, 2.3, 0.84, 5.8, 0x8d8a86);
  o.l.caja(0, 0.1, -5, 2.3, 0.5, 0.6, 0xa39d94);
  o.l.caja(0, 0.94, 0, 0.92, 0.3, 0.92, 0x26272a);
  o.l.caja(0, 1.24, 0, 0.76, 2, 0.76, 0x2b2c2f, { foco: 0.5 });
  o.l.caja(0, 3.24, 0, 0.62, 0.14, 0.62, 0x26272a);
  busto(o, 0, 3.38, 0, 0, 1.12, 0x39352c);
  for (const s of [-1, 1]) {
    // Placas inclinadas a los costados de la pileta.
    o.l.caja(s * 4, 0.1, 0, 1, 0.75, 1.5, MURO);
    o.l.malla(new T.BoxGeometry(1.1, 0.06, 1.3).rotateZ(-s * 0.5).translate(s * 4.1, 0.98, 0), 0x3a3d41);
  }
  if (o.fino) {
    o.l.cartel("AL GENERAL DON JOSÉ DE SAN MARTÍN", 0, 2.75, -0.39, 0.66, 0.16, { color: "#c9c4b4", fuente: "600 54px serif" });
    o.l.caja(0, 1.5, -0.385, 0.56, 0.5, 0.02, 0xb9b6ab);
  }
  yield;
  // Los mástiles: el grande sobre su basamento blanco y los dos chicos a los costados, delante del sendero de la iglesia.
  {
    const [x, z] = MASTIL, B = 0xe9e7e0, f = { foco: 0.5 };
    o.l.caja(x, 0.15, z, 1.75, 0.3, 1.75, B, f);
    o.l.caja(x, 0.45, z, 1.2, 1.35, 1.2, B, f);
    o.l.caja(x, 1.8, z, 1.45, 0.14, 1.45, B, f);
    o.tronco(x, 1.94, z, 1.1, 1.1, 0.6, 0.6, 0.4, B, f);
    o.bandera(x, 2.3, z, 12.7, 3.4);
    for (const [a, b] of MASTILES) {
      o.l.caja(a, 0.15, b, 0.75, 0.45, 0.75, B, f);
      o.bandera(a, 0.6, b, 6, 1.8);
    }
  }
  yield;
  for (let i = 0; i < PALMERAS.length; i++) yield* canaria(o, ...PALMERAS[i], i);
  // Los canteros alrededor de la media luna y al pie de las palmeras.
  o.det(() => {
    for (const [g0, g1] of [[10, 30], [47, 84], [-84, -47], [-30, -10]])
      for (let g = g0; g < g1; g += 4.2) mata(o, (19.5 + 0.5 * Math.sin(g)) * Math.sin((g * Math.PI) / 180), -(19.5 + 0.5 * Math.sin(g)) * Math.cos((g * Math.PI) / 180), 0.72, 0.75 + 0.15 * Math.sin(g * 3), 0x4d6b2b);
  });
  yield;
  o.det(() => {
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) mata(o, s * (12.4 + i * 0.75), 3 + 0.6 * Math.sin(i * 2.1), 0.5, 0.6, i % 2 ? 0x55702f : 0x46632a);
  });
  // Cercos podados: a los dos lados del sendero de Yrigoyen a Asborno y en los bordes de la manzana.
  const H = 0x46612b, H2 = 0x6c7a30;
  for (const [x, z, w, d, c] of [
    [-30, 2.1, 21, 0.75, H], [-30, -2.3, 21, 0.75, H2], [33.5, 2.1, 20, 0.75, H], [25.5, -2.3, 5, 0.75, H2], [35, -2.3, 3.2, 0.75, H2], [43, -2.3, 2, 0.75, H2],
    [-42, 38, 0.75, 20, H], [-42, 9, 0.75, 24, H], [-42, -20, 0.75, 22, H], [44.2, 24, 0.75, 42, H], [44.2, -23, 0.75, 38, H],
    [-20, -60, 26, 0.75, H], [18, -60, 28, 0.75, H], [-24, 55.4, 14, 0.75, H], [-6, 55.4, 11, 0.75, H], [7.5, 55.4, 8, 0.75, H], [26, 55.4, 14, 0.75, H],
  ])
    if (o.fino) seto(o, x, z, w, d, 0.72, c);
  yield;
  // Bancos: prismas de hormigón gris; los de listones de madera, en la explanada.
  o.det(() => {
    for (const [x, z, g] of BANCOS) {
      o.l.caja(x, 0.05, z, 2.1, 0.5, 0.52, 0x62666a, { giro: g });
    }
    for (const g of [36, -36, 68, -68]) {
      const c = o.cara(18.9 * Math.sin((g * Math.PI) / 180), -18.9 * Math.cos((g * Math.PI) / 180), g + 180);
      for (const u of [-0.75, 0.75]) c.caja(u, 0.1, 0.08, 0.9, -0.05, 0.5, 0x2c2e30);
      c.caja(0, 0.55, 2, 0.06, 0, 0.46, 0x7a3f22);
      c.caja(0, 0.72, 2, 0.34, -0.06, 0.06, 0x7a3f22);
    }
  });
  for (const [x, z] of FAROLES) farolCopa(o, x, z);
  yield;
  // Pasillo de los bustos: pedestales claros con el frente en rampa, de a dos, y la placa del medio.
  if (o.fino) for (const [x, z] of BUSTOS) {
    const c = o.cara(0, 0, 0);
    // El perfil en z: la rampa mira al sendero.
    c.obra.cara(x, z, 270).perfil([[-0.95, 0.1], [0.75, 0.1], [0.75, 1.3], [0.25, 1.3]].map(([u, y]) => [u, y]), -0.32, 0.64, 0xcfc7b4);
    busto(o, x, 1.3, z - 0.45, 180, 0.72);
    o.det(() => {
      for (const t of [0.35, 0.62]) o.l.malla(new T.BoxGeometry(0.36, 0.26, 0.03).rotateX(-0.79 + Math.PI), 0x33322e, { x, y: 0.1 + 1.2 * t, z: z + 0.98 - 1.2 * t });
    });
  }
  for (const x of [29.6, 40.2]) piso(o, [[x - 1.3, -3.2], [x + 1.3, -3.2], [x + 1.3, -1], [x - 1.3, -1]], 0.2, GRIS, S.gris);
  if (o.fino) o.l.caja(34.8, 0.1, -3.2, 1.6, 0.5, 1.2, 0xcfc7b4);
  o.l.caja(34.8, 0.6, -3.4, 0.7, 0.9, 0.12, 0x33322e);
  yield;
  // A la Madre (1968): figura blanca sentada con el chico en brazos, sobre su base.
  {
    const [x, z] = MADRE, B = 0xd9d6cc, c = o.cara(x, z, 180);
    o.l.caja(x, 0.05, z, 1.9, 0.5, 1.5, 0xb9b3a6);
    o.l.caja(x, 0.55, z, 1.25, 0.6, 1.1, B);
    c.geo(new T.CylinderGeometry(0.3, 0.52, 0.85, o.fino ? 9 : 5).translate(0, 1.45, -0.05), B);
    c.geo(new T.IcosahedronGeometry(0.2, o.fino ? 1 : 0).scale(0.9, 1.15, 1).translate(0, 2.05, -0.06), B);
    o.det(() => {
      c.geo(new T.BoxGeometry(0.95, 0.34, 0.6).translate(0, 1.22, -0.4), B); // la falda
      c.geo(new T.CapsuleGeometry(0.14, 0.42, 3, 7).rotateZ(1.2).translate(0.05, 1.52, -0.42), 0xe3e0d6);
      for (const s of [-1, 1]) c.geo(new T.CapsuleGeometry(0.09, 0.42, 3, 6).rotateX(0.8).rotateZ(s * 0.35).translate(s * 0.33, 1.55, -0.25), B);
    });
  }
  // Al Bombero Voluntario (2000), de resina con carga de bronce.
  {
    const [x, z] = BOMBERO;
    o.l.caja(x, 0.05, z, 1.1, 1.15, 1.1, 0xa9a59b);
    o.figura(x, 1.2, z, 1.8, 0x4c4030);
    o.det(() => o.l.malla(new T.CylinderGeometry(0.13, 0.24, 0.16, 8), 0x4c4030, { x, y: 2.95, z }));
  }
  // La fundadora, Eugenia Tapia de Cruz (1960), en el triángulo de la esquina de la avenida y Asborno, con el cartel de la plaza.
  {
    const [x, z] = EUGENIA;
    piso(o, [[38.9, -46.4], [41.5, -51.2], [45, -48.8], [45, -43.9]], 0.27, 0xb3a28a, S.gris);
    o.l.caja(x, 0.1, z, 0.62, 2, 0.62, 0xe2ded2);
    busto(o, x, 2.1, z, 40, 0.85);
    o.det(() => { for (const y of [0.6, 1.05, 1.5]) o.cara(x, z, 40).placa(0, y, 0.36, 0.3, 0.45, 0x35332e); });
    const c = o.cara(42.6, -48.4, 40);
    c.caja(0, 0.15, 2.1, 1.35, -0.12, 0.24, 0x4f5357);
    c.caja(0.12, 0.32, 1.6, 1.05, 0.12, 0.05, 0xeceae4);
    const [a, b] = c.p(0.12, 0.2);
    if (o.fino) o.l.cartel("PLAZA GENERAL SAN MARTÍN", a, 1.02, b, 1.5, 0.34, { giro: 40, color: "#3c4043", fuente: "800 84px sans-serif", luz: 0.1 });
    o.det(() => { for (let i = 0; i < 7; i++) mata(o, 39.6 + i * 0.75, -46.6 - (i % 2) * 0.5 - i * 0.12, 0.35, 0.5, i % 2 ? 0x55702f : 0x8a3d4a, 0.15); });
  }
  yield;
  // El banco solar de la esquina de la Municipalidad: cuatro caños, el techo con los paneles y el asiento.
  {
    const [x, z] = GARITA, g = 128, c = o.cara(x, z, g);
    for (const u of [-1.25, 1.25]) for (const d of [-0.5, 0.5]) { const p = c.p(u, d); o.barra([p[0], 0.15, p[1]], [p[0], 2.5, p[1]], 0.07, 0x9ca1a4); }
    c.geo(new T.BoxGeometry(2.9, 0.08, 1.7).rotateX(0.16).translate(0, 2.58, 0), 0x1f2c44);
    c.caja(0, 0.45, 2.3, 0.08, -0.25, 0.5, 0xb9bcba);
    c.caja(0, 0.75, 2.3, 0.3, -0.32, 0.06, 0xb9bcba);
  }
  // Cordón: amarillo en Estrada y Asborno, gris en la avenida; en Yrigoyen no hay: la vereda baja al ras y la cuidan los bolardos.
  o.det(() => {
    const tramo = (l, color, ancho = 0.24, h = 0.27) => {
      for (let i = 1; i < l.length; i++) {
        const [a, b] = [l[i - 1], l[i]],
          n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9);
        muro(o, Array.from({ length: n + 1 }, (_, j) => [0, 1].map((e) => a[e] + ((b[e] - a[e]) * j) / n)), ancho, -0.35, 0.35 + h, color);
      }
    };
    const [amarillo, yrigoyen, tapia] = borde(0.11);
    tramo([...amarillo, yrigoyen[0]], 0xb98d2a);
    tramo([yrigoyen.at(-1), ...tapia, amarillo[0]], 0x9f9a8f);
    tramo(borde(0.24)[1], 0x8f867b, 0.5, 0.23);
  });
  yield;
  o.det(() => {
    for (const [x, z] of BOLARDOS) o.l.torno(x, 0.08, z, [[0.13, 0], [0.12, 0.52], [0.08, 0.7], [0, 0.76]], 0xaaa69c, { lados: 6 });
  });
  yield;
  yield* acostar(o, k); // en esta cuadra el terreno cae unos 60 cm
}

/** La esquina de Estrada e Yrigoyen, enfrente de la plaza: la heladería blanca con el friso de cañas, sus toldos y los dos locales de al lado. */
export function* esquina(o, k) {
  const B = 0xd9d6cc, CANA = 0x8a6238, X = 9.5, Z = 14.5, H = 5.5;
  o.l.prisma([[X, -13.5], [X, Z - 2.6], [X - 2.6, Z], [-3, Z], [-3, -13.5]], 0, H, B);
  o.l.caja(-6.5, 0, 8.5, 7, 6.9, 12, 0xdcdad2);
  o.l.caja(-12.2, 0, 8.5, 4.4, 6.6, 12, 0xc0a062);
  o.l.caja(3.6, H, 8, 1.6, 1.5, 1.6, 0x7b5a3c); // el tanque
  yield;
  const yr = o.cara(X, 0, 90), och = o.cara(X - 1.3, Z - 1.3, 135), es = o.cara(0, Z, 180), L = Math.hypot(2.6, 2.6);
  // En `yr`, u crece hacia la esquina o se aleja de ella según el giro: se resuelve mirando dónde cae.
  const q = yr.p(1)[1] > 0 ? 1 : -1, e = es.p(1)[0] > 0 ? 1 : -1;
  yr.caja(q * 5.4, 3.55, 13, 1.45, 0, 0.16, CANA);
  och.caja(0, 3.55, L + 0.2, 1.45, 0, 0.16, CANA);
  es.caja(e * 2.4, 3.55, 9, 1.45, 0, 0.16, CANA);
  if (!o.fino) return;
  // La vereda, de la misma baldosa que la plaza y al ras de la calle, con sus bolardos.
  piso(o, [[9.4, -13.5], [13.9, -13.5], [13.9, 17], [12, 19.4], [9.4, 19.4]], 0.24, 0x7d6059, SOLADO.gris);
  piso(o, [[-14.4, 14.4], [9.4, 14.4], [9.4, 19.4], [-14.4, 19.4]], 0.24, 0x7d6059, SOLADO.gris);
  yield* acostar(o, k);
  o.det(() => {
    for (const [x, z] of BOLARDOS_ESQUINA) o.l.torno(x, 0.05, z, [[0.13, 0], [0.12, 0.52], [0.08, 0.7], [0, 0.76]], 0xaaa69c, { lados: 6 });
    // Cañas del friso, una por una a la vista.
    for (const [c, a, b] of [[yr, q * 5.4 - 6.4, 13], [och, -L / 2, L], [es, e * 2.4 - 4.4, 9]])
      for (let u = 0.15; u < b; u += 0.34) c.caja(a + u, 3.55, 0.05, 1.42, 0.16, 0.05, 0x6a4826);
    och.caja(0, 0, 1.5, 2.9, 0, 0.08, 0x7a4c22);
    for (const s of [-1, 1]) och.caja(s * 0.36, 0.9, 0.52, 1.5, 0.08, 0.03, 0x2b3034, { mat: "vidrio", foco: 0.5 });
    es.caja(e * 4.6, 0.7, 1.7, 2.4, 0, 0.08, 0x7a4c22);
    es.caja(e * 4.6, 0.85, 1.4, 2.1, 0.08, 0.03, 0x2b3034, { mat: "vidrio", foco: 0.5 });
    for (const u of [9.6, 5.6, 1.6]) {
      yr.caja(q * u, 0.35, 3, 2.7, 0, 0.06, 0x2b3034, { mat: "vidrio", foco: 0.6 });
      const c = yr.p(q * u, 0.9);
      o.l.malla(new T.BoxGeometry(1.9, 0.05, 3.5).rotateZ(-0.32), 0x33343a, { x: c[0], y: 3.15, z: c[1] });
    }
    for (const u of [-3, -8.5]) {
      yr.caja(q * u, 0.3, 3.6, 2.6, 0, 0.06, 0x2b3034, { mat: "vidrio", foco: 0.5 });
      yr.caja(q * u, 3.2, 4.4, 0.8, 0, 0.1, u < -5 ? 0x2f5f8a : 0x9c3a2a);
    }
    const a = o.cara(-6.5, Z, 180), b = o.cara(-12.2, Z, 180);
    a.caja(0, 0.2, 5.6, 2.5, 0, 0.06, 0x2b3034, { mat: "vidrio", foco: 0.5 });
    a.caja(0, 2.8, 5.8, 0.85, 0, 0.14, 0xd0a020);
    a.caja(0, 4.6, 2.6, 0.9, 0, 0.05, 0x2b3034, { mat: "vidrio", foco: 0.3 });
    b.caja(0, 0.2, 3.2, 2.4, 0, 0.06, 0x2b3034, { mat: "vidrio", foco: 0.5 });
    b.caja(0, 2.75, 3.6, 0.7, 0, 0.14, 0x8a2f24);
    b.caja(0, 4.5, 1.8, 0.9, 0, 0.05, 0x2b3034, { mat: "vidrio", foco: 0.3 });
    for (const [c, u, l] of [[yr, 0.35, 25], [a, 0, 7], [b, 0, 4.4]]) c.caja(c === yr ? q * -0.8 : u, c === yr ? H - 0.35 : 6.3, l, 0.25, 0, 0.18, B);
  });
  const [x, z] = och.p(0, 0.24);
  o.l.cartel("HELADOS", x, 4.3, z, 2.6, 0.62, { giro: 135, color: "#f3ead6", fuente: "700 96px sans-serif", luz: 0.6 });
}

/** Pirámide de Mayo de 7 m, blanca, sobre base cuadrada con bancos en las esquinas. */
export function* piramide(o) {
  const B = 0xeceae2,
    f = { foco: 0.7 };
  o.l.caja(0, 0, 0, 2.3, 0.45, 2.3, B, f);
  o.l.caja(0, 0.45, 0, 1.75, 1.75, 1.75, B, f);
  o.l.caja(0, 2.2, 0, 2.15, 0.16, 2.15, 0xf4f2ea, f);
  o.l.caja(0, 2.36, 0, 1.75, 0.22, 1.75, B, f);
  o.tronco(0, 2.58, 0, 1.6, 1.6, 1.16, 1.16, 0.55, B, f);
  o.l.caja(0, 3.13, 0, 1.18, 0.4, 1.18, B, f);
  o.tronco(0, 3.53, 0, 1.06, 1.06, 0.54, 0.54, 2.5, B, f);
  o.l.caja(0, 6.03, 0, 0.34, 0.14, 0.34, B, f);
  o.figura(0, 6.17, 0, 1.15, 0xe4e1d8, f);
  yield;
  o.det(() => {
    for (const [x, z] of [[-1.35, -1.35], [1.35, -1.35], [1.35, 1.35], [-1.35, 1.35]]) {
      o.l.caja(x, 0, z, 0.34, 0.62, 0.34, B);
      o.l.caja(x, 0.62, z, 0.44, 0.1, 0.44, B);
    }
    for (const g of [0, 90, 180, 270]) {
      const c = o.cara(0, 0, g);
      c.caja(0, 0.42, 2.4, 0.12, 0.95, 0.42, B);
      c.placa(0, 0.75, 1.35, 1.2, 0.89, 0xdedbd1); // panel hundido
      c.geo(new T.CircleGeometry(0.2, 10).scale(0.8, 1.1, 1).rotateY(Math.PI).translate(0, 1.4, -0.91), 0x8c7740);
      // Sol naciente en dos caras y corona de laureles en las otras.
      if (g % 180) c.geo(new T.RingGeometry(0.15, 0.21, 10).rotateY(Math.PI).translate(0, 4.1, -0.47), 0x4a4334);
      else for (let i = 0; i < 7; i++) c.geo(new T.PlaneGeometry(0.055, 0.5).translate(0, 0.32, 0).rotateZ((i - 3) * 0.33).rotateY(Math.PI).translate(0, 3.6, -0.53), 0x8f763c);
    }
  });
  if (o.fino) o.l.cartel("25 MAYO 1810", 0, 3.33, -0.6, 1.08, 0.24, { color: "#3a3630", fuente: "600 80px serif" });
}

/** La parroquia: nave de 12,7 × 47,5 m y torre al medio del frente con aguja de hormigón. */
export function* parroquia(o) {
  const S = 0xcfc9b8,
    S2 = 0xdcd7c8,
    F = -23.7, // el frente
    c = o.cara(0, F, 0),
    T0 = 2.45; // media torre
  // Nave con techo a dos aguas de chapa gris y ábside.
  o.l.caja(0, 0, 0.8, 11.6, 10.2, 44.4, S);
  o.dosAguas(0, 10.2, 1.3, 12.3, 4.1, 43.6, 0x7d8789);
  o.l.cilindro(0, 0, 22.4, 3.9, 3.9, 9, S, { lados: o.fino ? 10 : 6 });
  yield;
  // Frente: hastial más alto que el techo, con hombros y contrafuertes.
  c.perfil([[-6.35, 0], [6.35, 0], [6.35, 11.9], [T0, 15.6], [-T0, 15.6], [-6.35, 11.9]], -0.9, 0.9, S, { foco: 0.6 });
  for (const s of [-1, 1]) {
    c.caja(s * 5.95, 0, 0.8, 11.4, 0, 0.45, S2, { foco: 0.6 });
    // Cornisa inclinada del hastial.
    const a = [s * 6.75, 11.5],
      b = [s * T0, 15.35],
      q = [a, b, [b[0], b[1] + 0.62], [a[0], a[1] + 0.62]];
    c.perfil(s > 0 ? q : [...q].reverse(), 0, 0.42, S2, { foco: 0.6 });
    o.det(() => {
      for (let i = 1; i < 9; i++) c.caja(s * (6.3 - i * 0.42), 11.35 + i * 0.378, 0.18, 0.34, 0, 0.3, S2);
      // Ventana ojival con guardapolvo en punta.
      const oj = (w, h, y) => [[s * 4.05 - w, y], [s * 4.05 + w, y], [s * 4.05 + w, y + h], [s * 4.05, y + h + w * 1.6], [s * 4.05 - w, y + h]];
      c.chapa(oj(0.62, 3.3, 6), 0.05, S2);
      c.chapa(oj(0.36, 2.9, 6.2), 0.09, 0x2b3034, { mat: "vidrio", foco: 0.35 });
      for (const t of [-1, 1]) {
        const g = [[s * 4.05, 10.7], [s * 4.05, 10.35], [s * 4.05 + t * 0.95, 9.4], [s * 4.05 + t * 0.95, 9.75]];
        c.perfil(t < 0 ? g : [...g].reverse(), 0, 0.3, S2);
      }
    });
  }
  yield;
  // Torre: cuerpo bajo, campanario más angosto y aguja.
  const tz = F + 1.7;
  o.l.caja(0, 0, tz, T0 * 2, 17.2, 4.9, S, { foco: 0.75 });
  o.l.caja(0, 9, tz, T0 * 2 + 0.3, 0.3, 5.2, S2, { foco: 0.75 });
  o.l.caja(0, 17.1, tz, T0 * 2 + 0.7, 0.45, 5.5, S2, { foco: 0.75 });
  o.l.caja(0, 17.5, tz, 4.1, 6.3, 4.1, S, { foco: 0.85 });
  o.l.caja(0, 22.2, tz, 4.45, 0.25, 4.45, S2, { foco: 0.85 });
  o.l.caja(0, 23.7, tz, 4.6, 0.45, 4.6, S2, { foco: 0.85 });
  o.l.caja(0, 24.1, tz, 3.7, 0.9, 3.7, S, { foco: 0.85 });
  o.l.malla(new T.CylinderGeometry(0.22, 1.85, 5.6, o.fino ? 8 : 6).translate(0, 2.8, 0), 0xc6c0b0, { y: 24.9, z: tz, foco: 0.9 });
  o.l.caja(0, 30.4, tz, 0.55, 0.3, 0.55, S2);
  o.barra([0, 30.6, tz], [0, 32, tz], 0.09, 0x55544e);
  o.barra([-0.4, 31.5, tz], [0.4, 31.5, tz], 0.09, 0x55544e);
  for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) {
    o.l.caja(x, 24.1, tz + z, 0.42, 0.9, 0.42, S2);
    o.tronco(x, 25, tz + z, 0.42, 0.42, 0.02, 0.02, 0.9, S2);
  }
  yield;
  const t = o.cara(0, F, 0),
    fr = 0.76; // la torre sale 76 cm del hastial
  // Rosetón de cuatro lóbulos.
  t.geo(new T.CircleGeometry(1.45, o.fino ? 24 : 8).rotateY(Math.PI).translate(0, 13.9, -fr - 0.03), S2, { foco: 0.7 });
  t.geo(new T.CircleGeometry(1.08, o.fino ? 20 : 8).rotateY(Math.PI).translate(0, 13.9, -fr - 0.06), 0x262b2f);
  o.det(() => {
    for (let i = 0; i < 4; i++) t.geo(new T.RingGeometry(0.36, 0.45, 12).rotateY(Math.PI).translate(0.46 * Math.cos(i * 1.571), 13.9 + 0.46 * Math.sin(i * 1.571), -fr - 0.09), S2);
    t.geo(new T.RingGeometry(1.4, 1.62, 24).rotateY(Math.PI).translate(0, 13.9, -fr - 0.1), 0xe4dfd1);
    for (const [u, y] of [[-1.2, 11.3], [1.2, 11.3], [-1.2, 16.2], [1.2, 16.2]]) t.geo(new T.CircleGeometry(0.17, 6).rotateY(Math.PI).translate(u, y, -fr - 0.05), 0x6d8a70);
  });
  // Campanario: vano con celosía y reloj arriba, en las tres caras que se ven.
  for (const g of [0, 90, 270]) {
    const b = o.cara(0, tz, g);
    b.ventana(0, 18.2, 1.25, 2.7, { arco: true, marco: S2, vidrio: 0x2c2b29, d: 2.06, prende: 0.1 });
    o.det(() => {
      for (let i = 0; i < 6; i++) b.placa(0, 18.4 + i * 0.32, 1.1, 0.07, 2.19, 0x54514a);
    });
    if (!g) reloj(b, 0, 22.95, 0.52, 2.27);
  }
  yield;
  // Portal con gablete, puerta ojival y santos a los costados.
  t.perfil([[-2.1, 0], [2.1, 0], [2.1, 6.3], [0, 8.7], [-2.1, 6.3]], fr, 0.5, S2, { foco: 0.7 });
  const ojiva = (w, h) => [[-w, 0.2], [w, 0.2], [w, h], [w * 0.62, h + w * 0.95], [0, h + w * 1.6], [-w * 0.62, h + w * 0.95], [-w, h]];
  t.chapa(ojiva(1.5, 4), fr + 0.53, 0xb9b3a2);
  t.chapa(ojiva(1.15, 3.9), fr + 0.56, 0xd2ccbc);
  t.placa(0, 0.2, 1.7, 3.9, fr + 0.6, 0x241c17);
  o.det(() => {
    t.geo(new T.CircleGeometry(0.42, 12).rotateY(Math.PI).translate(0, 4.75, -fr - 0.62), 0xe7e2d5);
    for (const s of [-1, 1]) {
      t.placa(s * 0.98, 0.2, 0.34, 3.8, fr + 0.62, 0x6b4a30);
      const [x, z] = t.p(s * 1.85, fr + 0.3);
      o.figura(x, 6.6, z, 1.25, 0xbdb7a6);
    }
    o.barra([0, 8.6, F - fr - 0.3], [0, 10.2, F - fr - 0.3], 0.07, 0x4b4a45);
    o.barra([-0.42, 9.7, F - fr - 0.3], [0.42, 9.7, F - fr - 0.3], 0.07, 0x4b4a45);
    for (let i = 0; i < 2; i++) t.caja(0, 0, 4.4 - i * 0.6, 0.18 * (i + 1) - 0.02, fr + 0.4, 0.75 - i * 0.35, 0xa8a294);
  });
  yield;
  // Reja del atrio, negra, con la entrada al medio.
  o.det(() => {
    for (const s of [-1, 1]) {
      for (const h of [0.25, 1.75]) o.barra([s * 1.6, h, F - 2.4], [s * 6.3, h, F - 2.4], 0.05, 0x1c1e20);
      for (let i = 0; i <= 18; i++) o.barra([s * (1.6 + i * 0.26), 0.05, F - 2.4], [s * (1.6 + i * 0.26), i % 6 ? 1.95 : 2.4, F - 2.4], i % 6 ? 0.03 : 0.08, 0x1c1e20);
    }
  });
  // Laterales: ventanas ojivales entre contrafuertes.
  for (const g of [90, 270]) {
    const l = o.cara(0, 1.2, g);
    for (let i = 0; i < 8; i++) {
      const u = -18 + i * 5.2;
      l.caja(u - 2.6, 0, 0.6, 8.4, 5.8, 0.4, S2);
      l.chapa([[u - 0.5, 3.6], [u + 0.5, 3.6], [u + 0.5, 7], [u, 7.9], [u - 0.5, 7]], 5.86, 0x2f353a, { mat: "vidrio", foco: 0.3 });
    }
  }
}

/** Municipalidad (Salamone, 1938): torre con reloj en la ochava y dos alas a 86° una de otra. */
export function* municipalidad(o) {
  const G = 0xa39887,
    G2 = 0xb1a695,
    f = { foco: 0.5 },
    piso = 9.4;
  // Alas sobre las dos calles: 17 m de dos plantas y el resto de una.
  for (const s of [-1, 1]) {
    const c = o.cara(s * 3.4, -7.8, s > 0 ? 43 : 317), // plano de la vereda
      u = (a) => s * a,
      caja = (a, b, h, color) => c.caja(u((a + b) / 2), 0, b - a, h, -11, 11, color, f);
    caja(0, 17.4, piso, G);
    caja(17.4, 35.6, 6, G);
    c.caja(u(8.7), piso - 0.4, 17.5, 0.4, 0, 0.14, G2, f);
    c.caja(u(26.5), 5.7, 18.2, 0.3, 0, 0.14, G2, f);
    c.caja(u(17.8), 0, 35.6, 0.7, 0, 0.12, 0x8b8174);
    yield;
    // Ventanas altas en dos filas, con pilastras finas entre medio.
    for (let i = 0; i < 5; i++) {
      const a = 2.5 + i * 3.1;
      for (const [y, h] of [[1.7, 2.5], [5.6, 2]]) {
        c.placa(u(a), y - 0.1, 1.4, h + 0.2, 0.02, 0x7d7466);
        c.placa(u(a), y, 1.1, h, 0.05, 0x2a3036, { mat: "vidrio", foco: i % 2 ? 0.5 : 0.1 });
      }
      o.det(() => {
        for (const d of [-0.18, 0.18]) c.caja(u(a + 1.55 + d), 0.7, 0.16, piso - 1.1, 0, 0.13, G2, f);
      });
    }
    for (let i = 0; i < 4; i++) c.ventana(u(19.8 + i * 4.5), 1.7, 1.1, 2.6, { vidrio: 0x2a3036, marco: 0x7d7466, prende: 0.3 });
    yield;
  }
  // Ochava: cuerpo de la torre escalonado, con la nervadura del medio y el reloj.
  o.l.caja(0, 0, -2.2, 9.4, 10.6, 9, G, f);
  o.l.caja(0, 0, -2.6, 6.7, 18.9, 6.4, G, { foco: 0.8 });
  o.l.caja(0, 18.8, -2.6, 5.3, 3.3, 5, G, { foco: 0.8 });
  o.l.caja(0, 0, -5.85, 2.1, 22.3, 0.5, G2, { foco: 0.8 });
  o.l.caja(0, 22, -2.6, 2.1, 0.45, 5.4, G2);
  o.det(() => {
    for (const s of [-1, 1]) {
      o.l.caja(s * 1.5, 0, -5.9, 0.5, 18.9, 0.3, 0x978c7b, { foco: 0.7 });
      o.l.caja(s * 2.55, 18.9, -2.6, 0.3, 3.4, 5.1, G2);
    }
  });
  const c = o.cara(0, -6.1, 0);
  c.caja(0, 15.6, 2.4, 2.4, -0.2, 0.25, G2);
  reloj(c, 0, 16.8, 1.06, 0.08, { marco: 0x1c2433 });
  yield;
  // Pórtico de entrada: losa quebrada con las letras, balcón con baranda, dos pilares y la escalinata.
  const planta = (m, z) => [[-5.1 - m, z + 3.4], [-3.6 - m * 0.8, z], [3.6 + m * 0.8, z], [5.1 + m, z + 3.4]];
  o.l.prisma(planta(0, -10.2), 4.05, 1.75, G2, { foco: 0.8 });
  for (let i = 0; i < 3; i++) o.l.prisma(planta(0.8 - i * 0.35, -11.2 + i * 0.35), 0, 0.17 * (i + 1), 0x7a756b);
  for (const s of [-1, 1]) o.l.caja(s * 3, 0.5, -9.3, 1, 3.6, 1, G2, { foco: 1 });
  c.placa(0, 0.5, 5, 3.4, 0.62, 0x877c6d);
  c.placa(0, 0.5, 2.5, 2.9, 0.66, 0xe8e6e0);
  o.det(() => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.placa(s * (0.3 + i * 0.32), 1, 0.2, 2.2, 0.69, 0x20252a, { mat: "vidrio", foco: 0.8 });
    for (const y of [6.3, 6.75]) {
      o.barra([-3.5, y, -10], [3.5, y, -10], 0.05, 0x7c7f80);
      for (const s of [-1, 1]) o.barra([s * 3.5, y, -10], [s * 4.9, y, -7], 0.05, 0x7c7f80);
    }
    for (let i = 0; i < 6; i++) o.barra([-3.5 + i * 1.4, 5.8, -10], [-3.5 + i * 1.4, 6.75, -10], 0.05, 0x7c7f80);
    c.placa(0, 6, 1.1, 2.4, 0.3, 0x28323c, { mat: "vidrio", foco: 0.6 });
    c.caja(0, 8.6, 2.2, 0.22, 0.2, 0.7, G2);
  });
  if (!o.fino) return;
  o.l.cartel("MUNICIPALIDAD", 0, 5.2, -10.24, 6, 0.78, { color: "#746a5b", fuente: "800 100px sans-serif", luz: 0.1 });
  o.l.cartel("DE ESCOBAR", 0, 4.52, -10.24, 3.2, 0.5, { color: "#746a5b", fuente: "800 88px sans-serif", luz: 0.1 });
  o.bandera(4.1, 5.8, -9, 5.4, 1.5);
  o.bandera(-4.1, 5.8, -9, 5.4, 1.5);
}

/** Estación del FC Mitre: 38 m de ladrillo revocado con teja, galería al andén sobre postes y el nombre en el hastial. */
export function* estacion(o) {
  const M = 0xe4dcc4,
    Z = 0x6f7672,
    teja = 0x74503f,
    L = 38;
  o.l.caja(0, 0, 0.4, L + 1.6, 0.25, 7.6, 0x9d978b);
  o.l.caja(0, 0.25, 1.6, L, 3.6, 5.2, M);
  o.l.caja(0, 0.25, 1.6, L + 0.06, 0.7, 5.26, Z);
  // Techo de dos aguas: la del andén sigue sobre la galería.
  const c = o.cara(0, 0, 90),
    techo = [[-3.6, 2.95], [1.6, 7], [4.6, 3.7]];
  c.perfil([[-1, 3.85], [4.2, 3.85], [1.6, 6.9]], -L / 2, L, M);
  for (const [a, b] of [[techo[0], techo[1]], [techo[1], techo[2]]]) c.perfil([a, b, [b[0], b[1] + 0.16], [a[0], a[1] + 0.16]], -L / 2 - 0.5, L + 1, teja);
  yield;
  const an = o.cara(0, -1, 0);
  for (let i = 0; i < 9; i++) {
    const u = -L / 2 + 0.6 + (i * (L - 1.2)) / 8;
    o.barra([u, 0.25, -3.1], [u, 3.4, -3.1], 0.16, 0x4b5452);
    o.det(() => o.barra([u, 2.6, -3.1], [u, 3.5, -2.1], 0.1, 0x4b5452));
    if (i < 8) {
      const v = u + (L - 1.2) / 16;
      if (i % 2) an.ventana(v, 1.2, 1.1, 1.9, { marco: 0xf2eee0, vidrio: 0x39424a, prende: 0.6 });
      else an.placa(v, 0.25, 1.3, 2.75, 0.05, 0x3f4f4a);
      const t = o.cara(0, 4.2, 180);
      if (i % 2) t.placa(v, 0.25, 1.3, 2.75, 0.05, 0x3f4f4a);
      else t.ventana(v, 1.2, 1.1, 1.9, { marco: 0xf2eee0, vidrio: 0x39424a, prende: 0.5 });
    }
  }
  o.barra([-L / 2, 3.35, -3.1], [L / 2, 3.35, -3.1], 0.16, 0x4b5452);
  yield;
  for (const [g, x] of [[90, L / 2], [270, -L / 2]]) {
    const h = o.cara(x, 1.6, g);
    h.placa(0, 0.25, 2.4, 2.9, 0.05, 0x6c4a34);
    o.l.cartel && o.fino && o.l.cartel("ESCOBAR", ...((p) => [p[0], 4.2, p[1]])(h.p(0, 0.12)), 2.6, 0.5, { giro: g, color: "#f4f4f0", fondo: "#1e2224", fuente: "700 88px sans-serif" });
    o.det(() => {
      // Tapacantos de madera del hastial.
      const s = g === 90 ? 1 : -1;
      for (const [a, b] of [[techo[0], techo[1]], [techo[1], techo[2]]]) o.barra([x + s * 0.55, a[1], a[0]], [x + s * 0.55, b[1], b[0]], 0.2, 0xd9d4c4);
    });
  }
  for (const [x, z] of [[-9, 2.4], [8, 2.4]]) o.l.caja(x, 5.4, z, 0.7, 1.4, 0.7, 0x9a6a52);
  o.det(() => {
    for (const x of [-12, -4, 5, 13]) banco(o, x, -1.5, 0);
  });
}

/** Locomotora de vapor 907 (Robert Stephenson), tanque, negra con el paragolpes rojo, sobre un tramo de vía. */
export function* locomotora(o) {
  const N = 0x2c2e31,
    N2 = 0x3b3e42,
    R = 0xb5232b,
    y = 0.35;
  o.l.caja(0, 0, 0, 3.4, 0.16, 14.4, 0x7c7468);
  o.det(() => {
    for (let i = 0; i < 18; i++) o.l.caja(0, 0.14, -6.8 + i * 0.8, 2.6, 0.12, 0.24, 0x4b3c2f);
  });
  for (const x of [-0.84, 0.84]) o.l.caja(x, 0.24, 0, 0.08, 0.13, 14.2, 0x77604f);
  yield;
  o.l.caja(0, y + 0.75, 0.2, 2, 0.45, 10.4, N);
  // Ruedas: guía, tres motrices y trasera.
  for (const s of [-1, 1]) {
    for (const [z, r] of [[-4, 0.45], [-2.3, 0.66], [-0.7, 0.66], [0.9, 0.66], [3.6, 0.48]])
      o.l.malla(new T.CylinderGeometry(r, r, 0.16, o.fino ? 14 : 6).rotateZ(Math.PI / 2), N2, { x: s * 0.88, y: y + r, z });
    o.det(() => o.barra([s * 1.02, y + 0.6, -2.3], [s * 1.02, y + 0.6, 0.9], 0.12, 0x7d7f80));
    o.l.malla(new T.CylinderGeometry(0.34, 0.34, 1.1, o.fino ? 10 : 5).rotateX(Math.PI / 2), N, { x: s * 1.05, y: y + 0.75, z: -3.6 });
    o.l.caja(s * 1.15, y + 1.2, -0.2, 0.55, 1.3, 5.2, N); // tanques
    yield;
  }
  // Caldera con la puerta de la caja de humo, chimenea, domo y casilla.
  o.l.malla(new T.CylinderGeometry(0.72, 0.72, 6.4, o.fino ? 18 : 8).rotateX(Math.PI / 2), N, { y: y + 2.05, z: -1.7 });
  o.l.malla(new T.CylinderGeometry(0.78, 0.78, 1.2, o.fino ? 18 : 8).rotateX(Math.PI / 2), N2, { y: y + 2.05, z: -4.4 });
  o.l.torno(0, y + 2.65, -4.4, [[0.3, 0], [0.22, 0.2], [0.24, 1.15], [0.36, 1.27], [0.36, 1.4], [0, 1.4]], N, { lados: o.fino ? 14 : 6 });
  o.l.torno(0, y + 2.7, -1.9, [[0.42, 0], [0.38, 0.75], [0.26, 1], [0, 1.08]], N, { lados: o.fino ? 14 : 6 });
  o.l.caja(0, y + 1.2, 2.6, 2.6, 2, 2.2, N);
  o.l.malla(new T.CylinderGeometry(1.95, 1.95, 2.8, o.fino ? 10 : 5, 1, false, -0.75, 1.5).rotateX(-Math.PI / 2), N2, { y: y + 1.62, z: 2.6 });
  o.l.caja(0, y + 1.2, 4.5, 2.5, 1.25, 1.7, N);
  yield;
  o.l.caja(0, y + 0.55, -5.25, 2.6, 0.55, 0.16, R);
  o.l.caja(0, y + 0.55, 5.45, 2.6, 0.5, 0.16, R);
  if (!o.fino) return;
  o.l.caja(0, y + 2.85, -5.05, 0.5, 0.62, 0.4, N); // farol
  o.cara(0, -5.25, 0).geo(new T.RingGeometry(0.15, 0.21, 12).rotateY(Math.PI).translate(0, y + 3.2, -0.02), 0xd8d8d4);
  const c = o.cara(0, -5, 0);
  c.geo(new T.CylinderGeometry(0.56, 0.62, 0.1, 18).rotateX(Math.PI / 2).translate(0, y + 2.05, -0.05), 0x222427);
  c.geo(new T.RingGeometry(0.14, 0.2, 12).rotateY(Math.PI).translate(0, y + 2.05, -0.13), 0xd8d8d4);
  for (const h of [-0.3, 0.3]) c.caja(-0.3, y + 2.02 + h, 0.75, 0.06, 0.1, 0.03, 0xd8d8d4);
  c.geo(new T.CircleGeometry(0.3, 14).scale(1, 0.6, 1).rotateY(Math.PI).translate(0, y + 2.72, -0.06), R);
  for (const s of [-1, 1]) {
    o.l.malla(new T.CylinderGeometry(0.2, 0.12, 0.45, 10).rotateX(-Math.PI / 2), 0xe6e4de, { x: s * 0.85, y: y + 0.85, z: -5.5 });
    o.cara(0, 2.6, s * 90).placa(0, y + 2.1, 0.9, 0.7, 1.31, 0x0e0f10);
    cerco(o, s * 2.1, 0, 0.5, 13, 0.7);
  }
  o.l.cartel("907", 0, y + 2.73, -5.09, 0.4, 0.22, { color: "#ffffff", fuente: "800 100px sans-serif" });
}
