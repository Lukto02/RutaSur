// Los móviles de la policía (moviles.js) y lo que cambió con ellos en police.js y patrulla.js.
import test from "node:test";
import assert from "node:assert/strict";
import { City } from "../transito/city.js";
import { MOVILES, FUERZAS, fuerza, movil, pisoDe } from "./moviles.js";
import { Police } from "./police.js";

const calle = (x, z, u, v, kind, w, mas = {}) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0 }, mas);
// Una sola calle larga hacia -z, con el auto propio en z = 0 y un patrullero a `atras` m.
function recta(kind, w, mas, { atras = 40, v = 20, x = w / 4 } = {}) {
  const roads = [];
  for (let z = 400; z > -4000; z -= 200) roads.push(calle(0, z, 0, z - 200, kind, w, mas));
  const wd = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 }),
    police = new Police(city, { random: () => 0.5 }),
    me = { x, z: 0, h: 0, vx: 0, vz: -v, yaw: 0, lift: 0 };
  for (let i = 0; i < 40; i++) city.tick(1 / 30, wd, me);
  const e = [...city.graph.near(0, atras, 5)][0],
    dir = e.uz < 0 ? 1 : -1,
    cop = city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? (atras - e.az) * e.uz : e.len - (atras - e.az) * e.uz);
  Object.assign(cop, { v, vx: 0, vz: -v });
  return { wd, city, police, me, cop };
}

test("camioneta en la tierra, auto en la ciudad y de todo en la ruta; cada lugar con su fuerza", () => {
  const cuenta = (e, quien) => {
    const n = { corolla: 0, p208: 0, hilux: 0 };
    for (let i = 0; i < 100; i++) n[movil(e, (i + 0.5) / 100, quien)]++;
    return n;
  };
  assert.ok(cuenta({ seg: { dirt: true }, rural: true }).hilux >= 85);
  const c = cuenta({ seg: {}, kind: "secondary" });
  assert.ok(c.corolla > 30 && c.p208 > 30 && c.hilux < 20, JSON.stringify(c));
  const r = cuenta({ seg: {}, kind: "primary", rural: true });
  assert.ok(r.hilux > 35 && r.corolla > 25, JSON.stringify(r));
  const ruta = { rural: true, rank: 5, seg: {} };
  assert.equal(fuerza({ lat: -34.6, lon: -58.42 }, ruta), "ciudad");
  assert.equal(fuerza({ lat: -34.05, lon: -59.2 }, ruta), "provincial");
  assert.equal(fuerza({ lat: -23.2, lon: -65.35 }, ruta), "gendarmeria");
  assert.equal(fuerza(null), "provincial");
  for (const m of Object.values(MOVILES)) assert.ok(m.motor && m.barra.length === 2 && m.kind);
  for (const f of Object.values(FUERZAS)) assert.ok(f.color >= 0);
});

test("la camioneta anda mejor en la tierra y peor en el asfalto que el auto", () => {
  const base = { lat: 4.8, vmax: 27 };
  assert.ok(pisoDe("hilux", "tierra", base).lat > 5 && pisoDe("hilux", "tierra", base).vmax > 29);
  assert.equal(pisoDe("corolla", "tierra", base).lat, 4.8);
  assert.ok(pisoDe("hilux", "asfalto", { lat: 8.3 }).lat < 8);
});

test("en una persecución no vienen todos iguales", () => {
  const { city, police } = recta("primary", 7.3, {}),
    e = [...city.graph.edges.values()][0],
    van = new Set();
  for (let i = 0; i < 12; i++) van.add(police.queMovil(e)[0]);
  assert.ok(van.size >= 2, [...van].join());
});

test("en un camino de tierra angosto también hay cortes, y queda por dónde pasar", () => {
  const { police, city, me } = recta("minor", 5, { dirt: true }, { x: 0 });
  city.eye = null;
  police.offence("prueba", 2);
  assert.ok(police.block(me));
  const C = police.corte,
    a = C.autos[0],
    s = -(a.x - C.x) * C.uz * C.lado + (a.z - C.z) * C.ux * C.lado;
  // Del borde libre al auto cruzado, sin contar el pasto.
  assert.ok(C.w / 2 + s - a.half > 2.3, "libre " + (C.w / 2 + s - a.half).toFixed(1));
  assert.equal(C.pinches, null);
});

test("poniéndose a la par no se come al auto de ese carril", () => {
  const { wd, city, police, me, cop } = recta("primary", 14, {}, { atras: 9, v: 25, x: 1.75 });
  police.offence("prueba", 1);
  police.engage(cop);
  cop.maniobra = { tipo: "aparea", lado: 1, hasta: 99 };
  police.fase = "ataque";
  // Uno lento en el carril de la derecha, 45 m adelante.
  const e = [...city.graph.near(0, -45, 5)][0],
    dir = e.uz < 0 ? 1 : -1,
    lento = city.spawn({ e, dir, lane: 0, t0: 0, t1: e.len }, 45, { x: 4.6, z: -45, fx: 0, fz: -1 }, "sedan");
  Object.assign(lento, { v: 12, vz: -12 });
  lento.P.vmax = 12;
  let golpe = 0;
  for (let i = 0; i < 30 * 5; i++) {
    const v = Math.hypot(cop.vx, cop.vz);
    me.z -= 25 / 30;
    police.tick(1 / 30, wd, me, { limit: 40 });
    city.tick(1 / 30, wd, me);
    golpe = Math.max(golpe, v - Math.hypot(cop.vx, cop.vz));
  }
  assert.ok(golpe < 1.5 && lento.state !== "crash", `golpe ${golpe.toFixed(1)}, el otro ${lento.state}`);
});

test("al perderte de vista llega a donde te vio y frena a mirar", () => {
  const { wd, city, police, me, cop } = recta("minor", 9, {}, { atras: 60, v: 14 });
  police.offence("prueba", 1);
  police.engage(cop);
  for (let i = 0; i < 30; i++) (me.z -= 14 / 30), police.tick(1 / 30, wd, me, { limit: 40 }), city.tick(1 / 30, wd, me);
  const hasta = me.z;
  Object.assign(me, { x: 3000, z: 3000, vx: 0, vz: 0 });
  let min = 99;
  for (let i = 0; i < 30 * 8; i++) {
    police.tick(1 / 30, wd, me, { limit: 40 });
    police.drive(cop, 1 / 30, me);
    if (police.level && Math.abs(cop.z - hasta) < 40) min = Math.min(min, cop.v);
  }
  assert.ok(min < 6, "pasó a " + (min * 3.6).toFixed(0) + " km/h");
});

test("en un tramo largo de ruta el corte sale adelante, con tiempo para verlo", () => {
  const s = calle(0, 400, 0, -4000, "primary", 7.3),
    wd = { tiles: new Map([["0,0", { roads: [s], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 }),
    police = new Police(city, { random: () => 0.5 }),
    me = { x: 1.8, z: -900, h: 0, vx: 0, vz: -32, yaw: 0, lift: 0 };
  for (let i = 0; i < 40; i++) city.tick(1 / 30, wd, me, { x: 1.8, z: -894, fx: 0, fz: -1 });
  police.offence("prueba", 2);
  assert.ok(police.block(me));
  const d = me.z - police.corte.z;
  assert.ok(d > 176 && d < 600, "a " + d.toFixed(0) + " m");
});
