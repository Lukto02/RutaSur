import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Gente, densidad, temperatura, punto, VISTA } from "./gente.js";
import { City } from "../transito/city.js";
import { segments, contact } from "../fisica/collide.js";

const archivo = (n) => {
  const b = fs.readFileSync(new URL("../../public/" + n, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
// Barrio de manzanas de 100 m, con una avenida en z = 0 y semáforos en ella si `luces`. Cada vereda tiene la pared de las
// casas a 3,2 m del cordón (menos en las esquinas), árboles a 0,9 m cada 9 m y, si `autos`, estacionados pegados al cordón.
const hechos = new Map();
function barrio(o = {}) {
  const k = JSON.stringify(o);
  if (!hechos.has(k)) hechos.set(k, construir(o));
  return { ...hechos.get(k), clock: 0 };
}
function construir({ luces = false, sueltos = true, autos = false, N = 2 } = {}) {
  const roads = [],
    solids = [],
    signals = [];
  for (let i = -N; i <= N; i++)
    for (let j = -N; j < N; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "minor", 9));
  for (let j = -N; j <= N; j++)
    for (let i = -N; i < N; i++) roads.push(j ? road(i * 100, j * 100, (i + 1) * 100, j * 100, "minor", 8) : road(i * 100, 0, (i + 1) * 100, 0, "primary", 14));
  for (const r of roads) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      e = { ax: r[0], az: r[1], ux: (r[2] - r[0]) / L, uz: (r[3] - r[1]) / L, w: r[4] };
    for (const s of [-1, 1]) {
      solids.push([...punto(e, s, 11, 3.2), ...punto(e, s, L - 11, 3.2), 0.1]);
      if (sueltos) for (let t = 14; t < L - 12; t += 9) solids.push([...punto(e, s, t, 0.9), ...punto(e, s, t, 0.9), 0.17]);
      if (autos) for (let t = 20; t < L - 20; t += 6) solids.push([...punto(e, s, t - 1.3, -1.05), ...punto(e, s, t + 1.3, -1.05), 0.88, { auto: true }]);
    }
  }
  if (luces)
    for (let i = -N; i <= N; i++) for (const j of luces === "todas" ? [-1, 0, 1] : [0]) {
      const approaches = [];
      for (const r of roads)
        for (const [ex, ez] of [[r[0], r[1]], [r[2], r[3]]])
          if (ex === i * 100 && ez === j * 100) approaches.push({ road: r, ex, ez, group: r[1] === r[3] ? 0 : 1, back: r[5] === "primary" ? 6.5 : 9 });
      signals.push({ x: i * 100, z: j * 100, offset: i * 5, approaches });
    }
  const grid = new Map();
  for (const o of solids) {
    const L = Math.hypot(o[2] - o[0], o[3] - o[1]),
      seen = new Set();
    for (let d = 0; d <= L + 8; d += 8) {
      const k = Math.min(1, d / (L || 1)),
        c = Math.floor((o[0] + (o[2] - o[0]) * k) / 16) + "," + Math.floor((o[1] + (o[3] - o[1]) * k) / 16);
      if (!seen.has(c)) grid.get(c)?.push(o) ?? grid.set(c, [o]);
      seen.add(c);
    }
  }
  return {
    ll: () => [-34.6, -58.4],
    clock: 0,
    tiles: new Map([["0,0", { roads, signals, mx: 0, mz: 0 }]]),
    height() {
      return 0 * this.tiles.size;
    },
    bump: () => null,
    obstacles(x, z, R = 4) {
      const out = new Set();
      for (let i = Math.floor((x - R) / 16); i <= Math.floor((x + R) / 16); i++) for (let j = Math.floor((z - R) / 16); j <= Math.floor((z + R) / 16); j++) for (const o of grid.get(i + "," + j) || []) out.add(o);
      return [...out];
    },
  };
}
const lejos = () => ({ x: 50, z: 50, h: 0, vx: 0, vz: 0 }); // en el medio de una manzana
const ojo = { x: 50, z: 50, fx: 0, fz: -1 };
function armar(opts = {}, { max = 60, seed = 7, count = 0 } = {}) {
  const world = barrio(opts),
    city = new City(null, { count, seed }),
    g = new Gente({ random: azar(seed), max });
  city.tick(1 / 60, world, lejos(), ojo);
  return { world, city, g };
}
const sano = (p) => Number.isFinite(p.x + p.z + p.y + p.h + p.v + p.fase + p.mira + p.alto + p.gesto);

test("caminan por la vereda: nadie en la calzada fuera de los cruces, ni adentro de paredes y árboles", () => {
  const { world, city, g } = armar({ luces: true }),
    me = lejos(),
    dt = 1 / 30;
  let cruces = 0,
    andado = 0;
  const antes = new Map();
  for (let k = 0; k < 30 * 240; k++) {
    world.clock = k * dt;
    g.tick(dt, { p: me, world, city, hour: 18, eye: ojo });
    for (const p of g.list) {
      assert.ok(sano(p), `NaN en ${p.e}`);
      if (p.e === "cruza") {
        cruces += antes.get(p.id)?.e !== "cruza";
        // Cruza junto a la esquina, no por el medio de la cuadra.
        const c = p.cruce;
        assert.ok(Math.hypot(p.x - c.n.x, p.z - c.n.z) < 17, `cruza a ${Math.hypot(p.x - c.n.x, p.z - c.n.z)} m de la esquina`);
      } else assert.ok(!g.enCalzada(p.x, p.z, -0.2), `${p.e} en la calzada (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) t=${(k * dt).toFixed(1)}`);
      for (const o of world.obstacles(p.x, p.z, 1)) assert.ok(segments(p.x, p.z, p.x, p.z, o[0], o[1], o[2], o[3]).d > o[4] + 0.1, `${p.e} adentro de ${o}`);
      const q = antes.get(p.id);
      if (q) andado += Math.hypot(p.x - q.x, p.z - q.z);
      antes.set(p.id, { x: p.x, z: p.z, e: p.e });
    }
  }
  assert.ok(cruces > 15, `cruces ${cruces}`);
  assert.ok(andado > 2000, `andado ${andado}`);
});

test("respetan el semáforo casi siempre, y el que no, cruza sin autos", () => {
  const { world, city, g } = armar({ luces: "todas" }, { count: 14 }),
    dt = 1 / 30;
  let bien = 0,
    mal = 0,
    tarde = 0;
  const antes = new Map();
  for (let k = 0; k < 30 * 150; k++) {
    world.clock = k * dt;
    city.tick(dt, world, lejos(), ojo);
    g.tick(dt, { p: lejos(), world, city, hour: 12, eye: ojo });
    for (const p of g.list) {
      if (p.e === "cruza" && antes.get(p.id) !== "cruza" && antes.get(p.id) !== "huye" && p.cruce.luz) g.rojo(p.cruce.luz) ? bien++ : mal++;
      if (p.e === "cruza" && p.cruce.luz && !p.enRojo && !g.rojo(p.cruce.luz) && g.enCalzada(p.x, p.z, -0.5)) tarde++;
      antes.set(p.id, p.e);
      for (const c of city.cars) if (Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 14) assert.ok(!contact(c, [p.x, p.z, p.x, p.z, 0.2], c.shape), `el tránsito tocó a alguien (${p.e})`);
    }
  }
  assert.ok(bien > 15, `cruces con semáforo ${bien}`);
  assert.ok(mal <= bien * 0.12, `en rojo ${mal} de ${bien + mal}`);
  assert.ok(tarde < 30, `cuadros en la calle con el semáforo cambiado: ${tarde}`);
});

// Un auto que se sube a la vereda apuntándole a alguien. Devuelve contactos (con pasos intermedios entre cuadros), cuántos
// tuvieron que correrse y el corrimiento más brusco.
function subida({ V, ang, dt = 1 / 60, deriva = 0, trompo = 0, persigue = false, autos = false, seed = 7, secs = 4 }) {
  const { world, city, g } = armar({ autos }, { seed }),
    me = lejos();
  for (let k = 0; k < 90; k++) g.tick(1 / 30, { p: me, world, city, hour: 18, eye: ojo });
  const enVereda = g.list.filter((p) => p.lado && Math.abs(p.x) < 160 && Math.abs(p.z) < 160);
  const v = enVereda[seed % enVereda.length],
    rumbo = Math.atan2(v.lado.e.ux, -v.lado.e.uz) + ang;
  // Arranca a 1,6 s (15 m por lo menos) y pasa por donde está.
  const D = Math.max(15, V * 1.6);
  Object.assign(me, { x: v.x - Math.sin(rumbo) * D, z: v.z + Math.cos(rumbo) * D, h: rumbo + deriva, vx: Math.sin(rumbo) * V, vz: -Math.cos(rumbo) * V });
  g.auto = null; // para que no lo tome por una aparición en otro lado
  g.tick(dt, { p: me, world, city, hour: 18, eye: ojo }); // si apareció encima de alguien, que se corra
  g.tiron = g.events.length = 0;
  let toques = 0,
    sustos = 0,
    r = rumbo;
  for (let t = 0; t < secs; t += dt) {
    if (persigue) {
      let a = null;
      for (const p of g.list) {
        const dx = p.x - me.x,
          dz = p.z - me.z,
          d = Math.hypot(dx, dz);
        if ((dx * Math.sin(r) - dz * Math.cos(r)) / d > 0.6 && (!a || d < a.d)) a = { d, h: Math.atan2(dx, -dz) };
      }
      // Dobla lo que da un auto: 1,1 g.
      const G = Math.min(1.1, 11 / V) * dt;
      if (a) r += Math.max(-G, Math.min(G, Math.atan2(Math.sin(a.h - r), Math.cos(a.h - r))));
    }
    const de = { x: me.x, z: me.z, h: me.h },
      donde = g.list.map((p) => [p, p.x, p.z]);
    me.vx = Math.sin(r) * V;
    me.vz = -Math.cos(r) * V;
    me.x += me.vx * dt;
    me.z += me.vz * dt;
    me.h = r + deriva + trompo * t;
    // El auto llega primero (la física va antes): con la gente donde quedó el cuadro anterior tampoco hay contacto.
    for (const f of [0.25, 0.5, 0.75, 1]) {
      const c = { x: de.x + (me.x - de.x) * f, z: de.z + (me.z - de.z) * f, h: de.h + (me.h - de.h) * f };
      for (const [, x, z] of donde) if (contact(c, [x, z, x, z, 0.2])) toques++;
    }
    g.tick(dt, { p: me, world, city, hour: 18, eye: ojo });
    for (const p of g.list) {
      assert.ok(sano(p));
      if (contact(me, [p.x, p.z, p.x, p.z, 0.2])) toques++;
    }
    sustos += g.events.splice(0).filter((e) => e.t === "susto" && e.propio).length;
  }
  return { toques, sustos, tiron: g.tiron, g };
}

test("un auto que se sube a la vereda no toca a nadie, a ninguna velocidad ni ángulo", () => {
  let sustos = 0,
    casos = 0;
  const tirones = [];
  for (const V of [2, 5, 10, 17, 28, 45])
    for (const ang of [0, 0.15, -0.3, 0.8, Math.PI / 2, 2.4, Math.PI])
      for (const autos of [false, true]) {
        const r = subida({ V, ang, autos, seed: 7 + casos });
        casos++;
        assert.equal(r.toques, 0, `contacto a ${V} m/s, ${ang.toFixed(2)} rad`);
        sustos += r.sustos;
        tirones.push(r.tiron);
      }
  assert.ok(sustos > casos * 0.8, `se corrieron ${sustos} en ${casos}`);
  // Casi siempre salen corriendo por su cuenta: el corrimiento de emergencia (`fuera`) es chico.
  tirones.sort((a, b) => a - b);
  assert.ok(tirones[Math.floor(casos * 0.8)] < 0.5, `corrimiento de emergencia, 8 de cada 10: ${tirones[Math.floor(casos * 0.8)].toFixed(2)} m`);
});

test("tampoco derrapando, en trompo, persiguiéndolos ni con el juego a los tirones", () => {
  let n = 40;
  for (const V of [4, 12, 25]) {
    for (const deriva of [0.6, 1.5, Math.PI]) assert.equal(subida({ V, ang: 0.2, deriva, seed: n++ }).toques, 0, `derrapando ${deriva} a ${V}`);
    for (const trompo of [3, -6]) assert.equal(subida({ V, ang: -0.1, trompo, seed: n++ }).toques, 0, `trompo ${trompo} a ${V}`);
    for (const autos of [false, true]) assert.equal(subida({ V, ang: 0.1, persigue: true, autos, seed: n++, secs: 8 }).toques, 0, `persiguiendo a ${V}`);
    for (const dt of [1 / 30, 0.09]) assert.equal(subida({ V, ang: 0.4, dt, seed: n++ }).toques, 0, `cuadros de ${dt} a ${V}`);
  }
});

test("después del susto protestan y vuelven a la vereda", () => {
  const r = subida({ V: 12, ang: 0, seed: 3 }),
    g = r.g,
    { mundo, graph } = g;
  let quejas = 0;
  g.auto = null; // el auto se va lejos sin que cuente como aparecer en otro lado
  for (let k = 0; k < 30 * 25; k++) {
    g.tick(1 / 30, { p: lejos(), world: mundo, city: { graph, cars: [] }, hour: 18, eye: ojo });
    quejas = Math.max(quejas, g.list.filter((p) => p.pose === 1).length);
  }
  assert.ok(r.sustos > 0);
  assert.ok(quejas > 0);
  assert.ok(g.list.every((p) => p.e !== "huye" && !p.oculto));
});

test("cantidad según la zona, la hora y la lluvia", () => {
  assert.ok(densidad(1, 12) > 2.5 * densidad(0, 12));
  assert.ok(densidad(1, 3) < 0.1 * densidad(1, 12));
  assert.ok(densidad(0.5, 18, 1) < 0.5 * densidad(0.5, 18, 0));
  const cuantos = (opts, ctx) => {
    const { world, city, g } = armar(opts);
    for (let k = 0; k < 200; k++) g.tick(1 / 30, { p: lejos(), world, city, eye: ojo, ...ctx });
    return g.list.length;
  };
  const dia = cuantos({}, { hour: 18 });
  assert.ok(dia >= 8, `barrio a las 18: ${dia}`);
  assert.ok(cuantos({}, { hour: 3 }) <= dia * 0.2);
  assert.ok(cuantos({}, { hour: 18, rain: 1 }) < dia * 0.6);
  assert.ok(cuantos({ luces: true }, { hour: 18 }) > dia, "con semáforos hay más centro");
  // En la ruta, nadie.
  const world = barrio();
  world.tiles = new Map([["0,0", { roads: [road(-400, 0, 400, 0, "trunk", 8)], signals: [], mx: 0, mz: 0 }]]);
  const city = new City(null, { count: 0 }),
    g = new Gente({ random: azar(1), max: 60 });
  city.tick(1 / 60, world, { x: 0, z: 0, h: 0, vx: 0, vz: 0 }, null);
  city.graph.edges.forEach((e) => (e.rural = true));
  for (let k = 0; k < 90; k++) g.tick(1 / 30, { p: { x: 0, z: 0, h: 0, vx: 0, vz: 0 }, world, city, hour: 18 });
  assert.equal(g.list.length, 0);
});

test("la ropa sigue a la temperatura y los paraguas a la lluvia", () => {
  assert.ok(temperatura(-27, 15) > temperatura(-54.8, 15) + 12);
  const ropa = (lat, rain = 0) => {
    const { world, city, g } = armar();
    world.ll = () => [lat, -60];
    for (let k = 0; k < 90; k++) g.tick(1 / 30, { p: lejos(), world, city, hour: 18, rain, eye: ojo });
    return g.list.map((p) => p.ropa);
  };
  const norte = ropa(-27),
    sur = ropa(-54.8);
  assert.ok(sur.filter((r) => r.abrigo).length > sur.length * 0.7);
  assert.ok(norte.filter((r) => r.abrigo).length < norte.length * 0.3);
  assert.equal(norte.filter((r) => r.paraguas).length, 0);
  assert.ok(ropa(-34, 1).some((r) => r.paraguas));
});

test("aparecen y se van fuera de la vista", () => {
  const { world, city, g } = armar({ luces: true }),
    dt = 1 / 30,
    me = { x: 2, z: 190, h: 0, vx: 0, vz: -12 },
    eye = { x: 2, z: 196, fx: 0, fz: -1 };
  let vistos = new Map(),
    total = 0;
  for (let k = 0; k < 30 * 30; k++) {
    me.z -= 12 * dt;
    eye.z -= 12 * dt;
    g.tick(dt, { p: me, world, city, hour: 12, eye });
    const ahora = new Map(g.list.map((p) => [p.id, [p.x, p.z]]));
    const seVe = ([x, z]) => {
      const d = Math.hypot(x - eye.x, z - eye.z);
      return d < VISTA && ((x - eye.x) * eye.fx + (z - eye.z) * eye.fz) / d > 0.5;
    };
    if (k > 60) {
      for (const [id, q] of ahora) if (!vistos.has(id)) assert.ok(!seVe(q), `apareció a la vista en ${q}`), total++;
      for (const [id, q] of vistos) if (!ahora.has(id)) assert.ok(!seVe(q), `se esfumó a la vista en ${q}`);
    }
    vistos = ahora;
  }
  assert.ok(total > 10, `nuevos ${total}`);
});

test("subirse a la vereda se avisa a la policía; cruzarla para entrar a un garaje, no", () => {
  const mide = (x0, z0, h, n) => {
    const { world, city, g } = armar(),
      me = { x: x0, z: z0, h, vx: Math.sin(h) * 6, vz: -Math.cos(h) * 6 };
    let top = 0;
    for (let k = 0; k < n; k++) {
      me.x += me.vx / 60;
      me.z += me.vz / 60;
      g.tick(1 / 60, { p: me, world, city, hour: 18 });
      top = Math.max(top, g.vereda);
    }
    return top;
  };
  assert.ok(mide(6.3, 80, 0, 240) > 5, "a lo largo de la vereda");
  assert.equal(mide(2, 50, Math.PI / 2, 60), 0, "de la calle al garaje");
  assert.equal(mide(2, 80, 0, 240), 0, "por la calle");
});

test("la bocina hace dar vuelta la cabeza y un choque los para a mirar", () => {
  const { world, city, g } = armar(),
    me = { x: 2, z: 50, h: 0, vx: 0, vz: 0 };
  for (let k = 0; k < 120; k++) g.tick(1 / 30, { p: me, world, city, hour: 18, eye: ojo });
  const cerca = () => g.list.filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < 28);
  const antes = cerca().filter((p) => p.alerta > 0).length;
  g.tick(1 / 30, { p: me, world, city, hour: 18, eye: ojo, horn: true });
  assert.ok(cerca().length > 0);
  assert.ok(cerca().filter((p) => p.alerta > 0).length > antes);
});

test("en pausa (dt = 0) no cambia nada; sin mundo o sin auto no se rompe", () => {
  const { world, city, g } = armar();
  for (let k = 0; k < 90; k++) g.tick(1 / 30, { p: lejos(), world, city, hour: 18, eye: ojo });
  const foto = JSON.stringify(g.list.map(({ x, z, y, h, v, fase, e, mira, gesto, alto }) => ({ x, z, y, h, v, fase, e, mira, gesto, alto })));
  for (const dt of [0, NaN, -1, undefined]) g.tick(dt, { p: lejos(), world, city, hour: 18, eye: ojo, horn: true });
  assert.equal(JSON.stringify(g.list.map(({ x, z, y, h, v, fase, e, mira, gesto, alto }) => ({ x, z, y, h, v, fase, e, mira, gesto, alto }))), foto);
  g.tick(0.016, { p: null, world, city });
  g.tick(0.016, { p: { x: NaN, z: 0 }, world, city });
  g.tick(0.016, { p: lejos(), world: null, city });
  g.tick(0.016);
  assert.ok(g.list.length > 0 && g.list.every(sano));
});

test("los del tránsito saben que hay alguien cruzando adelante", () => {
  const g = new Gente(),
    c = { x: 0, z: 0, h: 0, v: 8, half: 2.2, wid: 0.9 };
  g.list.push({ e: "cruza", x: 1, z: -12, h: Math.PI / 2, v: 1.3 });
  g.cruzando = 1;
  assert.ok(g.adelante(c) < Infinity, "recién sale de adelante");
  g.list[0].x = 2.6;
  assert.equal(g.adelante(c), Infinity, "ya pasó");
  g.list[0].h = -Math.PI / 2;
  assert.ok(Math.abs(g.adelante(c) - 8.9) < 0.01);
});

test("costo por cuadro con 60 personas", () => {
  const { world, city, g } = armar({ luces: "todas" }, { count: 24 }),
    ms = [];
  for (let k = 0; k < 900; k++) {
    world.clock = k / 30;
    city.tick(1 / 30, world, lejos(), ojo);
    const t = performance.now();
    g.tick(1 / 30, { p: lejos(), world, city, hour: 12, eye: ojo });
    if (k > 300) ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  assert.ok(g.list.length >= 55, `gente ${g.list.length}`);
  // La mitad de los cuadros: la PC puede estar ocupada con otras cosas. Libre da ~0,2 ms.
  assert.ok(ms[ms.length >> 1] < 1.5, `${ms[ms.length >> 1].toFixed(2)} ms`);
});

test("dibujo: tres niveles, nada más allá de VISTA, sin NaN y en pausa quieto", async () => {
  const { GenteDibujo, leerCuerpos } = await import("./gente-dibujo.js"),
    T = await import("three"),
    scene = new T.Scene(),
    datos = leerCuerpos(archivo("gente/cuerpos.bin")),
    d = new GenteDibujo(scene, { max: 60, datos }),
    { world, city, g } = armar({ luces: "todas" });
  d.conRopa = true;
  for (let k = 0; k < 60; k++) g.tick(1 / 30, { p: lejos(), world, city, hour: 12, eye: ojo });
  const ms = [];
  for (let k = 0; k < 400; k++) {
    const t = performance.now();
    d.update(g.list, ojo, 1 / 60);
    ms.push(performance.now() - t);
  }
  let mallas = 0;
  scene.traverse((o) => (mallas += !!o.isMesh));
  assert.equal(mallas, 5, "tres niveles y la sombra de los dos de cerca");
  // Un atributo entero sin normalizar obliga a Direct3D a armar otra versión del sombreador en el primer dibujo: 2,6 s con la primera persona.
  for (const m of [...d.mallas.map((q) => q.mesh), ...d.sombras])
    for (const [k, a] of Object.entries(m.geometry.attributes)) assert.ok(a.normalized || a.array instanceof Float32Array, `${m.name}: ${k} es ${a.array.constructor.name} sin normalizar`);
  const vistos = d.cuantos.reduce((a, b) => a + b);
  assert.ok(vistos > 5 && vistos <= g.list.length, String(d.cuantos));
  for (const { mesh, A } of d.mallas) {
    for (const x of [mesh.instanceMatrix, ...Object.values(A)]) assert.ok(!x.array.some(Number.isNaN));
    const M = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) assert.ok(Math.hypot(M[16 * i + 12] - ojo.x, M[16 * i + 14] - ojo.z) <= VISTA);
  }
  const antes = d.mallas.map(({ mesh, A }) => [mesh.instanceMatrix.array.slice(), A.iAnda.array.slice()]),
    reloj = d.reloj.value;
  d.update(g.list, ojo, 0);
  assert.equal(d.reloj.value, reloj);
  d.mallas.forEach(({ mesh, A }, i) => assert.deepEqual([mesh.instanceMatrix.array, A.iAnda.array], antes[i]));
  ms.sort((a, b) => a - b);
  assert.ok(ms[200] < 0.3, `${ms[200].toFixed(3)} ms`);
  if (process.env.VER) console.log("dibujo", ms[200].toFixed(4), "ms", d.cuantos);
  d.dispose();
});

test("el que va con otro no se separa, cruza con él y nunca queda en la calle", () => {
  const { world, city, g } = armar({ luces: true }, { seed: 11 }),
    dt = 1 / 30;
  let juntos = 0,
    cruces = 0,
    chicos = 0;
  for (let k = 0; k < 30 * 200; k++) {
    world.clock = k * dt;
    // A la hora de la salida: más chicos con guardapolvo.
    g.tick(dt, { p: lejos(), world, city, hour: 17, eye: ojo });
    for (const p of g.list) {
      if (!p.con) continue;
      juntos++;
      assert.ok(sano(p));
      assert.ok(Math.hypot(p.x - p.con.x, p.z - p.con.z) < 9.1);
      if (p.e === "cruza") cruces++;
      else assert.ok(!g.enCalzada(p.x, p.z, -0.2), `${p.e} en la calzada`);
      chicos += p.ropa.top === "guardapolvo";
    }
  }
  assert.ok(juntos > 3000 && cruces > 50 && chicos > 200, `${juntos} ${cruces} ${chicos}`);
});

test("a la tarde sacan la silla a la vereda; a la mañana barren; la silla se vuelca y se va con ellos", () => {
  const { world, city, g } = armar({}, { seed: 5 });
  const pasa = (hour, me = lejos(), n = 300) => {
    for (let k = 0; k < n; k++) g.tick(1 / 30, { p: me, world, city, hour, eye: ojo });
  };
  let mate = 0,
    barre = 0;
  for (let v = 0; v < 6; v++) {
    g.clear();
    pasa(19);
    mate += g.list.filter((p) => p.tipo === "mate").length;
    for (const p of g.list) if (p.silla && p.e === "parado") assert.ok(Math.hypot(p.x - p.silla.x, p.z - p.silla.z) < 0.4, "sentado afuera de la silla");
    assert.ok(g.muebles.every((m) => !g.enCalzada(m.x, m.z)));
    g.clear();
    pasa(9);
    barre += g.list.filter((p) => p.tipo === "barre").length;
  }
  assert.ok(mate > 3 && barre > 0, `mate ${mate}, barriendo ${barre}`);
  g.clear();
  for (let v = 0; v < 20 && !g.muebles.length; v++) g.clear(), pasa(19);
  const m = g.muebles[0],
    me = { x: m.x, z: m.z + 12, h: 0, vx: 0, vz: -10 };
  g.auto = null;
  g.list = g.list.filter((p) => p.silla === m);
  const [x, z] = [m.x, m.z];
  g.zona.objetivo = 1;
  for (let k = 0; k < 60; k++) (me.z -= 10 / 30), g.tick(1 / 30, { p: me, world, city, hour: 19, eye: ojo });
  assert.ok(m.caida > 0.9 && Math.hypot(m.x - x, m.z - z) > 0.4, "la silla no se movió");
  // Con otro mundo, nada de lo anterior.
  g.clear();
  assert.equal(g.muebles.length, 0);
});

test("ropa: la escuela, el trabajo, el frío y los códigos que entiende el dibujo", async () => {
  const { vestir, codigo, cosas, horaEscolar, TOP, BAJO, GORRO, COSA } = await import("./ropa.js"),
    q = azar(3),
    mil = (ctx) => Array.from({ length: 1000 }, () => vestir(q, ctx)),
    top = (r) => codigo(r) & 15,
    bajo = (r) => (codigo(r) >> 4) & 15;
  assert.ok(horaEscolar(7.5) && horaEscolar(12.5) && !horaEscolar(10) && !horaEscolar(20));
  const escuela = mil({ hora: 7.6 }).filter((r) => r.quien === "chico");
  assert.ok(escuela.length > 60 && escuela.every((r) => top(r) === TOP.guardapolvo && cosas(r) & (1 << COSA.mochila) && r.talla < 0.86));
  assert.ok(mil({ hora: 20 }).every((r) => top(r) !== TOP.guardapolvo));
  assert.equal(mil({ hora: 2 }).filter((r) => r.quien === "chico").length, 0, "chicos solos a las 2 de la mañana");
  assert.ok(mil({ hora: 11, centro: 1 }).filter((r) => r.quien === "oficina").length > 3 * mil({ hora: 11, centro: 0 }).filter((r) => r.quien === "oficina").length);
  // Con 2 grados nadie de bermuda, pollera ni manga corta.
  for (const r of mil({ grados: 2, hora: 14 })) assert.ok(![TOP.musculosa].includes(top(r)) && bajo(r) !== BAJO.bermuda, r.quien);
  assert.ok(mil({ grados: 33, hora: 14 }).filter((r) => bajo(r) === BAJO.bermuda || r.pollera).length > 200);
  for (const r of [...mil({ grados: 8 }), ...mil({ grados: 30, lluvia: 1 })]) {
    const c = codigo(r);
    assert.ok(Number.isInteger(c) && (c >> 16) <= GORRO.lana && ((c >> 12) & 15) <= 7 && top(r) <= 7 && bajo(r) <= 6);
    assert.ok(r.cuerpo >= 0 && r.cuerpo <= 9 && (r.cuerpo % 1 === 0 || Math.floor(r.cuerpo) !== 3 && Math.floor(r.cuerpo) !== 7), `mezcla entre un hombre y una mujer: ${r.cuerpo}`);
    assert.ok(!(r.paraguas && (r.baston || r.bolsa)));
  }
});

test("un archivo de cuerpos que no es no rompe nada", async () => {
  const { leerCuerpos } = await import("./gente-dibujo.js");
  for (const t of ["", "vacio", "<!doctype html><html></html>".repeat(9)]) assert.equal(leerCuerpos(new TextEncoder().encode(t).buffer), null);
});
test("en una vereda en subida los pies van en el piso, no 9 cm adentro ni en el aire", () => {
  const g = new Gente({ random: azar(3) });
  g.mundo = { height: (x) => 0.3 * x };
  g.graph = { near: () => [] };
  for (const v of [1.3, -1.3, 4]) {
    const p = g.nuevo(0, 0, 0);
    let peor = 0;
    for (let t = 0; t < 6; t += 1 / 60) {
      p.x += v / 60;
      g.apoyar(p, 1 / 60);
      if (t > 0.5) peor = Math.max(peor, Math.abs(p.y - 0.3 * p.x));
    }
    // A 14 por segundo de suavizado quedan unos centímetros de atraso corriendo; caminando, menos de 3,5.
    assert.ok(peor < (Math.abs(v) < 2 ? 0.035 : 0.1), v + " " + peor);
  }
  // Y el cordón sigue siendo un escalón, no una rampa antes de llegar.
  g.mundo = { height: (x) => (x > 3 ? 0.15 : 0) };
  const q = g.nuevo(0, 0, 0);
  for (; q.x < 2.9; g.apoyar(q, 1 / 60)) q.x += 1.3 / 60;
  assert.ok(q.y < 0.01, "sube antes " + q.y);
});
test("con el último carril ocupado, el del mate se sienta en el que sigue", () => {
  const m = barrio(),
    g = new Gente({ random: azar(3) });
  let n = 0;
  g.carriles = () => 0b01111;
  g.lugar = () => true;
  Object.assign(g, { mundo: m, grados: 25, hora: 18 });
  g.solidos = () => [];
  g.graph = { near: () => [] };
  const e = { ax: 0, az: 0, bx: 0, bz: -90, ux: 0, uz: -1, len: 90, w: 9, rank: 1 };
  for (let k = 0; k < 10; k++) g.grupo(e, 1, 40, "mate", 2, { x: 0, z: 0 }, null, true, 0, -1);
  n = g.list.filter((p) => p.tipo === "mate").length;
  assert.ok(n > 5, "sentados " + n);
});
test("también en un barrio con negocios se toma mate; en pleno centro, no", () => {
  const cuantos = (centro, torres = false) => {
    const { world, city, g } = armar({}, { seed: 9 }),
      me = lejos();
    const mide = g.medirZona.bind(g);
    g.medirZona = (m) => (mide(m), (g.zona = { centro, metros: 900, objetivo: 40, torres }));
    let n = 0;
    for (let v = 0; v < 6; v++) {
      g.clear();
      for (let k = 0; k < 200; k++) g.tick(1 / 30, { p: me, world, city, hour: 18, eye: ojo });
      n += g.list.filter((p) => p.tipo === "mate").length;
    }
    return n;
  };
  assert.ok(cuantos(0.85) > 2, "con negocios");
  assert.equal(cuantos(1, true), 0);
});
test("el sombreador no repite las poses: dos huesos por vértice, y cada uno saca sus ángulos una sola vez", async () => {
  const { GenteDibujo, leerCuerpos } = await import("./gente-dibujo.js"),
    T = await import("three"),
    d = new GenteDibujo(new T.Scene(), { max: 4, datos: leerCuerpos(archivo("gente/cuerpos.bin")) });
  // Direct3D despliega cada llamada: con ocho copias de las poses, compilarlo tardaba 10 s con el juego trabado.
  for (const [m, base] of [[d.mallas[0].mesh.material, T.ShaderLib.lambert], [d.sombras[0].customDepthMaterial, T.ShaderLib.depth]]) {
    const s = { uniforms: {}, vertexShader: base.vertexShader, fragmentShader: base.fragmentShader };
    m.onBeforeCompile(s, null);
    const v = s.vertexShader.replace(/\/\/.*$/gm, ""),
      veces = (f) => v.split(new RegExp("\\b" + f + "\\(")).length - 2; // menos la definición
    assert.deepEqual([m.name, veces("mueve"), veces("giro")], [m.name, 2, 1]);
  }
});
test("el que barre tiene las dos manos en el palo", async () => {
  const { GenteDibujo, leerCuerpos } = await import("./gente-dibujo.js"),
    T = await import("three"),
    datos = leerCuerpos(archivo("gente/cuerpos.bin")),
    d = new GenteDibujo(new T.Scene(), { max: 4, datos }),
    s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: "" };
  d.mallas[0].mesh.material.onBeforeCompile(s, null);
  const [, der, izq] = s.vertexShader.match(/es\(11\.\)\) r=der\?vec3\(([^)]+)\):vec3\(([^)]+)\)/).map((q) => q.split(",").map(Number)),
    { sin, cos, hypot, max, min } = Math,
    // Lo mismo que hace el sombreador con un punto del antebrazo (mueve).
    gx = ([x, y, z], [, b, c], a) => [x, b + (y - b) * cos(a) - (z - c) * sin(a), c + (y - b) * sin(a) + (z - c) * cos(a)],
    gy = ([x, y, z], [a0, , c], a) => [a0 + (x - a0) * cos(a) + (z - c) * sin(a), y, c + (z - c) * cos(a) - (x - a0) * sin(a)],
    suave = (x) => ((x = max(0, min(1, x))), x * x * (3 - 2 * x)),
    lleva = (p, l, a) => {
      const c = [l * 0.222, 1.137, 0.008];
      return gx(gy(gx(p, c, a[1]), c, l * (0.6 * suave((a[1] - 1.1) / 0.6) + a[2])), [l * 0.186, 1.395, 0.004], a[0]);
    },
    todos = [...Array(datos.n).keys()],
    punto = (i) => [0, 1, 2].map((e) => datos.tex[4 * i + e]),
    medio = (l) => [0, 1, 2].map((e) => l.reduce((q, p) => q + p[e], 0) / l.length),
    H = (i, k) => datos.hueso[4 * i + k],
    palo = todos.filter((i) => (H(i, 3) & 7) === 5 && (H(i, 3) >> 3) & 64).map(punto),
    arriba = medio(palo.filter((p) => p[1] > 1.2)),
    abajo = medio(palo.filter((p) => p[1] > 0.12 && p[1] < 0.35)),
    L = hypot(...arriba.map((x, e) => x - abajo[e])),
    u = arriba.map((x, e) => (x - abajo[e]) / L);
  for (const [hueso, lado, a] of [[8, 1, der], [6, -1, izq]]) {
    const m = lleva(medio(todos.filter((i) => H(i, 0) % 16 === hueso && H(i, 1) < 5 && (H(i, 3) & 7) !== 5).map(punto).filter((p) => p[1] < 0.84)), lado, a),
      t = m.reduce((q, x, e) => q + (x - abajo[e]) * u[e], 0),
      lejos = hypot(...m.map((x, e) => x - abajo[e] - u[e] * t));
    assert.ok(lejos < 0.06 && t > 0.5 && t < L, `mano ${lado > 0 ? "derecha" : "izquierda"} a ${(lejos * 100).toFixed(0)} cm del palo`);
  }
});
test("los cuerpos se piden y se arman sin que haya nadie, una sola vez, y load() los espera antes de compilar", async () => {
  const { GenteDibujo } = await import("./gente-dibujo.js"),
    T = await import("three"),
    scene = new T.Scene(),
    d = new GenteDibujo(scene, { max: 4 }),
    era = globalThis.fetch;
  let pedidos = 0;
  globalThis.fetch = async () => (pedidos++, { ok: true, arrayBuffer: async () => archivo("gente/cuerpos.bin") });
  try {
    await Promise.all([d.preparar(), d.preparar()]);
    await d.preparar();
  } finally {
    globalThis.fetch = era;
  }
  let mallas = 0;
  scene.traverse((o) => (mallas += !!o.isMesh));
  assert.deepEqual([pedidos, mallas], [1, 5]);
  // main.js no se puede cargar acá: se mira el orden. Sin la espera, la gente se compila con la primera persona a la vista.
  const main = fs.readFileSync(new URL("../main.js", import.meta.url), "utf8"),
    load = main.slice(main.indexOf("async function load("), main.indexOf("await world.gate.settled()")),
    orden = ["genteDibujo.preparar()", "next.stream(0, 0, true)", "await Promise.race([personas", "await precompileVariants()"].map((q) => load.indexOf(q));
  assert.ok(orden.every((n, i) => n > (orden[i - 1] ?? 0)), "orden en load(): " + orden);
});
test("a la hora de la escuela hay chicos con sus madres y padres en la puerta, sobre esa vereda; a otra hora, no", () => {
  const cuantos = (hour) => {
    const { world, city, g } = armar({}, { seed: 9 }),
      escuela = { x: 50, z: 118, school: true };
    // La escuela, a 18 m de la calle del sur (z 100) de la manzana de al lado.
    world.tile = () => ({ neighborhood: { cells: new Map([["0,0", { houses: [escuela] }]]) } });
    let n = 0;
    for (let v = 0; v < 4; v++) {
      g.clear();
      for (let k = 0; k < 200; k++) g.tick(1 / 30, { p: lejos(), world, city, hour, eye: ojo });
      const van = g.list.filter((p) => p.tipo === "escuela");
      n += van.length;
      for (const p of van) assert.ok(Math.abs(p.x - 50) < 14 && p.z > 104 && p.z < 108, `en (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
      if (van.length) assert.ok(van.some((p) => p.ropa.quien === "chico") && van.some((p) => p.ropa.quien !== "chico"));
    }
    return n;
  };
  assert.ok(cuantos(12.5) >= 10, "a la salida: " + cuantos(12.5));
  assert.equal(cuantos(15), 0);
});
test("nadie se queda parado arriba de las vías de un paso a nivel", () => {
  // En Escobar un vecino barría entre los rieles. La vía cruza al sesgo todas las veredas de la manzana.
  const via = [[-60, 40], [160, 60]],
    d = (p) => Math.abs((p.x + 60) * 20 - (p.z - 40) * 220) / Math.hypot(220, 20),
    parados = (vias) => {
      let n = 0;
      for (const seed of [9, 10, 11]) {
        const { world, city, g } = armar({}, { seed });
        world.tile = () => ({ barrio: { vias, homesNear: () => true } });
        for (let v = 0; v < 12; v++) {
          g.clear();
          for (let k = 0; k < 90; k++) g.tick(1 / 30, { p: lejos(), world, city, hour: 9, eye: ojo });
          n += g.list.filter((p) => p.e === "parado" && ["charla", "barre", "mate"].includes(p.tipo) && d(p) < 3).length;
        }
      }
      return n;
    };
  assert.ok(parados([]) > 0, "sin la vía, ahí se para alguien");
  assert.equal(parados([via]), 0);
});
test("si frente a la escuela no hay vereda, los chicos se juntan en la de la otra calle", () => {
  const { world, city, g } = armar({}, { seed: 9 }),
    escuela = { x: 75, z: 70, school: true };
  world.tile = () => ({ neighborhood: { cells: new Map([["0,0", { houses: [escuela] }]]) } });
  g.tick(1 / 30, { p: lejos(), world, city, hour: 12.5, eye: ojo });
  // La más cercana (x 100), sin vereda.
  for (const e of city.graph.near(75, 70, 60)) if (Math.abs(e.ax - 100) < 1 && Math.abs(e.bx - 100) < 1) e.seg.wild = true;
  let n = 0;
  for (let v = 0; v < 4; v++) {
    g.clear();
    for (let k = 0; k < 200; k++) g.tick(1 / 30, { p: lejos(), world, city, hour: 12.5, eye: ojo });
    const van = g.list.filter((p) => p.tipo === "escuela");
    n += van.length;
    for (const p of van) assert.ok(p.z > 90 && p.z < 97, `en (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  }
  assert.ok(n >= 6, "chicos y padres: " + n);
});
test("la escuela que cae más allá de la punta de la calle junta gente en la esquina", () => {
  const { world, city, g } = armar({}, { seed: 9 }),
    calle = [...city.graph.near(50, 100, 60)].find((e) => Math.abs(e.az - 100) < 1 && Math.abs(e.bz - 100) < 1),
    fin = Math.max(calle.ax, calle.bx),
    escuela = { x: fin + 20, z: 120, school: true };
  world.tile = () => ({ neighborhood: { cells: new Map([[Math.floor(escuela.x / 128) + ",0", { houses: [escuela] }], ["0,0", { houses: [escuela] }]]) } });
  // Sólo esa calle tiene vereda.
  for (const e of city.graph.near(50, 50, 400)) if (e !== calle) e.seg.wild = true;
  assert.ok(!calle.seg.wild);
  let n = 0;
  for (let v = 0; v < 4; v++) {
    g.clear();
    for (let k = 0; k < 200; k++) g.tick(1 / 30, { p: { x: 40, z: 100, h: 0, vx: 0, vz: 0 }, world, city, hour: 12.5, eye: ojo });
    n += g.list.filter((p) => p.tipo === "escuela").length;
  }
  assert.ok(n >= 3, "chicos y padres: " + n);
});
test("en hora pico hay más gente esperando en la parada que a la siesta", async () => {
  const { horaPico } = await import("./gente.js"),
    esperan = (hour) => {
      let n = 0;
      for (const seed of [9, 10, 11, 12]) {
        const { world, city, g } = armar({}, { seed }),
          e = [...city.graph.near(50, 100, 20)].find((e) => Math.abs(e.az - 100) < 1 && Math.abs(e.bz - 100) < 1);
        e.stops = [{ dir: 1, t: 50 }];
        for (let v = 0; v < 6; v++) {
          g.clear();
          for (let k = 0; k < 120; k++) g.tick(1 / 30, { p: lejos(), world, city, hour, eye: ojo });
          n += g.list.filter((p) => p.tipo === "parada").length;
        }
      }
      return n;
    };
  assert.equal(horaPico(7.8), 1);
  assert.equal(horaPico(18), 1);
  assert.equal(horaPico(14.5), 0);
  const pico = esperan(18), siesta = esperan(14.5);
  assert.ok(siesta > 0 && pico > 1.5 * siesta, `a las 18, ${pico}; a la siesta, ${siesta}`);
});
