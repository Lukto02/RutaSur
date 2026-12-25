import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { espera, ESPERAS, pideDem } from "./dem.js";

test("si el relieve no baja no se guarda la falla: la próxima vez se pide de nuevo", async () => {
  const m = new Map();
  let veces = 0;
  const baja = async () => { if (++veces < 3) throw Error("503"); return { h: [1], n: 1 }; };
  const [a, b] = await Promise.all([pideDem(m, "1,1", baja), pideDem(m, "1,1", baja)]);
  assert.ok(a === null && b === null && veces === 1, "dos teselas a la vez, un solo pedido");
  assert.equal(await pideDem(m, "1,1", baja), null);
  assert.equal((await pideDem(m, "1,1", baja)).n, 1);
  await pideDem(m, "1,1", baja);
  assert.equal(veces, 3, "lo que bajó sí se guarda");
});
test("al llegar se insiste: un corte de 20 s no deja al jugador afuera", async () => {
  let reloj = 0;
  const avisos = [], dormir = async (ms) => void (reloj += ms),
    d = await pideDem(new Map(), "1,1", async () => { if (reloj < 20000) throw Error("503"); return { n: 1 }; }, { esperas: ESPERAS, dormir, avisa: (k) => avisos.push(k) });
  assert.equal(d.n, 1);
  assert.deepEqual(avisos, [1, 2, 3]);
  assert.ok(reloj <= 30000, "y no más de medio minuto si no vuelve");
});
test("la espera entre reintentos crece y tiene tope", () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(espera), [5000, 10000, 20000, 40000, 40000]);
});
test("una tesela sin relieve falla y se reintenta, no sale plana a altura 0", () => {
  const w = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8");
  assert.match(w, /if \(dem === null && !llano\) throw Error/);
  assert.doesNotMatch(w, /demTile\([^)]*\)\.catch\(\(\) => null\)/);
});
