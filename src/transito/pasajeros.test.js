import test from "node:test";
import assert from "node:assert/strict";
import { Pasajeros } from "./pasajeros.js";
import { puertaEn } from "./colectivos.js";

const escena = (azar = 0.9) => {
  const lista = [], lados = {},
    gente = {
      list: lista, max: 60, reloj: 0, piso: () => 0,
      lado: (e, s) => (lados[s] ||= { e, s }),
      nuevo: (x, z, h) => (lista.push({ x, z, h, y: 0, v: 0, fase: 0, pose: 0, gesto: 0, mira: 0, alto: 0, camino: [] }), lista.at(-1)),
    },
    bus = { kind: "bus", state: "drive", x: 0, z: 0, h: 0, half: 5.8, wid: 1.25, puertas: 1, dwell: 1, parada: {}, route: [{ e: {}, dir: 1 }] },
    // Dos esperando en la vereda, a la derecha; uno enfrente.
    espera = (x, z) => Object.assign(gente.nuevo(x, z, 0), { e: "parado", tipo: "parada", lado: gente.lado(bus.route[0].e, 1), dir: 1 });
  return { gente, bus, city: { cars: [bus] }, p: { x: 20, z: 0, vx: 0, vz: 0 }, P: new Pasajeros(() => azar), dos: [espera(2.9, -3), espera(3, -1)], enfrente: espera(-6, -4) };
};

test("los que esperan suben por la puerta de adelante, de a uno; el de enfrente se queda, y los que bajan siguen por la vereda", () => {
  const { gente, bus, city, p, P, dos, enfrente } = escena();
  let juntos = 0;
  for (let i = 0; i < 30 * 12; i++) {
    P.tick(1 / 30, { p, city, gente });
    juntos = Math.max(juntos, P.gente.filter((a) => a.e === "sube2").length);
  }
  assert.equal(P.gente.length, 0, "terminaron");
  assert.ok(dos.every((a) => !gente.list.includes(a)), "los dos subieron");
  assert.equal(juntos, 1);
  assert.ok(gente.list.includes(enfrente) && enfrente.e === "parado");
  const bajaron = gente.list.filter((a) => a !== enfrente);
  assert.equal(bajaron.length, 3);
  assert.ok(bajaron.every((a) => a.e === "vuelve" && a.x > bus.wid + 0.8 && a.alto === 0));
  assert.ok(bus.parada.gente >= 0 && bus.parada.gente <= 10);
});

test("si el auto propio se les viene, o el colectivo cierra, vuelven a gente.js", () => {
  for (const que of ["auto", "cierra"]) {
    const { gente, bus, city, p, P, dos } = escena(0);
    P.tick(1 / 30, { p, city, gente });
    assert.equal(P.gente.length, 2);
    if (que === "auto") Object.assign(p, { x: 3, z: 12, vz: -14 });
    else bus.puertas = 0.2;
    P.tick(1 / 30, { p, city, gente });
    assert.equal(P.gente.length, 0);
    assert.ok(dos.every((a) => gente.list.includes(a) && a.e === "vuelve"));
  }
});

test("la fila se arma sobre la vereda, no abajo del colectivo", () => {
  const { gente, bus, city, p, P } = escena(0);
  for (let i = 0; i < 30; i++) {
    P.tick(1 / 30, { p, city, gente });
    for (const a of P.gente) if (a.e === "sube") assert.ok(a.x > bus.wid + 0.2, "x " + a.x.toFixed(2));
  }
  assert.ok(puertaEn(bus, 0.4).x > bus.wid);
});
