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
test("la figura en la bici: los pies llegan a los pedales y las manos a los puños, sin estirarse", async () => {
  const { APOYADO, HUESOS: H, INCLINADO, PISO, PUNO, SENTADO, llegar, tobillo } = await import("./en-bici.js"),
    pierna = H.muslo + H.canilla;
  for (let a = 0; a < 6.3; a += 0.1) {
    const [y, z] = tobillo(a),
      d = [y - SENTADO[0], z - SENTADO[1]],
      [cadera, dobla] = llegar(d, H.muslo, H.canilla);
    assert.ok(Math.hypot(...d) < pierna * 0.99 && dobla > 0.1 && dobla < 2.4, "biela " + a.toFixed(1));
    // Con esos dos ángulos el tobillo cae en el pedal (los mismos signos que el sombreador: la rodilla se dobla para atrás).
    const k = cadera - dobla,
      py = -H.muslo * Math.cos(cadera) - H.canilla * Math.cos(k),
      pz = -H.muslo * Math.sin(cadera) - H.canilla * Math.sin(k);
    assert.ok(Math.hypot(py - d[0], pz - d[1]) < 1e-6);
  }
  assert.ok(Math.hypot(PISO[0] - APOYADO[0], PISO[1] - APOYADO[1]) < pierna, "el pie llega al piso");
  for (const [i, h] of [SENTADO, APOYADO].entries()) {
    const t = INCLINADO[i] + 0.02,
      alto = H.hombro[0] - 0.92,
      hombro = [h[0] - H.cadera + 0.92 + alto * Math.cos(t), h[1] - alto * Math.sin(t)];
    assert.ok(Math.hypot(PUNO[1] - hombro[0], PUNO[2] - hombro[1]) < H.brazo + H.antebrazo, "manos " + i);
  }
});
test("de cerca el que va arriba es una figura de gente-dibujo; de lejos o sin ellas, el muñeco", async () => {
  const { CiclistasDibujo } = await import("./ciclistas-dibujo.js"),
    T = await import("three"),
    D = new CiclistasDibujo(new T.Scene()),
    b = (id, x, o = {}) => ({ id, x, y: 1, z: 0, h: 0.4, fase: 9, giro: 0, pie: 0, dobla: 0.5, mira: 0.3, queja: 0, rolido: 0.1, cabeceo: 0, talla: 1, remera: 0xff0000, cuadro: 0x00ff00, pantalon: 0.2, casco: false, reparto: false, canasto: true, ...o }),
    lista = [b(-1001, 10), b(-1002, 50, { reparto: true, casco: true }), b(-1003, 120)];
  D.update(lista, { x: 0, z: 0 }, { grados: 5, hora: 9 });
  assert.deepEqual(D.gente.map((p) => p.id), [-1001, -1002]);
  const quien = (i) => D.aire.getZ(i) >= 8;
  assert.deepEqual([quien(0), quien(1), quien(2)], [true, true, false]);
  for (const p of D.gente) assert.ok(p.pose === 14 && p.fase < 6.3 && !p.ropa.pollera && !p.ropa.bolsa && p.ropa.arriba === 0xff0000);
  assert.equal(D.gente[0].ropa.mochila && lista[0].reparto, false);
  // El manubrio y la cabeza, para el mismo lado que el ciclista: iban al revés.
  assert.ok(D.anda.getW(0) > 0 && D.aire.getX(0) > 0);
  D.update(lista, { x: 0, z: 0 });
  assert.ok(!D.gente.length && !quien(0));
});
test("el repartidor sigue llevando la caja después de andar", async () => {
  // `caja` en un vehículo de city.js es la cabina del peaje: el tránsito se la borraba en el primer paso y no se vio nunca un repartidor.
  const { CiclistasDibujo } = await import("./ciclistas-dibujo.js"),
    T = await import("three"),
    D = new CiclistasDibujo(new T.Scene());
  let nacen = 0, llevan = 0;
  for (const semilla of [11, 12, 13, 14, 15]) {
    const { B, paso } = armar(world(grid()), 0, semilla), me = { x: 0, z: 40, h: 0, vx: 0, vz: 0 }, nuevo = B.nuevo;
    const son = new Set();
    B.nuevo = (...a) => { const b = nuevo.apply(B, a); if (b.reparto || b.caja) son.add(b.id); return b; };
    for (let i = 0; i < 12 * 30; i++) paso(1 / 30, me);
    D.update(B.lista, { x: 0, z: 40 });
    B.lista.forEach((b, i) => { if (son.has(b.id)) nacen++, (llevan += (D.aire.getZ(i) >> 1) & 1); });
  }
  assert.ok(nacen >= 3, "repartidores: " + nacen);
  assert.equal(llevan, nacen);
});
