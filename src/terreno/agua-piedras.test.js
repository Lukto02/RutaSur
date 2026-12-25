// Ríos y lagos de canto rodado: dónde, hasta dónde se ensanchan y qué no tocan.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { aguaEn, brazos, CampoAgua, cauceDe, empalmar, holgura, lechoDe, pedregal } from "./agua.js";
import { caida, cintaDeLecho, costaDePiedra, nuevoLecho, pintaCantos } from "./agua-lecho.js";
import { aguaDeTesela, materiales } from "./agua-vista.js";
import { drawnHeight, finish, Relief } from "./relieve.js";

const S = 2048,
  baja = (x) => 100 - x * 0.015;
// Un río de línea que cruza la tesela de oeste a este bajando 1,5 %, en la montaña. mas: calles, casas y otras aguas.
function tesela({ X = 0, roads = [], casas = [], cls = "river", name, mas = [], piedra = () => 1, z = 1000 } = {}) {
  const r = new Relief((x) => baja(x), { X, Z: 0, S });
  if (piedra) r.pedregal = piedra;
  r.fromLayers((n, f) => {
    if (n === "waterway") {
      f({ class: cls, name }, [[[X - 32, z], [X + S + 32, z]]], 2);
      for (const m of mas) f({ class: m.cls }, [m.pts], 2);
    }
    if (n === "building") for (const c of casas) f({}, [c], 3);
  }, roads);
  return r;
}

test("pedregal: los Andes, su pie y las sierras; ni la pampa, ni el litoral, ni la costa", () => {
  for (const [n, a, o] of [["Jujuy", -24.19, -65.3], ["Mendoza", -32.89, -68.95], ["Bariloche", -41.13, -71.31], ["Ushuaia", -54.8, -68.3]]) assert.ok(pedregal(a, o) > 0.9, n);
  assert.ok(pedregal(-31.72, -65.01) > 0.6, "Mina Clavero");
  for (const [n, a, o] of [["Escobar", -34.35, -58.79], ["Córdoba", -31.42, -64.18], ["Mar del Plata", -38, -57.54], ["Neuquén", -38.95, -68.06], ["Iguazú", -25.6, -54.57]]) assert.equal(pedregal(a, o), 0, n);
});

test("el río de montaña se ensancha y se hace playo; el de la llanura y el que se llama canal, no", () => {
  const con = tesela(),
    s = con.streams[0];
  assert.ok(s.lecho && Math.max(...s.lecho) > 0.95);
  // A 9 m del eje, donde el río de siempre ya es orilla, hay lecho; y en el eje es playo.
  assert.ok(baja(1000) - con.at(1000, 1009) > 0.15);
  const sin = tesela({ piedra: null });
  assert.equal(sin.streams[0].lecho, undefined);
  assert.ok(baja(1000) - sin.at(1000, 1000) > baja(1000) - con.at(1000, 1000) + 1);
  assert.ok(!tesela({ name: "Canal Maestro" }).streams[0].lecho);
  assert.ok(!tesela({ name: "La Cañada" }).streams[0].lecho);
  // Sin pendiente no arrastra piedras.
  const llano = new Relief(() => 50, { X: 0, Z: 0, S });
  llano.pedregal = () => 1;
  llano.fromLayers((n, f) => n === "waterway" && f({ class: "river" }, [[[0, 1000], [S, 1000]]], 2), []);
  assert.ok(!llano.streams[0].lecho);
});

test("el ensanche no toca lo construido: pegado a una calle o una casa el terreno es el mismo que sin él", () => {
  // Una calle que corre al costado, a 17 m del eje, y una casa del otro lado, a 11.
  const calle = [900, 1017, 1300, 1017, 7, "minor"],
    casa = [[1000, 977], [1020, 977], [1020, 989], [1000, 989], [1000, 977]];
  const con = tesela({ roads: [calle], casas: [casa] }),
    sin = tesela({ roads: [calle], casas: [casa], piedra: null });
  assert.ok(con.streams[0].lecho && Math.max(...con.streams[0].lecho) > 0.9, "lejos de todo sí se ensancha");
  for (let x = 905; x <= 1295; x += 5) for (let z = 1013.5; z <= 1022; z += 0.5) assert.ok(con.at(x, z) >= sin.at(x, z) - 0.02, "socava la calle en " + [x, z, con.at(x, z), sin.at(x, z)]);
  for (let x = 998; x <= 1022; x += 2) for (let z = 975; z <= 990; z += 1) assert.ok(con.at(x, z) >= sin.at(x, z) - 0.02, "socava la casa en " + [x, z]);
});

test("un río encajonado entre casas (La Cañada) no lleva lecho de piedras", () => {
  const libre = holgura([[0, 993, S, 993, 0], [0, 1007, S, 1007, 0]]),
    pts = Array.from({ length: 200 }, (_, k) => [k * 10, 1000]);
  assert.equal(lechoDe(pts, 1, libre, () => 500), null);
  assert.ok(lechoDe(pts, 1, () => 32, () => 500));
});

test("sin escalones: cambia de a poco y en el borde de la tesela es el río de siempre", () => {
  // En el borde, exactamente el de siempre: así las dos teselas quedan como estaban.
  for (const X of [0, S]) {
    const a = tesela({ X }),
      b = tesela({ X, piedra: null });
    for (let z = 970; z <= 1030; z++) for (const x of [X + 1e-4, X + S - 1e-4]) assert.ok(Math.abs(a.at(x, z) - b.at(x, z)) < 0.01, "borde en " + [x, z]);
  }
  const a = tesela();
  assert.ok(a.streams[0].lecho[3] < 0.05);
  // A lo largo del eje y de la orilla, ningún salto en 2 m más grande que 60 cm.
  const r = tesela({ roads: [[1000, 900, 1000, 1100, 7, "minor"]] });
  for (const z of [1000, 1006, 1010, 1014]) for (let x = 60; x < 940; x += 2) assert.ok(Math.abs(r.at(x + 2, z) - r.at(x, z)) < 0.6, "salto en " + [x, z]);
  const k = [...r.streams[0].lecho];
  for (let i = 1; i < k.length; i++) assert.ok(Math.abs(k[i] - k[i - 1]) < 0.25);
});

test("el agua está en los brazos: entre las piedras no se moja", () => {
  const s = tesela().streams[0];
  let seco = 0,
    agua = 0;
  const r = tesela();
  for (let x = 300; x < 1700; x += 10) {
    const [c, w] = brazos(x, 1000, 1);
    // El eje va al este: la derecha es +z.
    if (r.aguaEn(x, 1000 + c)) agua++;
    if (w < 4 && !r.aguaEn(x, 1000 + (c > 0 ? c - w - 2 : c + w + 2))) seco++;
  }
  assert.ok(agua > 120 && seco > 60, [agua, seco].join());
  assert.ok(s.lecho);
  assert.deepEqual(brazos(5, 7, 0).slice(0, 2), [0, cauceDe(0).w / 2]); // angosto, lo llena
});

test("un arroyo termina en el agua del río al que entra, a su altura", () => {
  const r = tesela({ piedra: null, mas: [{ cls: "stream", pts: [[1000, 600], [1000, 1000]] }] }),
    chica = r.cintas(-0.12).filter((c) => c.half < 4.5);
  assert.equal(chica.length, 1);
  const zs = chica[0].map((q) => q[1][2]);
  assert.ok(Math.max(...zs) > 992 && Math.max(...zs) < 997.5, "termina en z = " + Math.max(...zs));
  const punta = chica[0].reduce((a, q) => (q[1][2] > a[1][2] ? q : a));
  assert.ok(Math.abs(punta[1][1] - (r.enRio(1000, 1000).nivel - 0.12)) < 0.1);
});

test("el fondo de un río de piedras con polígono: hondo cerca de la orilla, para que la malla no asome, y playo adentro", () => {
  const hace = (k) => {
    const c = new CampoAgua(),
      p = c.pasos({ X: 0, Z: 0, S }, () => 10, [{ rings: [[[-32, 900], [S + 32, 900], [S + 32, 1000], [-32, 1000], [-32, 900]]], cls: "river" }], {});
    while (!p.next().done);
    if (k) c.pedregoso(1000, 950, k);
    return c;
  };
  const a = hace(0),
    b = hace(1),
    L = a.nivel(1000, 950);
  assert.ok(Math.abs(a.suelo(1000, 907, 10) - b.suelo(1000, 907, 10)) < 0.01);
  assert.ok(L - a.suelo(1000, 950, 10) > 2.3);
  assert.ok(L - b.suelo(1000, 950, 10) < 0.8);
  // En el borde de la tesela las dos dan lo mismo.
  assert.ok(Math.abs(a.suelo(0.01, 950, 10) - b.suelo(0.01, 950, 10)) < 0.01);
});

test("la malla del lecho: boca arriba, y con las piedras enterradas al lado de una calle", () => {
  const r = tesela(),
    m = nuevoLecho();
  for (const run of r.cintas(-0.12)) cintaDeLecho(m, run, { suelo: () => 999, tapado: (x) => x > 1000 && x < 1040, ver: () => ({ color: [0, 0, 0], claridad: 0.2 }), tono: 1 });
  assert.ok(m.index.length > 1000);
  const p = m.position;
  for (let k = 0; k < m.index.length; k += 3) {
    const [a, b, c] = m.index.slice(k, k + 3).map((v) => 3 * v);
    assert.ok((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) > -1e-3);
  }
  for (let k = 0; k < p.length; k += 3) if (p[k] > 1005 && p[k] < 1035) assert.ok(p[k + 1] < baja(p[k]) + 0.1, "piedras sobre la calle");
});

test("costa de piedras en un lago andino, y ninguna en uno de la pampa", () => {
  const hay = (zona, lugar) => {
    const r = new Relief(() => 5, { X: 0, Z: 0, S });
    r.pedregal = () => zona;
    r.fromLayers((n, f) => n === "water" && f({ class: "lake" }, [[[400, 400], [1600, 400], [1600, 1600], [400, 1600], [400, 400]]], 3), []);
    const g = new T.Group();
    finish(aguaDeTesela({ relief: r, group: g, ll: () => lugar, solid: { quad() {} }, defensas: null, inside: () => true, piso: () => 4.84 }));
    return g.children.filter((m) => m.material === materiales.lecho);
  };
  const [costa] = hay(1, [-41.1, -71.4]);
  assert.ok(costa && costa.renderOrder < 2, "va debajo de la orla");
  assert.equal(hay(0, [-36, -60]).length, 0);
});

test("los cantos: la textura se repite sin costura y tiene piedras y huecos", () => {
  const n = 64,
    d = pintaCantos(n);
  let hueco = 0;
  for (let k = 2; k < d.length; k += 4) hueco += d[k] > 128;
  assert.ok(hueco > n * n * 0.05 && hueco < n * n * 0.6, "hueco " + hueco / (n * n));
  const f = pintaCantos(128);
  assert.ok(f.length === 128 * 128 * 4);
});

test("los brazos de un río que se abre y se junta quedan a la misma altura donde se tocan", () => {
  // El segundo sale y vuelve al primero; el dato, con ruido, le da otra altura.
  const r = new Relief((x, z) => baja(x) + (z > 1012 ? 1.5 : 0), { X: 0, Z: 0, S });
  r.pedregal = () => 1;
  r.fromLayers((n, f) => {
    if (n !== "waterway") return;
    f({ class: "river" }, [[[-32, 1000], [S + 32, 1000]]], 2);
    f({ class: "river" }, [[[600, 1000], [700, 1060], [1000, 1060], [1100, 1000]]], 2);
  }, []);
  const [a, b] = r.streams,
    en = (s, x) => s.water[s.pts.reduce((m, p, k) => (Math.abs(p[0] - x) < Math.abs(s.pts[m][0] - x) ? k : m), 0)];
  for (const x of [600, 1100]) assert.ok(Math.abs(en(a, x) - en(b, x)) < 0.2, "escalón en " + x + ": " + en(a, x) + " " + en(b, x));
  // Y el segundo sigue bajando siempre.
  for (let k = 1; k < b.water.length; k++) assert.ok(b.water[k] <= b.water[k - 1] + 1e-3);
});

test("la malla del suelo no cruza el lecho en cuñas aunque la tesela esté pasada de triángulos", () => {
  // Lomas lejos del río, que se llevan el presupuesto y aflojan la tolerancia del campo; al lado, un llano en pendiente.
  const lomas = (z) => Math.min(1, Math.max(0, (Math.abs(z - 1000) - 150) / 100));
  const r = new Relief((x, z) => baja(x) + lomas(z) * (6 * Math.sin(x / 40) * Math.sin(z / 30) + 2 * Math.sin(x / 11 + z / 13)), { X: 0, Z: 0, S });
  r.pedregal = () => 1;
  r.fromLayers((n, f) => {
    if (n !== "waterway") return;
    f({ class: "river" }, [[[-32, 960], [700, 1010], [1300, 980], [S + 32, 1030]]], 2);
    for (let z = 100; z < 1900; z += 60) if (Math.abs(z - 1000) > 160) f({ class: "stream" }, [[[100, z], [1900, z]]], 2);
  }, []);
  const s = r.streams[0],
    alto = drawnHeight(r.mesh({ maxTris: 60000 }), { X: 0, Z: 0, S });
  let mal = 0,
    n = 0;
  s.pts.forEach(([x, z], k) => {
    if (s.lecho[k] < 0.9 || x < 100 || x > 1900) return;
    for (const u of [-10, -7, -3, 0, 3, 7, 10]) n++, (mal += alto(x, z + u) > s.water[k] - 0.12);
  });
  assert.ok(n > 900 && mal / n < 0.02, `el pasto tapa ${mal} de ${n} puntos del lecho`);
});

test("un río cortado en tramos bajo un puente tiene una sola altura de agua en cada corte", () => {
  // El dato de alturas trae el puente: 6 m más alto en los 90 m del medio.
  const r = new Relief((x) => baja(x) + (x > 955 && x < 1045 ? 6 : 0), { X: 0, Z: 0, S });
  r.fromLayers((n, f) => {
    if (n === "waterway") for (const [a, b] of [[-32, 950], [950, 1050], [1050, S + 32]]) f({ class: "river", name: "Río" }, [[[a, 1000], [b, 1000]]], 2);
  }, []);
  for (const x of [950, 1050]) {
    const h = r.streams.flatMap((s) => s.pts.map((p, k) => (Math.abs(p[0] - x) < 0.6 ? s.water[k] : null)).filter((v) => v !== null));
    assert.ok(h.length && Math.max(...h) - Math.min(...h) < 0.05, "escalón en " + x + ": " + h);
  }
  assert.equal(r.streams.length, 1);
});
test("empalmar: no une donde se juntan dos ríos, ni uno con otro nombre, y no pierde ninguno", () => {
  const l = (name, ...pts) => ({ cls: "river", name, pts });
  assert.equal(empalmar([l("a", [0, 0], [9, 0]), l("a", [9, 0], [20, 0]), l("a", [9, 9], [9, 0])]).length, 3, "confluencia");
  assert.equal(empalmar([l("a", [0, 0], [9, 0]), l("b", [9, 0], [20, 0])]).length, 2, "otro río");
  assert.deepEqual(empalmar([l("a", [9, 0], [20, 0]), l("a", [0, 0], [9, 0])]).map((q) => q.pts), [[[0, 0], [9, 0], [20, 0]]], "en cualquier orden");
  assert.equal(empalmar([l("a", [0, 0], [9, 0]), l("a", [9, 0], [0, 0])]).length, 2, "un anillo");
});

test("costa de piedras: una arista del suelo que pasa entre dos vértices queda tapada", () => {
  const lomada = (x) => 10 + 0.3 * Math.max(0, 1 - Math.abs(x - 1)), // un lomo de 30 cm justo a mitad de la celda de 2 m
    g = { position: [0, 9, 0, 2, 9, 0, 0, 9, 2], agua: [-2, 0, 0, 1, -2, 0, 0, 1, -2, 0, 0, 1], color: Array(9).fill(0.3), corre: Array(6).fill(0), index: [0, 1, 2] },
    m = nuevoLecho();
  costaDePiedra(m, nuevoLecho(), g, { piedra: () => 1, rio: () => false, tono: () => 0, suelo: lomada, paso: 2 });
  assert.equal(m.index.length, 3);
  assert.ok((m.position[1] + m.position[4]) / 2 > lomada(1), "a mitad de la arista: " + (m.position[1] + m.position[4]) / 2);
  const llano = nuevoLecho();
  costaDePiedra(llano, nuevoLecho(), g, { piedra: () => 1, rio: () => false, tono: () => 0, suelo: (x) => 10 + 0.1 * x, paso: 2 });
  assert.ok(Math.abs(llano.position[1] - 10.03) < 1e-3, "en un plano no se levanta");
});

test("un río no hace un salto de agua debajo de un puente", () => {
  // Aguas arriba del puente el dato viene 4 m más alto, y cae en 12 m.
  const r = new Relief((x) => baja(x) + 4 * Math.min(1, Math.max(0, (1006 - x) / 12)), { X: 0, Z: 0, S });
  r.fromLayers((n, f) => n === "waterway" && f({ class: "river" }, [[[-32, 1000], [S + 32, 1000]]], 2), []);
  const s = r.streams[0];
  let peor = 0;
  for (let k = 1; k < s.pts.length; k++) {
    const x = s.pts[k][0];
    assert.ok(s.water[k] <= s.water[k - 1] + 1e-3 || x < 100 || x > S - 100, "sube en " + x);
    if (x > 200 && x < S - 200) peor = Math.max(peor, (s.water[k - 1] - s.water[k]) / Math.hypot(x - s.pts[k - 1][0], s.pts[k][1] - s.pts[k - 1][1]));
  }
  assert.ok(peor < 0.06, "pendiente " + peor);
  assert.ok(Math.abs(s.water[0] - (baja(-32) + 4)) < 2.5, "en el borde de la tesela no cambia: " + s.water[0]);
});

test("un río de montaña que el mapa corta bajo un puente baja de a poco: ni plano como un lago ni con un dique en el hueco", () => {
  const banda = (a, b) => [[a, 992], [b, 992], [b, 1008], [a, 1008], [a, 992]],
    // Cae 1,2 %, y el dato de alturas trae el puente como un lomo de 4 m.
    base = (x, z) => 60 - x * 0.012 + (Math.abs(x - 1000) < 60 ? 4 * Math.min(1, (60 - Math.abs(x - 1000)) / 40) : 0) + Math.min(3, Math.abs(z - 1000) / 12),
    each = (n, f) => {
      if (n === "water") f({ class: "river" }, [banda(300, 989)], 3), f({ class: "river" }, [banda(1011, 1700)], 3);
      if (n === "waterway") f({ class: "river", name: "Xibi Xibi" }, [[[300, 1000], [989, 1000], [1011, 1000], [1700, 1000]]], 2);
    },
    arma = (cerro) => {
      const r = new Relief(base, { X: 0, Z: 0, S: 2000 });
      if (cerro) r.pedregal = () => 1;
      r.fromLayers(each, [Object.assign([1000, 940, 1000, 1060, 14], { bridge: true })]);
      return r;
    },
    r = arma(true),
    agua = [];
  for (let x = 400; x <= 1600; x += 20) agua.push(r.agua.orilla(x, 1000) > 0 ? r.agua.nivel(x, 1000) : r.enRio(x, 1000).nivel);
  for (let k = 1; k < agua.length; k++) assert.ok(agua[k] <= agua[k - 1] + 0.02 && agua[k - 1] - agua[k] < 0.9, `el agua salta ${agua[k - 1] - agua[k]} m en ${400 + k * 20}`);
  assert.ok(r.agua.nivel(400, 1000) - r.agua.nivel(900, 1000) > 3, "el polígono de arriba baja con el terreno");
  for (let x = 985; x <= 1016; x += 3) assert.ok(r.at(x, 1000) < r.agua.nivel(960, 1000) - 0.5, "el piso tapa el agua en " + x);
  // En la llanura, como siempre: a un nivel.
  const llano = arma(false);
  assert.ok(Math.abs(llano.agua.nivel(400, 1000) - llano.agua.nivel(900, 1000)) < 0.01);
});

test("entre dos pedazos de río no falta agua: la cinta sale de la orilla de uno y termina en la del otro", () => {
  for (const [a, b] of [[981, 1019], [984, 1012], [987, 1016]]) {
    const banda = (p, q) => [[p, 992], [q, 992], [q, 1008], [p, 1008], [p, 992]],
      r = new Relief((x) => 60 - x * 0.012, { X: 0, Z: 0, S: 2000 });
    r.pedregal = () => 1;
    r.fromLayers((n, f) => {
      if (n === "water") f({ class: "river" }, [banda(300, a)], 3), f({ class: "river" }, [banda(b, 1700)], 3);
      if (n === "waterway") f({ class: "river", name: "Xibi Xibi" }, [[[300, 1000], [1700, 1000]]], 2);
    }, []);
    const X = r.cintas(-0.12).flat().map((sec) => sec[1][0]).filter((x) => x > 900 && x < 1100);
    assert.ok(Math.min(...X) < a + 1.5, `sale en ${Math.min(...X)} y la orilla está en ${a}`);
    assert.ok(Math.max(...X) > b - 1.5, `termina en ${Math.max(...X)} y la orilla está en ${b}`);
  }
});

test("un escalón chico no pinta de espuma el tramo: la caída se mide en 60 m", () => {
  const run = (y) => Array.from({ length: 13 }, (_, k) => [[0, 0, 0], [k * 10, y(k * 10), 0], [0, 0, 0]]),
    suave = run((x) => 50 - x * 0.01 - (x > 55 ? 0.3 : 0)),
    fuerte = run((x) => 50 - x * 0.05);
  assert.ok(caida(suave, 5) < 0.018, "escalón de 30 cm: " + caida(suave, 5));
  assert.ok(Math.abs(caida(fuerte, 5) - 0.05) < 1e-9 && Math.abs(caida(fuerte, 0) - 0.05) < 1e-9, "un rápido de verdad, también en la punta");
  assert.ok(caida(run(() => 50).slice(0, 1), 0) === 0);
});

test("un río de valle serrano, que cae 0,22 %, también tiene lecho de piedras; uno casi quieto, no (Cosquín)", () => {
  const lecho = (m) => {
    const r = new Relief((x) => 700 - x * m, { X: 0, Z: 0, S: 2000 });
    r.pedregal = () => 0.8;
    r.fromLayers((n, f) => n === "waterway" && f({ class: "river", name: "Río Cosquín" }, [[[300, 1000], [1700, 1000]]], 2), []);
    return r.streams[0].piedra || 0;
  };
  assert.ok(lecho(0.0022) > 0.6, "0,22 %: " + lecho(0.0022));
  assert.ok(lecho(0.0004) < 0.15, "0,04 %: " + lecho(0.0004));
});

test("donde el lecho entra en otra agua las piedras se pierden de a poco, sin corte recto; contra una calle, no", () => {
  const r = new Relief((x) => 60 - x * 0.012, { X: 0, Z: 0, S: 2000 });
  r.pedregal = () => 1;
  r.fromLayers((n, f) => {
    if (n === "water") f({ class: "lake" }, [[[1000, 900], [1300, 900], [1300, 1100], [1000, 1100], [1000, 900]]], 3);
    if (n === "waterway") f({ class: "river" }, [[[300, 1000], [1150, 1000]]], 2);
  }, []);
  const run = r.cintas(-0.12).find((c) => c.hasta),
    m = nuevoLecho();
  assert.ok(run && !run.desde, "entra al lago y no sale de ninguna otra agua");
  assert.ok(run.at(-1)[1][0] > 1003 && run.at(-1)[1][0] < 1007, "pasa de la orilla: " + run.at(-1)[1][0]);
  cintaDeLecho(m, run, { suelo: () => 0, tapado: () => false, ver: () => ({ color: [0, 0, 0], claridad: 0.5 }), tono: 0 });
  const adentro = (k) => Math.max(...m.lado.slice(k * 28, (k + 1) * 28).filter((_, i) => i % 4 === 1));
  assert.equal(adentro(run.length - 1), 0, "en la punta no queda piedra");
  assert.ok(adentro(run.length - 2) > 3, "y en la orilla ya está entera");
  assert.ok(adentro(0) > 5, "la otra punta, sin tocar");
});
