import test from "node:test";
import assert from "node:assert/strict";
import { altos, asomar, brazo, esPared, seguir } from "./camara.js";
test("la cámara queda de este lado de la pared, con aire", () => {
  const pared = [[-20, 5, 20, 5, 0.15]];
  assert.equal(brazo(0, 0, 0, 4, pared), 1); // no llega
  const k = brazo(0, 0, 0, 8, pared);
  assert.ok(Math.abs(k * 8 - 4.65) < 0.01, "a " + k * 8);
  assert.equal(brazo(0, 0, 0, -8, pared), 1); // para el otro lado
});
test("una esquina que roza el costado de la imagen también cuenta", () => {
  assert.ok(brazo(0, 0, 0, 8, [[0.2, 6, 5, 6, 0.15]]) < 0.75);
  assert.equal(brazo(0, 0, 0, 8, [[1.5, 6, 5, 6, 0.15]]), 1);
});
test("postes, árboles y autos no acortan; se acorta rápido y se estira despacio", () => {
  assert.ok(!esPared([0, 0, 0, 0, 0.1]) && !esPared([0, 0, 3, 0, 0.8]) && !esPared([0, 0, 3, 0, 0.1, {}]) && esPared([0, 0, 6, 0, 0.1]));
  assert.ok(seguir(1, 0.4, 0.1) < 0.5 && seguir(0.4, 1, 0.1) < 0.55);
});

test("un camión atrás tapa como una pared; un auto, uno de otro nivel o el que te aplasta, no", () => {
  const camion = { x: 0, z: 9, h: 0, len: 10, shape: { A: 5, W: 1.25 } };
  const k = brazo(0, 0, 0, 8, altos([camion], 0, 0, 9));
  assert.ok(k * 8 < 3.7 && k * 8 > 3.4, "a " + k * 8);
  assert.equal(altos([{ ...camion, len: 4.5 }], 0, 0, 9).length, 0);
  assert.equal(altos([{ ...camion, lift: 6 }], 0, 0, 9).length, 0);
  assert.equal(altos([{ ...camion, z: 0 }], 0, 0, 9).length, 0);
  // Girado 90°: el costado queda a 1,25 m del eje.
  assert.ok(Math.abs(brazo(0, 0, 0, 12, altos([{ ...camion, h: Math.PI / 2 }], 0, 0, 13)) * 12 - 7.4) < 0.05);
});
test("la cámara sube lo justo para ver por arriba de una loma, con tope", () => {
  assert.equal(asomar(1.2, 2.7, () => 0), 0);
  const sube = asomar(1.2, 2.7, (t) => (t === 0.5 ? 2 : 0));
  assert.ok(Math.abs(1.2 + (2.7 + sube - 1.2) * 0.5 - 2.35) < 1e-9);
  assert.equal(asomar(1.2, 2.7, () => 50), 5);
});

test("al cambiar de cámara va de una a otra sin saltos, también a la aérea y con el auto andando", async () => {
  const { Enlace } = await import("./camara.js"),
    E = new Enlace(),
    auto = { x: 100, y: 5, z: -40, h: 0.7 },
    s = Math.sin(auto.h / 2),
    poses = { capo: [0.3, 1.2, -1], atras: [0, 2.2, 6.5], aerea: [0, 95, 30] };
  let antes = null, mayor = 0, unidas = 0;
  for (const [cual, seg] of [["atras", 0.5], ["capo", 1], ["aerea", 2], ["atras", 0.3], ["capo", 1.5]])
    for (let t = 0; t < seg; t += 1 / 60) {
      auto.x += 0.3;
      const [x, y, z] = poses[cual], c = Math.cos(auto.h), k = Math.sin(auto.h),
        cam = { pos: [auto.x + x * c - z * k, auto.y + y, auto.z + x * k + z * c], q: [0, -s, 0, Math.cos(auto.h / 2)], fov: 60 },
        r = E.paso(1 / 60, cual, auto, cam);
      const q = (r || cam).pos, loc = [q[0] - auto.x, q[1] - auto.y, q[2] - auto.z];
      if (r) unidas++;
      if (antes) mayor = Math.max(mayor, Math.hypot(...loc.map((v, i) => v - antes[i])) / Math.max(1, Math.abs(loc[1]) / 8));
      antes = loc;
    }
  assert.ok(mayor < 0.85, "salto " + mayor);
  assert.ok(unidas > 100);
  // Manejando, sin cambiar de cámara, no toca nada.
  for (let k = 0; k < 90; k++) assert.equal(E.paso(1 / 60, "capo", auto, { pos: [auto.x, 6, auto.z], q: [0, 0, 0, 1], fov: 60 }) === null, true);
});
test("mirar atrás: gira en unas décimas, llega y vuelve sin pasarse", async () => {
  const { darVuelta } = await import("./camara.js"),
    s = { x: 0, v: 0 };
  let paso = 0, antes = 0, t90 = null;
  for (let t = 0; t < 1; t += 1 / 60) {
    darVuelta(s, true, 1 / 60);
    paso = Math.max(paso, Math.abs(s.x - antes));
    antes = s.x;
    if (s.x > 0.9) t90 ??= t;
  }
  assert.ok(s.x === 1 && t90 > 0.15 && t90 < 0.4 && paso < 0.12, JSON.stringify([s, t90, paso]));
  for (let t = 0; t < 1; t += 1 / 60) assert.ok(darVuelta(s, false, 1 / 60) >= -1e-9);
  assert.equal(s.x, 0);
});
