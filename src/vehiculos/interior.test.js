// El interior del auto propio (interior.js): adentro de la chapa en los ocho, el conductor con las manos en el volante y sin tocar el techo.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { cabinaDe } from "../graficos/cine-autos.js";
import { Chapa } from "../choques/chapa.js";
import { HUESO, Interior, limites } from "./interior.js";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";

const v = new T.Vector3();
/** Los vértices de un interior ya posados: f(hueso, punto). */
function posados(I, f) {
  const p = I.malla.geometry.attributes.position,
    h = I.malla.geometry.attributes.skinIndex;
  for (let i = 0; i < p.count; i++) f(h.getX(i), v.fromBufferAttribute(p, i).applyMatrix4(I.huesos[h.getX(i)].matrix));
}
test("con la puerta hundida, el tapizado se hunde con ella", async () => {
  for (const n of ["gol", "p504", "hilux"]) {
    const m = await auto(n, { base: process.env.AUTOS || "public/autos/" }),
      chapa = m.body.clone().rotateY(Math.PI),
      I = new Interior(n, cabinaDe(m.body), chapa),
      malla = new T.Mesh(chapa),
      C = new Chapa([malla]);
    C.bollo(-0.85, 0.6, 0.1, new T.Vector3(1, 0, 0), 0.3, 0.9, 0.6);
    C.rehace();
    const mide = () => {
      const L = limites(chapa, cabinaDe(m.body));
      let mal = 0;
      posados(I, (h, q) => h === 0 && q.y < 0.9 && q.x < 0 && -q.x > L.lado(q.y, q.z) + 0.01 && mal++);
      return mal;
    };
    const antes = mide();
    I.sigue(malla);
    const ahora = mide();
    assert.ok(antes > 60, `${n}: el golpe no llegó (${antes})`);
    assert.ok(ahora < 0.2 * antes, `${n}: asoman ${ahora} de ${antes}`);
    C.arregla();
    I.sigue(malla);
    assert.ok(I.sana.every((v, i) => Math.abs(v - I.malla.geometry.attributes.position.array[i]) < 1e-5), "no volvió a su lugar");
  }
});
for (const n of GARAJE)
  test(`${n}: interior`, async () => {
    const m = await auto(n, { base: process.env.AUTOS || "public/autos/" }),
      c = cabinaDe(m.body),
      chapa = m.body.clone().rotateY(Math.PI),
      I = new Interior(n, c, chapa);
    const tris = I.malla.geometry.index.count / 3;
    assert.ok(tris < 16000, `${tris} triángulos`);
    for (const p of [{}, { steer: 0.7, ay: 9 }, { steer: -0.7, ay: -9, ax: -9 }]) {
      for (let k = 0; k < 30; k++) I.anda(p, 0.1);
      let mal = 0,
        cuantos = 0,
        alto = 0;
      posados(I, (h, q) => {
        assert.ok(Number.isFinite(q.x + q.y + q.z));
        cuantos++;
        if (Math.abs(q.x) > I.L.lado(q.y, q.z) + 0.001 || (q.y > c.cintura && q.y > I.L.techo(q.x, q.z) + 0.001)) mal++;
        if (h === HUESO.cabeza) alto = Math.max(alto, q.y);
      });
      assert.ok(mal / cuantos < 0.004, `${mal} de ${cuantos} vértices afuera de la chapa`);
      assert.ok(alto < I.P.techo, `la cabeza a ${alto.toFixed(2)} con el techo a ${I.P.techo.toFixed(2)}`);
      // La palma, a menos de 6 cm del aro, y el brazo casi sin estirar.
      const aro = new T.Matrix4().copy(I.base).invert();
      for (const h of [HUESO.manoI, HUESO.manoD]) {
        v.setFromMatrixPosition(I.huesos[h].matrix).applyMatrix4(aro);
        assert.ok(Math.abs(Math.hypot(v.x, v.y) - I.P.r) < 0.01 && Math.abs(v.z) < 0.01);
      }
      assert.ok(I.estira < 1.12, `el brazo se estira ${I.estira.toFixed(2)}`);
    }
    // Estacionado en el taller: sin nadie.
    I.anda({}, 1, { conductor: false });
    posados(I, (h, q) => h > 1 && assert.ok(q.distanceTo(v.set(I.P.x, I.P.y, I.P.z)) < 1e-6));
  });
