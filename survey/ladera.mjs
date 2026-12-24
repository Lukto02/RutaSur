// Calle inclinada de costado (peralte o ladera): sin tocar el volante, cuánto se va cuesta abajo en 6 s.   node survey/ladera.mjs
import { auto, correr, AUTOS } from "./sensacion.mjs";
import { SURFACES } from "../src/fisica/surface.js";
for (const [piso, k] of [["asfalto", 0.03], ["asfalto", 0.08], ["ripio", 0.05]]) {
  const g = (x) => -x * k;
  console.log(piso, k * 100 + " %", AUTOS.map((n) => {
    const p = auto(n, 50, g); correr(p, 6, (t, q) => ({ KeyW: Math.hypot(q.vx, q.vz) < 14 }), { s: new Array(4).fill(SURFACES[piso]), wet: 0 }, g);
    return n + " " + p.x.toFixed(1) + "m " + ((p.h * 180) / Math.PI).toFixed(1) + "°";
  }).join("  "));
}
