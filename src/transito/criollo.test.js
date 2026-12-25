// Las mañas de los conductores (criollo.js) y las filas que se juntan sin cruzarse (city.js empalme).
import test from "node:test";
import assert from "node:assert/strict";
import { City, lanePoint } from "./city.js";
import { cantar, pasaEnAmarillo, sinGuiño } from "./criollo.js";

const DT = 1 / 30;
function road(x, z, u, v, kind, w, oneway = 0, mas = {}) {
  return Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway }, mas);
}
function mundo(roads) {
  const w = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, w, { x: 500, z: 0, h: 0, vx: 0, vz: 0 });
  return { w, city, r: (k, lane = 0) => { const e = city.graph.edges.get(roads[k]); return { e, dir: 1, lane, t0: 0, t1: e.len }; } };
}
const pone = (city, r, t, tipo = "sedan") => city.spawn(r, t, lanePoint(r, t, city.world, {}), tipo);

test("uno de cada tres no pone el guiño, nunca un colectivo ni un patrullero, y apagado lo ponen todos", () => {
  const c = (id, mas) => ({ id, kind: "sedan", ...mas }),
    cuantos = (city, mas) => Array.from({ length: 600 }, (_, i) => sinGuiño(city, c(i + 1, mas))).filter(Boolean).length;
  const n = cuantos({ criollo: true }, {});
  assert.ok(n > 150 && n < 260, `${n} de 600`);
  assert.equal(cuantos({ criollo: true }, { kind: "bus" }), 0);
  assert.equal(cuantos({ criollo: true }, { cop: true }), 0);
  assert.equal(cuantos({ criollo: false }, {}), 0);
});

test("en amarillo, el apurado sigue sólo si cruza la línea antes del rojo", () => {
  const city = { criollo: true },
    c = { kind: "sedan", temper: 0.9, v: 14 };
  assert.ok(pasaEnAmarillo(city, c, 25, 2.8));
  assert.ok(!pasaEnAmarillo(city, c, 45, 2.8), "no llega");
  assert.ok(!pasaEnAmarillo(city, c, 25, 1), "el amarillo se está yendo");
  assert.ok(!pasaEnAmarillo(city, { ...c, temper: 0.3 }, 25, 2.8), "el tranquilo para");
  assert.ok(!pasaEnAmarillo({}, c, 25, 2.8));
});

test("el taxi para en doble fila con balizas, lejos de la esquina, los de atrás lo pasan, y se va", () => {
  const { w, city, r } = mundo([road(0, 0, 0, -400, "primary", 14, 1), road(0, -400, 0, -800, "primary", 14, 1), road(-200, -400, 0, -400, "minor", 8), road(0, -400, 200, -400, "minor", 8)]);
  city.criollo = true;
  city.dobleAt = 0;
  const taxi = pone(city, r(0), 60);
  taxi.taxi = true;
  const otro = pone(city, r(0), 25);
  let paro = null, duro = 0, pasó = false;
  for (let i = 0; i < 30 * 60 && !(paro && !taxi.doble); i++) {
    city.tick(DT, w, { x: 300, z: taxi.z, h: 0, vx: 0, vz: 0 });
    city.dobleAt = Infinity; // uno solo
    if (taxi.dwell > 0) {
      paro ??= { z: taxi.z, blink: taxi.blink };
      duro += DT;
    }
    if (paro && otro.z < taxi.z - 5) pasó = true;
  }
  assert.ok(paro, "paró");
  assert.equal(paro.blink, 2, "con balizas");
  assert.ok(paro.z > -400 + 35, `a ${(paro.z + 400).toFixed(0)} m de la esquina`);
  assert.ok(duro > 5 && duro < 25, `${duro.toFixed(0)} s`);
  assert.ok(pasó, "el de atrás lo pasó");
  for (let i = 0; i < 30 * 5; i++) city.tick(DT, w, { x: 300, z: taxi.z, h: 0, vx: 0, vz: 0 });
  assert.ok(taxi.v > 5, "y siguió");
});

test("el camión canta el paso: derecho con la ruta libre, izquierdo si viene uno de frente, y nada apagado o de lejos", () => {
  const passRoad = (e) => !e.oneway && e.lanes === 1;
  for (const [caso, espera] of [["libre", 1], ["de frente", -1], ["apagado", 0], ["lejos", 0]]) {
    const { w, city, r } = mundo([road(0, 0, 0, -3000, "trunk", 7.5)]);
    city.criollo = caso !== "apagado";
    const camion = pone(city, r(0), 300, "truck");
    camion.pace = 0.6;
    camion.v = 15;
    if (caso === "de frente") {
      const e = r(0).e, q = { e, dir: -1, lane: 0, t0: 0, t1: e.len };
      pone(city, q, e.len - 620);
    }
    let dijo = 0;
    for (let i = 0; i < 30 * 4; i++) {
      const me = { x: camion.x, z: camion.z + camion.half + 2.2 + (caso === "lejos" ? 80 : 14), h: 0, vx: 0, vz: -camion.v };
      city.tick(DT, w, me);
      city.clock > 3 && (dijo ||= cantar(city, camion, camion.route[0], me, passRoad));
    }
    assert.equal(dijo, espera, caso);
    if (espera) assert.equal(camion.blink, espera);
  }
});

test("por la izquierda, más rápido, se pega y hace luces, pero si el de adelante clava los frenos no lo toca", () => {
  const { w, city, r } = mundo([road(0, 0, 0, -4000, "motorway", 7.5, 1)]);
  city.criollo = true;
  city.laneFree = () => false; // sin lugar para pasarlo por ningún lado
  const c = pone(city, r(0, 1), 100);
  Object.assign(c, { temper: 0.9, pace: 1.05, v: 25 });
  c.P.T = 1.2;
  const me = { x: c.x, z: c.z - 60, h: 0, vx: 0, vz: -22 };
  let luces = false, min = Infinity, gap = () => c.z - me.z - c.half - 2.2;
  for (let i = 0; i < 30 * 14; i++) {
    me.z += me.vz * DT;
    city.tick(DT, w, me);
    luces ||= !!c.guino;
  }
  const cerca = gap();
  assert.ok(luces, "hizo luces");
  assert.ok(cerca < 0.8 * 22 + 6 && cerca > 8, `a ${cerca.toFixed(1)} m`);
  for (let i = 0; i < 30 * 6; i++) {
    me.vz = Math.min(0, me.vz + 8 * DT);
    me.z += me.vz * DT;
    city.tick(DT, w, me);
    min = Math.min(min, gap());
  }
  assert.ok(min > 0.3, `quedó a ${min.toFixed(1)} m`);
});

test("dos calzadas que se juntan casi paralelas: las filas no se cruzan antes de la punta", () => {
  // Una rama de dos carriles que entra por la derecha a una autopista de dos; siguen cuatro.
  const { w, city, r } = mundo([road(0, 0, 0, -300, "motorway", 7.5, 1), road(42, 0, 0, -300, "motorway", 7.5, 1, { ramp: true }), road(0, -300, 0, -900, "motorway", 15, 1)]);
  const a = pone(city, r(0, 0), 60),
    b = pone(city, r(1, 1), 60);
  a.home = b.home = null;
  let min = Infinity;
  a.v = b.v = 20;
  for (const c of [a, b]) city.extend(c, 600);
  assert.ok(a.route[0].va || b.route[0].va, "se acomodan antes del nudo");
  for (let t = 150; t < 300; t += 2) {
    const p = lanePoint(a.route[0], t, w, {}), q = lanePoint(b.route[0], t * (b.route[0].e.len / 300), w, {});
    min = Math.min(min, q.x - p.x);
  }
  assert.ok(min > 2.2, `la de la rama queda a ${min.toFixed(1)} m a la derecha de la otra`);
});

test("en el empalme se le deja lugar al que se cruza adelante, y al de la rama que ya está pisando la fila", () => {
  const { city, r } = mundo([road(0, 0, 0, -300, "motorway", 7.5, 1), road(42, 0, 0, -300, "motorway", 7.5, 1, { ramp: true }), road(0, -300, 0, -900, "motorway", 15, 1)]),
    yo = pone(city, r(0), 200),
    otro = pone(city, r(1), 230);
  yo.v = 25;
  otro.v = 10;
  const n = { x: 0, z: -300 },
    rumbo = { n, fx: 0, fz: -1, gx: 0, gz: -1 },
    cede = (mia, suya, x) => {
      otro.x = x;
      otro.z = -230;
      yo.joins = [{ ...rumbo, from: { rank: 6 }, was: 0, d: 100, ...mia }];
      otro.joins = [{ ...rumbo, from: { rank: suya.rank }, was: 0, d: 70, ...suya }];
      let pide = 0;
      city.zip(yo, (a) => (pide = Math.min(pide, a)));
      return pide < 0;
    };
  // Llega por la izquierda y sigue por la derecha de mi fila: se cruza, aunque salgamos por carriles distintos.
  assert.ok(cede({ off: -1.8, pre: 0 }, { rank: 6, off: 5.4, pre: -3.5 }, 20), "el que se cruza");
  assert.ok(!cede({ off: -1.8, pre: 0 }, { rank: 6, off: 5.4, pre: 3.5 }, 20), "el que va siempre a mi derecha, no");
  // La rama, despacio y todavía lejos, espera ella; metida en mi fila, freno yo.
  assert.ok(!cede({ off: 0, pre: 0 }, { rank: 4, off: 0, pre: 3.5 }, 12), "la rama que todavía no entró espera");
  assert.ok(cede({ off: 0, pre: 0 }, { rank: 4, off: 0, pre: 3.5 }, 1.5), "la que ya está metida es la de adelante");
});

test("al doblar a la izquierda, el auto sale por su carril y no se abre contra los estacionados", () => {
  // Del sur al oeste: el carril de salida está en z = -2 (w 8, doble mano); más allá, hacia el norte, los estacionados.
  const { w, city, r } = mundo([road(0, 200, 0, 0, "minor", 8), road(0, 0, -200, 0, "minor", 8)]),
    c = pone(city, r(0), 120);
  let peor = 0;
  c.home = null;
  city.extend(c, 300);
  assert.ok(c.route[1].side < -0.6, "dobla a la izquierda");
  for (let k = 0; k < 900 && c.x > -30; k++) {
    w.clock += DT;
    city.tick(DT, w, { x: 500, z: 0, h: 0, vx: 0, vz: 0 });
    if (c.x < -8) peor = Math.min(peor, c.z);
  }
  assert.ok(c.x < -29, `dobló: ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
  assert.ok(peor > -2.45, `se abrió ${(-2 - peor).toFixed(2)} m de más`);
});
