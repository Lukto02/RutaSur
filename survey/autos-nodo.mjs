// Los modelos de public/autos preparados por models.js, en node y sin navegador: para medir geometría (ruedas.test.js, interior.test.js).
//   import { auto } from "./survey/autos-nodo.mjs"; const model = await auto("gol");
// Un lienzo mínimo (rectángulos, copiar imágenes y leer píxeles; las letras de la patente no se dibujan) y un lector de glb
// que arma lo mismo que GLTFLoader para lo que usa `prepare`.
import fs from "node:fs";
import * as T from "three";
import sharp from "sharp";

class Lienzo {
  #w = 1;
  #h = 1;
  data = new Uint8ClampedArray(4);
  get width() {
    return this.#w;
  }
  set width(v) {
    (this.#w = v), (this.data = new Uint8ClampedArray(4 * v * this.#h));
  }
  get height() {
    return this.#h;
  }
  set height(v) {
    (this.#h = v), (this.data = new Uint8ClampedArray(4 * v * this.#w));
  }
  getContext() {
    return (this.ctx ||= new Pincel(this));
  }
}
const nada = () => {};
class Pincel {
  fillStyle = "#000";
  constructor(canvas) {
    this.canvas = canvas;
    for (const k of ["strokeRect", "fillText", "strokeText", "beginPath", "moveTo", "lineTo", "arc", "fill", "stroke", "save", "restore", "closePath", "roundRect"]) this[k] = nada;
  }
  createRadialGradient() {
    return { addColorStop: nada };
  }
  createLinearGradient() {
    return { addColorStop: nada };
  }
  fillRect(x, y, w, h) {
    const c = typeof this.fillStyle === "string" ? new T.Color(this.fillStyle).getHex(T.SRGBColorSpace) : 0,
      { data, width, height } = this.canvas;
    for (let j = Math.max(0, Math.round(y)); j < Math.min(height, Math.round(y + h)); j++)
      for (let i = Math.max(0, Math.round(x)); i < Math.min(width, Math.round(x + w)); i++) data.set([c >> 16, (c >> 8) & 255, c & 255, 255], 4 * (j * width + i));
  }
  drawImage(im, x, y, w = im.width, h = im.height) {
    const { data, width, height } = this.canvas;
    for (let j = 0; j < h && y + j < height; j++)
      for (let i = 0; i < w && x + i < width; i++) {
        const s = 4 * (Math.floor(((j + 0.5) / h) * im.height) * im.width + Math.floor(((i + 0.5) / w) * im.width));
        data.set(im.data.subarray(s, s + 4), 4 * ((y + j) * width + x + i));
      }
  }
  getImageData(x, y, w, h) {
    const { data, width } = this.canvas,
      out = new Uint8ClampedArray(4 * w * h);
    for (let j = 0; j < h; j++) out.set(data.subarray(4 * ((y + j) * width + x), 4 * ((y + j) * width + x + w)), 4 * j * w);
    return { data: out, width: w, height: h };
  }
  putImageData(im, x, y) {
    const { data, width } = this.canvas;
    for (let j = 0; j < im.height; j++) data.set(im.data.subarray(4 * j * im.width, 4 * (j + 1) * im.width), 4 * ((y + j) * width + x));
  }
}
globalThis.document ??= { createElement: () => new Lienzo() };

const TIPO = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array },
  TAM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export async function glb(archivo) {
  const b = fs.readFileSync(archivo),
    n = b.readUInt32LE(12),
    j = JSON.parse(b.subarray(20, 20 + n)),
    bin = b.subarray(28 + n);
  const vista = (i) => {
    const v = j.bufferViews[i];
    return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  };
  const attr = (i) => {
    const a = j.accessors[i],
      C = TIPO[a.componentType],
      k = TAM[a.type],
      v = vista(a.bufferView),
      paso = j.bufferViews[a.bufferView].byteStride || C.BYTES_PER_ELEMENT * k,
      out = new C(a.count * k),
      dv = new DataView(v.buffer, v.byteOffset, v.byteLength),
      lee = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType];
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) out[q * k + c] = dv[lee]((a.byteOffset || 0) + q * paso + c * C.BYTES_PER_ELEMENT, true);
    return new T.BufferAttribute(out, k, !!a.normalized);
  };
  const imagenes = await Promise.all(
    (j.images || []).map(async (im) => {
      const { data, info } = await sharp(vista(im.bufferView)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { data, width: info.width, height: info.height };
    }),
  );
  const texturas = (j.textures || []).map((t) => ({ image: imagenes[t.source ?? t.extensions.EXT_texture_webp.source] }));
  const materiales = j.materials.map((m) => {
    const p = m.pbrMetallicRoughness || {},
      [r, g, a, o] = p.baseColorFactor || [1, 1, 1, 1];
    return { name: m.name || "", color: new T.Color(r, g, a), opacity: o, transparent: m.alphaMode === "BLEND", roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1, map: texturas[p.baseColorTexture?.index] || null, metalnessMap: texturas[p.metallicRoughnessTexture?.index] || null };
  });
  const arma = (i) => {
    const q = j.nodes[i],
      o = new T.Group();
    if (q.matrix) o.applyMatrix4(new T.Matrix4().fromArray(q.matrix));
    if (q.translation) o.position.fromArray(q.translation);
    if (q.rotation) o.quaternion.fromArray(q.rotation);
    if (q.scale) o.scale.fromArray(q.scale);
    if (q.mesh !== undefined)
      for (const p of j.meshes[q.mesh].primitives) {
        if ((p.mode ?? 4) !== 4) continue; // líneas (la Hilux)
        const g = new T.BufferGeometry();
        for (const [de, a] of [["POSITION", "position"], ["NORMAL", "normal"], ["TEXCOORD_0", "uv"]]) if (p.attributes[de] !== undefined) g.setAttribute(a, attr(p.attributes[de]));
        if (p.indices !== undefined) g.setIndex(attr(p.indices));
        o.add(new T.Mesh(g, materiales[p.material]));
      }
    for (const h of q.children || []) o.add(arma(h));
    return o;
  };
  const scene = new T.Group();
  for (const i of j.scenes[j.scene || 0].nodes) scene.add(arma(i));
  return { scene };
}
const listos = new Map();
export function auto(nombre, { lod = false, base = process.env.AUTOS || "public/autos/" } = {}) {
  const k = nombre + lod;
  if (!listos.has(k))
    listos.set(
      k,
      (async () => {
        const { MODELS, prepare } = await import("../src/vehiculos/models.js");
        return prepare(nombre, await glb(`${base}${MODELS[nombre].file || nombre}${lod ? "-lod" : ""}.glb`), MODELS[nombre], lod ? 256 : 2048, lod);
      })(),
    );
  return listos.get(k);
}
export const GARAJE = ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"];
