// Materiales de un glb: color base, aspereza/metal, textura y rango de UV de sus primitivas, y área.
//   node survey/materiales.mjs archivo.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
const stats = new Map();
for (const mesh of doc.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    const m = p.getMaterial();
    const s = stats.get(m) || { area: 0, uv: [Infinity, Infinity, -Infinity, -Infinity], tris: 0 };
    const pos = p.getAttribute("POSITION"),
      uv = p.getAttribute("TEXCOORD_0"),
      idx = p.getIndices();
    const n = idx ? idx.getCount() : pos.getCount();
    const a = [], b = [], c = [];
    for (let i = 0; i < n; i += 3) {
      const ia = idx ? idx.getScalar(i) : i, ib = idx ? idx.getScalar(i + 1) : i + 1, ic = idx ? idx.getScalar(i + 2) : i + 2;
      pos.getElement(ia, a); pos.getElement(ib, b); pos.getElement(ic, c);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      s.area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      s.tris++;
    }
    if (uv) for (let i = 0; i < uv.getCount(); i++) { const t = uv.getElement(i, []); s.uv[0] = Math.min(s.uv[0], t[0]); s.uv[1] = Math.min(s.uv[1], t[1]); s.uv[2] = Math.max(s.uv[2], t[0]); s.uv[3] = Math.max(s.uv[3], t[1]); }
    stats.set(m, s);
  }
const total = [...stats.values()].reduce((x, s) => x + s.area, 0);
for (const [m, s] of [...stats].sort((x, y) => y[1].area - x[1].area)) {
  const col = m?.getBaseColorFactor().map((v) => v.toFixed(2)).join(",");
  const tex = m?.getBaseColorTexture();
  console.log(`${(m?.getName() || "?").padEnd(28)} área ${((100 * s.area) / total).toFixed(1).padStart(5)}%  ${String(s.tris).padStart(6)} tris  color ${col}  r${m?.getRoughnessFactor().toFixed(2)} m${m?.getMetallicFactor().toFixed(2)} ${m?.getAlphaMode()} ${tex ? "tex " + tex.getSize()?.join("x") : ""} uv ${s.uv.map((v) => (isFinite(v) ? v.toFixed(2) : "-")).join(",")}`);
}
