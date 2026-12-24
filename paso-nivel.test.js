// El tren y los pasos a nivel (paso-nivel.js): avisa con tiempo, la barrera baja antes de que llegue, frena si el auto quedó en la vía.
import test from "node:test";
import assert from "node:assert/strict";
import { PasosNivel, TREN, brazo, enVia, recorrido, sinCartel, sonidoPaso } from "./paso-nivel.js";

const recta = (a, b, n = 20) => Array.from({ length: n + 1 }, (_, i) => [a + ((b - a) * i) / n, 0]);
const paso = () => ({
  x: 0, z: 0, barrera: true,
  brazos: [1, -1].map((d) => ({ x: 4 * d, z: 4 * d, y: 0, cara: 0, px: 4 * d, pz: 4.5 * d, lx: -d, lz: 0, len: 4, estorbo: { x: 2 * d, z: 4 * d, h: Math.PI / 2, half: 1.5, wid: 0.2, vx: 0, vz: 0 } })),
});
// La vía a lo largo de x en dos teselas; la calle, a lo largo de z.
const mundo = (q = paso()) => ({ q, ll: () => [-34.6, -58.5], height: () => 3, tiles: new Map([[0, { pasos: [q], barrio: { vias: [recta(-700, 60)] } }], [1, { barrio: { vias: [recta(60.5, 700)] } }]]) });
const auto = (z = 60, v = 0) => ({ x: 0, z, h: 0, vx: 0, vz: -v, lift: 0 });
const correr = (P, w, p, s, cada = () => {}) => {
  for (let t = 0; t < s; t += 1 / 60) {
    P.tick(1 / 60, { world: w, p });
    if (cada(t) === false) return t;
  }
  return s;
};
const listo = (w, p) => {
  const P = new PasosNivel({ random: () => 0.7 });
  P.proximo = 0;
  correr(P, w, p, 5, () => !P.tren);
  assert.ok(P.tren, "viene un tren");
  return P;
};
test("la vía sigue de una tesela a la otra, y una corta no trae tren", () => {
  const v = recorrido([recta(-700, 60), recta(60.5, 700)], 0, 1);
  assert.ok(v[0].s <= -400 && v.at(-1).s >= 400 && v.every((a, i) => !i || a.s > v[i - 1].s));
  assert.ok(Math.abs(enVia(v, 200).x - 200) < 1 && Math.abs(enVia(v, -200).x + 200) < 1);
  assert.equal(recorrido([recta(-60, 60)], 0, 0), null);
  // Un ramal que sale de costado no es la misma vía.
  assert.equal(recorrido([recta(-700, 30), Array.from({ length: 20 }, (_, i) => [30, i * 30])], 0, 0), null);
});
test("campanilla, barrera abajo antes de que llegue, el tránsito frena y todo se abre cuando pasó", () => {
  const w = mundo(), p = auto(), P = listo(w, p);
  let suena = null, abajo = null, llega = null, pasa = null, arriba = null, bocinas = 0, campanas = 0, salto = 0, antes = 0;
  correr(P, w, p, 90, (t) => {
    const T = P.tren, q = w.q;
    for (const e of P.eventos.splice(0)) e.t === "campana" ? campanas++ : bocinas++;
    salto = Math.max(salto, Math.abs(q.baja - antes));
    antes = q.baja;
    if (q.sonando) suena ??= t, assert.equal(P.estorbos.length, 2);
    if (q.baja === 1) abajo ??= t;
    if (T && T.s > q.enVia) llega ??= t;
    if (llega !== null && !q.sonando) pasa ??= t;
    if (pasa !== null && q.baja === 0) arriba ??= t;
  });
  assert.ok(suena < abajo && abajo < llega - 1 && llega < pasa && pasa < arriba, JSON.stringify({ suena, abajo, llega, pasa, arriba }));
  assert.ok(llega - suena > 9 && llega - suena < 16 && campanas > 20 && bocinas >= 1);
  assert.ok(salto < 0.01 && !P.tren && !P.estorbos.length && !P.coches.length);
});
test("los coches van enganchados, sobre la vía y siempre para adelante", () => {
  const w = mundo(), p = auto(), P = listo(w, p);
  let antes = null;
  correr(P, w, p, 30, () => {
    if (!P.tren) return;
    P.coches.forEach((c, k) => {
      assert.ok(Math.abs(c.z) < 0.01 && Math.abs(c.y - 3) < 0.01);
      if (k) assert.ok(Math.abs(Math.abs(c.x - P.coches[k - 1].x) - TREN.largo) < 0.05);
    });
    const x = P.coches[0].x;
    if (antes !== null) assert.ok((x - antes) * Math.sin(P.coches[0].h) >= -1e-6);
    antes = x;
  });
});
test("con el auto parado en la vía, frena antes y espera", () => {
  const w = mundo(), p = auto(), P = listo(w, p);
  correr(P, w, p, 6);
  Object.assign(p, { z: 0.5 });
  let bocina = 0;
  correr(P, w, p, 60, () => void (bocina += P.eventos.splice(0).filter((e) => e.t === "bocina").length));
  assert.ok(P.tren && P.tren.vel < 0.2, "parado: " + P.tren?.vel);
  assert.ok(P.tren.s < P.tren.via.at(-1).s && Math.abs(P.coches[0].x) - TREN.largo / 2 > 2 && bocina > 2);
  p.z = 60;
  correr(P, w, p, 40);
  assert.ok(!P.tren || P.tren.vel > 3, "sigue");
});
test("la barrera es sólida despacio y se rompe rápido; el tren, sólido siempre", () => {
  const w = mundo(), p = auto(), P = listo(w, p);
  correr(P, w, p, 60, () => w.q.baja < 1 || P.coches[1].visible === false);
  Object.assign(p, { x: 2, z: 9, vz: -2 });
  P.solidos(p);
  p.z = 5.5;
  assert.ok(P.solidos(p).some((c) => c[4] < 0.1 && c[1] === 4));
  Object.assign(p, { vz: -14 });
  P.solidos(p);
  assert.ok(w.q.brazos.some((b) => b.roto) && P.eventos.some((e) => e.t === "barrera"));
});
test("la barrera que baja arriba del auto no lo empuja, y el que quedó adentro sale", () => {
  const w = mundo(), p = auto(), P = listo(w, p), [b] = w.q.brazos;
  // Parado justo abajo del brazo cuando termina de bajar.
  correr(P, w, p, 60, () => {
    if (w.q.baja > 0.3) Object.assign(p, { x: 2, z: 4.6, vz: 0 });
    const cerca = P.solidos(p).filter((c) => c[4] < 0.1 && Math.abs(c[1] - 4) < 0.1);
    assert.equal(cerca.length, 0, "lo empuja a los " + w.q.baja);
    return w.q.baja < 1;
  });
  for (let k = 0; k < 60; k++) P.solidos(p), P.tick(1 / 60, { world: w, p });
  assert.ok(b.cede > 0.9, "queda apoyada");
  // Sobre la vía: marcha atrás por donde vino, despacio, sin chocar ni romperla.
  Object.assign(p, { x: 2, z: 0, vz: 1.5 });
  for (; p.z < 12; p.z += 0.03) {
    P.tick(1 / 60, { world: w, p });
    if (p.z < 4) assert.ok(!P.solidos(p).some((c) => c[4] < 0.1 && c[1] > 0), "encerrado en z=" + p.z);
    else P.solidos(p);
  }
  assert.ok(!b.roto && b.cede < 0.1);
});
test("el brazo baja sin saltos y llega", () => {
  assert.equal(brazo(0), 0);
  assert.ok(Math.abs(brazo(1) - 1) < 1e-9);
  for (let i = 0; i < 200; i++) assert.ok(Math.abs(brazo((i + 1) / 200) - brazo(i / 200)) < 0.012);
  const c = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
  assert.ok(sonidoPaso({ t: "campana", x: 5, z: 0, k: 0 }, c).pan > 0);
});
test("una calle sin paso marcado: el tránsito espera igual, de los dos lados; un puente no", () => {
  const via = recorrido([recta(-700, 700)], 0, 0),
    e = (x, o = {}) => ({ ax: x, az: 50, ux: 0, uz: -1, len: 100, w: 8, ...o }),
    calles = [e(0), e(100), e(200, { high: true }), e(300, { len: 30 })],
    r = sinCartel(via, { near: (x, z, d) => new Set(calles.filter((c) => Math.abs(c.ax - x) < d)) }, [{ x: 0, z: 0 }]);
  assert.equal(r.length, 1);
  assert.ok(Math.abs(r[0].s - 100) < 0.01);
  // Yendo hacia -z (uz = -1) la mano derecha es +x, y la traba queda antes de la vía.
  const [a, b] = r[0].trabas;
  assert.ok(a.x > 101 && a.z > 4 && b.x < 99 && b.z < -4);
});
