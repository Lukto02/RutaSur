// Las hojas de la puerta del colectivo: cerradas tapan el vano, abiertas lo dejan libre, y en el medio los paneles no se separan.
import test from "node:test";
import assert from "node:assert/strict";
import { hojas, pliega } from "./puertas-colectivo.js";

test("la puerta: cerrada está en línea y tapa todo el vano; abierta sale para afuera y lo deja libre", () => {
  const vano = { z0: -5.16, z1: -4.24 },
    P = hojas(vano);
  for (const h of P) assert.ok(Math.abs(pliega(h, 0).x) < 1e-9 && Math.abs(pliega(h, 0).giro) < 1e-9);
  assert.ok(Math.abs(P.reduce((s, h) => s + h.z1 - h.z0, 0) - (vano.z1 - vano.z0)) < 1e-9);
  for (const h of P.filter((h) => h.libre)) {
    let x = 0;
    for (let k = 0; k <= 1.001; k += 0.1) {
      const q = pliega(h, Math.min(1, k));
      assert.ok(q.x >= x - 1e-9 && q.x < 0.3, "siempre para afuera, y no pega en el refugio");
      x = q.x;
      // La punta del panel de al lado, el que gira en el marco, está siempre en la bisagra.
      assert.ok(Math.abs(Math.hypot(q.x, q.z - h.base) - h.a) < 1e-9);
    }
    // Abierta, la bisagra queda contra el marco: pasa una persona.
    assert.ok(Math.abs(pliega(h, 1).z - h.base) < 0.06);
  }
});
