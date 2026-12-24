// Acelerar derecho sin tocar el volante, arrancando en lugares distintos (los pozos y el serrucho cambian): cuánto se corre y cuánto
// se cruza en 8 s.   node survey/derecho.mjs [arranques]
import { auto, correr, deriva, AUTOS } from "./sensacion.mjs";
import { SURFACES } from "../src/fisica/surface.js";
import { place } from "../src/fisica/rigid.js";
const N = +(process.argv[2] || 12), deg = (x) => (x * 180) / Math.PI;
console.log("auto     piso      corre med/peor m   rumbo peor °   cruzado peor °   km/h   sacudón g (rms)");
for (const piso of ["asfalto", "tosca", "tierra", "ripio"]) for (const n of AUTOS) {
  const lado = [], giro = [], cruz = []; let v = 0, a2 = 0, c = 0;
  for (let k = 0; k < N; k++) {
    const p = auto(n, 0), s = { s: new Array(4).fill(SURFACES[piso]), wet: 0 }; p.x = k * 137.3; p.z = k * 71.9; place(p, () => 0);
    const x0 = p.x; let m = 0, vy = 0;
    correr(p, 8, { KeyW: true }, s, () => 0, (q) => { m = Math.max(m, Math.abs(deriva(q))); a2 += ((q.rb.V[1] - vy) * 120) ** 2; c++; vy = q.rb.V[1]; });
    lado.push(Math.abs(p.x - x0)); giro.push(Math.abs(deg(p.h))); cruz.push(deg(m)); v += Math.hypot(p.vx, p.vz) * 3.6 / N;
  }
  lado.sort((a, b) => a - b);
  console.log(n.padEnd(8), piso.padEnd(9), lado[N >> 1].toFixed(2).padStart(6), lado[N - 1].toFixed(2).padStart(6), Math.max(...giro).toFixed(1).padStart(12), Math.max(...cruz).toFixed(1).padStart(14), v.toFixed(0).padStart(10), (Math.sqrt(a2 / c) / 9.81).toFixed(2).padStart(10));
}
