// Posición en el mundo (pose de reposo) de los huesos de un glb con piel, filtrados por nombre:
//   node survey/huesos-pos.mjs archivo.glb "Thigh|Calf|Foot|Head"
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
const re = new RegExp(process.argv[3] || ".");
for (const s of doc.getRoot().listSkins())
  for (const j of s.listJoints()) {
    if (!re.test(j.getName())) continue;
    const m = j.getWorldMatrix();
    console.log(j.getName().padEnd(34), [m[12], m[13], m[14]].map((x) => x.toFixed(3).padStart(7)).join(" "), "padre:", j.getParentNode()?.getName());
  }
