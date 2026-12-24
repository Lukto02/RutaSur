import test from "node:test";
import assert from "node:assert/strict";
import { angostarJuntoAlBus, BusTesela, leer, marca, marcarBus, suelo } from "./bus.js";

export const calle = (x, z, u, v, w, kind, extra = {}) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0 }, extra);
export function celdas(roads) {
  const m = new Map();
  for (const r of roads)
    for (let a = Math.floor((r[6] - 12) / 32); a <= Math.floor((r[7] + 12) / 32); a++)
      for (let b = Math.floor((r[8] - 12) / 32); b <= Math.floor((r[9] + 12) / 32); b++) (m.get(a + "," + b) || m.set(a + "," + b, []).get(a + "," + b)).push(r);
  return m;
}
/** Avenida de este a oeste con el corredor por el medio (dos manos a 3,8 m), y una transversal cada 200 m. */
export function avenida({ hueco = 10, largo = 600 } = {}) {
  const roads = [],
    n = [];
  for (let x = 0; x < largo; x += 100) {
    roads.push(calle(x, 1.9, x + 100, 1.9, 5, "service", { oneway: 1, private: true }));
    roads.push(calle(x + 100, -1.9, x, -1.9, 5, "service", { oneway: 1, private: true }));
    roads.push(calle(x, hueco, x + 100, hueco, 10.9, "primary", { oneway: 1, laneCount: 3, name: "Avenida" }));
    roads.push(calle(x + 100, -hueco, x, -hueco, 10.9, "primary", { oneway: 1, laneCount: 3, name: "Avenida" }));
  }
  for (let x = 200; x < largo; x += 200) roads.push(calle(x, -80, x, 80, 9, "minor", { name: "Calle " + x }));
  for (const z of [1.9, -1.9]) n.push({ nombre: "Metrobús Prueba", carriles: 1, piso: 1, mano: 1, points: z > 0 ? [[0, z], [largo, z]] : [[largo, z], [0, z]] });
  return { roads, datos: { calles: n, pintados: [], estaciones: [{ corredor: "Metrobús Prueba", nombre: "Plaza", x: 300, z: 1.9, dx: 1, dz: 0, lado: 1, largo: 60, ancho: 0, refugio: true, eje: 4.5 }] } };
}
export function armar(q) {
  marcarBus(q.roads, q.datos);
  angostarJuntoAlBus(q.roads);
  return new BusTesela({ roads: q.roads, segments: celdas(q.roads), datos: q.datos, alturaDe: q.altura || (() => 0), adentro: () => true, cruces: q.cruces || [] });
}
class Lote {
  q = [];
  quad(...a) {
    this.q.push(a.slice(0, 4));
    this.ground?.add(a[0], a[1], a[2]);
    this.ground?.add(a[0], a[2], a[3]);
    for (const p of a.slice(0, 4)) for (const v of p) assert.ok(Number.isFinite(v));
  }
  quad4(...a) {
    this.quad(...a);
  }
}
const dibujar = (bus) => {
  const l = { pintura: new Lote(), solido: new Lote(), techado: new Lote(), vidrio: new Lote(), luz: new Lote(), rotulos: new Lote(), menudo: new Lote() };
  for (const _ of bus.dibujar(l, () => [0, 0, 1, 1]));
  return l;
};
// Lo que asoma del piso (más de 6 cm) sobre la calzada de una calle común, por el centro de cada cara.
const encima = (l, roads) => {
  let n = 0;
  for (const k of ["solido", "techado", "menudo", "rotulos", "vidrio"])
    for (const q of l[k].q) {
      const x = q.reduce((s, p) => s + p[0], 0) / 4,
        y = Math.max(...q.map((p) => p[1])),
        z = q.reduce((s, p) => s + p[2], 0) / 4;
      if (y < 0.06 || Math.min(...q.map((p) => p[1])) > 4) continue;
      for (const r of roads) {
        if (r.bus) continue;
        const h = Math.abs(r[3] - r[1]) < 1;
        if (h ? x > r[6] && x < r[7] && Math.abs(z - r[1]) < r[4] / 2 - 0.02 : z > r[8] && z < r[9] && Math.abs(x - r[0]) < r[4] / 2 - 0.02) n++;
      }
    }
  return n;
};

test("reconoce las dos manos, las hace de hormigón y angosta la avenida que las pisaba", () => {
  const q = avenida({ hueco: 7.5 });
  armar(q);
  const bus = q.roads.filter((r) => r.bus);
  assert.equal(bus.length, 12);
  assert.ok(bus.every((r) => r.paving === 1 && r[4] >= 3.2 && r[4] <= 3.8));
  for (const r of q.roads.filter((r) => r[5] === "primary")) assert.ok(Math.abs(r[4] - 8.5) < 0.01, "ancho " + r[4]);
});
test("nada de lo que se arma queda sobre la calzada de los autos, haya lugar o no", () => {
  for (const hueco of [7.5, 8.5, 9.5, 10.5, 12, 16]) {
    const q = avenida({ hueco }),
      bus = armar(q),
      l = dibujar(bus);
    assert.equal(encima(l, q.roads), 0, "hueco " + hueco);
    assert.ok(l.pintura.q.length > 50);
  }
});
test("la estación entra donde hay lugar, con su nombre, y nadie planta nada encima", () => {
  const ancha = armar(avenida({ hueco: 13 }));
  assert.equal(ancha.estaciones.length, 1);
  const [e] = ancha.estaciones;
  assert.ok(e.P >= 2.3 && (e.s1 - e.s0) > 40);
  const [x, z] = ancha.borde(e, (e.s0 + e.s1) / 2, 1);
  assert.ok(ancha.pisa(x, z, 0) && !ancha.pisa(x, z + 8, 0));
  dibujar(ancha);
  const m = [];
  ancha.obstacles(x, z, 4, m);
  assert.ok(m.length > 0);
  // Se sube como a una vereda.
  assert.ok(Math.abs(ancha.ground.at(x, z, 0.1) - 0.24) < 0.01);
  const angosta = armar(avenida({ hueco: 7.5 }));
  assert.equal(angosta.estaciones.length, 0);
  assert.equal(angosta.sinLugar, 1);
});
test("lo que el mapa base no trae del corredor se completa, enganchado en lo que hay", () => {
  const q = avenida({ hueco: 12 });
  const sin = q.roads.filter((r) => !(r[5] === "service" && Math.min(r[0], r[2]) === 300));
  assert.equal(marcarBus(sin, q.datos, celdas(sin)) > 0, true);
  const nuevos = sin.filter((r) => r.bus && r[6] >= 299 && r[7] <= 401);
  for (const z of [1.9, -1.9]) assert.ok(Math.abs(nuevos.filter((r) => r[1] === z).reduce((s, r) => s + r[7] - r[6], 0) - 100) < 1);
  // Entero, no agrega nada.
  const todo = avenida({ hueco: 12 });
  const antes = todo.roads.length;
  marcarBus(todo.roads, todo.datos, celdas(todo.roads));
  assert.equal(todo.roads.length, antes);
});
test("con la avenida más alta o más baja que el corredor, la isleta y el fondo del andén cierran el desnivel", () => {
  for (const alto of [0.6, -0.6]) {
    const l = dibujar(armar({ ...avenida({ hueco: 12 }), altura: (r) => (r[5] === "primary" ? alto : 0) })),
      y = (q) => q.map((p) => p[1]),
      cierra = (x) => l.solido.q.some((q) => q.some((p) => Math.abs(p[0] - x) < 5 && p[2] > 3.8 && p[2] < 8 && (alto > 0 ? p[1] > 0.6 && p[1] < 0.9 : p[1] < -0.85)) && Math.max(...y(q)) < 1.2);
    for (const x of [230, 300, 450]) assert.ok(cierra(x), `${alto} en ${x}`);
  }
});
test("las paradas del mapa base que caen en el corredor no plantan su poste; las de la vereda, sí", () => {
  const q = avenida({ hueco: 12 }),
    b = armar(q),
    r = q.roads.find((r) => r.bus),
    en = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 0.5],
    lejos = [en[0], en[1] + 60],
    capas = (capa, fn) => [en, lejos].forEach((p) => fn({ subclass: "bus_stop" }, [[p]], 1)),
    ve = (capa) => { const l = []; b.sinParadas(capas)(capa, (p, g) => l.push(g[0][0])); return l; };
  assert.deepEqual(ve("poi"), [lejos]);
  assert.equal(ve("building").length, 2);
});
test("el suelo no asoma por encima del corredor", () => {
  const q = avenida({ hueco: 12 });
  marcarBus(q.roads, q.datos);
  const relief = { abierto: true, candidates: () => [], eval: (x, z) => (Math.abs(z) < 3.8 ? 0 : 0.7) },
    f = suelo(relief, q.roads, null);
  assert.ok(f(300, 5, []) < 0.01 && f(300, 6.5, []) < 0.01);
  assert.ok((f(300, 40, []) ?? 0.7) === 0.7);
  relief.abierto = false; // donde se pisa, la avenida queda como estaba
  assert.equal(f(300, 9, []), null);
});
test("en la bocacalle no hay separadores ni leyendas", () => {
  const q = avenida({ hueco: 9 }),
    l = dibujar(armar(q));
  for (const c of l.solido.q) for (const p of c) assert.ok(Math.abs(p[0] - 200) > 4.4, "separador en la esquina " + p[0]);
});
test("los datos de la tesela y el nombre del corredor", () => {
  const d = leer({ n: ["Metrobus Juan Bautista Justo"], c: [[0, 1, 1, 1, 100, 100, 200, 100]], e: [] }, 0, 0, (u, v) => [u * 1000, v * 1000]);
  assert.equal(d.calles[0].nombre, "Metrobus Juan Bautista Justo");
  assert.equal(leer({ n: [], c: [[-1, 1, 1, 1, 60000, 60000, 60100, 60000]] }, 0, 0, (u, v) => [u, v]), null);
  assert.deepEqual(marca("Metrobus Juan Bautista Justo"), ["metrobús", "Juan B. Justo"]);
  assert.deepEqual(marca("MetroFe Blas Parera"), ["MetroFe", "Blas Parera"]);
});
