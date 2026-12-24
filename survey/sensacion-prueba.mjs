// Barrido de `contra` de fábrica sobre las maniobras que terminan en trompo.
import { specFor } from "../src/fisica/physics.js";
import { medir, AUTOS } from "./sensacion.mjs";
for (const c of process.argv[2].split(",").map(Number)) {
  for (const n of AUTOS) specFor(n).contra = c;
  for (const d of ["asfalto", "mojado", "tierra"]) { const m = AUTOS.map((n) => medir(n, d)); console.log("contra", c, d); for (const k of ["frenaCurva", "gasCurva", "gasCurva30", "mano", "manoContra", "manoContraFin", "suelta60", "pasa100", "rebote100"]) console.log("  " + k.padEnd(14) + m.map((r) => r[k].toFixed(r[k] < 20 ? 2 : 0).padStart(7)).join("")); }
}
