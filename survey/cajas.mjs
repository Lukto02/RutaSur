// Caja (en el mundo) y triángulos de cada material de un glb: node survey/cajas.mjs archivo.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
const st = new Map();
for (const s of doc.getRoot().listScenes())
  s.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const name = p.getMaterial()?.getName() || "?";
      const e = st.get(name) || { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], n: 0, nodes: new Set() };
      const pos = p.getAttribute("POSITION"), v = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        for (let k = 0; k < 3; k++) {
          const w = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
          e.lo[k] = Math.min(e.lo[k], w); e.hi[k] = Math.max(e.hi[k], w);
        }
      }
      e.n += (p.getIndices()?.getCount() ?? pos.getCount()) / 3;
      e.nodes.add(node.getName());
      st.set(name, e);
    }
  });
for (const [k, e] of st) console.log(k.padEnd(16), String(e.n).padStart(6), e.lo.map((x) => x.toFixed(0)).join(","), "..", e.hi.map((x) => x.toFixed(0)).join(","), [...e.nodes].slice(0, 4).join(" "));
