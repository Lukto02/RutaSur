import test from "node:test";
import assert from "node:assert/strict";
import { tonos } from "./tono-asfalto.js";
const clave = (x, z) => Math.round(x) + "," + Math.round(z), azul = (c) => c & 255;
function red(roads) {
  const ends = new Map();
  for (const r of roads) for (const k of [clave(r[0], r[1]), clave(r[2], r[3])]) ends.set(k, [...(ends.get(k) || []), r]);
  return tonos(roads, ends, clave, 0x454950, 0x454965);
}
test("la autopista arranca del tono de la avenida y se oscurece sin escalones", () => {
  const av = [-100, 0, 0, 0, 14, "primary"], a1 = [0, 0, 60, 0, 14, "motorway"], a2 = [60, 0, 400, 0, 14, "motorway"], t = red([av, a1, a2]);
  assert.equal(t.tramo(av, 50), 0x454950);
  assert.equal(t.nudo(0, 0), 0x454950);
  assert.equal(t.tramo(a1, 0), 0x454950);
  assert.equal(t.tramo(a1, 60), t.tramo(a2, 0));
  assert.equal(t.tramo(a2, 200), 0x454965);
  let antes = 0x50;
  for (let s = 0; s < 340; s += 6) { const b = azul(t.tramo(a2, s)); assert.ok(b >= antes && b - antes <= (s ? 2 : 21)); antes = b; }
});
test("un viaducto que cruza sin nudo, o que sólo toca un camino de tierra, sigue oscuro", () => {
  const via = [0, -50, 0, 50, 14, "motorway"], abajo = [-50, 0, 50, 0, 10, "primary"], tierra = Object.assign([0, 50, 80, 50, 6, "minor"], { dirt: true });
  const t = red([via, abajo, tierra]);
  assert.equal(t.tramo(via, 50), 0x454965);
  assert.equal(t.nudo(0, 50), 0x454965);
});
