// Los micros de larga distancia, armados por código con las piezas de los camiones (camion-piezas.js): piso alto con bodega, de un piso y de dos.
// Sin marca ni empresa: la librea es un dibujo inventado sobre el color de cada uno (trucks.js, truckColor). z = 0 es la trompa y crece para atrás en
// negativo, como en los camiones.
import * as T from "three";
import { AMBER, ALU, BLACK, BLANCA, CHASSIS, CHROME, DARKGREY, GALIBO, GALIBO_R, GLASS, GOMA, GRILLE, HEAD, PAINT, PAINT_DARK, PLASTICO, REFLECT_RED, RUBBER, TAIL, WHITE, axle, box, boxAt, cyl, decalX, decalZ, lente, mudflap, plate, rbox, sweep } from "./camion-piezas.js";

const W = 2.52,
  HW = W / 2,
  R = 0.51,
  Y0 = 0.34; // el borde de abajo

export function buildMicro(b, { dos = false, librea = 0 } = {}) {
  const L = dos ? 14.2 : 13.4,
    H = dos ? 3.95 : 3.62, // con el aire del techo, 4,10: el máximo legal
    ejes = [-2.75, -(L - 4.15), -(L - 2.85)],
    // Las franjas de vidrio: [abajo, arriba, z de adelante, z de atrás].
    vidrios = dos ? [[2.5, 3.42, -0.75, -(L - 0.35)], [1.12, 1.78, -1.0, -2.05]] : [[1.92, 3.0, -0.75, -(L - 0.5)]],
    [vy0, vy1] = vidrios[0];
  // Las dos libreas: franjas inclinadas hacia la cola, o el tercio de atrás oscuro.
  const corte = -(L * (librea ? 0.62 : 0.7));
  const color = (z, y) => (librea === 1 ? (z < corte + (y - 1.2) * 0.9 ? PAINT_DARK : PAINT) : librea === 2 ? (y < 1.25 ? PAINT_DARK : PAINT) : y > 1.3 ? WHITE : PAINT);

  // El casco: la sección redondeada, corrida de punta a punta. Los costados tienen un corte en cada altura donde cambia el material.
  const r = 0.26,
    lado = [Y0, 1.2, vy0, vy1, H - r],
    arco = (n, a0, cx) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a0 + (i / n) * (Math.PI / 2)), H - r + 0.62 * r * Math.sin(a0 + (i / n) * (Math.PI / 2))]),
    seg = b.lod ? 2 : 5,
    perfil = [[-HW + 0.1, Y0], [HW - 0.1, Y0], ...lado.map((y) => [HW, y]), ...arco(seg, 0, HW - r).slice(1), ...arco(seg, Math.PI / 2, -HW + r).slice(0, -1), ...lado.toReversed().map((y) => [-HW, y])],
    pasa = ejes.map((z) => [z - 0.66, z + 0.66]),
    enRueda = (z) => pasa.some(([a, c]) => z > a && z < c),
    zs = [vidrios[0][2], vidrios[0][3], corte, ...pasa.flat()];
  sweep(b, perfil, -L, 0, 0.13, b.lod ? 1 : 3, ({ y, z, n }) => {
    if (Math.abs(n[0]) > 0.9) {
      if (y < 1.2 && enRueda(z)) return null; // el pasarruedas
      if (y > vy0 && y < vy1 && z < vidrios[0][2] && z > vidrios[0][3]) return GLASS;
      return color(z, y);
    }
    return n[1] < -0.5 ? CHASSIS : y > H - 0.2 ? WHITE : color(z, y);
  }, { axis: "z", xs: zs, capMat: PAINT });

  for (const s of [-1, 1]) {
    const x = s * HW;
    // Los pasarruedas: la chapa hasta el arco y el labio de goma.
    for (const z of ejes) {
      const n = b.lod ? 8 : 18,
        a = 0.6,
        p = Array.from({ length: n + 1 }, (_, i) => {
          const g = Math.PI * (i / n),
            c = Math.cos(g),
            q = Math.sin(g),
            k = Math.min(0.66 / Math.max(1e-6, Math.abs(c)), (1.2 - R) / Math.max(1e-6, q));
          return [[x, R + a * q, z + a * c], [x, R + k * q, z + k * c]];
        }),
        N = [s, 0, 0];
      for (let i = 0; i < n; i++) {
        b.quad(p[i][0], p[i][1], p[i + 1][1], p[i + 1][0], N, N, N, N, color(z, 0.8));
        const d = (q) => [q[0] - s * 0.34, q[1], q[2]],
          m = (q) => [0, (R - q[1]) / a, (z - q[2]) / a];
        b.quad(p[i][0], d(p[i][0]), d(p[i + 1][0]), p[i + 1][0], m(p[i][0]), m(p[i][0]), m(p[i + 1][0]), m(p[i + 1][0]), CHASSIS);
        const o = p[i][0].map((v, k) => v + (k ? 0 : s * 0.012)), o2 = p[i + 1][0].map((v, k) => v + (k ? 0 : s * 0.012)), e = (q) => [q[0], R + (q[1] - R) * 1.05, z + (q[2] - z) * 1.05];
        if (!b.lod) b.quad(o, e(o), e(o2), o2, N, N, N, N, GOMA);
      }
      for (const w of [-1, 1]) decalX(b, color(z, 0.5), x, z + w * 0.6, z + w * 0.66, Y0, R, s);
    }
    // Vidrio del piso de abajo.
    for (const [y0, y1, z0, z1] of vidrios.slice(1)) decalX(b, GLASS, x + s * 0.006, z0, z1, y0, y1, s);
    // Parantes, apenas marcados en el vidrio corrido, y las ventanillas corredizas.
    const n = dos ? 9 : 8,
      paso = (vidrios[0][2] - vidrios[0][3]) / n;
    for (let i = 1; i < n; i++) decalX(b, BLACK, x + s * 0.005, vidrios[0][2] - i * paso - 0.02, vidrios[0][2] - i * paso + 0.02, vy0, vy1, s);
    if (!b.lod) for (let i = 1; i < n - 1; i += 2) decalX(b, DARKGREY, x + s * 0.007, vidrios[0][2] - i * paso - 0.06, vidrios[0][2] - (i + 1) * paso + 0.06, vy1 - 0.26, vy1 - 0.245, s);
    // La librea: tres franjas inclinadas que suben hacia la cola.
    const f = librea === 0 ? [[0.5, PAINT], [0.95, PAINT_DARK], [1.25, PAINT]] : librea === 1 ? [[0.55, WHITE], [0.8, WHITE]] : [[0.2, WHITE]];
    let zf = librea === 0 ? corte + 1.2 : corte + 0.9;
    for (const [ancho, m] of f) {
      const y0 = 1.21,
        y1 = vy0 - 0.02,
        c = (y1 - y0) * 1.15,
        q = [[x + s * 0.004, y0, zf], [x + s * 0.004, y0, zf - ancho], [x + s * 0.004, y1, zf - ancho - c], [x + s * 0.004, y1, zf - c]];
      b.poly(q, [s, 0, 0], m);
      zf -= ancho + 0.16;
    }
    // Las tapas de la bodega entre los ejes, con su manija.
    const b0 = ejes[0] - 0.75,
      b1 = ejes[1] + 0.75,
      k = 4;
    for (let i = 0; i <= k; i++) decalX(b, BLACK, x + s * 0.005, b0 + ((b1 - b0) * i) / k - 0.008, b0 + ((b1 - b0) * i) / k + 0.008, Y0 + 0.05, 1.18, s);
    decalX(b, BLACK, x + s * 0.005, b0, b1, 1.18, 1.195, s);
    if (!b.lod) for (let i = 0; i < k; i++) decalX(b, DARKGREY, x + s * 0.008, b0 + ((b1 - b0) * (i + 0.42)) / k, b0 + ((b1 - b0) * (i + 0.58)) / k, Y0 + 0.14, Y0 + 0.19, s);
    // Luces de posición a lo largo.
    for (let z = -1.6; z > -L + 1; z -= 2.6) if (!enRueda(z)) decalX(b, GALIBO, x + s * 0.008, z - 0.05, z + 0.05, Y0 + 0.02, Y0 + 0.055, s);
    // Espejos: la oreja que baja desde el techo.
    const ey = dos ? 2.35 : 2.75;
    rbox(b, PLASTICO, s * (HW + 0.02), s * (HW + 0.3), ey, ey + 0.07, 0.1, 0.17, 0.02, 1);
    rbox(b, PLASTICO, s * (HW + 0.13), s * (HW + 0.34), ey - 0.52, ey + 0.05, 0.08, 0.2, 0.04, 2);
    decalZ(b, CHROME, Math.min(s * (HW + 0.155), s * (HW + 0.315)), Math.max(s * (HW + 0.155), s * (HW + 0.315)), ey - 0.48, ey, 0.076, -1);
    for (const z of [ejes[0], ejes[2]]) mudflap(b, s * 0.98, z - 0.64, 0.42, 0.36, 0.14);
  }
  // La puerta de adelante (a la derecha: -x mirando desde atrás hacia +z) y la ventanilla del chofer.
  decalX(b, GLASS, -HW - 0.006, -0.42, -1.3, 0.62, vy0 - 0.12 > 2.1 ? 2.1 : 1.84, -1);
  for (const z of [-0.4, -1.32]) decalX(b, BLACK, -HW - 0.007, z - 0.012, z + 0.012, Y0 + 0.05, 2.12 < vy0 ? 2.12 : 1.86, -1);
  if (!dos) decalX(b, GLASS, HW + 0.006, -0.42, -1.3, 1.45, 1.88, 1);
  axle(b, ejes[0], R, 1.98, false, { dobla: true });
  axle(b, ejes[1], R, 1.78, true);
  axle(b, ejes[2], R, 1.98, false);

  // El frente: un vidrio grande (dos en el de dos pisos), la visera con el destino, las ópticas y la parrilla.
  const zf = 0.006,
    vidrio = (y0, y1, m = GLASS) => {
      const k = HW - 0.13;
      b.poly([[-k, y0, zf], [k, y0, zf], [k - 0.02, y1, zf], [-k + 0.02, y1, zf]], [0, 0.05, 1], m);
      // Y dobla a los costados.
      for (const s of [-1, 1]) decalX(b, m, s * (HW + 0.004), -0.14, -0.68, y0 + 0.06, y1, s);
    };
  if (dos) vidrio(2.42, 3.54), vidrio(1.08, 2.2);
  else vidrio(1.32, 3.02);
  const dy = dos ? 2.21 : 3.04;
  rbox(b, BLACK, -HW + 0.16, HW - 0.16, dy, dy + 0.2, -0.02, 0.035, 0.02, 1);
  // El cartel del destino, ámbar: prendido siempre, sin texto.
  for (let i = 0; i < (b.lod ? 5 : 11); i++) {
    const p = (b.lod ? 5 : 11), a = -0.62 + (1.24 * i) / p;
    if (i % 4 !== 3) decalZ(b, GALIBO, a, a + (0.9 * 1.24) / p, dy + 0.06, dy + 0.145, 0.037, 1);
  }
  rbox(b, PLASTICO, -HW + 0.05, HW - 0.05, Y0 - 0.02, 0.62, -0.1, 0.07, 0.05, 2);
  rbox(b, GRILLE, -0.5, 0.5, 0.66, 0.84, -0.04, 0.02, 0.02, 1);
  for (const s of [-1, 1]) {
    rbox(b, GOMA, s * 0.66, s * (HW - 0.09), 0.68, 0.9, -0.05, 0.03, 0.03, 2);
    lente(b, HEAD, s * 0.7, s * 0.86, 0.71, 0.87, 0.03, 1);
    lente(b, HEAD, s * 0.89, s * 1.04, 0.71, 0.87, 0.03, 1);
    lente(b, AMBER, s * 1.06, s * 1.14, 0.71, 0.87, 0.03, 1);
    lente(b, BLANCA, s * 0.72, s * 0.86, 0.44, 0.52, 0.07, 1);
    for (const y of [H - 0.13]) lente(b, GALIBO, s * 0.82 - 0.06, s * 0.82 + 0.06, y - 0.02, y + 0.02, -0.03, 1);
    // Limpiaparabrisas.
    if (!b.lod) box(b, BLACK, 0.02, dos ? 0.7 : 0.95, 0.02, s * 0.3, (dos ? 1.08 : 1.32) + 0.42, 0.03, 0, 0, s * 0.5);
  }
  plate(b, 0, 0.5, 0.078, 1);

  // La cola: luneta, motor con rejillas y las luces en columna.
  const zb = -L - 0.006;
  if (dos) decalZ(b, GLASS, -HW + 0.24, HW - 0.24, 2.7, 3.4, zb, -1);
  else decalZ(b, GLASS, -HW + 0.24, HW - 0.24, 2.15, 2.9, zb, -1);
  decalZ(b, PAINT_DARK, -HW + 0.2, HW - 0.2, 0.8, 1.75, zb, -1);
  for (let i = 0; i < (b.lod ? 3 : 8); i++) decalZ(b, GRILLE, -0.62, 0.62, 0.95 + i * (b.lod ? 0.2 : 0.085), 1.0 + i * (b.lod ? 0.2 : 0.085), zb - 0.003, -1);
  rbox(b, PLASTICO, -HW + 0.04, HW - 0.04, Y0 - 0.02, 0.68, -L - 0.08, -L + 0.08, 0.05, 2);
  for (const s of [-1, 1]) {
    rbox(b, GOMA, s * (HW - 0.17), s * (HW - 0.02), 0.82, 1.62, -L - 0.03, -L + 0.05, 0.03, 1);
    const [x0, x1] = [s * (HW - 0.155), s * (HW - 0.04)];
    lente(b, TAIL, x0, x1, 1.34, 1.58, -L - 0.03, -1);
    lente(b, AMBER, x0, x1, 1.14, 1.32, -L - 0.03, -1);
    lente(b, TAIL, x0, x1, 0.98, 1.12, -L - 0.03, -1);
    lente(b, BLANCA, x0, x1, 0.85, 0.96, -L - 0.03, -1);
    lente(b, GALIBO_R, s * 0.9 - 0.06, s * 0.9 + 0.06, H - 0.15, H - 0.11, -L - 0.0, -1);
    lente(b, REFLECT_RED, s * 0.8 - 0.09, s * 0.8 + 0.09, 0.5, 0.55, -L - 0.08, -1, 0.006);
  }
  plate(b, 0, 0.52, -L - 0.086, -1);
  // El techo: el aire acondicionado y las escotillas.
  const za = -L * 0.45;
  rbox(b, WHITE, -0.85, 0.85, H - 0.11, H + 0.13, za - 1.25, za + 1.25, 0.09, b.lod ? 1 : 2);
  if (!b.lod) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cyl(b, DARKGREY, 0.22, 0.02, 18, s * 0.42, H + 0.135, za - 0.8 + i * 0.8, "y");
  for (const z of [-2.6, -L + 2.4]) rbox(b, ALU, -0.36, 0.36, H - 0.11, H - 0.03, z - 0.36, z + 0.36, 0.02, 1);
  boxAt(b, RUBBER, -0.9, 0.9, 0.5, 0.52, -L + 0.3, -0.3);
  b.solid("casco", -HW, HW, Y0, H, -L, 0);
  return { L, H, W };
}
