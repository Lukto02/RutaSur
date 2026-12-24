// Playas de peaje (peaje.js) en node, sin dibujar: con las calles de OpenFreeMap y los carriles de public/osm, cuántas
// vías entran en cada una y dónde queda. Uso: node survey/playas.mjs [desde] [hasta] | lat,lon ...
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { placeTolls, juntar } from "../src/calles/peaje.js";
import { carriageway, WIDTHS } from "../src/calles/carriageway.js";
import { applyLanes } from "../src/mapa/osm-details.js";
const N = 16384,
  dir = "survey/cache/peajes/teselas/";
mkdirSync(dir, { recursive: true });
const todos = JSON.parse(readFileSync("public/peajes.json")).peajes,
  args = process.argv.slice(2),
  lista = args[0]?.includes(",") ? args.map((a) => a.split(",").map(Number)).flatMap(([a, b]) => todos.filter((q) => Math.hypot(q[0] - a, q[1] - b) < 0.006)) : todos.slice(+args[0] || 0, +args[1] || 1e9);
let url;
const proj = (lat, lon) => [((lon + 180) / 360) * N, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N];
export async function calles(i, j) {
  const f = `${dir}${i}-${j}.pbf`;
  if (!existsSync(f)) {
    url ??= (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
    writeFileSync(f, Buffer.from(await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer()));
  }
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + 0.5)) / N))) * 180) / Math.PI,
    S = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N,
    l = new VectorTile(new Pbf(new Uint8Array(readFileSync(f)))).layers.transportation,
    roads = [];
  for (let n = 0; n < l.length; n++) {
    const q = l.feature(n),
      p = q.properties;
    if (q.type !== 2 || !WIDTHS[p.class] || p.brunnel === "tunnel") continue;
    for (const path of q.loadGeometry())
      for (let k = 1; k < path.length; k++) {
        const [x, z, u, v] = [path[k - 1], path[k]].flatMap((t) => [(t.x / l.extent) * S, (t.y / l.extent) * S]);
        if (Math.hypot(u - x, v - z) < 0.1) continue;
        roads.push(Object.assign([x, z, u, v, WIDTHS[p.class], p.class, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { ramp: !!p.ramp, oneway: p.oneway === 1 ? 1 : p.oneway === -1 ? -1 : 0, bridge: p.brunnel === "bridge" || p.layer > 0 ? 1 : 0, dirt: p.class === "track", way: n }));
      }
  }
  const o = `public/osm/${i >> 3}-${j >> 3}.json`;
  if (existsSync(o)) {
    const data = JSON.parse(readFileSync(o)),
      lanes = (data.n || []).map(([c, ...xz]) => ({ lanes: c, points: xz.reduce((a, _, k) => (k % 2 ? a : [...a, [((i >> 3) * 8 + (xz[k] * 8) / 65536 - i) * S, ((j >> 3) * 8 + (xz[k + 1] * 8) / 65536 - j) * S]]), []) }));
    applyLanes(roads, lanes.filter((q) => q.points.some(([x, z]) => x > -200 && x < S + 200 && z > -200 && z < S + 200)));
  }
  for (const r of roads) {
    const c = carriageway(r[5], r.oneway, r.ramp, r.lanes, 0);
    r[4] = r.ancho = c.width;
    r.laneCount = c.lanes;
  }
  return { roads, S };
}
export async function playasDe(i, j, filas = todos) {
  const { roads, S } = await calles(i, j),
    at = (lat, lon) => {
      const [x, z] = proj(lat, lon);
      return [(x - i) * S, (z - j) * S];
    },
    inside = (x, z) => x >= 0 && x < S && z >= 0 && z < S,
    m = juntar(filas, roads, { at, inside });
  const quedan = roads.filter((r) => !m.has(r));
  return { roads: quedan, S, juntados: m.size, playas: placeTolls(filas, quedan, { at, inside }) };
}
if (process.argv[1]?.endsWith("playas.mjs")) {
  const ts = new Map();
  for (const q of lista) {
    const [x, y] = proj(q[0], q[1]).map(Math.floor);
    ts.set(x + "," + y, [x, y]);
  }
  const t0 = performance.now();
  let hist = {};
  for (const [i, j] of ts.values()) {
    try {
      const { playas, juntados } = await playasDe(i, j);
      if (!playas.length) console.log(i, j, "sin calle");
      for (const t of playas) {
        const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + 0.5)) / N))) * 180) / Math.PI,
          S = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N,
          ll = [((Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + t.z / S)) / N))) * 180) / Math.PI).toFixed(5), (((i + t.x / S) / N) * 360 - 180).toFixed(5)];
        const n = t.vias(1).length,
          k = t.libre ? (t.apretado ? "APRETADO" : "libre") : n < t.quiere ? "achicado" : "bien";
        hist[k] = (hist[k] || 0) + 1;
        console.log(ll.join(), t.name || "-", t.seg[5] + (t.seg.ramp ? "_link" : ""), t.mano ? "1 mano" : "2 manos", `carriles ${t.carriles} (${t.w0.toFixed(1)} m)`, t.libre ? k : `vías ${n}/${t.quiere} ancho ${(t.der - t.izq).toFixed(1)} isla ${t.isla} embudo ${t.A - 32 | 0} corrida ${t.corrida} ${k}`, juntados ? "juntados " + juntados : "");
      }
    } catch (e) {
      console.log(i, j, e.stack.split("\n").slice(0, 3).join(" "));
    }
  }
  console.log(hist, Math.round(performance.now() - t0) + " ms");
}
