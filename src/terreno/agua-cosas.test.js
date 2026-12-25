import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { amarras, armarExplanada, armarPasarela, azarDe, camalotal, camalotes, cosasDelAgua, trazaMuelle } from "./agua-cosas.js";
import { CampoAgua } from "./agua.js";

const S = 2048;
function lago(cls = "lake") {
  const c = new CampoAgua(),
    p = c.pasos({ X: 0, Z: 0, S }, () => 10, [{ rings: [[[-32, 900], [S + 32, 900], [S + 32, 1500], [-32, 1500], [-32, 900]]], cls }], {});
  while (!p.next().done);
  return c;
}
const suelo = (A) => (x, z) => A.suelo(x, z, 14); // la tierra, 4 m arriba del agua
const linea = [[1000, 880], [1000, 960]]; // 20 m en tierra y 60 en el agua

test("muelle: arranca en la orilla, baja en rampa al piso sobre el agua y nunca queda enterrado", () => {
  const A = lago(),
    h = suelo(A),
    t = trazaMuelle(linea, A, h, 1),
    L = A.nivel(1000, 950);
  assert.ok(Math.abs(t.at(-1)[1] - (L + 1)) < 0.05, "en la punta, a un metro");
  for (let k = 0; k < t.length; k++) {
    assert.ok(t[k][1] >= h(t[k][0], t[k][2]) + 0.05, "enterrado en " + k);
    if (k) assert.ok(t[k - 1][1] - t[k][1] <= Math.hypot(t[k][2] - t[k - 1][2]) / 7 + 1e-6, "escalón en " + k);
  }
  assert.equal(trazaMuelle([[1000, 700], [1000, 760]], A, h, 1), null, "una vereda en tierra no es un muelle");
});

test("muelle: pilotes sólo en el agua, nada sobre una calzada ni afuera de la tesela", () => {
  const A = lago(),
    t = trazaMuelle(linea, A, suelo(A), 1),
    q = [];
  armarPasarela((...c) => q.push(c), t, A, {});
  assert.ok(q.length > 60);
  const hondas = q.filter((c) => Math.min(...c.slice(0, 4).map((p) => p[1])) < A.nivel(1000, 950) - 1);
  assert.ok(hondas.length && hondas.every((c) => c.slice(0, 4).every((p) => A.orilla(p[0], p[2]) > 0)));
  const nada = [];
  armarPasarela((...c) => nada.push(c), t, A, { libre: () => false });
  armarPasarela((...c) => nada.push(c), t, A, { inside: () => false });
  assert.equal(nada.length, 0);
});

test("botes: flotan enteros, no se pisan y en un puerto hay más que en un muelle suelto", () => {
  const A = lago(),
    largo = trazaMuelle([[1000, 880], [1000, 1200]], A, suelo(A), 1),
    puerto = amarras(largo, A, { puerto: true, azar: azarDe }),
    solo = amarras(largo, A, { azar: azarDe });
  assert.ok(puerto.length > 12 && solo.length < puerto.length / 2, [puerto.length, solo.length].join());
  for (const b of puerto) assert.ok(A.orilla(b.x, b.z) > 1.2 && Math.abs(b.y - A.nivel(b.x, b.z)) < 1e-6);
  for (const a of puerto) for (const b of puerto) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.4, "encimados");
  assert.deepEqual(amarras(largo, A, { puerto: true, azar: azarDe }), puerto, "siempre los mismos");
});

test("camalotes: en el Paraná y el Paraguay, sobre el agua y cerca de la orilla; no en Bariloche ni en Córdoba", () => {
  assert.ok(camalotal(-32.95, -60.62) > 0.9 && camalotal(-34.3, -58.7) > 0.5 && camalotal(-27.46, -58.85) > 0.9);
  for (const [a, o] of [[-41.1, -71.3], [-31.4, -64.2], [-38, -57.5], [-34.9, -56.2]]) assert.equal(camalotal(a, o), 0);
  const A = lago("river"),
    l = camalotes(A, { inside: () => true, azar: azarDe });
  const tramos = new Set(l.map(([x, z]) => (z < 1200 ? "n" : "s") + Math.floor(x / 20)));
  assert.ok(tramos.size > 40 && tramos.size < 120, "de un quinto a la mitad de la costa: " + tramos.size + " de 206 tramos");
  for (const [x, z] of l) assert.ok(A.orilla(x, z) >= 0.3 && A.orilla(x, z) < 9);
});

test("explanada: el piso mira para arriba, sea como sea que venga el anillo", () => {
  const A = lago();
  for (const a of [[[900, 950], [940, 950], [940, 990], [900, 990], [900, 950]], [[900, 950], [900, 990], [940, 990], [940, 950], [900, 950]]]) {
    const q = [];
    assert.ok(armarExplanada((...c) => q.push(c), a, [0, 1, 2, 0, 2, 3], A, suelo(A)));
    const piso = q.filter((c) => c.slice(0, 4).every((p) => p[1] === c[0][1])),
      area = piso.reduce((s, [p, u, v, w]) => {
        const de = (a, b, c) => ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2;
        assert.ok(de(p, u, v) > -1e-6 && de(p, v, w) > -1e-6, "boca abajo");
        return s + de(p, u, v) + de(p, v, w);
      }, 0);
    assert.ok(Math.abs(area - 1600) < 1 && new Set(piso.map((c) => c[4])).size > 2, "tapa toda la planta, en paños de tonos distintos: " + area);
  }
});

test("todo junto en una tesela: los muelles van al lote común y los botes, instanciados", () => {
  const A = lago(),
    g = new T.Group();
  let caras = 0;
  const p = cosasDelAgua({ A, group: g, solid: { quad: () => caras++ }, muelles: [{ linea: [[1000, 880], [1000, 1200]] }], puertos: [[1000, 900]], ll: () => [-41, -71.3], inside: () => true, suelo: suelo(A), onRoad: () => false });
  while (!p.next().done);
  assert.ok(caras > 200 && g.children.length >= 1 && g.children.length <= 2 && g.children.every((m) => m.isInstancedMesh));
});
