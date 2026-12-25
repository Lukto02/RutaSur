import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { dobleFaz } from "./cartel.js";

test("el cartel de parada se lee derecho de los dos lados", () => {
  const m = new T.Mesh(dobleFaz(0.6, 0.9), new T.MeshBasicMaterial({ side: T.FrontSide }));
  for (const lado of [1, -1]) {
    // Quien mira desde +z tiene la derecha en +x; desde -z, en -x. Hacia su derecha la textura tiene que avanzar.
    const u = (x) => new T.Raycaster(new T.Vector3(x, 0, 2 * lado), new T.Vector3(0, 0, -lado)).intersectObject(m)[0]?.uv.x;
    const izquierda = u(-0.2 * lado), derecha = u(0.2 * lado);
    assert.ok(izquierda !== undefined && derecha !== undefined, `sin cara del lado ${lado}`);
    assert.ok(derecha > izquierda, `en espejo del lado ${lado}`);
  }
});
