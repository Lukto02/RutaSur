// Dibuja lo que rutas-detalle-plan.js decide para las rutas de campo: guardarraíles de doble onda con sus ojos de gato,
// carteles de prevención (rombo amarillo) con la velocidad aconsejada, chevrones, delineadores, los paneles de las puntas de los
// puentes y los restos de cubiertas de la banquina. Todo (chapa e impreso) en una malla por tesela, con un solo atlas para todo el
// país y un índice por celdas: según la calidad se dibuja hasta más cerca (`detalleDeRutas`). El choque no depende de la calidad.
import * as T from "three";
import { NIGHT } from "../vehiculos/models.js";
import { dibujo } from "../graficos/graficos.js";
import { blando } from "../terreno/mezcla-suelo.js";
import { carteles, chevrones, guardarrailes, relevar, sinPaso } from "./rutas-detalle-plan.js";

const AMARILLO = "#f3c313",
  NEGRO = "#141414",
  BLANCO = "#f4f4ef",
  ROJO = "#c8202a",
  F = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif',
  FAUNA = {
    selva: ["yaguarete", "carpincho"],
    yungas: ["yaguarete", "ciervo"],
    bosque: ["ciervo"],
    estepa: ["guanaco"],
    monte: ["guanaco"],
    puna: ["guanaco"],
    altosAndes: ["guanaco"],
    ibera: ["carpincho", "ciervo"],
    delta: ["carpincho"],
    campos: ["carpincho"],
    chacoHumedo: ["carpincho"],
  };

// ------------------------------------------------------------------------------------------ atlas
// Celdas de 128 px: los rombos llenan la suya con las puntas en el medio de cada lado (la malla es el rombo).
let laminas = null;
function atlas() {
  if (laminas) return laminas;
  const W = 1024,
    H = 512,
    canvas = globalThis.document?.createElement("canvas"),
    uv = {};
  if (canvas) (canvas.width = W), (canvas.height = H);
  const g = canvas?.getContext("2d");
  let n = 0;
  const lugar = (k, x, y, w, h, draw) => {
    uv[k] = [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
    if (!g) return;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    draw(w, h);
    g.restore();
  };
  // Los trazos curvos: puntos en -1..1 dentro del rombo.
  const flecha = (pts, punta) => {
    g.strokeStyle = g.fillStyle = NEGRO;
    g.lineWidth = 10;
    g.lineJoin = "round";
    g.beginPath();
    pts.forEach(([x, y, a, b, c, d], k) => (k === 0 ? g.moveTo(x, y) : a === undefined ? g.lineTo(x, y) : g.bezierCurveTo(x, y, a, b, c, d)));
    g.stroke();
    const [x, y, r] = punta;
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.beginPath();
    g.moveTo(0, -15);
    g.lineTo(13, 7);
    g.lineTo(-13, 7);
    g.fill();
    g.restore();
  };
  const rombo = (k, draw) => {
    lugar(k, (n % 8) * 128, (n >> 3) * 128, 128, 128, () => {
      g.fillStyle = AMARILLO;
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = NEGRO;
      g.lineWidth = 3.5;
      g.beginPath();
      for (const [x, y] of [[64, 7], [121, 64], [64, 121], [7, 64]]) g.lineTo(x, y);
      g.closePath();
      g.stroke();
      g.translate(64, 64);
      draw();
    });
    n++;
  };
  // Todas a la derecha; las otras son la misma celda dada vuelta.
  rombo("curva", () => flecha([[-10, 34], [-10, 6, -8, -10, 12, -16]], [18, -19, 1.2]));
  rombo("cerrada", () => flecha([[-14, 34], [-14, -12], [14, -12]], [20, -12, Math.PI / 2]));
  rombo("contracurva", () => flecha([[-12, 36], [-12, 8, 16, 14, 14, -6], [13, -14, 2, -16, 0, -24]], [-1, -28, -0.1]));
  rombo("sinuoso", () => flecha([[-6, 40], [14, 28, 12, 20, 0, 12], [-14, 4, -12, -4, 0, -10], [8, -14, 8, -20, 4, -27]], [3, -30, -0.15]));
  rombo("pendiente", () => {
    g.fillStyle = NEGRO;
    g.beginPath();
    for (const [x, y] of [[-34, 2], [34, 28], [-34, 28]]) g.lineTo(x, y);
    g.fill();
    // El auto, barranca abajo.
    g.rotate(Math.atan2(26, 68));
    g.fillRect(-20, -15, 36, 9);
    g.fillRect(-13, -23, 19, 9);
    for (const x of [-12, 8]) g.beginPath(), g.arc(x, -5, 4.5, 0, 7), g.fill();
  });
  rombo("puente", () => {
    g.strokeStyle = NEGRO;
    g.lineWidth = 9;
    for (const s of [-1, 1]) {
      g.beginPath();
      for (const [x, y] of [[s * 25, -28], [s * 13, -16], [s * 13, 16], [s * 25, 28]]) g.lineTo(x, y);
      g.stroke();
    }
  });
  const e = (x, y, a, b, r = 0) => (g.beginPath(), g.ellipse(x, y, a, b, r, 0, 7), g.fill()),
    pata = (x, y, a, b, w = 5) => ((g.lineWidth = w), (g.strokeStyle = NEGRO), g.beginPath(), g.moveTo(x, y), g.lineTo(a, b), g.stroke());
  rombo("ciervo", () => {
    g.fillStyle = NEGRO;
    e(2, 2, 22, 10, 0.12);
    pata(18, 6, 28, 30), pata(12, 8, 14, 32), pata(-14, 4, -28, 22), pata(-10, 6, -18, 30);
    pata(-16, 0, -25, -20, 9);
    e(-30, -22, 9, 5, 0.35);
    for (const s of [0, 6]) pata(-24 + s, -25, -20 + s * 2, -44, 3), pata(-22 + s, -34, -30 + s, -42, 3);
  });
  rombo("guanaco", () => {
    g.fillStyle = NEGRO;
    e(4, 2, 22, 11);
    for (const x of [-13, -7, 14, 20]) pata(x, 6, x - 1, 34);
    pata(-14, 0, -22, -32, 9);
    e(-27, -34, 9, 5, 0.1);
    pata(-21, -36, -20, -45, 3), pata(25, 0, 29, 10, 5);
  });
  rombo("yaguarete", () => {
    g.fillStyle = NEGRO;
    e(2, 0, 27, 10);
    e(-28, -6, 11, 9);
    e(-22, -14, 4, 4);
    for (const [x, y] of [[-18, -26], [-10, -14], [18, 14], [26, 26]]) pata(x, 4, y, 24, 7);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(26, -3);
    g.bezierCurveTo(42, 0, 36, 18, 46, 10);
    g.stroke();
    g.fillStyle = AMARILLO;
    for (let k = 0; k < 9; k++) e(-16 + k * 4.6, -3 + (k % 3) * 3.4, 1.7, 1.4);
  });
  rombo("carpincho", () => {
    g.fillStyle = NEGRO;
    e(4, 2, 27, 15);
    e(-25, -7, 14, 10, 0.15);
    e(-18, -17, 4, 3);
    for (const x of [-14, -6, 16, 23]) pata(x, 10, x - 1, 25, 7);
  });
  // Chevrón (Anexo L, P.2): cuadrado blanco con ángulos rojos que apuntan hacia donde sigue el camino.
  lugar("chevron", 256, 128, 128, 128, () => {
    g.fillStyle = BLANCO;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = ROJO;
    for (const x of [6, 66]) {
      g.beginPath();
      for (const [a, b] of [[0, 4], [30, 4], [60, 64], [30, 124], [0, 124], [30, 64]]) g.lineTo(x + a - 4, b);
      g.fill();
    }
  });
  // Panel de aproximación: bandas oblicuas rojas y blancas, que bajan hacia la calzada.
  lugar("panel", 384, 128, 48, 128, (w, h) => {
    g.fillStyle = BLANCO;
    g.fillRect(0, 0, w, h);
    g.fillStyle = ROJO;
    for (let y = -48; y < h; y += 42) {
      g.beginPath();
      for (const [a, b] of [[0, y], [w, y + 48], [w, y + 69], [0, y + 21]]) g.lineTo(a, b);
      g.fill();
    }
  });
  // Colores lisos: los ojos de gato y las bandas de los delineadores.
  for (const [k, c, q] of [["blanco", "#ffffff", 0], ["ojoRojo", "#e01b1b", 1], ["ojoAmarillo", "#ffb400", 2]])
    lugar(k, 440 + q * 16, 132, 12, 12, (w, h) => ((g.fillStyle = c), g.fillRect(0, 0, w, h)));
  const placa = (k, i, texto, chico) =>
    lugar(k, (i % 8) * 128, 256 + (i >> 3) * 64, 128, 64, (w, h) => {
      g.fillStyle = AMARILLO;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = NEGRO;
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.textAlign = "center";
      g.textBaseline = "middle";
      let t = chico ? 28 : 40;
      do g.font = `bold ${t}px ${F}`;
      while (g.measureText(texto).width > w - 20 && --t > 10);
      g.fillText(texto, w / 2, h / 2 + 2);
    });
  let i = 0;
  for (let v = 20; v <= 90; v += 10) placa("v" + v, i++, v + " km/h");
  for (let p = 5; p <= 15; p++) placa("p" + p, i++, p + " %");
  placa("fauna", i++, "FAUNA SILVESTRE", true);
  // Los tablones pintados a mano que avisan el puesto (rutas-vida-lote.js, `venta`).
  for (const [k, a, b, fondo, tinta] of [["salame", "SALAMES", "QUESOS", "#efe8d3", "#a3241d"], ["naranjas", "MIEL PURA", "NARANJAS", "#f3e7b9", "#8a4510"], ["tejidos", "TEJIDOS", "ARTESANÍAS", "#e9e0cd", "#5a2a5c"], ["fruta", "FRUTA", "DE LA CHACRA", "#eef0dc", "#2c6a35"], ["alfajores", "ALFAJORES", "DULCES", "#f1e3c4", "#6e3a1c"], ["tortas", "TORTAS", "FRITAS", "#e6ebee", "#23557f"]]) {
    lugar("aviso-" + k, (i % 8) * 128, 256 + (i >> 3) * 64, 128, 64, (w, h) => {
      g.fillStyle = fondo;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(60,40,20,.18)";
      for (const y of [21, 43]) g.fillRect(0, y, w, 1.5);
      g.fillStyle = tinta;
      g.textAlign = "center";
      g.textBaseline = "middle";
      [[a, 21, 27, -0.03], [b, 47, 22, 0.02]].forEach(([texto, y, t, giro]) => {
        g.save();
        g.translate(w / 2, y);
        g.rotate(giro);
        do g.font = `bold ${t}px "Comic Sans MS", "Segoe Print", ${F}`;
        while (g.measureText(texto).width > w - 12 && --t > 10);
        g.fillText(texto, 0, 0);
        g.restore();
      });
    });
    i++;
  }
  let map = null;
  if (canvas) {
    map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
  }
  return (laminas = { uv, map });
}
/** El material de estas mallas: el liso de world.js (`base`: el charco de las luminarias) más el atlas. */
let deRuta = null;
function materialDe(base) {
  if (deRuta) return deRuta;
  const material = new T.MeshLambertMaterial({ map: atlas().map, vertexColors: true, side: T.DoubleSide });
  // Lámina reflectiva: de noche devuelve la luz de los faros a quien la mira de frente, y más cuanto más cerca.
  // La chapa (uv.x = 2) se ve de los dos lados y no lleva dibujo ni devuelve la luz. Lo impreso, sólo de frente: los dos tableros de un
  // chevrón se cruzan y el dorso de uno asomaba delante del otro.
  material.onBeforeCompile = (s, r) => {
    base?.onBeforeCompile(s, r);
    s.uniforms.rutaNoche = NIGHT;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float rutaNoche;")
      .replace("#include <map_fragment>", "if(vMapUv.x<1.5){\nif(!gl_FrontFacing) discard;\n#include <map_fragment>\n}")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(vMapUv.x<1.5){ float d=length(vViewPosition); totalEmissiveRadiance+=diffuseColor.rgb*rutaNoche*(.02+.75*smoothstep(190.,25.,d)*smoothstep(.25,.8,dot(normalize(vNormal),normalize(vViewPosition)))); }");
  };
  material.customProgramCacheKey = () => "ruta-detalle|" + (base?.customProgramCacheKey() ?? "");
  return (deRuta = material);
}

const CELDA = 64,
  // Hasta dónde se dibuja, en metros, y qué lleva el asfalto: 0, Muy baja; 1, Baja; 2, de Media para arriba.
  ALCANCE = [280, 480, 900],
  vivas = new Set(),
  linear = new Map();
/** El nivel de estos detalles según graficos.js. */
export const nivelDe = (d) => (d.limite <= 340 || d.chico <= 0.4 ? 0 : d.limite <= 560 ? 1 : 2);

/** Lo dibujado de una tesela en una sola malla: lo impreso, con uv del atlas, y la chapa, de color liso (uv.x = 2). */
export class Impreso {
  pos = [];
  nor = [];
  uv = [];
  col = [];
  celdas = new Map();
  // Cuatro vértices ya cargados: sus dos triángulos, a la celda del primero.
  cierra() {
    const n = this.pos.length / 3 - 4,
      k = Math.floor(this.pos[n * 3] / CELDA) + "," + Math.floor(this.pos[n * 3 + 2] / CELDA);
    let c = this.celdas.get(k);
    if (!c) this.celdas.set(k, (c = { x: (Math.floor(this.pos[n * 3] / CELDA) + 0.5) * CELDA, z: (Math.floor(this.pos[n * 3 + 2] / CELDA) + 0.5) * CELDA, i: [] }));
    c.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  quad(a, b, c, d, color) {
    // La normal, de las diagonales: sirve igual si dos puntas coinciden.
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
      m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      L = Math.hypot(...m) || 1;
    let q = linear.get(color);
    if (!q) linear.set(color, (q = new T.Color(color).toArray()));
    for (const p of [a, b, c, d]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(m[0] / L, m[1] / L, m[2] / L);
      this.uv.push(2, 0);
      this.col.push(q[0], q[1], q[2]);
    }
    this.cierra();
  }
  /** Cuadrilátero (o rombo) centrado en (x, y, z) que mira hacia (fx, fz), w × h; vuelta: espejado. */
  cartel(k, x, y, z, fx, fz, w, h, { rombo = false, vuelta = false } = {}) {
    const [a, b, c, d] = atlas().uv[k],
      // La derecha de quien lo mira.
      rx = fz,
      rz = -fx,
      q = rombo ? [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]] : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    for (const n of [0, 1, 2, 3]) {
      const [p, r] = q[n];
      this.pos.push(x + rx * p * w, y + r * h, z + rz * p * w);
      this.nor.push(fx, 0, fz);
      this.uv.push(a + ((vuelta ? -p : p) + 0.5) * (c - a), b + (r + 0.5) * (d - b));
      this.col.push(1, 1, 1);
    }
    this.cierra();
  }
  malla(group, base) {
    if (!this.pos.length) return 0;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(Int8Array.from(this.nor, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.BufferAttribute(Uint8Array.from(this.col, (v) => Math.round(v * 255)), 3, true));
    const celdas = [...this.celdas.values()],
      indice = new T.BufferAttribute(new (this.pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(celdas.flatMap((c) => c.i)), 1);
    indice.setUsage(T.DynamicDrawUsage);
    g.setIndex(indice);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, materialDe(base));
    m.name = "rutas-detalle";
    m.receiveShadow = true;
    m.castShadow = true;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    m.userData.celdas = celdas;
    vivas.add(m);
    group.add(m);
    return indice.count / 3;
  }
}

/** Deja en el índice sólo las celdas a menos de `alcance` de (x, z). */
export function recorta(m, x, z, alcance) {
  const u = m.userData;
  if (u.alcance !== alcance || !(Math.hypot(x - u.x, z - u.z) < 24)) {
    Object.assign(u, { x, z, alcance });
    const I = m.geometry.index;
    let n = 0,
      firma = 0;
    const van = u.celdas.filter((c, k) => Math.hypot(c.x - x, c.z - z) < alcance + CELDA * 0.7 && ((firma = (Math.imul(firma, 31) + k + 1) | 0), true));
    if (firma !== u.firma) {
      u.firma = firma;
      for (const c of van) I.array.set(c.i, n), (n += c.i.length);
      if (n) I.needsUpdate = true;
      m.geometry.setDrawRange(0, n);
    }
  }
  if (!m.geometry.drawRange.count) m.visible = false;
}

// El nivel puesto en el asfalto (RUTA_HUELLA, RUTA_GRIETAS) y en la franja del borde. Sin la definición, esa parte del sombreador no existe.
let puesto = null,
  pedido = null;
const defs = (n) => ({ ...(n > 0 && { RUTA_HUELLA: "" }), ...(n > 1 && { RUTA_GRIETAS: "" }) });
function nivelar(calle, borde, compile) {
  const n = apagado ? 0 : nivelDe(dibujo);
  if (n === puesto) return void (pedido = null);
  const pone = () => {
    puesto = n;
    pedido = null;
    calle.defines = { ...calle.defines };
    delete calle.defines.RUTA_HUELLA;
    delete calle.defines.RUTA_GRIETAS;
    Object.assign(calle.defines, defs(n));
    calle.needsUpdate = true;
    borde.defines = { ...borde.defines, BORDE_RUTA: n > 1 ? "150." : "60." };
    borde.needsUpdate = true;
    borde.visible = n > 0;
  };
  if (puesto === null || !compile) return pone();
  if (pedido === n) return;
  // Cambió la calidad con el juego andando: primero se compila aparte (copias con la misma clave) y después se cambia, sin parar el cuadro.
  pedido = n;
  const g = new T.BufferGeometry();
  for (const [k, d] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]]) g.setAttribute(k, new T.Float32BufferAttribute(new Array(d * 3).fill(0), d));
  const copia = (m, defines) => {
      const c = m.clone();
      c.onBeforeCompile = m.onBeforeCompile;
      c.customProgramCacheKey = m.customProgramCacheKey;
      c.defines = defines;
      const malla = new T.Mesh(g, c);
      malla.receiveShadow = true;
      return malla;
    },
    limpia = { ...calle.defines };
  delete limpia.RUTA_HUELLA;
  delete limpia.RUTA_GRIETAS;
  const grupo = new T.Group();
  grupo.add(copia(calle, { ...limpia, ...defs(n) }));
  if (n) grupo.add(copia(borde, { ...borde.defines, BORDE_RUTA: n > 1 ? "150." : "60." }));
  Promise.resolve(compile(grupo))
    .catch(() => {})
    .then(() => pedido === n && pone())
    .finally(() => (g.dispose(), requestAnimationFrame(() => requestAnimationFrame(() => grupo.children.forEach((m) => m.material.dispose())))));
}
/**
 * El nivel antes de compilar la primera tesela (World.stream). Se ponía recién en el primer cuadro: la calle se compilaba dos veces, y la primera, sin
 * huellas ni grietas, no se dibujaba nunca (es de los programas más lentos: varios segundos).
 */
export const nivelInicial = (calle, borde) => puesto === null && nivelar(calle, borde);
/** En cada cuadro (World.cull): el nivel según la calidad y qué se dibuja alrededor de (x, z). limite: distancia de dibujo de esta cámara. */
export function detalleDeRutas(x, z, limite, calle, borde, compile) {
  nivelar(calle, borde, compile);
  const alcance = ALCANCE[nivelDe(dibujo)] * Math.max(1, limite / (dibujo.limite || limite));
  for (const m of vivas) {
    if (!m.parent || m.parent.userData.dead) vivas.delete(m);
    else recorta(m, x, z, alcance);
  }
}

const azar = (x, z, s = 0) => {
  let h = (Math.imul(Math.round(x * 4), 73856093) ^ Math.imul(Math.round(z * 4), 19349663) ^ Math.imul(s + 1, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const GALVANIZADO = [0xa7adb0, 0x9fa6a9, 0xaeb3b4, 0x989d9e],
  CANO = 0x9ba1a5,
  DORSO = 0x8a9094;

// ?detalle=0 lo apaga todo, para comparar y medir.
const apagado = /[?&]detalle=0/.test(globalThis.location?.search || "");
/** Antes de pavimentar: releva las rutas de la tesela y anota dónde va doble amarilla. Devuelve lo que pide `rutasDetalle`. */
export function* prepararRutas({ roads, piso }) {
  if (apagado) return null;
  const cadenas = yield* relevar(roads, piso);
  sinPaso(cadenas);
  return cadenas;
}

/**
 * Lo dibuja. cadenas: de prepararRutas; suelo(x, z): el terreno dibujado; libre(x, z, pad): sin calzada, casa ni lote;
 * tapado(x, z): lo que ya puso roadside.js; ventas: los puestos de la tesela [{ x, z, vende }]; material: el liso de world.js; defensas: Defensas; bioma: id; seed: de la tesela.
 */
export function* rutasDetalle({ cadenas, suelo, libre, tapado = () => false, agua, inside, material, defensas, group, bioma, seed = 1, ventas = [] }) {
  const n = { barandas: 0, metros: 0, carteles: 0, chevrones: 0, delineadores: 0, cubiertas: 0 };
  if (!cadenas?.length) return n;
  const impreso = new Impreso(),
    metal = impreso,
    puestos = [];
  // Dónde quedó cada cosa, para mirarla (survey/rutas-detalle.mjs): rumbo de quien la tiene adelante, y el eje de la ruta.
  const todo = (globalThis.__rutasDetalle ||= { teselas: 0, lugares: {} }),
    muestra = (que, q, dir, i = 0) => {
      const l = (todo.lugares[que] ??= []);
      if (l.length < 12) l.push([q.x, q.y, q.z, q.dx * dir, q.dz * dir, q.hw, i]);
    };

  // ------------------------------------------------------------------------------ guardarraíles
  const rieles = yield* guardarrailes(cadenas, { suelo, libre, agua, inside });
  // Perfil de la doble onda: [hacia la calzada (-), alto].
  const ONDA = [[0.03, 0.47], [-0.05, 0.53], [-0.05, 0.59], [0.03, 0.645], [-0.05, 0.7], [-0.05, 0.76], [0.03, 0.82]];
  for (const { s, puntos, puntas } of rieles) {
    const P = puntos.map((q) => ({ ...q, k: 1 }));
    // Terminal abatido: la viga baja a tierra en 6 m y se abre de la ruta.
    for (const [si, punta] of puntas.entries()) {
      if (!punta) continue;
      const q = si ? P.at(-1) : P[0],
        r = si ? P.at(-2) : P[1],
        L = Math.hypot(q.x - r.x, q.z - r.z) || 1,
        dx = (q.x - r.x) / L,
        dz = (q.z - r.z) / L;
      for (const [d, a, k] of [[3, 0.15, 0.55], [6, 0.5, -0.05]]) {
        const x = q.x + dx * d + q.nx * a,
          z = q.z + dz * d + q.nz * a,
          p = { x, z, nx: q.nx, nz: q.nz, y: k > 0.5 ? q.y : Math.min(q.y, suelo(x, z) + 0.1), k };
        if (!libre(x, z, 0.4)) break;
        si ? P.push(p) : P.unshift(p);
      }
    }
    n.barandas++;
    muestra("baranda", cadenas.find((c) => c.P[puntos[0].i]?.rail?.[s] && Math.hypot(c.P[puntos[0].i].x - puntos[0].x, c.P[puntos[0].i].z - puntos[0].z) < 9)?.P[puntos[0].i] ?? { ...puntos[0], dx: 0, dz: 1, hw: 3.4 }, 1);
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1],
        b = P[i],
        L = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        suerte = azar(a.x, a.z),
        // Alguna chapa golpeada (hundida hacia afuera) y alguna con óxido.
        golpe = suerte > 0.975 && a.k === 1 && b.k === 1 ? 0.22 : 0,
        color = suerte < 0.03 ? 0x8a6f5a : GALVANIZADO[Math.floor(suerte * 97) % 4],
        R = (q, e, h) => [q.x + q.nx * e, q.y + h * q.k, q.z + q.nz * e],
        tramos = golpe ? [a, { ...a, x: (a.x + b.x) / 2 + a.nx * golpe, z: (a.z + b.z) / 2 + a.nz * golpe, y: (a.y + b.y) / 2 - 0.05 }, b] : [a, b];
      for (let t = 1; t < tramos.length; t++)
        for (let k = 1; k < ONDA.length; k++) {
          const [e0, h0] = ONDA[k - 1],
            [e1, h1] = ONDA[k],
            A = tramos[t - 1],
            B = tramos[t];
          metal.quad(R(A, e0, h0), R(B, e0, h0), R(B, e1, h1), R(A, e1, h1), color);
        }
      n.metros += L;
      if (a.k === 1) {
        // Poste: un perfil C (el alma y las dos alas), clavado en el talud.
        const dx = (b.x - a.x) / L,
          dz = (b.z - a.z) / L,
          Q = (u, e, h) => [a.x + dx * u + a.nx * e, a.y + h, a.z + dz * u + a.nz * e];
        metal.quad(Q(-0.055, 0.05, -0.75), Q(0.055, 0.05, -0.75), Q(0.055, 0.05, 0.78), Q(-0.055, 0.05, 0.78), 0x7b8082);
        metal.quad(Q(-0.055, 0.05, -0.75), Q(-0.055, 0.18, -0.75), Q(-0.055, 0.18, 0.78), Q(-0.055, 0.05, 0.78), 0x696e70);
        metal.quad(Q(0.055, 0.05, -0.75), Q(0.055, 0.18, -0.75), Q(0.055, 0.18, 0.78), Q(0.055, 0.05, 0.78), 0x74797b);
        // Ojo de gato en el valle de la onda, uno cada dos postes: blanco para el que lo lleva a la derecha, rojo al otro.
        if (i % 2)
          for (const f of [1, -1]) impreso.cartel(f * s > 0 ? "blanco" : "ojoRojo", a.x + dx * f * -0.06 - a.nx * 0.035, a.y + 0.645, a.z + dz * f * -0.06 - a.nz * 0.035, -dx * f, -dz * f, 0.07, 0.06);
      }
      if (a.k > 0 && b.k > 0) defensas.add(a.x + a.nx * 0.03, a.z + a.nz * 0.03, b.x + b.nx * 0.03, b.z + b.nz * 0.03, 0.08, (a.y + b.y) / 2);
      if ((i & 31) === 31) yield true;
    }
  }

  // ------------------------------------------------------------------------------ postes y carteles
  const cano = (x, z, y0, y1, r = 0.035) => {
    for (const [a, b] of [[1, 0], [0, 1]]) metal.quad([x - a * r, y0, z - b * r], [x + a * r, y0, z + b * r], [x + a * r, y1, z + b * r], [x - a * r, y1, z - b * r], CANO);
  };
  // Lugar del cartel que lee quien va en `dir`: a su derecha, corrido de a 4 m para atrás si no entra.
  const lugar = (c, i, dir, lejos = 34) => {
    for (let k = 0; k < 8; k++) {
      const q = c.P[i - dir * k];
      if (!q) return null;
      if (q.seg.bridge) continue;
      const nx = -dir * q.dz,
        nz = dir * q.dx,
        borde = dir > 0 ? q.der : q.izq;
      for (const o of [2.4, 1.75]) {
        const x = q.x + nx * (q.hw + o),
          z = q.z + nz * (q.hw + o),
          y = suelo(x, z);
        if (Math.abs(y - borde) > (o < 2 ? 1.6 : 0.9) || !inside(x, z) || !libre(x, z, 0.9) || tapado(x, z)) continue;
        if (puestos.some((p) => Math.hypot(p[0] - x, p[1] - z) < lejos && p[2] * (q.dx * dir) + p[3] * (q.dz * dir) > 0)) continue;
        return { x, z, y, base: Math.max(y, borde - 0.4), fx: -q.dx * dir, fz: -q.dz * dir };
      }
    }
    return null;
  };
  // Rombo de 0,9 m de diagonal grande con su placa abajo.
  const prevencion = (p, k, placa, vuelta) => {
    const D = 1.15,
      h = p.base + (placa ? 2.35 : 2.15),
      { fx, fz } = p,
      cara = 0.045,
      dorso = (x, y, z, w, alto, rombo) => {
        const rx = fz * w * 0.5,
          rz = -fx * w * 0.5,
          a = alto / 2,
          q = rombo ? [[0, -a], [1, 0], [0, a], [-1, 0]] : [[-1, -a], [1, -a], [1, a], [-1, a]];
        metal.quad(...q.map(([u, v]) => [x + rx * u, y + v, z + rz * u]), DORSO);
      };
    cano(p.x, p.z, p.y - 0.3, h + D * 0.4);
    const x = p.x + fx * cara,
      z = p.z + fz * cara;
    impreso.cartel(k, x, h, z, fx, fz, D, D, { rombo: true, vuelta });
    dorso(x - fx * 0.012, h, z - fz * 0.012, D, D, true);
    if (placa) {
      impreso.cartel(placa, x, h - D / 2 - 0.16, z, fx, fz, 0.7, 0.35);
      dorso(x - fx * 0.012, h - D / 2 - 0.16, z - fz * 0.012, 0.7, 0.35);
    }
    defensas.add(p.x, p.z, p.x, p.z, 0.06, p.y + 0.3);
    puestos.push([p.x, p.z, -fx, -fz]);
    n.carteles++;
  };
  for (const c of cadenas) {
    const { P } = c;
    for (const q of carteles(c)) {
      const p = lugar(c, q.i, q.dir);
      if (!p) continue;
      const placa = q.que === "pendiente" ? "p" + q.pct : q.v ? "v" + Math.min(90, q.v) : null;
      prevencion(p, q.que, placa, q.s < 0);
      muestra(q.que, P[q.i], q.dir);
    }
    yield true;
    // Chevrones: dos tableros espalda con espalda, uno para cada mano.
    for (const q of chevrones(c)) {
      const m = P[q.i],
        nx = -q.s * m.dz,
        nz = q.s * m.dx,
        borde = q.s > 0 ? m.der : m.izq;
      for (const o of [2.1, 1.65]) {
        const x = m.x + nx * (m.hw + o),
          z = m.z + nz * (m.hw + o),
          y = suelo(x, z);
        if (!inside(x, z) || !libre(x, z, 0.7) || borde - y > 3 || y - borde > 1.2 || tapado(x, z)) continue;
        if (puestos.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.5)) continue;
        const h = Math.max(y, borde - 0.2) + 1.42;
        // La estaca llega al talud; si queda muy abajo, va contra el guardarraíl.
        cano(x, z, Math.max(y - 0.3, borde - 1.6), h + 0.3);
        for (const f of c.oneway ? [1] : [1, -1]) {
          // De frente a quien entra a la curva: girado hacia adentro, que lo ve venir de lejos.
          const a = -m.dx * f - nx * 0.35,
            b = -m.dz * f - nz * 0.35,
            L = Math.hypot(a, b);
          impreso.cartel("chevron", x + (a / L) * 0.05, h, z + (b / L) * 0.05, a / L, b / L, 0.62, 0.62, { vuelta: q.gira * f < 0 });
          if (c.oneway) metal.quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (a / L) * 0.04 + (b / L) * u * 0.31, h + v * 0.31, z + (b / L) * 0.04 - (a / L) * u * 0.31]), DORSO);
        }
        defensas.add(x, z, x, z, 0.05, Math.max(y, borde - 0.3));
        (m.chevron ??= {})[q.s] = true;
        n.chevrones++;
        if (!P[q.i - 9]?.visto) muestra("chevron", m, 1), (m.visto = true);
        break;
      }
    }
    yield true;
    // Delineadores: en las curvas sin guardarraíl ni chevrones, un poste blanco cada 24 m de los dos lados.
    for (const q of c.curvas)
      for (const s of c.oneway ? [1] : [1, -1])
        for (let i = q.a; i <= q.b; i += 6) {
          const m = P[i];
          if (m.seg.bridge || m.seg.dirt || [-3, -2, -1, 0, 1, 2, 3].some((k) => P[i + k]?.rail?.[s] || P[i + k]?.chevron?.[s])) continue;
          const nx = -s * m.dz,
            nz = s * m.dx,
            x = m.x + nx * (m.hw + 1.5),
            z = m.z + nz * (m.hw + 1.5),
            y = suelo(x, z);
          if (Math.abs(y - (s > 0 ? m.der : m.izq)) > 0.8 || !inside(x, z) || !libre(x, z, 0.8) || tapado(x, z)) continue;
          for (const [r, h0, h1, col] of [[0.055, -0.2, 0.95, 0xe9e9e4], [0.058, 0.68, 0.84, 0x1b1b1b]])
            for (const [a, b] of [[m.dx, m.dz], [nx, nz]]) metal.quad([x - a * r, y + h0, z - b * r], [x + a * r, y + h0, z + b * r], [x + a * r, y + h1, z + b * r], [x - a * r, y + h1, z - b * r], col);
          for (const f of [1, -1]) impreso.cartel(f * s > 0 ? "ojoAmarillo" : "ojoRojo", x - m.dx * f * 0.075, y + 0.76, z - m.dz * f * 0.075, -m.dx * f, -m.dz * f, 0.09, 0.11);
          if (!n.delineadores++) muestra("delineador", m, 1);
        }
    // Paneles a rayas en las cuatro puntas de cada puente.
    for (let i = 1; i < P.length; i++) {
      const aca = !!P[i].seg.bridge,
        antes = !!P[i - 1].seg.bridge;
      if (aca === antes) continue;
      const m = aca ? P[i - 1] : P[i],
        dir = aca ? 1 : -1;
      if (c.oneway && dir < 0) continue;
      if (inside(m.x, m.z)) muestra("panel", m, dir);
      for (const s of [1, -1]) {
        const o = s * dir * (m.hw + 0.55),
          x = m.x - o * m.dz,
          z = m.z + o * m.dx,
          y = s * dir > 0 ? m.der : m.izq,
          fx = -m.dx * dir,
          fz = -m.dz * dir;
        if (!inside(x, z) || !libre(x, z, 0.2)) continue;
        cano(x, z, y - 0.6, y + 1.35);
        impreso.cartel("panel", x + fx * 0.05, y + 0.95, z + fz * 0.05, fx, fz, 0.3, 0.8, { vuelta: s > 0 });
        metal.quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + fx * 0.04 + fz * u * 0.15, y + 0.95 + v * 0.4, z + fz * 0.04 - fx * u * 0.15]), DORSO);
        n.carteles++;
      }
    }
    yield true;
  }

  // Un tablón sobre dos estacas 130 m antes de cada puesto, para cada mano.
  for (const v of ventas) {
    let mejor = null,
      d = 30;
    for (const c of cadenas)
      c.P.forEach((q, i) => {
        const e = Math.hypot(q.x - v.x, q.z - v.z);
        if (e < d) (d = e), (mejor = { c, i });
      });
    if (!mejor) continue;
    for (const dir of mejor.c.oneway ? [1] : [1, -1]) {
      const p = lugar(mejor.c, mejor.i - dir * 33, dir, 14);
      if (!p) continue;
      const rx = p.fz,
        rz = -p.fx,
        h = p.base + 0.82;
      for (const s of [-1, 1]) metal.quad(...[[-0.03, p.y - 0.2], [0.03, p.y - 0.2], [0.03, h + 0.36], [-0.03, h + 0.36]].map(([u, y]) => [p.x + rx * (s * 0.45 + u), y, p.z + rz * (s * 0.45 + u)]), 0x6a4c32);
      metal.quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [p.x + p.fx * 0.02 + rx * u * 0.6, h + w * 0.3, p.z + p.fz * 0.02 + rz * u * 0.6]), 0x7a5636);
      impreso.cartel("aviso-" + v.vende, p.x + p.fx * 0.035, h, p.z + p.fz * 0.035, p.fx, p.fz, 1.2, 0.6);
      puestos.push([p.x, p.z, -p.fx, -p.fz]);
      muestra("puesto", { ...p, dx: -p.fx, dz: -p.fz, hw: 0 }, 1);
    }
  }

  // ------------------------------------------------------------------------------ fauna y cubiertas
  const lista = FAUNA[bioma],
    largas = cadenas.filter((c) => c.P.length > 100 && c.kind !== "tertiary");
  if (lista && largas.length) {
    const c = largas[Math.floor(azar(seed, 7) * largas.length)],
      dir = c.oneway || azar(seed, 11) < 0.5 ? 1 : -1;
    // Uno cada dos teselas, más o menos cada 4 km.
    if (azar(seed, 3) < 0.55) {
      const p = lugar(c, Math.floor(c.P.length * (0.25 + azar(seed, 5) * 0.5)), dir, 60);
      if (p) prevencion(p, lista[Math.floor(azar(seed, 13) * lista.length)], "fauna"), muestra("fauna", { ...p, dx: -p.fx, dz: -p.fz, hw: 0 }, 1);
    }
  }
  for (const c of cadenas) {
    if (c.kind === "tertiary") continue;
    for (let i = 0; i < c.P.length; i += 5) {
      const q = c.P[i],
        r = azar(q.x, q.z, 5);
      if (r > (c.kind === "trunk" ? 0.05 : 0.022) || q.seg.bridge || q.seg.dirt) continue;
      const s = c.oneway || r * 1000 % 1 < 0.5 ? 1 : -1,
        o = q.hw + 0.5 + ((r * 7919) % 1) * 1.1,
        x = q.x - s * q.dz * o,
        z = q.z + s * q.dx * o;
      if (!inside(x, z) || !libre(x, z, 0.3)) continue;
      // Una banda de rodamiento de camión: tira arqueada y torcida, con el dibujo en otro tono.
      const giro = ((r * 104729) % 1) * 6.28,
        gx = Math.cos(giro),
        gz = Math.sin(giro),
        largo = 0.5 + ((r * 3571) % 1) * 0.9,
        ancho = 0.11,
        G = 4,
        pt = (k, e) => {
          const t = k / G - 0.5,
            a = x + gx * t * largo - gz * (e * ancho + t * t * 0.35),
            b = z + gz * t * largo + gx * (e * ancho + t * t * 0.35);
          return [a, suelo(a, b) + 0.05 + 0.09 * Math.abs(t) * 2 + (e > 0 ? 0.03 : 0), b];
        };
      for (let k = 0; k < G; k++) metal.quad(pt(k, -1), pt(k + 1, -1), pt(k + 1, 1), pt(k, 1), k % 2 ? 0x23221f : 0x2d2b28);
      n.cubiertas++;
      muestra("cubierta", q, s);
    }
  }
  n.triangulos = impreso.malla(group, material);
  todo.teselas++;
  for (const [k, v] of Object.entries(n)) todo[k] = (todo[k] || 0) + Math.round(v);
  return n;
}

// ------------------------------------------------------------------------------------------ asfalto y borde
/** Si el tramo lleva el asfalto de ruta (huellas y grietas selladas): el de campo, de asfalto. */
export const sobreAsfalto = (seg, kind) => !apagado && seg.campo > 0.5 && !seg.ring && !seg.dirt && (kind === "trunk" || kind === "primary" || kind === "secondary" || kind === "tertiary" || (kind === "motorway" && !seg.ramp));
/**
 * El trozo de calzada de t a end con uv: x, en carriles desde el borde izquierdo (0 a n); y, 11 + metros a lo largo, que
 * vuelven a empezar cada 30 m (el sombreador de la calle toma de 50 en adelante como hormigón).
 */
sobreAsfalto.pone = (lote, pt, t, end, w, n, color = 0x454950) => {
  const a = t - 0.45,
    b = end + 0.45,
    s0 = 11.5 + (t % 30) - 0.45,
    s1 = s0 + b - a,
    p = [pt(a, -w / 2, 0), pt(b, -w / 2, 0), pt(b, w / 2, 0), pt(a, w / 2, 0)];
  lote.tri(p[0], p[1], p[2], color, [0, s0, 0, s1, n, s1]);
  lote.tri(p[0], p[2], p[3], color, [0, s0, n, s1, n, s0]);
};
// Dentro de la rama de asfalto de roadMat (world.js), con `c` el color, `patchM` el bacheo. Por zonas largas la huella está
// exudada (brea, más oscura) o pulida (más clara); en el eje de cada carril, la raya de aceite. Y las grietas selladas con brea.
export const huellaDeRuta = `
#ifdef RUTA_HUELLA
   float eje=abs(fract(roadUV.x)-.5)*3.5, zona=roadNoise(worldXZ/83.+9.), manchon=roadNoise(worldXZ/4.7+21.);
   float huella=exp(-pow((eje-.86)/.3,2.));
   c*=1.+huella*(mix(-.24,.13,smoothstep(.38,.62,zona))*(.6+.6*manchon))-.09*exp(-pow(eje/.26,2.));
#ifdef RUTA_GRIETAS
   float s=roadUV.y-11.5, paso=floor(s/6.), px=max(fwidth(s),.004);
   float vieja=smoothstep(.36,.5,roadNoise(worldXZ/61.+40.));
   if(vieja>0.&&px<.22){
     float tr=abs(s-(paso+.5)*6.-(roadHash(vec2(paso,3.))-.5)*3.-(roadNoise(worldXZ*.8)-.5)*1.5-(roadNoise(worldXZ*3.1)-.5)*.3);
     // Cada carril la suya: con el mismo dibujo salían dos rayas espejadas a los lados del eje.
     float carril=floor(roadUV.x);
     float lo=abs(eje-1.3-(roadNoise(worldXZ*.45+7.+carril*31.)-.5)*.7-(roadNoise(worldXZ*2.7)-.5)*.16);
     float hay=step(.35,roadHash(vec2(paso,8.)))*smoothstep(.42,.5,roadNoise(worldXZ/9.+paso));
     float sella=max((1.-smoothstep(.014,.02+px,tr))*hay,(1.-smoothstep(.012,.018+px,lo))*smoothstep(.64,.7,roadNoise(worldXZ/11.+70.+carril*23.)));
     c*=1.-.55*sella*vieja*min(1.,.03/px)*(1.-patchM);
   }
#endif
#endif
`;

/**
 * Franja a caballo del borde: uv.x, metros desde el borde (negativo, sobre el asfalto); uv.y como la banquina de roadside.js. suave: la ruta con banquina
 * pavimentada (la línea a 0,6 m del borde), más nueva y mejor cuidada, se muerde menos; va en 0,08 más de uv.y.
 */
export function bordeGastado(lote, pt, t, end, lado, w, color, suave = false) {
  if (apagado) return;
  const A = 0.55,
    B = 0.6,
    v = suave ? 1.08 : 1,
    e = (tt, o, h) => pt(tt, lado * (w / 2 + o), h),
    p = [e(t, -A, 0.012), e(end, -A, 0.012), e(end, B, 0.02), e(t, B, 0.02)];
  lote.tri(p[0], p[1], p[2], color, [-A, v, -A, v, B, v + 0.2]);
  lote.tri(p[0], p[2], p[3], color, [-A, v, B, v + 0.2, B, v + 0.2]);
}
/**
 * Tierra arrastrada sobre el asfalto donde sale un camino: un abanico de radio `r` a lo ancho del camino, con centro en el borde de
 * la ruta (de `ancho` m). t: la punta del camino, afuera: hacia dónde sigue. uv.y < 0,97 la distingue del borde; uv.x, 0 en el
 * medio y 1 donde se termina.
 */
export function arrastre(lote, pt, t, afuera, ancho, w, color) {
  const c = t + afuera * ancho * 0.22,
    q = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k * Math.PI) / 5;
    q.push(pt(c + Math.cos(a) * ancho * 0.62, Math.sin(a) * (w * 0.6 + 2.6), 0.022));
  }
  for (let k = 0; k < 10; k++) lote.tri(pt(c, 0, 0.022), q[k], q[k + 1], color, [0, 0.95, 1, 0.95, 1, 0.95]);
}
/** El material del borde: el de la calle, que se deshace en mordidas, ripio suelto y arena. `m`: una copia de `base`. */
export function materialBorde(m, base) {
  m.name = "";
  blando(m); // se mezcla con el asfalto y con la banquina
  // Menos que la pintura: la línea blanca va arriba (con el corrimiento de `encima` la tapaba de lejos, a pedazos).
  m.polygonOffsetFactor = -1.3;
  m.polygonOffsetUnits = -3;
  m.defines = { ...m.defines, BORDE_RUTA: "150." };
  m.onBeforeCompile = (shader) => {
    base.onBeforeCompile(shader);
    const de = "#include <color_fragment>\n";
    if (!shader.fragmentShader.includes(de)) return console.warn("rutas-detalle: falta el ancla del borde");
    shader.fragmentShader = shader.fragmentShader.replace(
      de,
      `#include <color_fragment>
 { float lejosB=length(cameraPosition.xz-worldXZ);
   float pxB=length(fwidth(worldXZ)),tapaB;
   float tramo=smoothstep(.34,.66,roadNoise(worldXZ/17.+5.));
   float n=roadNoise(worldXZ/1.15)*.55+roadNoise(worldXZ/.34+9.)*.3+roadNoise(worldXZ/.09)*.15;
   // Adentro: la mordida, más honda en los tramos rotos. Donde no está rota, igual le entra un dedo de tierra: el borde de una ruta nunca es una regla.
   float cuidado=step(.04,roadUV.y-1.-(roadUV.x+.55)*.174);
   float mordida=max(0.,n-.36)*(.2+.75*tramo)+.24*tramo*smoothstep(.5,.72,roadNoise(worldXZ/1.9+60.));
   mordida=min(.045+mordida*mix(1.,.38,cuidado),.42); // 4 cm siempre: justo en el canto asomaba un hilo de pasto
   // Más adentro, una película que se afina: el polvo queda en los poros del asfalto y el grano asoma.
   float alcance=(.1+.6*smoothstep(.35,.7,roadNoise(worldXZ/4.3+31.)*.7+roadNoise(worldXZ/.8+13.)*.3))*mix(1.,.6,cuidado);
   float pelicula=clamp(1.+(roadUV.x+mordida)/alcance,0.,1.)*smoothstep(-.55,-.42,roadUV.x);
   pelicula*=pelicula*clamp(1.45-.75*dot(texture2D(asphaltColor,worldXZ/1.1).rgb,vec3(.333))/.227-.5*roadNoise(worldXZ/.05),0.,1.)*.8;
   // Piedritas de 5 a 15 mm, cada una con su lugar, su giro y su tono, y más ralas hacia adentro: redondas y parejas parecían lentejas.
   vec2 gq=worldXZ*32.,gc=floor(gq),go=fract(gq)-.5-(vec2(roadHash(gc+3.1),roadHash(gc+7.7))-.5)*.4;
   float ga=6.28*roadHash(gc+5.9),gr=.1+.17*roadHash(gc+11.3)*roadHash(gc+2.3);
   go=mat2(cos(ga),sin(ga),-sin(ga),cos(ga))*go; go.x*=1.3+.9*roadHash(gc+8.1); go.y+=.35*abs(go.x);
   float suelta=roadHash(gc),cerca=clamp(1.+(roadUV.x+mordida)/.38,0.,1.);
   float piedra=step(1.-.2*cerca*cerca*(.35+tramo)*mix(1.,.5,cuidado),suelta)*(1.-smoothstep(gr*.8,gr+24.*pxB,length(go)+.09*(roadNoise(gq*3.7)-.5)))*(1.-smoothstep(7.,15.,lejosB))*step(roadUV.x,0.)*step(.97,roadUV.y);
   diffuseColor.rgb*=mix(1.,.6+.8*roadHash(gc+17.),piedra);
   if(roadUV.y<.97) tapaB=smoothstep(0.,.22,n+.12+.25*tramo-roadUV.x*1.05)*smoothstep(-.06,.08,n+roadUV.x*.4-.34);
   else if(roadUV.x<0.) tapaB=max(max(smoothstep(-.015-pxB,.035+pxB,mordida+roadUV.x),pelicula),piedra*.9);
   else tapaB=1.-smoothstep(.06+.5*n,.24+.62*n,roadUV.x);
   tapaB*=1.-smoothstep(BORDE_RUTA*.7,BORDE_RUTA,lejosB);
   if(tapaB<.02) discard;
   diffuseColor.a=tapaB;
 }
`,
    );
  };
  m.customProgramCacheKey = () => "borde-ruta|" + base.customProgramCacheKey();
  return m;
}
