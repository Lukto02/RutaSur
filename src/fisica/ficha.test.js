// La ficha del garaje es la de manejar: mismos segundos, misma final y misma frenada que la física cuadro a cuadro.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { figures } from "./ficha.js";
import { specFor, vehicle } from "./physics.js";
import { drive, place } from "./rigid.js";
import { SURFACES } from "./surface.js";
import { PROPIOS } from "../vehiculos/garaje.js";

const v = (p) => Math.hypot(p.vx, p.vz) * 3.6, H = 1 / 120, piso = { s: new Array(4).fill(SURFACES.asfalto), wet: 0 }, llano = () => 0;
test("el garaje muestra el 0 a 100, la final y la frenada que da manejar, en todos los autos", () => {
  // Lo mismo que hace main.js en cada cuadro: drive() a 120 pasos por segundo.
  for (const n of PROPIOS) {
    const C = specFor(n), f = figures(C), p = vehicle(0, 0, 0, false, C);
    place(p, llano);
    let t100 = null, metros = 0;
    for (let i = 1; i <= 100 * 120; i++) {
      drive(p, { KeyW: true }, H, piso, llano);
      if (t100 === null && v(p) >= 100) t100 = i * H;
    }
    assert.ok(Math.abs(f.t100 - t100) < 0.1, `${n}: dice ${f.t100?.toFixed(1)} s y hace ${t100?.toFixed(1)}`);
    assert.ok(Math.abs(f.top - v(p)) < 3, `${n}: dice ${f.top} km/h y da ${v(p).toFixed(0)}`);
    const q = vehicle(0, 0, 0, false, C);
    place(q, llano);
    while (v(q) < 100) drive(q, { KeyW: true }, H, piso, llano);
    while (v(q) > 0.5) { const { x, z } = q; drive(q, { KeyS: true }, H, piso, llano); metros += Math.hypot(q.x - x, q.z - z); }
    assert.ok(Math.abs(f.stop - metros) < 3, `${n}: dice ${f.stop.toFixed(1)} m y frena en ${metros.toFixed(1)}`);
  }
});
test("un auto que no llega a 100 lo dice, y la potencia se sabe sin manejar", () => {
  const C = { ...specFor("r4"), torque: specFor("r4").torque.map(([n, q]) => [n, q * 0.3]) };
  assert.equal(figures(C).t100, null);
  assert.equal(figures(new Proxy(specFor("argo"), { get: (o, k) => (k === "gears" ? assert.fail("manejó") : o[k]) })).power, 130);
});
test("menu.js no tiene una cuenta aparte", () => {
  assert.ok(/export \{ figures \} from "\.\.\/fisica\/ficha\.js"|import \{ figures \} from "\.\.\/fisica\/ficha\.js"/.test(readFileSync("src/interfaz/menu.js", "utf8")));
});
