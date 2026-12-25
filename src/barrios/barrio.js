import { yuyosDeBaldio } from "../vegetacion/baldio.js";
import { stretches, tramosDeReja } from "./cercos.js";
export { stretches }; // plantas.test.js
import * as T from "three";
import { canopy, luzDeSuelo } from "../vegetacion/foliage.js";
let leafSeed = 345;
const hedge = canopy(
  () => (leafSeed = (1664525 * leafSeed + 1013904223) >>> 0) / 4294967296,
  false,
  // El seto es una pared de hojas a lo largo de la vereda: mirada de costado tiene que seguir llena.
  false,
);
hedge.userData.local = false;
// Ligustro de los cercos de quinta (mapa, tanda 8): la misma textura, más oscura. Con la del seto de las casas
// salía verde amarillento al sol; en la foto de Escobar el ligustro es verde oscuro.
const ligustroMat = hedge.clone();
ligustroMat.color.setRGB(0.68, 0.8, 0.58); // con 0,5 y la luz de una pared, al mediodía era un muro negro (Uspallata)
// Otras especies de cerco (tanda 9): una clara y plateada (eleagnus, fotinia) y una florida (abelia, jazmín): la misma
// textura con puntitos blancos y rosados sobre las hojas (sólo donde ya hay hoja, así no cambia la silueta).
const lightHedgeMat = hedge.clone();
lightHedgeMat.color.setRGB(0.74, 0.82, 0.62);
const blossomMat = hedge.clone();
for (const m of [hedge, ligustroMat, lightHedgeMat, blossomMat]) luzDeSuelo(m); // hojas de todos lados, no una pared
if (typeof document !== "undefined" && hedge.map?.image) {
  const src = hedge.map.image,
    c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d");
  g.drawImage(src, 0, 0);
  const alpha = g.getImageData(0, 0, c.width, c.height).data;
  // Las hojas, algo más oscuras en la textura (y no con el color del material, que también apagaría las flores).
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(25, 40, 20, 0.3)";
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-over";
  let seed = 4721;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 900; k++) {
    const x = rand() * c.width,
      y = rand() * c.height;
    if (alpha[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] < 200) continue;
    g.fillStyle = rand() < 0.6 ? "#fbf6ee" : "#f2c9d6";
    g.beginPath();
    g.arc(x, y, 1.6 + rand() * 1.8, 0, 6.29);
    g.fill();
  }
  blossomMat.map = new T.CanvasTexture(c);
  blossomMat.map.colorSpace = T.SRGBColorSpace;
}
import { closest } from "../fisica/physics.js";
import { contains } from "./suburb.js";
import { enEntrada } from "../calles/rampa.js";
import { dePoste, poste, posteGlsl } from "../calles/poste.js";
import { Ground } from "../fisica/ground.js";
import { floorLamps } from "../cielo/daylight.js";
import { conCine } from "../graficos/cine.js";
import { yuyosCine } from "../graficos/cine-arboles.js"; // Ultra
import { KINDS, pickColor, pickKind } from "../vehiculos/vehicles.js";
import { parkedLod, parkedMeshes } from "../vehiculos/models.js";
import { vuelven } from "../vehiculos/parked.js";
import { repartir } from "../vehiculos/motos-lejos.js";
import { parkedMotos } from "../vehiculos/motos.js";
import { villaStreet } from "./villa.js";
import { zapatillas } from "./basura.js";
// Estilos regionales (agente regiones): vereda, cercos y esculturas según la región.
import { regional, cercoDe } from "./regional.js";
import { escultura } from "./regional-piezas.js";
// Barrios cerrados (plaza.js, agente mapa): adentro no van cercos de casa ni baldíos.
import { gatedAt } from "./plaza.js";
// Calles de quinta y barrio parque (quinta.js, mapa tanda 8): cerco vivo, pilares y portón en la línea.
import { quintaLots, lineOffset } from "./quinta.js";
import { frente } from "./borde.js";
import { baldosa } from "./linea.js";
import { conFranja, franjaDe } from "../calles/costados.js";
import { AVENIDA, dePaso } from "./eje.js"; // la avenida comercial y la ruta que atraviesa el pueblo
import { apagado as sinCalle } from "../calles/asfalto-ciudad.js";
import { pasaTren } from "../calles/rail.js";
import { dibujo } from "../graficos/graficos.js";

// Autos estacionados: modelos glTF de Sketchfab (models.js: Gol, 208, Corolla, R12, Hilux) en su
// versión liviana, instanciados con el color de cada uno; furgones y los que no tienen modelo, los
// de vehicles.js. Antes fueron cajas con una franja negra y después autos armados por código, y en
// las comparaciones con las fotos (c38, co1) seguían siendo lo que más hacía parecer de juguete la calle.

function grille() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#323537";
  for (let i = 0; i < 128; i += 16) g.fillRect(i, 0, 4, 256);
  for (const y of [9, 34, 222, 248]) g.fillRect(0, y, 128, 7);
  g.fillStyle = "#69685e";
  g.fillRect(0, 9, 128, 2);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.27,
  });
}
const bars = grille();
// Alambrado romboidal (malla de 10 cm en diagonal) y yuyos, con transparencia por alphaTest como la reja.
// Los yuyos toman el color del vértice.
function canvasMaterial(w, h, draw, extra = {}) {
  if (typeof document === "undefined") return new T.MeshLambertMaterial();
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  // Fondo casi transparente del color de lo dibujado: con el fondo en negro (rgba 0) las mipmaps
  // mezclan negro en los bordes y de lejos las matas y el alambre se ven como manchas oscuras.
  g.fillStyle = extra.fringe || "rgba(150, 150, 140, 0.03)";
  g.fillRect(0, 0, w, h);
  delete extra.fringe;
  draw(g);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.3, ...extra });
}
const chainLink = canvasMaterial(64, 128, (g) => {
  g.strokeStyle = "#8d9192";
  g.lineWidth = 2;
  for (let k = -128; k < 192; k += 8) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 128, 128);
    g.moveTo(k + 128, 0);
    g.lineTo(k, 128);
    g.stroke();
  }
  g.fillStyle = "#7f8384";
  g.fillRect(0, 0, 64, 3);
});
// Yuyos de banquina y zanja (mapa, tanda 9): pasto alto, tréboles y hojas secas en una franja ancha. Las matas de
// pasto seco de antes (dryGrass: hojas que se abrían desde un punto) puestas en la zanja se veían como agaves en roseta
// (t8/tierra-escobar-3). Acá cada hoja nace en cualquier lugar del ancho, casi derecha, de alto desparejo; el
// color lo pone el vértice (se multiplica).
let weedSeed = 6113;
const weedsMat = canvasMaterial(
  256,
  128,
  (g) => {
    const rand = () => (weedSeed = (1664525 * weedSeed + 1013904223) >>> 0) / 4294967296;
    g.lineCap = "round";
    // Más hojas y más finas, más bajas hacia las puntas del plano y oscuras al pie: con hojas gordas y parejas la mata era un cartón
    // amarillo recortado (La Plata, ronda del 24/12).
    for (let k = 0; k < 330; k++) {
      const x = 4 + rand() * 248,
        alto = (18 + rand() * rand() * 104) * (1 - 0.5 * ((x - 128) / 128) ** 2),
        lean = (rand() - 0.5) * 30,
        ancho = 1.1 + rand() * 1.5,
        [h, s, l] = rand() < 0.22 ? [40 + rand() * 12, 20 + rand() * 14, 58 + rand() * 18] : [70 + rand() * 30, 14 + rand() * 16, 54 + rand() * 24];
      for (let q = 0; q < 3; q++) {
        const P = (t) => [x + lean * t * t, 128 - alto * t];
        g.strokeStyle = `hsl(${h}, ${s}%, ${l * (0.62 + 0.19 * q)}%)`;
        g.lineWidth = ancho * (1.5 - 0.42 * q);
        g.beginPath();
        g.moveTo(...P(q / 3));
        g.quadraticCurveTo(...P((q + 0.55) / 3), ...P((q + 1) / 3));
        g.stroke();
      }
    }
    g.scale(2, 2);
    // Tréboles abajo y alguna hoja seca caída.
    for (let k = 0; k < 26; k++) {
      const x = rand() * 128,
        y = 50 + rand() * 13,
        leaf = rand() < 0.35;
      g.fillStyle = leaf ? `hsl(${25 + rand() * 15}, ${35 + rand() * 20}%, ${48 + rand() * 15}%)` : `hsl(${95 + rand() * 20}, 25%, ${55 + rand() * 15}%)`;
      for (let j = 0; j < (leaf ? 1 : 3); j++) {
        g.beginPath();
        g.ellipse(x + (leaf ? 0 : Math.cos(j * 2.1) * 2.2), y + (leaf ? 0 : Math.sin(j * 2.1) * 2.2), leaf ? 3.5 : 2.2, leaf ? 1.6 : 2.2, rand() * 3, 0, 6.29);
        g.fill();
      }
    }
  },
  { vertexColors: true, fringe: "rgba(150, 160, 120, 0.03)" },
);
luzDeSuelo(weedsMat); // sin esto los de la zanja salían negros en Alta (RP 36)
conCine(weedsMat, yuyosCine, "yuyos");
// Ladrillo visto con juntas (mapa, tanda 6): los pilares del paredón y la tapia de los baldíos eran un
// color plano 0xa4593c que al sol salía naranja de plástico. Una vuelta del canvas son 2 ladrillos por
// 4 hiladas (0,5 × 0,3 m para el común); el ladrillo es rojizo apagado y cada uno algo distinto, la
// junta gris clara. El color del vértice tiñe encima (blanco = como está).
let brickSeed = 4271;
const brickMat = (() => {
  if (typeof document === "undefined") return new T.MeshLambertMaterial({ vertexColors: true });
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const rand = () => (brickSeed = (1664525 * brickSeed + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = "#a8a197";
  g.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++)
    for (let k = -1; k < 2; k++) {
      const x = k * 32 + (row % 2) * 16;
      g.fillStyle = `hsl(${9 + rand() * 9}, ${30 + rand() * 14}%, ${30 + rand() * 11}%)`;
      g.fillRect(x + 1, row * 16 + 1, 30, 14);
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide });
})();
// Pilar de ladrillo de lado 2·s y alto h desde (x, y, z), alineado con (nx, nz), con tapa de hormigón.
function brickPost(brick, cap, x, y, z, nx, nz, s, h) {
  const tx = -nz,
    tz = nx;
  const c = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, k]) => [x + (tx * a + nx * k) * s, z + (tz * a + nz * k) * s]);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = c[i],
      [bx, bz] = c[(i + 1) % 4];
    brick.quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], 0xffffff, (2 * s) / 0.5, h / 0.3);
  }
  const t = c.map(([px, pz]) => [px, y + h, pz]);
  cap.quad(t[0], t[1], t[2], t[3], 0xb3ada3);
}
// floorLamps (gráficos, tanda 5): de noche el charco de las luminarias también en los cordones, las
// veredas y la sombra de contacto de los estacionados (era negro puro).
const metal = floorLamps(new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
}));
// La baldosa de estas franjas (la vereda que sigue hasta la vidriera de un local retirado) era un color liso: en Esquel, San Martín de los
// Andes y Trelew se veía una losa crema al lado de la vereda de la calle, que sí tiene baldosas. Va marcada con +4 en el verde (como la
// chapa) y el sombreador le dibuja los mismos 40 cm y el mismo tono que world.js (roadMat), sin material ni malla de más.
export const embaldosada = (hex) => {
  const c = new T.Color(hex);
  c.g += 4;
  return c;
};
{
  const antes = metal.onBeforeCompile,
    clave = metal.customProgramCacheKey();
  metal.onBeforeCompile = (shader, renderer) => {
    antes.call(metal, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "float baldosaAzar(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }\nvoid main() {")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>${posteGlsl}
 else if(diffuseColor.g>3.){
   diffuseColor.g-=4.;
   vec2 q=lampWorld.xz/.4, e=abs(fract(q)-.5);
   float lejos=length(cameraPosition-lampWorld), junta=smoothstep(.465,.49,max(e.x,e.y))*(1.-smoothstep(14.,45.,lejos));
   vec2 g=lampWorld.xz/1.7, f=fract(g), i=floor(g); f=f*f*(3.-2.*f);
   float mancha=mix(mix(baldosaAzar(i),baldosaAzar(i+vec2(1.,0.)),f.x),mix(baldosaAzar(i+vec2(0.,1.)),baldosaAzar(i+vec2(1.,1.)),f.x),f.y);
   diffuseColor.rgb*=vec3(.6,.58,.54)*(.94+.12*mix(baldosaAzar(floor(q)),.5,smoothstep(20.,60.,lejos)))*(.88+.24*mancha)*(1.-.4*junta);
 }`,
      );
  };
  metal.customProgramCacheKey = () => clave + "baldosa";
}
function beam(batch, a, b, r, color) {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  const u = new T.Vector3()
    .crossVectors(
      v,
      Math.abs(v.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0),
    )
    .normalize()
    .multiplyScalar(r);
  const w = new T.Vector3().crossVectors(v, u);
  const shift = (p, k) => p.map((n, i) => n + k.getComponent(i));
  const vs = [u, w, u.clone().negate(), w.clone().negate()];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    batch.quad(
      shift(a, vs[i]),
      shift(a, vs[j]),
      shift(b, vs[j]),
      shift(b, vs[i]),
      color,
    );
  }
}
// ¿El lote cuyo frente está en x, z es de un local? Va con los comercios de Overture y no con house.storefront, que
// recién se sabe al armar la celda de suburb.js: la reja aparecería según cuál se arme primero. Un negocio en la casa,
// tres a menos de 40 m, o un edificio de 3 pisos: ahí el frente es vidriera, sin reja ni seto. enfrente: la casa cuya
// pared se encontró detrás del lote (en Luján era un edificio largo, con el centro a más de 16 m); sin ella, la más cercana.
export function shopLot(homes, x, z, enfrente = null) {
  let best = enfrente,
    d = enfrente ? 0 : 16;
  for (const h of homes || []) {
    const e = Math.hypot(h.x - x, h.z - z);
    if (e < d) (d = e), (best = h);
  }
  return !!best && (best.pois > 0 || best.poiNear >= 3 || best.zone === "retail" || (best.h >= 7.5 && (best === enfrente || best.poiNear > 0)));
}
/**
 * ¿(x, z), sobre la calle r, está a menos de `gap` del borde de otra que la cruza (más de ~25°)? El tramo que sigue
 * derecho no cuenta, ni las de servicio (una entrada no es una esquina). near: las calles de alrededor.
 */
export function byCorner(near, r, x, z, gap) {
  const dx = r[2] - r[0],
    dz = r[3] - r[1],
    L = Math.hypot(dx, dz) || 1;
  for (const o of near) {
    if (o === r || o.bridge || !["minor", "tertiary", "secondary", "primary", "trunk"].includes(o[5])) continue;
    const ux = o[2] - o[0],
      uz = o[3] - o[1],
      l = Math.hypot(ux, uz) || 1;
    if (Math.abs(dx * ux + dz * uz) > 0.9 * L * l) continue;
    if (closest(x, z, o).d < o[4] / 2 + gap) return true;
  }
  return false;
}
// Mezcla de dos colores hex: k = 0 da a, 1 da b.
const mezcla = (a, b, k) => [16, 8, 0].reduce((s, c) => s | (Math.round(((a >> c) & 255) * (1 - k) + ((b >> c) & 255) * k) << c), 0);
export class Barrio {
  cells = new Map();
  near = [];
  constructor(
    group,
    roads,
    height,
    overlaps,
    sites,
    Batch,
    neighborhood,
    owns,
  ) {
    Object.assign(this, {
      group,
      roads,
      height,
      overlaps,
      sites,
      Batch,
      neighborhood,
      owns,
    });
    for (const r of roads) {
      // Rampas y puentes no tienen veredas ni postes. Las calzadas de mano única de las avenidas con
      // cantero sí (son casi todos los bulevares del país); lo que da a una autopista (colectoras)
      // lo descartan facesHighway en world.js y homesNear, sin casas cerca.
      if (
        !["minor", "tertiary", "secondary", "primary"].includes(r[5]) ||
        r.start ||
        r.end ||
        r.ramp ||
        r.bridge ||
        r.lengthM < 3
      )
        continue;
      const count = Math.ceil(r.lengthM / 118);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = Math.floor((r[0] + (r[2] - r[0]) * t) / 128),
          z = Math.floor((r[1] + (r[3] - r[1]) * t) / 128),
          key = x + "," + z;
        if (!this.cells.has(key))
          this.cells.set(key, { x: x * 128 + 64, z: z * 128 + 64, parts: [] });
        this.cells
          .get(key)
          .parts.push([
            r,
            (i * r.lengthM) / count,
            ((i + 1) * r.lengthM) / count,
          ]);
      }
    }
  }
  // until: hasta qué momento (performance.now()) se pueden armar celdas en este cuadro (World.cull
  // reparte el tiempo). Se arma de la más cercana a la más lejana; a menos de 140 m (los choques y
  // lo que se ve enseguida) se arma igual aunque no quede tiempo. Antes se armaban todas las que
  // entraban en 305 m en el mismo cuadro: al llegar o al medirse los costados en la foto, 20 o 30
  // celdas juntas eran un tirón de medio segundo o más.
  // hold (World.cull, prepare.js): la malla nueva espera escondida si su shader no está compilado.
  // near: hasta dónde se arma aunque no quede tiempo (World.stream lo agranda de a poco en la carga del viaje).
  update(x, z, until = Infinity, hold, near = 140) {
    this.near = [];
    const todo = [];
    for (const c of this.cells.values()) {
      const dist = Math.hypot(c.x - x, c.z - z);
      if (dist < 190) this.near.push(c);
      if (dist < 305 && (!c.mesh || c.stale || c.obra)) todo.push([dist, c]);
      else if (dist > 455) this.abandona(c);
      if (c.mesh) c.mesh.visible = dist < dibujo.barrio;
      if (c.mesh?.visible) this.lod(c, x, z);
      if ((dist > 455 || (c.stale && dist >= 305)) && c.mesh) this.release(c);
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [dist, c] of todo) {
      // La que falta tiene unos milisegundos más por cuadro que la que se rehace: ya está adentro de lo que se ve.
      const hasta = c.mesh ? until : until + 5;
      if (dist > near && performance.now() > hasta) continue;
      // Celda vieja (invalidate): queda la anterior a la vista hasta tener la nueva. La que falta y está encima, de una vez.
      const old = c.mesh;
      if (!this.sigue(c, dist <= near && !old ? Infinity : hasta)) continue;
      // La celda no se mueve: se calculan sus matrices una vez y three no las recorre en cada cuadro.
      c.mesh.updateMatrixWorld(true);
      c.mesh.matrixWorldAutoUpdate = false;
      if (old) this.dispose(old);
      hold?.(c.mesh);
      c.mesh.visible = dist < dibujo.barrio;
      c.lodX = undefined;
      this.lod(c, x, z);
    }
  }
  // Autos estacionados: el modelo cerca y una caja lejos (models.js, parkedLod), revisado cada 4 m
  // que se mueve el auto.
  lod(c, x, z) {
    if (!c.parked || (Math.hypot(x - c.lodX, z - c.lodZ) < 4 && c.lodV === dibujo.v)) return;
    c.lodV = dibujo.v;
    c.lodX = x;
    c.lodZ = z;
    parkedLod(c.parked, x, z, globalThis.__parkedNear ?? dibujo.autos);
    // Motos: enteras a menos de 25 m, reducidas hasta los 90 y después nada.
    if (c.motos) repartir(c.motos, x, z, dibujo.motos);
    for (const m of c.motos ?? []) m.visible = Math.hypot(m.boundingSphere.center.x - x, m.boundingSphere.center.z - z) < dibujo.motos + m.boundingSphere.radius;
  }
  // Una celda de una avenida tarda 20 ms y hasta 107: de un tirón, el que más se repetía al manejar después del de las casas. Como en
  // suburb.js, `sigue` avanza hasta `until` y devuelve si terminó. Lo que se va armando queda en `c.obra`, y las veredas, los cercos y los
  // estacionados de antes siguen para la vista, los choques y el tránsito hasta que se cambia todo junto.
  sigue(c, until) {
    if (!c.obra) {
      c.stale = false;
      c.obra = { pasos: this.armar(c), mesh: null, edges: null, baldios: undefined, ground: null, parked: null, motos: null };
    }
    const { obra } = c,
      cambia = () => {
        for (const k of ["mesh", "edges", "baldios", "ground", "parked", "motos"]) [c[k], obra[k]] = [obra[k], c[k]];
      };
    let fin = false;
    cambia();
    try {
      // Uno por lo menos: con el tiempo ya gastado en otra cosa, una celda no puede quedar parada para siempre.
      do fin = obra.pasos.next().done;
      while (!fin && performance.now() < until);
    } catch (e) {
      cambia(); // queda la celda de antes, entera
      this.abandona(c);
      throw e;
    }
    if (fin) return (c.obra = null), true;
    cambia();
    return false;
  }
  /** Tira lo que se estaba armando: la celda quedó lejos o cambió algo de lo suyo. Nada de eso llegó a la escena ni a la placa. */
  abandona(c) {
    if (!c.obra) return;
    c.obra.pasos.return();
    c.obra = null;
  }
  release(c) {
    this.abandona(c);
    this.dispose(c.mesh);
    c.mesh = null;
    c.edges = null;
    c.ground = null;
    c.stale = false;
    c.parked = null;
    c.motos = null;
  }
  dispose(mesh) {
    mesh.removeFromParent();
    // Los autos comparten la geometría: se libera sólo la instancia.
    for (const m of mesh.children) m.userData.parked ? m.dispose() : m.geometry.dispose();
  }
  // Paredón de los barrios cerrados (plaza.js gated): cada tramo va a la celda de su punto medio
  // (se crea si no había: el paredón también corre detrás de campos sin calles de barrio).
  walls(pieces) {
    for (const w of pieces) {
      const x = Math.floor((w.a[0] + w.b[0]) / 2 / 128),
        z = Math.floor((w.a[1] + w.b[1]) / 2 / 128),
        key = x + "," + z;
      if (!this.cells.has(key)) this.cells.set(key, { x: x * 128 + 64, z: z * 128 + 64, parts: [] });
      const c = this.cells.get(key);
      (c.walls ??= []).push(w);
      this.abandona(c);
      if (c.mesh) c.stale = true;
    }
  }
  // Los costados medidos en la foto llegan después del primer armado: lo construido se marca viejo y
  // update lo rearma de a poco (lo viejo se ve hasta que está lo nuevo).
  // Con (x, z), sólo las celdas de ese lote.
  invalidate(x, z) {
    for (const c of this.cells.values()) {
      if (x !== undefined && (Math.abs(c.x - x) >= 90 || Math.abs(c.z - z) >= 90)) continue;
      this.abandona(c); // mitad con lo de antes y mitad con lo de ahora, no
      if (c.mesh) c.stale = true;
    }
  }
  // Si hay casas a menos de `r` m de (X, Z) (sin datos de casas, se supone que sí).
  homesNear(X, Z, r, minimo = 1) {
    if (!this.neighborhood) return true;
    let hay = 0;
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        const homes = this.neighborhood.cells.get(Math.floor(X / 128) + u + "," + (Math.floor(Z / 128) + v))?.houses;
        if (homes?.some((h) => Math.abs(h.x - X) < r + 20 && Math.abs(h.z - Z) < r + 20 && Math.hypot(h.x - X, h.z - Z) < r && ++hay >= minimo))
          return true;
      }
    return false;
  }
  // Si (X, Z) cae dentro de una casa: frente sobre la línea municipal, sin jardín adelante.
  // Si (X, Z) cae en un uso del suelo que no es de casas (escuela, plaza, comercio, vías…; world.js
  // zones.taken): ahí no van baldíos.
  takenAt(X, Z) {
    return !!this.taken?.some(
      ({ ring, box }) => X >= box[0] && X <= box[1] && Z >= box[2] && Z <= box[3] && contains(ring, X, Z),
    );
  }
  // Adentro de una plaza o de un parque (world.js, plazaRings).
  enPlaza(X, Z) {
    return !!this.plazas?.some(({ ring, box }) => X >= box[0] && X <= box[1] && Z >= box[2] && Z <= box[3] && contains(ring, X, Z));
  }
  // Calles en los 32 m de alrededor (grilla armada una vez por tesela).
  streetsNear(x, z) {
    if (!this.streetGrid) {
      this.streetGrid = new Map();
      for (const r of this.roads)
        for (let a = Math.floor((r[6] - 16) / 32); a <= Math.floor((r[7] + 16) / 32); a++)
          for (let b = Math.floor((r[8] - 16) / 32); b <= Math.floor((r[9] + 16) / 32); b++) {
            const k = a + "," + b;
            if (!this.streetGrid.has(k)) this.streetGrid.set(k, []);
            this.streetGrid.get(k).push(r);
          }
    }
    return this.streetGrid.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || [];
  }
  // wide: también en las celdas de al lado (un edificio largo está anotado en la de su centro).
  builtAt(X, Z, wide = false) {
    if (wide)
      for (const [u, v] of [[-60, -60], [60, -60], [-60, 60], [60, 60]]) {
        const h = this.builtAt.call({ neighborhood: { cells: { get: () => this.neighborhood?.cells.get(Math.floor((X + u) / 128) + "," + Math.floor((Z + v) / 128)) } } }, X, Z);
        if (h) return h;
      }
    const homes = this.neighborhood?.cells.get(Math.floor(X / 128) + "," + Math.floor(Z / 128))?.houses;
    return homes?.find(
      (h) => h.vertices && Math.abs(h.x - X) < 60 && Math.abs(h.z - Z) < 60 && contains(h.vertices, X, Z),
    );
  }
  // La casa que contiene el punto, con una grilla fina de toda la tesela: el cerco pregunta decenas de veces por lote.
  casaEn(X, Z) {
    return this.propia(X, Z) || this.vecina?.(X, Z); // en el borde, también las de la otra tesela (vecinas.js)
  }
  propia(X, Z) {
    if (!this.neighborhood) return;
    if (!this.casasGrid) {
      this.casasGrid = new Map();
      for (const c of this.neighborhood.cells.values())
        for (const h of c.houses) {
          if (h.canopy || !h.vertices) continue;
          let a = Infinity, b = -Infinity, e = Infinity, f = -Infinity;
          for (const [x, z] of h.vertices) (a = Math.min(a, x)), (b = Math.max(b, x)), (e = Math.min(e, z)), (f = Math.max(f, z));
          for (let i = Math.floor(a / 16); i <= Math.floor(b / 16); i++)
            for (let j = Math.floor(e / 16); j <= Math.floor(f / 16); j++) {
              const k = i * 65536 + j;
              this.casasGrid.has(k) ? this.casasGrid.get(k).push(h) : this.casasGrid.set(k, [h]);
            }
        }
    }
    return this.casasGrid.get(Math.floor(X / 16) * 65536 + Math.floor(Z / 16))?.find((h) => contains(h.vertices, X, Z));
  }
  // Obstáculos para los choques (collide.js) a menos de R de (x, z).
  obstacles(x, z, R, out) {
    for (const c of this.near)
      for (const e of c.edges || []) {
        const r = e[4] ?? 0.1;
        // Un auto estacionado va como está (con el auto de sexto elemento): parked.js lo mueve ahí mismo.
        if (x >= Math.min(e[0], e[2]) - R - r && x <= Math.max(e[0], e[2]) + R + r && z >= Math.min(e[1], e[3]) - R - r && z <= Math.max(e[1], e[3]) + R + r) out.push(e[5] ? e : [e[0], e[1], e[2], e[3], r]);
      }
  }
  hit(x, z) {
    for (const c of this.near)
      for (const e of c.edges || [])
        if (
          Math.abs(x - e[0]) < 16 &&
          Math.abs(z - e[1]) < 16 &&
          closest(x, z, e).d < 0.96
        )
          return true;
    return false;
  }
  // Copas medidas en la ortofoto (world.js, con calles de quinta): grilla de 16 m de [x, z, radio].
  canopies(trees) {
    this.crowns = new Map();
    for (const t of trees) {
      const k = Math.floor(t.x / 16) + "," + Math.floor(t.z / 16);
      if (!this.crowns.has(k)) this.crowns.set(k, []);
      this.crowns.get(k).push(t.x, t.z, t.radius || 3);
    }
  }
  // Si hay una copa medida sobre (X, Z).
  crownAt(X, Z) {
    if (!this.crowns) return false;
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        const list = this.crowns.get(Math.floor(X / 16) + u + "," + (Math.floor(Z / 16) + v));
        for (let k = 0; list && k < list.length; k += 3) if (Math.hypot(list[k] - X, list[k + 1] - Z) < list[k + 2]) return true;
      }
    return false;
  }
  // Frente de quinta de un lado de la calle (r.quinta, quinta.js): lote por lote (quintaLots), cerco vivo de
  // ligustro de 1,8 a 3 m sobre la línea municipal con el portón entre dos pilares de ladrillo (de madera o de
  // reja, con faroles arriba en la mitad), alambrado con ligustro detrás o murete con rejas entre pilares.
  // Con la ortofoto: si sobre la línea del lote se miden copas, el cerco sale más alto y no de rejas (en la
  // foto de Escobar no se ve adentro de ningún lote). Todo va en los Batch de la celda (una malla por
  // material): cada 1,4 m de cerco son un frente y un techo opacos (el macizo) y dos tarjetas de hojas
  // cruzadas. Devuelve dónde quedaron los portones (ditch pone ahí la alcantarilla).
  quintaFront({ r, s, start, end, pt, free, b, f, ligustro, light, blossom, brick, wire, edges }) {
    const line = lineOffset(r),
      gates = [];
    const P = (t, o) => {
      const [X, , Z] = pt(t, o, 0);
      return [X, Z];
    };
    const [ax, az] = P(start, 0),
      [bx, bz] = P(start, 1),
      nx = bx - ax,
      nz = bz - az;
    const open = (t) => free(t, line + 0.4, 0.9) && !this.builtAt(...P(t, line + 0.6));
    // Un tramo de cerco vivo de p0 a p1, a o m del borde, de alto H; sparse: ralo (falta uno de cada cinco).
    // Irregular (tanda 9; en t8/tierra-escobar-3 era una pared pareja, de una sola altura y una sola especie,
    // contra la foto donde cada cerco sube y baja, se mete y se sale y deja ver adentro): la altura sigue dos
    // senos largos (±18 %) más un salto chico por paso, la cara se mete o se sale hasta 0,3 m, y donde un tercer
    // seno pasa de 0,8 (una décima parte del largo) el cerco se ralea: sin el macizo opaco, sin la tarjeta cruzada
    // y con una de cada dos tarjetas de abajo, se ve el jardín por los huecos de las hojas. Con más (de 0,55, y
    // tarjetas angostas) cada paso quedaba como un arbusto suelto y el cerco parecía una fila de topiarios. La especie va por lote (ligustro oscuro; claro, como el eleagnus
    // o la fotinia; o florido, como la abelia) y a veces cambia en un tramo del lote.
    const hedgeRun = (p0, p1, o0, H, sd, sparse) => {
      const n = Math.max(1, Math.round((p1 - p0) / 1.4)),
        step = (p1 - p0) / n,
        species = sd % 9 === 2 ? blossom : sd % 9 === 5 || sd % 9 === 7 ? light : ligustro;
      for (let i = 0; i < n; i++) {
        const t0 = p0 + i * step,
          t1 = t0 + step,
          tm = (t0 + t1) / 2;
        if (!open(tm) || (sparse && (sd + i * 7) % 5 === 0)) continue;
        const h = ((Math.sin((sd + i * 13) * 12.9898) * 43758.5453) % 1 + 1) % 1,
          Hs = Math.max(1.3, H * (1 + 0.12 * Math.sin(tm * 0.31 + sd * 1.3) + 0.06 * Math.sin(tm * 0.83 + sd * 0.7)) + (h - 0.5) * 0.15),
          o = o0 + 0.3 * Math.sin(tm * 0.47 + sd),
          thin = sparse || Math.sin(tm * 0.23 + sd * 2.1) > 0.8,
          leaves = species === ligustro && Math.sin(tm * 0.19 + sd * 0.9) > 0.85 ? light : species;
        const Hc = Hs - 0.5,
          green = [0x3b5530, 0x364e2f, 0x415c33][(sd + i) % 3];
        if (!thin) {
          b.quad(pt(t0, o + 0.12, -0.2), pt(t1, o + 0.12, -0.2), pt(t1, o + 0.12, Hc), pt(t0, o + 0.12, Hc), green);
          b.quad(pt(t0, o + 0.12, Hc), pt(t1, o + 0.12, Hc), pt(t1, o + 1.0, Hc), pt(t0, o + 1.0, Hc), green);
        }
        // Dos tarjetas una sobre otra, más anchas que altas: con una sola de todo el alto cada disco de hojas
        // era un óvalo parado y el cerco parecía una fila de cipreses (t8/tierra-escobar, primera vuelta).
        const crown = Hs + 0.18 * Math.sin(tm * 1.7 + sd),
          mid = crown * 0.55,
          span = (w) => [Math.max(p0 - 0.15, tm - w), Math.min(p1 + 0.15, tm + w)];
        const [l0, l1] = span(1.3),
          [u0, u1] = span(1.5);
        if (!thin || i % 2) leaves.quad(pt(l0, o - 0.04, -0.25), pt(l1, o - 0.04, -0.25), pt(l1, o - 0.04, mid + 0.35), pt(l0, o - 0.04, mid + 0.35), 0xffffff, 1, 1);
        leaves.quad(pt(u0, o, mid - 0.35), pt(u1, o, mid - 0.35), pt(u1, o, crown), pt(u0, o, crown), 0xffffff, 1, 1);
        if (!thin) leaves.quad(pt(tm, o - 0.2, 0), pt(tm, o + 1.15, 0), pt(tm, o + 1.15, crown - 0.1), pt(tm, o - 0.2, crown - 0.1), 0xffffff, 1, 1);
        // La cara que da al lote: sin hojas, desde adentro o desde una esquina se veía el macizo pelado, como un muro negro (Uspallata).
        if (!thin) for (const [q0, q1, z0, z1] of [[l0, l1, -0.25, mid + 0.35], [u0, u1, mid - 0.35, crown]]) leaves.quad(pt(q1, o + 1.04, z0), pt(q0, o + 1.04, z0), pt(q0, o + 1.04, z1), pt(q1, o + 1.04, z1), 0xffffff, 1, 1);
      }
    };
    const pillar = (t, h, lamp) => {
      const [X, Z] = P(t, line);
      const y = this.height(X, Z) - 0.2;
      brickPost(brick, b, X, y, Z, nx, nz, 0.2, h + 0.2);
      if (!lamp) return;
      // Farol: caja de vidrio claro con el techito oscuro.
      beam(b, [X, y + h + 0.2, Z], [X, y + h + 0.52, Z], 0.12, 0xefe7cc);
      beam(b, [X, y + h + 0.52, Z], [X, y + h + 0.6, Z], 0.17, 0x262624);
    };
    for (const lot of quintaLots(r, s)) {
      const m = (lot.a + lot.d) / 2;
      if (m < start || m >= end) continue;
      const [X, Z] = P(m, line + 10);
      if ((this.gated?.length && gatedAt(this.gated, X, Z)) || this.takenAt(X, Z)) continue;
      let crowned = 0,
        samples = 0;
      for (let t = lot.a + 2; t < lot.d - 1; t += 4, samples++) if (this.crownAt(...P(t, line + 1))) crowned++;
      const dense = samples > 0 && crowned / samples >= 0.3,
        H = dense ? Math.min(3, Math.max(2.4, lot.H + 0.3)) : lot.H,
        kind = dense && lot.kind === "reja" ? "ligustro" : lot.kind,
        sd = lot.seed;
      const gate = lot.g0 != null && open((lot.g0 + lot.g1) / 2) && open(lot.g0) && open(lot.g1);
      const runs = gate ? [[lot.a, lot.g0 - 0.2], [lot.g1 + 0.2, lot.d]] : [[lot.a, lot.d]];
      for (const [p0, p1] of runs) {
        if (p1 - p0 < 0.4) continue;
        if (kind === "ligustro") hedgeRun(p0, p1, line, H, sd, false);
        else if (kind === "alambrado") {
          // Alambrado de 1,5 m en postes de hormigón cada 2,5 m, con ligustro ralo detrás.
          const n = Math.max(1, Math.round((p1 - p0) / 2.5));
          for (let i = 0; i < n; i++) {
            const t0 = p0 + ((p1 - p0) * i) / n,
              t1 = p0 + ((p1 - p0) * (i + 1)) / n;
            if (!open((t0 + t1) / 2)) continue;
            wire.quad(pt(t0, line - 0.05, -0.1), pt(t1, line - 0.05, -0.1), pt(t1, line - 0.05, 1.5), pt(t0, line - 0.05, 1.5), 0xffffff, (t1 - t0) / 1.2, 1);
            beam(b, pt(t0, line - 0.05, -0.2), pt(t0, line - 0.05, 1.6), 0.06, 0x9c9a92);
          }
          hedgeRun(p0, p1, line + 0.3, Math.min(H, 1.5 + (sd % 10) / 10), sd, true);
        } else {
          // Murete revocado con rejas y pilares de ladrillo cada 3 a 4 m; detrás, en la mitad, ligustro bajo.
          const n = Math.max(1, Math.round((p1 - p0) / 3.5));
          for (let i = 0; i < n; i++) {
            const t0 = p0 + ((p1 - p0) * i) / n,
              t1 = p0 + ((p1 - p0) * (i + 1)) / n;
            if (!open((t0 + t1) / 2)) continue;
            b.quad(pt(t0, line, -0.2), pt(t1, line, -0.2), pt(t1, line, 0.5), pt(t0, line, 0.5), 0xd8d0bf);
            b.quad(pt(t0, line - 0.1, 0.5), pt(t1, line - 0.1, 0.5), pt(t1, line + 0.1, 0.5), pt(t0, line + 0.1, 0.5), 0xc4bcab);
            f.quad(pt(t0, line, 0.5), pt(t1, line, 0.5), pt(t1, line, 1.75), pt(t0, line, 1.75), 0xffffff, (t1 - t0) * 0.9, 1);
            if (i > 0) pillar(t0, 1.95, false);
          }
          if (sd % 2) hedgeRun(p0, p1, line + 0.7, 1.3 + (sd % 5) / 10, sd, false);
        }
      }
      // El choque, sólo donde hay cerco: con una punta libre valía para todo el lote y en Tucumán (Mendoza y
      // Asunción) quedaba una pared invisible de 30 m que cruzaba la calle transversal (README, tanda 11).
      for (const [t0, t1] of stretches(lot.a, lot.d, open)) {
        const A = pt(t0, line + 0.4, 0),
          D = pt(t1, line + 0.4, 0);
        edges.push([A[0], A[2], D[0], D[2], kind === "ligustro" ? 0.5 : 0.15]);
      }
      if (!gate) continue;
      const { g0, g1 } = lot;
      pillar(g0 - 0.2, lot.post, lot.lamps);
      pillar(g1 + 0.2, lot.post, lot.lamps);
      // Portón: tablas verticales de madera con dos travesaños, o una reja; 15 cm más bajo que los pilares.
      const hG = Math.min(lot.post - 0.15, 2);
      if (lot.wood) {
        const n = 9;
        for (let k = 0; k < n; k++) {
          const t0 = g0 + ((g1 - g0) * k) / n + 0.015,
            t1 = g0 + ((g1 - g0) * (k + 1)) / n - 0.015;
          b.quad(pt(t0, line, 0.05), pt(t1, line, 0.05), pt(t1, line, hG), pt(t0, line, hG), [0x6e4b2f, 0x634228, 0x765236][(k + sd) % 3]);
        }
        for (const h of [0.35, hG - 0.45])
          b.quad(pt(g0, line - 0.03, h), pt(g1, line - 0.03, h), pt(g1, line - 0.03, h + 0.12), pt(g0, line - 0.03, h + 0.12), 0x553a22);
      } else f.quad(pt(g0, line, 0.05), pt(g1, line, 0.05), pt(g1, line, hG), pt(g0, line, hG), 0xffffff, (g1 - g0) * 0.9, 1);
      // Entrada de ripio de la calle al portón; con zanja, desde la alcantarilla (ditch: hasta 1,3 m pasando el fondo).
      const tc = (g0 + g1) / 2,
        edgeY = pt(tc, 0, 0)[1];
      let low = Infinity,
        om = 0;
      for (let q = 0.2; q <= 3.6; q += 0.2) {
        const h = pt(tc, q, 0)[1];
        if (h < low) (low = h), (om = q);
      }
      const o0 = edgeY - low > 0.25 ? om + 1.3 : 0;
      if (o0 < line) b.quad(pt(g0, o0, -0.08), pt(g1, o0, -0.08), pt(g1, line + 0.5, -0.08), pt(g0, line + 0.5, -0.08), 0xa89c86);
      gates.push(tc);
    }
    return gates;
  }
  // Altura de la vereda de barrio en (x, z) (ground.js).
  ground(x, z, base) {
    let best = -Infinity;
    for (const c of this.near)
      if (c.ground && Math.abs(x - c.x) < 100 && Math.abs(z - c.z) < 100) best = Math.max(best, c.ground.at(x, z, base));
    return best;
  }
  // Zanja de una calle de tierra, de un lado (ver build): pt(t, o, h) es el punto a t m del comienzo, o m
  // afuera del borde de la calzada y h sobre el terreno. El fondo se busca en el terreno (relieve.js: la
  // zanja arranca a 0,3 m del borde de max(r[4], r.ancho), que puede ser más ancha que r[4]).
  ditch({ r, start, end, pt, b, weeds, homes, gates }) {
    const at = (t, o, y) => {
      const [X, , Z] = pt(t, o, 0);
      return [X, y, Z];
    };
    const bottom = (t) => {
      let y = Infinity,
        o = 0;
      for (let q = 0.2; q <= 3.6; q += 0.2) {
        const h = pt(t, q, 0)[1];
        if (h < y) (y = h), (o = q);
      }
      return [y, o];
    };
    const seedOf = (t) => {
      const [X, , Z] = pt(t, 0, 0);
      return Math.abs(Math.round(X * 7.31 + Z * 3.17));
    };
    const deep = (t) => pt(t, 0, 0)[1] - bottom(t)[0] > 0.25;
    // Agua y matas, de a 3 m.
    for (let a = start; a < end - 0.5; a += 3) {
      const d = Math.min(end, a + 3),
        m = (a + d) / 2;
      if (!deep(m)) continue; // sin relieve o junto a otra calzada: no hay zanja
      const [ym, om] = bottom(m),
        [X, , Z] = pt(m, om, 0);
      if (!this.owns(X, Z) || this.overlaps(X, Z, 0.3, r)) continue;
      const sd = seedOf(m),
        rnd = (j) => ((Math.sin((sd + j) * 12.9898) * 43758.5453) % 1 + 1) % 1;
      // Agua barrosa en charcos sueltos (en la mitad de los tramos), 12 cm sobre el fondo, angosta en las
      // puntas y de 0,8 m en el medio: los bordes quedan enterrados en el talud y tapados por los yuyos.
      // Gris azulado y en una franja continua de 1 m (tanda 7) se leía como un caño celeste de bordes duros
      // (t8/tierra-escobar-3); en la foto de Escobar el agua casi no se ve. Pardo oscuro, que no se
      // confunde con el pasto porque va entre yuyos más claros.
      // Ahora los pinta el sombreador de la zanja (cuneta-tierra.js); acá quedan para ?calle=0.
      if (sinCalle && rnd(1) < 0.5) {
        const ya = bottom(a)[0] + 0.12,
          yd = bottom(d)[0] + 0.12,
          ym = (ya + yd) / 2,
          col = [0x4a4334, 0x433f33, 0x514a3a][sd % 3];
        b.quad(at(a, om - 0.1, ya), at(m, om - 0.4, ym), at(m, om + 0.4, ym), at(a, om + 0.1, ya), col);
        b.quad(at(m, om - 0.4, ym), at(d, om - 0.1, yd), at(d, om + 0.1, yd), at(m, om + 0.4, ym), col);
      }
      // Yuyos en las orillas (pasto alto de 0,3 a 0,65 m, verde con algo seco) y en uno de cada tres tramos, una
      // mata cruzada en el fondo.
      // Matas de 0,8 a 2 m de largo y no una franja entera: corridas a lo largo de todo el tramo eran un peine
      // de pasto parejo y amarillento a cada lado (t9/tierra-escobar-4, primera vuelta).
      for (const [k, off] of [[0, -0.7], [1, 0.75]]) {
        if (rnd(40 + k) < 0.3) continue;
        const o = om + off + (rnd(10 + k) - 0.5) * 0.25,
          h = 0.3 + rnd(20 + k) * 0.35,
          len = 0.8 + rnd(50 + k) * 1.2,
          t0 = a + rnd(60 + k) * Math.max(0, d - a - len),
          t1 = t0 + len,
          col = [0x7f9358, 0x768a52, 0x8e9563, 0x7a8c57][(sd + k) % 4],
          y0 = pt(t0, o, 0)[1] - 0.12,
          y1 = pt(t1, o, 0)[1] - 0.12;
        weeds.quad(at(t0, o, y0), at(t1, o, y1), at(t1, o, y1 + h), at(t0, o, y0 + h), col, len / 1.6, 1);
      }
      if (sd % 3 === 0) {
        const t = a + 0.5 + rnd(30) * (d - a - 1),
          y = bottom(t)[0],
          h = 0.5 + rnd(31) * 0.3;
        weeds.quad(at(t, om - 0.6, y), at(t, om + 0.6, y), at(t, om + 0.6, y + h), at(t, om - 0.6, y + h), 0x8fa462, 0.8, 1);
      }
    }
    // Alcantarilla de la entrada en cada lote de 11 m con casa (los mismos lotes que los cercos), de
    // 3 m de ancho, a un costado del lote. En dos de cada tres, losa de hormigón apoyada en los bordes
    // (el agua pasa por debajo); en el resto, la zanja tapada con tierra sobre un caño, con la boca
    // de hormigón asomando de cada lado. En las calles de quinta (gates, quintaFront), frente a cada portón.
    // [lugar, semilla]: la semilla elige losa o caño y el color.
    const entries = gates ? gates.map((t) => [t, seedOf(t)]) : [];
    if (!gates)
      for (let a = start + 1; a < end - 5; a += 11) {
        const d = Math.min(a + 10.96, end - 1),
          sd = seedOf((a + d) / 2),
          t = sd % 2 ? a + 2 : d - 2;
        const [X, , Z] = pt((a + d) / 2, 12, 0);
        if (homes(X, Z)) entries.push([t, sd]);
      }
    for (const [t, sd] of entries) {
      if (t - 1.5 < start || t + 1.5 > end || !deep(t)) continue;
      const [yb, om] = bottom(t),
        [ox, , oz] = pt(t, om, 0);
      if (!this.owns(ox, oz) || this.overlaps(ox, oz, 0.5, r)) continue;
      const out = om + 1.3,
        t0 = t - 1.5,
        t1 = t + 1.5;
      // Alto de la entrada: del borde de la calzada al terreno de afuera de la zanja.
      const top = (tt, o) => {
        const e0 = pt(tt, 0, 0)[1],
          e1 = pt(tt, out, 0)[1];
        return at(tt, o, e0 + ((e1 - e0) * o) / out + 0.04);
      };
      if (sd % 3 < 2) {
        const col = [0xaaa69c, 0x9d998f, 0xb4afa3][sd % 3];
        b.quad(top(t0, 0), top(t1, 0), top(t1, out), top(t0, out), col);
        // Cantos de la losa (15 cm), de los dos lados.
        for (const tt of [t0, t1]) {
          const p = top(tt, 0),
            q = top(tt, out);
          b.quad([p[0], p[1] - 0.15, p[2]], [q[0], q[1] - 0.15, q[2]], q, p, 0x87837a);
        }
      } else {
        // Tierra apisonada encima del caño y las dos caras en talud hasta el fondo.
        b.quad(top(t0, 0), top(t1, 0), top(t1, out), top(t0, out), 0x6e5d48);
        for (const [tt, k] of [
          [t0, -1],
          [t1, 1],
        ]) {
          const p = top(tt, 0),
            q = top(tt, out),
            foot = tt + k * 0.7;
          b.quad(p, q, at(foot, out, yb), at(foot, 0, yb), 0x5f5040);
          // Boca del caño de 40 cm: aro de hormigón y el agujero oscuro, 2 cm afuera de la cara.
          const mt = tt + k * 0.45;
          b.quad(at(mt, om - 0.3, yb + 0.05), at(mt, om + 0.3, yb + 0.05), at(mt, om + 0.3, yb + 0.55), at(mt, om - 0.3, yb + 0.55), 0x9a968c);
          b.quad(
            at(mt + k * 0.02, om - 0.2, yb + 0.1),
            at(mt + k * 0.02, om + 0.2, yb + 0.1),
            at(mt + k * 0.02, om + 0.2, yb + 0.5),
            at(mt + k * 0.02, om - 0.2, yb + 0.5),
            0x1b1a18,
          );
        }
      }
    }
  }
  /** De una vez (pruebas, survey/). */
  build(c) {
    for (const _ of this.armar(c));
  }
  // En pasos: por tramo y lado de la calle (y adentro cada 12 m de vereda, por lote y por poste), por paño de paredón y por malla.
  *armar(c) {
    c.ground = new Ground();
    const b = Object.assign(new this.Batch(false), { ground: c.ground }),
      f = new this.Batch(false),
      bushes = new this.Batch(false),
      weeds = new this.Batch(false),
      wire = new this.Batch(false),
      brick = new this.Batch(false),
      ligustro = new this.Batch(false),
      light = new this.Batch(false),
      blossom = new this.Batch(false);
    c.edges = [];
    c.baldios = []; // para conurbano.js: la tapia pintada y el microbasural
    c.mesh = new T.Group();
    const cars = [],
      motos = [];
    // Región de la celda (regional.js; this.ll lo pone world.js).
    const reg = this.ll && !globalThis.__sinRegion && c.parts.length ? (c.region ??= regional(...this.ll(c.parts[0][0][0], c.parts[0][0][1]))) : null;
    for (const [r, start, end] of c.parts) {
      const [x, z, u, v, width, kind] = r,
        L = r.lengthM,
        dx = (u - x) / L,
        dz = (v - z) / L;
      for (const s of [-1, 1]) {
        yield;
        // Costado medido como pasto o tierra: sin vereda, cerco ni postes, pero con autos
        // estacionados si hay casas cerca (en la Av. San Martín de Escobar, foto b10, se estaciona
        // sobre la banquina de tierra). Donde world.js ya dibujó la vereda medida, no se pone otra
        // encima (sí los cercos y los postes).
        const side = r.sides?.[s < 0 ? 0 : 1] || 0;
        if (r.facing?.[s < 0 ? 0 : 1]) continue;
        // Calle interna de barrio cerrado o country (acceso privado): asfalto hasta el pasto, sin
        // cordón, vereda, cerco ni autos en la calle; las casas tienen el jardín abierto. El pasto
        // cortado va en franjas de 4 m de dos verdes (las pasadas de la cortadora), hasta 6 m de la
        // calzada o hasta la casa; la ortofoto de lejos es una mancha y de cerca no tiene pasto.
        if (r.private) {
          if (kind === "minor" || kind === "service")
            for (let a = start; a < end - 0.5; a += 4) {
              const d = Math.min(end, a + 4),
                m = (a + d) / 2;
              const P = (t, o) => {
                const X = x + t * dx - s * (width / 2 + o) * dz,
                  Z = z + t * dz + s * (width / 2 + o) * dx;
                return [X, this.height(X, Z), Z];
              };
              const [mx, , mz] = P(m, 1);
              if (!this.owns(mx, mz) || this.overlaps(mx, mz, 0.4, r) || this.builtAt(mx, mz)) continue;
              let far = 6;
              for (const o of [2.5, 4, 5.5]) {
                const [qx, , qz] = P(m, o);
                if (this.builtAt(qx, qz) || this.overlaps(qx, qz, 0.4, r)) {
                  far = o - 0.8;
                  break;
                }
              }
              const col = Math.floor(a / 4 + (s > 0 ? 1 : 0)) % 2 ? 0x5f8a3c : 0x6c9743,
                lift = (p) => [p[0], p[1] + 0.035, p[2]];
              b.quad(lift(P(a, 0.05)), lift(P(d, 0.05)), lift(P(d, far)), lift(P(a, far)), col);
            }
          continue;
        }
        const bare = side === 2 || side === 3;
        const walked = r.walk?.[s < 0 ? 0 : 1];
        const pt = (t, o, h) => {
          const X = x + t * dx - s * (width / 2 + o) * dz,
            Z = z + t * dz + s * (width / 2 + o) * dx;
          return [X, this.height(X, Z) + h, Z];
        };
        // El punto en planta: la altura del suelo es lo caro de pt, y las preguntas de lugar libre no la usan.
        const xz = (t, o) => [x + t * dx - s * (width / 2 + o) * dz, z + t * dz + s * (width / 2 + o) * dx];
        const free = (t, o, pad) => {
          const [a, d] = xz(t, o);
          return (
            this.owns(a, d) &&
            !this.overlaps(a, d, pad, r) &&
            !this.sites.some((site) => site.yardEdge(a, d) < pad + 1)
          );
        };
        const pisa = (t, o, pad) => {
          const [a, d] = xz(t, o);
          // Lejos del cordón también cuenta la calle propia: con `r` ignorada no se veía el asfalto de la esquina (Areco).
          return this.overlaps(a, d, pad, r) || (o > 3 && !!this.overlaps(a, d, Math.min(pad, 1.2)));
        };
        // Barrio popular del RENABAP (villa.js, agente conurbano): sin cordón, vereda, rejas ni autos;
        // postes de madera con la maraña de cables y, en los asentamientos, alambrados.
        if (
          this.villa &&
          villaStreet(this.villa, { r, s, start, end, width, pt, free, b, edges: c.edges, beam, motos, builtAt: (X, Z) => this.builtAt(X, Z) })
        )
          continue;
        // Calle de tierra de barrio (Moreno, Merlo, José C. Paz; mapa, tanda 6): relieve.js cava una zanja
        // a cada lado (ZANJA). En lugar de cordón y vereda: agua quieta en el fondo con matas de pasto
        // verde en los bordes y, en cada lote con casa, la alcantarilla de la entrada (losa de hormigón o
        // caño tapado con tierra). Los cercos, los autos y los cables siguen como en las demás calles.
        // Calle de quinta (quinta.js): cerco vivo y portones en la línea municipal, sin cordón, vereda ni los
        // cercos de 11 m; la banquina medida como pasto también lleva su zanja, con la alcantarilla en los portones.
        const quinta = !!r.quinta?.[s < 0 ? 0 : 1];
        const gates = quinta ? this.quintaFront({ r, s, start, end, pt, free, b, f, ligustro, light, blossom, brick, wire, edges: c.edges }) : null;
        const zanja = r.dirt && (kind === "minor" || kind === "tertiary" || kind === "secondary") && (!bare || quinta);
        if (zanja) this.ditch({ r, start, end, pt, b, weeds, gates, homes: (X, Z) => this.homesNear(X, Z, 16) });
        const strip = (a, d, l, k, h, col) =>
          b.quad(pt(a, l, h), pt(d, l, h), pt(d, k, h), pt(a, k, h), col);
        const face = (batch, a, d, o, h, H, col, rep) =>
          batch.quad(
            pt(a, o, h),
            pt(d, o, h),
            pt(d, o, H),
            pt(a, o, H),
            col,
            rep,
            1,
          );
        // En un lomo o en una barranca, el paño se parte cada 2 m para seguir el piso: entero, la punta del medio quedaba en el aire.
        // Se mira en cuatro puntos y no sólo en el medio: el lomo puede estar corrido hacia una punta.
        const corridos = (a, d, poner) => {
          const y = (t) => pt(t, 3, 0)[1],
            ya = y(a),
            yd = y(d),
            n = [0.2, 0.4, 0.6, 0.8].some((k) => Math.abs(y(a + (d - a) * k) - (ya + (yd - ya) * k)) > 0.12) ? Math.ceil((d - a) / 2) : 1;
          for (let k = 0; k < n; k++) poner(a + ((d - a) * k) / n, a + ((d - a) * (k + 1)) / n);
        };
        // La baldosa del lote de 11 m que contiene a t: el mismo tono hasta la pared.
        const vereda = (t) => {
          const [vx, , vz] = pt(start + 1 + Math.floor((t - start - 1) / 11) * 11 + 5.5, 1.4, 0);
          return baldosa(reg ? reg.calle.vereda : 0xb4afa4, vx, vz);
        };
        // Baldío de a..d: en las fotos del conurbano y del interior (c23, b10, me3) son tierra con
        // pasto seco alto, algún montón de escombro y, al frente, alambrado romboidal, una tapia de
        // ladrillo hueco o nada. La ortofoto ya pinta el piso; acá va lo que tiene alto.
        const vacant = (a, d, seed) => {
          const rnd = (k) => ((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
          const front = seed % 5;
          c.baldios.push({ p: [pt(a, 3.05, 0), pt(d, 3.05, 0), pt(d, 9, 0), pt(a, 9, 0)], tapia: front === 2 });
          if (front < 2) {
            // Alambrado de 1,5 m en postes de hormigón cada 2,5 m.
            corridos(a, d, (p, q) => face(wire, p, q, 3.05, 0.05, 1.5, 0xffffff, (q - p) / 1.2));
            for (let t = a; t <= d + 0.01; t += (d - a) / Math.max(1, Math.round((d - a) / 2.5)))
              beam(b, pt(t, 3.05, 0), pt(t, 3.05, 1.6), 0.06, 0x9c9a92);
            corridos(a, d, (p, q) => {
              const A = pt(p, 3.05, 0),
                D = pt(q, 3.05, 0);
              c.edges.push([A[0], A[2], D[0], D[2], 0.1]);
            });
          } else if (front === 2) {
            // Tapia de ladrillo hueco sin revocar (33 × 18 cm: la vuelta del canvas a 0,66 × 0,72 m),
            // algo más claro y anaranjado que el común; el lado de atrás, más oscuro.
            corridos(a, d, (a, d) => {
              brick.quad(pt(a, 3.1, 0), pt(d, 3.1, 0), pt(d, 3.1, 1.9), pt(a, 3.1, 1.9), 0xf4dccb, (d - a) / 0.66, 1.9 / 0.72);
              brick.quad(pt(a, 3.3, 0), pt(d, 3.3, 0), pt(d, 3.3, 1.9), pt(a, 3.3, 1.9), 0xd8c0b0, (d - a) / 0.66, 1.9 / 0.72);
              strip(a, d, 3.1, 3.3, 1.9, 0x8c5c48);
              const A = pt(a, 3.2, 0),
                D = pt(d, 3.2, 0);
              c.edges.push([A[0], A[2], D[0], D[2], 0.12]);
            });
          }
          // Yuyos (baldio.js), con la textura de pasto alto, tréboles y hojas (weedsMat; las de dryGrass, abiertas desde un punto, se leían
          // como agaves). El fondo del lote puede dar a la calle de atrás o a la transversal: ahí no van (pisa).
          for (const m of yuyosDeBaldio(a, d, rnd, pisa)) for (const h of m.hojas) weeds.quad(...h.map((q) => pt(...q)), m.color, 1, 1);
          // Un montón de escombro (ladrillos, cascotes) en uno de cada dos.
          if (seed % 2) {
            const tt = a + 2 + rnd(300) * (d - a - 4),
              oo = 5 + rnd(301) * 6;
            for (let k = 0; k < 7 && !pisa(tt, oo, 1.6); k++) {
              const u = tt + (rnd(310 + k) - 0.5) * 1.6,
                v = oo + (rnd(320 + k) - 0.5) * 1.2,
                hh = 0.15 + rnd(330 + k) * 0.35;
              beam(b, pt(u, v, 0), pt(u, v, hh), 0.12 + rnd(340 + k) * 0.18, [0x9b5a3f, 0x8b8780, 0xa8a297, 0x7d4a36][k % 4]);
            }
          }
        };
        // Esquinas redondeadas (cornerFillets en world.js): r.cut[lado] = [desde el comienzo, desde el
        // final] hasta donde arranca el arco del cordón. Cerca de esa marca la vereda sigue hasta ahí
        // aunque free() diga que se acerca a otra calzada; antes se cortaba en escalón unos metros
        // antes de la esquina (cenital x7 en Escobar).
        const cut = r.cut?.[s < 0 ? 0 : 1],
          lo = cut?.[0] || 0,
          hi = L - (cut?.[1] || 0);
        for (let a1 = start, k = 0; a1 < end; a1 += 3) {
          if (++k % 4 === 0) yield;
          let a = a1,
            d = Math.min(end, a1 + 3);
          const corner = (lo && a < lo + 6) || (hi < L && d > hi - 6);
          if (corner) {
            a = Math.max(a, lo);
            d = Math.min(d, hi);
            if (d - a < 0.05) continue;
          }
          const m = (a + d) / 2;
          if (bare || walked || zanja || quinta || r.wild) continue;
          if (corner ? !this.owns(...[pt(m, 1.2, 0)[0], pt(m, 1.2, 0)[2]]) : !free(m, 1.2, 1.15) || !free(m, 2.6, 0.6)) continue;
          // Sin casas a 40 m, sin vereda: es un costado de campo o de un predio grande.
          const [X0, , Z0] = pt(m, 8, 0);
          if (!this.homesNear(X0, Z0, 40)) continue;
          // En el borde del pueblo, vereda en algunos lotes y en otros sólo el cordón (borde.js): el frente de 11 m va entero.
          let front = 2;
          if (this.urbanidad && !corner) {
            const lot = start + 1 + Math.floor((m - start - 1) / 11) * 11 + 5.5,
              [ux, , uz] = pt(lot, 8, 0);
            front = frente(this.urbanidad(ux, uz), ux, uz);
            if (!front) continue;
          }
          // Cordillera y Ushuaia: en las calles de barrio muchos lotes no tienen vereda, el pasto llega al cordón (regional.js, banquina).
          if (reg?.calle.banquina && !corner && kind === "minor" && front === 2) {
            const [ux, , uz] = pt(start + 1 + Math.floor((m - start - 1) / 11) * 11 + 5.5, 4.3, 0);
            if (Math.abs(Math.round(ux * 5.13 + uz * 9.7)) % 100 < reg.calle.banquina * 100 && !this.builtAt(ux, uz)) front = 1;
          }
          // Cordón amarillo (prohibido estacionar) en los 12 m antes de una esquina redondeada, como
          // en las veredas de pave() en world.js: en avenidas siempre, en las calles de barrio en una
          // de cada tres esquinas. Casi todas las veredas del conurbano y del interior son de acá y no
          // tenían ninguno (Escobar, fotos e1 y c23).
          const paint = (tc) => {
            const [px, , pz] = pt(tc, 0, 0);
            const q = Math.abs(Math.round(px * 7.31 + pz * 3.17));
            if (reg && q % 100 >= reg.calle.amarillo * 100) return false; // la Quebrada y los valles no pintan cordones (regional.js)
            return kind !== "minor" || q % 3 === 0;
          };
          const yellow = (lo && a < lo + 12 && paint(lo)) || (hi < L && d > hi - 12 && paint(hi));
          strip(a, d, 0.03, 0.24, 0.145, yellow ? 0xd6b54e : 0xd3cfc2);
          face(b, a, d, 0.03, -0.13, 0.145, yellow ? 0xc19c35 : 0x989787);
          // Boca de tormenta: la ranura oscura de 1,4 m en la cara del cordón, a 2 m del arco de la
          // esquina, en una de cada dos esquinas.
          for (const tc of [lo && lo + 2, hi < L && hi - 3.4]) {
            if (!tc || tc < a || tc >= d) continue;
            const [px, , pz] = pt(tc, 0, 0);
            if (Math.abs(Math.round(px * 3.7 + pz * 5.3)) % 2) continue;
            face(b, tc, tc + 1.4, 0.02, -0.02, 0.11, 0x1a1b1c);
          }
          // Del lado del cantero de su mano (las ramblas de La Plata, Av. 60 en lp1) no hay vereda
          // sino pasto, salvo que la foto mida el costado sin pasto.
          if (front === 1 || (r.island === s && (r.verge?.[s < 0 ? 0 : 1] ?? 50) >= 15)) {
            strip(a, d, 0.24, 3, 0.11, 0x6e8a4a);
            continue;
          }
          // Franja de pasto junto al cordón en las calles de barrio, salvo frente a una casa sobre la
          // línea municipal (comercios del centro de Escobar, foto e24: vereda de baldosa entera
          // hasta la vidriera). Se mira a 1,3 m detrás de la vereda, cada 3 m.
          const [X1, , Z1] = pt(m, 4.3, 0);
          // Acequia de Cuyo (World.load la marca por región, acequiaZone en world.js): canal abierto
          // en lugar de la franja junto al cordón, con el fondo apenas sobre el terreno.
          if (this.acequias) {
            strip(a, d, 0.24, 1.05, -0.12, 0x4f483d);
            face(b, a, d, 0.24, -0.12, 0.145, 0x87837a);
            face(b, a, d, 1.05, -0.12, 0.123, 0x948f85);
            // En la esquina la acequia pasa bajo la vereda redondeada (roundCorners en world.js) por
            // un caño: la boca, una pared de hormigón con el agujero oscuro, en lugar del canal
            // abierto que se veía cortado.
            for (const tc of corner ? [a === lo && lo, d === hi && hi < L && hi] : [])
              if (tc) {
                // El agujero, 1 cm hacia el canal para que no titile contra la pared.
                const cap = (tt, o0, o1, h0, h1, col) => b.quad(pt(tt, o0, h0), pt(tt, o1, h0), pt(tt, o1, h1), pt(tt, o0, h1), col);
                cap(tc, 0.24, 1.05, -0.12, 0.13, 0x8d897f);
                cap(tc + (tc === lo ? 0.01 : -0.01), 0.42, 0.87, -0.1, 0.06, 0x18191a);
              }
          } else
            strip(
              a,
              d,
              0.24,
              1.05,
              0.105,
              // Sin pasto en el centro de Salta, Jujuy y Tucumán (regional.js, calle.pasto).
              // Tampoco en el centro de cualquier ciudad ni donde la foto no lo midió, y no todas son de pasto (costados.js).
              kind === "minor" && !this.builtAt(X1, Z1) && reg?.calle.pasto !== false && conFranja(r, s < 0 ? 0 : 1) ? (reg?.calle.franja ?? franjaDe(...pt(start + 1 + Math.floor((m - start - 1) / 11) * 11 + 5.5, 0.6, 0).filter((_, k) => k !== 1))) : 0xa09a90,
            );
          strip(a, d, 1.05, 3, 0.123, embaldosada(vereda(m)));
          strip(a, Math.min(a + 0.032, d), 1.05, 3, 0.129, 0x716d65);
          // Escultura en la vereda, pasando la esquina (Resistencia, la ciudad de las esculturas).
          if (reg?.calle.esculturas && lo && a <= lo + 4 && lo + 4 < d) {
            const [ex, ey, ez] = pt(lo + 4, 2, 0.123),
              es = Math.abs(Math.round(ex * 5.7 + ez * 3.1));
            if (es % 100 < reg.calle.esculturas * 45 && this.owns(ex, ez)) {
              escultura((p, col) => b.quad(p[0], p[1], p[2], p[3], col), ex, ey, ez, dx, dz, es);
              c.edges.push([ex - 0.01, ez, ex + 0.01, ez, 0.6]);
            }
          }
        }
        if (!bare && !quinta && (kind === "minor" || kind === "tertiary" || (!r.wild && r.island !== s && (kind === "secondary" || kind === "primary")))) {
          // La reja sigue la línea municipal pero no atraviesa la casa que llega hasta ahí, no va pegada a una pared y dobla en la esquina
          // justo donde nace la de la otra calle (iba a 1 m del cordón ajeno y se cruzaban).
          const construido = (t, o) => this.casaEn(...xz(t, o)),
            // Se guarda: el mismo punto se pregunta para la reja, la vereda y la vuelta de la medianera.
            cruzan = new Map(),
            enEsquina = (t, gap = 2.9) => {
              const k = Math.round(t * 20) * 8 + (gap > 3 ? 1 : 0);
              if (!cruzan.has(k)) cruzan.set(k, byCorner(this.streetsNear(...xz(t, 3)), r, ...xz(t, 3), gap));
              return cruzan.get(k);
            },
            contraPared = (t) => !!(construido(t, 3) || construido(t, 3.6) || construido(t, 4.2) || construido(t, 4.8)),
            abierto = (t) => free(t, 3, 0.7) && !enEsquina(t),
            panos = [];
          for (let a = start + 1; a < end - 5; a += 11) {
            yield;
            const d = end - 1 - (a + 10.96) < 5 ? end - 1 : a + 10.96;
            const tramos = tramosDeReja(a, d, { abierto, contraPared, enEsquina });
            const entero = free(a, 3, 1) && free(d, 3, 1) && free((a + d) / 2, 3, 1.4);
            if (!entero && !tramos.length) continue;
            const [X, , Z] = pt((a + d) / 2, 12, 0);
            // Detrás está el paredón de un barrio cerrado (o adentro de uno): sin cerco ni baldío.
            if (this.gated?.length && gatedAt(this.gated, X, Z)) continue;
            // Ni entre dos manos o contra otra calle: ahí no hay fondo de lote (quedaba un paño solo en el cantero).
            if (pisa((a + d) / 2, 5.5, 0.3) || pisa((a + d) / 2, 8, 0.3)) continue;
            // Del lado de una plaza no hay lote: la cercaban por el kiosco de adentro o por las casas de enfrente.
            if (this.enPlaza(X, Z) || this.enPlaza(pt((a + d) / 2, 5, 0)[0], pt((a + d) / 2, 5, 0)[2])) continue;
            // Por acá pasa el tren: la reja del lote cruzaba las vías (Don Bosco, Escobar).
            if (this.vias?.length && pasaTren(this.vias, pt(a, 5, 0), pt(d, 5, 0), 4)) continue;
            if (this.neighborhood) {
              // Frente cerrado por linea.js (tapia, playón, obra, reja): la vereda llega hasta ahí.
              const [cx, , cz] = pt((a + d) / 2, 3.3, 0);
              if (this.neighborhood.loteEn?.(cx, cz)) continue;
              // En la ruta que pasa por el pueblo (RP 63, Dolores) no hay vereda ni reja: la explanada, de tierra apisonada o de brea vieja, va de la
              // calzada a la pared. En tiras de 3 m, que sigan el suelo.
              if (dePaso(r, this.streetsNear(...xz((a + d) / 2, 0))) && this.homesNear(X, Z, 28)) {
                const piso = [0x8f8778, 0x77736b, 0x9a8f7c, 0x6b6964][Math.abs(Math.round(X * 0.01) + Math.round(Z * 0.01)) % 4];
                for (let t0 = a; t0 < d - 0.1; t0 += (d - a) / 3) {
                  const t1 = t0 + (d - a) / 3 + 0.04,
                    tm = (t0 + t1) / 2;
                  let hasta = 3.4;
                  while (hasta < 21 && !construido(tm, hasta) && !pisa(tm, hasta + 1, 0.3)) hasta += 1.5;
                  for (let o = 0.24; o < hasta; o += 3) strip(t0, t1, o, Math.min(hasta, o + 3), 0.137, piso);
                }
                continue;
              }
              // En el centro la baldosa sigue hasta la fachada del edificio en altura: quedaban 5 m de pasto (General Espejo, Mendoza).
              if (r.centro && !sinCalle)
                for (let k = 0; k < 3; k++) {
                  const t0 = a + ((d - a) * k) / 3,
                    t1 = a + ((d - a) * (k + 1)) / 3,
                    tm = (t0 + t1) / 2;
                  if (!abierto(tm)) continue;
                  for (let o = 2.9; o < 9.6; o += 0.4) {
                    const [wx, , wz] = pt(tm, o, 0),
                      h = this.builtAt(wx, wz, true);
                    if (!h) continue;
                    if (h.h >= 9) strip(t0, t1, 2.8, o + 0.3, 0.121, embaldosada(vereda(tm)));
                    break;
                  }
                }
              const homes = this.neighborhood.cells.get(
                Math.floor(X / 128) + "," + Math.floor(Z / 128),
              )?.houses;
              if (
                !homes?.some(
                  (h) => h.h < 9 && Math.hypot(h.x - X, h.z - Z) < 16,
                )
              ) {
                // Sin casa en el lote pero con casas en la cuadra: baldío.
                if (
                  entero &&
                  !homes?.some((h) => Math.hypot(h.x - X, h.z - Z) < 10) &&
                  // Entre monoblocks (Fuerte Apache, captura t5/monoblocks) el lote sin casa es el
                  // pasto común del complejo, sin alambrado ni tapia: no es baldío.
                  !homes?.some((h) => h.h >= 9 && Math.hypot(h.x - X, h.z - Z) < 35) &&
                  [[(a + d) / 2, 5], [a + 2, 8], [d - 2, 8], [(a + d) / 2, 12], [a + 1, 3.2], [d - 1, 3.2]].every(([tt, oo]) => !construido(tt, oo)) &&
                  this.homesNear(X, Z, 40, 4) && // un baldío es un hueco entre casas, no la ladera al lado de la última
                  !this.takenAt(X, Z)
                )
                  vacant(a, d, Math.abs(Math.round(a * 41 + L * 3 + s * 29)));
                continue;
              }
              // Casa con la pared sobre la línea municipal: el frente es la pared, sin reja. Antes la
              // reja, los pilares y el seto quedaban metidos en la fachada.
              for (const [p, q] of stretches(a, d, (t) => contraPared(t) && abierto(t), 0.7)) strip(p, q, 2.8, 4.2, 0.12, embaldosada(vereda((a + d) / 2))); // la vereda llega hasta la pared
              if (!tramos.length) continue;
              // Hasta dónde llega el frente (la pared), mirado en tres partes del lote.
              const wall = (t) => {
                for (let o = 3.5; o < 10; o += 0.5) {
                  const [wx, , wz] = pt(t, o, 0),
                    h = this.builtAt(wx, wz, true);
                  if (h) return { o, h };
                }
                return null;
              };
              const parts = [0, 1, 2].map((k) => [a + ((d - a) * k) / 3, a + ((d - a) * (k + 1)) / 3]).map(([t0, t1]) => [t0, t1, wall((t0 + t1) / 2)]);
              // En la avenida comercial (eje.js) no hay reja aunque esa casa no sea un local: Bv. España, Villa María.
              // Tampoco sobre la calle de al lado en la casa de la esquina: la rotisería daba la vuelta y la tapaba la reja.
              const esquinaDe = (t) => this.streetsNear(...xz(t, 3)).some((o) => o !== r && AVENIDA.has(o[5]) && closest(...xz(t, 3), o).d < o[4] / 2 + 16 && this.neighborhood.ejeEn?.(...xz(t, 3), o) >= 0.45);
              if (
                shopLot(homes, X, Z, (parts[1][2] || parts[0][2] || parts[2][2])?.h) ||
                this.neighborhood.ejeEn?.(...xz((a + d) / 2, 0), r) >= 0.45 ||
                (!AVENIDA.has(r[5]) && (esquinaDe(a) || esquinaDe(d)))
              ) {
                // La vereda del comercio sigue hasta la vidriera: sin la reja quedaba una franja de tierra.
                for (const [t0, t1, w] of parts) if (w) strip(t0, t1, 3, w.o + 0.3, 0.121, embaldosada(vereda((a + d) / 2)));
                continue;
              }
            }
            const seed = Math.abs(Math.round((a + 2) * 33 + L * 7 + s * 17));
            // En la esquina va siempre: si no, el cerco de la otra calle terminaba en un pilar con el patio abierto al lado.
            const esquina = enEsquina(a - 0.8) || enEsquina(d + 0.8);
            if (seed % 6 === 0 && !esquina) continue;
            if (reg && ((seed * 31337) >>> 4) % 100 < reg.calle.abierto * 100) continue; // jardín abierto a la calle
            const H = reg ? reg.calle.alto[0] + ((seed % 4) / 3) * (reg.calle.alto[1] - reg.calle.alto[0]) : 1.55 + (seed % 4) * 0.15;
            const color = reg ? ((c) => c[seed % c.length])(cercoDe(reg, seed)) : [0xb69d84, 0xaf795b, 0xd4cdbb, 0x847971][seed % 4];
            // El portón va en el tramo más largo; los demás, reja corrida.
            const largo = tramos.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p));
            for (const tramo of tramos) {
              const [a, d] = tramo,
                gate = tramo === largo && d - a > 2.2 ? a + Math.min(3.15, (d - a) * 0.55) : a;
              if ((reg ? ((seed * 7919) >>> 3) % 100 < reg.calle.hedge * 100 : seed % 3 === 1) && d - gate > 2 && free((gate + d) / 2, 3.9, 1)) {
                for (let t = gate + 0.55; t < d - 0.4; t += 0.76) {
                  if (contraPared(t + 0.6) || contraPared(t - 0.6)) continue;
                  const crown = 1.3 + 0.65 * Math.abs(Math.sin(t * 75));
                  face(
                    bushes,
                    t - 0.96,
                    t + 0.96,
                    3.64 + 0.19 * Math.sin(t * 11),
                    0.04,
                    crown,
                    0xffffff,
                    1,
                  );
                  bushes.quad(
                    pt(t, 3.1, 0.04),
                    pt(t, 4.7, 0.04),
                    pt(t, 4.7, crown),
                    pt(t, 3.1, crown),
                    0xffffff,
                    1,
                    1,
                  );
                }
              }
              const valla = reg && ((seed * 48271) >>> 5) % 100 < reg.calle.valla * 100;
              if (valla) {
                // Valla de varas (cordillera, Tierra del Fuego): tres largueros de madera sobre postes, la entrada abierta.
                const madera = [0x7a5a3c, 0x6b4e35, 0x8d6f4e, 0xe6e2d8][seed % 4];
                corridos(gate, d, (p, q) => {
                  for (const h of [0.3, 0.62, H - 0.1]) face(b, p, q, 3, h - 0.055, h + 0.055, madera);
                });
                for (let t = gate, k = Math.max(1, Math.round((d - gate) / 2.4)), i = 0; i <= k; i++) beam(b, pt(t + ((d - gate) * i) / k, 3.06, -0.1), pt(t + ((d - gate) * i) / k, 3.06, H + 0.04), 0.07, madera);
              } else {
                corridos(gate, d, (p, q) => {
                  face(b, p, q, 3, 0, 0.5, color);
                  face(f, p, q, 3, 0.48, H, 0xffffff, (q - p) * 0.9);
                });
                if (gate > a) {
                  face(f, a, gate, 3, 0.14, H, 0xffffff, (gate - a) * 1.2);
                  face(b, a, gate, 3, 0.14, 0.34, 0x393e40);
                }
              }
              if (gate > a) strip(a, gate, 0.24, 1.07, 0.13, 0xaaa398);
              for (const t of valla ? [] : gate > a ? [a, gate, d] : [a, d])
                beam(b, pt(t, 3, 0), pt(t, 3, H + 0.09), 0.19, color);
              // Quinto valor: medio espesor para los choques (collide.js); un cerco, 0,1 m.
              corridos(a, d, (p, q) => c.edges.push([pt(p, 3, 0)[0], pt(p, 3, 0)[2], pt(q, 3, 0)[0], pt(q, 3, 0)[2], 0.1]));
              panos.push({ a, d, H, color, valla });
            }
          }
          // Donde el cerco se corta sin pared ni esquina, la medianera baja vuelve hasta la casa: antes quedaba un paño suelto en el pasto.
          panos.forEach((q, i) => {
            for (const [t, m, otro] of [[q.a, -1, panos[i - 1]?.d], [q.d, 1, panos[i + 1]?.a]]) {
              if (q.valla || (otro !== undefined && Math.abs(otro - t) < 1) || contraPared(t + m * 0.6) || enEsquina(t, 5.5) || t < start + 1.5 || t > end - 1.5) continue;
              let o = 3;
              while (o < 9 && !construido(t, o + 0.4) && !pisa(t, o + 0.4, 1)) o += 0.4;
              if (o < 3.8) continue;
              const alto = q.H * 0.9;
              // Al pie de un talud el piso se quiebra en menos de 2 m: ahí, pasos de medio metro.
              const n0 = Math.ceil((o - 3) / 1.6), Y = [...Array(n0 * 2 + 1)].map((_, i) => pt(t, 3 + ((o - 3) * i) / (n0 * 2), 0)[1]);
              const quiebra = Y.some((y, i) => i > 0 && i < n0 * 2 && Math.abs(y - (Y[i - 1] + Y[i + 1]) / 2) > 0.06);
              for (let k = 0, n = quiebra ? n0 * 3 : n0; k < n; k++) {
                const p = 3 + ((o - 3) * k) / n, w = 3 + ((o - 3) * (k + 1)) / n, A = pt(t, p, 0), D = pt(t, w, 0);
                for (const e of [-0.08, 0.08]) b.quad(pt(t + e, p, -0.1), pt(t + e, w, -0.1), pt(t + e, w, alto), pt(t + e, p, alto), q.color);
                b.quad(pt(t - 0.08, p, alto), pt(t + 0.08, p, alto), pt(t + 0.08, w, alto), pt(t - 0.08, w, alto), q.color);
                c.edges.push([A[0], A[2], D[0], D[2], 0.1]);
              }
            }
          });
        }
        yield;
        // Autos estacionados junto al cordón, del lado de la calzada. En mano única angosta, sólo a
        // la derecha: en Escobar las fotos de Panoramax los muestran ahí (la izquierda es regla de la
        // Capital, que no arma barrio.js); en doble mano angosta, de un solo lado. Ni a menos de ~5 m
        // de otra calzada (esquinas, entradas) ni en calles de tierra.
        if (
          ["minor", "tertiary", "secondary", "primary"].includes(kind) &&
          !(r.campo > 0.5 && kind !== "minor") && // en la ruta abierta nadie estaciona sobre la calzada, aunque haya una casa (Pergamino)
          !r.dirt &&
          !r.ramp &&
          !r.bridge &&
          !r.ring &&
          !(r.tope && kind !== "minor") && // con colectora al lado (colectoras.js) se estaciona en la colectora
          r.island !== s &&
          width >= 6
        ) {
          const travel = r.oneway ? r.oneway : s;
          const right = r.oneway ? s === r.oneway : s === 1;
          const allowed = r.oneway ? width >= 8.5 || right : width >= 7.5 || right;
          if (allowed)
            for (let t = Math.ceil(start / 5.6) * 5.6 + 2.8; t < end - 2.8; t += 5.6) {
              // En un paso a nivel, no: quedaba uno abajo de la barrera.
              if (this.vias?.length && pasaTren(this.vias, pt(t - 9, 0, 0), pt(t + 9, 0, 0), 1.5)) continue;
              const seed = Math.abs(Math.round(r[0] * 13 + r[1] * 7 + t * 31 + s * 101)) % 1000;
              // Contenedor de residuos en el lugar de estacionamiento más cerca de la esquina, en una
              // de cada tres cuadras, en las ciudades que los usan (containerZone en world.js): en
              // Bahía Blanca (bb2) son cajas negras de 1,9 m sobre la calzada, contra el cordón.
              if (this.containers && t + 5.6 >= end - 2.8 && seed % 3 === 0) {
                if (!free(t, -0.95, 1.4) || !this.homesNear(...[pt(t, 8, 0)[0], pt(t, 8, 0)[2]], 35)) continue;
                const col = [0x26282a, 0x26282a, 0x2f4a35, 0x5a5e61][seed % 4],
                  // Prisma de a a b (cada uno [medio largo, borde de la vereda, borde de la calle, alto]), con tapa c1.
                  prisma = (a, q, c0, c1 = c0) => {
                    const cara = ([l, o0, o1, y]) => [pt(t - l, o0, y), pt(t + l, o0, y), pt(t + l, o1, y), pt(t - l, o1, y)],
                      A = cara(a),
                      Q = cara(q);
                    for (let k = 0; k < 4; k++) b.quad(A[k], A[(k + 1) % 4], Q[(k + 1) % 4], Q[k], c0);
                    b.quad(...Q, c1);
                  },
                  oscuro = 0x1b1c1e;
                // De carga lateral, como los de las ciudades del interior: se angosta abajo, con reborde, tapa a dos aguas,
                // nervaduras, ruedas y bandas reflectivas. Era un cajón liso.
                prisma([0.82, -0.5, -1.4, 0.14], [0.95, -0.36, -1.54, 1.12], col);
                prisma([1, -0.31, -1.59, 1.12], [1, -0.31, -1.59, 1.2], oscuro);
                prisma([0.98, -0.34, -1.56, 1.2], [0.94, -0.78, -1.12, 1.46], mezcla(col, 0x000000, 0.25));
                for (const l of [-0.7, -0.35, 0, 0.35, 0.7])
                  for (const [o0, o1, s0, s1] of [[-1.4, -1.54, -0.035, -0.035], [-0.5, -0.36, 0.035, 0.035]]) {
                    const k = l * 0.88;
                    b.quad(pt(t + k - 0.03, o0 + s0, 0.16), pt(t + k + 0.03, o0 + s0, 0.16), pt(t + l + 0.03, o1 + s1, 1.12), pt(t + l - 0.03, o1 + s1, 1.12), mezcla(col, 0xffffff, 0.1));
                  }
                // Bandas en las cabeceras, a franjas, y las ruedas.
                for (const m of [-1, 1])
                  for (let k = 0; k < 6; k++) {
                    const o = -0.48 - k * 0.157,
                      l = m * 0.925;
                    b.quad(pt(t + l, o, 0.78), pt(t + l, o - 0.157, 0.78), pt(t + l + m * 0.018, o - 0.157, 0.92), pt(t + l + m * 0.018, o, 0.92), k % 2 ? 0xe6e4dc : 0xb3261e);
                  }
                for (const l of [-0.62, 0.62]) for (const o of [-0.55, -1.22]) {
                  const w = [pt(t + l - 0.1, o, 0), pt(t + l + 0.1, o, 0), pt(t + l + 0.1, o, 0.18), pt(t + l - 0.1, o, 0.18)],
                    v = [pt(t + l - 0.1, o - 0.12, 0), pt(t + l + 0.1, o - 0.12, 0), pt(t + l + 0.1, o - 0.12, 0.18), pt(t + l - 0.1, o - 0.12, 0.18)];
                  b.quad(...w, oscuro);
                  b.quad(...v, oscuro);
                  b.quad(w[0], v[0], v[3], w[3], oscuro);
                  b.quad(w[1], v[1], v[2], w[2], oscuro);
                }
                const A = pt(t - 0.35, -0.95, 0),
                  D = pt(t + 0.35, -0.95, 0);
                c.edges.push([A[0], A[2], D[0], D[2], 0.62]);
                continue;
              }
              if (seed % 100 >= 45) {
                // Motos (agente "motos", motos.js `parkedMotos`): en parte de los lugares sin auto, de 1
                // a 3 contra el cordón, de culata y en diagonal hacia la mano. Frente a los locales (casa
                // sobre la línea municipal) más seguido, y a veces otra en la vereda.
                const [X, , Z] = pt(t, 4.3, 0);
                const shop = this.builtAt(X, Z);
                if (seed % 100 < (shop ? 75 : 55) && free(t, -1.1, 1.8) && this.homesNear(X, Z, 35))
                  for (let k = 0, n = 1 + (seed % (shop ? 3 : 2)); k < n; k++) {
                    const fx = s * dz * 0.87 + dx * travel * 0.5,
                      fz = -s * dx * 0.87 + dz * travel * 0.5,
                      P = pt(t + (k - (n - 1) / 2) * 1.1, -1.05, 0);
                    motos.push({ P, fx, fz, seed: seed * 7 + k, edge: [P[0] - fx * 0.6, P[2] - fz * 0.6, P[0] + fx * 0.6, P[2] + fz * 0.6, 0.35] });
                  }
                if (shop && seed % 4 === 0 && free(t, 0.75, 1.2)) motos.push({ P: pt(t, 0.75, 0.13), fx: dx * travel, fz: dz * travel, seed: seed * 7 + 5 });
                continue;
              }
              if (!free(t, -1.1, 2.4) || !free(t - 2.4, -1.1, 1.6) || !free(t + 2.4, -1.1, 1.6)) continue;
              // La punta a 6 m de la calle que cruza (la ley pide dejar libre hasta la línea de edificación): a 3 m lo
              // rozaba todo el que doblaba (Rosario, siempre en las mismas dos esquinas).
              const [cx, , cz] = pt(t, -1.1, 0);
              if (byCorner(this.streetsNear(cx, cz), r, cx, cz, 8.4)) continue;
              const [X, , Z] = pt(t, 8, 0);
              if (!this.homesNear(X, Z, 35)) continue;
              const P = pt(t, -1.12, 0);
              if (enEntrada(this.sites, P[0], P[2], 3)) continue; // la entrada del taller o de la estación
              // El color sale de otra cuenta: con la misma semilla que decide si hay auto (seed % 100
              // < 45) sólo salían blancos y plateados (los primeros 45 de 100 en la tabla), nunca
              // negros, rojos ni azules (Escobar, fotos c38, r3 y r4).
              const paint = Math.abs(Math.round(r[0] * 29 + r[1] * 17 + t * 53 + s * 7)) >> 2;
              // Inclinado con la calle: la normal del plano de las cuatro ruedas (2,5 m de distancia
              // entre ejes, 1,44 de trocha). Con sólo el giro en y, en una calle de 10 % una punta
              // flotaba 12 cm y la otra se enterraba (models.js lo aplica si viene `up`).
              const [, hf] = pt(t + 1.25, -1.12, 0),
                [, hb] = pt(t - 1.25, -1.12, 0),
                [, hIn] = pt(t, -1.84, 0),
                [, hOut] = pt(t, -0.4, 0);
              const along = [dx * 2.5, hf - hb, dz * 2.5],
                side = [-s * dz * 1.44, hOut - hIn, s * dx * 1.44];
              let up = [
                side[1] * along[2] - side[2] * along[1],
                side[2] * along[0] - side[0] * along[2],
                side[0] * along[1] - side[1] * along[0],
              ];
              const norm = Math.hypot(...up) * Math.sign(up[1] || 1);
              up = up.map((v) => v / norm);
              cars.push({ P, fx: dx * travel, fz: dz * travel, up, kind: pickKind(seed), color: pickColor(paint) });
              // Auto estacionado: cápsula de 0,88 de radio con el largo de su modelo (4,4 m un sedán,
              // 5,3 una camioneta).
              const half = KINDS[cars.at(-1).kind].L / 2 - 0.88;
              const A = pt(t - half, -1.12, 0),
                D = pt(t + half, -1.12, 0);
              // El sexto elemento es el auto: si se lo choca, se mueve (física, parked.js).
              c.edges.push([A[0], A[2], D[0], D[2], 0.88, cars.at(-1)]);
              // La sombra de contacto la pone models.js (sombraDe).
            }
        }
        // Postes y cables de un solo lado. En las calles de tierra con zanja también donde el costado es de pasto
        // (las quintas de Escobar tienen la línea de postes en la banquina; antes no salía ninguno: t8/tierra-escobar-3).
        if (s !== 1 || (bare && !zanja)) continue;
        // Con zanja, el poste va pasando la zanja (2,6 m del borde; en las quintas, 1,2 antes del cerco) y es de
        // madera, gris pardo, torcido hasta 4° para cualquier lado como en la foto; en las calles con cordón, de
        // hormigón, derecho y a 0,74. P(t, o, h): un punto del poste, corrido con la inclinación.
        const po = zanja ? (quinta ? lineOffset(r) - 1.2 : 2.6) : 0.74,
          wood = zanja;
        // Cable colgado entre A y D: cinta vertical en 6 tramos con la panza en el medio.
        // (Gráficos: más finos y en gris oscuro. Negros de 4 a 7,5 cm se veían gruesos contra el cielo
        // en c38; en la foto son grises y finos. Lejos, la cinta queda bajo el píxel y el MSAA la
        // aclara sola.)
        const cable = (A, D, sag, thick, color) => {
          const at = (k) => A.map((x, j) => x + (D[j] - x) * k - (j === 1 ? sag * 4 * k * (1 - k) : 0));
          for (let j = 0; j < 6; j++) {
            const P = at(j / 6),
              Q = at((j + 1) / 6),
              offset = (p) => [p[0], p[1] - thick, p[2]];
            b.quad(P, Q, offset(Q), offset(P), color);
          }
        };
        // El otro lado de la calle: o metros más allá de su cordón.
        const across = (t, o, h) => pt(t, -width - o, h);
        let last, lastT;
        const n = Math.max(1, Math.round((end - start) / 31));
        for (let i = 0; i <= n && end - start > 13; i++) {
          yield;
          const t = start + 3 + ((end - start - 6) * i) / n;
          if (!free(t, po, 0.6)) continue;
          const [X1, , Z1] = pt(t, 10, 0);
          if (!this.homesNear(X1, Z1, 45)) {
            last = undefined;
            continue;
          }
          const pseed = Math.abs(Math.round(r[0] * 3 + r[1] * 5 + t * 11)),
            lt = wood ? (((pseed % 13) / 12) - 0.5) * 1.1 : 0,
            lo = wood ? ((((pseed >> 4) % 11) / 10) - 0.5) * 0.9 : 0,
            P = (o, h) => pt(t + (lt * h) / 8.4, o + po - 0.74 + (lo * h) / 8.4, h);
          const base = pt(t, po, 0);
          c.edges.push([base[0], base[2], base[0], base[2], 0.12]);
          poste(b, pt(t, po, -0.3), P(0.74, wood ? 8.1 : 8.4), wood ? 0.14 : 0.165, wood ? 0.1 : 0.095, dePoste(wood ? [0x6f6556, 0x5f5546, 0x7a6e5c][pseed % 3] : [0x98948a, 0x8f8b80, 0xa19d93][pseed % 3], wood)); // redondo (poste.js)
          beam(b, P(-0.04, 7.84), P(1.52, 7.84), 0.086, 0x574d40);
          if (i % 2 === 0) {
            beam(b, P(0.74, 5.8), pt(t, -1.6, 6.7), 0.07, 0x656965);
            beam(b, pt(t, -1.56, 6.69), pt(t, -2.34, 6.73), 0.19, 0x454c4a);
            strip(t - 0.11, t + 0.11, -2.27, -1.64, 6.58, 0xfff1ce);
          }
          for (const [o, h] of [
            [0.12, 8.06],
            [1.36, 8.06],
            [0.68, 5.43],
          ]) {
            beam(b, P(o, h - 0.25), P(o, h), 0.084, 0x333934);
            if (last) cable(last(o, h), P(o, h), 0.0195 * (t - lastT), 0.022, 0x3a3c3f);
          }
          // Más abajo, el haz de teléfono, cable e internet: más grueso y más colgado, atado al poste
          // con una grampa (en las fotos de Escobar, c38, son varios cables negros juntos).
          beam(b, P(0.58, 4.62), P(0.9, 4.62), 0.05, 0x2b2c2e);
          if (last) cable(last(0.9, 4.6), P(0.9, 4.6), 0.03 * (t - lastT), 0.045, 0x2f3134);
          // Zapatillas colgadas del cable de baja, en uno de cada treinta vanos (basura.js, conurbano).
          if (last && !wood && pseed % 31 === 0) {
            const [p, q] = [last(0.68, 5.43), P(0.68, 5.43)];
            zapatillas((...v) => b.quad(...v), p.map((v, k) => (v + q[k]) / 2 - (k === 1 ? 0.0195 * (t - lastT) : 0)), dx, dz, pseed >> 3);
          }
          // Calles de tierra: en uno de cada tres postes, un cable que cruza la calle hasta la línea de enfrente
          // (la acometida de una quinta, a un pilar escondido en el cerco): en la foto el cielo de la calle de
          // quinta también está cruzado de cables, aunque las casas queden lejos.
          if (wood && pseed % 3 === 0) {
            const D = across(t + ((pseed >> 2) % 7) - 3, lineOffset(r) - 0.5, 3.2);
            cable(P(0.68, 5.1), D, 0.012 * Math.hypot(D[0] - base[0], D[2] - base[2]), 0.014, 0x36383b);
          }
          // Acometidas: cables finos del poste a las casas, a las de enfrente cruzando la calle y a las
          // de este lado. Llegan al pilar de luz de la línea municipal (un caño hasta 3 m) o a la
          // fachada si la casa está sobre la línea. Antes sólo había cables a lo largo de la vereda y
          // la calle se veía limpia; en las fotos (c38 en Escobar, co1 en Córdoba) el cielo de las
          // calles de barrio está cruzado de cables.
          const seed = Math.abs(Math.round(r[0] * 7 + r[1] * 13 + t * 17));
          for (let k = 0; k < 4; k++) {
            if ((seed >> (k * 2)) % 4 === 0) continue;
            const far = k < 2;
            if (far && width > 10.5) continue;
            const along = t + (k % 2 ? 1 : -1) * (2.5 + ((seed >> (k * 3 + 1)) % 5) * 1.6);
            if (along < start || along > end) continue;
            const at = far ? across : pt;
            const [X, , Z] = at(along, 4.4, 0);
            if (!this.homesNear(X, Z, 10)) continue;
            // Sobre la línea municipal: a la pared, a 3,4 m; con jardín: al pilar, con su caño.
            const onLine = this.builtAt(X, Z);
            // En una esquina abierta, el pilar caía en la calle de al lado.
            const pie = at(along, 3.12, 0);
            if (this.overlaps(pie[0], pie[2], 0.2, r)) continue;
            const top = onLine ? 3.4 : 2.95;
            if (!onLine) beam(b, at(along, 3.12, 1.1), at(along, 3.12, top + 0.1), 0.028, 0x5b5d5c);
            const A = P(0.68, 5.1),
              D = at(along, 3.12, top);
            cable(A, D, 0.012 * Math.hypot(D[0] - A[0], D[2] - A[2]), 0.014, 0x36383b);
          }
          last = P;
          lastT = t;
        }
      }
    }
    // Paredón de barrio cerrado (plaza.js gated; tramos de hasta 4 m con la normal hacia adentro):
    // en dos de cada tres, muro revocado de 2,6 m con pilastras, zócalo y alambre de púas en ménsulas
    // que se abren hacia afuera; en el resto, reja negra sobre un murete con pilares de ladrillo. Adentro,
    // a 2,4 m, la arboleda que tapa las casas desde la calle (casuarinas o ligustros en las fotos).
    for (const w of c.walls ?? []) {
      yield;
      const [ax, az] = w.a,
        [bx, bz] = w.b,
        len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) continue;
      if ([[ax, az], [bx, bz], [(ax + bx) / 2, (az + bz) / 2]].some(([qx, qz]) => this.overlaps(qx, qz, 0.3) || this.builtAt(qx, qz))) continue;
      const Q = (t, o, h) => {
        const X = ax + (bx - ax) * t + w.nx * o,
          Z = az + (bz - az) * t + w.nz * o;
        return [X, this.height(X, Z) + h, Z];
      };
      const side = (batch, o, h0, h1, col, rep = 1) => batch.quad(Q(0, o, h0), Q(1, o, h0), Q(1, o, h1), Q(0, o, h1), col, rep, 1);
      const cap = (o0, o1, h, col) => b.quad(Q(0, o0, h), Q(1, o0, h), Q(1, o1, h), Q(0, o1, h), col);
      if (w.seed % 3 < 2) {
        const H = 2.6,
          col = [0xe4ddcc, 0xd6d0c3, 0xe9e4d8][w.seed % 3];
        side(b, -0.1, -0.3, H, col);
        side(b, 0.1, -0.3, H, col);
        cap(-0.13, 0.13, H, 0xc9c2b2);
        side(b, -0.105, -0.3, 0.32, 0x8f897e);
        beam(b, Q(0, 0, -0.3), Q(0, 0, H + 0.1), 0.21, col);
        // Alambre de púas: la ménsula inclinada hacia la calle y tres hilos. Cintas de un cuadrado cada
        // una (con beam eran 20 caras por tramo; en Nordelta hay 26 km de paredón en una tesela).
        b.quad(Q(0, -0.02, H), Q(0, 0.02, H), Q(0, -0.38, H + 0.5), Q(0, -0.42, H + 0.5), 0x3c3c3a);
        for (const k of [1, 2, 3]) {
          const o = (-0.4 * k) / 3,
            h = H + (0.5 * k) / 3;
          b.quad(Q(0, o, h - 0.012), Q(1, o, h - 0.012), Q(1, o, h + 0.012), Q(0, o, h + 0.012), 0x4a4a46);
        }
      } else {
        const H = 2.3;
        side(b, -0.12, -0.3, 0.5, 0xd8d2c4);
        side(b, 0.12, -0.3, 0.5, 0xd8d2c4);
        cap(-0.14, 0.14, 0.5, 0xc4bdae);
        side(f, 0, 0.5, H, 0xffffff, len * 0.9);
        const [px, py, pz] = Q(0, 0, -0.3);
        brickPost(brick, b, px, py, pz, w.nx, w.nz, 0.17, H + 0.5);
      }
      c.edges.push([ax, az, bx, bz, 0.15]);
      // Arboleda: un árbol por tramo (tronco y dos copas cruzadas, la del seto de las casas).
      const [tx, , tz] = Q(0.5, 2.4, 0);
      if (this.builtAt(tx, tz) || this.overlaps(tx, tz, 1)) continue;
      const rnd = Math.abs(Math.sin(ax * 0.37 + az * 0.71)),
        top = 5.2 + 2 * rnd,
        low = 1.6 + 0.6 * rnd;
      beam(b, Q(0.5, 2.4, 0), Q(0.5, 2.4, low + 0.6), 0.11, 0x5a4a3a);
      bushes.quad(Q(-0.2, 2.4, low), Q(1.2, 2.4, low), Q(1.2, 2.4, top), Q(-0.2, 2.4, top), 0xffffff, 1, 1);
      const m = Q(0.5, 2.4, 0),
        k = 2.2;
      bushes.quad(
        [m[0] - w.nx * k, m[1] + low, m[2] - w.nz * k],
        [m[0] + w.nx * k, m[1] + low, m[2] + w.nz * k],
        [m[0] + w.nx * k, m[1] + top, m[2] + w.nz * k],
        [m[0] - w.nx * k, m[1] + top, m[2] - w.nz * k],
        0xffffff,
        1,
        1,
      );
    }
    // Las mallas primero, de a una por paso, y en la celda después de los autos, que es su orden de siempre.
    const piezas = new T.Group();
    for (const [de, material] of [[b, metal], [f, bars], [bushes, hedge], [weeds, weedsMat], [wire, chainLink], [brick, brickMat], [ligustro, ligustroMat], [light, lightHedgeMat], [blossom, blossomMat]]) {
      yield;
      de.add(piezas, material);
    }
    yield;
    // De acá al final, en un solo paso: `vuelven` mira qué autos se chocaron hasta este momento.
    // Modelos de Sketchfab (models.js) por tipo; los que no tienen, los de vehicles.js.
    c.parked = parkedMeshes(cars);
    vuelven(cars, c.edges); // los que se chocaron, como quedaron
    for (const mesh of c.parked) c.mesh.add(mesh);
    // Motos estacionadas (motos.js): comparten la geometría como los autos; lod() las apaga lejos.
    c.motos = parkedMotos(motos);
    // Chocan sólo las que se dibujan (si el modelo no cargó, era una pared invisible).
    for (const m of motos) if (m.drawn && m.edge) c.edges.push(m.edge);
    for (const mesh of c.motos) {
      mesh.userData.parked = true;
      c.mesh.add(mesh);
    }
    for (const m of [...piezas.children]) c.mesh.add(m);
    // La caja de los autos lejanos (models.js) no hace sombra.
    for (const m of c.mesh.children) m.castShadow = !m.userData.impostor;
    this.group.add(c.mesh);
  }
}
