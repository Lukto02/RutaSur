// Cuánto cuesta armar cada camión (trucks.js), el de siempre y el de cerca, sin navegador.   node survey/camion-cerca-ms.mjs
import { TRUCK_NAMES, truckModel } from "../src/vehiculos/trucks.js";
let suma = 0;
for (const lod of [1, 0]) for (const n of TRUCK_NAMES) {
  const c = process.cpuUsage(), t = performance.now(), m = truckModel(n, { lod }), d = performance.now() - t, u = process.cpuUsage(c), b = Object.values(m.geometry.attributes).reduce((s, a) => s + a.array.byteLength, 0) / 1e6;
  suma += d;
  console.log(`${lod ? "siempre" : "cerca  "} ${n.padEnd(22)} ${d.toFixed(0).padStart(4)} ms por reloj, ${((u.user + u.system) / 1000).toFixed(0).padStart(4)} de procesador, ${m.geometry.attributes.position.count / 3} triángulos, ${b.toFixed(1)} MB`);
}
