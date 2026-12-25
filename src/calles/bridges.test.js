import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeRoads, deckAt, compatible, rise, span, stretchAbutments } from "./bridges.js";
test("Dos calzadas a distinta altura en el mismo punto", () => {
  const high = [-15, 0, 15, 0, 12],
    low = [0, -40, 0, 40, 9];
  high.bridge = 1;
  gradeRoads([high, low]);
  assert.equal(deckAt(high, 0, 0), 6.2);
  assert.equal(deckAt(low, 0, 0), 0);
  for (const [r, level] of [
    [high, 6.2],
    [low, 0],
  ]) {
    assert.ok(compatible(r, deckAt(r, 0, 0), level, 0));
    assert.ok(!compatible(r, deckAt(r, 0, 0), 6.2 - level, 0));
  }
  assert.ok(!compatible(high, 6.2, 6.2, 7));
});
test("El auto sube y baja en ambos sentidos sin saltos entre segmentos", () => {
  const parts = [
    [-150, 0, -52, 0, 12],
    [-15, 0, -52, 0, 12],
    [-15, 0, 15, 0, 12],
    [15, 0, 150, 0, 12],
  ];
  parts[2].bridge = 1;
  gradeRoads(parts);
  for (const s of [-1, 1]) {
    let h = 0;
    for (let i = -150; i <= 150; i++) {
      const x = i * s,
        r = parts.find(
          ([a, , b]) => x >= Math.min(a, b) && x <= Math.max(a, b),
        );
      const y = deckAt(r, x, 0);
      assert.ok(compatible(r, y, h, 0) && Math.abs(y - h) < 0.073);
      h = y;
      if (!i) assert.equal(h, 6.2);
    }
    assert.equal(h, 0);
  }
});
test("El empalme entre teselas conserva la cota de la rampa", () => {
  const r = [-100, 0, 0, 0, 12];
  gradeRoads([r], (x) => (x === 0 ? 4 : 0));
  assert.equal(deckAt(r, 0, 0), 4);
  assert.equal(deckAt(r, -100, 0), 0);
});
test("Puente corto sobre agua a nivel; sobre una calle o una vía, alto", () => {
  const canal = [
    [-100, 0, -10, 0, 12],
    [-10, 0, 10, 0, 12],
    [10, 0, 100, 0, 12],
  ];
  canal[1].bridge = 1;
  gradeRoads(canal, undefined, { rails: [] });
  assert.equal(deckAt(canal[1], 0, 0), 0);
  const street = [
    [-10, 0, 10, 0, 12],
    [0, -40, 0, 40, 9],
  ];
  street[0].bridge = 1;
  gradeRoads(street, undefined, { rails: [] });
  assert.equal(deckAt(street[0], 0, 0), 6.2);
  const rail = [[-10, 0, 10, 0, 12]];
  rail[0].bridge = 1;
  gradeRoads(rail, undefined, { rails: [[[0, -50], [0, 50]]] });
  assert.equal(deckAt(rail[0], 0, 0), 6.2);
  const river = [[-60, 0, 60, 0, 12]];
  river[0].bridge = 1;
  gradeRoads(river, undefined, { rails: [] });
  assert.equal(deckAt(river[0], 0, 0), 6.2);
});

test("Estribo con conos de talud que no pisan la calle de abajo y sin muro lleno", () => {
  // Puente de 30 m (oeste-este) sobre una calle norte-sur de 9 m en x = 0, con sus rampas.
  const roads = [[-200, 0, -15, 0, 12], [-15, 0, 15, 0, 12], [15, 0, 200, 0, 12], [0, -100, 0, 100, 9]];
  roads[1].bridge = 1;
  gradeRoads(roads, undefined, { rails: [] });
  const r = roads[1];
  // Terreno plano: pt como el de world.js (sin inglete).
  const pt = (t, o, h, floor) => [r[0] + t, floor ? h : h + rise(r, t), o];
  const overlaps = (x, z, pad, ignore, below) => (Math.abs(x) < 4.5 + pad && (below == null || 0 < below) ? roads[3] : undefined);
  const quads = [];
  const solid = { quad: (...v) => quads.push(v), tri: (...v) => quads.push(v) };
  for (let t = 0; t < 30; t += 6) span(r, t, t + 6, pt, solid, overlaps);
  let low = 0,
    tall = 0;
  for (const q of quads) {
    const pts = q.filter(Array.isArray);
    // Nada bajo los 2 m a menos de 0,8 m del borde de la calle (4,5 m del eje).
    for (const [x, y] of pts) if (y < 2 && Math.abs(x) < 5.3) low++;
    const ys = pts.map((v) => v[1]);
    // Una cara de hormigón del piso a la losa: el muro lleno de antes.
    if (q.at(-1) === 0xa3a29c || q.at(-1) === 0x83827c) if (Math.max(...ys) - Math.min(...ys) > 5) tall++;
  }
  assert.equal(low, 0);
  assert.equal(tall, 0);
  // Hay conos: pasto que llega cerca del piso a los costados del puente.
  assert.ok(quads.some((q) => q.filter(Array.isArray).some(([x, y, z]) => y < 1 && Math.abs(z) > 8)));
});

test("Terraplén con una calle al lado: talud más parado hasta el pie, no muro de toda la altura", () => {
  // Terraplén de 5 m (oeste-este, z = 0) y una calle de 6 m paralela con su eje en z = 15,5: de la banquina
  // (z = 6,6) al borde de la calle menos 0,5 (z = 12) hay 5,4 m; 1:1,7 pide 8,5 y 1:1 entra.
  const r = [0, 0, 6, 0, 12];
  Object.assign(r, { start: 5, end: 5, lengthM: 6 });
  const pt = (t, o, h, floor) => [t, floor ? h : h + rise(r, t), o];
  const overlaps = (x, z, pad) => (Math.abs(z - 15.5) < 3 + pad ? 1 : undefined);
  const quads = [];
  const solid = { quad: (...v) => quads.push(v), tri: (...v) => quads.push(v) };
  span(r, 0, 6, pt, solid, overlaps);
  const pts = (q) => q.filter(Array.isArray);
  const tall = quads.filter((q) => (q.at(-1) === 0xa3a29c || q.at(-1) === 0x83827c) && Math.max(...pts(q).map((v) => v[1])) - Math.min(...pts(q).map((v) => v[1])) > 1);
  assert.equal(tall.length, 0);
  // El pasto llega al piso del lado de la calle sin pisarla.
  const grass = quads.filter((q) => q.at(-1) !== 0xa3a29c && q.at(-1) !== 0x83827c && q.at(-1) !== 0xc2c0b8);
  assert.ok(grass.some((q) => pts(q).some(([, y, z]) => y < 0.1 && z > 10)));
  assert.ok(grass.every((q) => pts(q).every(([, , z]) => z < 12.1)));
  // Con la calle a 2 m de la banquina (1,5 m de talud, a 0,8 m de su borde), el resto (3,5 m) es muro al
  // pie, no de toda la altura.
  const quads2 = [];
  span(r, 0, 6, pt, { quad: (...v) => quads2.push(v), tri: () => {} }, (x, z, pad) => (Math.abs(z - 12.1) < 3 + pad ? 1 : undefined));
  const walls = quads2.filter((q) => q.at(-1) === 0x83827c && pts(q).some(([, , z]) => z > 0));
  assert.ok(walls.length > 0 && walls.every((q) => Math.max(...pts(q).map((v) => v[1])) < 3.6));
});

test("Terraplén con la calle de abajo en diagonal: el pie del talud la sigue sin pisarla", () => {
  // Terraplén de 5 m (oeste-este) y una calle de 6 m a 45° (eje z = 16 + x): en la punta oeste hay 4 m de
  // lugar, en la este más de 8,5.
  const r = [0, 0, 6, 0, 12];
  Object.assign(r, { start: 5, end: 5, lengthM: 6 });
  const pt = (t, o, h, floor) => [t, floor ? h : h + rise(r, t), o];
  const dist = (x, z) => Math.abs(z - 16 - x) / Math.SQRT2;
  const overlaps = (x, z, pad) => (dist(x, z) < 3 + pad ? 1 : undefined);
  const quads = [];
  span(r, 0, 6, pt, { quad: (...v) => quads.push(v), tri: () => {} }, overlaps);
  const pts = (q) => q.filter(Array.isArray);
  const concrete = (q) => [0xa3a29c, 0x83827c, 0xc2c0b8].includes(q.at(-1));
  // El pasto no llega a la calle (a 3 m del eje) y en la punta este baja hasta el piso a 1:1,7.
  assert.ok(quads.filter((q) => !concrete(q)).every((q) => pts(q).every(([x, , z]) => z < 1 || dist(x, z) > 3.5)));
  assert.ok(quads.some((q) => !concrete(q) && pts(q).some(([x, y, z]) => x === 6 && y < 0.1 && z > 14)));
  // Hormigón: sólo un muro bajo al pie de la punta oeste.
  assert.ok(quads.filter(concrete).every((q) => Math.max(...pts(q).map((v) => v[1])) - Math.min(...pts(q).map((v) => v[1])) < 1.4));
});

test("Puente de OSM corto: el estribo se corre al terraplén hasta que entra el cono", () => {
  // Puente de 30 m (x de 0 a 30) a 6,2 m sobre una calle norte-sur de 8 m con vereda en x = 8: el estribo oeste
  // queda a 4 m del borde (1:1,7 pide 10,5 m). La rampa oeste (x de -60 a 0) sigue derecha.
  const q = Object.assign([-60, 0, 0, 0, 12, "motorway"], { start: 0, end: 6.2, lengthM: 60 });
  const r = Object.assign([0, 0, 30, 0, 12, "motorway"], { bridge: 1, start: 6.2, end: 6.2, lengthM: 30, abutA: true, abutB: true });
  const street = [8, -100, 8, 100, 8, "primary"];
  const overlaps = (x, z, pad, ignore) => (ignore !== street && Math.abs(x - 8) < 4 + 2.9 + pad ? street : undefined);
  stretchAbutments([q, r, street], overlaps);
  assert.equal(r.abutA, false);
  assert.equal(r.abutB, true);
  assert.ok(q.viaduct && q.viaduct[1] === 60 && q.viaduct[0] < 60 - 8 && q.viaduct[0] > 20);
  assert.deepEqual(q.abut, [q.viaduct[0], 1]);
  // Dibujo de la rampa: tablero (losa 0x6c6a64) en lo corrido, conos que no llegan a la calle con su vereda.
  const pt = (t, o, h, floor) => [q[0] + t, floor ? h : h + rise(q, t), o];
  const quads = [];
  const solid = { quad: (...v) => quads.push(v), tri: (...v) => quads.push(v) };
  for (let t = 0; t < 60; t += 6) span(q, t, Math.min(60, t + 6), pt, solid, overlaps);
  assert.ok(quads.some((v) => v.at(-1) === 0x6c6a64));
  const pts = (v) => v.filter(Array.isArray);
  assert.ok(quads.every((v) => pts(v).every(([x, y]) => y > 2 || x < 8 - 4 - 2.9 + 0.01 || v.at(-1) === 0x6c6a64)));
  // Sin muro de toda la altura.
  assert.ok(quads.every((v) => !(v.at(-1) === 0x83827c || v.at(-1) === 0xa3a29c) || Math.max(...pts(v).map((p) => p[1])) - Math.min(...pts(v).map((p) => p[1])) < 3));
});

test("Donde una rama entra al puente no hay defensa ni baranda cruzando los carriles", () => {
  const r = Object.assign([0, 0, 60, 0, 10, "trunk"], { bridge: 1 });
  gradeRoads([r]);
  const pt = (t, o, h) => [t, h + 6.2, o];
  const faces = (joined) => {
    const out = [];
    const solid = { quad: (a, b, c, d) => out.push([a, b, c, d]) };
    for (let t = 0; t < 60; t += 6) span(r, t, t + 6, pt, solid, () => null, solid, joined);
    // Lo que asoma más de 50 cm sobre la losa del lado +z, entre x = 20 y 40.
    return out.filter((q) => q.some((p) => p[1] > 6.8) && q.every((p) => p[2] > 4 && p[0] > 20.5 && p[0] < 39.5)).length;
  };
  assert.ok(faces(null) > 0);
  assert.equal(faces((x, z) => z > 0 && x > 20 && x < 40), 0);
  assert.equal(faces((x, z) => z > 0 && x > 45), faces(null), "en el resto sigue igual");
});

test("En el lago no hay cono de pasto: el tablero sigue hasta la orilla y el cono queda en tierra", () => {
  // Agua de x = -20 para la derecha; el puente de OSM arranca en x = 0, adentro del lago.
  const q = Object.assign([-100, 0, 0, 0, 12, "primary"], { start: 0, end: 8, lengthM: 100 });
  const r = Object.assign([0, 0, 60, 0, 12, "primary"], { bridge: 1, start: 8, end: 8, lengthM: 60, abutA: true, abutB: true });
  const moja = (x) => x > -20,
    nada = () => undefined;
  stretchAbutments([q, r], nada, moja);
  assert.equal(r.abutA, false);
  assert.ok(q.viaduct[0] <= -20 + 100 && q.viaduct[0] > 60, String(q.viaduct));
  const pt = (t, o, h, floor) => [q[0] + t, floor ? h : h + rise(q, t), o],
    pasto = [];
  q.moja = moja;
  for (let t = 0; t < 100; t += 5) span(q, t, t + 5, pt, { quad: () => {}, tri: () => {} }, nada, { quad: (...v) => pasto.push(v), tri: () => {} });
  assert.ok(pasto.length > 0);
  assert.ok(pasto.every((v) => v.filter(Array.isArray).every(([x]) => x < -19)));
});

test("El pie del terraplén se pierde en el suelo, en menos lugar en el pueblo; sobre otra calzada, no", () => {
  const faldas = (campo, overlaps = () => undefined) => {
    const r = Object.assign([0, 0, 30, 0, 12, "primary"], { start: 1, end: 5, lengthM: 30, campo }),
      pt = (t, o, h, floor) => [t, floor ? h : h + rise(r, t), o],
      pasto = { quad: () => {}, tri: () => {}, falda: { t: [], tri(a, b, c, col, uv) { this.t.push([[a, b, c], uv]); } } };
    for (let t = 0; t < 30; t += 6) span(r, t, t + 6, pt, { quad: () => {}, tri: () => {} }, overlaps, pasto);
    return { r, t: pasto.falda.t };
  };
  for (const [campo, ancho] of [[1, 4], [0, 2]]) {
    const { r, t } = faldas(campo);
    assert.ok(t.length > 0);
    for (const [p, uv] of t)
      p.forEach(([x, y, z], k) => {
        // Tapa entero al pie del talud (1:1,7), nada en la otra punta, y apoyada en el suelo.
        const pie = 6 + 1.7 * rise(r, x);
        assert.ok(Math.abs(Math.abs(z) - pie - ancho * uv[2 * k]) < 0.05, x + " " + z);
        assert.ok(uv[2 * k + 1] === -7 && y > 0 && y < 0.1);
      });
  }
  assert.ok(faldas(1, (x, z) => (z > 6 ? 1 : undefined)).t.every(([p]) => p.every(([, , z]) => z < 0)));
});
