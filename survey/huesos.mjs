// Nodos, pieles, huesos y animaciones de un glb: node survey/huesos.mjs archivo.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
const root = doc.getRoot();
console.log("pieles:", root.listSkins().length, "animaciones:", root.listAnimations().map((a) => a.getName()).join(", "));
for (const s of root.listSkins()) console.log("huesos:", s.listJoints().map((j) => j.getName()).join(", "));
for (const m of root.listMaterials()) console.log("material", m.getName(), m.getBaseColorFactor().map((x) => x.toFixed(2)).join(","), m.getBaseColorTexture() ? "con textura " + m.getBaseColorTexture().getSize()?.join("x") : "sin textura");
const walk = (n, d) => {
  console.log("  ".repeat(d) + n.getName(), n.getTranslation().map((x) => x.toFixed(2)).join(","), n.getMesh() ? "[malla]" : "", n.getSkin() ? "[piel]" : "");
  for (const c of n.listChildren()) if (d < 6) walk(c, d + 1);
};
for (const s of root.listScenes()) for (const n of s.listChildren()) walk(n, 0);
