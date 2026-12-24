import test from "node:test";
import assert from "node:assert/strict";
import {
  parseRefs,
  approachSpeeds,
  ruralLimit,
  chains,
  at,
  locate,
  townRuns,
  roadsidePoint,
  townAt,
  destinations,
  kmFit,
  kmMarks,
  kmByFunction,
  crosses,
  fenceLine,
} from "./roadside-plan.js";

// Tramo como los de world.js: [x, z, u, v, ancho, clase] con props.
const seg = (x, z, u, v, kind = "trunk", props = {}) => Object.assign([x, z, u, v, 8, kind], props);
// Calzada de prueba: tramos de 100 m sobre el eje x, de 0 a 1000.
const straight = (kind = "trunk", props = {}) => Array.from({ length: 10 }, (_, k) => seg(k * 100, 0, k * 100 + 100, 0, kind, props));
// Pisa la calzada si está a menos de 4 m (más el margen) de algún tramo.
const onRoadOf = (roads) => (x, z, pad = 0) =>
  roads.some((r) => {
    const dx = r[2] - r[0],
      dz = r[3] - r[1];
    const t = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - r[0] - t * dx, z - r[1] - t * dz) < r[4] / 2 + pad;
  });

test("refs del mapa base: nacionales, provinciales y varias juntas; los códigos de la red no", () => {
  assert.deepEqual(parseRefs("RN8"), [{ net: "RN", num: "8" }]);
  assert.deepEqual(parseRefs("RN9;RN34"), [
    { net: "RN", num: "9" },
    { net: "RN", num: "34" },
  ]);
  assert.deepEqual(parseRefs("RP 41"), [{ net: "RP", num: "41" }]);
  assert.deepEqual(parseRefs("RNA024"), [{ net: "RN", num: "A024" }]);
  assert.deepEqual(parseRefs("R.P. 2"), [{ net: "RP", num: "2" }]);
  assert.deepEqual(parseRefs("027-14"), []);
  assert.deepEqual(parseRefs(undefined), []);
});

test("límites de la ruta abierta", () => {
  assert.equal(ruralLimit("motorway"), 130);
  assert.equal(ruralLimit("trunk", true), 120);
  assert.equal(ruralLimit("trunk", false), 110);
  assert.equal(ruralLimit("secondary"), 100);
});

test("cadena: tramos seguidos de la misma ruta se unen; un cruce en ángulo recto no", () => {
  const roads = [...straight(), seg(500, -300, 500, 0, "secondary"), seg(500, 0, 500, 300, "secondary")];
  const cs = chains(roads);
  const main = cs.find((c) => c.kind === "trunk");
  assert.equal(main.segs.length, 10);
  assert.ok(Math.abs(main.length - 1000) < 1e-6);
  const side = cs.find((c) => c.kind === "secondary");
  assert.equal(side.segs.length, 2);
  // Punto y ubicación a lo largo.
  const p = at(main, 250);
  assert.ok(Math.abs(Math.abs(p.x - (main.pts[0][0] === 0 ? 250 : 750))) < 1e-6);
  const q = locate(main, 330, 12);
  assert.ok(Math.abs(q.d - 12) < 1e-6);
});

test("cadena de mano única: queda en el sentido de marcha aunque se empiece por el medio", () => {
  // Tramos de x = 1000 a 0 (oneway 1 = de (x,z) a (u,v)), desordenados.
  const roads = straight().map((r) => seg(r[2], 0.0, r[0], 0.0, "trunk", { oneway: 1 }));
  roads.reverse();
  const [c] = chains([roads[5], ...roads.slice(0, 5), ...roads.slice(6)]);
  assert.equal(c.segs.length, 10);
  assert.ok(c.pts[0][0] > c.pts.at(-1)[0], "va de x = 1000 a x = 0");
});

test("tramos urbanos: se tapan huecos cortos y se sacan pedazos chicos", () => {
  const [c] = chains(straight());
  const forward = c.pts[0][0] === 0;
  const X = (d) => (forward ? d : 1000 - d);
  // Ciudad de 400 a 1000, una plaza sin casas de 600 a 680 y un casco de estancia en 100..180.
  const homes = (x) => {
    const d = forward ? x : 1000 - x;
    if (d >= 100 && d <= 180) return 30;
    if (d >= 600 && d <= 680) return 2;
    return d >= 400 ? 30 : 0;
  };
  const runs = townRuns(c, (x, z) => homes(x, z));
  assert.equal(runs.length, 1);
  assert.ok(Math.abs(runs[0].from - 400) <= 25 && runs[0].to >= 975, JSON.stringify(runs));
  assert.equal(runs[0].openStart, false);
  assert.equal(runs[0].openEnd, true);
  void X;
});

test("entrada sólo con campo de verdad del otro lado (no un parque en medio de la ciudad)", () => {
  const roads = Array.from({ length: 30 }, (_, k) => seg(k * 100, 0, k * 100 + 100, 0));
  const [c] = chains(roads);
  const fwd = c.pts[0][0] === 0;
  // Campo hasta 1000, ciudad de 1000 a 1800, parque de 1800 a 2100, ciudad hasta 3000.
  const homes = (x) => {
    const d = fwd ? x : 3000 - x;
    return d < 1000 || (d > 1800 && d < 2100) ? 0 : 30;
  };
  const runs = townRuns(c, homes, { gap: 800, min: 300, lead: 400 });
  assert.equal(runs.length, 1, JSON.stringify(runs));
  assert.equal(runs[0].openStart, false);
  assert.equal(runs[0].openEnd, true);
  // Sin `lead`, con el hueco chico de siempre: el parque parte la ciudad en dos.
  assert.equal(townRuns(c, homes).length, 2);
});

test("lo que cae fuera de lo conocido no es un cambio rural-urbano", () => {
  const [c] = chains(straight());
  const runs = townRuns(c, () => 30, { known: (x) => x > 300 && x < 700 });
  assert.equal(runs.length, 1);
  assert.equal(runs[0].openStart, true);
  assert.equal(runs[0].openEnd, true);
});

test("cartel al costado: nunca sobre la calzada, ni la propia ni la de al lado", () => {
  const roads = [...straight(), ...straight("trunk").map((r) => seg(r[0], 9, r[2], 9))];
  const onRoad = onRoadOf(roads);
  const [c] = chains(roads.slice(0, 10));
  for (const d of [0, 120, 500, 990])
    for (const o of [6, -6, 7.5]) {
      const p = roadsidePoint(c, d, o, onRoad);
      if (p) assert.ok(!onRoad(p.x, p.z, 0.8), `d ${d} o ${o}: ${p.x},${p.z}`);
    }
  // Del lado de la otra calzada (a 9 m) se corre hasta pasarla.
  const side = c.pts[0][0] === 0 ? 1 : -1;
  const p = roadsidePoint(c, 500, 6 * side, onRoad, { spare: 12 });
  assert.ok(p && Math.abs(p.z) > 13.5, JSON.stringify(p));
});

const places = [
  { name: "San Antonio de Areco", cls: 1, x: 0, z: 0, pop: 23000 },
  { name: "Solís", cls: 2, x: 9000, z: 0, pop: 800 },
  { name: "Capilla del Señor", cls: 1, x: 22000, z: 2000, pop: 9000 },
  { name: "Buenos Aires", cls: 0, x: 105000, z: 6000, pop: 3000000 },
  { name: "Duggan", cls: 2, x: -12000, z: 0, pop: 1500 },
  { name: "Estancia", cls: 3, x: 4000, z: 0, pop: 0 },
];

test("localidad de una entrada: la ciudad cerca gana al paraje más cerca", () => {
  assert.equal(townAt(places, 1500, 0).name, "San Antonio de Areco");
  assert.equal(townAt(places, 9300, 200).name, "Solís");
  assert.equal(townAt(places, 400000, 0), null);
});

test("destinos del cartel verde: adelante, del más cercano al más lejos, sin el pueblo que se deja", () => {
  const d = destinations(places, 1000, 0, 1, 0, "San Antonio de Areco");
  assert.deepEqual(
    d.map((p) => p.name),
    ["Solís", "Capilla del Señor", "Buenos Aires"],
  );
  assert.ok(d[2].km > 100 && d[2].km < 120);
  // Para el otro lado: Duggan.
  assert.deepEqual(
    destinations(places, -1000, 0, -1, 0, "San Antonio de Areco").map((p) => p.name),
    ["Duggan"],
  );
});

test("km de la ruta por mojones: dos mojones dan la recta y los km enteros caen en su lugar", () => {
  const [c] = chains(straight());
  const fwd = c.pts[0][0] === 0;
  // Km 110 en x = 200, km 110,5 en x = 700 (crece hacia x+).
  const fit = kmFit(c, [
    { x: 200, z: 5, km: 110 },
    { x: 700, z: -6, km: 110.5 },
  ]);
  assert.ok(fit);
  const marks = kmMarks(fit, c.length);
  assert.deepEqual(
    marks.map((m) => m.km),
    [110],
  );
  const p = at(c, marks[0].d);
  assert.ok(Math.abs(p.x - 200) < 1e-6, fwd + " " + p.x);
  // Mojones que no avanzan a 1 km por km: no se usan.
  assert.equal(kmFit(c, [{ x: 200, z: 0, km: 110 }, { x: 700, z: 0, km: 115 }]), null);
  // Uno solo y otro lejos alineado.
  const one = kmFit(c, [{ x: 200, z: 0, km: 110 }], [{ x: 5200, z: 30, km: 115 }]);
  assert.ok(one);
  assert.ok(Math.abs(at(c, kmMarks(one, c.length)[0].d).x - 200) < 1e-6);
});

test("km por una función del lugar: un mojón por entero, en el mismo lugar desde cualquier tesela", () => {
  const roads = straight();
  const [c] = chains(roads);
  // Km = 100 + x / 1000 (sube hacia el este): enteros 100 y 101 en x = 0 y x = 1000.
  const f = (x) => 100.4 + x / 1000;
  const marks = kmByFunction(c, f);
  assert.deepEqual(
    marks.map((m) => m.km),
    [101],
  );
  assert.ok(Math.abs(at(c, marks[0].d).x - 600) < 1e-6);
  assert.equal(marks[0].up, c.pts[0][0] === 0);
  // Media cadena (como la de la tesela vecina): el mismo mojón en el mismo x.
  const [half] = chains(roads.slice(4));
  const m2 = kmByFunction(half, f);
  assert.equal(m2.length, 1);
  assert.ok(Math.abs(at(half, m2[0].d).x - 600) < 1e-6);
});

test("cruce de segmentos", () => {
  assert.ok(crosses([0, 0], [10, 0], [5, -5], [5, 5]));
  assert.ok(!crosses([0, 0], [10, 0], [15, -5], [15, 5]));
});

test("alambrado: corta en el pueblo y en los caminos, con tranquera en los de tierra; los postes no pisan calzadas", () => {
  const roads = [...straight(), seg(300, 5, 300, 200, "track"), seg(700, 5, 700, 200, "secondary")];
  const onRoad = onRoadOf(roads);
  const [c] = chains(roads);
  const fwd = c.pts[0][0] === 0;
  const o = fwd ? 20 : -20; // del lado z > 0
  const across = (a, b) => {
    for (const r of roads.slice(10))
      if (crosses(a, b, [r[0], r[1]], [r[2], r[3]])) return { gate: r[5] === "track", w: 4, at: [r[0], (a[1] + b[1]) / 2] };
  };
  const run = fwd ? { from: 850, to: 1000 } : { from: 0, to: 150 };
  const { spans, gates } = fenceLine(c, o, { step: 10, runs: [run], onRoad, roadsAcross: across });
  assert.ok(spans.length > 50);
  for (const [a, b] of spans) {
    assert.ok(!onRoad(a[0], a[1], 1) && !onRoad(b[0], b[1], 1));
    assert.ok(Math.abs(a[1] - 20) < 1e-6);
    // Nada en el pueblo (x > 850).
    assert.ok(a[0] < 851 && b[0] < 851, `${a} ${b}`);
    // No cruza los caminos.
    assert.ok(!(Math.min(a[0], b[0]) < 300 && Math.max(a[0], b[0]) > 300));
    assert.ok(!(Math.min(a[0], b[0]) < 700 && Math.max(a[0], b[0]) > 700));
  }
  assert.equal(gates.length, 1);
  assert.ok(Math.abs(gates[0].x - 300) < 1e-6);
});

test("el tránsito baja de a poco al llegar a un pueblo: 110, 80 y 60", () => {
  const roads = Array.from({ length: 30 }, (_, k) => Object.assign([k * 60, 0, k * 60 + 60, 0, 8, "trunk"], { oneway: 0 }));
  const c = chains(roads)[0];
  Object.assign(c, { limit: 110, runs: [{ from: 1200, to: 1800 }], edges: [{ from: 1200, to: 1800, openStart: false, openEnd: true }] });
  roads[18].maxspeed = 40; // la de OSM no se toca
  approachSpeeds(c);
  const v = roads.map((r) => r.maxspeed);
  assert.equal(v[5], undefined);
  assert.equal(v[15], 80);
  assert.equal(v[18], 40);
  assert.equal(v[25], 60);
  const auto = Object.assign([0, 0, 60, 0, 8, "motorway"], {});
  approachSpeeds({ kind: "motorway", limit: 130, segs: [auto], cum: [0, 60], runs: [{ from: 0, to: 60 }], edges: [] });
  assert.equal(auto.maxspeed, undefined);
});
