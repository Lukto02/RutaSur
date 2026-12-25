// Las gotas del parabrisas (parabrisas.js) y los espejos (espejos.js): que lo que calcula el sombreador caiga donde está el vidrio de verdad.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";
import { cabinaDe } from "../graficos/cine-autos.js";
import { Molde } from "../taller/molde.js";
import { vidriosDe } from "./espejos.js";
import { Interior } from "./interior.js";
import { escobillas, Motor, vidrio } from "./limpiaparabrisas.js";
import { edad, enVidrio, medida, mira } from "./parabrisas.js";

test("la edad de lo barrido es la de la escobilla que se ve", () => {
  for (const lluvia of [0.5, 0.9]) {
    const m = new Motor(), K = [0.1, 0.35, 0.6, 0.9], pasos = K.map(() => -9), h = 0.002;
    let antes = 0, t = 0, peor = 0;
    for (; t < 9; t += h) {
      const a = m.anda(h, lluvia);
      K.forEach((k, i) => { if ((antes < k) !== (a < k)) pasos[i] = t; });
      antes = a;
      if (t > 4) K.forEach((k, i) => (peor = Math.max(peor, Math.abs(t - pasos[i] - edad(m, k)))));
    }
    assert.ok(peor < 0.04, `con lluvia ${lluvia} se corre ${peor.toFixed(3)} s`);
  }
});
test("cada punto de la pantalla cae en su lugar del vidrio, y las escobillas barren adentro", async () => {
  for (const n of GARAJE) {
    const m = await auto(n), c = cabinaDe(m.body), chapa = m.body.clone().rotateY(Math.PI), M = new Molde(chapa, m.wheels.map((w) => ({ x: -w.x, y: w.y, z: -w.z, r: w.r }))),
      V = vidrio(M, -c.zf), e = escobillas(V, [0.5, 0.5]), W = medida(V, { w0: 0.6, w1: 0.5, ...e.userData.barrido }), malla = new T.Mesh(chapa), cam = new T.PerspectiveCamera(67, 16 / 9, 0.05, 100);
    malla.position.set(400, 12, -90);
    malla.rotation.y = 1.1;
    malla.updateMatrixWorld();
    const I = new Interior(n, c, chapa), ojo = I.ojos(new T.Vector3());
    cam.position.copy(ojo).applyMatrix4(malla.matrixWorld);
    cam.rotation.set(-0.1, 1.1, 0, "YXZ");
    cam.updateMatrixWorld();
    mira(W, cam, malla, new Motor());
    for (const x of [-0.45, -0.2, 0.15]) for (const k of [0.25, 0.5, 0.75]) {
      const q = new T.Vector3(...V.P(x, k * V.L)).applyMatrix4(malla.matrixWorld).project(cam), g = enVidrio(0.5 + q.x / 2, 0.5 + q.y / 2);
      assert.ok(g && Math.hypot(g[0] - x, g[1] - k * V.L) < 0.05, `${n}: (${x}, ${(k * V.L).toFixed(2)}) cae en ${g?.map((v) => v.toFixed(2))}`);
    }
    const [x0, s0, x1, s1] = W.ejes;
    assert.ok(Math.abs(x0) < 0.75 && Math.abs(x1) < 0.75 && s0 >= 0 && s1 < 0.1 && W.r1 < V.L * 1.15 + 0.1, `${n}: ejes ${W.ejes.map((v) => v.toFixed(2))} radio ${W.r1.toFixed(2)}`);
  }
});
test("los espejos de afuera: el vidrio de los dos lados, y sólo el vidrio", async () => {
  const sin = [];
  for (const n of GARAJE) {
    const m = await auto(n), c = cabinaDe(m.body), chapa = m.body.clone().rotateY(Math.PI), I = new Interior(n, c, chapa), v = vidriosDe(chapa, c, I.P), p = chapa.attributes.position;
    if (!v[0].length || !v[1].length) sin.push(n);
    for (const [k, L] of v.entries()) {
      if (!L.length) continue;
      const b = new T.Box3();
      for (const t of L) for (let i = 0; i < 3; i++) b.expandByPoint(new T.Vector3().fromBufferAttribute(p, 3 * (t[0] ?? t) + i));
      const q = b.getSize(new T.Vector3());
      assert.ok(q.x > 0.07 && q.x < 0.34 && q.y > 0.06 && q.y < 0.36 && q.z < 0.16, `${n} ${k ? "derecho" : "izquierdo"}: ${q.toArray().map((x) => x.toFixed(2))}`);
    }
  }
  assert.deepEqual(sin, [], "sin espejos");
});
