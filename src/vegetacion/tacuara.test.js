import test from "node:test";
import assert from "node:assert/strict";
import { canas } from "./tacuara.js";

test("la mata de tacuara nace angosta, se abre arriba y las puntas cuelgan", () => {
  let s = 3;
  const lista = canas(() => (s = (s * 16807) % 2147483647) / 2147483647),
    ancho = (y) => {
      const x = lista.flatMap((c) => c.filter((p) => Math.abs(p[1] - y) < 0.06).map((p) => p[0]));
      return Math.max(...x) - Math.min(...x);
    };
  // La de antes (una mata de pasto estirada) era un cono: ancha abajo y en punta arriba.
  assert.ok(ancho(0.6) > 1.8 * ancho(0.05), `${ancho(0.05).toFixed(2)} al pie, ${ancho(0.6).toFixed(2)} arriba`);
  const cuelgan = lista.filter((c) => c.at(-1)[1] < Math.max(...c.map((p) => p[1])) - 0.02).length;
  assert.ok(cuelgan > lista.length / 2, `${cuelgan} de ${lista.length}`);
});
