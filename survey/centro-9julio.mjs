// Edificios del centro (public/nueve/blocks.json, dm alrededor del Obelisco) metidos entre las dos manos de la 9 de Julio.
//   node survey/centro-9julio.mjs [medio ancho, m]
import fs from "node:fs";
const medio = +(process.argv[2] || 52), rows = JSON.parse(fs.readFileSync("public/nueve/blocks.json", "utf8")), kx = 111320 * Math.cos((34.6037 * Math.PI) / 180);
const eje = (z) => 0.039 * z; // la avenida va 2,2 grados corrida del norte
for (const [i, [h, ...p]] of rows.entries()) {
  const v = []; for (let k = 0; k < p.length; k += 2) v.push([p[k] / 10, p[k + 1] / 10]);
  const x = v.reduce((s, q) => s + q[0], 0) / v.length, z = v.reduce((s, q) => s + q[1], 0) / v.length;
  if (Math.abs(x - eje(z)) > medio || Math.abs(z) > 1420) continue;
  let a = 0; v.forEach((q, k) => { const r = v[(k + 1) % v.length]; a += q[0] * r[1] - q[1] * r[0]; });
  console.log(`#${i} alto ${h / 10} m, ${Math.abs(a / 2).toFixed(0)} m², x ${(x - eje(z)).toFixed(0)} z ${z.toFixed(0)}  ${(-34.603739 - z / 111200).toFixed(5)},${(-58.381559 + x / kx).toFixed(5)}`);
}
