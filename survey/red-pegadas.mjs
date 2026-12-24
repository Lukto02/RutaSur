// Pares de calzadas que se pisan a distinta altura en una red volcada: node survey/red-pegadas.mjs red.json [recalcular]
import { readFileSync } from "node:fs"; import { gradeRoads, rise } from "../src/calles/rasante.js";
const d = JSON.parse(readFileSync(process.argv[2])), R = d.r.map((o) => Object.assign([...o.p], o.k));
if (process.argv[3]) { for (const r of R) for (const k of ["corr", "kA", "kB", "dA", "dB", "gA", "gB", "lisa"]) delete r[k]; gradeRoads(R); }
const S = [];
for (const r of R) for (let t = 1; t < r.lengthM; t += 2) {
  const ux = (r[2] - r[0]) / r.lengthM, uz = (r[3] - r[1]) / r.lengthM, x = r[0] + ux * t, z = r[1] + uz * t;
  for (const q of R) { if (q === r || r.bridge || q.bridge) continue; const vx = (q[2] - q[0]) / q.lengthM, vz = (q[3] - q[1]) / q.lengthM, s = (x - q[0]) * vx + (z - q[1]) * vz; if (s < 0 || s > q.lengthM) continue;
    const o = Math.abs((x - q[0]) * vz - (z - q[1]) * vx), h = Math.abs(rise(q, s) - rise(r, t)); if (o < (q[4] + r[4]) / 2 && h > 0.15 && h < 2.5) S.push([h, Math.round(x - d.x), Math.round(z - d.z), rise(r, t).toFixed(2), rise(q, s).toFixed(2), o.toFixed(1), (ux * vx + uz * vz).toFixed(2), r.name, q.name, !!r.ramp, !!q.ramp]); }
}
S.sort((a, b) => b[0] - a[0]); console.log(S.length, "muestras; peor", S[0]?.[0].toFixed(2)); for (const s of S.slice(0, 14)) console.log(s[0].toFixed(2), s.slice(1).join(" "));
