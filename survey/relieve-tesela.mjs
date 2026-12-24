// Prueba del relieve sin navegador con una tesela real exportada por datos/exportar_tesela.py:
//   node survey/relieve-tesela.mjs nombre
// Por clase de calle, sobre el eje cada 1 m (antes = DEM acondicionado, después = relieve.js):
// pendiente máxima en 10 m, quiebre (cambio de pendiente cada 10 m), metros "en el aire" a 100/50 km/h,
// inclinación de costado de la calzada y puntos donde la malla del suelo queda por encima de la calzada.
import { readFileSync } from "node:fs";
import { conditionDem, demOptions, sampleDem } from "../src/terreno/dem.js";
import { Relief } from "../src/terreno/relieve.js";

const name = process.argv[2];
const dir = new URL("../datos/cache/teselas/", import.meta.url);
const meta = JSON.parse(readFileSync(new URL(name + ".json", dir), "utf8"));
const raw = new Float32Array(readFileSync(new URL(name + ".bin", dir)).buffer.slice(0));
const { i, j, S, n } = meta;
const h = conditionDem(raw, n, demOptions(n));
const base = (x, z) => sampleDem(h, n, i, j, 0, 0, S, x, z);
const roads = meta.roads.map(([x, z, u, v, w, c, b]) => Object.assign([x, z, u, v, w, c], { bridge: b }));
const relief = new Relief(base, { X: 0, Z: 0, S });
const t0 = performance.now();
relief.setWaterways(meta.streams.filter((s) => s.cls));
relief.setRoads(roads);
const m = relief.mesh();
const ms = performance.now() - t0;
// Altura de la malla por triángulo (índice por celdas de 16 m).
const P = m.position,
  I = m.index,
  cells = new Map();
for (let t = 0; t < I.length; t += 3) {
  const xs = [P[3 * I[t]], P[3 * I[t + 1]], P[3 * I[t + 2]]],
    zs = [P[3 * I[t] + 2], P[3 * I[t + 1] + 2], P[3 * I[t + 2] + 2]];
  if (Math.max(...xs) - Math.min(...xs) < 1e-6 || Math.max(...zs) - Math.min(...zs) < 1e-6) continue;
  for (let a = Math.floor(Math.min(...xs) / 16); a <= Math.floor(Math.max(...xs) / 16); a++)
    for (let b = Math.floor(Math.min(...zs) / 16); b <= Math.floor(Math.max(...zs) / 16); b++) {
      const k = a * 4096 + b;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(t);
    }
}
const meshY = (x, z) => {
  let best = -Infinity;
  for (const t of cells.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) || []) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    const ax = P[3 * a], az = P[3 * a + 2], bx = P[3 * b], bz = P[3 * b + 2], cx = P[3 * c], cz = P[3 * c + 2];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d,
      l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d,
      l3 = 1 - l1 - l2;
    if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    best = Math.max(best, l1 * P[3 * a + 1] + l2 * P[3 * b + 1] + l3 * P[3 * c + 1]);
  }
  return best;
};
const FAST = new Set(["motorway", "trunk", "primary"]);
const stats = {};
for (const r of roads) {
  if (r.bridge) continue;
  const [x, z, u, v, w, c] = r,
    L = Math.hypot(u - x, v - z);
  if (L < 12) continue;
  const dx = (u - x) / L,
    dz = (v - z) / L;
  const s = (stats[c] ??= { m: 0, pendA: 0, pendD: 0, quiA: 0, quiD: 0, aireA: 0, aireD: 0, ladeo: 0, tapa: 0, pts: 0, peor: 0 });
  const vel = FAST.has(c) ? 100 / 3.6 : 50 / 3.6;
  const A = [],
    D = [],
    X = [];
  for (let t = 0; t <= L; t += 1) {
    const px = x + dx * t,
      pz = z + dz * t;
    if (Math.min(px, pz, S - px, S - pz) < 5) continue;
    A.push(base(px, pz));
    X.push([px, pz].map(Math.round));
    D.push(relief.at(px, pz));
    const lad = Math.abs(relief.at(px - dz * (w / 2 - 0.3), pz + dx * (w / 2 - 0.3)) - relief.at(px + dz * (w / 2 - 0.3), pz - dx * (w / 2 - 0.3))) / (w - 0.6);
    if (lad > s.ladeo) (s.ladeo = lad), (s.wL = [px, pz].map(Math.round));
    for (const o of [0, w / 2 - 0.3, -(w / 2 - 0.3)]) {
      const qx = px - dz * o,
        qz = pz + dx * o,
        y = meshY(qx, qz);
      if (y === -Infinity) continue;
      s.pts++;
      const over = y - (relief.at(qx, qz) - 0.16);
      if (over > s.peor) (s.peor = over), (s.wT = [qx, qz].map(Math.round));
      if (over > 0.1) s.tapa++;
      if (over > 0.21) s.tapaV = (s.tapaV || 0) + 1; // la malla 5 cm por encima de la calzada: se ve
    }
  }
  s.m += A.length;
  for (const [Y, k] of [
    [A, "A"],
    [D, "D"],
  ]) {
    for (let q = 10; q < Y.length; q++) {
      const g = Math.abs(Y[q] - Y[q - 10]) / 10;
      if (g > s["pend" + k]) (s["pend" + k] = g), k === "D" && (s.wP = X[q]);
    }
    for (let q = 20; q < Y.length; q++) {
      const b = Math.abs(Y[q] - 2 * Y[q - 10] + Y[q - 20]) / 10;
      if (b > s["qui" + k]) (s["qui" + k] = b), k === "D" && (s.wQ = X[q - 10]);
    }
    for (let q = 6; q + 6 < Y.length; q++) if (-vel * vel * ((Y[q + 6] - 2 * Y[q] + Y[q - 6]) / 36) > 9.81) s["aire" + k]++;
  }
}
console.log(`${name}: ${m.stats.tris} triángulos, tol ${m.stats.tol.toFixed(2)}, ${ms.toFixed(0)} ms`);
console.log("clase       metros  pend% antes/después  quiebre%  antes/después  aire(m) a/d  ladeo%  tapa(>10cm)  peor(m)");
for (const [c, s] of Object.entries(stats))
  console.log(
    `${c.padEnd(10)} ${String(s.m).padStart(6)}  ${(s.pendA * 100).toFixed(1)}/${(s.pendD * 100).toFixed(1)}  ${(s.quiA * 100).toFixed(2)}/${(s.quiD * 100).toFixed(2)}  ${s.aireA}/${s.aireD}  ${(s.ladeo * 100).toFixed(1)}  ${s.tapa}/${s.pts} (${s.tapaV || 0} >5cm arriba)  ${s.peor.toFixed(2)}  en pend ${s.wP} quiebre ${s.wQ} ladeo ${s.wL} tapa ${s.wT}`,
  );
// Con "x z" después del nombre: corte de costado y a lo largo de la calle más cercana a ese punto.
if (process.argv[4]) {
  const [qx, qz] = [+process.argv[3], +process.argv[4]];
  const hit = relief.segs
    .map((s) => {
      const t = Math.min(s.L, Math.max(0, (qx - s.x) * s.dx + (qz - s.z) * s.dz));
      return { s, t, d: Math.hypot(qx - s.x - s.dx * t, qz - s.z - s.dz * t) };
    })
    .sort((a, b) => a.d - b.d)[0];
  const { s } = hit;
  console.log("tramo", s.r.slice(0, 6).map((v) => (typeof v === "number" ? v.toFixed(1) : v)).join(" "), "prof", Array.from(s.prof, (v) => v.toFixed(2)).join(" "));
  const t0 = hit.t;
  console.log("a lo largo:", Array.from({ length: 21 }, (_, k) => relief.at(s.x + s.dx * (t0 + (k - 10) * 2), s.z + s.dz * (t0 + (k - 10) * 2)).toFixed(2)).join(" "));
  for (let o = -20; o <= 20; o += 2) {
    const x = qx - s.dz * o,
      z = qz + s.dx * o;
    console.log(`costado ${o}: ajustado ${relief.at(x, z).toFixed(2)} dem ${base(x, z).toFixed(2)} malla ${(meshY(x, z) + 0.16).toFixed(2)}`);
  }
}
