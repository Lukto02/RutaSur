// Cómo se reparten (reparto.js y police.js): la paralela, dónde conviene cortar, quién busca dónde, y que la presión suba de a poco.
import test from "node:test";
import assert from "node:assert/strict";
import { City } from "../transito/city.js";
import { Police } from "./police.js";
import { busqueda, paralela, valeCortar } from "./reparto.js";

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function road(x, z, u, v, kind = "minor", w = 9) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = 0;
  return r;
}
/** Manzanas de 100 m; paredes: las casas tapan de una calle a la otra. */
function pueblo({ n = 6, paredes = false, semilla = 11 } = {}) {
  const roads = [],
    solids = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j < n; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100), road(j * 100, i * 100, (j + 1) * 100, i * 100));
  if (paredes) for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const [a, b, c, d] = [i * 100 + 8, j * 100 + 8, i * 100 + 92, j * 100 + 92];
    solids.push([a, b, c, b, 0.1], [c, b, c, d, 0.1], [c, d, a, d, 0.1], [a, d, a, b, 0.1]);
  }
  const w = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), height: () => 0, bump: () => null, clock: 0,
      obstacles: (x, z, R = 4) => solids.filter((o) => Math.max(Math.min(o[0], o[2]) - x, x - Math.max(o[0], o[2])) < R && Math.max(Math.min(o[1], o[3]) - z, z - Math.max(o[1], o[3])) < R) },
    city = new City(null, { count: 0 }),
    police = new Police(city, { random: seeded(semilla) }),
    me = { x: 2, z: 0, h: 0, vx: 0, vz: 0, yaw: 0 };
  for (let i = 0; i < 40; i++) city.tick(1 / 30, w, me);
  const movil = (x, z, dir = 1) => {
    const e = [...city.graph.near(x, z, 3)].find((e) => Math.abs(e.ux) < 0.1),
      t = (z - e.az) * e.uz;
    return city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? t : e.len - t);
  };
  // Derecho hacia -z a v m/s, sin salirse del mapa.
  const andar = (s, v, cada = null) => {
    for (let i = 0; i < s * 30; i++) {
      Object.assign(me, { vx: 0, vz: -v, h: 0 });
      me.z -= v / 30;
      police.tick(1 / 30, w, me, { limit: 40 / 3.6 });
      city.tick(1 / 30, w, me);
      cada?.(i / 30);
    }
  };
  return { w, city, police, me, movil, andar };
}
const todas = () => true;

test("la paralela: una cuadra al costado que se pide, adelante tuyo, y marca tu calle para no usarla", () => {
  const { police, me } = pueblo();
  Object.assign(me, { z: 250, vz: -14 });
  const way = police.straight(me, 300);
  for (const lado of [1, -1]) {
    const q = paralela(way, lado, 14, todas);
    assert.ok(q, "hay paralela");
    assert.equal(Math.round(q.x), lado * 100);
    assert.ok(q.z < me.z - 30 && q.z > me.z - 200, "z " + q.z);
    assert.ok([...q.evita].every((e) => Math.abs(e.ux) < 0.1 && Math.abs(e.ax) < 1));
  }
  // En una ruta sola no hay.
  assert.equal(paralela({ nodes: [], e: null }, 1, 14, todas), null);
});

test("cortar: vale más donde hace rato que no podés doblar, y en la angosta antes que en la ancha", () => {
  const cruza = { ux: 1, uz: 0, dead: false },
    mia = { ux: 0, uz: -1 },
    nodo = (d) => [{ edges: [mia, cruza] }, d, mia],
    lugar = (d, w = 9) => ({ e: { w, oneway: 0 }, d });
  assert.ok(valeCortar(lugar(300), [nodo(100)], todas) > valeCortar(lugar(300), [nodo(100), nodo(200), nodo(290)], todas) + 1);
  assert.ok(valeCortar(lugar(300), [], todas) > valeCortar(lugar(300, 18), [], todas));
  // Una calle por la que no se puede pasar no es una salida.
  assert.equal(valeCortar(lugar(300), [nodo(290)], () => false), valeCortar(lugar(300), [], todas));
});

test("con dos, uno te sigue y el otro va por la calle de al lado", () => {
  const { police, me, movil, andar } = pueblo();
  Object.assign(me, { z: 560 });
  const a = movil(0, 595, -1),
    b = movil(0, 595, -1) || movil(0, 580, -1);
  police.offence("prueba", 2);
  for (const c of police.cops) police.engage(c);
  assert.ok(police.active.length >= 1);
  b.x = 0;
  let lejos = 0,
    cerca = 0;
  andar(60, 15, (t) => {
    if (t < 12) return;
    const l = police.active.filter((c) => !c.blocking);
    if (l.some((c) => c.flanco && Math.abs(c.x) > 60)) lejos++;
    if (l.some((c) => Math.abs(c.x) < 12 && Math.hypot(c.x - me.x, c.z - me.z) < 90)) cerca++;
    // Nunca los dos por el mismo costado.
    const lados = l.filter((c) => c.flanco).map((c) => c.flanco.lado);
    assert.equal(new Set(lados).size, lados.length);
  });
  assert.ok(a && lejos > 90, `por la paralela ${(lejos / 30).toFixed(1)} s`);
  assert.ok(cerca > 300, `siguiéndote ${(cerca / 30).toFixed(1)} s`);
});

test("buscando, cada uno mira cuadras distintas y uno solo se queda en la salida", () => {
  const { police, movil } = pueblo(),
    l = [movil(0, 50), movil(100, 50), movil(-100, 50)];
  police.offence("prueba", 3);
  l.forEach((c, i) => (police.engage(c), (c.orden = i)));
  police.last = { x: 0, z: 0, vx: 0, vz: -15, h: 0 };
  let dist = 0,
    adelante = 0;
  for (let k = 0; k < 40; k++) {
    for (const c of l) c.busca = null;
    for (const c of l) c.busca = busqueda(police, c, { x: 0, z: 0, r: 200 });
    assert.equal(l.filter((c) => c.busca.guarda).length, 1);
    const [a, b, c] = l.map((q) => q.busca);
    dist += Math.min(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(a.x - c.x, a.z - c.z), Math.hypot(b.x - c.x, b.z - c.z)) > 60;
    adelante += l.filter((q) => q.busca.z < 20).length;
  }
  assert.ok(dist >= 36, "separados en " + dist + " de 40");
  assert.ok(adelante > 80, "para donde ibas " + adelante + " de 120");
});

test("la presión sube de a poco mientras te ven, baja si los perdés, y el nivel la sigue", () => {
  const { police, me, w } = pueblo();
  police.offence("prueba");
  assert.equal(police.presion, 0);
  const pasa = (s, ve) => {
    for (let i = 0; i < s * 10; i++) {
      police.seen = ve;
      police.lookAt = 9;
      police.tacticaAt = police.sendAt = police.blockAt = 9;
      if (!ve) police.lost = 2;
      police.tick(0.1, w, me, { limit: 12 });
    }
  };
  pasa(60, true);
  assert.equal(police.level, 1, "al minuto, todavía uno");
  const p = police.presion;
  pasa(10, false);
  assert.ok(police.presion < p - 0.1);
  pasa(50, true);
  assert.equal(police.level, 2);
  pasa(110, true);
  assert.equal(police.level, 3);
});

test("pasar desapercibido: hace rato que no te ven, andás tranquilo o parado, y de lejos no te reconocen; a mil, sí", () => {
  const { police, me, movil } = pueblo(),
    c = movil(0, 80, -1);
  police.offence("prueba");
  Object.assign(me, { x: 0, z: 0 });
  Object.assign(c, { x: 0, z: 80, h: 0 });
  assert.ok(police.sees(c, me));
  police.lost = 8;
  police.tranqui = false;
  assert.ok(police.sees(c, me), "a mil se nota");
  police.tranqui = true;
  assert.ok(!police.sees(c, me));
  c.z = 40;
  assert.ok(police.sees(c, me), "de cerca, sí");
  police.quieto = 4;
  assert.ok(!police.sees(c, me), "estacionado, tampoco a 40 m");
  c.z = 15;
  assert.ok(police.sees(c, me));
});

test("un choque mientras te buscan se escucha: la búsqueda se corre para ahí, pero no cada vez", () => {
  const { police, me } = pueblo();
  police.offence("prueba");
  police.random = () => 0.1;
  Object.assign(police, { lost: 8, time: 30, last: { x: 300, z: 300, vx: 0, vz: 0, h: 0 } });
  police.aviso(me);
  assert.deepEqual([police.last.x, police.last.z], [me.x, me.z]);
  assert.ok(police.lost < 8 && police.lost > 1, "no vuelve a cero: " + police.lost);
  assert.ok(police.events.some((e) => e.id === "vecino"));
  const antes = police.lost;
  police.lost = 8;
  police.aviso(me);
  assert.equal(police.lost, 8, "en seguida, no otra vez; antes " + antes);
});
