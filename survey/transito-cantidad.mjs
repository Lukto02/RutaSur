// Cuántos vehículos pone el tránsito en cada lugar volcado (survey/volcar-transito.mjs), por hora, y la mezcla.
//   node survey/transito-cantidad.mjs [nombre ...]
import { readdirSync } from "node:fs";
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(new URL("./cache/transito-real/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
import { City } from "../src/transito/city.js";
process.argv.splice(2, 99, "0", "0", names[0]);
const { cargar } = await import("./transito-real.mjs");
for (const n of names) {
  const w = cargar(n),
    out = [];
  let km = "";
  for (const h of [3, 8, 14.5, 22]) {
    const c = new City(null, { count: 999, seed: 5 });
    c.hour = h;
    for (let k = 0; k < 200; k++) c.graph.sync(w, 50);
    c.manage({ x: 0, z: 0, vx: 0, vz: 0 }, null);
    out.push(`${h} h: ${c.target}`);
    if (h === 14.5) {
      const l = {};
      for (const { e } of c.pool) l[(e.rural ? "campo " : "") + e.kind] = (l[(e.rural ? "campo " : "") + e.kind] || 0) + e.len / 1000;
      km = `R ${Math.round(c.reach)} m; ` + Object.entries(l).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ");
    }
  }
  console.log(n.padEnd(14), out.join("  "), "|", km);
}
