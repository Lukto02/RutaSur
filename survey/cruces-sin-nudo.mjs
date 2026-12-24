// Calzadas que se cruzan en planta sin nudo compartido y sin puente, a distinta altura: una pasa por
// encima de la otra con menos gálibo que el real (4,5 a 5,1 m) y ninguna de las dos se dibuja como puente.
// Lee los volcados de survey/volcar-calles.mjs (survey/cache/cruces/<nombre>-calles.json).
//   node survey/cruces-sin-nudo.mjs gp esc1 pil ...
import { readFileSync } from "node:fs";

function cut(a, b, c, d, e, f, g, h) {
  const den = (c - a) * (h - f) - (d - b) * (g - e);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((e - a) * (h - f) - (f - b) * (g - e)) / den,
    u = ((e - a) * (d - b) - (f - b) * (c - a)) / den;
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99 ? [t, u] : null;
}
for (const name of process.argv.slice(2)) {
  const dump = JSON.parse(readFileSync(new URL(`./cache/cruces/${name}-calles.json`, import.meta.url)));
  // El mismo tramo aparece en cada tesela que lo carga: uno solo por posición.
  const seen = new Set(),
    roads = [];
  for (const r of dump.roads) {
    const k = r.p.slice(0, 4).map((v) => v.toFixed(2)).join(",");
    if (!seen.has(k)) seen.add(k), roads.push(r);
  }
  const out = [];
  for (let i = 0; i < roads.length; i++)
    for (let j = i + 1; j < roads.length; j++) {
      const A = roads[i],
        B = roads[j];
      if (A.bridge || B.bridge) continue;
      const c = cut(...A.p.slice(0, 4), ...B.p.slice(0, 4));
      if (!c) continue;
      const hA = A.start + (A.end - A.start) * c[0],
        hB = B.start + (B.end - B.start) * c[1];
      const d = Math.abs(hA - hB);
      if (d > 0.5 && d < 5.3) out.push({ d: +d.toFixed(2), A: `${A.p[5]}${A.ramp ? " rama" : ""} ${A.start.toFixed(2)}→${A.end.toFixed(2)} L${A.lengthM.toFixed(0)}`, B: `${B.p[5]}${B.ramp ? " rama" : ""} ${B.start.toFixed(2)}→${B.end.toFixed(2)} L${B.lengthM.toFixed(0)}` });
    }
  out.sort((a, b) => a.d - b.d);
  console.log(name, "cruces sin nudo con poco gálibo:", out.length);
  for (const o of out.slice(0, 12)) console.log("  ", JSON.stringify(o));
}
