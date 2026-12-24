import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { codificar, decodificar, metros, Trazado, VIAJES, Viajes } from "./viajes.js";

const leer = async (id) => JSON.parse(fs.readFileSync(new URL(`../../public/viajes/${id}.json`, import.meta.url)));
const caja = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => (o[k] = v), removeItem: (k) => delete o[k], o });
const gpsFalso = () => ({ goal: null, veces: 0, set(lat, lon, name) { this.goal = { lat, lon, name }; this.veces++; }, clear() { this.goal = null; } });

test("la línea en texto va y vuelve", () => {
  const p = [[-40.76207, -71.64723], [-40.5, -71.2], [-54.80672, -68.30323], [-22.1, -65.6]];
  assert.deepEqual(decodificar(codificar(p)), p);
});
test("cada viaje tiene su trazado, con las paradas en orden y cerca de la ruta", async () => {
  assert.ok(VIAJES.length >= 8 && VIAJES.length <= 12);
  for (const v of VIAJES) {
    const d = await leer(v.id),
      T = new Trazado(d);
    assert.equal(d.paradas.length, v.paradas.length, v.id);
    assert.ok(Math.abs(T.largo / 1000 - d.km) < 2, v.id);
    // Entre 40 y 85 km/h de promedio.
    assert.ok(d.km / d.horas > 40 && d.km / d.horas < 85, `${v.id} ${d.km / d.horas}`);
    v.paradas.forEach((s, i) => {
      assert.ok(i === 0 || d.paradas[i] > d.paradas[i - 1] + 300, `${v.id}: ${s.nombre} antes que la anterior`);
      const p = T.en(d.paradas[i]);
      assert.ok(metros([p.lat, p.lon], [s.lat, s.lon]) < 2700, `${v.id}: ${s.nombre} lejos`);
      assert.ok(s.texto.length < 135, s.nombre + " es largo: " + s.texto.length);
    });
    for (let i = 1; i < T.pts.length; i++) assert.ok(T.cum[i] - T.cum[i - 1] < 9000, `${v.id} tiene un salto`);
  }
});
test("se recorre entero anunciando cada parada una vez, y al final se cierra", async () => {
  for (const v of VIAJES.slice(0, 3)) {
    const s = caja(),
      V = new Viajes({ storage: s, leer }),
      g = gpsFalso();
    await V.empezar(v.id);
    const T = V.T,
      n = [];
    for (let k = V.k; k <= T.largo; k += 25) {
      const q = T.en(k),
        r = V.tick(q.lat, q.lon, g, () => true);
      if (r?.parada) n.push(r.n);
    }
    assert.deepEqual(n, v.paradas.map((_, i) => i).slice(1), v.id);
    assert.equal(V.id, null);
    assert.equal(s.o.viaje, undefined);
    assert.ok(g.veces < T.largo / 900, "la meta se corre poco");
  }
});
test("arranca en cualquier parada, se deja y se retoma", async () => {
  const s = caja(),
    V = new Viajes({ storage: s, leer }),
    g = gpsFalso();
  await V.empezar("siete-lagos", 3);
  assert.ok(Math.abs(V.k - V.T.paradas[3]) < 30);
  const q = V.T.en(V.k + 1500);
  assert.equal(V.tick(q.lat, q.lon, g, () => true), null, "no anuncia la parada de la que salió");
  V.pausar();
  const W = new Viajes({ storage: s, leer });
  assert.equal(W.id, "siete-lagos");
  assert.equal(W.activo, false);
  const at = await W.seguir();
  assert.ok(metros([at.lat, at.lon], [q.lat, q.lon]) < 60);
  W.dejar();
  assert.equal(new Viajes({ storage: s, leer }).id, null);
});
test("irse a otro lado lo pausa sin perderlo; salir un rato de la ruta, no", async () => {
  const V = new Viajes({ leer }),
    g = gpsFalso();
  await V.empezar("altas-cumbres", 1);
  const q = V.T.en(V.k + 1000);
  V.tick(q.lat, q.lon, g, () => true);
  assert.equal(V.tick(q.lat + 0.01, q.lon, g, () => true), null);
  assert.ok(V.activo);
  assert.ok(V.tick(-34.6, -58.4, g, () => true).lejos);
  assert.ok(!V.activo && V.id === "altas-cumbres" && V.k > 1000);
});
test("lo guardado roto no rompe nada", () => {
  for (const v of ["{", '{"id":"no"}', '{"id":"misiones"}', "null"]) assert.equal(new Viajes({ storage: caja({ viaje: v }), leer }).id, null);
});
