import { PMTiles } from "pmtiles";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const source = new PMTiles(
  "https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/buildings.pmtiles",
);
export async function footprints(i, j, X, Z, size) {
  const bytes = await source.getZxy(14, i, j, AbortSignal.timeout(9000));
  if (!bytes) return;
  const l = new VectorTile(new Pbf(new Uint8Array(bytes.data))).layers.building;
  const result = [];
  for (let k = 0; k < (l?.length || 0); k++) {
    const f = l.feature(k),
      p = f.properties;
    if (p.is_underground || p.min_height > 2 || p.subtype === "roof") continue;
    for (const ring of f.loadGeometry()) {
      const v = ring.slice(0, -1);
      if (v.length < 3) continue;
      let x = 0,
        z = 0,
        area = 0;
      const vertices = v.map((q, k) => {
        const next = ring[k + 1];
        area += q.x * next.y - next.x * q.y;
        x += q.x;
        z += q.y;
        return [X + (q.x * size) / l.extent, Z + (q.y * size) / l.extent];
      });
      x /= v.length;
      z /= v.length;
      area *= 0.5 * (size / l.extent) ** 2;
      if (x < 0 || z < 0 || x >= l.extent || z >= l.extent || area < 8)
        continue;
      const estimate = area < 140 ? 3.4 : area < 420 ? 6.6 : 8.2;
      const h = Math.max(
        2.6,
        Math.min(300, +p.height || p.num_floors * 3.2 || estimate),
      );
      result.push({
        // Si la altura vino de los datos (si no, la estima refineHouses con los vecinos).
        known: !!(+p.height || +p.num_floors),
        vertices,
        x: X + (x * size) / l.extent,
        z: Z + (z * size) / l.extent,
        h,
      });
    }
  }
  return result.length ? result : null;
}
