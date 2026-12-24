import test from "node:test";
import assert from "node:assert/strict";
import { Cola, TIPOS } from "./avisos.js";

const ver = (c, t) => c.tick(t)?.texto ?? null;
test("la policía interrumpe a la cámara y no al revés", () => {
  const c = new Cola();
  c.poner("Capó", { ms: 1200 }, 0);
  c.poner("Los perdiste", { ms: 2500, tipo: "policia" }, 100);
  assert.equal(ver(c, 110), "Los perdiste");
  c.poner("Panorámica", { ms: 1200 }, 200);
  assert.equal(ver(c, 300), "Los perdiste");
  // Lo del juego vence esperando: ver "Panorámica" tres segundos después no sirve.
  assert.equal(ver(c, 2800), null);
});
test("dos importantes a la vez salen uno después del otro, cada uno con tiempo para leerse", () => {
  const c = new Cola();
  c.poner("Volcó un patrullero", { ms: 3000, tipo: "policia" }, 0);
  c.poner("Corte adelante", { ms: 3000, tipo: "policia" }, 50);
  assert.equal(ver(c, 1000), "Volcó un patrullero");
  assert.equal(ver(c, 1850), "Corte adelante");
  assert.equal(ver(c, 4700), "Corte adelante");
  assert.equal(ver(c, 4900), null);
});
test("lo que se repite en cada cuadro no se encola ni parpadea", () => {
  const c = new Cola();
  for (let t = 0; t < 5000; t += 16) c.poner("Volcaste", { ms: 1500, tipo: "peligro" }, t);
  assert.equal(c.espera.length, 0);
  assert.equal(c.va.desde, 0);
  assert.equal(ver(c, 6000), "Volcaste");
  assert.equal(ver(c, 6600), null);
});
test("cambiar de cámara varias veces deja sólo la última", () => {
  const c = new Cola();
  c.poner("Capó", { ms: 1200 }, 0);
  c.poner("Panorámica", { ms: 1200 }, 100);
  c.poner("Aérea", { ms: 1200 }, 200);
  assert.equal(ver(c, 210), "Aérea");
  assert.equal(c.espera.length, 0);
});
test("uno fijo queda hasta que lo sueltan o llega otro", () => {
  const c = new Cola();
  c.poner("Buscando fotos", { ms: 0 }, 0);
  assert.equal(ver(c, 60000), "Buscando fotos");
  c.soltar();
  assert.equal(ver(c, 60001), null);
});
test("el interrumpido apenas aparecido vuelve", () => {
  const c = new Cola();
  c.poner("Peaje a 300 m", { ms: 3000, tipo: "ruta" }, 0);
  c.poner("Volcaste", { ms: 1500, tipo: "peligro" }, 200);
  assert.equal(ver(c, 300), "Volcaste");
  assert.equal(ver(c, 1800), "Peaje a 300 m");
});
test("soltar no borra lo que se está leyendo, y la cola tiene tope", () => {
  const c = new Cola();
  c.poner("Goma cambiada", { ms: 3000, tipo: "auto" }, 0);
  c.soltar();
  assert.equal(ver(c, 10), "Goma cambiada");
  for (let i = 0; i < 20; i++) c.poner("Aviso " + i, { tipo: "auto" }, 20 + i);
  assert.ok(c.espera.length <= 4);
  assert.ok(Object.values(TIPOS).every((t) => t.p > 0 && t.vence > 0));
});
