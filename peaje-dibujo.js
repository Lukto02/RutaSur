// Lo que se ve de una playa de peaje (peaje.js): el piso con sus líneas, que va en los lotes de las calzadas de world.js
// (`pintarPlaya`), y las islas, las cabinas, el techo, los carteles y las barreras (`buildToll`). Todo junto en dos o tres
// mallas por peaje; por cuadro sólo se mueven las barreras.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MESA, MEDIA, BARRERA, ISLA } from "./peaje.js";
import { brazo } from "./paso-nivel.js";

// ---------- El piso ----------
/**
 * B: lotes de world.js (asphalt, concrete, lines, verges); height(x, z): suelo ya emparejado. Hormigón donde se para y
 * asfalto en los embudos, como en la foto de Hudson.
 */
export function pintarPlaya(t, B, height) {
  if (t.libre) return;
  const ALTO = 0.012, // sobre los tramos que queden abajo
    y0 = new Map(),
    nivel = (f) => {
      const k = Math.round(f * 100);
      if (!y0.has(k)) y0.set(k, height(...t.punto(f, 0)));
      return y0.get(k);
    },
    // (En la mesa las islas son rectas: el piso y las líneas, también.)
    P = (f, s, h = 0) => {
      const [x, z] = Math.abs(f) < MEDIA + 3 ? t.point(f, s) : t.punto(f, s);
      return [x, nivel(f) + ALTO + h, z];
    };
  const cortes = [];
  for (let f = -t.A; f < t.A - 0.01; ) {
    cortes.push(f);
    let n = f + 4;
    for (const c of [-MESA, MESA]) if (f < c - 0.01 && n > c) n = c;
    f = Math.min(n, t.A);
  }
  cortes.push(t.A);
  for (let i = 1; i < cortes.length; i++) {
    const a = cortes[i - 1],
      b = cortes[i],
      [la, ra] = t.borde(a),
      [lb, rb] = t.borde(b);
    if (Math.abs(a + b) / 2 < MESA) {
      const [p, q, r, s] = [P(a, la), P(b, lb), P(b, rb), P(a, ra)];
      B.concrete.tri(p, q, r, 0xa29f96, [a, 100 + la, b, 100 + lb, b, 100 + rb]);
      B.concrete.tri(p, r, s, 0xa29f96, [a, 100 + la, b, 100 + rb, a, 100 + ra]);
    } else B.asphalt.quad(P(a, la), P(b, lb), P(b, rb), P(a, ra), 0x454950);
    // El canto, hasta el pasto, y la línea de borde.
    for (const [sa, sb, l] of [[la, lb, -1], [ra, rb, 1]]) {
      const q = [P(a, sa), P(b, sb), P(b, sb + l * 0.6, -0.4), P(a, sa + l * 0.6, -0.4)];
      if (l > 0) B.verges.quad(q[0], q[1], q[2], q[3], 0x77785c);
      else B.verges.quad(q[1], q[0], q[3], q[2], 0x77785c);
      B.lines.quad(P(a, sa - l * 0.45, 0.03), P(b, sb - l * 0.45, 0.03), P(b, sb - l * 0.3, 0.03), P(a, sa - l * 0.3, 0.03), 0xcaced0);
    }
  }
  const raya = (a, b, sa, sb, r, col) => B.lines.quad(P(a, sa - r, 0.03), P(b, sb - r, 0.03), P(b, sb + r, 0.03), P(a, sa + r, 0.03), col);
  const BLANCO = 0xecece3,
    AMARILLO = 0xe0b23c;
  // Entre vía y vía: línea llena desde 38 m antes, y delante de cada isla la punta cebrada.
  for (const { off, half, edge } of t.islands)
    for (const s of [-1, 1]) {
      // En mano única las islas tienen líneas de los dos lados; en doble mano también.
      const llega = t.mano ? s < 0 : off * s < 0.1 || off === 0,
        punta = llega ? 11 : 6;
      for (const l of [-1, 1]) raya(s * (MEDIA - 0.5), s * (MEDIA + punta), off + l * half * 0.95, off, 0.07, BLANCO);
      for (let k = 1; k * 1.8 < punta; k++) {
        const w = half * 0.9 * (1 - (k * 1.8) / punta),
          f = s * (MEDIA + k * 1.8);
        B.lines.quad(P(f - 0.18, off - w, 0.03), P(f + 0.18, off - w, 0.03), P(f + 0.18, off + w, 0.03), P(f - 0.18, off + w, 0.03), llega ? AMARILLO : BLANCO);
      }
      if (!edge && llega) for (let f = MEDIA + punta; f < MESA + 5; f += 4) raya(s * f, s * Math.min(f + 4, MESA + 5), off, off, 0.07, BLANCO);
    }
  for (const back of t.mano ? [1] : [1, -1]) {
    const vias = t.vias(back);
    // Bandas de aviso que cruzan la mano y la franja azul de las vías de TelePASE.
    const bordes = (f) => {
      const [l, r] = t.borde(f);
      return t.mano ? [l + 0.8, r - 0.8] : back > 0 ? [ISLA / 2 + 0.3, r - 0.8] : [l + 0.8, -ISLA / 2 - 0.3];
    };
    for (const f of [MESA + 8, MESA + 11, MESA + 14]) {
      const [l, r] = bordes(-f * back);
      B.lines.quad(P(-f * back - 0.25, l, 0.03), P(-f * back + 0.25, l, 0.03), P(-f * back + 0.25, r, 0.03), P(-f * back - 0.25, r, 0.03), AMARILLO);
    }
    for (const v of vias)
      if (v.telepase)
        for (const l of [-1, 1]) for (let f = MEDIA + 1; f < MESA + 4; f += 5) raya(-f * back, -(f + 3) * back, v.off + l * (v.half - 0.25), v.off + l * (v.half - 0.25), 0.16, 0x2f6fb4);
    // Los carriles de la calle se abren y se cierran con los autos: trazos.
    for (let g = 1; g < t.carriles; g++) {
      const a = t.grupo(back, g - 1).at(-1),
        b = t.grupo(back, g)[0];
      if (!a || !b) continue;
      const calle = ((t.carril(g - 1) + t.carril(g)) / 2) * back,
        via = (a.off + b.off) / 2;
      for (const s of [-1, 1])
        for (let f = MESA + 18; f < t.A; f += 8) {
          const en = (q) => calle + (via - calle) * t.abre(q);
          raya(s * f, s * Math.min(f + 3, t.A), en(f), en(f + 3), 0.08, BLANCO);
        }
    }
    if (!t.mano && back > 0)
      for (const s of [-1, 1]) for (let f = MEDIA + 11; f < t.A; f += 4) for (const o of [-0.14, 0.14]) raya(s * f, s * Math.min(f + 4, t.A), o, o, 0.06, 0xd9ae4c);
  }
}

// ---------- Lo que está parado ----------
const paint = new T.MeshLambertMaterial({ vertexColors: true });
const glow = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xfff2d8, emissiveIntensity: 0.55 });
const tint = new T.Color();
function part(list, g, hex) {
  const geo = g.index ? g.toNonIndexed() : g,
    n = geo.attributes.position.count,
    col = new Float32Array(n * 3);
  tint.set(hex);
  for (let i = 0; i < n; i++) tint.toArray(col, i * 3);
  geo.setAttribute("color", new T.BufferAttribute(col, 3));
  geo.deleteAttribute("uv");
  list.push(geo);
  return geo;
}
// x: a la derecha, y: base, z: para atrás (como el auto).
const box = (list, x, y, z, w, h, d, hex, rot = 0) => part(list, new T.BoxGeometry(w, h, d).rotateY(rot).translate(x, y + h / 2, z), hex);
const tube = (list, x, y, z, r0, r1, h, hex, n = 8, open = false) => part(list, new T.CylinderGeometry(r1, r0, h, n, 1, open).translate(x, y + h / 2, z), hex);
function fit(g, text, size, max, x, y) {
  g.font = `700 ${size}px Arial`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `700 ${Math.floor((size * max) / w)}px Arial`;
  g.fillText(text, x, y);
}
// Los carteles de cada vía salen de una sola imagen para todos los peajes: cuatro renglones de 512 × 160.
const FILAS = 5;
let atlas;
function carteles() {
  if (atlas) return atlas;
  atlas = new T.MeshLambertMaterial({ color: 0xffffff });
  if (typeof document === "undefined") return atlas;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160 * FILAS;
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  const fila = (k, fondo, tinta, a, b) => {
    g.fillStyle = fondo;
    g.fillRect(0, k * 160, 512, 160);
    g.strokeStyle = tinta;
    g.lineWidth = 6;
    g.strokeRect(9, k * 160 + 9, 494, 142);
    g.fillStyle = tinta;
    fit(g, a, 74, 460, 256, k * 160 + (b ? 58 : 84));
    if (b) fit(g, b, 42, 440, 256, k * 160 + 118);
  };
  fila(0, "#174f96", "#ffffff", "TELEPASE", "SÓLO · MÁX 40 km/h");
  fila(1, "#14181b", "#ffd21f", "MANUAL", "TELEPASE · EFECTIVO");
  fila(2, "#1f6b3a", "#ffffff", "CAMIONES", "CARGAS ANCHAS");
  fila(3, "#174f96", "#ffffff", "COBRO SIN BARRERA", "TELEPASE · NO SE DETENGA");
  fila(4, "#174f96", "#ffffff", "← TELEPASE", "MANUAL · CAMIONES →");
  atlas.map = atlas.emissiveMap = new T.CanvasTexture(c);
  atlas.map.colorSpace = T.SRGBColorSpace;
  atlas.map.anisotropy = 8;
  atlas.emissive.set(0xffffff); // de noche se leen
  atlas.emissiveIntensity = 0.3;
  return atlas;
}
function cartel(list, fila, x, y, z, w, h, atras = false, rot = 0) {
  const g = new T.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setY(i, 1 - (fila + 1 - uv.getY(i)) / FILAS);
  list.push(g.rotateY((atras ? Math.PI : 0) + rot).translate(x, y, z));
}
function nombre(t, cola) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  if (typeof document === "undefined") m.color.set("#174f96");
  else {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = "#174f96";
    g.fillRect(0, 0, 1024, 96);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    const n = (t.name || "").replace(/estaci[oó]n( de peaje)?|peaje/gi, "").replace(/["“”]/g, "").trim();
    fit(g, ("PEAJE " + n + (cola || "")).trim().toUpperCase(), 74, 980, 512, 51);
    m.map = m.emissiveMap = new T.CanvasTexture(c);
    m.map.colorSpace = T.SRGBColorSpace;
    m.map.anisotropy = 8;
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0.3;
  }
  // Material propio de este peaje: world.js lo suelta con la tesela.
  m.userData.local = true;
  return m;
}

const POST = 0.55; // alto de la barrera sobre la isla
let arm;
/** La barrera: un brazo a rayas de 1 m de largo con el eje en x = 0, para estirar al ancho de la vía. */
function armGeometry() {
  if (arm) return arm;
  const list = [];
  for (let k = 0; k < 8; k++) box(list, (k + 0.5) / 8, -0.05, 0, 1 / 8, 0.1, 0.05, k % 2 ? 0xf2f2ee : 0xd0282a);
  return (arm = mergeGeometries(list));
}
const GALIBO = 5.7, // libre bajo el techo (planos de Vialidad)
  LARGO = 20, // del techo, a lo largo de la calzada
  HUESO = 0xe3d9c9, // su color "hueso" (227, 217, 201)
  AZUL = 0x1f5f9c,
  GRIS = 0xc9ccca;

/**
 * El peaje dibujado en `group`. level: altura de la calzada; suelo(x, z): la de cualquier punto. Devuelve { root, show(d) }:
 * mueve las barreras y esconde todo de lejos. Las luces quedan en t.luces ([x, y, z, ...], para el charco de luz de noche).
 */
export function buildToll(t, group, level, suelo = () => level) {
  const root = new T.Group();
  root.name = "Peaje " + t.name;
  root.position.set(t.x, level, t.z);
  root.rotation.y = -Math.atan2(t.ux, -t.uz);
  const list = [],
    lit = [],
    letras = [];
  t.luces = [];
  const mesh = (g, m, shadow) => {
    const o = new T.Mesh(g, m);
    o.castShadow = o.receiveShadow = shadow;
    root.add(o);
    return o;
  };
  // De (f, s) al dibujo: con la curva de la calle, para lo que va lejos de las cabinas.
  const cs = [t.ux, t.uz],
    local = (x, z) => [-(x - t.x) * cs[1] + (z - t.z) * cs[0], -((x - t.x) * cs[0] + (z - t.z) * cs[1])],
    alto = (x, z) => suelo(x, z) - level;
  let barras = null;
  if (t.libre) portico(t, list, lit, letras, alto, local);
  else {
    barras = cabinas(t, list, lit, letras);
    afuera(t, list, lit, letras, alto, local);
  }
  mesh(mergeGeometries(list), paint, true);
  if (lit.length) mesh(mergeGeometries(lit), glow, false);
  if (letras.length) mesh(mergeGeometries(letras), carteles(), false);
  if (!t.libre) {
    const ancho = Math.min(t.der - t.izq - 2, 17),
      m = nombre(t);
    for (const s of t.mano ? [1] : [1, -1]) mesh(new T.PlaneGeometry(ancho, (ancho * 96) / 1024).rotateY(s > 0 ? 0 : Math.PI).translate((t.der + t.izq) / 2, GALIBO + 0.95, s * (LARGO / 2 + 0.13)), m, false);
  }
  const M = new T.Matrix4(),
    Q = new T.Quaternion(),
    P = new T.Vector3(),
    S = new T.Vector3(),
    E = new T.Euler(0, 0, 0, "YXZ"),
    was = [];
  let arms = null;
  if (barras) {
    arms = new T.InstancedMesh(armGeometry(), paint, t.lanes.length);
    arms.userData.shared = true;
    arms.frustumCulled = false; // se mueven: se esconden con el resto (show)
    arms.castShadow = true;
    root.add(arms);
  }
  const show = (d = 0) => {
    root.visible = d < 1100 || (t.libre && d === Infinity); // el pórtico queda aunque se apaguen los peajes
    if (!root.visible || !arms) return;
    let moved = false;
    for (let i = 0; i < t.lanes.length; i++) {
      const l = t.lanes[i],
        roto = l.roto !== null && l.roto !== undefined,
        key = roto ? 2 : l.open || 0;
      if (was[i] === key) continue;
      was[i] = key;
      moved = true;
      // El eje, a la derecha de la vía; el brazo cruza hacia la izquierda. Rota, un pedazo que quedó torcido.
      P.set(l.off + l.back * l.half, POST + 0.32, -BARRERA * l.back);
      E.set(0, roto ? (l.lado > 0 ? 1.1 : -1.1) : 0, roto ? -0.25 : (1 - brazo(1 - (l.open || 0))) * 1.45);
      Q.setFromEuler(E);
      if (l.back > 0) Q.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI));
      S.set(roto ? 0.8 : 2 * l.half, 1, 1);
      arms.setMatrixAt(i, M.compose(P, Q, S));
    }
    if (moved) arms.instanceMatrix.needsUpdate = true;
  };
  show(0);
  group.add(root);
  root.updateMatrixWorld(true);
  return { root, show };
}

function cabinas(t, list, lit, letras) {
  const cada = t.islands.length > 7 ? 2 : 1;
  t.islands.forEach(({ off, half }, i) => {
    const w = half * 2,
      punta = MEDIA - half;
    // La isla, con la defensa de 0,90 m en cada punta (New Jersey que se angosta) y la nariz a rayas.
    box(list, off, -0.3, 0, w, 0.5, punta * 2, 0xb9b8b1);
    for (const s of [-1, 1]) {
      tube(list, off, -0.3, s * punta, half, half, 0.5, 0xb9b8b1, 14);
      for (let k = 0; k < 3; k++) tube(list, off, 0.2 + k * 0.25, s * (punta + half * 0.1), half * 0.82, half * 0.82, 0.25, k % 2 ? 0x20242a : 0xf0b81c, 14);
      box(list, off, 0.2, s * (punta - 2.2), w * 0.8, 0.7, 4.2, 0xc4c1b8);
      box(list, off, 0.9, s * (punta - 2.2), w * 0.42, 0.12, 4.2, 0xd9d6cc);
    }
    // Cabina: zócalo, vidrio y techito; la ventanilla, del lado del que maneja.
    const c = Math.min(1.5, w - 0.4),
      usada = t.lanes.some((l) => Math.abs(l.off - l.back * (l.half + half) - off) < 0.3);
    if (usada) {
      box(list, off, 0.2, 0, c, 1.0, 3, HUESO);
      box(list, off, 1.2, 0, c - 0.08, 1.05, 2.9, 0x35505f);
      for (const z of [-1.45, -0.45, 1.45]) box(list, off, 1.2, z, c, 1.05, 0.09, GRIS);
      box(list, off, 2.25, 0, c + 0.2, 0.16, 3.4, AZUL);
      box(lit, off, 2.2, 0, c - 0.3, 0.05, 2.2, 0xfff6e6);
    }
    if (i % cada === 0 || i === t.islands.length - 1) for (const z of [-6.6, 6.6]) box(list, off, 0.2, z, 0.34, GALIBO - 0.1, 0.34, 0x8f989c);
  });
  // El techo, a lo ancho de todo: chapa color hueso, cenefa azul y vigas.
  const x0 = t.izq - 0.3,
    x1 = t.der + 0.3,
    W = x1 - x0,
    X = (x0 + x1) / 2;
  box(list, X, GALIBO + 0.45, 0, W, 0.3, LARGO, HUESO);
  box(list, X, GALIBO + 0.02, 0, W - 0.5, 0.06, LARGO - 0.5, 0xd2d3cd);
  for (const z of [-1, 1]) {
    box(list, X, GALIBO + 0.05, z * (LARGO / 2), W + 0.2, 1.75, 0.2, AZUL);
    box(list, X, GALIBO + 0.05, z * (LARGO / 2 + 0.01), W + 0.22, 0.22, 0.22, 0xf2f2ee);
  }
  for (const x of [x0, x1]) box(list, x, GALIBO + 0.05, 0, 0.2, 1.1, LARGO, AZUL);
  t.lanes.forEach((l, i) => {
    for (const z of [-4.5, 4.5]) box(lit, l.off, GALIBO - 0.05, z, 0.4, 0.06, 5.4, 0xfff6e6);
    if (i % 3 === 1 || t.lanes.length < 4) {
      const [x, z] = t.point(0, l.off);
      t.luces.push(x, 0, z);
    }
    // El cartel de la vía bajo la cenefa, el semáforo y el lector.
    const z = l.back * (LARGO / 2 + 0.16),
      fila = l.ancha ? 2 : l.telepase ? 0 : 1;
    cartel(letras, fila, l.off, GALIBO - 0.52, z, Math.min(2.9, l.ancho - 0.4), 0.92, l.back < 0);
    box(list, l.off, GALIBO - 0.98, z - l.back * 0.08, Math.min(2.9, l.ancho - 0.4) + 0.1, 1, 0.1, 0x2a2e33);
    box(lit, l.off + l.back * (l.half - 0.35), GALIBO - 0.25, z + l.back * 0.02, 0.36, 0.36, 0.1, 0x3fd160);
    box(list, l.off, GALIBO - 0.42, l.back * 3.2, 0.7, 0.3, 0.16, 0xf1f1ec);
    // Pie de la barrera.
    const x = l.off + l.back * (l.half + 0.2);
    box(list, x, 0.2, -BARRERA * l.back, 0.32, POST + 0.3, 0.36, 0xf0b81c);
  });
  return true;
}
// Los guardarraíles del borde, los mástiles de luz y el cartel de la entrada.
function afuera(t, list, lit, letras, alto, local) {
  for (const { a, b, medio } of t.rieles) {
    const [xa, za] = local(a[0], a[1]),
      [xb, zb] = local(b[0], b[1]),
      L = Math.hypot(xb - xa, zb - za),
      rot = Math.atan2(xb - xa, zb - za),
      x = (xa + xb) / 2,
      z = (za + zb) / 2,
      y = (alto(a[0], a[1]) + alto(b[0], b[1])) / 2;
    if (medio) {
      box(list, x, y - 0.1, z, 0.58, 0.36, L + 0.1, 0xb0ada5, rot);
      box(list, x, y + 0.26, z, 0.22, 0.6, L + 0.1, 0xbcb9b0, rot);
    } else {
      box(list, x, y + 0.5, z, 0.07, 0.32, L + 0.06, 0xb9bfc2, rot);
      box(list, xa, y - 0.3, za, 0.12, 1.05, 0.12, 0x6f7375);
    }
  }
  for (const [f, s, lado] of t.mastiles) {
    const [wx, wz] = t.punto(f, s),
      [x, z] = local(wx, wz),
      y = alto(wx, wz);
    tube(list, x, y - 0.2, z, 0.17, 0.09, 14, 0x8d9295, 8);
    box(list, x - lado * 1.1, y + 13.6, z, 2.4, 0.1, 0.12, 0x8d9295);
    for (const k of [0.9, 2.1]) {
      box(list, x - lado * k, y + 13.66, z, 0.9, 0.16, 0.5, 0xd5d8cf);
      box(lit, x - lado * k, y + 13.6, z, 0.7, 0.05, 0.4, 0xfff6e6);
    }
    const [lx, lz] = t.punto(f, s - lado * 2);
    t.luces.push(lx, y + 13.6, lz);
  }
}
// Cobro sin barrera: un pórtico que cruza la calzada con las cámaras y las antenas (Illia, Dellepiane, Hinojo).
function portico(t, list, lit, letras, alto, local) {
  const pies = t.pies?.length ? t.pies : [t.der],
    H = 6.1,
    x0 = pies.length > 1 ? t.izq : -t.w0 / 2 + 0.6,
    W = t.der - x0,
    X = (t.der + x0) / 2;
  for (const s of pies) box(list, s, -0.3, 0, 0.42, H + 1.1, 0.42, 0x8f989c);
  for (const y of [H, H + 0.75]) box(list, X, y, 0, W, 0.16, 0.5, 0xa9b0b3);
  for (let x = x0 + 1; x < t.der; x += 1.6) box(list, x, H + 0.1, 0, 0.09, 0.7, 0.4, 0xa9b0b3);
  for (const back of t.mano ? [1] : [1, -1])
    for (let g = 0; g < t.carriles; g++) {
      const x = t.carril(g) * back;
      for (const z of [-0.7, 0.7]) box(list, x, H - 0.32, z, 0.42, 0.26, 0.5, 0xf1f1ec);
      box(list, x, H - 0.1, 0, 0.1, 0.12, 1.6, 0x6f7375);
      box(lit, x + 0.7, H - 0.3, 0.7, 0.18, 0.18, 0.3, 0xdfe8ff);
    }
  const w = Math.min(5.2, W - 1);
  cartel(letras, 3, X, H + 1.75, 0.32, w, w * 0.31);
  box(list, X, H + 0.9, 0.2, w + 0.1, w * 0.31 + 0.1, 0.1, 0x2a2e33);
  if (!t.mano) cartel(letras, 3, X, H + 1.75, -0.32, w, w * 0.31, true), box(list, X, H + 0.9, -0.2, w + 0.1, w * 0.31 + 0.1, 0.1, 0x2a2e33);
}
