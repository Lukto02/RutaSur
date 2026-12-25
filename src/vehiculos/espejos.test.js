// Los espejos dibujan la escena con otra lista de objetos (espejos.js): las luces tienen que ser las mismas que en el cuadro.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Espejos } from "./espejos.js";

test("en el espejo entran todas las luces prendidas, también la del auto propio, y el auto no", () => {
  const scene = new T.Scene(), auto = new T.Group(), chapa = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()), faro = new T.SpotLight(), apagada = new T.PointLight(),
    casa = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  casa.position.z = 12;
  apagada.visible = false;
  auto.add(chapa, faro, faro.target);
  scene.add(new T.HemisphereLight(), new T.DirectionalLight(), apagada, auto, casa);
  scene.updateMatrixWorld(true);
  for (const m of [chapa, casa]) m.geometry.computeBoundingSphere();
  const E = new Espejos(null, scene);
  E.junta(new T.Vector3(), new T.Vector3(0, 0, 1), [auto]);
  const luces = [];
  scene.traverseVisible((o) => o.isLight && luces.push(o));
  assert.deepEqual(new Set(E.lista.filter((o) => o.isLight)), new Set(luces));
  assert.ok(E.lista.includes(casa) && !E.lista.includes(chapa));
});
