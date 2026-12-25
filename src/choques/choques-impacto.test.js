// El golpe por dentro: chapa plegada de a pasos, roces que no enganchan, vuelcos con causa, meterse abajo de un acoplado, el motociclista que
// siempre se levanta y los estacionados que se hunden donde les pegan.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Chapa, segun, tesela } from "./chapa.js";
import { carShape, contact, pair, segments } from "../fisica/collide.js";
import { chocados, esconde, push, tick, vuelven } from "../vehiculos/parked.js";
import { specFor } from "../fisica/physics.js";
import { attitude } from "../fisica/rigid.js";
import { escena } from "../../survey/choques-multiples.mjs";
import { PROPIOS } from "../vehiculos/garaje.js";

const AUTOS = PROPIOS;
const azar = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const caja = () => {
  const q = new T.BoxGeometry(1.6, 0.9, 4).translate(0, 0.75, 0).toNonIndexed();
  q.clearGroups();
  const g = tesela(q);
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(g.attributes.position.array.length).fill(1), 3));
  return new Chapa([new T.Mesh(g)]);
};

test("plegar la chapa de a pasos da lo mismo que de una vez, también si crece en el medio", () => {
  const a = caja(),
    b = caja(),
    e = (d) => ({ na: 1, ns: 0, c: -2, t0: -0.7, t1: 0.7, d, v: 15 }),
    ea = e(0.1),
    eb = e(0.1);
  segun(a, [ea]);
  segun(b, [eb], false);
  const antes = b.mallas[0].g.attributes.position.array.slice();
  assert.equal(b.mallas[0].sana.position.length, antes.length);
  assert.deepEqual([...antes.slice(0, 300)], [...b.mallas[0].sana.position.slice(0, 300)], "todavía no se tocó");
  b.adelanta(0); // un paso y sigue
  ea.d = eb.d = 0.3;
  segun(a, [ea]);
  segun(b, [eb], false);
  let n = 0;
  while (!b.adelanta(0)) assert.ok(n++ < 5000);
  assert.ok(n > 2);
  assert.deepEqual(b.mallas[0].g.attributes.position.array, a.mallas[0].g.attributes.position.array);
  assert.deepEqual(b.mallas[0].g.attributes.normal.array, a.mallas[0].g.attributes.normal.array);
  b.arregla();
  assert.ok(b.adelanta(0), "arreglada no queda nada por hacer");
});

test("descartar lejos no cambia ningún contacto", () => {
  const r = azar(),
    S = { A: 2.2, W: 0.85, rr: 0.3 },
    hondo = (A, B) => {
      let d = 0;
      for (const a of A) for (const b of B) d = Math.max(d, a[4] + b[4] - segments(a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3]).d);
      return d;
    };
  let tocan = 0;
  for (let i = 0; i < 4000; i++) {
    const p = { x: 0, z: 0, h: r() * 6.28 },
      q = { x: (r() - 0.5) * 12, z: (r() - 0.5) * 12, h: r() * 6.28 },
      o = [q.x, q.z, q.x + (r() - 0.5) * 8, q.z + (r() - 0.5) * 8, r()],
      dos = hondo(carShape(p, S), carShape(q, S)),
      uno = hondo(carShape(p, S), [o]);
    if (dos > 1e-9) tocan++;
    assert.equal(!!pair(p, q, S, S), dos > 0);
    assert.equal(!!contact(p, o, S), uno > 0);
  }
  assert.ok(tocan > 400);
});

test("un roce a 130 raspa y sigue: ningún auto queda de costado ni vuelca", () => {
  for (const m of AUTOS) {
    const C = specFor(m),
      x = C.track / 2 + 0.15 + 0.87 - 0.05; // el otro, además, se está acomodando a su carril: de 10 a 25 cm encimados
    const r = escena(m, 130, { x, secs: 4, autos: [{ z: -8, h: Math.PI, v: 40 }] });
    assert.ok(r.golpe > 2 && r.golpe < 25, `${m}: golpe ${r.golpe}`);
    assert.ok(r.roll < 15, `${m}: se ladeó ${r.roll}°`);
    assert.ok(Math.hypot(r.p.vx, r.p.vz) * 3.6 > 85, `${m}: siguió a ${Math.hypot(r.p.vx, r.p.vz) * 3.6}`);
    assert.ok(r.forma.huecos.some((e) => e.roce && e.d > 0.01), `${m}: sin marca en el costado`);
  }
});

test("volcar pide una causa: a todos los tumba irse de costado a 110", () => {
  for (const m of AUTOS) {
    let up = 1;
    escena(m, 0, { secs: 6, cada: (t, { p }) => {
      if (t === 0) Object.assign(p, { h: 1.45, vx: 0, vz: -110 / 3.6, rb: null });
      if (p.rb) up = Math.min(up, attitude(p).up);
    } });
    assert.ok(up < 0.2, `${m}: no volcó (${up})`);
  }
});

test("abajo de un acoplado entra el capó y para en el parabrisas; una pickup, alta, no entra", () => {
  for (const o of [{ z: -16, h: 0 }, { z: -8, h: Math.PI / 2 }]) {
    const r = escena("gol", 80, { secs: 4, autos: [{ kind: "semi", remolque: true, ...o }] }),
      b = r.forma.huecos.bajo;
    assert.ok(b.d > b.largo + 0.1 && b.d <= b.largo + 0.43, `entró ${b.d}`);
    assert.ok(Math.hypot(r.p.vx, r.p.vz) < 1);
    const h = escena("hilux", 80, { secs: 4, autos: [{ kind: "semi", remolque: true, ...o }] });
    assert.ok(!h.forma.huecos.bajo && h.forma.huecos[0].d > 0.2);
  }
  // Despacio, el capó solo.
  const r = escena("gol", 25, { secs: 4, autos: [{ kind: "semi", remolque: true, z: -8, h: 0 }] });
  assert.ok(!(r.forma.huecos.bajo?.d > r.forma.huecos.bajo?.largo));
});

test("la moto se cae, el motociclista vuela, rueda y se levanta; nadie lo pisa", () => {
  for (const [v, o] of [[60, { z: -9, v: 20 }], [60, { z: -16, h: Math.PI, v: 40, x: -0.4 }], [100, { z: -9, h: Math.PI / 2 }], [130, { z: -9, v: 20, x: 0.4 }]]) {
    let alto = 0,
      parado = false,
      visto = false;
    const pasos = new Set(),
      r = escena("gol", v, { secs: 9, autos: [{ kind: "moto", ...o }], cada: (t, { p, tr, cs, forma }) => {
        const q = tr.gentio[0];
        if (!q) return;
        visto = true;
        pasos.add(q.paso);
        alto = Math.max(alto, q.cy);
        if (!q.rueda) parado = true;
        const dx = q.x - p.x,
          dz = q.z - p.z,
          a = dx * Math.sin(p.h) - dz * Math.cos(p.h),
          l = dx * Math.cos(p.h) + dz * Math.sin(p.h);
        assert.ok(Math.abs(a) > forma.A || Math.abs(l) > forma.W, `a ${v} quedó abajo del auto`);
        const M = [];
        q.rueda?.(M, 0, 1, 1);
        assert.ok(M.every(Number.isFinite));
      } });
    assert.ok(visto && alto > 1.3, `voló ${alto}`);
    assert.ok(Math.abs(r.cs[0].sway.roll) > 1.2, "la moto queda acostada");
    // Los que quedan a más de 100 m del jugador se sacan antes de levantarse.
    if (Math.hypot(r.p.x - r.cs[0].x, r.p.z - r.cs[0].z) < 80) assert.ok(parado && pasos.has("piso") && pasos.has("levanta"), [...pasos].join());
  }
});

test("un estacionado se hunde donde le pegan, aunque ya tuviera otro golpe, y vuelve a su instancia", () => {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshPhysicalMaterial(), 1),
    far = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1);
  for (const m of [mesh, far]) m.setColorAt(0, new T.Color(1, 1, 1));
  new T.Group().add(mesh, far);
  const M = new T.Matrix4().makeTranslation(0, 0, 0);
  mesh.userData.lod = { near: mesh, far, matrices: Float32Array.from(M.elements), colors: new Float32Array(3).fill(1), xz: new Float32Array(2), side: new Int8Array(1).fill(1) };
  const car = { kind: "sedan", P: [0, 0, 0], fx: 0, fz: 1, slot: [mesh, 0] },
    o = [0, -1.3, 0, 1.3, 0.88, car],
    mundo = { obstacles: () => [o] };
  const b = push(o);
  assert.equal(Math.round(Math.cos(car.mv.h - Math.PI) * 10), 10, "el rumbo es el de la trompa");
  b.hit({ x: 0, z: 2.2, nx: 0, nz: 1 }, 14);
  b.hit({ x: 0, z: -2.2, nx: 0, nz: -1 }, 6);
  assert.ok(chocados.has(car) && Array.isArray(b.huecos));
  esconde(car, true, 0, 0);
  assert.equal(mesh.userData.lod.matrices[0], 0);
  car.mv.vx = 3;
  tick(1 / 60, mundo, 0, 0);
  assert.equal(mesh.userData.lod.matrices[0], 0, "sigue escondido mientras se mueve");
  assert.ok(car.mv.m1.elements[12] > 0.02);
  esconde(car, false, 0, 0);
  assert.ok(Math.abs(mesh.userData.lod.matrices[12] - car.mv.m1.elements[12]) < 1e-5);
  chocados.clear();
});

test("el estacionado chocado sigue corrido y abollado cuando la celda del barrio se rearma", () => {
  const celda = () => {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshPhysicalMaterial(), 1),
      far = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1);
    for (const m of [mesh, far]) m.setColorAt(0, new T.Color(1, 1, 1));
    const grupo = new T.Group().add(mesh, far),
      lod = (mesh.userData.lod = { near: mesh, far, matrices: Float32Array.from(new T.Matrix4().makeTranslation(50, 0, 7).elements), colors: new Float32Array(3).fill(1), xz: Float32Array.of(50, 7), side: new Int8Array(1).fill(1) }),
      car = { kind: "sedan", P: [50, 0, 7], fx: 0, fz: 1, slot: [mesh, 0] },
      o = [50, 5.7, 50, 8.3, 0.88, car];
    return { grupo, mesh, lod, car, o };
  };
  const a = celda();
  push(a.o).hit({ x: 50, z: 9.2, nx: 0, nz: 1 }, 14);
  a.car.mv.vx = 4;
  a.car.mv.huecos.push({ vivo: 0 }); // resolve anota acá lo que se hundió
  for (let i = 0; i < 120; i++) tick(1 / 60, { obstacles: () => [a.o] }, 50, 7);
  const x = a.car.mv.x;
  assert.ok(x > 50.5, `se corrió a ${x.toFixed(2)}`);
  a.mesh.removeFromParent();
  const b = celda(),
    otro = { kind: "sedan", P: [60, 0, 7], fx: 0, fz: 1, slot: null };
  vuelven([b.car, otro], [b.o, [60, 5.7, 60, 8.3, 0.88, otro]]);
  assert.ok(Math.abs((b.o[0] + b.o[2]) / 2 - x) < 1e-6, "la cápsula, donde quedó");
  assert.ok(Math.abs(b.lod.matrices[12] - x) < 1e-3 && Math.abs(b.lod.xz[0] - x) < 1e-3, "y el dibujo");
  assert.ok(b.lod.dents[2] > 0.1, "abollado");
  assert.equal(otro.mv, undefined, "al que nadie tocó, no le pasa nada");
  tick(1 / 60, { obstacles: () => [b.o] }, 50, 7);
  assert.ok(chocados.has(b.car) && !chocados.has(a.car), `nuevo ${chocados.has(b.car)}, viejo ${chocados.has(a.car)}`);
  chocados.clear();
});

test("cualquier daño del auto propio deja la marca con la que main.js lo arregla", () => {
  const fuente = readFileSync(new URL("./choques.js", import.meta.url), "utf8"),
    cuadro = fuente.slice(fuente.indexOf("  cuadro(dt"), fuente.indexOf("  pan(x, z)")),
    marca = cuadro.indexOf("userData.orig = q.sana");
  for (const n of ["this.rompe(yo", "this.abajo(yo", "this.roza(yo", "this.vuelca(yo"]) assert.ok(cuadro.indexOf(n) > 0 && cuadro.indexOf(n) < marca, n);
  assert.match(cuadro, /golpes\.length \|\| chapa\.sueltas\.size \|\| chapa\.vidrios\.some/);
});
