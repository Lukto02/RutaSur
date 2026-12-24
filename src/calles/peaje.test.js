// Playas de peaje (peaje.js, peaje-dibujo.js, peaje-transito.js): que entren los autos, que no haya nada en el camino y que
// el tránsito pase sin tocarse.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { placeTolls, emparejar, juntar, tapado, aplanar, reparto, VIA, ANCHA, MESA, SABIDO } from "./peaje.js";
import { buildToll, pintarPlaya } from "./peaje-dibujo.js";
import { City } from "../transito/city.js";
import { Vida } from "../rutas/vida.js";
import { pair, contact } from "../fisica/collide.js";

const calle = (x, z, u, v, w = 9.6, kind = "motorway", props = {}) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...props });
// Una calle recta hacia el norte (z negativo) en tramos de 100 m, de z = 1500 a -1500.
const recta = (x, w, kind, props, dir = 1) => {
  const out = [];
  for (let k = 0; k < 30; k++) {
    const a = 1500 - k * 100,
      b = a - 100;
    out.push(dir > 0 ? calle(x, a, x, b, w, kind, props) : calle(x, -a, x, -b, w, kind, props));
  }
  return out;
};
const AUTOPISTA = { oneway: 1, laneCount: 2 },
  poner = (roads, en = [[0.4, 0, 0, 1]]) => placeTolls(en.map((q, i) => [0, i, q[2], q[3], "Prueba"]), roads, { at: (_, i) => en[i] });

const CASOS = {
  "autopista de 2 carriles": [() => recta(0, 9.6, "motorway", AUTOPISTA), [[0.4, 0, 0, 1]], 5],
  "autopista de 3 carriles": [() => recta(0, 13.2, "motorway", { oneway: 1, laneCount: 3 }), [[0.4, 0, 0, 1]], 8],
  "autopista de 4 carriles": [() => recta(0, 16.8, "motorway", { oneway: 1, laneCount: 4 }), [[0.4, 0, 0, 1]], 12],
  "ruta de dos manos": [() => recta(0, 7.3, "trunk", {}), [[0.4, 0, 0, 0]], 2],
  "ramal de un carril": [() => recta(0, 5.2, "motorway", { oneway: 1, laneCount: 1, ramp: true }), [[0.4, 0, 0, 1]], 3],
};
for (const [name, [calles, en, vias]] of Object.entries(CASOS))
  test(`${name}: ${vias} vías por mano, anchas, con embudo y sin nada en el camino`, () => {
    const [t] = poner(calles(), en);
    assert.ok(t && !t.libre);
    for (const back of t.mano ? [1] : [1, -1]) {
      const v = t.vias(back);
      assert.equal(v.length, vias);
      // La de más a la derecha es la ancha; el TelePASE, a la izquierda.
      assert.ok(v[0].ancha && v[0].ancho >= 4.5 && !v[0].telepase);
      if (vias >= 4) assert.ok(v.at(-1).telepase);
      // Lo libre de verdad: entre las islas tal como chocan.
      const solidos = [];
      t.obstacles(t.x, t.z, 200, solidos);
      for (const l of v)
        for (let f = -14; f <= 14; f += 1) {
          const [x, z] = t.point(f, l.off);
          let libre = Infinity;
          for (const o of solidos) {
            const L2 = (o[2] - o[0]) ** 2 + (o[3] - o[1]) ** 2 || 1,
              k = Math.max(0, Math.min(1, ((x - o[0]) * (o[2] - o[0]) + (z - o[1]) * (o[3] - o[1])) / L2));
            libre = Math.min(libre, Math.hypot(x - o[0] - k * (o[2] - o[0]), z - o[1] - k * (o[3] - o[1])) - o[4]);
          }
          assert.ok(2 * libre >= (l.ancha ? 4.5 : 3.2), `${name}, vía ${l.off.toFixed(1)}: ${(2 * libre).toFixed(2)} m`);
        }
      // Todos los caminos, entrando y saliendo por el carril que toca, con un camión: ni contra islas ni bordes.
      for (let g = 0; g < t.carriles; g++)
        for (const l of t.grupo(back, g)) {
          const e = t.carril(g),
            p = (a) => t.punto(a * back, t.camino(l, a, e) * back);
          for (let a = -t.A; a <= t.A; a += 1.5) {
            const [x, z] = p(a),
              [u, v] = p(a + 0.5),
              W = l.ancha ? 1.28 : 0.95,
              q = { x, z, h: Math.atan2(u - x, -(v - z)) };
            for (const o of solidos) assert.ok(!contact(q, o, { A: 2.6, W, rr: 0.3 }), `${name}: choca a ${a} m`);
            const s = t.camino(l, a, e) * back,
              [iz, de] = t.borde(a * back);
            assert.ok(s - W > iz && s + W < de, `${name}: afuera a ${a} m`);
          }
        }
    }
    // Las manos no se cruzan y los carriles tampoco: de derecha a izquierda.
    const orden = t.vias(1).map((l) => l.off);
    for (let i = 1; i < orden.length; i++) assert.ok(orden[i] < orden[i - 1] - 5);
    // El embudo se abre de a poco: de punta a punta, y nunca más de 45 cm por metro.
    assert.ok(t.A - MESA >= 65 && t.A <= 205, "embudo " + (t.A - MESA));
    assert.ok(Math.abs(t.borde(t.A)[1] - t.w0 / 2) < 1e-6 && Math.abs(t.borde(-t.A)[0] + t.w0 / 2) < 1e-6);
    for (let f = -t.A; f < t.A; f++) assert.ok(Math.abs(t.borde(f + 1)[1] - t.borde(f)[1]) < 0.45);
  });

test("si no entra se achica, y sin lugar queda un pórtico sin nada en la calzada", () => {
  const norte = recta(0, 9.6, "motorway", AUTOPISTA),
    sur = recta(-24, 9.6, "motorway", AUTOPISTA, -1),
    [a, b] = poner([...norte, ...sur], [[0.4, 0, 0, 1], [-24, 0, 180, 1]]);
  // Cada mano hasta la mitad del cantero.
  assert.ok(a.vias(1).length === 5 && b.vias(1).length === 5 && a.izq >= -12.01 && b.izq >= -12.01);
  // Con una colectora pegada, menos vías y lejos de ella.
  const [c] = poner([...norte, ...recta(18, 7, "tertiary", { oneway: 1 }), ...recta(-15, 7, "tertiary", { oneway: 1 })]);
  assert.ok(!c.libre && c.vias(1).length >= 2 && c.vias(1).length < 5 && c.der < 13.4 && c.izq > -10.4, c.vias(1).length + "");
  const [d] = poner([...norte, ...recta(9.5, 7, "tertiary", { oneway: 1 }), ...recta(-9.5, 7, "tertiary", { oneway: 1 })]);
  const o = [];
  d.obstacles(d.x, d.z, 50, o);
  assert.ok(d.libre && !d.lanes.length && o.every((q) => Math.abs(q[0]) > d.w0 / 2 + 0.9));
});
test("en la curva se corre a la recta, y el camino la sigue", () => {
  const roads = [];
  let [x, z, h] = [0, 300, 0];
  // Recta, una curva de 20° y otra recta: el punto de OSM está en la curva.
  for (let k = 0; k < 90; k++) {
    if (k >= 38 && k < 48) h += (2 * Math.PI) / 180;
    const u = x + Math.sin(h) * 10,
      v = z - Math.cos(h) * 10;
    roads.push(calle(x, z, u, v, 9.6, "motorway", AUTOPISTA));
    [x, z] = [u, v];
  }
  const r = roads[43],
    [t] = placeTolls([[0, 0, 10, 1, "Curva"]], roads, { at: () => [r[0], r[1]] });
  assert.ok(!t.libre && Math.abs(t.corrida) > 20 && Math.abs(t.corrida) <= 176);
  for (let f = -14; f <= 14; f += 2) {
    const a = t.point(f, 9),
      b = t.punto(f, 9);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.35);
  }
  for (let f = -t.A; f <= t.A; f += 7)
    for (const s of [-10, 0, 10]) {
      const q = t.locate(...t.punto(f, s));
      assert.ok(Math.abs(q[0] - f) < 0.6 && Math.abs(q[1] - s) < 0.3, `${f},${s} → ${q}`);
    }
});
test("la calle de cada cabina de OSM (General Lagos) pasa a ser una sola", () => {
  const roads = [calle(0, 600, 0, 60, 9.6, "motorway", AUTOPISTA)];
  for (const s of [-8, -4, 0, 4, 8]) roads.push(calle(0, 60, s, 20, 5, "motorway", { oneway: 1, laneCount: 1 }), calle(s, 20, s, -20, 5, "motorway", { oneway: 1, laneCount: 1 }), calle(s, -20, 0, -60, 5, "motorway", { oneway: 1, laneCount: 1 }));
  roads.push(calle(0, -60, 0, -600, 9.6, "motorway", AUTOPISTA));
  const at = () => [4, 0],
    m = juntar([[0, 0, 0, 1, "Lagos"]], roads, { at });
  assert.equal(m.size, 15);
  const quedan = roads.filter((r) => !m.has(r));
  assert.equal(quedan.length, 3);
  assert.deepEqual([...quedan[2].slice(0, 4)], [0, 60, 0, -60]);
  const [t] = placeTolls([[0, 0, 0, 1, "Lagos"]], quedan, { at });
  assert.ok(t.vias(1).length >= 5 && t.carriles === 2);
});
test("el suelo queda a nivel de costado y vuelve al terreno", () => {
  const roads = recta(0, 9.6, "motorway", AUTOPISTA),
    [t] = poner(roads),
    // Una ladera de 10 % de costado y 3 % a lo largo.
    relief = { candidates: () => [], eval: (x, z) => x * 0.1 - z * 0.03 },
    f = aplanar(relief, [t]);
  for (const z of [0, 60, -90]) for (const s of [-1, 0, 1]) {
    const [l, r] = t.borde(-z);
    assert.ok(Math.abs(f(s < 0 ? l + 0.1 : s ? r - 0.1 : 0, z, []) + z * 0.03) < 0.02);
  }
  assert.equal(f(t.der + 14, 0, []), null);
  assert.ok(Math.abs(f(t.der + 6, 0, [])) > 0.1);
  assert.equal(aplanar(relief, []), null);
});
test("los tramos de adentro toman los carriles de la calle, y world.js no los pinta", () => {
  const roads = recta(0, 9.6, "motorway", AUTOPISTA);
  Object.assign(roads[14], { 4: 20.4, laneCount: 5, lanes: 5 });
  const [t] = poner(roads);
  assert.equal(t.vias(1).length, 5);
  emparejar([t]);
  assert.ok(roads[14].laneCount === 2 && roads[14][4] === 9.6 && roads[14].playa === t && !roads[2].playa);
  assert.ok(tapado(roads[14], 0, 40, 0, 34) && !tapado(roads[12], 0, 300, 0, 294));
});
test("sin barrera donde ya es así, y los datos sabidos", () => {
  for (const [lat, lon, q] of SABIDO) assert.ok(lat < -21 && lon < -53 && (q.libre || (q.vias >= 2 && q.vias <= 14)));
  const [t] = placeTolls([[-36.8617, -60.1227, 0, 1, "Hinojo"]], recta(0, 9.6, "trunk", AUTOPISTA), { at: () => [0, 0] });
  assert.ok(t.libre && t.lanes.length === 0 && t.edge(0, 0) > 100);
  for (const n of [1, 2, 3, 5, 12]) assert.ok(reparto(n)[0].ancho === ANCHA && reparto(n).slice(2).every((v) => v.ancho === VIA));
});

// ---------- El dibujo ----------
test("se dibuja junto, el techo a 5,7 m y el piso sin huecos", () => {
  for (const [name, [calles, en]] of Object.entries(CASOS)) {
    const [t] = poner(calles(), en),
      g = new T.Group(),
      m = buildToll(t, g, 3, () => 3);
    let tri = 0;
    m.root.traverse((o) => o.isMesh && (tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.count || 1)));
    assert.ok(m.root.children.length <= 6 && tri < 14000, `${name}: ${m.root.children.length} mallas, ${tri} triángulos`);
    m.root.traverse((o) => o.isMesh && assert.ok(o.geometry.attributes.position.array.every(Number.isFinite)));
    // Nada por debajo de 4,3 m sobre las vías (los semis miden 4,1).
    const pos = m.root.children[0].geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i),
        y = pos.getY(i);
      if (Math.abs(z) < 18 && y > 0.05 && y < 4.3) for (const l of t.lanes) assert.ok(Math.abs(x - l.off) > l.ancho / 2 - 0.12, `${name}: algo a ${y.toFixed(1)} m en la vía`);
    }
    // El área del piso: la de la playa.
    let area = 0,
      esperada = 0;
    const suma = (a, b, c) => (area += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2),
      piso = { tri: suma, quad: (a, b, c, d) => (suma(a, b, c), suma(a, c, d)) },
      nada = { tri() {}, quad: (...q) => q.slice(0, 4).forEach((p) => assert.ok(p.every(Number.isFinite))) };
    pintarPlaya(t, { asphalt: piso, concrete: piso, lines: nada, verges: nada }, () => 3);
    for (let f = -t.A; f < t.A; f += 0.5) esperada += (t.borde(f + 0.25)[1] - t.borde(f + 0.25)[0]) * 0.5;
    assert.ok(Math.abs(area / esperada - 1) < 0.01, `${name}: ${area} contra ${esperada}`);
    m.show(10);
    assert.ok(m.root.visible);
    m.show(Infinity);
    assert.equal(m.root.visible, false);
  }
});

// ---------- El tránsito ----------
/** Tres minutos de tránsito por un peaje; devuelve lo que pasó. */
function simular(roads, en, { minutos = 3, count = 34, sinPeajes = false, yo = null, semilla = 7 } = {}) {
  const tolls = poner(roads, en);
  emparejar(tolls);
  const world = {
      size: 4000,
      sinPeajes,
      tiles: new Map([["0,0", { roads, signals: [], stations: [], mx: 9e3, mz: 9e3, tolls }]]),
      obstacles: (x, z, R = 4) => {
        const o = [];
        for (const t of tolls) t.obstacles(x, z, R, o, sinPeajes);
        return o;
      },
      height: () => 0,
      bump: () => null,
      nearest: () => ({ d: 0, w: 9.6, kind: "motorway" }),
      station: () => null,
      clock: 0,
    },
    city = new City(null, { count, seed: semilla }),
    vida = new Vida({ random: () => 0.5, options: { nafta: "no", peajes: !sinPeajes, telepase: true, controles: false, gomas: "no" } }),
    // El auto propio, parado al costado de la playa: el tránsito aparece alrededor de él.
    p = Object.assign({ x: 60, z: 30, h: 0, vx: 0, vz: 0, spec: { len: 4.4 } }, yo),
    R = { toques: 0, islas: 0, pasaron: new Map(), frenazos: 0, vias: new Map(), sobre: 0, dt: 0, quietos: 0, anchos: [0, 0], pagaron: 0 },
    juntos = new Set();
  city.hour = 14;
  const dt = 1 / 30;
  for (let i = 0; i < minutos * 60 * 30; i++) {
    city.tick(dt, world, p);
    vida.tick(dt, { p, keys: {}, world, police: null, hour: 14, tolls: sinPeajes ? [] : tolls, cars: city.cars, say: () => {} });
    for (const c of city.cars) {
      if (!tolls.some((t) => t.edge(c.x, c.z) < 0)) continue;
      R.dt += dt;
      if (c.acc < -5) R.frenazos += dt;
      const o = world.obstacles(c.x, c.z, 14).filter((q) => contact(c, q, c.shape));
      if (o.length) R.islas++;
      const K = c.caja;
      if (K) {
        // Pasa la barrera: abierta.
        if (K.a > 2 - c.half + 0.3 && K.a < 2 + c.half - 0.3 && !(K.via.open > 0.6)) R.sobre++;
        if (K.a > 0 && !R.pasaron.has(c.id)) {
          R.pasaron.set(c.id, K);
          R.vias.set(K.via, (R.vias.get(K.via) || 0) + 1);
          if (c.wid > 1.2) R.anchos[K.via.ancha ? 0 : 1]++;
          if (K.pago) R.pagaron++;
        }
        if (c.stuck > 20) R.quietos++;
      }
    }
    if (i % 3 === 0)
      for (let a = 0; a < city.cars.length; a++)
        for (let b = a + 1; b < city.cars.length; b++) {
          const c = city.cars[a],
            o = city.cars[b];
          if ((c.x - o.x) ** 2 + (c.z - o.z) ** 2 > 400 || !tolls.some((t) => t.edge(c.x, c.z) < 5)) continue;
          const toca = pair(c, o, c.shape, o.shape),
            k = Math.min(c.id, o.id) + "-" + Math.max(c.id, o.id);
          if (toca && !juntos.has(k)) R.toques++, juntos.add(k), (R.ultimo = [c, o].map((q) => [q.kind, q.caja?.a?.toFixed(1), q.caja?.via.off.toFixed(1), q.v.toFixed(1), q.why, q.state].join("/")).join("  "));
        }
  }
  return { ...R, tolls, city };
}
const resumen = (R) => `pasaron ${R.pasaron.size}, vías ${R.vias.size}, toques ${R.toques} (${R.ultimo || ""}), islas ${R.islas}, sobre barrera ${R.sobre}, frenazos ${R.frenazos.toFixed(1)} s de ${R.dt.toFixed(0)}, trabados ${R.quietos}, camiones ${R.anchos}, pagaron ${R.pagaron}`;
for (const [name, calles, en, minimo] of [
  ["dos manos de autopista de 2 carriles", () => [...recta(0, 9.6, "motorway", AUTOPISTA), ...recta(-40, 9.6, "motorway", AUTOPISTA, -1)], [[0.4, 0, 0, 1], [-40, 0, 180, 1]], 25],
  ["autopista de 3 carriles", () => recta(0, 13.2, "motorway", { oneway: 1, laneCount: 3 }), [[0.4, 0, 0, 1]], 25],
  ["ruta de dos manos", () => recta(0, 7.3, "trunk", {}), [[0.4, 0, 0, 0]], 8],
])
  test(`tránsito, 3 minutos por ${name}: nadie se toca`, () => {
    const R = simular(calles(), en);
    console.log(name + ": " + resumen(R));
    assert.ok(R.pasaron.size >= minimo, resumen(R));
    assert.ok(R.toques === 0 && R.islas === 0 && R.sobre === 0 && R.quietos === 0, resumen(R));
    assert.ok(R.vias.size >= 2 && R.frenazos < 0.01 * R.dt, resumen(R));
  });
test("con los peajes apagados el tránsito sigue derecho y no hay islas", () => {
  const R = simular(recta(0, 9.6, "motorway", AUTOPISTA), [[0.4, 0, 0, 1]], { minutos: 1, sinPeajes: true }),
    o = [];
  R.tolls[0].obstacles(0, 0, 100, o, true);
  assert.ok(R.city.cars.every((c) => !c.caja) && R.toques === 0);
  assert.ok(o.every((q) => Math.min(Math.abs(q[0]), Math.abs(q[2])) > R.tolls[0].w0 / 2));
});
