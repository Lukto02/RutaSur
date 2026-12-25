// El interior del auto propio: una malla armada con las medidas de la cabina de cada modelo (cabinaDe, cine-autos.js) y recortada contra su
// chapa, con el conductor. Un solo dibujo: es una SkinnedMesh de huesos rígidos (0 lo fijo, 1 el volante, el resto la persona). Va colgada de
// `car.userData.body`, en sus ejes: adelante -z, la derecha +x, el piso en y = 0.
import * as T from "three";
import { ABERTURAS, dentro } from "./aberturas.js";
import { burlete, medio, parante as forroParante, trasero, zocalo } from "./parante.js";
import { de, Malla, marco4, MAT, suave, V as V3 } from "./interior-malla.js";
import { pintura, U } from "./interior-material.js";
import { corre, luzDeCabina } from "./interior-luz.js";
import { ICONOS, lamina, LUGAR } from "./lamina.js";
import { mano, MUNECA } from "./manos.js";
import { agujas, costura, palanca, tablero, tableroDe, volanteDe } from "./tableros.js";

const V = (x = 0, y = 0, z = 0) => V3(x, y, z);
export const HUESO = { fijo: 0, volante: 1, tronco: 2, cabeza: 3, brazoI: 4, brazoD: 5, anteI: 6, anteD: 7, manoI: 8, manoD: 9, piernas: 10, agujaV: 11, agujaR: 12, palanca: 13, colgante: 14, puertaI: 15, puertaD: 16, flechaI: 17, flechaD: 18, acelerador: 19, freno: 20, embrague: 21 };
const HUESOS = 22,
  DE_PUERTA = (h) => h === 15 || h === 16;
const NEGRO = de(MAT.plastico, 0x26282b),
  OSCURO = de(MAT.plastico, 0x33353a),
  GRIS = de(MAT.satinado, 0x6d7074),
  HONDO = de(MAT.goma, 0x0a0b0c),
  CROMO = de(MAT.metal, 0xc4c7cb),
  PIEL = 0xb07d61;
const { tela, cuerina, plastico, satinado, goma, alfombra, ropa, techo } = MAT;

/** Por dónde pasa la chapa: lado(y, z) = el |x| de adentro; techo(x, z) = la altura (el techo, el parabrisas, el torpedo). */
export const limites = (g, c) => corre(limita(g, c));
function* limita(g, c) {
  const N = 128,
    K = 0.04,
    lado = new Float32Array(N * N).fill(9),
    techo = new Float32Array(N * N).fill(9),
    // Del costado: la chapa y los vidrios por separado.
    deChapa = new Float32Array(N * N).fill(9),
    deVidrio = new Float32Array(N * N).fill(9),
    rm = g.attributes.rm?.array,
    p = g.attributes.position.array,
    a = V(),
    b = V(),
    d = V(),
    q = V();
  const i = (v) => Math.min(N - 1, Math.max(0, Math.floor(v / K + N / 2)));
  for (let t = 0; t < p.length; t += 9) {
    if (t % 9000 === 8991) yield;
    a.fromArray(p, t);
    b.fromArray(p, t + 3).sub(a);
    d.fromArray(p, t + 6).sub(a);
    const n = Math.min(60, Math.ceil(Math.max(b.length(), d.length(), q.copy(b).sub(d).length()) / (K * 0.7)));
    for (let u = 0; u <= n; u++)
      for (let v = 0; u + v <= n; v++) {
        q.copy(a).addScaledVector(b, u / n).addScaledVector(d, v / n);
        const X = Math.abs(q.x);
        if (X > 0.42) {
          const k = i(q.y - 1) * N + i(q.z);
          if (X < lado[k]) lado[k] = X;
          const Q = rm && rm[(t / 3) * 2] < 0.06 ? deVidrio : deChapa;
          if (X > c.ancho - 0.12 && X < Q[k]) Q[k] = X;
        }
        if (q.y > c.cintura - 0.08 && X < c.ancho) {
          const k = i(X) * N + i(q.z);
          if (q.y < techo[k]) techo[k] = q.y;
        }
      }
  }
  const lee = (T) => (u, v) => {
    let m = 9;
    for (const [du, dv] of [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) m = Math.min(m, T[i(u + du) * N + i(v + dv)]);
    return m;
  };
  const L = lee(lado),
    H = lee(techo);
  // Lo que hay de costado en (y, z) y alrededor: 1 si es chapa (el vidrio del espejo, más afuera, no cuenta).
  const chapa = (y, z) => {
    let hay = 0;
    for (const du of [-K, 0, K]) for (const dv of [-K, 0, K]) { const k = i(y - 1 + du) * N + i(z + dv); if (deVidrio[k] < deChapa[k] - 0.012) return 0; hay += deChapa[k] < 9; }
    return hay > 2 ? 1 : 0;
  };
  // El costado solo, sin lo que cruza por el medio: `lado` toma lo más metido, y contra el pie del parabrisas es el marco del vidrio.
  const C = lee(deChapa), W = lee(deVidrio), flanco = (y, z) => { const m = Math.min(C(y - 1, z), W(y - 1, z)); return m < 5 ? m : L(y - 1, z); };
  return { chapa, flanco, lado: (y, z) => L(y - 1, z), techo: (x, z) => H(Math.abs(x), z) };
}

// Una butaca: x, la cadera (y, z de quien se sienta), medio ancho.
function butaca(t, x, y, z, w, tap, { apoya = true, alto = 0.6 } = {}) {
  const L = w * 0.62,
    liso = tap.liso;
  t.en(x, y - 0.1, z - 0.13, 0.12);
  t.caja(2 * w, 0.17, 0.52, 0.05, (m) => (Math.abs(m.x) > L ? tap.lado : tap.tela), {
    n: [8, 2, 5],
    deforma: (v) => {
      if (v.y > 0) v.y += (liso ? 0.01 : 0.032) * suave(L * 0.85, w * 0.95, Math.abs(v.x)) - 0.01 * suave(L, 0, Math.abs(v.x));
    },
  });
  const R = 0.33; // el respaldo, echado para atrás
  t.en(x, y - 0.04, z + 0.13, R);
  t.M.multiply(new T.Matrix4().makeTranslation(0, alto / 2, 0));
  t.caja(2 * w, alto, 0.13, 0.045, (m) => (Math.abs(m.x) > L || m.z > 0 ? tap.lado : tap.rayas && Math.abs(((m.x * 14 + 9) % 1) - 0.5) < 0.12 ? de(tela, tap.rayas) : tap.tela), {
    n: [12, 9, 1],
    deforma: (v) => {
      const s = v.y / alto + 0.5;
      // Más angosto arriba, los laterales para adelante y las costuras del centro hundidas.
      v.x *= 1 - 0.2 * suave(0.55, 1, s) - 0.05 * suave(0.2, 0, s);
      if (v.z < 0) {
        const a = Math.abs(v.x);
        v.z -= (liso ? 0.012 : 0.05) * suave(L * 0.8, w * 0.92, a) * (1 - 0.6 * suave(0.7, 1, s));
        if (a < L) v.z += 0.006 * (Math.round(s * 9) % 2);
      }
    },
  });
  // Las costuras: un vivo a lo largo de cada lateral, en el asiento y en el respaldo, y tres cruzadas en el paño del medio.
  const hilo = de(tela, tap.vivo || new T.Color(tap.lado % 0x1000000).lerp(new T.Color(tap.tela % 0x1000000), 0.4).multiplyScalar(liso ? 0.6 : 1.5).getHex()),
    cara = (a, s) => -0.066 + (a > L * 0.99 ? -(liso ? 0.012 : 0.05) * suave(L * 0.8, w * 0.92, a) * (1 - 0.6 * suave(0.7, 1, s)) : 0),
    fino = (s) => 1 - 0.2 * suave(0.55, 1, s) - 0.05 * suave(0.2, 0, s);
  for (const l of [-1, 1]) t.tubo([0.12, 0.5, 0.7, 0.88].map((s) => [l * L * fino(s), (s - 0.5) * alto, cara(L, s), 0.0045, 0.0045]), 3, hilo, { tapas: false });
  for (const s of [0.3, 0.5, 0.7]) t.tubo([-0.96, 0, 0.96].map((k) => [k * L * fino(s), (s - 0.5) * alto, -0.066, 0.003, 0.003]), 3, tap.lado, { tapas: false });
  t.en(x, y - 0.1, z - 0.13, 0.12);
  for (const l of [-1, 1]) t.tubo([-0.2, 0, 0.2].map((q) => [l * L, 0.086 + (liso ? 0.01 : 0.032) * suave(L * 0.85, w * 0.95, L), q, 0.0045, 0.0045]), 3, hilo, { tapas: false });
  if (!apoya) return;
  const cima = (u, v, w_) => {
    const q = V(u, alto + v, w_);
    return q.applyAxisAngle(V(1, 0, 0), R).add(V(x, y - 0.04, z + 0.13));
  };
  for (const s of [-1, 1]) {
    const a = cima(s * 0.055, -0.03, 0),
      b = cima(s * 0.055, 0.09, 0);
    t.en(0, 0, 0).tubo([[a.x, a.y, a.z, 0.006, 0.006], [b.x, b.y, b.z, 0.006, 0.006]], 6, CROMO);
  }
  const k = cima(0, 0.125, -0.012);
  t.en(k.x, k.y, k.z, R * 0.6).caja(0.25, 0.165, 0.09, 0.04, tap.lado, { n: [3, 2, 1], deforma: (v) => (v.z -= 0.012 * suave(0.05, 0.12, Math.abs(v.x))) });
}

/** Las medidas del puesto de manejo (ejes de la malla). */
export function puesto(c, L) {
  const x = -Math.min(0.345, c.ancho * 0.52),
    z = -c.asiento - 0.17, // la cadera
    techo = L.techo(x, z + 0.12),
    y = Math.max(c.piso + 0.1, Math.min((techo < 5 ? techo : c.techo) - 0.94, c.cintura - 0.3)),
    rueda = V(x, y + 0.31, z - 0.415),
    eje = V(0, 0.4, 0.9165); // del volante al pecho
  return { x, y, z, techo, rueda, eje, r: 0.183 };
}

/** Dónde empieza el techo de chapa, de adelante para atrás, a `x` del medio (con `y` se dejan afuera el capó y el torpedo). `limites` cuenta el
 * parabrisas como techo, y en uno que sube tanto como el del 208 el parasol quedaba flotando en el medio del vidrio. */
export function marco(g, x, y, ultimo = false) {
  const p = g.attributes.position.array, rm = g.attributes.rm?.array;
  // (ultimo: dónde termina, de adelante para atrás: la luneta de la Fuego está tan acostada que por la inclinación pasa por techo)
  let z = ultimo ? -9 : 9;
  for (let t = 0; t < p.length; t += 9) {
    if (rm && rm[(t / 3) * 2] < 0.06) continue;
    for (let i = 0; i < 3; i++) {
      const a = t + 3 * i, b = t + 3 * ((i + 1) % 3), da = p[a] - x, db = p[b] - x;
      if (da * db > 0 || da === db) continue;
      const k = da / (da - db);
      if (p[a + 1] + (p[b + 1] - p[a + 1]) * k > y) z = Math[ultimo ? "max" : "min"](z, p[a + 2] + (p[b + 2] - p[a + 2]) * k);
    }
  }
  return z < 9 || ultimo ? z : -9;
}
/** Lo más alto de la chapa arriba de (x, z). */
export function encima(g, x, z) {
  const p = g.attributes.position.array;
  let alto = -9;
  for (let t = 0; t < p.length; t += 9) {
    const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8];
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x) || (az < z && bz < z && cz < z) || (az > z && bz > z && cz > z)) continue;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) alto = Math.max(alto, u * p[t + 1] + v * p[t + 4] + (1 - u - v) * p[t + 7]);
  }
  return alto;
}
/** Los triángulos del espejo de adentro que trae el modelo: lo que cuelga en el medio, bajo el arranque del techo. Va el nuestro, y del
 * suyo quedaba un pedazo de vidrio cromado flotando (Uno). */
export function espejoDe(g, c) {
  const p = g.attributes.position.array, rm = g.attributes.rm.array, out = new Set();
  for (let t = 0; t < p.length; t += 9) {
    let es = rm[(t / 3) * 2] >= 0.06;
    for (let i = t; i < t + 9 && es; i += 3) es = Math.abs(p[i]) < 0.22 && p[i + 1] > c.cintura + 0.08 && p[i + 2] > -c.zf && p[i + 2] < 0.7 - c.zf;
    if (es && encima(g, (p[t] + p[t + 3] + p[t + 6]) / 3, (p[t + 2] + p[t + 5] + p[t + 8]) / 3) - (p[t + 1] + p[t + 4] + p[t + 7]) / 3 > 0.03) out.add(t / 9);
  }
  return out;
}
/** Lo que quedó del interior que traía el modelo: triángulos enteros en el medio de la cabina, donde va el nuestro (el Corolla tenía medio asiento
 * parado entre las butacas). */
export function restosDe(g, c) {
  const p = g.attributes.position.array, out = new Set();
  for (let t = 0; t < p.length; t += 9) {
    let es = true;
    for (let i = t; i < t + 9 && es; i += 3) es = Math.abs(p[i]) < c.ancho - 0.15 && p[i + 1] > c.piso + 0.2 && p[i + 1] < c.cintura + 0.12 && p[i + 2] > -c.asiento - 0.35 && p[i + 2] < -c.zr - 0.4;
    if (es) out.add(t / 9);
  }
  return out;
}
/** gusto: lo del interior elegido en el taller (estetica.js): butaca, volante, colgante y el color del tapizado. */
export const armar = (nombre, c, chapa, gusto) => corre(arma(nombre, c, chapa, gusto));
function* arma(nombre, c, chapa, gusto = {}) {
  const t = new Malla(),
    propio = tableroDe(nombre).tapiz,
    tap = tapizado(propio, gusto),
    E = tableroDe(nombre),
    huecos = ABERTURAS[nombre],
    puerta = huecos?.puerta,
    // Hasta dónde llega el hueco del capó: el torpedo no pasa de ahí, o se vería con el capó abierto.
    cuello = huecos ? Math.max(...huecos.capo.map((q) => q[0])) + 0.02 : -9,
    L = yield* limita(chapa, c),
    P = puesto(c, L),
    Zf = -c.zf,
    van = !!tableroDe(nombre).furgon,
    w = Math.min(0.25, c.ancho * 0.4),
    cadera = P.y,
    // La plancha del tablero: apenas abajo del parabrisas; el borde, a un palmo del volante.
    // En el furgón el que maneja va muy arriba de la cintura: ahí manda el pie del parabrisas.
    tab = Math.min(P.rueda.y + 0.12, Math.max(c.cintura - 0.02, encima(chapa, 0, cuello - 0.03))) + (tableroDe(nombre).alza || 0),
    borde = P.rueda.z - 0.15,
    pared = (y, z) => {
      let l = 9;
      for (const dz of [-0.09, -0.045, 0, 0.045, 0.09]) l = Math.min(l, L.lado(y, z + dz), L.lado(y - 0.04, z + dz), L.lado(y + 0.03, z + dz));
      return (l < 5 ? l : c.ancho + 0.05) - 0.03;
    };
  // El volante: su z mira al conductor; su y, para arriba.
  {
    const z = P.eje.clone().normalize(), x = V(1, 0, 0);
    P.base = new T.Matrix4().makeBasis(x, V().crossVectors(z, x), z).setPosition(P.rueda);
  }
  yield;
  let zr = -c.zr,
    banco = c.fondo > -50 ? -c.fondo : !van && c.asiento - c.zr > 0.8 ? -c.zr - 0.27 : null;
  for (const s of [1, -1]) (gusto.butaca ? butacaBalde : butaca)(t, s * P.x, cadera, P.z, w, tap);
  if (gusto.butaca === 2) jaula(t, L, P, c, van ? P.z + 0.4 : Math.min(-c.zr - 0.15, P.z + 1.05), Zf);
  // El riel, la palanca de correrla y la hebilla del cinturón.
  for (const s of [1, -1]) {
    for (const d of [-0.13, 0.13]) t.en(s * P.x + d, c.piso + 0.025, P.z - 0.14).caja(0.03, 0.035, 0.52, 0.004, GRIS, { n: [1, 1, 1] });
    t.en(0, 0, 0).tubo([[s * (Math.abs(P.x) - w - 0.012), cadera - 0.06, P.z + 0.06, 0.008, 0.012], [s * (Math.abs(P.x) - w - 0.02), cadera + 0.06, P.z + 0.02, 0.008, 0.012]], 8, HONDO);
    t.en(s * (Math.abs(P.x) - w - 0.021), cadera + 0.085, P.z + 0.01, -0.3).caja(0.022, 0.05, 0.03, 0.005, NEGRO, { n: [1, 1, 1] });
    t.en(s * (Math.abs(P.x) - w - 0.021), cadera + 0.108, P.z + 0.002, -0.3).caja(0.016, 0.006, 0.018, 0.002, de(satinado, 0xb3221c), { n: [1, 1, 1] });
  }
  yield;
  P.luneta = { z: zr, y0: c.cintura + 0.06, y1: c.techo - 0.09, w0: c.ancho * 0.84, w1: c.ancho * 0.7 };
  if (banco !== null) {
    const ancho = pared(cadera + 0.1, banco) - 0.02,
      y = cadera + 0.03,
      z = banco - 0.17;
    t.en(0, y - 0.1, z - 0.1, 0.1).caja(2 * ancho, 0.18, 0.5, 0.05, (m) => (Math.abs(Math.abs(m.x) - ancho * 0.5) < ancho * 0.36 ? tap.tela : tap.lado), { n: [14, 2, 3] });
    t.en(0, y + 0.22, z + 0.21, 0.36).caja(2 * ancho, 0.58, 0.13, 0.05, (m) => (Math.abs(Math.abs(m.x) - ancho * 0.5) < ancho * 0.36 && m.z < 0 ? tap.tela : tap.lado), {
      n: [14, 7, 1],
      deforma: (v) => v.z < 0 && Math.abs(Math.abs(v.x) - ancho * 0.5) < ancho * 0.36 && (v.z += 0.012 + 0.005 * (Math.round((v.y / 0.58 + 0.5) * 7) % 2)),
    });
    if (tap.detras)
      for (const s of [-1, 1]) t.en(s * ancho * 0.5, y + 0.575, z + 0.335, 0.2).caja(0.24, 0.12, 0.08, 0.035, tap.lado, { n: [2, 1, 1] });
    // La bandeja (o el piso de carga, en la rural): tapa el baúl.
    const fin = zr - 0.02,
      ini = z + 0.3;
    if (fin - ini > 0.06) {
      // El respaldo del baúl: por los costados del asiento se veían las ópticas de atrás por el revés.
      // (hasta la chapa misma: con el mapa de a cuatro centímetros quedaba una rendija roja a cada lado en el Uno)
      if (!E.cajaAbierta) {
        const h0 = c.piso, h1 = Math.min(c.cintura - 0.06, y + 0.5) + 0.02, X = Array.from({ length: 13 }, (_, j) => { const h = h0 + ((h1 - h0) * j) / 12, q = costadoJusto(chapa, h, ini + 0.03); return q < 9 ? q - 0.004 : pared(h, ini + 0.03); });
        P.deBaul = [t.p.length / 3];
        t.en(0, 0, 0).sabana(10, 12, (u, v) => [(2 * u - 1) * X[Math.round(v * 12)], h0 + (h1 - h0) * v, ini + 0.03], de(alfombra, 0x26282a));
        P.deBaul[1] = t.p.length / 3;
      }
      const alto = E.cajaAbierta ? cadera - 0.02 : Math.min(c.cintura - 0.06, y + 0.5);
      t.en(0, 0, 0).sabana(8, 6, (u, v) => [(1 - 2 * u) * pared(alto, ini + v * (fin - ini)), alto, ini + v * (fin - ini)], de(alfombra, 0x303235));
      if (E.cajaAbierta) t.en(0, 0, 0).sabana(8, 2, (u, v) => [(2 * u - 1) * 0.6, alto + v * 0.35, ini + 0.02], tap.lado);
      else if (tap.detras) for (const s of [-1, 1]) t.en(s * ancho * 0.62, alto + 0.004, (ini + fin) / 2, -Math.PI / 2).torno([[0.078, 0], [0.076, 0.006], [0.07, 0.008], [0, 0.004]], HONDO, { seg: 22 });
    }
  }
  if (van) {
    // El tabique de la carga, con su ventanita.
    const z = P.z + 0.47;
    zr = z;
    t.en(0, 0, 0).sabana(10, 8, (u, v) => {
      const y = c.piso + v * (P.techo - 0.04 - c.piso);
      return [(2 * u - 1) * Math.min(pared(y, z), pared(Math.min(y, c.techo - 0.1), z)), y, z];
    }, (m) => (Math.abs((m.y * 6) % 1) < 0.14 ? de(satinado, 0x6d7074) : de(satinado, 0x84878b)));
    const y0 = c.cintura + 0.1, y1 = P.techo - 0.2;
    P.luneta = { z: z - 0.02, y0, y1, w0: 0.31, w1: 0.31 };
    t.en(0, (y0 + y1) / 2, z - 0.014, 0, Math.PI).placa(marco4(0.66, y1 - y0 + 0.04, 0.04), 0.014, 0.004, HONDO, { seg: 1 });
    t.en(0, (y0 + y1) / 2, z - 0.03, 0, Math.PI).placa(marco4(0.6, y1 - y0 - 0.01, 0.03), 0.002, 0, de(MAT.laca, 0x2a3034), { seg: 1 });
  }
  // El piso: la alfombra con su lomo, las gomas de los pies y el posapié.
  t.en(0, 0, 0).sabana(12, 10, (u, v) => { const x = (1 - 2 * u) * (c.ancho - 0.02); return [x, c.piso + 0.07 * suave(0.17, 0.08, Math.abs(x)) + 0.12 * suave(0.16, 0, v), Zf + 0.1 + v * (zr - Zf - 0.1)]; }, de(alfombra, E.epoca < 1985 ? 0x2c2622 : 0x2b2d30));
  for (const s of [-1, 1]) {
    t.en(s * Math.abs(P.x), c.piso + 0.012, P.z - 0.58).placa([[-0.16, 0], [0.16, 0], [0.16, 0.001], [-0.16, 0.001]], 0.001, 0, HONDO, { seg: 1 });
    t.en(s * Math.abs(P.x), c.piso + 0.014, P.z - 0.56).caja(0.34, 0.012, 0.4, 0.005, de(goma, 0x1d1e20), { n: [1, 1, 1] });
    t.fino = true;
    for (let k = -4; k <= 4; k++) t.en(s * Math.abs(P.x) + k * 0.032, c.piso + 0.021, P.z - 0.56).caja(0.007, 0.004, 0.34, 0.0015, de(goma, 0x2a2b2e), { n: [1, 1, 1] });
    t.fino = false;
  }
  yield;
  // La puerta, contra su costado: con `pared` el tapizado se doblaba en la punta y asomaba sobre el tablero como una lengua negra (Gol).
  const costado = (y, z) => {
    let l = 9;
    for (const dz of [-0.09, -0.045, 0, 0.045, 0.09]) l = Math.min(l, L.flanco(y, z + dz), L.flanco(y - 0.04, z + dz), L.flanco(y + 0.03, z + dz));
    return (l < 5 ? l : c.ancho + 0.05) - 0.03;
  };
  const deCostado = [t.h.length, 0];
  for (const s of [-1, 1]) {
    puertaDe(t, s, { nombre, c, P, E, tap, propio, huecos, puerta, Zf, zr, van, banco, cadera, borde, tab, pared: costado });
    yield;
  }
  deCostado[1] = t.h.length;
  yield;
  t.M.identity();
  t.hueso = 0;
  yield* tablero(t, { nombre, c, P, L, tab, borde, pared, Zf, cuello, frente: L.techo(0, Zf + 0.06) });
  P.dialY = tab + E.cuadro.dy;
  P.dialZ = borde;
  yield;
  // El torpedo: de la plancha al pie del parabrisas, pegado abajo del borde del capó. Sin él, por ahí se veía el revés de la parrilla.
  // Va después del recorte contra la chapa, que toma lo más bajo que encuentra (el forro del vano) y lo aplastaba.
  const nx = 24, torpedo = (tope) => {
    const z1 = P.perfil[0][0] + 0.01, atras = Math.max(...huecos.capo.map((q) => q[0])),
      // (sin el costado del capó, que en el Gol le hacía una lengua al torpedo hasta la rueda)
      pie = huecos.capo.slice(-5).filter(([z]) => z > atras - 0.2).map(([z, x]) => [x, z]).sort((a, b) => a[0] - b[0]),
      zc = (x) => { for (let i = 1; i < pie.length; i++) if (x <= pie[i][0]) return pie[i - 1][1] + ((pie[i][1] - pie[i - 1][1]) * (x - pie[i - 1][0])) / (pie[i][0] - pie[i - 1][0] || 1); return pie.at(-1)[1]; };
    // Sube hasta el borde del capó, que en el furgón está bien más alto que el tablero.
    // De costado a costado: a la altura del tablero, el ancho puede ser ya el del pie del parabrisas (Uno), y por la punta se veía el vano.
    const ancho = Math.max(pared(tab - 0.03, z1), Math.min(c.ancho, pared(tab - 0.2, z1)) - 0.06),
      X = Array.from({ length: nx + 1 }, (_, i) => (1 - (2 * i) / nx) * ancho),
      F = X.map((x) => Math.min(z1 - 0.01, zc(Math.abs(x)) + 0.012)),

      H = F.map((z, i) => { const k = [0, 0.015].map((d) => encima(chapa, X[i], z + d)).filter((y) => y > tab - 0.25); return k.length ? Math.max(...k) - 0.006 : NaN; });
    // Donde no se encontró la chapa (las puntas, junto al parante), la altura de al lado: caía al piso y quedaba un cartel suelto en el medio.
    const medio = nx / 2;
    if (!(H[medio] > 0)) H[medio] = tab - 0.03;
    for (const s of [-1, 1]) for (let i = medio + s; i >= 0 && i <= nx; i += s) if (!(H[i] > 0)) H[i] = H[i - s] - 0.003;
    // Parejo: un punto que cayó en la rejilla o en el filo del capó levantaba un diente contra el vidrio.
    const crudo = H.slice();
    for (let i = 0; i <= nx; i++) { const l = [-2, -1, 0, 1, 2].map((d) => crudo[Math.min(nx, Math.max(0, i + d))]).sort((a, b) => a - b); H[i] = Math.min(tope, Math.min(l[2], l[1] + 0.004) + 0.008); } // con zócalo, una bandeja al ras del tablero
    t.hueso = 0;
    t.en(0, 0, 0).sabana(nx, 4, (u, v) => { const i = Math.round(u * nx); return [X[i], tab - 0.03 + v * (H[i] - tab + 0.03), z1 + v * (F[i] - z1)]; }, HONDO);
  };
  yield* arriba(t, { nombre, c, P, L, E, chapa, propio, Zf, zr, van, puerta, huecos });
  yield;
  // El costado adelante de la puerta, hasta donde empieza el vidrio, y el pie del parante: forrado. En el furgón queda a la vista, y por las juntas del
  // modelo se veía la calle en astillas. Sólo donde sigue siendo el costado: contra el pie del parabrisas se doblaba sobre el tablero (Uno).
  {
    const z1 = Math.max(Zf + 0.02, puerta ? huecos.eje + 0.07 : Zf + 0.25) + 0.05, D = 0.035, NZ = Math.ceil((z1 - Zf) / D), y0 = tab - 0.2,
      // Hasta el ras del tablero: de ahí para arriba lo tapa el forro del parante, y éste terminaba en puntas negras (504, Uno, Gol).
      NY = Math.floor((Math.max(tab, van ? c.cintura : 0) + 0.01 - y0) / D), t3 = [[], []];
    const en = (i, j) => { const y = y0 + j * D, z = z1 - i * D; if (!L.chapa(y, z)) return null; const l = L.lado(y, z), x = Math.min(l, pared(y, z) + 0.03); return l < 5 && x > c.ancho - 0.1 && L.lado(Math.min(y, L.techo(x - 0.03, z) - 0.018), z) > c.ancho - 0.1 ? [x - 0.03, y, z] : null; };
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NY; j++) {
      const a = en(i, j), b = en(i + 1, j), d = en(i + 1, j + 1), e = en(i, j + 1);
      if (!a || !b || !d || !e) continue;
      for (const s of [-1, 1]) for (const q of s < 0 ? [a, b, d, a, d, e] : [a, d, b, a, e, d]) t3[s < 0 ? 0 : 1].push(s * q[0], q[1], q[2]);
    }
    t.hueso = 0;
    for (const l of t3) if (l.length) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); t.en(0, 0, 0).pone(g, E.epoca < 1985 ? NEGRO : E.color.arriba); }
  }
  yield;
  // Lo fijo no pasa la chapa ni el parabrisas.
  for (let i = 0; i < t.p.length; i += 3) {
    if (i % 45000 === 44997) yield;
    // El tapizado del techo ya sale de la chapa de arriba, medida justa: con el mapa de a cuatro centímetros el borde de adelante quedaba en dientes (Duster).
    if ([P.deTecho, P.deBaul].some((q) => q && i / 3 >= q[0] && i / 3 < q[1])) continue;
    const y = Math.min(t.p[i + 1], L.techo(t.p[i], t.p[i + 2]) - 0.018),
      l = (i / 3 >= deCostado[0] && i / 3 < deCostado[1] ? L.flanco : L.lado)(y, t.p[i + 2]) - 0.018;
    t.p[i + 1] = y;
    if (Math.abs(t.p[i]) > l) t.p[i] = Math.sign(t.p[i]) * l;
  }
  yield;
  const Z = zocalo(chapa, { y0: tab - 0.02, z: P.z });
  P.tab = tab;
  yield;
  if (huecos) torpedo(Z.length ? tab : 9);
  // El pie del parabrisas, negro mate de punta a punta, y el forro del parante, entero: tapa la junta entre el parante y el marco de la puerta, que traen en chapas sueltas (parante.js).
  yield;
  if (Z.length) t.en(0, 0, 0).sabana(Z[0].length - 1, Z.length - 1, (u, v) => Z[Math.round(v * (Z.length - 1))][Math.round((1 - u) * (Z[0].length - 1))], HONDO);
  yield;
  for (const s of [-1, 1]) {
    const F = forroParante(chapa, s, { y0: tab - 0.06, y1: Math.min(P.techo - 0.015, (P.esquina > P.techo - 0.2 ? P.esquina : 9) + 0.02), z: P.z, puerta }), nv = F.length - 1, nu = nv > 2 && F[0].length - 1;
    if (nv > 2) t.en(0, 0, 0).sabana(nu, nv, (u, v) => { const [x, y, z] = F[Math.round(v * nv)][Math.round((s < 0 ? 1 - u : u) * nu)]; return [s * x, y, z]; }, de(plastico, new T.Color(propio.cielo).multiplyScalar(0.5).getHex()));
    yield;
    // Y arriba de la puerta, su burlete contra el techo.
    const R = puerta ? burlete(chapa, s, { puerta, y0: P.techo - 0.35, y1: P.techo, forro: F }) : [], n = R.length - 1;
    if (n > 3) t.en(0, 0, 0).sabana(R[0].length - 1, n, (u, v) => { const [x, y, z] = R[Math.round(v * n)][Math.round((s < 0 ? 1 - u : u) * (R[0].length - 1))]; return [s * x, y, z]; }, de(plastico, new T.Color(propio.cielo).multiplyScalar(0.5).getHex()));
    yield;
    // El de atrás, de la luneta a la última ventanilla.
    const A = van ? [] : trasero(chapa, s, { y0: c.cintura - 0.05, y1: P.techo - 0.04, z: -c.zr - 1 }), na = A.length - 1;
    if (na > 3) t.en(0, 0, 0).sabana(A[0].length - 1, na, (u, v) => { const [x, y, z] = A[Math.round(v * na)][Math.round((s < 0 ? 1 - u : u) * (A[0].length - 1))]; return [s * x, y, z]; }, de(plastico, new T.Color(propio.cielo).multiplyScalar(0.5).getHex()));
    yield;
    // El parante del medio: lo de adelante de la junta se abre con la puerta.
    const Q = puerta ? medio(chapa, s, { puerta, y0: c.cintura - 0.06, y1: Math.max(...puerta.map((q) => q[1])) - 0.03 }) : {};
    for (const [k, h] of [["puerta", s < 0 ? HUESO.puertaI : HUESO.puertaD], ["fijo", 0]]) {
      const M = Q[k] || [], nq = M.length - 1;
      if (nq < 4) continue;
      t.hueso = h;
      t.en(0, 0, 0).sabana(M[0].length - 1, nq, (u, v) => { const [x, y, z] = M[Math.round(v * nq)][Math.round((s < 0 ? 1 - u : u) * (M[0].length - 1))]; return [s * x, y, z]; }, de(plastico, new T.Color(propio.cielo).multiplyScalar(0.5).getHex()));
    }
    t.hueso = 0;
    yield;
  }
  volante(t, P, nombre, gusto.volante || 0);
  yield;
  movibles(t, P, { nombre, piso: c.piso, colgante: gusto.colgante || 0 });
  yield;
  yield* persona(t, P);
  yield;
  // Medio ancho de la chapa al lado de quien maneja: lo que se ve del auto en los espejos de afuera.
  const q = L.lado(c.cintura - 0.12, P.z + 0.3);
  P.flanco = (q < 5 ? q : c.ancho + 0.06) + 0.02;
  return { ...(yield* t.geometria()), P, L };
}

// El tapizado de una puerta (y del costado de atrás): los paños con sus costuras, el apoyabrazos, la manija, el parlante y el bolsillo.
function puertaDe(t, s, { nombre, c, P, E, tap, propio, huecos, puerta, Zf, zr, van, banco, cadera, borde, tab, pared }) {
  const z0 = Math.max(Zf + 0.02, puerta ? huecos.eje + 0.07 : Zf + 0.25),
    hp = s < 0 ? HUESO.puertaI : HUESO.puertaD,
    tras = puerta ? Math.max(...puerta.map((q) => q[0])) : -9, // hasta dónde va la puerta de adelante
    z1 = van ? zr : Math.min(zr - 0.1, (banco ?? zr) + 0.15),
    alto = c.cintura - 0.015,
    f = (u, v) => {
      const z = z0 + (s < 0 ? u : 1 - u) * (z1 - z0),
        // Adelante del tablero no pasa de la plancha: asomaba en punta por encima, contra el parante (Fuego, Gol).
        cima = alto - Math.max(0, alto - tab + 0.01) * suave(borde - 0.02, borde - 0.12, z), y = c.piso + v * (cima - c.piso);
      // El borde de arriba, acolchado, y el paño, un poco hundido.
      return [s * (pared(y, z) - 0.016 * suave(0.82, 0.9, v) * (1 - suave(0.97, 1, v) * 0.6) - 0.01 * suave(0.42, 0.3, v)), y, z];
    },
    parante = P.z + 0.2,
    antes = t.h.length,
    vieja = E.epoca < 1985, ARRIBA = vieja ? de(cuerina, 0x2a2827) : E.color.arriba;
  t.hueso = 0;
  t.en(0, 0, 0).sabana(34, 16, f, (m) => {
    const v = (m.y - c.piso) / (alto - c.piso);
    return Math.abs(m.z - parante) < 0.035 ? NEGRO : v > 0.83 ? ARRIBA : v > 0.44 && v < 0.79 ? tap.tela : v > 0.79 ? HONDO : tap.puerta;
  });
  // Lo que tapiza la puerta de adelante se abre con ella.
  if (puerta)
    for (let i = antes; i < t.h.length; i += 3) {
      const [y, z] = [1, 2].map((k) => (t.p[3 * i + k] + t.p[3 * i + 3 + k] + t.p[3 * i + 6 + k]) / 3);
      if (dentro(puerta, z, Math.max(y, 0.36))) t.h[i] = t.h[i + 1] = t.h[i + 2] = hp;
    }
  t.hueso = puerta && P.z - 0.12 < tras ? hp : 0;
  const zp = Math.max(z0 + 0.13, borde - 0.02),
    yp = c.piso + 0.15,
    cara = (y, z, d = 0.004) => s * (pared(y, z) - d),
    // Los ejes de algo puesto contra la puerta: x para atrás (o para adelante), y para arriba, z para adentro.
    contra = (y, z, d = 0.004) => new T.Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(cara(y, z, d), y, z);
  // El parlante, con su rejilla.
  t.de(contra(yp, zp, 0.012)).torno([[0.082, -0.004], [0.08, 0.007], [0.073, 0.01], [0.07, 0.006], [0, 0.007]], vieja ? NEGRO : de(satinado, 0x3a3d41), { seg: 26 });
  if (!vieja) t.de(contra(yp, zp, 0.012), 0, 0, 0.0082).cartel(0.134, 0.134, LUGAR.rejilla, 0, { color: 0xffffff });
  // El bolsillo, con su labio.
  t.de(contra(c.piso + 0.11, P.z - 0.2, 0.024)).caja(0.4, 0.13, 0.04, 0.012, tap.puerta, { n: [3, 1, 1] });
  t.de(contra(c.piso + 0.176, P.z - 0.2, 0.022)).caja(0.37, 0.006, 0.026, 0.002, HONDO, { n: [1, 1, 1] });
  // Los vivos que separan los paños.
  const zA = z0 + 0.04, zB = Math.min(tras > -8 ? tras - 0.05 : z1, z1) - 0.02, va = (v, z) => { const y = c.piso + v * (alto - c.piso); return [cara(y, z, 0.006), y, z]; };
  for (const v of [0.44, 0.79]) {
    const Q = Array.from({ length: 9 }, (_, i) => va(v, zA + (i / 8) * (zB - zA)));
    if (E.costura || vieja) costura(t, Q.map(([x, y, z]) => [x - s * 0.002, y + 0.006, z]), E.costura || 0xcdb893, 0.009);
    t.en(0, 0, 0).tubo(Q.map((q) => [...q, 0.0025, 0.0025]), 4, vieja ? CROMO : HONDO, { tapas: false });
  }
  if (vieja) { t.fino = true; for (let k = 1; k < 9; k++) { const z = zA + (k / 9) * (zB - zA); t.en(0, 0, 0).tubo([0.47, 0.62, 0.76].map((v) => [...va(v, z), 0.0016, 0.0016]), 4, tap.lado, { tapas: false }); } t.fino = false; }
  // El apoyabrazos: macizo y con la manija de cerrar adelante.
  for (const z of banco !== null && !van ? [P.z - 0.14, P.z + 0.62] : [P.z - 0.14]) {
    t.hueso = puerta && z < tras ? hp : 0;
    const y = cadera + 0.17;
    t.de(contra(y, z, 0.034)).caja(0.4, 0.055, 0.085, 0.022, vieja ? tap.lado : OSCURO, { n: [4, 1, 1], deforma: (v) => { v.y -= 0.02 * suave(0.08, 0.2, s * v.x); } });
    t.de(contra(y + 0.024, z - 0.05, 0.04)).caja(0.13, 0.012, 0.03, 0.004, HONDO, { n: [1, 1, 1] });
    // El tirador, en su hueco.
    const B = contra(cadera + 0.29, z - 0.17, 0.007);
    t.de(B).placa(marco4(0.115, 0.05, 0.018), 0.008, 0.003, vieja ? CROMO : NEGRO, { huecos: [marco4(0.099, 0.034, 0.012).reverse()], seg: 1 });
    t.de(B, 0, 0, 0.001).pone(new T.PlaneGeometry(0.104, 0.04), HONDO);
    t.de(B, -s * 0.012, 0, 0.009, 0, 0, 0).caja(0.07, 0.017, 0.007, 0.003, vieja || E.epoca > 2008 ? CROMO : de(satinado, 0x3a3d41), { n: [2, 1, 1] });
    if (propio.manija) {
      // La manija de levantar el vidrio.
      const M = contra(cadera + 0.07, z - 0.16, 0.012), k = vieja ? CROMO : NEGRO, a = 0.9 + z;
      t.de(M).torno([[0.024, -0.008], [0.023, 0.001], [0.013, 0.005], [0.012, 0.018], [0, 0.019]], k, { seg: 18 });
      t.de(M).tubo([[0, 0, 0.014, 0.008, 0.0045], [0.05 * Math.cos(a), -0.05 * Math.sin(a), 0.02, 0.006, 0.004], [0.075 * Math.cos(a), -0.075 * Math.sin(a), 0.022, 0.0065, 0.0045]], 10, k);
      t.de(M, 0.075 * Math.cos(a), -0.075 * Math.sin(a), 0.022).torno([[0.0065, 0], [0.0095, 0.006], [0.0105, 0.018], [0.0085, 0.026], [0, 0.0275]], NEGRO, { seg: 14 });
    } else {
      const M = new T.Matrix4().makeRotationX(-Math.PI / 2 + 0.12).setPosition(cara(y, z - 0.1, 0.045), y + 0.031, z - 0.1);
      for (const k of s < 0 ? [0, 1] : [0]) { t.de(M, 0, k * 0.034, 0).caja(0.026, 0.028, 0.008, 0.003, de(satinado, 0x1a1c1e), { n: [1, 1, 1] }); t.de(M, 0, k * 0.034, 0.0043).cartel(0.014, 0.014, ICONOS.ventana, 0.7); }
    }
  }
  t.hueso = puerta && P.z - 0.12 < tras ? hp : 0;
  // El pestillo de arriba y el triángulo del espejo, con su palanquita.
  if (E.epoca < 2016) { const z = Math.min(P.z + 0.1, zB); t.en(cara(alto, z, 0.02), alto + 0.012, z).torno([[0.0042, 0], [0.0042, 0.001], [0, 0.001]], NEGRO, { seg: 8 }); t.en(0, 0, 0).tubo([[cara(alto, z, 0.02), alto - 0.004, z, 0.004, 0.004], [cara(alto, z, 0.02), alto + 0.022, z, 0.0055, 0.0055]], 8, vieja ? CROMO : NEGRO); }
  if (!vieja) {
    // Donde la ventanilla se angosta contra el parante.
    const zt = Math.max(z0 + 0.02, borde - 0.1), y = alto + 0.035;
    t.de(contra(alto - 0.03, zt + 0.05, 0.02)).caja(0.07, 0.05, 0.016, 0.006, NEGRO, { n: [1, 1, 1] });
    if (propio.manija) t.en(0, 0, 0).tubo([[cara(y, zt + 0.05, 0.03), alto - 0.03, zt + 0.05, 0.005, 0.005], [cara(y, zt + 0.05, 0.06), alto - 0.028, zt + 0.054, 0.007, 0.007]], 8, NEGRO);
  }
  t.hueso = 0;
}

/** A qué distancia del medio está lo primero del costado (chapa, vidrio u óptica) a la altura y, en z; 9 si no hay nada. De los dos lados, el más cercano. */
function costadoJusto(g, y, z) {
  const p = g.attributes.position.array;
  let m = 9;
  for (let t = 0; t < p.length; t += 9) {
    const ay = p[t + 1], az = p[t + 2], by = p[t + 4], bz = p[t + 5], cy = p[t + 7], cz = p[t + 8];
    if (Math.max(ay, by, cy) < y || Math.min(ay, by, cy) > y || Math.max(az, bz, cz) < z || Math.min(az, bz, cz) > z) continue;
    const d = (by - ay) * (cz - az) - (cy - ay) * (bz - az);
    if (Math.abs(d) < 1e-10) continue;
    const u = ((y - ay) * (cz - az) - (cy - ay) * (z - az)) / d, v = ((by - ay) * (z - az) - (y - ay) * (bz - az)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const x = Math.abs(p[t] + u * (p[t + 3] - p[t]) + v * (p[t + 6] - p[t]));
    if (x > 0.42 && x < m) m = x;
  }
  return m;
}
/** Los triángulos con alguna punta más arriba de `y`, con la forma de una geometría: { attributes: { position, rm } }. */
function lasDeArriba(g, y) {
  const p = g.attributes.position.array, rm = g.attributes.rm?.array, P = [], R = [];
  for (let t = 0; t < p.length; t += 9) {
    if (Math.max(p[t + 1], p[t + 4], p[t + 7]) < y) continue;
    for (let i = 0; i < 9; i++) P.push(p[t + i]);
    if (rm) for (let i = 0; i < 6; i++) R.push(rm[(t / 3) * 2 + i]);
  }
  return { attributes: { position: { array: new Float32Array(P) }, ...(rm && { rm: { array: new Float32Array(R) } }) } };
}

// Lo de arriba: el tapizado del techo, los parasoles, el espejo, la luz de cortesía y las manijas de agarrarse.
function* arriba(t, { nombre, c, P, L, E, chapa: entera, propio, Zf, zr, van, puerta, huecos }) {
  t.hueso = 0;
  // Sólo los triángulos de arriba: se le pregunta la altura cientos de veces, y con el auto entero eran dos décimas de segundo de un tirón.
  const chapa = lasDeArriba(entera, P.techo - 0.4);
  yield;
  // Donde la chapa todavía sube más de 33 grados es el parabrisas: en los de techo cuadrado (Uno, 147) el tapizado asomaba 20 cm por el vidrio.
  const pasa = (x, z) => { for (let k = 0; k < 30 && encima(chapa, x, z + 0.04) - encima(chapa, x, z) > 0.026; k++) z += 0.01; return z; },
    zi = Math.max(pasa(0, marco(chapa, 0, P.techo - 0.22)), pasa(c.ancho * 0.45, marco(chapa, c.ancho * 0.45, P.techo - 0.22))) + 0.012,
    zf = van ? zr - 0.01 : Math.min(zr + 0.02, -c.zr + 0.02, Math.max(P.z + 0.3, marco(chapa, 0.2, P.techo - 0.22, true) + 0.01)), nz = 12, nx = 16,
    // Con la chapa de arriba, no con la primera que toque: donde el techo del modelo trae una junta, el borde del tapizado salía en dientes (Duster).
    cubre = (x, z) => Math.max(encima(chapa, x, z), encima(chapa, x, z + 0.012), encima(chapa, x + (x > 0 ? -0.012 : 0.012), z)),
    alturas = (z, j = 9) => {
      // Hasta dónde llega el techo a lo ancho: donde cae más de siete centímetros empieza el parante. Donde ya está el vidrio del costado
      // (los que lo traen muy inclinado) también para: `limites` lo cuenta como techo y el tapizado asomaba por la ventanilla.
      const m = encima(chapa, 0.05, z);
      let x = 0.3;
      for (let q = 0.3; q < c.ancho + 0.02; q += 0.035) { const y = encima(chapa, q, z); // (adelante, menos: la punta colgaba sobre el vidrio. De ahí para abajo ya va el forro del parante)
        if (y < m - 0.035 - 0.0117 * Math.min(3, j) || L.techo(q, z) < m - 0.11) break; x = q; }
      return { m, x };
    },
    F = Array.from({ length: nz + 1 }, (_, j) => { const z = zi + (j / nz) * (zf - zi); return { z, ...alturas(z, j) }; }).filter((q) => q.m > P.techo - 0.2),
    CIELO = de(techo, propio.cielo);
  // Hasta el borde de la luneta: donde la chapa ya cae más de 33 grados es el vidrio, y el tapizado colgaba atrás de él.
  while (F.length > 6 && encima(chapa, 0.2, F.at(-1).z - 0.04) - encima(chapa, 0.2, F.at(-1).z) > 0.026) F.pop();
  // El parabrisas se curva: en las puntas el techo empieza más atrás que en el medio, y con el borde derecho el tapizado colgaba en punta sobre
  // el vidrio. (de a cinco centímetros, y nunca más adelante que lo de más al medio)
  yield;
  const adelante = [];
  for (let x = 0; x < c.ancho + 0.05; x += 0.05) { const z = marco(chapa, x, P.techo - 0.22); adelante.push(Math.max(zi, adelante.at(-1) ?? zi, z > -9 ? Math.min(pasa(x, z) + 0.012, zi + 0.3) : zi)); }
  const desde = (x) => { const k = Math.min(Math.abs(x) / 0.05, adelante.length - 1.001), i = Math.floor(k); return adelante[i] + (adelante[i + 1] - adelante[i]) * (k - i); };
  yield;
  if (F.length > 2) {
    P.deTecho = [t.p.length / 3];
    t.en(0, 0, 0).sabana(nx, F.length - 1, (u, v) => {
      const q = F[Math.round(v * (F.length - 1))], x = (2 * u - 1) * q.x, z = Math.max(q.z, desde(x)), y = cubre(x, z), a = Math.abs(2 * u - 1);
      // En los bordes baja a buscar el parante.
      return [x, Math.min(y > 0 ? y : q.m, q.m) - 0.03 - 0.03 * Math.min(1, v * 4) * suave(0.86, 1, a), z];
    }, CIELO);
    P.deTecho[1] = t.p.length / 3;
    P.esquina = cubre(F[0].x, Math.max(F[0].z, desde(F[0].x))) - 0.03; // la punta de adelante: hasta ahí sube el forro del parante
    P.cielo = [zi, F.at(-1).z];
  }
  const bajo = (x, z) => { const y = encima(chapa, x, z); return Math.min(y > 0 ? y : 9, L.techo(x, z) + 0.02, P.techo + 0.03) - 0.034; };
  yield;
  // La luz de cortesía, al medio.
  const zl = zi + 0.07;
  t.en(0, bajo(0, zl) - 0.006, zl, Math.PI / 2).placa(marco4(0.11, 0.055, 0.01), 0.013, 0.004, de(plastico, 0x8d8b86), { seg: 1 });
  t.en(0, bajo(0, zl) - 0.0195, zl, Math.PI / 2).pone(new T.PlaneGeometry(0.075, 0.036), de(satinado, 0xf1ead8), 0.12);
  yield;
  // El espejo: el brazo pegado al techo o al vidrio, la carcasa y el vidrio, girado hacia quien maneja.
  let ze = Zf + 0.2;
  while (ze < P.z && L.techo(0, ze) < P.techo - 0.12) ze += 0.03;
  const ye = Math.min(L.techo(0, ze), L.techo(0, ze - 0.03), 5) - 0.085,
    ojo = V(P.x, P.y + 0.625, P.z + 0.1), at = V(0, ye, ze + 0.045), n = V().subVectors(ojo, at).normalize().add(V(0, 0, 1)).normalize(),
    X = V(n.z, 0, -n.x).normalize(), B = new T.Matrix4().makeBasis(X, V().crossVectors(n, X), n).setPosition(at),
    [an, al, r] = E.epoca < 1985 ? [0.2, 0.054, 0.014] : E.epoca < 2010 ? [0.235, 0.066, 0.022] : [0.23, 0.07, 0.026];
  t.de(B, 0, 0, -0.026).placa(marco4(an, al, r), 0.026, 0.006, E.epoca < 1985 ? de(satinado, 0x1a1b1d) : NEGRO, { seg: 2 });
  t.de(B, 0, 0, 0.0008).pone(new T.ShapeGeometry(new T.Shape(marco4(an - 0.011, al - 0.011, r - 0.004).map(([x, y]) => new T.Vector2(x, y)))), de(MAT.espejo, 0xdfe6ea));
  t.de(B, 0, 0, -0.03).pone(new T.SphereGeometry(0.013, 12, 8), NEGRO);
  const atras = V(0, 0, -0.034).applyMatrix4(B), sube = Math.min(L.techo(0, ze - 0.02), 5) - 0.02;
  t.en(0, 0, 0).tubo([[atras.x, atras.y, atras.z, 0.006, 0.006], [0, (atras.y + sube) / 2 + 0.01, atras.z - 0.012, 0.0055, 0.0055], [0, sube, atras.z - 0.004, 0.0075, 0.0075]], 8, E.epoca < 1985 ? CROMO : NEGRO);
  if (E.epoca > 1985) t.de(B, 0, -al / 2 - 0.002, -0.006).caja(0.016, 0.012, 0.012, 0.003, HONDO, { n: [1, 1, 1] });
  P.vidrio = at.clone().addScaledVector(n, 0.001);
  P.espejo = V(0, ye - al / 2 + 0.001, ze + 0.03);
  yield;
  // Los parasoles: contra el techo, plegados, con su eje y su gancho.
  for (const s of [-1, 1]) {
    let x = s * c.ancho * 0.5, an = Math.min(0.33, c.ancho * 0.5);
    const z = Math.max(ze + 0.06, (van ? marco(chapa, x, P.techo - 0.22) : pasa(x, marco(chapa, x, P.techo - 0.22))) + 0.085);
    // Donde el techo ya cae hacia el parante, más corto: la punta de afuera quedaba colgando, con el eje a la vista como un hilo negro (Uno, Spazio).
    while (an > 0.2 && bajo(x + s * an * 0.5, z - 0.062) < bajo(x, z) - 0.03) (an -= 0.02), (x -= s * 0.01);
    const y = Math.min(bajo(x, z), bajo(x - s * an * 0.4, z), bajo(x, z - 0.06), bajo(x, z + 0.06), bajo(x + s * an * 0.45, z)) - 0.012,
      dy = Math.max(-0.35, Math.min(0.35, Math.atan2(bajo(x, z + 0.06) - bajo(x, z - 0.06), 0.12)));
    P.parasol = V(x, y, z);
    const Q = de(E.epoca < 1985 ? cuerina : techo, new T.Color(propio.cielo).multiplyScalar(0.86).getHex());
    t.en(x, y, z, -dy).caja(an, 0.015, 0.135, 0.007, Q, { n: [3, 1, 2], deforma: (v) => { if (s * v.x > an * 0.3 && v.z > 0) v.z -= 0.3 * (s * v.x - an * 0.3); } });
    t.en(0, 0, 0).tubo([[x - s * an * 0.5, y + 0.006, z - 0.062, 0.004, 0.004], [x + s * (an * 0.5 + 0.006), y + 0.006, z - 0.062, 0.004, 0.004]], 8, HONDO);
    if (E.epoca > 1990) t.en(x, y - 0.0082, z, Math.PI / 2 - dy, 0, s < 0 ? 0 : Math.PI).cartel(0.09, 0.0385, LUGAR.etiqueta);
    // La manija de agarrarse, arriba de la puerta.
    if (E.epoca > 1985) for (const zm of banca(P, zf, van)) {
      if (s < 0 && zm < P.z + 0.3) continue;
      const xm = Math.min(...F.map((q) => q.x), 0.6) - 0.012, ym = bajo(xm, zm) - 0.012;
      t.en(0, 0, 0).tubo([[s * xm, ym + 0.014, zm - 0.1, 0.01, 0.01], [s * xm, ym - 0.012, zm - 0.085, 0.0075, 0.009], [s * xm, ym - 0.018, zm, 0.007, 0.01], [s * xm, ym - 0.012, zm + 0.085, 0.0075, 0.009], [s * xm, ym + 0.014, zm + 0.1, 0.01, 0.01]], 10, de(plastico, 0x9b9993));
    }
    // El cinturón, del parante a la butaca.
    if (E.epoca > 1975) {
      const zc = P.z + 0.27, yc = Math.min(P.y + 0.62, P.techo - 0.2), xc = (y) => { const l = L.lado(y, zc); return (l < 5 ? l : c.ancho) - 0.05; };
      t.en(0, 0, 0).tubo([[s * xc(yc), yc, zc, 0.006, 0.026], [s * xc(yc - 0.2), yc - 0.2, zc + 0.01, 0.002, 0.024], [s * xc(yc - 0.42), Math.max(c.piso + 0.12, yc - 0.45), zc + 0.015, 0.002, 0.024]], 8, de(tela, 0x232427), { tapas: false });
      t.en(s * (xc(yc) - 0.004), yc, zc).caja(0.014, 0.05, 0.06, 0.006, NEGRO, { n: [1, 1, 1] });
    }
  }
  yield;
  // La oblea de la verificación, en la punta de abajo del parabrisas del lado del acompañante.
  if (nombre !== "r12" && nombre !== "p504") {
    const x = c.ancho * 0.62;
    let z = Zf + 0.12;
    while (z < P.z && L.techo(x, z) < c.cintura + 0.15) z += 0.02;
    const y0 = L.techo(x, z), y1 = L.techo(x, z + 0.08), a = Math.atan2(y1 - y0, 0.08);
    if (y0 < P.techo - 0.15 && y0 > c.cintura) t.en(x, y0 - 0.032, z + 0.01, Math.PI / 2 - Math.min(1.3, Math.max(0.3, a))).cartel(0.06, 0.06, LUGAR.oblea);
  }
}
const banca = (P, zf, van) => (van ? [P.z + 0.02] : [P.z + 0.02, Math.min(P.z + 0.75, zf - 0.2)]);
/** El tapizado de fábrica, o el elegido: la tela de ese color y los costados más oscuros. */
function tapizado(tap, { tapizado: color = null, butaca = 0 }) {
  if (color === null && !butaca) return tap;
  const q = (k) => new T.Color(color).multiplyScalar(k).getHex(), mat = (x) => Math.floor(x / 0x1000000);
  if (color === null) return { ...tap, vivo: tap.vivo || 0xa8262c };
  return { ...tap, rayas: 0, tela: de(mat(tap.tela), color), lado: de(mat(tap.lado), q(0.42)), puerta: de(mat(tap.puerta), q(0.7)), vivo: tap.vivo ? 0xa8262c : undefined };
}
// Una butaca de competición: un casco con los laterales altos, el agujero para los arneses, y los arneses.
function butacaBalde(t, x, y, z, w, tap) {
  const R = 0.3, W = w * 1.02;
  t.en(x, y - 0.1, z - 0.12, 0.14).caja(2 * W, 0.13, 0.54, 0.045, (m) => (Math.abs(m.x) > W * 0.66 ? tap.lado : tap.tela), { n: [10, 2, 5], deforma: (v) => { if (v.y > 0) v.y += 0.075 * suave(W * 0.62, W * 0.95, Math.abs(v.x)); } });
  t.en(x, y - 0.05, z + 0.13, R);
  t.M.multiply(new T.Matrix4().makeTranslation(0, 0.4, 0));
  const forma = (s, a) => (s < 0.62 ? 1 - 0.06 * s : 0.96 - 0.42 * suave(0.62, 0.8, s) + 0.02 * suave(0.85, 1, s)) * a;
  t.caja(2 * W, 0.82, 0.1, 0.035, (m) => (m.z > 0 ? de(MAT.laca, 0x17181b) : Math.abs(m.x) > forma(m.y / 0.82 + 0.5, W) * 0.72 ? tap.lado : tap.tela), {
    n: [12, 14, 1],
    deforma: (v) => {
      const s = v.y / 0.82 + 0.5, a = Math.abs(v.x) / W;
      v.x *= forma(s, 1);
      // Los laterales abrazan: abajo la cadera, al medio las costillas y arriba, apenas, el casco.
      v.z -= suave(0.62, 0.98, a) * (0.1 * suave(0, 0.12, s) * (1 - suave(0.24, 0.36, s)) + 0.105 * suave(0.36, 0.5, s) * (1 - suave(0.64, 0.74, s)) + 0.045 * suave(0.8, 0.88, s));
    },
  });
  for (const s of [-1, 1]) {
    // La ranura del arnés y la cinta que baja.
    t.en(x, y - 0.05, z + 0.13, R);
    t.M.multiply(new T.Matrix4().makeTranslation(s * 0.062, 0.6, -0.052));
    t.caja(0.062, 0.03, 0.008, 0.003, HONDO, { n: [1, 1, 1] });
    t.en(x, y - 0.05, z + 0.13, R);
    t.M.multiply(new T.Matrix4().makeTranslation(s * 0.06, 0.34, -0.058));
    t.caja(0.045, 0.52, 0.005, 0.002, de(tela, tap.vivo || 0xa8262c), { n: [1, 3, 1] });
    t.caja(0.052, 0.03, 0.012, 0.003, CROMO, { n: [1, 1, 1] });
  }
}
// Jaula antivuelco: el arco de atrás de las butacas, el de adelante contra el parabrisas, y los tirantes.
function jaula(t, L, P, c, zb, Zf) {
  const rojo = de(satinado, 0xb3262a), r = 0.019, techo = (x, z) => Math.min(L.techo(x, z), P.techo) - 0.05,
    lado = (y, z) => Math.min(c.ancho + 0.02, L.lado(y, z)) - 0.055,
    arco = (z, zp) => {
      const y1 = techo(0.35, z), x0 = Math.min(lado(c.piso + 0.3, zp), lado(c.cintura - 0.05, zp)), x1 = Math.min(lado(y1 - 0.06, z), x0);
      return [[-x0, c.piso, zp], [-x0, c.cintura - 0.05, zp + (z - zp) * 0.35], [-x1, y1 - 0.07, z], [-x1 + 0.07, techo(x1 - 0.07, z), z], [0, techo(0, z), z], [x1 - 0.07, techo(x1 - 0.07, z), z], [x1, y1 - 0.07, z], [x0, c.cintura - 0.05, zp + (z - zp) * 0.35], [x0, c.piso, zp]];
    },
    cano = (Q, n = 10) => t.en(0, 0, 0).tubo(new T.CatmullRomCurve3(Q.map((q) => V(...q)), false, "catmullrom", 0.15).getPoints((Q.length - 1) * 3).map((q) => [q.x, q.y, q.z, r, r]), n, rojo),
    za = P.z + 0.36;
  let zd = Zf + 0.3;
  while (zd < P.z - 0.2 && L.techo(0.3, zd) < P.techo - 0.08) zd += 0.03;
  const A = arco(za, za), D = arco(zd, Math.min(zd, Zf + 0.42));
  cano(A);
  cano(D);
  for (const k of [3, 5]) cano([A[k], D[k]]);
  for (const s of [-1, 1]) {
    // La barra de la puerta, baja para poder entrar, y el tirante de atrás.
    cano([[s * Math.abs(A[1][0]), P.y + 0.02, za], [s * Math.abs(D[0][0]), P.y - 0.12, D[0][2]]]);
    cano([[s * (Math.abs(A[3][0]) - 0.02), A[3][1], za], [s * Math.min(0.5, lado(P.y, zb)), Math.min(P.y + 0.12, c.cintura - 0.1), zb]]);
  }
  cano([[-Math.abs(A[1][0]), c.cintura - 0.1, za], [Math.abs(A[1][0]), P.y - 0.05, za]]);
  cano([[-Math.abs(A[1][0]) + 0.01, c.cintura - 0.02, za], [Math.abs(A[1][0]) - 0.01, c.cintura - 0.02, za]]);
}
// Lo que se mueve, cada cosa en los ejes de su hueso: las agujas y las flechas (el tablero), la palanca, los pedales y lo que cuelga del espejo.
function movibles(t, P, { nombre, piso, colgante }) {
  agujas(t, nombre, P, { aguja: [HUESO.agujaV, HUESO.agujaR], flecha: [HUESO.flechaI, HUESO.flechaD] });
  t.hueso = HUESO.palanca;
  P.perilla = palanca(t, nombre);
  // Los pedales, colgados.
  P.pedal = [[HUESO.acelerador, 0.12, 0.035, 0.1], [HUESO.freno, 0.03, 0.06, 0.05], [HUESO.embrague, -0.05, 0.05, 0.05]].map(([h, dx, w, l]) => {
    t.hueso = h;
    t.en(0, 0, 0).tubo([[0, 0, 0, 0.008, 0.008], [0, -0.2, 0.02, 0.008, 0.008]], 6, GRIS);
    t.en(0, -0.21, 0.026, -0.35).caja(w, l, 0.014, 0.005, de(goma, 0x1c1d1f), { n: [1, 1, 1] });
    t.fino = true;
    for (let k = 0; k < Math.round(l / 0.012); k++) t.en(0, -0.21, 0.026, -0.35).caja(w * 0.86, 0.004, 0.018, 0.001, de(goma, 0x26272a), { n: [1, 1, 1], deforma: (v) => (v.y += (k + 0.5) * 0.012 - l / 2) });
    t.fino = false;
    return [h, V(P.x + dx, piso + 0.36, P.z - 0.77)];
  });
  t.hueso = HUESO.colgante;
  const hilo = (l, q = de(tela, 0x1a1a1c)) => t.en(0, 0, 0).tubo([[0, 0, 0, 0.0012, 0.0012], [0, -l, 0, 0.0012, 0.0012]], 4, q);
  if (colgante === 1) {
    // La cinta roja contra la envidia: el moño y las dos puntas.
    hilo(0.03, de(tela, 0xb3141c));
    for (const s of [-1, 1]) {
      t.en(0, 0, 0).tubo([[0, -0.03, 0, 0.002, 0.007], [s * 0.022, -0.018, 0.003, 0.002, 0.009], [s * 0.03, -0.03, 0, 0.002, 0.008], [s * 0.018, -0.04, -0.003, 0.002, 0.008], [0, -0.03, 0, 0.002, 0.007]], 6, de(tela, 0xb3141c));
      t.tubo([[0, -0.03, 0, 0.002, 0.007], [s * 0.012, -0.07, 0.002, 0.0015, 0.008], [s * 0.016, -0.115, 0, 0.0012, 0.008]], 6, de(tela, 0xa01018));
    }
  } else if (colgante === 2)
    for (const s of [-1, 1]) {
      // Dados de peluche.
      const y = -0.1 - 0.025 * (s + 1);
      t.en(0, 0, 0).tubo([[0, 0, 0, 0.0012, 0.0012], [s * 0.022, y + 0.02, 0, 0.0012, 0.0012]], 4, de(alfombra, 0xe8e4da));
      t.en(s * 0.024, y, 0, 0.3 * s, 0.5 * s, 0.2).caja(0.042, 0.042, 0.042, 0.009, de(alfombra, 0xe8e4da), { n: [1, 1, 1] });
      for (const [u, v] of [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]]) {
        t.pone(new T.CircleGeometry(0.0038, 8).translate(u * 0.0105, v * 0.0105, 0.0214), de(alfombra, 0x0c0c0d));
        if (u) t.pone(new T.CircleGeometry(0.0038, 8).translate(u * 0.0105, v * 0.0105, 0.0214).rotateY(s * Math.PI / 2), de(alfombra, 0x0c0c0d));
      }
    }
  else if (colgante === 3) {
    // Un banderín celeste y blanco con su sol.
    hilo(0.02);
    t.en(0, -0.021, 0).caja(0.09, 0.006, 0.006, 0.002, de(MAT.madera, 0x5b4630), { n: [1, 1, 1] });
    for (const z of [0.001, -0.001]) for (const [a, b, q] of [[0, 1, de(tela, 0x74acdf)], [1, 2, de(tela, 0xf2f2ee)], [2, 3, de(tela, 0x74acdf)]]) t.en(0, -0.024, z).sabana(1, 1, (u, v) => { const x = -0.042 + ((a + (b - a) * u) / 3) * 0.084; return [x, -v * (0.075 + 0.045 * (1 - Math.abs(x) / 0.042)), 0]; }, q);
    for (const z of [0.002, -0.002]) t.en(0, -0.066, z).pone(new T.CircleGeometry(0.008, 14), de(tela, 0xe0a92e));
  } else if (colgante === 4) {
    // Un rosario: la vuelta de cuentas, la medalla y la cruz.
    for (let k = 0; k < 22; k++) { const g = (k / 22) * 2 * Math.PI; t.en(0.026 * Math.sin(g), -0.055 + 0.055 * Math.cos(g), 0).pone(new T.OctahedronGeometry(0.0042, 1), de(MAT.madera, 0x4a2a17)); }
    hilo(0.001);
    t.en(0, -0.112, 0).pone(new T.CylinderGeometry(0.007, 0.007, 0.002, 12).rotateX(Math.PI / 2), CROMO);
    t.en(0, -0.145, 0).caja(0.006, 0.045, 0.004, 0.0015, de(MAT.madera, 0x4a2a17), { n: [1, 1, 1] });
    t.en(0, -0.138, 0).caja(0.026, 0.006, 0.004, 0.0015, de(MAT.madera, 0x4a2a17), { n: [1, 1, 1] });
  }
  t.hueso = 0;
}

// En sus ejes: el centro en 0, el aro en el plano xy y el conductor del lado de +z. cual: 0 el de fábrica, 1 deportivo, 2 de madera, 3 achatado abajo.
function volante(t, P, nombre, cual = 0) {
  t.hueso = HUESO.volante;
  if (cual) {
    const chato = (g) => { if (cual === 3) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.72 * P.r) p.setY(i, -0.72 * P.r + 0.16 * (p.getY(i) + 0.72 * P.r)); g.computeVertexNormals(); } return g; },
      aro = cual === 2 ? de(MAT.madera, 0x8a4f24) : de(MAT.cuero, 0x26282c);
    t.en(0, 0, 0).pone(chato(new T.TorusGeometry(P.r, cual === 2 ? 0.013 : 0.0165, 12, 48)), aro);
    if (cual === 2) for (let k = 0; k < 16; k++) { const g = ((k + 0.5) / 16) * 2 * Math.PI; t.en(Math.cos(g) * P.r, Math.sin(g) * P.r, 0.0125).pone(new T.CircleGeometry(0.0034, 8), CROMO); }
    else t.en(0, 0, 0).pone(new T.TorusGeometry(P.r, 0.0172, 10, 3, 0.09).rotateZ(Math.PI / 2 - 0.045), de(cuerina, 0xc8202a)); // la marca de las doce
    const metal = cual === 2 ? CROMO : de(MAT.satinado, 0x44474c);
    for (const a of cual === 3 ? [0.1, Math.PI - 0.1, -Math.PI / 2] : [0, Math.PI, -Math.PI / 2]) {
      const R = a === -Math.PI / 2 && cual === 3 ? 0.76 * P.r : P.r, c = Math.cos(a), s = Math.sin(a);
      t.en(0, 0, 0).tubo([[c * 0.03, s * 0.03, -0.022, 0.024, 0.0035], [c * R * 0.6, s * R * 0.6, -0.014, 0.017, 0.003], [c * R, s * R, 0, 0.015, 0.0035]], 8, metal);
      for (const k of [0.45, 0.62, 0.78]) t.en(c * R * k, s * R * k, -0.0105 + 0.004 * k).pone(new T.CircleGeometry(0.0062, 10), HONDO);
    }
    t.en(0, 0, -0.012).pone(new T.CylinderGeometry(0.034, 0.038, 0.034, 22).rotateX(Math.PI / 2), NEGRO);
    t.en(0, 0, 0.0055).pone(new T.CircleGeometry(0.026, 20), cual === 2 ? de(MAT.laca, 0x74acdf) : de(satinado, 0x4a4d52));
    t.en(0, 0, 0).tubo([[0, 0, -0.03, 0.032, 0.032], [0, 0, -0.17, 0.038, 0.038]], 10, NEGRO);
    return;
  }
  volanteDe(t, nombre, P.r);
}

// Alto sentado de 87 cm. Las piernas, el tronco y la cabeza, en los ejes de la cadera; los brazos, cada uno a lo largo de -z desde su raíz.
const BRAZO = 0.285,
  ANTE = 0.25,
  RECOSTADO = 0.27;
function* persona(t, P) {
  const remera = de(ropa, 0x4a6684),
    jean = de(ropa, 0x34435c),
    pelo = de(alfombra, 0x2a1d14),
    CARNE = de(MAT.piel, PIEL),
    I = [0, 0, 0];
  t.en(...I);
  t.hueso = HUESO.tronco;
  // Tronco, derecho: lo recuesta el hueso.
  t.tubo([[0, -0.06, 0, 0.12, 0.08], [0, 0, 0, 0.17, 0.115], [0, 0.1, -0.004, 0.16, 0.112], [0, 0.22, -0.006, 0.158, 0.108], [0, 0.34, -0.004, 0.176, 0.116], [0, 0.43, 0, 0.19, 0.11], [0, 0.485, 0.004, 0.17, 0.088], [0, 0.52, 0.006, 0.11, 0.066], [0, 0.54, 0.004, 0.066, 0.06]], 16, (m) => (m.y < 0.0 ? jean : remera));
  yield;
  // Hombros: la caída desde el cuello, que termina adentro de la manga (una bola entera en la punta era de maniquí).
  for (const s of [-1, 1]) {
    t.en(...I).tubo([[s * 0.035, 0.525, 0.006, 0.045, 0.05], [s * 0.09, 0.503, 0.006, 0.05, 0.062], [s * 0.145, 0.474, 0.004, 0.053, 0.063], [s * 0.178, 0.447, 0.002, 0.047, 0.054]], 12, remera);
  }
  // El cuello de la remera.
  t.en(...I).pone(new T.TorusGeometry(0.06, 0.0085, 5, 14).rotateX(Math.PI / 2 + 0.2).translate(0, 0.541, 0), de(ropa, 0x3a5069));
  // Cinturón de seguridad, del hombro de la puerta a la cadera de adentro.
  t.en(...I).sabana(1, 12, (u, v) => {
    const x = -0.13 + 0.26 * v + (u - 0.5) * 0.045,
      y = 0.5 - 0.46 * v + (u - 0.5) * 0.028,
      k = Math.max(0, 1 - (x / 0.185) ** 2);
    return [x, y, -0.006 - 0.127 * Math.sqrt(k) - (v < 0.12 ? -0.03 * (1 - v / 0.12) : 0)];
  }, de(tela, 0x1b1c1e));
  t.hueso = HUESO.cabeza;
  t.en(...I);
  yield;
  // Cuello y cabeza, desde la base del cuello.
  t.tubo([[0, -0.03, 0.004, 0.056, 0.056], [0, 0.03, -0.004, 0.05, 0.053], [0, 0.085, -0.012, 0.05, 0.054]], 12, CARNE);
  t.tubo(
    [[0, 0.058, -0.052, 0.024, 0.026], [0, 0.072, -0.04, 0.045, 0.055], [0, 0.1, -0.026, 0.06, 0.08], [0, 0.135, -0.018, 0.069, 0.092], [0, 0.17, -0.014, 0.073, 0.097], [0, 0.205, -0.012, 0.073, 0.098], [0, 0.24, -0.01, 0.066, 0.089], [0, 0.265, -0.008, 0.048, 0.066], [0, 0.278, -0.008, 0.02, 0.028]],
    16,
    CARNE,
  );
  yield;
  // Pelo: un casquete que baja por la nuca y las sienes.
  t.sabana(22, 8, (u, v) => {
    const a = u * 2 * Math.PI,
      nuca = Math.cos(a), // 1 atrás
      baja = 0.225 - 0.105 * suave(-0.35, 0.55, nuca),
      y = baja + (0.29 - baja) * Math.sin((v * Math.PI) / 2),
      k = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - 0.19) / 0.1) ** 2)) * (1.02 + 0.014 * Math.sin(a * 9 + 5 * v) * (1 - v));
    return [-0.081 * k * Math.sin(a), y, -0.012 + (0.106 - 0.004 * v) * k * nuca];
  }, pelo);
  // Cara: nariz, cejas, ojos, boca, orejas.
  t.tubo([[0, 0.142, -0.112, 0.016, 0.013], [0, 0.155, -0.117, 0.014, 0.014], [0, 0.192, -0.106, 0.008, 0.009]], 8, CARNE);
  for (const s of [-1, 1]) {
    t.en(s * 0.03, 0.19, -0.0985).pone(new T.SphereGeometry(0.0115, 10, 6).scale(1.15, 0.6, 0.6), de(MAT.laca, 0xe6e2dc));
    t.en(s * 0.03, 0.19, -0.105).pone(new T.SphereGeometry(0.0052, 8, 5).scale(1, 1, 0.5), de(MAT.laca, 0x20140d));
    // El párpado de arriba: sin él miraba fijo.
    t.en(s * 0.03, 0.1925, -0.0975, -0.25).pone(new T.SphereGeometry(0.0135, 10, 4, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1.15, 0.62, 0.72), de(MAT.piel, 0xa0705a));
    t.en(s * 0.032, 0.208, -0.1, 0, s * -0.25, s * -0.08).caja(0.036, 0.007, 0.012, 0.003, pelo, { n: [2, 1, 1] });
    t.en(s * 0.0755, 0.165, -0.006, 0, s * 0.3).pone(new T.SphereGeometry(0.018, 8, 6).scale(0.4, 1.4, 0.9), CARNE);
  }
  // La boca: dos labios finos y las comisuras para atrás.
  t.en(...I).tubo([[-0.021, 0.1185, -0.0955, 0.0015, 0.0015], [-0.009, 0.1205, -0.1025, 0.0034, 0.003], [0.009, 0.1205, -0.1025, 0.0034, 0.003], [0.021, 0.1185, -0.0955, 0.0015, 0.0015]], 6, de(MAT.piel, 0x8c574a));
  t.tubo([[-0.02, 0.1175, -0.0955, 0.0015, 0.0015], [0, 0.1145, -0.1035, 0.0042, 0.0036], [0.02, 0.1175, -0.0955, 0.0015, 0.0015]], 6, de(MAT.piel, 0x9a6654));
  for (const s of [-1, 1]) {
    const D = s > 0;
    t.hueso = D ? HUESO.brazoD : HUESO.brazoI;
    t.en(...I).tubo([[0, 0, 0.058, 0.018, 0.018], [0, 0, 0.049, 0.037, 0.037], [0, 0, 0.028, 0.052, 0.052], [0, 0, -0.005, 0.058, 0.058], [0, 0, -0.06, 0.056, 0.057], [0, 0, -0.15, 0.049, 0.05], [0, 0, -0.19, 0.047, 0.048], [0, 0, -0.192, 0.041, 0.042], [0, 0, -0.25, 0.038, 0.039], [0, 0, -BRAZO - 0.01, 0.036, 0.037]], 12, (m) => (m.z > -0.19 ? remera : CARNE));
    t.hueso = D ? HUESO.anteD : HUESO.anteI;
    // El antebrazo: el codo, el bulto del músculo del lado de arriba y la muñeca chata.
    t.tubo([[0, 0, 0.014, 0.03, 0.03], [0, 0.002, -0.004, 0.038, 0.037], [s * 0.002, 0.003, -0.045, 0.0425, 0.041], [s * 0.003, 0.002, -0.085, 0.041, 0.0385], [s * 0.002, 0.001, -0.13, 0.0355, 0.0325], [0, 0, -0.175, 0.0295, 0.026], [0, 0, -0.215, 0.0265, 0.0215], [0, 0, -ANTE + 0.018, 0.0258, 0.0218], [0, 0, -ANTE + 0.004, 0.0243, 0.0212], [0, 0, -ANTE - 0.01, 0.0212, 0.0182], [0, 0, -ANTE - 0.024, 0.013, 0.01]], 18, CARNE);
    if (!D) {
      // El reloj: la malla, la caja y la esfera.
      t.en(0, 0, -0.213).torno([[0.0275, -0.009], [0.0288, -0.0075], [0.0288, 0.0075], [0.0275, 0.009]], de(cuerina, 0x2a1c14), { seg: 22 });
      t.en(0, 0.0275, -0.213, -Math.PI / 2).torno([[0.0175, -0.004], [0.0182, 0.001], [0.0172, 0.0042], [0.0155, 0.0046], [0.015, 0.0036]], CROMO, { seg: 24 });
      t.en(0, 0.0312, -0.213, -Math.PI / 2, 0, Math.PI / 2).cartel(0.0215, 0.0215, LUGAR.hora, 0.05);
      t.en(0, 0.031, -0.213, -Math.PI / 2).pone(new T.CircleGeometry(0.0152, 22).translate(0, 0, -0.0006), de(MAT.laca, 0x0c0d0e));
    }
    // La mano, cerrada sobre el aro (manos.js).
    t.hueso = D ? HUESO.manoD : HUESO.manoI;
    mano(t.en(...I), s, PIEL);
  }
  yield;
  // Piernas: a los pedales, quietas.
  t.hueso = HUESO.piernas;
  for (const s of [-1, 1]) {
    const x = s * 0.09;
    t.en(...I).tubo([[x, 0, 0.02, 0.085, 0.085], [x * 1.1, 0.035, -0.14, 0.083, 0.08], [x * 1.3, 0.075, -0.3, 0.07, 0.068], [x * 1.4, 0.09, -0.41, 0.06, 0.06], [x * 1.4, 0.06, -0.455, 0.055, 0.055], [x * 1.1 + 0.03, -0.1, -0.56, 0.05, 0.052], [x + 0.05, -0.23, -0.66, 0.04, 0.043]], 12, jean);
    t.en(x + 0.05, -0.25, -0.71, 0.35).caja(0.085, 0.08, 0.25, 0.03, de(cuerina, 0x222326), { n: [1, 1, 2] });
  }
}

/** El interior de un auto: `malla` para colgar de la chapa y `anda(p, dt, { conductor })` cada cuadro. */
export class Interior {
  /** Lo mismo que el constructor, de a pedazos: un interior son unos 300 ms y car.js los reparte en cuadros. */
  static *arma(nombre, c, chapa, gusto = {}) {
    const I = new Interior(nombre, c, chapa, gusto, yield* arma(nombre, c, chapa, gusto));
    yield;
    yield* I.#ata(chapa);
    yield* I.#cielo(chapa);
    return I;
  }
  constructor(nombre, c, chapa, gusto = {}, hecho = null) {
    const { g, base, P, L } = hecho || corre(arma(nombre, c, chapa, gusto));
    Object.assign(this, { nombre, c, P, L, base_: base, giro: 0, lado: 0, cabeceo: 0, mira: 0, kmh: 0, vueltas: 0, cambio: 0, marcha: 1, luces: 0, abierta: [false, false], cortesia: 0, pendulo: [0, 0, 0, 0] });
    this.huesos = Array.from({ length: HUESOS }, () => {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      return b;
    });
    const m = (this.malla = new T.SkinnedMesh(g, pintura()));
    m.add(...this.huesos);
    m.bind(new T.Skeleton(this.huesos, this.huesos.map(() => new T.Matrix4())), new T.Matrix4());
    m.name = "interior";
    const inversa = new T.Matrix4(), E = tableroDe(nombre), noche = new T.Color(...(E.noche || [1, 1, 1])), cuadro = V(P.x, P.dialY, P.dialZ + 0.05);
    m.onBeforeRender = (r, e, camara) => {
      U.ojoI.value.setFromMatrixPosition(camara.matrixWorld).applyMatrix4(inversa.copy(m.matrixWorld).invert());
      U.cajaI.value.set(c.ancho, this.abierta[U.ojoI.value.x < 0 ? 0 : 1] ? -9 : c.cintura - 0.05);
      // La lámina se dibuja la primera vez que se la ve.
      U.lamI.value = typeof document === "undefined" ? null : lamina(nombre, E.lamina);
      U.nocheI.value.copy(noche);
      U.cuadroI.value.copy(cuadro);
      U.techoI.value = this.cortesia;
      const k = Math.round(this.kmh);
      U.digI.value.set(k > 99 ? Math.floor(k / 100) : 10, k > 9 ? Math.floor(k / 10) % 10 : 10, k % 10, 0);
      m.material.uniformsNeedUpdate = true;
    };
    m.castShadow = false;
    m.receiveShadow = true;
    m.boundingSphere = new T.Sphere(V(0, P.y + 0.2, P.z), 2.4);
    m.boundingBox = new T.Box3(V(-1, 0, P.z - 2), V(1, 2, P.z + 2));
    this.base = P.base;
    this.anda({}, 1);
    if (!hecho) corre(this.#ata(chapa)), corre(this.#cielo(chapa));
  }
  /** De lejos no se dibujan las puntadas ni las marquitas. */
  detalle(lejos) {
    this.malla.geometry.setDrawRange(0, lejos > 7 ? this.base_ : Infinity);
  }
  /** Cuánto cielo le llega a cada vértice (interior-luz.js), con todo en su lugar de siempre. */
  *#cielo(chapa) {
    const { position: p, normal: n, dato, skinIndex: h } = this.malla.geometry.attributes, I = this.malla.geometry.index.array, q = new Float32Array(3 * this.base_), quieto = new Uint8Array(this.base_ / 3);
    for (let i = 0; i < this.base_; i++) {
      const j = I[i];
      q[3 * i] = p.getX(j); q[3 * i + 1] = p.getY(j); q[3 * i + 2] = p.getZ(j);
      const k = h.getX(j);
      if (!k || DE_PUERTA(k)) quieto[(i / 3) | 0] = 1;
    }
    yield;
    const luz = yield* luzDeCabina(chapa, q, this.base_ / 3, (t) => quieto[t]), ojo = this.ojos(V()), a = V(), b = V();
    yield;
    for (let i = 0; i < p.count; i++) {
      if (i % 6000 === 5999) yield;
      const M = this.huesos[h.getX(i)].matrix;
      a.fromBufferAttribute(p, i).applyMatrix4(M);
      b.fromBufferAttribute(n, i).transformDirection(M);
      // De las sábanas (el tapizado, el techo) se ve la cara que da a quien maneja.
      if (b.x * (ojo.x - a.x) + b.y * (ojo.y - a.y) + b.z * (ojo.z - a.z) < 0 && !(h.getX(i) > 1 && h.getX(i) < 11)) b.negate();
      dato.setZ(i, luz(a.x, a.y, a.z, b.x, b.y, b.z));
    }
    dato.needsUpdate = true;
  }
  // Cada vértice de lo fijo cerca de la chapa, con los cuatro de ella que tiene más a mano: si un golpe los corre, va con ellos (sigue).
  *#ata(chapa, sana = null) {
    const K = 0.16,
      p = chapa.attributes.position,
      a = sana || p.array,
      nudos = new Map(),
      vistos = new Set(),
      g = this.malla.geometry,
      q = this.sana || g.attributes.position.array,
      h = g.attributes.skinIndex.array,
      quienes = [],
      ata = [],
      peso = [];
    // Las claves, números y no textos, y los cuatro más cercanos sin ordenar la lista entera: son cien mil vértices, y cambiar una butaca en el
    // taller lo hace de nuevo.
    const clave = (x, y, z) => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096,
      cual = new Int32Array(4),
      lejosD = new Float64Array(4);
    for (let i = 0; i < p.count; i++) {
      const l = clave(Math.round(a[3 * i] * 500), Math.round(a[3 * i + 1] * 500), Math.round(a[3 * i + 2] * 500));
      if (vistos.has(l)) continue;
      vistos.add(l);
      const k = clave(Math.floor(a[3 * i] / K), Math.floor(a[3 * i + 1] / K), Math.floor(a[3 * i + 2] / K)),
        n = nudos.get(k);
      if (n) n.push(i);
      else nudos.set(k, [i]);
    }
    const hechos = new Map();
    yield;
    for (let i = 0; i < q.length / 3; i++) {
      if (i % 4000 === 3999) yield;
      if (h[4 * i] && !DE_PUERTA(h[4 * i])) continue;
      const [x, y, z] = [q[3 * i], q[3 * i + 1], q[3 * i + 2]],
        l = (Math.round((x + 4) * 1e4) * 1e5 + Math.round((y + 4) * 1e4)) * 1e5 + Math.round((z + 4) * 1e4);
      let r = hechos.get(l);
      if (r === undefined) {
        const c = [Math.floor(x / K), Math.floor(y / K), Math.floor(z / K)];
        let hay = 0;
        lejosD.fill(0.36 * 0.36);
        for (let A = -2; A <= 2; A++)
          for (let B = -2; B <= 2; B++)
            for (let C = -2; C <= 2; C++)
              {
                const de = nudos.get(clave(c[0] + A, c[1] + B, c[2] + C));
                if (!de) continue;
                for (let q = 0; q < de.length; q++) {
                  const j = de[q],
                    dx = a[3 * j] - x,
                    dy = a[3 * j + 1] - y,
                    dz = a[3 * j + 2] - z,
                    d = dx * dx + dy * dy + dz * dz;
                  if (d >= lejosD[3]) continue;
                  let k = 3;
                  for (; k > 0 && lejosD[k - 1] > d; k--) (lejosD[k] = lejosD[k - 1]), (cual[k] = cual[k - 1]);
                  lejosD[k] = d;
                  cual[k] = j;
                  if (hay < 4) hay++;
                }
              }
        if (hay) {
          const s = Array.from({ length: hay }, (_, k) => [Math.sqrt(lejosD[k]), cual[k]]),
            w = s.map(([d]) => 1 / (d + 0.02) ** 2),
            T_ = w.reduce((m, v) => m + v, 0),
            lejos = 1 - suave(0.16, 0.36, s[0][0]);
          r = [Array.from({ length: 4 }, (_, k) => s[Math.min(k, s.length - 1)][1]), Array.from({ length: 4 }, (_, k) => (k < s.length ? (lejos * w[k]) / T_ : 0))];
        } else r = null;
        hechos.set(l, r);
      }
      if (!r) continue;
      quienes.push(i);
      ata.push(...r[0]);
      peso.push(...r[1]);
    }
    Object.assign(this, { quienes: Uint32Array.from(quienes), ata: Uint32Array.from(ata), peso: Float32Array.from(peso), sana: this.sana || q.slice(), chapaSana: a.slice(), version: p.version });
  }
  /** La chapa cambió (chapa.js la abolla en el lugar): el tapizado y el tablero se corren con ella y no asoman. */
  sigue({ geometry, userData }, ms = 2) {
    const p = geometry.attributes.position;
    // Lo que quedó asomando del golpe anterior se termina de meter en los cuadros que siguen: medir la chapa entera lleva unos 20 ms.
    for (const t = performance.now(); this.apreta && p.version === this.version && performance.now() - t < ms; ) if (this.apreta.next().done) this.apreta = null;
    // choques.js la cambia por una con los triángulos grandes partidos: se ata de nuevo, a la sana.
    if (p.array.length !== this.chapaSana.length) corre(this.#ata(geometry, userData.orig?.position)), (this.version = -1);
    if (p.version === this.version) return;
    this.version = p.version;
    const a = p.array,
      b = this.chapaSana,
      at = this.malla.geometry.attributes.position,
      q = at.array;
    this.quienes.forEach((i, n) => {
      let x = 0,
        y = 0,
        z = 0,
        mx = 0,
        mz = 0;
      for (let k = 4 * n; k < 4 * n + 4; k++) {
        const j = 3 * this.ata[k],
          w = this.peso[k];
        x += w * (a[j] - b[j]);
        y += w * (a[j + 1] - b[j + 1]);
        z += w * (a[j + 2] - b[j + 2]);
        if (w > 0.02) {
          if (Math.abs(a[j] - b[j]) > Math.abs(mx)) mx = a[j] - b[j];
          if (Math.abs(a[j + 2] - b[j + 2]) > Math.abs(mz)) mz = a[j + 2] - b[j + 2];
        }
      }
      // Un poco más adentro que ella (lo que más se corrió de las cuatro): entre vértice y vértice la chapa queda derecha.
      const s = this.sana,
        l = Math.min(1, 2 * (this.peso[4 * n] + this.peso[4 * n + 1] + this.peso[4 * n + 2] + this.peso[4 * n + 3]));
      q[3 * i] = s[3 * i] + 0.35 * x + 0.75 * l * mx;
      q[3 * i + 1] = s[3 * i + 1] + y;
      q[3 * i + 2] = s[3 * i + 2] + 0.35 * z + 0.75 * l * mz;
    });
    at.needsUpdate = true;
    this.apreta = userData.orig ? this.#aprieta(geometry) : null;
  }
  /** Con la chapa ya abollada: lo del costado que sigue asomando entre vértice y vértice se corre hasta quedar del lado de adentro. */
  *#aprieta(geometry) {
    const L = yield* limita(geometry, this.c), at = this.malla.geometry.attributes.position, q = at.array, h = this.malla.geometry.attributes.skinIndex.array;
    let n = 0;
    for (const i of this.quienes) {
      if (++n % 3000 === 0) yield;
      // (Con la puerta abierta la matriz del hueso no es la identidad: esas quedan como estaban.)
      if (h[4 * i] && this.abierta[h[4 * i] === HUESO.puertaI ? 0 : 1]) continue;
      const x = q[3 * i], tope = L.lado(q[3 * i + 1], q[3 * i + 2]) - 0.004;
      if (Math.abs(x) > tope && tope > 0.4) q[3 * i] = Math.sign(x) * tope;
    }
    at.needsUpdate = true;
  }
  /** Dónde tiene los ojos el que maneja, en los ejes de la chapa. */
  ojos(v) {
    const { P } = this;
    return v.set(P.x + 0.012 * this.lado * 0.6, P.y + 0.625, P.z + 0.1 + 0.004 * this.cabeceo);
  }
  /** Las puertas, abiertas o no (aberturas.js): el tapizado va con ellas. */
  puertas(A, dt = 0.016) {
    this.cortesia += ((A && A.k.puertaI + A.k.puertaD > 0.002 ? 1 : 0) - this.cortesia) * (1 - Math.exp(-dt / 0.25));
    ["puertaI", "puertaD"].forEach((k, i) => {
      this.abierta[i] = !!A && A.k[k] > 0.002;
      const b = this.huesos[HUESO.puertaI + i];
      if (this.abierta[i]) A.matriz(k, b.matrix);
      else b.matrix.identity();
      b.matrixWorldNeedsUpdate = true;
    });
  }
  /** Agujas, flechas, palanca, pedales y lo que cuelga del espejo. luces: 0 apagadas, 1 la derecha, -1 la izquierda, 2 las dos. */
  #tablero(p, dt, v, luces) {
    const B = this.huesos, P = this.P, k = (s) => 1 - Math.exp(-Math.min(1, dt) / s),
      pone = (h, m) => (B[h].matrix.copy(m), (B[h].matrixWorldNeedsUpdate = true)),
      giro = new T.Matrix4(), M = new T.Matrix4();
    this.kmh += (Math.abs(v) * 3.6 - this.kmh) * k(0.09);
    this.vueltas += ((p.rpm || 0) / 1000 - this.vueltas) * k(0.06);
    // La nafta, que se mueve con el auto.
    this.nafta = 0.62 + 0.012 * this.cabeceo * 0.3 + 0.01 * this.lado * 0.3;
    P.dial.forEach((d, i) => pone(HUESO.agujaV + i, M.copy(d.M).multiply(giro.makeRotationZ(d.a0 + (d.a1 - d.a0) * Math.min(1, d.que === "v" ? this.kmh / d.max : d.que === "r" ? this.vueltas / d.max : this.nafta) - Math.PI / 2))));
    [luces === -1 || luces === 2, luces === 1 || luces === 2].forEach((si, i) => pone(HUESO.flechaI + i, si ? P.flecha[i] : M.makeScale(0, 0, 0).setPosition(P.x, P.y, P.z)));
    // La palanca, en la H de siempre: 1-2, 3-4, 5 y la marcha atrás abajo a la derecha.
    const g = p.gear ?? 1;
    if (g !== this.marcha) {
      if (dt < 0.5) this.cambio = 0.42;
      this.marcha = g;
    }
    this.cambio = Math.max(0, this.cambio - dt);
    const [mx, mz] = g < 0 ? [1, 1] : g === 0 ? [0, 0] : g > 5 ? [1.6, g % 2 ? -1 : 1] : [Math.floor((g - 1) / 2) - 1, g % 2 ? -1 : 1];
    this.pal ??= [mx, mz];
    this.pal[0] += (mx - this.pal[0]) * k(0.05);
    this.pal[1] += (mz - this.pal[1]) * k(0.05);
    // En ralentí tiembla con el motor.
    const tiembla = 0.006 * Math.max(0, 1 - Math.abs(v) / 4) * Math.sin((this.reloj = (this.reloj || 0) + dt) * 71);
    pone(HUESO.palanca, M.makeRotationFromEuler(new T.Euler(0.17 * this.pal[1] + tiembla, 0, -0.13 * this.pal[0])).setPosition(P.palanca));
    const pisa = [p.throttle || 0, p.brake || 0, Math.max(p.embrague || 0, this.cambio > 0.1 ? 1 : 0)];
    this.pisa ??= [0, 0, 0];
    P.pedal.forEach(([h, at], i) => {
      this.pisa[i] += (Math.min(1, pisa[i]) - this.pisa[i]) * k(0.05);
      pone(h, M.makeRotationX(0.28 * this.pisa[i]).setPosition(at));
    });
    // Un péndulo de verdad: se queda atrás en la frenada y se va para afuera en la curva.
    const q = this.pendulo, w = 9.8 / 0.09;
    for (let r = Math.min(dt, 0.2); r > 1e-6; r -= 1 / 120) {
      const h = Math.min(r, 1 / 120);
      for (const [i, a] of [[0, this.cabeceo], [1, this.lado]]) {
        q[2 + i] += (-w * (q[i] - Math.atan2(a, 9.8)) - 2.6 * q[2 + i]) * h;
        q[i] += q[2 + i] * h;
      }
    }
    pone(HUESO.colgante, M.makeRotationFromEuler(new T.Euler(Math.max(-1.2, Math.min(1.2, q[0])), 0, Math.max(-1.2, Math.min(1.2, -q[1])))).setPosition(P.espejo));
  }
  /** p: el auto (steer en rad, + a la derecha; ay, ax en m/s²). sinCabeza: con la cámara en los ojos de quien maneja. */
  anda(p, dt, { conductor = true, luces = 0, sinCabeza = false } = {}) {
    const B = this.huesos,
      P = this.P,
      k = (s) => 1 - Math.exp(-Math.min(1, dt) / s);
    // 2,6 vueltas de volante de tope a tope serían las manos cruzándose: se dibuja algo menos de una y media.
    this.giro += (7 * (p.steer || 0) - this.giro) * k(0.05);
    this.lado += (Math.max(-9, Math.min(9, p.ay || 0)) - this.lado) * k(0.16);
    this.cabeceo += (Math.max(-9, Math.min(9, p.ax || 0)) - this.cabeceo) * k(0.16);
    // La cabeza: para donde dobla; marcha atrás, sobre el hombro derecho; y en la recta, cada tanto, una ojeada a un espejo.
    const v = (p.vx || 0) * Math.sin(p.h || 0) - (p.vz || 0) * Math.cos(p.h || 0);
    this.atras = v < -0.7 || (this.atras && v < -0.15);
    this.ojeada = (this.ojeada ?? 6) - dt;
    if (this.ojeada < -0.75) this.ojeada = 7 + 8 * Math.random();
    const espejo = this.ojeada < 0 && v > 5 && Math.abs(p.steer || 0) < 0.06 ? (this.derecha ? 0.42 : -0.5) : 0;
    if (!espejo && this.ojeada > 0 && this.ojeada < 0.2) this.derecha = Math.random() < 0.6;
    const mira = this.atras ? 1.2 : espejo || Math.max(-0.5, Math.min(0.5, 0.9 * (p.steer || 0)));
    this.mira += (mira - this.mira) * k(this.atras || espejo ? 0.14 : 0.25);
    B[1].matrix.copy(this.base).multiply(new T.Matrix4().makeRotationZ(-this.giro));
    B[1].matrixWorldNeedsUpdate = true;
    this.#tablero(p, dt, v, luces);
    if (!conductor) {
      for (let i = 2; i <= HUESO.piernas; i++) B[i].matrix.makeScale(0, 0, 0).setPosition(P.x, P.y, P.z);
      return this;
    }
    // El cuerpo se va para afuera de la curva (la aceleración, a la derecha, lo tira a la izquierda) y la cabeza acompaña a medias.
    const rolido = 0.013 * this.lado,
      cadera = new T.Matrix4().makeTranslation(P.x, P.y, P.z),
      // Mirando para atrás los hombros acompañan.
      tronco = B[2].matrix.copy(cadera).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(RECOSTADO + 0.008 * this.cabeceo, -0.28 * Math.max(0, this.mira - 0.5), rolido, "ZXY")));
    B[10].matrix.copy(cadera);
    B[3].matrix.copy(tronco).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-RECOSTADO + 0.03 + 0.006 * this.cabeceo, -this.mira, -1.35 * rolido, "ZYX")).setPosition(0, 0.535, 0));
    if (sinCabeza) B[3].matrix.makeScale(0, 0, 0).setPosition(P.x, P.y, P.z);
    // Las manos, a las diez y diez, van con el aro unos 55 grados; de ahí el volante les corre por adentro.
    const agarre = Math.max(-0.95, Math.min(0.95, this.giro));
    for (const s of [-1, 1]) {
      const a = Math.PI / 2 - s * 1.12 - agarre,
        // La mano: x a lo largo del aro, y para afuera.
        mano = new T.Matrix4().copy(this.base).multiply(new T.Matrix4().makeRotationZ(a - Math.PI / 2).setPosition(Math.cos(a) * P.r, Math.sin(a) * P.r, 0));
      // Para pasar el cambio, la derecha va a la palanca y vuelve.
      if (s > 0 && this.cambio > 0) {
        const c = this.cambio / 0.42, va = suave(0, 0.3, 1 - c) * suave(0, 0.32, c), e = V(), q0 = new T.Quaternion(), q1 = new T.Quaternion().setFromEuler(new T.Euler(-1.25, 0, 0)),
          perilla = V(-0.004, -0.036, 0.004).applyQuaternion(q1).add(P.perilla).applyMatrix4(B[HUESO.palanca].matrix), at = V().setFromMatrixPosition(mano);
        q0.setFromRotationMatrix(mano).slerp(q1, va);
        mano.compose(at.lerp(perilla, va), q0, e.set(1, 1, 1));
      }
      const S = V(s * 0.178, 0.445, 0).applyMatrix4(tronco),
        M = V(s * MUNECA[0], MUNECA[1], MUNECA[2]).applyMatrix4(mano),
        d = V().subVectors(M, S),
        // Con el volante cruzado un brazo no llega por unos centímetros: se estira, antes que soltar la mano.
        k = Math.max(1, d.length() / ((BRAZO + ANTE) * 0.998)),
        l = Math.min(d.length(), (BRAZO + ANTE) * 0.998);
      d.normalize();
      // El codo, para abajo y un poco para afuera.
      const q = (BRAZO * BRAZO + l * l - ANTE * ANTE) / (2 * l),
        h = Math.sqrt(Math.max(0, BRAZO * BRAZO - q * q)),
        polo = V(s * 0.45, -1, 0.1);
      polo.addScaledVector(d, -polo.dot(d)).normalize();
      const E = V().copy(S).addScaledVector(d, q * k).addScaledVector(polo, h),
        eje = (O, A, m) => {
          const z = V().subVectors(O, A).normalize(),
            x = V().crossVectors(V(0, 1, 0), z).normalize();
          return m.makeBasis(x, V().crossVectors(z, x), z.multiplyScalar(k)).setPosition(O);
        };
      eje(S, E, B[s < 0 ? 4 : 5].matrix);
      eje(E, M, B[s < 0 ? 6 : 7].matrix);
      B[s < 0 ? 8 : 9].matrix.copy(mano);
      this.estira = s < 0 ? k : Math.max(k, this.estira);
    }
    return this;
  }
  dispose() {
    // Se saca de la chapa: al cambiar las butacas en el taller quedaban las dos, una adentro de la otra.
    this.malla.removeFromParent();
    this.malla.geometry.dispose();
    this.malla.skeleton.dispose();
  }
}
