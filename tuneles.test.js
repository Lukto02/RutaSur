import test from "node:test";
import assert from "node:assert/strict";
import { porArriba } from "./tuneles.js";
const tunel = (largo, cls = "trunk") => ({ p: { class: cls, brunnel: "tunnel", layer: -1 }, w: 8, path: [[0, 0], [largo, 0]] });
test("un túnel corto de ruta sigue por arriba, como calle común", () => {
  const [q] = porArriba([tunel(80)], [{ path: [[-50, 0], [0, 0]] }]);
  assert.equal(q.p.brunnel, undefined);
  assert.equal(q.p.layer, 0);
});
test("los largos, los de calle y los que cruza otra calle, no", () => {
  assert.equal(porArriba([tunel(900)], []).length, 0);
  assert.equal(porArriba([tunel(80, "minor")], []).length, 0);
  assert.equal(porArriba([tunel(80)], [{ path: [[40, -20], [40, 20]] }]).length, 0);
});
