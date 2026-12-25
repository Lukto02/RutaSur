// El campo según el bioma (biomes.js) y la cobertura real (WorldCover, cobertura.js): árboles del
// monte, arbustos, matas, rocas, cardones y palmeras; en la pampa molinos con tanque australiano,
// rodeos y rollos. Lo sembrado (lotes, viñedos, frutales, yerbales, silobolsas) es de rural.js, que llama a `campo`. Se arma cuando llega la cobertura de la tesela (`campo(tile, o)` desde World.load).
//
// Dónde va cada cosa lo dice la cobertura (píxeles de ~4,7 m, se recorren de a 2: ~9,4 m); qué va, el
// bioma. Todo es determinista por tesela (mismo azar en cada carga) y va en instancias partidas por
// zonas de 512 m (`zoned`, como zonedInstances de instancing.js pero con color por instancia), con `far` para
// que lo chico no se dibuje de lejos.
import * as T from "three";
import { conCine } from "../graficos/cine.js";
import { conViento } from "../cielo/viento.js";
import { matasCine } from "../graficos/cine-arboles.js"; // Ultra
import { tonosDe, yuyal } from "../vegetacion/yuyal.js";
import { enFlor, manchon } from "../vegetacion/flores.js";
import { floresDibujo } from "../vegetacion/flores-dibujo.js";
import { TACUARA, chachi, tacuara } from "../vegetacion/tacuara.js";
import { mesDelJuego } from "./cultivos.js";
import { FENCE } from "../rutas/roadside-plan.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { measuredTrees, plantParts, litFromAbove } from "../vegetacion/foliage.js";
import { zonedInstances } from "../graficos/instancing.js";
import { piezas } from "./piezas.js";
import { HOJA } from "../vegetacion/especies.js";
import { ARBOL, ARBUSTO, PASTO, CULTIVO, CONSTRUIDO, DESNUDO, HUMEDAL, wcClass, pick, hash, gridAngle, rasterRings, roadsideFirst, limpiarRuta } from "../vegetacion/biomes.js";

// Topes por tesela (README, "Rendimiento": la tesela rural casi no tiene casas, pero el monte
// cerrado de Misiones o del Chaco son 50.000 píxeles de árboles).
const MAX_TREES = 9000,
  MAX_SHRUBS = 14000,
  MAX_TUFTS = 22000,
  MAX_PLANT = 6000,
  MAX_ROCKS = 6000,
  MAX_FLORES = 9000;
const MAIN_ROADS = new Set(["motorway", "trunk", "primary", "secondary"]);

const _o = new T.Object3D(),
  _c = new T.Color();
export function zoned(group, geometry, material, items, { shadow = false, cell = 512, far } = {}) {
  if (!items.length) return 0;
  const zones = new Map();
  for (const it of items) {
    const key = Math.floor(it.x / cell) + "," + Math.floor(it.z / cell);
    if (!zones.has(key)) zones.set(key, []);
    zones.get(key).push(it);
  }
  for (const part of zones.values()) {
    const mesh = new T.InstancedMesh(geometry, material, part.length);
    part.forEach((it, k) => {
      _o.position.set(it.x, it.y, it.z);
      _o.rotation.set(it.tilt || 0, it.yaw || 0, it.roll || 0);
      _o.scale.set(it.sx, it.sy, it.sz ?? it.sx);
      _o.updateMatrix();
      if (it.marca) _o.matrix.elements[11] = it.marca; // la clase de hoja (foliage.js)
      mesh.setMatrixAt(k, _o.matrix);
      if (it.color != null) mesh.setColorAt(k, _c.set(it.color).multiplyScalar(it.k || 1));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.userData.cull = true;
    if (far) mesh.userData.far = far;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    group.add(mesh);
  }
  return items.length;
}

// ------------------------------------------------------------------ geometrías y materiales
let parts = null;
function tuftTexture(plumes = false) {
  const S = 128,
    ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = ctx.canvas.height = S;
  // Fondo del mismo gris casi transparente: el lienzo guarda el color premultiplicado y el fondo negro
  // transparente oscurecía los bordes y, en los mipmaps, llenaba la mata de negro (los "cuencos").
  ctx.fillStyle = "rgba(190,190,180,0.02)";
  ctx.fillRect(0, 0, S, S);
  let s = 7;
  const r = () => (s = (1664525 * s + 1013904223) >>> 0) / 4294967296;
  // Hojas finas que salen de la base y se abren: coirón, paja, pasto, junco (el color lo pone la
  // instancia; acá gris claro con la punta más clara, como la paja seca).
  // Fuente (tanda 16): las hojas del medio paradas y las de afuera, más cortas y volcadas hasta tocar casi el piso, con la
  // base tupida. Con todas saliendo parejas de un punto la mata era una copa de lados rectos, no un pajonal.
  // De atrás para adelante: primero las volcadas, abajo oscuras (la sombra de adentro), y encima las paradas.
  const n = plumes ? 260 : 300;
  for (let k = 0; k < n; k++) {
    const t = 1 - k / n,
      side = r() < 0.5 ? -1 : 1,
      out = side * t ** 0.8 * (0.75 + 0.25 * r()),
      h = S * (plumes ? 0.55 : 0.92) * (0.35 + 0.65 * r()) * (1 - 0.62 * Math.abs(out)),
      x0 = S / 2 + out * S * 0.2 + (r() - 0.5) * 10,
      x1 = S / 2 + out * S * 0.47,
      light = 52 + 16 * (1 - t) + r() * 22;
    const g = ctx.createLinearGradient(0, S, 0, S - h);
    g.addColorStop(0, `hsl(66, 8%, ${light * 0.8}%)`);
    g.addColorStop(1, `hsl(56, ${4 + r() * 8}%, ${light}%)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1 + r() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, S);
    // La punta de las volcadas cae: el control queda más arriba que el final.
    ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.45, S - h * (1.05 + 0.25 * Math.abs(out)), x1, S - h * (1 - 0.35 * Math.abs(out)));
    ctx.stroke();
  }
  // Cortadera: varas con el penacho claro por encima de las hojas (foto c1 de las Altas Cumbres).
  if (plumes)
    for (let k = 0; k < 5; k++) {
      const x = S / 2 + (k - 2) * 15 + (r() - 0.5) * 8,
        lean = (k - 2) * 3.2,
        top = S * (0.04 + 0.16 * r()),
        long = S * (0.2 + 0.08 * r());
      ctx.strokeStyle = "hsl(50,14%,55%)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(S / 2 + (k - 2) * 5, S * 0.7);
      ctx.lineTo(x + lean, top + long);
      ctx.stroke();
      for (let q = 0; q < 110; q++) {
        const v = r(),
          w = 7.5 * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.95)) + 1;
        ctx.strokeStyle = `hsl(38, ${8 + r() * 8}%, ${84 + r() * 14}%)`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        const px = x + lean * (1.6 - v * 0.6),
          py = top + v * long;
        ctx.moveTo(px, py + 6);
        ctx.lineTo(px + (r() - 0.5) * 2 * w, py);
        ctx.stroke();
      }
    }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  return tex;
}
// Pasto alto de banquina (yuyal.js): una franja tupida, no una mata que se abre. Con el dibujo del coirón eran plumeros sueltos sobre el
// césped. Casi gris y pareja abajo, así toma el color del suelo donde se clava; arriba, puntas desparejas y algunas espigas.
function pastoTexture() {
  const W = 512, H = 128, ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = W;
  ctx.canvas.height = H;
  ctx.fillStyle = "rgba(170,172,140,0.02)";
  ctx.fillRect(0, 0, W, H);
  let s = 91;
  const r = () => (s = (1664525 * s + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 900; k++) {
    const t = k / 900, x = W * (0.02 + 0.96 * r()), u = x / W,
      // Baja hacia las puntas de la franja, y con ondas para que la silueta no sea un cerco.
      env = Math.min(1, 5 * Math.min(u, 1 - u)) ** 0.7 * (0.62 + 0.22 * Math.sin(u * 17 + 1) + 0.16 * Math.sin(u * 41)),
      h = H * Math.max(0.12, env * (0.45 + 0.55 * r()) * (1.05 - 0.35 * t)), lean = (r() - 0.5) * 26, l = 46 + 14 * t + 18 * r();
    const g = ctx.createLinearGradient(0, H, 0, H - h);
    g.addColorStop(0, `hsl(66, 9%, ${l * 0.86}%)`);
    g.addColorStop(1, `hsl(58, 9%, ${l + 6}%)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.1 + r() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + lean * 0.25, H - h * 0.65, x + lean, H - h);
    ctx.stroke();
    if (k % 19 === 0 && env > 0.6) {
      ctx.strokeStyle = `hsl(44, 18%, ${62 + r() * 12}%)`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + lean, H - h);
      ctx.lineTo(x + lean * 1.2, Math.max(2, H - h - 13));
      ctx.stroke();
    }
  }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false; // como en las matas
  tex.minFilter = T.LinearFilter;
  return tex;
}
// Espaldera (vid): hojas chicas de cinco lóbulos sueltas sobre un lienzo de 6 m de hilera, con huecos, y racimos
// abajo (uva negra o blanca, a la altura del alambre de fruta). El color va en la textura; la instancia la aclara
// o la amarillea un poco (cepas distintas, el otoño que empieza en algunas).
function vineTexture() {
  const W = 512,
    H = 128,
    ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = W;
  ctx.canvas.height = H;
  ctx.fillStyle = "rgba(80,100,50,0.02)"; // mismo motivo que en las matas: el fondo premultiplicado
  ctx.fillRect(0, 0, W, H);
  let s = 11;
  const r = () => (s = (1664525 * s + 1013904223) >>> 0) / 4294967296;
  // Sarmientos: unas varas finas que suben desde el cordón.
  ctx.strokeStyle = "hsl(30,30%,32%)";
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 40; k++) {
    const x = r() * W;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.82);
    ctx.lineTo(x + (r() - 0.5) * 20, H * (0.05 + 0.2 * r()));
    ctx.stroke();
  }
  // Hojas: de 7 a 13 px (unos 10 a 15 cm), en verdes distintos; más tupidas arriba.
  for (let k = 0; k < 900; k++) {
    const x = r() * W,
      y = H * (0.05 + 0.8 * r() ** 1.3),
      R = 3.5 + 3 * r();
    ctx.fillStyle = `hsl(${82 + 20 * r()},${30 + 16 * r()}%,${19 + 14 * r()}%)`;
    ctx.beginPath();
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2 + r() * 0.3;
      ctx.moveTo(x, y);
      ctx.arc(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5, R * 0.55, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  // Racimos: de a uno cada ~40 px, colgando abajo del follaje.
  for (let x = 10; x < W; x += 28 + 30 * r()) {
    const black = r() < 0.75,
      y0 = H * (0.7 + 0.08 * r());
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      ctx.fillStyle = black ? `hsl(${285 + 15 * r()},35%,${16 + 10 * r()}%)` : `hsl(70,45%,${48 + 10 * r()}%)`;
      ctx.beginPath();
      ctx.arc(x + (r() - 0.5) * 7 * (1 - t), y0 + t * 13, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.generateMipmaps = false; // con mipmaps los huecos se llenan del fondo (las "copas" de las matas)
  tex.minFilter = T.LinearFilter;
  return tex;
}
function frondTexture() {
  const W = 64,
    H = 256,
    ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = W;
  ctx.canvas.height = H;
  ctx.strokeStyle = "hsl(80,25%,62%)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.lineTo(W / 2, 0);
  ctx.stroke();
  // Folíolos de la palmera (pindó, yatay, caranday): finos, hacia afuera y abajo.
  ctx.lineWidth = 2;
  for (let y = 8; y < H; y += 5) {
    const L = (W / 2 - 2) * Math.sin((Math.PI * y) / H) ** 0.6;
    for (const s of [-1, 1]) {
      ctx.strokeStyle = `hsl(${80 + (y % 7)},${22 + (y % 5)}%,${50 + (y % 9)}%)`;
      ctx.beginPath();
      ctx.moveTo(W / 2, y);
      ctx.lineTo(W / 2 + s * L, y + 10);
      ctx.stroke();
    }
  }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
/** La piel del cardón: costillas verticales con su surco en sombra y, en el lomo, manojos de espinas claras. Se multiplica por el color. */
function costillas() {
  const W = 256,
    H = 256,
    g = document.createElement("canvas").getContext("2d");
  let s = 11;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.canvas.width = W;
  g.canvas.height = H;
  for (let x = 0; x < W; x++) {
    const v = 62 + 38 * Math.abs(Math.sin((Math.PI * x * 20) / W)) ** 0.7;
    g.fillStyle = `hsl(60,6%,${v * 0.8}%)`;
    g.fillRect(x, 0, 1, H);
  }
  g.lineWidth = 0.8;
  for (let c = 0; c < 20; c++)
    for (let y = r() * 4; y < H; y += 5 + r() * 2)
      for (let k = 0; k < 6; k++) {
        const x = ((c + 0.5) * W) / 20, a = r() * Math.PI * 2;
        g.strokeStyle = `hsla(48,30%,${78 + 20 * r()}%,.7)`;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 3.5);
        g.stroke();
      }
  const tex = new T.CanvasTexture(g.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}
/** Agujas y ramitas caídas: tupido al medio y suelto hacia el borde. Era un cuadrado marrón liso por casillero, como una chapa en el piso. */
export function dibujaPinocha(g, S) {
  let s = 5;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = "rgba(150,135,118,0.02)";
  g.fillRect(0, 0, S, S);
  for (let k = 0; k < 15000; k++) {
    // El borde entra y sale, y cada vez hay menos: la tierra y el pasto asoman entre las agujas.
    const a = r() * Math.PI * 2, orilla = 0.36 + 0.06 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 7) + 0.025 * Math.sin(a * 13 + 2), d = orilla * Math.sqrt(r()) * (r() < 0.22 ? 1.22 : 1);
    const x = (0.5 + Math.cos(a) * d) * S, y = (0.5 + Math.sin(a) * d) * S, b = r() * Math.PI, L = 6 + 9 * r();
    g.strokeStyle = `hsl(${26 + 14 * r()},${7 + 13 * r()}%,${38 + 46 * r() ** 1.4}%)`;
    g.lineWidth = r() < 0.03 ? 3.2 : 1.4;
    g.beginPath();
    g.moveTo(x - (Math.cos(b) * L) / 2, y - (Math.sin(b) * L) / 2);
    g.lineTo(x + (Math.cos(b) * L) / 2, y + (Math.sin(b) * L) / 2);
    g.stroke();
  }
}
function pinochaTexture() {
  const g = document.createElement("canvas").getContext("2d");
  g.canvas.width = g.canvas.height = 512;
  dibujaPinocha(g, 512);
  const tex = new T.CanvasTexture(g.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8; // se mira casi de canto: sin esto las agujas se borronean
  return tex;
}
function lambert(o) {
  const m = new T.MeshLambertMaterial(o);
  m.userData.local = false; // compartido entre teselas: destroy() no lo libera
  return m;
}
const flatNormalsUp = (g) => {
  // Normales hacia arriba: las matas y las hojas se iluminan como un techo de pasto, sin la cara de
  // atrás negra (como las copas de foliage.js).
  const n = g.attributes.normal;
  for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);
  return g;
};
export function build() {
  if (parts) return parts;
  // Mata: tres planos cruzados de 1 × 1 con la base en y = 0.
  const tuft = mergeGeometries(
    [0, 1, 2].map((k) => new T.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((k * Math.PI) / 3)),
  );
  flatNormalsUp(tuft);
  // litFromAbove (gráficos): sin él la cara de atrás de cada plano salía negra.
  const tuftMat = conCine(conViento(litFromAbove(lambert({ map: tuftTexture(), alphaTest: 0.45, side: T.DoubleSide })), "mata"), matasCine, "matas");
  // Dos franjas que se cruzan en X abierta, y otra corrida: de cualquier lado se ve tupido.
  const pasto = flatNormalsUp(mergeGeometries([[0.3, 0, 0.12], [-0.35, 0.05, -0.1], [1.35, 0, 0]].map(([a, x, z]) => new T.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a).translate(x, 0, z))));
  const pastoMat = conViento(litFromAbove(lambert({ map: pastoTexture(), alphaTest: 0.42, side: T.DoubleSide })), "mata");
  const plumeMat = conViento(litFromAbove(lambert({ map: tuftTexture(true), alphaTest: 0.45, side: T.DoubleSide })), "mata");
  // Cardón (Echinopsis atacamensis): columna acostillada que se afina en una punta redonda; los brazos salen de
  // abajo, pegados al tronco, y llegan a la mitad; la mayoría no tiene ninguno (fotos de Commons) (tanda 16: antes, dos brazos
  // cortos en L, un saguaro de dibujito). Unidad: 1 de alto, que la instancia estira a 2,5-6,5 m; en x, ~1,5.
  const rib = (r, x, z, y0, y1) => {
    const g = new T.CylinderGeometry(r, r, 1, 16, 4, true),
      p = g.attributes.position,
      c = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const v = [0, 0.5, 0.86, 0.96, 1][Math.round((p.getY(k) + 0.5) * 4)], // las filas, donde se redondea la punta
        a = Math.atan2(p.getZ(k), p.getX(k)),
        out = Math.round((a / Math.PI) * 8) & 1, // costilla (con espinas claras) o surco
        m = (out ? 1.03 : 0.95) * (v > 0.85 ? Math.sqrt(Math.max(0, 1 - ((v - 0.85) / 0.15) ** 2)) * 0.98 + 0.02 : 0.9 + 0.1 * Math.sin(v * 3));
      p.setXYZ(k, p.getX(k) * m + x, y0 + v * (y1 - y0), p.getZ(k) * m + z);
      // Medido en la foto de Commons «Los Cardones National Park 08»: tapado de espinas, no es verde sino pajizo; el pie, leñoso y rojizo,
      // y la punta casi blanca de pelusa.
      const h = Math.min(1, (y0 + v * (y1 - y0)) * 1.25),
        pelo = Math.max(0, (v - 0.8) / 0.2) * 0.55;
      c.set([0, 1, 2].map((q) => { const u = [0.24, 0.155, 0.1][q] + ([0.36, 0.335, 0.19][q] - [0.24, 0.155, 0.1][q]) * h; return u + ([0.7, 0.66, 0.48][q] - u) * pelo; }), 3 * k);
    }
    g.computeVertexNormals();
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    return g.toNonIndexed();
  };
  const cardon = [
    [rib(0.17, 0, 0, 0, 1)],
    [rib(0.17, 0, 0, 0, 1), rib(0.14, 0.27, 0.05, 0.02, 0.55)],
    [rib(0.18, 0, 0, 0, 1), rib(0.13, 0.29, -0.08, 0.16, 0.52), rib(0.13, -0.3, 0.02, 0.13, 0.56), rib(0.12, 0.05, 0.3, 0.18, 0.47)],
  ].map((list) => mergeGeometries(list));
  // Las costillas (unas veinte, angostas) y las filas de espinas, dibujadas: con ocho hechas en la malla parecía un poste de madera.
  const cactus = lambert({ color: 0xffffff, vertexColors: true, map: costillas() });
  // De lejos: la columna de cinco lados y dos tramos (20 triángulos; con costillas, 128 a 512) y, en la segunda,
  // dos brazos. Va apenas adentro de la de cerca, así que donde están las dos no se ve. Una tesela de Purmamarca
  // tiene 3.800 cardones: eran 3,5 M de triángulos con las sombras.
  const fuste = (r, x, z, y0, y1) => {
    const g = new T.CylinderGeometry(r * 0.45, r * 0.88, y1 - y0, 5, 2, true).translate(x, (y0 + y1) / 2 - 0.01, z),
      n = g.attributes.position.count;
    for (let k = 0; k < n; k++) if (k >= 6 && k < 12) g.attributes.position.setX(k, x + (g.attributes.position.getX(k) - x) * 1.3), g.attributes.position.setZ(k, z + (g.attributes.position.getZ(k) - z) * 1.3);
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 3).map((_, k) => [0.34, 0.31, 0.18][k % 3]), 3));
    return g;
  };
  const cardonLejos = [[fuste(0.17, 0, 0, 0, 1)], [fuste(0.17, 0, 0, 0, 1), fuste(0.13, 0.28, 0, 0.1, 0.55), fuste(0.12, -0.28, 0.02, 0.13, 0.52)]].map((list) => mergeGeometries(list));
  // Palmera (pindó): tronco fino y un penacho de 16 hojas arqueadas de dos tramos. El segundo tramo arranca
  // donde termina el primero (antes quedaba corrido y las hojas se veían sueltas, flotando) y cae; la mitad
  // de las hojas sube más parada, para que el penacho quede lleno.
  const fronds = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + (k % 3) * 0.13,
      t1 = k % 2 ? 0.55 : 0.9, // inclinación desde la vertical: paradas salía una estrella de hojas sueltas
      t2 = t1 + 1.1,
      L1 = 1,
      L2 = 1.2;
    const g1 = new T.PlaneGeometry(0.6, L1).translate(0, L1 / 2, 0).rotateX(t1),
      g2 = new T.PlaneGeometry(0.55, L2).translate(0, L2 / 2, 0).rotateX(t2).translate(0, L1 * Math.cos(t1), L1 * Math.sin(t1));
    for (const g of [g1, g2]) fronds.push(g.translate(0, -0.15, 0).rotateY(a));
  }
  const crown = flatNormalsUp(mergeGeometries(fronds));
  const frondMat = litFromAbove(lambert({ map: frondTexture(), alphaTest: 0.4, side: T.DoubleSide }));
  const palmTrunk = new T.CylinderGeometry(0.16, 0.22, 1, 7, 1).translate(0, 0.5, 0);
  const trunkMat = lambert({ color: 0x7a6d5e });
  // Roca granítica de las sierras: bochas redondeadas medio enterradas.
  const rock = new T.IcosahedronGeometry(1, 1);
  {
    const p = rock.attributes.position;
    let s = 3;
    for (let k = 0; k < p.count; k++) {
      s = (s * 16807) % 2147483647;
      const f = 0.82 + 0.3 * ((Math.floor(p.getX(k) * 9 + p.getY(k) * 7 + p.getZ(k) * 5) * 7919) % 100) / 100;
      p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.7, p.getZ(k) * f);
    }
    rock.computeVertexNormals();
  }
  // Granito (tanda 16): caras planas con grano, líquenes y vetas. Liso parecía una papa gris. El color, por instancia
  // (biomes.js, `roca`).
  const rockMat = lambert({ color: 0xffffff, flatShading: true });
  rockMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 rockP;\n" + shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n rockP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;");
    shader.fragmentShader =
      `varying vec3 rockP;
float rockH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float rockN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(rockH(i),rockH(i+vec3(1,0,0)),f.x),mix(rockH(i+vec3(0,1,0)),rockH(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(rockH(i+vec3(0,0,1)),rockH(i+vec3(1,0,1)),f.x),mix(rockH(i+vec3(0,1,1)),rockH(i+1.),f.x),f.y),f.z); }
` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 { vec3 q=mod(rockP,512.);
   float big=rockN(q*.9),mid=rockN(q*3.1+7.),fine=rockN(q*13.)*(1.-smoothstep(15.,60.,length(rockP-cameraPosition)));
   diffuseColor.rgb*=.5+.45*big+.3*mid+.18*fine;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.62,.66),smoothstep(.55,.75,rockN(q*1.7+21.))*.7); }`,
      );
  };
  rockMat.customProgramCacheKey = () => "granito";
  // Pinocha: el suelo de agujas bajo las plantaciones (un cuadro por píxel, inclinado con el terreno).
  const litter = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const litterMat = lambert({ map: pinochaTexture(), alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Espaldera: tres planos verticales a lo largo de la hilera (el medio y las dos caras), de 1 × 1, centrados.
  const vine = flatNormalsUp(mergeGeometries([-0.5, 0, 0.5].map((z) => new T.PlaneGeometry(1, 1).translate(0, 0, z))));
  const vineMat = litFromAbove(lambert({ map: vineTexture(), alphaTest: 0.45, side: T.DoubleSide }));
  const cana = tacuara(),
    canaMat = conViento(litFromAbove(lambert({ map: cana.textura, alphaTest: 0.4, side: T.DoubleSide })), "mata"),
    helecho = chachi(),
    helechoMat = litFromAbove(lambert({ map: helecho.textura, alphaTest: 0.4, side: T.DoubleSide }));
  parts = { helecho: helecho.geometria, helechoMat, cana: cana.geometria, canaMat, vine, vineMat, litter, litterMat, tuft, tuftMat, pasto, pastoMat, plumeMat, cardon, cardonLejos, cactus, crown, frondMat, palmTrunk, trunkMat, rock, rockMat, ...piezas() };
  return parts;
}

// Colores de cada arbusto (sRGB) y su tamaño [ancho, alto] en m.
const SHRUBS = {
  jarilla: [0x55663a, 1.6, 1.9],
  chanar: [0x667545, 2.2, 2.6],
  piquillin: [0x4a5a34, 1.6, 1.5],
  zampa: [0x8d9478, 1, 0.8],
  espinillo: [0x5b6d3a, 2, 2],
  cardo: [0x6f7a5a, 0.9, 1.1],
  neneo: [0x958e60, 0.9, 0.55],
  calafate: [0x4f5d36, 1.3, 1.2],
  mata_negra: [0x5f5c49, 1, 0.8],
  nire: [0x56683a, 2, 2.2],
  retamo: [0x5d6a35, 1.8, 2],
  vinal: [0x5f6e3b, 2.4, 2.4],
  helecho: [0x3d6a2a, 1.6, 1.4],
  selva_baja: [0x335a26, 2.6, 2.8],
  ceibo: [0x58703a, 2.2, 2.4],
  tola: [0x7d7a52, 0.9, 0.7],
  tamarisco: [0x7d8c6a, 2.2, 2.4],
  romerillo: [0x6a7448, 1, 0.9],
  molle_bajo: [0x4f6436, 1.8, 1.8],
};
// Matas: color y alto.
const TUFTS = {
  pasto: [0x7a8158, 0.45],
  coiron: [0xa69c7c, 0.5],
  paja: [0x99946f, 0.7],
  junco: [0x5f7a3a, 1.4],
  tola: [0x86825f, 0.45],
  pasto_duna: [0xa29d7a, 0.5],
};
// En el pastizal los arbustos se juntan de a tramos de 70 m y quedan claros: uno cada tanto, todos a la misma distancia, desde arriba eran
// puntitos (La Pampa). Promedia 1, así que no hay más plantas que antes.
export const enManchon = (x, z) => 9.6 * Math.max(0, manchon(x, z, 70, 9) - 0.42) ** 1.2;
/** Cuántos arbustos por píxel tocan junto a la calle y más adentro para no pasar de `tope` en la tesela. */
export function reparto(cerca, lejos, pide, tope) {
  const k = Math.min(1, tope / Math.max(1, cerca * pide));
  return [pide * k, Math.min(2, Math.max(0, tope - cerca * pide * k) / Math.max(1, lejos))];
}
const PALMS = new Set(["palmera", "pindo"]);
const ROLL = (rand) => rand() * Math.PI * 2;

/**
 * o: { i, j, X, Z, S, ll, height, roads, bioma (biomeOf(biome(...)) del centro), ortho (hay vuelo
 * del IGN: los árboles los mide la foto), urban, segments (grilla de 32 m de los tramos) }.
 * foto: el vuelo del IGN existe pero todavía no se sabe si llega; los árboles se plantan igual, aparte (tile.bosque), y
 * `soltarBosque` los saca si la foto midió los suyos. casa(x, z): si ahí hay una casa.
 * Usa tile.cover ({ n, classes }); suma mallas a tile.group, árboles a tile.treeCells y troncos a
 * tile.treePosts. Devuelve tile.biome = { id, nombre, ready, stats }.
 */
export function campo(tile, o) {
  const { X, Z, S, height, bioma: b } = o,
    cover = tile.cover,
    group = tile.group;
  // tierra y banquina: para "rutas" (la banquina de las rutas asfaltadas también es de la región).
  const info = (tile.biome = { id: b.id, nombre: b.nombre, tierra: b.tierra, banquina: b.banquina, pasto: b.pasto, aire: b.aire, roca: b.roca, pedregullo: b.pedregullo, ready: false, stats: {} });
  if (!cover || group.userData.dead) return info;
  const P = build(),
    G = 256,
    step = cover.n / G,
    px = S / G,
    area = px * px;
  let seed = (o.i * 73856093) ^ (o.j * 19349663);
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  // Clase por píxel de ~9 m (el de la esquina de cada bloque de 2 × 2).
  const cls = new Uint8Array(G * G);
  if (o.cls) cls.set(o.cls); // rural.js ya le sumó los montes frutales y viñedos de OSM
  else for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) cls[y * G + x] = wcClass(cover.classes[y * step * cover.n + x * step]);
  // Distancia a la calle más cercana en píxeles (chaflán de dos pasadas): para no plantar en la
  // calzada y para saber qué se ve desde la ruta.
  const distTo = (roads) => {
    const road = new Float32Array(G * G).fill(1e9);
    for (const r of roads) {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      for (let t = 0; t <= L; t += px / 2) {
        const gx = Math.floor((r[0] + ((r[2] - r[0]) * t) / L - X) / px),
          gz = Math.floor((r[1] + ((r[3] - r[1]) * t) / L - Z) / px);
        if (gx >= 0 && gz >= 0 && gx < G && gz < G) road[gz * G + gx] = 0;
      }
    }
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        const p = y * G + x;
        if (x) road[p] = Math.min(road[p], road[p - 1] + 1);
        if (y) road[p] = Math.min(road[p], road[p - G] + 1);
        if (x && y) road[p] = Math.min(road[p], road[p - G - 1] + 1.414);
        if (y && x < G - 1) road[p] = Math.min(road[p], road[p - G + 1] + 1.414);
      }
    for (let y = G - 1; y >= 0; y--)
      for (let x = G - 1; x >= 0; x--) {
        const p = y * G + x;
        if (x < G - 1) road[p] = Math.min(road[p], road[p + 1] + 1);
        if (y < G - 1) road[p] = Math.min(road[p], road[p + G] + 1);
        if (x < G - 1 && y < G - 1) road[p] = Math.min(road[p], road[p + G + 1] + 1.414);
        if (y < G - 1 && x) road[p] = Math.min(road[p], road[p + G - 1] + 1.414);
      }
    return road;
  };
  const road = distTo(o.roads),
    // Y a las rutas (autopista, trunk, primary, secondary): lo que se ve desde la ruta va primero si hay tope.
    main = distTo(o.roads.filter((r) => MAIN_ROADS.has(r[5])));
  // Lejos de la calzada: medio ancho de calle (hasta 15 m) + banquina.
  const clear = (x, z, pad) => {
    // Estaciones y talleres: nada crece en el piso.
    if (o.sites?.some((s) => Math.abs(x - s.x) < 60 && Math.abs(z - s.z) < 60 && s.yardEdge(x, z) < 1)) return false;
    for (const r of o.segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []) {
      const dx = r[2] - r[0],
        dz = r[3] - r[1],
        L2 = dx * dx + dz * dz || 1,
        t = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / L2));
      if (Math.hypot(x - r[0] - dx * t, z - r[1] - dz * t) < r[4] / 2 + pad) return false;
    }
    // Ni adentro de una casa: en Comodoro una mata de jarilla asomaba por el techo de la librería.
    if (o.techo && [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([u, v]) => o.techo(x + u, z + v))) return false;
    return !o.piso?.sendero(x, z, Math.min(pad, 1)); // ni en un sendero (pisos.js)
  };
  // Lo que crece solo (matas, arbustos, flores): tampoco en una plaza, que está cortada.
  const silvestre = (x, z, pad) => !o.piso?.plaza(x, z) && clear(x, z, pad);
  const near = (p, pix) => road[p] <= pix;
  {
    const deCampo = o.roads.filter((r) => r.campo > 0.5 && FENCE[r[5]]);
    if (deCampo.length && !o.urban) {
      const d = distTo(deCampo);
      limpiarRuta(cls, G, (p) => d[p] <= 3);
    }
  }
  const counts = { ARBOL: 0, ARBUSTO: 0, PASTO: 0, CULTIVO: 0 };
  for (const c of cls) {
    if (c === ARBOL) counts.ARBOL++;
    else if (c === ARBUSTO) counts.ARBUSTO++;
    else if (c === PASTO) counts.PASTO++;
    else if (c === CULTIVO) counts.CULTIVO++;
  }
  const angle = gridAngle(o.roads.filter((r) => Math.hypot(r[2] - r[0], r[3] - r[1]) > 30));
  const R = o.rural, // lo sembrado (rural.js); sin él, `libre` es todo
    libre = R?.libre || (() => true);
  const trees = [],
    palms = [],
    shrubs = [],
    tufts = [],
    plumes = [],
    rocks = [],
    cardones = [];
  // Probabilidades ajustadas al tope de la tesela.
  // Monte cerrado (selva, yungas, bosque): la pared de árboles pegada al desmonte de la ruta (hasta
  // ~110 m) se lleva tres cuartos del tope de la tesela; lejos, más ralo.
  let nearT = 0,
    farT = 0;
  for (let p = 0; p < G * G; p++) if (cls[p] === ARBOL) road[p] < 12 ? nearT++ : farT++;
  const nearK = Math.min(b.monte ? 2.4 : 1, (MAX_TREES * 0.75) / Math.max(1, nearT * b.denso));
  const farK = Math.min(1, (MAX_TREES - nearT * b.denso * nearK) / Math.max(1, farT * b.denso));
  // Pajonal (tanda 16): cuántas matas por píxel entran en el tope, contadas antes. Sin esto el tope se gastaba con los
  // píxeles del norte de la tesela (el orden de la grilla) y al sur la ruta quedaba pelada. ~3 matas por manchón.
  let tuftPx = 0;
  if (b.matasK) for (let p = 0; p < G * G; p++) if (road[p] <= 6 && (cls[p] === PASTO || cls[p] === ARBUSTO || cls[p] === DESNUDO)) tuftPx += road[p] <= 3 ? 1.6 : 0.5;
  const maxTufts = b.matasK ? 2 * MAX_TUFTS : MAX_TUFTS, // se dibujan sólo hasta 170 m
    tuftFit = (maxTufts * 0.9) / Math.max(1, tuftPx) / 3;
  // El sotobosque, repartido igual: contado antes, y si no entra se ralea primero lo de más de 40 m de la calle.
  let sotoK = [0, 0],
    altoK = 1; // tacuaras y helechos arborescentes
  if (b.monte && !o.ortho) {
    let cerca = 0, lejos = 0;
    for (let p = 0; p < G * G; p++) if (cls[p] === ARBOL && road[p] < 8) road[p] < 4 ? cerca++ : lejos++;
    sotoK = reparto(cerca, lejos, b.sotobosque || 2, MAX_SHRUBS * 1.4);
    altoK = Math.min(1, 2300 / Math.max(1, (cerca + lejos) * Math.max(b.tacuaras || 0, b.helechos || 0)));
  }
  const canes = [];
  // Plantaciones (landuse=forest de OSM en Misiones, Corrientes, el Delta): especie por polígono.
  const plant = new Uint16Array(G * G),
    plantSp = [null];
  if (b.plantaciones)
    for (const f of o.forests || [])
      if (f.sub === "forest" && plantSp.length < 65000) {
        plantSp.push(pick(b.plantaciones, hash(plantSp.length * 7919 + o.i * 31 + o.j)));
        rasterRings(f.rings, plant, plantSp.length - 1, X, Z, px, G);
      }
  let plantN = 0,
    plantRuta = 0;
  const plantPx = [];
  // Filas cada 5 m y un árbol cada 4 m, mismo alto, en la grilla del rumbo de la tesela.
  const plantRows = (p) => {
    const gx = p % G,
      gy = (p - gx) / G,
      sp = plantSp[plant[p]],
      ca = Math.cos(angle),
      sa = Math.sin(angle),
      cx = X + (gx + 0.5) * px,
      cz = Z + (gy + 0.5) * px,
      u0 = cx * ca + cz * sa,
      v0 = -cx * sa + cz * ca,
      antes = plantN;
    for (let u = Math.ceil((u0 - 7) / 4) * 4; u < u0 + 7; u += 4)
      for (let v = Math.ceil((v0 - 7) / 5) * 5; v < v0 + 7; v += 5) {
        const x = u * ca - v * sa,
          z = u * sa + v * ca;
        if (Math.floor((x - X) / px) !== gx || Math.floor((z - Z) / px) !== gy || !clear(x, z, 3)) continue;
        const g = 0.85 + 0.1 * rand();
        trees.push({ x: x + (rand() - 0.5) * 0.2, z: z + (rand() - 0.5) * 0.2, radius: sp === "pino" ? 1.7 : 2.1, species: sp, forest: 0, plant: true, color: [0.17 * g, 0.24 * g, 0.12 * g] });
        plantN++;
        if (main[p] < 8) plantRuta++;
      }
    // Pinocha bajo los pinos, hojarasca bajo los eucaliptos; bajo álamos y sauces del Delta queda el pasto.
    if (plantN > antes && (sp === "pino" || sp === "eucalipto")) litter.push({ gx, gy, color: sp === "pino" ? 0xa58a68 : 0x9a8f74 });
  };
  const litter = [];
  let calle = 0;
  const shrubK = Math.min(1, MAX_SHRUBS / Math.max(1, counts.ARBUSTO * 1.3 + counts.PASTO * (b.ralo || 0) * 10));
  // `tupido` (monte y estepa): arbustos por píxel de 100 m² a menos de ~130 m de la ruta. El cupo parejo en toda la tesela dejaba uno cada 300 m²
  // donde el satélite ve un arbustal cerrado; la mitad larga va al costado de la ruta y el resto, de lejos, ralo.
  // La ruta se sirve primero: repartido parejo con las huellas de campo de la tesela, la RN 40 de Malargüe quedaba con una mata cada 600 m².
  let deRuta = 0,
    deHuella = 0;
  if (b.tupido) for (let p = 0; p < G * G; p++) if (road[p] < 13 && (cls[p] === ARBUSTO || cls[p] === PASTO || cls[p] === DESNUDO)) main[p] < 13 ? deRuta++ : deHuella++;
  const topeTupido = MAX_SHRUBS * 1.3,
    rutaK = b.tupido ? Math.min(b.tupido, (topeTupido * (deHuella ? 0.8 : 1)) / Math.max(1, deRuta)) : 0,
    huellaK = b.tupido ? Math.min(b.tupido, rutaK, Math.max(0, topeTupido - deRuta * rutaK) / Math.max(1, deHuella)) : 0;
  const spot = (gx, gy) => [X + (gx + rand()) * px, Z + (gy + rand()) * px];
  const tuftKind = TUFTS[b.matas] || TUFTS.pasto;
  // El verde del arbusto hacia el pardo grisáceo de la jarilla y la mata negra secas, distinto en cada uno.
  // Una de cada tres, seca del todo: parejas en color y tamaño, de arriba eran puntitos oscuros (Uspallata; foto de Los Cardones).
  const secoC = new T.Color(0x857d63),
    ramaC = new T.Color(0xa48f78),
    gris = (hex, u) => (u > 0.68 ? new T.Color(hex).lerp(ramaC, 0.55 + 1.2 * (u - 0.68)) : new T.Color(hex).lerp(secoC, 0.25 + 0.7 * u)).getHex(),
    // En un pueblo el lote se pisa y se desmaleza: quedan pocas, en los rincones.
    poblado = (gx, gy) => [[-3, 0], [3, 0], [0, -3], [0, 3], [2, 2], [-2, -2], [2, -2], [-2, 2]].some(([u, v]) => cls[Math.min(G - 1, Math.max(0, gy + v)) * G + Math.min(G - 1, Math.max(0, gx + u))] === CONSTRUIDO);
  // Se juntan: claros de tierra pelada y manchones cerrados de 20 a 40 m (promedio 1).
  const manchonDe = (gx, gy) => Math.min(2.4, Math.max(0.12, (manchon(o.i * S + gx * px, o.j * S + gy * px, 26, 5) - 0.28) * 4.4)) * (poblado(gx, gy) ? 0.3 : 1);
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const p = gy * G + gx,
        c = cls[p];
      if (!c || near(p, 0.6)) continue;
      // Árboles: donde la foto del IGN no los mide; el monte lejos de la ruta, más ralo.
      if (!plant[p] && b.arbolEnFilas && c === ARBOL && b.plantaciones) {
        // Bloques de ~75 m: cada uno, una especie (el lote de una isla).
        const blk = (gy >> 3) * 64 + (gx >> 3);
        plantSp[60000 + (blk % 5000)] ??= pick(b.plantaciones, hash(blk * 977 + o.i * 13 + o.j));
        plant[p] = 60000 + (blk % 5000);
      }
      if (plant[p] && (c === ARBOL || c === ARBUSTO) && !o.ortho) {
        // Plantación: sólo cerca de la calle (~75 m); se planta después del recorrido (plantRows).
        if (road[p] < 8) plantPx.push(p);
      } else if ((c === ARBOL || (c === ARBUSTO && b.renoval && road[p] < 14)) && !o.ortho) {
        // Renoval: el satélite ve "arbustos" en el borde del camino, donde el bosque andino es una pared de coihues jóvenes y ñires (RP 65).
        const joven = c === ARBUSTO;
        const k = (joven ? b.renoval : 1) * b.denso * (road[p] < 12 ? nearK : farK * (road[p] < 30 ? 1 : 0.45));
        // Sotobosque del borde del monte: arbustos, helechos arborescentes y tacuaras.
        if (b.monte && road[p] < 8) {
          // En la selva y las yungas el borde del camino es una pared verde hasta el piso (`sotobosque`); más adentro no se ve.
          for (let n = Math.floor((road[p] < 4 ? sotoK[0] : sotoK[1]) + rand()); n > 0; n--) {
            const [x, z] = spot(gx, gy);
            if (!silvestre(x, z, 1.5)) continue;
            const [col, w, h] = SHRUBS[pick(b.arbustos, rand())] || SHRUBS.selva_baja,
              s = 0.8 + 0.5 * rand();
            shrubs.push({ x, z, w: w * s, h: h * s, color: col });
          }
          const [x, z] = spot(gx, gy);
          if (b.tacuaras && canes.length < 2500 && rand() < b.tacuaras * altoK && silvestre(x, z, 2)) canes.push({ x, z, s: 0.7 + 0.6 * rand() });
          else if (b.helechos && palms.length < 2500 && rand() < b.helechos * altoK && silvestre(x, z, 2)) palms.push({ x, z, h: 2 + 2.5 * rand(), fern: true });
        }
        for (let n = Math.floor(k + rand()); n > 0; n--) {
          const [x, z] = spot(gx, gy);
          if (!clear(x, z, 3) || o.casa?.(x, z)) continue;
          let sp = joven ? (rand() < 0.62 ? "renuevo" : "nire") : pick(b.arboles, rand());
          if (b.palmares && rand() < b.palmares) sp = "palmera";
          if (PALMS.has(sp)) {
            if (o.foto) continue; // no se podrían sacar si llega la foto
            palms.push({ x, z, h: 5 + 6 * rand() });
            continue;
          }
          const r = (b.copa[0] + (b.copa[1] - b.copa[0]) * rand()) * (joven ? 0.72 : 1);
          const g = 0.75 + 0.3 * rand();
          trees.push({ x, z, radius: r, species: sp, forest: b.monte ? 0.7 : 0, color: [0.2 * g, 0.27 * g, 0.13 * g] });
        }
      }
      // Pinos en las veredas de arena de los pueblos de la costa: entre 1,5 y 4,5 m del borde de la calle.
      if (b.calleArbolada && c === CONSTRUIDO && road[p] < 3 && trees.length < MAX_TREES)
        for (let k = 0; k < 3; k++) {
          const [x, z] = spot(gx, gy);
          if (rand() < 0.45 && clear(x, z, 1.5) && !clear(x, z, 4.5)) {
            const sp = pick(b.calleArbolada, rand()),
              g = 0.8 + 0.2 * rand();
            trees.push({ x, z, radius: 2 + 1.4 * rand(), species: sp, forest: 0, color: [0.15 * g, 0.22 * g, 0.12 * g] });
            calle++;
            break;
          }
        }
      // Arbustos (y en el pastizal, ralos: el neneo de la estepa, la jarilla del monte).
      const tupe = b.tupido && road[p] < 13,
        shrubN = tupe
          ? // Más cerrado contra la ruta (~50 m), que es lo que se ve entero desde el auto.
            (main[p] < 13 ? rutaK : huellaK) * (road[p] < 5 ? 1.7 : 0.72) * (c === ARBUSTO ? 1 : c === PASTO ? 0.7 : c === DESNUDO ? 0.7 : 0) * (1 + 0.7 * Math.sin(gx * 0.37 + Math.sin(gy * 0.21) * 2) * Math.sin(gy * 0.43 + 1)) * manchonDe(gx, gy)
          : (c === ARBUSTO ? 1.3 : c === PASTO ? (b.ralo || 0) * 10 : c === DESNUDO ? (b.ralo || 0) * 3 : 0) * shrubK * (b.tupido ? 0.5 : 1) * (c === PASTO ? enManchon(X + (gx + 0.5) * px, Z + (gy + 0.5) * px) : 1);
      for (let n = Math.floor(shrubN + rand()); n > 0; n--) {
        const [x, z] = spot(gx, gy);
        if (!silvestre(x, z, tupe ? 5 + 5 * rand() : 1.5)) continue; // la banquina se desmaleza
        const sp = pick(b.arbustos, rand());
        if (b.prepuna && (sp === "cardon" || rand() < 0.12)) {
          // (Tanda 16) `prepuna` viene en el bioma; se leía de `o`, que nunca la trae: no había cardones en los cardonales y sí
          // en la Puna a 4.000 m.
          cardones.push({ x, z, h: 2.5 + 4 * rand() });
          continue;
        }
        const [col, w, h] = SHRUBS[sp] || SHRUBS.jarilla,
          s = (0.6 + 0.6 * rand()) * (tupe ? 0.3 + 0.85 * rand() ** 2 : 1) * (b.menuda || 1);
        // Matorral de zona árida: matas anchas, bajas y grises. Con la copa alta y verde parecían arbolitos sueltos (RN 25, RN 40).
        shrubs.push(b.tupido || b.prepuna ? { x, z, w: w * s * (1.25 + 0.5 * rand()), h: h * s * 0.62, color: gris(col, rand()) } : { x, z, w: w * s, h: h * s, color: col });
      }
      // Roca granítica (sierras): en el pastizal y lo pelado.
      if (b.rocas && (c === PASTO || c === DESNUDO || c === ARBUSTO) && rand() < b.rocas * (c === DESNUDO ? 2 : 0.4) * (b.roca && road[p] < 42 ? 2.2 : 1)) {
        const [x, z] = spot(gx, gy);
        const r = 0.5 + 1.8 * rand() ** 2;
        if (clear(x, z, r + 2)) rocks.push({ x, z, r });
        // Afloramiento: lomo de bochas grandes y chatas pegadas, no una piedra suelta (fotos c3, c8 y c13). Sólo cerca de
        // la ruta (~350 m) y con tope: son 80 triángulos cada una.
        if (b.roca && road[p] < 42 && rocks.length < MAX_ROCKS && rand() < 0.3) {
          const dir = rand() * Math.PI,
            m = 3 + Math.floor(rand() * 6);
          for (let n = 0; n < m; n++) {
            const u = (rand() - 0.5) * m * 2.6,
              v = (rand() - 0.5) * 5,
              R = 1.2 + 2.4 * rand() ** 1.6,
              rx = x + Math.cos(dir) * u - Math.sin(dir) * v,
              rz = z + Math.sin(dir) * u + Math.cos(dir) * v;
            if (clear(rx, rz, R * 1.4 + 2)) rocks.push({ x: rx, z: rz, r: R, flat: 0.55 + 0.35 * rand() });
          }
        }
        // Arbustos chicos entre las rocas (romerillo, molle bajo, espinillo).
        for (let n = Math.floor(1 + 2.5 * rand()); n > 0; n--) {
          const a = rand() * Math.PI * 2,
            d = r + 0.4 + 1.6 * rand(),
            [col, w, h] = SHRUBS[pick(b.arbustos, rand())] || SHRUBS.romerillo,
            s = 0.35 + 0.3 * rand();
          if (silvestre(x + Math.cos(a) * d, z + Math.sin(a) * d, 1.5)) shrubs.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, w: w * s, h: h * s, color: col });
        }
      }
      // Matas al lado de la ruta (hasta ~60 m): pasto, coirón, paja, junco o tola según el bioma.
      if ((c === PASTO || c === HUMEDAL || c === ARBUSTO || c === DESNUDO) && near(p, 6) && tufts.length < maxTufts) {
        // Manchones de 1 a 5 matas (un tercio de los píxeles sin ninguno), tamaños de 0,5 a 1,7.
        const K = b.matasK || 1,
          fit = Math.min(3 * K, tuftFit * (near(p, 3) ? 1.6 : 0.5)), // manchones por píxel en el pajonal
          clumps = b.matasK ? Math.floor(fit * (0.4 + 1.2 * rand()) + rand()) : rand() < 0.3 ? 0 : 1 + Math.floor(rand() * (c === DESNUDO ? 1 : 3));
        for (let k = 0; k < clumps; k++) {
          const [cx, cz] = [X + (gx - 0.3 + 1.6 * rand()) * px, Z + (gy - 0.3 + 1.6 * rand()) * px];
          for (let n = 1 + Math.floor(rand() * 5); n > 0; n--) {
            const a = rand() * Math.PI * 2,
              d = 1.6 * Math.sqrt(rand()),
              x = cx + Math.cos(a) * d,
              z = cz + Math.sin(a) * d;
            if (!silvestre(x, z, b.matasK ? 2.9 : 4)) continue;
            // Cortaderas en la zanja y al pie de los cortes, de 2 m, con penacho.
            if (b.matasK && near(p, 3) && rand() < 0.02) plumes.push({ x, z, s: 0.8 + 0.5 * rand() });
            else tufts.push({ x, z, s: 0.5 + 1.2 * rand() ** 2, kind: c === HUMEDAL ? TUFTS.junco : tuftKind });
          }
        }
      }
    }
  // Flores de la orilla (flores.js), de a manchones de 40 a 90 m: lupinos y retamas en los lagos, flor morada y nabo en la pampa.
  const flores = [],
    abiertas = o.urban ? [] : enFlor(b.id, mesDelJuego() + 1);
  for (const f of abiertas)
    for (let p = 0; p < G * G && flores.length < MAX_FLORES; p++) {
      const c = cls[p];
      if (road[p] > 3 || !(c === PASTO || c === ARBUSTO || c === ARBOL || c === DESNUDO)) continue;
      const gx = p % G,
        gy = (p - gx) / G,
        // Coordenadas de la tesela entera: el manchón sigue en la de al lado.
        m = manchon(o.i * S + gx * px, o.j * S + gy * px, 64, f.alto * 10);
      if (m < 1 - f.parte - 0.12) continue;
      const k = f.tupe * f.cuanto * Math.min(1, (m - 1 + f.parte + 0.12) / 0.2);
      for (let n = Math.floor(k + rand()); n > 0; n--) {
        const [x, z] = spot(gx, gy),
          s = 0.7 + 0.55 * rand();
        if (!silvestre(x, z, f.dibujo ? 2.6 : 4)) continue;
        if (f.dibujo) flores.push({ x, z, w: f.ancho * s, h: f.alto * s, forma: f.dibujo[Math.floor(rand() * f.dibujo.length)] });
        else shrubs.push({ x, z, w: f.ancho * s, h: f.alto * s, color: f.color, flor: 1 });
      }
    }
  // Plantaciones: primero los lotes a la vista de la ruta, después los de los caminos, más cerca primero. En el
  // orden de la grilla, el tope se llenaba con los caminos de tierra del norte de la tesela y la RN 12 en
  // Montecarlo quedaba con selva.
  plantPx.sort(roadsideFirst(main, road));
  for (const p of plantPx) {
    if (plantN >= MAX_PLANT) break;
    plantRows(p);
  }
  // Montes de reparo de los cascos y cortinas de álamos de las chacras (rural.js).
  if (R) for (let k = trees.length - 1; k >= 0; k--) if (!R.arbol(trees[k].x, trees[k].z)) trees.splice(k, 1);
  if (o.cantero) for (let k = trees.length - 1; k >= 0; k--) if (o.cantero(trees[k].x, trees[k].z)) trees.splice(k, 1);
  if (!o.ortho) for (const [x, z, species, radius] of R?.arboles || []) if (!o.casa?.(x, z)) trees.push({ x, z, radius, species, forest: 0, plant: species === "eucalipto", color: [0.2, 0.27, 0.12] });
  // La altura del suelo que se ve: la malla va 16 cm por debajo de `height`, y las vacas, los rollos y las matas flotaban.
  const y = o.suelo || height;
  // En una ladera la mata se apoya en el punto más bajo de su ancho: con la altura del centro quedaba
  // colgando del lado de abajo.
  const low = (x, z, r) => Math.min(y(x, z), y(x + r, z), y(x - r, z), y(x, z + r), y(x, z - r));
  const st = (info.stats = { arboles: trees.length, palmeras: palms.length, cardones: cardones.length, rocas: rocks.length, tacuaras: canes.length });
  // Árboles: los dibuja foliage.js con la especie del bioma.
  if (trees.length) {
    const aparte = o.foto ? new T.Group() : group,
      cells = measuredTrees(aparte, trees, height, rand, o.ll);
    if (o.foto) {
      group.add(aparte);
      tile.bosque = { group: aparte, cells, trees };
    }
    tile.treeCells = [...(tile.treeCells || []), ...cells];
    tile.treePosts ||= new Map();
    for (const t of trees) {
      const key = Math.floor(t.x / 16) + "," + Math.floor(t.z / 16);
      if (!tile.treePosts.has(key)) tile.treePosts.set(key, []);
      tile.treePosts.get(key).push([t.x, t.z, 0.16 * (0.6 + 0.18 * t.radius), t]);
    }
  }
  const { leaves, leafDepth, clump, marca } = plantParts;
  // Hoja chica: una mata de 1 a 3 m con la del plátano tenía hojas de 30 cm (Misiones) y parecía una planta de interior.
  const hojita = marca(b.id === "delta" || b.id === "ibera" ? HOJA.larga : HOJA.menuda);
  const strawC = new T.Color(0x8f875c),
    straw = (hex) => (b.pajizo ? new T.Color(hex).lerp(strawC, b.pajizo).getHex() : hex);
  // Pinocha bajo las plantaciones, con la inclinación del terreno.
  st.pinocha = zoned(
    group,
    P.litter,
    P.litterMat,
    litter.map(({ gx, gy, color }, n) => {
      const x = X + (gx + 0.5) * px,
        z = Z + (gy + 0.5) * px,
        h = px / 2;
      return { x, z, y: height(x, z) + 0.04 + (n % 7) * 0.004, sx: px * (1.75 + (n % 3) * 0.2), sy: 1, sz: px * (2.15 - (n % 3) * 0.2), tilt: Math.atan((height(x, z + h) - height(x, z - h)) / px), roll: -Math.atan((height(x + h, z) - height(x - h, z)) / px), color };
    }),
    { cell: 256, far: 900 },
  );
  st.calleArbolada = calle;
  if (b.tupido) st.tupido = { G, deRuta, deHuella, rutaK: +rutaK.toFixed(2), huellaK: +huellaK.toFixed(2) };
  st.arbustos = zoned(
    group,
    clump,
    leaves,
    // Más claros que el tono de una copa: con el de foliage.js el arbusto de la estepa salía negro.
    shrubs.map((s) => ({ x: s.x, y: low(s.x, s.z, s.w / 2) + s.h * 0.35, z: s.z, sx: s.w, sy: s.h, yaw: ROLL(rand), color: s.flor ? s.color : straw(s.color), k: 1.2, marca: hojita })),
    { shadow: true, far: 650 },
  );
  for (const m of group.children) if (m.isInstancedMesh && m.geometry === clump && !m.customDepthMaterial) m.customDepthMaterial = leafDepth;
  st.plantacion = plantN;
  st.plantacionRuta = plantRuta;
  // El junco es una mata parada y cerrada: con la del coirón, que se abre, el humedal era un campo de agaves de cuatro metros.
  const juncos = tufts.filter((t) => t.kind === TUFTS.junco);
  zoned(group, P.pasto, P.pastoMat, juncos.map((t) => ({ x: t.x, y: y(t.x, t.z) - 0.08, z: t.z, sx: 0.7 + 0.9 * t.s, sy: t.kind[1] * (0.5 + 0.45 * t.s), yaw: ROLL(rand), color: t.kind[0], k: 0.8 + 0.3 * rand() })), { cell: 128, far: 200 });
  st.matas = zoned(
    group,
    P.tuft,
    P.tuftMat,
    tufts.filter((t) => t.kind !== TUFTS.junco).map((t) => ({ x: t.x, y: y(t.x, t.z) - 0.05, z: t.z, sx: t.kind[1] * t.s * (b.matasK ? 1.7 : 1.8), sy: t.kind[1] * t.s * (b.matasK ? 1.15 : 0.7), yaw: ROLL(rand), color: b.mata && t.kind === tuftKind ? b.mata : t.kind[0], k: b.matasK ? 0.8 + 0.4 * rand() : 1.2 })),
    { cell: 128, far: 170 },
  );
  // El pasto de la zona de camino en la llanura (yuyal.js).
  if (b.yuyal && !o.urban) {
    const largo = yuyal(o.roads, { libre: silvestre, dentro: (x, z) => x >= X && x < X + S && z >= Z && z < Z + S, alto: b.yuyal, tonos: tonosDe(b.id, mesDelJuego() + 1) });
    st.yuyal = zoned(group, P.pasto, P.pastoMat, largo.map((t) => ({ x: t.x, y: y(t.x, t.z) - 0.04, z: t.z, sx: t.w, sy: t.h, yaw: ROLL(rand), color: t.color, k: 0.86 })), { cell: 128, far: 150 });
  }
  st.flores = flores.length;
  if (flores.length) {
    const F = floresDibujo();
    F.formas.forEach((g, k) => zoned(group, g, F.material, flores.filter((f) => f.forma === k).map((f) => ({ x: f.x, y: y(f.x, f.z) - 0.05, z: f.z, sx: f.w, sy: f.h, yaw: ROLL(rand), color: 0xffffff })), { cell: 128, far: 260 }));
  }
  st.cortaderas = zoned(
    group,
    P.tuft,
    P.plumeMat,
    plumes.map((t) => ({ x: t.x, y: low(t.x, t.z, 0.5) - 0.05, z: t.z, sx: 2 * t.s, sy: 2.1 * t.s, yaw: ROLL(rand), color: 0xa39b82 })),
    { cell: 256, far: 300 },
  );
  zoned(
    group,
    P.cana,
    P.canaMat,
    canes.map((t, n) => ({ x: t.x, y: y(t.x, t.z) - 0.1, z: t.z, sx: TACUARA.ancho * t.s, sy: TACUARA.alto * t.s, yaw: ROLL(rand), color: TACUARA.tonos[n % 3] })),
    { far: 500 },
  );
  const cactos = cardones.map((c, n) => ({ x: c.x, y: y(c.x, c.z), z: c.z, sx: 1 + c.h * 0.12, sy: c.h, yaw: ROLL(rand), color: 0xffffff, tipo: [0, 0, 0, 1, 2][n % 5] }));
  for (const k of [0, 1, 2]) zoned(group, P.cardon[k], P.cactus, cactos.filter((c) => c.tipo === k), { shadow: true, cell: 256, far: 110 });
  for (const k of [0, 1]) zoned(group, P.cardonLejos[k], P.cactus, cactos.filter((c) => (c.tipo > 0) === (k > 0)), { far: 900 });
  zoned(group, P.palmTrunk, P.trunkMat, palms.map((q) => ({ x: q.x, y: y(q.x, q.z), z: q.z, sx: q.fern ? 0.8 : 1, sy: q.h, color: q.fern ? 0x6b5a45 : 0xffffff })), { shadow: true, far: 1200 });
  zoned(
    group,
    P.crown,
    P.frondMat,
    palms.filter((q) => !q.fern).map((q) => ({ x: q.x, y: y(q.x, q.z) + q.h, z: q.z, sx: 2, sy: 2, yaw: ROLL(rand), color: 0x6f8f4a })),
    { shadow: true, far: 1200 },
  );
  zoned(
    group,
    P.helecho,
    P.helechoMat,
    palms.filter((q) => q.fern).map((q) => ({ x: q.x, y: y(q.x, q.z) + q.h, z: q.z, sx: 1.5, sy: 1.35, yaw: ROLL(rand), color: 0xffffff })),
    { shadow: true, far: 400 },
  );
  zoned(group, P.rock, P.rockMat, rocks.map((r) => ({ x: r.x, y: low(r.x, r.z, r.r * 0.6) - r.r * 0.12, z: r.z, sx: r.r * (r.flat ? 1.3 : 1), sy: r.r * (r.flat || 1), sz: r.r * (0.7 + 0.6 * rand()), yaw: ROLL(rand), color: b.roca ?? 0x77706a, k: 0.85 + 0.35 * rand() })), {
    shadow: true,
    far: 700,
  });
  // ------------------------------------------------------------ el campo de la pampa
  const camp = b.campo || {};
  const km2 = (n) => (n * area) / 1e6;
  const molinos = [],
    cows = [],
    rolls = [];
  for (const q of R?.molinos || []) molinos.push(q);
  for (let gy = 2; gy < G - 2; gy++)
    for (let gx = 2; gx < G - 2; gx++) {
      const p = gy * G + gx,
        c = cls[p];
      if (road[p] < 2) continue;
      const u = hash(p * 7919 + o.i * 31 + o.j * 17);
      // En la pampa agrícola WorldCover da casi todo "cultivo" (las pasturas de rotación también): el molino
      // y el rodeo salen igual en el cultivo, a la mitad, lejos de la calle (donde no hay surcos dibujados).
      const crop = c === CULTIVO && !b.oasis && road[p] >= 8 ? 0.5 : 0;
      if ((c === PASTO || crop) && u < km2(camp.molinos || 0) * (c === PASTO ? 1 : crop)) {
        const [x, z] = spot(gx, gy);
        molinos.push({ x, z });
        // El rodeo anda cerca del molino.
        const n = 8 + Math.floor(rand() * 16);
        for (let k = 0; k < n; k++) {
          const a = rand() * Math.PI * 2,
            d = 12 + 60 * rand();
          cows.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d });
        }
      } else if ((c === PASTO || crop) && u > 1 - km2(camp.rodeos || 0) * (c === PASTO ? 1 : crop)) {
        const [x, z] = spot(gx, gy),
          n = 6 + Math.floor(rand() * 18);
        for (let k = 0; k < n; k++) cows.push({ x: x + (rand() - 0.5) * 70, z: z + (rand() - 0.5) * 70 });
        // Justo debajo de la franja de los rodeos: con la misma, en pasto ganaban siempre ellos y no salía ni un rollo.
      } else if ((c === PASTO || c === CULTIVO) && !b.oasis && u > 1 - km2(camp.rodeos || 0) * (c === PASTO ? 1 : crop) - km2(camp.rollos || 0)) {
        const [x, z] = spot(gx, gy),
          n = 8 + Math.floor(rand() * 20);
        for (let k = 0; k < n; k++) rolls.push({ x: x + (rand() - 0.5) * 120, z: z + (rand() - 0.5) * 120 });
      }
    }
  // Nada de esto en medio del maíz ni de un frutal.
  const ok = (q) => (q.sinRodeo || libre(q.x, q.z)) && clear(q.x, q.z, 4) && q.x > X && q.x < X + S && q.z > Z && q.z < Z + S;
  const fm = molinos.filter(ok),
    fc = cows.filter(ok);
  const fr = rolls.filter(ok);
  // Los molinos miran al mismo viento, cada uno con su poco de juego.
  const viento = hash(o.i * 53 + o.j * 97) * 6.28,
    pone = (q, rumbo = 0, k = 1) => new T.Matrix4().makeRotationY(rumbo).scale(new T.Vector3(k, k, k)).setPosition(q.x, y(q.x, q.z), q.z);
  zonedInstances(group, P.molino, P.mat, fm.map((q) => pone(q, viento + (rand() - 0.5) * 0.35, 0.92 + 0.2 * rand())), { far: 1500 });
  zonedInstances(group, P.tanque, P.mat, fm.map((q) => pone({ x: q.x + 8, z: q.z }, ROLL(rand) * 0.15, 0.85 + 0.3 * rand())), { far: 1200 });
  // Qué hacienda hay: Angus y Hereford en la pampa, cebú y Braford en el norte, ovejas y guanacos en la estepa, llamas en la puna.
  const norte = b.id === "chaco" || b.id === "chacoHumedo" || b.id === "yungas" || b.id === "ibera" || b.id === "campos" || b.id === "selva",
    bicho = b.id === "estepa" ? (rand() < 0.7 ? "oveja" : "guanaco") : b.id === "puna" ? "guanaco" : "vaca",
    pelos = bicho === "oveja" ? [0xcfc6b0, 0xc4b89e, 0xd6cebc] : b.id === "puna" ? [0xe5ddcf, 0x8a6a4c, 0x5b4636, 0xb9a288] : bicho === "guanaco" ? [0xa9764a, 0x9c6c44] : norte ? [0x74482f, 0x825238, 0xb8b0a4, 0xa8a096, 0x2a2422] : [0x3a322e, 0x332c29, 0x3e3430, 0x6e4531, 0x7a4d36, 0x8d8478],
    // Un rodeo es casi todo de un pelo.
    pelo = (q) => (hash(Math.floor(q.x / 90) * 71 + Math.floor(q.z / 90) * 13) < 0.7 && rand() < 0.85 ? pelos[Math.floor(hash(Math.floor(q.x / 90) * 31 + Math.floor(q.z / 90) * 17) * pelos.length)] : pelos[Math.floor(rand() * pelos.length)]),
    poses = P[bicho];
  // Dos de cada tres, pastando.
  const junta = poses.map(() => []);
  for (const q of fc) {
    const e = 0.88 + 0.22 * rand(),
      k = poses.length > 1 && rand() < 0.68 ? 1 : 0;
    junta[k].push({ x: q.x, y: y(q.x, q.z), z: q.z, sx: e, sy: e, sz: e, yaw: ROLL(rand), color: pelo(q) });
  }
  junta.forEach((l, k) => zoned(group, poses[k], P.mat, l, { far: bicho === "vaca" ? 700 : 450, shadow: true }));
  zonedInstances(group, P.rollo, P.mat, fr.map((q) => pone(q, ROLL(rand), 0.94 + 0.12 * rand())), { far: 700 });
  Object.assign(st, { molinos: fm.length, vacas: fc.length, rollos: fr.length });
  info.ready = true;
  return info;
}
