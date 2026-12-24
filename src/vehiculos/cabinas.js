// Las cabinas de los camiones (trucks.js): cinco formas de las que se ven en la Argentina, sin marcas.
//   sueca    ruta, techo bajo o alto: frente redondeado, parrilla en dos bloques con listones de la chapa, visera ahumada;
//   recta    ruta: frente casi vertical, parrilla ancha oscura con filetes cromados y paragolpes gris;
//   italiana ruta: máscara negra del parabrisas para abajo y los faros altos en las esquinas;
//   angulosa y media: las de los rígidos, con el parabrisas más acostado;
//   trompudo el viejo de los sesenta y setenta: capó redondeado, guardabarros sueltos y faros redondos.
//
// La chapa es una sola piel (`piel`): cortes horizontales con las esquinas y el frente curvos, partidos en una grilla. Las líneas de la grilla
// caen en los bordes de los vidrios, las gomas, las puertas y los huecos, así cada cosa es un material o un agujero y la curva sigue entera.
// Trompa en z = 0, hacia +z.
import * as T from "three";
import {
  ALU, AMBER, CHASSIS, CHROME, DARKGREY, GALIBO, GLASS, GOMA, GRILLE, GRIS, HEAD, PAINT, PAINT_DARK, PLASTICO, RIM, STEEL, TAZA, WHITE,
  axle, box, boxAt, fender, fillet, lente, mat, place, plate, rbox, revolve,
} from "./camion-piezas.js";

const AHUMADO = mat(0x14181b, 0, 0.12, 0.1),
  MASCARA = mat(0x101214, 0, 0.3, 0.1);

// z del frente a cada altura: una línea quebrada de abajo para arriba, ya redondeada.
function perfil(puntos, segs) {
  const p = fillet([...puntos, [-9, puntos.at(-1)[1], 0], [-9, puntos[0][1], 0]], segs).filter((q) => q[0] > -5);
  p.sort((a, b) => a[1] - b[1]);
  const f = (y) => {
    if (y <= p[0][1]) return p[0][0];
    for (let i = 1; i < p.length; i++) if (y <= p[i][1]) return p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * (y - p[i - 1][1])) / Math.max(1e-6, p[i][1] - p[i - 1][1]);
    return p.at(-1)[0];
  };
  return { f, ys: p.map((q) => q[1]) };
}
const unicos = (l, tol = 0.004) => l.sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > tol);

/**
 * La piel. o: { y0, y1, W, D, r (radio de las esquinas), comba (cuánto se adelanta el medio del frente), frente (perfil), canto (redondeo de arriba),
 * filas: alturas donde tiene que haber una línea, xs: lo mismo en el frente, arcos: en la esquina (0 adelante, 1 costado), zs: en el costado, abajo
 * del todo si > 0, desde donde termina la esquina; si < 0, z), techo (false: abierta arriba), atras, abre: cuánto se ensancha por metro para atrás }.
 * m({ t: "f" | "a" | "l", v, y, z, x }) → material o null (hueco). Devuelve P(t, v, y): el punto de la piel, con x positivo.
 */
export function piel(b, o, m) {
  const { y0, y1, W, D, r, comba = 0.08, frente, canto = 0.1, techo = true, atras = null, abre = 0 } = o,
    hw = W / 2;
  const met = (y) => {
    const u = canto ? Math.max(0, y - (y1 - canto)) / canto : 0;
    return canto * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
  };
  const P = (t, v, y) => {
    const q = Math.min(met(y), canto * 0.97),
      w = hw - q,
      f = frente.f(y) - q * 0.6,
      c = w - r;
    if (t === "f") {
      const x = (v * c) / (hw - r);
      return [x, y, f - comba * (x / c) ** 2];
    }
    if (t === "a") return [c + r * Math.sin((v * Math.PI) / 2), y, f - comba - r + r * Math.cos((v * Math.PI) / 2)];
    const zs = f - comba - r,
      z = v >= 0 ? zs - v : Math.min(zs - 1e-4, v);
    return [w + abre * (zs - z), y, Math.max(z, -D + q)];
  };
  // Las filas que hacen falta: las pedidas, las del perfil del frente y las del canto.
  const filas = unicos([y0, y1, ...o.filas, ...frente.ys, ...(canto ? (b.lod ? [0, 0.7] : [0, 0.4, 0.7, 0.9]).map((k) => y1 - canto + canto * k) : [])].filter((y) => y >= y0 && y <= y1));
  const cols = [...unicos([0, ...o.xs, hw - r]).filter((x) => x <= hw - r + 1e-6).map((v) => ["f", v]), ...unicos([...(o.arcos || []), ...(b.lod ? [0.5, 1] : [0.2, 0.4, 0.6, 0.8, 1])], 0.02).filter((v) => v > 0).map((v) => ["a", v])];
  const pos = (o.zs || []).filter((v) => v > 0).sort((a, c) => a - c),
    neg = (o.zs || []).filter((v) => v < 0).sort((a, c) => c - a);
  for (const v of [...pos, ...neg, -D]) cols.push(["l", v]);
  const nf = filas.length,
    nc = cols.length;
  const G = filas.map((y) => cols.map(([t, v]) => P(t, v, y)));
  const A = new T.Vector3(),
    B = new T.Vector3();
  const N = G.map((fila, i) =>
    fila.map((p, j) => {
      if (techo && i === nf - 1) return [0, 1, 0];
      const a = j ? fila[j - 1] : [-fila[1][0], fila[1][1], fila[1][2]],
        c = fila[Math.min(nc - 1, j + 1)],
        d = G[Math.max(0, i - 1)][j],
        e = G[Math.min(nf - 1, i + 1)][j];
      A.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      B.set(e[0] - d[0], e[1] - d[1], e[2] - d[2]);
      A.cross(B);
      return A.lengthSq() < 1e-14 ? [1, 0, 0] : A.normalize().toArray();
    }),
  );
  const espejo = (p) => [-p[0], p[1], p[2]];
  for (let i = 0; i < nf - 1; i++)
    for (let j = 0; j < nc - 1; j++) {
      const p = [G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]],
        n = [N[i][j], N[i][j + 1], N[i + 1][j + 1], N[i + 1][j]],
        t = cols[j + 1][0],
        q = p.reduce((s, k) => [s[0] + k[0] / 4, s[1] + k[1] / 4, s[2] + k[2] / 4], [0, 0, 0]);
      // En el medio de la celda; en la esquina, v va de 0 a 1.
      const v = t === "f" ? (cols[j][1] + cols[j + 1][1]) / 2 : t === "a" ? ((cols[j][0] === "a" ? cols[j][1] : 0) + cols[j + 1][1]) / 2 : G[i][0][2] - q[2];
      for (const s of [1, -1]) {
        const k = m({ t, v, y: (filas[i] + filas[i + 1]) / 2, z: q[2], x: q[0], s });
        if (!k) continue;
        if (s > 0) b.quad(...p, ...n, k);
        else b.quad(...p.map(espejo), ...n.map(espejo), k);
      }
    }
  if (techo) for (let j = 0; j < nc - 1; j++) {
    const a = G[nf - 1][j],
      c = G[nf - 1][j + 1],
      u = [0, 1, 0];
    b.quad(a, c, espejo(c), espejo(a), u, u, u, u, m({ t: "t", y: y1, z: (a[2] + c[2]) / 2, x: 0, v: 0 }) || PAINT);
  }
  if (atras) for (let i = 0; i < nf - 1; i++) {
    const a = G[i][nc - 1],
      c = G[i + 1][nc - 1],
      u = [0, 0, -1];
    b.quad(a, c, espejo(c), espejo(a), u, u, u, u, atras);
  }
  return P;
}

// Un tubo de p a q.
function tubo(b, m, p, q, r, segs = b.lod ? 4 : 8) {
  const A = new T.Vector3(...p),
    d = new T.Vector3(...q).sub(A),
    l = d.length(),
    g = new T.CylinderGeometry(r, r, l, segs, 1);
  b.add(g, m, new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)));
  g.dispose();
}
// Un tubo doblado por varios puntos.
const cano = (b, m, pts, r) => pts.slice(1).forEach((p, i) => tubo(b, m, pts[i], p, r));

// Un listón que sigue la curva del frente: la sección es un trapecio con el filo caído. xs: medio ancho; en(x): z de la chapa.
function liston(b, m, medio, en, y, alto, sale, hondo = 0.05, centro = 0) {
  const n = b.lod ? 2 : 8,
    h = alto / 2,
    S = [[-h, -hondo], [-h, 0], [-h * 0.55, sale], [h * 0.55, sale], [h, 0], [h, -hondo]],
    nn = [[-1, 0], [-0.8, 0.6], [0, 1], [0.8, 0.6], [1, 0]];
  for (let i = 0; i < n; i++) {
    const a = centro - medio + (2 * medio * i) / n,
      c = centro - medio + (2 * medio * (i + 1)) / n,
      za = en(Math.abs(a)),
      zc = en(Math.abs(c));
    for (let k = 0; k < 5; k++) {
      const u = nn[k];
      b.quad([a, y + S[k][0], za + S[k][1]], [c, y + S[k][0], zc + S[k][1]], [c, y + S[k + 1][0], zc + S[k + 1][1]], [a, y + S[k + 1][0], za + S[k + 1][1]], [0, u[0], u[1]], [0, u[0], u[1]], [0, u[0], u[1]], [0, u[0], u[1]], m);
    }
  }
}

/**
 * Una óptica con vidrio liso: carcasa hundida, una o dos tazas espejadas con su lámpara y el guiño del lado de afuera. Mira hacia (sen ry, 0, cos ry).
 * w, h: medio ancho y medio alto. tazas: radios y lugar [x, y, r]; guino: [x0, x1] (x hacia afuera). marco: el material del borde.
 */
export function faro(b, s, x, y, z, w, h, { ry = 0, tazas = [[-0.5 * w, 0, h * 0.86]], guino = null, marco = GOMA, hondo = 0.075, drl = false } = {}) {
  const M = new T.Matrix4().makeRotationY(ry * s).setPosition(s * x, y, z),
    antes = b.lugar;
  b.lugar = M;
  const X = (u) => s * u,
    cuadro = (u0, u1, v0, v1, d, m, n = [0, 0, 1]) => b.poly([[X(u0), v0, d], [X(u1), v0, d], [X(u1), v1, d], [X(u0), v1, d]], n, m);
  // El fondo y las paredes.
  cuadro(-w, w, -h, h, b.lod ? -0.012 : -hondo, b.lod ? GRIS : MASCARA);
  if (!b.lod) {
    const pared = (a, c, n) => b.poly([[X(a[0]), a[1], 0], [X(c[0]), c[1], 0], [X(c[0]), c[1], -hondo], [X(a[0]), a[1], -hondo]], [X(n[0]), n[1], 0], GRIS);
    pared([-w, -h], [w, -h], [0, 1]);
    pared([-w, h], [w, h], [0, -1]);
    pared([-w, -h], [-w, h], [1, 0]);
    pared([w, -h], [w, h], [-1, 0]);
    // El borde.
    const e = 0.012;
    for (const [a, c, d, f] of [[-w - e, w + e, h, h + e], [-w - e, w + e, -h - e, -h], [-w - e, -w, -h, h], [w, w + e, -h, h]]) boxAt(b, marco, X(a), X(c), d, f, -0.02, 0.008);
  }
  for (const [u, v, r] of tazas) {
    const segs = b.lod ? 10 : 22,
      an = b.lod ? [[1, 0]] : [[1, 0], [0.8, -0.42], [0.55, -0.72], [0.24, -0.9]];
    if (b.lod) {
      const c = [];
      for (let i = 0; i < segs; i++) c.push([X(u) + r * Math.cos((2 * Math.PI * i) / segs), v + r * Math.sin((2 * Math.PI * i) / segs), 0.0]);
      b.poly(c, [0, 0, 1], TAZA);
      b.poly(c.map(([p, q]) => [X(u) + (p - X(u)) * 0.45, v + (q - v) * 0.45, 0.004]), [0, 0, 1], HEAD);
      continue;
    }
    for (let k = 0; k < an.length - 1; k++)
      for (let i = 0; i < segs; i++) {
        const t0 = (2 * Math.PI * i) / segs,
          t1 = (2 * Math.PI * (i + 1)) / segs,
          p = ([ra, d], t) => [X(u) + ra * r * Math.cos(t), v + ra * r * Math.sin(t), d * hondo],
          n = ([ra], t) => new T.Vector3(-ra * Math.cos(t), -ra * Math.sin(t), 0.75).normalize().toArray();
        b.quad(p(an[k], t0), p(an[k], t1), p(an[k + 1], t1), p(an[k + 1], t0), n(an[k], t0), n(an[k], t1), n(an[k + 1], t1), n(an[k + 1], t0), TAZA);
      }
    // El aro y la lámpara.
    const aro = new T.TorusGeometry(r, 0.005, 5, segs);
    b.add(aro, CHROME, new T.Matrix4().makeTranslation(X(u), v, -0.002));
    aro.dispose();
    const g = new T.SphereGeometry(r * 0.3, 10, 6);
    b.add(g, HEAD, new T.Matrix4().makeTranslation(X(u), v, -hondo * 0.72));
    g.dispose();
  }
  if (drl) lente(b, HEAD, X(-w + 0.01), X(w - 0.01), -h + 0.006, -h + 0.02, -0.03, 1, 0.01);
  if (guino) lente(b, AMBER, X(guino[0]), X(guino[1]), -h + 0.008, h - 0.008, -0.022, 1, 0.02);
  b.lugar = antes;
}

// Espejos de un lado: el brazo que sale del parante, la carcasa redondeada con la luna para atrás, el gran angular abajo y el de cordón arriba.
function espejos(b, s, x, y0, y1, z, { alto = 0.42, m = PLASTICO } = {}) {
  const X = x + 0.2,
    yc = (y0 + y1) / 2;
  cano(b, GOMA, [[s * (x - 0.05), y1, z - 0.1], [s * (X - 0.02), y1 + 0.02, z + 0.04], [s * X, y1 - 0.06, z + 0.03], [s * X, y0 + 0.02, z + 0.03], [s * (X - 0.03), y0 - 0.04, z + 0.03], [s * (x - 0.05), y0 - 0.02, z - 0.06]], 0.013);
  const caja = (cx, cy, w, h, luna = STEEL) => {
    rbox(b, m, s * cx - w / 2, s * cx + w / 2, cy - h / 2, cy + h / 2, z - 0.05, z + 0.05, 0.035, b.lod ? 1 : 3);
    b.poly([[s * cx - w / 2 + 0.018, cy - h / 2 + 0.018, z - 0.052], [s * cx + w / 2 - 0.018, cy - h / 2 + 0.018, z - 0.052], [s * cx + w / 2 - 0.018, cy + h / 2 - 0.018, z - 0.052], [s * cx - w / 2 + 0.018, cy + h / 2 - 0.018, z - 0.052]], [0, 0, -1], luna);
  };
  caja(X, yc + 0.1, 0.21, alto, LUNA);
  caja(X, yc + 0.1 - alto / 2 - 0.125, 0.19, 0.19, LUNA);
}
const LUNA = mat(0x9aa7b0, 0, 0.06, 1);

// Un hueco en el costado (x de adentro a afuera): las cinco caras, para los escalones.
function nicho(b, m, s, x0, x1, y0, y1, z0, z1) {
  boxAt(b, m, s * x0, s * (x0 + 0.01), y0, y1, z0, z1);
  boxAt(b, m, s * x0, s * x1, y1 - 0.01, y1, z0, z1);
  boxAt(b, m, s * x0, s * x1, y0, y0 + 0.01, z0, z1);
  boxAt(b, m, s * x0, s * x1, y0, y1, z0, z0 + 0.01);
  boxAt(b, m, s * x0, s * x1, y0, y1, z1 - 0.01, z1);
}

// Lo propio de cada forma. grilla: medio ancho, alturas; faros: en el paragolpes o en la cabina.
export const CABINAS = {
  sueca: { r: 0.3, comba: 0.1, lean: 0.3, canto: 0.14, visera: AHUMADO },
  recta: { r: 0.2, comba: 0.05, lean: 0.16, canto: 0.1, visera: null },
  italiana: { r: 0.34, comba: 0.12, lean: 0.3, canto: 0.16, visera: AHUMADO },
  angulosa: { r: 0.24, comba: 0.07, lean: 0.36, canto: 0.12, visera: null },
  media: { r: 0.3, comba: 0.1, lean: 0.42, canto: 0.13, visera: null },
};

/**
 * o: { tipo, W, floor, roof, high, depth, wsBottom (sobre el piso), wsTop, frontAxle, R, track, bumperY, body }. Devuelve { back, f, H }.
 */
export function cab(b, o) {
  const C = CABINAS[o.tipo],
    { W, floor: f, depth: D, roof, tipo } = o,
    hw = W / 2,
    chapa = o.body || PAINT,
    ruta = !["angulosa", "media"].includes(tipo),
    lod = b.lod,
    y0v = f + o.wsBottom, // pie del parabrisas
    y1v = o.wsTop,
    lean = C.lean,
    segs = lod ? 1 : 3,
    canto = o.high ? 0.22 : C.canto;
  const frente = perfil(
    [[-0.015, f, 0], [0, f + 0.15, 0.1], [0, y0v - 0.05, 0.12], [-lean, y1v + 0.04, o.high ? 0.5 : 0.18], ...(o.high ? [[-lean - 0.42, roof, 0]] : [[-lean - 0.1, roof, 0]])],
    segs,
  );
  const goma = 0.022,
    arcoV = tipo === "recta" ? 0.3 : 0.45, // hasta dónde dobla el parabrisas en la esquina
    pV = 0.07,
    // Ventanilla: desde el parante hasta el borde de atrás de la puerta.
    v0 = 0.1,
    zP = -Math.min(D - 0.16, 1.42), // borde de atrás de la puerta
    zV = zP + 0.09,
    yb = y0v + 0.02,
    yt = y1v - 0.03,
    zJ = 0.03; // junta de adelante de la puerta, desde el fin de la esquina
  const g = GRILLAS[tipo](o, f, y0v, hw);
  const en = (y0, y, y1) => y > y0 && y < y1;
  const mas = lod ? [] : [yb - goma, yt + goma, y0v - goma, y1v + goma, f + 0.05, f + 0.062];
  const P = piel(
    b,
    {
      y0: f, y1: roof, W, D, r: C.r, comba: C.comba, frente, canto, atras: ruta ? chapa : PAINT_DARK,
      filas: [y0v, y1v, yb, yt, ...g.filas, ...mas],
      xs: [...g.xs, ...(lod ? [] : [0.3, 0.6, 0.9])],
      arcos: [arcoV, ...(lod ? [] : [arcoV + pV]), ...(g.arcos || [])],
      zs: [v0, zV, ...(lod ? [] : [v0 - goma, zJ, zJ + 0.012, zV - goma, zP, zP - 0.012])],
    },
    ({ t, v, y, z }) => {
      if (t === "t") return chapa;
      // Parabrisas y su goma.
      if (t !== "l" && en(y0v, y, y1v) && (t === "f" || v < arcoV)) return GLASS;
      if (!lod && t !== "l" && en(y0v - goma, y, y1v + goma) && (t === "f" || v < arcoV + pV)) return GOMA;
      const h = g.m?.(t, v, y);
      if (h !== undefined) return h;
      if (t === "l") {
        const d = distancia(z, y);
        if (en(yb, y, yt) && d > v0 && z > zV) return GLASS;
        if (!lod && en(yb - goma, y, yt + goma) && d > v0 - goma && z > zV - goma) return GOMA;
        if (!lod && ((d > zJ && d < zJ + 0.012 && y < yt + goma) || (z < zP && z > zP - 0.012 && y < yt + 0.1) || (en(f + 0.05, y, f + 0.062) && d > zJ && z > zP))) return GOMA;
      }
      return chapa;
    },
  );
  function distancia(z, y) {
    const u = canto ? Math.max(0, y - (roof - canto)) / canto : 0,
      q = canto * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
    return frente.f(y) - Math.min(q, canto * 0.97) * 0.6 - C.comba - C.r - z;
  }
  b.solid("cabina", -hw, hw, f, roof + 0.05, -D, 0.04);
  const enF = (y) => (x) => P("f", Math.min(x, hw - C.r), y)[2];
  g.arma(b, { P, enF, chapa, hw, f, y0v, C });
  // Limpiaparabrisas y el burlete de abajo.
  if (!lod) {
    for (const [x0, x1] of [[-0.62, -0.05], [0.16, 0.74]]) {
      const p = (x, y, a) => { const q = P("f", Math.abs(x), y); return [x, y, q[2] + a]; };
      tubo(b, GOMA, p(x0, y0v - 0.03, 0.03), p(x0 + 0.42, y0v + 0.2, 0.022), 0.008, 5);
      tubo(b, GOMA, p(x0 + 0.16, y0v + 0.035, 0.012), p(x1 + 0.12, y0v + 0.27, 0.012), 0.006, 4);
    }
  }
  // Visera.
  if (C.visera || o.visera) {
    const m = C.visera || chapa,
      yv = y1v + 0.05,
      n = lod ? 3 : 8,
      w = hw - C.r * 0.6;
    for (let i = 0; i < n; i++) {
      const xa = -w + (2 * w * i) / n,
        xb = -w + (2 * w * (i + 1)) / n,
        q = (x, d, y) => [x, y, P("f", Math.min(Math.abs(x), hw - C.r), yv)[2] - Math.max(0, Math.abs(x) - (hw - C.r)) * 0.5 + d],
        u = [0, 0.75, 0.66];
      b.quad(q(xa, 0, yv + 0.05), q(xb, 0, yv + 0.05), q(xb, 0.24, yv - 0.1), q(xa, 0.24, yv - 0.1), u, u, u, u, m);
      if (!lod) b.quad(q(xa, 0.24, yv - 0.1), q(xb, 0.24, yv - 0.1), q(xb, 0.235, yv - 0.125), q(xa, 0.235, yv - 0.125), [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1], m);
    }
  }
  // Manijas, espejos y luces de gálibo.
  for (const s of [-1, 1]) {
    if (!lod) {
      boxAt(b, GOMA, s * (hw - 0.004), s * (hw + 0.003), yb - 0.17, yb - 0.09, zP + 0.05, zP + 0.25);
      rbox(b, PLASTICO, Math.min(s * hw, s * (hw + 0.026)), Math.max(s * hw, s * (hw + 0.026)), yb - 0.145, yb - 0.115, zP + 0.07, zP + 0.23, 0.01, 1);
      // Repetidor del guiño y agarradera de subir.
      box(b, AMBER, 0.02, 0.05, 0.1, s * (hw + 0.006), y0v - 0.28, P("l", 0, y0v)[2] - 0.02);
      cano(b, GOMA, [[s * hw, y0v - 0.05, zP - 0.05], [s * (hw + 0.045), y0v, zP - 0.05], [s * (hw + 0.045), y0v + 0.6, zP - 0.05], [s * hw, y0v + 0.65, zP - 0.05]], 0.011);
    }
    espejos(b, s, hw, y0v + 0.12, y1v - 0.12, P("l", 0, (y0v + y1v) / 2)[2] + 0.1, { m: o.high || tipo === "sueca" ? chapa : PLASTICO });
  }
  const yg = o.high ? y1v + 0.42 : roof - 0.04;
  for (let i = -2; i <= 2; i++) {
    const q = P("f", Math.abs(i) * 0.32, yg);
    lente(b, GALIBO, i * 0.32 - 0.05, i * 0.32 + 0.05, yg - 0.022, yg + 0.022, q[2] - 0.02, 1, 0.05);
  }
  // Aire acondicionado de techo y bocina, en los de techo bajo.
  if (!o.high && ruta) {
    rbox(b, WHITE, -0.42, 0.42, roof - 0.02, roof + 0.17, -1.35, -0.62, 0.06, lod ? 1 : 2);
    if (!lod) for (let i = 0; i < 5; i++) boxAt(b, DARKGREY, -0.3, 0.3, roof + 0.03 + i * 0.022, roof + 0.04 + i * 0.022, -0.63, -0.612);
  }
  if (!lod && ruta)
    for (const x of [-0.1, 0.1]) {
      const g = new T.CylinderGeometry(0.055, 0.018, 0.42, 10, 1, true);
      b.add(g, CHROME, place(o.high ? x + 0.75 : x, roof + 0.05 + (o.high ? 0 : 0.03), -lean - 0.42, Math.PI / 2, 0, 0));
      g.dispose();
    }
  bajos(b, o, { f, hw, C, chapa, lod, ruta });
  return { back: -D, f, H: roof + 0.05 };
}

// De la cabina para abajo: paragolpes, faros, estribos y el guardabarros de adelante.
function bajos(b, o, { f, hw, C, chapa, lod, ruta }) {
  const { tipo, R } = o,
    y0 = o.bumperY,
    za = -o.frontAxle,
    zR = za + R + 0.1, // hasta dónde llega, delante de la rueda
    r = C.r,
    sale = 0.07,
    m = { sueca: chapa, recta: GRIS, italiana: chapa, angulosa: PLASTICO, media: chapa }[tipo];
  const frente = perfil([[-0.02, y0, 0], [sale, y0 + 0.12, 0.08], [sale, f - 0.07, 0.05], [sale - 0.05, f + 0.012, 0]], lod ? 1 : 2),
    D = -zR;
  // Los estribos: dos huecos en el costado, entre la esquina y la rueda.
  const e0 = 0.07,
    // Alturas de los escalones.
    ye = [y0 + 0.06, (y0 + f) / 2 + 0.03, f - 0.05],
    F = FAROS[tipo](o, f, y0, hw);
  const boca = F.boca,
    borde = sale - C.comba - r; // z donde termina la esquina
  const P = piel(
    b,
    {
      y0, y1: f + 0.012, W: hw * 2 - 0.004, D, r, comba: C.comba, frente, canto: 0, techo: false,
      filas: [...F.filas, ...(boca ? [boca[1], boca[2]] : []), ye[0], ye[1] - 0.03, ye[1], ye[2]],
      xs: [...F.xs, ...(boca ? [boca[0]] : []), ...(lod ? [] : [0.3, 0.6])],
      arcos: F.arcos,
      zs: [e0, zR + 0.03],
    },
    ({ t, v, y, z }) => {
      if (F.hueco(t, v, y)) return null;
      if (boca && t === "f" && v < boca[0] && y > boca[1] && y < boca[2]) return null;
      if (t === "l" && z < borde - e0 && z > zR + 0.03 && y > ye[0] && y < ye[2] && !(y > ye[1] - 0.03 && y < ye[1])) return null;
      return m;
    },
  );
  b.solid("paragolpes", -hw, hw, y0, f, zR, 0.1);
  for (const s of [-1, 1]) {
    nicho(b, GOMA, s, hw - 0.2, hw - 0.012, ye[0], ye[2], zR + 0.03, borde - e0);
    for (const y of [ye[0], ye[1]]) {
      boxAt(b, STEEL, s * (hw - 0.19), s * (hw - 0.014), y, y + 0.012, zR + 0.04, borde - e0 - 0.01);
      if (!lod) for (let i = 0; i < 4; i++) boxAt(b, GOMA, s * (hw - 0.18), s * (hw - 0.02), y + 0.012, y + 0.016, zR + 0.08 + i * 0.07, zR + 0.1 + i * 0.07);
    }
  }
  // La boca de aire de abajo, con su reja.
  if (boca) {
    const z = P("f", 0, (boca[1] + boca[2]) / 2)[2];
    boxAt(b, GRILLE, -boca[0], boca[0], boca[1], boca[2], z - 0.16, z - 0.13);
    const zz = (y) => (x) => P("f", x, y)[2] - 0.03;
    for (let i = 0, n = lod ? 1 : 3; i < n; i++) {
      const y = boca[1] + ((boca[2] - boca[1]) * (i + 0.5)) / n;
      liston(b, PLASTICO, boca[0], zz(y), y, 0.028, 0.012);
    }
  }
  F.arma(b, P);
  // Patente, con el marco.
  const yp = F.patente ?? y0 + 0.17,
    zp = P("f", 0.1, yp)[2];
  rbox(b, GOMA, -0.225, 0.225, yp - 0.085, yp + 0.085, zp - 0.02, zp + 0.012, 0.01, 1);
  plate(b, 0, yp, zp + 0.016, 1);
  // El tapabarros de adelante y el piso de la cabina.
  boxAt(b, CHASSIS, -hw + 0.3, hw - 0.3, y0 + 0.04, f + 0.02, zR, -0.25);
  axle(b, za, R, o.track, false, { rim: o.rim || RIM, dobla: true });
  for (const s of [-1, 1]) {
    fender(b, R, 0.36, s * (hw - 0.18), R, za, -1.45, 1.42, ruta ? chapa : PLASTICO, 0.075);
    // Lo que queda entre el arco y la cabina, atrás de la rueda.
    const zs = za - R - 0.06,
      zf = Math.max(-o.depth + 0.02, zs - 0.3);
    if (zs - zf > 0.12) rbox(b, PLASTICO, Math.min(s * (hw - 0.3), s * (hw - 0.02)), Math.max(s * (hw - 0.3), s * (hw - 0.02)), 0.55, f, zf, zs, 0.03, 1);
  }
  boxAt(b, GOMA, -hw + 0.04, hw - 0.04, f - 0.03, f + 0.01, -o.depth + 0.02, zR);
}

// Lo que tiene el frente de cada cabina entre el piso y el parabrisas. m: el material de una celda (undefined: chapa; null: hueco).
const GRILLAS = {
  sueca(o, f, yv, hw) {
    const x = Math.min(0.84, hw - 0.32),
      a = f + 0.07,
      c = f + 0.42,
      d = f + 0.47,
      e = yv - 0.17;
    return {
      filas: [a, c, d, e, yv - 0.1, yv - 0.088], xs: [x], arcos: [],
      m: (t, v, y) => (t === "f" && v < x && ((y > a && y < c) || (y > d && y < e)) ? null : t === "f" && y > yv - 0.1 && y < yv - 0.088 ? GOMA : undefined),
      arma(b, { enF, chapa }) {
        for (const [p, q, n] of [[a, c, 3], [d, e, 2]]) {
          const z = enF((p + q) / 2);
          b.poly([[-x, p, z(x) - 0.09], [x, p, z(x) - 0.09], [x, q, z(x) - 0.09], [-x, q, z(x) - 0.09]], [0, 0, 1], GRILLE);
          for (const s of [-1, 1]) boxAt(b, MASCARA, s * (x - 0.005), s * x, p, q, z(x) - 0.1, z(x));
          boxAt(b, MASCARA, -x, x, q - 0.005, q, z(x) - 0.1, z(x));
          boxAt(b, MASCARA, -x, x, p, p + 0.005, z(x) - 0.1, z(x));
          for (let i = 0; i < n; i++) liston(b, chapa, x, z, p + ((q - p) * (i + 0.5)) / n, b.lod ? 0.07 : 0.062, 0.012, 0.055);
          // La malla de atrás.
          if (!b.lod) for (let i = 0; i < 22; i++) boxAt(b, PLASTICO, -x + (2 * x * (i + 0.5)) / 22 - 0.004, -x + (2 * x * (i + 0.5)) / 22 + 0.004, p, q, z(x) - 0.088, z(x) - 0.08);
        }
        // El borde cromado de abajo del parabrisas.
        liston(b, CHROME, 0.2, enF(yv - 0.135), yv - 0.135, 0.03, 0.012, 0.01);
      },
    };
  },
  recta(o, f, yv, hw) {
    const x = Math.min(0.92, hw - 0.24),
      a = f + 0.1,
      e = yv - 0.2;
    return {
      filas: [a, e, yv - 0.12, yv - 0.108], xs: [x], arcos: [],
      m: (t, v, y) => (t === "f" && v < x && y > a && y < e ? null : y > yv - 0.12 && y < yv - 0.108 && t === "f" ? GOMA : undefined),
      arma(b, { enF }) {
        const z = enF((a + e) / 2),
          n = b.lod ? 4 : 7;
        b.poly([[-x, a, z(x) - 0.07], [x, a, z(x) - 0.07], [x, e, z(x) - 0.07], [-x, e, z(x) - 0.07]], [0, 0, 1], GRILLE);
        // Marco grueso y negro, con los listones y su filete.
        for (const y of [a + 0.02, e - 0.02]) liston(b, PLASTICO, x + 0.01, z, y, 0.05, 0.03, 0.07);
        for (const s of [-1, 1]) boxAt(b, PLASTICO, s * (x - 0.03), s * (x + 0.012), a, e, z(x) - 0.08, z(x) + 0.02);
        for (let i = 0; i < n; i++) {
          const y = a + 0.045 + ((e - a - 0.09) * (i + 0.5)) / n;
          liston(b, PLASTICO, x, z, y, 0.034, 0.004, 0.06);
          if (!b.lod) liston(b, CHROME, x - 0.04, (u) => z(u) + 0.004, y + 0.006, 0.007, 0.004, 0.002);
        }
      },
    };
  },
  italiana(o, f, yv, hw) {
    const x = Math.min(0.72, hw - 0.42),
      a = f + 0.04,
      e = yv - 0.1;
    return {
      filas: [a, e, f + 0.33, f + 0.36], xs: [x], arcos: [0.2],
      // La máscara negra llega a las esquinas arriba y se angosta abajo.
      m: (t, v, y) => (t === "f" && v < x && y > a && y < f + 0.33 ? null : t === "f" && v < x && y > f + 0.36 && y < e ? null : y > f + 0.36 && y < yv && (t === "f" || (t === "a" && v < 0.2)) ? MASCARA : t === "f" && v < x && y < yv ? MASCARA : undefined),
      arma(b, { enF, chapa }) {
        for (const [p, q, n] of [[a, f + 0.33, 3], [f + 0.36, e, 3]]) {
          const z = enF((p + q) / 2);
          b.poly([[-x, p, z(x) - 0.08], [x, p, z(x) - 0.08], [x, q, z(x) - 0.08], [-x, q, z(x) - 0.08]], [0, 0, 1], GRILLE);
          for (const s of [-1, 1]) boxAt(b, MASCARA, s * (x - 0.005), s * x, p, q, z(x) - 0.1, z(x));
          for (let i = 0; i < n; i++) liston(b, p > a ? MASCARA : chapa, x, z, p + ((q - p) * (i + 0.5)) / n, 0.05, 0.014, 0.05);
        }
        liston(b, CHROME, 0.55, enF(e - 0.01), e + 0.02, 0.014, 0.01, 0.01);
      },
    };
  },
  angulosa(o, f, yv, hw) {
    const x = Math.min(0.78, hw - 0.3),
      a = f + 0.05,
      e = yv - 0.2;
    return {
      filas: [a, e], xs: [x], arcos: [],
      m: (t, v, y) => (t === "f" && v < x && y > a && y < e ? null : undefined),
      arma(b, { enF, chapa }) {
        const z = enF((a + e) / 2),
          za = z(x);
        b.poly([[-x, a, za - 0.08], [x, a, za - 0.08], [x, e, za - 0.08], [-x, e, za - 0.08]], [0, 0, 1], GRILLE);
        // Trapecio: los cachetes de la chapa cierran abajo.
        for (const s of [-1, 1]) {
          b.poly([[s * x, a, za + 0.004], [s * x, e, za + 0.004], [s * (x - 0.17), a, z(x - 0.17) + 0.004]], [0, 0, 1], chapa);
          b.quad([s * x, e, za], [s * (x - 0.17), a, z(x - 0.17)], [s * (x - 0.17), a, za - 0.08], [s * x, e, za - 0.08], ...Array(4).fill([-s * 0.9, 0.4, 0]), MASCARA);
        }
        const n = b.lod ? 2 : 4;
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n;
          liston(b, i === n - 1 ? CHROME : PLASTICO, x - 0.17 * (1 - k) - 0.01, z, a + (e - a) * k, 0.042, 0.008, 0.06);
        }
      },
    };
  },
  media(o, f, yv, hw) {
    const x = Math.min(0.62, hw - 0.4),
      a = f + 0.06,
      e = f + 0.3;
    return {
      filas: [a, e, yv - 0.16, yv - 0.148], xs: [x], arcos: [],
      m: (t, v, y) => (t === "f" && v < x && y > a && y < e ? null : t === "f" && y > yv - 0.16 && y < yv - 0.148 ? GOMA : undefined),
      arma(b, { enF }) {
        const z = enF((a + e) / 2);
        b.poly([[-x, a, z(x) - 0.07], [x, a, z(x) - 0.07], [x, e, z(x) - 0.07], [-x, e, z(x) - 0.07]], [0, 0, 1], GRILLE);
        for (const s of [-1, 1]) boxAt(b, MASCARA, s * (x - 0.02), s * x, a, e, z(x) - 0.08, z(x) + 0.008);
        for (let i = 0, n = 3; i < n; i++) liston(b, PLASTICO, x, z, a + ((e - a) * (i + 0.5)) / n, 0.045, 0.016, 0.06);
      },
    };
  },
};

// Los faros y la boca del paragolpes. hueco: qué celdas del paragolpes quedan abiertas.
const FAROS = {
  sueca(o, f, y0, hw) {
    const y = (y0 + f) / 2 + 0.1,
      h = 0.095,
      x0 = 0.62;
    return {
      filas: [y - h, y + h], xs: [x0], arcos: [0.42], boca: [0.5, y0 + 0.34, f - 0.1],
      hueco: (t, v, yy) => yy > y - h && yy < y + h && ((t === "f" && v > x0) || (t === "a" && v < 0.42)),
      arma: (b, P) => esquina(b, P, y, h, x0, 0.42, { niebla: y0 + 0.17 }),
    };
  },
  recta(o, f, y0, hw) {
    const y = y0 + 0.36,
      h = 0.1,
      x0 = 0.7;
    return {
      filas: [y - h, y + h], xs: [x0], arcos: [0.4], boca: [0.55, y0 + 0.3, y0 + 0.46],
      hueco: (t, v, yy) => yy > y - h && yy < y + h && ((t === "f" && v > x0) || (t === "a" && v < 0.4)),
      arma: (b, P) => esquina(b, P, y, h, x0, 0.4, { niebla: y0 + 0.14, marco: CHROME }),
    };
  },
  italiana(o, f, y0, hw) {
    const y = f - 0.19,
      h = 0.125,
      x0 = 0.66;
    return {
      filas: [y - h, y + h], xs: [x0], arcos: [0.55], boca: [0.52, y0 + 0.3, f - 0.1],
      hueco: (t, v, yy) => yy > y - h && yy < y + h && ((t === "f" && v > x0) || (t === "a" && v < 0.55)),
      arma: (b, P) => esquina(b, P, y, h, x0, 0.55, { niebla: y0 + 0.16 }),
    };
  },
  angulosa(o, f, y0, hw) {
    const y = f - 0.2,
      h = 0.1,
      x0 = hw - 0.52;
    return {
      filas: [y - h, y + h], xs: [x0], arcos: [0.42], boca: [0.45, y0 + 0.3, f - 0.1],
      hueco: (t, v, yy) => yy > y - h && yy < y + h && ((t === "f" && v > x0) || (t === "a" && v < 0.42)),
      arma: (b, P) => esquina(b, P, y, h, x0, 0.42, { niebla: y0 + 0.14 }),
    };
  },
  media(o, f, y0, hw) {
    const y = f - 0.17,
      h = 0.095,
      x0 = hw - 0.5;
    return {
      filas: [y - h, y + h], xs: [x0], arcos: [0.5], boca: [0.42, y0 + 0.3, f - 0.12],
      hueco: (t, v, yy) => yy > y - h && yy < y + h && ((t === "f" && v > x0) || (t === "a" && v < 0.5)),
      arma: (b, P) => esquina(b, P, y, h, x0, 0.5, { niebla: y0 + 0.14 }),
    };
  },
};
// La óptica que va del frente a la esquina, del punto x0 del frente al arco k: se arma en la cuerda, un poco metida.
function esquina(b, P, y, h, x0, k, { niebla = 0, marco = GOMA } = {}) {
  const A = P("f", x0, y),
    B = P("a", k, y),
    dx = B[0] - A[0],
    dz = B[2] - A[2],
    w = Math.hypot(dx, dz) / 2 - 0.004,
    ry = Math.atan2(-dz, dx);
  // El medio de la cuerda, corrido hacia afuera casi hasta la chapa.
  const r = 0.62 * h + 0.04,
    x = (A[0] + B[0]) / 2 + Math.sin(ry) * 0.012,
    z = (A[2] + B[2]) / 2 + Math.cos(ry) * 0.012;
  for (const s of [-1, 1]) {
    faro(b, s, x, y, z, w, h - 0.004, { ry, marco, tazas: [[-w + r + 0.012, 0, r], [-w + 3 * r + 0.024, 0, r * 0.94]].filter(([u, , q]) => u + q < w - 0.05), guino: [w - 0.075, w - 0.006], hondo: 0.08 });
    if (!b.lod) {
      // Los labios de arriba y de abajo: entre la cuerda y la chapa curva.
      const n = 6;
      for (const [yy, u] of [[y + h, -1], [y - h, 1]])
        for (let i = 0; i < n; i++) {
          const q = (t) => { const p = t * (n + 0) <= 2 ? P("f", x0 + ((P("a", 0.001, yy)[0] - x0) * t * n) / 2, yy) : P("a", ((t * n - 2) / (n - 2)) * k, yy); return [s * p[0], p[1], p[2]]; },
            c = (t) => [s * (A[0] + dx * t), yy, A[2] + dz * t - 0.02];
          b.quad(q(i / n), q((i + 1) / n), c((i + 1) / n), c(i / n), ...Array(4).fill([0, u, 0.2]), GOMA);
        }
    }
    if (niebla && !b.lod) {
      const p = P("f", 0.66, niebla);
      faro(b, s, 0.66, niebla, p[2] + 0.006, 0.085, 0.045, { tazas: [[0, 0, 0.042]], hondo: 0.045 });
    }
  }
}

// ---------------------------------------------------------------------------------------------
/** El trompudo: capó largo y redondeado, guardabarros sueltos con los faros adentro y cabina corta con el parabrisas partido. */
export function trompudo(b, o) {
  const { W, floor: f, depth: D, roof, R } = o,
    lod = b.lod,
    chapa = o.body || PAINT,
    hw = W / 2,
    za = -o.frontAxle,
    zc = -1.22, // el frente de la cabina
    y0 = o.bumperY,
    y0v = f + o.wsBottom,
    y1v = o.wsTop;
  // Cabina.
  const frente = perfil([[zc, f - 0.1, 0], [zc, y0v, 0.1], [zc - 0.24, y1v + 0.03, 0.2], [zc - 0.36, roof, 0]], lod ? 1 : 3),
    g = 0.022,
    zV = -D + 0.2,
    r = 0.24;
  const P = piel(
    b,
    { y0: f - 0.1, y1: roof, W, D, r, comba: 0.07, frente, canto: 0.2, atras: chapa, filas: [y0v, y1v, ...(lod ? [] : [y0v - g, y1v + g, f - 0.04, f - 0.03])], xs: [0.018, ...(lod ? [] : [0.4])], arcos: [0.5, ...(lod ? [] : [0.58])], zs: [0.1, zV, ...(lod ? [] : [0.1 - g, zV - g, zV - 0.09, zV - 0.102])] },
    ({ t, v, y, z }) => {
      if (t === "t") return chapa;
      if (y > y0v && y < y1v) {
        if (t === "f") return v < 0.018 ? GOMA : GLASS;
        if (t === "a" && v < 0.5) return GLASS;
        const d = frente.f(y) - 0.07 - r - z;
        if (t === "l" && d > 0.1 && z > zV && y < y1v - 0.01) return GLASS;
      }
      if (!lod && y > y0v - g && y < y1v + g) {
        const d = frente.f(y) - 0.07 - r - z;
        if (t !== "l" ? t === "f" || v < 0.58 : d > 0.1 - g && z > zV - g) return GOMA;
      }
      if (!lod && t === "l" && ((z < zV - 0.09 && z > zV - 0.102) || (y > f - 0.04 && y < f - 0.03))) return GOMA;
      return chapa;
    },
  );
  b.solid("cabina", -hw, hw, f - 0.1, roof + 0.05, -D, zc);
  // Capó: se ensancha hacia la cabina y cae adelante.
  const yc = y0v - 0.03,
    capo = perfil([[0.0, y0 + 0.2, 0], [0.05, f + 0.05, 0.3], [-0.02, yc - 0.1, 0.2], [-0.1, yc, 0]], lod ? 1 : 3),
    ga = y0 + 0.34,
    gb = yc - 0.2;
  const Q = piel(
    b,
    { y0: y0 + 0.2, y1: yc, W: 1.02, D: 1.24, r: 0.3, comba: 0.07, frente: capo, canto: 0.24, abre: 0.36, filas: [ga, gb, ...(lod ? [] : [yc - 0.3, yc - 0.29, ga + 0.15, ga + 0.3])], xs: [], arcos: [0.5], zs: lod ? [] : [0.15, 0.3, 0.45, 0.6] },
    ({ t, v, y }) => {
      if (y > ga && y < gb && (t === "f" || (t === "a" && v < 0.5))) return null;
      if (!lod && t === "l" && y > yc - 0.3 && y < yc - 0.29) return GOMA;
      return chapa;
    },
  );
  b.solid("capó", -0.95, 0.95, y0, yc, zc, 0.06);
  // Parrilla: listones cromados que doblan con la trompa, sobre el fondo negro.
  const zg = Q("a", 0.5, (ga + gb) / 2);
  b.poly([[-zg[0], ga, zg[2] - 0.05], [zg[0], ga, zg[2] - 0.05], [zg[0], gb, zg[2] - 0.05], [-zg[0], gb, zg[2] - 0.05]], [0, 0, 1], GRILLE);
  for (const s of [-1, 1]) {
    // Los costados del hueco y el marco.
    const e = [s * 1, 0, 0];
    b.quad([s * zg[0], ga, zg[2] + 0.005], [s * zg[0], gb, zg[2] + 0.005], [s * zg[0], gb, zg[2] - 0.3], [s * zg[0], ga, zg[2] - 0.3], e, e, e, e, chapa);
    tubo(b, chapa, [s * zg[0], ga, zg[2]], [s * zg[0], gb, zg[2]], 0.022);
  }
  const n = lod ? 4 : 8;
  for (let i = 0; i <= n; i++) {
    const y = ga + ((gb - ga) * i) / n;
    liston(b, i % n ? ALU : chapa, zg[0], (x) => { const c = Q("f", 9, y)[0]; return x < c ? Q("f", x * (0.51 - 0.3) / c, y)[2] : Q("a", (Math.asin(Math.min(1, (x - c) / 0.3)) * 2) / Math.PI, y)[2]; }, y, i % n ? 0.024 : 0.05, 0.014, 0.03);
  }
  for (const s of [-1, 1]) {
    // Guardabarros: arco ancho y redondeado que baja adelante, con el faro.
    const xo = hw - 0.02,
      xi = 0.5,
      rr = R + 0.13,
      m = o.fenderMat || chapa,
      pr = [[rr - 0.1, xi, 0, -1], [rr, xi + 0.05, 1, -0.2], [rr + 0.012, (xi + xo) / 2, 1, 0], [rr, xo - 0.09, 1, 0.25], [rr - 0.035, xo - 0.03, 0.7, 0.7], [rr - 0.09, xo, 0.1, 1], [rr - 0.16, xo, 0, 1]];
    revolve(b, pr, lod ? 8 : 20, 0, R, za, m, { side: s, a0: -1.2, a1: 1.75 });
    const zf = za + rr + 0.02,
      yf = R + 0.24;
    // El farol: carcasa redonda que sale del guardabarros.
    const cx = s * (hw - 0.27);
    const caz = new T.SphereGeometry(0.155, lod ? 10 : 20, lod ? 5 : 10);
    b.add(caz, m, new T.Matrix4().compose(new T.Vector3(cx, yf, zf - 0.12), new T.Quaternion(), new T.Vector3(1, 1, 1.25)));
    caz.dispose();
    const base = b.lugar;
    faro(b, s, hw - 0.27, yf, zf + 0.115, 0.001, 0.001, { tazas: [[0, 0, 0.105]], hondo: lod ? 0 : 0.03, marco: CHROME });
    b.lugar = base;
    const aro = new T.TorusGeometry(0.113, 0.014, lod ? 4 : 8, lod ? 10 : 24);
    b.add(aro, CHROME, place(cx, yf, zf + 0.112));
    aro.dispose();
    // Guiño arriba del guardabarros.
    lente(b, AMBER, cx - 0.045, cx + 0.045, yf + 0.2, yf + 0.25, zf - 0.12, 1, 0.03);
    boxAt(b, PLASTICO, cx - 0.05, cx + 0.05, yf + 0.16, yf + 0.255, zf - 0.2, zf - 0.12);
    // Estribo.
    rbox(b, PLASTICO, Math.min(s * (hw - 0.34), s * hw), Math.max(s * (hw - 0.34), s * hw), 0.5, 0.56, -D + 0.05, za - R - 0.12, 0.02, 1);
    boxAt(b, CHASSIS, s * 0.5, s * (hw - 0.02), 0.56, f - 0.08, -D + 0.1, za - R - 0.16);
    espejos(b, s, hw - 0.04, y0v + 0.1, y1v - 0.1, zc + 0.02, { alto: 0.32 });
    if (!lod) rbox(b, CHROME, Math.min(s * hw, s * (hw + 0.03)), Math.max(s * hw, s * (hw + 0.03)), y0v - 0.15, y0v - 0.12, zV + 0.02, zV + 0.17, 0.01, 1);
  }
  // Paragolpes de chapa doblada, patente y luces de gálibo.
  const zb = za + R + 0.3;
  sweepParagolpes(b, o.bumperMat || WHITE, hw - 0.02, y0, y0 + 0.24, zb);
  rbox(b, GOMA, -0.225, 0.225, y0 + 0.035, y0 + 0.205, zb, zb + 0.04, 0.01, 1);
  plate(b, 0, y0 + 0.12, zb + 0.044, 1);
  b.solid("paragolpes", -hw, hw, y0, y0 + 0.24, zb - 0.1, zb + 0.03);
  for (let i = -1; i <= 1; i++) {
    const q = P("f", Math.abs(i) * 0.4, roof - 0.1);
    lente(b, GALIBO, i * 0.4 - 0.045, i * 0.4 + 0.045, roof - 0.12, roof - 0.08, q[2] - 0.02, 1, 0.05);
  }
  if (!lod) for (const x0 of [-0.45, 0.2]) {
    const p = (x, y, a) => [x, y, P("f", Math.abs(x), y)[2] + a];
    tubo(b, GOMA, p(x0, y0v - 0.01, 0.02), p(x0 + 0.3, y0v + 0.3, 0.012), 0.007, 4);
  }
  axle(b, za, R, o.track, false, { rim: o.rim || RIM, dobla: true });
  boxAt(b, CHASSIS, -0.42, 0.42, y0 + 0.1, f, zc, -0.25);
  return { back: -D, f, H: roof + 0.05 };
}
function sweepParagolpes(b, m, hw, y0, y1, z) {
  const n = b.lod ? 4 : 12,
    en = (x) => z - 0.1 * (x / hw) ** 4,
    q = [[y0, -0.03], [y0 + 0.03, 0.03], [y1 - 0.03, 0.03], [y1, -0.03]],
    nn = [[-0.8, 0.6], [0, 1], [0.8, 0.6]];
  for (let i = 0; i < n; i++) {
    const a = -hw + (2 * hw * i) / n,
      c = -hw + (2 * hw * (i + 1)) / n;
    for (let k = 0; k < 3; k++) {
      const u = [0, nn[k][0], nn[k][1]];
      b.quad([a, q[k][0], en(a) + q[k][1]], [c, q[k][0], en(c) + q[k][1]], [c, q[k + 1][0], en(c) + q[k + 1][1]], [a, q[k + 1][0], en(a) + q[k + 1][1]], u, u, u, u, m);
    }
  }
}
