import { pisadaEn } from "./cuadra.js";
import test from "node:test";
import assert from "node:assert/strict";
import { LOCALES, colorTorre, ladrilloVisto, lotes, pisadas, plantaBaja, rellenoPB, retiro, techoPB } from "./cuadra.js";

const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { Neighborhood } = await import("./suburb.js");

test("la planta baja apoya en la vereda en pendiente, sin zócalo de 2 m", () => {
  const loma = (x) => 0.08 * x;
  // Frente de 44 m con 8 % de pendiente: cada tramo de 5,5 m queda a menos de 30 cm de la vereda en sus puntas.
  const p = pisadas(loma, 0, 0, 44, 0, 0, -1, 8, loma(22), 3.4);
  for (const [j, y] of p.entries()) for (const f of [j / 8, (j + 1) / 8]) if (loma(f * 44) < loma(22) + 0.9) assert.ok(Math.abs(y - loma(f * 44)) < 0.45, `${j}: ${y}`);
  // A nivel no parte nada, y nunca deja menos que el alto de una puerta.
  assert.equal(pisadas(() => 5, 0, 0, 44, 0, 0, -1, 8, 5, 3.4), null);
  assert.ok(Math.max(...pisadas((x) => x, 0, 0, 44, 0, 0, -1, 8, 0, 3.4)) <= 1.0001);
});
test("en barranca la planta baja no se entierra, la puerta tiene alto de piso y arriba no queda hueco", () => {
  for (const p of [0.03, 0.1, 0.2]) {
    const g = (x) => p * x, H = 3, y = g(40) - 0.8;
    for (const [j, lo] of pisadas(g, 0, 0, 44, 0, 0, -1, 8, y, H).entries()) {
      const alta = g(((j + 1) / 8) * 44);
      if (alta < y + H - 2.4) assert.ok(lo >= alta - 0.06 && lo - alta <= 0.01, `${p} ${j}`);
      const t = techoPB(lo, y + H, H), r = rellenoPB(lo, y + H, H);
      assert.ok(t - lo <= H * 1.12 + 1e-9);
      let k = t;
      for (const [de, a] of r) assert.ok(Math.abs(de - k) < 0.03 && a > de), (k = a);
      assert.ok(Math.abs(k - (y + H)) < 0.03);
    }
  }
});
test("una casa de un piso medida en 5 m no estira la puerta: el dibujo llega a 4,2 m y lo de arriba es pretil", () => {
  for (const H of [4.4, 5]) {
    const foot = pisadas(() => 5, 0, 0, 10, 0, 0, -1, 1, 5, H);
    assert.ok(foot, "parte el frente aunque la vereda esté a nivel");
    const t = techoPB(foot[0], 5 + H, H);
    assert.ok(t - foot[0] <= 4.2 + 1e-9);
    assert.deepEqual(rellenoPB(foot[0], 5 + H, H).map(([a, b, v]) => [a === t, Math.abs(b - 5 - H) < 1e-9, v]), [[true, true, false]]);
  }
  // Un galpón sí: su portón ocupa el alto que tenga. Y un piso común no se parte.
  assert.equal(pisadas(() => 5, 0, 0, 10, 0, 0, -1, 1, 5, 7, Infinity), null);
  assert.equal(techoPB(5, 12, 7, Infinity), 12);
  assert.equal(pisadas(() => 5, 0, 0, 10, 0, 0, -1, 1, 5, 3.6), null);
});
test("un bloque largo se parte en lotes de unos 8,66 m que cubren todo el frente", () => {
  assert.equal(lotes(12, 5), null);
  for (const seed of [1, 77, 4021]) {
    const l = lotes(43, seed);
    assert.deepEqual(l, lotes(43, seed));
    assert.equal(l[0][0], 0);
    assert.equal(l.at(-1)[1], 1);
    for (const [i, [a, b]] of l.entries()) {
      assert.ok((b - a) * 43 > 5.5 && (b - a) * 43 < 12);
      if (i) assert.equal(a, l[i - 1][1]);
    }
  }
});
test("una torre tiene hall y ninguna vidriera se repite pegada", () => {
  for (let seed = 1; seed < 300; seed++) {
    const torre = plantaBaja(4, seed, 9, false),
      cuadra = plantaBaja(8, seed, 2, true);
    assert.equal(torre.filter((q) => q === 6).length, 1);
    assert.ok(torre.every((q) => [6, 7, 10].includes(q)));
    for (let j = 1; j < 8; j++) assert.notEqual(cuadra[j], cuadra[j - 1]);
    assert.ok(cuadra.every((q) => LOCALES[q].cartel));
  }
});
test("ladrillo visto: manda la foto; sin foto, la proporción del lugar", () => {
  assert.equal(ladrilloVisto("cordoba", 3, 9, [170, 105, 80]), true);
  assert.equal(ladrilloVisto("cordoba", 3, 9, [220, 215, 205]), false);
  const parte = (s, f) => Array.from({ length: 4000 }, (_, k) => ladrilloVisto(s, k * 97 + 5, f)).filter(Boolean).length / 4000;
  assert.ok(Math.abs(parte("cordoba", 8) - 0.34) < 0.04);
  assert.ok(parte("conurbano", 1) < 0.17);
  // Las torres, de revoque y hormigón: nada saturado.
  for (let s = 0; s < 200; s++) {
    const c = colorTorre(s * 31);
    assert.ok(((c >> 16) & 255) - (c & 255) < 50);
  }
});
test("los pisos retirados quedan adentro de la planta, corridos sólo del lado de la calle", () => {
  for (const v of [[[0, 0], [12, 0], [12, 20], [0, 20]], [[0, 20], [12, 20], [12, 0], [0, 0]]]) {
    const k = v.findIndex((p, i) => p[1] === 0 && v[(i + 1) % 4][1] === 0),
      facing = [0, 1, 2, 3].map((i) => i === k);
    let hubo = 0;
    for (let seed = 1; seed < 60; seed++) {
      const r = retiro(v, facing, 9, seed, "capital");
      if (!r) continue;
      hubo++;
      assert.equal(r.floors, 2);
      const zs = r.v.map((p) => p[1]);
      assert.ok(Math.abs(Math.min(...zs) - 2.8) < 0.01 && Math.max(...zs) > 19.9);
    }
    assert.ok(hubo > 20 && hubo < 50);
  }
  assert.equal(retiro([[0, 0], [12, 0], [12, 20], [0, 20]], [1, 0, 0, 0], 4, 3, "capital"), null);
});

// Una cuadra armada de verdad, con la calle en z = 0.
export function cuadra({ loma = 0, ll = [-31.419, -64.193], pisos = [2, 9, 1, 5], ancho = 12, locales = 6 } = {}) {
  const ground = (x) => loma * x,
    road = [-500, 0, 500, 0, 10, "secondary"];
  const houses = pisos.map((f, k) => {
    const x = k * ancho;
    return { vertices: [[x, 8], [x + ancho, 8], [x + ancho, 40], [x, 40]], h: f * 3.1 + 0.4, x: x + ancho / 2, z: 24, area: ancho * 32, coverage: 0.6 };
  });
  const group = { add() {} };
  const n = new Neighborhood(group, houses, [], ground, (x, z, r = 0) => Math.abs(z) < 5 + r && road, [], { all: 200, shops: [] });
  for (const h of houses) h.poiNear = locales;
  n.ll = () => ll;
  for (const c of n.cells.values()) n.build(c);
  return { n, houses, cells: [...n.cells.values()] };
}
const tris = (cells) => cells.flatMap((c) => c.meshes).reduce((s, m) => s + m.geometry.index.count / 3, 0);
test("Neighborhood arma lo mismo dos veces, sin NaN, y el frente apoya en la vereda", () => {
  const a = cuadra({ loma: 0.06 }),
    b = cuadra({ loma: 0.06 });
  assert.equal(tris(a.cells), tris(b.cells));
  for (const [i, c] of a.cells.entries())
    for (const [j, m] of c.meshes.entries()) {
      const p = m.geometry.attributes.position.array;
      assert.ok(p.every(Number.isFinite));
      assert.deepEqual(p, b.cells[i].meshes[j].geometry.attributes.position.array);
    }
  for (const h of a.houses) {
    // El piso es el del frente y cada pared a la calle quedó anotada para el relieve.
    assert.ok(Math.abs(h.base - 0.06 * h.x) < 0.01);
    assert.ok(h.frentes.length >= 1);
  }
});
test("un bloque bajo de 42 m sale con varios frentes distintos", () => {
  const { houses } = cuadra({ pisos: [1], ancho: 42, locales: 0, ll: [-34.65, -58.62] });
  assert.equal(houses[0].frentes.length, 5);
  assert.ok(new Set(houses[0].frentes.map((f) => f.frontStrip)).size > 1);
});

test("un edificio que toca un lugar reservado se recorta; sólo desaparece si no queda nada (baldío frente a la plaza de Escobar)", async () => {
  const { recortada, clearApron } = await import("./suburb.js"),
    lote = { x: 0, z: 0, c: 1, s: 0, hw: 6, hd: 6 },
    edge = (x, z) => Math.max(Math.abs(x) - 6, Math.abs(z) - 6),
    sitio = { x: 0, z: 0, aw: 14, ad: 14, edge, pista: { lotes: [lote] } },
    casa = (x0, z0, x1, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, area: (x1 - x0) * (z1 - z0), vertices: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] }),
    grande = recortada(casa(3, -10, 45, 12), [sitio]);
  assert.ok(grande && grande.area > 700, "queda la mayor parte");
  assert.ok(!clearApron(grande.vertices, [sitio]));
  assert.ok(grande.x > 20 && grande.x < 30 && Math.abs(grande.z - 1) < 0.01, "el centro es el de lo que quedó");
  assert.equal(recortada(casa(-5, -5, 5, 5), [sitio]), null);
  const lejos = casa(30, 30, 40, 40);
  assert.equal(recortada(lejos, [sitio]), lejos);
});
test("una pared que atraviesa la estación cuenta como choque y el edificio se recorta", async () => {
  const { recortada, clearApron } = await import("./suburb.js"), { Forecourt } = await import("./forecourt.js"), s = new Forecourt({ id: 5, w: 20, d: 10, angle: 0.6 }, 0, 0);
  const caja = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  assert.ok(clearApron(caja(-60, 3, 60, 14), [s]));
  assert.ok(!clearApron(caja(-60, 30, 60, 44), [s]));
  const h = recortada({ vertices: caja(-60, 3, 60, 14), x: 0, z: 8, area: 1320 }, [s]);
  assert.ok(h === null || !clearApron(h.vertices, [s]));
});
test("la pisada se busca por lugar: nunca pide un tramo que no existe", () => {
  const foot = [1, 2, 3];
  for (let m = 1; m <= 9; m++) for (let j = 0; j < m; j++) assert.ok(foot.includes(pisadaEn(foot, (j + 0.5) / m, 9)));
  assert.deepEqual([0, 1, 2].map((j) => pisadaEn(foot, (j + 0.5) / 3, 9)), foot);
  assert.equal(pisadaEn(null, 0.5, 9), 9);
});
