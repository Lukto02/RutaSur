import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calorDe, climaEn, esZonda, pesosDe, ponerTabla } from "./clima-regional.js";
import { CLIMAS, FRENTE, ORDEN, Weather } from "./weather.js";
import { conNieve, empuje } from "./clima.js";
import { SURFACES } from "../fisica/surface.js";

ponerTabla(JSON.parse(fs.readFileSync(new URL("../../public/clima.json", import.meta.url))));
const peso = (lat, lon, alto, mes, hora) => pesosDe(climaEn(lat, lon, alto, mes, hora));
const azar = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

test("cada región tiene lo suyo", () => {
  const p = (...a) => peso(...a);
  // Niebla: en la costa y el litoral, de mañana y en invierno; a la tarde, no.
  assert.ok(p(-34.35, -58.8, 5, 7, 7).niebla > 0.08);
  assert.ok(p(-34.35, -58.8, 5, 7, 7).niebla > 3 * p(-34.35, -58.8, 5, 7, 15).niebla);
  assert.ok(p(-38, -57.55, 10, 5, 7).niebla > 0.08);
  // Tormentas: verano en el norte y la pampa; nada en la Patagonia.
  assert.ok(p(-27.45, -59, 50, 1, 17).tormenta > 0.06);
  assert.ok(p(-34.35, -58.8, 5, 1, 17).tormenta > 0.05);
  assert.ok(p(-45.8, -67.5, 50, 1, 17).tormenta < 0.02);
  // Viento y polvo en Comodoro.
  const c = p(-45.8, -67.5, 50, 12, 15);
  assert.ok(c.ventoso + c.polvo > 0.25);
  // Nieve en la cordillera en invierno; en verano y en la llanura, nada.
  assert.ok(p(-32.81, -70.05, 3150, 7, 12).nevada > 0.1);
  assert.ok(p(-32.81, -70.05, 3150, 1, 12).nevada < 0.01);
  assert.ok(!(p(-34.35, -58.8, 5, 7, 7).nevada > 0.01));
});
test("los pesos suman uno y al moverse cambian de a poco", () => {
  let antes = null;
  for (let k = 0; k <= 200; k++) {
    // De Buenos Aires a la cordillera, tomando la altura de a poco.
    const p = peso(-34.6 + k * 0.009, -58.4 - k * 0.058, k * 15, 7, 8 + k * 0.03);
    assert.ok(Math.abs(Object.values(p).reduce((a, b) => a + b, 0) - 1) < 1e-9);
    if (antes) for (const id in p) assert.ok(Math.abs(p[id] - (antes[id] || 0)) < 0.12, id + " salta en " + k);
    antes = p;
  }
});
test("el zonda es seco, del oeste y sólo en Cuyo", () => {
  assert.ok(esZonda(-31.5, -68.5, { humedad: 15, rumbo: 290 }));
  assert.ok(!esZonda(-31.5, -68.5, { humedad: 15, rumbo: 150 }));
  assert.ok(!esZonda(-45, -68, { humedad: 15, rumbo: 290 }));
});
test("el espejismo pide calor, sol alto y piso seco", () => {
  assert.ok(calorDe(36, 0.9) > 0.9);
  assert.equal(calorDe(15, 0.9), 0);
  assert.equal(calorDe(36, 0.1), 0);
  assert.equal(calorDe(36, 0.9, { wet: 1 }), 0);
});
test("la tormenta se ve venir, llega y se va sin saltos", () => {
  const w = new Weather({ random: azar(7) });
  w.region(climaEn(-27.45, -59, 50, 1, 17), -27.45, -59);
  w.asoma();
  let antes = { ...w.state },
    lejos = 0,
    llega = 0,
    seFue = false;
  for (let t = 0; t < 420; t += 0.1) {
    const b = w.tick(0.1);
    if (b?.lejos) lejos++;
    if (!llega && w.id === "tormenta") llega = t;
    if (llega && w.frente && !w.frente.viene) seFue = true;
    for (const k in antes) assert.ok(Math.abs(w.state[k] - antes[k]) < 0.012, `${k} salta a los ${t.toFixed(1)} s`);
    // No llueve antes de que esté encima.
    if (!llega) assert.ok(w.falling < 0.02);
    antes = { ...w.state };
  }
  assert.ok(Math.abs(llega - (FRENTE.lejos - FRENTE.sobre) / FRENTE.paso) < 2);
  assert.ok(lejos > 5);
  assert.ok(seFue);
});
test("una hora por región: aparece lo que toca y nunca lo que no", () => {
  const corre = (lat, lon, alto, mes, hora) => {
    const w = new Weather({ random: azar(3) }),
      visto = {};
    w.region(climaEn(lat, lon, alto, mes, hora), lat, lon);
    w.llegar();
    for (let t = 0; t < 36000; t += 0.5) w.tick(0.5), (visto[w.id] = (visto[w.id] || 0) + 0.5 / 36000);
    return visto;
  };
  const norte = corre(-27.45, -59, 50, 1, 17),
    sur = corre(-45.8, -67.5, 50, 12, 15);
  assert.ok(norte.tormenta > 0.03 && !norte.nevada && norte.despejado > 0.35, JSON.stringify(norte));
  assert.ok(sur.ventoso + sur.polvo > 0.15 && (sur.tormenta || 0) < 0.04, JSON.stringify(sur));
});
test("con un tiempo elegido a mano no se mete la región", () => {
  const w = new Weather({ start: "lluvia", auto: false });
  w.region(climaEn(-45.8, -67.5, 50, 12, 15), -45.8, -67.5);
  w.llegar();
  for (let t = 0; t < 600; t += 0.5) w.tick(0.5);
  assert.equal(w.id, "lluvia");
  assert.equal(w.state.viento, CLIMAS.lluvia.viento);
  assert.ok(ORDEN.includes("polvo"));
});
test("el viento empuja de a poco: con tope, para el lado que sopla y nada parado", () => {
  const m = 1100,
    p = { vx: 0, vz: -33, h: 0 }; // 120 km/h al norte
  const [x, z] = empuje(p, [15, 0], m);
  assert.ok(x > 0.15 * m && x <= 0.45 * m + 1, x / m);
  assert.ok(Math.abs(z) < 0.2 * m);
  assert.ok(empuje(p, [-15, 0], m)[0] < 0);
  assert.ok(empuje(p, [80, 0], m)[0] <= 0.45 * m + 1);
  assert.deepEqual(empuje({ vx: 0, vz: 0, h: 0 }, [20, 0], m).map(Math.abs), [0, 0]);
  assert.ok(empuje(p, [0, 12], m)[1] > 0, "de frente frena");
});
test("nieve en el piso: agarra menos, pero se maneja", () => {
  const s = [SURFACES.asfalto || Object.values(SURFACES)[0]],
    n = conNieve(s, 1)[0];
  assert.equal(conNieve(s, 0), s);
  assert.ok(n.mu / s[0].mu > 0.5 && n.mu / s[0].mu < 0.62);
  assert.equal(conNieve(s, 1)[0], n, "no arma uno nuevo por cuadro");
});
