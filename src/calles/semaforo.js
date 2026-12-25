// El semáforo de esquina argentino: tres cuerpos amarillos con su visera y el poste a franjas negras y amarillas (Bahía Blanca, Chiclana y
// Mendoza, Espejo, en Panoramax). Era una caja negra lisa sobre un caño gris. Geometrías de una unidad, con color por vértice, para las
// instancias de signals.js.
import * as T from "three";

const AMARILLO = [0.66, 0.35, 0.002], NEGRO = [0.018, 0.019, 0.021]; // lineales
export const CAJA = [0.34, 0.95, 0.26]; // escala de la instancia, en metros
export const PASO = 0.273; // entre luces, en metros

function malla(pos, col) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Tres cuerpos y tres viseras; el frente mira a +z. */
export function cabezal() {
  const pos = [], col = [];
  const cara = (a, b, c, d, color) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let k = 0; k < 6; k++) col.push(...color);
  };
  const [W, H, D] = CAJA;
  for (const m of [-1, 0, 1]) {
    const y = m * PASO, h = PASO / 2 - 0.008, x = 0.155, z = 0.13;
    // La espalda, más chica que el frente: es de fundición y se ve de atrás en todas las esquinas.
    const f = [[-x, y - h, z], [x, y - h, z], [x, y + h, z], [-x, y + h, z]], t = [[-x * 0.72, y - h * 0.8, -z], [x * 0.72, y - h * 0.8, -z], [x * 0.72, y + h * 0.8, -z], [-x * 0.72, y + h * 0.8, -z]];
    cara(f[0], f[1], f[2], f[3], AMARILLO);
    cara(t[1], t[0], t[3], t[2], AMARILLO);
    for (let k = 0; k < 4; k++) cara(t[k], t[(k + 1) % 4], f[(k + 1) % 4], f[k], AMARILLO);
    // Visera: tres cuartos de caño, más larga arriba. Negra por dentro.
    const N = 4, aro = (k, r) => {
      const a = ((-35 + (250 * k) / N) * Math.PI) / 180, largo = 0.07 + 0.13 * (0.5 + 0.5 * Math.sin(a));
      return [[Math.cos(a) * r, y + Math.sin(a) * r, z], [Math.cos(a) * r, y + Math.sin(a) * r, z + largo]];
    };
    for (let k = 0; k < N; k++) {
      const [a, b] = aro(k, 0.124), [c, d] = aro(k + 1, 0.124);
      cara(a, c, d, b, AMARILLO);
      const [e, q] = aro(k, 0.119), [u, v] = aro(k + 1, 0.119);
      cara(e, q, v, u, NEGRO);
    }
  }
  for (let k = 0; k < pos.length; k += 3) (pos[k] /= W), (pos[k + 1] /= H), (pos[k + 2] /= D);
  return malla(pos, col);
}

/** Poste de alto 1 y radio en metros, a franjas: negro al pie, amarillo y negro arriba. */
export function poste() {
  const pos = [], col = [], L = 8, R = 0.055;
  for (const [a, b, color] of [[0, 0.27, NEGRO], [0.27, 0.68, AMARILLO], [0.68, 1, NEGRO]])
    for (let k = 0; k < L; k++) {
      const p = (q, y) => [Math.cos((q / L) * 2 * Math.PI) * R, y - 0.5, Math.sin((q / L) * 2 * Math.PI) * R];
      pos.push(...p(k, a), ...p(k, b), ...p(k + 1, b), ...p(k, a), ...p(k + 1, b), ...p(k + 1, a));
      for (let n = 0; n < 6; n++) col.push(...color);
    }
  return malla(pos, col);
}

/** Largo del pescante sobre la calzada: sólo en las avenidas (dos carriles o más por mano). ancho y mano única, del tramo que llega. */
export function pescante(ancho, unica) {
  const mano = unica ? ancho : ancho / 2;
  return mano >= 6 ? Math.min(5, 0.8 + mano * 0.42) : 0;
}
