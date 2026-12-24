// Policía (police.js): cuándo te ven, cómo te siguen, cómo se los pierde y cuándo te detienen.
import test from "node:test";
import assert from "node:assert/strict";
import { City } from "../transito/city.js";
import { Police, LEVELS, clear, nearestEdge, route, smooth } from "./police.js";
import { deckAt } from "../calles/rasante.js";
import { frase, TIPOS } from "./radio-policia.js";

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function road(x, z, u, v, kind = "minor", w = 9) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = 0;
  return r;
}
// Manzanas de 100 m con las casas hechas paredes: de una calle no se ve la otra.
function town({ walls = true, n = 5 } = {}) {
  const roads = [],
    solids = [];
  for (let i = -n; i <= n; i++)
    for (let j = -n; j < n; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100), road(j * 100, i * 100, (j + 1) * 100, i * 100));
  if (walls)
    for (let i = -n; i < n; i++)
      for (let j = -n; j < n; j++) {
        const [a, b, c, d] = [i * 100 + 8, j * 100 + 8, i * 100 + 92, j * 100 + 92];
        solids.push([a, b, c, b, 0.1], [c, b, c, d, 0.1], [c, d, a, d, 0.1], [a, d, a, b, 0.1]);
      }
  const near = (o, x, z, R) => Math.max(Math.min(o[0], o[2]) - x, x - Math.max(o[0], o[2])) < R && Math.max(Math.min(o[1], o[3]) - z, z - Math.max(o[1], o[3])) < R;
  return { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: (x, z, R = 4) => solids.filter((o) => near(o, x, z, R)), height: () => 0, bump: () => null, clock: 0 };
}
function setup(opts) {
  const w = town(opts),
    city = new City(null, { count: 0 }),
    police = new Police(city, { random: seeded(11) }),
    me = { x: 2, z: 0, h: 0, vx: 0, vz: 0, yaw: 0 };
  for (let i = 0; i < 40; i++) city.tick(1 / 30, w, me);
  const cop = (x, z, dir = 1) => {
    const e = [...city.graph.near(x, z, 3)].find((e) => Math.abs(e.ux) < 0.1) || [...city.graph.near(x, z, 3)][0];
    return city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? (x - e.ax) * e.ux + (z - e.az) * e.uz : e.len - ((x - e.ax) * e.ux + (z - e.az) * e.uz));
  };
  // Mueve al auto propio por una lista de puntos a v m/s.
  const run = (secs, v, pts = null, each = null) => {
    let k = 0;
    for (let i = 0; i < secs * 30; i++) {
      if (pts && k < pts.length) {
        const dx = pts[k][0] - me.x,
          dz = pts[k][1] - me.z,
          d = Math.hypot(dx, dz);
        if (d < Math.max(1, v / 25)) k++;
        else {
          me.vx = (dx / d) * v;
          me.vz = (dz / d) * v;
          me.h = Math.atan2(dx, -dz);
          me.x += me.vx / 30;
          me.z += me.vz / 30;
        }
      } else me.vx = me.vz = 0;
      police.tick(1 / 30, w, me, { limit: 40 / 3.6 });
      city.tick(1 / 30, w, me);
      for (const c of city.cars) assert.ok(Number.isFinite(c.x + c.z + c.h + c.v), "número inválido");
      if (each?.(i / 30) === false) return i / 30;
    }
    return secs;
  };
  return { w, city, police, me, cop, run, types: () => police.events.map((e) => e.type) };
}

test("ven por la calle y no a través de las casas", () => {
  const w = town();
  assert.ok(clear(w, 0, -90, 0, 90));
  assert.ok(!clear(w, 0, 50, 100, 50));
});

test("camino por las calles: llega, sin atravesar manzanas, y las esquinas quedan redondeadas", () => {
  const { city } = setup();
  const pts = route(city.graph, 0, 50, 200, -150),
    p = smooth(pts);
  assert.ok(Math.hypot(p.at(-1)[0] - 200, p.at(-1)[1] + 150) < 1);
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  assert.ok(len > 340 && len < 405, "largo " + len);
  for (const [x, z] of p) assert.ok(Math.min(Math.abs(x - 100 * Math.round(x / 100)), Math.abs(z - 100 * Math.round(z / 100))) < 4, `${x} ${z}`);
});

test("a la máxima no pasa nada; muy rápido delante de un patrullero, empieza; en la otra cuadra, no", () => {
  const a = setup();
  a.cop(0, 90, -1);
  a.run(4, 11, [[2, -200]]);
  assert.equal(a.police.level, 0);
  const b = setup();
  b.cop(0, 70, -1);
  b.run(2, 25, [[2, -200]]);
  assert.ok(b.police.level >= 1 && b.types().includes("empieza"), JSON.stringify(b.types()));
  const c = setup();
  c.cop(100, 50, 1).P = { ...c.city.cars[0].P, vmax: 0.01 };
  c.run(1.2, 25, [[2, -200]]);
  assert.equal(c.police.level, 0, "lo vio a través de las casas");
});

test("te alcanza y, si te quedás quieto, te detienen; después se van", () => {
  const s = setup();
  s.cop(0, 60, -1);
  s.police.offence("prueba");
  const t = s.run(40, 14, [[2, -100], [100, -100], [100, -200]], () => !s.types().includes("detenido"));
  assert.ok(s.types().includes("detenido"), JSON.stringify([t, s.types(), s.city.cars.map((c) => [c.x | 0, c.z | 0, c.state, +c.v.toFixed(1)]), s.me]));
  assert.equal(s.police.level, 0);
  assert.ok(s.police.held > 0 && s.city.cars.every((c) => !c.hunt && c.state !== "chase"));
});

test("se los puede perder: lejos y fuera de la vista dejan de buscar", () => {
  const s = setup();
  s.cop(0, 60, -1);
  s.police.offence("prueba");
  s.run(1, 0);
  // Desaparece a cinco cuadras y se queda ahí, entre casas.
  Object.assign(s.me, { x: 402, z: 350 });
  s.police.trail.length = 0;
  const t = s.run(60, 0, null, () => s.police.level > 0);
  assert.ok(s.types().includes("perdiste"), JSON.stringify(s.types()));
  assert.ok(t >= LEVELS[1].search - 1, "se rindieron a los " + t);
});

test("durar sube el nivel y llegan refuerzos, sin pasar el cupo", () => {
  const s = setup({ walls: false });
  s.cop(0, 60, -1);
  s.police.offence("prueba");
  const lap = [];
  for (let i = 0; i < 12; i++) lap.push([2, -100], [100, -100], [100, 100], [2, 100]);
  let most = 0;
  // A los 75 s piden apoyo y a los 170 van todos (antes 45 y 110: no se los perdía nunca).
  s.run(185, 12, lap, () => {
    most = Math.max(most, s.police.active.length);
  });
  assert.equal(s.police.level, 3, JSON.stringify(s.types()));
  assert.ok(most >= 2 && most <= 7, "a la vez " + most);
});

test("apagada no hace nada", () => {
  const s = setup();
  s.police.on = false;
  s.cop(0, 70, -1);
  s.run(3, 30, [[2, -200]]);
  assert.equal(s.police.level, 0);
});

// Un patrullero persiguiendo a 25 m/s hacia -z y el auto propio que le pega con (vx, vz) desde (dx, dz).
function golpe({ dx, dz, h, vx, vz }) {
  const s = setup({ walls: false }),
    c = s.cop(0, 0, -1);
  s.police.offence("prueba");
  s.police.engage(c);
  Object.assign(c, { x: 2, z: 0, h: 0, v: 25, vx: 0, vz: -25, yaw: 0 });
  Object.assign(s.me, { x: 2 + dx, z: dz, h, vx, vz, yaw: 0 });
  s.city.collide(s.me);
  return { ...s, c, start: c.state };
}

test("un golpe fuerte de costado a alta velocidad saca de carrera al patrullero; un empujón de atrás, no", () => {
  const side = golpe({ dx: -2.6, dz: 0, h: Math.PI / 2, vx: 17, vz: -25 });
  assert.equal(side.start, "crash");
  assert.ok(side.types().includes("vuelca") || side.types().includes("trompo"), JSON.stringify(side.types()));
  Object.assign(side.me, { x: 100, z: 60, vx: 0, vz: 0 });
  let turned = 0;
  const h0 = side.c.h;
  for (let i = 0; i < 90; i++) {
    side.city.tick(1 / 30, side.w, side.me);
    turned = Math.max(turned, Math.abs(side.c.h - h0), Math.abs(side.c.sway?.roll || 0));
    assert.ok(Number.isFinite(side.c.x + side.c.z + side.c.h));
  }
  assert.ok(turned > 0.7 && side.c.state !== "chase", "giró " + turned);
  // De atrás, 4 m/s más rápido: sigue.
  const back = golpe({ dx: 0, dz: 4, h: 0, vx: 0, vz: -29 });
  assert.equal(back.start, "chase");
  assert.ok(!back.types().includes("trompo") && !back.types().includes("vuelca"));
});

test("el patrullero que queda volcado no vuelve a la carrera", () => {
  const s = golpe({ dx: -2.6, dz: 0, h: Math.PI / 2, vx: 17, vz: -25 });
  s.c.sway = { roll: Math.PI / 2, pitch: 0, wr: 0, wp: 0, fixed: true };
  Object.assign(s.me, { x: 2, z: 150, vx: 0, vz: 0 });
  s.run(40, 0);
  assert.ok(s.c.wrecked && !s.c.hunt && s.c.state !== "chase" && s.types().includes("fuera"));
});

test("puentes: la calle de abajo no es la tuya, y el de abajo no te ve ni te detiene", () => {
  const e = (ax, az, bx, bz, alto) => ({ ax, az, bx, bz, len: Math.hypot(bx - ax, bz - az), high: alto > 0, seg: Object.assign([ax, az, bx, bz, 8], { lengthM: Math.hypot(bx - ax, bz - az), start: alto, end: alto, bridge: alto > 0 }) }),
    arriba = e(-50, 0, 50, 0, 6),
    abajo = e(0, -50, 0, 50, 0),
    graph = { near: () => [arriba, abajo] };
  const alto = deckAt(arriba.seg, 0, 0);
  assert.ok(alto > 4, "el puente de la prueba tiene " + alto);
  assert.equal(nearestEdge(graph, 0.5, 1, 40, alto).e, arriba);
  assert.equal(nearestEdge(graph, 1, 0.5, 40, 0).e, abajo);
  const pol = new Police({ cars: [], world: { obstacles: () => [] }, graph }, { random: () => 0.5 }),
    c = { x: 0, z: 8, h: 0, v: 0, lift: 0, state: "drive" };
  assert.equal(pol.sees(c, { x: 0, z: 0, lift: 0 }), true);
  assert.equal(pol.sees(c, { x: 0, z: 0, lift: alto }), false);
});

test("autopista: no manda a nadie de contramano ni pega la vuelta por el cantero", () => {
  // Dos calzadas separadas por 20 m, unidas recién a 1 km.
  const tramo = (ax, az, bx, bz, oneway) => {
    const len = Math.hypot(bx - ax, bz - az);
    return { ax, az, bx, bz, len, ux: (bx - ax) / len, uz: (bz - az) / len, w: 11, rank: 5, kind: "motorway", oneway, seg: {} };
  };
  const ida = [tramo(0, 0, 0, -500, 1), tramo(0, -500, 0, -1000, 1)],
    vuelta = [tramo(-20, -1000, -20, -500, 1), tramo(-20, -500, -20, 0, 1)],
    lazo = [tramo(0, -1000, -20, -1000, 0), tramo(-20, 0, 0, 0, 0)],
    all = [...ida, ...vuelta, ...lazo],
    nodes = new Map(),
    n = (x, z) => nodes.get(x + "," + z) || (nodes.set(x + "," + z, { x, z, edges: [] }), nodes.get(x + "," + z));
  for (const e of all) (e.a = n(e.ax, e.az)), (e.b = n(e.bx, e.bz)), e.a.edges.push(e), e.b.edges.push(e);
  const graph = { near: () => all },
    largo = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  // Mirando al norte, la meta 100 m atrás en la misma calzada: da la vuelta entera.
  assert.ok(largo(route(graph, 0, -300, 0, -200, 4000, null, null, 0)) > 1500);
  assert.ok(largo(route(graph, 0, -300, 0, -200)) < 101, "sin rumbo, como siempre");
});

test("nadie corre más de lo que da el auto, y en tierra menos", () => {
  for (const dirt of [false, true]) {
    const s = setup({ walls: false });
    if (dirt) for (const r of [...s.w.tiles.values()][0].roads) r.dirt = true;
    s.police.offence("prueba", 2);
    s.cop(0, 90, -1);
    let max = 0, tira = 0;
    const antes = new Map();
    s.run(25, 38, [[2, -480]], () => {
      for (const c of s.police.active) {
        max = Math.max(max, c.v);
        if (antes.has(c) && c.state === "chase") tira = Math.max(tira, (c.v - antes.get(c)) * 30);
        antes.set(c, c.v);
      }
    });
    assert.ok(max < (dirt ? 28 : 55), "corre a " + max);
    // El motor da 4,9; un empujón de otro auto puede sumar algo más.
    assert.ok(tira < 9, "acelera a " + tira);
  }
});

test("la zona de búsqueda aparece al perderte, se achica y afuera de ella se rinden antes", () => {
  const corre = (x) => {
    const s = setup();
    s.cop(0, 60, -1);
    s.police.offence("prueba");
    s.run(1, 0);
    Object.assign(s.me, { x, z: 350 });
    s.police.seen = false;
    s.police.lookAt = 0;
    s.police.trail.length = 0;
    const r = [];
    const t = s.run(60, 0, null, () => (s.police.zona && r.push(s.police.zona.r), s.police.level > 0));
    return { t, r, types: s.types() };
  };
  const lejos = corre(402);
  assert.ok(lejos.r.length > 10 && lejos.r.at(-1) < lejos.r[0] * 0.4, JSON.stringify([lejos.r[0], lejos.r.at(-1)]));
  assert.ok(lejos.types.includes("perdiste") && lejos.t < LEVELS[1].search, "afuera tardaron " + lejos.t);
});

test("aprietan y aflojan: después de un rato pegados te dan aire", () => {
  const s = setup({ walls: false }),
    lap = [];
  for (let i = 0; i < 12; i++) lap.push([2, -200], [200, -200], [200, 200], [2, 200]);
  s.cop(0, 40, -1);
  s.police.offence("prueba");
  const fases = new Set();
  s.run(60, 14, lap, () => void fases.add(s.police.fase));
  assert.deepEqual([...fases].sort(), ["aire", "ataque"]);
});

test("detener: con uno solo tarda más que encerrado, y un golpe no cuenta como quedarse quieto", () => {
  const detenido = (lugares, golpe) => {
    const s = setup({ walls: false });
    s.police.offence("prueba");
    s.police.level = 1;
    s.city.cars.length = 0;
    for (const z of lugares) {
      const c = s.cop(0, 40, 1);
      s.police.engage(c);
      Object.assign(c, { x: 2, z, h: 0, v: 0, vx: 0, vz: 0, state: "chase" });
    }
    let t = 0;
    for (; t < 12 && !s.types().includes("detenido"); t += 1 / 30) {
      if (golpe && t < 1 / 30) s.police.antes = [12, 0];
      s.police.tick(1 / 30, s.w, s.me, { limit: 11 });
    }
    return t;
  };
  const dos = detenido([-6.4, 6.4]),
    uno = detenido([6.4]);
  assert.ok(dos > 2.3 && dos < 3, "encerrado " + dos);
  assert.ok(uno > dos + 1.5 && uno < 5.5, "con uno " + uno);
  assert.ok(detenido([-6.4, 6.4], true) > dos + 1.2);
});

test("el corte se arma donde no se ve, deja un costado libre y los pinches sólo pinchan al que los pisa", () => {
  const s = setup({ walls: false });
  for (const e of s.city.graph.near(0, 0, 600)) e.speed = 30;
  Object.assign(s.me, { x: 0, z: 480, vx: 0, vz: -30 });
  s.city.eye = { x: 0, z: 486, fx: 0, fz: -1 };
  s.city.reach = 476;
  s.police.offence("prueba", 2);
  assert.ok(s.police.block(s.me));
  const C = s.police.corte,
    P = C.pinches;
  assert.ok(Math.hypot(C.x - s.city.eye.x, C.z - s.city.eye.z) > 300);
  assert.ok(P && C.autos.length && C.conos.length);
  // Lo que queda sin tapar, de la punta de la tira al otro borde.
  const libre = C.w / 2 + C.lado * (P.bx - C.x);
  assert.ok(libre > 3.3, "libre " + libre);
  const pasar = (x) => {
    C.yo = C.pisado = null;
    s.police.events.length = 0;
    for (let z = C.z + 30; z > C.z - 30; z -= 1) s.police.cruzar(Object.assign(s.me, { x, z, h: 0 }));
    return s.types().includes("pinches");
  };
  assert.ok(pasar((P.ax + P.bx) / 2), "pisó la tira y nada");
  assert.ok(!pasar(P.bx - C.lado * 1.7), "pasó por el costado libre y pinchó");
});

test("en pausa (dt = 0) no pasa nada raro", () => {
  const s = setup();
  s.cop(0, 40, -1);
  s.police.offence("prueba", 3);
  s.run(3, 15, [[2, -200]]);
  const antes = s.city.cars.map((c) => [c.x, c.z]);
  for (let i = 0; i < 40; i++) {
    s.police.tick(0, s.w, s.me, { limit: 11 });
    s.city.tick(0, s.w, s.me);
  }
  for (const c of s.city.cars) assert.ok(Number.isFinite(c.x + c.z + c.h + c.v));
  assert.deepEqual(s.city.cars.slice(0, antes.length).map((c) => [c.x, c.z]), antes);
});

test("radio: todas las frases salen completas y no se repite la última", () => {
  for (const id of TIPOS)
    for (const calle of ["", "Av. Pellegrini"]) {
      const a = frase(id, { azar: 0.1, auto: "gol", calle, h: 1.6, movil: 7 });
      assert.ok(a.length > 5 && a.length < 80 && !/[{}]|undefined/.test(a), id + ": " + a);
    }
  assert.notEqual(frase("aire", { azar: 0 }), frase("aire", { azar: 0 }));
});
