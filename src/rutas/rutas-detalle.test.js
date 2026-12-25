// Guardarraíles, carteles y doble amarilla de las rutas de campo (rutas-detalle*.js) en rutas inventadas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Defensas } from "../calles/defensas.js";
import { PERFILES, ajustes, dibujo } from "../graficos/graficos.js";
import { closest } from "../fisica/physics.js";
import { aconsejada, carteles, chevrones, curvas, guardarrailes, ladoMixto, noPasar, pendientes, relevar, sinPaso } from "./rutas-detalle-plan.js";
import { bordeGastado, detalleDeRutas, huellaDeRuta, nivelDe, nivelInicial, prepararRutas, recorta, rutasDetalle, sobreAsfalto } from "./rutas-detalle.js";

const corre = (g) => {
  let r;
  while (!(r = g.next()).done);
  return r.value;
};
const tramos = (pts, extra = {}) =>
  pts.slice(1).map((p, k) => Object.assign([...pts[k], ...p, 6.7, "primary"], { oneway: 0, campo: 1 }, typeof extra === "function" ? extra(k) : extra));
// 300 m al norte, una curva a la derecha de radio R que gira `giro` y otros 300 m.
function curva(R, giro) {
  const pts = [[0, 300], [0, 200], [0, 100]],
    n = Math.ceil((R * giro) / 12);
  for (let k = 0; k <= n; k++) {
    const a = (giro * k) / n;
    pts.push([R - R * Math.cos(a), -R * Math.sin(a)]);
  }
  const [x, z] = pts.at(-1);
  for (let k = 1; k <= 3; k++) pts.push([x + Math.sin(giro) * 100 * k, z - Math.cos(giro) * 100 * k]);
  return pts;
}
const llano = () => 0;

test("curvas: radio, sentido y velocidad aconsejada salen del trazado", () => {
  const [c] = corre(relevar(tramos(curva(120, 1.2)), llano));
  assert.equal(c.curvas.length, 1);
  const [q] = c.curvas,
    // La cadena puede arrancar por cualquier punta.
    norte = c.P[0].z > c.P.at(-1).z;
  assert.equal(q.s, norte ? 1 : -1);
  assert.ok(q.R > 95 && q.R < 150, "R " + q.R);
  assert.ok(Math.abs(q.giro - 1.2) < 0.25, "giro " + q.giro);
  assert.ok(q.v >= 50 && q.v <= 60);
  assert.ok(aconsejada(40) < aconsejada(150));
  assert.equal(corre(relevar(tramos([[0, 0], [0, -300], [3, -600]]), llano))[0].curvas.length, 0);
});
test("carteles: uno por mano, antes de la curva; tres seguidas, un camino sinuoso", () => {
  const [c] = corre(relevar(tramos(curva(90, 1)), llano)),
    l = carteles(c);
  assert.equal(l.length, 2);
  assert.deepEqual(l.map((q) => q.dir).sort(), [-1, 1]);
  // La misma curva: a la derecha para uno y a la izquierda para el otro.
  assert.equal(l[0].s, -l[1].s);
  for (const q of l) assert.ok(q.dir > 0 ? q.i < c.curvas[0].a : q.i > c.curvas[0].b);
  const eses = [[0, 200], [0, 100]];
  for (let k = 0; k <= 60; k++) eses.push([Math.sin(k / 6) * 25, -k * 9]);
  assert.ok(carteles(corre(relevar(tramos(eses), llano))[0]).some((q) => q.que === "sinuoso"));
});
test("chevrones: del lado de afuera y sólo en la curva cerrada", () => {
  const [c] = corre(relevar(tramos(curva(80, 1.4)), llano)),
    l = chevrones(c);
  assert.ok(l.length >= 4, l.length + "");
  for (const q of l) assert.equal(q.s, -c.curvas[0].s);
  assert.equal(chevrones(corre(relevar(tramos(curva(400, 0.6)), llano))[0]).length, 0);
});
test("guardarraíles: en el terraplén y en el acceso al puente, no en el llano; cortado por el camino que entra", () => {
  const recta = tramos([[0, 0], [0, -200], [0, -400]]),
    cadenas = corre(relevar(recta, llano)),
    pone = (suelo, libre = () => true) => corre(guardarrailes(cadenas, { suelo, libre }));
  assert.equal(pone(llano).length, 0);
  const barranco = (x) => (x > 4 ? -Math.min(9, (x - 4) * 0.9) : 0),
    r = pone(barranco);
  assert.equal(r.length, 1);
  assert.ok(r[0].puntos.every((q) => q.x > 3.35 + 0.8 && q.x < 5));
  assert.deepEqual(r[0].puntas, [true, true]);
  assert.equal(pone(barranco, (x, z) => Math.abs(z + 200) > 6).length, 2);
  const conPuente = corre(relevar(tramos([[0, 0], [0, -200], [0, -240], [0, -440]], (k) => (k === 1 ? { bridge: true } : {})), llano)),
    p = corre(guardarrailes(conPuente, { suelo: llano, libre: () => true }));
  assert.equal(p.length, 4);
  for (const q of p) assert.equal(q.puntas.filter(Boolean).length, 1);
});
test("pendiente: el cartel es del que baja", () => {
  const [c] = corre(relevar(tramos([[0, 0], [0, -200], [0, -700], [0, -900]]), (r, t) => {
      const z = r[1] + ((r[3] - r[1]) * t) / Math.hypot(r[2] - r[0], r[3] - r[1]);
      return -Math.max(0, Math.min(500, -z - 200)) * 0.07;
    })),
    [p] = pendientes(c.P);
  assert.ok(p.pct >= 6 && p.pct <= 7);
  const a = c.P[p.i],
    b = c.P[p.i + p.dir * 50];
  assert.ok(b.y < a.y - 5);
});
test("doble amarilla: en la curva sí, en la recta no", () => {
  const roads = tramos(curva(120, 1));
  sinPaso(corre(relevar(roads, llano)));
  assert.equal(noPasar(roads[0], 20), false);
  assert.ok(noPasar(roads[6], 3));
});
test("línea mixta: antes de la curva, la amarilla es del que llega; después, del que viene de frente", () => {
  const roads = tramos(curva(120, 1));
  sinPaso(corre(relevar(roads, llano)));
  const lados = roads.flatMap((r) => Array.from({ length: Math.floor(Math.hypot(r[2] - r[0], r[3] - r[1]) / 4) }, (_, k) => ladoMixto(r, k * 4 + 2))).filter(Boolean);
  assert.ok(lados.length > 10);
  assert.equal(lados[0], 1);
  assert.equal(lados.at(-1), -1);
  assert.equal(lados.slice(1).filter((x, k) => x !== lados[k]).length, 1);
});
test("dibujo: nada pisa la calzada, y lo que choca se ve", () => {
  const roads = tramos(curva(80, 1.4)),
    suelo = (x, z) => -Math.min(8, Math.max(0, Math.min(...roads.map((r) => closest(x, z, r).d)) - 4) * 0.9),
    cadenas = corre(prepararRutas({ roads, piso: llano })),
    metal = { t: [] },
    defensas = new Defensas(),
    group = new T.Group(),
    n = corre(rutasDetalle({ cadenas, suelo, inside: () => true, defensas, group, bioma: "selva", seed: 5, libre: (x, z, pad) => roads.every((r) => closest(x, z, r).d > r[4] / 2 + pad) }));
  assert.ok(n.barandas && n.chevrones && n.carteles, JSON.stringify(n));
  const pos = group.children[0].geometry.attributes.position.array;
  for (let k = 0; k < pos.length; k += 3) metal.t.push([pos[k], pos[k + 1], pos[k + 2]]);
  for (const p of metal.t) {
    assert.ok(p.every(Number.isFinite));
    assert.ok(roads.every((r) => closest(p[0], p[2], r).d > 3.35 + 0.15), "sobre la calzada: " + p);
  }
  for (const o of defensas.all) assert.ok(metal.t.some((p) => Math.hypot(p[0] - o[0], p[2] - o[1]) < 0.3), "choca donde no se ve");
  assert.equal(group.children.length, 1, "una sola malla nueva por tesela");
});
test("asfalto y borde: uv dentro de lo que entiende el sombreador de la calle", () => {
  const lote = { uv: [], n: 0, tri(a, b, c, col, uv) { this.n++; this.uv.push(...uv); } },
    pt = (t, o, h) => [o, h, -t];
  for (let t = 0; t < 120; t += 6) sobreAsfalto.pone(lote, pt, t, t + 6, 7, 2);
  for (let k = 1; k < lote.uv.length; k += 2) assert.ok(lote.uv[k] > 10 && lote.uv[k] < 50);
  bordeGastado(lote, pt, 0, 6, 1, 7, 0x877c65);
  assert.equal(lote.uv.length, lote.n * 6);
});
test("el borde de la ruta con banquina pavimentada va marcado aparte, y nunca como tierra arrastrada", () => {
  const uvDe = (suave) => {
      const uv = [];
      bordeGastado({ tri: (a, b, c, col, q) => uv.push(...q) }, (t, o, h) => [o, h, -t], 0, 6, 1, 7, 0x877c65, suave);
      return uv;
    },
    // La misma cuenta del sombreador (cuidado, en materialBorde), para que no se corran por separado.
    f = /step\((\.\d+),roadUV\.y-1\.-\(roadUV\.x\+(\.\d+)\)\*(\.\d+)\)/.exec(readFileSync(new URL("./rutas-detalle.js", import.meta.url), "utf8"));
  assert.ok(f, "cambió la cuenta del sombreador: rehacer esta prueba");
  for (const suave of [false, true]) {
    const uv = uvDe(suave);
    for (let k = 0; k < uv.length; k += 2) {
      assert.equal(uv[k + 1] - 1 - (uv[k] + +f[2]) * +f[3] >= +f[1], suave);
      assert.ok(uv[k + 1] >= 0.97 && uv[k + 1] < 2, "0,95 es la tierra arrastrada y de 1 a 2 es la banquina");
    }
  }
});
test("calidad: qué lleva el asfalto y hasta dónde se dibuja; el choque, siempre igual", () => {
  const nivel = (k) => {
    const g = ajustes(PERFILES[k]);
    return nivelDe({ ...g.detalle, limite: g.limite });
  };
  assert.deepEqual(["muybaja", "baja", "media", "alta", "ultra"].map(nivel), [0, 1, 2, 2, 2]);
  assert.ok(huellaDeRuta.indexOf("#ifdef RUTA_HUELLA") < huellaDeRuta.indexOf("#ifdef RUTA_GRIETAS"));

  const roads = tramos(curva(80, 1.4)),
    suelo = (x, z) => -Math.min(8, Math.max(0, Math.min(...roads.map((r) => closest(x, z, r).d)) - 4) * 0.9),
    defensas = new Defensas(),
    group = new T.Group();
  corre(rutasDetalle({ cadenas: corre(prepararRutas({ roads, piso: llano })), suelo, inside: () => true, defensas, group, bioma: "selva", seed: 5, libre: (x, z, pad) => roads.every((r) => closest(x, z, r).d > r[4] / 2 + pad) }));
  const m = group.children[0],
    I = m.geometry.index,
    pos = m.geometry.attributes.position,
    todo = I.count,
    choques = defensas.all.length,
    [x, z] = roads[0],
    puntos = () => new Set(I.array.slice(0, m.geometry.drawRange.count));
  recorta(m, x, z, 1e6);
  assert.equal(m.geometry.drawRange.count, todo);
  recorta(m, x, z, 100);
  const cerca = puntos();
  assert.ok(cerca.size && m.geometry.drawRange.count < todo);
  for (let k = 0; k < pos.count; k++) {
    const d = Math.hypot(pos.getX(k) - x, pos.getZ(k) - z);
    if (d < 90) assert.ok(cerca.has(k), "falta a " + d);
    if (d > 210) assert.ok(!cerca.has(k), "sobra a " + d);
  }
  recorta(m, 1e5, 0, 100);
  assert.equal(m.visible, false);
  assert.equal(defensas.all.length, choques);

  // El nivel, puesto antes de compilar: el primer cuadro no cambia nada (si no, la calle se compilaba dos veces).
  Object.assign(dibujo, ajustes(PERFILES.alta).detalle, { limite: PERFILES.alta.distancia });
  const c0 = new T.MeshLambertMaterial(),
    b0 = new T.MeshLambertMaterial();
  nivelInicial(c0, b0);
  assert.ok("RUTA_GRIETAS" in c0.defines && "BORDE_RUTA" in b0.defines);
  const v = [c0.version, b0.version];
  detalleDeRutas(0, 0, dibujo.limite, c0, b0);
  assert.deepEqual([c0.version, b0.version], v);
  detalleDeRutas(0, 0, (dibujo.limite = PERFILES.muybaja.distancia), c0, b0); // la prueba que sigue arranca de otro nivel

  // Los dos materiales: en Muy baja no queda ni la definición, y la franja del borde no se dibuja.
  const calle = new T.MeshLambertMaterial(),
    borde = new T.MeshLambertMaterial(),
    pone = (k) => (Object.assign(dibujo, ajustes(PERFILES[k]).detalle, { limite: PERFILES[k].distancia }), detalleDeRutas(0, 0, dibujo.limite, calle, borde));
  pone("alta");
  assert.ok("RUTA_GRIETAS" in calle.defines && borde.visible);
  pone("muybaja");
  assert.deepEqual(Object.keys(calle.defines), []);
  assert.equal(borde.visible, false);
  pone("baja");
  assert.deepEqual(Object.keys(calle.defines), ["RUTA_HUELLA"]);
  assert.ok(borde.visible);
});
