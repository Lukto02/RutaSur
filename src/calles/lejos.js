// Las formas de lejos de lo que más se repite en la calle: semáforos y columnas de luz (de cerca, semaforo.js y columna-luz.js). Mismo alto,
// mismos colores y la misma silueta, con menos caras: a 80 m una visera mide un punto o dos. Las cambia `Cercanas` (graficos/instancing.js).
// La luz prendida del semáforo y el vidrio de las columnas son otras mallas y no cambian con la distancia.
// El brazo de la columna no está: con la curva entera sólo se le sacaba un tercio de sus 30 triángulos.
import * as T from "three";
import { ALTO } from "./columna-luz.js";
import { cabezal, CAJA, PASO, poste } from "./semaforo.js";

const una = (f) => {
  let g;
  return () => (g ??= f());
};
function malla(pos, col) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// El color sale de la de cerca: si allá cambia el amarillo, acá también.
const colorDe = (g, v) => [0, 1, 2].map((k) => g.attributes.color.array[v * 3 + k]);

/**
 * El frente en una sola cara y cada visera en dos. Los tres cuerpos quedan: de atrás, que es como se ve la mitad de los semáforos, entre
 * uno y otro se ve el cielo, y a 75 m (survey/lejos-salto.mjs, 9 de Julio) un bloque liso se notaba al cambiar.
 */
export const cabezalLejos = una(() => {
  const amarillo = colorDe(cabezal(), 0),
    pos = [],
    cara = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d),
    [W, H, D] = CAJA,
    x = 0.155,
    z = 0.13,
    h = PASO * 1.5 - 0.008,
    c = PASO / 2 - 0.008;
  cara([-x, -h, z], [x, -h, z], [x, h, z], [-x, h, z]);
  for (const m of [-1, 0, 1]) {
    const y = m * PASO,
      f = [[-x, y - c, z], [x, y - c, z], [x, y + c, z], [-x, y + c, z]],
      t = [[-x * 0.72, y - c * 0.8, -z], [x * 0.72, y - c * 0.8, -z], [x * 0.72, y + c * 0.8, -z], [-x * 0.72, y + c * 0.8, -z]];
    cara(t[1], t[0], t[3], t[2]);
    for (let k = 0; k < 4; k++) cara(t[k], t[(k + 1) % 4], f[(k + 1) % 4], f[k]);
    const punta = (g) => {
        const a = (g * Math.PI) / 180,
          largo = 0.07 + 0.13 * (0.5 + 0.5 * Math.sin(a)),
          [u, v] = [Math.cos(a) * 0.124, m * PASO + Math.sin(a) * 0.124];
        return [[u, v, z], [u, v, z + largo]];
      },
      [a, b, d] = [-35, 90, 215].map(punta);
    cara(a[0], b[0], b[1], a[1]);
    cara(b[0], d[0], d[1], b[1]);
  }
  for (let k = 0; k < pos.length; k += 3) (pos[k] /= W), (pos[k + 1] /= H), (pos[k + 2] /= D);
  return malla(pos, Array.from({ length: pos.length / 3 }, () => amarillo).flat());
});

/** El poste a franjas, de cuatro caras en vez de ocho; un poco más de radio, para que de lejos tape lo mismo. */
export const posteLejos = una(() => {
  const g = poste(),
    p = g.attributes.position.array,
    pos = [],
    col = [],
    R = 0.0595;
  // Las franjas, como las tiene el de cerca: [desde, hasta, color].
  const franjas = new Map();
  for (let v = 0; v < p.length / 3; v += 6) franjas.set(p[v * 3 + 1], [p[v * 3 + 1], p[(v + 1) * 3 + 1], colorDe(g, v)]);
  for (const [a, b, color] of franjas.values())
    for (let k = 0; k < 4; k++) {
      const q = (n, y) => [Math.cos((n / 4) * 2 * Math.PI) * R, y, Math.sin((n / 4) * 2 * Math.PI) * R];
      pos.push(...q(k, a), ...q(k, b), ...q(k + 1, b), ...q(k, a), ...q(k + 1, b), ...q(k + 1, a));
      for (let n = 0; n < 6; n++) col.push(...color);
    }
  return malla(pos, col);
});

/** La columna de luz: tres caras y un solo quiebre. */
export const columnaLejos = una(() => new T.LatheGeometry([[0, 0.147], [1.48, 0.1], [ALTO, 0.057]].map(([y, r]) => new T.Vector2(r, y / ALTO - 0.5)), 3));
