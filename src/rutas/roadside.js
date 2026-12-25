// Lo que rodea las rutas fuera de las manzanas: alambrados con postes de quebracho y tranqueras,
// carteles de Vialidad (escudos de ruta, velocidad, mojones de kilómetro, destinos con distancias,
// nombre de la localidad, "Fin de pavimento"), la llegada a los pueblos (cartel de bienvenida,
// pórtico, columnas de luz en el acceso), peajes, controles policiales, gomerías, corralones,
// paradores, cementerios, silos y el mástil de las rotondas.
//
// Todo sale de los datos: el mapa base (clase y `ref` de cada ruta, lugares), OpenStreetMap
// (public/rutas/, de survey/rutas-osm.py: peajes, mojones, velocidades, silos, cementerios,
// comercios de ruta) y las casas de la tesela (dónde empieza el pueblo). Las cuentas de dónde va
// cada cosa están en roadside-plan.js (con pruebas en roadside.test.js); acá se dibuja.
import { panos } from "../barrios/panos.js";
import { remember } from "../mapa/lru.js";
import * as T from "three";
import { closest } from "../fisica/physics.js";
import { zonedInstances } from "../graficos/instancing.js";
import { lampGlass, lampGlassLed } from "../calles/furniture.js";
import { lampLed } from "../cielo/daylight.js";
import { matchLines } from "../mapa/osm-details.js";
import {
  RUTAS,
  parseRefs,
  approachSpeeds,
  ruralLimit,
  chains,
  at,
  locate,
  townRuns,
  inTown,
  roadsidePoint,
  nearbyPlaces,
  townAt,
  destinations,
  kmFit,
  kmMarks,
  kmByFunction,
  crosses,
  fenceSteps,
  FENCE,
} from "./roadside-plan.js";

// ---------------------------------------------------------------------------------------------
// Datos (public/rutas/, un JSON por tesela z11 como public/osm/).
const files = new Map();
function load(name) {
  // Con tope (lru.js): las teselas z11 de los últimos lugares, no las de todos los viajes.
  return remember(
    files,
    name,
    () =>
      fetch("/rutas/" + name + ".json", { signal: AbortSignal.timeout(15000) })
        .then((r) => (r.ok ? r.json() : null))
        // Sin archivo (nada mapeado en la zona), sin red o la página de vite: sin datos.
        .catch(() => null),
    8,
  );
}

/**
 * Lo de OSM para la tesela z14 (i, j). at(fi, fj) pasa coordenadas z14 fraccionarias al mundo.
 * Devuelve { tolls: [{ x, z, name }], marks: [{ x, z, km }], far: mojones de toda la zona z11,
 * speeds: [{ kmh, points }], silos: [{ x, z, r }], cemeteries: [[[x, z], ...]], shops: [{ x, z,
 * kind, name }], monuments: [{ x, z, kind }], places: lista de lugares del país }.
 */
export async function roadsideData(i, j, at, margin = 0.08) {
  const [data, places] = await Promise.all([load((i >> 3) + "-" + (j >> 3)), load("lugares")]);
  const out = { tolls: [], marks: [], far: [], speeds: [], silos: [], cemeteries: [], shops: [], monuments: [], places: places || [] };
  if (!data) return out;
  const i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / 65536;
  const near = (fi, fj, m = margin) => fi >= i - m && fi <= i + 1 + m && fj >= j - m && fj <= j + 1 + m;
  const point = (x, z) => at(i0 + x * k, j0 + z * k);
  for (const [x, z, name] of data.tb || []) if (near(i0 + x * k, j0 + z * k)) out.tolls.push({ ...xz(point(x, z)), name });
  const ms = data.ms || [];
  for (let n = 0; n < ms.length; n += 3) {
    const m = { ...xz(point(ms[n], ms[n + 1])), km: ms[n + 2] / 10 };
    out.far.push(m);
    if (near(i0 + ms[n] * k, j0 + ms[n + 1] * k, 0.3)) out.marks.push(m);
  }
  for (const [kmh, ...xzs] of data.sp || []) {
    let touches = false;
    const points = [];
    for (let n = 0; n < xzs.length; n += 2) {
      touches ||= near(i0 + xzs[n] * k, j0 + xzs[n + 1] * k);
      points.push(point(xzs[n], xzs[n + 1]));
    }
    if (touches) out.speeds.push({ kmh, points });
  }
  const si = data.si || [];
  for (let n = 0; n < si.length; n += 3)
    if (near(i0 + si[n] * k, j0 + si[n + 1] * k, 0)) out.silos.push({ ...xz(point(si[n], si[n + 1])), r: si[n + 2] / 10 });
  for (const ring of data.ce || []) {
    const pts = [];
    let touches = false;
    for (let n = 0; n < ring.length; n += 2) {
      touches ||= near(i0 + ring[n] * k, j0 + ring[n + 1] * k, 0);
      pts.push(point(ring[n], ring[n + 1]));
    }
    if (touches && pts.length >= 4) out.cemeteries.push(pts);
  }
  for (const [x, z, kind, name] of data.sh || []) if (near(i0 + x * k, j0 + z * k, 0)) out.shops.push({ ...xz(point(x, z)), kind, name });
  const mo = data.mo || [];
  for (let n = 0; n < mo.length; n += 3)
    if (near(i0 + mo[n] * k, j0 + mo[n + 1] * k, 0.02)) out.monuments.push({ ...xz(point(mo[n], mo[n + 1])), kind: mo[n + 2] });
  return out;
}
const xz = ([x, z]) => ({ x, z });

// ---------------------------------------------------------------------------------------------
// Geometría: piezas unitarias que se estiran con una matriz y se juntan en una malla por tesela.
/** Chapa galvanizada de un silo: anillos de chapa ondulada, montantes, chorreaduras de óxido y la escalera; en el techo, los gajos. Lisos parecían de yeso. */
function chapaDeSilo(techo) {
  const c = document.createElement("canvas"), W = (c.width = 1024), H = (c.height = techo ? 64 : 1024), g = c.getContext("2d");
  let s = 77;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, rect = (x, y, w, h, col) => ((g.fillStyle = col), g.fillRect(x, y, w, h));
  rect(0, 0, W, H, "#e9ebea");
  if (techo) for (let x = 0; x < W; x += 32) rect(x, 0, 32, H, x % 64 ? "#e2e5e4" : "#edefee"), rect(x, 0, 3, H, "#a3a9a9");
  else {
    // 16 anillos de 64 px, cada chapa con su tono, la onda y el solape.
    for (let y = 0; y < H; y += 64) {
      for (let x = (y / 64) % 2 ? -64 : 0; x < W; x += 128) { const t = Math.round(214 + rnd() * 34); rect(x, y, 128, 64, `rgb(${t},${t + 2},${t + 1})`), rect(x, y, 2, 64, "#aab0b0"); }
      for (let k = 0; k < 8; k++) rect(0, y + k * 8, W, 3, "rgba(60,70,72,.17)"), rect(0, y + k * 8 + 4, W, 2, "rgba(255,255,255,.3)");
      rect(0, y, W, 3, "#8f9696");
    }
    for (let x = 32; x < W; x += 64) rect(x, 0, 6, H, "#b3b9b9"), rect(x + 6, 0, 3, H, "rgba(40,48,50,.4)");
    // Óxido y tierra, de arriba hacia abajo.
    for (let k = 0; k < 46; k++) {
      const x = rnd() * W, y = Math.floor(rnd() * 14) * 64, l = 60 + rnd() * 330, w = 3 + rnd() * 16, tono = rnd() < 0.5 ? "122,74,44" : "92,88,78", a = 0.16 + rnd() * 0.22;
      for (let i = 0; i < 16; i++) rect(x, y + (l * i) / 16, w, l / 16, `rgba(${tono},${(a * (1 - i / 16)).toFixed(3)})`);
    }
    for (let i = 0; i < 26; i++) rect(0, H - 130 + i * 5, W, 5, `rgba(114,98,75,${(i * 0.021).toFixed(3)})`);
    // Escalera con guardahombre y la puerta de abajo.
    for (const x of [500, 516]) rect(x, 0, 3, H, "#5d6466");
    for (let y = 6; y < H; y += 14) rect(500, y, 19, 2, "#6b7274");
    for (let y = 40; y < H - 120; y += 56) rect(492, y, 35, 3, "#7d8486");
    rect(690, H - 78, 46, 78, "#7f8788"), rect(694, H - 73, 38, 73, "#a4abab");
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = T.RepeatWrapping;
  return t;
}
const unit = {};
function units() {
  if (unit.box) return unit;
  const prep = (g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.computeVertexNormals();
    return n;
  };
  unit.box = prep(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  unit.cyl = prep(new T.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0));
  unit.cyl6 = prep(new T.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0));
  unit.cone = prep(new T.ConeGeometry(1, 1, 12, 1).translate(0, 0.5, 0));
  // El silo: redondo de verdad (con diez caras planas de 25 m de alto era un prisma) y con la normal continua.
  unit.silo = new T.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0).toNonIndexed();
  unit.siloTop = new T.ConeGeometry(1, 1, 28, 1, true).translate(0, 0.5, 0).toNonIndexed();
  unit.plane = prep(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0));
  unit.disc = prep(new T.CircleGeometry(0.5, 28).translate(0, 0.5, 0));
  // Escudo de ruta nacional: arriba recto con las puntas redondeadas, abajo en punta redonda.
  const s = new T.Shape();
  s.moveTo(-0.5, 0.92);
  s.quadraticCurveTo(-0.5, 1, -0.42, 1);
  s.lineTo(0.42, 1);
  s.quadraticCurveTo(0.5, 1, 0.5, 0.92);
  s.lineTo(0.5, 0.42);
  s.quadraticCurveTo(0.48, 0.12, 0, 0);
  s.quadraticCurveTo(-0.48, 0.12, -0.5, 0.42);
  s.closePath();
  const shield = new T.ShapeGeometry(s, 8);
  const p = shield.attributes.position,
    uv = shield.attributes.uv;
  for (let n = 0; n < p.count; n++) uv.setXY(n, p.getX(n) + 0.5, p.getY(n));
  unit.shield = prep(shield);
  // Medio toro para la cubierta de la gomería y las pilas de cubiertas.
  unit.tyre = prep(new T.TorusGeometry(0.31, 0.11, 6, 14).rotateX(Math.PI / 2).translate(0, 0.11, 0));
  return unit;
}
const _m = new T.Matrix4(),
  _n = new T.Matrix3(),
  _v = new T.Vector3();

/** Matriz de un objeto en (x, y, z) mirando con su -z hacia (dx, dz) (su +x a la derecha). */
function frame(x, y, z, dx, dz) {
  const L = Math.hypot(dx, dz) || 1;
  dx /= L;
  dz /= L;
  // Columnas: derecha (-dz, 0, dx), arriba, atrás (-dx, 0, -dz).
  return new T.Matrix4().set(-dz, 0, -dx, x, 0, 1, 0, y, dx, 0, -dz, z, 0, 0, 0, 1);
}
/** El mismo marco corrido (lx, ly, lz) en sus ejes y estirado (sx, sy, sz). */
const local = (f, lx, ly, lz, sx = 1, sy = 1, sz = 1, rotY = 0) =>
  f
    .clone()
    .multiply(new T.Matrix4().makeTranslation(lx, ly, lz))
    .multiply(new T.Matrix4().makeRotationY(rotY))
    .multiply(new T.Matrix4().makeScale(sx, sy, sz));

/**
 * Mallas juntadas por zona de `cell` m (para que three recorte las que no se ven). Zonas grandes: con
 * 256 m eran hasta 64 mallas por tipo y por tesela (347 draw calls contra 158 en Areco).
 */
class Build {
  parts = new Map();
  constructor(cell = 1024) {
    this.cell = cell;
  }
  add(geo, m, color, rect) {
    const e = m.elements,
      key = Math.floor(e[12] / this.cell) + "," + Math.floor(e[14] / this.cell);
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, (p = { pos: [], nor: [], col: [], uv: [] }));
    _n.getNormalMatrix(m);
    const P = geo.attributes.position,
      N = geo.attributes.normal,
      U = geo.attributes.uv;
    const c = new T.Color(color);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(m);
      p.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, k).applyMatrix3(_n).normalize();
      p.nor.push(_v.x, _v.y, _v.z);
      p.col.push(c.r, c.g, c.b);
      if (rect) {
        const u = U.getX(k),
          v = U.getY(k);
        p.uv.push(rect[0] + u * (rect[2] - rect[0]), rect[1] + v * (rect[3] - rect[1]));
      } else p.uv.push(0, 0);
    }
  }
  /** Cuadrilátero a, b, c, d (en sentido antihorario visto de frente) con uv por vértice. */
  quad(a, b, c, d, color, uvs) {
    const key = Math.floor(a[0] / this.cell) + "," + Math.floor(a[2] / this.cell);
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, (p = { pos: [], nor: [], col: [], uv: [] }));
    const col = new T.Color(color);
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
      L = Math.hypot(nx, ny, nz) || 1;
    for (const [v, k] of [
      [a, 0],
      [b, 1],
      [c, 2],
      [a, 0],
      [c, 2],
      [d, 3],
    ]) {
      p.pos.push(...v);
      p.nor.push(nx / L, ny / L, nz / L);
      p.col.push(col.r, col.g, col.b);
      p.uv.push(uvs[2 * k], uvs[2 * k + 1]);
    }
  }
  mesh(group, material, { shadow = true, far, orden = 0 } = {}) {
    let tris = 0;
    for (const p of this.parts.values()) {
      if (!p.pos.length) continue;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(p.nor, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(p.col, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(p.uv, 2));
      g.computeBoundingSphere();
      const mesh = new T.Mesh(g, material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.renderOrder = orden;
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
      if (far) {
        mesh.userData.cull = true;
        mesh.userData.far = far;
      }
      group.add(mesh);
      tris += p.pos.length / 9;
    }
    return tris;
  }
}

// ---------------------------------------------------------------------------------------------
// Texturas.
const FONT = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif';
const COLORS = {
  green: "#0d6b3c",
  white: "#f4f4ef",
  black: "#141414",
  red: "#c8202a",
  blue: "#1c4f9c",
  yellow: "#f1c21b",
};
let shared;
function materials() {
  if (shared) return shared;
  // Alambrado: cinco hilos (dos de púa arriba) y varillas cada 1,25 m; 4 m por vuelta de textura.
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 256, 64);
  g.fillStyle = "rgba(150,150,145,1)";
  for (const y of [3, 15, 27, 40, 53]) g.fillRect(0, y, 256, 2);
  g.fillStyle = "rgba(92,74,56,1)";
  for (let x = 30; x < 256; x += 80) g.fillRect(x, 2, 4, 54);
  const wire = new T.CanvasTexture(c);
  wire.wrapS = T.RepeatWrapping;
  wire.colorSpace = T.SRGBColorSpace;
  wire.anisotropy = 4;
  // Carteles de velocidad (círculo rojo, número negro) y otros fijos, en una tira.
  const SPEEDS = [20, 30, 40, 60, 80, 100, 110, 120, 130];
  const signs = document.createElement("canvas");
  signs.width = 128 * 16;
  signs.height = 128;
  const s = signs.getContext("2d");
  SPEEDS.forEach((v, k) => {
    const x = k * 128 + 64;
    s.fillStyle = "#f4f4ef";
    s.beginPath();
    s.arc(x, 64, 62, 0, 2 * Math.PI);
    s.fill();
    s.lineWidth = 15;
    s.strokeStyle = COLORS.red;
    s.beginPath();
    s.arc(x, 64, 52, 0, 2 * Math.PI);
    s.stroke();
    s.fillStyle = COLORS.black;
    s.font = `bold ${v >= 100 ? 50 : 60}px ${FONT}`;
    s.textAlign = "center";
    s.textBaseline = "middle";
    s.fillText(String(v), x, 68);
  });
  // Bandera argentina (celeste, blanco, celeste) para los mástiles.
  let x = SPEEDS.length * 128;
  s.fillStyle = "#74acdf";
  s.fillRect(x, 0, 192, 128);
  s.fillStyle = "#ffffff";
  s.fillRect(x, 43, 192, 42);
  s.fillStyle = "#f6b40e";
  s.beginPath();
  s.arc(x + 96, 64, 11, 0, 2 * Math.PI);
  s.fill();
  // Fin de pavimento (amarillo con letras negras).
  x = SPEEDS.length * 128 + 192;
  s.fillStyle = COLORS.yellow;
  s.fillRect(x, 0, 256, 128);
  s.strokeStyle = COLORS.black;
  s.lineWidth = 6;
  s.strokeRect(x + 6, 6, 244, 116);
  s.fillStyle = COLORS.black;
  s.font = `bold 40px ${FONT}`;
  s.textAlign = "center";
  s.fillText("FIN DE", x + 128, 48);
  s.fillText("PAVIMENTO", x + 128, 94);
  // Peligro (triángulo, para los controles): "PARE" del control y "DESPACIO".
  x += 256;
  s.fillStyle = "#f4f4ef";
  s.fillRect(x, 0, 256, 128);
  s.fillStyle = COLORS.red;
  s.fillRect(x + 6, 6, 244, 116);
  s.fillStyle = "#f4f4ef";
  s.font = `bold 38px ${FONT}`;
  s.fillText("CONTROL", x + 128, 50);
  s.fillText("POLICIAL", x + 128, 94);
  const tex = new T.CanvasTexture(signs);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const W = signs.width;
  const rect = (px, w) => [px / W, 0, (px + w) / W, 1];
  shared = {
    wire: new T.MeshLambertMaterial({ map: wire, alphaTest: 0.5, side: T.DoubleSide, transparent: false }),
    solid: new T.MeshLambertMaterial({ vertexColors: true }),
    signs: new T.MeshLambertMaterial({ map: tex, vertexColors: true }),
    post: new T.MeshLambertMaterial({ color: 0x4b3627 }),
    speed: (v) => {
      // El más cercano de la tira.
      const k = SPEEDS.reduce((b, s, n) => (Math.abs(s - v) < Math.abs(SPEEDS[b] - v) ? n : b), 0);
      return rect(k * 128, 128);
    },
    flag: rect(SPEEDS.length * 128, 192),
    unpaved: rect(SPEEDS.length * 128 + 192, 256),
    police: rect(SPEEDS.length * 128 + 448, 256),
    cypress: new T.MeshLambertMaterial({ color: 0x2b4a2c }),
    silo: new T.MeshLambertMaterial({ color: 0xd6d9d8, map: chapaDeSilo(false) }),
    siloTop: new T.MeshLambertMaterial({ color: 0xc4c8c8, map: chapaDeSilo(true) }),
    lamp: new T.MeshLambertMaterial({ color: 0x8d9296 }),
    cone: new T.MeshLambertMaterial({ color: 0xe8581c }),
    // Banquinas: un poco arriba del terreno (que va 16 cm bajo la calle), corridas hacia la cámara
    // para que no titilen contra el piso.
    verge: new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  };
  return shared;
}

/** Textura de la tesela con los textos de sus carteles (estantes de 1024 × 512). */
class Atlas {
  constructor(w = 1024, h = 512) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext("2d");
    this.x = this.y = this.row = 0;
    this.used = 0;
  }
  /** Lugar de w × h píxeles; draw(ctx, x, y) lo pinta. Devuelve el rectángulo uv o null si no entra. */
  add(w, h, draw) {
    const { canvas } = this;
    w = Math.ceil(w);
    h = Math.ceil(h);
    if (this.x + w > canvas.width) {
      this.x = 0;
      this.y += this.row + 2;
      this.row = 0;
    }
    if (this.y + h > canvas.height || w > canvas.width) return null;
    const x = this.x,
      y = this.y;
    this.ctx.save();
    this.ctx.translate(x, y);
    draw(this.ctx, w, h);
    this.ctx.restore();
    this.x += w + 2;
    this.row = Math.max(this.row, h);
    this.used++;
    // uv: v para arriba (y del canvas para abajo).
    return [x / canvas.width, 1 - (y + h) / canvas.height, (x + w) / canvas.width, 1 - y / canvas.height];
  }
  material() {
    const tex = new T.CanvasTexture(this.canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new T.MeshLambertMaterial({ map: tex, vertexColors: true });
    mat.userData.local = true;
    return mat;
  }
}

// Texto que entra en un ancho: achica la letra si hace falta.
function fit(ctx, text, maxW, size, weight = "bold") {
  let s = size;
  do ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxW && --s > 8);
  return s;
}

// ---------------------------------------------------------------------------------------------
// Constantes de diseño (en metros).
const POST = 0x9ba1a5; // caño galvanizado
const BACK = 0x8a9094; // dorso de los carteles
const QUEBRACHO = 0x4b3627;
const CONCRETE = 0xdedbd2;

// Km 0 de las rutas nacionales que salen de la Capital (Congreso): sin mojones mapeados, el km es
// la distancia en línea recta por 1,06 (medido contra los mojones de OSM de las rutas 3, 5, 7, 8 y 9).
const RADIAL = new Set(["3", "5", "7", "8", "9"]);
const CONGRESO = [-34.6094, -58.3926];

/**
 * Arma lo que rodea las rutas de una tesela. o: { roads, segments, overlaps(x, z, pad), height,
 * group, inside(x, z), houses (las casas de la tesela: [{ vertices, x, z }]), sites (estaciones de
 * servicio), roundabouts, median(seg), data (roadsideData), names (líneas de transportation_name con
 * ref), placesTile (lugares del mapa base [{ name, cls, x, z }]), toWorld(lat, lon), ll(x, z), seed,
 * landuse (anillos de zona urbana del mapa base) }. Devuelve { obstacles(x, z, R, out), hit(x, z),
 * posts, stats }.
 */
export function roadside(o) {
  const pasos = roadsideSteps(o);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/**
 * Lo mismo en pasos (`stepped`, world.js): de un tirón era de las tareas más largas al cargar una tesela. Los `yield` no cambian el orden de
 * nada: el azar se pide igual y las mallas entran al grupo recién al final.
 */
export function* roadsideSteps(o) {
  // ?rutas=0 lo apaga (para las capturas de antes y después, survey/rutas.mjs).
  if (/[?&]rutas=0/.test(globalThis.location?.search || "")) return null;
  // drawn (opcional): altura de la malla del suelo que se dibuja (drawnHeight, relieve.js).
  const { roads, segments, overlaps, height, drawn, group, data, toWorld } = o;
  // Lo de la tesela (sin las vecinas): dónde van las cosas para que no se repitan en el borde.
  const inside = o.inside;
  // Del mapa base: rutas con número, zonas urbanas y lugares.
  const names = [],
    landuse = [],
    placesTile = [];
  const CLASS = { city: 0, town: 1, village: 2, hamlet: 3 };
  o.each?.("transportation_name", (p, r, type) => {
    if (type === 2 && p.ref) for (const points of r) names.push({ ref: p.ref, points });
  });
  o.each?.("landuse", (p, r) => {
    if (["residential", "commercial", "retail", "industrial"].includes(p.class)) for (const ring of r) landuse.push(ring);
  });
  o.each?.("place", (p, r) => {
    if (p.name && CLASS[p.class] != null) placesTile.push({ name: p.name, cls: CLASS[p.class], x: r[0][0][0], z: r[0][0][1], pop: 0 });
  });
  yield;
  const m = materials(),
    u = units();
  let seed = o.seed >>> 0 || 1;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const stats = { cadenas: 0, pueblos: 0, postes: 0, tranqueras: 0, mojones: 0, carteles: 0, peajes: 0, controles: 0, comercios: 0, cementerios: 0, silos: 0, mastiles: 0, columnas: 0 };
  const solid = new Build(),
    sodio = new Build(),
    led = new Build(),
    printed = new Build(),
    fixed = new Build(),
    wires = new Build();
  const atlas = new Atlas();
  const fencePosts = [],
    lamps = [],
    cypresses = [],
    cones = [],
    silos = [];
  // Lo que choca: cápsulas [ax, az, bx, bz, r] en celdas de 16 m.
  const caps = new Map();
  const solidCap = (ax, az, bx, bz, r) => {
    const c = [ax, az, bx, bz, r];
    for (let a = Math.floor((Math.min(ax, bx) - r) / 16); a <= Math.floor((Math.max(ax, bx) + r) / 16); a++)
      for (let b = Math.floor((Math.min(az, bz) - r) / 16); b <= Math.floor((Math.max(az, bz) + r) / 16); b++) {
        const k = a + "," + b;
        if (!caps.has(k)) caps.set(k, []);
        caps.get(k).push(c);
      }
  };
  const ground = (x, z) => height(x, z) - 0.16;
  const onRoad = (x, z, pad = 0.8) => !!overlaps(x, z, pad);

  // Ref de cada ruta (RN 8, RP 41...): de la línea de transportation_name que le corre encima.
  matchLines(
    roads,
    names,
    (r, w) => {
      r.ref = w.ref;
      r.refs = parseRefs(w.ref);
    },
    6,
    (r) => RUTAS.has(r[5]),
  );
  yield;
  // Velocidad máxima de OSM.
  matchLines(roads, data?.speeds || [], (r, w) => (r.maxspeed = w.kmh), 6, (r) => RUTAS.has(r[5]) || r.ramp);
  yield;

  // Casas por celda de 50 m, para contar cuántas hay alrededor de un punto.
  const counts = new Map(),
    houseCells = new Map();
  let vistas = 0;
  for (const h of o.houses || []) {
    if ((++vistas & 63) === 0) yield; // son miles por tesela
    const k = Math.floor(h.x / 50) + "," + Math.floor(h.z / 50);
    // Un edificio grande vale por varias casas (hasta 4): en Almagro hay pocas huellas, de media manzana, y contaba como campo.
    let area = 0;
    const v = h.vertices || [];
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) area += v[j][0] * v[i][1] - v[i][0] * v[j][1];
    counts.set(k, (counts.get(k) || 0) + Math.min(4, Math.max(1, Math.abs(area) / 2 / 250)));
    const c = Math.floor(h.x / 16) + "," + Math.floor(h.z / 16);
    if (!houseCells.has(c)) houseCells.set(c, []);
    houseCells.get(c).push(h);
  }
  const homes = (x, z) => {
    let n = 0;
    const a0 = Math.floor(x / 50),
      b0 = Math.floor(z / 50);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b <= 10) n += counts.get(a0 + a + "," + (b0 + b)) || 0;
    // Sin casas medidas (zona sin datos de edificios): la zona urbana del mapa base.
    if (!o.houses && landuse.some((ring) => inRing(ring, x, z))) n += 99;
    return n;
  };
  // Algo construido (casa, galpón) a menos de `pad` m.
  const built = (x, z, pad = 3) => {
    for (let a = Math.floor((x - pad) / 16); a <= Math.floor((x + pad) / 16); a++)
      for (let b = Math.floor((z - pad) / 16); b <= Math.floor((z + pad) / 16); b++)
        for (const h of houseCells.get(a + "," + b) || []) if (nearRing(h.vertices, x, z, pad)) return true;
    return false;
  };
  const stationNear = (x, z, pad = 4) => (o.sites || []).some((s) => Math.abs(x - s.x) < 120 && Math.abs(z - s.z) < 120 && s.yardEdge(x, z) < pad);
  const ringNear = (x, z, pad = 8) => (o.roundabouts || []).some((g) => Math.hypot(x - g.x, z - g.z) < (g.out ?? g.R + 6) + pad);
  // Lo conocido: la tesela menos 60 m del borde (las casas de la vecina no están y las de cerca del
  // borde cuentan de menos).
  const known = (x, z) => inside(x - 60, z - 60) && inside(x + 60, z + 60);

  yield;
  // Lugares del país cerca de la tesela (lugares.json) o, sin ese archivo, los del mapa base.
  const [cx, cz] = o.center;
  let places = nearbyPlaces(data?.places, toWorld, cx, cz, 320000);
  yield;
  if (!places.length) places = placesTile;
  const nearPlaces = places.filter((p) => Math.hypot(p.x - cx, p.z - cz) < 15000);

  // --------------------------------------------------------------------- cadenas y pueblos
  const routes = chains(roads).filter((c) => c.length > 30);
  yield;
  const rural = chains(roads, (r) => (r[5] === "minor" || (r[5] === "tertiary" && r.dirt)) && !r.ramp && !r.bridge).filter((c) => c.length > 60);
  stats.cadenas = routes.length;
  for (const c of routes) {
    yield;
    c.runs = townRuns(c, homes, { known });
    // Para los carteles de entrada y salida: huecos de hasta 800 m son ciudad y del lado del campo
    // tiene que haber 400 m conocidos sin casas.
    c.edges = townRuns(c, homes, { known, gap: 800, min: 300, lead: 400 });
    c.refs = c.segs.find((s) => s.refs?.length)?.refs || [];
    c.dual = c.oneway && c.segs.some((s) => o.median(s));
    // Ancho de la calzada (el más común).
    c.w = c.segs.map((s) => s[4]).sort((a, b) => a - b)[Math.floor(c.segs.length / 2)];
    c.limit = c.segs.find((s) => s.maxspeed)?.maxspeed || ruralLimit(c.kind, c.dual);
  }
  for (const c of rural) (c.runs = townRuns(c, homes, { known })), yield;
  for (const c of routes) approachSpeeds(c);

  // Sentidos de marcha de una cadena: +1 a favor de los puntos, -1 en contra (doble mano).
  const ways = (c) => (c.oneway ? [1] : [1, -1]);
  // Distancia a lo largo en el sentido `dir` (s) a distancia de la cadena (d) y al revés.
  const D = (c, dir, s) => (dir > 0 ? s : c.length - s);
  // Lugar al costado derecho de quien va en `dir`, a `gap` m del borde de la calzada.
  const spot = (c, dir, s, gap, spare = 6) => {
    const d = D(c, dir, s);
    if (d < 0 || d > c.length) return null;
    const p0 = at(c, d);
    const w = p0.seg[4];
    const p = roadsidePoint(c, d, dir * (w / 2 + gap), onRoad, { spare, pad: 0.6 });
    if (!p || !inside(p.x, p.z) || stationNear(p.x, p.z, 2) || ringNear(p.x, p.z, 2) || built(p.x, p.z, 1)) return null;
    return { ...p, fx: dir * p.dx, fz: dir * p.dz, d };
  };

  // --------------------------------------------------------------------- carteles
  // Poste galvanizado de (x, z) con la cara del cartel hacia quien viene (sentido fx, fz).
  const pole = (x, z, h, r = 0.04) => {
    solid.add(u.cyl, frame(x, ground(x, z) - 0.2, z, 1, 0).multiply(new T.Matrix4().makeScale(r, h + 0.2, r)), POST);
    solidCap(x, z, x, z, r + 0.03);
  };
  // Tablero de w × h con el borde de abajo a `y` m del piso, en el marco f (cara hacia +z del marco).
  const board = (f, w, h, y, rect, color = 0xffffff, back = BACK, tex = printed) => {
    solid.add(u.box, local(f, 0, y, -0.03, w, h, 0.03), back);
    tex.add(u.plane, local(f, 0, y, 0.002, w, h, 1), color, rect);
  };
  // Cartel al costado derecho (quien va en `dir` lo ve de frente): uno o dos postes.
  const sign = (p, w, h, y, rect, opts = {}) => {
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    const posts = w > 1.6 ? [-w / 2 + 0.35, w / 2 - 0.35] : [0];
    for (const lx of posts) {
      const e = local(f, lx, 0, -0.08).elements;
      pole(e[12], e[14], y + h - 0.1, w > 2.5 ? 0.06 : 0.04);
    }
    board(f, w, h, y, rect, 0xffffff, BACK, opts.tex || printed);
    stats.carteles++;
  };
  // Los textos de la tesela.
  const text = (pxW, pxH, draw) => atlas.add(pxW, pxH, draw);
  const greenBoard = (lines, wPx, hPx) =>
    text(wPx, hPx, (g, w, h) => {
      g.fillStyle = COLORS.green;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = COLORS.white;
      g.lineWidth = 3;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = COLORS.white;
      g.textBaseline = "middle";
      const n = lines.length;
      lines.forEach((line, k) => {
        const y = ((k + 0.5) / n) * h;
        if (Array.isArray(line)) {
          // [nombre, km]: nombre a la izquierda, km a la derecha.
          const [name, km] = line;
          g.textAlign = "right";
          fit(g, km, w * 0.25, Math.min(40, (h / n) * 0.62));
          g.fillText(km, w - 18, y);
          g.textAlign = "left";
          fit(g, name, w * 0.66, Math.min(40, (h / n) * 0.62));
          g.fillText(name, 18, y);
        } else {
          g.textAlign = "center";
          fit(g, line, w - 30, Math.min(44, (h / n) * 0.62));
          g.fillText(line, w / 2, y);
        }
      });
    });
  const shields = new Map();
  const shieldRect = (ref) => {
    const key = ref.net + ref.num;
    if (shields.has(key)) return shields.get(key);
    const national = ref.net === "RN";
    const r = text(64, 80, (g, w, h) => {
      g.fillStyle = COLORS.white;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = COLORS.black;
      g.lineWidth = 5;
      if (national) {
        // Borde del escudo (la forma la da la malla: acá un marco que sigue el contorno).
        g.beginPath();
        g.moveTo(3, 6);
        g.lineTo(w - 3, 6);
        g.lineTo(w - 3, h * 0.55);
        g.quadraticCurveTo(w - 4, h * 0.88, w / 2, h - 3);
        g.quadraticCurveTo(4, h * 0.88, 3, h * 0.55);
        g.closePath();
        g.stroke();
        g.fillStyle = COLORS.black;
        g.textAlign = "center";
        g.font = `bold 8px ${FONT}`;
        g.fillText("RUTA", w / 2, 16);
        g.fillText("NACIONAL", w / 2, 25);
      } else {
        g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = COLORS.black;
        g.textAlign = "center";
        g.font = `bold 8px ${FONT}`;
        g.fillText("RUTA PROV.", w / 2, 14);
      }
      g.fillStyle = COLORS.black;
      g.textBaseline = "middle";
      fit(g, ref.num, w - 12, 34);
      g.fillText(ref.num, w / 2, national ? h * 0.58 : h * 0.6);
    });
    shields.set(key, r);
    return r;
  };
  const shieldSign = (p, refs) => {
    const list = refs.slice(0, 2);
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    const W = 0.62 * list.length + 0.06 * (list.length - 1);
    pole(...xzOf(local(f, 0, 0, -0.06)), 2.5);
    list.forEach((ref, k) => {
      const rect = shieldRect(ref);
      if (!rect) return;
      const lx = -W / 2 + 0.31 + k * 0.68;
      const geo = ref.net === "RN" ? u.shield : u.plane;
      solid.add(geo, local(f, lx, 1.75, -0.012, 0.64, 0.8, 1), BACK);
      printed.add(geo, local(f, lx, 1.75, 0, 0.62, 0.78, 1), 0xffffff, rect);
    });
    stats.carteles++;
  };
  const speedSign = (p, v) => {
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    pole(...xzOf(local(f, 0, 0, -0.06)), 2.4);
    solid.add(u.disc, local(f, 0, 1.6, -0.012, 0.8, 0.8, 1), BACK);
    fixed.add(u.disc, local(f, 0, 1.6, 0, 0.78, 0.78, 1), 0xffffff, m.speed(v));
    stats.carteles++;
  };
  const xzOf = (mat) => [mat.elements[12], mat.elements[14]];

  // Mojón de hormigón blanco con el número de km en las dos caras.
  const mojon = (p, km) => {
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    solid.add(u.box, local(f, 0, -0.1, 0, 0.32, 1.15, 0.16), 0xe9e7e0);
    solid.add(u.box, local(f, 0, 0.98, 0, 0.33, 0.08, 0.17), 0x1d1d1d);
    const label = String(Math.round(km));
    const rect = text(40, 28, (g, w, h) => {
      g.fillStyle = "#e9e7e0";
      g.fillRect(0, 0, w, h);
      g.fillStyle = COLORS.black;
      g.textAlign = "center";
      g.textBaseline = "middle";
      fit(g, label, w - 4, 24);
      g.fillText(label, w / 2, h / 2 + 1);
    });
    if (rect) {
      printed.add(u.plane, local(f, 0, 0.55, 0.082, 0.28, 0.2, 1), 0xffffff, rect);
      printed.add(u.plane, local(f, 0, 0.55, -0.082, 0.28, 0.2, 1, Math.PI), 0xffffff, rect);
    }
    solidCap(p.x, p.z, p.x, p.z, 0.18);
    stats.mojones++;
  };

  // Lo ya puesto (para no amontonar dos carteles en el mismo lugar).
  const placed = [];
  const free = (p, r = 25) => p && !placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < r);
  const take = (p) => (placed.push(p), p);

  // --------------------------------------------------------------------- por cada ruta
  const entries = [];
  for (const c of routes) {
    yield;
    const refs = c.refs;
    // Cruces con otras rutas (donde termina otra cadena sobre ésta).
    const junctions = [];
    for (const other of routes) {
      if (other === c) continue;
      for (const end of [other.pts[0], other.pts.at(-1)]) {
        const q = locate(c, end[0], end[1]);
        if (q.d < 20 && q.along > 30 && q.along < c.length - 30) junctions.push(q.along);
      }
    }
    for (const dir of ways(c)) {
      // Pueblos en el sentido de marcha: entrada y salida (sólo los bordes que se conocen).
      for (const r of c.edges) {
        const entry = dir > 0 ? (r.openStart ? null : r.from) : r.openEnd ? null : r.to;
        const exit = dir > 0 ? (r.openEnd ? null : r.to) : r.openStart ? null : r.from;
        if (entry != null) entries.push({ c, dir, s: D(c, dir, entry) });
        if (exit != null) {
          const s = D(c, dir, exit);
          // Velocidad de la ruta abierta, escudo y cartel de destinos.
          let p = spot(c, dir, s + 120, 2.5);
          if (free(p)) speedSign(take(p), c.limit);
          if (refs.length && free((p = spot(c, dir, s + 300, 2.5)))) shieldSign(take(p), refs);
          p = spot(c, dir, s + 550, 3.5);
          if (free(p, 40)) {
            const back = at(c, D(c, dir, s - 300));
            const from = townAt(nearPlaces, back.x, back.z);
            const list = destinations(places, p.x, p.z, p.fx, p.fz, from?.name);
            if (list.length) {
              const lines = list.map((q) => [q.name, q.km + " km"]);
              const h = 0.55 + 0.5 * lines.length;
              const rect = greenBoard(lines, 300, 44 * lines.length + 20);
              if (rect) {
                sign(take(p), 3.6, h, 2.2, rect);
              }
            }
          }
        }
      }
      // Escudo después de cada cruce con otra ruta (si no es ciudad).
      if (refs.length)
        for (const jd of junctions) {
          const s = D(c, dir, jd) + 180;
          if (inTown(c.runs, D(c, dir, s))) continue;
          const p = spot(c, dir, s, 2.5);
          if (free(p, 60)) shieldSign(take(p), refs);
        }
    }
    // Mojones: con los mapeados de OSM; si no hay y es una radial de la Capital, por la distancia.
    if (refs.length || c.kind === "motorway" || c.kind === "trunk") {
      let marks = [];
      const fit = kmFit(c, data?.marks || [], data?.far || []);
      if (fit) marks = kmMarks(fit, c.length).map((k) => ({ ...k, up: fit.b > 0 }));
      else if (refs.some((r) => r.net === "RN" && RADIAL.has(r.num))) {
        const [x0, z0] = toWorld(...CONGRESO);
        // toWorld da metros del mundo: la distancia a Congreso en km por 1,06.
        marks = kmByFunction(c, (x, z) => (Math.hypot(x - x0, z - z0) / 1000) * 1.06);
      }
      for (const mk of marks) {
        // Del lado derecho del sentido en que crece el km; en las de doble calzada, cada una el suyo.
        const dir = c.oneway ? 1 : mk.up ? 1 : -1;
        const p = spot(c, dir, D(c, dir, mk.d), 1.6, 3);
        if (p && !inTown(c.runs, mk.d)) mojon(p, mk.km);
      }
    }
  }

  // --------------------------------------------------------------------- entradas a pueblos
  stats.pueblos = entries.length;
  for (const e of entries) {
    yield;
    const { c, dir, s } = e;
    const pIn = at(c, D(c, dir, s));
    const town = townAt(nearPlaces, pIn.x, pIn.z);
    // Velocidad de aproximación (80 a 400 m, 60 en el límite) si la ruta va más rápido.
    let p = spot(c, dir, s - 400, 2.5);
    // La autopista pasa por la ciudad con su velocidad: no baja a 60 en el límite.
    const slows = c.kind !== "motorway";
    if (slows && c.limit > 80 && free(p)) speedSign(take(p), 80);
    p = spot(c, dir, s - 20, 2.5);
    if (slows && free(p, 15)) speedSign(take(p), c.limit > 60 ? 60 : 40);
    if (!town) continue;
    const name = town.name.toUpperCase();
    // Cartel verde de Vialidad con el nombre de la localidad.
    p = spot(c, dir, s - 220, 3);
    if (free(p, 30)) {
      const rect = greenBoard([name], 330, 64);
      if (rect) sign(take(p), 3.4, 0.7, 2.0, rect);
    }
    // Cartel de bienvenida del municipio: un muro bajo con letras, retirado de la ruta.
    p = spot(c, dir, s - 90, 9, 10);
    if (free(p, 30) && town.cls <= 2) {
      take(p);
      const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
      // Se gira 25° hacia la ruta para que se lea al llegar.
      const fr = f.clone().multiply(new T.Matrix4().makeRotationY(-0.45));
      const w = Math.min(9, 4 + name.length * 0.25);
      const hue = [0xb4573a, 0xd8d2c4, 0x8e8a80][Math.floor(rand() * 3)];
      solid.add(u.box, local(fr, 0, -0.2, -0.35, w, 1.9, 0.5), hue);
      solid.add(u.box, local(fr, 0, -0.2, 0.25, w + 0.6, 0.45, 1.1), 0x5c7a3a);
      const rect = text(360, 80, (g, W, H) => {
        g.fillStyle = hue === 0xd8d2c4 ? "#2b4f8a" : "#f2efe6";
        g.textAlign = "center";
        g.textBaseline = "middle";
        fit(g, "BIENVENIDOS A", W - 20, 22);
        g.fillText("BIENVENIDOS A", W / 2, H * 0.27);
        fit(g, name, W - 16, 38);
        g.fillText(name, W / 2, H * 0.68);
      });
      if (rect) printed.add(u.plane, local(fr, 0, 0.45, -0.098, w - 0.3, 1.0, 1), 0xffffff, rect);
      solidCap(...xzOf(local(fr, -w / 2, 0, -0.35)), ...xzOf(local(fr, w / 2, 0, -0.35)), 0.3);
      stats.carteles++;
      // Pórtico sobre la ruta en algunos accesos de una sola calzada, no en autopistas.
      const hash = (Math.abs(Math.round(town.x) * 7 + Math.round(town.z) * 13) % 100) / 100;
      if (!c.oneway && c.kind !== "motorway" && c.kind !== "trunk" && hash < 0.4) portal(c, dir, s - 50, name);
    }
    // Columnas de luz en el último kilómetro del acceso (de un lado en las de doble mano, en el
    // cantero en las de doble calzada): cada 40 m los últimos 440 m y una de cada dos más afuera, así no
    // se pasa de la ruta a oscuras a la avenida iluminada en una columna.
    for (let k = 1; k <= 22; k++) {
      if (k > 11 && k % 2) continue;
      const sk = s - k * 40;
      if (sk < 0) break;
      const d = D(c, dir, sk);
      if (inTown(c.runs, d)) continue;
      const q = at(c, d);
      const w = q.seg[4];
      let pos;
      if (c.oneway) {
        // En el cantero: del lado izquierdo, en el medio entre las dos calzadas.
        if (!o.median(q.seg) || !(q.seg.islandD > w / 2 + 2)) break;
        const off = -q.seg.islandD / 2;
        pos = { x: q.x - off * q.dz, z: q.z + off * q.dx, fx: q.dx, fz: q.dz, two: true };
        if (onRoad(pos.x, pos.z, 0.6)) continue;
      } else {
        pos = spot(c, dir, sk, 1.5, 3);
        if (!pos) continue;
      }
      if (!inside(pos.x, pos.z)) continue;
      lamp(pos, c.oneway ? 2 : 1);
    }
  }
  // Pórtico de bienvenida: dos columnas a los costados y una viga con el nombre arriba.
  function portal(c, dir, s, name) {
    const d = D(c, dir, s);
    const q = at(c, d);
    const w = q.seg[4];
    const half = w / 2 + 2.2;
    const L = Math.hypot(q.dx, q.dz);
    const fx = (dir * q.dx) / L,
      fz = (dir * q.dz) / L;
    const ends = [-half, half].map((off) => [q.x - off * dir * q.dz, q.z + off * dir * q.dx]);
    if (ends.some(([x, z]) => onRoad(x, z, 0.8) || !inside(x, z) || built(x, z, 2))) return;
    const y = Math.min(ground(...ends[0]), ground(...ends[1]));
    const f = frame(q.x, y, q.z, fx, fz);
    for (const lx of [-half, half]) {
      solid.add(u.box, local(f, lx, -0.3, 0, 1.2, 7.3, 1.2), 0xd9d3c3);
      const [x, z] = xzOf(local(f, lx, 0, 0));
      solidCap(x, z, x, z, 0.85);
    }
    solid.add(u.box, local(f, 0, 6.2, 0, 2 * half + 1.6, 1.4, 1.0), 0xd9d3c3);
    solid.add(u.box, local(f, 0, 7.6, 0, 2 * half + 2.2, 0.25, 1.2), 0x8c3b2a);
    const rect = text(420, 52, (g, W, H) => {
      g.fillStyle = "#d9d3c3";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#23406e";
      g.textAlign = "center";
      g.textBaseline = "middle";
      fit(g, "BIENVENIDOS A " + name, W - 20, 34);
      g.fillText("BIENVENIDOS A " + name, W / 2, H / 2 + 2);
    });
    if (rect) printed.add(u.plane, local(f, 0, 6.3, 0.505, 2 * half, 1.2, 1), 0xffffff, rect);
    const back = text(420, 52, (g, W, H) => {
      g.fillStyle = "#d9d3c3";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#23406e";
      g.textAlign = "center";
      g.textBaseline = "middle";
      fit(g, "GRACIAS POR SU VISITA", W - 20, 34);
      g.fillText("GRACIAS POR SU VISITA", W / 2, H / 2 + 2);
    });
    if (back) printed.add(u.plane, local(f, 0, 6.3, -0.505, 2 * half, 1.2, 1, Math.PI), 0xffffff, back);
    stats.carteles++;
  }
  // Columna de luz: caño de 9 m, brazo y luminaria; `arms` 2 en el cantero (una para cada mano).
  function lamp(p, arms) {
    const y = ground(p.x, p.z);
    const f = frame(p.x, y, p.z, p.fx, p.fz);
    solid.add(u.cyl, local(f, 0, -0.2, 0, 0.09, 9.4, 0.09), 0x9aa0a3);
    const sides = arms === 2 ? [1, -1] : [-1];
    for (const sd of sides) {
      // El brazo sale hacia la calzada (izquierda de quien va en `dir`, que tiene el poste a la derecha).
      solid.add(u.box, local(f, sd * 1.2, 8.9, 0, 2.4, 0.08, 0.08), 0x9aa0a3);
      solid.add(u.box, local(f, sd * 2.3, 8.75, 0, 0.7, 0.18, 0.3), 0x3d4144);
      const [hx, hz] = xzOf(local(f, sd * 2.3, 0, 0));
      (lampLed(hx, hz) ? led : sodio).add(u.box, local(f, sd * 2.3, 8.62, 0, 0.55, 0.1, 0.24), 0xffffff);
      lamps.push(hx, y + 8.7, hz);
    }
    solidCap(p.x, p.z, p.x, p.z, 0.14);
    stats.columnas++;
  }

  // --------------------------------------------------------------------- banquinas y cunetas
  // pave (world.js) dibuja las rutas de asfalto con la línea de borde y nada más: el pasto llegaba al
  // asfalto. En la ruta de campo hay banquina de tierra y pasto ralo (2 a 3 m, más clara y gastada),
  // el talud y la cuneta (zanja con pasto más alto y oscuro) antes del alambrado. Sólo afuera de los
  // pueblos y en las de asfalto de una calzada o del lado de afuera de las de dos.
  const verge = new Build();
  const SHOULDER = { trunk: 2.8, primary: 2.5, secondary: 2.0, tertiary: 1.5 };
  for (const c of routes) {
    if (!SHOULDER[c.kind]) continue;
    for (const side of c.oneway ? [1] : [1, -1]) {
      const tiras = []; // [desde, hasta, con talud, dibuja]: se dibujan al final, sabiendo dónde se corta cada tira
      for (let d = 0; d < c.length; d += 6) {
        yield;
        const e = Math.min(c.length, d + 6);
        const mid = (d + e) / 2;
        if (inTown(c.runs, mid)) continue;
        const pa = at(c, d),
          pb = at(c, e),
          pm = at(c, mid);
        const seg = pm.seg;
        if (seg.dirt || seg.bridge || seg.ramp) continue;
        const w = seg[4];
        const P = (p, o, dy) => {
          const x = p.x - side * o * p.dz,
            z = p.z + side * o * p.dx;
          const h = height(x, z) + dy;
          if (!drawn) return [x, h, z];
          // El faldón del borde se mete abajo del suelo dibujado.
          if (dy < -0.1) return [x, Math.min(h, drawn(x, z) - 0.05), z];
          // También sobre el suelo que se ve, que se aparta de `height` 10 cm o más. Pegada al asfalto
          // no puede pasarlo.
          const y = Math.max(h, drawn(x, z) + 0.05);
          return [x, o < w / 2 + 0.05 ? Math.min(y, h - dy - 0.02) : y, z];
        };
        // Con la ladera encima o abajo (más de 30 cm por metro), la banquina de montaña: 1,25 m, y nada más.
        const lomo = (o) => height(pm.x - side * o * pm.dz, pm.z + side * o * pm.dx),
          borde = lomo(w / 2 + 1),
          cornisa = Math.max(Math.abs(lomo(w / 2 + 3.6) - borde) / 2.6, Math.abs(lomo(w / 2 + 6) - borde) / 5) > 0.3,
          bw = cornisa ? 1.25 : SHOULDER[c.kind];
        // Que la banquina y la cuneta no pisen otra calzada, una estación, una rotonda ni una casa.
        const [cx2, , cz2] = P(pm, w / 2 + bw / 2, 0),
          [qx, , qz] = P(pm, w / 2 + bw + 2.5, 0);
        if (seg.playa && (seg.playa.edge(cx2, cz2) < 1 || seg.playa.edge(qx, qz) < 0)) continue; // el embudo de un peaje (peaje.js)
        const own = overlaps(cx2, cz2, 0.2);
        if ((own && own !== seg && !c.segs.includes(own)) || !inside(cx2, cz2) || stationNear(cx2, cz2, 2) || ringNear(cx2, cz2, 1)) continue;
        const ditch = !cornisa && !onRoad(qx, qz, 1) && !built(qx, qz, 1) && !stationNear(qx, qz, 2);
        // Las caras miran para arriba: el orden de los puntos depende del lado.
        // `mark`: la banquina lleva en el uv cuánto se aleja del asfalto (1 a 2) para que el pasto la vaya
        // comiendo de afuera hacia adentro (roadMat en world.js).
        const quad = (o0, o1, y0, y1, col, mark = 0, ancho = 0, corta = [-Infinity, Infinity]) => {
          // Un paño plano de 6 m se despegaba del suelo en las lomas (las cuñas beige de Montecarlo): se
          // parte a lo largo (n) y a lo ancho (k) hasta que siga el relieve a menos de 3 cm. En el llano
          // queda entero.
          const pose = (f) => ({ x: pa.x + (pb.x - pa.x) * f, z: pa.z + (pb.z - pa.z) * f, dx: pa.dx + (pb.dx - pa.dx) * f, dz: pa.dz + (pb.dz - pa.dz) * f });
          const V = (f, g) => P(pose(f), o0 + (o1 - o0) * g, y0 + (y1 - y0) * g);
          const off = (p, q, m) => Math.abs((p[1] + q[1]) / 2 - m[1]) > 0.03;
          let n = 1,
            k = 1;
          for (const [n1, k1] of [[1, 1], [2, 1], [3, 2], [6, 4]]) {
            n = n1;
            k = mark < 0 ? 1 : k1; // el faldón, sólo a lo largo
            let bad = false;
            for (let i = 0; i < n && !bad; i++)
              for (let j = 0; j < k && !bad; j++) {
                const [f0, f1, g0, g1] = [i / n, (i + 1) / n, j / k, (j + 1) / k],
                  [fm, gm] = [(f0 + f1) / 2, (g0 + g1) / 2],
                  [a, b, c2, d2] = [V(f0, g0), V(f1, g0), V(f1, g1), V(f0, g1)];
                bad = off(a, b, V(fm, g0));
                if (mark >= 0) bad ||= off(d2, c2, V(fm, g1)) || off(a, d2, V(f0, gm)) || off(b, c2, V(f1, gm)) || off(a, c2, V(fm, gm));
              }
            if (!bad) break;
          }
          for (let i = 0; i < n; i++)
            for (let j = 0; j < k; j++) {
              const A = V(i / n, j / k),
                B = V((i + 1) / n, j / k),
                C = V((i + 1) / n, (j + 1) / k),
                D2 = V(i / n, (j + 1) / k);
              const costado = mark > 40, // talud y cuneta: 43 en la banquina, 44 en el campo (borde-ruta.js)
                pasto = o.pasto ?? 0, // cuánto entra el pasto sobre la banquina: en la pampa llega al asfalto
                u = costado ? mark + (ancho * j) / k : mark > 0 ? 1 + pasto + ((1 - pasto) * j) / k : mark,
                v = costado ? mark + (ancho * (j + 1)) / k : mark > 0 ? 1 + pasto + ((1 - pasto) * (j + 1)) / k : mark,
                // Metros hasta donde se corta la tira, y de a 10 el ancho en decímetros (borde-ruta.js).
                falta = (f) => Math.max(0, Math.min(6, d + (e - d) * f - corta[0], corta[1] - d - (e - d) * f)) + (mark === 1 && ancho ? 10 * Math.round((10 * ancho) / (1 - Math.min(pasto, 0.8))) : 0),
                s = mark < 0 ? 1 : falta(i / n),
                t = mark < 0 ? 1 : falta((i + 1) / n);
              if (side > 0) verge.quad(A, D2, C, B, col, [s, u, s, v, t, v, t, u]);
              else verge.quad(A, B, C, D2, col, [s, u, t, u, t, v, s, v]);
            }
        };
        // Banquina: del borde del asfalto (que baja apenas) hacia afuera; dos tonos según el tramo.
        // Tierra gris parda: con 0x8f8a64 al sol salía mostaza (RN 7 en Junín).
        const pampa = rand() < 0.5 ? 0x857b62 : 0x897e67, // el azar se pide siempre: lo que sigue no se corre
          tone = o.shoulder ?? pampa;
        // Por encima del pasto del mapa base (`fill` en world.js: 4,5 cm bajo `height`, con 5 de error). Iba
        // de 7,5 a 13 cm abajo y asomaba a cuñas entre los triángulos del pasto (RN 12 en Montecarlo).
        tiras.push([d, e, ditch, (corta, cortaTalud) => {
        quad(w / 2 - 0.15, w / 2 + bw, -0.02, 0.015, tone, 1, ditch ? 0 : bw, corta);
        if (ditch) {
          // Talud y cuneta.
          // El sombreador las deshilacha de los dos lados: eran dos cintas de borde recto (RN 38, RP 11, RP 36).
          quad(w / 2 + bw, w / 2 + bw + 1.6, 0.015, 0.015, tone, 43, 0.47, cortaTalud);
          quad(w / 2 + bw + 1.6, w / 2 + bw + 3.4, 0.015, 0.015, tone, 43.47, 0.53, cortaTalud);
        }
        // Faldón: el último borde quedaba unos centímetros en el aire y se veía una raya negra a lo largo de la ruta.
        const fin = w / 2 + bw + (ditch ? 3.4 : 0);
        quad(fin, fin + 0.5, 0.015, -0.12, ditch ? 0x4f6a35 : 0x75824d, -1); // -1: la reconocen las pruebas
        }]);
      }
      // Donde la tira empieza o termina en medio de la ruta (un cruce, un lote, un pueblo) se deshace; en la punta de la cadena sigue otra.
      const tramos = (sirve) => {
        const out = new Map();
        for (let i = 0; i < tiras.length; ) {
          if (!sirve(tiras[i])) { i++; continue; }
          let j = i;
          while (j + 1 < tiras.length && sirve(tiras[j + 1]) && tiras[j + 1][0] <= tiras[j][1] + 0.01) j++;
          const lim = [tiras[i][0] > 0 ? tiras[i][0] : -Infinity, tiras[j][1] < c.length - 0.01 ? tiras[j][1] : Infinity];
          for (; i <= j; i++) out.set(tiras[i], lim);
        }
        return out;
      };
      const enteras = tramos(() => true),
        taludes = tramos((t) => t[2]);
      for (const t of tiras) t[3](enteras.get(t), taludes.get(t)), yield;
    }
  }
  stats.banquinas = verge.parts.size;

  // --------------------------------------------------------------------- alambrados
  const tracks = (r) => r[5] === "track" || r[5] === "service" || (r.dirt && r[5] === "minor");
  const across = (chainSegs) => (a, b) => {
    const seen = new Set();
    for (let ga = Math.floor(Math.min(a[0], b[0]) / 32); ga <= Math.floor(Math.max(a[0], b[0]) / 32); ga++)
      for (let gb = Math.floor(Math.min(a[1], b[1]) / 32); gb <= Math.floor(Math.max(a[1], b[1]) / 32); gb++)
        for (const r of segments.get(ga + "," + gb) || []) {
          if (seen.has(r) || chainSegs.has(r)) continue;
          seen.add(r);
          if (crosses(a, b, [r[0], r[1]], [r[2], r[3]])) {
            const q = closest((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r);
            return { gate: tracks(r), w: Math.min(6, r[4] + 1.5), at: [q.x, q.z] };
          }
        }
    return null;
  };
  // En la cara de un corte o en un talud (más de 35°) no hay alambrado: cruzaba en el aire la pared de roca (Copina).
  const barranco = (x, z) => Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) > 2.8 ||
    // Ni trepando una ladera (más de 35 % en 24 m), ni en la puna y los altos Andes, que son campo abierto (Lipán, fotos de Commons).
    o.campoAbierto || Math.hypot(height(x + 12, z) - height(x - 12, z), height(x, z + 12) - height(x, z - 12)) > 8.4;
  // Un parque, una playa de trenes o un baldío rodeados de ciudad no son campo: si en tres de cada cuatro rumbos (de los que se
  // conocen) hay ciudad a menos de 600 m, ahí no va alambrado. Por celda de 50 m.
  const rodeos = new Map();
  const rodeado = (x, z) => {
    const k = Math.floor(x / 50) + "," + Math.floor(z / 50);
    if (rodeos.has(k)) return rodeos.get(k);
    let si = 0,
      sabe = 0;
    for (let i = 0; i < 8; i++) {
      const c = Math.cos((i * Math.PI) / 4),
        s = Math.sin((i * Math.PI) / 4);
      let hay = false,
        largo = 0;
      for (let d = 75; d <= 600 && !hay; d += 75) {
        const a = x + c * d,
          b = z + s * d;
        if (!known(a, b)) break;
        largo = d;
        hay = homes(a, b) >= 14 || landuse.some((ring) => inRing(ring, a, b));
      }
      if (hay) si++;
      if (hay || largo >= 300) sabe++;
    }
    const v = sabe >= 3 && si >= sabe * 0.75;
    rodeos.set(k, v);
    return v;
  };
  const fences = [];
  for (const c of [...routes, ...rural]) {
    const kind = c.kind;
    const w = c.w || c.segs[0][4];
    const segsSet = new Set(c.segs);
    let sides;
    if (FENCE[kind] == null && kind !== "minor") continue;
    const reach = kind === "minor" ? w / 2 + 4.5 : Math.max(FENCE[kind], w / 2 + 6);
    if (c.oneway) {
      // Doble calzada: sólo del lado de afuera (a la derecha), con la distancia desde el medio.
      const s0 = c.segs.find((s) => o.median(s));
      const half = s0 ? s0.islandD / 2 : 0;
      sides = [Math.max(w / 2 + 6, reach - half)];
    } else sides = [reach, -reach];
    for (const off of sides) {
      yield;
      const { spans, gates } = yield* fenceSteps(c, off, {
        step: 10,
        runs: c.runs,
        onRoad: (x, z, pad) => onRoad(x, z, pad + 1),
        blocked: (x, z) => built(x, z, 3) || o.enParque?.(x, z) || landuse.some((ring) => inRing(ring, x, z)) || rodeado(x, z) || stationNear(x, z, 6) || ringNear(x, z, 6) || bridgeNear(x, z) || barranco(x, z),
        roadsAcross: across(segsSet),
        inside,
      });
      fences.push({ spans, gates, off });
    }
  }
  function bridgeNear(x, z) {
    const r = overlaps(x, z, 30);
    return r && r.bridge;
  }
  // Postes (sin repetir: dos cadenas pueden dar el mismo alambrado) y paños de alambre.
  const postKeys = new Set();
  for (const { spans, gates, off } of fences) {
    yield;
    for (const [a, b] of spans) {
      for (const P of [a, b]) {
        const k = Math.round(P[0] * 2) + "," + Math.round(P[1] * 2);
        if (postKeys.has(k)) continue;
        postKeys.add(k);
        fencePosts.push(new T.Matrix4().makeScale(0.11, 1.5, 0.11).setPosition(P[0], ground(P[0], P[1]) - 0.12, P[1]));
      }
      const ya = ground(a[0], a[1]),
        yb = ground(b[0], b[1]);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // u en metros / 4 (4 m por vuelta de textura); v de 0,25 a 1,3 m.
      wires.quad([a[0], ya + 0.22, a[1]], [b[0], yb + 0.22, b[1]], [b[0], yb + 1.3, b[1]], [a[0], ya + 1.3, a[1]], 0xffffff, [0, 0, L / 4, 0, L / 4, 1, 0, 1]);
      solidCap(a[0], a[1], b[0], b[1], 0.06);
    }
    for (const g of gates) tranquera(g, Math.sign(off));
  }
  stats.postes = fencePosts.length;
  // Tranquera: dos postes gruesos y la hoja de madera abierta hacia el campo.
  // out: de qué lado del alambrado está el campo (1 a la derecha del sentido de los postes).
  function tranquera(g, out) {
    const half = g.w / 2;
    const ends = [-half, half].map((t) => [g.x + g.dx * t, g.z + g.dz * t]);
    if (ends.some(([x, z]) => onRoad(x, z, 0.3))) return;
    for (const [x, z] of ends) {
      solid.add(u.box, frame(x, ground(x, z) - 0.2, z, g.dx, g.dz).multiply(new T.Matrix4().makeScale(0.2, 1.9, 0.2)), QUEBRACHO);
      solidCap(x, z, x, z, 0.14);
    }
    // La hoja gira sobre el primer poste, abierta 100°: queda perpendicular al alambrado.
    const [hx, hz] = ends[0];
    const len = Math.min(g.w - 0.3, 4.2);
    const f = frame(hx, ground(hx, hz), hz, g.dx, g.dz);
    // Barras horizontales y la diagonal, perpendiculares al alambrado (x del marco), hacia el campo.
    for (const y of [0.35, 0.65, 0.95, 1.25]) solid.add(u.box, local(f, (out * len) / 2 + out * 0.1, y, 0, len, 0.09, 0.05), 0x8a6a48);
    solid.add(u.box, local(f, (out * len) / 2 + out * 0.1, 0.8, 0, len * 1.02, 0.09, 0.05).multiply(new T.Matrix4().makeRotationZ(out * 0.2)), 0x8a6a48);
    stats.tranqueras++;
  }

  // --------------------------------------------------------------------- "Fin de pavimento"
  const ends = new Map();
  for (const r of roads)
    for (const [x, z] of [
      [r[0], r[1]],
      [r[2], r[3]],
    ]) {
      const k = Math.round(x * 2) + "," + Math.round(z * 2);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(r);
    }
  const PAVED_OK = new Set(["trunk", "primary", "secondary", "tertiary", "minor"]);
  for (const list of ends.values()) {
    const paved = list.filter((r) => !r.dirt && PAVED_OK.has(r[5]) && !r.ramp),
      dirt = list.filter((r) => r.dirt && r[5] !== "track");
    if (paved.length !== 1 || !dirt.length) continue;
    const r = paved[0];
    // Que el de tierra siga derecho.
    const node = list === undefined ? null : sharedEnd(r, dirt[0]);
    if (!node) continue;
    const [nx, nz] = node;
    const far = Math.hypot(r[0] - nx, r[1] - nz) < 0.6 ? [r[2], r[3]] : [r[0], r[1]];
    const L = Math.hypot(nx - far[0], nz - far[1]);
    if (L < 30) continue;
    const dx = (nx - far[0]) / L,
      dz = (nz - far[1]) / L;
    const d2 = sharedEnd(dirt[0], r);
    const other = Math.hypot(dirt[0][0] - d2[0], dirt[0][1] - d2[1]) < 0.6 ? [dirt[0][2], dirt[0][3]] : [dirt[0][0], dirt[0][1]];
    const L2 = Math.hypot(other[0] - nx, other[1] - nz) || 1;
    if (((other[0] - nx) * dx + (other[1] - nz) * dz) / L2 < 0.8) continue;
    const back = Math.min(40, L - 5);
    const off = r[4] / 2 + 1.8;
    const x = nx - dx * back - off * dz,
      z = nz - dz * back + off * dx;
    if (!inside(x, z) || onRoad(x, z, 0.6)) continue;
    const p = { x, z, fx: dx, fz: dz };
    if (!free(p, 20)) continue;
    const f = frame(x, ground(x, z), z, dx, dz);
    pole(...xzOf(local(f, 0, 0, -0.06)), 2.2);
    solid.add(u.box, local(f, 0, 1.4, -0.03, 1.22, 0.62, 0.03), BACK);
    fixed.add(u.plane, local(f, 0, 1.41, 0.002, 1.2, 0.6, 1), 0xffffff, m.unpaved);
    take(p);
    stats.carteles++;
  }
  function sharedEnd(a, b) {
    for (const [x, z] of [
      [a[0], a[1]],
      [a[2], a[3]],
    ])
      if (Math.hypot(x - b[0], z - b[1]) < 0.6 || Math.hypot(x - b[2], z - b[3]) < 0.6) return [x, z];
    return null;
  }

  // --------------------------------------------------------------------- peajes
  const tollsDone = [];
  for (const t of data?.tolls || []) {
    if (!inside(t.x, t.z) || tollsDone.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < 80)) continue;
    // La ruta más grande a menos de 40 m.
    let best = null,
      bd = 40;
    for (let a = Math.floor((t.x - 40) / 32); a <= Math.floor((t.x + 40) / 32); a++)
      for (let b = Math.floor((t.z - 40) / 32); b <= Math.floor((t.z + 40) / 32); b++)
        for (const r of segments.get(a + "," + b) || []) {
          if (!RUTAS.has(r[5]) && !r.ramp) continue;
          const q = closest(t.x, t.z, r);
          if (q.d < bd) [bd, best] = [q.d, { r, q }];
        }
    if (!best) continue;
    tollsDone.push(t);
    tollPlaza(t, best.r, best.q);
  }
  function tollPlaza(t, r, q) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    const dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L;
    // Las calzadas que cruza la línea perpendicular por el peaje (las dos manos de una autopista).
    const nx = -dz,
      nz = dx;
    const cuts = [];
    for (let s = -45; s <= 45; s += 0.5) {
      const x = q.x + nx * s,
        z = q.z + nz * s;
      const hit = overlaps(x, z, 0);
      if (hit && (RUTAS.has(hit[5]) || hit.ramp) && Math.abs(((hit[2] - hit[0]) * dx + (hit[3] - hit[1]) * dz) / Math.hypot(hit[2] - hit[0], hit[3] - hit[1])) > 0.85) {
        const last = cuts.at(-1);
        if (last && last.r === hit && s - last.b <= 0.6) last.b = s;
        else cuts.push({ r: hit, a: s, b: s });
      }
    }
    if (!cuts.length) return;
    // Las cabinas, el techo y la playa los arma peaje.js: acá sólo los avisos.
    // Avisos antes de llegar en cada mano: "PEAJE 1000 m", "PEAJE 500 m" y velocidad 40.
    for (const cut of cuts) {
      const c = routes.find((ch) => ch.segs.includes(cut.r));
      if (!c) continue;
      const along = locate(c, q.x, q.z).along;
      for (const dir of ways(c)) {
        const s0 = D(c, dir, along);
        for (const [back, label] of [
          [1000, "1000 m"],
          [500, "500 m"],
        ]) {
          const p = spot(c, dir, s0 - back, 3);
          if (!free(p, 30)) continue;
          const rect = text(220, 96, (g, W, H) => {
            g.fillStyle = COLORS.blue;
            g.fillRect(0, 0, W, H);
            g.strokeStyle = COLORS.white;
            g.lineWidth = 3;
            g.strokeRect(4, 4, W - 8, H - 8);
            g.fillStyle = COLORS.white;
            g.textAlign = "center";
            g.textBaseline = "middle";
            fit(g, "PEAJE", W - 20, 40);
            g.fillText("PEAJE", W / 2, H * 0.34);
            fit(g, label, W - 20, 30);
            g.fillText(label, W / 2, H * 0.74);
          });
          if (rect) sign(take(p), 2.2, 0.96, 2.0, rect);
        }
        const p = spot(c, dir, s0 - 250, 2.5);
        if (free(p, 20)) speedSign(take(p), 40);
      }
    }
    stats.peajes++;
  }

  // --------------------------------------------------------------------- comercios y controles
  for (const sh of data?.shops || []) {
    if (!inside(sh.x, sh.z)) continue;
    // Pegado a una ruta (menos de 70 m) o no va: en el pueblo ya están los locales de barrio.js.
    let best = null,
      bd = 70;
    for (let a = Math.floor((sh.x - 70) / 32); a <= Math.floor((sh.x + 70) / 32); a++)
      for (let b = Math.floor((sh.z - 70) / 32); b <= Math.floor((sh.z + 70) / 32); b++)
        for (const r of segments.get(a + "," + b) || []) {
          if (!RUTAS.has(r[5])) continue;
          const q = closest(sh.x, sh.z, r);
          if (q.d < bd) [bd, best] = [q.d, { r, q }];
        }
    if (!best || homes(sh.x, sh.z) > 40) continue;
    const { r, q } = best;
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    let dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L;
    // Lado del comercio (o > 0 derecha): el cartel mira a quien viene por esa mano.
    const side = Math.sign(-(sh.x - q.x) * dz + (sh.z - q.z) * dx) || 1;
    if (side < 0) [dx, dz] = [-dx, -dz];
    const off = r[4] / 2 + (sh.kind === 4 ? 3 : 6);
    const x = q.x - off * dz,
      z = q.z + off * dx;
    if (onRoad(x, z, 0.8) || built(x, z, 1) || stationNear(x, z, 3)) continue;
    const p = { x, z, fx: dx, fz: dz };
    if (!free(p, 20)) continue;
    take(p);
    stats.comercios++;
    if (sh.kind === 4) control(p, r);
    else shopSign(p, sh);
  }
  function shopSign(p, sh) {
    const titles = { 1: "GOMERÍA", 2: "CORRALÓN", 3: "PARADOR", 5: "TALLER" };
    const title = titles[sh.kind] || "";
    let name = (sh.name || "").trim();
    if (name.toUpperCase() === title || name.toLowerCase().startsWith(title.toLowerCase())) name = name.slice(title.length).trim();
    const hand = sh.kind === 1 || sh.kind === 5;
    const rect = text(256, 96, (g, W, H) => {
      g.fillStyle = hand ? "#f2efe6" : "#f1c21b";
      g.fillRect(0, 0, W, H);
      g.fillStyle = sh.kind === 1 ? "#c3241c" : "#1d1d1d";
      g.textAlign = "center";
      g.textBaseline = "middle";
      fit(g, title, W - 16, name ? 40 : 56);
      g.fillText(title, W / 2, name ? H * 0.36 : H / 2);
      if (name) {
        fit(g, name.toUpperCase(), W - 16, 26, "bold");
        g.fillText(name.toUpperCase(), W / 2, H * 0.76);
      }
    });
    if (rect) sign(p, 2.4, 0.9, 1.6, rect);
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    if (sh.kind === 1) {
      // Cubierta pintada colgando de un poste y una pila de cubiertas.
      const tf = local(f, 2.2, 0, 0.6);
      solid.add(u.cyl, local(tf, 0, -0.2, 0, 0.06, 2.4, 0.06), QUEBRACHO);
      solid.add(u.tyre, local(tf, 0, 1.45, 0.1, 1.2, 1.2, 1.2).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)), 0x222222);
      for (let k = 0; k < 6; k++) solid.add(u.tyre, local(f, -2.2 + (k % 2) * 0.1, k * 0.2, 1.2, 1, 1, 1), 0x1e1e1e);
    } else if (sh.kind === 2) {
      // Montañas de arena y piedra y un pallet de ladrillos.
      solid.add(u.cone, local(f, -3.5, -0.1, 4, 2.2, 1.6, 2.2), 0xc9ad7a);
      solid.add(u.cone, local(f, 1.5, -0.1, 5, 1.8, 1.3, 1.8), 0x8f8a83);
      solid.add(u.box, local(f, 4, 0, 3, 1.2, 0.9, 1.0), 0xa84f32);
    }
  }
  function control(p, r) {
    const f = frame(p.x, ground(p.x, p.z), p.z, p.fx, p.fz);
    // Casilla blanca con una franja azul y techo.
    solid.add(u.box, local(f, 2.0, -0.1, 3, 2.6, 2.7, 2.2), 0xeeeeea);
    solid.add(u.box, local(f, 2.0, 1.3, 3, 2.62, 0.35, 2.22), 0x1c4f9c);
    solid.add(u.box, local(f, 2.0, 2.6, 3, 3.0, 0.15, 2.6), 0x5d6266);
    solid.add(u.box, local(f, 0.69, 0.9, 3, 0.04, 0.8, 1.2), 0x4f6d80);
    const a = xzOf(local(f, 2, 0, 1.9)),
      b = xzOf(local(f, 2, 0, 4.1));
    solidCap(a[0], a[1], b[0], b[1], 1.3);
    // Cartel "CONTROL POLICIAL" 150 m antes no: acá mismo, y conos sobre la banquina.
    const sp = { x: p.x, z: p.z, fx: p.fx, fz: p.fz };
    const e = local(f, -0.5, 0, -8);
    sign({ ...sp, x: e.elements[12], z: e.elements[14] }, 1.3, 0.65, 1.3, m.police, { tex: fixed });
    for (let k = 0; k < 7; k++) {
      const [x, z] = xzOf(local(f, -2.4, 0, -k * 4));
      if (onRoad(x, z, 0)) continue;
      cones.push(new T.Matrix4().makeScale(0.17, 0.7, 0.17).setPosition(x, ground(x, z), z));
      solidCap(x, z, x, z, 0.17);
    }
    void r;
    stats.controles++;
  }

  // --------------------------------------------------------------------- cementerios
  for (const ring of data?.cemeteries || []) {
    let A = 0,
      mx = 0,
      mz = 0;
    for (let k = 0; k < ring.length; k++) {
      const [x0, z0] = ring[k],
        [x1, z1] = ring[(k + 1) % ring.length];
      A += x0 * z1 - x1 * z0;
      mx += x0;
      mz += z0;
    }
    mx /= ring.length;
    mz /= ring.length;
    if (!inside(mx, mz) || Math.abs(A / 2) < 600) continue;
    // Puerta: en el lado más cerca de una calle.
    let gate = -1,
      gd = Infinity;
    for (let k = 0; k + 1 < ring.length; k++) {
      const [x0, z0] = ring[k],
        [x1, z1] = ring[k + 1];
      const r = overlaps((x0 + x1) / 2, (z0 + z1) / 2, 30);
      const d = r ? closest((x0 + x1) / 2, (z0 + z1) / 2, r).d : Infinity;
      if (d < gd && Math.hypot(x1 - x0, z1 - z0) > 8) [gd, gate] = [d, k];
    }
    for (let k = 0; k + 1 < ring.length; k++) {
      const a = ring[k],
        b = ring[k + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.5) continue;
      const dx = (b[0] - a[0]) / L,
        dz = (b[1] - a[1]) / L;
      // De a pedazos de 6 m, sin los que pisan una calle.
      const n = Math.ceil(L / 6);
      for (let s = 0; s < n; s++) {
        const t0 = (s * L) / n,
          t1 = ((s + 1) * L) / n;
        if (k === gate && Math.abs((t0 + t1) / 2 - L / 2) < 3.2) continue;
        const x = a[0] + dx * (t0 + t1) / 2,
          z = a[1] + dz * (t0 + t1) / 2;
        if (onRoad(x, z, 0.5) || stationNear(x, z, 1)) continue;
        const f = frame(x, ground(x, z) - 0.2, z, dx, dz);
        solid.add(u.box, local(f, 0, 0, 0, 0.3, 2.5, t1 - t0 + 0.02), 0xe7e3d8);
        const pa = [a[0] + dx * t0, a[1] + dz * t0],
          pb = [a[0] + dx * t1, a[1] + dz * t1];
        solidCap(pa[0], pa[1], pb[0], pb[1], 0.2);
      }
      if (k === gate) {
        // Portón con dos pilares y el nombre arriba.
        const x = a[0] + (dx * L) / 2,
          z = a[1] + (dz * L) / 2;
        const f = frame(x, ground(x, z) - 0.2, z, dx, dz);
        for (const t of [-3.3, 3.3]) solid.add(u.box, local(f, 0, 0, t, 0.7, 3.4, 0.7), 0xd8d2c2);
        solid.add(u.box, local(f, 0, 3.1, 0, 0.6, 0.7, 7.3), 0xd8d2c2);
        const rect = text(256, 40, (g, W, H) => {
          g.fillStyle = "#d8d2c2";
          g.fillRect(0, 0, W, H);
          g.fillStyle = "#2c2c2c";
          g.textAlign = "center";
          g.textBaseline = "middle";
          fit(g, "CEMENTERIO", W - 10, 30);
          g.fillText("CEMENTERIO", W / 2, H / 2 + 1);
        });
        // Mirando hacia afuera (la calle): la normal de la pared que da al lado contrario del centro.
        const out = Math.sign(-(mx - x) * dz + (mz - z) * dx) || 1;
        if (rect) printed.add(u.plane, local(f, -out * 0.31, 3.15, 0, 6, 0.6, 1, (-out * Math.PI) / 2), 0xffffff, rect);
      }
    }
    // Cipreses por dentro del muro, cada 9 m.
    for (let k = 0; k + 1 < ring.length; k++) {
      const a = ring[k],
        b = ring[k + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 4; t < L - 2; t += 9) {
        const x = a[0] + ((b[0] - a[0]) * t) / L,
          z = a[1] + ((b[1] - a[1]) * t) / L;
        // 2,5 m hacia el centro.
        const vx = mx - x,
          vz = mz - z,
          V = Math.hypot(vx, vz) || 1;
        const px = x + (vx / V) * 2.5,
          pz = z + (vz / V) * 2.5;
        if (onRoad(px, pz, 1) || built(px, pz, 0.5)) continue;
        const h = 7 + rand() * 4;
        cypresses.push(new T.Matrix4().makeScale(1.1, h, 1.1).setPosition(px, ground(px, pz) - 0.1, pz));
        solidCap(px, pz, px, pz, 0.4);
      }
    }
    stats.cementerios++;
  }

  // --------------------------------------------------------------------- silos
  for (const si of data?.silos || []) {
    if (!inside(si.x, si.z) || onRoad(si.x, si.z, si.r + 0.5)) continue;
    const r = Math.min(14, Math.max(2.5, si.r));
    const h = Math.min(32, Math.max(8, r * 2.6 + 5));
    const y = ground(si.x, si.z) - 0.1;
    silos.push([si.x, y, si.z, r, h]);
    solidCap(si.x, si.z, si.x, si.z, r);
  }
  stats.silos = silos.length;

  // --------------------------------------------------------------------- rotondas: mástil
  const izadas = [];
  for (const g of o.roundabouts || []) {
    if (!inside(g.x, g.z) || g.R < 9) continue;
    const mapped = (data?.monuments || []).some((q) => Math.hypot(q.x - g.x, q.z - g.z) < g.R);
    // Una rotonda con monumento mapeado ya tiene lo suyo (mástil sólo si el monumento es un mástil).
    if (mapped && !(data.monuments || []).some((q) => q.kind === 2 && Math.hypot(q.x - g.x, q.z - g.z) < g.R)) continue;
    if (onRoad(g.x, g.z, 1)) continue;
    const y = ground(g.x, g.z);
    const f = frame(g.x, y, g.z, 1, 0);
    solid.add(u.cyl, local(f, 0, -0.2, 0, 0.09, 12.4, 0.09), 0xeeeeee);
    solid.add(u.box, local(f, 0, -0.1, 0, 1.6, 0.5, 1.6), 0xd8d3c4);
    // Bandera de 2,2 × 1,4 m, con el viento (panos.js).
    izadas.push({ p: [g.x, y + 12.05, g.z], w: 2.2, h: 1.4 });
    solidCap(g.x, g.z, g.x, g.z, 0.8);
    stats.mastiles++;
  }

  // --------------------------------------------------------------------- mallas
  const out = new T.Group();
  out.name = "roadside";
  if (izadas.length) out.add(panos(izadas, { far: 700 }));
  let tris = 0;
  yield;
  tris += solid.mesh(out, m.solid);
  yield;
  if (lamps.length) tris += sodio.mesh(out, lampGlass(), { shadow: false }) + led.mesh(out, lampGlassLed(), { shadow: false });
  tris += fixed.mesh(out, m.signs, { far: 900 });
  if (atlas.used) tris += printed.mesh(out, atlas.material(), { far: 900 });
  tris += wires.mesh(out, m.wire, { shadow: false, far: 350 });
  // Con el material de la calzada (world.js, roadMat) toma la textura de tierra y de pasto según el color.
  tris += verge.mesh(out, o.vergeMat ?? m.verge, { shadow: false, orden: o.vergeOrden });
  yield;
  const post = units().box;
  zonedInstances(out, post, m.post, fencePosts, { shadow: false, far: 700, cell: 1024, min: 400 });
  zonedInstances(out, u.cone, m.cone, cones, { shadow: true, far: 400 });
  zonedInstances(out, u.cone, m.cypress, cypresses, { shadow: true, far: 2000 });
  if (silos.length) {
    zonedInstances(
      out,
      u.silo,
      m.silo,
      silos.map(([x, y, z, r, h]) => new T.Matrix4().makeScale(r, h, r).setPosition(x, y, z)),
      { shadow: true },
    );
    zonedInstances(
      out,
      u.siloTop,
      m.siloTop,
      silos.map(([x, y, z, r, h]) => new T.Matrix4().makeScale(r * 1.02, r * 0.55, r * 1.02).setPosition(x, y + h, z)),
      { shadow: true },
    );
  }
  group.add(out);
  stats.triangulos = Math.round(tris + fencePosts.length * 12 + cypresses.length * 24 + silos.length * 84);
  // Para las pruebas de navegador (survey/rutas.mjs) y la consola.
  const all = (globalThis.__roadside ||= { teselas: 0 });
  all.teselas++;
  for (const [k, v] of Object.entries(stats)) all[k] = (all[k] || 0) + v;

  return {
    stats,
    lamps,
    obstacles(x, z, R, list) {
      const seen = new Set();
      for (let a = Math.floor((x - R) / 16); a <= Math.floor((x + R) / 16); a++)
        for (let b = Math.floor((z - R) / 16); b <= Math.floor((z + R) / 16); b++)
          for (const c of caps.get(a + "," + b) || []) {
            if (seen.has(c)) continue;
            seen.add(c);
            if (x < Math.min(c[0], c[2]) - R - c[4] || x > Math.max(c[0], c[2]) + R + c[4] || z < Math.min(c[1], c[3]) - R - c[4] || z > Math.max(c[1], c[3]) + R + c[4]) continue;
            list.push(c);
          }
    },
    hit(x, z) {
      for (const c of caps.get(Math.floor(x / 16) + "," + Math.floor(z / 16)) || []) if (closest(x, z, c).d < c[4] + 0.3) return true;
      return false;
    },
  };
}

// Punto dentro de un anillo [[x, z]].
function inRing(ring, x, z) {
  let inside = false;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const [xa, za] = ring[a],
      [xb, zb] = ring[b];
    if (za > z !== zb > z && x < ((xb - xa) * (z - za)) / (zb - za) + xa) inside = !inside;
  }
  return inside;
}
// Punto dentro de un contorno o a menos de `pad` de él.
function nearRing(v, x, z, pad) {
  if (inRing(v, x, z)) return true;
  for (let k = 0; k < v.length; k++) {
    const a = v[k],
      b = v[(k + 1) % v.length];
    if (closest(x, z, [a[0], a[1], b[0], b[1]]).d < pad) return true;
  }
  return false;
}
