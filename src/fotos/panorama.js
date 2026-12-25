import { photoCoverage } from "../barrios/frontage.js";
import { frame, surface, pairKey, selectFit } from "./stereo.js";
import { classify, maskFor } from "./segments-client.js";
import { facadeRange, alignBand, patchClean, patchGain, photoRoof, photoTree } from "./panorama-geometry.js";
import * as T from "three";
import {
  edges,
  score,
  blocked,
  parsePhoto,
  panoUV,
} from "./panorama-geometry.js";
const recentPairs = new Map();
let bundled;
function availableFits(job) {
  return job.walls.map((w) =>
    selectFit(
      w.views
        .map((q) => recentPairs.get(pairKey(w, job.photo, q)))
        .filter(Boolean),
    ),
  );
}
const api = "https://api.panoramax.xyz/api/search";
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
async function request(url, signal) {
  const r = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12500)]),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error("Panoramax " + r.status);
  return r;
}
function wallsNear(world, center) {
  const result = [];
  for (const tile of world.tiles.values()) {
    const add = (h) => {
      if (distance(h, center) < 125) result.push(...edges(h));
    };
    for (const h of tile.outlines) add(h);
    if (tile.neighborhood)
      for (const cell of tile.neighborhood.cells.values())
        if (distance(cell, center) < 224) cell.houses.forEach(add);
  }
  return result;
}
const MAX_PHOTO = 20;
export function match(world, center, photos) {
  const all = wallsNear(world, center),
    groups = new Map();
  for (const wall of all) {
    if (distance(wall, center) > 80) continue;
    const options = [];
    for (const photo of photos) {
      const value = score(wall, photo);
      if (!Number.isFinite(value)) continue;
      // De más lejos no se pinta: un pixel de la foto ya son 12 cm y una celda de la segmentación 80 cm, que no
      // alcanza para ver que abajo del frente hay calle y un taxi (Rosario, 3 de Febrero, a 21 m).
      if (distance(wall, photo) > MAX_PHOTO) continue;
      if (photo.mask) {
        const { base, h } = wall.house;
        const range = facadeRange(
          photo.mask,
          photo,
          wall,
          base,
          base + Math.min(16, h),
        );
        if (!range) continue;
        options.push({ value: value + 14 * (1 - range[1] + range[0]), photo });
      } else options.push({ value, photo });
    }
    options.sort((a, b) => a.value - b.value);
    const best = options.slice(0, 4).find((o) => !blocked(wall, o.photo, all));
    if (!best) continue;
    const { photo } = best;
    if (!groups.has(photo.id))
      groups.set(photo.id, { photo, walls: [], dist: Infinity });
    const entry = groups.get(photo.id);
    const a = frame(wall, photo);
    wall.views = photos
      .filter((q) => {
        if (
          q.id === photo.id ||
          !q.collection ||
          q.collection !== photo.collection ||
          distance(q, wall) > 42
        )
          return false;
        const b = frame(wall, q);
        const delta = Math.abs(
          (a.x - wall.len / 2) / a.d - (b.x - wall.len / 2) / b.d,
        );
        return (
          a.nx * b.nx + a.nz * b.nz > 0.9 &&
          b.d >= 3 &&
          delta > 0.18 &&
          delta < 4.6 &&
          [0.25, 0.5, 0.75].some((u) => !blocked(wall, q, all, [u]))
        );
      })
      .sort((q, r) => distance(q, wall) - distance(r, wall))
      .slice(0, 4);
    entry.walls.push(wall);
    entry.dist = Math.min(entry.dist, distance(wall, center));
  }
  return [...groups.values()].sort((a, b) => a.dist - b.dist).slice(0, 12);
}
// Alturas desde la foto. GlobalBuildingAtlas da 3,5 m a muchos locales de dos y tres plantas de
// las calles comerciales (25 de Mayo en Escobar, foto b15). Cada foto que carga mide el borde de
// arriba de las paredes que ve de frente entre 6 y 35 m (de más cerca el techo queda fuera del
// recorte de la segmentación, 54° sobre el horizonte; photoRoof). Una sola foto no alcanza: un
// edificio más alto detrás o al lado asoma sobre el techo y, medido a la distancia de la pared,
// parecía un piso más. Dos fotos tomadas a distancias distintas de la pared (3 m o más de
// diferencia) que dan lo mismo en ±0,9 m confirman la altura: un borde que está más lejos que la
// pared da alturas distintas desde cada foto (paralaje). Con una sola medida, o si no coinciden, se
// toma la más baja y a lo sumo un piso más (3,4 m) que el dato: con 5 m, una casa de 3,6 quedaba de 8,6, que son tres
// plantas (Luján, -34.56164 -59.11979). Hace falta 2,4 m o más por encima de
// la altura del juego (hasta 16,5 m). Sólo sube: un frente más bajo puede ser un piso retirado.
export const raisedLog = [];
function raiseFromPhoto(world, job, labels) {
  const p = job.photo,
    all = wallsNear(world, p);
  for (const wall of all) {
    const h = wall.house;
    if (h.tagged || h.photoH || !h.vertices) continue;
    const dist = distance(wall, p);
    if (dist < 6 || dist > 35 || !Number.isFinite(score(wall, p)) || blocked(wall, p, all))
      continue;
    const h0 = (h.h0 ??= h.h);
    const roof = photoRoof(labels, p, wall);
    if (roof == null || roof > 16.5) continue;
    // También baja, pero sólo con dos fotos que coinciden: GBA les da 9 a 10 m (3 pisos) a galpones
    // y locales de una planta (Belgrano en Escobar, s7: dos persianas de 5 m y un local de dos
    // plantas). photoRoof exige cielo justo arriba del borde, así que un piso retirado, que asoma
    // por encima del frente, no se confunde con el techo.
    const lower = roof < h0 - 2.4 && roof >= 2.6;
    if (!lower && roof < h0 + 2.4) continue;
    const seen = (h.roofSeen ||= []);
    if (seen.some((m) => m.id === p.id)) continue;
    const pair = seen.find((m) => Math.abs(m.d - dist) >= 3 && Math.abs(m.roof - roof) < 0.9);
    // Dos fotos a distancias distintas que no coinciden (1,5 m o más): el borde que ven no es la
    // pared sino algo detrás (paralaje). En Escobar un local de 3,7 m medía 8,8 desde una foto y
    // 12,9 desde otra y quedaba de 8,7 m (s9). Vuelve a la altura del dato y no sube más con una
    // foto sola.
    const clash = !pair && seen.some((m) => Math.abs(m.d - dist) >= 3 && Math.abs(m.roof - roof) >= 1.5);
    seen.push({ id: p.id, d: dist, roof });
    if (clash && !seen.some((m, i) => seen.some((q, j) => j > i && Math.abs(m.d - q.d) >= 3 && Math.abs(m.roof - q.roof) < 0.9))) {
      h.photoNo = true;
      if (Math.abs(h.h - h0) >= 0.3) {
        if (raisedLog.length < 400) raisedLog.push([Math.round(h.x), Math.round(h.z), +h.h.toFixed(1), h0]);
        for (const tile of world.tiles.values()) if (tile.neighborhood?.raise(h, h0)) break;
      }
      continue;
    }
    if (lower && !pair) continue;
    if (h.photoNo && !pair) continue;
    const up = seen.filter((m) => m.roof >= h0 + 2.4).map((m) => m.roof);
    const raised =
      Math.round((pair ? (roof + pair.roof) / 2 : Math.min(h0 + 3.4, ...up)) * 10) / 10;
    if (Math.abs(raised - h.h) < 0.3) continue;
    if (pair) h.photoH = true;
    if (raisedLog.length < 400)
      raisedLog.push([Math.round(h.x), Math.round(h.z), +h.h.toFixed(1), raised]);
    for (const tile of world.tiles.values())
      if (tile.neighborhood?.raise(h, raised)) break;
  }
}
globalThis.__raisedLog = raisedLog;

// Color de la pared desde la foto. La casa del juego tomaba un color de una tabla de 8; en las
// fotos de Escobar el frente es beige, ocre, rosa o ladrillo, y lejos de la foto (o en los costados,
// que la foto no ve) quedaba el de la tabla. Se mide el frente que la foto ve de cerca (4 a 30 m,
// sin tapar): de los puntos que la segmentación marca como edificio o pared se toma la mediana de
// los del medio en brillo (ni ventanas ni reflejos). Con varias fotos, la mediana de las medidas.
export const paintLog = [];
// Los píxeles de la foto a 1024 × 512, una vez por foto. El bitmap viene dado vuelta (imageOrientation flipY, para
// la textura): la fila 0 es la de abajo, así que la fila de un punto es v * 512.
function pixels(job, image) {
  if (!job.px) {
    const g = new OffscreenCanvas(1024, 512).getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0, 1024, 512);
    job.px = g.getImageData(0, 0, 1024, 512).data;
  }
  return job.px;
}
function paintFromPhoto(world, job, image, labels) {
  const p = job.photo,
    all = wallsNear(world, p);
  let px;
  for (const wall of all) {
    const h = wall.house;
    if (!h.vertices || h.h > 40) continue;
    const dist = distance(wall, p);
    if (dist < 4 || dist > 30 || !Number.isFinite(score(wall, p)) || blocked(wall, p, all))
      continue;
    if ((h.paintSeen ||= []).some((m) => m.id === p.id)) continue;
    const base = h.base ?? 0,
      top = base + Math.min(h.h, 12);
    const range = facadeRange(labels, p, wall, base, top);
    if (!range) continue;
    px ??= pixels(job, image);
    const samples = [];
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 16; i++) {
        const t = (i + 0.5) / 16,
          y = base + (top - base) * (range[0] + ((range[1] - range[0]) * (j + 0.5)) / 10);
        const [u, v] = panoUV(p, wall.a + (wall.c - wall.a) * t, y, wall.b + (wall.d - wall.b) * t);
        const label = labels[Math.floor((0.8 - v) * 80) * 160 + Math.floor(((u + 2) % 1) * 160)];
        if (label !== 2 && label !== 3) continue;
        const X = Math.floor(((u + 2) % 1) * 1024),
          // (Tanda 12) Era 1 - v: con el bitmap dado vuelta leía el punto espejado respecto del horizonte, y
          // buena parte del "color de la pared" salía de la calle, la vereda y los autos.
          Y = Math.floor(v * 512);
        if (Y < 0 || Y >= 512) continue;
        const o = 4 * (Y * 1024 + X);
        samples.push([px[o], px[o + 1], px[o + 2], 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]]);
      }
    if (samples.length < 24) continue;
    samples.sort((a, b) => a[3] - b[3]);
    // La pared es lo claro del frente: las ventanas, las rejas y las vidrieras son lo oscuro. Con
    // el medio de los brillos salían frentes casi negros (vidrieras de 25 de Mayo, e20).
    const mid = samples.slice(Math.floor(samples.length * 0.45), Math.ceil(samples.length * 0.85));
    const med = (k) => mid.map((q) => q[k]).sort((a, b) => a - b)[mid.length >> 1];
    const got = [med(0), med(1), med(2)],
      lum = 0.299 * got[0] + 0.587 * got[1] + 0.114 * got[2];
    // A la sombra de un árbol o con un toldo encima no es el color de la pared; un verde así casi
    // siempre es una enredadera o una copa que la segmentación tomó por pared.
    if (lum < 70 || (got[1] > got[0] + 10 && got[1] > got[2] + 10)) continue;
    h.paintSeen.push({ id: p.id, rgb: got });
    const list = h.paintSeen.map((m) => m.rgb);
    const pick = (k) => list.map((q) => q[k]).sort((a, b) => a - b)[list.length >> 1];
    let rgb = [pick(0), pick(1), pick(2)];
    // La foto trae la sombra o el contraluz: se levanta el brillo a lo de una pared al sol (sin
    // pasar de ×1,7) y se le saca un poco de azul del cielo de la sombra.
    const L = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2],
      gain = Math.min(1.7, Math.max(1, 175 / Math.max(L, 1)));
    rgb = [rgb[0] * gain, rgb[1] * gain, rgb[2] * gain * 0.96].map((c) => Math.round(Math.min(245, c)));
    const old = h.paint;
    if (old && Math.abs(old[0] - rgb[0]) + Math.abs(old[1] - rgb[1]) + Math.abs(old[2] - rgb[2]) < 18)
      continue;
    if (paintLog.length < 400) paintLog.push([Math.round(h.x), Math.round(h.z), rgb]);
    for (const tile of world.tiles.values())
      if (tile.neighborhood?.repaint(h, rgb)) break;
  }
}
globalThis.__paintLog = paintLog;
// Saca un árbol ya armado por measuredTrees (foliage.js): escala cero en todas sus instancias.
// Está acá y no en foliage.js porque ese arma texturas con document al cargarse (pruebas en node).
const zero = new T.Matrix4().makeScale(0, 0, 0);
function hideTree(t) {
  const P = t.cell?.parts;
  if (!P || t.hidden) return false;
  t.hidden = true;
  const i = t.at;
  for (const [m, per] of [
    [P.crowns, P.matas || 3],
    [P.tops, 1],
    [P.trunks, 1],
    [P.far, 2],
  ]) {
    for (let k = 0; k < per; k++) m.setMatrixAt(per * i + k, zero);
    m.instanceMatrix.needsUpdate = true;
  }
  return true;
}

// Árboles de vereda estimados que la foto de la calle no ve. Se ponen donde la ortofoto no ve copa,
// porque en el vuelo de invierno los de hoja caduca no aparecen; pero en un centro sin árboles
// (25 de Mayo en Escobar, foto e20) tampoco hay copa y se llenaba igual. La foto de la calle sí
// distingue: un plátano pelado sale como vegetación (Juan Manuel Estrada, s8) y donde no hay árbol
// se ve cielo o la fachada de atrás. Se saca con dos fotos que no lo ven y ninguna que sí.
export const treeLog = { seen: 0, hidden: 0 };
globalThis.__treeLog = treeLog;
function treesFromPhoto(world, p, labels) {
  for (const tile of world.tiles.values())
    for (const t of tile.trees || []) {
      if (!t.estimated || t.hidden || Math.abs(t.x - p.x) > 45 || Math.abs(t.z - p.z) > 45) continue;
      const v = photoTree(labels, p, t);
      if (!v) continue;
      const seen = (t.photo ||= {});
      if (seen[p.id]) continue;
      seen[p.id] = v;
      treeLog.seen++;
      const votes = Object.values(seen);
      if (!votes.includes("si") && votes.filter((x) => x === "no").length >= 2 && hideTree(t)) treeLog.hidden++;
    }
}
function projectWalls(entry, image, labels, fits = []) {
  const pos = [],
    uv = [],
    gains = [],
    idx = [],
    p = entry.photo;
  let count = 0,
    reliefs = 0;
  const used = [],
    faces = [];
  const trim = [],
    tones = [];
  function band(w, lo, hi, shade) {
    if (hi - lo < 0.001) return;
    // Con el color medido de la pared (paintFromPhoto) la franja que completa el frente sobre la
    // foto es del mismo color que la foto; con el gris pardo fijo se veía una faja oliva (e20).
    const paint = w.house.paint,
      tint = paint
        ? paint.map((c) => Math.pow(c / 255, 2.2) / 0.49)
        : [1, 0.94, 0.86];
    const A = [w.a, lo, w.b],
      B = [w.c, lo, w.d],
      C = [w.c, hi, w.d],
      D = [w.a, hi, w.b];
    trim.push(...A, ...B, ...C, ...A, ...C, ...D);
    for (const v of [0.54, 0.54, 1, 0.54, 1, 1])
      tones.push(shade * v * tint[0], shade * v * tint[1], shade * v * tint[2]);
  }
  for (const [index, w] of entry.walls.entries()) {
    const h = w.house,
      base = h.base,
      top = base + Math.min(h.h, 16);
    const range = facadeRange(labels, p, w, base, top);
    if (!range) continue;
    const H = top - base;
    // Con la corrección del relieve, la foto puede correrse fuera del edificio: se prueba con ella y, si no
    // sirve, sin ella; si tampoco, queda la pared del juego.
    let fit = fits[index],
      band0,
      uvAt;
    for (;;) {
      band0 = alignBand(labels, p, w, range, fit);
      const f = fit,
        { lo, hi } = band0;
      uvAt = (t, s) =>
        panoUV(
          p,
          w.a + (w.c - w.a) * t + (f ? f.nx * f.depth : 0),
          base + lo + (hi - lo) * s + (f ? f.vertical * 0.5 : 0),
          w.b + (w.d - w.b) * t + (f ? f.nz * f.depth : 0),
        );
      if (patchClean(labels, uvAt)) break;
      if (!fit) {
        band0 = null;
        break;
      }
      fit = undefined;
    }
    if (!band0) continue;
    const px = pixels(entry, image),
      lums = [];
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 8; j++) {
        const [u, v] = uvAt((i + 0.5) / 16, (j + 0.5) / 8),
          o = 4 * (Math.min(511, Math.max(0, Math.floor(v * 512))) * 1024 + Math.floor(((u + 2) % 1) * 1024));
        lums.push(0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]);
      }
    const gain = patchGain(lums);
    if (gain == null) continue;
    count++;
    faces.push(w);
    if (fit) {
      reliefs++;
      used.push(...w.views.filter((q) => fit.ids.includes(q.id)));
    }
    const { lo, hi, ground } = band0;
    // Preserve partial upper storeys and cap cuts along real floor boundaries.
    const floor = H / Math.max(1, Math.round(H / 3.4));
    const groundStorey = ground || (H <= 6.4 && lo <= 2.1);
    const y0 =
      groundStorey || lo <= 0.72
        ? 0
        : lo >= floor * 0.68 && lo <= floor * 1.25
          ? floor
          : lo;
    // Keep ground-storey entrances at sidewalk height; reserve excess height for the parapet.
    const y1 = groundStorey
      ? Math.min(H, Math.max(Math.min(2.6, H), (hi - lo) * 1.08))
      : H - hi <= 0.55
        ? H
        : hi;
    if (y0 > 0 && y0 < floor - 0.01) {
      band(w, base, base + y0 - 0.07, 0.34);
      band(w, base + y0 - 0.07, base + y0, 0.11);
    }
    // Arriba de la foto: un parapeto liso sólo si falta poco (hasta 1,6 m). Con más, la planta baja
    // fotografiada lleva una moldura y arriba se ve la pared del juego con sus ventanas: en b8
    // (Escobar) un edificio de 9,6 m quedaba con 7 m de banda beige lisa sobre el local, que de
    // lejos parecía una losa flotando.
    if (H - y1 > 0.09) {
      band(w, base + y1, base + y1 + 0.09, 0.12);
      if (H - y1 < 1.6) band(w, base + y1 + 0.09, top, 0.49);
    }
    const step = fit?.points.length ? 0.19 : 0.35;
    const n = Math.ceil(w.len / step),
      m = Math.ceil((top - base) / step);
    const [center] = panoUV(p, w.x, base, w.z);
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const x = w.a + ((w.c - w.a) * i) / n,
          z = w.b + ((w.d - w.b) * i) / n,
          y = base + y0 + ((y1 - y0) * j) / m,
          sampleY = base + lo + ((hi - lo) * j) / m;
        // Map the visible band to its own elevation, never stretch it across the entire storey.
        const k = pos.length / 3;
        let [u, v] = panoUV(p, x, sampleY, z);
        if (fit) {
          const { offset } = surface(
            fit,
            (i * w.len) / n,
            y - base - y0,
            w.len,
            y1 - y0,
          );
          const depth = fit.depth;
          const corrected = panoUV(
            p,
            x + fit.nx * depth,
            sampleY + fit.vertical * 0.5,
            z + fit.nz * depth,
          );
          // Use one perspective across the full wall; a partial correction at
          // the edges used to curve doors and vertical window frames.
          u = corrected[0];
          v = corrected[1];
          pos.push(x + fit.nx * offset, y, z + fit.nz * offset);
        } else pos.push(x, y, z);
        uv.push(u + Math.round(center - u), v);
        gains.push(gain, gain, gain);
        if (i < n && j < m)
          idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
      }
  }
  if (!count) {
    image.close();
    return;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(gains, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const map = new T.Texture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const mat = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -3,
    color: new T.Color(1.5, 1.47, 1.44),
  });
  // Compress baked shadows to keep details visible under in-game lighting.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
    diffuseColor.rgb=pow(max(diffuseColor.rgb,vec3(.002)),vec3(.77));`,
    );
  };
  const mesh = new T.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.userData = { count, photo: p, reliefs, used, labels, faces };
  photoCoverage(mesh, 1);
  if (trim.length) {
    const tg = new T.BufferGeometry();
    tg.setAttribute("position", new T.Float32BufferAttribute(trim, 3));
    tg.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
    tg.computeVertexNormals();
    const tm = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const cap = new T.Mesh(tg, tm);
    cap.receiveShadow = true;
    mesh.add(cap);
  }
  mesh.renderOrder = 1;
  return mesh;
}
function remove(mesh, keepImage = false) {
  photoCoverage(mesh, -1);
  mesh.removeFromParent();
  for (const cap of mesh.children) {
    cap.geometry.dispose();
    cap.material.dispose();
  }
  mesh.geometry.dispose();
  if (!keepImage) mesh.material.map.image.close();
  mesh.material.map.dispose();
  mesh.material.dispose();
}
// Las fotos ya no se pegan en las paredes: traían autos, postes y copas aplastados contra el frente, y al lado de las casas
// dibujadas se notaban como un afiche borroso. Se siguen usando para medir altura, color y árboles. Con ?fotos=1, como antes.
const PEGAR = new URLSearchParams(globalThis.location?.search || "").get("fotos") === "1";
export class StreetFronts {
  meshes = new Map();
  medidas = new Map(); // id → foto ya medida, cuando no se pegan
  failed = new Map();
  last = -Infinity;
  constructor(world, project) {
    this.world = world;
    this.project = project;
    this.credit = document.querySelector("#panocredit");
  }
  dispose() {
    this.controller?.abort();
    for (const mesh of this.meshes.values()) remove(mesh);
    this.meshes.clear();
    this.medidas.clear();
    this.credit.replaceChildren();
  }
  creditPhotos() {
    const node = this.credit;
    node.replaceChildren();
    let count = 0,
      reliefs = 0;
    const authors = new Map();
    for (const m of this.meshes.values()) {
      count += m.userData.count;
      reliefs += m.userData.reliefs;
      for (const p of [m.userData.photo, ...m.userData.used]) {
        if (!authors.has(p.author)) authors.set(p.author, []);
        if (!authors.get(p.author).some((o) => o.id === p.id))
          authors.get(p.author).push(p);
      }
    }
    for (const p of this.medidas.values()) {
      if (!authors.has(p.author)) authors.set(p.author, []);
      authors.get(p.author).push(p);
    }
    if (!count && !authors.size) {
      node.dataset.stereo = "0";
      return;
    }
    const link = (name, href) => {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = name;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      node.append(a);
    };
    node.dataset.stereo = String(reliefs);
    node.append(
      (PEGAR ? "Panoramax · " + count + " frentes" : "Colores y alturas medidos en Panoramax") +
        (reliefs ? " · " + reliefs + " con relieve" : "") +
        " © ",
    );
    for (const [author, photos] of authors) {
      node.append(author + " ");
      photos.forEach((p, i) => {
        link(
          String(i + 1),
          "https://api.panoramax.xyz/api/collections/" +
            encodeURIComponent(p.collection) +
            "/items/" +
            encodeURIComponent(p.id),
        );
        node.append(" ");
      });
    }
    link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/");
    node.append(" · ");
  }
  update(x, z) {
    const center = { x, z },
      now = performance.now();
    if (this.center && distance(center, this.center) < 42) return;
    if (
      now - this.last < 5500 &&
      (!this.center || distance(center, this.center) < 130)
    )
      return;
    this.center = center;
    this.last = now;
    this.controller?.abort();
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.run(center, signal).catch(() => {
      if (!signal.aborted) {
        this.center = null;
        this.last = performance.now() + 30000;
      }
    });
  }
  async run(center, signal) {
    const w = this.world,
      { x, z } = center;
    for (const [id, m] of this.meshes)
      if (distance(center, m.userData.photo) > 100) {
        remove(m);
        this.meshes.delete(id);
      }
    for (const [id, p] of this.medidas) if (distance(center, p) > 250) this.medidas.delete(id);
    this.creditPhotos();
    const [south, west] = w.ll(x - 104, z + 104),
      [north, east] = w.ll(x + 104, z - 104);
    const resp = await request(
      api +
        "?bbox=" +
        [west, south, east, north].map((a) => a.toFixed(6)).join(",") +
        "&limit=80",
      signal,
    );
    const data = await resp.json();
    signal.throwIfAborted();
    const photos = [];
    for (const f of data.features) {
      const p = parsePhoto(f);
      if (!p) continue;
      const [i, j] = this.project(p.lat, p.lon);
      p.x = (i - w.x) * w.size;
      p.z = (j - w.z) * w.size;
      p.y = w.height(p.x, p.z) + 2.35;
      photos.push(p);
    }
    if (!photos.length) return;
    await Promise.all(
      photos.map(async (p) => {
        p.mask = await maskFor(p);
      }),
    );
    signal.throwIfAborted();
    bundled ??= fetch("/stereo-pairs.json")
      .then((r) => r.json())
      .then((data) => {
        for (const [k, fit] of Object.entries(data.pairs))
          recentPairs.set(k, fit);
      })
      .catch(() => {});
    await bundled;
    signal.throwIfAborted();
    const jobs = match(w, center, photos);
    const candidates = jobs.slice();
    const keep = new Set(jobs.map((j) => j.photo.id));
    for (const [id, m] of this.meshes)
      if (!keep.has(id)) {
        remove(m);
        this.meshes.delete(id);
      }
    this.creditPhotos();
    const load = async (queue) => {
      while (queue.length && !signal.aborted) {
        const job = queue.shift(),
          p = job.photo;
        if (this.meshes.has(p.id) || this.medidas.has(p.id) || this.failed.get(p.id) > Date.now())
          continue;
        try {
          const response = await request(p.url, signal);
          const { image, labels } = await classify(p, await response.blob());
          if (
            signal.aborted ||
            Math.abs(image.width / image.height - 2) > 0.03
          ) {
            image.close();
            continue;
          }
          raiseFromPhoto(w, job, labels);
          paintFromPhoto(w, job, image, labels);
          treesFromPhoto(w, p, labels);
          if (!PEGAR) {
            image.close();
            this.medidas.set(p.id, p);
            this.creditPhotos();
            continue;
          }
          const mesh = projectWalls(job, image, labels, availableFits(job));
          if (!mesh) continue;
          this.meshes.set(p.id, mesh);
          w.scene.add(mesh);
          this.creditPhotos();
        } catch (e) {
          if (!signal.aborted) {
            console.warn("Fachada", e.message);
            this.failed.set(p.id, Date.now() + 90000);
          }
        }
      }
    };
    const first = jobs.splice(0, 4);
    await Promise.all([load(first), load(first)]);
    if (signal.aborted) return;
    if (!PEGAR) return void (await load(jobs));
    // Start the closest block as soon as its textures are ready.
    const pending = new Set(jobs.map((j) => j.photo.id));
    const early = candidates
      .slice(0, 4)
      .filter((j) =>
        j.walls.every((w) => w.views.every((q) => !pending.has(q.id))),
      );
    const budget = { remaining: 6 };
    const nearby = this.refine(early, signal, budget);
    await Promise.all([nearby.then(() => load(jobs)), load(jobs)]);
    if (!signal.aborted)
      await this.refine(
        candidates.filter((j) => !early.includes(j)),
        signal,
        budget,
      );
    if (!signal.aborted) await this.sharpen(candidates, signal);
  }
  async sharpen(jobs, signal) {
    // Upgrade the two closest panoramas after base textures have loaded.
    if (navigator.connection?.saveData) return;
    const selected = jobs
      .filter((j) => j.dist < 32 && j.photo.hd && this.meshes.has(j.photo.id))
      .slice(0, 2);
    for (const j of selected) {
      if (signal.aborted) return;
      if (this.meshes.get(j.photo.id)?.material.map.image.width > 2048)
        continue;
      try {
        const response = await request(j.photo.hd, signal);
        const bitmap = await createImageBitmap(await response.blob(), {
          imageOrientation: "flipY",
          resizeWidth: 3584,
          resizeHeight: 1792,
          resizeQuality: "high",
        });
        const mesh = this.meshes.get(j.photo.id);
        if (signal.aborted || !mesh) {
          bitmap.close();
          return;
        }
        // Three's clone shares the image source, so allocate a separate texture.
        const detail = new T.Texture(bitmap);
        detail.colorSpace = T.SRGBColorSpace;
        detail.wrapS = T.RepeatWrapping;
        detail.anisotropy = 4;
        detail.needsUpdate = true;
        mesh.material.map.image.close();
        mesh.material.map.dispose();
        mesh.material.map = detail;
      } catch {
        /* Keep the SD panorama on slow connections. */
      }
    }
  }
  async refine(jobs, signal, budget) {
    const active = jobs
      .map((job) => ({
        ...job,
        walls: job.walls.map((w) => {
          const done = w.views.some((q) =>
            recentPairs.has(pairKey(w, job.photo, q)),
          );
          return done ? { ...w, views: [] } : w;
        }),
      }))
      .filter(
        (j) =>
          this.meshes.has(j.photo.id) && j.walls.some((w) => w.views.length),
      );
    if (!active.length) return;
    const worker = new Worker(new URL("./stereo.worker.js", import.meta.url), {
      type: "module",
    });
    const stop = () => worker.terminate();
    signal.addEventListener("abort", stop, { once: true });
    let left = active.length;
    worker.onerror = stop;
    worker.onmessage = ({ data }) => {
      if (signal.aborted) return;
      if (data.error) {
        console.warn("Estéreo", data.error);
        stop();
        return;
      }
      if (!--left) stop();
      const old = this.meshes.get(data.id);
      if (!old || !data.fits.some((f) => f.length)) return;
      for (const fit of data.fits.flat()) {
        if (recentPairs.size >= 500)
          recentPairs.delete(recentPairs.keys().next().value);
        recentPairs.set(fit.key, fit);
      }
      const job = jobs.find((j) => j.photo.id === data.id);
      const fresh = projectWalls(
        job,
        old.material.map.image,
        old.userData.labels,
        availableFits(job),
      );
      if (!fresh) return;
      remove(old, true);
      this.meshes.set(data.id, fresh);
      this.world.scene.add(fresh);
      this.creditPhotos();
    };
    const sent = new Set();

    const send = async (p) => {
      if (sent.has(p.id)) return;
      sent.add(p.id);
      const source = this.meshes.get(p.id);
      let bitmap;
      if (source) {
        p.mask = source.userData.labels;
        bitmap = await createImageBitmap(source.material.map.image);
      } else {
        if (budget.remaining-- <= 0) return;
        const response = await request(p.url, signal);
        bitmap = await createImageBitmap(await response.blob(), {
          imageOrientation: "flipY",
        });
      }
      if (signal.aborted) {
        bitmap.close();
        return;
      }
      worker.postMessage({ id: p.id, bitmap }, [bitmap]);
    };
    try {
      for (const job of active) {
        signal.throwIfAborted();
        await send(job.photo);
        for (const wall of job.walls)
          for (const q of wall.views) {
            signal.throwIfAborted();
            await send(q).catch(() => {});
          }
        signal.throwIfAborted();
        worker.postMessage({ p: job.photo, walls: job.walls });
      }
    } catch (e) {
      stop();
      if (!signal.aborted) console.warn("Estéreo", e.message);
    }
  }
}
