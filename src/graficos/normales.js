// `computeVertexNormals` de three arma nueve vectores y pasa por getX/setXYZ en cada triángulo. Es de lo que más tarda al armar una celda de
// casas o el suelo de una tesela, con el auto andando. Acá, la misma cuenta y en el mismo orden sobre los arreglos: los números salen
// idénticos, bit por bit (normales.test.js). Se pone una sola vez en el prototipo, así vale para las cincuenta partes que la llaman.
import * as T from "three";

const simple = (a) => a && !a.isInterleavedBufferAttribute && !a.normalized && !a.isFloat16BufferAttribute;
const deThree = T.BufferGeometry.prototype.computeVertexNormals;

export function normales(g) {
  const P = g.attributes.position,
    I = g.index;
  let N = g.attributes.normal;
  // Lo raro (entrelazado, enteros normalizados), como siempre.
  if (!simple(P) || P.itemSize !== 3 || !(P.array instanceof Float32Array)) return deThree.call(g);
  const nueva = !N || N.count !== P.count;
  if (!nueva && (!simple(N) || N.itemSize !== 3 || !(N.array instanceof Float32Array))) return deThree.call(g);
  if (nueva) g.setAttribute("normal", (N = new T.BufferAttribute(new Float32Array(P.count * 3), 3)));
  const p = P.array,
    n = N.array;
  if (!nueva) n.fill(0);
  if (I) {
    const idx = I.array;
    // `<` sobre el índice y no sobre sus triángulos enteros: es lo que hace three, y un índice cortado da NaN en los dos.
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        c = idx[k + 2] * 3,
        bx = p[b],
        by = p[b + 1],
        bz = p[b + 2],
        cx = p[c] - bx,
        cy = p[c + 1] - by,
        cz = p[c + 2] - bz,
        ax = p[a] - bx,
        ay = p[a + 1] - by,
        az = p[a + 2] - bz,
        x = cy * az - cz * ay,
        y = cz * ax - cx * az,
        z = cx * ay - cy * ax;
      // three lee los tres vértices antes de escribir: con uno repetido (un triángulo sin área) queda lo del último.
      const a0 = n[a] + x, a1 = n[a + 1] + y, a2 = n[a + 2] + z,
        b0 = n[b] + x, b1 = n[b + 1] + y, b2 = n[b + 2] + z,
        c0 = n[c] + x, c1 = n[c + 1] + y, c2 = n[c + 2] + z;
      (n[a] = a0), (n[a + 1] = a1), (n[a + 2] = a2);
      (n[b] = b0), (n[b + 1] = b1), (n[b + 2] = b2);
      (n[c] = c0), (n[c + 1] = c1), (n[c + 2] = c2);
    }
  } else
    for (let k = 0; k < p.length; k += 9) {
      const bx = p[k + 3],
        by = p[k + 4],
        bz = p[k + 5],
        cx = p[k + 6] - bx,
        cy = p[k + 7] - by,
        cz = p[k + 8] - bz,
        ax = p[k] - bx,
        ay = p[k + 1] - by,
        az = p[k + 2] - bz;
      n[k] = n[k + 3] = n[k + 6] = cy * az - cz * ay;
      n[k + 1] = n[k + 4] = n[k + 7] = cz * ax - cx * az;
      n[k + 2] = n[k + 5] = n[k + 8] = cx * ay - cy * ax;
    }
  for (let k = 0; k < n.length; k += 3) {
    const x = n[k],
      y = n[k + 1],
      z = n[k + 2],
      s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[k] = x * s;
    n[k + 1] = y * s;
    n[k + 2] = z * s;
  }
  // Las recién hechas no se marcan: nadie las subió todavía, y lo marcado como cambiado no se suelta (soltar.js). Con la marca de three, las
  // normales de todas las casas quedaban para siempre en la memoria.
  if (!nueva) N.needsUpdate = true;
}
T.BufferGeometry.prototype.computeVertexNormals = function () {
  normales(this);
};
export const deAntes = deThree; // para la prueba
