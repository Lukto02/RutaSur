// node --test fleet-cerca.test.js: la malla de cerca de camiones y motos se prepara de a poco, antes de que haga falta, y se suelta si nadie la usa.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Fleet } from "./fleet.js";
import { brakeGeometry } from "./models.js";
import { sueltaCamion, truckModel } from "./trucks.js";

// Camiones quietos a esa distancia del ojo, uno por cuadra, todos los cuadros que se pidan.
const flota = (tipos, lejos) => {
  const f = new Fleet(new T.Group()), autos = tipos.map(([kind, seed]) => f.add({ kind, seed, color: 0xffffff }));
  f.ojo = new T.Vector3(0, 0, 0);
  const cuadros = (n, d = lejos, mira = () => {}) => {
    for (let k = 0; k < n; k++) {
      autos.forEach((s, i) => f.set(s, d + i * 0.5, 0, 0, 0, 0, 0));
      f.flush();
      mira(k);
    }
  };
  return { f, autos, cuadros, listas: () => [...f.groups.values()].filter((g) => g.cerca).length };
};
const TRES = [["truck", 0], ["truck", 3], ["truck", 5]]; // tres modelos distintos

test("a 40 m se prepara sin mostrarse, y al llegar está lista en el primer cuadro", () => {
  const { autos: [s], cuadros } = flota([["truck", 0]], 40);
  cuadros(30);
  assert.ok(s.g.cerca, "no se preparó");
  assert.equal(s.g.cerca.mesh.count, 0);
  assert.equal(s.g.brake.getW(s.i), 1, "de lejos se ve la de siempre");
  cuadros(1, 10);
  assert.equal(s.g.cerca.mesh.count, 1);
  assert.equal(s.g.brake.getW(s.i), 2);
});
test("más allá de 60 m no se prepara nada", () => {
  const { cuadros, listas } = flota(TRES, 75);
  cuadros(60);
  assert.equal(listas(), 0);
});
test("con varias a la vez, un paso por cuadro y primero la más cercana; mientras tanto ninguna desaparece", () => {
  const { f, autos, cuadros, listas } = flota(TRES, 5);
  let antes = 0, pasos = 0, orden = [];
  for (const g of f.groups.values()) {
    // Cuenta los pasos que se dan de verdad.
    let obra = null;
    Object.defineProperty(g, "obra", { get: () => obra, set: (o) => (obra = o && { next: () => (pasos++, o.next()) }) });
  }
  cuadros(40, 5, () => {
    assert.ok(pasos - antes <= 1, "más de un paso en un cuadro");
    antes = pasos;
    for (const s of autos) {
      if (s.g.cerca && !orden.includes(s)) orden.push(s);
      // O la de siempre a la vista, o escondida porque está dibujada la de cerca.
      assert.equal(s.g.brake.getW(s.i) === 2, !!s.g.cerca?.mesh.count);
    }
  });
  assert.equal(listas(), 3);
  assert.deepEqual(orden.map((s) => autos.indexOf(s)), [0, 1, 2]);
  assert.ok(pasos >= 6, "de un tirón: " + pasos); // el primero de cada una no pasa por acá
});
test("la que nadie usa se suelta, y si vuelve a pasar uno se arma otra vez", () => {
  const { f, autos: [s], cuadros, listas } = flota([["truck", 0]], 10);
  cuadros(30);
  const { mesh } = s.g.cerca;
  let soltadas = 0;
  mesh.geometry.addEventListener("dispose", () => soltadas++);
  cuadros(1700, 300);
  assert.equal(listas(), 1, "todavía no");
  cuadros(300, 300);
  assert.equal(listas(), 0);
  assert.equal(soltadas, 1);
  assert.equal(mesh.parent, null);
  assert.equal(f.root.children.includes(mesh), false);
  cuadros(30, 10);
  assert.equal(s.g.cerca.mesh.count, 1);
});
test("el semi se arma entre el tractor y el remolque, una sola vez, y las dos mitades quedan listas", () => {
  const f = new Fleet(new T.Group()), s = f.add({ kind: "semi", seed: 1, color: 0xffffff });
  f.ojo = new T.Vector3(0, 0, 0);
  sueltaCamion(s.g.model.name.split(":")[0]);
  let cuadros = 0;
  while (!(s.g.cerca && s.tail.g.cerca) && cuadros++ < 60) {
    // A cada cuadro queda más cerca la otra mitad.
    const x = cuadros % 2 ? 30 : 36;
    f.set(s, x, 0, 0, 0, 0, 0, false, 0, { x: 66 - x, y: 0, z: 0, h: 0, pitch: 0 });
    f.flush();
  }
  assert.ok(cuadros >= 8 && cuadros <= 14, cuadros + " cuadros"); // 6 del camión y 3 de cada mitad: el doble sería armarlo dos veces
});
test("la malla es la misma que armada de una vez", () => {
  const { autos: [s], cuadros } = flota([["truck", 0]], 10);
  cuadros(30);
  const g = s.g.cerca.mesh.geometry, r = brakeGeometry({ full: truckModel(s.g.model.name, { lod: 0 }).geometry }, 6).rotateY(Math.PI), e = r.attributes.eje;
  for (let i = 0; i < e.count; i++) if (e.getW(i) > 1.1) e.setXYZ(i, -e.getX(i), e.getY(i), -e.getZ(i));
  for (const k of Object.keys(r.attributes)) if (k !== "brake" && k !== "dent") assert.ok(Buffer.from(g.attributes[k].array.buffer).equals(Buffer.from(r.attributes[k].array.buffer)), k);
  // La caja y la esfera se dan vuelta sin volver a medir.
  assert.ok(g.boundingSphere.center.distanceTo(r.boundingSphere.center) < 1e-5 && Math.abs(g.boundingSphere.radius - r.boundingSphere.radius) < 1e-4);
  for (const k of ["min", "max"]) assert.ok(g.boundingBox[k].distanceTo(r.boundingBox[k]) < 1e-5, k);
});
