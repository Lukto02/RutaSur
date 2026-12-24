// Lo que se ve de vida de ruta (vida.js): el control policial con sus conos, carteles y
// agente. Los peajes: dónde van, en peaje.js; cómo se ven, en peaje-dibujo.js; el tránsito, en peaje-transito.js.
import { agente, andar, gesto, mirar, ventanilla } from "../policia/agentes.js";
import { POSE } from "../gente/gente.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { contact } from "../fisica/collide.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- Geometría ----------
const paint = new T.MeshLambertMaterial({ vertexColors: true });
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
const tube = (list, x, y, z, r0, r1, h, hex, n = 8) => part(list, new T.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), hex);
/** Un cartel pintado. Sin navegador (las pruebas), del color del fondo. */
function sign(w, h, back, draw) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  if (typeof document === "undefined") m.color.set(back);
  else {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    draw(g, w, h);
    m.map = m.emissiveMap = new T.CanvasTexture(c);
    m.map.colorSpace = T.SRGBColorSpace;
    m.map.anisotropy = 8;
    // Como el cartel del taller: de noche se lee.
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0.3;
  }
  return m;
}
function fit(g, text, size, max, x, y) {
  g.font = `700 ${size}px Arial`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `700 ${Math.floor((size * max) / w)}px Arial`;
  g.fillText(text, x, y);
}

// ---------- El control ----------
let kit;
function pieces() {
  if (kit) return kit;
  const cone = [],
    stand = [],
    man = [],
    arms = [],
    lamp = [];
  box(cone, 0, 0, 0, 0.36, 0.04, 0.36, 0x1c1d20);
  for (const [y, r0, r1, h, c] of [[0.04, 0.14, 0.105, 0.22, 0xf0551c], [0.26, 0.105, 0.08, 0.16, 0xf4f4f0], [0.42, 0.08, 0.055, 0.14, 0xf0551c], [0.56, 0.055, 0.025, 0.16, 0xf4f4f0]]) tube(cone, 0, y, 0, r0, r1, h, c, 10);
  // Caballete: dos patas en A y el travesaño.
  for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) part(stand, new T.BoxGeometry(0.05, 1.5, 0.05).rotateX(s * 0.2).translate(x, 0.72, s * 0.15 + 0.03), 0x2a2e33);
  box(stand, 0, 1.44, 0.03, 1.1, 0.05, 0.05, 0x2a2e33);
  part(lamp, new T.SphereGeometry(0.09, 10, 8).translate(0, 1.6, 0.03), 0xffa81c);
  // Agente: uniforme azul, chaleco amarillo con bandas, gorra. Mira a los que llegan (+z).
  const SKIN = 0xb98362,
    NAVY = 0x1b2740,
    VEST = 0xd3f02c;
  for (const s of [-1, 1]) {
    tube(man, s * 0.1, 0.06, 0, 0.075, 0.095, 0.82, NAVY);
    box(man, s * 0.1, 0, 0.04, 0.11, 0.09, 0.27, 0x121316);
  }
  box(man, 0, 0.86, 0, 0.37, 0.12, 0.23, 0x121316);
  part(man, new T.CylinderGeometry(0.215, 0.175, 0.52, 10).scale(1, 1, 0.62).translate(0, 1.22, 0), VEST);
  for (const y of [1.08, 1.28]) part(man, new T.CylinderGeometry(0.208, 0.2, 0.05, 10).scale(1.02, 1, 0.65).translate(0, y, 0), 0xe9ecec);
  tube(man, 0, 1.46, 0, 0.055, 0.055, 0.1, SKIN);
  part(man, new T.SphereGeometry(0.108, 12, 10).scale(0.92, 1.15, 1).translate(0, 1.64, 0), SKIN);
  tube(man, 0, 1.69, 0, 0.118, 0.125, 0.09, NAVY, 12);
  box(man, 0, 1.69, 0.13, 0.17, 0.02, 0.12, NAVY);
  // El brazo derecho, quieto; el otro es aparte, con el hombro en el origen y colgando para abajo.
  tube(man, -0.25, 0.92, 0, 0.042, 0.055, 0.54, NAVY);
  part(man, new T.SphereGeometry(0.05, 8, 6).translate(-0.25, 0.88, 0), SKIN);
  part(arms, new T.CylinderGeometry(0.055, 0.042, 0.54, 8).translate(0, -0.25, 0), NAVY);
  box(arms, 0, -0.68, 0, 0.09, 0.18, 0.035, 0xf4f4f0);
  const board = (text, small) =>
    sign(256, 160, "#f0851c", (g, w, h) => {
      g.strokeStyle = g.fillStyle = "#14181b";
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      fit(g, text, 50, w - 36, w / 2, 62);
      fit(g, small, 34, w - 36, w / 2, 116);
    });
  return (kit = {
    cone: mergeGeometries(cone),
    stand: mergeGeometries(stand),
    lamp: mergeGeometries(lamp),
    man: mergeGeometries(man),
    arm: mergeGeometries(arms),
    face: new T.PlaneGeometry(1.15, 0.72).translate(0, 1.02, 0.17).rotateX(-0.06),
    signs: [board("CONTROL", "POLICIAL"), board("DESPACIO", "MÁXIMA 40")],
    flash: new T.MeshLambertMaterial({ color: 0xffa81c, emissive: 0xff9a10, emissiveIntensity: 0 }),
  });
}

/**
 * El control de vida.js (`vida.control`) puesto en la escena. y(x, z): el alto del piso. Los conos y los carteles vuelan
 * al chocarlos y el agente se corre; el patrullero es un auto de city.js (police.js `post`).
 */
const PI = Math.PI;
export class ControlModel {
  /** gente: la de gente.js, para que el agente sea una de sus figuras (agentes.js); sin ella, la figura quieta de siempre. */
  constructor(c, scene, y, gente = null) {
    const K = pieces();
    this.c = c;
    this.y = y;
    this.time = 0;
    this.root = new T.Group();
    this.root.name = "Control policial";
    this.h = Math.atan2(c.ux, -c.uz);
    this.loose = [];
    const at = (f, s) => [c.x + c.ux * f - c.uz * s, c.z + c.uz * f + c.ux * s];
    const mesh = (g, m, parent = this.root, shadow = true) => {
      const o = new T.Mesh(g, m);
      o.castShadow = shadow;
      o.userData.shared = true;
      parent.add(o);
      return o;
    };
    // Conos: en doble mano, sobre el eje; con dos carriles, una diagonal que cierra el de la izquierda.
    const back = Math.min(48, c.atras);
    for (let f = -back; f <= 16; f += 6) {
      const s = c.mano && f < -18 ? c.corte - (c.corte + c.w / 2 - 0.3) * clamp((-18 - f) / Math.max(6, back - 18), 0, 1) : c.corte;
      this.put(mesh(K.cone, paint), ...at(f, s), 0.14);
    }
    // Carteles en la banquina, con baliza.
    for (const [f, k] of [[-c.atras, 0], [-Math.min(70, c.atras * 0.5), 1]]) {
      const g = new T.Group();
      mesh(K.stand, paint, g);
      mesh(K.face, K.signs[k], g, false);
      mesh(K.lamp, K.flash, g, false);
      this.root.add(g);
      this.put(g, ...at(f, c.w / 2 + 1.3), 0.5);
    }
    this.man = new T.Group();
    mesh(K.man, paint, this.man);
    this.arm = mesh(K.arm, paint, this.man);
    this.arm.position.set(0.25, 1.43, 0);
    if (!gente) this.root.add(this.man);
    this.side = 0.9;
    this.step = 0;
    this.place();
    if (gente) {
      const m = this.man.position;
      this.agente = agente(gente, m.x, m.z, this.h + PI);
      this.agente.y = m.y;
    }
    scene.add(this.root);
  }
  put(o, x, z, r) {
    o.position.set(x, this.y(x, z), z);
    o.rotation.y = -this.h;
    this.loose.push({ o, cap: [x, z, x, z, r], v: null });
  }
  place() {
    const { c } = this,
      s = c.w / 2 + this.side + this.step,
      x = c.x - c.uz * s,
      z = c.z + c.ux * s;
    this.man.position.set(x, this.y(x, z), z);
    this.man.rotation.y = -this.h + 0.25;
  }
  /** p: el auto propio. Devuelve los golpes de este cuadro [{ v, x, z }] para el sonido. */
  update(dt, p) {
    if (!(dt > 0)) return [];
    const { c } = this,
      hits = [],
      v = Math.hypot(p.vx, p.vz);
    this.time += dt;
    pieces().flash.emissiveIntensity = (this.time * 1.6) % 1 < 0.45 ? 3 : 0;
    const car = { A: (p.spec?.len ?? 4.45) / 2, W: (p.spec?.track ?? 1.5) / 2 + 0.15, rr: 0.3 };
    for (const l of this.loose) {
      if (!l.v && v > 0.6 && Math.hypot(l.cap[0] - p.x, l.cap[1] - p.z) < 4) {
        const q = contact(p, l.cap, car);
        if (q) {
          const k = Math.min(1, v / 9);
          l.v = [p.vx * 0.8 - q.nx * 1.5 * k, 1 + 3.2 * k, p.vz * 0.8 - q.nz * 1.5 * k];
          l.w = [4 * k * (q.nx || 0.3), 3 * k, 5 * k];
          hits.push({ v, x: l.cap[0], z: l.cap[1] });
        }
      }
      if (!l.v || l.still) continue;
      const o = l.o.position;
      l.v[1] -= 9.8 * dt;
      o.x += l.v[0] * dt;
      o.y += l.v[1] * dt;
      o.z += l.v[2] * dt;
      l.o.rotation.x += l.w[0] * dt;
      l.o.rotation.y += l.w[1] * dt;
      l.o.rotation.z += l.w[2] * dt;
      const floor = this.y(o.x, o.z) + 0.12;
      if (o.y < floor) {
        o.y = floor;
        l.v = [l.v[0] * 0.55, Math.abs(l.v[1]) * 0.3, l.v[2] * 0.55];
        l.w = l.w.map((x) => x * 0.6);
        if (Math.hypot(...l.v) < 0.4) {
          l.still = true;
          l.o.rotation.set(0, l.o.rotation.y, Math.PI / 2);
        }
      }
    }
    // El agente se tira para atrás si le van encima.
    const m = this.man.position,
      dx = m.x - p.x,
      dz = m.z - p.z,
      d = Math.hypot(dx, dz),
      away = d < 1 ? 0 : Math.abs(dx * p.vz - dz * p.vx) / (v || 1),
      danger = d < 3.2 || (v > 3 && dx * p.vx + dz * p.vz > 0 && d < v * 1.3 && away < 1.9);
    this.step = clamp(this.step + (danger ? 5 : -0.8) * dt, 0, 3.4);
    this.place();
    if (this.agente) return this.aPie(dt, p, danger), hits;
    // Alto: el brazo arriba con la palma al frente. Pase: barre de lado a lado. Esperando, abajo.
    const target = c.quien === "alto" ? -2.75 : c.quien === "pase" ? -1.35 + 0.5 * Math.sin(this.time * 7) : c.quien === "corre" ? -2.2 : -0.1;
    this.arm.rotation.x += (target - this.arm.rotation.x) * Math.min(1, dt * 9);
    this.arm.rotation.z = c.quien === "pase" ? 0.5 * Math.sin(this.time * 7) : 0.12;
    return hits;
  }
  // El agente de verdad: hace la seña desde la banquina, y si parás se acerca a la ventanilla, mira y te da paso.
  aPie(dt, p, danger) {
    const { c, agente: a } = this,
      m = this.man.position,
      parado = c.quien === "alto" && c.k > 0,
      cerca = Math.hypot(p.x - a.x, p.z - a.z) < 12,
      va = parado && !danger ? ventanilla(p, 1) : [m.x, m.z],
      d = andar(a, va[0], va[1], dt, { vel: danger ? 4.5 : 1.7, hq: parado ? p.h - PI / 2 : this.h + PI - 0.25, y: this.y });
    gesto(a, danger ? POSE.nada : parado ? (d < 0.3 ? POSE.ventanilla : POSE.nada) : c.quien === "alto" || c.quien === "corre" ? POSE.alto : c.quien === "pase" ? POSE.pase : POSE.nada, dt);
    if (cerca || c.quien !== "espera") mirar(a, p.x, p.z, dt);
  }
  dispose() {
    // La geometría es de todos los controles: no se suelta.
    this.root.removeFromParent();
  }
}
