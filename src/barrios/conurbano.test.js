import test from "node:test";
import assert from "node:assert/strict";
import { ALTO, LADO, PLANO, Calcos, largoTexto, trazosDe, pintarPared } from "./grafitis.js";
import { VER, Vivo, azar, lugarDe, nivelDe, LIBRES } from "./conurbano.js";
import { Geo, Popular, casillaDe } from "./villa.js";
import * as B from "./basura.js";
import * as V from "./villa-piezas.js";

const lleno = (datos, f = 1) => Object.values(datos).flatMap((v) => (typeof v === "number" ? v * f : []));

test("el atlas entra en el lienzo y los dibujos no se pisan", () => {
  const todos = Object.values(PLANO).filter(Array.isArray).flat();
  assert.ok(PLANO.alto <= ALTO, `alto ${PLANO.alto}`);
  for (const r of todos) assert.ok(r.x >= 0 && r.x + r.w <= LADO && r.y + r.h <= ALTO && r.m > 0);
  for (let a = 0; a < todos.length; a++)
    for (let b = a + 1; b < todos.length; b++) {
      const p = todos[a],
        q = todos[b];
      assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `se pisan ${a} y ${b}`);
    }
});

test("el abecedario tiene todas las letras y el largo calculado es el que se dibuja", () => {
  for (const t of ["TREVALDO INTENDENTE", "ALMACÉN", "ÑANDÚ", "3 AM"]) {
    const p = trazosDe(t, 0, 0, 100);
    assert.ok(p.length >= t.replace(/ /g, "").length, t);
    const ancho = Math.max(...p.flatMap((l) => l.filter((_, k) => k % 2 === 0)));
    assert.ok(Math.abs(ancho - 100 * largoTexto(t)) < 30, `${t}: ${ancho} contra ${100 * largoTexto(t)}`);
  }
});

// Se prueba también lo que está apagado en el juego hasta mirarlo.
for (const k in VER) VER[k] = true;

test("firmas y basura según la zona", () => {
  const capital = lugarDe(-34.62, -58.44),
    sanIsidro = lugarDe(-34.477, -58.499),
    pueblo = lugarDe(-36.6, -61.5);
  assert.ok(capital.ciudad > 0.95 && capital.rico === 0);
  assert.ok(sanIsidro.rico > 0.9);
  assert.ok(pueblo.ciudad < 0.2);
  const avenida = nivelDe({ ...capital, comercio: 1 }),
    caro = nivelDe(sanIsidro),
    chico = nivelDe(pueblo),
    nuevo = nivelDe({ ...capital, tipo: "asentamiento" });
  assert.ok(avenida.firmas > 3 * caro.firmas && avenida.firmas > 5 * chico.firmas);
  assert.ok(caro.basura < 0.1 && nuevo.basura > 1.5 * avenida.basura);
  for (const z of [avenida, caro, chico, nuevo]) for (const v of lleno(z)) assert.ok(v >= 0 && v <= 1);
});

test("lo pintado queda adentro del paño de pared y del lado de afuera", () => {
  const z = { firmas: 1, politica: 0.4, club: 0.2, mural: 0.2, afiches: 0.5 };
  for (let k = 0; k < 300; k++) {
    const largo = 1 + (k % 15),
      alto = 1.9 + (k % 3),
      c = new Calcos();
    // Pared sobre el eje x mirando a +z: de afuera, la derecha es +x.
    pintarPared(c, { p: [0, 0], u: [1, 0], y: 0, largo, alto, rnd: azar(k, 3), z });
    for (let q = 0; q < c.xyz.length; q += 3) {
      assert.ok(c.xyz[q] >= -0.01 && c.xyz[q] <= largo + 0.01, `x ${c.xyz[q]} de ${largo}`);
      assert.ok(c.xyz[q + 1] >= 0 && c.xyz[q + 1] <= alto + 0.01, `y ${c.xyz[q + 1]} de ${alto}`);
      assert.ok(c.xyz[q + 2] > 0.01, "del lado de afuera");
    }
  }
});

test("las piezas tienen números sanos y pocos triángulos", () => {
  const casos = {
    bolsa: [50, (g, r) => B.bolsa(g, 0, 0, 0, r)],
    canasto: [320, (g, r) => B.canasto(g, 0, 0, 0, 1, 0, r)],
    microbasural: [1100, (g, r) => B.microbasural(g, 0, 0, 0, 1.3, r)],
    contenedor: [320, (g, r) => B.contenedor(g, 0, 0, 0, 1, 0, r)],
    auto: [160, (g, r) => B.autoViejo(g, 0, 0, 0, 1, 0, r)],
    perro: [200, (g, r) => V.perro(g, 0, 0, 0, 1, r)],
    altar: [420, (g, r) => V.altar(g, 0, 0, 0, 1, 0, 0, 1, r)],
    caracol: [420, (g) => V.caracol(g, 0, 0, 0, 2.7, 0)],
    canchita: [260, (g) => V.canchita(g, 0, 0, 1, 0, 28, 17, () => 0)],
  };
  for (const [nombre, [tope, fn]] of Object.entries(casos))
    for (let k = 0; k < 20; k++) {
      const g = new Geo();
      fn(g, azar(k, 9));
      assert.ok(g.xyz.every(Number.isFinite) && g.rgb.every(Number.isFinite), nombre);
      assert.ok(g.idx.length > 0 && g.idx.length / 3 <= tope, `${nombre}: ${g.idx.length / 3} triángulos`);
    }
});

test("casillas: muchas en el asentamiento nuevo, pocas en la villa vieja, ninguna de dos plantas", () => {
  const cuenta = (zona, pisos) => {
    let n = 0;
    for (let k = 0; k < 3000; k++) n += casillaDe(zona, pisos, k * 7919 + 13) ? 1 : 0;
    return n / 3000;
  };
  assert.ok(cuenta({ kind: "asentamiento", decade: 2020 }, 1) > 0.4);
  assert.ok(cuenta({ kind: "villa", decade: 1960 }, 1) < 0.1);
  assert.equal(cuenta({ kind: "asentamiento", decade: 2020 }, 2), 0);
  for (const l of LIBRES) assert.ok(l.length && l.every(([a, b]) => b > a && a >= 0 && b <= 1));
});

// Una calle de barrio popular con casas de los dos lados.
function escena() {
  const roads = [Object.assign([0, 64, 120, 64, 7, "minor", 0, 120, 64, 64], { lengthM: 120 })];
  const houses = [];
  for (let k = 0; k < 12; k++)
    for (const s of [-1, 1]) {
      const x0 = 4 + k * 9,
        z0 = 64 + s * 7,
        z1 = 64 + s * 15;
      houses.push({ vertices: [[x0, z0], [x0 + 6, z0], [x0 + 6, z1], [x0, z1]], x: x0 + 3, z: (z0 + z1) / 2, h: 3, area: 48, base: 0, frentes: [] });
    }
  const casas = { cells: new Map([["0,0", { houses, built: true, meshes: [] }]]) };
  const popular = new Popular([{ id: 1, kind: "villa", decade: 1980, density: 200, ring: [[-50, -50], [200, -50], [200, 200], [-50, 200]] }]);
  const mallas = [];
  const vivo = new Vivo({
    group: { add: (m) => mallas.push(m) },
    roads,
    height: () => 0,
    overlaps: (x, z, pad, no) => (roads[0] !== no && Math.abs(z - 64) < 3.5 + pad && x > -pad && x < 120 + pad ? roads[0] : undefined),
    casas,
    popular,
    owns: () => true,
    ll: () => [-34.65, -58.44],
  });
  vivo.tile = {};
  return { vivo, mallas };
}

test("una celda da a lo sumo dos mallas, siempre iguales, y no tapa la calzada", () => {
  const a = escena(),
    b = escena();
  for (const e of [a, b]) e.vivo.update(60, 64);
  assert.ok(a.mallas.length >= 1 && a.mallas.length <= 2, `${a.mallas.length} mallas`);
  a.mallas.forEach((m, k) => assert.deepEqual(m.geometry.attributes.position.array, b.mallas[k].geometry.attributes.position.array));
  const tri = a.mallas.reduce((s, m) => s + m.geometry.index.count / 3, 0);
  assert.ok(tri > 100 && tri < 30000, `${tri} triángulos`);
  // Lo que choca queda fuera del medio de la calle.
  const [c] = a.vivo.celdas.values();
  for (const e of c.choques) for (const z of [e[1], e[3]]) assert.ok(Math.abs(z - 64) > 1.4 + e[4], `choque a ${z - 64} m del eje`);
  // Quieto no rearma, y lejos se suelta.
  a.vivo.update(60, 64);
  assert.ok(a.mallas.length <= 2);
  a.vivo.update(900, 64);
  assert.equal(c.mallas, null);
});

test("se arma de a pasos: con el tiempo vencido sigue en el cuadro siguiente", () => {
  const { vivo, mallas } = escena();
  let cuadros = 0;
  while (!mallas.length && cuadros < 5000) vivo.update(60, 64, performance.now() + 0.05), cuadros++;
  assert.ok(mallas.length, "termina");
  assert.ok(cuadros > 1, `en ${cuadros} cuadros`);
});

test("con dos vías en paralelo, el paredón va sólo del lado de afuera", () => {
  const { vivo } = escena();
  const casas = vivo.casas,
    roads = vivo.roads;
  // Las vías a 40 y 45 m de la calle, del lado de abajo: casas de los dos lados.
  const v = new Vivo({ group: { add() {} }, roads, height: () => 0, overlaps: (x, z, pad) => (Math.abs(z - 64) < 3.5 + pad || Math.abs(z - 8) < 3 + pad ? roads[0] : undefined), casas, popular: null, rieles: [[[0, 28], [120, 28]], [[0, 33], [120, 33]]], owns: () => true, ll: () => [-34.65, -58.44] });
  v.tile = {};
  let n = 0;
  for (const c of v.celdas.values()) {
    for (const _ of v.armar(c));
    for (const [q, , z] of c.hay) if (q === "paredon") n++, assert.ok(z < 21 || z > 40, `paredón a z ${z}`);
  }
  assert.ok(n > 0, "hay paredón");
});
