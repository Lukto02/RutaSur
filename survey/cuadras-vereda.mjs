// Cuántos paños nuevos de linea.js (tapias, rellenos y paredes corridas) quedan en la vereda o en la calzada de alguna calle o peatonal,
// en varias ciudades y sin navegador. Con otra versión de linea.js en LINEA se compara antes y ahora:
//   LINEA=../vieja/linea.mjs node survey/cuadras-vereda.mjs nombre,lat,lon ...
// Aproximado: no conoce lo dibujado de más (ochavas del asfalto), ni plazas, ni lugares a mano. BASE=carpeta usa los módulos de otra copia.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const nada = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === "measureText" ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => { const c = { width: 0, height: 0 }, x = nada(); x.canvas = c; c.getContext = () => x; return c; }, createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const base = pathToFileURL(path.resolve(process.env.BASE || ".") + "/"),
  { houses } = await import(new URL("src/mapa/fondo.js", base)).catch(() => ({})),
  gba = houses ? null : await import(new URL("src/mapa/gba.js", base)),
  { closest } = await import(new URL("src/fisica/physics.js", base)),
  sub = await import(new URL("src/barrios/suburb.js", base)),
  lin = await import(process.env.LINEA ? pathToFileURL(path.resolve(process.env.LINEA)) : new URL("src/barrios/linea.js", base));
const huellas = gba?.gbaFootprints || (await import(new URL("src/mapa/gba.js", base))).gbaFootprints;
const ANCHO = { motorway: 12, trunk: 14, primary: 13, secondary: 11, tertiary: 9, minor: 8, service: 4 },
  N = 16384;
const plantilla = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
let T = [0, 0, 0, 0, 0];
for (const lugar of process.argv.slice(2)) {
  const [nombre, la, lo] = lugar.split(","),
    lat = +la,
    lon = +lo,
    i = Math.floor(((lon + 180) * N) / 360),
    j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * N) / 2),
    S = (40075017 * Math.cos((lat * Math.PI) / 180)) / N;
  const capas = new VectorTile(new Pbf(new Uint8Array(await (await fetch(plantilla.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer()))).layers;
  const roads = [],
    vias = [],
    osm = [],
    zones = { parks: [], industrial: [], retail: [], aisles: [] },
    libres = [];
  for (const capa of ["transportation", "building", "landuse", "park", "landcover"])
    for (let k = 0; k < (capas[capa]?.length || 0); k++) {
      const f = capas[capa].feature(k),
        p = f.properties;
      for (const g of f.loadGeometry().map((l) => l.map((q) => [(q.x * S) / f.extent, (q.y * S) / f.extent]))) {
        if (capa === "transportation" && f.type === 2) {
          if (ANCHO[p.class]) for (let q = 1; q < g.length; q++) roads.push([...g[q - 1], ...g[q], ANCHO[p.class], p.class]), (roads.at(-1).w = ANCHO[p.class]);
          else if (p.class === "path" && !p.brunnel && ["pedestrian", "living_street"].includes(p.subclass)) vias.push({ v: g, medio: 3 });
        } else if (f.type === 3 && capa === "building" && !(p.render_min_height > 0)) {
          const v = g.slice(0, -1),
            a = lin.superficie(v);
          if (a > 12) osm.push({ vertices: v, h: +p.render_height || 0, x: v.reduce((s, q) => s + q[0], 0) / v.length, z: v.reduce((s, q) => s + q[1], 0) / v.length, area: a });
        } else if (f.type === 3) {
          if (p.class === "industrial") zones.industrial.push(g);
          else if (p.class === "retail" || p.class === "commercial") zones.retail.push(g);
          else if (!/residential|suburb|neigh|quarter/.test(p.class)) libres.push(g);
        }
      }
    }
  let casas = (await huellas(i, j, 0, 0, S)) || [];
  casas = sub.refineHouses(sub.clipToRoads(sub.mergeOsm(sub.alignHouses(casas, roads), osm), roads), zones);
  const grilla = new Map();
  for (const r of roads)
    for (let a = Math.floor((Math.min(r[0], r[2]) - 14) / 32); a <= (Math.max(r[0], r[2]) + 14) / 32; a++)
      for (let b = Math.floor((Math.min(r[1], r[3]) - 14) / 32); b <= (Math.max(r[1], r[3]) + 14) / 32; b++) grilla.set(a + "," + b, [...(grilla.get(a + "," + b) || []), r]);
  const auto = (x, z, pad, no) => (grilla.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).find((r) => r !== no && closest(x, z, r).d < r[4] / 2 + pad),
    // La de verdad, para medir: con las peatonales. A linea.js se le pasa lo que esa versión sabe recibir.
    pie = (x, z, pad) => vias.some(({ v, medio }) => v.some((q, k) => k && closest(x, z, [...v[k - 1], ...q]).d < medio + pad)),
    calle = lin.aPie ? (x, z, pad, no) => auto(x, z, pad, no) || pie(x, z, pad) : auto;
  const previas = new Set(casas.flatMap((h) => h.vertices.map((q) => q.join())));
  const it = lin.cerrarFrentes(casas, roads, { calle, uso: (x, z) => (libres.some((g) => sub.contains(g, x, z)) ? "libre" : null), adentro: (x, z) => x > 8 && z > 8 && x < S - 8 && z < S - 8, capital: Math.hypot(lat + 34.6037, (lon + 58.3816) * 0.82) < 0.09 });
  let q;
  while (!(q = it.next()).done);
  const n = [0, 0, 0, 0, 0]; // paños, en la vereda, en la calzada, en peatonal, lotes delante de un edificio
  const pano = ([a, b], [c, d]) => {
    const m = Math.max(1, Math.ceil(Math.hypot(c - a, d - b)));
    let v = 0,
      z = 0,
      p = 0;
    for (let k = 0; k <= m; k++) {
      const x = a + ((c - a) * k) / m,
        w = b + ((d - b) * k) / m;
      if (auto(x, w, 2.35) || pie(x, w, 2.35)) v = 1;
      if (auto(x, w, 0)) z = 1;
      if (pie(x, w, 0)) p = 1;
    }
    n[0]++, (n[1] += v), (n[2] += z), (n[3] += p);
  };
  for (const l of q.value.lotes) l.p.forEach((a, k) => pano(a, l.p[(k + 1) % 4]));
  const hs = new Map();
  for (const h of q.value.casas) for (const [a, b] of [...h.vertices, [h.x, h.z]]) (hs.get(Math.floor(a / 20) + "," + Math.floor(b / 20)) || hs.set(Math.floor(a / 20) + "," + Math.floor(b / 20), new Set()).get(Math.floor(a / 20) + "," + Math.floor(b / 20))).add(h);
  for (const { tipo, p: [a, b], n: [nx, nz] } of q.value.lotes)
    if (tipo !== "reja") n[4] += [0.2, 0.5, 0.8].some((t) => [0.9, 1.9].some((o) => {
      const x = a[0] + (b[0] - a[0]) * t - nx * o,
        z = a[1] + (b[1] - a[1]) * t - nz * o;
      for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) for (const h of hs.get(Math.floor(x / 20) + u + "," + (Math.floor(z / 20) + w)) || []) if (sub.contains(h.vertices, x, z)) return true;
      return false;
    }));
  // De las casas, sólo las paredes con alguna punta que antes no estaba.
  for (const h of q.value.casas) h.vertices.forEach((a, k) => ((b) => (previas.has(a.join()) && previas.has(b.join())) || h.parcela || pano(a, b))(h.vertices[(k + 1) % h.vertices.length]));
  console.log(nombre.padEnd(12), `paños nuevos ${n[0]}, en la vereda ${n[1]}, en la calzada ${n[2]}, cruzando una peatonal ${n[3]}, tapias pegadas a un edificio ${n[4]}; peatonales ${vias.length}`);
  T = T.map((v, k) => v + n[k]);
}
console.log("TOTAL".padEnd(12), `paños nuevos ${T[0]}, en la vereda ${T[1]}, en la calzada ${T[2]}, cruzando una peatonal ${T[3]}, tapias pegadas a un edificio ${T[4]}`);
