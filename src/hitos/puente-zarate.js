// Los dos puentes atirantados iguales de Zárate-Brazo Largo (Mitre, sobre el Paraná de las Palmas, y Urquiza, sobre el Guazú):
// torres, tirantes y la viga cajón de acero rojo. La calzada, la baranda y los faroles los hace bridges.js; la vía, puentes-tren.js.
// Ejes: -z a lo largo del puente (hacia el norte), x a la derecha; y = 0 es el agua. Las alturas del tablero salen de la tabla.
import { tablero } from "../calles/puentes-grandes.js";
import { quad } from "./patagonia-nea-piezas.js";
import { cable, tronco } from "./centro-litoral-piezas.js";

const HORM = 0x8d8373,
  HORM2 = 0x7b7265,
  ROJO = 0x9c3d2a,
  ROJO2 = 0x7d3122,
  CABLE = 0xd5d3ca;

/** Viga de sección rectangular de `w` por `h` entre dos puntos (el alto queda vertical): p y q son el medio de la cara de arriba. */
export function viga(l, [x0, y0, z0], [x1, y1, z1], w, h, color, { abajo = color, foco = 0, tapa = true } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0) || 1,
    nx = ((z1 - z0) / L) * (w / 2),
    nz = (-(x1 - x0) / L) * (w / 2),
    A = (s, d) => [x0 + s * nx, y0 - d, z0 + s * nz],
    B = (s, d) => [x1 + s * nx, y1 - d, z1 + s * nz];
  // Cara de a a d que mira hacia (nx, ny, nz): se da vuelta sola si quedó al revés.
  const cara = (a, b, c, d, n, col) => {
    const e = b.map((v, i) => v - a[i]),
      g = c.map((v, i) => v - a[i]),
      hacia = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2];
    if (hacia > 0) quad(l, a, b, c, d, col, { foco });
    else quad(l, d, c, b, a, col, { foco });
  };
  if (tapa) cara(A(1, 0), B(1, 0), B(-1, 0), A(-1, 0), [0, 1, 0], color);
  cara(A(-1, h), B(-1, h), B(1, h), A(1, h), [0, -1, 0], abajo);
  for (const s of [-1, 1]) cara(A(s, h), B(s, h), B(s, 0), A(s, 0), [s * nx, 0, s * nz], color);
}

const LUZ = 165,
  COSTADO = 110,
  CIMA = 119;
const puente = (id, { eje, medio }) =>
  function* ({ cerca, lejos }) {
    const T = (z) => tablero(id, -z);
    for (const [l, det] of [[cerca, true], [lejos, false]]) {
      for (const f of [-1, 1]) {
        const z0 = f * LUZ,
          D = T(z0),
          y0 = -4,
          x = (y) => 16.6 - ((16.6 - 12.7) * (y - y0)) / (CIMA - y0); // las patas se cierran un poco hacia arriba
        l.caja(eje, -4, z0, 46, 7, 15, HORM2);
        for (const s of [-1, 1]) {
          tronco(l, eje + s * x(y0), y0, z0, 4.4, 7, 2.7, 4.4, CIMA - y0, HORM, { dx: -s * (x(y0) - x(CIMA)), foco: 0.7 });
          // Cabeza de acero rojo donde se anclan los tirantes.
          l.caja(eje + s * 12.7, CIMA - 5, z0, 3.3, 7.4, 5.4, ROJO, { foco: 0.9 });
          if (det) {
            l.caja(eje + s * 12.7, CIMA + 2.4, z0, 4.4, 0.5, 6.4, ROJO2, { foco: 0.8 });
            l.cilindro(eje + s * 12.7, CIMA + 2.9, z0, 0.12, 0.05, 3.4, 0xc23b2c, { lados: 4, mat: "luz", foco: 1 });
          }
        }
        // Riostra roja en X entre las dos cabezas y viga bajo el tablero.
        for (const s of [-1, 1]) cable(l, [eje - s * 11.4, CIMA - 1.5, z0], [eje + s * 11.4, CIMA - 13, z0], 0.7, ROJO, { lados: 4, foco: 0.8 });
        l.caja(eje, CIMA - 1.6, z0, 23, 1.5, 1.6, ROJO, { foco: 0.8 });
        l.caja(eje, D - 7.2, z0, 2 * x(D) - 2, 4, 4.4, HORM, { foco: 0.6 });
        yield;
        const N = det ? 8 : 4;
        for (const s of [-1, 1])
          for (const e of [-1, 1]) {
            const hasta = e === -f ? 152 : COSTADO - 2;
            for (let i = 1; i <= N; i++) {
              const t = i / N,
                z = z0 + e * hasta * (0.12 + 0.88 * t);
              for (const o of det && t > 0.8 ? [-0.45, 0.45] : [0])
                cable(l, [eje + s * 12.7, CIMA - 3.6 + 4 * t, z0 + e * 2.2], [eje + s * (medio + 0.6) + o * 0.6, T(z) - 0.3, z], det ? 0.12 : 0.24, CABLE, { foco: 0.4 });
            }
          }
        yield;
      }
      // La viga cajón: dos caras rojas y la panza, con las costillas que se ven desde el agua.
      const paso = det ? 25 : 55,
        fin = LUZ + COSTADO;
      for (let z = -fin; z < fin - 1; z += paso) {
        const a = [eje, T(z) - 1.35, z],
          b = [eje, T(z + paso) - 1.35, z + paso];
        viga(l, a, b, 2 * medio - 1, 1.75, ROJO, { abajo: ROJO2, foco: 0.35, tapa: false });
        for (const s of [-1, 1]) viga(l, [eje + s * medio, T(z) - 0.12, z], [eje + s * medio, T(z + paso) - 0.12, z + paso], 0.5, 2.9, ROJO, { foco: 0.4 });
        if (det) for (const k of [0.25, 0.75]) l.caja(eje, T(z + paso * k) - 3.45, z + paso * k, 2 * medio, 0.4, 0.5, ROJO, { foco: 0.2 });
      }
      yield;
    }
  };
export default {
  "puente-mitre": puente("mitre", { eje: 0.2, medio: 12.8 }),
  "puente-urquiza": puente("urquiza", { eje: -1, medio: 12.2 }),
};
