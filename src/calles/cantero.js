// Canteros de los árboles de vereda: el cuadrado de tierra con su cordoncito de hormigón. Ver README, "Cuadras argentinas".
import * as T from "three";
import { zonedInstances } from "../graficos/instancing.js";

let geometria, material;
// 1 m de lado, 6 cm sobre la baldosa; el eje x va a lo largo de la vereda.
function armar() {
  const p = [],
    n = [],
    c = [],
    q = (a, b, d, e, normal, color) => {
      const k = new T.Color(color);
      for (const v of [a, b, d, a, d, e]) p.push(...v), n.push(...normal), c.push(k.r, k.g, k.b);
    };
  const R = 0.5,
    r = 0.41,
    H = 0.06,
    B = 0xa5a094;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    // Esquinas del lado que mira a (dx, dz), en sentido antihorario visto de arriba.
    const at = (l, s, y) => [dx * l + dz * s, y, dz * l - dx * s];
    q(at(R, -R, -0.12), at(R, R, -0.12), at(R, R, H), at(R, -R, H), [dx, 0, dz], 0x8f8b81);
    q(at(R, -R, H), at(R, R, H), at(r, r, H), at(r, -r, H), [0, 1, 0], B);
  }
  q([-r, H - 0.025, r], [r, H - 0.025, r], [r, H - 0.025, -r], [-r, H - 0.025, -r], [0, 1, 0], 0x4b3f31);
  geometria = new T.BufferGeometry();
  geometria.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geometria.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
  geometria.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, name: "cantero" });
}

/** lista: [x, y, z, dx, dz] con la y de la baldosa y el rumbo de la calle. */
export function canteros(group, lista) {
  if (!lista.length) return [];
  if (!geometria) armar();
  const m = new T.Matrix4(),
    out = lista.map(([x, y, z, dx, dz]) => new T.Matrix4().makeRotationY(Math.atan2(-dz, dx)).premultiply(m.makeTranslation(x, y, z)));
  const mallas = zonedInstances(group, geometria, material, out, { shadow: false, receive: true, cell: 256, far: 110, min: 40 });
  for (const q of mallas) q.userData.shared = true; // la geometría es de todas las teselas
  return mallas;
}
