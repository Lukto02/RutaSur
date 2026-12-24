import test from "node:test";
import assert from "node:assert/strict";
import { pedir } from "./pedir.js";
const red = (...pasos) => {
  const f = async () => {
    const p = pasos[Math.min(f.n++, pasos.length - 1)];
    if (p === "corte") throw new TypeError("Failed to fetch");
    return new Response("hola", { status: p });
  };
  f.n = 0;
  return f;
};
test("se repone de un corte y de un 503", async () => {
  const traer = red("corte", 503, 200);
  assert.equal(await (await pedir("x", { traer, pausa: 1 })).text(), "hola");
  assert.equal(traer.n, 3);
});
test("un 404 no se repite, y sin red termina avisando", async () => {
  const no = red(404), nada = red("corte");
  await assert.rejects(pedir("x", { traer: no, pausa: 1 }), /404/);
  assert.equal(no.n, 1);
  await assert.rejects(pedir("x", { traer: nada, pausa: 1 }), /fetch/);
  assert.equal(nada.n, 3);
});
