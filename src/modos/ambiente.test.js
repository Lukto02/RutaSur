import test from "node:test";
import assert from "node:assert/strict";
import { Ambiente, RANGOS, RIVALES } from "./ambiente.js";

const memoria = (ini = {}) => {
  const m = new Map(Object.entries(ini));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m };
};

test("ganar suma respeto y perder saca la mitad, sin bajar de cero; queda guardado", () => {
  const s = memoria(),
    a = new Ambiente(s);
  assert.equal(a.anota({ id: "rulo", res: "perdio" }).pts, 0, "sin nada que perder, no pierde nada");
  assert.equal(a.debe("rulo"), "yo");
  assert.equal(a.enJuego("rulo"), 15, "la revancha vale una vez y media");
  a.anota({ id: "rulo", res: "gano", D: 400, yo: 15.2, el: 15.9 });
  assert.equal(a.respeto, 15);
  a.anota({ id: "colo", res: "falsa" });
  assert.equal(a.respeto, 10);
  const b = new Ambiente(s);
  assert.equal(b.respeto, 10);
  assert.deepEqual(b.cuenta("rulo"), { g: 1, p: 1, racha: 1, mejor: 0.7 });
  assert.equal(b.historial.length, 3);
  assert.deepEqual({ ...b.total }, { g: 1, p: 2, a: 1, de: RIVALES.length });
});

test("lo que se suspende o corta la policía se anota, pero no cambia nada ni cuenta como revancha", () => {
  const a = new Ambiente(memoria());
  a.anota({ id: "marta", res: "gano" });
  const antes = a.respeto;
  a.anota({ id: "marta", res: "nula" });
  assert.equal(a.respeto, antes);
  assert.equal(a.cuenta("marta").racha, 1);
  assert.equal(a.debe("marta"), "el");
});

test("con respeto aparecen rivales nuevos, y no se van si se pierde", () => {
  const a = new Ambiente(memoria()),
    de = () => RIVALES.filter((r) => a.abierto(r)).length,
    vistos = new Set();
  assert.equal(de(), RIVALES.filter((r) => r.desde === 0).length);
  let nuevos = 0,
    n = 0;
  while (a.rango().n < RANGOS.length - 1 && n++ < 200) nuevos += a.anota({ id: a.elegir((n * 0.618) % 1).id, res: "gano" }).aparecen.length;
  assert.ok(n > 12 && n < 60, "tardó " + n + " picadas en llegar arriba");
  assert.equal(de(), RIVALES.length);
  assert.equal(nuevos, RIVALES.filter((r) => r.desde > 0).length, "cada uno avisa una sola vez");
  for (let i = 0; i < 60; i++) a.anota({ id: "vasco", res: "perdio" });
  assert.equal(a.respeto, 0);
  assert.equal(de(), RIVALES.length);
  for (let i = 0; i < 400; i++) vistos.add(a.elegir(i / 400).id);
  assert.equal(vistos.size, RIVALES.length, "todos te pueden buscar");
});

test("al que le ganás siempre, cada vez rinde menos; y el que quedó con ganas te busca más", () => {
  const a = new Ambiente(memoria()),
    pts = [];
  for (let i = 0; i < 8; i++) pts.push(a.anota({ id: "rulo", res: "gano" }).pts);
  assert.ok(pts.at(-1) < pts[1] / 2, pts.join(" "));
  const cuantas = (x) => {
    let n = 0;
    for (let i = 0; i < 1000; i++) n += x.elegir(i / 1000).id === "marta";
    return n;
  };
  const b = new Ambiente(memoria()),
    c = new Ambiente(memoria());
  b.anota({ id: "marta", res: "perdio" });
  b.anota({ id: "colo", res: "nula" });
  c.anota({ id: "colo", res: "nula" });
  assert.ok(cuantas(b) > cuantas(c) * 1.3);
  assert.equal(new Ambiente(memoria()).elegir(0.5, (r) => +(r.id === "marta")).id, "marta", "elige al que queda parejo con tu auto");
});

test("lo guardado roto o de otra versión no rompe nada; el historial no crece sin fin", () => {
  for (const v of ["{", "null", "[]", '{"respeto":"mucho","de":{"rulo":7,"nadie":{}},"historial":[1,{"r":"nadie","pts":3},{"r":"rulo","pts":5,"res":"gano"}]}', '{"respeto":-5,"de":{"rulo":{"g":null}}}']) {
    const a = new Ambiente(memoria({ "picadas:ambiente": v }));
    assert.equal(a.respeto, 0);
    assert.ok(Number.isFinite(a.enJuego("rulo")) && Number.isFinite(a.total.g));
  }
  const a = new Ambiente(memoria());
  for (let i = 0; i < 90; i++) a.anota({ id: "tano", res: i % 3 ? "perdio" : "gano" });
  assert.equal(a.historial.length, 40);
  assert.ok(new Ambiente({ getItem() { throw 1; }, setItem() { throw 1; } }).anota({ id: "tano", res: "gano" }));
});

test("cada rival tiene auto, armado, forma de correr y frases completas", () => {
  assert.equal(new Set(RIVALES.map((r) => r.id)).size, RIVALES.length);
  for (const r of RIVALES) {
    assert.ok(r.armado[0] <= r.armado[1] && r.armado[1] < 8 && r.desde < RANGOS.length, r.id);
    assert.ok(r.reac[0] >= 0.1 && r.reac[0] <= r.reac[1] && r.duerme + r.patina + r.tarde < 1, r.id);
    for (const q of ["reto", "gana", "pierde", "revancha"]) assert.ok(r.dice[q].length > 1 && r.dice[q].every((t) => t.length > 3 && t.length < 48), r.id + " " + q);
  }
});
