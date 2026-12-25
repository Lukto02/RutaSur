// Mira un glb cualquiera sin navegador ni placa (sirve para los de millones de triángulos): node survey/autos-mira.mjs modelo.glb salida.jpg [vistas] [opciones]
// vistas: t34,lado,atras34,frente,cola,arriba,abajo o rumbo:alto en grados (0:0 es de frente). Opciones: solo=expresión, sin=expresión (materiales),
// yaw=180 (la trompa al revés), ancho=900, zoom=1, en=x,y,z (en partes del largo, desde el medio del piso), material=1 (un color por material), por=nodo.
// También es la biblioteca de survey/autos-denso.mjs: `lee` y `dibuja`.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import sharp from "sharp";
import { pathToFileURL } from "node:url";

/** Todos los triángulos de un glb, en el mundo: { n, P (9 por cara), N, U (6), M (material), O (nodo), mats, nodos }. */
export async function lee(archivo, { fuera = () => false } = {}) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
    doc = await io.read(archivo),
    root = doc.getRoot(),
    mats = root.listMaterials(),
    prims = [],
    nodos = [];
  let n = 0;
  for (const nodo of root.listNodes()) {
    const malla = nodo.getMesh();
    if (!malla) continue;
    for (const p of malla.listPrimitives()) {
      if (p.getMode() !== 4 || fuera(p.getMaterial()?.getName() || "", nodo)) continue;
      const c = Math.floor((p.getIndices() ?? p.getAttribute("POSITION")).getCount() / 3);
      prims.push({ p, m: nodo.getWorldMatrix(), c, o: nodos.length });
      n += c;
    }
    nodos.push(nodo.getName());
  }
  const P = new Float32Array(9 * n), N = new Float32Array(9 * n), U = new Float32Array(6 * n), M = new Int16Array(n), O = new Uint16Array(n);
  let t = 0;
  for (const { p, m, c, o } of prims) {
    const pos = p.getAttribute("POSITION"), nor = p.getAttribute("NORMAL"), uv = p.getAttribute("TEXCOORD_0"), idx = p.getIndices(),
      im = mats.indexOf(p.getMaterial()), v = [0, 0, 0];
    for (let i = 0; i < 3 * c; i++) {
      const j = idx ? idx.getScalar(i) : i, k = 9 * t + i * 3;
      pos.getElement(j, v);
      for (let a = 0; a < 3; a++) P[k + a] = m[a] * v[0] + m[4 + a] * v[1] + m[8 + a] * v[2] + m[12 + a];
      if (nor) {
        nor.getElement(j, v);
        const q = [0, 1, 2].map((a) => m[a] * v[0] + m[4 + a] * v[1] + m[8 + a] * v[2]), l = Math.hypot(...q) || 1;
        for (let a = 0; a < 3; a++) N[k + a] = q[a] / l;
      }
      if (uv) uv.getElement(j, v), (U[6 * t + 2 * i] = v[0]), (U[6 * t + 2 * i + 1] = v[1]);
    }
    M.fill(im, t, t + c), O.fill(o, t, t + c);
    t += c;
  }
  return { n, P, N, U, M, O, mats, nodos, doc, io };
}

/** Color lineal, metal, aspereza, opacidad y textura de cada material. */
export async function pintura(mats) {
  return Promise.all(mats.map(async (m) => {
    const t = m.getBaseColorTexture(), px = t && (await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
    return { nombre: m.getName(), c: m.getBaseColorFactor(), metal: m.getMetallicFactor(), rug: m.getRoughnessFactor(), vidrio: m.getAlphaMode() === "BLEND" && m.getBaseColorFactor()[3] < 0.95, px: px && { d: px.data, w: px.info.width, h: px.info.height } };
  }));
}

/**
 * Una vista en perspectiva, con luz de cielo y de sol y un reflejo de estudio, para juzgar la forma. T: lo que da `lee`, con la trompa a +z y en
 * metros. Devuelve { rgb, id } (id: la cara de cada píxel, -1 el fondo).
 */
export function dibuja(T, mats, { rumbo = 35, alto = 12, w = 900, h = 560, zoom = 1, en = null, largo = 4, material = false, vidrio = true } = {}) {
  const R = (rumbo * Math.PI) / 180, A = (alto * Math.PI) / 180,
    D = [Math.sin(R) * Math.cos(A), Math.sin(A), Math.cos(R) * Math.cos(A)], X = [Math.cos(R), 0, -Math.sin(R)],
    Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]],
    dist = 2.6 * largo, foco = (dist * Math.min(w / (1.12 * largo), h / (0.62 * largo))) * zoom,
    C = en ? [en[0] * largo, en[1] * largo, en[2] * largo] : [0, 0.17 * largo, 0],
    Z = new Float32Array(w * h).fill(-1e9), rgb = new Float32Array(3 * w * h), id = new Int32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = 0.62 - (0.25 * y) / h, k = 3 * (y * w + x); rgb[k] = rgb[k + 1] = g; rgb[k + 2] = g * 1.03; }
  const sol = [0.45, 0.8, 0.4], q = new Float64Array(9), clase = (i) => { let s = (i * 2654435761) >>> 0; return [0, 1, 2].map((k) => 0.2 + 0.75 * (((s >>> (8 * k)) & 255) / 255)); };
  const capa = (f, deVidrio) => {
    for (let k = 0; k < 3; k++) {
      const a = T.P[9 * f + 3 * k] - C[0], b = T.P[9 * f + 3 * k + 1] - C[1], c = T.P[9 * f + 3 * k + 2] - C[2],
        z = a * D[0] + b * D[1] + c * D[2], s = foco / (dist - z);
      q[3 * k] = w / 2 + (a * X[0] + b * X[1] + c * X[2]) * s;
      q[3 * k + 1] = h / 2 - (a * Y[0] + b * Y[1] + c * Y[2]) * s;
      q[3 * k + 2] = z;
    }
    const area = (q[3] - q[0]) * (q[7] - q[1]) - (q[4] - q[1]) * (q[6] - q[0]);
    if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.ceil(Math.min(q[0], q[3], q[6]) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(q[0], q[3], q[6]) - 0.5)),
      y0 = Math.max(0, Math.ceil(Math.min(q[1], q[4], q[7]) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(q[1], q[4], q[7]) - 0.5));
    if (x0 > x1 || y0 > y1) return;
    const m = mats[T.M[f]];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((x + 0.5 - q[0]) * (q[7] - q[1]) - (y + 0.5 - q[1]) * (q[6] - q[0])) / area, v = ((q[3] - q[0]) * (y + 0.5 - q[1]) - (q[4] - q[1]) * (x + 0.5 - q[0])) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = q[2] + u * (q[5] - q[2]) + v * (q[8] - q[2]), i = y * w + x;
      if (z <= Z[i]) continue;
      if (!deVidrio) (Z[i] = z), (id[i] = f);
      const e = 1 - u - v, nn = [0, 1, 2].map((a) => e * T.N[9 * f + a] + u * T.N[9 * f + 3 + a] + v * T.N[9 * f + 6 + a]);
      let l = Math.hypot(...nn) || 1, d = nn[0] * D[0] + nn[1] * D[1] + nn[2] * D[2];
      if (d < 0) (l = -l), (d = -d);
      const [a, b, c] = nn.map((k) => k / l);
      d /= Math.abs(l);
      let col = m?.c || [1, 0, 1];
      if (material) col = clase(T.M[f] + 3);
      else if (m?.px) {
        const tu = e * T.U[6 * f] + u * T.U[6 * f + 2] + v * T.U[6 * f + 4], tv = e * T.U[6 * f + 1] + u * T.U[6 * f + 3] + v * T.U[6 * f + 5],
          px = m.px, j = 4 * (Math.min(px.h - 1, Math.floor((tv - Math.floor(tv)) * px.h)) * px.w + Math.min(px.w - 1, Math.floor((tu - Math.floor(tu)) * px.w)));
        col = [0, 1, 2].map((k) => col[k] * Math.pow(px.d[j + k] / 255, 2.2));
      }
      const luz = 0.42 + 0.3 * b + 0.75 * Math.max(0, a * sol[0] + b * sol[1] + c * sol[2]),
        // El reflejo: cielo claro arriba y piso oscuro, con el horizonte marcado. Ahí se ven los pozos y las facetas.
        ry = 2 * d * b - D[1], esp = ry > 0.02 ? 0.85 - 0.4 * ry : 0.16, F = material ? 0 : 0.05 + 0.75 * Math.pow(1 - d, 4) + 0.6 * (m?.metal || 0) * (1 - (m?.rug ?? 0.5)),
        op = deVidrio ? 0.45 : 1;
      for (let k = 0; k < 3; k++) rgb[3 * i + k] = rgb[3 * i + k] * (1 - op) + op * (col[k] * luz * (1 - 0.5 * F) + F * esp * (m?.metal > 0.6 ? 0.4 + col[k] : 1));
    }
  };
  for (let f = 0; f < T.n; f++) if (!(vidrio && mats[T.M[f]]?.vidrio)) capa(f, false);
  if (vidrio) for (let f = 0; f < T.n; f++) if (mats[T.M[f]]?.vidrio) capa(f, true);
  return { rgb, id, w, h };
}
export const imagen = ({ rgb, w, h }) => sharp(Buffer.from(Uint8Array.from(rgb, (v) => 255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2))), { raw: { width: w, height: h, channels: 3 } });

/** A metros, con el largo sobre z, la trompa a +z (yaw, en grados, como en MODELS), centrado y apoyado. */
export function acomoda(T, { L = 4, yaw = 0 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < T.P.length; i++) (lo[i % 3] = Math.min(lo[i % 3], T.P[i])), (hi[i % 3] = Math.max(hi[i % 3], T.P[i]));
  const gira = hi[0] - lo[0] > hi[2] - lo[2], k = L / Math.max(hi[0] - lo[0], hi[2] - lo[2]), s = yaw === 180 ? -1 : 1, c = lo.map((v, i) => (v + hi[i]) / 2);
  for (const [A, mueve] of [[T.P, true], [T.N, false]])
    for (let i = 0; i < A.length; i += 3) {
      let x = A[i], y = A[i + 1], z = A[i + 2];
      if (mueve) (x = (x - c[0]) * k), (y = (y - lo[1]) * k), (z = (z - c[2]) * k);
      if (gira) [x, z] = [z, -x];
      (A[i] = s * x), (A[i + 1] = y), (A[i + 2] = s * z);
    }
  return T;
}
const VISTAS = { t34: [35, 12], lado: [90, 3], lado2: [-90, 3], atras34: [145, 14], frente: [0, 4], cola: [180, 4], arriba: [0.01, 89], abajo: [35, -35] };
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [archivo, salida, vistas = "t34,lado,atras34,frente", ...mas] = process.argv.slice(2),
    o = Object.fromEntries(mas.map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)])),
    solo = o.solo && new RegExp(o.solo), sin = o.sin && new RegExp(o.sin),
    todo = await lee(archivo, { fuera: () => false }), mats = await pintura(todo.mats), ancho = +(o.ancho || 900), hh = Math.round(ancho * 0.6);
  acomoda(todo, { yaw: +(o.yaw || 0) });
  if (solo || sin || o.por) for (let f = 0; f < todo.n; f++) { const m = mats[todo.M[f]]?.nombre || ""; if ((solo && !solo.test(m)) || (sin && sin.test(m)) || (o.por && !new RegExp(o.por).test(todo.nodos[todo.O[f]]))) todo.P.fill(0, 9 * f, 9 * f + 9); }
  const partes = [];
  for (const v of vistas.split(",")) {
    const [r, a] = VISTAS[v] || v.split(":").map(Number);
    partes.push(await imagen(dibuja(todo, mats, { rumbo: r, alto: a, w: ancho, h: hh, zoom: +(o.zoom || 1), en: o.en && o.en.split(",").map(Number), material: !!o.material, vidrio: o.vidrio !== "0" })).png().toBuffer());
  }
  const col = partes.length > 1 ? 2 : 1, fil = Math.ceil(partes.length / col);
  await sharp({ create: { width: ancho * col, height: hh * fil, channels: 3, background: "#222" } }).composite(partes.map((input, i) => ({ input, left: (i % col) * ancho, top: Math.floor(i / col) * hh }))).jpeg({ quality: 90 }).toFile(salida);
  console.log(archivo, todo.n, "triángulos →", salida);
}
