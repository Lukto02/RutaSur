// Autos armados por código con la forma de los de verdad (antes eran cajas: "parece Minecraft").
//
// La carrocería sale de un barrido a lo largo del auto: en cada corte (cada 7 cm) hay un perfil de
// la sección (piso, costado abombado, hombro, ventanillas que se cierran hacia el techo, techo con
// comba), con las alturas que dan tres curvas del perfil lateral: techo (paragolpes → capó →
// parabrisas → techo → luneta → baúl), línea de cintura y piso, que sube en arco sobre cada rueda
// (pasarruedas). Cada cuadrito del barrido elige su material por la posición: chapa (del color de
// cada auto), vidrio (parabrisas, luneta, ventanillas, menos los parantes), plástico negro (piso,
// zócalos de las camionetas). Ópticas, patentes Mercosur, espejos, manijas, parrilla y ruedas
// (cubierta torneada, llanta, maza) son piezas aparte, pegadas a la superficie.
//
// Todo va en una sola geometría por modelo con color, "tint" (1 = se pinta con el color de cada
// instancia) y aspereza/metal por vértice: un solo draw call por modelo, con reflejos del cielo
// (scene.environment) en la pintura y los vidrios.
//
// Modelos: los más vistos en las calles argentinas (no copias de una marca: proporciones medias de
// cada tipo). hatch (Gol Trend, Onix, 208), sedan (Cronos, Corolla, Virtus), suv (EcoSport,
// T-Cross, Duster), pickup (Hilux, Amarok, Ranger; con cubre caja), van (Kangoo, Partner, Berlingo),
// old (Fiat 128 / Renault 12: sedán de tres volúmenes recto) y bus (colectivo urbano).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Medidas (m). front/rear: voladizos; wb: distancia entre ejes; r: radio de rueda.
// top: perfil del techo de adelante (z = +L/2) hacia atrás, [z relativo a la trompa (0..1 de L), y].
// belt: cintura adelante y atrás. A: z del pie del parabrisas, C: z del pie de la luneta (0..1 de L
// desde la trompa). B: parante del medio. win: [desde, hasta] de las ventanillas (0..1 desde la trompa).
export const KINDS = {
  hatch: {
    L: 3.95,
    W: 1.72,
    wb: 2.5,
    r: 0.3,
    clear: 0.17,
    top: [
      [0, 0.52],
      [0.02, 0.7],
      [0.08, 0.8],
      [0.27, 0.9],
      [0.44, 1.42],
      [0.5, 1.47],
      [0.8, 1.45],
      [0.86, 1.36],
      [0.95, 1.04],
      [0.985, 0.95],
      [1, 0.58],
    ],
    belt: [0.88, 1.0],
    A: 0.27,
    C: 0.95,
    B: 0.6,
    win: [0.3, 0.88],
    tumble: 0.22,
  },
  sedan: {
    L: 4.45,
    W: 1.75,
    wb: 2.6,
    r: 0.31,
    clear: 0.16,
    top: [
      [0, 0.55],
      [0.02, 0.72],
      [0.08, 0.81],
      [0.28, 0.92],
      [0.43, 1.4],
      [0.48, 1.46],
      [0.7, 1.44],
      [0.8, 1.2],
      [0.86, 1.03],
      [0.97, 1.0],
      [1, 0.62],
    ],
    belt: [0.9, 1.0],
    A: 0.28,
    C: 0.86,
    B: 0.58,
    win: [0.31, 0.78],
    tumble: 0.22,
  },
  suv: {
    L: 4.25,
    W: 1.8,
    wb: 2.55,
    r: 0.34,
    clear: 0.21,
    top: [
      [0, 0.62],
      [0.02, 0.83],
      [0.08, 0.95],
      [0.25, 1.03],
      [0.4, 1.56],
      [0.46, 1.62],
      [0.88, 1.6],
      [0.92, 1.54],
      [0.98, 1.2],
      [1, 0.7],
    ],
    belt: [1.04, 1.12],
    A: 0.25,
    C: 0.98,
    B: 0.58,
    win: [0.28, 0.9],
    tumble: 0.18,
    cladding: true,
  },
  pickup: {
    L: 5.3,
    W: 1.86,
    wb: 3.1,
    r: 0.38,
    clear: 0.25,
    top: [
      [0, 0.72],
      [0.02, 0.95],
      [0.07, 1.08],
      [0.22, 1.15],
      [0.33, 1.72],
      [0.37, 1.8],
      [0.6, 1.79],
      [0.62, 1.66],
      [0.625, 1.2],
      [0.99, 1.2],
      [1, 0.85],
    ],
    belt: [1.18, 1.22],
    A: 0.22,
    C: 0.625,
    B: 0.44,
    win: [0.25, 0.61],
    tumble: 0.16,
    cladding: true,
    bed: 0.63,
  },
  van: {
    L: 4.3,
    W: 1.83,
    wb: 2.7,
    r: 0.31,
    clear: 0.17,
    top: [
      [0, 0.6],
      [0.02, 0.82],
      [0.07, 0.95],
      [0.17, 1.05],
      [0.32, 1.7],
      [0.37, 1.82],
      [0.97, 1.8],
      [0.99, 1.7],
      [1, 0.65],
    ],
    belt: [1.06, 1.12],
    A: 0.17,
    C: 1.01,
    B: 0.45,
    win: [0.2, 0.46],
    tumble: 0.08,
  },
  old: {
    L: 4.2,
    W: 1.64,
    wb: 2.45,
    r: 0.29,
    clear: 0.16,
    top: [
      [0, 0.58],
      [0.015, 0.78],
      [0.06, 0.82],
      [0.3, 0.86],
      [0.4, 1.33],
      [0.44, 1.37],
      [0.68, 1.36],
      [0.76, 1.0],
      [0.98, 0.96],
      [1, 0.62],
    ],
    belt: [0.86, 0.95],
    A: 0.3,
    C: 0.76,
    B: 0.56,
    win: [0.33, 0.72],
    tumble: 0.14,
    chrome: true,
  },
  bus: {
    L: 12,
    W: 2.55,
    wb: 6.1,
    r: 0.5,
    clear: 0.3,
    top: [
      [0, 0.75],
      [0.005, 2.6],
      [0.015, 2.95],
      [0.03, 3.05],
      [0.985, 3.05],
      [0.995, 2.9],
      [1, 0.8],
    ],
    belt: [1.2, 1.25],
    A: 0.004,
    C: 0.996,
    B: -1,
    win: [0.1, 0.97],
    tumble: 0.03,
    bus: true,
    front: 2.55,
  },
};

// Materiales por vértice: [color, tint, aspereza, metal].
const PAINT = [0xffffff, 1, 0.32, 0.45],
  // Vidrio: oscuro pero muy metálico, así refleja el cielo (scene.environment) como los de las
  // fotos; con metal 0,55 sobre negro quedaban agujeros negros.
  GLASS = [0x222b31, 0, 0.04, 0.85],
  PLASTIC = [0x17191b, 0, 0.75, 0],
  RUBBER = [0x141414, 0, 0.9, 0],
  RIM = [0xb9bec2, 0, 0.3, 0.85],
  CHROME = [0xd4d8da, 0, 0.12, 1],
  LAMP = [0xe6ecee, 0, 0.08, 0.6],
  TAIL = [0x8e0c12, 0, 0.18, 0.2],
  AMBER = [0xd8801c, 0, 0.2, 0.2],
  PLATE = [0xf1f1ec, 0, 0.5, 0],
  BLUE = [0x1d3f93, 0, 0.5, 0],
  GRILLE = [0x0d0f10, 0, 0.55, 0.2],
  WHITE = [0xe8e8e4, 0, 0.4, 0.1],
  COVER = [0x1f2123, 0, 0.85, 0];

// Interpolación suave (Catmull-Rom) de una curva [[u, y]...] en u.
function curve(pts, u) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let k = 0; k < pts.length - 1; k++) {
    const [u0, y0] = pts[k],
      [u1, y1] = pts[k + 1];
    if (u > u1) continue;
    const t = (u - u0) / (u1 - u0 || 1);
    const ym = pts[k - 1]?.[1] ?? y0,
      yp = pts[k + 2]?.[1] ?? y1;
    // Catmull-Rom uniforme, acotado entre los dos puntos para que no haga panza.
    const t2 = t * t,
      t3 = t2 * t;
    const y = 0.5 * (2 * y0 + (-ym + y1) * t + (2 * ym - 5 * y0 + 4 * y1 - yp) * t2 + (-ym + 3 * y0 - 3 * y1 + yp) * t3);
    return Math.min(Math.max(y, Math.min(y0, y1)), Math.max(y0, y1));
  }
  return pts.at(-1)[1];
}

class Builder {
  pos = [];
  nor = [];
  col = [];
  tint = [];
  rm = [];
  add(geometry, mat, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    const c = new T.Color(mat[0]);
    const p = g.attributes.position.array,
      n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.nor.push(n[i], n[i + 1], n[i + 2]);
      this.col.push(c.r, c.g, c.b);
      this.tint.push(mat[1]);
      this.rm.push(mat[2], mat[3]);
    }
    if (g !== geometry) g.dispose();
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute("tint", new T.Float32BufferAttribute(this.tint, 1));
    g.setAttribute("rm", new T.Float32BufferAttribute(this.rm, 2));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// Carrocería barrida. Devuelve también las funciones del perfil para pegar piezas encima.
function body(b, k, opts) {
  const { L, W, wb, r } = k,
    hw = W / 2;
  const axles = [L / 2 - (L - wb) / 2 - (k.front ? k.front - (L - wb) / 2 : 0), -L / 2 + (L - wb) / 2];
  // Ejes: adelante a "front" de la trompa si está (colectivo), si no voladizos iguales.
  if (k.front) axles[0] = L / 2 - k.front;
  else {
    axles[0] = L / 2 - (L - wb) * 0.48;
    axles[1] = axles[0] - wb;
  }
  const u = (z) => (L / 2 - z) / L; // 0 en la trompa, 1 en la cola
  const top = (z) => curve(k.top, u(z));
  const beltLine = (z) => k.belt[0] + (k.belt[1] - k.belt[0]) * u(z);
  const arch = r + 0.07;
  const bottom = (z) => {
    let y = k.clear + 0.02 + 0.1 * Math.max(0, Math.abs(z) - (L / 2 - 0.5)) * 2;
    for (const a of axles) {
      const d = Math.abs(z - a);
      if (d < arch) y = Math.max(y, r + Math.sqrt(arch * arch - d * d));
    }
    return y;
  };
  // Planta: rectángulo con las cuatro esquinas en cuarto de elipse (Rz a lo largo, Rx a lo ancho) y
  // las puntas cerradas con una tapa. Con una superelipse que llegaba a ancho 0 la trompa y la cola
  // terminaban en cuña (una "V" en la cola del utilitario).
  const Rz = k.bus ? 0.15 : 0.36,
    Rx = k.bus ? 0.2 : hw * 0.62;
  const halfWidth = (z) => {
    const e = Math.abs(z) - (L / 2 - Rz);
    if (e <= 0) return hw;
    const t = Math.min(1, e / Rz);
    return hw - Rx + Rx * Math.sqrt(Math.max(0, 1 - t * t));
  };
  const slices = [];
  const n = Math.ceil(L / (opts.step || 0.07));
  for (let s = 0; s <= n; s++) {
    // Más cortes cerca de las puntas (la curva de la trompa).
    const v = s / n;
    const z = L / 2 - L * (v - Math.sin(2 * Math.PI * v) * 0.045);
    slices.push(z);
  }
  const ring = (z) => {
    const w = Math.max(0.001, halfWidth(z)),
      yt = top(z),
      y0 = Math.min(bottom(z), yt - 0.05),
      yb = Math.max(y0 + 0.05, Math.min(beltLine(z), yt));
    const gh = Math.min(1, Math.max(0, (yt - yb) / 0.18));
    const crown = 0.035 * (w / hw);
    const tum = k.tumble;
    // Costado: piso, panza y hombro.
    const pts = [
      [0, y0],
      [w * 0.82, y0],
      [w * 0.96, y0 + 0.04],
      [w * 0.995, y0 + (yb - y0) * 0.32],
      [w, y0 + (yb - y0) * 0.68],
      [w * 0.99, yb - 0.025],
      [w * 0.96, yb],
    ];
    // Ventanillas (gh = 1) o capó/baúl (gh = 0), mezclados para que el cambio sea suave.
    const g0 = w * 0.93,
      g1 = w * (0.93 - tum);
    const house = [
      [g0, yb + 0.012],
      [(g0 + g1) / 2 + 0.006, (yb + yt) / 2],
      [g1, yt - 0.045],
      [g1 * 0.86, yt - 0.004],
      [g1 * 0.45, yt + crown * 0.8],
      [0, yt + crown],
    ];
    const deck = [
      [w * 0.86, yt + crown * 0.25],
      [w * 0.72, yt + crown * 0.5],
      [w * 0.56, yt + crown * 0.7],
      [w * 0.4, yt + crown * 0.85],
      [w * 0.2, yt + crown * 0.96],
      [0, yt + crown],
    ];
    for (let i = 0; i < house.length; i++)
      pts.push([deck[i][0] + (house[i][0] - deck[i][0]) * gh, deck[i][1] + (house[i][1] - deck[i][1]) * gh]);
    return pts;
  };
  const rings = slices.map(ring);
  const m = rings[0].length;
  // Normales del barrido entero (sombreado suave) y después cada cuadrito con su material.
  const P = (s, j, side) => {
    const [x, y] = rings[s][j];
    return [side * x, y, slices[s]];
  };
  const verts = [],
    index = [];
  for (let s = 0; s < slices.length; s++)
    for (const side of [1, -1]) for (let j = 0; j < m; j++) verts.push(...P(s, j, side));
  const id = (s, side, j) => s * 2 * m + (side > 0 ? 0 : m) + j;
  for (let s = 0; s < slices.length - 1; s++)
    for (const side of [1, -1])
      for (let j = 0; j < m - 1; j++) {
        const a = id(s, side, j),
          bb = id(s + 1, side, j),
          c = id(s + 1, side, j + 1),
          d = id(s, side, j + 1);
        if (side > 0) index.push(a, bb, c, a, c, d);
        else index.push(a, c, bb, a, d, c);
      }
  const full = new T.BufferGeometry();
  full.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  full.setIndex(index);
  full.computeVertexNormals();
  const N = full.attributes.normal.array;
  const zA = L / 2 - k.A * L,
    zC = L / 2 - k.C * L,
    zB = L / 2 - k.B * L,
    w0 = L / 2 - k.win[0] * L,
    w1 = L / 2 - k.win[1] * L;
  const zBed = k.bed ? L / 2 - k.bed * L : -Infinity;
  const roofTop = Math.max(...k.top.map((q) => q[1]));
  const pick = (zm, j, ym) => {
    if (j < 1) return PLASTIC;
    if (k.cladding && j < 3) return PLASTIC;
    if (k.bus && j >= 2 && j < 3) return WHITE;
    // Techo (j ≥ 9): parabrisas y luneta.
    const yt = top(zm),
      yb = Math.min(beltLine(zm), yt);
    const glassy = yt - yb > 0.12;
    if (j >= 9) {
      if (zm < zBed) return opts.cover ? COVER : PAINT;
      if (!glassy) return PAINT;
      // Parabrisas y luneta: la parte del techo que cae entre la cintura y su altura máxima. Elegirlo
      // por la pendiente dejaba franjas de chapa en la luneta del sedán (pendiente cerca del corte).
      if (yt < roofTop - 0.05 && zm < zA + 0.02 && zm > zC - 0.02) return GLASS;
      return opts.roof || PAINT;
    }
    if (j >= 7 && glassy) {
      if (zm < zBed) return PAINT;
      // Ventanillas laterales: entre los parantes A y C, salvo el B.
      if (k.bus) {
        const bay = ((zm - w1) % 1.25 + 1.25) % 1.25;
        if (zm < w0 && zm > w1 && bay > 0.08) return GLASS;
        if (zm > w0 && ym > yb + 0.05) return GLASS;
        return PAINT;
      }
      if (zm < w0 && zm > w1 && Math.abs(zm - zB) > 0.06 && ym > yb + 0.03) return GLASS;
      return PAINT;
    }
    return PAINT;
  };
  for (let s = 0; s < slices.length - 1; s++)
    for (const side of [1, -1])
      for (let j = 0; j < m - 1; j++) {
        const zm = (slices[s] + slices[s + 1]) / 2,
          ym = (rings[s][j][1] + rings[s][j + 1][1]) / 2;
        const mat = pick(zm, j, ym);
        const q = [id(s, side, j), id(s + 1, side, j), id(s + 1, side, j + 1), id(s, side, j + 1)];
        const tri = side > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]];
        const c = new T.Color(mat[0]);
        for (const v of tri) {
          b.pos.push(verts[3 * v], verts[3 * v + 1], verts[3 * v + 2]);
          b.nor.push(N[3 * v], N[3 * v + 1], N[3 * v + 2]);
          b.col.push(c.r, c.g, c.b);
          b.tint.push(mat[1]);
          b.rm.push(mat[2], mat[3]);
        }
      }
  full.dispose();
  // Tapas de la trompa y la cola: abanico desde el centro de la sección hasta su contorno.
  for (const [s, dir] of [
    [0, 1],
    [slices.length - 1, -1],
  ])
    for (const side of [1, -1]) {
      const ring = rings[s],
        z = slices[s];
      const cy = (ring[0][1] + ring.at(-1)[1]) / 2;
      const c = new T.Color(PAINT[0]);
      for (let j = 0; j < m - 1; j++) {
        const A = [0, cy, z],
          B = [side * ring[j][0], ring[j][1], z],
          C = [side * ring[j + 1][0], ring[j + 1][1], z];
        // Orden para que la cara mire hacia afuera (+z adelante, -z atrás).
        const cross = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        const tri = cross * dir > 0 ? [A, B, C] : [A, C, B];
        for (const v of tri) {
          b.pos.push(...v);
          b.nor.push(0, 0, dir);
          b.col.push(c.r, c.g, c.b);
          b.tint.push(PAINT[1]);
          b.rm.push(PAINT[2], PAINT[3]);
        }
      }
    }
  // Superficie de la trompa y la cola a una altura y y una distancia x del centro: dónde pegar ópticas
  // y patentes. Se busca el último corte que todavía cubre (x, y).
  const face = (front, x, y) => {
    const list = front ? slices : [...slices].reverse();
    for (let s = 0; s < list.length; s++) {
      const z = list[s];
      const w = halfWidth(z),
        yt = top(z),
        y0 = bottom(z);
      if (w >= x && yt >= y && y0 <= y) return z;
    }
    return front ? L / 2 - 0.2 : -L / 2 + 0.2;
  };
  return { axles, top, beltLine, halfWidth, face, zA, zC };
}

// Pieza chica: caja redondeada pegada a la carrocería.
function piece(b, mat, w, h, d, x, y, z, rx = 0, ry = 0) {
  const g = new T.BoxGeometry(w, h, d);
  const m = new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0)),
    new T.Vector3(1, 1, 1),
  );
  b.add(g, mat, m);
  g.dispose();
}

// Rueda: cubierta torneada (perfil redondeado), llanta con rayos y maza. Mirando a +x.
export function wheelGeometry(r, width = 0.21, spokes = 5, segments = 22, round = 6) {
  const b = new Builder();
  const prof = [];
  const rr = 0.045;
  // Perfil de la cubierta (radio, x): banda de rodamiento redondeada y flancos.
  for (let i = 0; i <= round; i++) {
    const a = (i / round) * (Math.PI / 2);
    prof.push(new T.Vector2(r - rr + Math.sin(a) * rr, -width / 2 + rr - Math.cos(a) * rr));
  }
  for (let i = 0; i <= round; i++) {
    const a = Math.PI / 2 + (i / round) * (Math.PI / 2);
    prof.push(new T.Vector2(r - rr + Math.sin(a) * rr, width / 2 - rr - Math.cos(a) * rr));
  }
  prof.unshift(new T.Vector2(r * 0.66, -width / 2 + 0.01));
  prof.push(new T.Vector2(r * 0.66, width / 2 - 0.01));
  const tire = new T.LatheGeometry(prof, segments);
  // Lathe gira alrededor de y: se acuesta para que el eje sea x.
  tire.rotateZ(Math.PI / 2);
  b.add(tire, RUBBER);
  tire.dispose();
  // Llanta: disco hundido con rayos y maza.
  const rim = r * 0.66;
  const disc = new T.CylinderGeometry(rim, rim, 0.02, segments).rotateZ(Math.PI / 2).translate(width / 2 - 0.05, 0, 0);
  b.add(disc, PLASTIC);
  disc.dispose();
  const lip = new T.TorusGeometry(rim - 0.012, 0.014, Math.max(3, round), segments).rotateY(Math.PI / 2).translate(width / 2 - 0.025, 0, 0);
  b.add(lip, RIM);
  lip.dispose();
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const m = new T.Matrix4().compose(
      new T.Vector3(width / 2 - 0.035, Math.sin(a) * rim * 0.5, Math.cos(a) * rim * 0.5),
      // El rayo (largo en y) apunta del centro al borde: con -a quedaba atravesado y la llanta era un pentágono.
      new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - a, 0, 0)),
      new T.Vector3(1, 1, 1),
    );
    const g = new T.BoxGeometry(0.025, rim * 0.95, 0.05);
    b.add(g, RIM, m);
    g.dispose();
  }
  const hub = new T.CylinderGeometry(0.06, 0.07, 0.04, 12).rotateZ(Math.PI / 2).translate(width / 2 - 0.03, 0, 0);
  b.add(hub, RIM);
  hub.dispose();
  return b.geometry();
}

// Ruedas de los modelos de models.js que las traían pobres (poligonales, sin cubierta o sin llanta creíble).
// Cubierta redonda de goma negra y una llanta según `style`:
//   tapa: taza plástica con ranuras (furgón) · taza: taza con agujeros redondeados (Uno) · chapa: llanta de
//   chapa con ventanas y el tapacubos cromado (R12, 504) · doble: aleación de cinco rayos dobles (208) ·
//   siete: aleación de siete rayos (Corolla) · once: taza de once rayos finos (el Gol liviano) · campo: aleación maciza con
//   seis ventanas redondeadas (Hilux) · calada: aleación con una vuelta de trece ventanas altas y la maza lisa (Fuego).
// Eje en x, la cara hacia +x. rim: radio de la llanta sobre el de la rueda. lod: ~250 triángulos en vez de ~1.000.
const STEEL = [0x6f7274, 0, 0.42, 0.45],
  CAP = [0x85888a, 0, 0.42, 0.3],
  ALLOY = [0x8b8e92, 0, 0.3, 0.6],
  SHINE = [0xb9bbbd, 0, 0.16, 0.9],
  TIRE = [0x17181a, 0, 0.92, 0],
  HOLE = [0x070708, 0, 0.8, 0],
  DISC = [0x3a3b3d, 0, 0.45, 0.6];
// Caras de revolución partidas en celdas: rings [[radio, x], ...] del centro al borde y seg gajos; `cell(anillo,
// gajo)` devuelve [material, cuánto se hunde]. Entre celdas a distinta hondura va la pared.
function polar(b, rings, seg, cell) {
  const pos = [],
    nor = [];
  let mat = null;
  const flush = (m) => {
    if (mat && pos.length) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos.splice(0), 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(nor.splice(0), 3));
      b.add(g, mat);
      g.dispose();
    }
    mat = m;
  };
  const at = (i, j, d) => {
    const a = (j / seg) * 2 * Math.PI;
    return [rings[i][1] - d, rings[i][0] * Math.sin(a), rings[i][0] * Math.cos(a)];
  };
  const tri = (P, N) => (pos.push(...P[0], ...P[1], ...P[2]), nor.push(...N[0], ...N[1], ...N[2]));
  const slope = (i) => {
    const [r, x] = rings[i],
      [r1, x1] = rings[i + 1],
      l = Math.hypot(r1 - r, x1 - x);
    return [(r1 - r) / l, (x - x1) / l]; // normal (x, radial) del tramo
  };
  const normal = (i, j, k) => {
    // Lisa a lo ancho del tramo k y redonda alrededor.
    const a = (j / seg) * 2 * Math.PI,
      [nx, nr] = slope(k);
    return [nx, nr * Math.sin(a), nr * Math.cos(a)];
  };
  const cells = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) cells.push([i, j, ...cell(i, j)]);
  cells.sort((p, q) => (p[2] === q[2] ? 0 : p[2][0] - q[2][0]));
  const deep = (i, j) => (i < 0 || i >= rings.length - 1 ? 0 : cell(i, (j + seg) % seg)[1]);
  for (const [i, j, m, d] of cells) {
    if (m !== mat) flush(m);
    const A = at(i, j, d),
      B = at(i + 1, j, d),
      C = at(i + 1, j + 1, d),
      D = at(i, j + 1, d),
      n = [normal(i, j, i), normal(i + 1, j, i), normal(i + 1, j + 1, i), normal(i, j + 1, i)];
    tri([A, C, B], [n[0], n[2], n[1]]);
    if (rings[i][0] > 0) tri([A, D, C], [n[0], n[3], n[2]]);
    // Paredes de la ventana, dibujadas desde la celda honda.
    for (const [ii, jj, p, q] of [[i, j - 1, [i, j], [i + 1, j]], [i, j + 1, [i + 1, j + 1], [i, j + 1]], [i - 1, j, [i, j + 1], [i, j]], [i + 1, j, [i + 1, j], [i + 1, j + 1]]]) {
      const e = deep(ii, jj);
      if (d - e < 1e-4) continue;
      const P = at(...p, d), Q = at(...q, d), R = at(...q, e), S = at(...p, e),
        u = new T.Vector3(...Q).sub(new T.Vector3(...P)).cross(new T.Vector3(1, 0, 0)).normalize().toArray();
      tri([P, Q, R], [u, u, u]);
      tri([P, R, S], [u, u, u]);
    }
  }
  flush(null);
}
// Rayo: barra de sección trapezoidal del centro al borde. path: [[radio, x, medio ancho], ...]; angle, su dirección;
// skew, corrimiento de costado (m) para los dobles.
function spoke(b, path, angle, skew = [], mat = ALLOY) {
  const s = Math.sin(angle), c = Math.cos(angle), pos = [];
  const row = path.map(([r, x, w], i) => [[x - 0.028, -w * 1.35], [x, -w], [x, w], [x - 0.028, w * 1.35]].map(([px, t]) => {
    const u = t + (skew[i] || 0);
    return [px, r * s + u * c, r * c - u * s];
  }));
  for (let i = 0; i < row.length - 1; i++)
    for (let k = 0; k < 3; k++) {
      const [A, B, C, D] = [row[i][k], row[i][k + 1], row[i + 1][k + 1], row[i + 1][k]];
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.add(g, mat);
  g.dispose();
}
export function rimWheel(r, { style = "tapa", width = 0.19, rim = 0.68, lod = false } = {}) {
  const b = new Builder(),
    R = r * rim,
    h = width / 2,
    seg = lod ? 16 : 36;
  const lathe = (pts, mat, n = seg) => {
    // Lathe gira alrededor de y; con -90° la y queda en +x.
    const g = new T.LatheGeometry(pts.map(([q, x]) => new T.Vector2(q, x)), n).rotateZ(-Math.PI / 2);
    b.add(g, mat);
    g.dispose();
  };
  // Cubierta: talón, flanco apenas panzón, hombro y banda.
  const side = lod ? [[R, h - 0.012], [r - 0.028, h], [r, h - 0.03]] : [[R, h - 0.014], [R + 0.35 * (r - R), h - 0.001], [r - 0.03, h], [r - 0.009, h - 0.012], [r, h - 0.034]];
  lathe([...side.map(([q, x]) => [q, -x]), ...side.slice().reverse()], TIRE);
  // Fondo: disco oscuro cerca de la cara (tapa el hueco) y, en las de aleación, el disco de freno.
  const spokes = { doble: 5, siete: 7, once: 11 }[style] || 0,
    alloy = spokes > 0;
  const face = h - 0.012,
    back = alloy ? face - 0.075 : face - 0.05;
  polar(b, [[0, back], [R, back]], lod ? 12 : 24, () => [HOLE, 0]);
  if (alloy && !lod) polar(b, [[0.05, back + 0.012], [R * 0.72, back + 0.012]], 24, () => [DISC, 0]);
  if (alloy) {
    // Pestaña y garganta de la llanta.
    lathe(lod ? [[R - 0.016, back], [R - 0.012, face], [R, face]] : [[R - 0.02, back], [R - 0.016, face - 0.012], [R - 0.012, face], [R + 0.002, face]], ALLOY);
    const hub = 0.19 * R / 0.2;
    polar(b, lod ? [[0, face - 0.012], [hub * 0.42, face - 0.02]] : [[0, face - 0.012], [hub * 0.2, face - 0.012], [hub * 0.42, face - 0.024], [hub * 0.46, face - 0.05]], lod ? 8 : 20, (i) => [i === 0 && !lod ? DISC : ALLOY, 0]);
    if (style === "doble")
      for (let i = 0; i < spokes; i++)
        for (const s of [-1, 1]) spoke(b, [[0.12 * R, face - 0.022, 0.1 * R], [0.5 * R, face - 0.012, 0.055 * R], [0.95 * R, face - 0.006, 0.05 * R]], (i / 5) * 2 * Math.PI, [0.05 * R * s, 0.1 * R * s, 0.2 * R * s]);
    else {
      const w = 7 / spokes;
      for (let i = 0; i < spokes; i++)
        spoke(b, [[0.12 * R, face - 0.024, 0.1 * R * w], [0.45 * R, face - 0.014, 0.085 * R * w], [0.95 * R, face - 0.004, 0.105 * R * (w + 1) * 0.5]], (i / spokes) * 2 * Math.PI, [], style === "once" ? CAP : ALLOY);
    }
    if (!lod)
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) / 4) * 2 * Math.PI,
          nut = new T.CylinderGeometry(0.0075, 0.0085, 0.012, 6).rotateZ(-Math.PI / 2).translate(face - 0.018, Math.sin(a) * hub * 0.3, Math.cos(a) * hub * 0.3);
        b.add(nut, DISC);
        nut.dispose();
      }
  } else if (style === "chapa") {
    // Pestaña, canal con ventanas y el tapacubos de acero inoxidable.
    const n = 10,
      k = lod ? 2 : 4;
    polar(b, lod ? [[0.4 * R, face - 0.03], [0.66 * R, face - 0.016], [0.82 * R, face - 0.024], [0.94 * R, face - 0.004], [1.01 * R, face]] : [[0.4 * R, face - 0.03], [0.66 * R, face - 0.016], [0.82 * R, face - 0.024], [0.92 * R, face - 0.026], [0.95 * R, face - 0.002], [1.01 * R, face]], n * k, (i, j) => (i === 1 && j % k < k / 2 ? [HOLE, 0.024] : [STEEL, 0]));
    polar(b, lod ? [[0, face + 0.012], [0.3 * R, face + 0.004], [0.46 * R, face - 0.026]] : [[0, face + 0.012], [0.12 * R, face + 0.011], [0.15 * R, face + 0.006], [0.3 * R, face + 0.002], [0.4 * R, face - 0.01], [0.46 * R, face - 0.028]], lod ? 12 : 30, () => [SHINE, 0]);
  } else if (style === "campo") {
    // Seis ventanas entre brazos anchos, maza saliente y pestaña honda: la de la camioneta.
    const n = 6,
      k = lod ? 3 : 7;
    polar(b, lod ? [[0, face - 0.01], [0.24 * R, face - 0.026], [0.4 * R, face - 0.034], [0.74 * R, face - 0.03], [0.92 * R, face - 0.006], [1.01 * R, face]] : [[0, face - 0.01], [0.2 * R, face - 0.012], [0.24 * R, face - 0.03], [0.4 * R, face - 0.034], [0.74 * R, face - 0.03], [0.86 * R, face - 0.034], [0.93 * R, face - 0.004], [1.01 * R, face]], n * k, (i, j) => (i === (lod ? 2 : 3) && j % k < (lod ? 2 : 4) ? [HOLE, 0.03] : i === 0 ? [STEEL, 0] : [ALLOY, 0]));
  } else if (style === "calada") {
    const n = lod ? 11 : 13,
      k = lod ? 2 : 4;
    polar(b, lod ? [[0, face - 0.004], [0.3 * R, face - 0.012], [0.44 * R, face - 0.02], [0.8 * R, face - 0.012], [0.92 * R, face - 0.004], [1.01 * R, face]] : [[0, face - 0.002], [0.17 * R, face - 0.003], [0.2 * R, face - 0.012], [0.46 * R, face - 0.02], [0.8 * R, face - 0.012], [0.93 * R, face - 0.004], [1.01 * R, face]], n * k, (i, j) => (i === (lod ? 2 : 3) && j % k < (lod ? 1 : 3) ? [HOLE, 0.028] : i === 0 ? [DISC, 0] : [ALLOY, 0]));
  } else if (style === "taza") {
    // Taza lisa abombada con una vuelta de agujeros chicos.
    const n = lod ? 9 : 18,
      k = 2;
    polar(b, [[0, face + 0.004], [0.16 * R, face + 0.003], [0.2 * R, face - 0.003], [0.7 * R, face + 0.004], [0.84 * R, face - 0.001], [0.94 * R, face - 0.007], [1.01 * R, face - 0.001]], n * k, (i, j) => (i === 3 && j % k === 0 ? [HOLE, 0.016] : [CAP, 0]));
  } else {
    // Taza con siete ventanas anchas entre rayos planos, dos por rayo.
    const n = 8,
      k = lod ? 2 : 5;
    polar(b, [[0, face + 0.006], [0.17 * R, face + 0.005], [0.2 * R, face - 0.002], [0.46 * R, face + 0.002], [0.82 * R, face - 0.004], [0.94 * R, face - 0.008], [1.01 * R, face - 0.001]], n * k, (i, j) => (i === 3 && j % k < (lod ? 1 : 2) ? [HOLE, 0.02] : i === 0 ? [STEEL, 0] : [CAP, 0]));
  }
  return b.geometry();
}

// Modelo completo (frente hacia +z, piso en y = 0). wheels: false para el auto propio (las ruedas
// van aparte, para que giren y doblen). Devuelve la geometría y dónde van las ruedas.
// lod 1 (estacionados y tránsito): cortes cada 12 cm y ruedas de 12 lados, ~2.500 triángulos en vez
// de ~7.000; desde la calle no se nota y en gráficos integrados cientos de autos sí.
export function vehicleGeometry(kind, { wheels = true, taxi = false, lod = 0 } = {}) {
  const k = KINDS[kind];
  const b = new Builder();
  const opts = taxi ? { roof: [0xf2c40c, 0, 0.35, 0.3] } : {};
  if (lod) opts.step = 0.12;
  if (kind === "pickup") opts.cover = true;
  const { axles, top, beltLine, halfWidth, face, zA } = body(b, k, opts);
  const { L, W, r } = k,
    hw = W / 2;
  // Ópticas delanteras y traseras, pegadas a la superficie de la trompa y de la cola.
  const frontLamp = k.bus ? 0.85 : top(L / 2 - 0.25) - 0.12,
    rearLamp = k.bus ? 1.1 : Math.min(top(-L / 2 + 0.15) - 0.1, beltLine(-L / 2) - 0.05);
  const lamps = [];
  for (const s of [-1, 1]) {
    const x = hw * (k.bus ? 0.72 : 0.66);
    const zf = face(true, x + 0.15, frontLamp);
    piece(b, LAMP, k.bus ? 0.32 : 0.34, k.bus ? 0.2 : 0.11, 0.12, s * x, frontLamp, zf + 0.015, 0, -s * 0.12);
    piece(b, AMBER, 0.08, 0.06, 0.1, s * (x + 0.2), frontLamp - 0.02, face(true, x + 0.24, frontLamp) - 0.03);
    const zr = face(false, x + 0.1, rearLamp);
    if (s > 0) lamps.push([x, rearLamp, zr - 0.025]);
    piece(b, TAIL, k.bus ? 0.25 : 0.32, k.bus ? 0.4 : 0.13, 0.1, s * x, rearLamp, zr - 0.015, 0, s * 0.12);
    // Espejos.
    if (!k.bus) {
      const zm = zA - 0.12,
        ym = beltLine(zm) + 0.1;
      piece(b, PAINT, 0.18, 0.1, 0.1, s * (halfWidth(zm) + 0.06), ym, zm);
      piece(b, PLASTIC, 0.05, 0.04, 0.05, s * (halfWidth(zm) - 0.01), ym - 0.03, zm + 0.02);
      // Manijas de las puertas.
      for (const zh of [zA - 0.55, zA - 1.4])
        if (zh > -L / 2 + 1 && kind !== "van")
          piece(b, k.chrome ? CHROME : PLASTIC, 0.02, 0.03, 0.16, s * (halfWidth(zh) + 0.005), beltLine(zh) - 0.07, zh);
    }
  }
  // Parrilla y patentes (blanca con franja azul, como las Mercosur).
  const grilleY = k.bus ? 0.7 : top(L / 2 - 0.2) - 0.24;
  piece(b, k.chrome ? CHROME : GRILLE, hw * 0.75, k.bus ? 0.25 : 0.12, 0.08, 0, grilleY, face(true, hw * 0.4, grilleY) - 0.02);
  const plateY = k.bus ? 0.55 : Math.max(k.clear + 0.22, grilleY - 0.2);
  const plates = [];
  for (const front of [true, false]) {
    const zp = face(front, 0.22, plateY) + (front ? 0.012 : -0.012);
    plates.push(zp + (front ? 0.008 : -0.008));
    piece(b, PLATE, 0.4, 0.13, 0.012, 0, plateY, zp);
    piece(b, BLUE, 0.4, 0.025, 0.013, 0, plateY + 0.055, zp);
  }
  // Paragolpes: franja de plástico abajo de la trompa y la cola.
  if (!k.chrome) {
    const yb = k.clear + 0.12;
    piece(b, PLASTIC, W * 0.84, 0.06, 0.06, 0, yb, face(true, hw * 0.4, yb) - 0.02);
    piece(b, PLASTIC, W * 0.84, 0.06, 0.06, 0, yb, face(false, hw * 0.4, yb) + 0.02);
  } else {
    for (const front of [true, false]) {
      const yb = k.clear + 0.2;
      piece(b, CHROME, W * 0.95, 0.07, 0.07, 0, yb, (front ? 1 : -1) * (L / 2 - 0.01));
    }
  }
  // Vidrios que caen en las tapas: luneta del utilitario (dos portones), parabrisas, cartel y
  // luneta del colectivo.
  if (kind === "van")
    for (const s of [-1, 1]) piece(b, GLASS, hw * 0.72, 0.42, 0.02, s * hw * 0.38, 1.45, face(false, hw * 0.38, 1.45) - 0.005);
  if (k.bus) {
    piece(b, GLASS, W * 0.9, 1.45, 0.03, 0, 2.05, L / 2 + 0.005);
    piece(b, PLASTIC, W * 0.86, 0.28, 0.04, 0, 2.85, L / 2 + 0.01);
    piece(b, AMBER, W * 0.6, 0.12, 0.045, 0, 2.85, L / 2 + 0.015);
    piece(b, GLASS, W * 0.7, 0.7, 0.03, 0, 2.3, -L / 2 - 0.005);
    // Puertas (adelante y al medio, del lado derecho, +x).
    for (const zd of [L / 2 - 0.9, 0.6]) piece(b, GLASS, 0.03, 1.9, 1.1, hw + 0.005, 1.3, zd);
  }
  if (taxi) piece(b, [0xf2c40c, 0, 0.4, 0], 0.5, 0.12, 0.25, 0, top(0) + 0.08, 0);
  // Ruedas.
  const spots = [];
  for (const a of axles)
    for (const s of [-1, 1]) {
      const x = s * (hw - 0.12 - (k.bus ? 0.05 : 0));
      spots.push([x, r, a]);
    }
  if (wheels) {
    const wg = wheelGeometry(r, k.bus ? 0.3 : 0.21, k.bus ? 8 : 5, lod ? 12 : k.bus ? 18 : 20, lod ? 2 : 6);
    const pos = wg.attributes.position.array,
      nor = wg.attributes.normal.array,
      col = wg.attributes.color.array,
      tint = wg.attributes.tint.array,
      rm = wg.attributes.rm.array;
    for (const [x, y, z] of spots) {
      const flip = x < 0 ? -1 : 1;
      for (let i = 0; i < pos.length; i += 3) {
        b.pos.push(x + flip * pos[i], y + pos[i + 1], z + pos[i + 2]);
        b.nor.push(flip * nor[i], nor[i + 1], nor[i + 2]);
        b.col.push(col[i], col[i + 1], col[i + 2]);
      }
      for (let i = 0; i < tint.length; i++) b.tint.push(tint[i]);
      for (let i = 0; i < rm.length; i++) b.rm.push(rm[i]);
    }
    wg.dispose();
  }
  const g = b.geometry();
  // lamp: [x, y, z] de la óptica trasera derecha (para las luces de freno del auto propio); plates:
  // z de la patente delantera y trasera, a la altura plateY.
  g.userData = { kind, L, W, r, wheels: spots, lamp: lamps[0], plateY, plates, height: Math.max(...k.top.map((p) => p[1])) };
  return g;
}

// Material compartido (vColor es vec4 en three r187): color por vértice, pintura por instancia sólo donde tint = 1, aspereza y
// metal por vértice. Con scene.environment da reflejos del cielo en la pintura y los vidrios.
export function vehicleMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 });
  m.shadowSide = T.DoubleSide; // sin piso, como los modelos (models.js)
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float tint;\nattribute vec2 rm;\nvarying vec2 vRm;")
      .replace(
        "#include <color_vertex>",
        `vColor = vec4(1.0);
#ifdef USE_COLOR
  vColor.rgb *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.rgb *= mix(vec3(1.0), instanceColor.xyz, tint);
#endif
  vRm = rm;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRm;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;");
  };
  m.customProgramCacheKey = () => "vehicle";
  return m;
}

// Mezcla de modelos del parque argentino (sobre 100): hatch 34, sedán 22, SUV 16, pickup 12,
// utilitario 8, viejo 8 (Fiat 128, Renault 12, Falcon: todavía se ven en el conurbano y el interior).
const MIX = [
  ["hatch", 34],
  ["sedan", 22],
  ["suv", 16],
  ["pickup", 12],
  ["van", 8],
  ["old", 8],
];
export const PARKED = MIX.map(([k]) => k);
export function pickKind(seed) {
  let v = Math.abs(Math.round(seed * 7919)) % 100;
  for (const [k, n] of MIX) if ((v -= n) < 0) return k;
  return "hatch";
}
// Colores del parque automotor argentino: mucho blanco y gris plata, después negro, rojo y azul.
// Cada uno con sus tonos: con ocho colores exactos, en una cuadra había cinco autos idénticos.
const COLORS = [
  [0xe9ebec, 24],
  [0xdcdcd6, 6], // blanco viejo
  [0xa7adb2, 16],
  [0x8f979d, 6],
  [0x5d6368, 9],
  [0x3a3f44, 4],
  [0x16181b, 11],
  [0x8e1c1e, 6],
  [0x5b1a22, 2], // bordó
  [0xa8352a, 1.5],
  [0x1f3a63, 5],
  [0x3f6a93, 2],
  [0x6f8fa8, 1],
  [0xcabd9f, 2.5],
  [0x6b5a45, 1],
  [0x2f4f3a, 1.5],
  [0x6f8a6a, 0.5],
  [0xc9a227, 0.6],
  [0xb5552a, 0.4], // naranja ladrillo
];
const colorTotal = COLORS.reduce((s, c) => s + c[1], 0);
export function pickColor(k) {
  // Dos números parejos de la misma semilla: el color, y cuánto se aclaró u oscureció (el sol, la mugre fina, otra partida de pintura).
  const h = Math.imul(Math.round(k) ^ 0x5bd1e995, 0x9e3779b1) >>> 0,
    q = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  let v = (h / 2 ** 32) * colorTotal,
    hex = COLORS[0][0];
  for (const [c, n] of COLORS) if ((v -= n) < 0) { hex = c; break; }
  const f = 0.9 + 0.16 * ((q >>> 8) / 2 ** 24),
    gris = 0.12 * ((q & 255) / 255),
    c = [hex >> 16, (hex >> 8) & 255, hex & 255],
    m = (c[0] + c[1] + c[2]) / 3;
  return c.reduce((s, x) => s * 256 + Math.max(0, Math.min(255, Math.round((x + (m - x) * gris) * f))), 0);
}
// Colores de los colectivos (cada línea tiene el suyo).
export const BUS_COLORS = [0xd62b2b, 0x1f5fb5, 0x2c9c4a, 0xf0b323, 0xe8742a, 0x7a3fa0, 0x2a9fb3, 0xc9c9c9];

// Pinta una geometría (las partes con tint = 1) de un color fijo, para los que no son instancias.
export function painted(g, hex) {
  const c = new T.Color(hex),
    col = g.attributes.color.array,
    tint = g.attributes.tint.array;
  for (let i = 0; i < tint.length; i++)
    if (tint[i] > 0.5) {
      col[3 * i] *= c.r;
      col[3 * i + 1] *= c.g;
      col[3 * i + 2] *= c.b;
    }
  return g;
}
const cache = new Map();
export function shared(kind, opts = {}) {
  const key = kind + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, vehicleGeometry(kind, opts));
  return cache.get(key);
}
export { mergeGeometries };
