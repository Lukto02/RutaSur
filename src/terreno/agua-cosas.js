// Lo que hay sobre el agua: los muelles del mapa (calles de clase "pier"), los botes y veleros amarrados a ellos y los camalotes del Paraná y el
// Paraguay. Los edificios sobre el agua, con su plataforma y su pasarela, son de barrios/muelles.js; las escolleras y los juncos, de agua-vista.js.
// Las trazas y los lugares, sin dibujar nada, para probarlos en node; las mallas se arman al final.
import * as T from "three";
import { zonedInstances } from "../graficos/instancing.js";

const PASO = 3, // m entre pilotes
  CAE = 1 / 7; // lo que baja la rampa desde una orilla alta

/**
 * La traza de un muelle: [[x, y, z], ...] cada ~3 m, con el piso a `alto` del agua y en rampa hasta la orilla. A: el agua de la tesela (agua.js); suelo(x, z):
 * la altura del terreno. null si no toca el agua: es una vereda mal marcada.
 */
export function trazaMuelle(linea, A, suelo, alto) {
  const p = [];
  linea.forEach(([x, z], k) => {
    if (!k) return void p.push([x, z]);
    const [a, b] = linea[k - 1],
      L = Math.hypot(x - a, z - b),
      n = Math.max(1, Math.round(L / PASO));
    if (L > 0.05) for (let i = 1; i <= n; i++) p.push([a + ((x - a) * i) / n, b + ((z - b) * i) / n]);
  });
  let mojado = 0;
  const h = p.map(([x, z]) => {
    const n = A.orilla(x, z) > 0 ? A.nivel(x, z) : null;
    if (n != null) mojado++;
    // Un muelle nunca queda abajo del suelo: donde la malla del terreno asoma, la sigue.
    return n != null ? Math.max(n + alto, Math.min(suelo(x, z) + 0.08, n + alto + 1)) : suelo(x, z) + 0.08;
  });
  if (p.length < 2 || mojado * PASO < 3) return null;
  // De una barranca se baja en rampa y no de un escalón.
  for (const [de, a, s] of [[1, p.length, 1], [p.length - 2, -1, -1]])
    for (let k = de; k !== a; k += s) h[k] = Math.max(h[k], h[k - s] - CAE * Math.hypot(p[k][0] - p[k - s][0], p[k][1] - p[k - s][1]));
  return p.map(([x, z], k) => [x, h[k], z]);
}

const MADERA = [0x776a56, 0x6b5e4b, 0x817463, 0x716552], // la que lleva años al sol: gris parda
  HORMIGON = [0xa9a498, 0xa39e92, 0xaea99e, 0xa6a195];
/** El muelle, en caras: quad(a, b, c, d, color). medio: m, medio ancho; inside(x, z): lo de esta tesela; libre(x, z): si no hay una calzada. */
export function armarPasarela(quad, t, A, { medio = 1, madera = true, inside = () => true, libre = () => true } = {}) {
  const canto = madera ? 0x57483a : 0x7f7b72,
    tonos = madera ? MADERA : HORMIGON,
    lado = t.map((_, k) => {
      const a = t[Math.max(0, k - 1)],
        b = t[Math.min(t.length - 1, k + 1)],
        L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      return [(-(b[2] - a[2]) / L) * medio, ((b[0] - a[0]) / L) * medio];
    }),
    en = (k, s, dy = 0) => [t[k][0] + lado[k][0] * s, t[k][1] + dy, t[k][2] + lado[k][1] * s];
  let caras = 0;
  const cara = (...q) => (caras++, quad(...q));
  for (let k = 1; k < t.length; k++) {
    const x = (t[k][0] + t[k - 1][0]) / 2,
      z = (t[k][2] + t[k - 1][2]) / 2;
    if (!inside(x, z) || !libre(x, z)) continue;
    // Las tablas, en paños de un metro y medio de tonos distintos: el piso liso parecía un cartón.
    const n = madera ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const f = i / n,
        g = (i + 1) / n,
        m = (s, w) => en(k - 1, s).map((v, c) => v + (en(k, s)[c] - v) * w);
      cara(m(-1, f), m(1, f), m(1, g), m(-1, g), tonos[(k * 7 + i * 3) % 4]);
    }
    for (const s of [-1, 1]) cara(en(k - 1, s, -0.28), en(k, s, -0.28), en(k, s), en(k - 1, s), canto);
    // De abajo: a ras del agua se ve.
    if (A.orilla(x, z) > 0) cara(en(k - 1, -1, -0.28), en(k, -1, -0.28), en(k, 1, -0.28), en(k - 1, 1, -0.28), canto);
    if (A.orilla(t[k][0], t[k][2]) < 0.5) continue;
    const q = madera ? 0.09 : 0.17,
      fondo = A.nivel(t[k][0], t[k][2]) - 2.6;
    for (const s of [-1, 1]) {
      const [a, , b] = en(k, s * 0.96),
        // Uno de cada dos pilotes sube: ahí se amarra.
        techo = t[k][1] + (k % 2 ? 0.75 : -0.05),
        E = [[-q, -q], [q, -q], [q, q], [-q, q]];
      for (let i = 0; i < 4; i++) {
        const [c, d] = E[i],
          [e, f] = E[(i + 1) % 4];
        cara([a + c, fondo, b + d], [a + e, fondo, b + f], [a + e, techo, b + f], [a + c, techo, b + d], canto);
      }
      if (k % 2) cara([a - q, techo, b - q], [a - q, techo, b + q], [a + q, techo, b + q], [a + q, techo, b - q], tonos[0]);
    }
  }
  return caras;
}

/** La parte de un polígono convexo donde x * ux + z * uz >= d. */
function franja(p, ux, uz, d) {
  const out = [];
  p.forEach((a, k) => {
    const b = p[(k + 1) % p.length],
      s = a[0] * ux + a[1] * uz - d,
      t = b[0] * ux + b[1] * uz - d;
    if (s >= 0) out.push(a);
    if (s >= 0 !== t >= 0) out.push([a[0] + ((b[0] - a[0]) * s) / (s - t), a[1] + ((b[1] - a[1]) * s) / (s - t)]);
  });
  return out;
}
/** Un muelle que en el mapa es un polígono (una explanada): el piso, el canto y los pilotes de lo que da al agua. tri: índices de a tres sobre el anillo. */
export function armarExplanada(quad, anillo, tri, A, suelo, { alto = 1.02, madera = true, inside = () => true, libre = () => true } = {}) {
  const v = anillo.slice(0, -1),
    canto = madera ? 0x57483a : 0x7f7b72,
    q = 0.13;
  let nivel = null;
  for (const [x, z] of v) if (A.orilla(x, z) > 0) nivel = A.nivel(x, z);
  if (nivel == null) return false;
  let ux = 1,
    uz = 0,
    largo = 0;
  v.forEach((a, k) => {
    const b = v[(k + 1) % v.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > largo) (largo = L), (ux = (b[0] - a[0]) / L), (uz = (b[1] - a[1]) / L);
  });
  const tonos = madera ? MADERA : HORMIGON,
    y = nivel + alto,
    // Lo que apoya en la orilla no queda abajo del suelo.
    P = ([x, z], h = 0) => [x, (A.orilla(x, z) > 0 ? y : Math.max(y, Math.min(suelo(x, z) + 0.08, y + 1.5))) + h, z];
  for (let k = 0; k < tri.length; k += 3) {
    const [a, b, c] = [v[tri[k]], v[tri[k + 1]], v[tri[k + 2]]],
      x = (a[0] + b[0] + c[0]) / 3,
      z = (a[1] + b[1] + c[1]) / 3;
    if (!inside(x, z) || !libre(x, z)) continue;
    const arriba = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0, // la cara, para arriba
      cara = arriba ? [a, b, c] : [a, c, b],
      s = cara.map(([x, z]) => x * ux + z * uz);
    // Las tablas, de a paños de 1,5 m cruzados al lado más largo: de un solo color era un cartón.
    for (let n = Math.floor(Math.min(...s) / 1.5); n * 1.5 < Math.max(...s); n++) {
      const q = franja(franja(cara, ux, uz, n * 1.5), -ux, -uz, -(n + 1) * 1.5);
      for (let m = 2; m < q.length; m += 2) quad(P(q[0]), P(q[m - 1]), P(q[m]), P(q[Math.min(m + 1, q.length - 1)]), tonos[(((n * 7) % 4) + 4) % 4]);
    }
  }
  for (let k = 0; k < v.length; k++) {
    const a = v[k],
      b = v[(k + 1) % v.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(L / 4));
    if (L < 0.1 || !inside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
    quad(P(a, -0.35), P(b, -0.35), P(b), P(a), canto);
    for (let i = 0; i < n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n,
        z = a[1] + ((b[1] - a[1]) * i) / n;
      if (A.orilla(x, z) < 0.5 || !inside(x, z)) continue;
      const E = [[-q, -q], [q, -q], [q, q], [-q, q]];
      for (let m = 0; m < 4; m++) {
        const [c, d] = E[m],
          [e, f] = E[(m + 1) % 4];
        quad([x + c, nivel - 2.6, z + d], [x + e, nivel - 2.6, z + f], [x + e, y - 0.05, z + f], [x + c, y - 0.05, z + d], canto);
      }
    }
  }
  return true;
}

/**
 * Dónde hay botes amarrados: [{ x, z, rumbo, vela, tono }]. En una marina o un club, a los dos lados y seguidos; en un muelle suelto, uno o dos.
 * El mismo muelle da siempre lo mismo, lo mire la tesela que lo mire: sale de las coordenadas `ll` y no de un sorteo.
 */
export function amarras(t, A, { puerto = false, medio = 1, inside = () => true, azar }) {
  const out = [];
  let ultimo = [-99, -99];
  for (let k = 1; k < t.length; k++) {
    const [ax, , az] = t[k - 1],
      [bx, , bz] = t[k],
      L = Math.hypot(bx - ax, bz - az) || 1,
      x = (ax + bx) / 2,
      z = (az + bz) / 2;
    for (const s of [0, 1]) {
      const r = azar(x, z, s),
        vela = puerto && azar(x, z, s + 2) < 0.6,
        largo = vela ? 8 : 5.2;
      if (r > (puerto ? 0.8 : 0.13) || k - ultimo[s] < Math.ceil((largo + 1.2) / PASO)) continue;
      const q = s ? 1 : -1,
        nx = (-(bz - az) / L) * q,
        nz = ((bx - ax) / L) * q,
        o = medio + (vela ? 1.55 : 1.2),
        X = x + nx * o,
        Z = z + nz * o,
        ux = (bx - ax) / L,
        uz = (bz - az) / L;
      if (!inside(X, Z)) continue;
      // Que flote entero: la proa, la popa y el costado de afuera, a más de un metro de la orilla.
      if ([[0, 1.4], [largo / 2, 0], [-largo / 2, 0]].some(([f, g]) => A.orilla(X + ux * f + nx * g, Z + uz * f + nz * g) < 1.2)) continue;
      ultimo[s] = k;
      out.push({ x: X, z: Z, y: A.nivel(X, Z), rumbo: Math.atan2(ux, uz) + (r * 97 % 1 < 0.5 ? Math.PI : 0) + (r * 31 % 1 - 0.5) * 0.12, vela, tono: r * 53 % 1 });
    }
  }
  return out;
}

/** Dónde hay camalotes: el Paraná de Posadas al Delta y el Paraguay. De 0 a 1. */
export const camalotal = (lat, lon) => {
  const en = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  return en(-34.75, -34.45, lat) * en(-24.8, -25.2, lat) * en(-61.2, -60.9, lon) * (lat < -31 ? en(-58.2, -58.5, lon) : en(-56.2, -56.6, lon));
};
/** Los manchones de camalotes pegados a la orilla, y algunos embalsados sueltos: [[x, z, y, tamaño], ...]. */
export function camalotes(A, { inside, cuanto = 1, tope = 2200, azar }) {
  const out = [];
  if (!cuanto) return out;
  for (const [ax, az, bx, bz, nx, nz, k] of A.orillas) {
    const p = A.polys[k - 1];
    if ((p.cls !== "river" && p.cls !== "lake") || p.area < 8000) continue;
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < L; s += 0.75) {
      if (out.length >= tope) return out;
      const f = s / L,
        x0 = ax + (bx - ax) * f,
        z0 = az + (bz - az) * f,
        // A lo largo de la costa, franjas de 10 a 60 m en un tercio de la orilla: el camalote se junta en los remansos.
        ancho = 5.5 * (Math.sin(x0 / 27 + 2) + Math.sin(z0 / 19) + Math.sin((x0 - z0) / 53 + 1) - 0.75 + 0.4 * cuanto);
      if (ancho < 0.8 || !inside(x0, z0)) continue;
      const o = -(0.6 + azar(x0, z0, 1) * Math.min(6, ancho)),
        x = x0 + nx * o,
        z = z0 + nz * o;
      if (A.orilla(x, z) < 0.3 || A.en1(A.muro, x0, z0) || A.en1(A.playa, x0 + nx * 4, z0 + nz * 4)) continue;
      out.push([x, z, A.nivel(x, z), 0.8 + 0.7 * azar(x0, z0, 2)]);
    }
  }
  return out;
}
/** Un sorteo que depende sólo del lugar (metros del mundo, al medio metro). */
export const azarDe = (x, z, n = 0) => {
  const v = Math.sin(Math.round(x * 2) * 12.9898 + Math.round(z * 2) * 78.233 + n * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

// Las piezas, con color por vértice. Un bote: casco de tres cuadernas, borda, asientos y motor; el velero, además, cubierta, palo y botavara con la
// vela aferrada.
const piezas = {};
function malla(caras) {
  const pos = [],
    col = [],
    c = new T.Color();
  for (const [hex, ...v] of caras) {
    c.set(hex);
    for (const i of v.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) pos.push(...v[i]), col.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function bote(vela) {
  const L = vela ? 3.9 : 2.5,
    W = vela ? 1.25 : 0.85,
    H = vela ? 0.95 : 0.58,
    caras = [],
    // Cuadernas de popa a proa: [z, medio ancho arriba, medio ancho en la línea de agua, alto].
    C = [[-L, W * 0.78, W * 0.62, H], [-L * 0.35, W, W * 0.8, H * 0.95], [L * 0.35, W * 0.86, W * 0.55, H], [L * 0.8, W * 0.4, W * 0.16, H * 1.12], [L, 0.03, 0.02, H * 1.2]],
    casco = 0xf2f0ea,
    dentro = vela ? 0xe4dfd2 : 0xb9b2a2;
  for (let k = 1; k < C.length; k++)
    for (const s of [-1, 1]) {
      const [a, w, u, h] = C[k - 1],
        [b, x, v, i] = C[k],
        q = (...p) => (s > 0 ? p : p.reverse());
      caras.push([casco, ...q([s * u, -0.15, a], [s * v, -0.15, b], [s * x, i * 0.8, b], [s * w, h * 0.8, a])]);
      caras.push([vela ? 0x1f3b63 : 0xa8412f, ...q([s * w, h * 0.8, a], [s * x, i * 0.8, b], [s * x, i, b], [s * w, h, a])]);
      if (vela) caras.push([dentro, ...q([s * w, h, a], [s * x, i, b], [0, i + 0.05, b], [0, h + 0.05, a])]);
      else {
        // La cara de adentro y el piso.
        caras.push([dentro, ...q([s * x, i, b], [s * w, h, a], [s * u * 0.9, 0.12, a], [s * v * 0.9, 0.12, b]).reverse().reverse()]);
        caras.push([0x8d8573, ...q([s * u * 0.9, 0.12, a], [s * v * 0.9, 0.12, b], [0, 0.12, b], [0, 0.12, a])]);
      }
    }
  caras.push([casco, [-C[0][1], H, -L], [C[0][1], H, -L], [C[0][2], -0.15, -L], [-C[0][2], -0.15, -L]]);
  const caja = (x, y, z, a, b, c, hex) => {
    for (const [s, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = s ? [[x + s * a, z - s * c], [x + s * a, z + s * c]] : [[x + t * a, z + t * c], [x - t * a, z + t * c]];
      caras.push([hex, [p[0][0], y, p[0][1]], [p[0][0], y + b, p[0][1]], [p[1][0], y + b, p[1][1]], [p[1][0], y, p[1][1]]]);
    }
    caras.push([hex, [x - a, y + b, z - c], [x - a, y + b, z + c], [x + a, y + b, z + c], [x + a, y + b, z - c]]);
  };
  if (vela) {
    caja(0, H, 0.1, W * 0.55, 0.42, L * 0.33, 0xece8de);
    caja(0, H + 0.12, 0.1, W * 0.56, 0.16, L * 0.27, 0x2a3138);
    caja(0, H, 0.75, 0.045, 9.2, 0.045, 0xc9ccce);
    caja(0, H + 1.05, -1.05, 0.11, 0.2, 1.75, 0x274a72); // la vela aferrada, con su funda
  } else {
    for (const z of [-1.2, 0.3]) caja(0, 0.36, z, W * 0.8, 0.05, 0.14, 0xa08a66);
    caja(0, 0.3, -L - 0.12, 0.14, 0.62, 0.17, 0x23262a);
  }
  return malla(caras);
}
function camalote() {
  const caras = [],
    r = (k, n) => ((k * 0.618 + n * 0.377) % 1);
  // Hojas redondas y brillosas, casi paradas en el medio y echadas en el borde, y una o dos flores lilas.
  for (let k = 0; k < 34; k++) {
    const a = k * 2.39996,
      d = 0.12 + 0.86 * Math.sqrt((k + 0.5) / 34),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      alto = 0.05 + 0.24 * (1 - d) + 0.07 * r(k, 1),
      w = 0.1 + 0.05 * r(k, 2),
      ux = Math.cos(a + r(k, 3) - 0.5),
      uz = Math.sin(a + r(k, 3) - 0.5),
      sube = 0.06 + 0.12 * (1 - d);
    caras.push([[0x4f7a2c, 0x5d8a35, 0x456b28, 0x6d9440][k % 4], [x - ux * w, alto - sube * 0.5, z - uz * w], [x - uz * w, alto, z + ux * w], [x + ux * w, alto + sube, z + uz * w], [x + uz * w, alto, z - ux * w]]);
  }
  for (const [x, z] of [[0.25, 0.1], [-0.4, 0.35]]) for (const s of [0, 1]) caras.push([0xa98fd0, [x - (s ? 0 : 0.05), 0.24, z - (s ? 0.05 : 0)], [x + (s ? 0 : 0.05), 0.24, z + (s ? 0.05 : 0)], [x, 0.44, z]]);
  // La sombra y las raíces: sin algo oscuro abajo, las hojas flotaban sueltas. Más chico que la mata: si asoma, parece un plato.
  const O = Array.from({ length: 8 }, (_, k) => [Math.cos(-k * 0.785) * (0.5 + 0.25 * r(k, 4)), 0.02, Math.sin(-k * 0.785) * (0.5 + 0.25 * r(k, 4))]);
  for (let k = 0; k < 8; k++) caras.push([0x33461f, [0, 0.04, 0], O[k], O[(k + 1) % 8]]);
  const g = malla(caras),
    n = g.attributes.normal;
  // La luz, como de una alfombra: cada hoja con su normal parpadeaba al moverse.
  for (let k = 0; k < n.count; k++) {
    const s = n.getY(k) < 0 ? -1 : 1;
    n.setXYZ(k, n.getX(k) * s * 0.45, 0.85, n.getZ(k) * s * 0.45);
  }
  return g;
}
const TONOS = [0xffffff, 0xf4f1e6, 0xd8e2ea, 0xf0e2c8, 0xcfdccb, 0xe9d2cb];

/**
 * Lo de una tesela. muelles: los "pier" del mapa, [{ linea }] o [{ anillo }], en metros; puertos: [[x, z], ...] de marinas y clubes; ll(x, z): [lat, lon]; suelo: la altura
 * dibujada; onRoad(x, z): si hay calzada. Los muelles van a `solid`, con el resto de lo macizo: no suman dibujos.
 */
export function* cosasDelAgua({ A, group, solid, muelles, puertos, triangula, ll, inside, suelo, onRoad }) {
  const botes = { chico: [], vela: [] },
    colores = { chico: [], vela: [] },
    q = new T.Quaternion(),
    eje = new T.Vector3(0, 1, 0),
    M = (x, y, z, giro, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromAxisAngle(eje, giro).clone(), new T.Vector3(s, s, s)),
    libre = (x, z) => !onRoad(x, z);
  for (const { linea, anillo } of muelles) {
    if (anillo) {
      const m = anillo.map(([x, z]) => A.polys[A.en1(A.who, x, z) - 1]).find(Boolean);
      if (triangula && m) armarExplanada((...c) => solid.quad(...c), anillo, triangula(anillo.slice(0, -1).flat()), A, suelo, { alto: m.cls === "ocean" ? 2.2 : 1.02, madera: m.cls !== "ocean", inside, libre });
      yield true;
      continue;
    }
    let L = 0;
    for (let k = 1; k < linea.length; k++) L += Math.hypot(linea[k][0] - linea[k - 1][0], linea[k][1] - linea[k - 1][1]);
    const m = linea.map(([x, z]) => A.polys[A.en1(A.who, x, z) - 1]).find(Boolean),
      mar = m?.cls === "ocean",
      medio = mar || L > 90 ? 1.7 : 1.05,
      puerto = puertos.some(([x, z]) => linea.some(([a, b]) => Math.hypot(a - x, b - z) < 260)),
      // En el mar abierto, bien por encima de la ola.
      t = trazaMuelle(linea, A, suelo, mar && !puerto ? 2.6 : 1.02);
    if (!t) continue;
    armarPasarela((...c) => solid.quad(...c), t, A, { medio, madera: !(mar || L > 90) || ll(t[0][0], t[0][2])[0] < -36.5 && !mar, inside, libre });
    yield true;
    if (mar && !puerto) continue; // el muelle de pescadores: nadie amarra en la rompiente
    for (const b of amarras(t, A, { puerto, medio, inside, azar: azarDe })) {
      const k = b.vela ? "vela" : "chico";
      if (botes[k].length >= 60) continue;
      botes[k].push(M(b.x, b.y - 0.02, b.z, b.rumbo));
      colores[k].push(TONOS[Math.floor(b.tono * TONOS.length)]);
    }
  }
  const mat = (piezas.mat ??= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    c = new T.Color();
  for (const k of ["chico", "vela"])
    for (const mesh of zonedInstances(group, (piezas[k] ??= bote(k === "vela")), mat, botes[k], { shadow: true, receive: true, far: k === "vela" ? 900 : 380, min: 60 })) {
      mesh.userData.shared = true;
      if (botes[k].length < 60) colores[k].forEach((v, n) => mesh.setColorAt(n, c.set(v)));
    }
  const cuanto = camalotal(...ll(A.X + A.S / 2, A.Z + A.S / 2));
  if (!cuanto) return;
  const lista = camalotes(A, { inside, cuanto, azar: azarDe }).map(([x, z, y, s]) => M(x, y, z, azarDe(x, z, 5) * 6.28, s));
  for (const mesh of zonedInstances(group, (piezas.camalote ??= camalote()), mat, lista, { shadow: false, receive: true, cell: 256, far: 300, min: 1 })) mesh.userData.shared = true;
}
