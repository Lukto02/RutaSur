// Las líneas que cuentan lo que el juego tiene (pistas.js).
import test from "node:test";
import assert from "node:assert/strict";
import { PISTAS, Pistas } from "./pistas.js";

const base = { v: 10, tranquilo: true, mando: false, taller: Infinity, caja: "automatica", conductores: "argentinos" };
const corre = (p, s, c = base) => {
  const out = [];
  for (let t = 0; t < s; t += 0.1) {
    const q = p.tick(0.1, c);
    if (q) out.push([t, q]);
  }
  return out;
};
test("pistas: de a una, separadas y cada una una sola vez", () => {
  const p = new Pistas(),
    l = corre(p, 3600, { ...base, taller: 300, noche: true });
  assert.ok(l[0][0] > 30, "salió a los " + l[0][0]);
  for (let i = 1; i < l.length; i++) assert.ok(l[i][0] - l[i - 1][0] > 70);
  assert.equal(new Set(l.map((q) => q[1])).size, l.length);
  assert.equal(l.length, PISTAS.length - 1); // la de las balizas es parado
});
test("pistas: nada mientras te persiguen, y lo ya encontrado no se cuenta", () => {
  assert.equal(corre(new Pistas(), 600, { ...base, tranquilo: false }).length, 0);
  let guardado = [];
  const p = new Pistas([], (l) => (guardado = l));
  corre(p, 1, { ...base, caja: "manual", cambioCamara: true });
  assert.deepEqual(guardado.sort(), ["caja", "camara"]);
  assert.ok(!corre(p, 3600).some(([, q]) => /Caja|Cámara/.test(q)));
  assert.equal(corre(new Pistas(PISTAS.map((q) => q.id)), 3600).length, 0);
});
test("pistas: con el joystick no se nombran teclas que no tiene", () => {
  const p = new Pistas(),
    c = { ...base, mando: true };
  const l = [...corre(p, 50, c), ...corre(p, 90, c), ...corre(p, 20, { ...c, v: 0 })].map((q) => q[1]);
  assert.ok(l.some((q) => /Con Y/.test(q)) && !l.some((q) => /con U/.test(q)), l.join());
});
test("pistas: cortas y en el formato de los avisos", () => {
  for (const { texto } of PISTAS) for (const t of texto) if (t) assert.ok(t.length < 82 && t.split(" · ").length === 2, t);
});
