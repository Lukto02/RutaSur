import { test } from "node:test";
import assert from "node:assert/strict";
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
  assert.equal(l.t.length, 12);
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
