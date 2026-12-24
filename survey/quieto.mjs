// En una cuesta sin tocar nada: ¿el auto se queda? Y el peso a la vista: cuánto cabecea al frenar y al salir a fondo.   node survey/quieto.mjs
import { auto, correr, AUTOS } from "./sensacion.mjs";
import { SURFACES } from "../src/fisica/surface.js";
import * as rigid from "../src/fisica/rigid.js";
import * as physics from "../src/fisica/physics.js";
const attitude = rigid.attitude || physics.attitude, gr = (r) => (r * 180) / Math.PI;
for (const [piso, k] of [["asfalto", 0.06], ["asfalto", 0.12], ["ripio", 0.12]]) {
  const s = { s: new Array(4).fill(SURFACES[piso]), wet: 0 }, g = (x, z) => -z * k;
  console.log("cuesta", piso, k * 100 + " %, 10 s:", AUTOS.map((n) => { const p = auto(n, 0, g); correr(p, 10, {}, s, g); return n + " " + (-p.z).toFixed(2) + " m"; }).join("  "));
}
const s = { s: new Array(4).fill(SURFACES.asfalto), wet: 0 }, llano = () => 0;
for (const [que, v, t] of [["frenando de 80", 80, { KeyS: true }], ["saliendo a fondo", 0, { KeyW: true }]])
  console.log("cabeceo", que + ":", AUTOS.map((n) => { const p = auto(n, v); correr(p, 1, v ? {} : {}, s, llano); const b = attitude(p).pitch; let m = 0; correr(p, 1.2, t, s, llano, (q) => { const d = attitude(q).pitch - b; if (Math.abs(d) > Math.abs(m)) m = d; }); return n + " " + gr(m).toFixed(1) + "°"; }).join("  "));
