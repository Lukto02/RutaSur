// Estructura de un glb: nodos (con su caja en el mundo), mallas, triángulos y materiales.
//   node survey/inspeccionar.mjs archivo.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
let total = 0;
function walk(node, depth) {
  const mesh = node.getMesh();
  let tris = 0,
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  const m = node.getWorldMatrix();
  const mats = new Set();
  if (mesh)
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute("POSITION");
      const idx = p.getIndices();
      tris += (idx ? idx.getCount() : pos.getCount()) / 3;
      mats.add(p.getMaterial()?.getName() || "?");
      const v = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const w = [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]);
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], w[k]);
          hi[k] = Math.max(hi[k], w[k]);
        }
      }
    }
  total += tris;
  const box = mesh ? ` [${lo.map((x) => x.toFixed(2))}]..[${hi.map((x) => x.toFixed(2))}] ${tris} tris {${[...mats].join(",")}}` : "";
  console.log(" ".repeat(depth * 2) + (node.getName() || "(nodo)") + box);
  for (const c of node.listChildren()) walk(c, depth + 1);
}
for (const s of root.listScenes()) for (const n of s.listChildren()) walk(n, 0);
console.log("total", total, "tris; materiales:", root.listMaterials().map((m) => `${m.getName()}${m.getBaseColorTexture() ? "(tex)" : ""}`).join(", "));
console.log("texturas:", root.listTextures().map((t) => `${t.getName() || t.getURI()} ${t.getSize()?.join("x")}`).join(", "));
