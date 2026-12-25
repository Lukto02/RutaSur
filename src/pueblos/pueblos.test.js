import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Pueblo, TIPO, leerPueblos, rectangulo } from "./pueblos.js";
import { Obra } from "./pueblos-kit.js";
import { iglesia, iglesiaDe, sismica, municipio, estacion } from "./pueblos-edificios.js";
import { plaza, adentro, trazado, medida, centro, civica } from "./pueblos-plaza.js";
import { closest } from "../fisica/physics.js";

const cuadrado = (x, z, l) => [[x - l, z - l], [x + l, z - l], [x + l, z + l], [x - l, z + l]],
  REGIONES = [[-36.8, -59.1], [-25.1, -66.2], [-42.9, -71.3], [-27.5, -55.1], [-32.9, -68.8], [-31.4, -60.9]];
// Un pueblo de juguete: plaza de 100 m entre cuatro calles, la iglesia y la comuna enfrente, una estación al norte.
const calles = [-60, 60, 180, -180].flatMap((v) => [[v, -400, v, 400, 9], [-400, v, 400, v, 9]]);
const nuevo = async (o = {}) => {
  const datos = {
    pueblos: [{ pueblo: "Prueba", clase: 1, poblacion: 9000, p: [0, 0] }],
    plazas: [{ principal: true, clase: 1, poblacion: 9000, pueblo: "Prueba", nombre: "Plaza San Martín", ring: cuadrado(0, 0, 52), sendas: [], detalles: [] }],
    edificios: [
      { tipo: TIPO.iglesia, x: 0, z: -85, w: 14, d: 30, giro: 0, marcas: 3, pisos: 0, alto: 0, nombre: "Parroquia" },
      { tipo: TIPO.municipio, x: 78, z: 0, w: 0, d: 0, giro: 0, marcas: 1, pisos: 0, alto: 0, nombre: "" },
      { tipo: TIPO.estacion, x: 0, z: -262, w: 28, d: 8, giro: 0, marcas: 16, pisos: 0, alto: 0, nombre: "Estación Prueba" },
      { tipo: TIPO.escuela, x: -90, z: 90, w: 0, d: 0, giro: 0, marcas: 0, pisos: 0, alto: 0, nombre: "Escuela 1" },
    ],
  };
  return new Pueblo({ datos, caja: [-500, -500, 1000], calles, vias: [[[-400, -250], [400, -250]]], ll: (x, z) => [-36.8 - z / 111000, -59.1 + x / 90000], ...o }).colocar();
};

test("iglesia, comuna, estación: enteras, fuera de la calle y con el choque de lo que se ve", async () => {
  const p = await nuevo();
  assert.deepEqual([p.cuenta.iglesias, p.cuenta.municipios, p.cuenta.estaciones, p.cuenta.plazas], [1, 1, 1, 1]);
  for (const q of p.enteros) {
    for (const [x, z] of Pueblo.borde(q)) for (const s of calles) assert.ok(closest(x, z, s).d >= s[4] / 2 + 1, `${q.clase} pisa una calle`);
    if (q.clase !== "tanque") assert.ok(p.hit(q.x, q.z), q.clase);
    const out = [];
    p.obstacles(q.x, q.z, 2, out);
    assert.ok(out.length, q.clase);
  }
  for (const v of [-60, 60]) for (let t = -300; t <= 300; t += 5) assert.ok(!p.hit(v, t) && !p.hit(t, v), "choque en la calle");
  // La iglesia mira a la plaza (al sur: su -z apunta a +z del mundo).
  const i = p.enteros.find((q) => q.clase === "iglesia");
  assert.ok(-Math.cos(i.h) > 0.9);
});
test("la plaza tiene arboleda sin pedirla por la dirección, y ningún árbol cae en un sendero ni en el medio", async () => {
  const p = await nuevo();
  assert.ok(p.arboles.length > 30, `${p.arboles.length} árboles en una hectárea`);
  for (const [x, z] of p.arboles) assert.ok(adentro(p.plazas[0].ring, x, z) && Math.hypot(x, z) > 9);
});
test("los senderos van arriba del manto verde donde el mapa base trae pasto, y al ras del suelo donde no", async () => {
  const p = await nuevo();
  p.verdes = [cuadrado(0, 0, 40)];
  p.montar({ group: { add() {} }, suelo: () => 9.84, manto: () => 9.955 });
  assert.ok(p.sueloPlaza(0, 0) > 9.955 && p.sueloPlaza(60, 0) === 9.84);
  const q = await nuevo();
  q.montar({ group: { add() {} }, suelo: () => 9.84 });
  assert.equal(q.sueloPlaza(0, 0), 9.84);
});
test("determinista", async () => {
  const f = (p) => JSON.stringify(p.enteros.map((q) => [q.clase, q.x, q.z, q.w, q.d, q.h, q.seed]));
  assert.equal(f(await nuevo()), f(await nuevo()));
});
test("no repite un lugar hecho a mano ni entra en el centro relevado", async () => {
  const p = await nuevo({ hitos: [{ borde: (x, z) => Math.hypot(x, z + 85) - 30 }] });
  assert.equal(p.cuenta.iglesias, 0);
  const q = await nuevo({ fuera: () => true });
  assert.equal(q.enteros.length + q.plazas.length, 0);
});
test("la iglesia de la plaza entra aunque la mancha del satélite pise la calle", async () => {
  const p = await nuevo({ huellas: [{ x: 78, z: 0, vertices: cuadrado(78, 0, 34), h: 5 }] });
  assert.equal(p.cuenta.municipios, 1);
});
test("saca la casa de abajo y deja las demás", async () => {
  const p = await nuevo(),
    casas = [{ x: 0, z: -85, vertices: cuadrado(0, -85, 9) }, { x: 200, z: 100, vertices: cuadrado(200, 100, 6) }];
  assert.equal(p.despejar(casas).length, 1);
  assert.ok(p.cubre(0, -85) && !p.cubre(200, 100));
  assert.ok(p.esPlaza(cuadrado(1, 1, 50)) && !p.esPlaza(cuadrado(300, 300, 50)));
});
test("modelos en todas las regiones: livianos, de a pasos y con versión lejana", () => {
  for (const [lat, lon] of REGIONES)
    for (let seed = 1; seed < 9; seed++)
      for (const [f, e] of [[iglesia, { w: 14, d: 30, marcas: 3 }], [iglesia, { w: 8, d: 14 }], [municipio, { w: 20, d: 14, letrero: "MUNICIPALIDAD" }], [municipio, { w: 38, d: 16, marcas: 4, letrero: "MUNICIPALIDAD" }], [estacion, { w: 28, d: 8, letrero: "PRUEBA", via: 4, anden: 32 }]]) {
        const p = new Pueblo({ caja: [0, 0, 1], ll: () => [lat, lon] }),
          k = new Obra(),
          l = new Obra();
        let pasos = 0;
        for (const _ of f(k, l, { ...e, seed, estilo: p.estilo(0, 0), poblacion: 9000, bajo: 0.6, cartel() {} })) pasos++;
        assert.ok(k.pos.every(Number.isFinite) && l.pos.every(Number.isFinite));
        assert.ok(k.triangulos > 60 && k.triangulos < 4500, `${f.name} ${k.triangulos}`);
        assert.ok(l.triangulos > 5 && l.triangulos < 160, `${f.name} lejos ${l.triangulos}`);
        // Nada sobresale de la planta más de lo que cubre una escalinata, un alero o el andén.
        let R = 0;
        for (let n = 0; n < k.pos.length; n += 3) if (k.pos[n + 1] > 0.3 && k.pos[n + 1] < 2.2) R = Math.max(R, Math.abs(k.pos[n]) - e.w / 2);
        assert.ok(R < 3, `${f.name} sobresale ${R}`);
      }
});
test("plaza: senderos y muebles adentro del anillo", () => {
  const ring = cuadrado(0, 0, 50);
  for (const s of trazado(ring, medida(ring), 6)) for (const [x, z] of s.p) assert.ok(Math.abs(x) <= 50.1 && Math.abs(z) <= 50.1);
  for (const estilo of ["pampeano", "noa", "nea", "andino", "cuyo", "litoral"]) {
    const k = new Obra(),
      p = { ring, sendas: [], detalles: [], principal: true, pueblo: "Prueba", poblacion: 9000, estilo, seed: 7, suelo: () => 0, cartel() {} };
    for (const _ of plaza(k, new Obra(), p));
    assert.ok(k.triangulos > 500 && k.triangulos < 12000, estilo + k.triangulos);
    assert.ok(p.choques.length && p.choques.every((c) => adentro(ring, c.x, c.z)));
  }
});
test("la plaza principal de una ciudad es un paseo embaldosado; la de un pueblo, no", () => {
  const ring = cuadrado(0, 0, 55),
    arma = (poblacion, sendas = []) => {
      const k = new Obra(),
        p = { ring, sendas, detalles: [], principal: true, pueblo: "Prueba", poblacion, estilo: "riojano", seed: 7, suelo: () => 0, cartel() {} };
      for (const _ of plaza(k, new Obra(), p));
      return { k, p, baldosa: k.mat.filter((m, i) => i % 2 === 0 && m === 10).length };
    };
  const ciudad = arma(180000),
    pueblo = arma(9000);
  assert.ok(ciudad.baldosa > 500 && pueblo.baldosa === 0, `${ciudad.baldosa} ${pueblo.baldosa}`);
  assert.ok(ciudad.p.choques.length > pueblo.p.choques.length, "más faroles");
  assert.ok(ciudad.k.mat.filter((m, i) => i % 2 === 0 && m === 9).length > 2 * pueblo.k.mat.filter((m, i) => i % 2 === 0 && m === 9).length, "césped en los canteros");
  assert.ok(ciudad.k.triangulos < 17000, String(ciudad.k.triangulos));
  assert.ok(civica(ciudad.p) && !civica({ ...ciudad.p, principal: false }));
  // Con pocos senderos en el mapa van las diagonales; el paseo del borde no sale de la plaza.
  const { sendas } = centro({ ...ciudad.p, sendas: [{ w: 2.8, p: [[-50, 0], [50, 0]] }] });
  assert.ok(sendas.length > 5);
  for (const s of sendas) for (const [x, z] of s.p) assert.ok(Math.abs(x) < 55 && Math.abs(z) < 55);
});
test("la iglesia principal de una ciudad es una catedral y no una capilla de adobe", () => {
  for (let seed = 0; seed < 60; seed++) {
    assert.ok(["dostorres", "clasica"].includes(iglesiaDe({ estilo: "cuyo", seed, marcas: 3, w: 35, poblacion: 180219, sismo: sismica(-29.41, -66.86) })));
    assert.ok(["moderna", "romanica"].includes(iglesiaDe({ estilo: "cuyo", seed, marcas: 3, w: 26, poblacion: 522029, sismo: sismica(-31.54, -68.53) })));
  }
  assert.ok([...Array(60).keys()].some((seed) => iglesiaDe({ estilo: "noa", seed, marcas: 3, w: 14, poblacion: 3000 }) === "colonial"), "la de un pueblo del NOA sigue igual");
  const k = new Obra(),
    l = new Obra();
  for (const _ of iglesia(k, l, { w: 35, d: 72, marcas: 3, seed: 5, estilo: "noa", poblacion: 180219, bajo: 0.6, cartel() {} }));
  assert.ok(k.pos.every(Number.isFinite) && k.triangulos < 6000 && l.triangulos < 260, `${k.triangulos} ${l.triangulos}`);
});
test("rectángulo mínimo", () => {
  const c = Math.cos(0.4),
    s = Math.sin(0.4),
    r = rectangulo([[-10, -4], [10, -4], [10, 4], [-10, 4]].map(([x, z]) => [x * c - z * s + 3, x * s + z * c]));
  assert.ok(Math.abs(r.w * r.d - 160) < 1e-6 && Math.abs(r.x - 3) < 1e-6 && r.lleno > 0.999);
});
test("los datos: cada tesela se lee y las plazas principales tienen su pueblo", () => {
  const dir = new URL("../../public/pueblos/", import.meta.url),
    lista = fs.readdirSync(dir).filter((f) => /^\d+-\d+\.json$/.test(f));
  assert.ok(lista.length > 3000);
  let principales = 0;
  for (const f of lista.filter((_, k) => k % 12 === 0)) {
    const d = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")),
      [a, b] = f.slice(0, -5).split("-").map(Number);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const q = leerPueblos(d, a * 8 + i, b * 8 + j, (x, z) => [x, z], 0);
        for (const p of q.plazas) {
          assert.ok(p.ring.length > 2 && p.ring.flat().every(Number.isFinite), f);
          if (p.principal) principales++, assert.ok(p.pueblo, f);
        }
        for (const e of q.edificios) assert.ok(e.tipo >= 1 && e.tipo <= 12, f);
      }
  }
  assert.ok(principales > 100);
});
