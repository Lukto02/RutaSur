import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// `stepped` sale del texto: world.js entero arma texturas y lienzos al cargarse.
const texto = readFileSync(new URL("./world.js", import.meta.url), "utf8").replaceAll("\r", ""),
  desde = texto.indexOf("export async function stepped("),
  stepped = new Function("performance", `const PAVE_MS = ${texto.match(/const PAVE_MS = (\d+)/)[1]};\nreturn ${texto.slice(desde + 7, texto.indexOf("\n}\n", desde) + 2)}`);

test("el armado de una tesela suelta el hilo aunque cada paso sea largo, y devuelve lo mismo", async () => {
  let hora = 0, corrido = 0, peor = 0, pausas = 0;
  const corre = stepped({ now: () => hora });
  function* cuadras() {
    for (let k = 0; k < 40; k++) (hora += 5), (peor = Math.max(peor, (corrido += 5))), yield;
    return "listo";
  }
  const r = await corre(cuadras(), async () => ((corrido = 0), (hora += 16), pausas++));
  assert.equal(r.value, "listo");
  assert.equal(r.paused, 16 * pausas);
  assert.ok(peor <= 10, `${peor} ms seguidos con pasos de 5`);
});
