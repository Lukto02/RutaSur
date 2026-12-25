// El viaje por satélite (swoop-plan.js) y el camino marcado (gps.js).
import test from "node:test";
import assert from "node:assert/strict";
import { FADE, MELT, RISE, Swoop, Telon, heightAt, landing, landingAt, mascara, merc, metres, plan, rising, timing, when } from "./swoop-plan.js";
import { Gps, follow } from "./gps.js";
import { Graph } from "../transito/city.js";

const ba = { lat: -34.6048, lon: -58.3813 },
  cba = { lat: -31.419, lon: -64.187 },
  near = { lat: -34.61, lon: -58.39 };
// Recorre el viaje entero, llegada incluida, con la carga lista a los `load` segundos.
const fly = (p, load = 0, eta = (t) => Math.max(0, load - t)) => {
  const s = new Swoop(p, p.start === 17 ? 1 : 0),
    out = [];
  let land;
  for (let t = 0; t < 90; t += 1 / 60) {
    if (!land) {
      s.ready = t >= load;
      s.eta = eta(t);
      s.advance(1 / 60);
      out.push({ t, x: s.x, y: s.y, z: s.z });
      if (s.arriving) land = { ...timing(s.arriving), at: t };
    } else {
      out.push({ t, ...landingAt(land, p.b, t - land.at) });
      if (t - land.at > land.out) return Object.assign(out, { land });
    }
  }
  throw new Error("no llegó");
};
test("sin la foto de cerca se espera más arriba, y al llegar la foto sigue bajando", () => {
  const espera = (sharp) => {
    const s = new Swoop(plan(ba, cba), 1);
    s.sharp = sharp;
    for (let t = 0; t < 25; t += 1 / 60) (s.eta = Math.max(0, 12 - t)), s.advance(1 / 60);
    return s;
  };
  const lejos = espera(false),
    cerca = espera(true);
  assert.ok(lejos.z < 14.9 && lejos.z > 13, "z " + lejos.z);
  assert.ok(cerca.z > lejos.z + 0.4, cerca.z + " y " + lejos.z);
  lejos.sharp = true;
  const antes = lejos.z;
  for (let t = 0; t < 6; t += 1 / 60) (lejos.eta = 2), lejos.advance(1 / 60);
  assert.ok(lejos.z > antes + 0.3);
});
const trips = [[ba, cba], [ba, near], [ba, ba], [{ lat: -39, lon: -64, zoom: 4.6 }, cba], [{ ...cba, zoom: 15 }, cba]];

test("viaje: un solo movimiento, sin saltos ni pausas, que termina en el destino", () => {
  for (const [a, b] of trips)
    for (const load of [0, 6, 25]) {
      const v = fly(plan(a, b), load),
        e = v.at(-1),
        [x, y] = merc(b.lat, b.lon);
      assert.ok(Math.hypot(e.x - x, e.y - y) < 1e-9);
      assert.ok(e.z >= FADE[1] - 0.05, "zoom " + e.z);
      assert.ok(e.t < load + 9.5, `con ${load} s de carga dura ${e.t}`);
      const speed = v.slice(1).map((q, i) => (q.z - v[i].z) * 60);
      for (let i = 1; i < speed.length; i++) assert.ok(Number.isFinite(speed[i]) && Math.abs(speed[i] - speed[i - 1]) < 1.2, `tirón a los ${v[i].t.toFixed(2)} s: ${speed[i - 1]} → ${speed[i]}`);
      // Una vez arriba, sólo baja, y nunca del todo quieto.
      const top = v.reduce((m, q, i) => (q.z < v[m].z ? i : m), 0);
      for (let i = top + 30; i < v.length; i++) assert.ok(v[i].z > v[i - 1].z, `se paró a los ${v[i].t.toFixed(2)} s en ${v[i].z}`);
    }
});
test("viaje: lejos sube más que cerca, y si hay que cargar sube aunque sea cerca", () => {
  const top = (p) => Math.min(...fly(p).map((q) => q.z));
  const z = [plan(ba, cba), plan(ba, near), plan(ba, ba), plan(ba, near, 1400, false)].map(top);
  assert.ok(z[0] < 9 && z[1] < 14.3 && z[2] < 14.3 && z[3] > 14.3, z.join());
});
test("viaje: no llega hasta que terminó la carga, aunque tarde más de lo calculado", () => {
  const v = fly(plan(ba, cba), 25, () => 1.2);
  assert.ok(v.land.at >= 25 && v.at(-1).t < 30, "dura " + v.at(-1).t);
  const z = Math.max(...v.filter((q) => q.t > 3 && q.t < 25).map((q) => q.z));
  assert.ok(z < FADE[0] - 0.4, "zoom " + z);
});
test("viaje: el juego y el satélite muestran lo mismo a la misma altura", () => {
  const y = merc(ba.lat, ba.lon)[1],
    h = heightAt(17.5, y, 720);
  // Metros que entran en el alto de la pantalla, por la cámara y por el mapa.
  assert.ok(Math.abs(2 * h * Math.tan(Math.PI / 6) - (720 * metres(y)) / (256 * 2 ** 17.5)) < 1e-6);
  assert.ok(Math.abs(metres(y) - 40075016 * Math.cos((ba.lat * Math.PI) / 180)) < 5);
});
test("viaje: el satélite se va de a poco: al menos dos segundos, venga a la velocidad que venga", () => {
  for (const z of [14.8, 15.4, 16.2])
    for (const v of [0, 1.2, 4.5]) {
      const l = timing({ z, v, px: 100 });
      assert.ok(l.out - l.in >= 2 && l.out - l.in < 3, `desde ${z} a ${v}: ${l.out - l.in} s`);
      assert.ok(landing(l, l.in) >= MELT[0] - 0.01, "empieza en " + landing(l, l.in));
    }
});
test("viaje: la subida arranca quieta y la llegada sigue con la velocidad que traía", () => {
  assert.ok(Math.abs(rising(0.01) - rising(0)) < 0.001 && Math.abs((rising(2) - rising(1.9)) * 10 + RISE) < 0.05);
  const l = { z: 15, v: 3 };
  assert.ok(Math.abs((landing(l, 0.001) - 15) * 1000 - 3) < 0.02);
  assert.ok(Math.abs(landing(l, when((t) => landing(l, t), 17)) - 17) < 1e-3 && Math.abs(rising(when(rising, 18)) - 18) < 1e-3);
});

function grid() {
  const road = (x, z, u, v, name) => Object.assign([x, z, u, v, 9, "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, name });
  const roads = [];
  for (let i = 0; i <= 4; i++) for (let j = 0; j < 4; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "Norte " + i), road(j * 100, i * 100, (j + 1) * 100, i * 100, "Este " + i));
  const g = new Graph();
  g.build([{ roads, mx: 0, mz: 0 }]);
  return g;
}
test("camino: dice cuánto falta y para qué lado se dobla", () => {
  // Al este por z = 0 y después al sur (z crece): a la derecha.
  const f = follow([[0, 0], [100, 0], [200, 0], [200, 100], [200, 200]], 50, 2);
  assert.ok(Math.abs(f.left - 350) < 1 && Math.abs(f.turn.d - 150) < 1);
  assert.equal(f.turn.side, "derecha");
  assert.equal(follow([[0, 0], [100, 0], [100, -100]], 50, 0).turn.side, "izquierda");
  assert.equal(follow([[0, 0], [100, 0], [200, 3]], 50, 0).turn, null);
});
test("camino: con el destino fuera de lo cargado lleva hacia allá; al llegar avisa y se borra", () => {
  const g = grid(),
    gps = new Gps();
  gps.set(0, 0, "x");
  gps.tick(0, g, 10, 0, 2000, 380);
  assert.ok(gps.path && gps.path.at(-1)[0] > 390, JSON.stringify(gps.path?.at(-1)));
  assert.ok(gps.info.straight, "directo");
  gps.set(0, 0, "y");
  gps.tick(0, g, 10, 0, 300, 250);
  assert.ok(!gps.info.straight && gps.info.left > 500 && gps.info.left < 560, "falta " + gps.info.left);
  assert.ok(gps.info.turn?.name, JSON.stringify([gps.info, gps.path]));
  assert.equal(gps.tick(1, g, 300, 240, 300, 250), "llegaste");
  assert.equal(gps.goal, null);
});

// Los cuadros de 0 a nx y de 0 a ny; `falta` dice cuáles no están.
const grilla = (nx, ny, falta = () => 1) => Array.from({ length: nx * ny }, (_, i) => [i % nx, Math.floor(i / nx), falta(i % nx, Math.floor(i / nx))]);
test("viaje: un nivel entra entero, no cuadro por cuadro", () => {
  const t = new Telon();
  let e;
  // Llegan de a uno, cada 0,3 s: mientras falte alguno no se ve nada.
  for (let n = 1; n <= 11; n++) for (let k = 0; k < 18; k++) e = t.paso("12", grilla(4, 3, (x, y) => +(y * 4 + x < n)), 1 / 60);
  assert.equal(e.abre, 0);
  let antes = 0;
  for (let k = 0; k < 60; k++) {
    e = t.paso("12", grilla(4, 3), 1 / 60);
    assert.ok(e.abre - antes < 0.06, "salto de " + (e.abre - antes));
    antes = e.abre;
  }
  assert.ok(e.todo && t.abierto("12"));
});
test("viaje: si un cuadro no llega más, los otros no esperan para siempre", () => {
  const t = new Telon(),
    corre = (id, estado, s) => {
      let e;
      for (let k = 0; k < s * 60; k++) e = t.paso(id, grilla(4, 3, (x, y) => (x === 3 && y === 0 ? estado : 1)), 1 / 60);
      return e;
    };
  assert.ok(corre("a", -1, 1).abre === 1);
  assert.ok(corre("b", 0, 3).abre === 0 && corre("b", 0, 2).abre === 1);
  assert.ok(!t.abierto("c") && !corre("a", -1, 1).todo);
  // Y si lo que hay deja de tapar la pantalla, se va: no queda un rectángulo suelto.
  for (let k = 0; k < 30; k++) t.paso("a", grilla(9, 7, (x, y) => +(x < 4 && y < 3)), 1 / 60);
  assert.ok(!t.abierto("a") && t.paso("a", grilla(9, 7, (x, y) => +(x < 4 && y < 3)), 1 / 60).abre === 0);
});
test("viaje: alrededor de un hueco lo nítido se va de a poco, y vale lo mismo de los dos lados", () => {
  const t = new Telon(),
    falta = (x, y) => (x === 2 && y === 1 ? -1 : 1);
  let e;
  for (let k = 0; k < 90; k++) e = t.paso("12", grilla(5, 3, falta), 1 / 60);
  const n = 8,
    w = 5 * n,
    m = mascara(e.esquinas, 0, 0, 5, 3, n);
  let max = 0;
  for (let y = 0; y < 3 * n; y++) for (let x = 1; x < w; x++) max = Math.max(max, Math.abs(m[y * w + x] - m[y * w + x - 1]));
  // Con los bordes a pico era 255.
  assert.ok(max < 60, "salto de " + max);
  for (let y = n; y < 2 * n; y++) for (let x = 2 * n; x < 3 * n; x++) assert.ok(m[y * w + x] < 3);
  assert.equal(m[0], 255);
});
