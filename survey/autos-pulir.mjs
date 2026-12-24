// Pasa los modelos completos por survey/pulir.mjs: node survey/autos-pulir.mjs [--mirar] [nombres...]
// Lee survey/cache/sketchfab/<n>/model.glb (el original, no el achicado) y deja public/autos/<n>.glb. --mirar: sólo el informe.
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress, weld } from "@gltf-transform/functions";
import sharp from "sharp";
import * as T from "three";
import { writeFileSync } from "node:fs";
import { juntas, pulir } from "./pulir.mjs";
import { AUTOS } from "./autos-ajustes.mjs";
const args = process.argv.slice(2),
  mirar = args.includes("--mirar"),
  nombres = args.filter((a) => !a.startsWith("--")),
  CACHE = process.env.CACHE || "survey/cache/sketchfab",
  SALIDA = process.env.SALIDA || "public/autos";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const n of nombres.length ? nombres : Object.keys(AUTOS)) {
  const A = AUTOS[n],
    doc = await io.read(`${CACHE}/${A.de || n}/model.glb`),
    root = doc.getRoot(),
    mats = root.listMaterials();
  let tris = [];
  for (const nodo of root.listNodes()) {
    const malla = nodo.getMesh();
    if (!malla) continue;
    const M = new T.Matrix4().fromArray(nodo.getWorldMatrix()),
      MN = new T.Matrix3().getNormalMatrix(M),
      v = new T.Vector3();
    for (const p of malla.listPrimitives()) {
      if (p.getMode() !== 4) continue;
      const mat = p.getMaterial();
      if (A.fuera?.test(mat?.getName() || "")) continue;
      const pos = p.getAttribute("POSITION"),
        nor = p.getAttribute("NORMAL"),
        uv = p.getAttribute("TEXCOORD_0"),
        idx = p.getIndices(),
        cuantos = idx ? idx.getCount() : pos.getCount(),
        e = [0, 0, 0],
        t = [0, 0];
      for (let i = 0; i + 2 < cuantos; i += 3) {
        const c = { p: [], uv: [], n: [], m: mats.indexOf(mat) };
        for (let k = 0; k < 3; k++) {
          const j = idx ? idx.getScalar(i + k) : i + k;
          pos.getElement(j, e);
          c.p.push(v.fromArray(e).applyMatrix4(M).toArray());
          if (nor) nor.getElement(j, e), c.n.push(v.fromArray(e).applyMatrix3(MN).toArray());
          uv ? uv.getElement(j, t) : (t[0] = t[1] = 0);
          c.uv.push(t[0], t[1]);
        }
        tris.push(c);
      }
    }
  }
  // A metros y con el largo sobre z (la trompa y el alto fino los pone models.js).
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  // Una pieza suelta a varios metros (el Gol trae un plano) no cuenta y no va: con todo junto en una malla, models.js ya no la puede apartar.
  for (let k = 0; k < 3; k++) {
    const v = Float64Array.from(tris.flatMap((c) => [c.p[0][k], c.p[1][k], c.p[2][k]])).sort(),
      a = v[Math.floor(v.length * 0.002)],
      b = v[Math.floor(v.length * 0.998)],
      s = (b - a) * 0.12;
    tris = tris.filter((c) => c.p.every((p) => p[k] > a - s && p[k] < b + s));
  }
  for (const c of tris) for (const p of c.p) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], p[k])), (hi[k] = Math.max(hi[k], p[k]));
  const gira = hi[0] - lo[0] > hi[2] - lo[2],
    esc = A.L / Math.max(hi[0] - lo[0], hi[2] - lo[2]),
    cx = (lo[0] + hi[0]) / 2,
    cz = (lo[2] + hi[2]) / 2;
  if (gira) for (const c of tris) c.n = c.n.map(([x, y, z]) => [z, y, -x]);
  for (const c of tris)
    c.p = c.p.map(([x, y, z]) => {
      const a = (x - cx) * esc,
        b = (z - cz) * esc;
      return gira ? [b, (y - lo[1]) * esc, -a] : [a, (y - lo[1]) * esc, b];
    });
  const nombre = (m) => mats[m]?.getName() || "";
  if (A.saca) tris = tris.filter((c) => !A.saca(c.p, nombre(c.m)));
  const r = pulir(tris, {
      ...A,
      // La tapa de un faro deja ver lo de adentro; los vidrios de la cabina no (el interior lo pone interior.js).
      deja: (c, P) => c.m >= 0 && (mats[c.m].getAlphaMode() === "BLEND" || /glass/i.test(nombre(c.m))) && P[c.v[0]][1] < (A.cintura || 0.85),
      puede: A.quietos ? (m) => !A.quietos.test(nombre(m)) : undefined,
      separa: (a, b) => /glass|window|vidrio/i.test(nombre(a)) !== /glass|window|vidrio/i.test(nombre(b)),
    });
  console.log(n.padEnd(8), JSON.stringify(r.informe));
  if (mirar) continue;
  // Las juntas están escritas en las medidas del juego (la trompa a +z, después de yaw y tall de MODELS).
  const s = A.yaw ? -1 : 1,
    alto = (y) => y / (A.alto || 1),
    trazos = (A.juntas || []).map((t) => ({ ...t, solo: t.solo && t.solo * s, de: s < 0 ? { atras: "adelante", adelante: "atras" }[t.de] || t.de : t.de, p: t.p.map(([a, b]) => (t.de === "lado" ? [a * s, alto(b)] : t.de === "arriba" ? [a, b * s] : [a, alto(b)])) })),
    lineas = juntas(r.P, r.C, r.N, trazos, { sirve: (c) => !/glass|window/i.test(nombre(c.m)) });
  if (lineas.length) console.log("   juntas:", lineas.length, "triángulos");
  // De vuelta a glTF: un nodo, una primitiva por material.
  for (const nodo of root.listNodes()) nodo.dispose();
  for (const m of root.listMeshes()) m.dispose();
  for (const a of root.listAnimations()) a.dispose();
  for (const s of root.listSkins()) s.dispose();
  const buf = root.listBuffers()[0] || doc.createBuffer(),
    malla = doc.createMesh(n);
  const todos = root.listMaterials();
  for (const m of new Set(r.C.map((c) => c.m))) {
    const P = [],
      N = [],
      U = [];
    r.C.forEach((c, f) => {
      if (c.m !== m) return;
      for (let k = 0; k < 3; k++) P.push(...r.P[c.v[k]]), N.push(...r.N[3 * f + k]), U.push(c.uv[2 * k], c.uv[2 * k + 1]);
    });
    const ac = (a, t) => doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf);
    const prim = doc.createPrimitive().setAttribute("POSITION", ac(P, "VEC3")).setAttribute("NORMAL", ac(N, "VEC3")).setMaterial(todos[m] || null);
    if (todos[m]?.getBaseColorTexture()) prim.setAttribute("TEXCOORD_0", ac(U, "VEC2"));
    malla.addPrimitive(prim);
  }
  if (lineas.length) {
    const ac = (k) => doc.createAccessor().setType("VEC3").setArray(new Float32Array(lineas.flatMap((t) => t[k].flat()))).setBuffer(buf);
    malla.addPrimitive(doc.createPrimitive().setAttribute("POSITION", ac("p")).setAttribute("NORMAL", ac("n")).setMaterial(doc.createMaterial("junta").setBaseColorFactor([0.012, 0.012, 0.014, 1]).setRoughnessFactor(0.93).setMetallicFactor(0)));
  }
  root.listScenes()[0].addChild(doc.createNode(n).setMesh(malla));
  await doc.transform(weld(), dedup({ propertyTypes: ["Accessor", "Texture"] }), prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024], quality: 88 }));
  const bin = await io.writeBinary(doc);
  writeFileSync(`${SALIDA}/${n}.glb`, bin);
  console.log("  ", Math.round(bin.length / 1024), "KB");
}
