// El interior del auto propio (interior.js): adentro de la chapa en los ocho, el conductor con las manos en el volante y sin tocar el techo.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { cabinaDe } from "../graficos/cine-autos.js";
import { Chapa } from "../choques/chapa.js";
import { armar, encima, espejoDe, HUESO, Interior, limites, marco, restosDe } from "./interior.js";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";

const v = new T.Vector3();
/** Si para llegar del medio de la cabina a un punto hay que cruzar la chapa o un vidrio. `limites` va de a cuatro centímetros y con los vecinos: contra
 * un parante acostado daba por afuera lo que está bien pegado (parante.js). */
function cruza(chapa, P) {
  const p = chapa.attributes.position.array, de = new T.Vector3(0, P.techo - 0.35, P.z), r = new T.Ray(de), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), en = new T.Vector3(), visto = new Map();
  return (q) => {
    const k = q.toArray().map((x) => Math.round(x * 1000)).join();
    if (visto.has(k)) return visto.get(k);
    const largo = q.distanceTo(de) - 0.001;
    r.direction.copy(q).sub(de).normalize();
    let si = false;
    for (let t = 0; t < p.length && !si; t += 9) si = !!r.intersectTriangle(a.fromArray(p, t), b.fromArray(p, t + 3), c.fromArray(p, t + 6), false, en) && en.distanceTo(de) < largo;
    visto.set(k, si);
    return si;
  };
}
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
      posados(I, (h, q) => (h === 0 || h === HUESO.puertaI) && q.y < 0.9 && q.x < 0 && -q.x > L.lado(q.y, q.z) + 0.01 && mal++);
      return mal;
    };
    const antes = mide();
    malla.userData.orig ??= {};
    I.sigue(malla);
    // Los cuadros que siguen: termina de meter lo que quedó asomando.
    for (let k = 0; k < 200 && I.apreta; k++) I.sigue(malla);
    const ahora = mide();
    assert.ok(antes > 60, `${n}: el golpe no llegó (${antes})`);
    assert.ok(ahora < 0.05 * antes, `${n}: asoman ${ahora} de ${antes}`);
    C.arregla();
    I.sigue(malla);
    assert.ok(I.sana.every((v, i) => Math.abs(v - I.malla.geometry.attributes.position.array[i]) < 1e-5), "no volvió a su lugar");
  }
});
test("cambiar el interior saca el anterior del auto", async () => {
  const m = await auto("gol"), casco = new T.Group(), I = new Interior("gol", cabinaDe(m.body), m.body.clone().rotateY(Math.PI));
  casco.add(I.malla);
  I.dispose();
  assert.equal(casco.children.length, 0);
});
for (const n of GARAJE)
  test(`${n}: interior`, async () => {
    const m = await auto(n, { base: process.env.AUTOS || "public/autos/" }),
      c = cabinaDe(m.body),
      chapa = m.body.clone().rotateY(Math.PI),
      I = new Interior(n, c, chapa), sale = cruza(chapa, I.P);
    const tris = I.malla.geometry.index.count / 3;
    // Es un solo auto y una sola malla; lejos se deja de dibujar lo fino (detalle).
    assert.ok(tris < 60000, `${tris} triángulos`);
    for (const p of [{}, { steer: 0.7, ay: 9 }, { steer: -0.7, ay: -9, ax: -9 }]) {
      for (let k = 0; k < 30; k++) I.anda(p, 0.1);
      let mal = 0,
        cuantos = 0,
        alto = 0;
      posados(I, (h, q) => {
        assert.ok(Number.isFinite(q.x + q.y + q.z));
        cuantos++;
        if (Math.abs(q.x) > I.L.lado(q.y, q.z) + 0.001 || (q.y > c.cintura && q.y > I.L.techo(q.x, q.z) + 0.001 && q.y > encima(chapa, q.x, q.z) - 0.005)) mal += sale(q);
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
    // Las agujas quedan donde está pintado su número (lamina.js). El 208 las dibuja en la pantalla.
    assert.equal(I.P.dial.some((d) => d.que === "v"), n !== "p208", "velocímetro de aguja");
    const enSu = (i) => { const m = new T.Matrix4().copy(I.P.dial[i].M).invert().multiply(I.huesos[HUESO.agujaV + i].matrix).elements; return Math.atan2(m[1], m[0]); };
    for (const [kmh, rpm] of [[0, 0], [100, 3000]]) {
      for (let k = 0; k < 60; k++) I.anda({ vz: -kmh / 3.6, vx: 0, h: 0, rpm }, 0.1);
      I.P.dial.forEach((d, i) => {
        const f = d.que === "v" ? kmh / d.max : d.que === "r" ? rpm / 1000 / d.max : null;
        if (f === null) return;
        const x = enSu(i) - (d.a0 + (d.a1 - d.a0) * f - Math.PI / 2), mal = Math.abs(Math.atan2(Math.sin(x), Math.cos(x)));
        assert.ok(mal < 0.09, `la aguja ${d.que} a ${kmh} km/h está corrida ${mal.toFixed(2)}`);
      });
    }
    // Al pasar un cambio, la derecha va a la palanca y vuelve al aro.
    const mano = () => v.setFromMatrixPosition(I.huesos[HUESO.manoD].matrix).clone(), enAro = mano();
    let lejos = 0;
    for (let k = 0; k < 40; k++) I.anda({ gear: 3 }, 0.02), (lejos = Math.max(lejos, mano().distanceTo(enAro)));
    assert.ok(lejos > 0.2 && mano().distanceTo(enAro) < 0.02, `la mano: ${lejos.toFixed(2)} y ${mano().distanceTo(enAro).toFixed(3)}`);
    // Todo lo que se puede elegir en el taller entra igual.
    for (const g of [{ butaca: 1, volante: 1, colgante: 1 }, { butaca: 2, volante: 2, colgante: 2, tapizado: 0xb3272d }, { volante: 3, colgante: 3 }, { colgante: 4 }]) {
      const J = new Interior(n, c, chapa, g);
      let mal = 0, cuantos = 0;
      assert.ok(J.malla.geometry.index.count / 3 < 66000, "" + J.malla.geometry.index.count / 3);
      posados(J, (h, q) => (cuantos++, Math.abs(q.x) > J.L.lado(q.y, q.z) + 0.001 || (q.y > c.cintura && q.y > J.L.techo(q.x, q.z) + 0.001 && q.y > encima(chapa, q.x, q.z) - 0.005) ? (mal += sale(q)) : 0));
      assert.ok(mal / cuantos < 0.006, `${JSON.stringify(g)}: ${mal} de ${cuantos} afuera`);
    }
    // Estacionado en el taller: sin nadie.
    I.anda({}, 1, { conductor: false });
    posados(I, (h, q) => h > 1 && h <= HUESO.piernas && assert.ok(q.distanceTo(v.set(I.P.x, I.P.y, I.P.z)) < 1e-6));
  });
test("del interior que traía el modelo no queda nada en el medio de la cabina, y lo de afuera no se toca", async () => {
  const m = await auto("corolla"), c = cabinaDe(m.body), g = m.body.clone().rotateY(Math.PI), S = restosDe(g, c);
  assert.ok(S.size > 0 && S.size < 20, `${S.size}`);
  const p = g.attributes.position.array;
  for (const t of S) for (let i = 9 * t; i < 9 * t + 9; i += 3) assert.ok(Math.abs(p[i]) < c.ancho - 0.15 && p[i + 1] < c.cintura + 0.12);
  for (const n of GARAJE) { const a = (await auto(n)).body; assert.ok(restosDe(a.clone().rotateY(Math.PI), cabinaDe(a)).size < 20, n); }
});
test("los parasoles cuelgan del techo de chapa y no del medio del parabrisas", async () => {
  for (const n of GARAJE) {
    const m = await auto(n), chapa = m.body.clone().rotateY(Math.PI), c = cabinaDe(m.body), { P } = armar(n, c, chapa),
      borde = marco(chapa, P.parasol.x, P.techo - 0.22);
    assert.ok(P.parasol.z - 0.07 > borde - 0.01, `${n}: empieza ${(borde - P.parasol.z + 0.07).toFixed(2)} m adelante del techo`);
    assert.ok(P.parasol.z + 0.07 < P.z, n);
  }
});
test("el espejo de adentro que trae el modelo se saca, y de lo demás no se toca nada", async () => {
  for (const k of GARAJE) {
    const g = (await auto(k)).body.clone().rotateY(Math.PI), c = cabinaDe((await auto(k)).body), n = g.attributes.position.count / 3;
    assert.deepEqual([...espejoDe(g, c)], [], k);
    // Con uno colgado del techo (el Uno de antes lo traía), sale ése y nada más.
    const p = new Float32Array(9 * (n + 1)), rm = new Float32Array(6 * (n + 1)), y = encima(g, 0, 0.45 - c.zf) - 0.1, z = 0.45 - c.zf, h = g.clone();
    p.set(g.attributes.position.array), p.set([-0.1, y, z, 0.1, y, z, 0, y - 0.05, z], 9 * n);
    rm.set(g.attributes.rm.array), rm.fill(0.6, 6 * n);
    h.setAttribute("position", new T.BufferAttribute(p, 3)), h.setAttribute("rm", new T.BufferAttribute(rm, 2));
    if (y - 0.05 > c.cintura + 0.08) assert.deepEqual([...espejoDe(h, c)], [n], k);
  }
});
