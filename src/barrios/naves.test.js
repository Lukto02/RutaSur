import test from "node:test";
import assert from "node:assert/strict";
import { glorietaDePlaza, hiper, institucional, nave, naveDeCerca, planDeNave } from "./naves.js";
import { CHAPA, BLOQUE, NAVE } from "./fachadas.js";
import { redonda } from "../mapa/copas.js";

const semillas = Array.from({ length: 200 }, (_, k) => 300 + k * 7919);
const pincel = () => {
  const p = { caras: [], muros: [], carteles: [], liso: (c) => p.caras.push(c), muro: (c, col, franja) => p.muros.push([c, franja]), cartel: (c, k) => p.carteles.push([c, k]) };
  return p;
};
const rect = (L, D) => [[0, 0], [L, 0], [L, D], [0, D]], llano = () => 0;

test("un galpón es a dos aguas, con naves de 12 a 30 m, y no pasa mucho del alto medido", () => {
  for (const seed of semillas) for (const [L, D, h] of [[20, 40, 7], [60, 40, 9], [90, 30, 8], [30, 120, 6]]) {
    const p = pincel(), n = nave(p, { v: rect(L, D), f: 0, y: 0, h, seed, color: 1, techo: 2, suelo: llano }), ancho = (n.plan.fondo ? L : D) / n.plan.naves;
    assert.ok(ancho > 12 && ancho < 30, `${L}x${D}: ${ancho}`);
    const alto = Math.max(...p.caras.flat().map((q) => q[1]));
    assert.ok(alto > h && alto < h + 2.6, `${L}x${D} de ${h}: ${alto}`);
    assert.ok(p.caras.flat().every((q) => q.every(Number.isFinite)));
  }
});
test("tiene uno o dos portones al frente y las otras paredes son de chapa o de bloque, no de persiana de punta a punta", () => {
  for (const seed of semillas) {
    const p = pincel();
    nave(p, { v: rect(50, 60), f: 0, y: 0, h: 8, seed, color: 1, techo: 2, suelo: llano });
    const portones = p.muros.filter(([, f]) => f === NAVE);
    assert.ok(portones.length === 1 || portones.length === 2);
    for (const [c] of portones) assert.ok(c.every((q) => Math.abs(q[2]) < 1e-9), "el portón mira a la calle");
    assert.ok(p.muros.every(([, f]) => [CHAPA, BLOQUE, NAVE].includes(f)));
  }
});
test("dos galpones vecinos no son iguales: varios frontis y los dos materiales", () => {
  const planes = semillas.map((s) => planDeNave(30, 50, 8, s));
  assert.equal(new Set(planes.map((q) => q.frontis)).size, 4);
  assert.equal(new Set(planes.map((q) => q.material)).size, 2);
});
test("el cartel de un galpón queda sobre su frente, por afuera", () => {
  let hay = 0;
  for (const seed of semillas) {
    const p = pincel(), n = nave(p, { v: rect(30, 50), f: 0, y: 0, h: 8, seed, color: 1, techo: 2, suelo: llano });
    naveDeCerca(p, n, seed);
    for (const [c] of p.carteles) for (const [x, y, z] of c) hay++, assert.ok(x > 0 && x < 30 && z < 0 && z > -0.3 && y > 3 && y < 12, `${x}, ${y}, ${z}`);
  }
  assert.ok(hay > 100);
});
test("la entrada del hipermercado sale hacia la calle y el cartel entra en el paño", () => {
  for (const seed of semillas) {
    const p = pincel();
    hiper(p, { w: { a: 0, b: 0, c: 60, d: 0, len: 60, ox: 0, oz: -1 }, v: rect(60, 50), x: 30, z: 25, y: 0, top: 9, seed, area: 3000 });
    assert.equal(p.carteles.length, 1);
    for (const [x, y, z] of p.carteles[0][0]) assert.ok(z < -1.1 && y > 3.4 && y < 10.7 && x > 0 && x < 60);
  }
});
test("la puerta de una escuela: con marquesina, cartel y dentro del frente; en una pared de 5 m, nada", () => {
  const w = (len) => ({ a: 0, b: 0, c: len, d: 0, len, ox: 0, oz: -1 });
  for (const tipo of ["escuela", "jardin", "hospital", "comisaria", "bomberos", "biblioteca", undefined]) {
    const p = pincel();
    assert.equal(institucional(p, { w: w(20), y: 0, H: 3.2, tipo, seed: 9 }), true);
    assert.ok(p.carteles.length === 1 && Number.isInteger(p.carteles[0][1]), String(tipo));
    assert.ok(p.caras.flat().every(([x, , z]) => x > 0 && x < 20 && z <= 1e-9 && z > -2.5));
  }
  assert.equal(institucional(pincel(), { w: w(5), y: 0, H: 3.2, tipo: "escuela", seed: 9 }), false);
});
test("una planta redonda en una plaza es una glorieta: abierta, con techo; una cuadrada no", () => {
  const ronda = Array.from({ length: 12 }, (_, k) => [6 * Math.cos((k * Math.PI) / 6), 6 * Math.sin((k * Math.PI) / 6)]);
  assert.equal(redonda(ronda), true);
  assert.equal(redonda(rect(10, 10)), false);
  assert.equal(redonda(ronda.map(([x, z]) => [x * 3, z * 3])), false);
  const caras = [];
  glorietaDePlaza((c) => caras.push(c), ronda, 0, 0, 0, 5, llano);
  assert.ok(caras.flat().every((q) => q.every(Number.isFinite)));
  // Entre la baranda y el alero no hay pared: ninguna cara ancha a la altura de los ojos.
  for (const c of caras) {
    const ys = c.map((q) => q[1]), ancho = Math.max(...c.map((q) => Math.hypot(q[0] - c[0][0], q[2] - c[0][2])));
    assert.ok(!(ancho > 0.6 && Math.min(...ys) < 2.5 && Math.max(...ys) > 3.2), JSON.stringify(c));
  }
});
test("una redonda chica en la plaza es un quiosco cerrado, con mostrador y techo", () => {
  // San Juan, 25 de Mayo: dos octógonos de 14 y 12 m² que salían de ladrillo ciego.
  const ocho = Array.from({ length: 8 }, (_, k) => [2.1 * Math.cos((k * Math.PI) / 4), 2.1 * Math.sin((k * Math.PI) / 4)]);
  assert.equal(redonda(ocho), true);
  const caras = [];
  glorietaDePlaza((c) => caras.push(c), ocho, 0, 0, 0, 5, llano);
  assert.ok(caras.flat().every((q) => q.every(Number.isFinite)) && Math.max(...caras.flat().map((q) => q[1])) < 4);
  assert.ok(caras.some((c) => Math.min(...c.map((q) => q[1])) < 0 && Math.max(...c.map((q) => q[1])) > 2.5), "tiene paredes");
});
