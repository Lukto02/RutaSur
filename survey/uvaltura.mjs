// Histograma de triángulos por altura (relativa a la caja) y por v (y u) de la textura: para ver qué
// zona de una textura-paleta pinta qué parte del auto. node survey/uvaltura.mjs archivo.glb
import { NodeIO } from "@gltf-transform/core";
const doc = await new NodeIO().read(process.argv[2]);
const rows = new Map();
let lo = Infinity, hi = -Infinity;
const tris = [];
for (const s of doc.getRoot().listScenes())
  s.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute("POSITION"), uv = p.getAttribute("TEXCOORD_0"), idx = p.getIndices();
      const n = idx ? idx.getCount() : pos.getCount();
      for (let i = 0; i < n; i += 3) {
        let y = 0, u = 0, v = 0;
        for (let k = 0; k < 3; k++) {
          const j = idx ? idx.getScalar(i + k) : i + k;
          const a = pos.getElement(j, []), t = uv.getElement(j, []);
          y += (m[1] * a[0] + m[5] * a[1] + m[9] * a[2] + m[13]) / 3;
          u += t[0] / 3; v += t[1] / 3;
        }
        tris.push([y, u, v]);
        lo = Math.min(lo, y); hi = Math.max(hi, y);
      }
    }
  });
for (const [y, u, v] of tris) {
  const yb = Math.min(9, Math.floor(((y - lo) / (hi - lo)) * 10));
  const key = `${yb}|${v < 0.125 ? "fila u" + Math.floor(u * 8) : "v" + Math.floor(v * 10) / 10}`;
  rows.set(key, (rows.get(key) || 0) + 1);
}
for (let yb = 9; yb >= 0; yb--)
  console.log(`altura ${yb}/10:`, [...rows].filter(([k]) => k.startsWith(yb + "|")).sort().map(([k, n]) => `${k.split("|")[1]}=${n}`).join(" "));
