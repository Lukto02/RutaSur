import test from "node:test";
import assert from "node:assert/strict";
import { aguaEn, aspecto, CampoAgua, chapuzon, corrientes, encauzado, mallaPasos, meseta, parteOrilla, TOPE } from "./agua.js";
import { SEDAN } from "../fisica/physics.js";
import { drive } from "../fisica/rigid.js";
import { Relief } from "./relieve.js";

const S = 2048;
const corre = (s) => {
  let r;
  while (!(r = s.next()).done);
  return r.value;
};
const campo = (X, base, polys, opts) => {
  const c = new CampoAgua();
  corre(c.pasos({ X, Z: 0, S }, base, polys, opts));
  return c;
};
// Un río de 200 m de ancho que cruza dos teselas de oeste a este, bajando 1 cada 1000, con el corte del mapa a 32 m.
const rio = (X) => [
  [X - 32, 900],
  [X + S + 32, 900],
  [X + S + 32, 1100],
  [X - 32, 1100],
  [X - 32, 900],
];
const baja = (x, z) => 10 - x / 1000 + (z > 890 && z < 1110 ? 0 : 3);

test("meseta: el agua aplanada manda aunque haya orilla alta, y una muestra de más no la hace saltar", () => {
  assert.equal(meseta([]), null);
  assert.equal(meseta([...Array(60).fill(43), ...Array(40).fill(47)]), 43);
  const a = [1, 1, 2, 2, 3, 3, 4, 5, 6, 7];
  assert.ok(Math.abs(meseta(a) - meseta([...a, 9])) < 0.4);
});

test("nivel y orilla: las dos teselas dan lo mismo sobre el borde que comparten", () => {
  const a = campo(0, baja, [{ rings: [rio(0)], cls: "river" }]),
    b = campo(S, baja, [{ rings: [rio(S)], cls: "river" }]);
  for (let z = 860; z <= 1140; z += 3) {
    assert.ok(Math.abs(a.orilla(S - 1e-6, z) - b.orilla(S, z)) < 0.01, "orilla en " + z);
    assert.ok(Math.abs(a.nivel(S - 1e-6, z) - b.nivel(S, z)) < 0.01, "nivel en " + z);
  }
  // Y baja con el río.
  assert.ok(a.nivel(10, 1000) > a.nivel(1024, 1000) && a.nivel(1024, 1000) > a.nivel(2040, 1000));
});

test("orilla: positiva adentro, negativa afuera, exacta cerca y sin costa donde el mapa corta", () => {
  const c = campo(0, baja, [{ rings: [rio(0)], cls: "river" }]);
  assert.ok(Math.abs(c.orilla(1000, 905) - 5) < 0.3);
  assert.ok(Math.abs(c.orilla(1000, 893) + 7) < 0.3);
  assert.equal(c.orilla(1000, 1000), TOPE);
  assert.equal(c.orilla(1000, 200), -TOPE);
  assert.equal(c.orilla(0, 1000), TOPE);
});

test("el agua no queda en el aire: la tierra de la orilla sobresale aunque el dato sea más bajo", () => {
  const pozo = (x, z) => (z > 890 && z < 1110 ? 10 : 7);
  const r = new Relief(pozo, { X: 0, Z: 0, S });
  r.setLakes([{ rings: [rio(0)], cls: "river" }]);
  const L = r.agua.nivel(1000, 1000);
  assert.ok(Math.abs(L - 9.75) < 0.01);
  for (const m of [1, 2, 4, 6]) assert.ok(r.at(1000, 900 - m) > L + 0.1, m + " m: " + r.at(1000, 900 - m));
  assert.ok(Math.abs(r.at(1000, 860) - 7) < 0.01, "a 40 m, el dato");
  assert.ok(r.at(1000, 1000) < L - 2, "el fondo");
});

test("una calle que cruza el agua sin puente en el mapa va en terraplén", () => {
  const r = new Relief(() => 5, { X: 0, Z: 0, S });
  r.setLakes([{ rings: [rio(0)], cls: "lake" }]);
  const roads = [];
  for (let z = 400; z < 1600; z += 60) roads.push([1000, z, 1000, z + 60, 9, "tertiary"]);
  r.setRoads(roads);
  for (let z = 880; z < 1120; z += 10) assert.ok(r.at(1000, z) > r.agua.nivel(1000, z) + 0.2);
  assert.equal(r.aguaEn(1000, 1000), null);
});

test("aguaEn: nivel y hondo adentro, null en la tierra, en la isla y fuera de la tesela; y en un canal", () => {
  const isla = [
    [900, 960],
    [1100, 960],
    [1100, 1040],
    [900, 1040],
    [900, 960],
  ];
  const r = new Relief(() => 5, { X: 0, Z: 0, S });
  r.setLakes([{ rings: [rio(0), isla], cls: "lake" }]);
  r.setWaterways([{ cls: "canal", pts: [[300, 100], [300, 700]] }]);
  const a = r.aguaEn(500, 1000);
  assert.ok(Math.abs(a.nivel - 4.75) < 0.01 && a.hondo > 2);
  assert.ok(r.aguaEn(500, 902).hondo < a.hondo);
  assert.equal(r.aguaEn(1000, 1000), null);
  assert.equal(r.aguaEn(500, 500), null);
  assert.equal(r.aguaEn(-5000, 1000), null);
  assert.ok(r.aguaEn(300, 400).hondo > 1);
  assert.equal(aguaEn(null, () => 0, 0, 0, null), null);
});

test("malla: mira para arriba, sin grietas y cubre el agua", () => {
  const c = campo(0, baja, [{ rings: [rio(0)], cls: "river" }]),
    m = corre(mallaPasos(c, (cls, x) => ({ color: [x, 0, 0], oleaje: 0.2, espuma: 0, claridad: 0 })));
  let area = 0;
  const lados = new Map();
  for (let k = 0; k < m.index.length; k += 3) {
    const v = [0, 1, 2].map((q) => m.index[k + q]),
      [a, b, d] = v.map((p) => [m.position[3 * p], m.position[3 * p + 2]]);
    const s = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]);
    assert.ok(s > 0, "para abajo");
    area += s / 2;
    for (let q = 0; q < 3; q++) {
      const e = [v[q], v[(q + 1) % 3]].sort((x, y) => x - y).join();
      lados.set(e, (lados.get(e) || 0) + 1);
    }
  }
  assert.ok(area > 200 * S && area < 222 * S, "área " + area / S);
  // Un lado con un solo triángulo tiene que ser del contorno: el borde de la tesela o la tierra.
  for (const [e, n] of lados) {
    if (n === 2) continue;
    assert.equal(n, 1);
    const [a, b] = e.split(",").map((p) => [m.position[3 * p], m.position[3 * p + 2], m.agua[4 * p]]);
    const borde = (a[0] === b[0] && (a[0] === 0 || a[0] === S)) || (a[2] < 0 && b[2] < 0);
    assert.ok(borde, "grieta en " + a + " / " + b);
  }
});

test("aspecto: el Plata marrón, el mar y los lagos del sur azul verdosos, sin salto en la costa", () => {
  const rojo = (c) => c.color[0] / c.color[2];
  assert.ok(rojo(aspecto("ocean", -34.55, -58.4)) > 2);
  assert.ok(rojo(aspecto("river", -34.55, -58.4, 3e6)) > 2);
  assert.ok(rojo(aspecto("river", -27.47, -58.86, 2e6)) > 2);
  assert.ok(rojo(aspecto("ocean", -38, -57.53)) < 0.6);
  assert.ok(rojo(aspecto("lake", -41.1, -71.3, 5e6)) < 0.4);
  let antes = aspecto("ocean", -34.5, -58.4);
  for (let lat = -34.52; lat > -55; lat -= 0.02) {
    const c = aspecto("ocean", lat, -62);
    if (lat < -34.6) assert.ok(Math.abs(c.oleaje - antes.oleaje) < 0.05);
    antes = c;
  }
});

const caida = (v, hondo, seg) => {
  const nivel = 10,
    fondo = (x, z) => (z > 0 ? 10.6 : nivel - hondo),
    p = { x: 0, z: 8, h: 0, vx: 0, vz: -v, yaw: 0, spec: SEDAN };
  const log = [];
  for (let t = 0; t < seg; t += 1 / 120) {
    const e = chapuzon(p, p.z < 0 ? { nivel, hondo } : null, 1 / 120);
    drive(p, {}, 1 / 120, false, fondo);
    log.push({ t, e, y: p.rb.P[1] - SEDAN.hcg, v: Math.hypot(p.vx, p.vz), z: p.z, fy: -matriz(p.rb.Q) });
    if (e === "vuelve") break;
  }
  return { p, log };
};
const matriz = ([x, y, z, w]) => 2 * (y * z + w * x) * -1; // altura de la trompa, con el signo cambiado

test("caer al agua: frena, flota, se hunde y pide volver a la calle, sin NaN ni saltos", () => {
  for (const v of [6, 15, 40]) {
    const { p, log } = caida(v, 2.5, 12);
    for (const l of log) assert.ok(Number.isFinite(l.y + l.v + l.z));
    assert.equal(log.at(-1).e, "vuelve", v + " m/s");
    const entro = log.find((l) => l.e === "flota").t,
      a = (t) => log.find((l) => l.t >= entro + t);
    // Flota: a los 2 s el techo está afuera (el auto mide 1,4) y casi no avanza.
    assert.ok(a(2).y > 8.7 && a(2).y < 9.9, "flota a " + a(2).y);
    assert.ok(a(2).v < 3.5, "queda a " + a(2).v);
    // Y se hunde.
    assert.ok(log.at(-1).y < 8.35, "hundido a " + log.at(-1).y);
    assert.ok(Math.max(...log.map((l) => l.y)) < 13);
    assert.ok(p.push.every(Number.isFinite));
  }
});

test("caer al agua: un vado sólo frena, sobre un puente no pasa nada y con dt = 0 tampoco", () => {
  const { p, log } = caida(12, 0.5, 6);
  assert.ok(log.every((l) => l.e === null || l.e === "vado"));
  assert.ok(log.at(-1).v < 12);
  const antes = JSON.stringify(p);
  chapuzon(p, { nivel: 10, hondo: 2.5 }, 0);
  assert.equal(JSON.stringify(p), antes);
  p.rb.P[1] = 17;
  assert.equal(chapuzon(p, { nivel: 10, hondo: 2.5 }, 1 / 120), null);
  assert.equal(p.push, null);
  const d = { drift: true, x: 0, z: 0, vx: 0, vz: -20 };
  let e;
  for (let t = 0; t < 3; t += 1 / 120) e = chapuzon(d, { nivel: 10, hondo: 2.5 }, 1 / 120);
  assert.equal(e, "vuelve");
  assert.ok(Math.abs(d.vz) < 3);
});

test("canal de ciudad: hondo, a pique, con un hilo de agua, y sólo si el mapa lo distingue", () => {
  const canal = [[200, 900], [1800, 900], [1800, 912], [200, 912], [200, 900]],
    linea = (cls, name) => [{ cls, name, pts: [[300, 906], [1700, 906]] }];
  assert.equal(encauzado("river", [canal], linea("stream", "Arroyo La Cañada")), 3);
  assert.equal(encauzado("river", [canal], linea("canal", "Canal Cacique Guaymallén")), 1.8);
  assert.equal(encauzado("river", [canal], linea("stream", "Arroyo Maldonado")), 0);
  assert.equal(encauzado("river", [canal], linea("river", "Río Suquía")), 0);
  assert.equal(encauzado("lake", [canal], linea("canal", "x")), 0);
  assert.equal(encauzado("river", [rio(0)], linea("canal", "ancho")), 0);
  const r = new Relief(() => 50, { X: 0, Z: 0, S });
  r.allUrban = true;
  r.setLakes([{ rings: [canal], cls: "river", hondo: 3 }]);
  r.setWaterways(linea("stream", "Arroyo La Cañada"));
  const a = r.aguaEn(1000, 906);
  assert.ok(Math.abs(a.nivel - 47) < 0.01 && a.hondo > 0.2 && a.hondo < 0.5, JSON.stringify(a));
  assert.ok(r.agua.murallon.length > 300);
  for (const z of [898.9, 913.1]) assert.ok(r.at(1000, z) > 49.9, "la vereda llega a la pared: " + r.at(1000, z));
  assert.equal(r.cintas().length, 0);
});

test("orilla sin dientes: lo opaco termina justo a la distancia del corte y la orla tapa la junta hasta la arena mojada", () => {
  // Una costa en diagonal, para que la grilla no caiga justo sobre ella.
  const mar = [[-32, 400], [S + 32, 1300], [S + 32, S + 32], [-32, S + 32], [-32, 400]],
    c = campo(0, () => 0, [{ rings: [mar], cls: "ocean" }]),
    m = corre(mallaPasos(c, () => ({ color: [0, 0, 0], oleaje: 1, espuma: 1, claridad: 0.3 }))),
    { hondo, orla } = corre(parteOrilla({ index: m.index, position: [m.position, 3], agua: [m.agua, 4] }, (v) => m.agua[4 * v], () => 1));
  // Los lados sueltos de lo opaco son el borde de la tesela o la recta a 1 m de la orilla.
  const lados = new Map();
  for (let k = 0; k < hondo.index.length; k += 3)
    for (let q = 0; q < 3; q++) {
      const e = [hondo.index[k + q], hondo.index[k + ((q + 1) % 3)]].sort((a, b) => a - b).join();
      lados.set(e, (lados.get(e) || 0) + 1);
    }
  let costa = 0;
  for (const [e, n] of lados) {
    if (n > 1) continue;
    const [a, b] = e.split(",").map((p) => [hondo.position[3 * p], hondo.position[3 * p + 2], hondo.agua[4 * p]]);
    if ((a[0] === b[0] && (a[0] === 0 || a[0] === S)) || (a[1] === b[1] && a[1] === S)) continue;
    assert.ok(Math.abs(a[2] - 1) < 1e-6 && Math.abs(b[2] - 1) < 1e-6, "diente en " + a + " / " + b);
    costa += Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  // Tan larga como la costa: en escalera medía un tercio más.
  const recta = Math.hypot(S, (S * 900) / (S + 64));
  assert.ok(costa > recta * 0.99 && costa < recta * 1.03, costa + " / " + recta);
  const d = orla.agua.filter((_, k) => k % 4 === 0);
  assert.ok(d.reduce((a, b) => Math.min(a, b)) < -13 && Math.max(...d) > 4);
  assert.equal(orla.position.length / 3, orla.agua.length / 4);
});

test("la playa sube tendida y la orilla de un río no; la arena mojada la pone la orla", () => {
  const mar = (cls) => {
    const r = new Relief(() => 0, { X: 0, Z: 0, S });
    r.setLakes([{ rings: [rio(0)], cls }]);
    return r;
  };
  const a = mar("ocean"),
    b = mar("river"),
    L = a.agua.nivel(1000, 1000);
  for (const m of [1, 2, 4, 6, 9]) assert.ok(a.at(1000, 900 - m) > L && a.at(1000, 900 - m) <= Math.max(L + 0.08 * m, 0) + 0.01, m + " m: " + (a.at(1000, 900 - m) - L));
  assert.ok(b.at(1000, 898) > L + 0.4);
  assert.ok(a.agua.pinta(1000, 899)[1] < 0.2 && b.agua.pinta(1000, 899)[1] > 0.9);
});

test("la corriente va aguas abajo, afloja contra la orilla y no existe lejos del río", () => {
  const c = campo(0, baja, [{ rings: [rio(0)], cls: "river" }]),
    v = corrientes([{ pts: Array.from({ length: 200 }, (_, k) => [k * 10, 1000]) }], c);
  const medio = v(1000, 1000);
  assert.ok(medio[0] > 0.7 && Math.abs(medio[1]) < 0.01, String(medio));
  assert.ok(v(1000, 902)[0] < 0.4);
  assert.ok(Math.hypot(...v(1000, 4000)) < 1e-6);
  assert.deepEqual(corrientes([], c)(0, 0), [0, 0]);
});

test("escolleras: una tira angosta en el mar es de piedra; la costa, una isla ancha y una tira en un lago, no", () => {
  const mar = [[-32, 400], [S + 32, 400], [S + 32, S + 32], [-32, S + 32], [-32, 400]],
    tira = (x, w) => [[x, 700], [x, 900], [x + w, 900], [x + w, 700], [x, 700]],
    de = (cls, ...huecos) => campo(0, () => 0, [{ rings: [mar, ...huecos], cls }]);
  const m = de("ocean", tira(600, 10), tira(1200, 80));
  assert.ok(m.escolleras.length > 0);
  for (const [ax, az, bx, bz, , , , ancho] of m.escolleras) {
    // Las puntas de la isla ancha también son angostas a lo largo de una esquina: lo que no puede es haber piedra en la costa larga.
    assert.ok(Math.abs((az + bz) / 2 - 400) > 100, "piedra en la playa");
    assert.ok(ancho > 0 && ancho <= 18);
  }
  assert.ok(m.escolleras.some((o) => o[0] > 595 && o[0] < 615) && !m.escolleras.some((o) => o[0] > 1230 && o[0] < 1250));
  assert.ok(m.en1(m.piedra, 605, 800) && !m.en1(m.piedra, 1240, 800));
  assert.equal(de("lake", tira(600, 10)).escolleras.length, 0);
});

test("balneario de un lago: es arena hasta el agua aunque el dibujo del mapa termine antes; al lado, no", () => {
  const c = campo(0, () => 3, [{ rings: [rio(0)], cls: "lake" }], { arena: [[[800, 850], [1200, 850], [1200, 898], [800, 898], [800, 850]]] });
  for (const z of [880, 899, 901]) assert.ok(c.arena(1000, z) > 0.95, z + ": " + c.arena(1000, z));
  assert.equal(c.arena(600, 899), 0);
  assert.equal(c.arena(1000, 1099), 0);
});

test("color: los pedazos de lago pegados a un río grande se ven como el río; una laguna aparte y un lago grande, no", () => {
  const caja = (x, z, w, h) => [[x, z], [x + w, z], [x + w, z + h], [x, z + h], [x, z]],
    c = campo(0, () => 3, [
      { rings: [rio(0)], cls: "river" },
      { rings: [caja(400, 1100, 120, 120)], cls: "lake" },
      { rings: [caja(1500, 300, 120, 120)], cls: "lake" },
    ]);
  assert.deepEqual(c.polys.map((p) => p.como), ["river", "river", "lake"]);
  // Un lago en dos mitades mide lo que las dos; el río que sale de él no lo vuelve río.
  const d = campo(0, () => 3, [
    { rings: [caja(300, 300, 700, 700)], cls: "lake" },
    { rings: [caja(1000, 300, 700, 700)], cls: "lake" },
    { rings: [caja(1700, 600, 300, 40)], cls: "river" },
  ]);
  assert.deepEqual(d.polys.map((p) => p.como), ["lake", "lake", "river"]);
  assert.ok(d.polys[0].vista === d.polys[1].vista && Math.abs(d.polys[0].vista - 98e4) < 10);
});
