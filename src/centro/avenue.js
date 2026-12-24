import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// El Obelisco: ventanas de la punta y reja del pie. Coordenadas locales: este, arriba, sur.
// Acá había además 36 árboles, 11 columnas, 4 semáforos con sus sendas y carteles y un tránsito aparte (traffic.js), puestos a
// ojo sobre una foto y nunca comparados con las calles: quedaban en el medio de la calzada y encimados con los de verdad.
// Todo eso sale ahora de lo mismo que el resto de la ciudad (OSM, signals.js, furniture.js, city.js).
export function avenue(group, mx, mz) {
  const root = new T.Group();
  root.name = "9 de Julio · Plaza de la República";
  root.position.set(mx, 22, mz);
  group.add(root);
  const parts = [];
  function add(geo, color, x, y, z, angle = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateY(angle);
    g.translate(x, y, z);
    const c = new T.Color(color),
      cols = [];
    for (let j = 0; j < g.attributes.position.count; j++)
      cols.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    parts.push(g);
  }
  const box = (x, y, z, w, h, d, color, angle = 0) =>
    add(new T.BoxGeometry(w, h, d), color, x, y, z, angle);
  for (let i = -1; i <= 1; i += 2) {
    for (let n = -2; n <= 2; n++) {
      box(i * 1.2, 57, n * 0.64, 0.16, 2.1, 0.16, 0x897e71);
    }
    box(i * 2.03, 57, 0, 0.06, 1.6, 0.8, 0x403931);
    box(0, 57, i * 2.03, 0.8, 1.6, 0.06, 0x403931);
  }
  // Low perimeter fence and base
  for (const side of [-1, 1]) {
    for (let j = -7; j <= 7; j++) {
      box(side * 7, 0.6, j, 0.044, 1.2, 0.044, 0x313a37);
      box(j, 0.6, side * 7, 0.044, 1.2, 0.044, 0x313a37);
    }
    for (const y of [0.3, 1.1]) {
      box(side * 7, y, 0, 0.048, 0.04, 14, 0x414f4d);
      box(0, y, side * 7, 14, 0.04, 0.048, 0x414f4d);
    }
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  material.userData.local = true;
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  for (const g of parts) g.dispose();
  return root;
}
