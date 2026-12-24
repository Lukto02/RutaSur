// Prepara los modelos de Sketchfab (survey/cache/sketchfab/<n>/model.glb) para el juego:
//   node survey/autos.mjs [nombres...]
// Deja public/autos/<n>.glb (hasta ~20 mil triángulos, para el auto propio y los de cerca) y
// public/autos/<n>-lod.glb (~5 mil, para estacionados y tránsito), más creditos.json con autor,
// licencia y enlace de cada uno (CC-BY: hay que nombrarlos). La orientación, la escala y la pintura
// las resuelve models.js al cargarlos.
// Es sólo el primer paso: después van survey/autos-pulir.mjs y survey/autos-livianos.mjs, que pisan los dos glb (correr éste solo deja el auto facetado).
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, flatten, join, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import sharp from "sharp";
import { MeshoptSimplifier } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";

const NAMES = process.argv.slice(2).length ? process.argv.slice(2) : ["gol", "r12", "hilux", "p208", "corolla", "uno", "ka", "furgon", "p504", "o405"];
// De qué carpeta de survey/cache/sketchfab sale cada uno cuando no se llama igual, y materiales que no van (el motor
// y el interior de la Doblò eran 46 mil de sus 76 mil triángulos y no se ven).
const SRC = { furgon: "doblo", r12: "r12b" };
const DROP = { furgon: /^(CAR_AND_ENGINE_PARTS|MATTE_GREY)/ };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

function count(doc) {
  let n = 0;
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  return n;
}

// Simplifica hasta quedar cerca de `target` triángulos: baja la proporción y sube el error permitido
// de a poco (con un error chico meshopt se frena en los bordes de las UV y de los materiales).
// Sin normales (lod): los modelos facetados o venidos de Collada traen una normal por cara, weld no
// une nada y meshopt no tiene aristas que colapsar (la Hilux y el 208 no bajaban de 16 mil). models.js
// rehace las normales con toCreasedNormals.
async function reduce(file, target, normals = true, drop = null) {
  const doc = await io.read(file);
  if (drop) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (drop.test(p.getMaterial()?.getName() || "")) p.dispose();
  if (!normals) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("NORMAL", null);
  // La Hilux viene en cientos de mallas chicas que meshopt simplifica de a una: en el lod se juntan
  // (las ruedas las vuelve a separar models.js por componentes conectadas).
  // dedup sin materiales: juntaba los negros de la Hilux (chapa, cubiertas y burletes) en uno y
  // models.js ya no podía pintar sólo la chapa.
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), ...(normals ? [] : [flatten(), join({ keepNamed: false })]), weld());
  const start = count(doc);
  if (start <= target) {
    await doc.transform(prune());
    return { doc, start, end: start };
  }
  let best = doc;
  for (const error of [0.0005, 0.001, 0.002, 0.004, 0.008, 0.012]) {
    const d = await io.readBinary(await io.writeBinary(doc));
    await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: target / start, error, lockBorder: false }), prune());
    best = d;
    if (count(d) <= target * 1.15) break;
  }
  return { doc: best, start, end: count(best) };
}

const credits = {};
for (const n of NAMES) {
  const src = `survey/cache/sketchfab/${SRC[n] || n}/model.glb`;
  // El colectivo pierde los paneles de los costados si se simplifica sin normales y con las mallas
  // juntas (son láminas abiertas pegadas a las del interior): ése va con normales.
  for (const [suffix, target, normals] of [["", 20000, true], ["-lod", { o405: 9000, p208: 4200, ka: 4200, hilux: 4600 }[n] || 5000, n === "o405"]]) {
    const { doc, start, end } = await reduce(src, target, normals, DROP[n]);
    // Texturas a WebP de 1024 px (512 en el lod): el Uno traía varias de 1024 en PNG y pesaba 13 MB.
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: "webp", resize: suffix ? [512, 512] : [1024, 1024], quality: 88 }));
    const out = `public/autos/${n}${suffix}.glb`;
    writeFileSync(out, await io.writeBinary(doc));
    console.log(out.padEnd(28), start, "→", end, "triángulos");
  }
  credits[n] = JSON.parse(readFileSync(`survey/cache/sketchfab/${SRC[n] || n}/credito.json`, "utf8"));
}
let old = {};
try {
  old = JSON.parse(readFileSync("public/autos/creditos.json", "utf8"));
} catch {}
writeFileSync("public/autos/creditos.json", JSON.stringify({ ...old, ...credits }, null, 2));
await import("./creditos-autos.mjs");
