// Contornos con altura de GlobalBuildingAtlas (LoD1, TUM) para todo el país, leídos directo del
// GeoParquet público de source.coop con pedidos por rango (el servidor permite CORS). Los archivos
// son de 5° × 5° y vienen ordenados en el espacio: cada grupo de filas (~16.000 edificios, ~0,9 MB
// con la altura y el contorno) cubre un cuadrado chico, así que una tesela z14 baja de 1 a 5 grupos.
// Overture trae la misma forma (casi todo Google Open Buildings) pero sin altura fuera de lo
// etiquetado en OSM: en el centro de Córdoba 4 de 1.458 edificios tenían altura y el resto salía
// de 3,4 a 8,2 m por el área, con torres de 10 a 20 pisos en la foto.
import { asyncBufferFromUrl, parquetMetadataAsync, parquetRead } from "hyparquet";
import { decompress } from "fzstd";
import { gbaHeight } from "./alturas.js";
import { boxesOf, expand } from "./gba-indice.js";

export const base = "https://data.source.coop/tge-labs/globalbuildingatlas-lod1/";
const compressors = { ZSTD: (input) => decompress(input) };
const files = new Map(),
  groups = new Map();

// w065_s30_w060_s35: oeste, norte, este y sur del cuadrado de 5°.
export function fileName(lon, lat) {
  const w = Math.floor(lon / 5) * 5,
    n = Math.ceil(lat / 5) * 5;
  const lo = (v) => (v < 0 ? "w" : "e") + String(Math.abs(v)).padStart(3, "0"),
    la = (v) => (v <= 0 ? "s" : "n") + String(Math.abs(v)).padStart(2, "0");
  return `${lo(w)}_${la(n)}_${lo(w + 5)}_${la(n - 5)}.parquet`;
}

const num = (v) => (typeof v === "bigint" ? Number(v) : +v);
let useSaved = true;
async function savedIndex(name) {
  // En node (pruebas, survey) no hay de dónde pedirlo.
  if (!useSaved || typeof location === "undefined") return null;
  try {
    const r = await fetch(new URL("/gba/" + name.replace(".parquet", ".json"), location.origin));
    // vite contesta index.html por lo que no existe.
    return r.ok && /json/.test(r.headers.get("content-type")) ? expand(await r.json()) : null;
  } catch {
    return null;
  }
}
// Los edificios con el centro en la tesela (i, j), como los da `group`. Quedan guardados en el navegador: volver a un
// lugar no baja de nuevo sus 2 a 6 MB, que era lo más lento de la carga (el servidor pide revalidar siempre).
const STORE = "rutasur-gba-1",
  KEEP = 300;
async function tileRows(i, j, find) {
  const key = "https://rutasur.local/gba/" + i + "/" + j;
  const store = await globalThis.caches?.open(STORE).catch(() => null);
  try {
    const hit = await store?.match(key);
    if (hit) {
      const a = new Float64Array(await hit.arrayBuffer()),
        out = [];
      for (let p = 0; p < a.length; ) {
        const n = a[p + 1];
        out.push({ h: a[p], v: a.subarray(p + 2, p + 2 + n) });
        p += 2 + n;
      }
      return out;
    }
  } catch {}
  const rows = await find();
  if (store) {
    const a = new Float64Array(rows.reduce((n, r) => n + 2 + r.v.length, 0));
    let p = 0;
    for (const { h, v } of rows) {
      a[p] = h;
      a[p + 1] = v.length;
      a.set(v, p + 2);
      p += 2 + v.length;
    }
    // Sin esperar: si no hay lugar, no se guarda y listo.
    store
      .put(key, new Response(a.buffer))
      .then(() => store.keys())
      .then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - KEEP)).map((k) => store.delete(k))))
      .catch(() => {});
  }
  return rows;
}
function open(name) {
  if (!files.has(name))
    files.set(
      name,
      (async () => {
        // El índice guardado (gba-indice.js); si no está, el pie del archivo.
        // no-store: con la caché del navegador los pedidos por rango de un mismo archivo esperan de a uno su entrada
        // (14 pedidos juntos tardaban 12 s; así, 2). Lo que se usa lo guarda tileRows.
        const requestInit = { cache: "no-store" };
        const saved = await savedIndex(name);
        if (saved) return { ...saved, file: await asyncBufferFromUrl({ url: base + name, byteLength: saved.byteLength, requestInit }), saved: true };
        const file = await asyncBufferFromUrl({ url: base + name, requestInit });
        const metadata = await parquetMetadataAsync(file);
        return { file, metadata, list: boxesOf(metadata) };
      })().catch((e) => {
        files.delete(name);
        throw e;
      }),
    );
  return files.get(name);
}

// Un grupo de filas, ya pasado a coordenadas de teselas z14 (fraccionarias): [x, z, ...] por edificio.
function group(name, src, k) {
  const key = name + "#" + k;
  if (!groups.has(key)) {
    const g = src.list[k];
    groups.set(
      key,
      new Promise((ok, fail) =>
        parquetRead({
          file: src.file,
          metadata: src.metadata,
          columns: ["height", "geometry"],
          rowStart: g.start,
          rowEnd: g.end,
          compressors,
          onComplete: (rows) => {
            const out = [];
            for (const [h, geo] of rows) {
              const ring =
                geo?.type === "Polygon"
                  ? geo.coordinates[0]
                  : geo?.type === "MultiPolygon"
                    ? geo.coordinates[0]?.[0]
                    : null;
              if (!ring || ring.length < 4) continue;
              const v = new Float64Array(2 * (ring.length - 1));
              for (let q = 0; q < ring.length - 1; q++) {
                const [lon, lat] = ring[q];
                v[2 * q] = ((lon + 180) / 360) * 16384;
                const s = Math.sin((lat * Math.PI) / 180);
                v[2 * q + 1] = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 16384;
              }
              out.push({ h: num(h), v });
            }
            ok(out);
          },
        }).catch(fail),
      ).catch((e) => {
        groups.delete(key);
        throw e;
      }),
    );
    // No guardar más de ~60 grupos decodificados (unos 60 km² de ciudad densa).
    if (groups.size > 60) groups.delete(groups.keys().next().value);
  }
  return groups.get(key);
}

const lonOf = (i) => (i / 16384) * 360 - 180,
  latOf = (j) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / 16384))) * 180) / Math.PI;

// Contornos de la tesela z14 (i, j) en metros locales (X, Z esquina, size lado), con la altura.
export async function gbaFootprints(i, j, X, Z, size) {
  const w = lonOf(i),
    e = lonOf(i + 1),
    n = latOf(j),
    s = latOf(j + 1);
  const names = new Set([fileName(w, n), fileName(e - 1e-9, n), fileName(w, s + 1e-9), fileName(e - 1e-9, s + 1e-9)]);
  const read = async (name) => {
    const src = await open(name);
    const wanted = [];
    src.list.forEach((g, k) => {
      if (g.x0 < e && g.x1 > w && g.y0 < n && g.y1 > s) wanted.push(k);
    });
    return Promise.all(wanted.map((k) => group(name, src, k))).catch((err) => {
      if (!src.saved) throw err;
      // El archivo cambió y el índice guardado quedó viejo: con el pie de verdad.
      useSaved = false;
      files.delete(name);
      return read(name);
    });
  };
  const inTile = async () => {
    const out = [];
    for (const name of names)
      for (const rows of await read(name))
        for (const row of rows) {
          // Con las mismas cuentas de abajo: el centro es el promedio de los vértices.
          const m = row.v.length / 2;
          let x = 0,
            z = 0;
          for (let q = 0; q < m; q++) {
            x += row.v[2 * q];
            z += row.v[2 * q + 1];
          }
          x /= m;
          z /= m;
          if (!(x < i || z < j || x >= i + 1 || z >= j + 1)) out.push(row);
        }
    return out;
  };
  const result = [];
  for (const { h, v } of await tileRows(i, j, inTile)) {
    const m = v.length / 2;
    let x = 0,
      z = 0,
      area = 0;
    for (let q = 0; q < m; q++) {
      x += v[2 * q];
      z += v[2 * q + 1];
      const r = (q + 1) % m;
      area += v[2 * q] * v[2 * r + 1] - v[2 * r] * v[2 * q + 1];
    }
    x /= m;
    z /= m;
    if (x < i || z < j || x >= i + 1 || z >= j + 1) continue;
    area = Math.abs(area / 2) * size * size;
    if (area < 8) continue;
    const vertices = [];
    for (let q = 0; q < m; q++) vertices.push([X + (v[2 * q] - i) * size, Z + (v[2 * q + 1] - j) * size]);
    result.push({
      vertices,
      x: X + (x - i) * size,
      z: Z + (z - j) * size,
      h: Math.min(300, gbaHeight(h)),
      raw: h,
      gba: true,
    });
  }
  return result.length ? result : null;
}
