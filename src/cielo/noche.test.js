import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { readFileSync } from "node:fs";
import { Noche, luzDeCiudad, tamanoDeCiudad } from "./noche.js";
test("cada #include va en su línea (si no, no compila y no hay estrellas)", async () => {
  const b = readFileSync("public/cielo/estrellas.bin"), era = globalThis.fetch;
  globalThis.fetch = async () => new Response(b);
  const n = new Noche(new T.Object3D());
  await n.traer();
  globalThis.fetch = era;
  assert.equal(n.grupo.children.length, 3);
  for (const o of n.grupo.children) for (const s of [o.material.vertexShader, o.material.fragmentShader]) for (const l of s.split("\n")) if (l.includes("#")) assert.match(l, /^\s*#/, l.slice(0, 80));
});
test("de día sólo la luna; nublado, nada; en la ciudad, sin Vía Láctea", async () => {
  const n = new Noche(new T.Object3D()), L = { lat: -34.6, lon: -58.4, mes: 11.75 };
  n.pedida = true;
  const ver = (o) => { for (let k = 0; k < 200; k++) n.cuadro(0.1, { lugar: L, hora: 2, night: 1, ciudad: 0, clouds: 0.2, ...o }); return [n.via.visible, n.luna.visible]; };
  assert.deepEqual(ver({}), [true, true]);
  assert.deepEqual(ver({ night: 0 }), [false, true]);
  assert.deepEqual(ver({ clouds: 0.9 }), [false, false]);
  assert.deepEqual(ver({ ciudad: 1 }), [false, true]);
});
test("la luz de ciudad sale de cuánta calle hay, no de los semáforos", () => {
  assert.equal(luzDeCiudad([{ len: 900, w: 7.3 }]), 0); // una ruta
  const grilla = Array.from({ length: 50 }, () => ({ len: 100, w: 8 }));
  assert.ok(luzDeCiudad(grilla) > 0.9);
  const tierra = luzDeCiudad(grilla.map((e) => ({ ...e, seg: { dirt: true } })));
  assert.ok(tierra > 0.2 && tierra < 0.6);
});
test("un pueblo alumbra menos que una gran ciudad", () => {
  const L = JSON.parse(readFileSync("public/rutas/lugares.json", "utf8")), t = (a, o) => tamanoDeCiudad(L, a, o);
  const caba = t(-34.6048, -58.3813), pueblo = t(-35.45, -60.885), ruta = t(-35.6, -69.58);
  assert.ok(caba > 0.95 && pueblo > 0.4 && pueblo < 0.75 && ruta < 0.2, [caba, pueblo, ruta].join());
});
