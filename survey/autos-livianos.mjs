// Los livianos del tránsito, sacados de los completos ya pulidos: node survey/autos-livianos.mjs [nombres...] [BASE=public/autos] [SALIDA=public/autos]
// Lee <BASE>/<n>.glb (survey/autos-pulir.mjs) y deja <SALIDA>/<n>-lod.glb. Antes salían del modelo crudo, material por material y sin normales:
// cada pieza se achicaba por su cuenta (rendijas blancas entre chapa y molduras) y la chapa quedaba en facetas.
//   1. las ruedas del modelo pasan a un cilindro (models.js pone las suyas): ese presupuesto va a la carrocería;
//   2. todo lo demás se simplifica junto, midiendo también normales, uv y material: los bordes entre materiales se mueven a la par;
//   3. quedan las normales del pulido, así una cara grande sigue curva; y las juntas de puertas, con menos tramos y más anchas.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier as Simple } from "meshoptimizer";
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { LIVIANOS } from "./autos-ajustes.mjs";
import { caras as carasVistas } from "./autos-denso.mjs";
const E = process.env,
  BASE = E.BASE || "public/autos",
  SALIDA = E.SALIDA || "public/autos",
  nombres = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await Simple.ready;
for (const n of nombres.length ? nombres : Object.keys(LIVIANOS)) {
  const A = LIVIANOS[n],
    doc = await io.read(`${BASE}/${n}.glb`),
    root = doc.getRoot(),
    mats = root.listMaterials(),
    prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  let tris = [];
  const cintas = [];
  for (const p of prims) {
    const m = mats.indexOf(p.getMaterial()),
      junta = mats[m]?.getName() === "junta",
      pos = p.getAttribute("POSITION"),
      nor = p.getAttribute("NORMAL"),
      uv = p.getAttribute("TEXCOORD_0"),
      idx = p.getIndices(),
      N = idx ? idx.getCount() : pos.getCount();
    for (let i = 0; i + 2 < N; i += 3) {
      const c = { m, p: [], n: [], uv: [] };
      for (let k = 0; k < 3; k++) {
        const j = idx ? idx.getScalar(i + k) : i + k;
        c.p.push(pos.getElement(j, [])), c.n.push(nor.getElement(j, [])), c.uv.push(uv ? uv.getElement(j, []) : [0, 0]);
      }
      (junta ? cintas : tris).push(c);
    }
  }
  const antes = tris.length + cintas.length;
  if (A.saca) tris = tris.filter((c) => !A.saca(c.p, mats[c.m].getName()));
  // 1. Ruedas: las piezas sueltas de abajo, en las cuatro esquinas (la cuenta de splitWheels, models.js).
  const cajas = [];
  if (A.ruedas !== false) {
    const padre = tris.map((_, i) => i),
      raiz = (i) => {
        while (padre[i] !== i) i = padre[i] = padre[padre[i]];
        return i;
      },
      de = new Map();
    tris.forEach((c, t) => c.p.forEach((p) => {
      const k = p.map((v) => Math.round(v * 2000)).join();
      de.has(k) ? (padre[raiz(t)] = raiz(de.get(k))) : de.set(k, t);
    }));
    const piezas = new Map();
    tris.forEach((c, t) => (piezas.get(raiz(t)) || piezas.set(raiz(t), []).get(raiz(t))).push(t));
    let W = 0,
      L = 0;
    for (const c of tris) for (const p of c.p) (W = Math.max(W, Math.abs(p[0]))), (L = Math.max(L, Math.abs(p[2])));
    const fuera = new Set(),
      esquinas = [[], [], [], []];
    for (const l of piezas.values()) {
      const lo = [9, 9, 9],
        hi = [-9, -9, -9];
      for (const t of l) for (const p of tris[t].p) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], p[k])), (hi[k] = Math.max(hi[k], p[k]));
      const cx = (lo[0] + hi[0]) / 2,
        cz = (lo[2] + hi[2]) / 2;
      if (hi[1] > 0.9 || hi[2] - lo[2] > 0.9 || hi[0] - lo[0] > 0.45 || Math.abs(cx) < W - 0.5 || Math.abs(cz) < 2 * L * 0.18 || lo[1] > 0.25) continue;
      esquinas[(cx > 0 ? 1 : 0) + (cz > 0 ? 2 : 0)].push({ l, lo, hi });
    }
    if (esquinas.every((e) => e.length))
      for (const e of esquinas) {
        const lo = [9, 9, 9],
          hi = [-9, -9, -9];
        for (const q of e) {
          for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], q.lo[k])), (hi[k] = Math.max(hi[k], q.hi[k]));
          for (const t of q.l) fuera.add(t);
        }
        cajas.push({ lo, hi, m: tris[e.sort((a, b) => b.l.length - a.l.length)[0].l[0]].m });
      }
    tris = tris.filter((_, t) => !fuera.has(t));
  }
  // visto: los que traen chapa con espesor (pliegues, marcos, el revés) gastaban ahí la mitad. Queda lo que se ve dando la vuelta.
  if (A.visto) {
    const { ve } = carasVistas({ n: tris.length, P: Float32Array.from(tris.flatMap((c) => c.p.flat())), N: Float32Array.from(tris.flatMap((c) => c.n.flat())) }, A.visto, 1500);
    tris = tris.filter((_, t) => ve[t] > 6);
  }
  // 2. Todo junto. Un vértice por posición, normal, uv y material.
  const V = new Map(),
    P = [],
    Q = [],
    M = [],
    I = [];
  for (const c of tris)
    for (let k = 0; k < 3; k++) {
      const q = c.p[k].map((v) => Math.round(v * 1e5)).join() + "|" + c.n[k].map((v) => Math.round(v * 60)).join() + "|" + c.uv[k].map((v) => Math.round(v * 4096)).join() + "|" + c.m;
      let i = V.get(q);
      if (i === undefined) V.set(q, (i = M.length)), P.push(...c.p[k]), Q.push(...c.n[k], ...c.uv[k], 0), M.push(c.m);
      I.push(i);
    }
  // Lo que se ve mucho (ópticas) aguanta más: su material pesa.
  const pos = new Float32Array(P),
    atr = new Float32Array(Q),
    uvPeso = A.uv ?? 0.4;
  let quedan = new Uint32Array(I),
    error = 0;
  for (const e of [0.002, 0.004, 0.008, 0.014, 0.025]) {
    const [r, er] = Simple.simplifyWithAttributes(new Uint32Array(I), pos, 3, atr, 6, [A.normal ?? 0.35, A.normal ?? 0.35, A.normal ?? 0.35, uvPeso, uvPeso, 0], null, 3 * A.tris, e, A.modo || ["Prune"]);
    (quedan = r), (error = er);
    if (r.length <= 3 * A.tris * 1.03) break;
  }
  const caras = new Map(),
    pone = (m, p, nn, u) => {
      const g = caras.get(m) || caras.set(m, { P: [], N: [], U: [] }).get(m);
      g.P.push(...p), g.N.push(...nn), g.U.push(...u);
    };
  for (let i = 0; i < quedan.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const j = quedan[i + k];
      pone(M[quedan[i]], pos.subarray(3 * j, 3 * j + 3), atr.subarray(6 * j, 6 * j + 3), atr.subarray(6 * j + 3, 6 * j + 5));
    }
  for (const { lo, hi, m } of cajas) {
    // Catorce lados: sólo dicen dónde va la rueda, y con menos de 300 vértices models.js la toma por una pieza suelta (collect).
    const y = (lo[1] + hi[1]) / 2,
      z = (lo[2] + hi[2]) / 2,
      r = (hi[1] - lo[1]) / 2,
      s = 14,
      en = (k, x) => [x, y + r * Math.sin((k / s) * 2 * Math.PI), z + r * Math.cos((k / s) * 2 * Math.PI)];
    for (let k = 0; k < s; k++)
      for (const [a, b, c] of [[en(k, lo[0]), en(k, hi[0]), en(k + 1, hi[0])], [en(k, lo[0]), en(k + 1, hi[0]), en(k + 1, lo[0])]]) for (const q of [a, b, c]) pone(m, q, [0, (q[1] - y) / r, (q[2] - z) / r], [0, 0]);
  }
  // 3. Las cintas vienen de a dos triángulos por tramo (a, b, c) (c, b, d): se juntan los tramos derechos.
  const J = mats.findIndex((m) => m.getName() === "junta");
  let previo = null,
    rayas = 0;
  const igual = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-4,
    cierra = () => {
      if (!previo) return;
      const { a, b, c, d, na, nd } = previo,
        ancho = (x, y) => [0, 1, 2].map((k) => (x[k] + y[k]) / 2 + (x[k] - y[k]) * 0.7),
        [A1, B1, C1, D1] = [ancho(a, b), ancho(b, a), ancho(c, d), ancho(d, c)];
      for (const [q, nn] of [[A1, na], [B1, na], [C1, nd], [C1, nd], [B1, na], [D1, nd]]) pone(J, q, nn, [0, 0]);
      rayas += 2;
      previo = null;
    };
  for (let i = 0; i + 1 < cintas.length; i += 2) {
    const [a, b, c] = cintas[i].p,
      d = cintas[i + 1].p[2],
      na = cintas[i].n[0],
      nd = cintas[i + 1].n[2],
      dir = [0, 1, 2].map((k) => c[k] - a[k]),
      l = Math.hypot(...dir) || 1;
    const u = dir.map((v) => v / l);
    if (previo && igual(previo.c, a) && u[0] * previo.u[0] + u[1] * previo.u[1] + u[2] * previo.u[2] > 0.993 && na[0] * previo.na[0] + na[1] * previo.na[1] + na[2] * previo.na[2] > 0.99) Object.assign(previo, { c, d, nd });
    else cierra(), (previo = { a, b, c, d, na, nd, u });
  }
  cierra();
  for (const nodo of root.listNodes()) nodo.dispose();
  for (const m of root.listMeshes()) m.dispose();
  const buf = root.listBuffers()[0] || doc.createBuffer(),
    malla = doc.createMesh(n),
    ac = (a, t) => doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf);
  for (const [m, g] of caras) {
    const prim = doc.createPrimitive().setAttribute("POSITION", ac(g.P, "VEC3")).setAttribute("NORMAL", ac(g.N, "VEC3")).setMaterial(mats[m]);
    if (mats[m].getBaseColorTexture()) prim.setAttribute("TEXCOORD_0", ac(g.U, "VEC2"));
    malla.addPrimitive(prim);
  }
  root.listScenes()[0].addChild(doc.createNode(n).setMesh(malla));
  await doc.transform(weld(), dedup({ propertyTypes: ["Accessor", "Texture"] }), prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 88 }));
  const bin = await io.writeBinary(doc);
  writeFileSync(`${SALIDA}/${n}-lod.glb`, bin);
  console.log(n.padEnd(9), antes, "→", quedan.length / 3, "+", rayas, "juntas, error", (error * Simple.getScale(pos, 3) * 1000).toFixed(0), "mm,", Math.round(bin.length / 1024), "KB");
}
