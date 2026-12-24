// Subirse a una vereda (cordón de 15 cm, y otra vez abajo a los 3 m) en todos los ángulos y velocidades, derecho o doblando: cuántas
// veces vuelca cada auto y a partir de qué velocidad.   node survey/cordones.mjs
import { AUTOS, auto, correr } from "./sensacion.mjs";
import { attitude } from "../src/fisica/rigid.js";
import { specFor } from "../src/fisica/physics.js";
for (const c of process.argv[2] ? process.argv[2].split(",").map(Number) : [specFor("gol").contra]) {
  const out = [];
  for (const n of AUTOS) {
    specFor(n).contra = c;
    let v = 0, tot = 0, min = 999, peor = "";
    for (const kmh of [30, 45, 60, 80]) for (const ang of [10, 25, 45, 70, 90]) for (const [t, k] of [["derecho", {}], ["hacia", { KeyD: true }], ["afuera", { KeyA: true }]]) {
      const a = (ang * Math.PI) / 180, g = (x, z) => { const d = x * Math.cos(a) - z * Math.sin(a) - 4; return d > 0 && d < 3 ? 0.15 : 0; };
      const p = auto(n, kmh, g); let up = 1; correr(p, 3, { KeyW: true, ...k }, true, g, (q) => (up = Math.min(up, attitude(q).up)));
      tot++; if (up < 0.5) { v++; if (kmh < min) { min = kmh; peor = `${ang}° ${t}`; } }
    }
    out.push(`${n} ${v}/${tot}${v ? ` desde ${min} (${peor})` : ""}`);
  }
  console.log("contra", c, out.join(" · "));
}
