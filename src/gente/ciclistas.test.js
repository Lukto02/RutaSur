// Los ciclistas (ciclistas.js): por la derecha, el tránsito los pasa con lugar, y ningún auto los toca nunca.
import test from "node:test";
import assert from "node:assert/strict";
import { City, lanePoint } from "../transito/city.js";
import { contact, pair } from "../fisica/collide.js";
import { BICI, Ciclistas, anda } from "./ciclistas.js";

function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const world = (roads, alto = () => 0) => ({ tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: alto, bump: () => null, clock: 0 });
function grid() {
  const roads = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j < 3; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "minor", 9));
  for (let j = -3; j <= 3; j++) for (let i = -3; i < 3; i++) roads.push(j === 0 ? road(i * 100, 0, (i + 1) * 100, 0, "primary", 14) : road(i * 100, j * 100, (i + 1) * 100, j * 100, "minor", 8, j % 2 ? 1 : -1));
  return roads;
}
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const armar = (w, count, semilla = 11) => {
  const city = new City(null, { count }),
    B = new Ciclistas({ random: azar(semilla) });
  if (city.rnd && semilla) city.rnd = azar(semilla * 7 + 1);
  city.bicis = B;
  const paso = (dt, p, o = {}) => {
    w.clock += dt;
    B.tick(dt, { world: w, city, p, piso: () => 0, lanePoint, ojo: null, lluvia: 0, ...o });
    city.tick(dt, w, p);
  };
  return { city, B, paso };
};
// Metros del eje de la bici al costado del auto, si están a la par.
const aire = (c, b) => {
  const s = Math.sin(c.h), k = -Math.cos(c.h), dx = b.x - c.x, dz = b.z - c.z;
  return Math.abs(dx * s + dz * k) < c.half ? Math.abs(-dx * k + dz * s) - c.wid - b.wid : null;
};

test("en una cuadrícula con tránsito: van por la derecha, pedalean y los pasan con lugar", () => {
  const w = world(grid()), { city, B, paso } = armar(w, 26), me = { x: 0, z: 40, h: 0, vx: 0, vz: 0 };
  let izquierda = 0, n = 0, toca = 0, finos = 0, pares = 0, metros = 0, salto = 0, vueltas = 0;
  const antes = new Map();
  for (let i = 0; i < 150 * 30; i++) {
    paso(1 / 30, me);
    for (const b of B.lista) {
      const a = antes.get(b);
      if (a) {
        const d = Math.hypot(b.x - a[0], b.z - a[1]);
        metros += d;
        salto = Math.max(salto, d);
        vueltas += Math.abs(b.fase - a[2]) > 0.001 ? 1 : 0;
      }
      antes.set(b, [b.x, b.z, b.fase]);
      const r = b.route[0], e = r.e, t = r.dir > 0 ? b.t : e.len - b.t;
      if (t > 15 && t < e.len - 15) {
        n++;
        const der = (-(b.x - e.ax) * e.uz + (b.z - e.az) * e.ux) * r.dir;
        if (der < (e.oneway ? 0.5 : 1.6)) izquierda++;
      }
      for (const c of city.cars) {
        if (pair(c, b, c.shape, b.shape)) toca++;
        const s = c.v > 3 && Math.cos(c.h - b.h) > 0.95 ? aire(c, b) : null;
        if (s !== null) (pares++, s < 0.6 && finos++);
      }
    }
  }
  console.log("ciclistas", { n: B.lista.length, metros: Math.round(metros), izquierda, de: n, toca, finos, pares, ...B.cuenta, salto: +salto.toFixed(3) });
  assert.ok(B.lista.length >= 3 && metros > 600, "andan " + metros);
  assert.ok(izquierda < n * 0.03, "por la derecha " + izquierda + "/" + n);
  assert.equal(toca, 0);
  assert.ok(B.cuenta.pasadas > 3 && finos <= pares * 0.05, "finos " + finos + "/" + pares);
  assert.ok(salto < 0.35, "sin saltos " + salto);
});
test("tu auto, a cualquier velocidad y de cualquier lado, no toca a ninguno y no saltan", () => {
  let corridos = 0, casos = 0;
  for (const kmh of [15, 40, 80, 140, 200])
    for (const rumbo of [0, 0.15, 1.2, Math.PI / 2, Math.PI, 4]) {
      const w = world([road(0, -400, 0, 400, "minor", 9)]), { B, paso } = armar(w, 0, 5 + casos);
      const p = { x: 60, z: 0, h: 0, vx: 0, vz: 0 };
      for (let i = 0; i < 60 && !B.lista.length; i++) paso(0.1, p);
      const b = B.lista[0];
      assert.ok(b, "hay uno");
      for (let i = 0; i < 90; i++) (p.x = b.x + 30), (p.z = b.z), paso(1 / 30, p);
      const h = b.h + rumbo, v = kmh / 3.6, s = Math.sin(h), k = -Math.cos(h), u = Math.max(20, v * 2);
      Object.assign(p, { x: b.x + b.vx * (u / v) - s * u, z: b.z + b.vz * (u / v) - k * u, h, vx: s * v, vz: k * v });
      paso(1 / 60, p);
      casos++;
      let antes = [b.x, b.z], peor = 0;
      for (let i = 0; i < (2.5 * u) / v * 60; i++) {
        p.x += p.vx / 60;
        p.z += p.vz / 60;
        paso(1 / 60, p);
        const S = Math.sin(b.h) * (b.half - 0.2), C = -Math.cos(b.h) * (b.half - 0.2),
          c = contact(p, [b.x - S, b.z - C, b.x + S, b.z + C, 0.26], { A: 2.2, W: 0.9, rr: 0.3 });
        assert.equal(c, null, `lo toca a ${kmh} km/h, rumbo ${rumbo}`);
        peor = Math.max(peor, Math.hypot(b.x - antes[0], b.z - antes[1]));
        antes = [b.x, b.z];
      }
      if (peor > 0.3) corridos++;
    }
  // El último recurso (correrlo de golpe) tiene que ser raro: casi siempre alcanza con que se tire.
  console.log("corridos de golpe", corridos, "de", casos);
  assert.ok(corridos <= casos * 0.25, corridos + "/" + casos);
});
test("después del susto apoya el pie, putea y sigue por la derecha", () => {
  const w = world([road(0, -400, 0, 400, "minor", 9)]), { B, paso } = armar(w, 0, 3), p = { x: 60, z: 0, h: 0, vx: 0, vz: 0 };
  for (let i = 0; i < 60 && !B.lista.length; i++) paso(0.1, p);
  const b = B.lista[0];
  for (let i = 0; i < 90; i++) (p.x = b.x + 30), (p.z = b.z), paso(1 / 30, p);
  const s = Math.sin(b.h), k = -Math.cos(b.h);
  Object.assign(p, { x: b.x - s * 25, z: b.z - k * 25, h: b.h, vx: s * 20, vz: k * 20 });
  let pie = 0, queja = 0;
  for (let i = 0; i < 60 * 12; i++) {
    p.x += p.vx / 60;
    p.z += p.vz / 60;
    paso(1 / 60, p);
    pie = Math.max(pie, b.pie);
    queja = Math.max(queja, b.queja);
  }
  assert.ok(pie === 1 && queja > 1, "pie " + pie + " queja " + queja);
  assert.ok(b.v > 2 && b.pie === 0 && b.susto === 0, "sigue " + b.v);
});
test("ni en la ruta, ni en subida, ni con la calidad en cero", () => {
  assert.ok(!anda({ rural: true, rank: 2, speed: 11 }) && !anda({ rank: 5, speed: 30 }) && anda({ rank: 1, speed: 11 }));
  const p = { x: 40, z: 0, h: 0, vx: 0, vz: 0 };
  for (const [w, max] of [[world([road(0, -300, 0, 300)], (x, z) => z * 0.08), 5], [world(grid()), 0]]) {
    const { B, paso } = armar(w, 0);
    B.max = max;
    for (let i = 0; i < 100; i++) paso(0.1, p);
    assert.equal(B.lista.length, 0);
  }
  assert.ok(BICI.aire >= 1);
});
