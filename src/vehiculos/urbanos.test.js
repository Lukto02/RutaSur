// Las carrocerías de colectivo urbano: cada una con sus puertas donde está el vano, gente adentro y versión de lejos. Y el tambor del hormigonero.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { TRUCK_NAMES, truckModel } from "./trucks.js";
import { FOR_KIND } from "./models.js";
import { TAMBOR_EJE } from "./camiones-obra.js";
import { Puertas } from "../transito/puertas-colectivo.js";

const URBANOS = TRUCK_NAMES.filter((n) => n.startsWith("urbano"));

test("salen a la calle por lo menos dos carrocerías además del O 405", () => {
  const largos = new Set(URBANOS.map((n) => truckModel(n).L.toFixed(1)));
  assert.ok(largos.size >= 2, [...largos].join(" "));
  for (const n of URBANOS) assert.ok(FOR_KIND.bus.includes(n), n);
});

test("cada una abre sus propias puertas: las hojas salen de su chapa y tapan el vano", () => {
  for (const n of URBANOS) {
    const model = truckModel(n, { lod: 1 }),
      geo = model.geometry.clone().rotateY(Math.PI),
      mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial(), 2),
      raiz = new T.Group(),
      P = new Puertas(raiz);
    globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) }) };
    assert.equal(model.vanos.length, 2, n + ": subida y bajada");
    const L = P.arma({ model, mesh });
    assert.equal(L.vanos.length, 2, n + ": los dos vanos encuentran la chapa");
    for (const V of model.vanos) {
      // En el juego la trompa va a -z: la de subir, adelante.
      const suyas = L.paneles.filter(({ P: h }) => h.z0 >= V.z0 - 1e-6 && h.z1 <= V.z1 + 1e-6);
      assert.ok(suyas.length >= 2, `${n}: ${suyas.length} hojas en ${V.z0.toFixed(1)}`);
    }
    assert.ok(model.vanos[0].z0 < -model.L / 4, "se sube por adelante");
    for (const { malla } of L.paneles) assert.ok(malla.geometry.boundingBox.max.y - malla.geometry.boundingBox.min.y > 1.5 || malla.geometry.attributes.position.count > 0);
  }
});

test("de lejos son livianos, y de cerca traen más", () => {
  for (const n of URBANOS) {
    const [cerca, lejos] = [0, 1].map((lod) => truckModel(n, { lod }).geometry.attributes.position.count / 3);
    assert.ok(lejos < 3500 && cerca > 3 * lejos, `${n}: ${cerca} y ${lejos}`);
  }
});

test("el tambor del hormigonero gira sobre su eje sin moverse de lugar ni meterse en la cabina", () => {
  for (const lod of [0, 1]) {
    // Como lo arma fleet.js: la trompa a -z. `eje` son datos y se dan vuelta a mano.
    const g = truckModel("hormigonero", { lod }).geometry,
      p = g.attributes.position,
      e = g.attributes.eje,
      eje = new T.Vector3(...TAMBOR_EJE).applyAxisAngle(new T.Vector3(0, 1, 0), 0),
      v = new T.Vector3(),
      c = new T.Vector3(),
      giro = new T.Matrix4(),
      caja = (k) => {
        const b = new T.Box3();
        giro.makeRotationAxis(eje, k);
        for (let i = 0; i < p.count; i++)
          if (e.getW(i) > 3.5) {
            c.set(-e.getX(i), e.getY(i), -e.getZ(i));
            b.expandByPoint(v.set(-p.getX(i), p.getY(i), -p.getZ(i)).sub(c).applyMatrix4(giro).add(c));
          }
        return b;
      },
      a = caja(0);
    assert.ok(a.max.z - a.min.z > 4 && a.max.x - a.min.x > 2, "hay tambor");
    for (const k of [0.7, 1.9, 3.1, 4.4]) {
      const b = caja(k);
      for (const s of ["min", "max"]) for (const q of ["x", "y", "z"]) assert.ok(Math.abs(a[s][q] - b[s][q]) < 0.07, `lod ${lod}, a ${k}: ${s}.${q} ${a[s][q].toFixed(2)} → ${b[s][q].toFixed(2)}`);
    }
  }
});
