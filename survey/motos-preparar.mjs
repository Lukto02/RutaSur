// Prepara las motos y el motociclista de Sketchfab (survey/cache/sketchfab/<n>/model.glb) para el juego:
//   node survey/motos-preparar.mjs [nombres...]
// Deja public/motos/<n>.glb (~10 mil triángulos) y <n>-lod.glb (~2,5 mil, el del tránsito), más los
// créditos en public/autos/creditos.json. Orientación, escala y pintura las resuelve motos.js (con
// `prepare` de models.js).
// - Saca las piezas que no son de la moto: el plano «ground» de 29 km de moto125 y las mallas planas o de
//   ≤ 12 triángulos mucho más grandes que el resto.
// - El motociclista (biker80) viene con piel en pose T: se sienta rotando huesos en ejes del mundo
//   alrededor de su articulación (sin depender de los ejes locales del rig) y se hornea la pose en una
//   malla sin esqueleto. Dos poses: «piloto» (manos en el manubrio) y «acompanante» (manos en los muslos).
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, flatten, join, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import sharp from "sharp";
import { MeshoptSimplifier } from "meshoptimizer";
import * as T from "three";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { MOTOS as MOTOS_JS } from "../src/vehiculos/motos.js";

// moto125 no baja de 35 mil triángulos (viene de Collada con cada cara suelta: weld no une nada y meshopt
// no tiene aristas que colapsar): la naked es la FZ16.
// Las motos salen de MOTOS de motos.js (archivo, largo, yaw y asiento, que el piloto necesita para llegar a
// los puños): primero las motos y después un piloto por tipo y el acompañante.
const MOTOS = Object.values(MOTOS_JS).map((c) => c.file);
const NAMES = process.argv.slice(2).length ? process.argv.slice(2) : [...MOTOS, ...Object.keys(MOTOS_JS).map((t) => "piloto-" + t), "acompanante"];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
mkdirSync("public/motos", { recursive: true });

function count(doc) {
  let n = 0;
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  return n;
}

// Caja en el mundo de cada primitiva (nodos sin piel).
function primBoxes(doc) {
  const out = [];
  for (const s of doc.getRoot().listScenes())
    s.traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      const m = new T.Matrix4().fromArray(node.getWorldMatrix());
      for (const p of mesh.listPrimitives()) {
        const pos = p.getAttribute("POSITION"),
          v = [],
          box = new T.Box3(),
          q = new T.Vector3();
        for (let i = 0; i < pos.getCount(); i++) box.expandByPoint(q.fromArray(pos.getElement(i, v)).applyMatrix4(m));
        out.push({ p, box, tris: (p.getIndices()?.getCount() ?? pos.getCount()) / 3 });
      }
    });
  return out;
}

// Fuera el piso y las cajas que envuelven todo.
function clean(doc) {
  const list = primBoxes(doc);
  const sizes = list.map(({ box }) => box.getSize(new T.Vector3()));
  const big = sizes.map((s) => Math.max(s.x, s.z)).sort((a, b) => a - b);
  const med = big[Math.floor(big.length / 2)];
  list.forEach(({ p, tris }, i) => {
    const s = sizes[i],
      L = Math.max(s.x, s.y, s.z);
    const flat = s.y < 0.02 * Math.max(s.x, s.z);
    if ((flat && L > 3 * med) || (tris <= 12 && L > 3 * med) || /ground|floor|shadow|^Root$/i.test(p.getMaterial()?.getName() || "")) {
      console.log("  fuera:", p.getMaterial()?.getName(), tris, "triángulos");
      p.dispose();
    }
  });
}

// Huesos de biker80 (Character Creator). Ejes del mundo del modelo: y arriba, mira a +z, +x su izquierda.
// Rotación positiva alrededor de x lleva +y hacia +z (inclina hacia adelante) y -y hacia -z.
const B = (s) => `CC_Base_${s}`;
const POSES = {
  piloto: [
    [B("Waist"), "x", 16],
    [B("L_Thigh"), "x", -78],
    [B("R_Thigh"), "x", -78],
    [B("L_Thigh"), "y", -10],
    [B("R_Thigh"), "y", 10],
    [B("L_Calf"), "x", 72],
    [B("R_Calf"), "x", 72],
    // Brazos adelante; el resto lo hace `grip` (IK hasta los puños de cada moto).
    [B("L_Upperarm"), "y", -74],
    [B("R_Upperarm"), "y", 74],
  ],
  acompanante: [
    [B("Waist"), "x", 4],
    [B("L_Thigh"), "x", -72],
    [B("R_Thigh"), "x", -72],
    [B("L_Thigh"), "y", -12],
    [B("R_Thigh"), "y", 12],
    [B("L_Calf"), "x", 62],
    [B("R_Calf"), "x", 62],
    // Brazos abajo; `grip` los lleva a la cintura del piloto.
    [B("L_Upperarm"), "z", -72],
    [B("R_Upperarm"), "z", 72],
  ],
};
// piloto-<tipo> (uno por moto, cada una con su manubrio) y acompanante.
const poseOf = (n) => POSES[n.split("-")[0]];
const RIDER_K = 1.75 / 1.39; // el de motos.js
const AXES = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };

// Hornea la pose en el lugar: posiciones y normales en el mundo, sin piel, sin esqueleto, sin animaciones.
function bake(doc, pose, hold) {
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const ibm = skin.getInverseBindMatrices();
  const S = joints.map((j, i) => new T.Matrix4().fromArray(j.getWorldMatrix()).multiply(new T.Matrix4().fromArray(ibm.getElement(i, []))));
  const rest = new Map(joints.map((j) => [j, new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(j.getWorldMatrix()))]));
  const P = new Map(joints.map((j) => [j, new T.Matrix4()]));
  const byName = new Map(joints.map((j) => [j.getName().replace(/_\d+$/, ""), j]));
  const bone = (name) => byName.get(name) || (() => { throw new Error("no hay hueso " + name); })();
  const at = (name) => rest.get(bone(name)).clone().applyMatrix4(P.get(bone(name)));
  // Gira el hueso y todos sus hijos con la rotación q alrededor de su articulación (ya movida).
  const turn = (name, q) => {
    const pivot = at(name);
    const M = new T.Matrix4()
      .makeTranslation(pivot.x, pivot.y, pivot.z)
      .multiply(new T.Matrix4().makeRotationFromQuaternion(q))
      .multiply(new T.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    const walk = (n) => {
      if (P.has(n)) P.get(n).premultiply(M);
      for (const c of n.listChildren()) walk(c);
    };
    walk(bone(name));
  };
  for (const [name, axis, deg] of pose) turn(name, new T.Quaternion().setFromAxisAngle(AXES[axis], (deg * Math.PI) / 180));
  const meshes = [];
  for (const node of root.listNodes()) if (node.getMesh() && node.getSkin()) meshes.push(node.getMesh());
  if (hold) grip(hold, { at, turn, P, bone, box: posedBox(meshes, joints.map((j, i) => P.get(j).clone().multiply(S[i]))) });
  const F = joints.map((j, i) => P.get(j).clone().multiply(S[i]));
  const scene = root.listScenes()[0];
  const done = new Set();
  const v = new T.Vector3(),
    n = new T.Vector3(),
    acc = new T.Vector3(),
    accN = new T.Vector3(),
    nm = new T.Matrix3();
  for (const mesh of meshes) {
    for (const p of mesh.listPrimitives()) {
      for (const t of p.listTargets()) t.dispose();
      const pos = p.getAttribute("POSITION"),
        nor = p.getAttribute("NORMAL"),
        J = p.getAttribute("JOINTS_0"),
        W = p.getAttribute("WEIGHTS_0");
      if (done.has(pos)) continue;
      done.add(pos);
      const out = new Float32Array(pos.getCount() * 3),
        outN = nor ? new Float32Array(nor.getCount() * 3) : null;
      const j4 = [],
        w4 = [],
        e = [];
      for (let i = 0; i < pos.getCount(); i++) {
        J.getElement(i, j4);
        W.getElement(i, w4);
        v.fromArray(pos.getElement(i, e));
        if (nor) n.fromArray(nor.getElement(i, e));
        acc.set(0, 0, 0);
        accN.set(0, 0, 0);
        for (let k = 0; k < 4; k++) {
          if (!w4[k]) continue;
          acc.addScaledVector(v.clone().applyMatrix4(F[j4[k]]), w4[k]);
          if (nor) accN.addScaledVector(n.clone().applyMatrix3(nm.setFromMatrix4(F[j4[k]])), w4[k]);
        }
        acc.toArray(out, 3 * i);
        if (nor) accN.normalize().toArray(outN, 3 * i);
      }
      pos.setArray(out);
      if (nor) nor.setArray(outN);
      p.setAttribute("JOINTS_0", null);
      p.setAttribute("WEIGHTS_0", null);
    }
    mesh.setWeights([]);
  }
  // Escena nueva: un nodo por malla, sin transformaciones.
  for (const c of scene.listChildren()) scene.removeChild(c);
  for (const mesh of meshes) scene.addChild(doc.createNode(mesh.getName()).setMesh(mesh));
  for (const a of root.listAnimations()) a.dispose();
  for (const s of root.listSkins()) s.dispose();
}

// Caja de la malla en la pose (piel aplicada con las matrices F), para pasar de coordenadas de motos.js a
// las del modelo.
function posedBox(meshes, F) {
  const box = new T.Box3(),
    v = new T.Vector3(),
    acc = new T.Vector3(),
    j4 = [],
    w4 = [],
    e = [];
  for (const mesh of meshes)
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute("POSITION"),
        J = p.getAttribute("JOINTS_0"),
        W = p.getAttribute("WEIGHTS_0");
      for (let i = 0; i < pos.getCount(); i++) {
        J.getElement(i, j4);
        W.getElement(i, w4);
        v.fromArray(pos.getElement(i, e));
        acc.set(0, 0, 0);
        for (let k = 0; k < 4; k++) if (w4[k]) acc.addScaledVector(v.clone().applyMatrix4(F[j4[k]]), w4[k]);
        box.expandByPoint(acc);
      }
    }
  return box;
}

// Rotación que lleva el marco (dirección, palma) de la mano al marco pedido.
function frameRot(d0, p0, d1, p1) {
  const basis = (d, p) => {
    const x = d.clone().normalize(),
      y = p.clone().sub(x.clone().multiplyScalar(p.dot(x))).normalize();
    return new T.Matrix4().makeBasis(x, y, x.clone().cross(y));
  };
  const m = basis(d1, p1).multiply(basis(d0, p0).transpose());
  return new T.Quaternion().setFromRotationMatrix(m);
}

// Manos que agarran: IK de dos huesos (hombro → codo → muñeca) con el codo hacia `pole`, después la mano
// girada con la palma hacia `palm` y los dedos cerrados alrededor del puño (`curl`: 1 = puño cerrado).
// En la pose T de biker80 el brazo va por +x (izquierdo) con la palma para abajo (-y). hold.seat es el
// asiento de motos.js: `seated` lleva el punto (0, 0,42, espalda + 0,2) del modelo ahí, escalado por
// RIDER_K, así que un punto de motos.js se pasa al modelo con la caja de la pose.
function grip(hold, { at, turn, P, bone, box }) {
  const toSrc = (w) =>
    new T.Vector3((box.min.x + box.max.x) / 2 + w.x / RIDER_K, box.min.y + (w.y - hold.seat[1] + 0.42) / RIDER_K, box.min.z + (w.z - hold.seat[0] + 0.2) / RIDER_K);
  // Con los brazos de biker80 no se llega a los puños desde la pose de base (de 4 a 20 cm cortos): el
  // torso se inclina de a 2° (hasta 24° más) mientras falte. La caja de la pose casi no cambia (la espalda
  // de abajo y las botas quedan donde están).
  const short = () =>
    Math.max(
      ...hold.hands.map((h) => {
        const S0 = at(B(`${h.side}_Upperarm`)),
          goal = toSrc(h.to);
        const reach = at(B(`${h.side}_Forearm`)).distanceTo(S0) + at(B(`${h.side}_Hand`)).distanceTo(at(B(`${h.side}_Forearm`)));
        return goal.distanceTo(S0) - 0.07 - reach;
      }),
    );
  let lean = 0;
  while (short() > 0.005 && lean < 24) {
    turn(B("Spine01"), new T.Quaternion().setFromAxisAngle(AXES.x, (2 * Math.PI) / 180));
    lean += 2;
  }
  if (lean) console.log("  inclinado", lean, "° más:", hold.name);
  for (const h of hold.hands) {
    const s = h.side,
      U = B(`${s}_Upperarm`),
      Fo = B(`${s}_Forearm`),
      H = B(`${s}_Hand`);
    const goal = toSrc(h.to),
      S0 = at(U),
      E0 = at(Fo),
      W0 = at(H);
    const a = E0.distanceTo(S0),
      b = W0.distanceTo(E0);
    // Muñeca: 7 cm (del modelo) antes del puño, viniendo desde el hombro.
    const Tw = goal.clone().addScaledVector(goal.clone().sub(S0).normalize(), -0.07);
    const dv = Tw.clone().sub(S0);
    if (dv.length() > a + b) console.log("  no llega:", hold.name, s, ((dv.length() - a - b) * RIDER_K).toFixed(3), "m");
    const d = T.MathUtils.clamp(dv.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    const u = dv.normalize();
    const x = (a * a - b * b + d * d) / (2 * d),
      hgt = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = h.pole.clone().sub(u.clone().multiplyScalar(h.pole.dot(u))).normalize();
    const E1 = S0.clone().addScaledVector(u, x).addScaledVector(pole, hgt);
    turn(U, new T.Quaternion().setFromUnitVectors(E0.clone().sub(S0).normalize(), E1.clone().sub(S0).normalize()));
    const W1 = at(H),
      reach = S0.clone().addScaledVector(u, d);
    turn(Fo, new T.Quaternion().setFromUnitVectors(W1.clone().sub(E1).normalize(), reach.clone().sub(E1).normalize()));
    // Mano: sigue al antebrazo, apenas doblada hacia la palma.
    const fore = reach.clone().sub(E1).normalize();
    const dirT = fore.clone().addScaledVector(h.palm, 0.25).normalize();
    const palmT = h.palm.clone().sub(dirT.clone().multiplyScalar(h.palm.dot(dirT))).normalize();
    const dirNow = at(B(`${s}_Mid1`)).sub(at(H)).normalize();
    const palmNow = new T.Vector3(0, -1, 0).transformDirection(P.get(bone(H)));
    turn(H, frameRot(dirNow, palmNow, dirT, palmT));
    // Dedos: girar alrededor de dirección × palma lleva la punta hacia la palma.
    const k = dirT.clone().cross(palmT).normalize();
    for (const f of ["Index", "Mid", "Ring", "Pinky"])
      for (const [j, deg] of [
        [1, 55],
        [2, 70],
        [3, 45],
      ])
        turn(B(`${s}_${f}${j}`), new T.Quaternion().setFromAxisAngle(k, (deg * h.curl * Math.PI) / 180));
    turn(B(`${s}_Thumb1`), new T.Quaternion().setFromAxisAngle(dirT, ((s === "L" ? 1 : -1) * 25 * h.curl * Math.PI) / 180));
  }
}

// A qué se agarra cada motociclista. piloto-<tipo>: a los puños de esa moto (motos.js), con la palma para
// abajo y un poco hacia adentro y los codos afuera y abajo. acompanante: a la cintura del piloto (de su
// asiento, que motos.js pone 0,34 m detrás y 6 cm más arriba: la cintura queda 0,27 adelante y 0,16
// arriba), con la palma hacia adentro.
async function holdFor(n) {
  const L = (side) => (side > 0 ? "L" : "R");
  if (n === "acompanante")
    return {
      name: n,
      seat: [0, 0],
      hands: [1, -1].map((side) => ({ side: L(side), to: new T.Vector3(0.16 * side, 0.16, 0.27), palm: new T.Vector3(-side, 0, 0), pole: new T.Vector3(side, -1, -0.5), curl: 0.6 })),
    };
  const type = n.split("-")[1];
  if (!type) return null;
  const cfg = MOTOS_JS[type];
  const g = gripsOf(await motoVertices(cfg), cfg.seat[1]);
  console.log("  puños de", type, g.map((v) => v.toArray().map((c) => c.toFixed(2)).join(", ")).join(" | "));
  return {
    name: n,
    seat: cfg.seat,
    hands: g.map((to, i) => {
      const side = i ? -1 : 1;
      return { side: L(side), to, palm: new T.Vector3(-0.35 * side, -1, 0).normalize(), pole: new T.Vector3(side, -0.8, -0.3), curl: 1 };
    }),
  };
}

async function reduce(doc, target, normals) {
  if (!normals) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("NORMAL", null);
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), ...(normals ? [] : [flatten(), join({ keepNamed: false })]), weld(), prune());
  const start = count(doc);
  if (start <= target) return { doc, start, end: start };
  const hard = !normals && start > 4 * target;
  if (hard) await islands(doc, 0.88);
  let best = doc;
  for (const error of [0.0005, 0.001, 0.002, 0.004, 0.008, 0.016, 0.03, 0.06]) {
    const d = await io.readBinary(await io.writeBinary(doc));
    await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: target / start, error, lockBorder: false }), prune());
    best = d;
    if (process.env.ERRORES) console.log("  error", error, count(d));
    if (count(d) <= target * 1.15) break;
  }
  if (hard) await islands(best);
  return { doc: best, start, end: count(best) };
}

// En el lod, meshopt se come los vástagos finos de los espejos y deja las cabezas (y restos de otras
// piezas chicas) flotando como esquirlas sobre la moto. Islas = triángulos unidos por vértices en la
// misma posición. Fuera las de menos de ISLA triángulos que no tocan (con un margen del 2 % del alto)
// la caja de ninguna isla grande: lo chico metido en el cuerpo (bulones, aletas) queda.
// Con `top` (antes de simplificar): fuera las cabezas de los espejos: islas enteras por encima del manubrio
// (lo más alto de las islas que cruzan el medio de la moto) que no cruzan el
// medio. Si no, la FZ16 conservaba las carcasas negras (tocan la caja del manubrio y quedaban flotando
// sobre un vástago comido). Cortar sólo por alto (88 %) se llevaba el manubrio entero de la Cub, que es
// lo más alto de la moto, y los puños.
const ISLA = 60;
async function islands(doc, top) {
  const all = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const mw = new T.Matrix4().fromArray(node.getWorldMatrix());
    for (const p of mesh.listPrimitives()) {
      const idx = p.getIndices(),
        pos = p.getAttribute("POSITION");
      if (!idx) continue;
      const parent = new Int32Array(pos.getCount()).map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      const key = new Map(),
        v = [];
      for (let i = 0; i < pos.getCount(); i++) {
        const k = pos.getElement(i, v).map((c) => Math.round(c * 1e4)).join(",");
        if (key.has(k)) parent[find(i)] = find(key.get(k));
        else key.set(k, i);
      }
      const ix = idx.getArray();
      // El vástago colapsado queda como astillas (triángulos de alto < 3 % de su lado mayor) que siguen
      // uniendo la cabeza del espejo al manubrio: no cuentan para unir islas.
      const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
      const sliver = (t) => {
        a.fromArray(pos.getElement(ix[t], v));
        b.fromArray(pos.getElement(ix[t + 1], v));
        c.fromArray(pos.getElement(ix[t + 2], v));
        const e = Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a));
        return e === 0 || new T.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).length() / e < 0.03;
      };
      const thin = [];
      for (let t = 0; t < ix.length; t += 3) {
        thin.push(sliver(t));
        if (thin[t / 3]) continue;
        parent[find(ix[t + 1])] = find(ix[t]);
        parent[find(ix[t + 2])] = find(ix[t]);
      }
      const isl = new Map();
      for (let t = 0; t < ix.length; t += 3) {
        if (thin[t / 3]) continue;
        const r = find(ix[t]);
        if (!isl.has(r)) isl.set(r, { n: 0, box: new T.Box3() });
        const e = isl.get(r);
        e.n++;
        for (let k = 0; k < 3; k++) e.box.expandByPoint(a.fromArray(pos.getElement(ix[t + k], v)).applyMatrix4(mw));
      }
      all.push({ idx, ix, find, thin, isl });
    }
  }
  const boxes = all.flatMap(({ isl }) => [...isl.values()]);
  const whole = boxes.reduce((b, e) => b.union(e.box), new T.Box3());
  const H = whole.getSize(new T.Vector3()).y;
  const ws = whole.getSize(new T.Vector3()),
    lat = ws.x < ws.z ? "x" : "z",
    mid = (whole.min[lat] + whole.max[lat]) / 2;
  const crosses = (b) => b.min[lat] < mid && b.max[lat] > mid;
  const bar = Math.max(whole.min.y + 0.6 * H, ...boxes.filter((e) => crosses(e.box)).map((e) => e.box.max.y));
  if (top) console.log("  manubrio a", ((bar - whole.min.y) / H).toFixed(2), "del alto");
  for (const e of boxes)
    if (top) e.ok = crosses(e.box) || e.box.min.y < bar - 0.01 * H;
    else e.ok = e.n >= ISLA || boxes.some((o) => o.n >= ISLA && o.box.intersectsBox(e.box.clone().expandByScalar(0.02 * H)));
  for (const { idx, ix, find, thin, isl } of all) {
    const ok = (i) => isl.get(find(i))?.ok;
    const keep = [];
    let cut = 0;
    for (let t = 0; t < ix.length; t += 3)
      if (thin[t / 3] ? ok(ix[t]) && ok(ix[t + 1]) && ok(ix[t + 2]) : ok(ix[t])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
      else cut++;
    if (cut) console.log(top ? "  espejos:" : "  islas sueltas:", cut, "triángulos de", ix.length / 3);
    idx.setArray(new ix.constructor(keep));
  }
  await doc.transform(prune());
}

// Vértices de una moto ya preparada (public/motos/<file>-lod.glb) en las coordenadas de motos.js, como
// las deja `prepare` de models.js: largo sobre z (giro de 90° si x > z, más el yaw), escalada a L,
// centrada en x y z, piso en 0.
async function motoVertices(cfg) {
  const doc = await io.read(`public/motos/${cfg.file}-lod.glb`);
  const pts = [];
  for (const node of doc.getRoot().listNodes()) {
    const m = new T.Matrix4().fromArray(node.getWorldMatrix());
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const pos = p.getAttribute("POSITION"),
        e = [];
      for (let i = 0; i < pos.getCount(); i++) pts.push(new T.Vector3().fromArray(pos.getElement(i, e)).applyMatrix4(m));
    }
  }
  const box = new T.Box3().setFromPoints(pts);
  const s = box.getSize(new T.Vector3());
  const r = new T.Matrix4();
  if (s.x > s.z) r.makeRotationY(Math.PI / 2);
  r.premultiply(new T.Matrix4().makeRotationY((cfg.yaw * Math.PI) / 180));
  pts.forEach((p) => p.applyMatrix4(r));
  box.setFromPoints(pts);
  const k = cfg.L / (box.max.z - box.min.z),
    c = box.getCenter(new T.Vector3());
  return pts.map((p) => new T.Vector3((p.x - c.x) * k, (p.y - box.min.y) * k, (p.z - c.z) * k));
}

// Puños del manubrio en coordenadas de motos.js: las puntas del manubrio son lo más ancho de la mitad de
// adelante entre 0,75 y 1,25 m de alto (en el lod los espejos ya no están); el puño, 7 cm hacia adentro.
// Lo más ancho de toda la trompa engaña: los espejos del scooter (no se reduce, quedan) son más anchos que
// el manubrio y el canasto de la Cub o el motor de la FZ16 casi igual de anchos. El manubrio está entre
// 0,12 y 0,33 m sobre el asiento en las cinco: la franja de 5 cm más ancha de esa altura.
function gripsOf(pts, seatY) {
  const front = pts.filter((p) => p.z > 0.1 && p.y > seatY + 0.12 && p.y < seatY + 0.38);
  const width = (y) => Math.max(0, ...front.filter((p) => p.y >= y && p.y < y + 0.05).map((p) => Math.abs(p.x)));
  let y0 = seatY + 0.12;
  for (let y = y0; y < seatY + 0.33; y += 0.01) if (width(y) > width(y0)) y0 = y;
  const band = front.filter((p) => p.y >= y0 - 0.03 && p.y < y0 + 0.08);
  const ends = [1, -1].map((side) => {
    const half = band.filter((p) => p.x * side > 0);
    const w = Math.max(...half.map((p) => p.x * side));
    const end = half.filter((p) => p.x * side > w - 0.03);
    return end.reduce((a, p) => a.add(p), new T.Vector3()).divideScalar(end.length);
  });
  // En el lod de la Cub se pierde una punta del manubrio: se usa la más ancha, espejada.
  const best = Math.abs(ends[0].x) > Math.abs(ends[1].x) ? ends[0] : ends[1];
  return [1, -1].map((side) => new T.Vector3(side * (Math.abs(best.x) - 0.07), best.y, best.z));
}

const credits = {};
for (const n of NAMES) {
  const src = poseOf(n) ? "biker80" : n;
  for (const [suffix, target, normals] of [["", 10000, true], ["-lod", poseOf(n) ? 2000 : Object.values(MOTOS_JS).find((c) => c.file === n)?.lod || 2500, false]]) {
    const doc = await io.read(`survey/cache/sketchfab/${src}/model.glb`);
    if (poseOf(n)) bake(doc, poseOf(n), await holdFor(n));
    else clean(doc);
    const r = await reduce(doc, target, normals);
    await r.doc.transform(textureCompress({ encoder: sharp, targetFormat: "webp", resize: suffix ? [512, 512] : [1024, 1024], quality: 85 }));
    const out = `public/motos/${n}${suffix}.glb`;
    writeFileSync(out, await io.writeBinary(r.doc));
    console.log(out.padEnd(32), r.start, "→", r.end, "triángulos");
  }
  credits[src] = JSON.parse(readFileSync(`survey/cache/sketchfab/${src}/credito.json`, "utf8"));
}
let old = {};
try {
  old = JSON.parse(readFileSync("public/autos/creditos.json", "utf8"));
} catch {}
writeFileSync("public/autos/creditos.json", JSON.stringify({ ...old, ...credits }, null, 2));
await import("./creditos-autos.mjs");
