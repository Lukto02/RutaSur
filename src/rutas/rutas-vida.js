// Los modelos de las rutas con vida, armados por código: paradores con parrilla, puestos, altares, garitas y el aviso de
// animales (lotes en rutas-vida-lote.js) y los animales (lógica en animales.js). Geometrías y materiales compartidos entre
// teselas (userData.shared): cada lote son dos o tres mallas, más los camiones, que son los del tránsito (trucks.js).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NIGHT, parkedMeshes } from "../vehiculos/models.js";
import { truckColor } from "../vehiculos/trucks.js";
import { closest } from "../fisica/physics.js";
import { ORDEN_PLAYA } from "../terreno/mezcla-suelo.js";
import { alturaLote, CASA, MESAS, PARRILLA, PLAZAS, TOTEM } from "./rutas-vida-lote.js";
import { ESPECIES } from "./animales.js";
import { cuerpoFino, mallaAnimal, pelaje, sombraAnimal, vestirMalla } from "./animales-cuerpos.js";
export { gather, placeCostados, avoided } from "./rutas-vida-lote.js";

// ------------------------------------------------------------------------------------------ carteles
// Un solo lienzo para todos los carteles del país. Nombres inventados.
const PARADORES = [
  ["PARRILLA LO DE CHACHO", "#a3241d", "#fff3dc"],
  ["PARADOR LA ÚLTIMA LEGUA", "#1f4f3a", "#f6e7b8"],
  ["PARRILLA DOÑA ÑATA", "#f2c21a", "#7a1712"],
  ["EL DESCANSO DEL RAMAL", "#233f6b", "#ffffff"],
];
const PUESTOS = {
  salame: ["SALAME Y QUESOS", "de campo"],
  naranjas: ["NARANJAS · MIEL", "recién cosechadas"],
  tejidos: ["ARTESANÍAS · TEJIDOS", "lana de llama y barro"],
  fruta: ["FRUTA DE LA CHACRA", "peras · manzanas · uvas"],
  alfajores: ["ALFAJORES · DULCES", "caseros de las sierras"],
  tortas: ["TORTAS FRITAS", "pan casero · agua caliente"],
};
const F = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif';
let atlas = null;
function carteles() {
  if (atlas) return atlas;
  const W = 1024,
    H = 1024,
    canvas = globalThis.document?.createElement("canvas"),
    uv = {};
  if (canvas) canvas.width = canvas.height = W;
  const g = canvas?.getContext("2d");
  let x = 0,
    y = 0,
    row = 0;
  const lugar = (key, w, h, draw) => {
    if (x + w > W) (x = 0), (y += row + 4), (row = 0);
    if (g) {
      g.save();
      g.translate(x, y);
      g.textAlign = "center";
      g.textBaseline = "middle";
      draw(w, h);
      g.restore();
    }
    // Medio píxel adentro: sin el borde del vecino.
    uv[key] = [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
    x += w + 4;
    row = Math.max(row, h);
  };
  const fondo = (w, h, color) => ((g.fillStyle = color), g.fillRect(0, 0, w, h));
  const texto = (s, cx, cy, max, size, color, estilo = "bold") => {
    let n = size;
    do g.font = `${estilo} ${n}px ${F}`;
    while (g.measureText(s).width > max && --n > 8);
    g.fillStyle = color;
    g.fillText(s, cx, cy);
  };
  PARADORES.forEach(([name, a, b], k) => {
    lugar("frente" + k, 500, 74, (w, h) => {
      fondo(w, h, a);
      g.strokeStyle = b;
      g.lineWidth = 3;
      g.strokeRect(5, 5, w - 10, h - 10);
      texto(name, w / 2, h / 2 + 2, w - 40, 46, b);
    });
  });
  PARADORES.forEach(([name, a, b], k) => {
    lugar("totem" + k, 244, 300, (w, h) => {
      fondo(w, h, a);
      // El nombre en dos renglones: PARRILLA / LO DE CHACHO, EL DESCANSO / DEL RAMAL.
      const [, uno, ...resto] = name.match(/^(\S{4,}|\S+ \S+) (.+)$/);
      texto(uno, w / 2, 40, w - 24, 44, b);
      texto(resto.join(" "), w / 2, 90, w - 24, 40, b);
      g.fillStyle = b;
      g.fillRect(16, 122, w - 32, 4);
      texto("ASADO · MINUTAS", w / 2, 156, w - 30, 30, b);
      texto("CAMIONES", w / 2, 200, w - 30, 38, b);
      texto("BAÑOS · DUCHAS", w / 2, 242, w - 30, 28, b);
      texto("ABIERTO", w / 2, 278, w - 30, 22, b);
    });
  });
  for (const [k, [a, b]] of Object.entries(PUESTOS))
    lugar("puesto-" + k, 334, 100, (w, h) => {
      fondo(w, h, "#f4ecd2");
      texto(a, w / 2, 40, w - 20, 46, "#a3241d");
      texto(b, w / 2, 80, w - 30, 26, "#26323a", "italic");
    });
  for (const [k, s, a, b] of [["gauchito", "GAUCHITO GIL", "#b3121a", "#ffffff"], ["difunta", "DIFUNTA CORREA", "#f3f3ee", "#24427a"]])
    lugar(k, 250, 46, (w, h) => (fondo(w, h, a), texto(s, w / 2, h / 2 + 2, w - 16, 34, b)));
  lugar("pizarra", 120, 150, (w, h) => {
    fondo(w, h, "#1f2925");
    ["HOY", "Vacío", "Choripán", "Locro", "Flan"].forEach((s, k) => texto(s, w / 2, 20 + k * 28, w - 12, k ? 24 : 26, k ? "#eef0e6" : "#f2c21a"));
  });
  lugar("parada", 120, 150, (w, h) => {
    fondo(w, h, "#1c4f9c");
    g.fillStyle = "#fff";
    g.fillRect(24, 26, 72, 58);
    g.fillStyle = "#1c4f9c";
    g.fillRect(32, 34, 56, 24);
    g.fillRect(34, 72, 12, 7);
    g.fillRect(74, 72, 12, 7);
    g.fillStyle = "#fff";
    g.fillRect(30, 84, 14, 9);
    g.fillRect(76, 84, 14, 9);
    texto("PARADA", w / 2, 120, w - 14, 32, "#ffffff");
  });
  lugar("sueltos", 250, 60, (w, h) => {
    fondo(w, h, "#f3c313");
    g.strokeStyle = "#141414";
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    texto("ANIMALES SUELTOS", w / 2, h / 2 + 2, w - 24, 32, "#141414");
  });
  // Rombo amarillo con la silueta: vaca, oveja o llama.
  for (const k of ["vaca", "oveja", "llama"])
    lugar("aviso-" + k, 200, 200, (w, h) => {
      fondo(w, h, "#f3c313");
      g.translate(w / 2, h / 2);
      g.rotate(Math.PI / 4); // el tablero está girado: el dibujo, derecho
      g.fillStyle = "#141414";
      const e = (a, b, c, d, r = 0) => (g.beginPath(), g.ellipse(a, b, c, d, r, 0, 7), g.fill());
      const p = (a, b, c, d) => g.fillRect(a, b, c, d);
      const alto = k === "llama" ? 30 : k === "oveja" ? 18 : 25;
      k === "oveja" ? [-24, -8, 8, 22].forEach((q, n) => e(q, -6 + (n % 2) * -5, 17, 16)) : e(0, -6, 34, 17);
      for (const q of [-28, -17, 14, 25]) p(q, 0, 7, alto + 12);
      if (k === "llama") p(-38, -50, 13, 48), e(-42, -50, 15, 8), p(-38, -66, 5, 14);
      else e(-42, k === "vaca" ? -14 : -12, 17, 10, -0.5);
      if (k === "vaca") p(33, -16, 4, 30), p(-46, -30, 4, 12);
    });
  lugar("blanco", 8, 8, (w, h) => fondo(w, h, "#ffffff"));
  let map = null;
  if (canvas) {
    map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
  }
  const material = new T.MeshLambertMaterial({ map });
  // De noche, los del parador y el puesto con su lamparita; el aviso, como si le diera el faro.
  material.onBeforeCompile = (s) => {
    s.uniforms.vidaNoche = NIGHT;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float vidaNoche;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.04 + 0.42 * vidaNoche);");
  };
  material.customProgramCacheKey = () => "vida-carteles";
  return (atlas = { uv, material });
}

// La pintura de todo lo demás: color por vértice y `luz`, cuánto brilla con su propio color de noche (sin luces de verdad,
// como el galpón de taller.js): 0,2 a 0,6 lo que alumbra un tubo; más de 1, la lamparita o la brasa.
let pintura = null;
function pintado() {
  if (pintura) return pintura;
  pintura = new T.MeshLambertMaterial({ vertexColors: true });
  pintura.onBeforeCompile = (s) => {
    s.uniforms.vidaNoche = NIGHT;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float luz;\nvarying float vLuz;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLuz = luz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLuz;\nuniform float vidaNoche;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * vLuz * (0.08 + 0.92 * vidaNoche);");
  };
  pintura.customProgramCacheKey = () => "vida-pintura";
  return pintura;
}

// ------------------------------------------------------------------------------------------ piezas
class Piezas {
  solid = [];
  signs = [];
  color = new T.Color();
  add(geo, hex, luz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      n = g.attributes.position.count,
      col = new Float32Array(n * 3);
    this.color.set(hex);
    for (let i = 0; i < n; i++) this.color.toArray(col, i * 3);
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    const l = new Float32Array(n),
      p = g.attributes.position;
    for (let i = 0; i < n; i++) l[i] = typeof luz === "function" ? luz(p.getX(i), p.getY(i), p.getZ(i)) : luz;
    g.setAttribute("luz", new T.BufferAttribute(l, 1));
    g.deleteAttribute("uv");
    this.solid.push(g);
  }
  // x, z: centro; y: base. rz, rx, ry: giros (rad) alrededor del centro de la pieza.
  box(x, y, z, w, h, d, hex, luz, [rx = 0, ry = 0, rz = 0] = []) {
    const g = new T.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    this.add(g.translate(x, y + h / 2, z), hex, luz);
  }
  cyl(x, y, z, r, h, hex, luz, n = 8, r2 = r) {
    this.add(new T.CylinderGeometry(r2, r, h, n).translate(x, y + h / 2, z), hex, luz);
  }
  // Caño entre dos puntos.
  bar(a, b, r, hex, luz, n = 5) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      d = B.clone().sub(A),
      g = new T.CylinderGeometry(r, r, d.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    this.add(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex, luz);
  }
  ball(x, y, z, r, hex, luz, det = 0) {
    this.add(new T.IcosahedronGeometry(r, det).translate(x, y, z), hex, luz);
  }
  // Un trapo que cuelga de (x, y, z) hacia +x: w de largo, alto de caída, con onda; n tramos.
  pano(x, y, z, w, alto, hex, fase = 0, n = 6) {
    const g = new T.PlaneGeometry(w, alto, n, 1).translate(w / 2, -alto / 2, 0),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w,
        borde = p.getY(i) < -alto / 2;
      p.setXYZ(i, p.getX(i) * (0.94 - 0.03 * (fase % 3)), p.getY(i) - 0.16 * alto * u * u + (borde && i % 2 && u > 0.6 ? 0.05 * alto : 0), 0.13 * w * u * Math.sin(7.5 * u + fase * 1.7 + (borde ? 0.5 : 0)));
    }
    // De los dos lados.
    const dos = g.clone();
    dos.setIndex([...g.index.array].reverse());
    for (const q of [g, dos]) {
      q.computeVertexNormals();
      this.add(q.translate(x, y, z), hex, 0.12);
    }
  }
  // Tablero impreso de w × h con el centro en (x, y, z), mirando hacia `ry` (0: +z del lote, π/2: +x); rz: girado.
  sign(key, x, y, z, w, h, ry = 0, rz = 0) {
    const g = new T.PlaneGeometry(w, h),
      [a, b, c, d] = carteles().uv[key],
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, a + u.getX(i) * (c - a), b + u.getY(i) * (d - b));
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    this.signs.push(g.translate(x, y, z).toNonIndexed());
  }
}
const CREMA = 0xe6dcc3,
  LADRILLO = 0x9c4f36,
  CHAPA = 0x8d979c,
  MADERA = 0x7a5636,
  OSCURO = 0x2a2f33,
  LAMPARA = 0xffe2a8;

function parador(P, { nombre, lejos }) {
  const { x, z, w, d, h, galeria } = CASA,
    fz = z + d / 2,
    borde = fz + galeria,
    pared = nombre % 2 ? 0xdfe3dc : CREMA,
    // Lo de abajo de la galería, alumbrado; hacia afuera se apaga.
    adentro = (X, Y, Z) => (Z > fz - 0.2 ? 0.5 : 0.04);
  P.box(x, -0.5, z, w, 0.62, d, 0x8a857b);
  P.box(x, 0.1, z, w, h - 0.1, d, pared, adentro);
  P.box(x, 0.1, z, w + 0.06, 0.95, d + 0.06, LADRILLO, adentro);
  // Techo de chapa a dos aguas bajas y el de la galería, que cae para el frente.
  for (const s of [-1, 1]) P.box(x, h + 0.32, z + (s * d) / 4, w + 0.7, 0.1, d / 2 + 0.45, CHAPA, 0, [s * 0.17]);
  for (const s of [-1, 1]) P.add(new T.CylinderGeometry(0.75, 0.75, 0.12, 3).scale(d / 1.3, 1, 0.9).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(x + s * (w / 2 - 0.06), h + 0.3, z), pared);
  P.box(x, h - 0.32, fz + galeria / 2, w + 0.6, 0.09, galeria + 0.35, 0xa5adb0, 0.35, [0.1]);
  P.box(x, -0.5, fz + galeria / 2, w + 0.2, 0.6, galeria, 0xa39a8a, 0.34);
  // Tablero con el nombre sobre la galería.
  P.box(x, h - 0.28, borde + 0.06, 10.4, 1.5, 0.12, OSCURO);
  P.sign("frente" + nombre, x, h + 0.47, borde + 0.13, 10.2, 1.4);
  // Tótem de dos caras, para el que viene de cada lado.
  for (const s of [-1, 1]) P.box(TOTEM.x, -0.4, TOTEM.z + s * 1, 0.16, 6.2, 0.16, OSCURO);
  P.box(TOTEM.x, 2.75, TOTEM.z, 0.16, 3.1, 2.55, OSCURO);
  for (const s of [-1, 1]) P.sign("totem" + nombre, TOTEM.x + s * 0.09, 4.3, TOTEM.z, 2.45, 3, (s * Math.PI) / 2);
  // Parrilla: mesada de ladrillo con campana y chimenea.
  P.box(PARRILLA.x, -0.4, PARRILLA.z, 3.4, 1.3, 1.2, LADRILLO, 0.1);
  P.box(PARRILLA.x - 0.5, 0.9, PARRILLA.z - 0.5, 2.4, 1.5, 0.2, LADRILLO, 0.5);
  P.add(new T.CylinderGeometry(0.42, 1.55, 1, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.55).translate(PARRILLA.x - 0.5, 2.7, PARRILLA.z - 0.1), 0x84432f);
  P.box(PARRILLA.x - 0.5, 3.1, PARRILLA.z - 0.1, 0.55, 1.7, 0.5, LADRILLO);
  // Tanque de agua.
  P.cyl(x + 5.4, h + 0.7, z - 1.6, 0.62, 1.25, 0x30363b, 0, 10);
  // Puertas y ventanas.
  const hueco = (cx, y, a, b, hex, luz) => P.box(cx, y, fz + 0.02, a, b, 0.08, hex, luz);
  for (const cx of [x - 5.3, x + 1.9, x + 5.2]) hueco(cx, 1.05, 2, 1.25, 0xf0d9a4, 0.95);
  hueco(x - 1.6, 0.1, 1.9, 2.25, 0xe9cf98, 0.8);
  if (lejos) {
    for (const [a, b] of MESAS) P.add(new T.ConeGeometry(1.45, 0.55, 4).translate(a, 2.35, b), 0xb93227);
    return;
  }
  for (const k of [-1, -1 / 3, 1 / 3, 1]) P.box(x + k * (w / 2 - 0.3), 0.1, borde - 0.15, 0.17, h - 0.45, 0.17, MADERA, 0.3);
  // Marcos y parantes, y las canaletas de la chapa.
  for (const cx of [x - 5.3, x + 1.9, x + 5.2]) {
    P.box(cx, 0.98, fz + 0.07, 2.2, 0.08, 0.12, MADERA, 0.4);
    P.box(cx, 2.28, fz + 0.07, 2.2, 0.08, 0.12, MADERA, 0.4);
    for (const s of [-1, 0, 1]) P.box(cx + s, 1.05, fz + 0.07, 0.07, 1.25, 0.1, MADERA, 0.4);
  }
  P.box(x - 1.6, 0.1, fz + 0.07, 0.07, 2.25, 0.1, MADERA, 0.4);
  for (let q = -w / 2; q <= w / 2 + 0.1; q += 0.75) for (const s of [-1, 1]) P.box(x + q, h + 0.41, z + (s * d) / 4, 0.06, 0.05, d / 2 + 0.45, 0x7a8489, 0, [s * 0.17]);
  P.sign("pizarra", x - 3.2, 1.55, fz + 0.09, 0.95, 1.2);
  // Lamparitas de la galería y la guirnalda hasta el tótem.
  for (const q of [-5.6, -1.9, 1.9, 5.6]) P.ball(x + q, h - 0.45, fz + galeria / 2, 0.09, LAMPARA, 3);
  P.cyl(1.4, -0.3, 4.4, 0.06, 3.9, MADERA, 0, 6);
  const A = [x - w / 2 + 0.3, h - 0.3, borde],
    B = [1.4, 3.5, 4.4],
    C = [TOTEM.x, 3.4, TOTEM.z - 1];
  for (const [p, q] of [[A, B], [B, C]]) {
    const n = Math.round(Math.hypot(p[0] - q[0], p[2] - q[2]) / 1.25);
    let last = p;
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        at = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 2.6 * t * (1 - t) * (n / 16), p[2] + (q[2] - p[2]) * t];
      P.bar(last, at, 0.012, 0x1c1c1c, 0, 3);
      if (k < n) P.ball(at[0], at[1] - 0.07, at[2], 0.06, LAMPARA, 3);
      last = at;
    }
  }
  // Brasa, hierros y carne.
  P.box(PARRILLA.x - 0.5, 0.92, PARRILLA.z + 0.05, 2.2, 0.05, 0.9, 0xe8501a, 1.9);
  for (let k = 0; k < 12; k++) P.box(PARRILLA.x - 1.5 + k * 0.18, 1.06, PARRILLA.z + 0.05, 0.02, 0.02, 0.95, 0x25282a);
  for (const [a, b, s] of [[-1.1, 0.1, 0.5], [-0.5, -0.1, 0.42], [0.1, 0.12, 0.36]]) P.box(PARRILLA.x + a, 1.08, PARRILLA.z + b, s, 0.09, 0.3, 0x6e2f1c, 0.7);
  P.box(PARRILLA.x + 1.2, 0.9, PARRILLA.z, 0.9, 0.05, 1.1, 0xc9c3b4, 0.4);
  // Leña apilada.
  for (let k = 0; k < 9; k++) P.add(new T.CylinderGeometry(0.09, 0.09, 0.9, 6).rotateX(Math.PI / 2).translate(PARRILLA.x + 2.4 + (k % 3) * 0.19, 0.12 + Math.floor(k / 3) * 0.17, PARRILLA.z), k % 2 ? 0x6b4a30 : 0x5a3d28);
  // Mesas de tablones con bancos y sombrilla.
  MESAS.forEach(([a, b], k) => {
    const luz = (X, Y, Z) => 0.3 * Math.exp(-Math.max(0, Z - borde) / 5);
    P.box(a, 0.7, b, 1.9, 0.06, 0.8, 0x9a6f45, luz);
    for (const s of [-1, 1]) {
      P.box(a, 0.4, b + s * 0.72, 1.9, 0.05, 0.28, 0x8a6240, luz);
      P.box(a + s * 0.75, -0.1, b, 0.08, 0.8, 0.7, MADERA, luz);
      P.box(a + s * 0.75, -0.1, b, 0.08, 0.5, 1.6, MADERA, luz);
    }
    P.cyl(a, 0.7, b, 0.03, 1.8, 0xdddddd, luz, 5);
    // Sombrilla de gajos alternados.
    for (let n = 0; n < 8; n++) P.add(new T.ConeGeometry(1.45, 0.55, 1, 1, false, (n * Math.PI) / 4, Math.PI / 4).translate(a, 2.35, b), n % 2 ? 0xf1ece0 : [0xb93227, 0x2c6e3f, 0xb93227, 0x1f4f9a][k], 0.12);
  });
  // Tambores de basura y cajones de bebida.
  P.cyl(4.2, -0.1, -4.4, 0.3, 0.95, 0x2b5d8a, 0.2, 10);
  for (let k = 0; k < 4; k++) P.box(x + 6.6, 0.1 + (k % 2) * 0.3, fz + 0.4 + (k >> 1) * 0.5, 0.42, 0.28, 0.32, k % 3 ? 0xb3241c : 0x2c6e3f, 0.4);
}

const cajon = (P, x, y, z, hex, hex2 = hex) => {
  P.box(x, y, z, 0.58, 0.2, 0.4, 0xb98f5a, 0.3);
  for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) P.ball(x - 0.21 + a * 0.14, y + 0.22 + (((a * 3 + b * 5) % 4) - 2) * 0.012, z - 0.13 + b * 0.13, 0.075, (a + b) % 3 ? hex : hex2, 0.3);
};
function puesto(P, { vende, lejos }) {
  const toldo = { salame: [0x9a2b22, 0xefe8d8], naranjas: [0xe08a1e, 0xf4efe0], tejidos: [0x6a2f6b, 0xd9a13a], fruta: [0x2f7a43, 0xf2eee2], alfajores: [0x7a4a2a, 0xf0dcb4], tortas: [0x2b5f8f, 0xf1ede2] }[vende];
  const [y0, y1] = [2.25, 2.6];
  for (const s of [-1, 1]) {
    P.cyl(s * 2.6, -0.4, 1, 0.045, y0 + 0.4, 0xb9bdbf, 0, 6);
    P.cyl(s * 2.6, -0.4, -1.6, 0.045, y1 + 0.4, 0xb9bdbf, 0, 6);
  }
  // Toldo a franjas, que cae al frente.
  for (let k = 0; k < 8; k++) {
    const x = -2.6 + (k + 0.5) * 0.7;
    P.box(x, 2.4, -0.3, 0.7, 0.03, 2.95, toldo[k % 2], 0.35, [0.13]);
    P.box(x, 1.98, 1.17, 0.7, 0.26, 0.02, toldo[k % 2], 0.3);
  }
  // Mostrador con mantel.
  P.box(0, -0.1, -0.9, 5, 0.92, 1.4, toldo[0], 0.3);
  P.box(0, 0.82, -0.9, 5.06, 0.05, 1.46, 0xe9e2cf, 0.45);
  P.box(0, 2.62, 0.98, 4.3, 0.96, 0.05, MADERA);
  P.sign("puesto-" + vende, 0, 3.1, 1.01, 4.2, 0.92);
  // Caballete junto a la banquina, de dos caras, para el que viene andando.
  for (const s of [-1, 1]) P.box(5 + s * 0.22, -0.05, 2.7, 0.05, 1.25, 1.35, MADERA, 0, [0, 0, s * 0.18]);
  for (const s of [-1, 1]) P.sign("puesto-" + vende, 5 + s * 0.27, 0.72, 2.7, 1.3, 0.62, (s * Math.PI) / 2);
  if (lejos) return;
  P.ball(0, 2.1, -0.4, 0.08, LAMPARA, 3);
  P.box(-3.4, 0.38, -0.9, 0.42, 0.05, 0.42, 0xdedbd2, 0.2); // la silla
  P.box(-3.4, 0.38, -1.1, 0.42, 0.5, 0.05, 0xdedbd2, 0.2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.cyl(-3.4 + a * 0.18, -0.1, -0.9 + b * 0.18, 0.02, 0.5, 0xdedbd2, 0, 4);
  const y = 0.87;
  if (vende === "salame") {
    P.bar([-2.4, 1.85, -0.8], [2.4, 1.85, -0.8], 0.03, MADERA, 0.3);
    for (let k = 0; k < 15; k++) P.cyl(-2.2 + k * 0.31, 1.3 + (k % 3) * 0.05, -0.8, 0.05, 0.5, k % 4 ? 0x7a2a22 : 0xc9b7a3, 0.4, 6, 0.045);
    for (let k = 0; k < 7; k++) P.cyl(-1.9 + k * 0.6, y, -1.1, 0.2, 0.14, 0xe3b64a, 0.4, 10), k % 2 && P.cyl(-1.9 + k * 0.6, y + 0.14, -1.1, 0.19, 0.13, 0xd9a43a, 0.4, 10);
    for (let k = 0; k < 6; k++) P.cyl(-2 + k * 0.7, y, -0.45, 0.05, 0.16, k % 2 ? 0x9a5a22 : 0x7d8f3a, 0.4, 7);
  } else if (vende === "naranjas" || vende === "fruta") {
    const [a, b, c] = vende === "fruta" ? [0xb3241f, 0x9db53a, 0x5a2a55] : [0xe9851a, 0xe9851a, 0xe3b52a];
    for (let k = 0; k < 7; k++) cajon(P, -2.1 + k * 0.7, y, -0.55, [a, b, a, c][k % 4], [a, b, b, c][k % 4]);
    for (let k = 0; k < 3; k++) cajon(P, 2.2 + (k % 2) * 0.62, k > 1 ? 0.2 : -0.02, 1.9, a, b);
    // Frascos: miel ámbar o dulce.
    for (let k = 0; k < 10; k++) P.cyl(-2 + k * 0.42, y, -1.25, 0.07, 0.2, vende === "fruta" ? 0x7a2030 : 0xc9821c, 0.55, 8), P.cyl(-2 + k * 0.42, y + 0.2, -1.25, 0.072, 0.04, 0xe6e0cf, 0.3, 8);
  } else if (vende === "tejidos") {
    // Mantas colgadas a franjas, vasijas y gorros.
    P.bar([-2.55, 2.1, -1.62], [2.55, 2.1, -1.62], 0.03, MADERA, 0.3);
    for (let m = 0; m < 4; m++) for (let k = 0; k < 9; k++) P.box(-1.9 + m * 1.27, 0.72 + k * 0.15, -1.62, 1.12, 0.15, 0.04, [0xa8292b, 0xe0a52a, 0x2f5f8a, 0xe9e0c9, 0x6a2f6b, 0xd2622a][(k * (m + 1) + m) % 6], 0.35);
    for (let k = 0; k < 6; k++) P.cyl(-2.1 + k * 0.5, y, -0.7, 0.09, 0.15, 0xa8603a, 0.35, 9, 0.14), P.cyl(-2.1 + k * 0.5, y + 0.15, -0.7, 0.14, 0.12, 0xa8603a, 0.35, 9, 0.07);
    for (let k = 0; k < 5; k++) P.box(1 + (k % 3) * 0.45, y + (k > 2 ? 0.1 : 0), -0.6, 0.4, 0.1, 0.5, [0xb93b2f, 0x3b7a6a, 0xe0b04a, 0x7a4a8a, 0xe9e0c9][k], 0.4);
  } else if (vende === "alfajores") {
    for (let k = 0; k < 18; k++) P.box(-2.1 + (k % 6) * 0.62, y + Math.floor(k / 6) * 0.11, -1.1, 0.5, 0.1, 0.34, [0xe9d9b0, 0x7a3a1c, 0xc9302c][(k + Math.floor(k / 6)) % 3], 0.4);
    for (let k = 0; k < 9; k++) P.cyl(-1.9 + k * 0.45, y, -0.5, 0.08, 0.18, k % 2 ? 0x8a4a1c : 0x8a1f35, 0.4, 8), P.cyl(-1.9 + k * 0.45, y + 0.18, -0.5, 0.085, 0.04, 0xf1ece0, 0.3, 8);
  } else {
    for (let m = 0; m < 3; m++) {
      P.cyl(-1.8 + m * 0.9, y, -0.7, 0.26, 0.12, 0xb0854f, 0.4, 10, 0.34);
      for (let k = 0; k < 6; k++) P.cyl(-1.8 + m * 0.9 + 0.15 * Math.cos(k), y + 0.1 + k * 0.02, -0.7 + 0.15 * Math.sin(k), 0.13, 0.03, 0xd9a55a, 0.5, 8);
    }
    for (let k = 0; k < 4; k++) P.cyl(1.2 + k * 0.32, y, -0.9, 0.08, 0.42, [0x2f6f4f, 0xb9bdbf, 0xa3241d, 0x26323a][k], 0.4, 9);
    P.cyl(1.7, y, -0.4, 0.17, 0.22, 0x9aa1a5, 0.4, 10);
  }
}

function altar(P, { santo, lejos, variante }) {
  const rojo = santo === "gauchito",
    pared = rojo ? 0xb5161c : 0xeceae2,
    z = -0.9;
  P.box(0, -0.4, z, 2, 0.5, 1.5, 0x9a968c);
  // Casilla abierta al frente, con techo a dos aguas.
  P.box(0, 0.1, z - 0.5, 1.6, 1.35, 0.12, pared, 0.45);
  for (const s of [-1, 1]) {
    P.box(s * 0.76, 0.1, z, 0.1, 1.35, 1.1, pared, 0.3);
    P.box(s * 0.46, 1.62, z, 1.12, 0.07, 1.35, rojo ? 0x7d1014 : 0xa8583a, 0, [0, 0, -s * 0.5]);
  }
  P.box(0, 1.42, z + 0.5, 1.3, 0.26, 0.06, pared);
  P.box(0, 1.4, z + 0.67, 1.36, 0.27, 0.03, pared);
  P.sign(santo, 0, 1.535, z + 0.69, 1.3, 0.24);
  // Los trapos rojos atados a un alambre, de caña a caña.
  if (rojo && !lejos)
    for (let k = 0; k < 17; k++) {
      const u = k / 16;
      P.pano(-2.35 + 4.7 * u, 2.5 - 1.1 * u * (1 - u), 0.12, 0.13 + 0.05 * (k % 3), 0.34 + 0.07 * (k % 4), [0xc4141b, 0xd2222a, 0xa80f16][k % 3], k, 2);
    }
  // Tacuaras con banderas (rojas las del Gauchito).
  const cañas = rojo ? [[-2.4, 0.1, 3.6], [2.4, 0.1, 3.9], [-1.5, -1.9, 3.1], [1.5, -2, 3.4], [0, -2.2, 4.2]] : [[-2.4, 0.1, 2.9], [2.4, 0.1, 2.7]];
  cañas.forEach(([x, cz, h], k) => {
    P.bar([x, -0.3, cz], [x + 0.12 * (k % 2 ? 1 : -1), h, cz], 0.028, 0xb7a468, 0, 5);
    const w = 0.85 + 0.12 * (k % 3),
      hex = rojo ? [0xc4141b, 0xd2222a, 0xb01018][k % 3] : [0x86b7dd, 0xf2f2ee][k % 2];
    // El paño, con la onda del viento y la punta deshilachada.
    P.pano(x + 0.12 * (k % 2 ? 1 : -1) * 0.8, h - 0.1, cz, w * 1.1, 0.62, hex, k, lejos ? 3 : 9);
  });
  if (lejos) return;
  // Imagen.
  if (rojo) {
    P.box(0, 0.42, z - 0.25, 0.2, 0.42, 0.14, 0x2f63a8, 0.7);
    P.box(0, 0.7, z - 0.25, 0.26, 0.12, 0.17, 0xc4141b, 0.7);
    P.ball(0, 0.92, z - 0.25, 0.085, 0xc99a72, 0.7, 1);
    P.box(0, 0.95, z - 0.27, 0.2, 0.14, 0.12, 0x2a1b12, 0.4);
    // La cruz de atrás.
    P.box(0, 0.4, z - 0.38, 0.06, 0.95, 0.04, MADERA, 0.5);
    P.box(0, 1.08, z - 0.38, 0.6, 0.06, 0.04, MADERA, 0.5);
    // Cintas atadas.
    for (let k = 0; k < 14; k++) P.box(-0.7 + k * 0.108, 1.02 + (k % 3) * 0.04, z + 0.56, 0.05, 0.36 - (k % 4) * 0.05, 0.015, k % 5 ? 0xc4141b : 0xe0343a, 0.3);
  } else {
    P.box(0, 0.4, z - 0.25, 0.75, 0.16, 0.3, 0xa33b35, 0.6);
    P.ball(-0.28, 0.6, z - 0.25, 0.085, 0xc99a72, 0.6, 1);
    P.box(0.08, 0.52, z - 0.22, 0.24, 0.12, 0.14, 0xe9e2cf, 0.6);
  }
  P.box(0, 0.1, z - 0.2, 1.2, 0.3, 0.45, 0xd8d2c4, 0.6);
  // Velas prendidas.
  for (let k = 0; k < 6; k++) {
    P.cyl(-0.5 + k * 0.2, 0.4, z + 0.02, 0.022, 0.1 + (k % 3) * 0.04, rojo ? 0xc4141b : 0xf4f0e2, 0.8, 5);
    P.ball(-0.5 + k * 0.2, 0.54 + (k % 3) * 0.04, z + 0.02, 0.022, 0xffb648, 3.2);
  }
  // Botellas de agua de los que pasan (muchísimas, las de la Difunta), y placas de agradecimiento.
  let s = variante * 977 + 13;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < (rojo ? 9 : 46); k++) {
    const a = r() * Math.PI * 1.25 - 0.4,
      d = 1.15 + r() * (rojo ? 0.7 : 1.1),
      x = Math.cos(a) * d * 1.25,
      cz = z + 0.35 + Math.abs(Math.sin(a)) * d * 0.75,
      hex = r() < 0.75 ? 0xbfd8de : 0x8fbf9a;
    P.cyl(x, -0.02, cz, 0.05, 0.25, hex, 0.12, 6);
    P.cyl(x, 0.23, cz, 0.05, 0.07, hex, 0.12, 6, 0.02);
    P.cyl(x, 0.3, cz, 0.02, 0.025, r() < 0.5 ? 0x2f63a8 : 0xc4302b, 0, 5);
  }
  for (let k = 0; k < 6; k++) P.box(-0.83, 0.35 + Math.floor(k / 3) * 0.4, z - 0.35 + (k % 3) * 0.33, 0.03, 0.24, 0.24, k % 2 ? 0xb8913a : 0xd9d6cc);
}

function parada(P, { variante, lejos }) {
  const pared = variante % 2 ? 0xe9e6da : LADRILLO,
    franja = [0x2f6ea8, 0x2c7a4a, 0x2f6ea8, 0xb5402c][variante % 4],
    h = 2.35;
  P.box(0, -0.9, -0.1, 4.6, 0.96, 2.6, 0xa7a297); // hasta 0,9 m abajo: el lote puede tener 0,5 m de desnivel
  P.box(0, 0.06, -1.1, 4, h, 0.18, pared, 0.1);
  for (const s of [-1, 1]) P.box(s * 1.9, 0.06, -0.2, 0.18, h, 1.8, pared, 0.1);
  P.box(0, 0.06, -1.1, 4.06, 0.55, 0.24, franja);
  for (const s of [-1, 1]) P.box(s * 1.9, 0.06, -0.2, 0.24, 0.55, 1.86, franja);
  P.box(0, h + 0.03, -0.05, 4.7, 0.14, 2.7, 0xb9b4a8, 0, [0.04]);
  P.cyl(2.9, -0.9, 1.5, 0.035, 3.5, 0x9ba1a5, 0, 6);
  P.box(2.9, 1.9, 1.5, 0.08, 0.75, 0.6, 0x1c4f9c);
  for (const s of [-1, 1]) P.sign("parada", 2.9 + s * 0.045, 2.275, 1.5, 0.6, 0.75, (s * Math.PI) / 2);
  if (lejos) return;
  P.box(0, 0.48, -0.78, 3.4, 0.08, 0.42, 0x8c8779);
  for (const s of [-1, 0, 1]) P.box(s * 1.4, 0.06, -0.78, 0.18, 0.42, 0.34, 0x8c8779);
  P.box(1.2, 0.9, -0.99, 0.5, 0.65, 0.02, 0xd9d6cc); // horarios
}

function aviso(P, { especie }) {
  P.cyl(0, -0.4, 0, 0.04, 2.5, 0x9ba1a5, 0, 6);
  P.box(0.04, 1.62, 0, 0.02, 0.86, 0.86, 0x8a9094, 0, [Math.PI / 4]);
  P.sign("aviso-" + especie, 0.06, 2.05, 0, 0.84, 0.84, Math.PI / 2, Math.PI / 4);
  P.box(0.04, 1.08, 0, 0.02, 0.26, 1.1, 0x8a9094);
  P.sign("sueltos", 0.06, 1.21, 0, 1.08, 0.25, Math.PI / 2);
}

const ARMAR = { parador, puesto, altar, parada, aviso };
const modelos = new Map();
/** Las dos mallas de un tipo con sus opciones: [pintura, carteles]. Se arman una vez. */
export function modelo(tipo, o) {
  const key = tipo + JSON.stringify(o);
  if (!modelos.has(key)) {
    const P = new Piezas();
    ARMAR[tipo](P, o);
    modelos.set(key, [mergeGeometries(P.solid), mergeGeometries(P.signs)]);
  }
  return modelos.get(key);
}
/** Qué modelo le toca a un lote. */
export function opciones(s, lejos = false) {
  if (s.costado === "parador") return { nombre: s.seed % PARADORES.length, lejos };
  if (s.costado === "puesto") return { vende: s.vende, lejos };
  if (s.costado === "altar") return { santo: s.santo, variante: s.seed % 2, lejos };
  if (s.costado === "parada") return { variante: s.seed % 4, lejos };
  return { especie: s.especie };
}
// Hasta dónde se ve el modelo entero y hasta dónde el simple (m).
const VER = { parador: [150, 1300], puesto: [90, 700], altar: [80, 600], parada: [80, 700], aviso: [260, 260] };

/**
 * El lote `s` en `group`. height(x, z): la altura de lo que se pisa; drawn(x, z): la del suelo que se ve; roads: los tramos de la tesela ([x, z, u, v, ancho…]),
 * para que la playa llegue justo al asfalto; tierra: el color del suelo del bioma. Devuelve el T.LOD.
 *
 * En pasos (generador, para que world.js respire entre uno y otro): la primera vez cada modelo de camión son unos 40 ms.
 */
export function buildCostado(...args) {
  const it = costadoSteps(...args);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
export function* costadoSteps(s, group, { height, drawn = null, roads = [], tierra = 0x8a7a62, suelo = null }) {
  const root = new T.LOD(),
    [cerca, lejos] = VER[s.costado],
    y = alturaLote(s, height);
  root.name = "costado " + s.costado;
  root.position.set(s.x, y, s.z);
  root.rotation.y = -s.angle;
  const nivel = (far) => {
    const g = new T.Group();
    for (const [k, geometry] of modelo(s.costado, opciones(s, far)).entries()) {
      const mesh = new T.Mesh(geometry, k ? carteles().material : pintado());
      mesh.castShadow = !k && !far;
      mesh.receiveShadow = !k;
      mesh.userData.shared = true;
      g.add(mesh);
    }
    return g;
  };
  const a = nivel(false);
  yield;
  const b = s.costado === "aviso" ? null : nivel(true);
  yield;
  if (s.camiones?.length) {
    // Los camiones, los mismos del tránsito: cerca el modelo y lejos su silueta.
    const list = s.camiones.map(({ plaza, seed }) => {
      const [x, z] = s.point(PLAZAS[plaza], -1.4);
      return { P: [PLAZAS[plaza], height(x, z) - y, -1.4], fx: 0, fz: 1, kind: "semi", color: truckColor("semi", seed / 97) };
    });
    // El modelo de cada uno sale de su lugar (models.js): el del lote, para que no se repitan los de todos los paradores.
    list.forEach((c, k) => (c.P[0] += ((s.camiones[k].seed % 100) - 50) * 0.002));
    for (const uno of list) {
      for (const m of parkedMeshes([uno])) {
        const far = !!m.userData.impostor;
        m.userData.shared = true;
        m.userData.lod = null; // acá reparte el T.LOD, no parkedLod
        m.count = 1;
        m.visible = true;
        (far ? b : a).add(m);
      }
      yield;
    }
  }
  if (b) {
    // La playa es de este lote (copia el relieve): se libera con la tesela.
    const g = playa(s, height, drawn, roads, tierra, !!suelo);
    if (suelo) {
      // Con el material de los caminos de tierra: el mismo grano, y el borde mezclado con el pasto (mezcla-suelo.js). El dibujo sale del lugar, así que
      // va en coordenadas del mundo y no adentro del modelo.
      root.updateMatrix();
      const mesh = new T.Mesh(g.applyMatrix4(root.matrix), suelo);
      mesh.name = "playa";
      mesh.receiveShadow = true;
      mesh.renderOrder = ORDEN_PLAYA;
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
      group.add(mesh);
    } else
      for (const nivel of [a, b]) {
        const mesh = new T.Mesh(g, pintado());
        mesh.name = "playa";
        mesh.receiveShadow = true;
        nivel.add(mesh);
      }
  }
  root.addLevel(a, 0);
  if (b) root.addLevel(b, cerca, 0.05);
  root.addLevel(new T.Group(), lejos, 0.05);
  root.updateMatrixWorld(true);
  root.traverse((o) => (o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false));
  group.add(root);
  return root;
}

// El suelo del lote: ripio pisado, apoyado en el relieve y hasta el borde del asfalto, con el contorno desparejo. De noche
// lo alumbra lo que tiene arriba.
function playa(s, height, drawn, roads, tierra, mezcla = false) {
  // Vértices en los ejes del lote: los mueve el T.LOD, como a lo demás.
  const y0 = alturaLote(s, height),
    chico = s.costado !== "parador",
    paso = (chico ? 1.2 : 2) * (mezcla ? 0.8 : 1),
    // Mezclada con el pasto, la malla sigue 1,6 m más: el medio de la franja cae donde termina el lote. Contra el asfalto se abre como la abren los
    // que entran y salen, y las esquinas del fondo van redondeadas.
    boca = chico ? 1.4 : 3,
    ancho = s.aw + (mezcla ? 1.6 + boca : 0),
    fondo = s.ad + (mezcla ? 1.6 : 0),
    uv = [],
    nu = Math.ceil((2 * ancho) / paso),
    near = roads.filter((r) => Math.min(r[0], r[2]) < s.x + 60 && Math.max(r[0], r[2]) > s.x - 60 && Math.min(r[1], r[3]) < s.z + 60 && Math.max(r[1], r[3]) > s.z - 60),
    asfalto = (x, z) => near.some((r) => closest(x, z, r).d < r[4] / 2 - 0.12),
    pos = [],
    col = [],
    luz = [],
    index = [],
    c = new T.Color(tierra).lerp(new T.Color(mezcla ? 0x8d8268 : 0xb3a78f), mezcla ? 0.6 : 0.45), // mezclada, cerca del tono de la banquina
    rnd = (a, b) => {
      const q = Math.sin(a * 127.1 + b * 311.7 + s.seed) * 43758.5453;
      return q - Math.floor(q);
    };
  // Cada columna va del fondo del lote al asfalto (o hasta donde termina el lote, si no lo encuentra).
  const nv = Math.ceil((s.ad + fondo + s.gap) / paso);
  for (let i = 0; i <= nu; i++) {
    const u = -ancho + (2 * ancho * i) / nu;
    let top = s.ad + 0.4;
    // En los chicos, la entrada es más angosta que el lote.
    for (let v = s.ad; v < s.ad + s.gap + 6; v += 0.2)
      if (asfalto(...s.point(u, v))) {
        top = v;
        break;
      }
    for (let j = 0; j <= nv; j++) {
      const borde = !mezcla && (i === 0 || i === nu || j === 0),
        bu = u + (borde && j < nv ? (rnd(i, j) - 0.5) * 0.9 : 0),
        v = -fondo + ((top + fondo) * j) / nv + (borde && j === 0 ? rnd(j, i) * 0.8 : 0),
        [x, z] = s.point(bu, v),
        k = 0.86 + 0.2 * rnd(i + 0.5, j) - (borde ? 0.1 : 0);
      // Por encima del suelo que se ve (drawn: la malla, que entre vértices no es igual a height).
      pos.push(bu, Math.max(height(x, z) + 0.02, (drawn?.(x, z) ?? -Infinity) + 0.05) - y0 - (borde ? 0.22 : j === nv ? 0.03 : 0), v);
      col.push(c.r * k, c.g * k, c.b * k);
      if (mezcla) {
        // Metros al borde, sin contar el del asfalto. Como un cruce de tierra (uv.y = 400 + distancia al eje) de medio ancho 4 y tipo 3.
        const abre = Math.max(0, 1 - (top - v) / (chico ? 3 : 6)),
          a = Math.max(0, ancho - boca * (1 - abre * abre) - Math.abs(u)),
          b = v + fondo,
          r = chico ? 3 : 5,
          d = a < r && b < r ? Math.max(0, r - Math.hypot(r - a, r - b)) : Math.min(a, b);
        uv.push(34, 404.5 - Math.min(4.5, d));
      }
      const d = s.costado === "parador" ? Math.hypot(Math.max(0, Math.abs(u - CASA.x) - 6), Math.max(0, v + 0.5)) : Math.hypot(u, v + 0.6) + (s.costado === "puesto" ? 0 : 2);
      luz.push(s.costado === "parada" ? 0 : (chico ? 0.4 : 0.5) * Math.exp(-d / (chico ? 1.8 : 4.5)));
      if (i && j) {
        const q = i * (nv + 1) + j;
        index.push(q - nv - 2, q - 1, q, q - nv - 2, q, q - nv - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("luz", new T.Float32BufferAttribute(luz, 1));
  if (mezcla) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // Las caras para arriba, vaya como vaya el lote.
  const [A, B, C] = [0, 1, 2].map((k) => [pos[3 * index[k]], pos[3 * index[k] + 2]]);
  if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) < 0) for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------------------------------ animales
// Un cuerpo es una suma de tubos: puntos [x, y, z, medio ancho, medio alto] con la trompa hacia -z (como el auto propio).
// Atributos: tinte (1: toma el pelo de la instancia; 2: ojo, que devuelve la luz de noche) y hueso [fase, y, z, giro], el eje
// sobre el que giran la pata (con el paso) o el cuello (`giro` rad al bajar la cabeza).
class Bicho {
  list = [];
  tubo(pts, hex, { lados = 7, tinte = 1, hueso = [0, 0, 0, 0] } = {}) {
    const pos = [],
      idx = [],
      n = pts.length;
    pts.forEach(([x, y, z, rx, ry], i) => {
      const p = pts[Math.max(0, i - 1)],
        q = pts[Math.min(n - 1, i + 1)];
      let ty = q[1] - p[1],
        tz = q[2] - p[2];
      const l = Math.hypot(ty, tz) || 1;
      (ty /= l), (tz /= l);
      for (let k = 0; k < lados; k++) {
        const a = (2 * Math.PI * (k + 0.5)) / lados;
        pos.push(x + rx * Math.cos(a), y - tz * ry * Math.sin(a), z + ty * ry * Math.sin(a));
      }
    });
    const [a, b] = [n * lados, n * lados + 1];
    pos.push(pts[0][0], pts[0][1], pts[0][2], pts[n - 1][0], pts[n - 1][1], pts[n - 1][2]);
    for (let k = 0; k < lados; k++) {
      const k1 = (k + 1) % lados;
      for (let i = 0; i + 1 < n; i++) {
        const p = i * lados;
        idx.push(p + k, p + k1, p + lados + k, p + k1, p + lados + k1, p + lados + k);
      }
      idx.push(a, k1, k, b, (n - 1) * lados + k, (n - 1) * lados + k1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.push(g, hex, tinte, hueso);
  }
  bola(x, y, z, r, hex, { tinte = 0, hueso = [0, 0, 0, 0], e = [1, 1, 1] } = {}) {
    this.push(new T.IcosahedronGeometry(r, 0).scale(...e).translate(x, y, z), hex, tinte, hueso);
  }
  push(geo, hex, tinte, hueso) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      n = g.attributes.position.count,
      c = new T.Color(hex);
    g.deleteAttribute("uv");
    g.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    g.setAttribute("tinte", new T.Float32BufferAttribute(new Array(n).fill(tinte), 1));
    g.setAttribute("hueso", new T.Float32BufferAttribute(Array.from({ length: n }, () => hueso).flat(), 4));
    g.setAttribute("dobla", new T.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0, 1, 0]).flat(), 4)); // enteros, sin pliegue
    this.list.push(g);
  }
  // Cuatro patas: x, z de adelante, z de atrás, alto del arranque, radios arriba y abajo.
  patas(x, za, zb, y, r0, r1, hex, tinte = 1, pie = 0x2a2522) {
    for (const [s, z, f] of [[-1, za, 0], [1, za, Math.PI], [-1, zb, Math.PI], [1, zb, 0]]) {
      const hueso = [f, y, z, 0],
        rod = z === zb ? 0.05 : 0;
      this.tubo([[s * x, y + 0.08, z, r0, r0 * 1.25], [s * x, y * 0.52, z + rod, r1 * 1.2, r1 * 1.3], [s * x, y * 0.12, z, r1, r1]], hex, { lados: 5, tinte, hueso });
      this.tubo([[s * x, y * 0.13, z, r1 * 1.05, r1 * 1.05], [s * x, 0, z - 0.02, r1 * 1.3, r1 * 1.4]], pie, { lados: 5, tinte: 0, hueso });
    }
  }
  ojos(x, y, z, hueso, r = 0.022) {
    for (const s of [-1, 1]) this.bola(s * x, y, z, r, 0x15100c, { tinte: 2, hueso });
  }
  get geometry() {
    return mergeGeometries(this.list);
  }
}
const BLANCO = 0xffffff;
const CUERPOS = {
  vaca(b) {
    const h = [0, 1.08, -0.52, -1.12];
    b.tubo([[0, 1.06, 0.86, 0.12, 0.18], [0, 1.04, 0.72, 0.27, 0.32], [0, 0.98, 0.2, 0.34, 0.37], [0, 0.98, -0.25, 0.32, 0.37], [0, 1.04, -0.58, 0.23, 0.31], [0, 1.1, -0.72, 0.14, 0.2]], BLANCO, { lados: 9 });
    b.tubo([[0, 1.1, -0.52, 0.17, 0.27], [0, 1.24, -0.82, 0.12, 0.19], [0, 1.32, -0.98, 0.1, 0.13]], BLANCO, { hueso: h });
    // Cara blanca, como la Hereford y sus cruzas.
    b.tubo([[0, 1.38, -0.92, 0.09, 0.1], [0, 1.33, -1.05, 0.115, 0.13], [0, 1.2, -1.25, 0.075, 0.09], [0, 1.12, -1.36, 0.07, 0.075]], 0xefe8da, { tinte: 0, hueso: h });
    b.bola(0, 1.11, -1.37, 0.062, 0xc99a8a, { hueso: h });
    for (const s of [-1, 1]) {
      b.tubo([[s * 0.1, 1.38, -0.97, 0.03, 0.05], [s * 0.25, 1.36, -0.95, 0.05, 0.025]], BLANCO, { lados: 4, hueso: h });
      b.tubo([[s * 0.06, 1.44, -0.96, 0.02, 0.02], [s * 0.14, 1.53, -0.98, 0.006, 0.006]], 0xd8ceb8, { lados: 4, tinte: 0, hueso: h });
    }
    b.ojos(0.105, 1.33, -1.08, h);
    b.patas(0.19, -0.45, 0.66, 0.72, 0.1, 0.045, BLANCO);
    b.tubo([[0, 1.2, 0.84, 0.025, 0.025], [0, 0.8, 0.96, 0.018, 0.018], [0, 0.5, 0.95, 0.04, 0.04]], BLANCO, { lados: 4 });
    b.bola(0, 0.66, 0.42, 0.12, 0xd7a597);
  },
  caballo(b) {
    const h = [0, 1.22, -0.5, -1.3];
    b.tubo([[0, 1.2, 0.78, 0.13, 0.18], [0, 1.2, 0.62, 0.25, 0.28], [0, 1.13, 0.15, 0.25, 0.28], [0, 1.14, -0.3, 0.25, 0.3], [0, 1.22, -0.58, 0.16, 0.24]], BLANCO, { lados: 9 });
    b.tubo([[0, 1.2, -0.46, 0.14, 0.25], [0, 1.44, -0.7, 0.1, 0.18], [0, 1.68, -0.88, 0.08, 0.12]], BLANCO, { hueso: h });
    b.tubo([[0, 1.76, -0.84, 0.07, 0.08], [0, 1.7, -0.98, 0.085, 0.11], [0, 1.52, -1.2, 0.06, 0.075], [0, 1.43, -1.3, 0.055, 0.055]], BLANCO, { hueso: h });
    // Crin y lucero.
    b.tubo([[0, 1.4, -0.42, 0.025, 0.07], [0, 1.64, -0.64, 0.03, 0.09], [0, 1.84, -0.84, 0.025, 0.05]], 0x1d1714, { lados: 4, tinte: 0, hueso: h });
    b.bola(0, 1.7, -1.075, 0.028, 0xe9e4da, { hueso: h });
    for (const s of [-1, 1]) b.tubo([[s * 0.05, 1.78, -0.86, 0.025, 0.025], [s * 0.06, 1.9, -0.87, 0.008, 0.008]], BLANCO, { lados: 4, hueso: h });
    b.ojos(0.08, 1.68, -1.0, h, 0.02);
    b.patas(0.15, -0.42, 0.6, 0.92, 0.095, 0.036, BLANCO);
    b.tubo([[0, 1.3, 0.76, 0.03, 0.03], [0, 1, 0.92, 0.06, 0.06], [0, 0.55, 0.9, 0.035, 0.035]], 0x1d1714, { lados: 5, tinte: 0 });
  },
  oveja(b) {
    const h = [0, 0.68, -0.32, -1.05];
    b.tubo([[0, 0.66, 0.46, 0.14, 0.15], [0, 0.67, 0.33, 0.24, 0.24], [0, 0.65, 0, 0.27, 0.26], [0, 0.67, -0.27, 0.24, 0.25], [0, 0.72, -0.4, 0.14, 0.16]], BLANCO, { lados: 9 });
    for (const [x, y, z] of [[0.16, 0.82, 0.2], [-0.14, 0.84, -0.05], [0.12, 0.83, -0.22], [-0.17, 0.8, 0.28]]) b.bola(x, y, z, 0.13, 0xf4f1ea, { tinte: 1 });
    b.tubo([[0, 0.72, -0.34, 0.12, 0.15], [0, 0.82, -0.5, 0.1, 0.12]], BLANCO, { hueso: h });
    b.tubo([[0, 0.9, -0.47, 0.06, 0.06], [0, 0.86, -0.56, 0.07, 0.08], [0, 0.76, -0.7, 0.045, 0.05]], 0xd9cdb8, { tinte: 0, hueso: h });
    for (const s of [-1, 1]) b.tubo([[s * 0.06, 0.88, -0.5, 0.02, 0.03], [s * 0.17, 0.84, -0.48, 0.03, 0.015]], 0xd9cdb8, { lados: 4, tinte: 0, hueso: h });
    b.ojos(0.062, 0.86, -0.59, h, 0.015);
    b.patas(0.12, -0.24, 0.3, 0.46, 0.06, 0.026, 0xc9bda8, 0);
    b.bola(0, 0.6, 0.5, 0.06, BLANCO, { tinte: 1 });
  },
  llama(b) {
    const h = [0, 0.98, -0.36, -1.9];
    b.tubo([[0, 0.98, 0.56, 0.13, 0.16], [0, 0.97, 0.42, 0.23, 0.25], [0, 0.93, 0, 0.25, 0.27], [0, 0.95, -0.34, 0.22, 0.26], [0, 1.0, -0.5, 0.13, 0.17]], BLANCO, { lados: 9 });
    b.tubo([[0, 0.98, -0.36, 0.13, 0.17], [0, 1.2, -0.5, 0.1, 0.11], [0, 1.5, -0.55, 0.085, 0.09], [0, 1.64, -0.55, 0.07, 0.07]], BLANCO, { hueso: h });
    b.tubo([[0, 1.68, -0.47, 0.06, 0.07], [0, 1.67, -0.58, 0.07, 0.08], [0, 1.6, -0.74, 0.045, 0.05]], BLANCO, { hueso: h });
    for (const s of [-1, 1]) b.tubo([[s * 0.045, 1.73, -0.52, 0.022, 0.022], [s * 0.055, 1.87, -0.52, 0.008, 0.008]], BLANCO, { lados: 4, hueso: h });
    // Las lanitas de colores en las orejas.
    b.bola(0.075, 1.75, -0.52, 0.03, 0xc4302b, { hueso: h });
    b.bola(-0.075, 1.75, -0.52, 0.03, 0xe0a52a, { hueso: h });
    b.ojos(0.062, 1.67, -0.62, h, 0.017);
    b.patas(0.13, -0.32, 0.4, 0.72, 0.085, 0.036, BLANCO);
    b.tubo([[0, 1.1, 0.56, 0.05, 0.05], [0, 0.95, 0.68, 0.05, 0.05]], BLANCO, { lados: 5 });
  },
  cabra(b) {
    const h = [0, 0.66, -0.3, -1.05];
    b.tubo([[0, 0.66, 0.44, 0.08, 0.1], [0, 0.64, 0.3, 0.15, 0.17], [0, 0.6, 0, 0.17, 0.19], [0, 0.62, -0.27, 0.14, 0.18], [0, 0.68, -0.38, 0.08, 0.12]], BLANCO, { lados: 8 });
    b.tubo([[0, 0.68, -0.3, 0.08, 0.13], [0, 0.84, -0.44, 0.055, 0.075]], BLANCO, { hueso: h });
    b.tubo([[0, 0.92, -0.41, 0.045, 0.05], [0, 0.88, -0.5, 0.055, 0.065], [0, 0.78, -0.65, 0.035, 0.04]], BLANCO, { hueso: h });
    b.tubo([[0, 0.78, -0.6, 0.015, 0.015], [0, 0.66, -0.6, 0.006, 0.006]], 0xcfc6b4, { lados: 4, tinte: 0, hueso: h });
    for (const s of [-1, 1]) {
      b.tubo([[s * 0.025, 0.93, -0.44, 0.017, 0.017], [s * 0.05, 1.06, -0.36, 0.012, 0.012], [s * 0.08, 1.08, -0.24, 0.004, 0.004]], 0x6a5f50, { lados: 4, tinte: 0, hueso: h });
      b.tubo([[s * 0.05, 0.89, -0.46, 0.015, 0.025], [s * 0.15, 0.84, -0.45, 0.025, 0.01]], BLANCO, { lados: 4, hueso: h });
    }
    b.ojos(0.052, 0.88, -0.53, h, 0.014);
    b.patas(0.09, -0.23, 0.29, 0.5, 0.045, 0.02, BLANCO);
    b.tubo([[0, 0.74, 0.42, 0.02, 0.02], [0, 0.84, 0.5, 0.012, 0.012]], BLANCO, { lados: 4 });
  },
  nandu(b) {
    const h = [0, 0.98, -0.24, -1.75];
    b.tubo([[0, 0.88, 0.52, 0.05, 0.05], [0, 0.94, 0.38, 0.18, 0.18], [0, 0.98, 0.08, 0.25, 0.25], [0, 1, -0.18, 0.2, 0.21], [0, 1.03, -0.33, 0.08, 0.1]], BLANCO, { lados: 9 });
    for (const s of [-1, 1]) b.tubo([[s * 0.2, 1.06, -0.15, 0.03, 0.08], [s * 0.26, 0.96, 0.15, 0.05, 0.2], [s * 0.17, 0.82, 0.5, 0.03, 0.08]], 0xd8d2c8, { lados: 6 });
    b.tubo([[0, 1.0, -0.22, 0.07, 0.1], [0, 1.16, -0.36, 0.04, 0.045], [0, 1.4, -0.38, 0.03, 0.03], [0, 1.52, -0.42, 0.032, 0.034]], 0xcfc8bb, { lados: 6, hueso: h });
    b.tubo([[0, 1.56, -0.38, 0.03, 0.035], [0, 1.545, -0.45, 0.036, 0.04], [0, 1.52, -0.53, 0.02, 0.015], [0, 1.51, -0.59, 0.008, 0.008]], 0xa39a8a, { lados: 6, tinte: 0, hueso: h });
    b.ojos(0.034, 1.55, -0.465, h, 0.011);
    // Dos patas largas; el paso, una contra la otra.
    for (const s of [-1, 1]) {
      const p = [s > 0 ? 0 : Math.PI, 0.82, 0.05, 0];
      b.tubo([[s * 0.1, 0.9, 0.05, 0.075, 0.1], [s * 0.1, 0.55, 0.0, 0.035, 0.04], [s * 0.1, 0.42, 0.06, 0.022, 0.025], [s * 0.1, 0.04, 0, 0.018, 0.02]], 0x9a9182, { lados: 5, tinte: 0, hueso: p });
      b.tubo([[s * 0.1, 0.03, 0.04, 0.02, 0.02], [s * 0.1, 0.02, -0.13, 0.03, 0.015]], 0x7a7264, { lados: 4, tinte: 0, hueso: p });
    }
  },
  perro(b) {
    const h = [0, 0.5, -0.24, -0.75];
    b.tubo([[0, 0.48, 0.32, 0.06, 0.07], [0, 0.47, 0.22, 0.1, 0.11], [0, 0.45, 0, 0.1, 0.11], [0, 0.46, -0.2, 0.11, 0.14], [0, 0.5, -0.3, 0.07, 0.09]], BLANCO, { lados: 8 });
    b.tubo([[0, 0.5, -0.24, 0.065, 0.09], [0, 0.6, -0.34, 0.055, 0.065]], BLANCO, { hueso: h });
    b.tubo([[0, 0.67, -0.31, 0.05, 0.05], [0, 0.65, -0.39, 0.06, 0.06], [0, 0.61, -0.47, 0.034, 0.036], [0, 0.6, -0.55, 0.026, 0.026]], BLANCO, { hueso: h });
    b.bola(0, 0.61, -0.555, 0.018, 0x161311, { hueso: h });
    for (const s of [-1, 1]) b.tubo([[s * 0.045, 0.69, -0.36, 0.018, 0.024], [s * 0.07, 0.76, -0.35, 0.006, 0.006]], BLANCO, { lados: 4, hueso: h });
    b.ojos(0.045, 0.66, -0.425, h, 0.011);
    b.patas(0.065, -0.2, 0.22, 0.4, 0.036, 0.018, BLANCO, 1, 0x4a3a2c);
    b.tubo([[0, 0.53, 0.31, 0.02, 0.02], [0, 0.66, 0.42, 0.018, 0.018], [0, 0.76, 0.4, 0.008, 0.008]], BLANCO, { lados: 4 });
  },
};
CUERPOS.guanaco = CUERPOS.llama;
const cuerpos = new Map();
/** El cuerpo de reserva, el que se ve si no está public/animales/cuerpos.bin (animales-cuerpos.js). */
export function cuerpo(especie) {
  especie = ESPECIES[especie]?.cuerpo || especie;
  if (!cuerpos.has(especie)) {
    const b = new Bicho();
    CUERPOS[especie](b);
    cuerpos.set(especie, b.geometry);
  }
  return cuerpos.get(especie);
}

let pelo = null,
  sombra = null;
const CERCA = 45; // m del auto propio: más lejos, el cuerpo de pocos triángulos

/** Los animales de animales.js en pantalla: dos mallas por especie, cerca y lejos. Todas usan el mismo programa, armado al cargar. */
export class Tropilla {
  constructor(scene, max = 14) {
    this.max = max;
    this.root = new T.Group();
    this.root.name = "animales";
    this.meshes = {};
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.up = new T.Vector3(0, 1, 0);
    this.c = new T.Color();
    pelo ||= pelaje(NIGHT);
    sombra ||= sombraAnimal();
    for (const e of Object.keys(ESPECIES)) {
      this.meshes[e] = ["", " lejos"].map((n) => mallaAnimal(cuerpo(e), pelo, sombra, max, "animales " + e + n));
      this.root.add(...this.meshes[e]);
    }
    scene.add(this.root);
  }
  /** lista: los de Animales.lista (una sola especie); yo: { x, z }, desde dónde se los mira. */
  set(lista, yo = null) {
    const e = lista[0]?.especie;
    if (this.last && this.last !== e) for (const m of this.meshes[this.last]) m.visible = false;
    this.last = e;
    if (!e) return;
    const mallas = this.meshes[e],
      fino = !mallas.fino && cuerpoFino(ESPECIES[e].cuerpo || e);
    if (fino) mallas.forEach((m, i) => vestirMalla(m, fino[i])), (mallas.fino = true);
    const n = [0, 0],
      { H, baja } = ESPECIES[e];
    for (const a of lista) {
      const i = yo && Math.abs(a.x - yo.x) + Math.abs(a.z - yo.z) > CERCA ? 1 : 0,
        M = mallas[i],
        k = n[i];
      if (k >= this.max) continue;
      n[i]++;
      const brinco = a.salto > 0 ? 1.1 * Math.sin((Math.PI * a.salto) / 0.5) : 0,
        { andar, extra } = M.geometry.attributes,
        u = a.echado || 0;
      this.q.setFromAxisAngle(this.up, -a.h);
      M.setMatrixAt(k, this.m.compose(this.p.set(a.x, a.y + brinco, a.z), this.q, this.s.setScalar(a.talla)));
      M.setColorAt(k, this.c.set(a.pelo));
      andar.setXYZ(k, a.fase % (2 * Math.PI), a.trote, a.cabeza * (1 - 0.7 * u));
      extra.setXYZW(k, u * u * (3 - 2 * u), 0.35 * Math.sin(a.fase * 0.5 + a.gusto * 40 + (a.reloj || 0) * 2.2) * Math.max(0, Math.sin((a.reloj || 0) * 0.5 + a.gusto * 30)), a.manto || 0, baja ?? 0.6 * H);
    }
    mallas.forEach((M, i) => {
      M.count = n[i];
      M.visible = n[i] > 0;
      if (n[i]) for (const x of [M.instanceMatrix, M.instanceColor, M.geometry.attributes.andar, M.geometry.attributes.extra]) x.needsUpdate = true;
    });
  }
}
