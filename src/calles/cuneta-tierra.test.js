import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ZANJA } from "../terreno/relieve.js";
import { CORTES, fondo, zanja, zanjaDeTierra } from "./cuneta-tierra.js";

const lote = () => ({ t: [], tri(a, b, c, color, uv) { this.t.push({ p: [a, b, c], color, uv }); } });
const P = (t, o) => [t, 0, o];

test("los quiebres caen en los de la V que cava relieve.js", () => {
  for (const o of [0.3, 0.3 + ZANJA.w / 2, 0.3 + ZANJA.w]) assert.ok(CORTES.some((c) => Math.abs(c - o) < 1e-9), String(o));
  assert.ok(fondo(0.3 + ZANJA.w / 2) > 0.999);
  assert.equal(fondo(0), 0);
});
test("el paso del pasto al barro es continuo de faja a faja y vuelve a pasto en los bordes", () => {
  const l = lote();
  zanja(l, P, 0, 1.5, 1, 0x6d8448);
  assert.equal(l.t.length, 14); // siete fajas: la primera entra 0,8 m debajo de la calle, que ahí se deshace
  const por = new Map();
  for (const { p, uv } of l.t) p.forEach((q, k) => { const v = uv[k * 2 + 1]; assert.equal(por.get(q[2]) ?? v, v); por.set(q[2], v); });
  assert.deepEqual([por.get(0), por.get(1.4), por.get(3.1)], [-12, -13, -12]);
});
test("sin pozo queda todo pasto, y la faja que pisa otra calzada no va", () => {
  const l = lote();
  zanja(l, P, 0, 1.5, 0, 0x6d8448, 0, (o) => o > 0.85);
  assert.equal(l.t.length, 8);
  assert.ok(l.t.every(({ uv }) => uv.filter((_, k) => k % 2).every((v) => v === -12)));
});
test("la rama no se pisa con las otras de uv negativa (asfalto de ciudad, -20; pasto de aeropuerto, -7)", () => {
  assert.match(zanjaDeTierra, /roadUV\.y<-11\.&&roadUV\.y>-14\./);
});
test("la zanja de banquina verde no cae en la rama del pasto, que se elige por color y no la mezcla", () => {
  const world = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8"),
    rama = /\}else if\((d\.g>d\.r\*1\.2&&d\.g>d\.b\*1\.4[^{]*)\)\{/.exec(world),
    entra = (y) => new Function("d", "roadUV", "abs", "return " + rama[1])({ r: 0.15, g: 0.23, b: 0.06 }, { y }, Math.abs);
  for (const y of [-12, -12.5, -13]) assert.equal(entra(y), false, "uv.y " + y);
  for (const y of [0, -1, -7]) assert.equal(entra(y), true, "uv.y " + y);
});
test("al pie de un corte no trepa por la ladera, y entre pedazos la distancia es la misma", () => {
  const ladera = (t, o) => [t, o > 1 ? (o - 1) * (0.4 + 0.3 * t) : 0, o], // cada vez más empinada; en la RP 65, 0,4
    l = lote();
  zanja(l, ladera, 0, 1.5, 0, 0x6d8448);
  zanja(l, ladera, 1.5, 3, 0, 0x6d8448);
  const u = new Map();
  for (const { p, uv } of l.t)
    p.forEach((q, k) => {
      const clave = q[0] + "," + q[2];
      assert.equal(u.get(clave) ?? uv[k * 2], uv[k * 2], "un salto en la distancia es un corte recto a lo ancho");
      u.set(clave, uv[k * 2]);
    });
  // 4,1 es donde el sombreador ya no dibuja nada.
  for (const [clave, d] of u) if (ladera(...clave.split(",").map(Number))[1] > 0.05 + 0.12 * clave.split(",")[1] + 0.2) assert.ok(d >= 4.1 - 1e-6, clave + " " + d);
  // En el llano y con la zanja cavada, entera.
  const v = lote();
  zanja(v, (t, o) => [t, -0.7 * fondo(o), o], 0, 1.5, 1, 0x6d8448);
  assert.equal(v.t.length, 14);
  for (const { p, uv } of v.t) p.forEach((q, k) => assert.ok(Math.abs(uv[k * 2] - q[2] - 1) < 1e-9));
});
