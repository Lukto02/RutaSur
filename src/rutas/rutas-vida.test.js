// Rutas con vida: lotes al costado de la ruta (rutas-vida-lote.js), modelos (rutas-vida.js) y animales (animales.js).
import test from "node:test";
import assert from "node:assert/strict";
import { Costado, placeCostados, TIPOS, venta, gather } from "./rutas-vida-lote.js";
import { Animales, ESPECIES, especie, seguido, zona, adelante } from "./animales.js";
import { City, Graph } from "../transito/city.js";
import { caravana } from "../transito/caravana.js";
import { closest } from "../fisica/physics.js";
import { contact } from "../fisica/collide.js";

const S = 2000,
  PASADAS = +(process.env.PASADAS || 9); // semillas por velocidad y manera de manejar
// Una tesela de campo: la ruta con una curva suave y un camino de tierra que la cruza.
const campo = (i, j, kind = "trunk") => {
  const X = i * S,
    Z = j * S,
    ruta = Array.from({ length: 21 }, (_, k) => [X + k * 100, Z + 900 + 140 * Math.sin((k / 20) * Math.PI)]);
  return {
    i, j, box: [X, Z, S], level: () => 100, ll: () => [-34.5, -61], bioma: "pampa",
    roads: [
      { path: ruta, w: 14, kind, ok: true, oneway: 0 },
      { path: [[X + 1000, Z], [X + 1000, Z + S]], w: 7, kind: "minor", ok: false, oneway: 0 },
    ],
  };
};
const muchas = (n, over = {}) => Array.from({ length: n }, (_, k) => placeCostados({ ...campo(5400 + k, 9700 - 7 * k), ...over }));

test("lotes: siempre los mismos, fuera de la calzada, con el frente a la ruta", () => {
  let n = 0;
  for (let k = 0; k < 120; k++) {
    const o = campo(5400 + k, 9700 - 7 * k),
      a = placeCostados(o),
      b = placeCostados(o);
    assert.deepEqual(a.map((s) => [s.costado, s.x, s.z, s.angle, s.seed]), b.map((s) => [s.costado, s.x, s.z, s.angle, s.seed]));
    for (const s of a) {
      n++;
      const T = TIPOS[s.costado],
        d = (x, z, r) => Math.min(...r.path.slice(1).map((q, m) => closest(x, z, [...r.path[m], ...q]).d)) - r.w / 2;
      for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) for (const r of o.roads) assert.ok(d(...s.point(u * s.aw, v * s.ad), r) > 2.2, s.costado + " sobre la calzada");
      assert.ok(d(...s.point(0, s.ad), o.roads[0]) < T.gap + 3, s.costado + " lejos de la ruta");
      // Todo lo que choca, adentro del lote.
      for (const c of s.capsules()) for (const [x, z] of [[c[0], c[1]], [c[2], c[3]]]) assert.ok(s.edge(x, z) + c[4] < 0.05, s.costado + " se sale del lote " + (s.edge(x, z) + c[4]));
      // `dir`: el que va para ese lado lo tiene a la derecha.
      const f = [Math.sin(s.dir), -Math.cos(s.dir)],
        [px, pz] = s.point(0, s.ad + 8);
      assert.ok(-f[1] * (s.x - px) + f[0] * (s.z - pz) > 0);
    }
    for (const p of a) for (const q of a) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 220);
  }
  assert.ok(n > 60, n + " lotes");
});

test("lotes: frecuencia por km de ruta", () => {
  const all = muchas(3000),
    km = 3000 * 2.03;
  for (const [tipo, T] of Object.entries(TIPOS)) {
    const per = all.flat().filter((s) => s.costado === tipo).length / km;
    // Algo menos que lo pedido: los que no entran (bordes de la tesela, el cruce) se pierden.
    assert.ok(per > T.km.trunk * 0.75 && per < T.km.trunk * 1.08, `${tipo}: ${per.toFixed(3)} por km, pedidos ${T.km.trunk}`);
  }
  // Ni una detrás de otra: entre todos, uno cada 2 a 4 km.
  const total = km / all.flat().length;
  assert.ok(total > 2 && total < 4, "uno cada " + total.toFixed(1) + " km");
});

test("lotes: en el pueblo, el agua, la ladera, el puente o junto a un peaje no va nada", () => {
  const todo = (s) => [[[-1e9, -1e9], [1e9, -1e9], [1e9, 1e9], [-1e9, 1e9]]];
  assert.equal(muchas(60, { towns: todo() }).flat().length, 0);
  assert.equal(muchas(60, { blocked: todo() }).flat().length, 0);
  // En la ladera, sólo el cartel (un palo).
  assert.ok(muchas(60, { level: (x) => x * 0.4 }).flat().every((s) => s.costado === "aviso"));
  assert.equal(muchas(60, { level: () => NaN }).flat().length, 0);
  for (let k = 0; k < 60; k++) {
    const o = campo(5400 + k, 9700);
    assert.equal(placeCostados({ ...o, roads: o.roads.map((r) => ({ ...r, ok: false })) }).length, 0);
    assert.equal(placeCostados({ ...o, avoid: [{ x: o.box[0] + 1000, z: o.box[1] + 1000, r: 3000 }] }).length, 0);
    // En la ciudad (una cuadrícula) tampoco.
    const grid = [];
    for (let q = 0; q <= 20; q++) grid.push({ path: [[o.box[0] + q * 100, o.box[1]], [o.box[0] + q * 100, o.box[1] + S]], w: 7, kind: "minor", ok: true });
    assert.equal(placeCostados({ ...o, roads: [...o.roads, ...grid] }).length, 0);
  }
});

test("lotes: mano única, del lado de afuera", () => {
  for (const oneway of [1, -1])
    for (let k = 0; k < 80; k++) {
      const o = campo(5400 + k, 9700);
      o.roads[0].oneway = oneway;
      for (const s of placeCostados(o)) assert.ok(Math.sin(s.dir) * oneway > 0.8, "contramano");
    }
});

test("lotes: qué se vende y qué se junta en cada región", () => {
  assert.equal(venta("pampa", -34.5, -61), "salame");
  assert.equal(venta("campos", -28, -56), "naranjas");
  assert.equal(venta("ibera", -29, -57), "naranjas");
  assert.equal(venta("puna", -23, -65.7), "tejidos");
  assert.equal(venta("monte", -26, -66), "tejidos");
  assert.equal(venta("monte", -39, -67.5), "fruta");
  assert.equal(venta("serrano", -31.2, -64.5), "alfajores");
  assert.equal(venta("estepa", -45, -68), "tortas");
  const santos = (bioma, lon) => {
    const l = muchas(900, { bioma, ll: () => [-30, lon] }).flat().filter((s) => s.costado === "altar");
    return l.filter((s) => s.santo === "gauchito").length / l.length;
  };
  assert.ok(santos("campos", -57) > 0.8 && santos("monte", -68) < 0.5);
});

test("gather: separa calles, zona urbana y lo que no se pisa", () => {
  const capas = {
    transportation: [[{ class: "trunk", oneway: 1 }, [[[0, 0], [9, 0]]], 2], [{ class: "path" }, [[[0, 0], [9, 0]]], 2], [{ class: "primary", brunnel: "bridge" }, [[[0, 0], [9, 0]]], 2]],
    building: [[{}, [[[1, 1], [2, 1], [2, 2]]], 3]],
    landuse: [[{ class: "residential" }, [[[0, 0], [5, 0], [5, 5]]], 3], [{ class: "cemetery" }, [[[0, 0], [5, 0], [5, 5]]], 3]],
    poi: [[{ subclass: "bus_stop" }, [[[3, 3]]], 1]],
  };
  const g = gather((n, f) => (capas[n] || []).forEach((q) => f(...q)), { trunk: 14, primary: 12 });
  assert.deepEqual([g.roads.map((r) => [r.kind, r.ok, r.oneway]), g.buildings.length, g.towns.length, g.blocked.length, g.stops.length], [[["trunk", true, 1], ["primary", false, 0]], 1, 1, 1, 1]);
});

// ------------------------------------------------------------------------------------------ animales
// Ruta de campo derecha de 40 km sobre z = 0, en tramos de 200 m, plana y sin obstáculos.
function road(x, z, u, v, kind = "trunk", w = 9) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = 0;
  return r;
}
const KM = 40;
const tile = { roads: Array.from({ length: KM * 5 }, (_, k) => road(k * 200, 0, (k + 1) * 200, 0)), signals: [], X: 0, Z: -KM * 500, biome: { id: "pampa" } };
const mundo = { tiles: new Map([["0,0", tile]]), size: KM * 1000, tile: () => tile, height: () => 10, obstacles: () => [] };
const graph = new Graph();
graph.build([tile], mundo.size);
const este = (x, v, z = 2.2) => ({ x, z, h: Math.PI / 2, vx: v, vz: 0 });
const FORMA = { A: 2.2, W: 0.98, rr: 0.3 };
const toca = (me, a) => {
  const s = Math.sin(a.h) * a.half,
    c = -Math.cos(a.h) * a.half;
  return contact(me, [a.x - s, a.z - c, a.x + s, a.z + c, a.wid], FORMA);
};
// Trae una tropa enseguida, delante de `me`.
// (con `tipo`, de esa región)
function conTropa(seed, me, tipo) {
  const A = new Animales(null, { seed });
  A.falta = 0;
  if (tipo) tile.biome = { id: { oveja: "estepa", llama: "puna" }[tipo] || "pampa" };
  for (let k = 0; k < 400 && !A.tropa; k++) A.tick(0.5, mundo, me, { graph });
  tile.biome = { id: "pampa" };
  return A;
}

test("animales: la especie es la de la región", () => {
  const de = (b) => new Set(Array.from({ length: 200 }, (_, k) => especie(b, k / 200)));
  assert.ok(de("pampa").has("vaca") && de("pampa").has("caballo") && !de("pampa").has("llama"));
  assert.ok(de("estepa").has("oveja") && de("estepa").has("nandu") && !de("estepa").has("vaca"));
  assert.ok(de("puna").has("llama") && de("puna").has("cabra") && !de("puna").has("vaca"));
  // Los silvestres, donde salen de verdad: guanacos en la Patagonia sur más que nada, vicuñas en la Puna, y ninguno de los dos en la pampa ni en el Chaco.
  const parte = (z, e) => Array.from({ length: 400 }, (_, k) => especie(z, k / 400)).filter((x) => x === e).length / 400;
  assert.equal(zona("estepa", -49, 100), "estepaSur");
  assert.ok(parte(zona("estepa", -49), "guanaco") > 0.5 && parte(zona("estepa", -41), "guanaco") > 0.3);
  assert.ok(parte(zona("monte", -36.3, 1400), "guanaco") > 0.1 && parte(zona("monte", -29, 500), "guanaco") === 0);
  assert.ok(parte("puna", "vicuna") > 0.25 && parte(zona("altosAndes", -24, 4000), "vicuna") > 0.4 && parte(zona("altosAndes", -33, 3500), "vicuna") === 0);
  for (const z of ["pampa", "chaco", "selva", "espinal"]) assert.ok(!de(z).has("guanaco") && !de(z).has("vicuna"), z);
  assert.ok(parte("campos", "nandu") > parte("pampa", "nandu"));
  assert.ok(seguido("estepaSur") < 0.5 && seguido("pampa") === 1);
  for (const l of ["selva", "cualquiera"]) for (const e of de(l)) assert.ok(ESPECIES[e]);
});

test("animales: por la ruta que sigue, a medio kilómetro, y con aviso para frenar", () => {
  const p = adelante(graph, este(1000, 20), 500);
  assert.ok(Math.abs(p.x - 1500) < 1 && Math.abs(p.z) < 0.01 && p.ux > 0.99);
  for (const v of [15, 28, 36, 50]) {
    const me = este(3000, v),
      A = conTropa(7 + v, me);
    assert.ok(A.tropa.x - me.x > 400, "aparece a " + (A.tropa.x - me.x));
    let aviso = null;
    for (let k = 0; k < 60 * 60 && !aviso; k++) {
      me.x += me.vx / 60;
      A.tick(1 / 60, mundo, me, { graph });
      aviso = A.events.find((e) => e.tipo === "aviso");
    }
    // Un segundo y medio de reacción y 5 m/s² (una frenada sin susto; de fábrica el Gol frena a 9).
    assert.ok(aviso.d > 1.5 * v + (v * v) / 10 + 20, `a ${v} m/s avisa a ${aviso.d.toFixed(0)} m`);
  }
});

test("animales: nacen apoyados aunque estén a más de 420 m (quedaban a la altura cero)", () => {
  let lejos = 0;
  for (let seed = 1; seed < 40; seed++) {
    const me = este(3000, 20),
      A = conTropa(seed, me);
    if (!A.tropa || Math.hypot(A.tropa.x - me.x, A.tropa.z - me.z) < 420) continue;
    lejos++;
    for (const a of A.lista) assert.ok(Math.abs(a.y - 10) < 0.5, "y " + a.y);
  }
  assert.ok(lejos > 3);
});

test("animales: ninguno se toca, a ninguna velocidad, ni buscándolos", () => {
  let contactos = 0,
    corridos = 0,
    pasadas = 0,
    cerca = Infinity,
    salto = 0;
  const por = {};
  for (const v of [3, 8, 16, 25, 36, 50, 70, 90])
    for (let seed = 1; seed <= PASADAS; seed++)
      for (const modo of ["derecho", "busca", "zigzag"]) {
        const me = este(3000, v),
          A = conTropa(seed * 31 + v, me, ["vaca", "oveja", "llama"][seed % 3]);
        pasadas++;
        // Lo de antes de que lo vean no cambia nada: se arranca a 6 s o 150 m.
        me.x = Math.max(me.x, A.tropa.x - Math.max(150, 6 * v));
        A.antes = null;
        const dt = [1 / 60, 1 / 30, 0.09][seed % 3],
          antes = A.cuenta.corridos;
        for (let t = 0; t < 700 / v + 6 && A.tropa; t += dt) {
          const g = A.tropa;
          if (modo === "busca" && g && Math.hypot(g.x - me.x, g.z - me.z) < 160) {
            // Apunta al más cercano que tenga adelante, con lo que dobla un auto (0,9 g).
            const f = [Math.sin(me.h), -Math.cos(me.h)],
              to = A.lista.filter((a) => (a.x - me.x) * f[0] + (a.z - me.z) * f[1] > 0).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
            if (to) {
              const w = Math.atan2(to.x - me.x, -(to.z - me.z)) - me.h,
                giro = Math.min(1.2, 8.8 / v) * dt;
              me.h += Math.max(-giro, Math.min(giro, Math.atan2(Math.sin(w), Math.cos(w))));
            }
          } else if (modo === "zigzag") me.h = Math.PI / 2 + Math.min(0.5, 5 / v) * Math.sin(t * 1.3 + seed);
          me.vx = Math.sin(me.h) * v;
          me.vz = -Math.cos(me.h) * v;
          me.x += me.vx * dt;
          me.z += me.vz * dt;
          const era = A.lista.map((a) => [a, a.x, a.z]);
          A.tick(dt, mundo, me, { graph, forma: FORMA, bocina: seed % 5 === 0 });
          for (const a of A.lista) {
            assert.ok(Number.isFinite(a.x + a.z + a.h + a.y));
            if (toca(me, a)) contactos++;
            cerca = Math.min(cerca, Math.hypot(a.x - me.x, a.z - me.z));
          }
          for (const [a, x, z] of era) salto = Math.max(salto, Math.hypot(a.x - x, a.z - z) - ESPECIES[a.especie].corre * 1.5 * dt);
        }
        por[modo] = (por[modo] || 0) + (A.cuenta.corridos > antes);
        corridos += A.cuenta.corridos - antes;
      }
  console.log(`# ${pasadas} pasadas: ${contactos} contactos; el más cercano a ${cerca.toFixed(2)} m del centro; pasadas con algún animal corrido a mano ${JSON.stringify(por)}, mayor corrimiento ${salto.toFixed(2)} m`);
  assert.equal(contactos, 0);
  assert.ok(por.derecho / (pasadas / 3) < 0.02, "por la ruta alcanza con que corran: " + por.derecho);
});

test("animales: entre el auto y uno que viene de frente tampoco", () => {
  let contactos = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const v = 15 + (seed % 6) * 6,
      me = este(3000, v),
      A = conTropa(seed * 17, me),
      otro = { x: 2 * A.tropa.x - 3000 + (seed % 7) * 4, z: -2.2, h: -Math.PI / 2, vx: -v, vz: 0, shape: { A: 6, W: 1.3, rr: 0.3 } };
    if (A.tropa) A.tropa.cruza = true;
    for (let t = 0; t < 700 / v; t += 1 / 30) {
      me.x += v / 30;
      otro.x -= v / 30;
      A.tick(1 / 30, mundo, me, { graph, cars: [otro], forma: FORMA });
      for (const a of A.lista) {
        const s = Math.sin(a.h) * a.half,
          c = -Math.cos(a.h) * a.half;
        if (toca(me, a) || contact(otro, [a.x - s, a.z - c, a.x + s, a.z + c, a.wid], otro.shape)) contactos++;
      }
    }
  }
  assert.equal(contactos, 0);
});

test("animales: cruzan, se apuran con la bocina y se los puede esperar parado", () => {
  let cruces = 0,
    enMedio = 0,
    listos = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const me = este(3000, 25),
      A = conTropa(seed * 13, me);
    if (!A.tropa.cruza) continue;
    cruces++;
    const x = A.tropa.x;
    let medio = false;
    for (let t = 0; t < 60; t += 1 / 30) {
      // Frena a 5 m/s² para quedar a 25 m.
      const v = Math.min(25, Math.sqrt(Math.max(0, 2 * 5 * (x - me.x - 25))));
      me.vx = v;
      me.x += v / 30;
      A.tick(1 / 30, mundo, me, { graph });
      medio ||= A.lista.some((a) => Math.abs(a.off) < 3);
    }
    enMedio += medio;
    listos += A.lista.every((a) => a.off * A.tropa.mano < -A.tropa.hw);
  }
  assert.ok(cruces >= 8, cruces + " cruces");
  assert.equal(enMedio, cruces, "se los ve en el medio");
  assert.equal(listos, cruces, "terminan de cruzar delante del que espera");
  // Bocina: a los 3 s no queda ninguno sobre el asfalto.
  const me = este(3000, 0),
    A = conTropa(3, me);
  A.lista.forEach((a, k) => ((a.x = A.tropa.x + k * 3), (a.z = 0.5)));
  me.x = A.tropa.x - 40;
  A.antes = null;
  for (let k = 0; k < 90; k++) A.tick(1 / 30, mundo, me, { graph, bocina: k < 15 });
  assert.ok(A.lista.every((a) => Math.abs(a.off) > A.tropa.hw), "espantados");
  assert.ok(A.events.some((e) => e.tipo === "voz" && e.susto));
});

test("animales: con dt = 0 no cambia nada; un viaje los saca; pocas veces", () => {
  const me = este(3000, 25),
    A = conTropa(5, me);
  for (let k = 0; k < 300; k++) (me.x += 25 / 30), A.tick(1 / 30, mundo, me, { graph });
  const foto = () => JSON.stringify([A.lista, A.tropa, A.falta, A.reloj, A.seed, A.events]);
  const f = foto();
  for (let k = 0; k < 50; k++) A.tick(0, mundo, { ...me, vx: 0, vz: 0 }, { graph, bocina: true });
  assert.equal(foto(), f);
  A.tick(1 / 30, mundo, { ...me, x: NaN }, { graph });
  assert.equal(foto(), f);
  me.x += 5000;
  A.tick(1 / 30, mundo, me, { graph });
  assert.equal(A.lista.length, 0);
  // Cuántas en 3.000 km de ruta a 100 km/h (ida y vuelta por los mismos 40).
  const B = new Animales(null, { seed: 9 }),
    yo = este(1000, 28);
  let ms = 0,
    n = 0;
  const t0 = performance.now();
  while (B.cuenta.km < 3000) {
    yo.x += 28 * 0.1 * Math.sign(yo.vx);
    if (yo.x > 38500 || yo.x < 1500) {
      const s = yo.x > 20000 ? -1 : 1;
      Object.assign(yo, { h: (s * Math.PI) / 2, vx: 28 * s, z: 2.2 * s, x: s < 0 ? 38490 : 1510 });
    }
    B.tick(0.1, mundo, yo, { graph });
    n++;
  }
  ms = (performance.now() - t0) / n;
  const cada = B.cuenta.km / B.cuenta.tropas;
  console.log(`# una tropa cada ${cada.toFixed(1)} km de ruta de campo, ${((100 * B.cuenta.cruces) / B.cuenta.tropas).toFixed(0)} % cruza; ${ms.toFixed(4)} ms por cuadro andando`);
  assert.ok(cada > 6 && cada < 12, "cada " + cada);
});

test("animales: costo por cuadro con la tropa más grande al lado y tránsito", () => {
  const me = este(3000, 25),
    A = conTropa(2, me, "oveja"),
    cars = Array.from({ length: 42 }, (_, k) => ({ x: A.tropa.x - 180 + k * 9, z: 2.2, h: Math.PI / 2, vx: 0, vz: 0, shape: FORMA }));
  me.x = A.tropa.x - 60;
  me.vx = 0;
  A.antes = null;
  const t0 = performance.now();
  for (let k = 0; k < 600; k++) A.tick(1 / 60, mundo, me, { graph, cars });
  const ms = (performance.now() - t0) / 600;
  console.log(`# ${A.lista.length} ${A.lista[0].especie} y ${cars.length} autos: ${ms.toFixed(3)} ms por cuadro`);
  assert.ok(ms < 1.5, ms + " ms");
});

// ------------------------------------------------------------------------------------------ modelos
test("modelos: livianos, compartidos y adentro de lo que choca", async () => {
  const T = await import("three");
  const { buildCostado, cuerpo, modelo, opciones } = await import("./rutas-vida.js");
  const uno = {};
  for (const s of muchas(1500).flat()) uno[s.costado + (s.santo || "")] ||= s;
  assert.equal(Object.keys(uno).length, 6);
  const cuenta = {};
  for (const [k, s] of Object.entries(uno)) {
    const tris = [false, true].map((far) => modelo(s.costado, opciones(s, far)).reduce((n, g) => n + g.attributes.position.count / 3, 0));
    cuenta[k] = tris;
    assert.ok(tris[0] < 4500 && tris[1] <= Math.max(400, tris[0]), k + " " + tris);
    for (const g of modelo(s.costado, opciones(s))) {
      for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
      // Nada sale del lote (menos la bandera del altar) ni queda en el aire.
      g.computeBoundingBox();
      assert.ok(g.boundingBox.min.x > -s.aw - 0.6 && g.boundingBox.max.x < s.aw + 0.6 && g.boundingBox.min.z > -s.ad - 0.6 && g.boundingBox.max.z < s.ad + 0.1, k);
    }
    // La segunda vez, las mismas geometrías; y la playa mira para arriba y no se mete en el asfalto.
    const G = [new T.Group(), new T.Group()],
      calle = [s.point(-80, s.ad + s.gap + 5), s.point(80, s.ad + s.gap + 5)].flat();
    calle[4] = 10;
    for (const g of G) buildCostado(s, g, { height: () => 100, roads: [calle] });
    const m = G.map((g) => g.children[0].levels[0].object.children[0]);
    assert.ok(m[0].geometry === m[1].geometry && m[0].material === m[1].material && m[0].userData.shared);
    if (s.costado === "aviso") continue;
    const p = G[0].children[0].levels[0].object.children.find((o) => o.name === "playa");
    assert.ok(p.geometry.attributes.normal.getY(20) > 0.9, "playa al revés");
    const at = p.geometry.attributes.position;
    let borde = Infinity;
    for (let i = 0; i < at.count; i++) borde = Math.min(borde, closest(...s.point(at.getX(i), at.getZ(i)), calle).d - 5);
    assert.ok(borde > -0.4 && borde < 0.1, "la playa llega al asfalto: " + borde);
  }
  const bichos = Object.fromEntries(Object.keys(ESPECIES).map((e) => [e, cuerpo(e).attributes.position.count / 3]));
  for (const [e, n] of Object.entries(bichos)) {
    assert.ok(n < 900, e + " " + n);
    const g = cuerpo(e);
    g.computeBoundingBox();
    const b = g.boundingBox;
    assert.ok(Math.abs(b.min.y) < 0.03 && Math.abs(b.max.z - b.min.z - ESPECIES[e].L) < 0.45, `${e}: largo ${(b.max.z - b.min.z).toFixed(2)}, piso ${b.min.y.toFixed(2)}`);
  }
  console.log("# triángulos (cerca, lejos): " + JSON.stringify(cuenta) + " animales: " + JSON.stringify(bichos));
});

// ------------------------------------------------------------------------------------------ caravanas
test("caravana: tres o cuatro camiones en fila, en la misma mano, con lugar para volver entre uno y otro", () => {
  const city = new City(null, { count: 42 }),
    me = { x: 20000, z: 2.2, h: Math.PI / 2, vx: 25, vz: 0 };
  tile.signals = [];
  tile.mx = tile.mz = 0;
  mundo.bump = () => null;
  mundo.clock = 0;
  city.tick(0, mundo, { ...me, z: 9000 });
  const lane = (r, t, w, out) => {
    const e = r.e;
    return Object.assign(out, { x: (r.dir > 0 ? e.ax : e.bx) + e.ux * r.dir * t - e.uz * r.dir * 2.2, z: (r.dir > 0 ? e.az : e.bz) + e.uz * r.dir * t + e.ux * r.dir * 2.2, fx: e.ux * r.dir, fz: e.uz * r.dir });
  };
  const arma = (clock, visible = () => false) => {
    city.clear();
    city.graph.build([tile], mundo.size);
    city.pool = [...city.graph.near(me.x, me.z, 560)].map((e) => ({ e, w: 1 }));
    city.target = 5;
    city.clock = clock;
    let f = [];
    for (let k = 0; k < 400 && !f.length; k++) f = caravana(city, me, 560, visible, lane);
    return f;
  };
  assert.equal(arma(0).length, 0, "no al empezar");
  let clock = 1000;
  for (let k = 0; k < 30; k++) {
    const f = arma((clock += 1000));
    assert.ok(f.length === 3 || f.length === 4, "fila de " + f.length);
    assert.equal(city.target, 5 + f.length);
    assert.equal(city.pool.length > 0 && caravana(city, me, 560, () => false, lane).length, 0, "una por vez");
    f.forEach((c, i) => {
      assert.ok(["semi", "acoplado"].includes(c.kind) && Math.abs(c.z - 2.2 * Math.sign(c.vx)) < 0.01);
      assert.ok(c.x > me.x, "por delante");
      if (!i) return;
      const gap = (f[i - 1].x - c.x) * Math.sign(c.vx);
      assert.ok(Math.abs(gap - 72) < 0.01, "el primero, adelante: " + gap);
      assert.ok(c.pace > f[0].pace);
    });
  }
  assert.equal(arma(clock + 1000, () => true).length, 0, "nunca a la vista");
});
