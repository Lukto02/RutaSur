// node --test opticas.test.js: las ópticas del auto propio, puestas donde el modelo las tiene.
import test from "node:test";
import assert from "node:assert/strict";
import { auto } from "../../survey/autos-nodo.mjs";
import { Luces, OPTICA, OPTICAS } from "./opticas.js";

const base = process.env.AUTOS || "public/autos/";
// Los triángulos con el atributo `n` prendido, en el plano x (sin signo), y.
const manchas = (g, n) => {
  const { position: p, [n]: a } = g.attributes,
    out = [];
  for (let i = 0; i < p.count; i += 3) if (a.getX(i) > 0.5) out.push([0, 1, 2].map((v) => [Math.abs(p.getX(i + v)), p.getY(i + v)]));
  return out;
};
const lado = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cae = (T, q) => T.some(([a, b, c]) => { const s = [lado(a, b, q), lado(b, c, q), lado(c, a, q)]; return s.every((v) => v >= -1e-5) || s.every((v) => v <= 1e-5); });
for (const [n, o] of Object.entries(OPTICAS))
  test(`${n}: la taza y la lámpara de freno caen en su óptica`, async () => {
    const { body } = await auto(n, { base }),
      faros = manchas(body, "head"),
      atras = manchas(body, "lamp");
    for (const [x, y] of o.tazas) assert.ok(cae(faros, [x, y]), `faro en ${x}, ${y}`);
    assert.ok(cae(atras, o.foco), `freno en ${o.foco}`);
  });
test("el guiño se pone al doblar despacio y se apaga al enderezar", () => {
  const L = new Luces(),
    anda = (s, q) => { let v = 0; for (let t = 0; t < s; t += 0.02) L.anda(0.02, q), (v = Math.max(v, OPTICA.luces.value.y - OPTICA.luces.value.x)); return v; };
  assert.equal(anda(2, { giro: 0.9, v: 25 }), 0, "a fondo en una curva no");
  assert.equal(anda(2, { giro: 0.9, v: 6 }), 1);
  anda(1, { giro: 0, v: 6 });
  assert.equal(anda(1, { giro: 0, v: 6 }), 0);
  assert.equal(anda(3, { giro: 0.9, v: 8, patina: true }), 0, "derrapando no");
  L.anda(0.02, { atras: true });
  assert.equal(OPTICA.luces.value.z, 1);
});
