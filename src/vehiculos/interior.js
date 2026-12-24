// El interior del auto propio: una malla armada con las medidas de la cabina de cada modelo (cabinaDe, cine-autos.js) y recortada contra su
// chapa, con el conductor. Un solo dibujo: es una SkinnedMesh de huesos rígidos (0 lo fijo, 1 el volante, el resto la persona). Va colgada de
// `car.userData.body`, en sus ejes: adelante -z, la derecha +x, el piso en y = 0.
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { NIGHT } from "./models.js";

const V = (x, y, z) => new T.Vector3(x, y, z),
  suave = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
export const HUESO = { fijo: 0, volante: 1, tronco: 2, cabeza: 3, brazoI: 4, brazoD: 5, anteI: 6, anteD: 7, manoI: 8, manoD: 9, piernas: 10 };
const NEGRO = 0x17181a,
  OSCURO = 0x24262a,
  GRIS = 0x55585c,
  CROMO = 0xb9bcc0,
  PIEL = 0xa9765a;
// tela y costados de las butacas, plásticos, y si atrás hay apoyacabezas. Los de los setenta, cuerina.
const TAPIZ = {
  gol: { tela: 0x3a3d43, lado: 0x202226, puerta: 0x34373c, detras: 1 },
  p208: { tela: 0x2b2d31, lado: 0x17181a, puerta: 0x2a2c30, vivo: 0xa8262c, detras: 1 },
  r12: { tela: 0x4a2f22, lado: 0x3b251b, puerta: 0x4a3426, liso: 1 },
  uno: { tela: 0x46494f, lado: 0x2b2d31, puerta: 0x3a3c40 },
  corolla: { tela: 0x6b675f, lado: 0x57534c, puerta: 0x615d55, detras: 1 },
  hilux: { tela: 0x565a5f, lado: 0x3c3f43, puerta: 0x4a4d51, detras: 1 },
  p504: { tela: 0x6d5236, lado: 0x59422b, puerta: 0x62492f, liso: 1 },
  furgon: { tela: 0x33363b, lado: 0x232529, puerta: 0x2f3236 },
};

/** Por dónde pasa la chapa: lado(y, z) = el |x| de adentro; techo(x, z) = la altura (el techo, el parabrisas, el torpedo). */
export function limites(g, c) {
  const N = 128,
    K = 0.04,
    lado = new Float32Array(N * N).fill(9),
    techo = new Float32Array(N * N).fill(9),
    p = g.attributes.position.array,
    a = V(),
    b = V(),
    d = V(),
    q = V();
  const i = (v) => Math.min(N - 1, Math.max(0, Math.floor(v / K + N / 2)));
  for (let t = 0; t < p.length; t += 9) {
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
  return { lado: (y, z) => L(y - 1, z), techo: (x, z) => H(Math.abs(x), z) };
}

class Taller {
  p = [];
  n = [];
  c = [];
  h = [];
  luz = [];
  M = new T.Matrix4();
  hueso = 0;
  // color: hexa o función (centro de la cara) → hexa. Cada cara con el suyo: las costuras y los vivos quedan netos.
  pone(g, color, luz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    const P = g.attributes.position,
      N = g.attributes.normal,
      v = V(),
      m = V(),
      R = new T.Matrix3().getNormalMatrix(this.M),
      k = new T.Color();
    for (let i = 0; i < P.count; i += 3) {
      // De a dos triángulos (el cuadrado entero): por separado, el borde entre dos colores salía dentado.
      const q = i - (i % 6),
        e = Math.min(6, P.count - q);
      m.set(0, 0, 0);
      for (let j = 0; j < e; j++) m.add(v.fromBufferAttribute(P, q + j));
      k.setHex(typeof color === "function" ? color(m.divideScalar(e)) : color);
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(P, i + j).applyMatrix4(this.M);
        this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i + j).applyMatrix3(R).normalize();
        this.n.push(v.x, v.y, v.z);
        this.c.push(k.r, k.g, k.b);
        this.h.push(this.hueso);
        this.luz.push(luz);
      }
    }
  }
  en(x, y, z, rx = 0, ry = 0, rz = 0) {
    this.M.makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
    return this;
  }
  /** Caja de cantos redondos; deforma(v) la termina de moldear antes de sacar las normales. */
  caja(w, h, d, r, color, { n = [2, 2, 2], deforma, luz } = {}) {
    const g = new T.BoxGeometry(w, h, d, ...n.map((k) => k + 2)),
      P = g.attributes.position,
      v = V(),
      q = V(),
      m = [w, h, d].map((s) => s / 2);
    // Las dos filas de afuera quedan en el canto.
    const canto = (x, s, k) => {
      const u = Math.round((x / (2 * s) + 0.5) * (k + 2));
      return u === 0 ? -s : u === k + 2 ? s : -s + r + ((u - 1) / k) * 2 * (s - r);
    };
    for (let i = 0; i < P.count; i++) {
      v.set(canto(P.getX(i), m[0], n[0]), canto(P.getY(i), m[1], n[1]), canto(P.getZ(i), m[2], n[2]));
      q.set(...["x", "y", "z"].map((e, k) => Math.max(r - m[k], Math.min(m[k] - r, v[e]))));
      v.sub(q);
      if (v.lengthSq() > 1e-12) v.setLength(r);
      v.add(q);
      deforma?.(v);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    // Normales soldadas por lugar.
    const s = new Map(),
      I = g.index.array,
      a = V(),
      b = V(),
      c = V(),
      llave = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`,
      L = Array.from({ length: P.count }, (_, i) => llave(i));
    for (let t = 0; t < I.length; t += 3) {
      a.fromBufferAttribute(P, I[t]);
      b.fromBufferAttribute(P, I[t + 1]).sub(a);
      c.fromBufferAttribute(P, I[t + 2]).sub(a);
      b.cross(c);
      for (let j = 0; j < 3; j++) (s.get(L[I[t + j]]) || s.set(L[I[t + j]], V()).get(L[I[t + j]])).add(b);
    }
    for (let i = 0; i < P.count; i++) {
      const q = s.get(L[i]);
      if (q.lengthSq() > 1e-20) g.attributes.normal.setXYZ(i, ...q.clone().normalize().toArray());
    }
    this.pone(g, color, luz);
    return this;
  }
  /** Tubo por anillos [x, y, z, rx, rz] (elipses que miran a lo largo del camino). */
  tubo(A, n, color, { tapas = true } = {}) {
    const pos = [],
      idx = [],
      t = V(),
      u = V(),
      w = V();
    A.forEach(([x, y, z, rx, rz], r) => {
      const a = A[Math.max(0, r - 1)],
        b = A[Math.min(A.length - 1, r + 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      u.set(1, 0, 0).addScaledVector(t, -t.x);
      if (u.lengthSq() < 0.05) u.set(0, 1, 0).addScaledVector(t, -t.y);
      u.normalize();
      w.crossVectors(u, t);
      for (let k = 0; k < n; k++) {
        const g = (k / n) * 2 * Math.PI,
          c = rx * Math.cos(g),
          s = rz * Math.sin(g);
        pos.push(x + u.x * c + w.x * s, y + u.y * c + w.y * s, z + u.z * c + w.z * s);
      }
    });
    for (let r = 0; r + 1 < A.length; r++)
      for (let k = 0; k < n; k++) {
        const a = r * n + k,
          b = r * n + ((k + 1) % n);
        idx.push(a, a + n, b, b, a + n, b + n);
      }
    if (tapas)
      for (const r of [0, A.length - 1]) {
        const c = pos.length / 3;
        pos.push(...A[r].slice(0, 3));
        for (let k = 0; k < n; k++) r ? idx.push(c, r * n + ((k + 1) % n), r * n + k) : idx.push(c, k, (k + 1) % n);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.pone(g, color);
    return this;
  }
  /** Una sábana f(u, v) → [x, y, z], con las dos en 0 a 1. */
  sabana(nu, nv, f, color) {
    const pos = [],
      idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.pone(g, color);
    return this;
  }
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
  t.caja(2 * w, alto, 0.13, 0.045, (m) => (Math.abs(m.x) > L || m.z > 0 ? (tap.vivo && Math.abs(Math.abs(m.x) - L * 1.06) < 0.012 && m.z < 0 ? tap.vivo : tap.lado) : tap.tela), {
    n: [10, 9, 1],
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
  const hilo = tap.vivo || new T.Color(tap.lado).lerp(new T.Color(tap.tela), 0.4).multiplyScalar(liso ? 0.6 : 1.5).getHex(),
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

export function armar(nombre, c, chapa) {
  const t = new Taller(),
    tap = TAPIZ[nombre] || TAPIZ.gol,
    L = limites(chapa, c),
    P = puesto(c, L),
    Zf = -c.zf,
    van = nombre === "furgon",
    w = Math.min(0.25, c.ancho * 0.4),
    cadera = P.y,
    // La plancha del tablero: apenas abajo del parabrisas; el borde, a un palmo del volante.
    tab = Math.min(c.cintura - 0.02, P.rueda.y + 0.12),
    borde = P.rueda.z - 0.15,
    pared = (y, z) => {
      let l = 9;
      for (const dz of [-0.09, -0.045, 0, 0.045, 0.09]) l = Math.min(l, L.lado(y, z + dz), L.lado(y - 0.04, z + dz), L.lado(y + 0.03, z + dz));
      return (l < 5 ? l : c.ancho + 0.05) - 0.03;
    };
  let zr = -c.zr,
    banco = c.fondo > -50 ? -c.fondo : !van && c.asiento - c.zr > 0.8 ? -c.zr - 0.27 : null;
  butaca(t, P.x, cadera, P.z, w, tap);
  butaca(t, -P.x, cadera, P.z, w, tap);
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
      const alto = nombre === "p504" ? cadera - 0.02 : Math.min(c.cintura - 0.06, y + 0.5);
      t.en(0, 0, 0).sabana(8, 6, (u, v) => [(1 - 2 * u) * pared(alto, ini + v * (fin - ini)), alto, ini + v * (fin - ini)], 0x1d1e20);
      if (nombre === "p504") t.en(0, 0, 0).sabana(8, 2, (u, v) => [(2 * u - 1) * 0.6, alto + v * 0.35, ini + 0.02], tap.lado);
    }
  }
  if (van) {
    // El tabique de la carga.
    const z = P.z + 0.47;
    zr = z;
    t.en(0, 0, 0).sabana(10, 8, (u, v) => {
      const y = c.piso + v * (P.techo - 0.04 - c.piso);
      return [(2 * u - 1) * Math.min(pared(y, z), pared(Math.min(y, c.techo - 0.1), z)), y, z];
    }, (m) => (Math.abs((m.y * 6) % 1) < 0.14 ? 0x4a4d51 : 0x5c5f63));
  }
  // Piso y tapizados de puerta.
  t.en(0, 0, 0).sabana(4, 8, (u, v) => [(1 - 2 * u) * (c.ancho - 0.02), c.piso, Zf + 0.1 + v * (zr - Zf - 0.1)], 0x141516);
  for (const s of [-1, 1]) {
    const z0 = Zf + 0.25,
      z1 = van ? zr : Math.min(zr - 0.1, (banco ?? zr) + 0.15),
      alto = c.cintura - 0.015,
      f = (u, v) => {
        const z = z0 + (s < 0 ? u : 1 - u) * (z1 - z0),
          y = c.piso + v * (alto - c.piso);
        return [s * pared(y, z), y, z];
      },
      parante = P.z + 0.2;
    t.en(0, 0, 0).sabana(28, 9, f, (m) => {
      const v = (m.y - c.piso) / (alto - c.piso);
      return Math.abs(m.z - parante) < 0.035 ? NEGRO : v > 0.86 ? OSCURO : v > 0.5 && v < 0.78 ? tap.tela : tap.puerta;
    });
    for (const z of banco !== null ? [P.z - 0.12, P.z + 0.62] : [P.z - 0.12]) {
      const x = pared(cadera + 0.17, z);
      t.en(s * (x - 0.03), cadera + 0.17, z).caja(0.075, 0.05, 0.34, 0.02, OSCURO, { n: [1, 1, 3] });
      t.en(s * (pared(cadera + 0.29, z - 0.18) - 0.008), cadera + 0.29, z - 0.18).caja(0.02, 0.03, 0.11, 0.008, CROMO, { n: [1, 1, 1] });
    }
  }
  t.M.identity();
  // Tablero: un perfil de adelante para atrás, a lo ancho.
  const moderno = !tap.liso && nombre !== "uno",
    frente = L.techo(0, Zf + 0.06),
    perfil = [
      [Zf - 0.22, tab - 0.03],
      [Zf + 0.03, Math.min(frente - 0.03, tab - 0.02)],
      [Zf + 0.12, tab],
      [borde - 0.1, tab + 0.012],
      [borde - 0.03, tab],
      [borde, tab - 0.035],
      [borde + 0.004, tab - 0.09],
      [borde - 0.03, tab - 0.13],
      [borde - 0.035, tab - 0.27],
      [borde - 0.12, tab - 0.4],
    ];
  const nx = 24;
  t.sabana(nx, perfil.length - 1, (u, v) => {
    const [z, y] = perfil[Math.round(v * (perfil.length - 1))],
      x = 1 - 2 * u;
    // Se va para adelante en las puntas.
    return [x * pared(y, z), y, z - 0.05 * x * x * (z > borde - 0.2 ? 1 : 0)];
  }, (m) => (m.y > tab - 0.05 ? NEGRO : m.y > tab - 0.135 ? (tap.liso ? 0x5b4630 : 0x2b2d31) : OSCURO));
  // Visera e instrumental.
  t.en(P.x, tab + 0.022, borde - 0.055, 0.12).caja(moderno ? 0.36 : 0.42, 0.075, 0.17, 0.03, NEGRO, { n: [4, 1, 2], deforma: (v) => (v.y -= 1.1 * v.x * v.x * (moderno ? 1 : 0.2)) });
  t.en(P.x, tab - 0.03, borde + 0.012, -0.2).caja(0.32, 0.1, 0.02, 0.009, 0x0b0c0d, { n: [2, 1, 1] });
  for (const [dx, r] of [[-0.075, 0.04], [0.075, 0.04], [0, 0.022]]) {
    t.en(P.x + dx, tab - 0.03, borde + 0.0235, -0.2);
    t.pone(new T.RingGeometry(r * 0.88, r, 20), 0xd6dade, 1);
    for (let k = 0; k < 7; k++) {
      const a = -0.7 + (k / 6) * (Math.PI + 1.4);
      t.pone(new T.PlaneGeometry(0.003, 0.008).translate(0, r * 0.76, 0).rotateZ(a - Math.PI / 2), 0xd6dade, 1);
    }
    t.pone(new T.PlaneGeometry(0.0035, r * 0.75).translate(0, r * 0.32, 0.001).rotateZ(0.9 + 6 * dx), 0xe0452c, 1);
  }
  // Salidas de aire, radio y guantera.
  const rejilla = (x, y, a, h) => {
    const z = borde + 0.006 - 0.05 * (x / c.ancho) ** 2;
    t.en(x, y, z).caja(a, h, 0.02, 0.008, moderno ? GRIS : OSCURO, { n: [1, 1, 1] });
    for (let k = 0; k < 3; k++) t.en(x, y + (k - 1) * h * 0.27, z + 0.011).pone(new T.PlaneGeometry(a * 0.84, h * 0.17), 0x050506);
  };
  rejilla(-c.ancho * 0.88, tab - 0.06, 0.1, 0.06);
  rejilla(c.ancho * 0.88, tab - 0.06, 0.1, 0.06);
  rejilla(-0.06, tab - 0.06, 0.1, 0.055);
  rejilla(0.06, tab - 0.06, 0.1, 0.055);
  t.en(0, tab - 0.2, borde - 0.03, -0.1).caja(0.25, 0.2, 0.06, 0.02, moderno ? 0x1c1d20 : OSCURO, { n: [2, 2, 1] });
  t.en(0, tab - 0.155, borde + 0.003, -0.1).caja(0.18, moderno ? 0.075 : 0.045, 0.01, 0.004, 0x08090a, { n: [1, 1, 1] });
  t.pone(new T.PlaneGeometry(0.1, moderno ? 0.045 : 0.016).translate(0, 0, 0.0056), moderno ? 0x3d6d94 : 0x5f9a62, 0.8);
  for (const k of [-1, 0, 1]) t.en(k * 0.07, tab - 0.245, borde + 0.004).pone(new T.CylinderGeometry(0.017, 0.019, 0.02, 12).rotateX(Math.PI / 2), GRIS);
  t.en(-P.x, tab - 0.2, borde - 0.022).caja(0.36, 0.13, 0.02, 0.008, 0x303237, { n: [2, 1, 1] });
  // Consola, palanca de cambios y freno de mano.
  const consola = cadera - 0.1,
    largo = P.z + 0.1 - borde;
  t.en(0, consola - 0.05, borde + largo / 2 - 0.02).caja(0.2, 0.16, largo, 0.03, OSCURO, { n: [2, 1, 3] });
  const pz = P.z - 0.3;
  t.en(0, consola + 0.055, pz).pone(new T.ConeGeometry(0.05, 0.08, 10, 1, true), 0x0d0d0e);
  t.en(0, 0, 0).tubo([[0, consola + 0.04, pz, 0.007, 0.007], [0, consola + 0.19, pz + 0.035, 0.006, 0.006]], 6, CROMO);
  t.en(0, consola + 0.205, pz + 0.04).pone(new T.SphereGeometry(0.025, 12, 8).scale(1, 1.15, 1), NEGRO);
  t.en(0, 0, 0).tubo([[0.045, consola + 0.03, P.z - 0.02, 0.012, 0.014], [0.045, consola + 0.1, P.z - 0.2, 0.013, 0.015]], 8, NEGRO);
  // Espejo y parasoles, colgados del techo atrás del parabrisas.
  let ze = Zf + 0.2;
  while (ze < P.z && L.techo(0, ze) < P.techo - 0.12) ze += 0.03;
  const ye = Math.min(L.techo(0, ze), 5) - 0.09;
  t.en(0, ye, ze + 0.03, 0.08, -0.25).caja(0.23, 0.062, 0.03, 0.014, NEGRO, { n: [3, 1, 1] });
  t.pone(new T.PlaneGeometry(0.21, 0.046).translate(0, 0, 0.0155), 0x9fb0bd);
  t.en(0, 0, 0).tubo([[0, ye + 0.07, ze - 0.01, 0.006, 0.006], [0, ye, ze + 0.02, 0.006, 0.006]], 6, NEGRO);
  for (const s of [-1, 1]) {
    const x = s * c.ancho * 0.48,
      z = ze + 0.1;
    t.en(x, Math.min(L.techo(x, z), P.techo) - 0.03, z, 0.25).caja(0.3, 0.018, 0.14, 0.008, 0x8b8880, { n: [1, 1, 1] });
  }
  // Lo fijo no pasa la chapa ni el parabrisas.
  for (let i = 0; i < t.p.length; i += 3) {
    const y = Math.min(t.p[i + 1], L.techo(t.p[i], t.p[i + 2]) - 0.018),
      l = L.lado(y, t.p[i + 2]) - 0.018;
    t.p[i + 1] = y;
    if (Math.abs(t.p[i]) > l) t.p[i] = Math.sign(t.p[i]) * l;
  }
  volante(t, P, nombre);
  const cuerpo = persona(t, P);
  // Más oscuro cuanto más abajo: ahí no llega el cielo.
  for (let i = 0; i < t.p.length / 3; i++)
    if (t.h[i] < 2 && !t.luz[i]) {
      const y = t.h[i] ? P.rueda.y : t.p[3 * i + 1],
        k = 0.3 + 0.7 * suave(c.piso + 0.05, c.cintura + 0.05, y);
      for (let j = 0; j < 3; j++) t.c[3 * i + j] *= k;
    }
  const g = new T.BufferGeometry(),
    n = t.h.length,
    hueso = new Uint16Array(4 * n),
    peso = new Float32Array(4 * n);
  t.h.forEach((h, i) => ((hueso[4 * i] = h), (peso[4 * i] = 1)));
  g.setAttribute("position", new T.Float32BufferAttribute(t.p, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(t.n, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(t.c, 3));
  g.setAttribute("luz", new T.Float32BufferAttribute(t.luz, 1));
  g.setAttribute("skinIndex", new T.BufferAttribute(hueso, 4));
  g.setAttribute("skinWeight", new T.BufferAttribute(peso, 4));
  return { g, P, L, cuerpo };
}

// En sus ejes: el centro en 0, el aro en el plano xy y el conductor del lado de +z.
function volante(t, P, nombre) {
  t.hueso = HUESO.volante;
  t.en(0, 0, 0).pone(new T.TorusGeometry(P.r, ["r12", "p504"].includes(nombre) ? 0.0115 : 0.0155, 10, 40), 0x111214);
  if (["r12", "p504"].includes(nombre)) {
    for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2]) t.tubo([[0, 0, -0.02, 0.016, 0.005], [Math.cos(a) * P.r, Math.sin(a) * P.r, 0, 0.012, 0.004]], 6, CROMO);
    t.en(0, 0, -0.012).pone(new T.CylinderGeometry(0.045, 0.05, 0.03, 20).rotateX(Math.PI / 2), 0x111214);
  } else {
    for (const a of [0.08, Math.PI - 0.08, -Math.PI / 2]) t.tubo([[Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.012, 0.026, 0.009], [Math.cos(a) * P.r, Math.sin(a) * P.r, 0, 0.016, 0.008]], 8, 0x1b1c1f);
    t.en(0, -0.005, -0.008).caja(0.135, 0.115, 0.045, 0.021, 0x17181a, { n: [2, 2, 1] });
    t.en(0, 0, 0.0155).pone(new T.CylinderGeometry(0.017, 0.017, 0.003, 16).rotateX(Math.PI / 2), CROMO);
  }
  t.en(0, 0, 0).tubo([[0, 0, -0.03, 0.032, 0.032], [0, 0, -0.17, 0.038, 0.038]], 10, 0x111214);
}

// Alto sentado de 87 cm. Las piernas, el tronco y la cabeza, en los ejes de la cadera; los brazos, cada uno a lo largo de -z desde su raíz.
const BRAZO = 0.285,
  ANTE = 0.25,
  RECOSTADO = 0.27;
function persona(t, P) {
  const remera = 0x3b5168,
    jean = 0x27303f,
    pelo = 0x20160f,
    I = [0, 0, 0];
  t.en(...I);
  t.hueso = HUESO.tronco;
  // Tronco, derecho: lo recuesta el hueso.
  t.tubo([[0, -0.06, 0, 0.12, 0.08], [0, 0, 0, 0.17, 0.115], [0, 0.1, -0.004, 0.16, 0.112], [0, 0.22, -0.006, 0.158, 0.108], [0, 0.34, -0.004, 0.176, 0.116], [0, 0.43, 0, 0.19, 0.11], [0, 0.485, 0.004, 0.17, 0.088], [0, 0.52, 0.006, 0.11, 0.066], [0, 0.54, 0.004, 0.066, 0.06]], 16, (m) => (m.y < 0.0 ? jean : remera));
  // Hombros: la caída desde el cuello, que termina adentro de la manga (una bola entera en la punta era de maniquí).
  for (const s of [-1, 1]) {
    t.en(...I).tubo([[s * 0.035, 0.525, 0.006, 0.045, 0.05], [s * 0.09, 0.503, 0.006, 0.05, 0.062], [s * 0.145, 0.474, 0.004, 0.053, 0.063], [s * 0.178, 0.447, 0.002, 0.047, 0.054]], 12, remera);
  }
  // El cuello de la remera.
  t.en(...I).pone(new T.TorusGeometry(0.06, 0.0085, 5, 14).rotateX(Math.PI / 2 + 0.2).translate(0, 0.541, 0), 0x2c3e52);
  // Cinturón de seguridad, del hombro de la puerta a la cadera de adentro.
  t.en(...I).sabana(1, 12, (u, v) => {
    const x = -0.13 + 0.26 * v + (u - 0.5) * 0.045,
      y = 0.5 - 0.46 * v + (u - 0.5) * 0.028,
      k = Math.max(0, 1 - (x / 0.185) ** 2);
    return [x, y, -0.006 - 0.127 * Math.sqrt(k) - (v < 0.12 ? -0.03 * (1 - v / 0.12) : 0)];
  }, 0x0e0f10);
  t.hueso = HUESO.cabeza;
  t.en(...I);
  // Cuello y cabeza, desde la base del cuello.
  t.tubo([[0, -0.03, 0.004, 0.056, 0.056], [0, 0.03, -0.004, 0.05, 0.053], [0, 0.085, -0.012, 0.05, 0.054]], 12, PIEL);
  t.tubo(
    [[0, 0.058, -0.052, 0.024, 0.026], [0, 0.072, -0.04, 0.045, 0.055], [0, 0.1, -0.026, 0.06, 0.08], [0, 0.135, -0.018, 0.069, 0.092], [0, 0.17, -0.014, 0.073, 0.097], [0, 0.205, -0.012, 0.073, 0.098], [0, 0.24, -0.01, 0.066, 0.089], [0, 0.265, -0.008, 0.048, 0.066], [0, 0.278, -0.008, 0.02, 0.028]],
    16,
    PIEL,
  );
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
  t.tubo([[0, 0.142, -0.112, 0.016, 0.013], [0, 0.155, -0.117, 0.014, 0.014], [0, 0.192, -0.106, 0.008, 0.009]], 8, PIEL);
  for (const s of [-1, 1]) {
    t.en(s * 0.03, 0.19, -0.0985).pone(new T.SphereGeometry(0.0115, 10, 6).scale(1.15, 0.6, 0.6), 0xe6e2dc);
    t.en(s * 0.03, 0.19, -0.105).pone(new T.SphereGeometry(0.0052, 8, 5).scale(1, 1, 0.5), 0x20140d);
    // El párpado de arriba: sin él miraba fijo.
    t.en(s * 0.03, 0.1925, -0.0975, -0.25).pone(new T.SphereGeometry(0.0135, 10, 4, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1.15, 0.62, 0.72), 0x9a6a50);
    t.en(s * 0.032, 0.208, -0.1, 0, s * -0.25, s * -0.08).caja(0.036, 0.007, 0.012, 0.003, pelo, { n: [2, 1, 1] });
    t.en(s * 0.0755, 0.165, -0.006, 0, s * 0.3).pone(new T.SphereGeometry(0.018, 8, 6).scale(0.4, 1.4, 0.9), PIEL);
  }
  // La boca: dos labios finos y las comisuras para atrás.
  t.en(...I).tubo([[-0.021, 0.1185, -0.0955, 0.0015, 0.0015], [-0.009, 0.1205, -0.1025, 0.0034, 0.003], [0.009, 0.1205, -0.1025, 0.0034, 0.003], [0.021, 0.1185, -0.0955, 0.0015, 0.0015]], 6, 0x865246);
  t.tubo([[-0.02, 0.1175, -0.0955, 0.0015, 0.0015], [0, 0.1145, -0.1035, 0.0042, 0.0036], [0.02, 0.1175, -0.0955, 0.0015, 0.0015]], 6, 0x94604f);
  for (const s of [-1, 1]) {
    const D = s > 0;
    t.hueso = D ? HUESO.brazoD : HUESO.brazoI;
    t.en(...I).tubo([[0, 0, 0.058, 0.018, 0.018], [0, 0, 0.049, 0.037, 0.037], [0, 0, 0.028, 0.052, 0.052], [0, 0, -0.005, 0.058, 0.058], [0, 0, -0.06, 0.056, 0.057], [0, 0, -0.15, 0.049, 0.05], [0, 0, -0.19, 0.047, 0.048], [0, 0, -0.192, 0.041, 0.042], [0, 0, -0.25, 0.038, 0.039], [0, 0, -BRAZO - 0.01, 0.036, 0.037]], 12, (m) => (m.z > -0.19 ? remera : PIEL));
    t.hueso = D ? HUESO.anteD : HUESO.anteI;
    t.tubo([[0, 0, 0.012, 0.034, 0.034], [0, 0, -0.06, 0.041, 0.04], [0, 0, -0.14, 0.035, 0.033], [0, 0, -0.22, 0.026, 0.023], [0, 0, -ANTE - 0.01, 0.025, 0.021]], 12, PIEL);
    // La mano agarrada al aro: en el punto de agarre, x a lo largo del aro, y para afuera, z hacia el conductor.
    t.hueso = D ? HUESO.manoD : HUESO.manoI;
    t.en(0, -0.008, 0.034, 0.15).caja(0.082, 0.07, 0.03, 0.014, PIEL, { n: [2, 2, 1] });
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * 0.0205;
      t.en(...I).tubo([[x, 0.02, 0.036, 0.0098, 0.0095], [x, 0.036, 0.016, 0.0098, 0.0095], [x, 0.034, -0.012, 0.0092, 0.009], [x, 0.012, -0.027, 0.0088, 0.0088], [x, -0.008, -0.024, 0.007, 0.007]], 7, PIEL);
    }
    t.tubo([[-0.03, -0.022, 0.034, 0.012, 0.012], [-0.046, -0.02, 0.018, 0.011, 0.011], [-0.05, -0.006, 0.02, 0.009, 0.009]], 7, PIEL);
  }
  // Piernas: a los pedales, quietas.
  t.hueso = HUESO.piernas;
  for (const s of [-1, 1]) {
    const x = s * 0.09;
    t.en(...I).tubo([[x, 0, 0.02, 0.085, 0.085], [x * 1.1, 0.035, -0.14, 0.083, 0.08], [x * 1.3, 0.075, -0.3, 0.07, 0.068], [x * 1.4, 0.09, -0.41, 0.06, 0.06], [x * 1.4, 0.06, -0.455, 0.055, 0.055], [x * 1.1 + 0.03, -0.1, -0.56, 0.05, 0.052], [x + 0.05, -0.23, -0.66, 0.04, 0.043]], 12, jean);
    t.en(x + 0.05, -0.25, -0.71, 0.35).caja(0.085, 0.08, 0.25, 0.03, 0x1a1a1c, { n: [1, 1, 2] });
  }
}

let material = null;
// Desde dónde se mira, en los ejes del auto, y la caja de la cabina: medio ancho y cintura.
const OJO = { value: new T.Vector3() },
  CAJA = { value: new T.Vector2(0.7, 1) };
function pintura() {
  if (material) return material;
  material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: T.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night: NIGHT, ojoI: OJO, cajaI: CAJA });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float luz;\nvarying float vLuz;\nvarying vec3 vI;").replace("#include <project_vertex>", "vI = transformed;\n#include <project_vertex>").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLuz = luz;");
    // Un hueso por vértice: la cuenta de three mezcla cuatro y lee dieciséis texeles. bindMatrixInverse: los huesos vienen en
    // el mundo (en la vitrina, con el auto en el origen, sin ella parecía andar).
    s.vertexShader = s.vertexShader
      .replace("#include <skinbase_vertex>", "mat4 huesoI = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;")
      .replace("#include <skinnormal_vertex>", "objectNormal = mat3(huesoI) * objectNormal;")
      .replace("#include <skinning_vertex>", "transformed = (huesoI * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float night;\nuniform vec3 ojoI;\nuniform vec2 cajaI;\nvarying float vLuz;\nvarying vec3 vI;")
      // Por el costado se ve sólo por la ventanilla: con la puerta abollada, ni un apoyabrazos ni un codo asoma por la chapa.
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
  if (abs(ojoI.x) > cajaI.x) {
    float tI = clamp((sign(ojoI.x) * cajaI.x - ojoI.x) / min(-1e-4, (vI.x - ojoI.x) * sign(ojoI.x)) * sign(ojoI.x), 0.0, 1.0);
    if (mix(ojoI.y, vI.y, tI) < cajaI.y) discard;
  }`,
      )
      // El instrumental, prendido de noche.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vLuz * (0.12 + 0.75 * night);")
      // La trama de la tela y el graneado del plástico, sólo de cerca (de lejos sería ruido).
      .replace("#include <color_fragment>", "#include <color_fragment>\n  { vec3 qI = vI * 900.0; float dI = length(fwidth(vI)) * 900.0; diffuseColor.rgb *= 1.0 + 0.1 * (1.0 - smoothstep(0.3, 1.3, dI)) * (1.0 - vLuz) * step(vColor.r, 1.4 * vColor.b) * sin(qI.x + qI.y * 0.35) * sin(qI.y + qI.z * 0.9); }")
      // La luz del cielo que entra por los vidrios, más de la que da la cuenta: el techo de sombra y la oclusión de post.js dejaban todo negro.
      // Hacia el piso, menos. De noche, el reflejo del instrumental en quien maneja.
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n  reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * mix(0.9, 2.6, smoothstep(cajaI.y - 0.45, cajaI.y + 0.2, vI.y)) + diffuseColor.rgb * night * 0.022 * smoothstep(0.0, 0.5, -normalize(cross(dFdx(vI), dFdy(vI))).z * (gl_FrontFacing ? 1.0 : -1.0) + 0.3); reflectedLight.indirectSpecular *= 0.3;");
  };
  material.customProgramCacheKey = () => "interior";
  return material;
}

/** El interior de un auto: `malla` para colgar de la chapa y `anda(p, dt, { conductor })` cada cuadro. */
export class Interior {
  constructor(nombre, c, chapa) {
    const { g, P, L } = armar(nombre, c, chapa);
    Object.assign(this, { P, L, giro: 0, lado: 0, cabeceo: 0, mira: 0 });
    this.huesos = Array.from({ length: 11 }, () => {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      return b;
    });
    const m = (this.malla = new T.SkinnedMesh(mergeVertices(g, 1e-4), pintura()));
    m.add(...this.huesos);
    m.bind(new T.Skeleton(this.huesos, this.huesos.map(() => new T.Matrix4())), new T.Matrix4());
    m.name = "interior";
    const inversa = new T.Matrix4();
    m.onBeforeRender = (r, e, camara) => {
      OJO.value.setFromMatrixPosition(camara.matrixWorld).applyMatrix4(inversa.copy(m.matrixWorld).invert());
      CAJA.value.set(c.ancho, c.cintura - 0.05);
    };
    m.castShadow = false;
    m.receiveShadow = true;
    m.boundingSphere = new T.Sphere(V(0, P.y + 0.2, P.z), 2.4);
    m.boundingBox = new T.Box3(V(-1, 0, P.z - 2), V(1, 2, P.z + 2));
    // El volante: su z mira al conductor; su y, para arriba.
    const z = P.eje.clone().normalize(),
      x = V(1, 0, 0),
      y = V().crossVectors(z, x);
    this.base = new T.Matrix4().makeBasis(x, y, z).setPosition(P.rueda);
    this.anda({}, 1);
    this.#ata(chapa);
  }
  // Cada vértice de lo fijo cerca de la chapa, con los cuatro de ella que tiene más a mano: si un golpe los corre, va con ellos (sigue).
  #ata(chapa, sana = null) {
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
    for (let i = 0; i < p.count; i++) {
      const l = `${Math.round(a[3 * i] * 500)},${Math.round(a[3 * i + 1] * 500)},${Math.round(a[3 * i + 2] * 500)}`;
      if (vistos.has(l)) continue;
      vistos.add(l);
      const k = `${Math.floor(a[3 * i] / K)},${Math.floor(a[3 * i + 1] / K)},${Math.floor(a[3 * i + 2] / K)}`;
      (nudos.get(k) || nudos.set(k, []).get(k)).push(i);
    }
    const hechos = new Map();
    for (let i = 0; i < q.length / 3; i++) {
      if (h[4 * i]) continue;
      const [x, y, z] = [q[3 * i], q[3 * i + 1], q[3 * i + 2]],
        l = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
      let r = hechos.get(l);
      if (r === undefined) {
        const c = [Math.floor(x / K), Math.floor(y / K), Math.floor(z / K)],
          cerca = [];
        for (let A = -2; A <= 2; A++)
          for (let B = -2; B <= 2; B++)
            for (let C = -2; C <= 2; C++)
              for (const j of nudos.get(`${c[0] + A},${c[1] + B},${c[2] + C}`) || []) {
                const d = Math.hypot(a[3 * j] - x, a[3 * j + 1] - y, a[3 * j + 2] - z);
                if (d < 0.36) cerca.push([d, j]);
              }
        cerca.sort((s, t) => s[0] - t[0]);
        if (cerca.length) {
          const s = cerca.slice(0, 4),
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
  sigue({ geometry, userData }) {
    const p = geometry.attributes.position;
    // choques.js la cambia por una con los triángulos grandes partidos: se ata de nuevo, a la sana.
    if (p.array.length !== this.chapaSana.length) this.#ata(geometry, userData.orig?.position), (this.version = -1);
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
  }
  /** p: el auto (steer en rad, + a la derecha; ay, ax en m/s²). */
  anda(p, dt, { conductor = true } = {}) {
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
    if (!conductor) {
      for (let i = 2; i < B.length; i++) B[i].matrix.makeScale(0, 0, 0).setPosition(P.x, P.y, P.z);
      return this;
    }
    // El cuerpo se va para afuera de la curva (la aceleración, a la derecha, lo tira a la izquierda) y la cabeza acompaña a medias.
    const rolido = 0.013 * this.lado,
      cadera = new T.Matrix4().makeTranslation(P.x, P.y, P.z),
      // Mirando para atrás los hombros acompañan.
      tronco = B[2].matrix.copy(cadera).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(RECOSTADO + 0.008 * this.cabeceo, -0.28 * Math.max(0, this.mira - 0.5), rolido, "ZXY")));
    B[10].matrix.copy(cadera);
    B[3].matrix.copy(tronco).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-RECOSTADO + 0.03 + 0.006 * this.cabeceo, -this.mira, -1.35 * rolido, "ZYX")).setPosition(0, 0.535, 0));
    // Las manos, a las diez y diez, van con el aro unos 55 grados; de ahí el volante les corre por adentro.
    const agarre = Math.max(-0.95, Math.min(0.95, this.giro));
    for (const s of [-1, 1]) {
      const a = Math.PI / 2 - s * 1.12 - agarre,
        // La mano: x a lo largo del aro, y para afuera.
        mano = new T.Matrix4().copy(this.base).multiply(new T.Matrix4().makeRotationZ(a - Math.PI / 2).setPosition(Math.cos(a) * P.r, Math.sin(a) * P.r, 0));
      const S = V(s * 0.178, 0.445, 0).applyMatrix4(tronco),
        M = V(0, -0.036, 0.04).applyMatrix4(mano),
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
    this.malla.geometry.dispose();
    this.malla.skeleton.dispose();
  }
}
