import test from "node:test";
import assert from "node:assert/strict";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";
import { atraviesa, Holgura, METE, RECORRIDO } from "./ruedas.js";
import { STOCK, tuned } from "../taller/tune.js";

// Los ocho del garaje con la suspensión del taller al mínimo y al máximo, en todo el recorrido (hasta el tope de goma) y con la dirección
// más rápida del taller a fondo a los dos lados: la rueda dibujada no asoma por la chapa.
for (const nombre of GARAJE)
  test(`${nombre}: las ruedas no atraviesan los guardabarros`, async () => {
    const m = await auto(nombre),
      H = new Holgura(m);
    let peor = 0,
      antes = 0,
      menosGiro = 9;
    for (const altura of [-70, 0, 80]) {
      const C = tuned(nombre, { ...STOCK, altura, direccion: 1 }),
        lleno = -C.ride + C.travel + RECORRIDO;
      for (let d = Math.max(-0.05, -C.ride - C.droop); d <= lleno; d += 0.013)
        for (const giro of [-1, -0.6, -0.25, 0, 0.25, 0.6, 1])
          m.wheels.forEach((w, i) => {
            const g = w.z > 0 ? giro * C.steer : 0,
              q = H.acomoda(i, d, g);
            assert.ok(q.mete >= 0 && q.mete <= METE + 0.03 && Number.isFinite(q.d + q.giro + q.caida));
            peor = Math.max(peor, atraviesa(H.eje(i).chapa, w, q));
            antes = Math.max(antes, atraviesa(H.eje(i).chapa, w, { d, giro: g }));
            // De fábrica y apoyado, dobla todo; bajado al mínimo y quieto, casi todo.
            if (w.z > 0 && Math.abs(giro) === 1 && d <= 0.07) menosGiro = Math.min(menosGiro, Math.abs(q.giro) / C.steer);
          });
    }
    assert.ok(peor < 0.003, `asoma ${(1000 * peor).toFixed(1)} mm (sin acomodarla, ${(1000 * antes).toFixed(0)})`);
    assert.ok(menosGiro > 0.6, "dobla " + menosGiro.toFixed(2));
    assert.ok(H.delante.alto > 0.15 && H.detras.alto > 0.15, "no llega a subir");
  });

test("los del tránsito, quietos, tampoco", async () => {
  for (const nombre of GARAJE) {
    const m = await auto(nombre, { lod: true }),
      H = new Holgura(m);
    m.wheels.forEach((w, i) => assert.ok(atraviesa(H.eje(i).chapa, w, {}) < 0.012, nombre + " " + atraviesa(H.eje(i).chapa, w, {})));
  }
});
