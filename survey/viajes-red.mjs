// Las calles del juego en node: las teselas z14 de OpenFreeMap (las mismas que pide world.js), con los tramos armados como en world.js
// (clase, mano, túneles afuera, puentes) para el grafo de city.js. Lo usan viajes-armar.mjs y viajes-revisar.mjs.
import fs from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { WIDTHS } from "../src/calles/carriageway.js";
const N = 16384;
export const fx = (lon) => ((lon + 180) / 360) * N;
export const fy = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
export const ll = (u, v) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / N))) * 180) / Math.PI, (u / N) * 360 - 180];
export const CACHE = process.env.TESELAS || new URL("./cache/viajes", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
fs.mkdirSync(CACHE, { recursive: true });
let plantilla;
export async function bajar(claves) {
  const q = [...new Set(claves)].filter((k) => !fs.existsSync(CACHE + "/" + k));
  if (!q.length) return;
  plantilla ??= (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (q.length) {
        const k = q.pop(),
          [i, j] = k.split("-");
        for (let n = 0; n < 3; n++)
          try {
            const r = await fetch(plantilla.replace("{z}", 14).replace("{x}", i).replace("{y}", j), { signal: AbortSignal.timeout(20000) });
            if (r.ok || r.status === 404) {
              fs.writeFileSync(CACHE + "/" + k, r.ok ? Buffer.from(await r.arrayBuffer()) : "");
              break;
            }
          } catch {}
      }
    }),
  );
}
/** Un mundo con el origen en (lat, lon), como el que arma main.js al aparecer ahí. */
export class Mundo {
  constructor(lat, lon) {
    this.x = fx(lon);
    this.z = fy(lat);
    this.size = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / N;
    this.tiles = new Map();
    this.clock = 0;
  }
  xz = (lat, lon) => [(fx(lon) - this.x) * this.size, (fy(lat) - this.z) * this.size];
  ll = (x, z) => ll(this.x + x / this.size, this.z + z / this.size);
  clave = (x, z) => Math.floor(this.x + x / this.size) + "-" + Math.floor(this.z + z / this.size);
  pon(k) {
    if (this.tiles.has(k)) return;
    const [i, j] = k.split("-").map(Number),
      S = this.size,
      X = (i - this.x) * S,
      Z = (j - this.z) * S,
      roads = [];
    const buf = fs.readFileSync(CACHE + "/" + k),
      L = buf.length ? new VectorTile(new Pbf(buf)).layers.transportation : null,
      nombres = [];
    for (let q = 0; q < (L?.length || 0); q++) {
      const f = L.feature(q),
        p = f.properties,
        w = WIDTHS[p.class];
      if (!w || f.type !== 2) continue;
      for (const g of f.loadGeometry())
        for (let n = 1; n < g.length; n++) {
          const [x, z, u, v] = [X + (g[n - 1].x * S) / L.extent, Z + (g[n - 1].y * S) / L.extent, X + (g[n].x * S) / L.extent, Z + (g[n].y * S) / L.extent];
          if (Math.hypot(u - x, v - z) < 0.1) continue;
          if (p.brunnel === "tunnel") {
            const l = Math.hypot(u - x, v - z);
            (this.tuneles ??= []).push({ x: (x + u) / 2, z: (z + v) / 2, l, clase: p.class });
            if (!this.conTuneles) continue;
          }
          const r = [x, z, u, v, w, p.class, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
          r.ramp = !!p.ramp;
          r.oneway = p.oneway === 1 ? 1 : p.oneway === -1 ? -1 : 0;
          r.surface = p.surface;
          r.dirt = p.class === "track" || (p.surface === "unpaved" && !["motorway", "trunk", "primary"].includes(p.class));
          r.bridge = p.brunnel === "bridge" || p.layer > 0 ? Math.min(3, Math.max(1, +p.layer || 1)) : 0;
          r.lanes = r.oneway ? 1 : 2;
          roads.push(r);
        }
    }
    this.tiles.set(k, { X, Z, mx: X + S / 2, mz: Z + S / 2, roads, signals: [], busStops: [], nombres });
  }
}
/**
 * Las puntas sueltas que en el mapa base quedaron a metros una de otra (el borde de una tesela, una rotonda recortada): se cosen con
 * un tramo corto, sólo para buscar el trazado. En el juego la ruta se ve seguida, y viajes.js guía igual por ahí. Devuelve lo cosido.
 */
export function coser(m, g, r = 5) {
  const pares = [];
  for (const l of g.nodes.values())
    for (const n of l)
      if (n.edges.length === 1) {
        let mejor = null;
        for (const e of g.near(n.x, n.z, r)) {
          if (n.edges.includes(e)) continue;
          for (const q of [e.a, e.b]) {
            const d = Math.hypot(q.x - n.x, q.z - n.z);
            if (q !== n && d < (mejor?.d ?? r)) mejor = { d, x: q.x, z: q.z, e, nudo: true };
          }
          const t = Math.max(0, Math.min(e.len, (n.x - e.ax) * e.ux + (n.z - e.az) * e.uz)),
            d = Math.hypot(e.ax + e.ux * t - n.x, e.az + e.uz * t - n.z);
          if (d < (mejor?.d ?? r) - 1) mejor = { d, x: e.ax + e.ux * t, z: e.az + e.uz * t, e };
        }
        if (mejor) pares.push([n, mejor]);
      }
  return pares;
}
export { N };
