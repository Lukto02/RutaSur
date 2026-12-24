// Lo que se ve del Metrobús (bus.js arma la geometría): los lotes por celdas, los materiales y el atlas de carteles de cada tesela.
import * as T from "three";
import { flatNormals } from "../graficos/instancing.js";
import { floorLamps, nightUniforms } from "../cielo/daylight.js";
import { estilo, marca } from "./bus.js";

let mat = null;
function materiales() {
  if (mat) return mat;
  const base = { vertexColors: true, side: T.DoubleSide },
    techado = new T.MeshLambertMaterial({ ...base, name: "bus techado" });
  // Lo de abajo del techo, de noche, con la luz de sus tiras (son cientos: no van como luces de la escena).
  techado.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.78)*night*.42;"));
  return (mat = {
    techado: floorLamps(techado),
    solido: floorLamps(new T.MeshLambertMaterial({ ...base, name: "bus" })),
    vidrio: new T.MeshLambertMaterial({ ...base, transparent: true, opacity: 0.32, depthWrite: false, name: "bus vidrio" }),
    luz: new T.MeshLambertMaterial({ color: 0xf4f2ea, emissive: 0x000000, side: T.DoubleSide, name: "bus luz" }),
  });
}
/** Los refugios se prenden de noche (world.js `cull`). */
let antes = -1;
export function nocheBus() {
  const n = nightUniforms.night.value;
  if (!mat || n === antes) return;
  antes = n;
  mat.luz.emissive.setRGB(2.6, 2.3, 1.8).multiplyScalar(n);
  mat.vidrio.emissive.setRGB(0.05, 0.045, 0.035).multiplyScalar(n);
}

class Lote {
  celdas = new Map();
  constructor(lado, uv = false) {
    this.lado = lado;
    this.conUv = uv;
  }
  parte(p) {
    const k = Math.floor(p[0] / this.lado) + "," + Math.floor(p[2] / this.lado);
    let q = this.celdas.get(k);
    if (!q) this.celdas.set(k, (q = { p: [], c: [], uv: [] }));
    return q;
  }
  quad(a, b, c, d, color) {
    const q = this.parte(a),
      k = tinta(color);
    for (const v of [a, b, c, a, c, d]) q.p.push(v[0], v[1], v[2]), q.c.push(k[0], k[1], k[2]);
    if (this.ground) this.ground.add(a, b, c), this.ground.add(a, c, d);
  }
  // Abajo a la izquierda, abajo a la derecha, arriba a la derecha y arriba a la izquierda del que lee.
  quad4(a, b, c, d, [u0, v0, u1, v1]) {
    const q = this.parte(a);
    for (const v of [a, b, c, a, c, d]) q.p.push(v[0], v[1], v[2]);
    q.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  mallas(group, material, { sombra = false, lejos } = {}) {
    let n = 0;
    for (const q of this.celdas.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(q.p, 3));
      if (this.conUv) g.setAttribute("uv", new T.Float32BufferAttribute(q.uv, 2));
      else g.setAttribute("color", new T.Float32BufferAttribute(q.c, 3));
      flatNormals(g, Int8Array);
      g.computeBoundingSphere();
      const m = new T.Mesh(g, material);
      m.name = "bus";
      m.castShadow = sombra;
      m.receiveShadow = true;
      if (lejos) m.userData.far = lejos;
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      group.add(m);
      n += q.p.length / 9;
    }
    return n;
  }
}
const tintas = new Map();
function tinta(hex) {
  let c = tintas.get(hex);
  if (!c) {
    const k = new T.Color(hex);
    tintas.set(hex, (c = [k.r, k.g, k.b]));
  }
  return c;
}

const ANCHO = 512,
  ALTO = 44;
/** Atlas de una tesela: un renglón por estación y por corredor, y el cartel redondo. fila(clave) → [u0, v0, u1, v1]. */
function atlas(estaciones) {
  const claves = [...new Set(estaciones.flatMap((e) => ["e:" + (e.nombre || e.corredor), "c:" + e.corredor]))].slice(0, 90),
    cual = new Map(estaciones.flatMap((e) => [["e:" + (e.nombre || e.corredor), e], ["c:" + e.corredor, e]])),
    H = 128 + Math.ceil(claves.length / 2) * ALTO,
    c = document.createElement("canvas");
  c.width = ANCHO * 2;
  c.height = H;
  const g = c.getContext("2d"),
    uv = new Map();
  g.fillStyle = "#2a2c30";
  g.fillRect(0, 0, c.width, H);
  // Circulación exclusiva: círculo azul con un colectivo blanco. Afuera del círculo, transparente.
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = "#fff";
  g.beginPath(), g.arc(64, 64, 62, 0, 7), g.fill();
  g.fillStyle = "#1457a8";
  g.beginPath(), g.arc(64, 64, 57, 0, 7), g.fill();
  g.fillStyle = "#fff";
  g.fillRect(36, 30, 56, 58);
  g.fillRect(41, 86, 11, 12);
  g.fillRect(76, 86, 11, 12);
  g.fillStyle = "#1457a8";
  g.fillRect(42, 40, 44, 24);
  g.fillRect(50, 33, 28, 4);
  g.beginPath(), g.arc(47, 76, 5, 0, 7), g.arc(81, 76, 5, 0, 7), g.fill();
  uv.set("exclusivo", [1 / c.width, 1 - 127 / H, 127 / c.width, 1 - 1 / H]);
  const letra = (px, peso = "bold") => (g.font = `${peso} ${px}px Arial, Helvetica, sans-serif`);
  g.textBaseline = "middle";
  claves.forEach((k, n) => {
    const x = (n % 2) * ANCHO,
      y = 128 + (n >> 1) * ALTO,
      e = cual.get(k);
    if (k[0] === "c") {
      const [a, b] = marca(e.corredor);
      g.fillStyle = estilo(e.corredor).banda;
      g.fillRect(x, y, ANCHO, ALTO);
      g.fillStyle = "#17181a";
      letra(30);
      g.fillText(a, x + 14, y + ALTO / 2 + 1);
      const w = g.measureText(a).width;
      letra(24, "normal");
      g.fillText(b, x + 26 + w, y + ALTO / 2 + 2, ANCHO - w - 38);
    } else {
      g.fillStyle = "#202226";
      g.fillRect(x, y, ANCHO, ALTO);
      g.fillStyle = estilo(e.corredor).banda;
      g.fillRect(x, y, 10, ALTO);
      g.fillStyle = "#f6f4ee";
      letra(28);
      g.fillText(e.nombre || marca(e.corredor).join(" "), x + 24, y + ALTO / 2 + 1, ANCHO - 34);
    }
    uv.set(k, [(x + 1) / c.width, 1 - (y + ALTO - 1) / H, (x + ANCHO - 1) / c.width, 1 - (y + 1) / H]);
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  const material = new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05, name: "bus carteles" });
  material.userData.local = true;
  return { material, fila: (k) => uv.get(k) || uv.get("exclusivo") };
}

/** Los pasos del dibujo de una tesela; `pintura` es el lote de pintura de world.js. */
export function* dibujarBus(bus, group, pintura) {
  const M = materiales(),
    lotes = { pintura, solido: new Lote(320), techado: new Lote(320), menudo: new Lote(200), vidrio: new Lote(320), luz: new Lote(500), rotulos: new Lote(260, true) },
    A = atlas(bus.estaciones);
  yield true;
  yield* bus.dibujar(lotes, A.fila);
  let tris = lotes.solido.mallas(group, M.solido, { sombra: true }) + lotes.techado.mallas(group, M.techado, { lejos: 420 }); // la sombra la da el techo
  yield true;
  tris += lotes.menudo.mallas(group, M.techado, { lejos: 150 }) + lotes.vidrio.mallas(group, M.vidrio, { lejos: 260 }) + lotes.luz.mallas(group, M.luz);
  tris += lotes.rotulos.mallas(group, A.material, { lejos: 260 });
  // De noche las bandas están iluminadas de atrás.
  for (const m of group.children) if (m.material === A.material) m.onBeforeRender = () => void (A.material.emissiveIntensity = 0.05 + 0.75 * nightUniforms.night.value);
  bus.tris = tris;
  if (!lotes.rotulos.celdas.size) A.material.map.dispose();
}
