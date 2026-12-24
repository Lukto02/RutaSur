import { buildZone } from "./district-zone.js";
import { clipRing, sinLote, along } from "../mapa/footprint.js";
import { adentro, CALLES } from "./centro-tipos.js";
import { Malla, ficha, armar } from "./centro-edificios.js";

// Metres relative to Plaza de la República. Only send geometry within the streaming radius.
const blocks = new Map();
const cellSize = 180;
// Lugares hechos a mano (hitos.js): [x, z, cos, sen, medio ancho, medio fondo]. El que pisa uno no se dibuja ni choca.
let lotes = [];
function enHito(ring, x, z) {
  if (!lotes.length) return false;
  const puntos = [[x, z]];
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length];
    // Esquinas y mitades de cada lado, algo para adentro: el vecino pegado no cuenta.
    for (const [u, v] of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) puntos.push([x + (u - x) * 0.8, z + (v - z) * 0.8]);
  });
  let n = 0;
  for (const [u, v] of puntos)
    for (let k = 0; k < lotes.length; k += 6) {
      const a = u - lotes[k],
        b = v - lotes[k + 1],
        c = lotes[k + 2],
        s = lotes[k + 3];
      if (Math.abs(a * c + b * s) < lotes[k + 4] && Math.abs(b * c - a * s) < lotes[k + 5]) {
        n++;
        break;
      }
    }
  return n > puntos.length * 0.2;
}
function index(rows) {
  for (const [dm, ...coords] of rows) {
    let x = 0,
      z = 0;
    const ring = [];
    for (let k = 0; k < coords.length; k += 2) {
      const u = coords[k] / 10,
        v = coords[k + 1] / 10;
      x += u;
      z += v;
      ring.push([u, v]);
    }
    x /= ring.length;
    z /= ring.length;
    if (
      !buildZone(x, z) ||
      (Math.abs(x) < 50 && Math.abs(z) < 185) ||
      enHito(ring, x, z)
    )
      continue;
    const i = Math.floor(x / cellSize),
      j = Math.floor(z / cellSize),
      id = i + "," + j;
    if (!blocks.has(id))
      blocks.set(id, {
        id,
        x: (i + 0.5) * cellSize,
        z: (j + 0.5) * cellSize,
        rows: [],
        lod: 0,
      });
    const row = { h: dm / 10, x, z, ring, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    for (const [u, v] of ring) {
      row.x0 = Math.min(row.x0, u);
      row.x1 = Math.max(row.x1, u);
      row.z0 = Math.min(row.z0, v);
      row.z1 = Math.max(row.z1, v);
    }
    blocks.get(id).rows.push(row);
    for (let a = Math.floor(row.x0 / roadCell); a <= Math.floor(row.x1 / roadCell); a++)
      for (let b = Math.floor(row.z0 / roadCell); b <= Math.floor(row.z1 / roadCell); b++) {
        const key = a + "," + b;
        if (!casas.has(key)) casas.set(key, []);
        casas.get(key).push(row);
      }
  }
}
// Calles a nivel (world.js las manda de cada tesela cargada, District.roads): [ax, az, bx, bz, hw], con
// hw = medio ancho de la calzada más la vereda. Las huellas de los edificios (GlobalBuildingAtlas, de
// imagen satelital) se meten en la calzada: el techo de los altos sale corrido por la inclinación de
// la foto y en el microcentro, con calles de 7 m, una pared quedaba en el medio de Libertad o de
// Suipacha (el auto se trababa contra un edificio, survey/trancas.mjs). Se corre cada vértice que
// pisa la calle hasta el borde de la vereda, hacia el lado donde está el edificio.
const roadCell = 40,
  roadGrid = new Map(),
  roadList = [];
function addRoads(data) {
  const touched = new Set();
  for (let k = 0; k < data.length; k += 5) {
    const s = [data[k], data[k + 1], data[k + 2], data[k + 3], data[k + 4]];
    const id = roadList.push(s) - 1;
    const pad = s[4] + 2;
    for (let i = Math.floor((Math.min(s[0], s[2]) - pad) / roadCell); i <= Math.floor((Math.max(s[0], s[2]) + pad) / roadCell); i++)
      for (let j = Math.floor((Math.min(s[1], s[3]) - pad) / roadCell); j <= Math.floor((Math.max(s[1], s[3]) + pad) / roadCell); j++) {
        const key = i + "," + j;
        if (!roadGrid.has(key)) roadGrid.set(key, []);
        roadGrid.get(key).push(id);
      }
    for (let i = Math.floor((Math.min(s[0], s[2]) - pad) / cellSize); i <= Math.floor((Math.max(s[0], s[2]) + pad) / cellSize); i++)
      for (let j = Math.floor((Math.min(s[1], s[3]) - pad) / cellSize); j <= Math.floor((Math.max(s[1], s[3]) + pad) / cellSize); j++) touched.add(i + "," + j);
  }
  return touched;
}
function roadsNear(x0, z0, x1, z1) {
  const ids = new Set();
  for (let i = Math.floor(x0 / roadCell); i <= Math.floor(x1 / roadCell); i++)
    for (let j = Math.floor(z0 / roadCell); j <= Math.floor(z1 / roadCell); j++) for (const id of roadGrid.get(i + "," + j) || []) ids.add(id);
  return [...ids].map((id) => roadList[id]);
}
// Lotes de talleres y estaciones (footprint.js sinLote): recortan las huellas, pero no hacen frente.
const terrenos = new Map();
function clipped(row) {
  if (row.clip !== undefined) return row.clip;
  let ring = clipRing(row.ring, row.x, row.z, roadsNear(row.x0, row.z0, row.x1, row.z1));
  for (const s of terrenos.values()) {
    const R = s[4] + s[5];
    if (ring && s[0] - R < row.x1 && s[0] + R > row.x0 && s[1] - R < row.z1 && s[1] + R > row.z0) ring = sinLote(ring, s);
  }
  return (row.clip = ring);
}
/**
 * Entre huellas de la misma cuadra quedan 1 a 4 m de aire (la mancha satelital achica cada edificio), donde en la realidad
 * comparten la medianera: por ahí se veía el fondo. La esquina del frente se estira por la línea municipal hasta el vecino.
 * De los dos, estira uno solo (el de clave menor), así no quedan dos fachadas encimadas.
 */
const HUECO = 7.5; // hasta el ancho de un lote angosto: a veces el del medio se descarta porque pisa la calle (clipRing)
const clave = (r) => r.x * 1.37 + r.z;
function vecinoEn(yo, x, z) {
  for (const r of casas.get(Math.floor(x / roadCell) + "," + Math.floor(z / roadCell)) || []) {
    if (r === yo || x < r.x0 - 3 || x > r.x1 + 3 || z < r.z0 - 3 || z > r.z1 + 3) continue;
    const ring = clipped(r);
    if (ring && adentro(ring, x, z)) return r;
  }
  return null;
}
function pegada(row) {
  const ring = clipped(row);
  if (!ring) return ring;
  let A = 0;
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    A += a[0] * b[1] - b[0] * a[1];
  }
  const sg = Math.sign(A) || 1,
    n = ring.length;
  // Lo que se agrega antes o después de cada vértice: el estirón es un cuerpo recto hacia el fondo. Corriendo sólo la esquina
  // quedaba en punta y la ficha la tomaba por una ochava (la rendija seguía).
  let extra = null;
  for (let k = 0; k < n; k++) {
    const a = ring[k],
      b = ring[(k + 1) % n],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 2.5) continue;
    const ux = (b[0] - a[0]) / L,
      uz = (b[1] - a[1]) / L,
      nx = uz * sg,
      nz = -ux * sg;
    if (calleAdelante((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { nx, nz }) > 6) continue;
    for (const [i, p, s] of [[k, a, -1], [(k + 1) % n, b, 1]])
      for (let g = 0.3; g <= HUECO; g += 0.3) {
        // Que no se meta en otra calle: en la esquina no hay vecino.
        if (g > 4 && roadsNear(p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1).some((r) => {
          const a = along(r, p[0] + ux * s * g, p[1] + uz * s * g);
          return a.t > 0 && a.t < a.L && Math.abs(a.d) < r[4] - 0.3;
        })) break;
        // A tres honduras: el de al lado puede estar algo más atrás de la línea.
        const en = (q) => vecinoEn(row, p[0] + ux * s * g - nx * q, p[1] + uz * s * g - nz * q),
          v = en(0.7) || en(2) || en(4);
        if (!v) continue;
        if (clave(row) < clave(v)) {
          const o = ring[(i + (s > 0 ? 1 : n - 1)) % n],
            hondo = Math.min(9, -((o[0] - p[0]) * nx + (o[1] - p[1]) * nz) * 0.95),
            q = [p[0] + ux * s * g, p[1] + uz * s * g];
          extra ??= new Map();
          if (hondo < 2) extra.set(i, [q]);
          else {
            const r = [q[0] - nx * hondo, q[1] - nz * hondo],
              // Donde el costado llega a esa hondura.
              f = hondo / -((o[0] - p[0]) * nx + (o[1] - p[1]) * nz),
              v0 = [p[0] + (o[0] - p[0]) * f, p[1] + (o[1] - p[1]) * f];
            extra.set(i, s > 0 ? [q, r, v0] : [v0, r, q]);
          }
        }
        break;
      }
  }
  return extra ? ring.flatMap((q, i) => extra.get(i) || [q]) : ring;
}
// Vecinos por celdas de 40 m, para saber qué paredes son medianera y hasta dónde las tapa el de al lado.
const casas = new Map();
function altoEn(yo, x, z) {
  let h = 0;
  for (const r of casas.get(Math.floor(x / roadCell) + "," + Math.floor(z / roadCell)) || []) {
    if (r === yo || r.h <= h || x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
    const ring = clipped(r);
    if (ring && adentro(ring, x, z)) h = r.h;
  }
  return h;
}
// Florida y Lavalle son peatonales: world.js no las manda, pero los frentes dan a ellas.
const peatonales = [CALLES.florida, CALLES.lavalle].flatMap((l) => l.slice(1).map((b, i) => [...l[i], ...b, 4]));
// Con las alturas de verdad se notó: huellas de satélite cruzadas sobre Florida y Lavalle. Recortan como cualquier calle, a 9,2 m entre frentes.
addRoads(peatonales.flatMap(([a, b, c, d]) => [a, b, c, d, 4.6]));
// Metros de la cara c, en (x, z), a la línea municipal de la calle de adelante; Infinity si no hay a menos de una vereda ancha.
function calleAdelante(x, z, c) {
  let cerca = Infinity;
  for (const s of [...roadsNear(x - 28, z - 28, x + 28, z + 28), ...peatonales]) {
    const a = along(s, x, z),
      t = Math.max(0, Math.min(a.L, a.t)),
      ux = (s[2] - s[0]) / a.L,
      uz = (s[3] - s[1]) / a.L,
      dx = s[0] + ux * t - x,
      dz = s[1] + uz * t - z,
      d = Math.hypot(dx, dz);
    if (d < s[4] + 16 && dx * c.nx + dz * c.nz > d * 0.6) cerca = Math.min(cerca, Math.max(0, d - s[4]));
  }
  return cerca;
}
function geometry(block, lod) {
  const M = new Malla(),
    edges = [];
  for (const row of block.rows) {
    const ring = row.ficha === undefined ? pegada(row) : clipped(row);
    if (!ring || (lod === 1 && row.h < 6)) continue;
    if (row.ficha === undefined) row.ficha = ficha(row, ring, (x, z) => altoEn(row, x, z), calleAdelante);
    if (!row.ficha) continue;
    armar(M, row.ficha, lod);
    if (lod >= 3) for (const { a, b } of row.ficha.lista) edges.push(...a, ...b);
  }
  const data = { ...M.datos(), edges: new Float32Array(edges) };
  self.postMessage(
    { id: block.id, lod, ...data },
    Object.values(data).map((a) => a.buffer),
  );
}
// Calles nuevas: llegan de a una tesela. Se juntan las celdas tocadas y se rehacen de a una, dejando pasar los mensajes: con
// tres teselas seguidas la misma manzana se armaba tres veces.
const sucias = new Set();
let turno = null;
function rehacer() {
  turno = null;
  for (const b of sucias) {
    sucias.delete(b);
    if (!b.lod) continue;
    geometry(b, b.lod);
    break;
  }
  if (sucias.size) turno = setTimeout(rehacer, 0);
}
self.onmessage = ({ data: { rows, x, z, roads, lotes: nuevos, terrenos: sitios } }) => {
  if (nuevos) return void (lotes = nuevos);
  if (sitios) {
    for (let k = 0; k < sitios.length; k += 6) {
      const s = [...sitios.subarray(k, k + 6)],
        id = s.map((v) => v.toFixed(1)).join();
      if (terrenos.has(id)) continue;
      terrenos.set(id, s);
      // Lo que ya se armó alrededor se rehace.
      const [cx, cz] = s;
      for (const b of blocks.values()) {
        if (Math.abs(b.x - cx) > cellSize / 2 + 60 || Math.abs(b.z - cz) > cellSize / 2 + 60) continue;
        for (const row of b.rows) row.clip = row.ficha = undefined;
        if (b.lod) sucias.add(b);
      }
    }
    turno ??= setTimeout(rehacer, 0);
    return;
  }
  if (roads) {
    for (const id of addRoads(roads)) {
      const b = blocks.get(id);
      if (!b) continue;
      for (const row of b.rows) row.clip = row.ficha = undefined;
      // Las medianeras de la celda de al lado dependen de estas huellas.
      const [i, j] = id.split(",").map(Number);
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const row of blocks.get(i + p + "," + (j + q))?.rows || []) row.ficha = undefined;
      if (b.lod) sucias.add(b);
    }
    turno ??= setTimeout(rehacer, 0);
    return;
  }
  if (rows) index(rows);
  const queue = [];
  for (const b of blocks.values()) {
    const d = Math.hypot(b.x - x, b.z - z);
    const target = d < 180 ? 4 : d < 330 ? 3 : d < 725 ? 2 : d < 1320 ? 1 : 0;
    if (b.lod === target) continue;
    if (b.lod > target && d < [0, 1420, 825, 420, 245][b.lod]) continue;
    b.lod = target;
    if (target) queue.push({ b, d });
    else self.postMessage({ id: b.id, lod: 0 });
  }
  queue.sort((a, b) => a.d - b.d);
  for (const { b } of queue) {
    sucias.delete(b);
    geometry(b, b.lod);
  }
  self.postMessage({ ready: true });
};
