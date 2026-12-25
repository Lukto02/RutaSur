// Columna de alumbrado de chapa, la corriente en la Argentina: tramo grueso al pie, otro que se afina, brazo curvo y
// artefacto con el vidrio abajo. Antes era un caño liso de seis lados con una vara recta y una caja que hacía de farol (Esquel, Trelew).
// Son geometrías de una unidad para las instancias de furniture.js: las mismas tres de antes, sin otra llamada de dibujo. Pocas caras a propósito:
// en el centro de Córdoba hay 4.900 en dos teselas y todas hacen sombra (con 150 triángulos por columna el cuadro subía casi 1 M).
import * as T from "three";

export const ALTO = 6.45; // hasta donde nace el brazo
export const GRUESO = 0.07; // escala del brazo en x e y
const SUBE = 0.72; // lo que sube el brazo
// [altura en metros, radio]
const PERFIL = [[0, 0.13], [1.45, 0.1], [1.5, 0.078], [ALTO, 0.05]];

function malla(pos, uv, idx) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const plano = g.toNonIndexed();
  plano.computeVertexNormals();
  return plano;
}

/** De alto 1 y centrada, como el cilindro que reemplaza. */
export const columna = () => new T.LatheGeometry(PERFIL.map(([y, r]) => new T.Vector2(r, y / ALTO - 0.5)), 5);

/** Brazo a lo largo de z (de -0,5 a 0,5) y, en la punta, el cuerpo del artefacto. x e y van en unidades de GRUESO; y = 0 es la punta. */
export function brazo() {
  const pos = [], uv = [], idx = [], N = 3, L = 3;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * (Math.PI / 2),
      z = -0.5 + 0.86 * (1 - Math.cos(a)),
      y = (-SUBE / GRUESO) * (1 - Math.sin(a)),
      r = 0.6 - 0.12 * (k / N);
    for (let q = 0; q < L; q++) {
      const b = (q / L) * 2 * Math.PI;
      // La sección gira con el brazo: al nacer es horizontal y en la punta, vertical (en z, una unidad son unos 2,6 m).
      pos.push(Math.cos(b) * r, y + Math.sin(b) * r * Math.sin(a), z - (Math.sin(b) * r * Math.cos(a) * GRUESO) / 2.6);
      uv.push(q / L, k / N);
      if (k < N) {
        const i = k * L + q, j = k * L + ((q + 1) % L);
        idx.push(i, j, i + L, j, j + L, i + L);
      }
    }
  }
  // El cuerpo: angosto donde entra el brazo, ancho sobre la lámpara. [z, medio ancho, piso, techo]
  const n = pos.length / 3;
  for (const [z, w, y0, y1] of [[0.33, 1.3, -1, 0.9], [0.635, 2.1, -1, 0.8]])
    for (const [x, y] of [[-w, y0], [w, y0], [w * 0.7, y1], [-w * 0.7, y1]]) pos.push(x, y, z), uv.push(x / 5 + 0.5, z);
  for (let q = 0; q < 4; q++) {
    const i = n + q, j = n + ((q + 1) % 4);
    idx.push(i, j, i + 4, j, j + 4, i + 4);
  }
  idx.push(n, n + 2, n + 1, n, n + 3, n + 2, n + 4, n + 5, n + 6, n + 4, n + 6, n + 7);
  return malla(pos, uv, idx);
}

/** El vidrio, colgado del cuerpo (instancia de 0,36 × 0,14 × 0,7 m): una bandeja con los costados metidos. */
export function vidrio() {
  const pos = [], uv = [];
  for (const [s, y] of [[1, 0.5], [0.72, -0.1]]) for (const [x, z] of [[-0.42, -0.36], [0.42, -0.36], [0.36, 0.42], [-0.36, 0.42]]) pos.push(x * s, y, z * s), uv.push(x + 0.5, z + 0.5);
  const idx = [4, 5, 6, 4, 6, 7];
  for (let q = 0; q < 4; q++) idx.push(q, (q + 1) % 4, q + 4, (q + 1) % 4, ((q + 1) % 4) + 4, q + 4);
  return malla(pos, uv, idx);
}
