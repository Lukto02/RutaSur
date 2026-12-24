// Los agentes a pie (agentes.js): se bajan, llegan a la ventanilla sin atravesar autos, se apartan cuando arrancás y se vuelven.
import test from "node:test";
import assert from "node:assert/strict";
import { Detencion, agente, andar, gesto } from "./agentes.js";
import { Gente, POSE } from "../gente/gente.js";

const gente = () => {
  let s = 7;
  const g = new Gente({ random: () => (s = (s * 16807) % 2147483647) / 2147483647 });
  g.mundo = { height: () => 0 };
  g.grados = 20;
  g.lluvia = 0;
  return g;
};
const adentro = (a, c, A, W) => {
  const s = Math.sin(c.h), k = -Math.cos(c.h), dx = a.x - c.x, dz = a.z - c.z;
  return Math.abs(dx * s + dz * k) < A && Math.abs(-dx * k + dz * s) < W;
};
test("camina hasta el punto, sin pasarse, y queda quieto mirando adonde se le pide", () => {
  const g = gente(), a = agente(g, 0, 0, 0);
  assert.equal(g.list.length, 0);
  let antes = 0, salto = 0;
  for (let t = 0; t < 8; t += 1 / 60) {
    andar(a, 5, -2, 1 / 60, { vel: 1.6, hq: 1 });
    salto = Math.max(salto, Math.abs(a.v - antes));
    antes = a.v;
  }
  assert.ok(Math.hypot(a.x - 5, a.z + 2) < 0.05 && a.v === 0 && a.va === 0 && Math.abs(a.h - 1) < 0.05 && salto < 0.5, JSON.stringify([a.x, a.z, a.v, a.h, salto]));
  for (let k = 0; k < 60; k++) gesto(a, POSE.alto, 1 / 60);
  assert.ok(a.pose === POSE.alto && a.gesto === 1);
  let min = 1;
  for (let k = 0; k < 60; k++) gesto(a, POSE.pase, 1 / 60), (min = Math.min(min, a.gesto));
  assert.ok(a.pose === POSE.pase && min < 0.1, "cambia de pose pasando por cero");
});
for (const [nombre, c] of [["atrás", { x: 0.5, z: 7, h: 0 }], ["cruzado adelante", { x: 1, z: -5.5, h: 1.4 }], ["al costado derecho", { x: 3.2, z: 0.5, h: 0.2 }], ["de frente", { x: -2.6, z: -4, h: 3 }], ["pegado y torcido", { x: 0.9, z: 5.1, h: -0.35 }], ["pegado, del otro lado", { x: -0.9, z: 5, h: 0.4 }], ["encima de la ventanilla", { x: -2.1, z: 1.4, h: 0.3 }]])
  test("detención con el patrullero " + nombre, () => {
    const g = gente(),
      p = { x: 0, z: 0, h: 0, vx: 0, vz: 0, spec: { len: 4.4, track: 1.5 } },
      cop = { cop: true, half: 2.2, shape: { W: 0.9 }, v: 0, ...c },
      police = { held: 3.5, city: { cars: [cop] } },
      D = new Detencion();
    let llego = false, choca = 0, lejos = 0, ax = null, desde = 0, abrio = 0, puertas = 0, ka = 0;
    for (let t = 0; t < 40; t += 1 / 60) {
      police.held = Math.max(0, police.held - 1 / 60);
      if (police.held === 0 && t > 7) (p.vz = -Math.min(9, (t - 7) * 3)), (p.z += p.vz / 60);
      D.tick(1 / 60, { p, police, gente: g, y: () => 0 });
      if (D.puerta) (abrio = Math.max(abrio, D.puerta.k)), (puertas += Math.abs(D.puerta.k - ka) > 0.12 ? 1 : 0);
      ka = D.puerta?.k || 0;
      const a = D.gente[0];
      if (!a) {
        if (t > 8 && !D.f) break;
        continue;
      }
      if (ax) lejos = Math.max(lejos, Math.hypot(a.x - ax[0], a.z - ax[1]));
      ax = [a.x, a.z];
      llego ||= a.pose === POSE.ventanilla && a.gesto > 0.5;
      if (adentro(a, p, 2.2, 0.85)) choca++;
      desde += adentro(a, cop, 1.9, 0.6) && ["viene", "vuelve"].includes(D.f?.e) ? 1 : 0;
    }
    assert.ok(llego, "llega a la ventanilla");
    assert.equal(choca, 0, "adentro de tu auto");
    assert.ok(desde < 3, "atraviesa el patrullero " + desde);
    assert.ok(lejos < 0.12, "salta " + lejos);
    assert.equal(D.gente.length, 0, "se vuelve");
    assert.ok(abrio > 0.95 && puertas === 0 && !D.puerta, "la puerta abre entera, sin saltos, y queda cerrada " + [abrio, puertas, !!D.puerta, D.f?.e]);
  });
