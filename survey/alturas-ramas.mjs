// Revisa las alturas de las calzadas que volcó survey/volcar-calles.mjs con la lógica de bridges.js:
// autopistas o rutas levantadas por una rama (joroba en la autopista), pendientes de más del 8 %,
// tramos en V entre dos puentes y quiebres fuertes de pendiente en un nudo.
//   node survey/alturas-ramas.mjs nombre [nombre...]
import { readFileSync } from "node:fs";
// NUEVO=1 usa rasante.js (la lógica nueva); si no, la de bridges.js.
const { gradeRoads, rise } = await import(process.env.NUEVO ? "../src/calles/rasante.js" : "../src/calles/bridges.js");

for (const name of process.argv.slice(2)) {
  const data = JSON.parse(readFileSync(new URL(`./cache/cruces/${name}-calles.json`, import.meta.url)));
  const tiles = new Map();
  for (const d of data.roads) {
    const r = [...d.p];
    Object.assign(r, { ramp: d.ramp, oneway: d.oneway, bridge: d.bridge, level: d.level, ring: d.ring, name: d.name });
    if (!tiles.has(d.tile)) tiles.set(d.tile, []);
    tiles.get(d.tile).push(r);
  }
  const ll = (x, z) => {
    const N = 16384,
      lat0 = data.ll[0],
      m = data.size;
    // Aproximado (alcanza para ubicar): metros a grados alrededor del origen.
    return [(lat0 - z / 111320).toFixed(6), (data.ll[1] + x / (111320 * Math.cos((lat0 * Math.PI) / 180))).toFixed(6)];
  };
  const main = (r) => !r.ramp && (r[5] === "motorway" || r[5] === "trunk") && !r.bridge;
  let humps = 0,
    steep = 0,
    vees = 0,
    kinks = 0,
    steps = 0;
  const seen = new Set();
  for (const [tile, roads] of tiles) {
    gradeRoads(roads);
    // Lo mismo sin las ramas: lo que sobra en una autopista es joroba puesta por una rama.
    const bare = roads.filter((r) => !r.ramp).map((r) => Object.assign([...r], { bridge: r.bridge, level: r.level }));
    gradeRoads(bare);
    const without = new Map();
    for (const r of bare) {
      without.set(r[0] + "," + r[1], r.start);
      without.set(r[2] + "," + r[3], r.end);
    }
    const slopes = new Map();
    for (const r of roads) {
      const L = r.lengthM;
      for (const [k, x, z, h] of [
        [0, r[0], r[1], r.start],
        [2, r[2], r[3], r.end],
      ]) {
        const key = x + "," + z;
        if (main(r) && h - (without.get(key) ?? 0) > 0.3 && !seen.has("h" + key)) {
          seen.add("h" + key);
          humps++;
          if (humps <= 12) console.log(name, "joroba en", r[5], ll(x, z).join(","), "sube", (h - (without.get(key) ?? 0)).toFixed(2), "m por una rama");
        }
        // Pendiente con que el tramo sale de este nudo (hacia adentro del tramo).
        const h0 = rise(r, k ? L : 0),
          g = (rise(r, k ? L - 0.5 : 0.5) - h0) / 0.5;
        if (!slopes.has(key)) slopes.set(key, []);
        slopes.get(key).push([g, r, h0]);
      }
      // Pendiente máxima dentro del tramo.
      let gmax = 0,
        lo = Infinity;
      for (let t = 0; t + 2 <= L; t += 2) {
        gmax = Math.max(gmax, Math.abs(rise(r, t + 2) - rise(r, t)) / 2);
        lo = Math.min(lo, rise(r, t + 1));
      }
      if (gmax > 0.08 && !seen.has(r)) {
        seen.add(r);
        steep++;
        if (steep <= 8) console.log(name, "pendiente", (gmax * 100).toFixed(1) + "%", r[5], r.ramp ? "rama" : "", r.bridge ? "puente" : "", ll(r[0], r[1]).join(","));
      }
      if (!r.bridge && r.start > 1.5 && r.end > 1.5 && Math.min(r.start, r.end) - lo > 1) {
        vees++;
        if (vees <= 8) console.log(name, "tramo en V", r[5], r.ramp ? "rama" : "", L.toFixed(0) + " m", r.start.toFixed(1), "→", lo.toFixed(1), "→", r.end.toFixed(1), ll(r[0], r[1]).join(","));
      }
    }
    // Nudos de dos tramos (la calle sigue): quiebre de pendiente (una sale subiendo y la otra no baja).
    for (const [key, list] of slopes) {
      // Escalón en el nudo: los tramos que se juntan no llegan a la misma altura.
      const hs = list.map((q) => q[2]);
      if (Math.max(...hs) - Math.min(...hs) > 0.05) {
        steps++;
        if (steps <= 8) console.log(name, "escalón", (Math.max(...hs) - Math.min(...hs)).toFixed(2), "m", list.map((q) => q[1][5] + (q[1].ramp ? "_link" : "")).join("+"), ll(...key.split(",").map(Number)).join(","));
      }
      if (list.length !== 2) continue;
      const k = list[0][0] + list[1][0];
      if (Math.abs(k) > 0.05) {
        kinks++;
        if (kinks <= 8) console.log(name, "quiebre", (k * 100).toFixed(1) + "%", list[0][1][5], list[0][1].ramp ? "rama" : "", ll(...key.split(",").map(Number)).join(","));
      }
    }
  }
  console.log(name, "jorobas", humps, "pendientes>8%", steep, "tramos en V", vees, "quiebres>5%", kinks, "escalones", steps);
}
