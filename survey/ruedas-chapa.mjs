// Cuánto atraviesan las ruedas la chapa (mm), por auto: en todo el recorrido, con la suspensión del taller al mínimo, y la dirección a fondo.
//   node survey/ruedas-chapa.mjs            (sin navegador ni placa)
import { auto, GARAJE } from "./autos-nodo.mjs";
import { piel, atraviesa, Holgura, RECORRIDO } from "../src/fisica/ruedas.js";
import { tuned, STOCK } from "../src/taller/tune.js";
import { specFor } from "../src/fisica/physics.js";
const J = (o) => Object.values(o).map((v) => v.toFixed(3)).join(' ');
const mm = (v) => String(Math.round(1000 * v)).padStart(4);
for (const n of GARAJE) {
  const m = await auto(n),
    bajo = tuned(n, { ...STOCK, altura: -70, direccion: 1 }),
    // Lo más que sube la rueda contra la carrocería: apoyado y a tope (con lo que cede el tope).
    reposo = 0.07,
    tope = 0.07 + bajo.travel + RECORRIDO;
  const t0 = performance.now(),
    H = new Holgura(m),
    ms = performance.now() - t0;
  const fila = [];
  for (const [d, steer] of [[0, 0], [reposo, 0], [tope, 0], [reposo, bajo.steer], [tope, bajo.steer]]) {
    let antes = 0,
      ahora = 0;
    m.wheels.forEach((w, i) => {
      for (const s of steer && w.z > 0 ? [-steer, steer] : [0]) {
        antes = Math.max(antes, atraviesa(H.eje(i).chapa, w, { d, giro: s }));
        ahora = Math.max(ahora, atraviesa(H.eje(i).chapa, w, H.acomoda(i, d, s)));
      }
    });
    fila.push(mm(antes) + " →" + mm(ahora));
  }
  const f = m.wheels.findIndex((w) => w.z > 0), q = H.acomoda(f, tope, bajo.steer), r = H.acomoda(f, reposo, -bajo.steer);
  console.log(n.padEnd(8), "tope", mm(tope), "giro", bajo.steer.toFixed(2), "|", fila.join(" | "), "| ms", ms.toFixed(0), J(r), J(q));
}
