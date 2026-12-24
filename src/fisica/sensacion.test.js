// El manejo de todos los autos del garaje con teclas (survey/sensacion.mjs): que doblen enseguida, que no hagan trompos solos y que
// se puedan recuperar, en asfalto, mojado, tierra y pasto.
import test from "node:test";
import assert from "node:assert/strict";
import { AUTOS, medir, auto, correr } from "../../survey/sensacion.mjs";
import { SURFACES } from "./surface.js";
for (const n of AUTOS)
  test("manejo: " + n, () => {
    for (const d of ["asfalto", "mojado", "tierra", "pasto"]) {
      const r = medir(n, d), firme = d === "asfalto" || d === "mojado";
      const ok = (c, k) => assert.ok(c, `${n} ${d} ${k} ${r[k]}`);
      ok(r.azar === 0, "azar"); ok(r.vuelca === 0, "vuelca"); ok(r.cuadros < 1.2, "cuadros"); ok(r.torcido < 3, "torcido");
      ok(r.resp60 < (firme ? 0.25 : 0.45), "resp60"); ok(r.resp100 < (firme ? 0.3 : 0.55), "resp100");
      for (const k of ["frenaCurva", "sueltaCurva", "gasCurva", "gasCurva30"]) ok(r[k] < (firme ? 26 : 30), k);
      for (const k of ["mano", "manoContra"]) { ok(r[k] > 18 && r[k] < 55, k); ok(r[k + "Fin"] < 3, k + "Fin"); }
      ok(r.esquive < (firme ? 5 : 12) && r.esquiveFin < 3, "esquive"); ok(r.lomoAire < 0.35 && r.lomoSigue < 1.4, "lomoSigue"); ok(r.pozoTuerce < 2.5, "pozoTuerce");
    }
    // Con el freno de mano apretado sí da la vuelta.
    const p = auto(n, 60); correr(p, 2.5, { KeyD: true, Space: true }, { s: new Array(4).fill(SURFACES.asfalto), wet: 0 });
    assert.ok(p.h > 2.4, n + " vuelta " + p.h);
  });
