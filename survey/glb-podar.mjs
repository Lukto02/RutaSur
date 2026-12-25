// Saca de los .glb lo que el juego baja y nunca mira: `prepare` (models.js) usa de cada material sólo el dibujo de color, y los de las motos traían
// además relieve, aspereza y brillo. Y las cinco texturas de la persona, iguales en los seis pilotos, pasan a un archivo suelto que baja una vez.
// No vuelve a comprimir nada: lo que queda son los mismos bytes.   node survey/glb-podar.mjs salida archivo.glb ...
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";
const [salida, ...archivos] = process.argv.slice(2);
mkdirSync(salida, { recursive: true });
const leidos = archivos.map((f) => {
  const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  return { f, b, j, trozo: (k) => { const v = j.bufferViews[k]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); } };
});
const huella = (d) => createHash("sha1").update(d).digest("hex").slice(0, 10);
const fuente = (j, t) => j.textures[t.index].extensions?.EXT_texture_webp?.source ?? j.textures[t.index].source;
const color = (j) => (j.materials || []).map((m) => m.pbrMetallicRoughness?.baseColorTexture).filter(Boolean);
// Las que se repiten entre archivos, sueltas.
const veces = new Map();
for (const { j, trozo } of leidos) for (const s of new Set(color(j).map((t) => fuente(j, t)))) if (j.images[s].bufferView !== undefined) { const h = huella(trozo(j.images[s].bufferView)); veces.set(h, (veces.get(h) || 0) + 1); }
for (const { f, b, j, trozo } of leidos) {
  for (const m of j.materials || []) {
    delete m.normalTexture, delete m.occlusionTexture, delete m.pbrMetallicRoughness?.metallicRoughnessTexture;
    const s = m.extensions?.KHR_materials_specular;
    if (s) delete s.specularTexture, delete s.specularColorTexture;
  }
  for (const m of j.meshes) for (const p of m.primitives) delete p.attributes.TANGENT; // sólo sirven para el relieve
  // Texturas e imágenes que quedaron sin nadie.
  const usadas = color(j), tex = [...new Set(usadas.map((t) => t.index))].sort((a, z) => a - z), img = [...new Set(tex.map((k) => fuente(j, { index: k })))].sort((a, z) => a - z);
  for (const t of new Set(usadas)) t.index = tex.indexOf(t.index);
  j.textures = tex.map((k) => {
    const t = j.textures[k], w = t.extensions?.EXT_texture_webp;
    if (w) w.source = img.indexOf(w.source);
    if (t.source !== undefined) t.source = img.indexOf(t.source);
    return t;
  });
  j.images = img.map((k) => j.images[k]);
  for (const i of j.images) {
    if (i.bufferView === undefined) continue;
    const d = trozo(i.bufferView), h = huella(d);
    if (veces.get(h) < 2) continue;
    i.uri = `comun-${h}.${i.mimeType.split("/")[1]}`;
    writeFileSync(join(salida, i.uri), d);
    delete i.bufferView; // `mimeType` queda: con uri es opcional y vale
  }
  if (!j.images.length) delete j.images, delete j.textures;
  // Los accesorios que ya no nombra nadie (los pilotos guardaban unos mil del esqueleto con que se los sentó).
  delete j.animations; // el juego lee la escena quieta
  const piezas = j.meshes.flatMap((m) => m.primitives), acc = new Set(piezas.flatMap((p) => [p.indices, ...Object.values(p.attributes), ...(p.targets || []).flatMap(Object.values)]).concat((j.skins || []).map((q) => q.inverseBindMatrices)).filter((k) => k !== undefined)), orden = [...acc].sort((a, z) => a - z), nuevo = (k) => orden.indexOf(k);
  for (const p of piezas) {
    if (p.indices !== undefined) p.indices = nuevo(p.indices);
    for (const o of [p.attributes, ...(p.targets || [])]) for (const k in o) o[k] = nuevo(o[k]);
  }
  for (const q of j.skins || []) if (q.inverseBindMatrices !== undefined) q.inverseBindMatrices = nuevo(q.inverseBindMatrices);
  j.accessors = orden.map((k) => j.accessors[k]);
  // Los tramos del binario que se siguen usando, en su orden.
  const quedan = [...new Set([...(j.images || []).map((i) => i.bufferView), ...j.accessors.flatMap((a) => [a.bufferView, a.sparse?.indices.bufferView, a.sparse?.values.bufferView])].filter((k) => k !== undefined))].sort((a, z) => a - z);
  if (JSON.stringify(j).includes('"KHR_draco') || JSON.stringify(j).includes('"EXT_meshopt')) throw new Error(f + ": comprimido, no contemplado");
  const partes = [];
  let largo = 0;
  const vistas = quedan.map((k) => {
    const d = trozo(k), v = { ...j.bufferViews[k], byteOffset: largo };
    partes.push(d, Buffer.alloc((4 - (d.length % 4)) % 4));
    largo += d.length + ((4 - (d.length % 4)) % 4);
    return v;
  });
  for (const i of j.images || []) if (i.bufferView !== undefined) i.bufferView = quedan.indexOf(i.bufferView);
  for (const a of j.accessors) {
    if (a.bufferView !== undefined) a.bufferView = quedan.indexOf(a.bufferView);
    if (a.sparse) (a.sparse.indices.bufferView = quedan.indexOf(a.sparse.indices.bufferView)), (a.sparse.values.bufferView = quedan.indexOf(a.sparse.values.bufferView));
  }
  j.bufferViews = vistas;
  j.buffers = [{ byteLength: largo }];
  let texto = Buffer.from(JSON.stringify(j));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cab = (n, tipo) => { const h = Buffer.alloc(8); h.writeUInt32LE(n, 0), h.writeUInt32LE(tipo, 4); return h; }, total = Buffer.alloc(12);
  total.write("glTF", 0), total.writeUInt32LE(2, 4), total.writeUInt32LE(28 + texto.length + largo, 8);
  writeFileSync(join(salida, basename(f)), Buffer.concat([total, cab(texto.length, 0x4e4f534a), texto, cab(largo, 0x004e4942), ...partes]));
  console.log(basename(f), b.length, "->", 28 + texto.length + largo, "· atributos:", [...new Set(j.meshes.flatMap((m) => m.primitives.flatMap((p) => Object.keys(p.attributes))))].join(","));
}
