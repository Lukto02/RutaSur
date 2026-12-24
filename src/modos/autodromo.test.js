// Autódromos: los datos de cada pista, el cronómetro con su fantasma (autodromo.js) y el armado (autodromo-pista.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Autodromo, enTrazo, guardarTrazo, leerTrazo, tiempo, diferencia } from "./autodromo.js";
import { AUTODROMOS, Pista, PISOS, armarPista, cortes, pistaCerca, pistaEn } from "./autodromo-pista.js";
import { SURFACES } from "../fisica/surface.js";
import { closest, vehicle, specFor } from "../fisica/physics.js";
import { drive } from "../fisica/rigid.js";
import { tuned, PRESETS } from "../taller/tune.js";

const leer = (id) => JSON.parse(readFileSync(new URL("../../public/autodromos/" + id + ".json", import.meta.url)));
const DATOS = Object.fromEntries(AUTODROMOS.map((a) => [a.id, leer(a.id)]));
const N = 2 ** 14,
  TIERRA = 40075017;
const project = (lat, lon) => [((lon + 180) / 360) * N, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N];
// Lo que usa el juego de World, con el origen donde se quiera (world.js).
function mundo(lat, lon) {
  const [X, Z] = project(lat, lon),
    size = (TIERRA * Math.cos((lat * Math.PI) / 180)) / N;
  return { x: X, z: Z, size, ll: (x, z) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (Z + z / size)) / N))) * 180) / Math.PI, ((X + x / size) * 360) / N - 180] };
}
function guarda() {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
}
const largo = (l) => l.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - l[k][0], p[1] - l[k][1]), 0);
const SPEC = specFor("gol");
/** Un auto de juguete que sigue el eje (más un corrimiento) a la velocidad pedida. */
function piloto(id, circuito = 0, { storage = guarda(), lejos = 0 } = {}) {
  const d = DATOS[id],
    w = mundo(d.origen[0] + lejos, d.origen[1] + lejos),
    [u, v] = project(...d.origen),
    ox = (u - w.x) * w.size,
    oz = (v - w.z) * w.size,
    k = (w.size * N) / (TIERRA * Math.cos((d.origen[0] * Math.PI) / 180)),
    C = cortes(d.circuitos[circuito].eje, true, 1),
    L = C.at(-1).s,
    a = new Autodromo({ tracks: Object.values(DATOS), storage }),
    dichos = [],
    p = { x: 0, z: 0, h: 0, vx: 0, vz: 0, spec: SPEC };
  const en = (s) => {
    const i = ((s % L) + L) % L / (L / (C.length - 1)),
      n = Math.floor(i),
      f = i - n,
      q = C[n],
      r = C[Math.min(n + 1, C.length - 1)];
    return { x: q.x + (r.x - q.x) * f, z: q.z + (r.z - q.z) * f, tx: q.tx, tz: q.tz };
  };
  const o = { a, p, w, k, ox, oz, L, en, dichos, storage, s: -30, dt: 1 / 60, ctx: { p, world: w, say: (t) => dichos.push(t) } };
  o.poner = (x, z, h) => {
    const X = ox + x * k,
      Z = oz + z * k;
    (p.vx = (X - p.x) / o.dt), (p.vz = (Z - p.z) / o.dt);
    Object.assign(p, { x: X, z: Z, h });
    a.tick(o.dt, o.ctx);
  };
  /** Hasta el metro s de la vuelta. corr(s): metros a la derecha del eje. */
  o.hasta = (s, v = 40, corr = () => 0, cada) => {
    const dir = Math.sign(s - o.s);
    while ((s - o.s) * dir > 1e-6) {
      o.s += dir * Math.min(v * o.dt, Math.abs(s - o.s));
      const q = en(o.s),
        c = corr(o.s);
      o.poner(q.x - q.tz * c, q.z + q.tx * c, Math.atan2(q.tx * dir, -q.tz * dir));
      cada?.();
    }
    return o;
  };
  return o;
}

test("los datos: vueltas cerradas, del largo oficial y para el lado que corresponde", () => {
  for (const a of AUTODROMOS) {
    const d = DATOS[a.id];
    assert.deepEqual([a.lat, a.lon, a.nombre, a.provincia], [...d.origen, d.nombre, d.provincia]);
    assert.match(d.fuente, /OpenStreetMap/);
    assert.match(d.fecha, /^\d{4}-\d\d-\d\d$/);
    for (const c of d.circuitos) {
      assert.deepEqual(c.eje[0], c.eje.at(-1), c.nombre);
      const L = largo(c.eje),
        oficial = c.otroLargo ?? c.largoOficial; // el N.º 12 del Gálvez tiene dos medidas publicadas
      assert.ok(Math.abs(L / oficial - 1) < 0.01, `${d.id} ${c.nombre}: ${L.toFixed(0)} m contra ${oficial}`);
      assert.ok(Math.max(...c.eje.slice(1).map((p, k) => Math.hypot(p[0] - c.eje[k][0], p[1] - c.eje[k][1]))) < 130);
      let area = 0;
      for (let k = 1; k < c.eje.length; k++) area += c.eje[k - 1][0] * c.eje[k][1] - c.eje[k][0] * c.eje[k - 1][1];
      assert.equal(area > 0 ? "horario" : "antihorario", c.sentido);
      assert.ok(0 < c.parciales[0] && c.parciales[0] < c.parciales[1] && c.parciales[1] < L);
    }
    const R = Math.max(...d.pistas.flatMap((q) => q.eje.map((p) => Math.hypot(p[0], p[1]))));
    assert.ok(R < 1700, "pistaCerca busca hasta 1700 m: " + R);
  }
});

test("una vuelta limpia: tiempo exacto, parciales y marca guardada por auto y circuito", () => {
  for (const [id, c] of [["galvez", 0], ["galvez", 1], ["termas", 0], ["villicum", 0], ["villicum", 1]]) {
    const o = piloto(id, c).hasta(-1);
    assert.equal(o.a.hud.estado, "salida");
    o.hasta(100);
    assert.equal(o.a.hud.estado, "vuelta");
    o.hasta(o.L + 100);
    const clave = `vuelta:${id}-${DATOS[id].circuitos[c].id}:gol`,
      m = JSON.parse(o.storage.getItem(clave));
    assert.ok(m, clave);
    assert.ok(Math.abs(m.t - o.L / 40) < 0.05, `${clave}: ${m.t} contra ${o.L / 40}`);
    m.parciales.forEach((t, n) => assert.ok(Math.abs(t - DATOS[id].circuitos[c].parciales[n] / 40) < 0.05));
    assert.equal(o.a.hud.circuito, DATOS[id].circuitos[c].nombre);
    assert.equal(o.dichos.filter((t) => /^Parcial/.test(t)).length, 2);
    assert.ok(!o.dichos.some((t) => /anulada/.test(t)), o.dichos.join(" / "));
    // El otro circuito del mismo autódromo no se lleva la marca.
    assert.equal(o.storage.m.size, 1, [...o.storage.m.keys()].join());
    assert.ok(m.trazo.length < 6000, "fantasma de " + m.trazo.length + " bytes");
  }
});

test("la mejor vuelta queda y la peor no la pisa; el tiempo no depende de los cuadros por segundo", () => {
  const o = piloto("termas").hasta(20, 40);
  o.hasta(o.L + 20, 40).hasta(2 * o.L + 20, 30);
  const m = () => JSON.parse(o.storage.getItem("vuelta:termas-gp:gol")).t;
  const uno = m();
  assert.ok(Math.abs(uno - o.L / 40) < 0.3);
  assert.match(o.dichos.at(-1), /^Vuelta · .* · \+/);
  o.hasta(3 * o.L + 20, 50);
  assert.ok(m() < uno - 15);
  assert.match(o.dichos.findLast((t) => /vuelta ·/.test(t)), /^Mejor vuelta · .* · −/);
  const lento = piloto("termas");
  lento.dt = 1 / 21;
  lento.hasta(-5, 40).hasta(lento.L + 5, 40);
  assert.ok(Math.abs(JSON.parse(lento.storage.getItem("vuelta:termas-gp:gol")).t - lento.L / 40) < 0.05);
});

test("al revés no cuenta, y dar la vuelta en el medio la anula", () => {
  const o = piloto("villicum");
  o.s = 200;
  o.hasta(-o.L - 200);
  assert.equal(o.storage.m.size, 0);
  assert.notEqual(o.a.hud.estado, "vuelta");
  const q = piloto("villicum").hasta(900).hasta(800);
  assert.equal(q.a.hud.estado, "anulada");
  assert.equal(q.dichos.filter((t) => /Contramano/.test(t)).length, 1);
  q.hasta(q.L + 50);
  assert.equal(q.storage.m.size, 0);
  // La siguiente vale.
  q.hasta(2 * q.L + 50);
  assert.equal(q.storage.m.size, 1);
});

test("cortando camino se anula; irse por afuera o pisar el piano, no", () => {
  const d = DATOS.termas,
    C = cortes(d.circuitos[0].eje, true, 1),
    giro = (k) => {
      const a = C[(k - 15 + C.length) % C.length], b = C[(k + 15) % C.length];
      return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
    };
  // La curva más cerrada de la vuelta.
  let k = 200;
  for (let i = 200; i < C.length - 200; i++) if (Math.abs(giro(i)) > Math.abs(giro(k))) k = i;
  const s = C[k].s,
    lado = Math.sign(giro(k)),
    campana = (x, ancho, alto) => alto * Math.max(0, 1 - ((x - s) / ancho) ** 2);
  const vuelta = (corr) => {
    const o = piloto("termas").hasta(s - 200);
    o.hasta(s + 200, 25, corr);
    const medio = o.a.hud.estado;
    o.hasta(o.L + 20);
    return [medio, o.storage.m.size, o];
  };
  assert.deepEqual(vuelta((x) => lado * campana(x, 60, 8)).slice(0, 2), ["vuelta", 1], "piano de adentro");
  assert.deepEqual(vuelta((x) => -lado * campana(x, 80, 20)).slice(0, 2), ["vuelta", 1], "por afuera");
  const [medio, marcas, o] = vuelta((x) => lado * campana(x, 90, 16));
  assert.deepEqual([medio, marcas], ["anulada", 0], "por adentro");
  assert.ok(o.dichos.some((t) => /Cortaste camino/.test(t)));
  // Atajo grande: de un costado del circuito al otro por el pasto.
  const q = piloto("termas").hasta(600),
    a = q.en(600),
    b = q.en(3000),
    n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.6);
  for (let i = 1; i <= n; i++) q.poner(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0);
  q.s = 3000;
  q.hasta(q.L + 30);
  assert.equal(q.storage.m.size, 0);
});

test("cruzar la meta por la calle de boxes no cierra la vuelta", () => {
  const d = DATOS.termas,
    calle = cortes(d.pistas.find((q) => q.tipo === "boxes").eje, false, 0.6),
    o = piloto("termas").hasta(o_(d));
  for (const c of calle) o.poner(c.x, c.z, 0);
  assert.equal(o.storage.m.size, 0);
  assert.notEqual(o.a.hud.estado, "vuelta");
  // Hasta donde empieza la calle de boxes.
  function o_(d) {
    const p = d.pistas.find((q) => q.tipo === "boxes").eje[0],
      C = cortes(d.circuitos[0].eje, true, 1);
    return C.reduce((a, b) => (Math.hypot(b.x - p[0], b.z - p[1]) < Math.hypot(a.x - p[0], a.z - p[1]) ? b : a)).s;
  }
});

test("el fantasma va por donde fue la mejor vuelta, también cargando el mundo desde otro lado", () => {
  const storage = guarda(),
    zeta = (s) => 3 * Math.sin(s / 40);
  const o = piloto("galvez", 0, { storage });
  o.hasta(o.L + 1, 20, zeta, () => o.s < o.L - 1 && assert.equal(o.a.ghost, null, "sin marca no hay fantasma"));
  for (const lejos of [0, 0.03]) {
    const q = piloto("galvez", 0, { storage, lejos }).hasta(0.01, 15);
    let peor = 0, salto = 0, antes = null, visto = 0;
    q.hasta(q.L - 5, 15, () => 0, () => {
      const g = q.a.ghost;
      if (!g) return;
      visto++;
      const t = q.a.hud.tiempo,
        e = q.en(t * 20),
        c = zeta(t * 20);
      if (t * 20 < q.L - 25) peor = Math.max(peor, Math.hypot((g.x - q.ox) / q.k - (e.x - e.tz * c), (g.z - q.oz) / q.k - (e.z + e.tx * c)));
      if (antes) salto = Math.max(salto, Math.hypot(g.x - antes.x, g.z - antes.z));
      antes = g;
    });
    assert.ok(peor < 0.4, "error del fantasma " + peor);
    assert.ok(salto < 0.6, "salta " + salto);
    assert.ok(Math.abs(visto / 60 - q.L / 20) < 0.2, "se ve lo que dura la vuelta: " + visto / 60);
    // Más lento que el fantasma: la diferencia crece hasta lo que le saca.
    assert.ok(Math.abs(q.a.hud.diferencia - (q.L - 5) * (1 / 15 - 1 / 20)) < 0.4, "diferencia " + q.a.hud.diferencia);
  }
  const t = Array.from({ length: 50 }, (_, k) => [k * 20.123, -k * 3.456, k / 10]);
  leerTrazo(guardarTrazo(t)).forEach((p, k) => p.forEach((v, i) => assert.ok(Math.abs(v - t[k][i]) < 0.0051)));
  assert.equal(enTrazo(t, -1), null);
  assert.equal(enTrazo(t, 999), null);
});

test("en pausa no cambia nada, y nada da NaN", () => {
  const nuevo = piloto("termas");
  nuevo.a.tick(0, nuevo.ctx);
  assert.deepEqual([nuevo.a.hud, nuevo.a.ghost], [null, null]);
  const o = piloto("termas").hasta(5000);
  const foto = JSON.stringify([o.a.hud, o.a.ghost, [...o.storage.m]]),
    dicho = o.dichos.length;
  for (let k = 0; k < 100; k++) o.a.tick(0, o.ctx);
  for (const dt of [NaN, -1, undefined]) o.a.tick(dt, o.ctx);
  o.a.tick(1 / 60, { ...o.ctx, p: { ...o.p, x: NaN } });
  assert.equal(JSON.stringify([o.a.hud, o.a.ghost, [...o.storage.m]]), foto);
  assert.equal(o.dichos.length, dicho);
  // Quieto en la pista: corre el reloj y nada más.
  const t = o.a.hud.tiempo;
  o.p.vx = o.p.vz = 0;
  for (let k = 0; k < 60; k++) o.a.tick(1 / 60, o.ctx);
  assert.ok(Math.abs(o.a.hud.tiempo - t - 1) < 1e-6);
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(o.a.hud)) && Object.values(o.a.ghost).every(Number.isFinite));
});

test("teletransporte, otro auto, otra puesta a punto y salir: se empieza de nuevo", () => {
  const o = piloto("termas").hasta(500);
  o.s = 3500;
  o.hasta(3600);
  assert.equal(o.a.hud.estado, "salida");
  o.hasta(o.L + 300);
  assert.equal(o.a.hud.estado, "vuelta");
  o.p.spec = tuned("gol", PRESETS.Pista);
  o.hasta(o.L + 310);
  assert.equal(o.a.hud.estado, "salida");
  o.hasta(3 * o.L + 10);
  assert.equal(JSON.parse(o.storage.getItem("vuelta:termas-gp:gol")).puesta.gomas, PRESETS.Pista.gomas, "guarda con qué puesta se hizo");
  o.a.borrar();
  assert.equal(o.storage.m.size, 0);
  o.poner(9000, 9000, 0);
  assert.deepEqual([o.a.hud, o.a.ghost], [null, null]);
});

test("lo guardado roto o un almacenamiento que falla no rompen nada", () => {
  for (const basura of ["{", "null", '{"t":5}', '{"t":80,"parciales":[20,40],"trazo":"x,y;1"}']) {
    const storage = guarda();
    storage.setItem("vuelta:termas-gp:gol", basura);
    const o = piloto("termas", 0, { storage }).hasta(300);
    assert.deepEqual([o.a.hud.mejor, o.a.ghost], [null, null]);
  }
  const falla = () => {
    throw Error("lleno");
  };
  const o = piloto("termas", 0, { storage: { getItem: falla, setItem: falla, removeItem: falla } });
  o.hasta(o.L + 50);
  assert.ok(o.a.hud.mejor > 0, "queda en memoria");
  assert.deepEqual([tiempo(83.4567), tiempo(59.9996), tiempo(null), diferencia(-0.314)], ["1:23,457", "1:00,000", "–", "−0,31"]);
});

const PISTAS = Object.fromEntries(Object.values(DATOS).map((d) => [d.id, new Pista(d, { x: 500, z: -300, k: 1.002 })]));
function lotes() {
  const L = {};
  for (const n of ["verde", "suelo", "pintura", "solido"])
    L[n] = { t: [], tri(a, b, c, color) { this.t.push([a, b, c, color]); }, quad(a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); } };
  return L;
}

test("el terreno: suave en la pista, el de siempre lejos, y la malla del suelo no asoma por el asfalto", () => {
  for (const p of Object.values(PISTAS)) {
    const crudo = (x, z) => p.datos.relieve.base + 8 * Math.sin(x / 90) + 3 * Math.cos(z / 25),
      H = (x, z) => p.altura(x, z, crudo(x, z));
    let quiebre = 0, asoma = 0, pendiente = 0;
    for (const q of p.pistas)
      for (const c of q.cortes) {
        const h = [-6, -3, 0, 3, 6].map((s) => H(c.x + c.tx * s, c.z + c.tz * s));
        pendiente = Math.max(pendiente, Math.abs(h[4] - h[0]) / 12);
        quiebre = Math.max(quiebre, Math.abs(h[4] - 2 * h[2] + h[0]) / 36);
        for (const o of [-1, 0, 1]) {
          // Celda de 16 m sin partir (relieve.js), 0,16 m más abajo; el asfalto va 0,03 arriba.
          const x = c.x - (c.tz * o * c.w) / 2, z = c.z + (c.tx * o * c.w) / 2, G = 16,
            a = Math.floor(x / G) * G, b = Math.floor(z / G) * G, u = (x - a) / G, v = (z - b) / G,
            y = u + v <= 1 ? H(a, b) * (1 - u - v) + H(a + G, b) * u + H(a, b + G) * v : H(a + G, b + G) * (u + v - 1) + H(a, b + G) * (1 - u) + H(a + G, b) * (1 - v);
          asoma = Math.max(asoma, y - H(x, z));
        }
      }
    assert.ok(pendiente < 0.06, p.id + " pendiente " + pendiente);
    assert.ok(quiebre < 0.004, p.id + " quiebre " + quiebre);
    assert.ok(asoma < 0.12, p.id + " asoma " + asoma);
    for (const [x, z] of [[5000, 0], [p.x - 1650, p.z - 1650]]) assert.equal(H(x, z), crudo(x, z));
    // Sin saltos al salir del predio.
    for (let k = 0; k < 8; k++) {
      let antes = null;
      for (let r = 0; r < 1800; r += 0.1) {
        const y = H(p.x + r * Math.cos(k), p.z + r * Math.sin(k));
        if (antes !== null) assert.ok(Math.abs(y - antes) < 0.1, `${p.id} salto de ${Math.abs(y - antes)} a ${r} m`);
        antes = y;
      }
    }
  }
});

test("la geometría: sin NaN, sin huecos en la calzada y partida por teselas sin repetir", () => {
  for (const p of Object.values(PISTAS)) {
    const alto = (x, z) => p.altura(x, z, p.datos.relieve.base),
      todo = lotes(),
      partes = lotes();
    armarPista(p, alto, { X: -3000, Z: -3000, S: 6000 }, todo);
    for (const X of [-3000, 0]) for (const Z of [-3000, 0]) armarPista(p, alto, { X, Z, S: 3000 }, partes);
    for (const n in todo) {
      assert.ok(todo[n].t.length > 1000, p.id + " " + n);
      assert.equal(partes[n].t.length, todo[n].t.length, p.id + " " + n);
      for (const [a, b, c, color] of todo[n].t) assert.ok([...a, ...b, ...c, color].every(Number.isFinite));
    }
    const total = Object.values(todo).reduce((s, l) => s + l.t.length, 0);
    assert.ok(total < 90000, p.id + ": " + total + " triángulos");
    // El asfalto dibujado apoya en el terreno que pisa el auto.
    for (const t of todo.suelo.t) for (const v of t.slice(0, 3)) assert.ok(Math.abs(v[1] - alto(v[0], v[2]) - 0.03) < 1e-6);
  }
});

test("lo que choca: ni muros ni tribunas ni boxes en el asfalto ni en el acceso", () => {
  for (const p of Object.values(PISTAS)) {
    let n = 0;
    for (const lista of p.solidos.celdas.values())
      for (const c of lista) {
        n++;
        assert.ok(c.length === 5 && c.every(Number.isFinite));
        for (let k = 0; k <= 4; k++) assert.ok(p.borde(c[0] + ((c[2] - c[0]) * k) / 4, c[1] + ((c[3] - c[1]) * k) / 4) - c[4] > 0, `${p.id} ${c}`);
      }
    assert.ok(n > 200);
    // `obstacles` da lo mismo que mirar todo.
    const m = p.muros[3].linea[0],
      out = [];
    p.obstacles(m[0] + 2, m[1], 4, out);
    assert.ok(out.length && out.every((c) => closest(m[0] + 2, m[1], c).d < 4 + c[4]) && new Set(out).size === out.length);
    // Se entra por el acceso y se llega a la pista sin tocar nada; el auto aparece libre y mirando para donde se corre.
    const s = p.llegada();
    out.length = 0;
    p.obstacles(s.x, s.z, 3, out);
    assert.equal(out.length, 0, p.id + " salida trabada");
    const v = p.vuelta[0];
    assert.ok(Math.sin(s.h) * v.tx - Math.cos(s.h) * v.tz > 0.9);
    assert.equal(p.superficie(s.x, s.z), PISOS.pista);
    const acceso = p.pistas.find((q) => q.tipo === "acceso").cortes;
    for (const c of acceso) {
      out.length = 0;
      p.obstacles(c.x, c.z, 1.5, out);
      assert.equal(out.length, 0, `${p.id} acceso tapado en ${c.s}`);
    }
    assert.ok(Math.min(p.borde(acceso.at(-1).x, acceso.at(-1).z, "boxes"), p.borde(acceso.at(-1).x, acceso.at(-1).z, "pista")) < 0.6, p.id + ": el acceso llega al asfalto");
  }
});

test("lo que se pisa y el lugar que se reserva", () => {
  for (const s of Object.values(PISOS)) for (const k of Object.keys(SURFACES.asfalto)) assert.equal(typeof s[k], typeof SURFACES.asfalto[k]);
  for (const p of Object.values(PISTAS)) {
    for (const c of p.vuelta) {
      assert.equal(p.superficie(c.x, c.z), PISOS.pista);
      assert.ok(p.adentro(c.x, c.z) && p.libre(c.x, c.z) < 0);
      assert.ok(p.pisa(c.x - 50, c.z, c.x + 50, c.z));
      // Árboles, casas y cercos preguntan a las marcas: siempre hay una que contesta en los costados.
      const M = p.marcados ??= p.marcas(-3000, -3000, 6000);
      for (const o of [-1, 1]) assert.ok(M.some((m) => Math.abs(m.x - c.x) < 60 && Math.abs(m.z - c.z) < 60 && m.yardEdge(c.x - c.tz * o * (c.w / 2 + 5), c.z + c.tx * o * (c.w / 2 + 5)) < 0));
    }
    assert.ok(p.pianos.length > 15);
    const q = p.pianos[0].linea[2];
    assert.equal(p.superficie(...q), PISOS.piano);
    assert.equal(p.superficie(4000, 4000), null);
    assert.equal(p.adentro(4000, 4000), false);
    assert.equal(p.pisa(3000, 3000, 3100, 3000), false);
  }
  const v = PISTAS.villicum;
  assert.ok(v.leca.some((a) => v.superficie(a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length) === PISOS.leca));
});

test("se baja una sola vez por mundo y sólo cerca", async () => {
  const w = mundo(-27.507, -64.912);
  let n = 0;
  const bajar = async (id) => (n++, DATOS[id]);
  const [a, b] = await Promise.all([pistaCerca(w, project, -1000, -1000, 2000, bajar), pistaCerca(w, project, 1000, -1000, 2000, bajar)]);
  assert.ok(a && a === b && n === 1 && w.pistas.length === 1);
  const s = a.llegada();
  assert.equal(pistaEn(w, s.x, s.z), a);
  assert.equal(pistaEn(w, s.x + 5000, s.z), null);
  const [lat, lon] = w.ll(s.x, s.z);
  assert.ok(Math.abs(lat + 27.503) < 0.02 && Math.abs(lon + 64.918) < 0.02);
  assert.equal(await pistaCerca(mundo(-34, -60), project, 0, 0, 2000, bajar), null);
  // Viajando desde el mapa se aparece en la calle de boxes.
  for (const q of AUTODROMOS) {
    const m = mundo(...q.boxes),
      pista = await pistaCerca(m, project, -1000, -1000, 2000, async () => DATOS[q.id]),
      e = pista.llegada(0, 0);
    assert.ok(Math.hypot(e.x, e.z) < 1, q.id);
    // La R en la pista: ahí mismo y para donde se corre.
    const c = pista.vuelta[100],
      r = pista.llegada(c.x + 3, c.z);
    assert.ok(Math.hypot(r.x - c.x, r.z - c.z) < 12 && Math.sin(r.h) * c.tx - Math.cos(r.h) * c.tz > 0.7);
  }
  const roto = mundo(-27.5, -64.9);
  const aviso = console.warn;
  console.warn = () => {};
  assert.equal(await pistaCerca(roto, project, -1000, -1000, 2000, async () => { throw Error("404"); }), null);
  console.warn = aviso;
  assert.ok(await pistaCerca(roto, project, -1000, -1000, 2000, bajar), "se vuelve a pedir");
});

// Una vuelta de verdad con el cuerpo rígido: teclas, el terreno, los pisos y las cápsulas del autódromo.
function manejar(id, spec, { s0 = -150, vueltas = 1, max = 400 } = {}) {
  const d = DATOS[id],
    pista = new Pista(d),
    w = mundo(...d.origen),
    a = new Autodromo({ tracks: [d], storage: guarda() }),
    H = (x, z) => pista.altura(x, z, d.relieve.base),
    C = cortes(d.circuitos[0].eje, true, 2),
    n = C.length - 1,
    at = (k) => C[((k % n) + n) % n],
    paso = C[1].s,
    dichos = [];
  // Velocidad por curva con lo que agarra la goma, y para atrás con lo que frena.
  const g = 9.81 * spec.mu,
    V = Array.from({ length: n }, (_, k) => {
      const p = at(k - 5), q = at(k + 5),
        giro = Math.abs(Math.atan2(p.tx * q.tz - p.tz * q.tx, p.tx * q.tx + p.tz * q.tz)) / (10 * paso);
      return Math.min(80, Math.sqrt((0.62 * g) / Math.max(giro, 1e-4)));
    });
  for (let r = 0; r < 2; r++) for (let k = n - 1; k >= 0; k--) V[k] = Math.min(V[k], Math.sqrt(V[(k + 1) % n] ** 2 + 2 * 0.55 * g * paso));
  let k = Math.round(s0 / paso);
  const c0 = at(k),
    p = vehicle(c0.x, c0.z, Math.atan2(c0.tx, -c0.tz), false, spec),
    dt = 1 / 120;
  let peor = 0;
  for (let t = 0, i = 0; t < max && a.marca(d.id + "-" + d.circuitos[0].id, spec.name)?.t === undefined; t += dt, i++) {
    while ((at(k + 1).x - p.x) ** 2 + (at(k + 1).z - p.z) ** 2 < (at(k).x - p.x) ** 2 + (at(k).z - p.z) ** 2) k++;
    const v = Math.hypot(p.vx, p.vz),
      q = at(k + Math.round((5 + 0.35 * v) / paso)),
      e = Math.atan2(q.x - p.x, -(q.z - p.z)) - p.h,
      giro = Math.atan2(Math.sin(e), Math.cos(e)),
      tope = V[(((k + Math.round((0.12 * v) / paso)) % n) + n) % n];
    peor = Math.max(peor, Math.hypot(at(k).x - p.x, at(k).z - p.z) - at(k).w / 2);
    const s = pista.superficie(p.x, p.z) || SURFACES.pasto;
    drive(p, { KeyW: v < tope, KeyS: v > tope + 1.5, KeyD: giro > 0.02 + 0.0, KeyA: giro < -0.02 }, dt, { s: [s, s, s, s], wet: 0, puddle: () => 0 }, H);
    if (i % 2) a.tick(2 * dt, { p, world: w, say: (x) => dichos.push(x) });
  }
  return { t: a.marca(d.id + "-" + d.circuitos[0].id, spec.name)?.t, peor, dichos, a };
}
test("con la física del juego: se da la vuelta entera y la puesta a punto de pista se nota", () => {
  const calle = manejar("termas", specFor("gol")),
    pista = manejar("termas", tuned("gol", PRESETS.Pista));
  assert.ok(calle.t > 100 && calle.t < 260, "de fábrica " + calle.t + " " + calle.dichos.join(" / "));
  assert.ok(pista.t < calle.t - 8, `${tiempo(calle.t)} → ${tiempo(pista.t)} ${pista.dichos.join(" / ")}`);
});
test("de la leca se sale en primera, pero frena", () => {
  const spec = specFor("gol"), L = PISOS.leca, piso = { s: [L, L, L, L], wet: 0, puddle: () => 0 },
    p = vehicle(0, 0, 0, false, spec);
  for (let t = 0; t < 8; t += 1 / 120) drive(p, { KeyW: true }, 1 / 120, piso, () => 0);
  assert.ok(-p.z > 6, "anduvo " + -p.z);
  const f = (s) => {
    const q = vehicle(0, 0, 0, false, spec);
    (q.vz = -30), (q.gear = 4);
    for (let t = 0; t < 3; t += 1 / 120) drive(q, {}, 1 / 120, { ...piso, s: [s, s, s, s] }, () => 0);
    return Math.hypot(q.vx, q.vz);
  };
  assert.ok(f(L) < f(SURFACES.pasto) - 5, `${f(L)} contra ${f(SURFACES.pasto)}`);
});
