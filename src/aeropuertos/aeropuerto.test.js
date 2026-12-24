import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Aeropuerto, aeropuertosCerca, dentro, juntos, pasosAeropuerto, pasosCerco, rectangulo } from "./aeropuerto.js";
import { Lote } from "../hitos/hitos-kit.js";
import { avion, PINTURAS } from "./avion.js";
import { plan, vuelo } from "./vuelos.js";
import { dibujarAeropuerto } from "./aeropuerto-dibujo.js";

const CARPETA = new URL("../../public/aeropuertos/", import.meta.url);
const leer = (id) => JSON.parse(fs.readFileSync(new URL(id + ".json", CARPETA), "utf8"));
// Una pista de este a oeste de 2.000 × 40 m, un rodaje, una plataforma con un hangar y una guía, y un predio de 2.400 × 700.
const chico = () => ({
  id: "x", nombre: "Prueba", lat: -34, lon: -58,
  pistas: [{ e: [-10000, 0, 10000, 0], w: 40, s: 0, r: "09/27" }],
  rodajes: [{ e: [0, 0, 0, 1500], w: 20 }],
  plataformas: [[-1500, 1500, 1500, 1500, 1500, 2600, -1500, 2600]],
  predio: [[-12000, -3500, 12000, -3500, 12000, 3500, -12000, 3500]],
  terminales: [], hangares: [{ a: [-400, 2700, 400, 2700, 400, 3100, -400, 3100] }], torres: [], mangas: [],
  puestos: [[0, 1700, 0, 2300]],
});
const lote = () => ({ t: [], tri(...q) { this.t.push(q); }, quad(a, b, c, d, color) { this.t.push([a, b, c, color], [a, c, d, color]); } });
const correr = (g) => { let n = 0, r; while (!(r = g.next()).done) n++; return { n, value: r.value }; };

test("el pavimento, el predio y lo que hay que dejar libre", () => {
  const a = new Aeropuerto(chico());
  assert.ok(Math.abs(a.borde(300, 50) - 30) < 1e-6 && Math.abs(a.borde(300, 0) + 20) < 1e-6);
  assert.ok(a.borde(0, 200) < -40 && a.borde(0, 100) < -9);
  assert.equal(a.borde(5000, 5000), Infinity);
  assert.deepEqual([a.piso(300, 0), a.piso(50, 200), a.piso(300, 60)], [1, 2, 0]);
  assert.ok(a.adentro(-1100, 300) && !a.adentro(-1100, 400));
  assert.ok(a.libre(500, 90) < 0, "la franja de la pista"); // ni una casa a 90 m del eje
  assert.ok(a.limpio(-1100, 300) < 0 && a.limpio(-1100, 420) > 0);
  assert.ok(a.pisa(-100, 200, 100, 200) && !a.pisa(300, 60, 300, 120));
});
test("el terreno queda nivelado en la pista y sigue como estaba lejos", () => {
  const a = new Aeropuerto(chico()),
    // Una loma de árboles y edificios sobre un campo con una pendiente del 1 %.
    crudo = (x, z) => 20 + x * 0.01 + (Math.hypot(x - 200, z - 60) < 50 ? 9 : 0);
  for (let x = -900; x < 900; x += 10) {
    const p = Math.abs(a.altura(x + 10, 0, crudo) - a.altura(x, 0, crudo)) / 10;
    assert.ok(p < 0.02, `pendiente ${p.toFixed(3)} en ${x}`);
    assert.ok(Math.abs(a.altura(x, 0, crudo) - 20 - x * 0.01) < 0.7);
  }
  assert.equal(a.altura(300, 200, crudo), crudo(300, 200)); // a 180 m
  assert.equal(a.altura(300, 900, crudo), crudo(300, 900));
});
test("una terminal contra la calle: se corre si la roza y queda abierta abajo si la cruza", () => {
  const con = (calle) => {
    const d = chico();
    d.terminales = [{ a: [4000, -2600, 5000, -2600, 5000, -2300, 4000, -2300] }]; // 100 × 30 m, de x 400 a 500 y z -260 a -230
    const a = new Aeropuerto(d),
      e = a.edificios.find((q) => q.tipo === "terminales");
    a.despejar(e, calle);
    return { a, e };
  };
  const nada = con(() => false);
  assert.ok(!nada.e.pasa && nada.e.p.some(([x, z]) => x === 400 && z === -260) && nada.a.hit(450, -245));
  // Una calle a lo largo de la pared de arriba, metida 2 m: las otras tres no se mueven.
  const roza = con((x, z, m = 0) => z < -258 + m);
  assert.ok(!roza.e.pasa && Math.min(...roza.e.p.map((q) => q[1])) >= -257 && Math.max(...roza.e.p.map((q) => q[1])) === -230);
  assert.ok(roza.a.muros.every((m) => m[1] >= -257 || Math.abs(m[0]) < 400));
  // Una que la cruza por el medio: se pasa por abajo y se choca en el resto.
  const cruza = con((x, z, m = 0) => Math.abs(x - 450) < 4 + m),
    out = [];
  cruza.a.obstacles(450, -260, 3, out);
  assert.ok(cruza.e.pasa.length && !out.length && !cruza.a.hit(450, -245));
  cruza.a.obstacles(410, -260, 3, out);
  assert.ok(out.length);
});
test("las marcas: con el centro adentro de lo ocupado y ninguna lejos", () => {
  const a = new Aeropuerto(chico()),
    m = a.marcas(-1000, -1000, 2000);
  assert.ok(m.length > 10);
  for (const q of m) assert.ok(q.pista && Math.min(q.edge(q.x, q.z), q.yardEdge(q.x, q.z)) < 0.8 && Math.abs(q.x) < 1300 && Math.abs(q.z) < 450);
  assert.equal(a.marcas(5000, 5000, 2000).length, 0);
  // Todo punto de la franja lo cubre alguna.
  for (let x = -900; x < 900; x += 37) assert.ok(m.some((q) => q.edge(x, 60) < 0.8), "sin marca en " + x);
  // Y las tiras finas que se agregan a mano, también: en el Aeroparque quedaban casas entre marca y marca.
  if (!fs.existsSync(CARPETA)) return;
  const aep = new Aeropuerto(leer("aep")),
    n = aep.marcas(aep.x - 2000, aep.z - 2000, 4000);
  assert.ok(aep.sinCasas.length && n.length < 900, n.length + " marcas");
  for (const p of aep.sinCasas)
    for (let k = 0; k < p.length; k++)
      for (let l = 0; l < p.length; l += 3) {
        const q = [(p[k][0] + p[l][0]) / 2, (p[k][1] + p[l][1]) / 2];
        if (dentro(p, ...q)) assert.ok(n.some((m) => m.edge(...q) < 0.8), q.map(Math.round).join());
      }
});
test("las superficies: cada tesela dibuja lo suyo, los triángulos miran arriba y el número es el del rumbo", () => {
  const a = new Aeropuerto(chico()),
    alto = () => 0;
  const total = { verde: 0, suelo: 0 };
  for (const [X, Z] of [[-2000, -1000], [0, -1000], [-2000, 1000], [0, 1000]]) {
    const l = { verde: lote(), suelo: lote(), pintura: lote() };
    correr(pasosAeropuerto(a, alto, { X, Z, S: 2000 }, l));
    for (const k of ["verde", "suelo", "pintura"])
      for (const [p, q, r] of l[k].t) {
        const area = ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2])) / 2;
        assert.ok(area > -1e-6, k + " dado vuelta");
        if (total[k] !== undefined) total[k] += area;
        if (k === "verde") for (const [x, , z] of [p, q, r]) assert.ok(x >= X - 0.01 && x <= X + 2000.01 && z >= Z - 0.01 && z <= Z + 2000.01);
      }
  }
  assert.ok(Math.abs(total.suelo - (2000 * 40 + 20 * 130 + 300 * 110)) < 2500, "piso " + total.suelo.toFixed(0));
  assert.ok(total.verde > 250000, "pasto " + total.verde.toFixed(0));
});
test("el cerco rodea el predio, salvo donde pasa una calle", () => {
  const a = new Aeropuerto(chico()),
    todo = [],
    corte = [];
  correr(pasosCerco(a, { X: -3000, Z: -3000, S: 6000 }, () => false, todo));
  correr(pasosCerco(a, { X: -3000, Z: -3000, S: 6000 }, (x) => Math.abs(x - 500) < 6, corte));
  const largo = (l) => l.reduce((s, q) => s + Math.hypot(q[2] - q[0], q[3] - q[1]), 0);
  assert.ok(Math.abs(largo(todo) - 2 * (2400 + 700)) < 10);
  assert.ok(largo(todo) - largo(corte) > 15 && largo(todo) - largo(corte) < 40);
});
test("el avión estaciona con la nariz hacia el edificio, entra en el tope y es de tamaño real", () => {
  const a = new Aeropuerto(chico()),
    [p] = a.puestos;
  assert.equal(a.puestos.length, 1);
  assert.ok(p.tz > 0.99 && p.z === 230);
  for (let k = 0; k < PINTURAS.length; k++) {
    const l = new Lote();
    avion(l, { x: 0, y: 0, z: 0, giro: 0, pintura: k });
    assert.ok(l.triangulos < 1500 && l.dibujos === 1, "triángulos: " + l.triangulos);
    const q = l.partes.get("mate").pos,
      caja = [0, 1, 2].map((e) => q.filter((_, n) => n % 3 === e)).map((v) => [v.reduce((s, x) => Math.min(s, x)), v.reduce((s, x) => Math.max(s, x))]);
    assert.ok(Math.abs(caja[0][1] - caja[0][0] - 35) < 1 && Math.abs(caja[2][1] - 38.2) < 0.5 && caja[1][0] > -0.02 && caja[1][1] < 12.5, JSON.stringify(caja));
  }
});
// El tejido del cerco se pinta en un lienzo: acá, uno que no hace nada.
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
test("se choca con el avión, el hangar y el cerco, no con la pista", () => {
  const a = new Aeropuerto(chico()),
    mallas = [],
    { value } = correr(dibujarAeropuerto(a, { X: -1500, Z: -1500, S: 3000, clave: "0,0", alto: () => 0, calle: () => false, pone: (m) => mallas.push(m) }));
  assert.ok(value.lamparas.length % 3 === 0);
  assert.ok(a.hit(0, 280), "hangar");
  assert.ok(a.hit(0, 210) || a.puestos[0].vacio, "avión");
  assert.ok(a.hit(300, 350), "cerco");
  assert.ok(!a.hit(300, 0) && !a.hit(3000, 0));
  const o = [];
  a.obstacles(300, 349, 3, o);
  assert.ok(o.length && o.every((q) => q.length === 5));
  assert.ok(mallas.length < 24, "mallas: " + mallas.length);
});
test("lejos de todo no se pide ni se calcula nada", async () => {
  const mundo = { x: 0, z: 0, size: 2000 },
    project = (lat, lon) => [lon, lat];
  let pedidos = 0;
  const op = { lista: [["x", "Prueba", 0.5, 0.5, 1200, 350]], bajar: async () => (pedidos++, chico()) };
  assert.equal(juntos(await aeropuertosCerca(mundo, project, 20000, 0, 2000, op)), null);
  assert.equal(pedidos, 0);
  assert.equal(mundo.aeropuertos, undefined);
  const a = juntos(await aeropuertosCerca(mundo, project, 0, 0, 2000, op)),
    b = juntos(await aeropuertosCerca(mundo, project, 2000, 0, 2000, op));
  assert.equal(pedidos, 1);
  assert.equal(a.lista[0], b.lista[0]);
  assert.equal(mundo.aeropuertos.length, 1);
});
test("los datos: índice completo y los cuatro aeropuertos de prueba", { skip: !fs.existsSync(CARPETA) }, () => {
  const indice = JSON.parse(fs.readFileSync(new URL("indice.json", CARPETA), "utf8"));
  assert.ok(indice.length > 800);
  for (const [id, , lat, lon] of indice) {
    assert.ok(fs.existsSync(new URL(id + ".json", CARPETA)), id);
    assert.ok(lat < -21 && lat > -56 && lon < -53 && lon > -74, id);
  }
  for (const [id, puestos, edificios] of [["aep", 30, 8], ["eze", 40, 5], ["cor", 8, 1], ["brc", 4, 1]]) {
    const a = new Aeropuerto(leer(id));
    assert.ok(a.puestos.length >= puestos, id + ": " + a.puestos.length + " puestos");
    assert.ok(a.edificios.length >= edificios, id + ": " + a.edificios.length + " edificios");
    // Ningún avión encima de otro, de un edificio ni en la pista.
    a.puestos.forEach((p, k) => {
      assert.ok(a.borde(...p.C, "pista") > 40 && !a.enEdificio(...p.C));
      for (const q of a.puestos.slice(k + 1)) assert.ok(Math.hypot(p.C[0] - q.C[0], p.C[1] - q.C[1]) > 16, id);
    });
  }
});
test("dentro y rectangulo", () => {
  assert.ok(dentro([[0, 0], [10, 0], [10, 10], [0, 10]], 5, 5) && !dentro([[0, 0], [10, 0], [10, 10], [0, 10]], 15, 5));
  const r = rectangulo([[0, 0], [20, 20], [15, 25], [-5, 5]]);
  assert.ok(Math.abs(r.hw - 14.14) < 0.01 && Math.abs(r.hd - 3.54) < 0.01 && Math.abs(r.llena - 1) < 1e-6);
});
test("el vuelo: sin saltos, toca en la pista, no se pasa y se va volando", () => {
  for (const L of [1990, 3300]) {
    const { total } = plan(L);
    let antes = vuelo(0, L),
      tocado = false;
    assert.ok(antes.h > 150 && antes.s < -3000);
    for (let t = 0.1; t < total; t += 0.1) {
      const e = vuelo(t, L);
      assert.ok(Math.abs(e.s - antes.s) < 9 && Math.abs(e.h - antes.h) < 1.6 && Math.abs(e.nariz - antes.nariz) < 0.03, `salto en ${t.toFixed(1)}`);
      if (e.h < 0.05) (tocado = true), assert.ok(e.s > 100 && e.s < L - 40, `en el suelo en ${e.s.toFixed(0)}`);
      antes = e;
    }
    assert.ok(tocado && antes.h > 400);
    assert.equal(vuelo(total + 1, L), null);
  }
});
