// Banco de choques, en node y sin placa: el auto propio (rigid.js) contra paredes, postes, cordones y el tránsito de verdad (city.js),
// con la chapa del modelo que esté en public/autos.
//   node survey/choques.mjs [modelo=gol] [texto que filtra las filas]
//   BASE=carpeta con otra versión de los .js (con su node_modules), para comparar antes y ahora.
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as T from "three";
import { auto } from "./autos-nodo.mjs";
const base = process.env.BASE ? pathToFileURL(path.resolve(process.env.BASE) + "/").href : new URL("../", import.meta.url).href,
  de = (f) => import(base + f);
const [{ vehicle, specFor }, { drive, place, attitude, body, pose }, { resolve, pair, contact, hueco, blando = (p, b) => b }, { City }, dano] = await Promise.all(["src/fisica/physics.js", "src/fisica/rigid.js", "src/fisica/collide.js", "src/transito/city.js", "src/choques/damage.js"].map(de));
const { damage } = dano,
  nueva = dano.chapaDe && { ...dano, ...(await de("src/choques/chapa.js")) };
const [nombre = "gol", filtro = ""] = process.argv.slice(2),
  C = specFor(nombre),
  modelo = await auto(nombre),
  planta = { A: (C.len ?? 4.45) / 2, W: C.track / 2 + 0.15, rr: 0.3 },
  H = 1 / 120,
  grados = (r) => (r * 180) / Math.PI;
const calle = (() => {
  const r = [0, 400, 0, -400, 9, "secondary", 0, 0, -400, 400];
  r.oneway = 0;
  return r;
})();
const mundo = (solidos, piso) => ({ tiles: new Map([["0,0", { roads: [calle], signals: [], mx: 0, mz: 0 }]]), obstacles: () => solidos, height: piso, bump: () => null, clock: 0 });
function chapa(p) {
  const car = new T.Group(),
    m = new T.Mesh(modelo.body.clone().rotateY(Math.PI));
  if (m.geometry.index) m.geometry = m.geometry.toNonIndexed();
  car.add(m);
  car.userData.body = m;
  if (nueva) {
    m.geometry = nueva.tesela(m.geometry);
    m.userData.sana = m.geometry.attributes.position.array.slice();
    nueva.chapaDe(car);
  }
  return car;
}
const ubicar = (car, p) => {
  const q = pose(p);
  car.position.set(q.x, q.y + 0.025, q.z);
  car.quaternion.set(...q.q);
};
/**
 * v: km/h del propio, que sale de (x, z) mirando a h y con la velocidad hacia hv. otro: { kind, x, z, h, v } del tránsito. solidos: cápsulas.
 */
function choque({ v, x = 0, z = 0, h = 0, hv = h, otro = null, solidos = [], piso = () => 0, teclas = {}, T: secs = 4 }) {
  const forma = { ...planta, ...(hueco && { huecos: [] }) },
    w = mundo(solidos, piso),
    city = new City(null, { count: 0 }),
    p = vehicle(x, z, h, false, C);
  p.gear = 3;
  p.vx = (Math.sin(hv) * v) / 3.6;
  p.vz = (-Math.cos(hv) * v) / 3.6;
  place(p, piso);
  city.tick(0, w, p);
  let c = null;
  if (otro) {
    const e = [...city.graph.edges.values()][0];
    c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: otro.x, z: otro.z, fx: Math.sin(otro.h), fz: -Math.cos(otro.h) }, otro.kind || "sedan");
    c.v = otro.v / 3.6;
    c.vx = Math.sin(c.h) * c.v;
    c.vz = -Math.cos(c.h) * c.v;
    if (hueco) c.shape.huecos = [];
  }
  const energia = () => 0.5 * C.m * (p.vx ** 2 + p.vz ** 2) + 0.5 * C.iz * (p.yaw || 0) ** 2 + (c ? 0.5 * c.m * (c.vx ** 2 + c.vz ** 2) + 0.5 * c.iz * c.yaw ** 2 : 0);
  const car = chapa(p),
    y0 = p.rb.P[1],
    r = { golpe: 0, t: -1, metido: 0, sube: 0, giro: 0, giroC: 0, rolido: 0, rolidoC: 0, ms: 0, peor: 0 };
  let antes = null;
  for (let i = 0; i < secs * 120; i++) {
    const log = [];
    if (antes === null || i - r.t * 120 < 0) antes = { v: [p.vx, p.vz], c: c && [c.vx, c.vz], e: energia() };
    drive(p, teclas, H, true, piso);
    resolve(p, solidos, { body: blando(p, body(p)), car: forma, log });
    city.collide(p, C.m, C.iz, { body: blando(p, body(p)), carP: forma, log });
    if (log.length && r.t < 0) (r.t = i / 120), (r.antes = antes);
    if (r.t < 0) antes = { v: [p.vx, p.vz], c: c && [c.vx, c.vz], e: energia() };
    if (r.t >= 0 && !r.justo && i / 120 >= r.t + 0.1) r.justo = { v: [p.vx, p.vz], c: c && [c.vx, c.vz], e: energia() };
    const fuerte = log.reduce((a, b) => (b.v > (a?.v || 0) ? b : a), null);
    if (nueva && forma.huecos.some((e) => e.d > (e.visto || 0) + 0.004)) {
      const t0 = performance.now();
      nueva.segun(car.userData.chapa, forma.huecos);
      r.ms = Math.max(r.ms, performance.now() - t0);
    }
    if (fuerte) {
      r.golpe = Math.max(r.golpe, fuerte.v);
      if (i / 120 - (r.ultimo ?? -9) > 0.25) {
        ubicar(car, p);
        const t0 = performance.now();
        damage(p, car, fuerte, nueva && fuerte.v > 4);
        r.ms = Math.max(r.ms, performance.now() - t0);
        r.ultimo = i / 120;
      }
    }
    if (i % 2 === 0) {
      p.wreckT = r.t >= 0 ? 20 : 0;
      if (c && c.state === "drive" && r.t < 0) (c.x += c.vx / 60), (c.z += c.vz / 60);
      else city.tick(1 / 60, w, p);
    }
    for (const o of solidos) r.metido = Math.max(r.metido, contact(p, o, forma)?.depth || 0);
    // El volcado se saca de la calle cuando no se lo ve (acá, enseguida: no hay cámara).
    if (c && city.cars.includes(c)) r.metido = Math.max(r.metido, (r.fin = pair(p, c, forma, c.shape)?.depth || 0));
    const a = attitude(p);
    r.sube = Math.max(r.sube, p.rb.P[1] - y0);
    if (Math.abs(p.yaw) > Math.abs(r.giro)) r.giro = p.yaw;
    if (c && Math.abs(c.yaw) > Math.abs(r.giroC)) r.giroC = c.yaw;
    r.rolido = Math.max(r.rolido, a.up < 0 ? 180 : Math.abs(grados(a.roll)));
    if (c?.sway) r.rolidoC = Math.max(r.rolidoC, Math.abs(grados(c.sway.roll)));
  }
  // Cuánto y dónde se hundió: lo más hondo, cuántos vértices pasan de 2 cm y la diferencia entre triángulos vecinos (pliegues).
  const g = car.userData.body,
    a = g.geometry.attributes.position.array,
    o = g.userData.orig && (g.userData.sana || g.userData.orig.pos);
  let hondo = 0,
    n = 0,
    z0 = 9,
    z1 = -9;
  if (o)
    for (let i = 0; i < a.length; i += 3) {
      const d = Math.hypot(a[i] - o[i], a[i + 1] - o[i + 1], a[i + 2] - o[i + 2]);
      hondo = Math.max(hondo, d);
      if (d > 0.02) n++, (z0 = Math.min(z0, o[i + 2])), (z1 = Math.max(z1, o[i + 2]));
    }
  const j = r.justo || antes,
    A = r.antes || antes;
  return {
    golpe: r.golpe * 3.6,
    dv: Math.hypot(j.v[0] - A.v[0], j.v[1] - A.v[1]) * 3.6,
    dvC: c ? Math.hypot(j.c[0] - A.c[0], j.c[1] - A.c[1]) * 3.6 : null,
    energia: 100 * (1 - j.e / A.e),
    giro: grados(r.giro),
    giroC: c && grados(r.giroC),
    rolido: r.rolido,
    rolidoC: r.rolidoC,
    sube: r.sube,
    metido: r.metido * 100,
    cede: Math.max(0, ...(forma.huecos || []).map((e) => e.d)) * 100,
    trabado: c ? r.fin > 0.02 : false,
    queda: Math.hypot(p.vx, p.vz) * 3.6,
    corre: Math.hypot(p.x - x, p.z - z),
    correC: c && Math.hypot(c.x - otro.x, c.z - otro.z),
    hondo: hondo * 100,
    chapa: o ? (300 * n) / a.length : 0,
    zona: o && n ? [z0, z1] : null,
    ms: r.ms,
    estado: c?.state + (c?.sway?.fixed ? " volcado" : ""),
    dano: p.damage,
    p,
    c,
  };
}
const N = Math.PI;
const filas = [];
for (const v of [40, 80, 130]) {
  filas.push(["pared de frente", v, { solidos: [[-20, -14, 20, -14, 0.1]] }]);
  filas.push(["frontal, viene a 40", v, { x: 0.5, otro: { x: 0, z: -30, h: N, v: 40 } }]);
  filas.push(["lateral en T", v, { otro: { x: 0, z: -12, h: N / 2, v: 0 } }]);
  filas.push(["lateral en la cola", v, { x: -1.6, otro: { x: 0, z: -12, h: N / 2, v: 0 } }]);
  filas.push(["por atrás (parado)", v, { x: 0.4, otro: { x: 0, z: -14, h: 0, v: 0 } }]);
  filas.push(["roce en contra", v, { x: 1.6, otro: { x: 0, z: -30, h: N, v: 40 } }]);
  filas.push(["poste, al medio", v, { solidos: [[0, -14, 0, -14, 0.12]] }]);
  filas.push(["árbol, de punta", v, { x: 0.55, solidos: [[0, -14, 0, -14, 0.25]] }]);
  // Una baranda larga a 20° de la marcha.
  filas.push(["guardarraíl a 20°", v, { solidos: [[18.2, 36, -18.2, -64, 0.12]] }]);
  filas.push(["cordón a 45°", v, { h: 0.785, piso: (x) => (x > 6 ? 0.15 : 0) }]);
  filas.push(["semi por atrás", v, { otro: { kind: "truck", x: 0, z: -16, h: 0, v: 0 } }]);
  filas.push(["moto por atrás", v, { otro: { kind: "moto", x: 0, z: -14, h: 0, v: 20 } }]);
}
filas.push(["vuelco de costado", 110, { hv: 1.45, T: 8 }]);
const f = (x, n = 0, a = 6) => (x === null || x === undefined ? "-" : x.toFixed(n)).padStart(a);
console.log(`${nombre}, ${C.m} kg, chapa de ${modelo.body.attributes.position.count} vértices`);
console.log("".padEnd(22), "km/h  golpe    dv  dvOtro energ%  giro°/s giroOtro rolido rolOtro sube_m metido_cm cede_cm corre correOtro hondo_cm chapa%  zona_z      ms  estado");
export const res = [];
for (const [n, v, o] of filas) {
  if (filtro && !n.includes(filtro)) continue;
  const r = choque({ v, ...o });
  res.push({ n, v, ...r });
  console.log(n.padEnd(22), f(v, 0, 4), f(r.golpe), f(r.dv), f(r.dvC), f(r.energia, 0, 6), f(r.giro, 0, 8), f(r.giroC, 0, 8), f(r.rolido), f(r.rolidoC), f(r.sube, 2, 7), f(r.metido, 0, 8), f(r.cede, 0, 7), f(r.corre, 1, 7), f(r.correC, 1, 8), f(r.hondo, 0, 8), f(r.chapa, 1, 7), r.zona ? r.zona.map((z) => z.toFixed(1)).join("..").padStart(10) : "-".padStart(10), f(r.ms, 1), " " + r.estado + (r.trabado ? " TRABADO" : ""));
}
