// Lo del rally que se puede probar sin navegador (rally-pantalla.js): qué voz elige y dónde van los arcos.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Rally } from "./rally.js";
import { Copilot, Gates, gate, pickVoice } from "./rally-pantalla.js";

const V = (lang, localService = true) => ({ lang, localService });
test("la voz: la de acá si está, cualquiera en castellano si no, y ninguna en otro idioma", () => {
  assert.equal(pickVoice([V("en-US"), V("es-ES"), V("es-AR", false), V("es-MX")]).lang, "es-AR");
  assert.equal(pickVoice([V("en-US"), V("es-ES"), V("es_MX")])?.lang, "es_MX");
  assert.equal(pickVoice([V("en-US"), V("est-EE"), V("pt-BR")]), null);
  // Sin castellano, o sin speechSynthesis, no dice nada y no falla.
  let said = 0;
  const c = new Copilot({ getVoices: () => [V("en-US")], speak: () => said++, cancel() {}, speaking: false });
  c.say("derecha 4");
  assert.equal(said, 0);
  new Copilot(null).say("derecha 4", { urgent: true });
  new Copilot(null).hush();
});
test("los arcos: sobre la línea, atravesados al camino y con los postes afuera", () => {
  const s = JSON.parse(readFileSync(new URL("../../public/rally/pintos.json", import.meta.url), "utf8")),
    rally = new Rally({ stages: [s] }),
    N = 1e5,
    world = { ll: (x, z) => [Math.atan(Math.sinh(-0.58 - z / N)) * (180 / Math.PI), -64.5 + x / N], height: () => 700, tile: () => ({}), nearest: () => ({ lift: 0 }) },
    scene = new T.Scene(), gates = new Gates(scene);
  gates.update(rally, world, { x: 0, z: 0 });
  assert.equal(gates.root.children.length, 0, "sin puntos todavía");
  rally.sync(world);
  const at = rally.pointAt(rally.stages[0], rally.stages[0].start);
  gates.update(rally, world, { x: at.x, z: at.z });
  const [start, end] = gates.root.children;
  assert.ok(start.visible && Math.hypot(start.position.x - at.x, start.position.z - at.z) < 1e-6 && start.position.y === 700);
  assert.ok(end);
  scene.updateMatrixWorld(true);
  const [a, b] = start.children.slice(0, 2).map((m) => new T.Vector3().setFromMatrixPosition(m.matrixWorld)),
    across = new T.Vector3().subVectors(b, a);
  assert.ok(Math.abs(across.x * Math.sin(at.h) - across.z * Math.cos(at.h)) < 1e-6, "no está atravesado");
  assert.ok(across.length() > s.width + 2);
  // Lejos de todo, se sacan.
  rally.cancel();
  gates.update(rally, world, { x: at.x + 9000, z: at.z });
  assert.equal(gates.root.children.length, 0);
  assert.ok(new T.Box3().setFromObject(gate(6, 0xff0000, "X")).max.y > 5);
});
