import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

// El dibujo de los carteles usa un canvas: acá alcanza con uno que no haga nada.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => nada }) };
const { railways, pasaTren } = await import("./rail.js");

// Una vía que cruza en ángulo recto una calle de 8 m (eje en x = 0), en una bajada del 5 %.
function paso(curb, pendiente = 0.05) {
  const calle = Object.assign([0, -50, 0, 50, 8, "minor", -4, 4, -50, 50], { curb }),
    losas = [],
    group = new T.Group();
  railways({
    lines: [[[-30, 0], [30, 0]]], crossings: [], barriers: [], roads: [calle], height: (x) => x * pendiente, group,
    batch: { quad: (...q) => losas.push(q) }, onRoad: (x, z, pad) => Math.abs(x) < 4 + pad, inside: () => true,
  });
  const piezas = [];
  group.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
    for (let k = 0; k < o.count; k++) {
      o.getMatrixAt(k, m);
      m.premultiply(o.matrixWorld).decompose(p, q, s);
      piezas.push({ x: p.x + o.position.x, y: p.y + o.position.y, ancho: s.x, alto: s.y, largo: s.z, eje: new T.Vector3(0, 0, 1).applyQuaternion(q) });
    }
  });
  return { losas, durmientes: piezas.filter((p) => p.ancho > 2), rieles: piezas.filter((p) => p.ancho < 0.1) };
}

test("en la calle y la vereda no hay durmientes, y el piso de la vía no pisa el asfalto", () => {
  const { losas, durmientes } = paso(true);
  assert.ok(durmientes.length > 50);
  for (const d of durmientes) assert.ok(Math.abs(d.x) > 7, `durmiente a ${d.x}`);
  for (const l of losas) for (const p of l.slice(0, 4)) assert.ok(Math.abs(p[0]) > 3.9, `losa a ${p[0]}`);
});

test("el riel asoma entre 1 y 3 cm sobre la calzada y sobre la losa de la vereda", () => {
  const { rieles } = paso(true);
  for (const r of rieles) {
    const arriba = r.y + r.alto / 2 - r.x * 0.05, piso = Math.abs(r.x) < 4 ? 0 : Math.abs(r.x) < 7.1 ? 0.17 : null;
    if (piso !== null) assert.ok(arriba - piso > 0.01 && arriba - piso < 0.03, `a ${r.x.toFixed(1)} asoma ${(arriba - piso).toFixed(3)}`);
  }
});

test("los rieles siguen la pendiente y no quedan huecos", () => {
  const { rieles } = paso(false);
  assert.ok(Math.abs(rieles.reduce((s, r) => s + r.largo, 0) / 2 - 60) < 1.5);
  for (const r of rieles) assert.ok(Math.abs(r.eje.y / r.eje.x - 0.05) < 1e-3, `pendiente ${r.eje.y / r.eje.x}`);
});

test("un lote con vías no lleva reja, y uno al lado sí", () => {
  const vias = [[[5, -40], [5, 40]], [[100, 0], [140, 40]]];
  const lote = (a, d) => pasaTren(vias, [a, 0, 0], [d, 0, 0], 4);
  assert.equal(lote(0, 11), true);
  assert.equal(lote(11, 22), false);
  assert.equal(lote(-20, -9), false);
  assert.equal(lote(95, 106), true); // en diagonal
  assert.equal(lote(120, 131), false); // la misma diagonal, ya lejos del frente
  assert.equal(pasaTren([[[-50, 30], [50, 30]]], [0, 0, 0], [11, 0, 0], 4), false); // paralela, atrás
});

test("las señales van sólo donde hay una vía dibujada", () => {
  const calle = [0, -50, 0, 50, 8, "minor", -4, 4, -50, 50],
    con = (lines) => railways({ lines, crossings: [[0, 0]], barriers: [], roads: [calle], height: () => 0, group: new T.Group(), batch: { quad() {} }, onRoad: (x, z, pad) => Math.abs(x) < 4 + pad, inside: () => true }).crossings;
  assert.equal(con([[[-30, 0], [30, 0]]]), 1);
  assert.equal(con([]), 0);
  assert.equal(con([[[-30, 40], [30, 40]]]), 0);
});

test("las vías y los semáforos se arman en pasos cortos, y sale lo mismo que de una vez", async () => {
  const { railwaySteps } = await import("./rail.js"),
    { furnitureSteps, streetFurniture } = await import("./signals.js"),
    // Cuántas veces le preguntan al suelo en un paso: es lo que tarda.
    arma = (f, entero) => {
      let cuenta = 0, peor = 0, pasos = 0;
      const group = new T.Group(), lote = [], anota = (...q) => void lote.push(q), g = f({ group, lote: { quad: anota, tri: anota }, pregunta: () => (cuenta++, 0) });
      if (!entero) for (; ; pasos++) { cuenta = 0; if (g.next().done) break; peor = Math.max(peor, cuenta); }
      const m = [];
      group.traverse((o) => o.isInstancedMesh && m.push([...o.instanceMatrix.array]));
      return { sale: JSON.stringify([lote, m]), peor, pasos };
    },
    calles = [[0, -200, 0, 0, 8, "primary", -4, 4, -200, 0], [0, 0, 0, 200, 8, "primary", -4, 4, 0, 200], [-200, 0, 0, 0, 8, "primary", -200, 0, -4, 4], [0, 0, 200, 0, 8, "primary", 0, 200, -4, 4]],
    via = ({ group, lote, pregunta }) => ({ lines: [[[-300, 30], [300, 30]]], crossings: [[0, 30]], barriers: [], roads: calles, height: pregunta, group, batch: lote, balasto: lote, onRoad: (x, z, pad) => (pregunta(), Math.abs(x) < 4 + pad), inside: () => true }),
    luces = ({ group, lote, pregunta }) => [{ signals: [[0, 0]], stops: [[0, -90]], yields: [[90, 0]], crossings: [[0, -20], [0, 20], [-20, 0], [20, 0]] }, calles, pregunta, group, lote, null];
  const v = arma((o) => railwaySteps(via(o))), s = arma((o) => furnitureSteps(...luces(o)));
  assert.equal(v.sale, arma((o) => railways(via(o)), true).sale);
  assert.equal(s.sale, arma((o) => streetFurniture(...luces(o)), true).sale);
  assert.ok(v.pasos > 200 && v.peor < 40, `vías: ${v.pasos} pasos, ${v.peor} preguntas en uno`);
  assert.ok(s.pasos >= 7 && s.peor < 120, `semáforos: ${s.pasos} pasos, ${s.peor} preguntas en uno`);
});
