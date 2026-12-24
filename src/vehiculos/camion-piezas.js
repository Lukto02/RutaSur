// Las piezas con que se arman los camiones (trucks.js) y sus cabinas (cabinas.js): materiales por vértice, el constructor de mallas,
// cajas y cilindros, barridos, ruedas, ejes, guardabarros, luces de atrás y chasis. Sin DOM.
import * as T from "three";

// ---------------------------------------------------------------------------------------------
// Materiales por vértice: color (sRGB → lineal), tint (1 = color de la instancia), aspereza, metal,
// lamp (óptica trasera: freno y noche) y head (faro: noche).
function mat(hex, tint = 0, rough = 0.6, metal = 0, lamp = 0, head = 0) {
  return { c: new T.Color(hex), tint, rough, metal, lamp, head };
}
const PAINT = mat(0xffffff, 1, 0.3, 0.35);
// Chapa del color de la instancia, más oscura (parantes, refuerzos): tint multiplica el color.
const PAINT_DARK = mat(0xb4b4b4, 1, 0.4, 0.3);
const PAINT_MID = mat(0xd8d8d8, 1, 0.35, 0.3);
const WHITE = mat(0xe8e9e6, 0, 0.32, 0.25);
const GLASS = mat(0x5d686f, 0, 0.05, 0.85);
const BLACK = mat(0x141516, 0, 0.75, 0);
const GRILLE = mat(0x0c0d0e, 0, 0.6, 0.2);
const RUBBER = mat(0x161616, 0, 0.9, 0);
const CHASSIS = mat(0x1c1d1e, 0, 0.55, 0.35);
const DARKGREY = mat(0x3a3d40, 0, 0.6, 0.3);
const STEEL = mat(0x8d9296, 0, 0.45, 0.8);
const ALU = mat(0xb9bec2, 0, 0.32, 0.85);
const POLISHED = mat(0xd6dadd, 0, 0.24, 0.7);
const CHROME = mat(0xdadfe2, 0, 0.1, 1);
const RIM = mat(0xc3c7ca, 0, 0.3, 0.85);
const RIM_STEEL = mat(0xcfd0cb, 0, 0.45, 0.35);
const HEAD = mat(0xf4f3ec, 0, 0.12, 0, 0, 1);
const TAIL = mat(0x8e0c12, 0, 0.2, 0.2, 1, 0);
// head negativo: -1, guiño (se prende del lado que dobla); -0,5, luz de gálibo ámbar (de noche); -0,25, reflectivo (models.js, TRUCK).
const AMBER = mat(0xc4640e, 0, 0.16, 0, 0, -1);
const GALIBO = mat(0xc96a12, 0, 0.18, 0, 0, -0.5);
const GALIBO_R = mat(0x8e0c12, 0, 0.18, 0, 0.5, 0);
// La taza del faro (algo de la luz de la lámpara) y el blanco de la marcha atrás.
const TAZA = mat(0xc9ced2, 0, 0.14, 0.95, 0, 0.16);
const BLANCA = mat(0xd9dddd, 0, 0.12, 0);
const SURCO = mat(0x070707, 0, 0.95, 0);
const FLANCO = mat(0x1a1a1a, 0, 0.8, 0);
const PLASTICO = mat(0x24272a, 0, 0.7, 0);
const GRIS = mat(0x565b5f, 0, 0.55, 0.1);
const GOMA = mat(0x0a0a0b, 0, 0.6, 0);
const TUERCA = mat(0xa9adb0, 0, 0.3, 0.9);
const ORANGE = mat(0xe0681a, 0, 0.4, 0.1);
const REFLECT_RED = mat(0xb0141a, 0, 0.3, 0.2, 0, -0.25);
const REFLECT_WHITE = mat(0xe4e4e0, 0, 0.3, 0.1, 0, -0.25);
const PLATE = mat(0xf1f1ec, 0, 0.5, 0);
const BLUE = mat(0x1d3f93, 0, 0.5, 0);
const LONA = mat(0x23272a, 0, 0.88, 0);
const WOOD = mat(0x8a6a44, 0, 0.85, 0);
const BAGS = mat(0xdedbd0, 0, 0.8, 0);
const STRAP = mat(0xd89a1a, 0, 0.7, 0);
const YELLOW = mat(0xe7b416, 0, 0.45, 0.1);
const RED = mat(0xb01c1c, 0, 0.45, 0.1);
const HOSE_R = mat(0xa31a16, 0, 0.6, 0);
const HOSE_Y = mat(0xd8a316, 0, 0.6, 0);

// ---------------------------------------------------------------------------------------------
// Constructor de una geometría con los atributos de models.js.
const V = new T.Vector3();
const QUIETO = [0, 0, 0, 1];
class Builder {
  constructor(lod) {
    this.lod = lod;
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.tint = [];
    this.rm = [];
    this.lamp = [];
    this.head = [];
    // La rueda de cada vértice, para girarla en el sombreador: centro (x, y, z) y 1 (no es rueda), 2 (gira) o 3 (gira y dobla).
    this.eje = [];
    this.rueda = QUIETO;
    // Si está, los ejes en que se arma lo que sigue (una óptica girada).
    this.lugar = null;
    // Cajas gruesas de lo sólido (para las pruebas: que el remolque no cruce el tractor).
    this.solids = [];
  }
  v(p, n, m) {
    if (this.lugar) {
      p = V.fromArray(p).applyMatrix4(this.lugar).toArray();
      n = V.fromArray(n).transformDirection(this.lugar).toArray();
    }
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(m.c.r, m.c.g, m.c.b);
    this.tint.push(m.tint);
    this.rm.push(m.rough, m.metal);
    this.lamp.push(m.lamp);
    this.head.push(m.head);
    this.eje.push(...this.rueda);
  }
  // Triángulo con normales por vértice: si el orden no coincide con las normales se da vuelta.
  tri(p0, p1, p2, n0, n1, n2, m) {
    const ux = p1[0] - p0[0],
      uy = p1[1] - p0[1],
      uz = p1[2] - p0[2],
      vx = p2[0] - p0[0],
      vy = p2[1] - p0[1],
      vz = p2[2] - p0[2];
    const fx = uy * vz - uz * vy,
      fy = uz * vx - ux * vz,
      fz = ux * vy - uy * vx;
    if (fx * fx + fy * fy + fz * fz < 1e-14) return;
    const s = fx * (n0[0] + n1[0] + n2[0]) + fy * (n0[1] + n1[1] + n2[1]) + fz * (n0[2] + n1[2] + n2[2]);
    if (s >= 0) {
      this.v(p0, n0, m);
      this.v(p1, n1, m);
      this.v(p2, n2, m);
    } else {
      this.v(p0, n0, m);
      this.v(p2, n2, m);
      this.v(p1, n1, m);
    }
  }
  quad(p0, p1, p2, p3, n0, n1, n2, n3, m) {
    this.tri(p0, p1, p2, n0, n1, n2, m);
    this.tri(p0, p2, p3, n0, n2, n3, m);
  }
  // Polígono plano convexo (abanico) con una sola normal.
  poly(pts, n, m) {
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], n, n, n, m);
  }
  // Geometría de three (cajas, cilindros) con una matriz.
  add(g, m, matrix) {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    if (matrix) geo.applyMatrix4(matrix);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const p = geo.attributes.position.array,
      n = geo.attributes.normal.array;
    const flip = matrix && matrix.determinant() < 0;
    for (let i = 0; i < p.length; i += 9)
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const o = i + 3 * k;
        this.v([p[o], p[o + 1], p[o + 2]], [n[o], n[o + 1], n[o + 2]], m);
      }
    geo.dispose();
  }
  solid(name, x0, x1, y0, y1, z0, z1) {
    this.solids.push({ name, lo: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], hi: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)] });
  }
  get count() {
    return this.pos.length / 9;
  }
}

const place = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));

// Caja centrada en (x, y, z).
function box(b, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new T.BoxGeometry(sx, sy, sz);
  b.add(g, m, place(x, y, z, rx, ry, rz));
  g.dispose();
}
// Caja dada por sus límites.
function boxAt(b, m, x0, x1, y0, y1, z0, z1) {
  box(b, m, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}
// Cilindro a lo largo de x, y o z.
function cyl(b, m, r, len, segs, x, y, z, axis = "x", { r2 = r, open = false } = {}) {
  const g = new T.CylinderGeometry(r2, r, len, segs, 1, open);
  const rot = axis === "x" ? [0, 0, -Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  b.add(g, m, place(x, y, z, ...rot));
  g.dispose();
}
// Lámina vertical de frente (normal ±z) o de costado (normal ±x), apenas despegada de la superficie.
function decalZ(b, m, x0, x1, y0, y1, z, dir) {
  b.poly(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    [0, 0, dir],
    m,
  );
}
function decalX(b, m, x, z0, z1, y0, y1, dir) {
  b.poly(
    [
      [x, y0, z0],
      [x, y0, z1],
      [x, y1, z1],
      [x, y1, z0],
    ],
    [dir, 0, 0],
    m,
  );
}

// Esquinas redondeadas de un polígono [[u, y, radio]...] (cerrado): arcos de `segs` tramos.
export function fillet(corners, segs) {
  const out = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [pz, py, r] = corners[i];
    const a = corners[(i - 1 + n) % n],
      c = corners[(i + 1) % n];
    let uz = a[0] - pz,
      uy = a[1] - py;
    const lu = Math.hypot(uz, uy);
    let vz = c[0] - pz,
      vy = c[1] - py;
    const lv = Math.hypot(vz, vy);
    uz /= lu;
    uy /= lu;
    vz /= lv;
    vy /= lv;
    const ang = Math.acos(Math.min(1, Math.max(-1, uz * vz + uy * vy)));
    if (!r || segs < 1 || ang > 3.1) {
      out.push([pz, py]);
      continue;
    }
    const t = Math.min(r / Math.tan(ang / 2), lu * 0.49, lv * 0.49);
    const rr = t * Math.tan(ang / 2);
    let bz = uz + vz,
      by = uy + vy;
    const lb = Math.hypot(bz, by);
    bz /= lb;
    by /= lb;
    const d = rr / Math.sin(ang / 2);
    const cz = pz + bz * d,
      cy = py + by * d;
    const a0 = Math.atan2(py + uy * t - cy, pz + uz * t - cz);
    let da = Math.atan2(py + vy * t - cy, pz + vz * t - cz) - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= segs; k++) out.push([cz + rr * Math.cos(a0 + (da * k) / segs), cy + rr * Math.sin(a0 + (da * k) / segs)]);
  }
  // Sin puntos repetidos.
  return out.filter((p, i) => {
    const q = out[(i + 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5;
  });
}

// Barrido de un perfil cerrado [[u, y]...] a lo ancho (eje w), con las aristas de los costados
// redondeadas con radio rc (suma de Minkowski con un cuarto de círculo) y tapas planas.
// axis "x": u es z y w es x (cabinas, vistas de costado); axis "z": u es x y w es z (cajas largas,
// vistas de frente). w va de w0 a w1. matFor({x, y, z, n, cap}) → material o null (no se dibuja).
// xs: cortes extra a lo ancho (bordes de vidrios).
function sweep(b, prof, w0, w1, rc, nr, matFor, { axis = "x", xs = [], capMat = null } = {}) {
  const n = prof.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const p = prof[i],
      q = prof[(i + 1) % n];
    area += p[0] * q[1] - q[0] * p[1];
  }
  if (area < 0) prof = [...prof].reverse();
  // Normal hacia afuera de cada lado (polígono antihorario: (dy, -du)).
  const en = prof.map((p, i) => {
    const q = prof[(i + 1) % n];
    const du = q[0] - p[0],
      dy = q[1] - p[1],
      l = Math.hypot(du, dy) || 1;
    return [dy / l, -du / l];
  });
  // Normal promedio de cada vértice (para correrlo hacia adentro) y si la esquina es viva (> 35°).
  const vn = prof.map((_, i) => {
    const a = en[(i - 1 + n) % n],
      c = en[i];
    const s = [a[0] + c[0], a[1] + c[1]],
      l = Math.hypot(...s) || 1;
    const dot = a[0] * c[0] + a[1] * c[1];
    return { n: [s[0] / l, s[1] / l], sharp: dot < Math.cos((35 * Math.PI) / 180), k: 1 / Math.max(0.35, Math.sqrt((1 + dot) / 2)) };
  });
  const half0 = w0 + rc,
    half1 = w1 - rc;
  const rings = [];
  const steps = rc > 0 ? Math.max(1, nr) : 0;
  for (let k = steps; k >= 0; k--) {
    const f = steps ? (k / steps) * (Math.PI / 2) : 0;
    rings.push({ w: half0 - rc * Math.sin(f), inset: rc * (1 - Math.cos(f)), s: -Math.sin(f), c: Math.cos(f) });
  }
  for (const x of xs.filter((x) => x > half0 + 1e-4 && x < half1 - 1e-4).sort((a, c) => a - c)) rings.push({ w: x, inset: 0, s: 0, c: 1 });
  for (let k = 0; k <= steps; k++) {
    const f = steps ? (k / steps) * (Math.PI / 2) : 0;
    rings.push({ w: half1 + rc * Math.sin(f), inset: rc * (1 - Math.cos(f)), s: Math.sin(f), c: Math.cos(f) });
  }
  const P =
    axis === "x"
      ? (w, u, y) => [w, y, u]
      : (w, u, y) => [u, y, w];
  const N =
    axis === "x"
      ? (nw, nu, ny) => [nw, ny, nu]
      : (nw, nu, ny) => [nu, ny, nw];
  const at = (r, i) => {
    const v = vn[i];
    const d = r.inset * v.k;
    return P(r.w, prof[i][0] - v.n[0] * d, prof[i][1] - v.n[1] * d);
  };
  // Normal de sombreado del vértice i en el lado e (en una esquina viva, la del lado).
  const sn = (r, i, e) => {
    const v = vn[i];
    const nn = v.sharp ? en[e] : v.n;
    return N(r.s, r.c * nn[0], r.c * nn[1]);
  };
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r],
      B = rings[r + 1];
    if (Math.abs(A.w - B.w) < 1e-6 && Math.abs(A.inset - B.inset) < 1e-6) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const p0 = at(A, i),
        p1 = at(B, i),
        p2 = at(B, j),
        p3 = at(A, j);
      const wm = (A.w + B.w) / 2,
        um = (prof[i][0] + prof[j][0]) / 2,
        ym = (prof[i][1] + prof[j][1]) / 2;
      const c = P(wm, um, ym);
      const m = matFor({ x: c[0], y: c[1], z: c[2], n: N((A.s + B.s) / 2, en[i][0], en[i][1]), cap: false, edge: i });
      if (!m) continue;
      b.quad(p0, p1, p2, p3, sn(A, i, i), sn(B, i, i), sn(B, j, i), sn(A, j, i), m);
    }
  }
  // Tapas: el perfil corrido rc hacia adentro, en w0 y w1.
  const inner = prof.map((_, i) => {
    const v = vn[i];
    return [prof[i][0] - v.n[0] * rc * v.k, prof[i][1] - v.n[1] * rc * v.k];
  });
  const idx = T.ShapeUtils.triangulateShape(
    inner.map(([u, y]) => new T.Vector2(u, y)),
    [],
  );
  for (const [w, s] of [
    [w0, -1],
    [w1, 1],
  ]) {
    const nrm = N(s, 0, 0);
    for (const [a, c, d] of idx) {
      const pa = P(w, ...inner[a]),
        pc = P(w, ...inner[c]),
        pd = P(w, ...inner[d]);
      const m = capMat || matFor({ x: (pa[0] + pc[0] + pd[0]) / 3, y: (pa[1] + pc[1] + pd[1]) / 3, z: (pa[2] + pc[2] + pd[2]) / 3, n: nrm, cap: true });
      if (m) b.tri(pa, pc, pd, nrm, nrm, nrm, m);
    }
  }
}

// Caja redondeada (todas las aristas con radio r) dada por sus límites.
function rbox(b, m, x0, x1, y0, y1, z0, z1, r, segs = b.lod ? 1 : 2) {
  const prof = fillet(
    [
      [z0, y0, r],
      [z1, y0, r],
      [z1, y1, r],
      [z0, y1, r],
    ],
    segs,
  );
  sweep(b, prof, x0, x1, r, segs, typeof m === "function" ? m : () => m);
}

// Sólido de revolución alrededor de un eje paralelo a x que pasa por (cy, cz): perfil
// [[radio, x, nr, nx]...] (con su normal) abierto; side = -1 lo espeja en x. a0..a1: ángulo (0 arriba,
// +π/2 hacia +z). mats: material de cada tramo del perfil (o uno solo).
function revolve(b, prof, segs, cx, cy, cz, mats, { side = 1, a0 = 0, a1 = 2 * Math.PI } = {}) {
  const ring = (k) => a0 + ((a1 - a0) * k) / segs;
  for (let e = 0; e < prof.length - 1; e++) {
    const [r0, x0, nr0, nx0] = prof[e],
      [r1, x1, nr1, nx1] = prof[e + 1];
    if (Math.abs(r0 - r1) < 1e-6 && Math.abs(x0 - x1) < 1e-6) continue;
    const m = Array.isArray(mats) ? mats[e] : mats;
    if (!m) continue;
    for (let k = 0; k < segs; k++) {
      const t0 = ring(k),
        t1 = ring(k + 1);
      const c0 = Math.cos(t0),
        s0 = Math.sin(t0),
        c1 = Math.cos(t1),
        s1 = Math.sin(t1);
      const p = (r, x, c, s) => [cx + side * x, cy + r * c, cz + r * s];
      const q = (nr, nx, c, s) => {
        const l = Math.hypot(nr, nx) || 1;
        return [(side * nx) / l, (nr * c) / l, (nr * s) / l];
      };
      b.quad(p(r0, x0, c0, s0), p(r0, x0, c1, s1), p(r1, x1, c1, s1), p(r1, x1, c0, s0), q(nr0, nx0, c0, s0), q(nr0, nx0, c1, s1), q(nr1, nx1, c1, s1), q(nr1, nx1, c0, s0), m);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Ruedas. Cubierta de radio R y ancho w con la llanta mirando a +x (side = 1) o -x.
// inner: la de adentro de las duales (sin llanta: no se ve). honda: la de afuera de las duales, con el disco metido para adentro; si no, la de
// adelante, con el disco casi al ras y la maza salida. dobla: la del eje de dirección.
function tire(b, R, w, x, y, z, side, { rim = RIM, inner = false, honda = false, dobla = false } = {}) {
  const lod = b.lod,
    segs = lod ? 12 : 32,
    rr = R * 0.56,
    e = R / 0.52,
    s = 0.045,
    h = w / 2;
  const antes = b.rueda;
  b.rueda = [x, y, z, dobla ? 3 : 2];
  const prof = [],
    mats = [];
  const push = (p, m) => {
    if (prof.length) mats.push(m);
    prof.push(p);
  };
  // Flanco de adentro, hombro, banda con sus surcos y flanco de afuera, con la panza del talón.
  if (!lod) push([rr, -h + 0.02, 0, -1]), push([0.8 * R, -h - 0.01, 0.1, -1], FLANCO);
  push([R - s, -h, 0.4, -1], FLANCO);
  push([R, -h + s, 1, -0.35], RUBBER);
  if (!lod) {
    const b0 = h - s;
    for (const [u, m] of [[-0.46, RUBBER], [-0.38, SURCO], [-0.04, RUBBER], [0.04, SURCO], [0.38, RUBBER], [0.46, SURCO]]) push([R - (m === SURCO ? 0.001 : 0), u * 2 * b0, 1, 0], m);
  }
  push([R, h - s, 1, 0.35], RUBBER);
  push([R - s, h, 0.4, 1], RUBBER);
  if (!lod) push([0.8 * R, h + 0.012, 0.05, 1], FLANCO);
  push([rr + 0.012, h - 0.004, 0, 1], FLANCO);
  // La llanta: el labio, el disco y la maza. disco: [radio, x] desde el labio hasta el medio.
  const disco = honda
    ? [[rr - 0.028, h - 0.02], [rr - 0.036, h - 0.115], [0.195 * e, h - 0.135], [0.125 * e, h - 0.128]]
    : [[rr - 0.024, h - 0.02], [rr - 0.04, h - 0.05], [0.2 * e, h - 0.004], [0.125 * e, h]];
  if (!inner && lod) {
    // De lejos: el labio, el disco y la maza.
    push([rr, h, 0.2, 1], rim);
    push([disco[0][0], disco[0][1], 0.1, 1], null);
    push([disco[2][0], disco[2][1], 0.1, 1], rim);
    push([0.1 * e, honda ? h : h + 0.05, 0.7, 0.7], rim);
    push([0, honda ? h : h + 0.055, 0, 1], GRIS);
  } else if (!inner) {
    push([rr + 0.012, h - 0.004, 0, 1], null);
    push([rr - 0.004, h + 0.004, 0.2, 1], rim);
    push([disco[0][0], disco[0][1], -0.8, 0.6], rim);
    push([disco[1][0], disco[1][1], -0.7, 0.7], honda ? DARKGREY : rim);
    push([disco[1][0], disco[1][1], 0.1, 1], null);
    push([disco[2][0], disco[2][1], 0.1, 1], rim);
    push([disco[3][0], disco[3][1], 0, 1], rim);
    const mx = honda ? h + 0.012 : h + 0.062;
    push([0.112 * e, disco[3][1], 1, 0.1], null);
    push([0.104 * e, mx - 0.014, 1, 0.3], honda ? GRIS : rim);
    push([0.082 * e, mx, 0.4, 1], honda ? GRIS : rim);
    push([0, mx + 0.006, 0, 1], GRIS);
  }
  revolve(b, prof, segs, x, y, z, mats, { side });
  if (!inner) {
    const en = (r) => {
        const [a, c] = [disco[1], disco[2]];
        return a[1] + ((c[1] - a[1]) * (r - a[0])) / (c[0] - a[0]);
      },
      P = (r, a, f = 0.004) => [x + side * (en(r) + f), y + r * Math.cos(a), z + r * Math.sin(a)],
      n = lod ? 0 : 10;
    // Los agujeros de mano y las diez tuercas.
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * (k + 0.5)) / n,
        r0 = 0.212 * e,
        r1 = disco[1][0] - 0.012,
        q = [];
      for (let i = 0; i < 8; i++) {
        const t = (2 * Math.PI * i) / 8;
        q.push(P((r0 + r1) / 2 + ((r1 - r0) / 2) * Math.cos(t), a + (0.105 / e) * Math.sin(t)));
      }
      b.poly(q, [side, 0, 0], GOMA);
      const at = (2 * Math.PI * k) / n;
      cyl(b, TUERCA, 0.0155, 0.034, 6, x + side * (disco[3][1] + 0.014), y + 0.158 * e * Math.cos(at), z + 0.158 * e * Math.sin(at), "x");
    }
  }
  b.rueda = antes;
}

// Eje con ruedas simples (dual = false) o duales a cada lado. track: entre centros de las ruedas (o
// del par de duales).
function axle(b, z, R, track, dual, opts = {}) {
  const w = dual ? 0.27 : 0.3;
  for (const s of [-1, 1]) {
    if (dual) {
      tire(b, R, w, s * (track / 2 + w / 2 + 0.015), R, z, s, { ...opts, honda: true });
      tire(b, R, w, s * (track / 2 - w / 2 - 0.015), R, z, s, { ...opts, inner: true });
    } else tire(b, R, w, s * (track / 2), R, z, s, opts);
    // La campana del freno, detrás de la rueda.
    if (!b.lod) cyl(b, CHASSIS, 0.2, 0.16, 16, s * (track / 2 - (dual ? w + 0.06 : w / 2 + 0.06)), R, z, "x");
  }
  // Eje (puente) y diferencial.
  cyl(b, CHASSIS, 0.07, track - 0.2, b.lod ? 6 : 10, 0, R, z, "x");
  if (dual && opts.tira && !b.lod) {
    const g = new T.SphereGeometry(0.24, 12, 8);
    b.add(g, CHASSIS, place(0, R, z));
    g.dispose();
  }
  b.solid("rueda", -track / 2 - (dual ? 0.6 : 0.3), track / 2 + (dual ? 0.6 : 0.3), 0, 2 * R, z - R, z + R);
}

// Guardabarros de una rueda (arco sobre la cubierta, con el labio del lado de afuera): de a0 a a1 (0 arriba, +π/2 adelante).
function fender(b, R, w, x, y, z, a0 = -1.25, a1 = 1.25, m = PLASTICO, aire = 0.07) {
  const r = R + aire,
    s = Math.sign(x) || 1,
    h = w / 2;
  revolve(b, [[r, -h, 1, 0], [r, h - 0.02, 1, 0.1], [r - 0.012, h, 0.5, 1], [r - 0.05, h, 0, 1]], b.lod ? 6 : 14, x, y, z, m, { a0, a1, side: s });
}

// Faldón (barrero) detrás de una rueda.
function mudflap(b, x, z, w = 0.6, h = 0.55, y0 = 0.18) {
  box(b, RUBBER, w, h, 0.02, x, y0 + h / 2, z);
}

// Patente Mercosur (blanca con franja azul) mirando a dir (±1 en z).
function plate(b, x, y, z, dir) {
  decalZ(b, PLATE, x - 0.2, x + 0.2, y - 0.065, y + 0.065, z, dir);
  decalZ(b, BLUE, x - 0.2, x + 0.2, y + 0.04, y + 0.065, z + dir * 0.002, dir);
}

// Una lente: plástico con los bordes caídos, que toma el brillo de costado. Mira a dir (±1 en z).
function lente(b, m, x0, x1, y0, y1, z, dir, alto = 0.014) {
  if (x0 > x1) [x0, x1] = [x1, x0];
  if (b.lod) return decalZ(b, m, x0, x1, y0, y1, z + dir * alto, dir);
  const c = Math.min(0.014, (x1 - x0) / 4, (y1 - y0) / 4),
    A = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
    B = [[x0 + c, y0 + c], [x1 - c, y0 + c], [x1 - c, y1 - c], [x0 + c, y1 - c]],
    n = [[0, -1], [1, 0], [0, 1], [-1, 0]],
    f = [0, 0, dir];
  b.poly(B.map(([x, y]) => [x, y, z + dir * alto]), f, m);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      k = [n[i][0] * 0.75, n[i][1] * 0.75, 0.66 * dir];
    b.quad([...A[i], z], [...A[j], z], [...B[j], z + dir * alto], [...B[i], z + dir * alto], k, k, k, k, m);
  }
}
// Un disco de costado a z, con su aro si se pide.
function disco(b, m, x, y, z, r, dir, segs = b.lod ? 10 : 24) {
  const q = [];
  for (let i = 0; i < segs; i++) q.push([x + r * Math.cos((2 * Math.PI * i) / segs), y + r * Math.sin((2 * Math.PI * i) / segs), z]);
  b.poly(q, [0, 0, dir], m);
}
// La oblea de velocidad máxima que llevan atrás los camiones: aro rojo y el número.
function oblea(b, x, y, z, texto = "80", r = 0.11) {
  disco(b, REFLECT_RED, x, y, z, r, -1);
  disco(b, REFLECT_WHITE, x, y, z - 0.002, r * 0.8, -1);
  // Los números, en siete segmentos: a b c d e f g.
  const SEG = { 8: "abcdefg", 0: "abcdef", 9: "abcdfg" },
    an = 0.036,
    al = 0.09,
    g = 0.013;
  [...texto].forEach((t, i) => {
    // Visto de atrás, la izquierda es +x.
    const cx = x + (texto.length - 1 - 2 * i) * (an / 2 + 0.011),
      seg = { a: [0, al / 2, an, g], d: [0, -al / 2, an, g], g: [0, 0, an, g], f: [1, 1], b: [-1, 1], e: [1, -1], c: [-1, -1] };
    for (const k of SEG[t]) {
      const q = seg[k],
        [px, py, w, h] = q.length === 4 ? q : [(q[0] * an) / 2, (q[1] * al) / 4, g, al / 2 + g];
      decalZ(b, BLACK, cx + px - w / 2, cx + px + w / 2, y + py - h / 2, y + py + h / 2, z - 0.004, -1);
    }
  });
}
// Bandas perimetrales: blanco y rojo alternados a lo largo del costado (x, de z0 a z1, a la altura y).
function bandas(b, x, z0, z1, y, s, alto = 0.05) {
  const paso = b.lod ? 1.2 : 0.6;
  let i = 0;
  for (let z = z0; z - 0.3 > z1; z -= paso, i++) decalX(b, i % 2 ? REFLECT_RED : REFLECT_WHITE, x, z, z - 0.3, y, y + alto, s);
}

// Paragolpes trasero (barra antiempotramiento) con la franja reflectiva roja y blanca, ópticas
// traseras (rojas con lamp, ámbar y blanca de retroceso) y patente.
function rearEnd(b, z, W, { y = 0.55, lampsY = 0.95, bar = true, vel = "80" } = {}) {
  const hw = W / 2 - 0.06;
  if (bar) {
    // Barra y soportes.
    rbox(b, CHASSIS, -hw, hw, y - 0.08, y + 0.08, z + 0.02, z + 0.14, 0.02, 1);
    for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.55 - 0.04, s * 0.55 + 0.04, y, lampsY + 0.1, z + 0.08, z + 0.3);
    // Franja a 45°, cortada derecha en las puntas.
    const n = b.lod ? 10 : 16,
      p = (2 * hw) / n,
      y0 = y - 0.062,
      y1 = y + 0.062,
      c = b.lod ? 0 : 0.124;
    for (let i = -1; i <= n; i++) {
      const x0 = -hw + p * i,
        q = [[x0, y0], [x0 + p, y0], [x0 + p + c, y1], [x0 + c, y1]].map(([x, yy]) => [Math.min(hw, Math.max(-hw, x)), yy, z + 0.017]);
      b.poly(q, [0, 0, -1], i % 2 ? REFLECT_WHITE : REFLECT_RED);
    }
  }
  // Ópticas: carcasa negra con la roja (posición y freno), el guiño y la marcha atrás, cada una con su lente.
  for (const s of [-1, 1]) {
    const xo = s * (W / 2 - 0.3),
      H = 0.075;
    rbox(b, GOMA, xo - 0.25, xo + 0.25, lampsY - 0.1, lampsY + 0.1, z + 0.02, z + 0.1, 0.018, 1);
    const a = (u) => xo + s * u;
    lente(b, AMBER, a(0.135), a(0.23), lampsY - H, lampsY + H, z + 0.02, -1);
    lente(b, TAIL, a(-0.02), a(0.125), lampsY - H, lampsY + H, z + 0.02, -1);
    lente(b, TAIL, a(-0.13), a(-0.03), lampsY - H, lampsY + H, z + 0.02, -1);
    lente(b, BLANCA, a(-0.23), a(-0.14), lampsY - H, lampsY + H, z + 0.02, -1);
    boxAt(b, CHASSIS, xo - 0.04, xo + 0.04, lampsY - 0.02, lampsY + 0.2, z + 0.06, z + 0.12);
    // Ojo de gato (reflectivo rojo) abajo.
    if (bar) lente(b, REFLECT_RED, xo - 0.08, xo + 0.08, y + 0.1, y + 0.14, z + 0.07, -1, 0.006);
  }
  boxAt(b, CHASSIS, -0.24, 0.24, lampsY - 0.1, lampsY + 0.1, z + 0.03, z + 0.08);
  plate(b, 0, lampsY, z + 0.026, -1);
  if (!b.lod) for (const s of [-1, 1]) lente(b, BLANCA, s * 0.1 - 0.03, s * 0.1 + 0.03, lampsY + 0.075, lampsY + 0.095, z + 0.03, -1, 0.02);
}

// Largueros del chasis entre z0 y z1 (z1 < z0), a la altura y (arriba).
function rails(b, z0, z1, y, h = 0.28) {
  for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.38, s * 0.48, y - h, y, z1, z0);
  // Travesaños.
  const n = Math.max(2, Math.round((z0 - z1) / 1.6));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    boxAt(b, CHASSIS, -0.38, 0.38, y - 0.2, y - 0.04, z - 0.04, z + 0.04);
  }
}

// Tanque de combustible (aluminio, cilindro chato) o caja de baterías al costado del chasis.
function tank(b, s, z0, z1, y, r = 0.3) {
  const x = s * (0.48 + r + 0.02);
  const g = new T.CylinderGeometry(r, r, z0 - z1, b.lod ? 10 : 20);
  b.add(g, ALU, new T.Matrix4().compose(new T.Vector3(x, y, (z0 + z1) / 2), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), new T.Vector3(1, 1, 1.15)));
  g.dispose();
  // Zunchos.
  for (const z of [z0 - 0.15, z1 + 0.15]) cyl(b, CHASSIS, r + 0.012, 0.05, b.lod ? 8 : 16, x, y, z, "z");
  // Soporte al larguero.
  boxAt(b, CHASSIS, s * 0.48, s * (0.5 + r), y - 0.04, y + 0.04, z1 + 0.2, z0 - 0.2);
}

export { mat, PAINT, PAINT_DARK, PAINT_MID, WHITE, GLASS, BLACK, GRILLE, RUBBER, CHASSIS, DARKGREY, STEEL, ALU, POLISHED, CHROME, RIM, RIM_STEEL, HEAD, TAIL, AMBER, GALIBO, GALIBO_R, TAZA, BLANCA, SURCO, FLANCO, PLASTICO, GRIS, GOMA, TUERCA, ORANGE, REFLECT_RED, REFLECT_WHITE, PLATE, BLUE, LONA, WOOD, BAGS, STRAP, YELLOW, RED, HOSE_R, HOSE_Y, Builder, place, box, boxAt, cyl, decalZ, decalX, sweep, rbox, revolve, tire, axle, fender, mudflap, plate, lente, disco, oblea, bandas, rearEnd, rails, tank };
