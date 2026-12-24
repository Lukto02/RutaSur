import test from "node:test";
import assert from "node:assert/strict";
import { HITOS, Hito, conArboles, conFaroles, fueraDeHitos, hitosCerca, mirar } from "./hitos.js";
import { nuevoKit, TOPE } from "./hitos-kit.js";

const ficha = { id: "prueba", nombre: "Prueba", provincia: "X", lat: -34.6, lon: -58.4, rumbo: 90, alto: 20, radio: 900, mirador: [-34.601, -58.4], huella: [{ x: 0, z: 0, w: 40, d: 20 }], choques: [{ x: 0, z: -5, w: 10, d: 4 }, { x: 15, z: 0, r: 1 }], fuente: "-" };

test("ejes: -z es el frente y x, su derecha", () => {
  const h = new Hito(ficha, { x: 100, z: 50 }), // mira al este
    [x, z] = h.punto(0, -10),
    [u, v] = h.punto(5, 0);
  assert.ok(Math.hypot(x - 110, z - 50) < 1e-9);
  assert.ok(Math.hypot(u - 100, v - 55) < 1e-9);
  assert.ok(Math.abs(mirar(ficha)) < 0.01); // el mirador está al sur: se mira al norte
});
test("lo ocupado, el piso plano y los choques", () => {
  const h = new Hito(ficha, { x: 0, z: 0 }),
    crudo = (x, z) => x * 0.05;
  assert.ok(h.borde(0, 19) < 0 && h.borde(12, 0) > 0);
  assert.equal(h.altura(5, 5, crudo), 0);
  assert.equal(h.altura(60, 0, crudo), 3);
  assert.ok(h.hit(5, 0) && h.hit(0, 15) && !h.hit(-6, -10));
  const m = h.marcas(-500, -500, 1000);
  assert.ok(m.length >= 2 && m.every((q) => q.edge(q.x, q.z) < 0));
});
test("un mundo guarda cada lugar una sola vez", () => {
  const w = { x: 0, z: 0, size: 1000 },
    p = () => [0.5, 0.5];
  hitosCerca(w, p, 0, 0, 1000, [ficha]);
  hitosCerca(w, p, 1000, 0, 1000, [ficha]);
  assert.equal(w.hitos.length, 1);
});
test("fichas completas y en la Argentina", () => {
  assert.equal(new Set(HITOS.map((f) => f.id)).size, HITOS.length);
  for (const f of HITOS) {
    const d = (a) => `${f.id}: ${a}`;
    for (const k of ["id", "nombre", "provincia", "fuente"]) assert.ok(f[k], d(k));
    assert.ok(f.lat < -21 && f.lat > -56 && f.lon < -53 && f.lon > -74, d("coordenadas"));
    assert.ok(f.radio >= 100 && f.radio <= 2500 && f.alto > 0 && Number.isFinite(f.rumbo), d("radio, alto o rumbo"));
    assert.ok(f.huella?.length || f.plano === false, d("huella"));
    const [a, b] = f.mirador,
      m = Math.hypot((a - f.lat) * 111320, (b - f.lon) * 111320 * Math.cos((f.lat * Math.PI) / 180));
    assert.ok(m > 8 && m < f.radio, d("mirador a " + m.toFixed(0) + " m"));
  }
});
const zonas = [...new Set(HITOS.map((f) => f.zona))];
for (const z of zonas)
  test("modelos de " + z + ": dentro del tope", async () => {
    const M = (await import(`./hitos/${z}-modelos.js`)).default;
    for (const f of HITOS.filter((f) => f.zona === z)) {
      assert.ok(M[f.id], "sin modelo: " + f.id);
      const k = nuevoKit(new Hito(f, { x: 0, z: 0 }));
      // El tamaño de cada paso se mide en triángulos y no en milisegundos: con la PC cargada, el reloj fallaba solo.
      let peor = 0,
        antes = 0;
      const paso = () => {
        const n = k.cerca.triangulos + k.lejos.triangulos;
        peor = Math.max(peor, n - antes);
        antes = n;
      };
      for (const _ of M[f.id](k)) paso();
      paso();
      assert.ok(k.cerca.triangulos <= TOPE.triangulos, `${f.id}: ${k.cerca.triangulos} triángulos`);
      assert.ok(k.cerca.dibujos <= TOPE.dibujos, `${f.id}: ${k.cerca.dibujos} dibujos`);
      assert.ok(k.lejos.triangulos > 0 && k.lejos.triangulos <= TOPE.lejosTriangulos && k.lejos.dibujos <= TOPE.lejosDibujos, `${f.id}, de lejos: ${k.lejos.triangulos} triángulos, ${k.lejos.dibujos} dibujos`);
      for (const p of k.cerca.partes.values()) assert.ok(p.pos.every(Number.isFinite) && p.nor.every(Number.isFinite), f.id + ": números inválidos");
      assert.ok(peor <= 5000, `${f.id}: un paso de ${peor} triángulos, faltan yield`);
    }
  });
test("un lugar tapa el agua del mapa y pone sus árboles y sus luces", () => {
  const f = { ...ficha, id: "plaza", rumbo: 0, arboles: [[2, 0, 3, "olmo", [0.1, 0.2, 0.05]], [900, 0, 3, "olmo"]], faroles: [[0, 5]] },
    h = new Hito(f, { x: 500, z: 500 }),
    T = [0, 0, 1000];
  const quedan = [],
    capa = fueraDeHitos([h], (p, r) => quedan.push(r[0].length)),
    cuadro = (x, l) => [[x, 495], [x + l, 495], [x + l, 505], [x, 505]];
  capa({}, [cuadro(495, 10)]); // la fuente
  capa({}, [[...cuadro(300, 400), [300, 495]]]); // un río que cruza
  capa({}, [cuadro(700, 10)]);
  assert.deepEqual(quedan, [5, 4]);
  const lista = [{ x: 100, z: 100, radius: 2 }];
  const con = conArboles(lista, [h], T);
  assert.equal(con.length, 2); // el que cae en otra tesela lo pone la otra
  assert.deepEqual([con[1].x, con[1].z, con[1].species, con[1].tinte], [502, 500, "olmo", [0.1, 0.2, 0.05]]);
  assert.equal(conArboles(lista, [], T), lista);
  const luces = conFaroles([1, 2, 3], [h], () => 10, T);
  assert.equal(luces.length, 6);
  assert.ok(luces[3] === 500 && luces[4] > 13 && luces[5] === 505);
  assert.equal(conFaroles(undefined, [], () => 0, T), undefined);
});
test("plaza de Escobar: nada en los senderos ni en la calzada", async () => {
  const { ARBOLES, FAROLES, BANCOS, BOLARDOS, PALMERAS, SENDEROS } = await import("./hitos/escobar-plaza-datos.js");
  assert.equal(SENDEROS.length, 8);
  assert.equal(PALMERAS.length, 8);
  assert.equal(BANCOS.length, 44); // los que dicen las notas de la obra
  for (const [x, z] of [...ARBOLES, ...FAROLES, ...BANCOS, ...PALMERAS]) {
    assert.ok(x > -48 && x < 47.2 && z > -64 && z < 66.3, `fuera de la manzana: ${x}, ${z}`);
    for (const { a, b, w } of SENDEROS) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L,
        o = Math.abs((z - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1])) / L;
      assert.ok(t < 0 || t > L || o >= w / 2 - 1e-6, `sobre un sendero: ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  for (const [x] of BOLARDOS) assert.ok(x > -48.6);
});
