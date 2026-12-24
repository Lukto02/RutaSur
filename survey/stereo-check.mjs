import { readFileSync, readdirSync } from "node:fs";
import { parsePhoto, edges } from "../src/fotos/panorama-geometry.js";
import { writeFileSync } from "node:fs";
import { stereo, pairKey, selectFit } from "../src/fotos/stereo.js";
import { footprints } from "../src/mapa/overture.js";
const rosario = process.argv.includes("rosario");
const path = rosario ? "survey/cache/stereo-rosario/" : "survey/cache/stereo/",
  db = JSON.parse(readFileSync("public/masks.json")).items;
const project = (lat, lon) => [
  ((lon + 180) * 16384) / 360,
  (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 8192,
];
const [X, Z] = rosario
    ? project(-32.9452721, -60.6374851)
    : project(-34.349974, -58.791524),
  size =
    (40075017 * Math.cos(((rosario ? 32.945 : 34.35) * Math.PI) / 180)) / 16384;
const photos = readdirSync(path)
  .filter((s) => s.endsWith(".json"))
  .map((f) => {
    const p = parsePhoto(JSON.parse(readFileSync(path + f)));
    const [x, z] = project(p.lat, p.lon);
    const mask = new Uint8Array(7680),
      r = db[p.id].runs;
    let n = 0;
    for (let i = 0; i < r.length; i += 2) {
      mask.fill(r[i], n, n + r[i + 1]);
      n += r[i + 1];
    }
    return {
      ...p,
      x: (x - X) * size,
      z: (z - Z) * size,
      y: 2.35,
      mask,
      gray: readFileSync(path + p.id + ".bin"),
      width: 2048,
      height: 1024,
    };
  });
const i = Math.floor(X),
  j = Math.floor(Z),
  bytes = rosario ? [] : readFileSync("public/escobar/" + i + "-" + j + ".bin");
const walls = [];
for (let k = 0; k < bytes.length;) {
  const n = bytes[k++],
    h = bytes[k++] / 5,
    vertices = [];
  let x = 0,
    z = 0;
  for (let a = 0; a < n; a++) {
    const u = (i - X + bytes.readInt16LE(k) / 24576) * size,
      v = (j - Z + bytes.readInt16LE(k + 2) / 24576) * size;
    vertices.push([u, v]);
    x += u / n;
    z += v / n;
    k += 4;
  }
  if (Math.hypot(x, z) < 125)
    walls.push(...edges({ vertices, x, z, h, base: 0 }));
}

import { match } from "../src/fotos/panorama.js";
const outlines = rosario
  ? (await footprints(i, j, (i - X) * size, (j - Z) * size, size)).map((h) => ({
      ...h,
      base: 0,
    }))
  : [...new Set(walls.map((w) => w.house))];
const cuadra = process.argv.includes("cuadra");
const center = cuadra ? { x: 35, z: -40 } : { x: 0, z: 0 };
const jobs = match(
  { tiles: new Map([[0, { outlines }]]) },
  center,
  photos.filter(
    (p) => Math.abs(p.x - center.x) < 104 && Math.abs(p.z - center.z) < 104,
  ),
);
const output = "public/stereo-pairs.json";
const cache = process.argv.includes("reset")
  ? {
      license: "CC-BY-SA-4.0",
      source: "Panoramax, créditos por id en masks.json",
      pairs: {},
    }
  : JSON.parse(readFileSync(output));
let pairs = 0,
  hits = 0;
for (const job of jobs)
  for (const w of job.walls) {
    const p = job.photo,
      results = [];
    for (const q of w.views) {
      pairs++;
      const fit = stereo(w, p, q);
      if (!fit) continue;
      cache.pairs[pairKey(w, p, q)] = { ...fit, id: q.id };
      results.push({ ...fit, id: q.id });
    }
    const fit = selectFit(results);
    if (fit) {
      const residual = fit.points
        .map((t) => Math.abs(t.d - fit.depth))
        .sort((a, b) => a - b);
      console.log(
        w.x.toFixed(1),
        w.z.toFixed(1),
        p.id.slice(0, 5),
        fit.ids.map((id) => id.slice(0, 5)).join("+"),
        fit.points.length,
        fit.depth.toFixed(2),
        residual[Math.floor(residual.length / 2)].toFixed(2),
      );
      hits++;
    }
  }
console.log({
  photos: photos.length,
  walls: jobs.reduce((n, j) => n + j.walls.length, 0),
  pairs,
  hits,
});
if (process.argv.includes("bake"))
  writeFileSync(
    output,
    JSON.stringify(cache, (k, v) =>
      typeof v === "number" ? Math.round(v * 1000) / 1000 : v,
    ),
  );
