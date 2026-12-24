import * as T from "three";
import { chapaVieja } from "../barrios/oxido.js";

// Carteles con el nombre de las calles en las esquinas (nombres de OpenStreetMap, capa
// transportation_name de OpenMapTiles). Un poste en una esquina de cada cruce con dos chapas, cada
// una paralela a su calle y legible de los dos lados. Todos los nombres de la tesela van en una
// sola textura (atlas) y cada chapa elige su renglón con un atributo por instancia.

const COLS = 4,
  SLOT_W = 256,
  SLOT_H = 48,
  SIZE = 1024,
  // Alto máximo del atlas (4096 entra en cualquier placa WebGL): 85 renglones, 340 chapas.
  MAX_H = 4096;
const STREETS = new Set(["primary", "secondary", "tertiary", "minor"]);

let pole, blade, metal;

// Abreviaturas como en los carteles reales.
export function signText(name) {
  return name
    .replace(/^Avenida\s+/i, "Av. ")
    .replace(/^General\s+/i, "Gral. ")
    .replace(/^Doctor\s+/i, "Dr. ")
    .replace(/^Presidente\s+/i, "Pte. ")
    .replace(/^Coronel\s+/i, "Cnel. ")
    .replace(/^Ingeniero\s+/i, "Ing. ")
    .replace(/^Teniente\s+/i, "Tte. ")
    .replace(/^Almirante\s+/i, "Alte. ")
    .replace(/^Calle\s+/i, "")
    .toUpperCase();
}

/**
 * Cruces de calles con nombre: [{ x, z, a, b }] con a y b = { name, dx, dz, w } (dirección de
 * cada calle saliendo del cruce). Sólo cruces de dos nombres distintos que se cortan.
 */
export function corners(roads) {
  const ends = new Map();
  const key = (x, z) => Math.round(x / 1.5) + "," + Math.round(z / 1.5);
  for (const r of roads) {
    if (!r.name || r.bridge || r.dirt || !STREETS.has(r[5])) continue;
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    if (L < 3) continue;
    for (const [x, z, ox, oz, flow] of [
      [r[0], r[1], r[2], r[3], r.oneway || 0],
      [r[2], r[3], r[0], r[1], -(r.oneway || 0)],
    ]) {
      const k = key(x, z);
      if (!ends.has(k)) ends.set(k, { x, z, arms: [] });
      // flow: mano única saliendo de la esquina (1), llegando (-1) o doble mano (0).
      ends.get(k).arms.push({ name: r.name, dx: (ox - x) / L, dz: (oz - z) / L, w: r[4], flow });
    }
  }
  const out = [];
  for (const { x, z, arms } of ends.values()) {
    if (arms.length < 3) continue;
    const a = arms[0];
    // La otra calle: de nombre distinto y que la corte; el brazo que deja la esquina a la derecha.
    const b = arms
      .filter((b) => b.name !== a.name && Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7)
      .sort((p, q) => (a.dx * q.dz - a.dz * q.dx) - (a.dx * p.dz - a.dz * p.dx))[0];
    if (b) out.push({ x, z, a, b });
  }
  return out;
}

// Dónde va el poste de una esquina: entre los dos brazos, a 1,1 m de cada cordón, o más afuera si ahí hay calzada.
export function cornerSpot(x, z, a, b, blocked) {
  const px = x + a.dx * (b.w / 2 + 1.1) + b.dx * (a.w / 2 + 1.1),
    pz = z + a.dz * (b.w / 2 + 1.1) + b.dz * (a.w / 2 + 1.1),
    l = Math.hypot(a.dx + b.dx, a.dz + b.dz) || 1;
  for (let k = 0; k <= 6; k++) {
    const q = [px + ((a.dx + b.dx) / l) * k, pz + ((a.dz + b.dz) / l) * k];
    if (!blocked?.(...q)) return q;
  }
  return null;
}

// Devuelve las posiciones [x, z] de los postes. dark(x, z) (opcional, regiones): true donde la chapa
// es la de la Capital, negra con letras blancas; en el resto, azul.
// blocked(x, z) (opcional): true sobre una calzada. En una avenida con colectoras la esquina de una calle cae
// en la mano de al lado: en Cerrito y Carlos Pellegrini quedaba el poste a 3 m del cordón. Se corre hacia
// afuera hasta la vereda (6 m como mucho) y si no hay lugar esa esquina va sin chapa.
// owns(x, z) (opcional): sólo los postes que caen en esta tesela; los otros los pone la vecina, que ahí conoce todas las calles.
export function streetSigns(roads, height, group, dark = null, blocked = null, owns = null) {
  const list = corners(roads);
  if (!list.length || typeof document === "undefined") return [];
  pole ??= new T.CylinderGeometry(0.04, 0.05, 1, 6);
  blade ??= new T.PlaneGeometry(1, 1);
  metal ??= new T.MeshLambertMaterial({ map: chapaVieja(), color: 0x5e6265 });
  // El alto del atlas sale de cuántas chapas distintas hacen falta (nombre y flecha de cada cara).
  // Con 1024 × 1024 entraban 84: en una tesela céntrica con muchas calles de mano única (cada una
  // ocupa dos, una flecha por cara) las últimas esquinas se quedaban sin chapa.
  const wanted = new Set();
  for (const { a, b } of list)
    for (const arm of [a, b]) {
      wanted.add(arm.name + "|" + (arm.flow || 0));
      wanted.add(arm.name + "|" + (-arm.flow || 0));
    }
  let HEIGHT = 256;
  while (HEIGHT < MAX_H && Math.floor(HEIGHT / SLOT_H) * COLS < wanted.size) HEIGHT *= 2;
  const MAX = COLS * Math.floor(HEIGHT / SLOT_H);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d");
  const slots = new Map();
  // arrow: flecha de mano única a la derecha (1) o a la izquierda (-1) de la chapa, o sin flecha.
  const slot = (name, arrow = 0, black = false) => {
    const id = name + "|" + (arrow || 0) + (black ? "|n" : "");
    if (slots.has(id)) return slots.get(id);
    // Atlas lleno: la chapa sin flecha antes que ninguna.
    if (slots.size >= MAX) return arrow ? slot(name, 0, black) : null;
    const n = slots.size,
      x = (n % COLS) * SLOT_W,
      y = Math.floor(n / COLS) * SLOT_H;
    // Chapa azul con borde y letras blancas (en la Capital, negra).
    g.fillStyle = black ? "#141516" : "#16406f";
    g.fillRect(x, y, SLOT_W, SLOT_H);
    g.strokeStyle = "#f2f2ee";
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, SLOT_W - 8, SLOT_H - 8);
    const text = signText(name);
    // Calle de mano única: flecha blanca en la punta de la chapa hacia donde se circula (como los
    // carteles de la Capital y de las ciudades del interior), y el nombre en el resto.
    const room = arrow ? SLOT_W - 70 : SLOT_W - 22,
      center = x + SLOT_W / 2 - arrow * 24;
    let size = 26;
    g.font = `bold ${size}px Arial, sans-serif`;
    const width = g.measureText(text).width;
    if (width > room) size = Math.max(11, Math.floor((size * room) / width));
    g.font = `bold ${size}px Arial, sans-serif`;
    g.fillStyle = "#f7f7f2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, center, y + SLOT_H / 2 + 1);
    if (arrow) {
      const tip = arrow > 0 ? x + SLOT_W - 10 : x + 10,
        back = tip - arrow * 40,
        neck = tip - arrow * 16,
        cy = y + SLOT_H / 2;
      g.beginPath();
      g.moveTo(back, cy - 4);
      g.lineTo(neck, cy - 4);
      g.lineTo(neck, cy - 12);
      g.lineTo(tip, cy);
      g.lineTo(neck, cy + 12);
      g.lineTo(neck, cy + 4);
      g.lineTo(back, cy + 4);
      g.closePath();
      g.fill();
    }
    // En UV (la textura se da vuelta en Y).
    const uv = [x / SIZE, 1 - (y + SLOT_H) / HEIGHT];
    slots.set(id, uv);
    return uv;
  };
  const poles = [],
    blades = [],
    uvs = [],
    placed = [];
  const at = (x, y, z, angle, sx, sy, sz) =>
    new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(sx, sy, sz))
      .setPosition(x, y, z);
  for (const { x, z, a, b } of list) {
    // En la esquina entre los dos brazos, sobre la vereda.
    const spot = cornerSpot(x, z, a, b, blocked);
    if (!spot || (owns && !owns(...spot))) continue;
    const [px, pz] = spot;
    if (placed.some(([u, v]) => Math.hypot(u - px, v - pz) < 14)) continue;
    // La cara de adelante de cada chapa lee hacia afuera de la esquina por su calle (+x de la chapa
    // = dirección del brazo); la de atrás, al revés: la flecha va dada vuelta en cada cara.
    const black = !!dark?.(px, pz);
    const ua = slot(a.name, a.flow, black),
      ub = slot(b.name, b.flow, black),
      va = slot(a.name, -a.flow, black),
      vb = slot(b.name, -b.flow, black);
    if (!ua || !ub || !va || !vb) continue;
    placed.push([px, pz]);
    const y = height(px, pz);
    poles.push(at(px, y + 1.45, pz, 0, 1, 2.9, 1));
    // Cada chapa sale del poste hacia su calle; dos caras para leerla de los dos lados.
    [
      [a, ua, va, 2.78],
      [b, ub, vb, 2.55],
    ].forEach(([arm, uv, back, h]) => {
      const angle = Math.atan2(-arm.dz, arm.dx),
        cx = px + arm.dx * 0.45,
        cz = pz + arm.dz * 0.45,
        nx = -arm.dz * 0.012,
        nz = arm.dx * 0.012;
      // La cara de adelante mira hacia (-dz, dx); la de atrás, al revés.
      blades.push(at(cx + nx, y + h, cz + nz, angle, 0.95, 0.18, 1));
      blades.push(at(cx - nx, y + h, cz - nz, angle + Math.PI, 0.95, 0.18, 1));
      uvs.push(...uv, ...back);
    });
  }
  if (!placed.length) return [];
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const material = new T.MeshLambertMaterial({ map: tex });
  material.userData.local = true;
  // El alto del atlas va en el shader: un programa por alto (three.js los reconoce por el texto de
  // onBeforeCompile, que es el mismo para todos).
  material.customProgramCacheKey = () => "chapas" + HEIGHT;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 slot;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vMapUv = vMapUv * vec2(${SLOT_W / SIZE}, ${SLOT_H / HEIGHT}) + slot;`,
      );
  };
  const signs = new T.InstancedMesh(blade.clone(), material, blades.length);
  blades.forEach((m, k) => signs.setMatrixAt(k, m));
  signs.geometry.setAttribute("slot", new T.InstancedBufferAttribute(new Float32Array(uvs), 2));
  signs.computeBoundingSphere();
  const posts = new T.InstancedMesh(pole.clone(), metal, poles.length);
  poles.forEach((m, k) => posts.setMatrixAt(k, m));
  posts.computeBoundingSphere();
  posts.castShadow = true;
  group.add(signs, posts);
  return placed;
}
