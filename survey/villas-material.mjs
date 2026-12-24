// De qué son las casas de los barrios populares de Buenos Aires según los sorteos de villa.js, y los barrios más grandes para mirar.
//   node survey/villas-material.mjs
import fs from "node:fs";
import { KINDS, finishes, lotFloors, casillaDe } from "../src/barrios/villa.js";
const B = new Map();
for (const f of fs.readdirSync("public/villa")) {
  const m = f.match(/^(\d+)-(\d+)\.json$/); if (!m) continue;
  for (const [id, kind, dec, dens, ...q] of JSON.parse(fs.readFileSync("public/villa/" + f)).b) {
    let A = 0, x = 0, z = 0; const n = q.length / 2;
    for (let k = 0; k < n; k++) { const a = q[2 * k], b = q[2 * k + 1], c = q[(2 * k + 2) % q.length], d = q[(2 * k + 3) % q.length]; A += a * d - c * b; x += a / n; z += b / n; }
    const fi = m[1] * 8 + (x * 8) / 65536, fj = m[2] * 8 + (z * 8) / 65536, lon = (fi / 16384) * 360 - 180, lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * fj) / 16384))) * 180) / Math.PI;
    if (lat > -33.2 && lat < 0 || lat < -41.1 || lon < -63.4 || lon > -56.6) continue; // CABA y provincia (caja)
    const ha = (Math.abs(A) / 2) * ((8 / 65536 * 40075016 * Math.cos(lat * Math.PI / 180)) / 16384) ** 2 / 1e4;
    if (!B.has(id)) B.set(id, { id, kind: KINDS[kind], decade: dec * 10, density: dens, lat, lon, ha });
  }
}
const T = {};
for (const b of B.values()) {
  const t = (T[b.kind] ??= { barrios: 0, casas: 0, m: [0, 0, 0], casilla: 0, conLadrillo: 0 }), casas = b.ha * b.density; t.barrios++;
  for (let s = 0; s < 60; s++) { const seed = (b.id * 7919 + s * 104729) | 0, f = lotFloors(b, 1, seed), w = casas / 60; t.casas += w; if (casillaDe(b, f, seed)) { t.casilla += w; continue; } const q = finishes(b, f, seed); for (const k of q) t.m[k] += w / q.length; if (q.includes(0)) t.conLadrillo += w; }
}
for (const [k, t] of Object.entries(T)) { const p = (v) => ((100 * v) / t.casas).toFixed(0) + " %"; console.log(k, t.barrios, "barrios · paredes: ladrillo", p(t.m[0]), "revoque", p(t.m[1]), "pintado", p(t.m[2]), "casilla", p(t.casilla), "· casas con algo de ladrillo", p(t.conLadrillo)); }
for (const k of ["villa", "asentamiento"]) console.log(k, [...B.values()].filter((b) => b.kind === k).sort((a, b) => b.ha * b.density - a.ha * a.density).slice(0, 9).map((b) => `${b.id},${b.lat.toFixed(5)},${b.lon.toFixed(5)}(${Math.round(b.ha)}ha ${b.density}/ha ${b.decade})`).join(" "));
