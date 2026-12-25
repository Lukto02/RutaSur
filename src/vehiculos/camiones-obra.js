// Dos camiones más de la calle, con el chasis y la cabina de trucks.js (`rigido`): el hormigonero y el cisterna chico (el del agua y el del gasoil).
import * as T from "three";
import { ALU, CHASSIS, DARKGREY, HOSE_R, PAINT, PAINT_DARK, POLISHED, RED, STEEL, WHITE, bandas, box, boxAt, cyl, place, rbox, rearEnd } from "./camion-piezas.js";

// Un cuerpo de revolución alrededor de un eje cualquiera (matriz), con el material de cada cara a gusto. perfil: [largo sobre el eje, radio]. tuerce: rad por metro, para que las caras
// sigan una espiral.
function torneado(b, perfil, segs, m, matDe, tuerce = 0) {
  const N = new T.Matrix3().getNormalMatrix(m),
    p = new T.Vector3(),
    P = (i, j) => {
      const a = (2 * Math.PI * j) / segs + tuerce * perfil[i][0];
      return p.set(perfil[i][1] * Math.cos(a), perfil[i][1] * Math.sin(a), perfil[i][0]).applyMatrix4(m).toArray();
    },
    // La normal de cada anillo, promedio de los dos tramos que se tocan.
    nz = perfil.map((_, i) => {
      const a = perfil[Math.max(0, i - 1)],
        c = perfil[Math.min(perfil.length - 1, i + 1)],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      return [Math.abs(c[0] - a[0]) / l, (-(c[1] - a[1]) * Math.sign(c[0] - a[0] || 1)) / l];
    }),
    Q = (i, j) => {
      const a = (2 * Math.PI * j) / segs + tuerce * perfil[i][0];
      return p.set(nz[i][0] * Math.cos(a), nz[i][0] * Math.sin(a), nz[i][1]).applyMatrix3(N).normalize().toArray();
    };
  for (let i = 0; i < perfil.length - 1; i++)
    for (let j = 0; j < segs; j++) b.quad(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), P(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1), Q(i, j), matDe(i, j)); // por la diagonal corta: con la espiral, la otra deja lomos
}

/** Hacia dónde apunta el eje del tambor en el tránsito (la trompa a -z): 0,22 rad para arriba. El mismo número está escrito en RODAR (models.js). */
export const TAMBOR_EJE = [0, Math.sin(0.22), Math.cos(0.22)];
/** El hormigonero (trompo): el tambor inclinado con las franjas en espiral, la tolva y la canaleta atrás. */
export function buildHormigonero(b, rigido, cabina) {
  const L = 7.8,
    ejes = [-4.75, -6.11],
    r = rigido(b, { cab: { ...cabina, roof: 3.0, floor: 1.18, R: 0.52, wsBottom: 0.7, wsTop: 2.72, bumperY: 0.42 }, L, rearAxles: ejes, railY: 1.05, track: 1.85 }),
    z0 = r.cabBack - 0.5,
    n = b.lod ? 14 : 32,
    // El tambor, de adelante para atrás y subiendo: el eje se levanta 13° hacia la boca.
    eje = place(0, 2.02, z0 - 0.1, 0, 0, 0).multiply(new T.Matrix4().makeRotationX(Math.PI + 0.22)),
    A = b.lod ? [[0, 0.35], [0.18, 0.72], [1.1, 1.12], [2.5, 1.16], [4.2, 0.62], [4.75, 0.5]] : [[0, 0.3], [0.05, 0.5], [0.3, 0.82], [0.7, 1.0], [1.1, 1.12], [1.6, 1.17], [2.1, 1.18], [2.6, 1.14], [3.1, 1.01], [3.6, 0.84], [4.1, 0.67], [4.45, 0.57], [4.75, 0.52], [4.8, 0.55]];
  // Un punto de su eje y el 4: lo gira el sombreador (models.js RODAR), con TAMBOR_EJE.
  b.rueda = [0, 2.02, z0 - 0.1, 4];
  torneado(b, A, n, eje, (i, j) => (((2 * j) / n) % 1 < 0.3 ? RED : WHITE), 1.15);
  torneado(b, [[4.78, 0.52], [4.3, 0.3]], n, eje, () => DARKGREY);
  // El aro de rodadura con sus rodillos, el pie de adelante (el motor del tambor) y el caballete de atrás.
  torneado(b, [[3.52, 0.88], [3.53, 0.93], [3.69, 0.93], [3.7, 0.84]], n, eje, () => STEEL);
  b.rueda = [0, 0, 0, 1];
  boxAt(b, CHASSIS, -0.35, 0.35, 1.05, 2.25, z0 + 0.02, z0 + 0.3);
  rbox(b, PAINT_DARK, -0.28, 0.28, 1.75, 2.35, z0 - 0.12, z0 + 0.34, 0.05, 1);
  const zc = z0 - 3.75;
  for (const s of [-1, 1]) {
    box(b, CHASSIS, 0.12, 1.15, 0.14, s * 0.62, 1.55, zc, 0, 0, -s * 0.12);
    cyl(b, STEEL, 0.13, 0.16, b.lod ? 8 : 16, s * 0.5, 2.06, zc, "z");
    boxAt(b, CHASSIS, s * 0.42, s * 0.52, 0.98, 1.12, -L + 0.05, z0);
    // Pasarela y escalera del lado del chofer.
    if (s > 0) {
      for (const z of [-L + 0.35, -L + 0.75]) boxAt(b, ALU, 1.08, 1.12, 0.75, 3.1, z - 0.02, z + 0.02);
      for (let y = 0.9; y < 3; y += b.lod ? 0.6 : 0.3) boxAt(b, ALU, 1.08, 1.12, y, y + 0.03, -L + 0.35, -L + 0.75);
      boxAt(b, ALU, 0.62, 1.15, 2.42, 2.46, -L + 0.3, -L + 1.1);
    }
  }
  boxAt(b, CHASSIS, -0.7, 0.7, 2.0, 2.12, zc - 0.07, zc + 0.07);
  // Tolva de carga (arriba) y la canaleta que cae atrás.
  const zb = z0 - 4.72;
  b.poly([[-0.62, 3.72, zb - 0.35], [0.62, 3.72, zb - 0.35], [0.34, 3.05, zb], [-0.34, 3.05, zb]], [0, 0.45, 0.89], PAINT_DARK);
  b.poly([[-0.62, 3.72, zb - 0.352], [0.62, 3.72, zb - 0.352], [0.34, 3.05, zb - 0.002], [-0.34, 3.05, zb - 0.002]], [0, -0.45, -0.89], PAINT);
  for (const s of [-1, 1]) box(b, PAINT, 0.04, 0.72, 0.42, s * 0.5, 3.4, zb + 0.02, 0, 0, -s * 0.38);
  const largo = 1.35,
    g = new T.CylinderGeometry(0.24, 0.24, largo, b.lod ? 6 : 12, 1, true, Math.PI / 2, Math.PI);
  for (const e of [1, 0.93]) b.add(g, e === 1 ? PAINT_DARK : STEEL, new T.Matrix4().compose(new T.Vector3(0, 2.28, zb - 0.25), new T.Quaternion().setFromEuler(new T.Euler(0.45, Math.PI, 0, "XYZ")), new T.Vector3(e, 1, e)));
  g.dispose();
  // El tanque de agua, acostado detrás de la cabina.
  cyl(b, POLISHED, 0.27, 1.9, b.lod ? 10 : 20, 0, 2.72, z0 + 0.22, "x");
  if (!b.lod) for (const x of [-0.6, 0.6]) cyl(b, CHASSIS, 0.28, 0.05, 20, x, 2.72, z0 + 0.22, "x");
  b.solid("tambor", -1.18, 1.18, 1.05, 3.8, -L, z0 + 0.3);
  rearEnd(b, -L, 2.4, { y: 0.6, lampsY: 0.92 });
  return { L, H: Math.max(3.8, r.H), W: 2.5 };
}

/** El cisterna chico: tanque ovalado de tres bocas, con sus mangueras y el cartel de sustancia al costado. */
export function buildCisternaChica(b, rigido, cabina) {
  const L = 8.2,
    r = rigido(b, { cab: cabina, L, rearAxles: [-5.75], railY: 0.98, track: 1.8 }),
    z0 = r.cabBack - 0.28,
    z1 = -L + 0.25,
    largo = z0 - z1,
    n = b.lod ? 14 : 32,
    a = 1.18,
    h = 0.82,
    cy = 1.12 + h,
    m = new T.Matrix4().compose(new T.Vector3(0, cy, z0), new T.Quaternion(), new T.Vector3(a, h, -1)),
    c = b.lod ? [[0, 0.55], [0.16, 1]] : [[0, 0.3], [0.03, 0.62], [0.09, 0.87], [0.18, 1]],
    franja = (j) => Math.abs(Math.sin((2 * Math.PI * (j + 0.5)) / n)) < 0.3;
  const perfil = [...c, [largo / 2, 1], ...c.map(([z, q]) => [largo - z, q]).reverse()];
  torneado(b, perfil, n, m, (i, j) => (i >= c.length - 1 && i < c.length + 1 && franja(j) ? PAINT : POLISHED));
  // Las tapas, los zunchos y la cuna.
  for (const [z, s] of [[z0 - 0.002, 1], [z1 + 0.002, -1]]) {
    const q = [];
    for (let j = 0; j < n; j++) q.push([0.56 * a * Math.cos((2 * Math.PI * j) / n), cy + 0.56 * h * Math.sin((2 * Math.PI * j) / n), z]);
    b.poly(q, [0, 0, s], POLISHED);
  }
  for (let i = 1; i < 4; i++) torneado(b, [[(largo * i) / 4 - 0.03, 1.018], [(largo * i) / 4 + 0.03, 1.018]], n, m, () => ALU);
  boxAt(b, CHASSIS, -0.6, 0.6, 0.96, 1.2, z1 + 0.1, z0 - 0.1);
  for (let i = 0; i < 3; i++) {
    const z = z0 - (largo * (i + 0.5)) / 3;
    cyl(b, ALU, 0.24, 0.14, b.lod ? 8 : 16, 0, cy + h + 0.04, z, "y");
    boxAt(b, CHASSIS, -0.85, 0.85, 0.98, 1.3, z - 0.06, z + 0.06);
  }
  boxAt(b, ALU, 0.28, 0.6, cy + h - 0.08, cy + h - 0.05, z1 + 0.4, z0 - 0.4);
  for (const s of [-1, 1]) {
    boxAt(b, ALU, s * 0.62, s * 1.2, 0.5, 0.95, -4.75, -3.5);
    cyl(b, HOSE_R, 0.055, 2.6, 8, s * 1.08, 1.05, (z0 + z1) / 2 - 0.4, "z");
    boxAt(b, RED, s * 1.0, s * 1.2, 0.55, 0.92, -6.75, -6.55);
  }
  for (const x of [-0.6, -0.2]) boxAt(b, ALU, x - 0.02, x + 0.02, 0.8, cy + h + 0.25, z1 - 0.1, z1 - 0.06);
  for (let y = 0.95; y < cy + h; y += b.lod ? 0.6 : 0.3) boxAt(b, ALU, -0.6, -0.2, y, y + 0.03, z1 - 0.1, z1 - 0.06);
  for (const s of [-1, 1]) bandas(b, s * 1.24, z0 - 0.3, z1 + 0.2, 0.99, s);
  for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 1.0, s * 1.235, 0.96, 1.06, z1 + 0.1, z0 - 0.1);
  b.solid("tanque", -a, a, 1.1, cy + h, z1, z0);
  rearEnd(b, -L, 2.4, { y: 0.55, lampsY: 0.9 });
  return { L, H: Math.max(cy + h + 0.2, r.H), W: 2.5 };
}
