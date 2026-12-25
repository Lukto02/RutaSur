// Ortofotos del IGN para el piso, los techos, los árboles y las piletas de cada tesela z14.
import { ignLayers } from "./ign-layers.js";
export { measureSurfaces, applySides, shadeSlabs } from "./ortho-analysis.js";

const N = 16384,
  R = 6378137;
export const ORTHO_SIZE = 2048;
const lon = (x) => (x / N) * 360 - 180;
const lat = (y) =>
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI;
const merc = (t) => ((t / N) * 2 - 1) * Math.PI * R;

/** Capas del IGN que tocan la tesela, de la más vieja a la más nueva. */
export function orthoLayers(i, j) {
  const w = lon(i),
    e = lon(i + 1),
    n = lat(j),
    s = lat(j + 1);
  return ignLayers
    .filter(([, , W, S, E, Nn]) => W < e && E > w && S < n && Nn > s)
    .slice(-6)
    .map((l) => l[0]);
}

export function orthoUrl(i, j, size = ORTHO_SIZE) {
  const layers = orthoLayers(i, j);
  if (!layers.length) return null;
  const bbox = [merc(i), -merc(j + 1), merc(i + 1), -merc(j)]
    .map((v) => v.toFixed(2))
    .join(",");
  return (
    "https://imagenes.ign.gob.ar/geoserver/ows?service=WMS&version=1.1.1&request=GetMap" +
    "&layers=" +
    layers.join(",") +
    "&styles=&srs=EPSG:3857&bbox=" +
    bbox +
    "&width=" +
    size +
    "&height=" +
    size +
    "&format=image/jpeg"
  );
}

let worker,
  next = 0;
const waiting = new Map();
function start() {
  if (worker) return worker;
  worker = new Worker(new URL("./ortho.worker.js", import.meta.url), {
    type: "module",
  });
  worker.onmessage = ({ data }) => {
    waiting.get(data.id)?.(data.result);
    waiting.delete(data.id);
  };
  worker.onerror = (e) => {
    console.warn("ortofoto", e.message);
    for (const done of waiting.values()) done(null);
    waiting.clear();
  };
  return worker;
}

/**
 * Empieza a bajar la ortofoto de la tesela (si hay vuelo del IGN). Devuelve null si no hay
 * cobertura o un objeto con analyze(houses, roads, S, X, Z) que resuelve
 * { bitmap, roofs, trees, pools } en metros del mundo o null.
 */
export function requestOrtho(i, j, fallback) {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined")
    return null;
  const url = orthoUrl(i, j);
  if (!url) return null;
  const id = ++next;
  start().postMessage({ type: "load", id, url, fallback, size: ORTHO_SIZE });
  return {
    drop() {
      worker?.postMessage({ type: "drop", id });
    },
    analyze(houses, roads, S, X, Z, lots = []) {
      const k = ORTHO_SIZE / S;
      const offsets = new Uint32Array(houses.length + 1);
      let total = 0;
      houses.forEach((h, n) => {
        offsets[n] = total;
        total += h.vertices.length;
      });
      offsets[houses.length] = total;
      const flat = new Float32Array(total * 2);
      let p = 0;
      for (const h of houses)
        for (const [x, z] of h.vertices) {
          flat[p++] = (x - X) * k;
          flat[p++] = (z - Z) * k;
        }
      // Tramo: extremos, ancho de la máscara (calzada + 80 cm por lado) y media calzada.
      const segs = new Float32Array(roads.length * 6);
      roads.forEach((r, n) => {
        segs.set(
          [
            (r[0] - X) * k,
            (r[1] - Z) * k,
            (r[2] - X) * k,
            (r[3] - Z) * k,
            (r[4] + 1.6) * k,
            (r[4] / 2) * k,
          ],
          n * 6,
        );
      });
      // Calles internas de estacionamiento (polilíneas): alrededor el piso es asfalto.
      const lotSegs = [];
      for (const line of lots)
        for (let n = 1; n < line.length; n++)
          lotSegs.push(
            (line[n - 1][0] - X) * k,
            (line[n - 1][1] - Z) * k,
            (line[n][0] - X) * k,
            (line[n][1] - Z) * k,
          );
      const lotArr = new Float32Array(lotSegs);
      return new Promise((done) => {
        waiting.set(id, (result) => {
          if (!result) return done(null);
          const m = 1 / k;
          const trees = [];
          for (let n = 0; n < result.trees.length; n += 9)
            trees.push({
              x: X + result.trees[n] * m,
              z: Z + result.trees[n + 1] * m,
              radius: result.trees[n + 2],
              color: [
                result.trees[n + 3] / 255,
                result.trees[n + 4] / 255,
                result.trees[n + 5] / 255,
              ],
              forest: result.trees[n + 6],
              // Corrimiento de la copa hacia la calle, en metros (ortho.worker.js).
              lean: result.trees[n + 7] || result.trees[n + 8] ? [result.trees[n + 7], result.trees[n + 8]] : null,
            });
          const pools = [];
          for (let n = 0; n < result.pools.length; n += 5)
            pools.push({
              x: X + result.pools[n] * m,
              z: Z + result.pools[n + 1] * m,
              a: result.pools[n + 2] * m,
              b: result.pools[n + 3] * m,
              angle: result.pools[n + 4],
            });
          done({
            bitmap: result.bitmap,
            surfaces: result.surfaces,
            roadColors: result.roadColors,
            sides: result.sides,
            verges: result.verges,
            pales: result.pales,
            balance: result.balance,
            grassGain: result.grassGain,
            shares: result.shares,
            tono: result.tono,
            bands: result.bands,
            roofs: result.roofs,
            trees,
            pools,
            empty: result.empty,
            timing: result.timing,
          });
        });
        worker.postMessage(
          {
            type: "analyze",
            id,
            size: ORTHO_SIZE,
            mpp: m_(S),
            houses: flat,
            offsets,
            roads: segs,
            lots: lotArr,
          },
          [flat.buffer, offsets.buffer, segs.buffer, lotArr.buffer],
        );
      });
    },
  };
}
const m_ = (S) => S / ORTHO_SIZE;
