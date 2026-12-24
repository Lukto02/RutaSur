import assert from "node:assert/strict";
import test from "node:test";
import { Persecucion, resorte, haciaDondeVa } from "./persecucion.js";

// Un auto en curva pareja: v m/s, r rad/s, b = ángulo de derrape (hacia dónde va respecto de la trompa).
const curva = (P, seg, { v = 15, r = 0, b = 0, dt = 1 / 60, h = 0, cada } = {}) => {
  let o;
  for (let t = 0; t < seg; t += dt) {
    h += r * dt;
    o = P.step(dt, { h, vx: v * Math.sin(h + b), vz: -v * Math.cos(h + b), y: 0 });
    cada?.(o, h);
  }
  return { o, h };
};

test("resorte: no rebota y da lo mismo a 30 que a 144 cuadros", () => {
  const corre = (fps) => {
    const s = { x: 0, v: 0 };
    for (let i = 0; i < fps; i++) (resorte(s, 1, 5, 1 / fps), assert.ok(s.x <= 1));
    return s.x;
  };
  assert.ok(Math.abs(corre(30) - corre(144)) < 1e-9);
  assert.ok(corre(60) > 0.95);
});

test("en una curva muestra el costado y no se queda atrás", () => {
  const P = new Persecucion(),
    { o, h } = curva(P, 3, { v: 14, r: 0.6 });
  const atras = h - o.giro;
  assert.ok(atras > 0.1 && atras < 0.35, "atrás " + atras);
  assert.ok(o.mira > o.giro && o.mira < h);
  assert.ok(o.rolido < -0.01 && o.rolido > -0.036, "se inclina hacia adentro");
  // Derecho otra vez: vuelve atrás del auto en un segundo y medio, sin pasarse.
  let pasado = 0;
  const f = curva(P, 1.5, { v: 14, h, cada: (q) => (pasado = Math.max(pasado, q.giro - h)) });
  assert.ok(Math.abs(f.h - f.o.giro) < 0.02 && pasado < 0.02);
});

test("de costado mira hacia donde va; en un trompo no pega saltos", () => {
  const { o } = curva(new Persecucion(), 2, { v: 16, b: 0.6 });
  assert.ok(o.giro > 0.25 && o.giro < 0.5, "giro " + o.giro);
  // Trompo: el auto da dos vueltas en 3 s y sigue yendo derecho.
  const P = new Persecucion();
  let antes = null,
    salto = 0;
  for (let i = 0; i < 180; i++) {
    const q = P.step(1 / 60, { h: (i / 180) * 4 * Math.PI, vx: 0, vz: -15, y: 0 });
    if (antes !== null) salto = Math.max(salto, Math.abs(q.giro - antes));
    antes = q.giro;
  }
  assert.ok(salto < 0.12, "salto por cuadro " + salto);
  assert.ok(Math.abs(haciaDondeVa(0, 0, 10)) < 1e-9, "marcha atrás derecho: no gira");
});

test("rápido se aleja y abre el campo; al frenar se acerca", () => {
  const P = new Persecucion(),
    quieto = P.step(1 / 60, { h: 0, vx: 0, vz: 0, y: 0 });
  const rapido = curva(P, 3, { v: 45 }).o;
  assert.ok(rapido.back > quieto.back + 0.6 && rapido.fov > quieto.fov + 9);
  let v = 45,
    min = 99;
  for (let i = 0; i < 90; i++) min = Math.min(min, P.step(1 / 60, { h: 0, vx: 0, vz: -(v -= 8 / 60), y: 0 }).back);
  assert.ok(min < rapido.back - 0.25);
});

test("un choque, un salto de lugar o un cuadro largo no la vuelven loca", () => {
  const P = new Persecucion();
  curva(P, 2, { v: 30 });
  for (let i = 0; i < 60; i++) {
    const o = P.step(i % 7 ? 1 / 60 : 0.6, { h: 0, vx: 0, vz: 0, y: i > 30 ? 80 : 0, grade: 3 });
    for (const n of [o.giro, o.back, o.high, o.fov, o.y]) assert.ok(Number.isFinite(n));
    assert.ok(o.back > 4.8 && o.back < 8.2 && o.fov > 54 && o.fov < 78);
  }
  assert.equal(P.step(0, { h: 0, vx: 0, vz: 0, y: 80 }).y > 79.9, true);
});
