// La lámina del instrumental: se dibuja entera para los ocho (ningún número raro llega al lienzo, que tira un error y corta el cuadro).
import test from "node:test";
import assert from "node:assert/strict";
import { angulo, dibuja, ICONOS, LUGAR } from "./lamina.js";
import { TABLEROS } from "./tableros.js";

test("cada lámina se dibuja sin pasarle al lienzo nada que no sea un número", () => {
  for (const [n, E] of Object.entries(TABLEROS)) {
    let cuantos = 0;
    const g = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : (...a) => { for (const x of a) assert.ok(typeof x !== "number" || Number.isFinite(x), `${n}: ${String(k)}(${a})`), cuantos++; return { addColorStop() {} }; }),
      set: (o, k, v) => (assert.ok(typeof v !== "number" || Number.isFinite(v), `${n}: ${String(k)}`), (o[k] = v), true),
    });
    dibuja(g, E.lamina);
    assert.ok(cuantos > 500, `${n}: ${cuantos}`);
  }
});
test("los relojes no se pisan ni se salen del cuadro, y las agujas apuntan a relojes que están", () => {
  for (const [n, E] of Object.entries(TABLEROS)) {
    const R = E.lamina.relojes, { w, h } = E.cuadro;
    for (const [i, q] of R.entries()) {
      assert.ok(Math.abs(q.x) + q.r <= w / 2 + 0.002 && Math.abs(q.y) + q.r <= h / 2 + 0.002, `${n}: el ${i} se sale`);
      for (const o of R.slice(i + 1)) assert.ok(Math.hypot(q.x - o.x, q.y - o.y) > 0.97 * (q.r + o.r), `${n}: se pisan`);
    }
    for (const [que, k] of E.agujas) assert.ok(R[k] && (que === "n" || R[k].q === que), `${n}: la aguja ${que}`);
    const v = R.find((q) => q.q === "v");
    if (v) assert.ok(angulo(v, 0) > angulo(v, 0.5) && angulo(v, 0.5) > angulo(v, 1), "va como las agujas del reloj");
    // Sin marca: ningún instrumental lleva texto que no sea de la escala.
    assert.ok(!/fiat|renault|peugeot|toyota|volks|citro/i.test(JSON.stringify(E.lamina)), n);
  }
  for (const [u0, v0, u1, v1] of [...Object.values(ICONOS), ...Object.values(LUGAR).filter(Array.isArray)]) assert.ok(u0 < u1 && v0 < v1 && u0 >= 0 && v1 <= 1);
});
