// Autos de verdad: modelos glTF de Sketchfab (CC-BY, créditos en public/autos/creditos.json) en vez
// de los armados por código de vehicles.js, que seguían pareciendo de juguete.
//
// Cada glb se prepara al cargarlo, una sola vez:
// - todas sus mallas pasan a una sola geometría, con la trompa hacia +z, el piso en y = 0, centrada y
//   escalada al largo real del modelo (los de Sketchfab vienen en cualquier unidad y eje);
// - las texturas de todos sus materiales van a un atlas (una celda por textura y una blanca para los
//   materiales sin textura), así cada modelo es un solo draw call instanciado;
// - el color base, la aspereza y el metal de cada material van por vértice; los vidrios (materiales
//   transparentes o con "glass"/"window" en el nombre) quedan opacos, oscuros y muy reflejantes;
// - la chapa (`tint` = 1) se pinta con el color de cada instancia: por el nombre del material o, si
//   la pintura está dibujada en la textura, por los texeles parecidos al color dominante de la chapa;
// - las ruedas se separan (componentes conectadas en las cuatro esquinas de abajo) para el auto
//   propio, que las hace girar y doblar; a los que no traen ruedas se les ponen las de vehicles.js.
import * as T from "three";
import { GOMA_COLOR, GOMA_NORMAL, GOMA_PARS } from "./cubierta.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { rimWheel, shared, vehicleMaterial } from "./vehicles.js";
import { TRUCK_KINDS, truckModel } from "./trucks.js";
import { cine } from "../graficos/cine.js";
import { autoCine } from "../graficos/cine-autos.js";
import { ASTILLAS, CAMION, CAMION_PARS, OPTICA, OPTICA_CHAPA, OPTICA_LEJOS, OPTICA_LEJOS_VERT, OPTICA_PARS, OPTICA_VERT, OPTICAS, opticasLejos } from "./opticas.js";
import { NUEVOS, suma } from "./garaje.js";
import { matiz, MUGRE_CAPA, MUGRE_COLOR, MUGRE_RM, MUGRE_VERT, senaDe } from "./mugre.js";

// L: largo real (m). yaw: giro (grados) después de acostar el largo sobre z, para que la trompa quede
// hacia +z. paint: material de la chapa (expresión regular) o "texel" (pintura en la textura).
// wheels: si el modelo no las trae, dónde ponerlas (desde la trompa, entre ejes, trocha, radio).
// mats: lo que es cada material cuando el glb lo trae mal (casi todos llegan opacos, con aspereza 0,8 y sin
// metal: los cromados salían blancos de tiza y las cubiertas grises). [expresión, qué es (PARTS), y
// opcional "atras" o "adelante": sólo en esa punta, hasta esa altura (m)]. tall: estira la carrocería por arriba del eje (la altura real contra la
// del modelo). plate: patente ("mercosur" o "vieja", la negra de 1995 a 2016) y su altura atrás y adelante.
// lift: el modelo viene sin ruedas y apoyado en la panza (el Corolla): cuánto va levantado (m).
// smooth: el completo trae una normal por cara (facetado); se rehacen con pliegue de 35°. byHue: la chapa se
// reconoce por el tono del texel y no por su distancia al color dominante. cutY: altura (m) del borde de la
// franja pintada: los triángulos que la cruzan se cortan ahí.
// corner: el colectivo trae las puertas y tapas de la punta con las UV rotas, blancas hasta el piso y encima de la
// rueda: [z, eje, alto del eje]: lo claro de abajo de cutY desde ese z, fuera de la rueda, va del color de la franja. arch: pasarruedas (roundArches). mask: chapa por
// texel. patch: rectángulos de la textura que se tapan. orm: metal y aspereza del mapa del modelo.
// ejes: [z de adelante, z de atrás, radio] de las ruedas de código, si no salen bien del modelo.
// lampX: las ópticas traseras, sólo a más de esa parte del ancho desde el medio. codeWheels: las ruedas propias se cambian por las de vehicles.js (rimWheel) en el mismo lugar; con lod, sólo en el liviano.
const PARTS = {
  chrome: { c: [0.6, 0.61, 0.62], r: 0.16, m: 0.95 },
  alu: { c: [0.34, 0.345, 0.35], r: 0.38, m: 0.6 },
  hubcap: { c: [0.23, 0.234, 0.24], r: 0.48, m: 0.35 },
  rubber: { c: [0.016, 0.016, 0.017], r: 0.9, m: 0 },
  plastic: { c: [0.035, 0.035, 0.037], r: 0.62, m: 0 },
  black: { c: [0.02, 0.02, 0.02], r: 0.55, m: 0 },
  lens: { c: [0.5, 0.52, 0.54], r: 0.1, m: 0.55, head: true },
  red: { c: [0.36, 0.008, 0.01], r: 0.12, m: 0.1, lamp: true },
  amber: { c: [0.6, 0.17, 0.01], r: 0.15, m: 0.1 },
  tail: { lamp: true, keep: true }, // óptica trasera con su textura
  clear: { c: [0.5, 0.5, 0.5], r: 0.12, m: 0.3 },
  drop: null,
};
// Los que salen de survey/autos-denso.mjs traen los materiales con nombre de pieza: a todos les sirve la misma tabla.
export const DENSO = [[/^(plastico|reja)$/, "plastic"], [/^(negro|fondo)$/, "black"], [/^goma$/, "rubber"], [/^cromo$/, "chrome"], [/^metal$/, "alu"], [/^faro$/, "lens"], [/^ambar$/, "amber"], [/^blanca$/, "clear"], [/^roja$/, "red"], [/^trasera$/, "tail"]];
export const MODELS = {
  gol: { espejo: [0.4, 0.53, 0.76, 0.87], L: 3.89, yaw: 0, codeWheels: { style: "once", rim: 0.7, lod: true }, arch: { r: 0.383, rear: 0.362 }, paint: /^Matte_FFFFFF1$/, black: /preto_spec/,
    mats: [[/^(vehiclelights5|Color_A06|vehiclelights3|Matte_FFCC1)$/, "red"], [/^preto_trans1$/, "red", "atras", 0.9], [/^DimGray$/, "hubcap"]], plate: ["mercosur", 0.56, 0.4] },
  p208: { L: 4.06, yaw: 0, paint: "texel", glassTexel: true, codeWheels: { style: "doble", rim: 0.7 }, mask: true, byHue: true, arch: { r: 0.375, trim: 0.435 }, plate: ["mercosur", 0.55, 0.46] },
  corolla: { L: 4.27, yaw: 0, paint: /color0/, espejo: [0.49, 0.56, 0.74, 0.86], lift: 0.12, wheels: { front: 0.86, wb: 2.42, track: 1.4, r: 0.292, look: { style: "siete", rim: 0.66 } }, arch: { r: 0.36, rear: 0.355 },
    // La boca del paragolpes, de plástico negro: el modelo la trae sin color y salía blanca.
    zonas: [[1.9, 2.093, 0.53, 0.3, 0.4165, "plastic"]],
    mats: [[/badge/, "drop"], [/lights$/, "tail", "atras"]], plate: ["vieja", 0.74, 0.47] },
  // Con los cromados en el mapa de metal (orm). El de antes (thcyrax) tenía la rueda entera de un gris parejo.
  r12: { L: 4.35, yaw: 0, paint: "texel", paintTol: 0.16, byHue: true, mask: true, orm: true, codeWheels: { style: "chapa", rim: 0.66 }, arch: { r: 0.384, rear: 0.345 }, trocha: 0.655, zonas: [[-2.3, -2.05, 0.68, 0.768, 0.9, "chapa"]], mats: [[/^material$/, "black"], [/^glass$/, "drop", "atras", 0.85], [/^glass$/, "drop", "adelante", 0.85]],
    patch: [[0.507, 0.605, 0.527, 0.68, "#3a92a3"], [0.127, 0.872, 0.16, 0.9, "#3a92a3"], [0.107, 0.003, 0.236, 0.036, "#1a1a1c"]], plate: ["vieja", 0.62, 0.47] },
  hilux: { L: 4.7, yaw: 180, codeWheels: { style: "campo", rim: 0.56, width: 0.24 }, arch: { r: 0.5, rear: 0.488 }, paint: /^material_8_16$/, tall: 1.1,
    mats: [[/^material_9_16$/, "rubber"], [/^material_0_16$/, "chrome"], [/^material_4_16$/, "lens"], [/^material_3_16$/, "amber"], [/^material_7_16$/, "red"], [/^material_1_16$/, "chrome"]], plate: ["vieja", 0.62, 0.56] },
  ka: { L: 3.62, yaw: 0, lift: 0.116, wheels: { front: 0.756, wb: 2.302, track: 1.39, r: 0.291, look: { style: "doble", rim: 0.7 } }, arch: { r: 0.36 }, paint: /^fh_paint$/, notGlass: /light|trim/,
    // El glb viene sin color en las molduras y las ópticas de atrás (salían blancas).
    mats: [[/blacktrim|windowtrim|fh_black/, "black"], [/taillight|glass_red|foglight_red|chmsl/, "red"], [/^fh_(light_glass|headlight|lowhigh|foglight)/, "lens"],
      [/^fh_(chrome|lettering|mirror)/, "chrome"], [/^fh_rim3/, "alu"], [/^fh_tire/, "rubber"], [/^fh_(reverse|plate_light)/, "clear"], [/^fh_(signal|front_indicator)/, "amber"]], plate: ["mercosur", 0.62, 0.4] },
    // Trae una sola rueda, en el origen, para copiarla en los ejes: survey/autos-pulir.mjs la saca y van las de código, en los pasarruedas
    // (2,30 m entre ejes, los del Ka).
  // Fiat Doblò furgón, en las medidas de la ficha (la Kangoo mide lo mismo). El motor y el interior no van
  // (survey/autos.mjs, DROP). Las insignias, cromadas; molduras y espejos, plástico negro, no blancos.
  furgon: { L: 4.2, yaw: 0, codeWheels: { style: "tapa", rim: 0.66 }, arch: { r: 0.404, rear: 0.402 }, paint: /^FIAT_BLUE_PRIMARY/,
    mats: [[/^FIAT_BLUE_BADGE/, "chrome"], [/^(MATTE_WHITE|MATTE_BLACK|MATTE_GREY)/, "plastic"], [/^MIRRORS/, "chrome"], [/^RED_STOP/, "red"], [/^ORANGE/, "amber"], [/^WHITE_REVERSE/, "clear"], [/^WHITE_HEAD/, "lens"], [/^RUBBER/, "rubber"]], plate: ["mercosur", 0.72, 0.42] },
  p504: { L: 4.8, yaw: 180, codeWheels: { style: "chapa", rim: 0.62 }, arch: { r: 0.4, fill: 0.55 }, paint: /^metal$/,
    mats: [[/^(aluminium|bord|mirror)$/, "chrome"], [/^frontLight$/, "lens"], [/^backRedLight$/, "red"], [/^backOrangeLight$/, "amber"], [/^backWhiteLight$/, "clear"], [/^wheelMetal$/, "alu"], [/^wheelBlack$/, "rubber"]], plate: ["vieja", 0.62, 0.5] },
  // Colectivo (Mercedes O 405, como los de muchas líneas): se pinta la franja de abajo, que es lo que
  // cambia de una línea a otra; arriba queda blanco.
  o405: { L: 11.6, yaw: 0, paint: "texel", paintColor: [0.66, 0.17, 0.19], paintTol: 0.2, wheelTop: 1.15, lampX: 0.34, cutY: 1.02, corner: [2.2, 3.11, 0.49], panel: [1.2215, 1.0, 1.98, 3.3, 4.1], arch: { r: 0.57 }, plate: ["mercosur", 0.6, 0.5],
    // Sus ópticas son la textura de unos triángulos enormes, que se prendían a medias: van en rectángulos propios (adornos). zonas: [z0, z1, |x|
    // máximo, y0, y1, qué es]: el frente entero, chapa (la franja lo cortaba en diagonal), y la pollera de abajo del paragolpes, plástico.
    rotulos: { luces: [[0.7, 1.07, 0.605, 0.825, 1], [0.92, 1.075, 0.72, 1.23, -1]] }, zonas: [[5.3, 6, 1.06, 0.84, 1.22, "chapa"], [5.2, 6, 1.3, 0, 0.42, "plastic"]] },
};
suma(MODELS, "modelo", { yaw: 0, paint: /^chapa$/, mats: DENSO });

// Lado del atlas: 2048 para el auto propio (el modelo completo, a un metro de la cámara) y 1024 para los
// livianos del tránsito y los estacionados. Con 2048 en todos, los ~15 atlas de autos y motos eran
// 320 MB de memoria de video y tumbaban el contexto WebGL (README, "Verificación"). Sin texturas, 128 × 128.
const ATLAS = 2048;
// El taxi porteño: el Corolla negro (el color lo da la instancia) con el techo amarillo y el cartel. roof: color (lineal) de la chapa de arriba de
// esa altura. rotulos (adornos): cartel [texto, letra, fondo], arriba y prendido de noche; puertas [texto, letra, fondo, z0, z1, y0, y1], la banda
// de los costados. barra: la de luces, con sus dos módulos (los destellos los pone fleet.js, beacon).
MODELS.taxi = { ...MODELS.corolla, file: "corolla", roof: { c: [0.88, 0.5, 0.01], y: 1.28 }, rotulos: { cartel: ["TAXI", "#141414", "#ffc81e"], puertas: ["TAXI  RADIO", "#ffc81e", "#0d0d0e", -0.72, -0.08, 0.57, 0.7] } };
// Patrullero: el Corolla azul (la instancia) con el techo blanco.
MODELS.patrullero = { ...MODELS.corolla, file: "corolla", roof: { c: [0.82, 0.84, 0.86], y: 1.28 }, rotulos: { barra: true, puertas: ["POLICÍA", "#12306e", "#eef0f2", -0.78, 0.72, 0.555, 0.735] } };
// globalThis.__atlasLod (survey/auto-cerca.mjs, ATLAS=2048): otro lado, para comparar de cerca.
export const ATLAS_LOD = globalThis.__atlasLod || 1024;
const GLASS = { color: [0.11, 0.14, 0.16], rough: 0.05, metal: 0.85 };
const luma = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

// Píxeles de una imagen (ImageBitmap o canvas) para muestrear la pintura.
function pixels(image) {
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return { data: ctx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}
function sample(px, u, v) {
  const x = Math.min(px.w - 1, Math.max(0, Math.floor(u * px.w))),
    y = Math.min(px.h - 1, Math.max(0, Math.floor(v * px.h)));
  const i = 4 * (y * px.w + x);
  // sRGB → lineal, como los colores de los materiales.
  return [px.data[i], px.data[i + 1], px.data[i + 2]].map((c) => Math.pow(c / 255, 2.2));
}

// Junta las mallas de la escena en una lista de triángulos en coordenadas del mundo.
function collect(scene) {
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    // Los -lod.glb vienen sin normales (ver survey/autos.mjs): lisas salvo en los pliegues de > 35°.
    if (!g.attributes.normal) g = toCreasedNormals(g, (35 * Math.PI) / 180);
    if (mats.length === 1 || !g.groups.length) parts.push({ g, m: mats[0] });
    else
      for (const grp of g.groups) {
        const sub = new T.BufferGeometry();
        for (const [name, attr] of Object.entries(g.attributes)) {
          const n = attr.itemSize;
          sub.setAttribute(name, new T.Float32BufferAttribute(attr.array.slice(grp.start * n, (grp.start + grp.count) * n), n));
        }
        parts.push({ g: sub, m: mats[grp.materialIndex] });
      }
  });
  return parts;
}

// Prepara un modelo: geometría única con atlas, más las ruedas aparte.
// cfg: el de MODELS; motos.js (agente "motos") pasa el suyo para las motos y el motociclista.
// La aspereza de la patente: por ella el sombreador le da relieve a las letras (REMATES).
const PATENTE = Math.fround(0.46);
// Terminaciones del auto propio: la pintura se aclara de frente y se oscurece de canto (el pigmento), el cromado espeja, y las letras de la
// patente están estampadas.
const REMATES = `
  if (vFaro < 0.5) {
    if (paintK > 0.5 && vRm.x < 0.36) diffuseColor.rgb *= mix(0.72, 1.1, saturate(dot(normal, normalize(vViewPosition))));
    // (0,9 justo es el cromo de los modelos con mapa: comparado con 0,9 cada píxel caía de un lado o del otro, y salía a puntitos).
    else if (vRm.y > 0.88) roughnessFactor = min(roughnessFactor, 0.09);
    else if (abs(vRm.x - 0.46) < 0.001) {
      float hR = 0.0016 * dot(texel.rgb, vec3(0.33)), dxR = dFdx(hR), dyR = dFdy(hR);
      vec3 sxR = dFdx(-vViewPosition), syR = dFdy(-vViewPosition), r1R = cross(syR, normal), r2R = cross(normal, sxR);
      float detR = dot(sxR, r1R);
      vec3 nR = abs(detR) * normal - sign(detR) * (dxR * r1R + dyR * r2R);
      if (dot(nR, nR) > 1e-20) normal = normalize(nR);
      roughnessFactor = 0.32;
      // La lucecita de la patente de atrás, de noche: desde arriba.
      if (vPo.z > 0.0 && luces.w < 0.9) totalEmissiveRadiance += texel.rgb * vec3(0.3, 0.28, 0.23) * exp(-3.0 * abs(vPo.x));
    }
  }
`;

// El faro del tránsito: de arriba oscuro (la visera de la carcasa) a claro abajo, donde la taza refleja el cielo. Con un solo color era un óvalo
// blanco. Sin costo: es color por vértice.
function faroLiviano(pos, col, tint, head) {
  const alto = [[9, -9], [9, -9]],
    cual = (i) => (pos[3 * i + 1] < 0.52 ? 0 : 1); // los antiniebla, aparte
  for (let i = 0; i < head.length; i++)
    if (head[i] > 0.5) {
      const a = alto[cual(i)];
      a[0] = Math.min(a[0], pos[3 * i + 1]);
      a[1] = Math.max(a[1], pos[3 * i + 1]);
    }
  for (let i = 0; i < head.length; i++)
    if (head[i] > 0.5 && !(tint[i] > 0.5)) {
      const [a, b] = alto[cual(i)],
        v = (pos[3 * i + 1] - a) / Math.max(0.02, b - a),
        k = 0.8 - 0.68 * v;
      for (let c = 3 * i; c < 3 * i + 3; c++) col[c] *= k;
    }
}

export function prepare(name, gltf, cfg = MODELS[name], atlasSize = ATLAS, liviano = false) {
  let parts = collect(gltf.scene);
  if (cfg.smooth) for (const p of parts) p.g = toCreasedNormals(p.g, (35 * Math.PI) / 180);
  if (cfg.loose) parts = spreadWheel(parts, cfg.loose);
  // Piezas sueltas lejos del auto (el Gol trae un plano a 4 m): con ellas la caja salía corrida y el
  // largo quedaba atravesado. Caja de las piezas grandes y afuera las chicas que caen fuera de ella.
  const box = new T.Box3();
  for (const { g } of parts) {
    g.computeBoundingBox();
    if (g.attributes.position.count >= 300) box.union(g.boundingBox);
  }
  const roomy = box.clone().expandByScalar(0.05 * box.getSize(new T.Vector3()).length());
  parts = parts.filter(({ g }) => g.attributes.position.count >= 300 || roomy.containsBox(g.boundingBox));
  box.makeEmpty();
  for (const { g } of parts) box.union(g.boundingBox);
  const size = box.getSize(new T.Vector3());
  const m = new T.Matrix4();
  if (size.x > size.z) m.makeRotationY(Math.PI / 2);
  m.premultiply(new T.Matrix4().makeRotationY((cfg.yaw * Math.PI) / 180));
  for (const { g } of parts) g.applyMatrix4(m);
  box.makeEmpty();
  for (const { g } of parts) {
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  const k = cfg.L / (box.max.z - box.min.z);
  const c = box.getCenter(new T.Vector3());
  const fit = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-c.x, -box.min.y + (cfg.lift || 0) / k, -c.z));
  for (const { g } of parts) g.applyMatrix4(fit);
  const W = (box.max.x - box.min.x) * k;
  // Atlas: una celda por textura distinta y la última, blanca, para los materiales sin textura.
  const textures = [...new Set(parts.map((p) => p.m.map).filter(Boolean))];
  const grid = Math.ceil(Math.sqrt(textures.length + 1));
  const cell = textures.length ? Math.floor(atlasSize / grid) : 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = grid * cell;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const where = new Map();
  textures.forEach((t, i) => {
    const x = (i % grid) * cell,
      y = Math.floor(i / grid) * cell;
    ctx.drawImage(t.image, x, y, cell, cell);
    // Rectángulos (0 a 1) que se tapan de un color: el nombre del modelo y la chapa patente dibujada en el R12.
    for (const [u0, v0, u1, v1, css] of (i === 0 && cfg.patch) || []) {
      ctx.fillStyle = css;
      ctx.fillRect(x + u0 * cell, y + v0 * cell, (u1 - u0) * cell, (v1 - v0) * cell);
    }
    const own = { x, y, px: pixels(t.image) };
    // orm: metal y aspereza por triángulo, del mapa del modelo (los cromados del R12 están en la textura).
    const orm = cfg.orm && parts.find((p) => p.m.map === t)?.m.metalnessMap;
    if (orm) own.orm = pixels(orm.image);
    where.set(t, own);
    if (cfg.clean && parts.some((p) => p.m.map === t && cfg.paint.test?.(p.m.name))) cleanPaint(ctx, own, cell);
  });
  const white = { x: (textures.length % grid) * cell, y: Math.floor(textures.length / grid) * cell };
  // La patente, en un rincón de la celda blanca (de esa celda sólo se usa el texel del medio).
  const rotulos = cfg.rotulos && dibujaRotulos(ctx, white, cell, cfg.rotulos);
  const plateCell = cfg.plate && drawPlate(ctx, white.x + cell * 0.02, white.y + cell * 0.02, cell * 0.44, cfg.plate[0], name);
  // Color dominante de la chapa cuando está en la textura: el texel (cuantizado) que más superficie
  // cubre entre los triángulos texturados de arriba de las ruedas.
  let paintTexel = null;
  if (cfg.paint === "texel") {
    const votes = new Map();
    for (const { g, m: mat } of parts) {
      const t = mat.map && where.get(mat.map);
      if (!t) continue;
      const p = g.attributes.position.array,
        uv = g.attributes.uv?.array;
      if (!uv) continue;
      for (let i = 0; i < p.length / 3; i += 3) {
        const ym = (p[3 * i + 1] + p[3 * i + 4] + p[3 * i + 7]) / 3;
        if (ym < (cfg.paintY?.[0] ?? 0.5) || ym > (cfg.paintY?.[1] ?? 1.1)) continue;
        const area = triArea(p, i);
        const col = sample(t.px, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3);
        const key = col.map((v) => Math.round(Math.pow(v, 1 / 2.2) * 12)).join(",");
        const e = votes.get(key) || { area: 0, col };
        e.area += area;
        votes.set(key, e);
      }
    }
    paintTexel = [...votes.values()].sort((a, b) => b.area - a.area)[0]?.col || null;
    // Color dado a mano (sRGB): la franja sucia del colectivo se reparte en muchos tonos parecidos y en
    // la votación ganaba el blanco parejo de arriba.
    if (cfg.paintColor) paintTexel = cfg.paintColor.map((v) => Math.pow(v, 2.2));
    if (paintTexel) {
      if (cfg.cutY) for (const part of parts) if (part.m.map || cfg.corner) part.g = cutAt(part.g, cfg.cutY);
      if (cfg.split) for (const part of parts) if (part.m.map && part.g.attributes.uv) part.g = splitPaint(part.g, where.get(part.m.map).px, paintTexel);
      // Sólo estos dos: en las motos (motos.js usa prepare) agrisaba las calcos del color de la chapa.
      if ((cfg.byHue && !cfg.mask) || cfg.cutY) for (const w of where.values()) neutralPaint(ctx, w, cell, paintTexel);
    }
  }
  const opt = OPTICAS[cfg.file || name];
  const maskScale = cfg.mask && paintTexel ? 1 / Math.max(0.05, luma(paintTexel)) : 1;
  // Geometría única.
  const pos = [],
    nor = [],
    uvs = [],
    col = [],
    tint = [],
    rm = [],
    lamp = [],
    head = [];
  for (const { g, m: mat } of parts) {
    const name = mat.name || "";
    const rule = (z, y) => PARTS[cfg.mats?.find(([re, , where, top = 9]) => re.test(name) && (!where || (where === "atras" ? -z : z) > 0.3 * cfg.L) && y < top)?.[1]];
    if (cfg.mats?.some(([re, part, where]) => part === "drop" && !where && re.test(name))) continue;
    const tinted = mat.color.r > 3 * mat.color.g && mat.color.r > 0.3;
    const glass = (/glass|window|vidrio|cristal/i.test(name) && !cfg.notGlass?.test(name)) || (mat.transparent && mat.opacity < 0.8 && !mat.map) || (mat.transparent && luma(mat.color.toArray()) < 0.3 && !tinted);
    const paint = cfg.paint instanceof RegExp && cfg.paint.test(name);
    const black = cfg.black?.test(name);
    const t = mat.map && where.get(mat.map);
    const p = g.attributes.position.array,
      n = g.attributes.normal.array,
      uv = g.attributes.uv?.array;
    // Chapa con textura (el Corolla la trae en una de 16 × 16): el shader la pasa a gris, así que se
    // escala por la luma media de la textura para que quede en ~1 y mande el color de la instancia.
    let paintScale = 1;
    if (paint && t) {
      let sum = 0;
      for (let k = 0; k < t.px.data.length; k += 4) sum += luma([0, 1, 2].map((j) => Math.pow(t.px.data[k + j] / 255, 2.2)));
      paintScale = 1 / Math.max(0.05, t.mid ? Math.pow(t.mid, 2.2) : sum / (t.px.data.length / 4));
    }
    const base = glass ? GLASS.color : black ? [0.02, 0.02, 0.02] : paint ? [paintScale, paintScale, paintScale] : mat.color.toArray();
    for (let i = 0; i < p.length / 3; i += 3) {
      // Descarte por lugar ("drop" con "atras" o "adelante").
      if (cfg.mats && rule((p[3 * i + 2] + p[3 * i + 5] + p[3 * i + 8]) / 3, (p[3 * i + 1] + p[3 * i + 4] + p[3 * i + 7]) / 3) === null) continue;
      // Pintura en la textura: el triángulo se pinta si su texel se parece al de la chapa.
      let tri = paint ? 1 : 0,
        scale = 1,
        dark = glass,
        low = false,
        flat = false;
      // Zonas de una textura-paleta: chapa lisa (sin el degradé horneado; la sombra la pone la luz) y
      // vidrios.
      if ((cfg.paintUV || cfg.glassUV) && t && uv) {
        const cu = (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3,
          cv = (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3;
        const inside = (r) => r && cu >= r[0] && cv >= r[1] && cu <= r[2] && cv <= r[3];
        if (inside(cfg.paintUV)) tri = flat = 1;
        // La misma muestra de la paleta tienen los faros y las llantas: vidrio, sólo de la cintura para arriba.
        else if (inside(cfg.glassUV)) low = !(dark = (p[3 * i + 1] + p[3 * i + 4] + p[3 * i + 7]) / 3 > (cfg.glassY ?? 0));
      }
      if (paintTexel && t && uv) {
        const s = sample(t.px, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3);
        // Vidrios dibujados en la textura (el 208 los trae celeste claro, de dibujito): claro y azulado
        // pasa a vidrio oscuro sin textura.
        const g22 = s.map((v) => Math.pow(v, 1 / 2.2));
        if (cfg.glassTexel === true && Math.min(...g22) > 0.55 && g22[2] - g22[0] > 0.06) dark = true;
        // El R12 los trae grises claros: claro, arriba de la cintura (y > 0,95 m de un modelo de 1,4).
        const ym = (p[3 * i + 1] + p[3 * i + 4] + p[3 * i + 7]) / 3;
        if (cfg.glassTexel === "claro" && Math.min(...g22) > 0.6 && ym > 0.95) dark = true;
        // Chapa por mayoría de cuatro muestras (centro y cerca de cada vértice): en los -lod los
        // triángulos son grandes y el centro de la UV a veces cae fuera de la isla de la pintura.
        const cu = (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3,
          cv = (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3;
        let votes = 0;
        for (let k = -1; k < 3; k++) {
          const q = k < 0 ? s : sample(t.px, (2 * uv[2 * (i + k)] + cu) / 3, (2 * uv[2 * (i + k) + 1] + cv) / 3);
          if (cfg.byHue ? sameHue(q.map((v) => Math.pow(v, 1 / 2.2)), paintTexel) : Math.hypot(...q.map((v, j) => Math.pow(v, 1 / 2.2) - Math.pow(paintTexel[j], 1 / 2.2))) < (cfg.paintTol ?? 0.09)) votes++;
        }
        if (votes >= 2) {
          tri = 1;
          // El shader pasa el texel a gris (su luma); esto lo lleva a ~1 para la chapa.
          scale = 1 / Math.max(0.05, luma(paintTexel));
          if (cfg.glassTexel === "claro") dark = false;
        }
      }
      if (cfg.corner && !tri) {
        const [z, y, x] = [2, 1, 0].map((k) => (p[3 * i + k] + p[3 * i + 3 + k] + p[3 * i + 6 + k]) / 3);
        if (z > cfg.corner[0] && y < cfg.cutY && Math.abs(x) > 0.38 * W && Math.hypot(z - cfg.corner[1], y - cfg.corner[2]) > 0.5) {
          const rgb = t && uv ? sample(t.px, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3).map((v, k) => v * base[k]) : base;
          if (Math.min(...rgb) > 0.25) (tri = flat = 1), (dark = false);
        }
      }
      // Óptica trasera: rojo (del material o de la textura) en la cola, a la altura de las luces. El
      // auto propio la separa para prenderla al frenar.
      const zc = (p[3 * i + 2] + p[3 * i + 5] + p[3 * i + 8]) / 3,
        yc = (p[3 * i + 1] + p[3 * i + 4] + p[3 * i + 7]) / 3;
      const out = Math.abs(p[3 * i] + p[3 * i + 3] + p[3 * i + 6]) / 3;
      // El vidrio de los espejos que el modelo trae del color de la carcasa: lo que mira para atrás adentro de ella ([z0, z1, |x| mínimo, y mínimo]).
      const E = cfg.espejo,
        espejo = E && zc > E[0] && zc < E[1] && out > E[2] && yc > E[3] && mira(p, i) < -0.78,
        zona = espejo ? "chrome" : cfg.zonas?.find((q) => zc > q[0] && zc < q[1] && out < q[2] && yc > q[3] && yc < q[4])?.[5];
      if (zona) (tri = flat = zona === "chapa" ? 1 : 0), (scale = 1), (dark = false);
      const part = zona && !tri ? PARTS[zona] : tri ? null : low ? (zc < cfg.L / 2 - 0.35 ? PARTS.hubcap : yc > 0.48 && out > 0.27 * W ? PARTS.lens : PARTS.chrome) : rule(zc, yc);
      if (part) dark = false;
      let red = part?.lamp && zc < 0 ? 1 : 0;
      if (!part && zc < -cfg.L / 2 + 0.35 && yc > 0.45 && yc < 1.3 && !tri && !dark && (!cfg.lampX || out > cfg.lampX * W)) {
        const rgb = t && uv ? sample(t.px, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3).map((x, j) => x * base[j]) : base;
        if (rgb[0] > (cfg.lampX ? 0.06 : 0.25) && rgb[1] < 0.45 * rgb[0] && rgb[2] < 0.45 * rgb[0]) red = 1;
      }
      // Faro delantero: claro y casi sin color (o un material que se llama luz/faro) en la trompa, a la
      // altura de las ópticas. De noche se prende (NIGHT).
      // El Gol tapa los faros con una tapa transparente oscura (que si no se toma como vidrio negro) y la
      // Hilux los trae amarillentos (0,93; 0,91; 0,67); su paragolpes cromado (0,75) no tiene que brillar.
      let front = 0;
      if (part) front = part.head && zc > 0 ? 1 : 0;
      // Sólo a los costados: la parrilla del Gol tiene el mismo material que la tapa de los faros y de noche
      // se prendía entera.
      else if (zc > cfg.L / 2 - (cfg.headZ ?? 0.35) && yc > 0.4 && yc < 1.05 && !tri && out > 0.2 * W) {
        const rgb = t && uv ? sample(t.px, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3).map((x, j) => x * base[j]) : base;
        const hi = Math.max(...rgb),
          lo = Math.min(...rgb);
        if (/head|light|lamp|farol|faro/i.test(name) || (glass && mat.transparent) || (hi > 0.85 && lo > 0.6 && hi - lo < 0.3 * hi)) {
          front = 1;
          if (glass && mat.transparent) dark = false;
        }
      }
      // Con las ópticas medidas (opticas.js), sólo lo que está a la altura de un faro: un pedazo del paragolpes del R12 y el guiño del
      // paragolpes de la Hilux se prendían con las luces.
      if (front && opt && opt.fondo !== 2 && yc < Math.min(...opt.tazas.map((q) => q[1] - q[3])) - 0.03) front = 0;
      if (cfg.rotulos?.luces) front = red = 0;
      const look = part ? (part.keep ? null : part) : (front && glass ? PARTS.lens : red && paintTexel ? PARTS.red : null);
      const roof = tri && cfg.roof && yc > cfg.roof.y && n[3 * i + 1] + n[3 * i + 4] + n[3 * i + 7] > 1.8 ? cfg.roof.c : null;
      if (roof) tri = 0;
      // Chapa por texel (tint 2): el sombreador pinta sólo los texeles azules de la pintura original, y los cromados,
      // burletes, ópticas y calcos del mismo triángulo quedan como están.
      const masked = cfg.mask && t && uv && !dark && !flat && !look && !roof;
      let metal = null;
      if (t?.orm && uv) {
        // Los canales van sin la curva sRGB que aplica sample().
        const q = sample(t.orm, (uv[2 * i] + uv[2 * i + 2] + uv[2 * i + 4]) / 3, (uv[2 * i + 1] + uv[2 * i + 3] + uv[2 * i + 5]) / 3).map((v) => Math.pow(v, 1 / 2.2));
        metal = [Math.max(0.12, q[1]), 0.9 * q[2]];
      }
      for (let v = i; v < i + 3; v++) {
        lamp.push(red);
        head.push(front);
        pos.push(p[3 * v], p[3 * v + 1], p[3 * v + 2]);
        nor.push(n[3 * v], n[3 * v + 1], n[3 * v + 2]);
        if (t && uv && !dark && !flat && !look && !roof) {
          const u = Math.min(1, Math.max(0, uv[2 * v])),
            w = Math.min(1, Math.max(0, uv[2 * v + 1]));
          uvs.push((t.x + 1 + u * (cell - 2)) / canvas.width, (t.y + 1 + w * (cell - 2)) / canvas.height);
        } else uvs.push((white.x + cell / 2) / canvas.width, (white.y + cell / 2) / canvas.height);
        if (roof) col.push(...roof);
        else if (look) col.push(...look.c);
        else if (dark && !glass) col.push(...GLASS.color);
        else if (masked) col.push(maskScale, maskScale, maskScale);
        else col.push(base[0] * scale, base[1] * scale, base[2] * scale);
        tint.push(dark ? 0 : masked ? 2 : tri);
        if (roof) rm.push(0.3, 0.1);
        else if (look) rm.push(look.r, look.m);
        else if (dark) rm.push(GLASS.rough, GLASS.metal);
        else if (tri) rm.push(0.3, 0.35);
        else if (metal) rm.push(...metal);
        else rm.push(mat.roughness ?? 0.6, mat.metalness ?? 0);
      }
    }
    g.dispose();
  }
  if (plateCell)
    for (const back of [true, false]) {
      const y = cfg.plate[back ? 1 : 2],
        s = back ? -1 : 1,
        z = outermost(pos, y, s);
      if (z === null) continue;
      const hw = cfg.plate[0] === "vieja" ? 0.147 : 0.2;
      // Dos triángulos mirando hacia afuera, un poco despegados de la chapa.
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        pos.push(s * (2 * u - 1) * hw, y + (v - 0.5) * 0.13, z + 0.012 * s);
        nor.push(0, 0, s);
        uvs.push((plateCell.x + u * plateCell.w) / canvas.width, (plateCell.y + (1 - v) * plateCell.h) / canvas.height);
        col.push(0.8, 0.8, 0.8);
        tint.push(0);
        rm.push(PATENTE, 0);
        lamp.push(0);
        head.push(0);
      }
      if (liviano) continue;
      // El portapatente: un marco negro con canto. La chapita sola flotaba a un centímetro del paragolpes.
      const X = hw + 0.007,
        Y = 0.072,
        zf = z + 0.0105 * s,
        zb = z - 0.03 * s,
        cara = (a, b, c, d, n) => {
          for (const q of [a, b, c, a, c, d]) {
            pos.push(s * q[0], y + q[1], q[2]);
            nor.push(...n);
            uvs.push((white.x + cell / 2) / canvas.width, (white.y + cell / 2) / canvas.height);
            col.push(0.03, 0.03, 0.032);
            tint.push(0);
            rm.push(0.55, 0);
            lamp.push(0);
            head.push(0);
          }
        };
      cara([-X, -Y, zf], [X, -Y, zf], [X, Y, zf], [-X, Y, zf], [0, 0, s]);
      cara([-X, Y, zf], [X, Y, zf], [X, Y, zb], [-X, Y, zb], [0, 1, 0]);
      cara([X, -Y, zf], [-X, -Y, zf], [-X, -Y, zb], [X, -Y, zb], [0, -1, 0]);
      cara([X, Y, zf], [X, -Y, zf], [X, -Y, zb], [X, Y, zb], [s, 0, 0]);
      cara([-X, -Y, zf], [-X, Y, zf], [-X, Y, zb], [-X, -Y, zb], [-s, 0, 0]);
    }
  if (rotulos)
    adornos(cfg.rotulos, pos, (p, n, c, luz, r) => {
      pos.push(...p), nor.push(...n), lamp.push(luz < 0 ? 1 : 0), tint.push(0), rm.push(r, 0), head.push(Math.max(0, luz));
      if (Array.isArray(c)) col.push(...c), uvs.push((white.x + cell / 2) / canvas.width, (white.y + cell / 2) / canvas.height);
      else {
        const q = rotulos[c.de];
        col.push(1, 1, 1), uvs.push((q.x + c.u * q.w) / canvas.width, (q.y + (1 - c.v) * q.h) / canvas.height);
      }
    });
  if (liviano && !OPTICAS[cfg.file || name]) faroLiviano(pos, col, tint, head);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geometry.setAttribute("tint", new T.Float32BufferAttribute(tint, 1));
  geometry.setAttribute("rm", new T.Float32BufferAttribute(rm, 2));
  geometry.setAttribute("lamp", new T.Float32BufferAttribute(lamp, 1));
  geometry.setAttribute("head", new T.Float32BufferAttribute(head, 1));
  const atlas = new T.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 8;
  atlas.generateMipmaps = true;
  const whiteUV = [(white.x + cell / 2) / canvas.width, (white.y + cell / 2) / canvas.height];
  const model = { name, lod: atlasSize < ATLAS, geometry, atlas, L: cfg.L, W, whiteUV, textured: textures.length > 0 };
  splitWheels(model, cfg);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return model;
}

// Los textos del cartel y de las puertas, en la mitad de abajo de la celda blanca (la patente va arriba y el texel del medio queda blanco).
function dibujaRotulos(ctx, white, cell, { cartel, puertas }) {
  const out = {};
  [["cartel", cartel, 4.2], ["puertas", puertas, puertas && (puertas[4] - puertas[3]) / (puertas[6] - puertas[5])]].forEach(([k, t, forma], i) => {
    if (!t) return;
    const w = 0.94 * cell * (k === "cartel" ? 0.8 : 1),
      h = Math.min(w / forma, 0.2 * cell),
      x = white.x + 0.03 * cell,
      y = white.y + (0.56 + 0.22 * i) * cell;
    ctx.fillStyle = t[2];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = t[1];
    ctx.font = `bold ${Math.round(h * 0.82)}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t[0], x + w / 2, y + h * 0.54, w * 0.92);
    out[k] = { x: x + 1, y: y + 1, w: w - 2, h: h - 2 };
  });
  return out;
}
/**
 * El cartel, la barra de luces y la banda de las puertas de un taxi o un patrullero. pone(posición, normal, color o { de, u, v }, luz, aspereza)
 * agrega un vértice. Todo se apoya en la chapa que haya (`pos`): el techo tiene caída y la barra flotaba.
 */
export function adornos({ cartel, barra, puertas, luces }, pos, pone) {
  const n0 = pos.length;
  // Hasta dónde llega la chapa en el eje `e` en el punto (a, b) de los otros dos.
  const toca = (e, a, b, signo) => {
    const i1 = (e + 1) % 3,
      i2 = (e + 2) % 3;
    let mejor = null;
    for (let t = 0; t < n0; t += 9) {
      const x0 = pos[t + i1] - a, y0 = pos[t + i2] - b, x1 = pos[t + 3 + i1] - a, y1 = pos[t + 3 + i2] - b, x2 = pos[t + 6 + i1] - a, y2 = pos[t + 6 + i2] - b;
      const w0 = x1 * y2 - x2 * y1, w1 = x2 * y0 - x0 * y2, w2 = x0 * y1 - x1 * y0, s = w0 + w1 + w2;
      if (Math.abs(s) < 1e-9 || w0 * s < 0 || w1 * s < 0 || w2 * s < 0) continue;
      const v = (w0 * pos[t + e] + w1 * pos[t + 3 + e] + w2 * pos[t + 6 + e]) / s;
      if (v * signo > 0.3 && (mejor === null || v * signo > mejor * signo)) mejor = v;
    }
    return mejor;
  };
  const cara = (q, n, c, luz = 0, r = 0.35) => {
    for (const i of [0, 1, 2, 0, 2, 3]) pone(q[i], n, typeof c === "string" ? { de: c, u: i === 1 || i === 2 ? 1 : 0, v: i > 1 ? 1 : 0 } : c, luz, r);
  };
  // Caja con el techo más angosto que la base (sin fondo): x0 a x1, y0 a y1, z0 a z1. `f`: lo que va en las caras de adelante y atrás.
  const caja = (x0, x1, y0, y1, z0, z1, c, { f = c, e = 0, luz = 0, r } = {}) => {
    const A = [[x0, y0, z1], [x1, y0, z1], [x1 - e / 2, y1, z1 - e], [x0 + e / 2, y1, z1 - e]],
      B = [[x1, y0, z0], [x0, y0, z0], [x0 + e / 2, y1, z0 + e], [x1 - e / 2, y1, z0 + e]];
    cara(A, [0, 0.2, 0.98], f, luz, r), cara(B, [0, 0.2, -0.98], f, luz, r);
    cara([A[1], B[0], B[3], A[2]], [1, 0, 0], c, luz, r), cara([B[1], A[0], A[3], B[2]], [-1, 0, 0], c, luz, r), cara([A[3], A[2], B[3], B[2]], [0, 1, 0], c, luz, r);
  };
  // La altura del techo debajo de una caja: la más alta de lo que tapa.
  const techo = (x, z0, z1) => Math.max(...[-x, 0, x].flatMap((a) => [z0, z1].map((z) => toca(1, z, a, 1) ?? 0)));
  if (cartel) {
    const y = techo(0.2, -0.17, -0.03);
    caja(-0.24, 0.24, y - 0.02, y + 0.018, -0.19, -0.01, [0.02, 0.02, 0.022]);
    caja(-0.22, 0.22, y + 0.018, y + 0.13, -0.17, -0.03, [1, 0.58, 0.013], { f: "cartel", e: 0.03, luz: 1 });
  }
  if (barra) {
    // La base, los dos módulos de acrílico y la tapa del medio. fleet.js dibuja los destellos adentro (y 1,44).
    const y = techo(0.45, -0.21, 0.01);
    for (const s of [-1, 1]) caja(s * 0.42 - 0.03, s * 0.42 + 0.03, y - 0.03, 1.375, -0.14, -0.06, [0.02, 0.02, 0.022]);
    caja(-0.55, 0.55, 1.37, 1.392, -0.22, 0.02, [0.03, 0.03, 0.033]);
    caja(-0.54, -0.07, 1.392, 1.485, -0.21, 0.01, [0.01, 0.045, 0.3], { e: 0.03, r: 0.12 });
    caja(0.07, 0.54, 1.392, 1.485, -0.21, 0.01, [0.36, 0.008, 0.008], { e: 0.03, r: 0.12 });
    caja(-0.07, 0.07, 1.392, 1.475, -0.2, 0, [0.62, 0.64, 0.66], { e: 0.02 });
  }
  // Ópticas: [x0, x1, y0, y1, 1 adelante o -1 atrás], de los dos lados, sobre un marco negro.
  for (const [x0, x1, y0, y1, s] of luces || [])
    for (const l of [-1, 1])
      for (const [m, c, luz] of [[0.012, [0.03, 0.03, 0.032], 0], [0, s > 0 ? [0.7, 0.72, 0.74] : [0.36, 0.012, 0.01], s]]) {
        const a = l * (l * s > 0 ? x0 - m : x1 + m),
          b = l * (l * s > 0 ? x1 + m : x0 - m),
          z = Math.max(...[a, (a + b) / 2, b].flatMap((x) => [y0, (y0 + y1) / 2, y1].map((y) => s * (toca(2, x, y, s) ?? 0)))) + (m ? 0.006 : 0.012);
        cara([[a, y0 - m, s * z], [b, y0 - m, s * z], [b, y1 + m, s * z], [a, y1 + m, s * z]], [0, 0, s], c, luz, 0.2);
      }
  if (puertas) {
    const [, , , z0, z1, y0, y1] = puertas,
      nz = 8, ny = 2;
    for (const s of [-1, 1]) {
      const P = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) {
        const z = z0 + ((z1 - z0) * i) / nz, y = y0 + ((y1 - y0) * j) / ny;
        P.push([toca(0, y, z, s), y, z]);
      }
      if (P.some((p) => p[0] === null)) continue;
      for (const p of P) p[0] += 0.006 * s;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) {
        // El texto se lee de izquierda a derecha de los dos lados.
        const k = (a, b) => [P[b * (nz + 1) + a], { de: "puertas", u: s > 0 ? 1 - a / nz : a / nz, v: b / ny }];
        const q = [k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1)];
        for (const v of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) pone(q[v][0], [s, 0, 0], q[v][1], 0, 0.35);
      }
    }
  }
}

// La rueda suelta de cfg.loose, copiada en los cuatro ejes: los materiales `tire` enteros y, de los demás, los
// triángulos a menos de `hub` m del origen (en los livianos la maza viene unida a las molduras). Exportada
// para las pruebas.
export function spreadWheel(parts, { tire, hub, axles, x, y }) {
  const rest = [],
    wheel = [];
  for (const { g, m } of parts) {
    const p = g.attributes.position.array,
      own = [],
      other = [];
    for (let t = 0; t < p.length / 9; t++) {
      let near = tire.test(m.name || "");
      if (!near) {
        near = true;
        for (let v = 0; v < 3; v++) near &&= Math.hypot(p[9 * t + 3 * v + 1], p[9 * t + 3 * v + 2]) < hub && Math.abs(p[9 * t + 3 * v]) < 0.12;
        near ||= [0, 1, 2].every((v) => p[9 * t + 3 * v + 1] < 0 && Math.hypot(p[9 * t + 3 * v + 1], p[9 * t + 3 * v + 2]) < 0.3);
      }
      (near ? own : other).push(t);
    }
    const take = (tris) => {
      const out = new T.BufferGeometry();
      for (const [k, a] of Object.entries(g.attributes)) {
        const n = 3 * a.itemSize,
          arr = new Float32Array(tris.length * n);
        tris.forEach((t, i) => {
          for (let j = 0; j < n; j++) arr[i * n + j] = a.array[t * n + j];
        });
        out.setAttribute(k, new T.BufferAttribute(arr, a.itemSize, a.normalized));
      }
      return { g: out, m };
    };
    if (other.length) rest.push(own.length ? take(other) : { g, m });
    if (own.length) wheel.push(take(own));
  }
  for (const z of axles)
    for (const side of [1, -1])
      for (const w of wheel) {
        const g = w.g.clone();
        // La cara de la llanta mira a +x: del otro lado, media vuelta.
        if (side < 0) g.rotateY(Math.PI);
        rest.push({ g: g.translate(side * x, y, z), m: w.m });
      }
  return rest;
}

function triArea(p, i) {
  const ax = p[3 * i],
    ay = p[3 * i + 1],
    az = p[3 * i + 2];
  const ux = p[3 * i + 3] - ax,
    uy = p[3 * i + 4] - ay,
    uz = p[3 * i + 5] - az,
    vx = p[3 * i + 6] - ax,
    vy = p[3 * i + 7] - ay,
    vz = p[3 * i + 8] - az;
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}

// Ruedas: componentes conectadas (vértices soldados por posición) que caen enteras en la caja de una
// rueda (abajo, contra un costado y cerca de un eje). model.wheels = [{x, y, z, r, geometry}] con la
// geometría centrada en su eje; model.body = la geometría sin ruedas. Sin ruedas detectadas (o con
// cfg.wheels), se ponen las de vehicles.js.
// De las piezas de una esquina, las que entran en el redondel de la cubierta (la más alta). El colectivo traía una de la carrocería delante de la
// rueda derecha: corría el centro 32 cm y al rodar la rueda daba vueltas alrededor de otro punto. Exportada para las pruebas.
export function soloRueda(piezas, juego = 0.04) {
  if (piezas.length < 2) return piezas;
  const alto = (c) => c.hi[1] - c.lo[1],
    cubierta = piezas.reduce((a, c) => (alto(c) > alto(a) + 1e-3 || (Math.abs(alto(c) - alto(a)) <= 1e-3 && c.hi[2] - c.lo[2] > a.hi[2] - a.lo[2]) ? c : a));
  return piezas.filter((c) => c.lo[2] > cubierta.lo[2] - juego && c.hi[2] < cubierta.hi[2] + juego && c.hi[1] < cubierta.hi[1] + juego / 2); // más alto que la cubierta es el arco del pasarruedas
}
function splitWheels(model, cfg) {
  const g = model.geometry,
    p = g.attributes.position.array;
  const nTri = p.length / 9;
  const parent = new Int32Array(nTri).map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const owner = new Map();
  for (let t = 0; t < nTri; t++)
    for (let v = 0; v < 3; v++) {
      const o = 9 * t + 3 * v;
      const key = Math.round(p[o] * 2000) + "," + Math.round(p[o + 1] * 2000) + "," + Math.round(p[o + 2] * 2000);
      const other = owner.get(key);
      if (other === undefined) owner.set(key, t);
      else parent[find(t)] = find(other);
    }
  const comps = new Map();
  for (let t = 0; t < nTri; t++) {
    const r = find(t);
    if (!comps.has(r)) comps.set(r, { tris: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
    const c = comps.get(r);
    c.tris.push(t);
    for (let v = 0; v < 3; v++)
      for (let k = 0; k < 3; k++) {
        c.lo[k] = Math.min(c.lo[k], p[9 * t + 3 * v + k]);
        c.hi[k] = Math.max(c.hi[k], p[9 * t + 3 * v + k]);
      }
  }
  const W = model.W,
    L = model.L;
  const corners = [[], [], [], []];
  if (!cfg.wheels)
    for (const c of comps.values()) {
      const h = c.hi[1] - c.lo[1],
        d = c.hi[2] - c.lo[2];
      const cx = (c.lo[0] + c.hi[0]) / 2,
        cz = (c.lo[2] + c.hi[2]) / 2;
      // Parte de rueda: baja (no pasa de 0,85 m), no más larga que una rueda, contra un costado y no
      // en el medio del auto a lo largo.
      const top = cfg.wheelTop || 0.9;
      if (c.hi[1] > top || h > top || d > top || c.hi[0] - c.lo[0] > 0.45) continue;
      if (Math.abs(cx) < W / 2 - 0.5 || Math.abs(cz) < L * 0.18 || c.lo[1] > 0.25) continue;
      corners[(cx > 0 ? 1 : 0) + (cz > 0 ? 2 : 0)].push(c);
    }
  corners.forEach((list, k) => (corners[k] = soloRueda(list)));
  const found = corners.every((list) => list.length);
  const wheelTris = new Set();
  model.wheels = [];
  if (found) {
    for (const list of corners) {
      const lo = [Infinity, Infinity, Infinity],
        hi = [-Infinity, -Infinity, -Infinity];
      for (const c of list) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], c.lo[k]);
          hi[k] = Math.max(hi[k], c.hi[k]);
        }
        for (const t of c.tris) wheelTris.add(t);
      }
      model.wheels.push({ x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2, r: (hi[1] - lo[1]) / 2, tris: list.flatMap((c) => c.tris) });
      // ejes: cuando la cubierta viene pegada a otra pieza y la medida sale corrida (en los livianos de Argo y Spazio, 10 a 19 cm).
      const w = model.wheels.at(-1);
      if (cfg.ejes) (w.z = w.z > 0 ? cfg.ejes[0] : cfg.ejes[1]), (w.y = w.r = cfg.ejes[2]);
    }
  }
  // Geometrías: cuerpo sin ruedas y cada rueda centrada en su eje.
  const pick = (tris, dx = 0, dy = 0, dz = 0) => {
    const out = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(g.attributes)) {
      const n = attr.itemSize,
        arr = new Float32Array(tris.length * 3 * n);
      tris.forEach((t, i) => arr.set(attr.array.subarray(3 * t * n, 3 * (t + 1) * n), 3 * i * n));
      if (name === "position")
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] -= dx;
          arr[i + 1] -= dy;
          arr[i + 2] -= dz;
        }
      out.setAttribute(name, new T.BufferAttribute(arr, n));
    }
    return out;
  };
  const body = [];
  for (let t = 0; t < nTri; t++) if (!wheelTris.has(t)) body.push(t);
  model.body = found ? pick(body) : g;
  for (const w of model.wheels) {
    w.geometry = pick(w.tris, w.x, w.y, w.z);
    delete w.tris;
    if (cfg.codeWheels && (model.lod || !cfg.codeWheels.lod)) w.geometry = codeWheel(model, cfg.codeWheels.r || w.r, w.x, cfg.codeWheels);
  }
  // Un modelo hecho con el volante doblado (el furgón, 22°): las delanteras giraban bailando sobre un eje torcido. Si son
  // bastante más anchas que la trasera del mismo lado, va una copia de esa.
  const ancho = (w) => {
    w.geometry.computeBoundingBox();
    return w.geometry.boundingBox.max.x - w.geometry.boundingBox.min.x;
  };
  if (found)
    for (const w of model.wheels) {
      const atras = w.z > 0 && model.wheels.find((o) => o.z < 0 && o.x > 0 === w.x > 0);
      if (!atras || ancho(w) < 1.25 * ancho(atras)) continue;
      w.geometry.dispose();
      w.geometry = atras.geometry.clone();
      (w.x = atras.x), (w.y = atras.y), (w.r = atras.r);
      w.derecha = true;
    }
  // Sin ruedas separables: se dejan las del modelo pegadas al cuerpo (el Ka y el colectivo las traen
  // unidas a la carrocería; agregar las de código las duplicaba). Sólo se ponen si el modelo no tiene
  // (cfg.wheels, el Corolla).
  // En las motos `wheels: true` es otra cosa (motos.js plainWheels): armaba ruedas con medidas inválidas que nadie usaba.
  if (!found && cfg.wheels?.track) {
    // Sin ruedas en el modelo: las de vehicles.js, en el atlas blanco (uv del medio de la celda).
    const s = cfg.wheels || { front: L * 0.2, wb: L * 0.6, track: W - 0.3, r: 0.3 };
    for (const sz of [L / 2 - s.front, L / 2 - s.front - s.wb])
      for (const sx of [-1, 1]) model.wheels.push({ x: (sx * s.track) / 2, y: s.r, z: sz, r: s.r, geometry: codeWheel(model, s.r, sx, cfg.wheels.look), added: true });
  }
  // trocha: el modelo trae las ruedas más separadas que el auto de verdad, a ras de la chapa.
  if (cfg.trocha) for (const w of model.wheels) w.x = Math.sign(w.x) * cfg.trocha;
  if (cfg.arch && model.wheels.length) model.body = roundArches(model, cfg.arch);
  if (cfg.panel) model.body = recorta(model.body, cfg.panel);
  // butaca: metros de la base del parabrisas a la butaca (cabinaDe la deduce del largo de los vidrios, y una luneta larga la manda para atrás).
  if (cfg.butaca) model.body.userData.butaca = cfg.butaca;
  if (cfg.tall && model.wheels.length) {
    const pos = model.body.attributes.position,
      y0 = model.wheels[0].y;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > y0) pos.setY(i, y0 + (pos.getY(i) - y0) * cfg.tall);
  }
}

// Pasarruedas redondos (cfg.arch): varios modelos los traen de cinco o seis lados. Se recorta la chapa del costado
// con un círculo alrededor de cada eje (`r` m) y se pone adentro un guardabarros negro que llega justo hasta el
// borde. trim: radio de afuera del borde plástico negro (el 208), que también queda redondo: lo negro de más afuera
// (hasta `trim` + 0,1) pasa a chapa. forro: el modelo ya trae el arco bien hecho y le falta el guardabarros: no se recorta nada, y el tambor (con
// `r` apenas más grande que el arco) queda atrás de la chapa. Lo suelto que haya adentro del tambor se saca.
const ARCH_SIDES = 40;
// Exportada para las pruebas.
const JUNTA = Math.fround(0.93); // La aspereza de las juntas de survey/autos-pulir.mjs: es negra pero no es el plástico del pasarruedas.
export function roundArches(model, { r, rear = r, trim = 0, depth = 0.24, fill = 0, forro = false }) {
  const names = Object.keys(model.body.attributes),
    size = names.map((n) => model.body.attributes[n].itemSize),
    src = names.map((n) => model.body.attributes[n].array),
    off = size.map((_, i) => size.slice(0, i).reduce((s, v) => s + v, 0)),
    width = size.reduce((s, v) => s + v, 0),
    P = off[names.indexOf("position")],
    out = [];
  const at = Object.fromEntries(names.map((n, i) => [n, off[i]]));
  const sides = model.lod ? 18 : ARCH_SIDES;
  const texels = trim && model.atlas.image && pixels(model.atlas.image);
  const arcs = model.wheels.map((w) => ({ w, R: w.z > 0 ? r : rear, cut: fill && w.z > 0 ? fill : 0, s: Math.sign(w.x), edge: new Float32Array(sides).fill(0) }));
  const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  // Lo de un polígono de cada lado del plano d(v) = 0: [afuera (d > 0), adentro].
  const cut = (poly, d) => {
    const o = [],
      i = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k],
        b = poly[(k + 1) % poly.length],
        da = d(a),
        db = d(b);
      (da > 0 ? o : i).push(a);
      if (da > 0 !== db > 0) {
        const m = lerp(a, b, da / (da - db));
        o.push(m);
        i.push(m);
      }
    }
    return [o, i];
  };
  // Resta el polígono regular de radio R (convexo) de `poly`: afuera sale por `outside` y devuelve lo de adentro.
  const carve = (poly, { w }, R, outside) => {
    let rest = poly;
    for (let k = 0; k < sides && rest.length > 2; k++) {
      const a = ((k + 0.5) / sides) * 2 * Math.PI,
        c = Math.cos(a),
        s = Math.sin(a),
        [o, i] = cut(rest, (v) => (v[P + 2] - w.z) * c + (v[P + 1] - w.y) * s - R * Math.cos(Math.PI / sides));
      if (o.length > 2) outside(o, k);
      rest = i;
    }
    return rest;
  };
  // Distancia (en el plano del costado) del eje al triángulo.
  const near = (tri, { w }) => {
    let best = Infinity,
      inside = 0;
    for (let k = 0; k < 3; k++) {
      const [az, ay] = [tri[k][P + 2] - w.z, tri[k][P + 1] - w.y],
        b = tri[(k + 1) % 3],
        [bz, by] = [b[P + 2] - w.z, b[P + 1] - w.y],
        dz = bz - az,
        dy = by - ay,
        t = Math.max(0, Math.min(1, -(az * dz + ay * dy) / (dz * dz + dy * dy || 1)));
      best = Math.min(best, Math.hypot(az + t * dz, ay + t * dy));
      inside += Math.sign(az * by - ay * bz);
    }
    return Math.abs(inside) === 3 ? 0 : best;
  };
  const isBlack = (v) => {
    const t = sample(texels, v[at.uv], v[at.uv + 1]);
    if (v[at.tint] > 1.5) return luma(t) < 0.03 && t[2] - t[0] < 0.25 * Math.max(...t);
    if (v[at.tint] > 0.5) return false;
    return luma(t.map((x, k) => x * v[at.color + k])) < 0.03;
  };
  const paint = (v) => {
    const q = v.slice();
    q[at.tint] = 1;
    [q[at.uv], q[at.uv + 1]] = model.whiteUV;
    q[at.color] = q[at.color + 1] = q[at.color + 2] = 1;
    [q[at.rm], q[at.rm + 1]] = [0.3, 0.35];
    return q;
  };
  // Un triángulo grande puede tocar dos ruedas: lo que deja la primera pasa a la siguiente.
  const carveAll = (tri, from) => {
    if (forro) {
      const c = tri.some((v) => v[at.tint] > 1.5) ? null : arcs.find((c) => tri.every((v) => v[P] * c.s > Math.abs(c.w.x) - depth && v[P] * c.s < 0.03 + Math.abs(c.w.x) && Math.hypot(v[P + 2] - c.w.z, v[P + 1] - c.w.y) < c.R - 0.03));
      if (!c) out.push(...tri);
      return;
    }
    const q = arcs.findIndex((c, k) => k >= from && tri.some((v) => v[P] * c.s > Math.abs(c.w.x) - depth) && near(tri, c) < (trim ? trim + 0.1 : c.cut || c.R));
    if (q < 0) return void out.push(...tri);
    const arc = arcs[q];
    // Un triángulo grande que viene del medio del auto (el guardabarros de adentro del R12): se corta en el fondo del hueco.
    const hondo = Math.abs(arc.w.x) - depth;
    if (tri.some((v) => v[P] * arc.s <= hondo)) {
      const [o, i] = cut(tri, (v) => v[P] * arc.s - hondo);
      for (let k = 1; k + 1 < i.length; k++) carveAll([i[0], i[k], i[k + 1]], q + 1);
      const fino = o.map((v) => ((v = v.slice()), (v[P] = arc.s * Math.max(v[P] * arc.s, hondo + 1e-5)), v));
      for (let k = 1; k + 1 < fino.length; k++) carveAll([fino[0], fino[k], fino[k + 1]], q);
      return;
    }
    const emit = (poly) => {
      for (let k = 1; k + 1 < poly.length; k++) carveAll([poly[0], poly[k], poly[k + 1]], q + 1);
    };
    const keep = (poly, k) => {
      for (const v of poly)
        if (Math.hypot(v[P + 2] - arc.w.z, v[P + 1] - arc.w.y) < arc.R + 0.004) arc.edge[k] = Math.max(arc.edge[k], v[P] * arc.s);
      emit(poly);
    };
    const mid = tri[0].map((_, k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3);
    if (trim && mid[P + 1] > arc.w.y - 0.12 && mid[at.rm] !== JUNTA && isBlack(mid)) {
      // Lo negro: afuera de `trim`, chapa; adentro, plástico.
      const band = carve(tri, arc, trim, (poly) => emit(poly.map(paint)));
      if (band.length > 2) carve(band, arc, arc.R, keep);
    } else if (arc.cut && (tri[0][at.tint] > 0.5 || tri[0][at.color] < 0.025)) carve(tri, arc, arc.cut, emit);
    else if (near(tri, arc) < arc.R) carve(tri, arc, arc.R, keep);
    else carveAll(tri, q + 1);
  };
  const n = src[0].length / size[0];
  // Un vértice, con todo lo suyo en fila. A mano: con flatMap, Array.from y subarray eran 1,5 a 2,7 s de la carga.
  const vertice = (i) => {
    const v = [];
    for (let j = 0; j < src.length; j++) for (let k = i * size[j], z = k + size[j]; k < z; k++) v.push(src[j][k]);
    return v;
  };
  for (let i = 0; i < n; i += 3) carveAll([vertice(i), vertice(i + 1), vertice(i + 2)], 0);
  // fill: el pasarruedas de adelante del 504 es un pentágono bastante más grande que un círculo de `r`: la chapa se
  // recorta en `fill` y se completa con una corona hasta `r`, a la misma hondura.
  const skin = (z, y, s) => {
    let best = 0;
    for (let i = 0; i + 2 < out.length; i += 3) {
      const [a, b, c] = [out[i], out[i + 1], out[i + 2]];
      if (a[P] * s < 0.3 || Math.min(a[P + 2], b[P + 2], c[P + 2]) > z || Math.max(a[P + 2], b[P + 2], c[P + 2]) < z) continue;
      const D = (b[P + 2] - a[P + 2]) * (c[P + 1] - a[P + 1]) - (c[P + 2] - a[P + 2]) * (b[P + 1] - a[P + 1]);
      if (Math.abs(D) < 1e-9) continue;
      const u = ((z - a[P + 2]) * (c[P + 1] - a[P + 1]) - (c[P + 2] - a[P + 2]) * (y - a[P + 1])) / D,
        v = ((b[P + 2] - a[P + 2]) * (y - a[P + 1]) - (z - a[P + 2]) * (b[P + 1] - a[P + 1])) / D;
      if (u < 0 || v < 0 || u + v > 1) continue;
      best = Math.max(best, s * (a[P] + u * (b[P] - a[P]) + v * (c[P] - a[P])));
    }
    return best;
  };
  if (forro)
    for (const c of arcs)
      for (let k = 0; k < sides; k++) {
        const a = ((k + 0.5) / sides) * 2 * Math.PI, x = Math.sin(a) > -0.3 ? skin(c.w.z + c.R * Math.cos(a), c.w.y + c.R * Math.sin(a), c.s) : 0;
        if (x > Math.abs(c.w.x) - 0.1) c.edge[k] = x - 0.012;
      }
  // El guardabarros de adentro: medio tambor negro y su fondo.
  const base = (x, y, z, nx, ny, nz) => {
    const v = new Array(width).fill(0);
    v[P] = x;
    v[P + 1] = y;
    v[P + 2] = z;
    v[at.normal] = nx;
    v[at.normal + 1] = ny;
    v[at.normal + 2] = nz;
    [v[at.uv], v[at.uv + 1]] = model.whiteUV;
    v[at.color] = v[at.color + 1] = v[at.color + 2] = 0.012;
    v[at.rm] = 0.99; // más de 0,97: adentro del guardabarros o abajo del auto, donde no llega el cielo (modelMaterial)
    return v;
  };
  // De frente a su normal: al revés, el material de dos caras la da vuelta y la chapa sale gris de puro reflejo.
  const face = (a, b, c) => {
    const [u, v] = [b, c].map((q) => [0, 1, 2].map((k) => q[P + k] - a[P + k])),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    n[0] * a[at.normal] + n[1] * a[at.normal + 1] + n[2] * a[at.normal + 2] > 0 ? out.push(a, b, c) : out.push(a, c, b);
  };
  // El piso: casi ningún modelo lo trae y por el pasarruedas se veía el sol del otro lado. Una placa negra a la altura de
  // los zócalos, con el lugar de las ruedas.
  let suelo = 0.2;
  {
    const ejes = [...new Set(model.wheels.map((w) => w.z))].sort((a, b) => a - b),
      zocalo = [],
      p = src[names.indexOf("position")];
    let z0 = Infinity,
      z1 = -Infinity,
      ancho = 0;
    const medio = (i) => p[i + 2] > ejes[0] + 0.5 && p[i + 2] < ejes.at(-1) - 0.5 && p[i + 1] < 0.6;
    for (let i = 0; i < p.length; i += 3) if (medio(i)) ancho = Math.max(ancho, Math.abs(p[i]));
    for (let i = 0; i < p.length; i += 3) {
      z0 = Math.min(z0, p[i + 2]);
      z1 = Math.max(z1, p[i + 2]);
      if (medio(i) && Math.abs(p[i]) > ancho - 0.09) zocalo.push(p[i + 1]);
    }
    if (zocalo.length) suelo = zocalo.sort((a, b) => a - b)[Math.floor(0.03 * zocalo.length)] + 0.02;
    model.suelo = suelo;
    const placa = (x, a, b) => {
      const [A, B, C, D] = [[-x, a], [x, a], [x, b], [-x, b]].map(([u, z]) => base(u, suelo, z, 0, -1, 0));
      face(A, B, C);
      face(A, C, D);
    };
    const X = Math.min(...model.wheels.map((w) => Math.abs(w.x))),
      [a, b] = [ejes[0], ejes.at(-1)];
    placa(X - depth, z0 + 0.22, a + rear);
    placa(X + 0.02, a + rear, b - r);
    placa(X - depth - 0.08, b - r, z1 - 0.25);
  }
  for (const { w, R, s, edge } of arcs) {
    // Adelante más hondo: doblada, la cubierta se mete 20 cm para adentro.
    const inner = Math.abs(w.x) - (w.z > 0 ? depth + 0.08 : depth);
    if (fill && w.z > 0) {
      const xs = Array.from({ length: sides + 1 }, (_, k) => skin(w.z + (fill + 0.008) * Math.cos((k / sides) * 2 * Math.PI), w.y + (fill + 0.008) * Math.sin((k / sides) * 2 * Math.PI), s));
      for (let k = 0; k < sides; k++) {
        if (xs[k] < 0.3 || xs[k + 1] < 0.3) continue;
        const [A, B, C, D] = [[k, R], [k, fill], [k + 1, fill], [k + 1, R]].map(([j, q]) => {
          const a = (j / sides) * 2 * Math.PI,
            v = paint(base(s * xs[j], w.y + q * Math.sin(a), w.z + q * Math.cos(a), s, 0, 0));
          return v;
        });
        if (A[P + 1] < w.y - 0.05 && D[P + 1] < w.y - 0.05) continue;
        face(A, B, C);
        face(A, C, D);
        edge[k] = Math.max(edge[k], xs[k]);
      }
    }
    // De la altura del eje para abajo, paredes derechas hasta el piso del auto.
    const borde = (d) => edge.reduce((m, e, k) => (Math.abs(Math.sin(((k + 0.5) / sides) * 2 * Math.PI)) < 0.45 && Math.cos(((k + 0.5) / sides) * 2 * Math.PI) * d > 0 ? Math.max(m, e) : m), 0) || Math.abs(w.x);
    const abajo = suelo - 0.02;
    // Con la chapa sana (forro) las paredes no bajan más que ella: donde el guardabarros termina alto colgaban como un barrero.
    const hasta = (d) => { let y = w.y; if (forro) while (y > abajo && skin(w.z + d * R, y - 0.02, s) > 0.3) y -= 0.02; return forro ? y : abajo; };
    if (abajo < w.y) for (const d of [1, -1]) {
      const e = borde(d) - 0.06, // más afuera colgaba, de punta, abajo del paragolpes
        q = (x, y) => base(s * x, y, w.z + d * R, 0, 0, -d),
        [A, B, C, D] = [q(inner, w.y), q(e, w.y), q(e, hasta(d)), q(inner, hasta(d))];
      face(A, B, C);
      face(A, C, D);
    }
    if (abajo < w.y) {
      const q = (z, y) => base(s * inner, y, w.z + z, s, 0, 0),
        [A, B, C, D] = [q(-R, w.y), q(R, w.y), q(R, abajo), q(-R, abajo)];
      face(A, B, C);
      face(A, C, D);
    }
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * 2 * Math.PI,
        a1 = ((k + 1) / sides) * 2 * Math.PI;
      if (Math.sin((a0 + a1) / 2) < 0) continue;
      // Donde no hay chapa, tampoco tambor (colgaba como un barrero).
      const e = edge[k] || 9;
      if (e === 9) continue;
      // En cada arista, el borde del gajo que menos sale: con el de cada gajo el canto del tambor asomaba en escalera, como un serrucho.
      const canto = (j) => Math.min(e, edge[(j + sides) % sides] || 9) - 0.002,
        q = (a, x) => base(s * x, w.y + R * Math.sin(a), w.z + R * Math.cos(a), 0, -Math.sin(a), -Math.cos(a)),
        [A, B, C, D] = [q(a0, inner), q(a0, canto(k - 1)), q(a1, canto(k + 1)), q(a1, inner)];
      face(A, B, C);
      face(A, C, D);
      const m = base(s * inner, w.y, w.z, s, 0, 0);
      face(m, base(s * inner, A[P + 1], A[P + 2], s, 0, 0), base(s * inner, D[P + 1], D[P + 2], s, 0, 0));
    }
  }
  const g = new T.BufferGeometry();
  names.forEach((name, j) => {
    const arr = new Float32Array(out.length * size[j]);
    out.forEach((v, i) => {
      for (let k = 0; k < size[j]; k++) arr[i * size[j] + k] = v[off[j] + k];
    });
    g.setAttribute(name, new T.BufferAttribute(arr, size[j]));
  });
  return g;
}

// Patente argentina dibujada en el atlas: la del Mercosur (AB 123 CD, franja azul) o la negra de 1995 a 2016
// (ABC 123, letras blancas). La misma para todos los de un modelo; el texto sale del nombre.
function drawPlate(ctx, x, y, w, kind, name) {
  const h = (w * 0.13) / (kind === "vieja" ? 0.294 : 0.4);
  let seed = 7;
  for (const c of name) seed = (seed * 31 + c.charCodeAt(0)) % 99991;
  const next = (n) => (seed = (seed * 16807) % 2147483647) % n,
    L = () => "ABCDEFGHJKLMNPRSTUVWXYZ"[next(23)],
    N = () => next(10);
  const old = kind === "vieja";
  ctx.fillStyle = old ? "#0b0b0c" : "#f4f4f0";
  ctx.fillRect(x, y, w, h);
  if (!old) {
    ctx.fillStyle = "#1b4697";
    ctx.fillRect(x, y, w, h * 0.22);
  } else {
    ctx.strokeStyle = "#e8e8e4";
    ctx.lineWidth = Math.max(1, h * 0.04);
    ctx.strokeRect(x + h * 0.05, y + h * 0.05, w - h * 0.1, h * 0.9);
  }
  ctx.fillStyle = old ? "#f0f0ec" : "#10141c";
  ctx.font = `bold ${h * 0.68}px Arial`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = old ? `${"ABCDEFGHJ"[next(9)]}${L()}${L()} ${N()}${N()}${N()}` : `A${"ABCDEF"[next(6)]} ${N()}${N()}${N()} ${L()}${L()}`;
  ctx.fillText(text, x + w / 2, y + h * (old ? 0.54 : 0.64), w * 0.9);
  return { x, y, w, h };
}
// Lo que más sale de la trompa (s = 1) o de la cola (s = -1) a la altura y, en los 36 cm del medio.
function outermost(pos, y, s) {
  let best = null;
  for (let i = 0; i < pos.length; i += 9) {
    if (Math.min(Math.abs(pos[i]), Math.abs(pos[i + 3]), Math.abs(pos[i + 6])) > 0.21 && pos[i] * pos[i + 3] > 0 && pos[i] * pos[i + 6] > 0) continue;
    if (Math.min(pos[i + 1], pos[i + 4], pos[i + 7]) > y + 0.06 || Math.max(pos[i + 1], pos[i + 4], pos[i + 7]) < y - 0.06) continue;
    // Los bordes del triángulo cada 2 cm (con sólo tres alturas el filo del paragolpes del Gol tapaba el número).
    for (let h = y - 0.066; h < y + 0.07; h += 0.022)
      for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
        const ya = pos[i + a + 1],
          yb = pos[i + b + 1];
        if (ya === yb || (ya - h) * (yb - h) > 0) continue;
        const z = pos[i + a + 2] + ((h - ya) / (yb - ya)) * (pos[i + b + 2] - pos[i + a + 2]);
        if (best === null || s * z > s * best) best = z;
      }
  }
  return best;
}
// Parte en cuatro (hasta dos veces) los triángulos de más de 1 dm² que tienen chapa y otra cosa en la textura:
// en los livianos medio portón del 208 quedaba sin pintar.
function splitPaint(g, px, paint, depth = 0) {
  const uv = g.attributes.uv.array,
    p = g.attributes.position.array;
  const is = (u, v) => sameHue(sample(px, u, v).map((c) => Math.pow(c, 1 / 2.2)), paint);
  const cut = [];
  for (let t = 0; t < p.length / 9; t++) {
    if (triArea(p, 3 * t) < 0.01) continue;
    const q = [0, 1, 2].map((k) => [uv[6 * t + 2 * k], uv[6 * t + 2 * k + 1]]);
    let n = 0,
      all = 0;
    for (let a = 0.08; a < 1; a += 0.21)
      for (let b = 0.08; a + b < 1; b += 0.21, all++)
        if (is(q[0][0] * a + q[1][0] * b + q[2][0] * (1 - a - b), q[0][1] * a + q[1][1] * b + q[2][1] * (1 - a - b))) n++;
    if (n > 0.1 * all && n < 0.9 * all) cut.push(t);
  }
  if (!cut.length) return g;
  const out = new T.BufferGeometry(),
    set = new Set(cut),
    nTri = p.length / 9;
  // Vértices de los cuatro hijos como pares del padre: [a, a] es el vértice a, [a, b] la mitad del lado.
  const kids = [[0, 0], [0, 1], [2, 0], [0, 1], [1, 1], [1, 2], [2, 0], [1, 2], [2, 2], [0, 1], [1, 2], [2, 0]];
  for (const [name, attr] of Object.entries(g.attributes)) {
    const n = attr.itemSize,
      a = attr.array,
      arr = new Float32Array((nTri + 3 * cut.length) * 3 * n);
    let o = 0;
    for (let t = 0; t < nTri; t++)
      for (const [i, j] of set.has(t) ? kids : [[0, 0], [1, 1], [2, 2]])
        for (let k = 0; k < n; k++) arr[o++] = (a[(3 * t + i) * n + k] + a[(3 * t + j) * n + k]) / 2;
    out.setAttribute(name, new T.BufferAttribute(arr, n));
  }
  return depth < 1 ? splitPaint(out, px, paint, depth + 1) : out;
}

// Rueda de vehicles.js en el atlas de un modelo (uv en la celda blanca), con la llanta hacia afuera.
function codeWheel(model, r, x, look) {
  const g = rimWheel(r, { ...look, lod: model.lod }),
    n = g.attributes.position.count;
  g.setAttribute("uv", new T.Float32BufferAttribute(Array.from({ length: 2 * n }, (_, i) => model.whiteUV[i % 2]), 2));
  return x > 0 ? g : mirrorX(g);
}

// Cambia los texeles de una celda del atlas: f(r, g, b) en 0 a 1 (sRGB) devuelve el gris nuevo o null.
function repaint(ctx, { x, y }, cell, f) {
  const im = ctx.getImageData(x, y, cell, cell),
    d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = f(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
    if (v !== null) d[i] = d[i + 1] = d[i + 2] = 255 * v;
  }
  ctx.putImageData(im, x, y);
}
// Los texeles de la chapa, al gris de su misma luma: donde la chapa se pinta no cambia nada (el shader ya la
// pasa a gris) y en los triángulos del borde, que no se pintan, no queda el azul del 208 original.
function neutralPaint(ctx, where, cell, paint) {
  repaint(ctx, where, cell, (...c) => (sameHue(c, paint) ? Math.pow(luma(c.map((v) => Math.pow(v, 2.2))), 1 / 2.2) : null));
}
// ¿El color c (sRGB) es del tono de la chapa? Mismo canal dominante y saturado.
function sameHue(c, paint) {
  const k = paint.indexOf(Math.max(...paint));
  return c[k] === Math.max(...c) && c[k] - Math.min(...c) >= 0.35 * c[k] && c[k] >= 0.12;
}
// Corta los triángulos que cruzan el plano y = h (los livianos del colectivo cruzaban la franja de color con un
// triángulo enorme y se pintaba entero o nada).
function cutAt(g, h) {
  const p = g.attributes.position.array,
    list = [];
  for (let t = 0; t < p.length / 9; t++) {
    const d = [0, 1, 2].map((k) => p[9 * t + 3 * k + 1] - h);
    const up = d.map((v) => v > 0);
    if (up[0] === up[1] && up[1] === up[2]) {
      for (let k = 0; k < 3; k++) list.push([3 * t + k, 3 * t + k, 0]);
      continue;
    }
    // k: el vértice solo de su lado; a y b, los cortes de sus dos aristas.
    const k = up[1] === up[2] ? 0 : up[0] === up[2] ? 1 : 2,
      [i, j, l] = [k, (k + 1) % 3, (k + 2) % 3].map((v) => 3 * t + v),
      a = [i, j, d[k] / (d[k] - d[(k + 1) % 3])],
      b = [i, l, d[k] / (d[k] - d[(k + 2) % 3])],
      own = (v) => [v, v, 0];
    list.push(own(i), a, b, a, own(j), own(l), a, own(l), b);
  }
  const out = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    const n = attr.itemSize,
      arr = new Float32Array(list.length * n);
    list.forEach(([i, j, f], v) => {
      for (let q = 0; q < n; q++) arr[v * n + q] = attr.array[i * n + q] * (1 - f) + attr.array[j * n + q] * f;
    });
    out.setAttribute(name, new T.BufferAttribute(arr, n));
  }
  return out;
}
/** Para dónde mira el triángulo que empieza en el vértice i: la z de su normal, sin el suavizado de los vértices. */
function mira(p, i) {
  const [ax, ay, az, bx, by, bz] = [3, 4, 5, 6, 7, 8].map((k) => p[3 * i + k] - p[3 * i + (k % 3)]),
    n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  return n[2] / (Math.hypot(...n) || 1);
}
// Chapa gastada (el Uno trae raspones claros en cada canto y manchas): gris parejo de su mediana, con las
// juntas de las puertas, que son lo mucho más oscuro.
function cleanPaint(ctx, where, cell) {
  const px = where.px.data,
    all = [];
  for (let i = 0; i < px.length; i += 64) all.push(luma([px[i], px[i + 1], px[i + 2]]) / 255);
  all.sort((a, b) => a - b);
  const mid = (where.mid = all[all.length >> 1]);
  repaint(ctx, where, cell, (r, g, b) => {
    const v = luma([r, g, b]);
    return v < 0.3 * mid ? v : mid;
  });
}

function mirrorX(g) {
  const out = g.clone();
  const p = out.attributes.position.array,
    n = out.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    p[i] = -p[i];
    n[i] = -n[i];
  }
  // Al espejar se invierte el sentido de los triángulos.
  const idx = out.index ? out.index.array : null;
  if (idx) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  else
    for (const attr of Object.values(out.attributes)) {
      const a = attr.array,
        k = attr.itemSize;
      for (let i = 0; i < a.length; i += 3 * k)
        for (let j = 0; j < k; j++) [a[i + k + j], a[i + 2 * k + j]] = [a[i + 2 * k + j], a[i + k + j]];
    }
  return out;
}

// Geometría completa (cuerpo + ruedas en su lugar), para los estacionados y el tránsito.
// Saca la chapa que está más afuera que |x| = x, entre y0 e y1 y de z0 a z1 (el colectivo: el panel del chofer tapaba con un cuadrado blanco la
// punta de la primera ventanilla, que está entera debajo). Los triángulos que cruzan z1 se cortan ahí.
function recorta(g, [x, y0, y1, z0, z1]) {
  if (g.index) g = g.toNonIndexed();
  const A = Object.entries(g.attributes), out = A.map(() => []), p = g.attributes.position;
  for (let t = 0; t < p.count; t += 3) {
    const V = [0, 1, 2], toca = V.every((k) => Math.abs(p.getX(t + k)) > x && p.getY(t + k) > y0 && p.getY(t + k) < y1 && p.getZ(t + k) > z0 && p.getZ(t + k) < z1 + 0.6);
    let pol = V.map((k) => A.map(([, a]) => Array.from(a.array.subarray((t + k) * a.itemSize, (t + k + 1) * a.itemSize))));
    if (toca) {
      const iz = A.findIndex(([n]) => n === "position"), z = (v) => v[iz][2] - z1, nuevo = [];
      pol.forEach((a, i) => {
        const b = pol[(i + 1) % pol.length];
        if (z(a) >= 0) nuevo.push(a);
        if (z(a) * z(b) < 0) nuevo.push(a.map((v, k) => v.map((q, c) => q + ((b[k][c] - q) * z(a)) / (z(a) - z(b)))));
      });
      pol = nuevo;
    }
    for (let i = 1; i + 1 < pol.length; i++) for (const v of [pol[0], pol[i], pol[i + 1]]) v.forEach((q, k) => out[k].push(...q));
  }
  const r = new T.BufferGeometry();
  A.forEach(([n, a], k) => r.setAttribute(n, new T.BufferAttribute(new Float32Array(out[k]), a.itemSize)));
  return r;
}

export function fullGeometry(model) {
  if (model.full) return model.full;
  const parts = [model.body];
  for (const w of model.wheels) parts.push(w.geometry.clone().translate(w.x, w.y, w.z));
  const out = new T.BufferGeometry();
  for (const name of Object.keys(model.body.attributes)) {
    const k = model.body.attributes[name].itemSize;
    const arrays = parts.map((g) => (g.index ? g.toNonIndexed() : g).attributes[name]?.array || new Float32Array(((g.index ? g.toNonIndexed() : g).attributes.position.count) * k));
    const total = arrays.reduce((s, a) => s + a.length, 0),
      arr = new Float32Array(total);
    let o = 0;
    for (const a of arrays) {
      arr.set(a, o);
      o += a.length;
    }
    out.setAttribute(name, new T.BufferAttribute(arr, k));
  }
  // Las ruedas, para que giren en el tránsito (RODAR).
  const eje = new Float32Array(4 * out.attributes.position.count);
  let q = 0;
  parts.forEach((g, i) => {
    const w = model.wheels[i - 1], e = w ? [w.x, w.y, w.z, w.z > 0 ? 3 : 2] : [0, 0, 0, 1];
    for (let n = (g.index || g.attributes.position).count; n--; q += 4) eje.set(e, q);
  });
  out.setAttribute("eje", new T.BufferAttribute(eje, 4));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  model.full = out;
  return out;
}

// Material con el atlas: color por vértice × texel (pasado a gris donde se pinta) × color de la
// instancia donde tint = 1; aspereza y metal por vértice.
// Noche (0 de día, 1 de noche; valores intermedios al atardecer): un solo uniforme compartido por todos
// los materiales de modelos. Lo mueve quien maneja la hora del día (main.js / gráficos):
// `NIGHT.value = x`.
export const NIGHT = { value: 0 };
const SIN_GOMA = { value: new T.Vector2() };

// Una rueda del tránsito: gira lo que anduvo el auto y dobla la de adelante. eje: el centro de la rueda y qué es (1 nada, 2 gira, 3 gira y dobla);
// brake.y: metros andados; brake.z: el ángulo. brake.w en 2: esta instancia la dibuja la malla de cerca (fleet.js).
// 4: el tambor del hormigonero, sobre su eje inclinado (camiones-obra.js TAMBOR_EJE); gira siempre que haya alguien al volante (brake.x > 0). TAMBOR: el ángulo.
export const TAMBOR = { value: 0 };
export const RODAR = `
attribute vec4 brake;
attribute vec4 eje;
uniform float tambor;
vec3 rodar(vec3 p){
  if (eje.w < 1.5) return p;
  if (eje.w > 3.5) {
    vec3 k = vec3(0.0, 0.21823, 0.97590);
    float g = tambor * step(0.005, brake.x), cg = cos(g);
    return p * cg + cross(k, p) * sin(g) + k * dot(k, p) * (1.0 - cg);
  }
  float a = -brake.y / max(eje.y, 0.1), c = cos(a), s = sin(a);
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
  if (eje.w > 2.5) { c = cos(brake.z); s = sin(brake.z); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); }
  return p;
}
bool escondida(){ return brake.w > 1.5; }
float pieAbajo(){ return clamp((brake.w - 1.0) * 2.5, 0.0, 1.0) * step(brake.w, 1.5); } // moto-pie.js
#define brake brake.x
`;
/** vidrio: el de los vidrios del auto propio, transparente (se ve el interior, interior.js). */
export function modelMaterial(model, { vidrio = false, pieza = 0 } = {}) {
  const cual = (vidrio ? "vidrio" : "material") + (pieza || "");
  if (model[cual]) {
    // Compilado con el otro perfil y fuera de la escena cuando se cambió (un auto del garaje que vuelve).
    if ((model[cual].userData.cineV ?? cine.v) !== cine.v) model[cual].needsUpdate = true;
    model[cual].userData.cineV = cine.v;
    return model[cual];
  }
  // clearcoat: el barniz de la chapa, un reflejo nítido del cielo encima del color (sólo donde hay pintura, abajo).
  // DoubleSide: los glb vienen de dos caras y varios traen paneles al revés (el 208 perdía el costado de atrás, el
  // vidrio chico y el paragolpes; en los livianos se veía el piso por las juntas de las puertas).
  const m = new T.MeshPhysicalMaterial({ vertexColors: true, map: model.atlas, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, side: T.DoubleSide });
  // Los modelos no traen piso: three dibuja la sombra con las caras de atrás (el piso, con el sol arriba) y salía
  // hueca, sólo el borde de los costados: los autos parecían flotar (README, tanda 11).
  m.shadowSide = T.DoubleSide;
  if (vidrio) {
    Object.assign(m, { transparent: true, depthWrite: false, forceSinglePass: true });
    m.defines.VIDRIO = 1;
  }
  // Los completos salen de survey/autos-pulir.mjs con las caras para afuera: el revés de la chapa (detrás de la parrilla, adentro) es oscuro.
  if (loaded.get(model.name) === model) m.defines.DORSO = 1;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.night = NIGHT;
    shader.uniforms.tambor = TAMBOR;
    shader.uniforms.goma = model.goma || SIN_GOMA;
    const propio = m.defines.DORSO; // con las ópticas de opticas.js
    Object.assign(shader.uniforms, propio ? OPTICA : (model.opticas ||= opticasLejos(model.truck ? "camion" : model.rueda ? "" : MODELS[model.name]?.file || model.name)));
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float tint;\nattribute vec2 rm;\nattribute float lamp;\nattribute float head;\n" + RODAR + "varying float vGiro;\nattribute vec4 dent;\nuniform float night;\nvarying float vDent;\nvarying vec2 vRm;\nvarying float vTint;\nvarying float vBrake;\nvarying float vHead;",
      )
      .replace(
        "#include <color_vertex>",
        `vColor = vec4(1.0);
#ifdef USE_COLOR
  vColor.rgb *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.rgb *= mix(vec3(1.0), instanceColor.xyz, min(tint, 1.0));
#endif
  vRm = rm;
  vTint = tint;
  // Luz de freno: óptica trasera (lamp) de una instancia frenando (brake, atributo por instancia
  // opcional: sin él vale 0).
  // De noche (NIGHT) las ópticas traseras quedan prendidas a media luz y los faros, prendidos.
  // Sin el atributo (los estacionados) quedan apagadas: con brake en 0 no hay nadie adentro.
  // brake trae también el giro: + 2 a la derecha, + 4 a la izquierda, + 6 las balizas (giroEnFreno). Se prende la óptica de ese lado.
  float giroK = floor(brake * 0.5 + 0.001), frenoK = brake - 2.0 * giroK;
  float on = step(0.005, frenoK);
  vBrake = lamp * max(step(0.5, frenoK), 0.35 * night * on);
  vGiro = giroK < 0.5 ? 0.0 : (conO > 0.5 ? 1.0 : conO < -0.5 ? step(head, -0.9) : max(lamp, 0.7 * head)) * step(0.3, giroK > 2.5 ? abs(position.x) : position.x * (giroK > 1.5 ? -1.0 : 1.0));
  vHead = max(head, 0.0) * night * on * (1.0 - step(0.5, dentW));
  // Raspado y sin pintura donde se hundió.
  vColor.rgb *= 1.0 - 0.6 * min(1.0, dentW * 1.4) * step(0.02, dent.z);
  vDent = dentW;`,
      )
      // Choque (fleet.js, parked.js): la abolladura la hace el sombreador, una por auto. dent = lugar del golpe
      // (x, z del modelo), cuánto se hunde (m) y hacia dónde (ángulo). Sin el atributo vale (0, 0, 0, 1): nada.
      .replace("#include <uv_vertex>", `#include <uv_vertex>
  float dentW = 0.0;
  if (dent.z > 0.0) {
    vec2 dh = position.xz - dent.xy;
    float dr = 0.5 + 1.5 * dent.z, dv = (position.y - 0.6) / (0.42 + dent.z);
    float dq = 1.0 - dot(dh, dh) / (dr * dr) - dv * dv;
    dentW = dq > 0.0 ? dq * dq : 0.0;
  }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  objectNormal = rodar(objectNormal);
  if (dentW > 0.0) objectNormal = normalize(objectNormal + dentW * 0.8 * vec3(sin(position.z * 19.0 + position.y * 13.0), sin(position.x * 23.0 + position.z * 9.0), sin(position.y * 21.0 - position.x * 17.0)));`)
      .replace("varying float vHead;", propio ? "#define conO 0.0\nvarying float vHead, vFaro;\n" + OPTICA_VERT.pars : "uniform float conO;\nvarying float vHead, vFaro, vLamp;\nvarying vec2 vMugre;\nvarying vec4 vAdO;\n" + OPTICA_VERT.pars)
      .replace("#include <project_vertex>", propio ? "#include <project_vertex>\n  vFaro = head;\n" + OPTICA_VERT.main : "#include <project_vertex>\n" + OPTICA_LEJOS_VERT + MUGRE_VERT)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  if (eje.w > 1.5) transformed = rodar(position - eje.xyz) + eje.xyz;
  if (escondida()) transformed = vec3(0.0, -1e4, 0.0);
  if (dentW > 0.0) transformed.xz += vec2(cos(dent.w), sin(dent.w)) * dent.z * dentW * (1.0 + 0.16 * sin(position.x * 23.0 + position.y * 11.0) + 0.14 * sin(position.z * 19.0 - position.y * 17.0));`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRm;\nvarying float vTint;\nvarying float vBrake;\nvarying float vHead;\nvarying float vDent;\nvarying float vGiro;\n" + (propio ? "#define conO 0.0\nuniform vec4 cabinaO;\nuniform mat3 normalMatrix;\nvarying float vFaro;\n" + OPTICA_PARS + (vidrio ? ASTILLAS : "") : "uniform float conO, night;\nvarying float vFaro, vLamp;\nvarying vec2 vMugre;\nvarying vec4 vAdO;\n" + OPTICA_PARS + CAMION_PARS) + GOMA_PARS)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + (propio ? OPTICA_CHAPA + REMATES : OPTICA_LEJOS + CAMION) + GOMA_NORMAL)
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n  if (conO < 0.5) totalEmissiveRadiance += vec3(2.4, 0.08, 0.06) * vBrake * (1.0 - vGiro) + vec3(2.6, 2.4, 2.0) * vHead * (1.0 - vGiro) + vec3(3.0, 1.05, 0.06) * vGiro;\n  totalEmissiveRadiance += vec3(2.6, 2.4, 2.0) * vHead * (lampO - 1.0 + max(conO, 0.0));",
      )
      .replace(
        "#include <map_fragment>",
        `// Los cromados pintados en la textura llevan el color muy subido y se veía el grano de la compresión: un par de niveles más borrosos.
  vec4 texel = texture2D(map, vMapUv, vTint > 1.5 && vRm.y > 0.8 ? 3.0 : 0.0);
  // tint 2: la chapa la dice el texel (azul o celeste en el modelo original).
  bool byTexel = vTint > 1.5;
  // (el cromado nunca es chapa pintada: el grano celeste de la compresión pasaba el umbral de a píxeles, y cada uno tomaba el barniz: puntitos).
  float paintK = byTexel ? step(vRm.y, 0.8) * smoothstep(0.12, 0.4, (texel.b - texel.r) / (max(texel.b, max(texel.r, texel.g)) + 0.004)) : vTint;
  vec3 paintColor = mix(texel.rgb, vec3(dot(texel.rgb, vec3(0.299, 0.587, 0.114))), paintK);
  diffuseColor.rgb *= byTexel ? mix(texel.rgb, paintColor * vColor.rgb, paintK) : paintColor * vColor.rgb;`,
      )
      .replace("#include <color_fragment>", GOMA_COLOR + (propio ? "" : MUGRE_COLOR))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;" + (propio ? "" : MUGRE_RM))
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;")
      // Vidrio de verdad: no difunde, refleja lo suyo según el ángulo y el resto deja ver adentro, apenas tonalizado.
      .replace(
        "#include <lights_fragment_begin>",
        `#ifdef VIDRIO
  if (vRm.x < 0.06) { material.diffuseColor = vec3(0.0); material.specularColor = vec3(0.045); material.specularColorBlended = vec3(0.045); material.clearcoat = 0.0; }
#endif
#include <lights_fragment_begin>`,
      )
      // Los vidrios (aspereza 0,05), con un techo suave de 0,22: la luneta plana del Uno refleja entera el cielo del lado del sol y salía blanca.
      // Techo al reflejo del sol: en un cromado finito (el filo del paragolpes del 208) pasaba de 50 veces el blanco y el
      // bloom lo volvía un resplandor en el piso, a pleno día.
      .replace("#include <opaque_fragment>", `if (vRm.x > 0.97) outgoingLight *= 0.3;
#ifdef DORSO
  // Varios modelos traen triángulos dados vuelta en los parantes y el techo: mirando desde adentro asomaban pintados
  // entre los oscuros. Con los ojos en la cabina, toda la chapa que la rodea se ve de atrás (menos los espejos, más afuera).
  // Se arma sólo con la luz difusa: con el barniz, los triángulos pintados del parante del Corolla salían grises y los negros mate, negros. Y casi sin sol
  // directo, que se colaba en astillas blancas por donde la sombra de la propia chapa queda corta (furgón).
  if (dorsoO) outgoingLight = min(vec3(dot(1.15 * reflectedLight.indirectDiffuse + 0.2 * reflectedLight.directDiffuse, vec3(0.3, 0.5, 0.2))), 0.6) * vec3(0.98, 0.96, 0.92) * (cabinaO.x > 0.0 ? 0.85 * mix(0.3, 1.0, smoothstep(cabinaO.y - 0.3, cabinaO.y + 0.02, vPo.y)) : 0.35);
#endif
outgoingLight = vRm.x < 0.06 ? 0.22 * outgoingLight / (outgoingLight + 0.22) : min(outgoingLight, totalEmissiveRadiance + vec3(4.0));
#ifdef VIDRIO
  {
    float nvV = saturate(dot(normal, geometryViewDir)), fzV = 0.07 + 0.93 * pow(1.0 - nvV, 4.0);
    if (vRm.x > 0.9) discard; // estallado (chapa.js): el hueco
    if (vRm.x < 0.06) {
      diffuseColor.a = 1.0 - (1.0 - fzV) * 0.74;
      outgoingLight = min(reflectedLight.directSpecular + 2.2 * reflectedLight.indirectSpecular, vec3(3.0)) / diffuseColor.a;
    }
#ifdef DORSO
    else {
      // Astillado: pedazos grandes y chicos, y las rajaduras.
      // A lo largo del vidrio: de costado (z, y); adelante y atrás, x y lo que sube con la pendiente.
      vec3 nA = normalize(cross(dFdx(vPo), dFdy(vPo)));
      vec2 pA = abs(nA.x) > 0.75 ? vPo.zy - vec2(0.1, 1.15) : vec2(vPo.x + 0.3, 0.5 * vPo.y - 0.86 * sign(vPo.z) * vPo.z);
      // Telaraña: las celdas, en largo y ángulo alrededor de donde pegó.
      float rA = length(pA);
      vec2 qA = vec2(log(rA + 0.04) * 1.7, atan(pA.y, pA.x) * 2.6);
      float t1, t2, pasoA = length(fwidth(pA)),
        r1 = 1.0 - smoothstep(0.8 * pasoA / (rA + 0.04), 0.01 + 3.4 * pasoA / (rA + 0.04), rajaO(qA, t1)),
        r2 = (0.75 - 0.6 * smoothstep(0.1, 0.45, rA)) * (1.0 - smoothstep(12.0 * pasoA, 0.02 + 36.0 * pasoA, rajaO(pA * 26.0 + 3.0, t2)));
      float raja = max(r1, r2) * (1.0 - 0.5 * smoothstep(0.004, 0.02, pasoA));
      float luzA = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.33)) / max(0.02, diffuseColor.r);
      diffuseColor.a = clamp(0.16 + 0.26 * t1 * t1 + 0.35 * exp(-9.0 * rA) + 0.65 * raja, 0.0, 0.92);
      outgoingLight = vec3(0.55, 0.6, 0.6) * luzA * (0.2 + 0.25 * t1 + 0.75 * raja) + 0.3 * min(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(2.0));
    }
#endif
  }
#endif
#include <opaque_fragment>`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
#ifdef DORSO
  // El revés de la chapa se ve forrado, parejo: con el color de cada pieza de afuera, desde adentro se dibujaban en negro los pies de los espejos,
  // las manijas y los guiños del costado (furgón).
  bool dorsoO = !gl_FrontFacing || (vRm.x >= 0.06 && vPo.y > cabinaO.y - 0.35 && abs(vPo.x) < cabinaO.x && vPo.z > cabinaO.z - (abs(vPo.x) > cabinaO.x - 0.17 ? 0.1 : 0.0) && vPo.z < cabinaO.w);
  // (la luz difusa sale de diffuseContribution: con diffuseColor solo seguía cada uno con su color)
  if (dorsoO) { material.diffuseColor = material.diffuseContribution = vec3(0.24); material.specularColor = vec3(0.02); material.specularColorBlended = vec3(0.02); material.roughness = 0.9;
    // Iluminado para el lado de quien mira. Desde adentro, todo igual: las chapas dobles y dadas vuelta del parante (Corolla) y del burlete del
    // parabrisas (R12) se dibujaban en dientes, cada triángulo con su luz.
    if (cabinaO.x > 0.0) normal = normalize(vViewPosition);
    else if (dot(normal, vViewPosition) < 0.0) normal = -normal;
  }
#endif
` + "  material.clearcoat *= step(0.5, paintK) * step(vRm.x, 0.36) * (1.0 - min(1.0, vDent * 2.0));" + "\n  if (capaO > 0.5) material.clearcoat = 1.0;" + (propio ? "" : MUGRE_CAPA));
  };
  m.customProgramCacheKey = () => "model-atlas";
  autoCine(m, model, { propio: !!model.rueda || loaded.get(model.name) === model, rueda: model.rueda || 0 });
  m.userData.cineV = cine.v;
  model[cual] = m;
  return m;
}
/** El de las ruedas sueltas del auto propio: el mismo programa, con el radio y el medio ancho (el dibujo de la cubierta, cubierta.js). */
export function wheelMaterial(model, r, ancho = 0.19) {
  return modelMaterial((model.deRueda ||= { name: model.name, atlas: model.atlas, rueda: r, goma: { value: new T.Vector2(r, ancho / 2) } }));
}

// Luces de freno del tránsito: una copia de la geometría con el atributo por instancia `brake` (RUNNING o 1),
// porque la de fullGeometry la comparten los estacionados. Se prende con
// `mesh.geometry.attributes.brake.setX(i, 1)` y `needsUpdate = true`.
// RUNNING: en marcha (de noche, luces prendidas); 1, frenando; 0 (o sin el atributo), estacionado y apagado.
export const RUNNING = 0.01;
/** Lo que se guarda en `brake`: el freno y la luz de giro (1 derecha, -1 izquierda, 2 balizas, 0 nada). */
export const giroEnFreno = (freno, giro = 0) => (freno ? 1 : RUNNING) + (giro === 2 ? 6 : giro > 0 ? 2 : giro < 0 ? 4 : 0);
export function brakeGeometry(model, count) {
  const g = fullGeometry(model).clone();
  g.setAttribute("brake", new T.InstancedBufferAttribute(Float32Array.from({ length: 4 * count }, (_, i) => (i % 4 ? (i % 4 === 3 ? 1 : 0) : RUNNING)), 4));
  g.setAttribute("dent", new T.InstancedBufferAttribute(new Float32Array(4 * count), 4));
  return g;
}

/**
 * Suma un golpe a la abolladura `old` ([x, z, hondo, ángulo], en los ejes del modelo): cerca del que ya
 * tenía se hunde más; lejos, queda el más hondo (hay una sola por auto).
 */
export function addDent(old, x, z, v, angle) {
  const deep = Math.min(0.4, 0.024 * (v - 2.5));
  if (deep <= 0.01) return old;
  if (old[2] > 0 && Math.hypot(old[0] - x, old[1] - z) < 0.9) return [(old[0] + x) / 2, (old[1] + z) / 2, Math.min(0.45, old[2] + deep * 0.6), deep > old[2] ? angle : old[3]];
  return deep > old[2] ? [x, z, deep, angle] : old;
}

// Un estacionado abollado (parked.js): la malla de su celda pasa a tener su propia geometría (con los mismos
// búferes) y el atributo por instancia; parkedLod lo reparte como las matrices.
export function dentParked(mesh, n, local) {
  const lod = mesh.userData.lod;
  if (!lod || !mesh.material.isMeshPhysicalMaterial) return;
  if (!lod.dents) {
    lod.dents = new Float32Array(4 * lod.side.length);
    const g = new T.BufferGeometry();
    for (const [k, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(k, a);
    g.index = mesh.geometry.index;
    g.setAttribute("dent", new T.InstancedBufferAttribute(new Float32Array(4 * lod.side.length), 4));
    g.boundingSphere = mesh.geometry.boundingSphere;
    g.boundingBox = mesh.geometry.boundingBox;
    mesh.geometry = g;
  }
  lod.dents.set(addDent(lod.dents.subarray(4 * n, 4 * n + 4), ...local), 4 * n);
  lod.side[n] = -1;
}

// Carga los modelos: completos (public/autos/<n>.glb, hasta ~20 mil triángulos, para el auto propio)
// o livianos (lod: <n>-lod.glb, ~5 mil, para estacionados y tránsito). Devuelve Map(nombre → modelo);
// los ya cargados quedan en `loaded` / `loadedLod` para quien arma sin esperar.
export const loaded = new Map();
export const loadedLod = new Map();
const pending = new Map();
/** Los que se bajan al arrancar: los de garaje.js, no (cada uno viene cuando hace falta: pide). */
export const DEL_ARRANQUE = Object.keys(MODELS).filter((n) => !NUEVOS[n]);
export function loadModels({ lod = false, names = lod ? DEL_ARRANQUE : Object.keys(MODELS), base = "/autos/" } = {}) {
  const key = (lod ? "lod:" : "") + names.join(",");
  if (pending.has(key)) return pending.get(key);
  const loader = new GLTFLoader();
  const into = lod ? loadedLod : loaded;
  const p = Promise.allSettled(
    names.map((n) =>
      into.has(n)
        ? null
        : loader.loadAsync(`${base}${MODELS[n].file || n}${lod ? "-lod" : ""}.glb`).then((gltf) => {
            into.set(n, prepare(n, gltf, MODELS[n], lod ? ATLAS_LOD : ATLAS, lod));
          }),
    ),
  ).then((results) => {
    results.forEach((r, i) => r.status === "rejected" && console.warn("modelo", names[i], r.reason));
    return into;
  });
  pending.set(key, p);
  return p;
}

// Qué modelo va en cada tipo de vehicles.js (los estacionados y el tránsito eligen el tipo por su
// cuenta: la mezcla del parque automotor sigue saliendo de ahí). Sin modelo (furgón, colectivo) o
// sin cargar todavía, null: queda el de vehicles.js.
// Repetir un nombre le da más peso (el Gol fue el más vendido por años).
export const FOR_KIND = {
  hatch: ["gol", "p208", "gol", "ka"],
  sedan: ["corolla", "r12"],
  suv: ["p208"],
  pickup: ["hilux"],
  old: ["r12", "p504"],
  van: ["furgon"],
  // Los urbanos: el O 405 y los dos de urbanos.js (piso bajo y corto), con dos libreas cada uno.
  bus: ["urbano-bajo", "o405", "urbano-corto", "urbano-bajo-liso", "o405", "urbano-corto-faja"],
  // Camiones (trucks.js, agente "camiones"): armados por código, no se cargan; modelFor los arma la
  // primera vez. Mismos atributos que estos modelos (modelMaterial, fullGeometry, brakeGeometry y
  // parkedMeshes andan igual). Los semis y el acoplado traen además model.tractor / model.trailer.
  ...TRUCK_KINDS,
};
for (const [id, { calle = [] }] of Object.entries(NUEVOS)) for (const tipo of calle) FOR_KIND[tipo].push(id);
export function modelFor(kind, seed) {
  const list = FOR_KIND[kind];
  if (!list) return null;
  const i = Math.abs(Math.round(seed)), name = list[i % list.length], m = loadedLod.get(name) || truckModel(name, { lod: 1 });
  // Mientras baja, uno de los de siempre.
  return m || (pide(name) && loadedLod.get(list[i % list.findIndex((n) => NUEVOS[n])])) || null;
}
/**
 * El liviano de un auto de garaje.js, la primera vez que hace falta: de a uno, con el juego ya andando y en un rato libre (bajarlo son 0,2 MB;
 * armarlo, unas décimas). Devuelve si hay que esperarlo; el que ya salió a la calle con otro modelo se queda con ese.
 */
const cola = [];
export function pide(name) {
  if (!NUEVOS[name] || loadedLod.has(name)) return false;
  if (cola.includes(name) || typeof document === "undefined") return true;
  // Con el primero vienen los de los rivales de las picadas (el Tano anda en Uno).
  if (!cola.length) for (const [n, { rival }] of Object.entries(NUEVOS)) if (rival && n !== name) cola.push(n);
  cola.push(name);
  if (!cola.anda) (cola.anda = true), setTimeout(baja, 4000, cola.hechos || 0);
  return true;
}
function baja(i) {
  if (i >= cola.length) return (cola.anda = false), (cola.hechos = i);
  const sigue = () => (globalThis.requestIdleCallback || setTimeout)(() => baja(i + 1));
  loadModels({ lod: true, names: [cola[i]] }).then(sigue, sigue);
}

// Autos quietos instanciados: [{P: [x, y, z], fx, fz (hacia dónde mira la trompa), kind, color}] →
// un InstancedMesh por modelo (o por tipo de vehicles.js, para los que no tienen o si los modelos no
// llegaron todavía). El modelo de cada auto sale de su posición (determinista: en red y al volver a
// armar la celda es el mismo).
// Sombra de contacto de los estacionados: una mancha difusa del tamaño del auto. Era una losa opaca pintada en la calle (barrio.js): bordes de
// regla, asomaba por la cola y quedaba en el lugar al chocarlos. Usa las matrices de la malla de cerca, así va con cada auto.
let sombraMat = null;
const sombraGeo = new Map();
/** forma: la mancha ya armada (las motos, motos.js); si no, del tamaño de `geometry`. */
export function sombraDe(mesh, key, geometry, forma = null) {
  if (typeof document === "undefined") return;
  if (!sombraMat) {
    const N = 64,
      px = new Uint8Array(4 * N * N),
      borde = (v) => {
        const k = Math.min(1, (1 - Math.abs(v)) / 0.42);
        return k * k * (3 - 2 * k);
      };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) px[4 * (j * N + i) + 3] = 255 * borde(((i + 0.5) / N) * 2 - 1) * borde(((j + 0.5) / N) * 2 - 1);
    const map = new T.DataTexture(px, N, N);
    map.magFilter = map.minFilter = T.LinearFilter;
    map.needsUpdate = true;
    sombraMat = new T.MeshBasicMaterial({ color: 0, map, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  let g = forma || sombraGeo.get(key);
  if (!g) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    g = new T.PlaneGeometry(max.x - min.x + 0.35, max.z - min.z + 0.35).rotateX(-Math.PI / 2).translate((min.x + max.x) / 2, 0.02, (min.z + max.z) / 2);
    sombraGeo.set(key, g);
  }
  const s = new T.InstancedMesh(g, sombraMat, 0);
  s.instanceMatrix = mesh.instanceMatrix;
  Object.defineProperty(s, "count", { get: () => mesh.count, set() {} });
  s.frustumCulled = false; // la de cerca ya se fija si se ve
  s.raycast = () => {};
  s.name = "sombraEstacionado";
  mesh.add(s);
}
let procedural = null;
export function parkedMeshes(cars) {
  const groups = new Map();
  for (const car of cars) {
    const model = modelFor(car.kind, car.P[0] * 3.1 + car.P[2] * 1.7);
    const key = model ? "m:" + model.name : car.kind;
    if (!groups.has(key)) groups.set(key, { model, kind: car.kind, list: [] });
    groups.get(key).list.push(car);
  }
  const meshes = [];
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    col = new T.Color(),
    up = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1),
    at = new T.Vector3(),
    tilt = new T.Quaternion(),
    normal = new T.Vector3();
  for (const { model, kind, list } of groups.values()) {
    const geometry = model ? fullGeometry(model) : shared(kind, { lod: 1 });
    const material = model ? modelMaterial(model) : (procedural ||= vehicleMaterial());
    const mesh = new T.InstancedMesh(geometry, material, list.length);
    list.forEach((car, n) => {
      // Dónde quedó (física, parked.js: el estacionado que se choca se mueve).
      car.slot = [mesh, n];
      q.setFromAxisAngle(up, Math.atan2(car.fx, car.fz));
      // up (opcional, barrio.js): normal de la calle bajo las ruedas, para que en una calle en
      // pendiente el auto no flote de una punta.
      if (car.up) q.premultiply(tilt.setFromUnitVectors(up, normal.fromArray(car.up)));
      mesh.setMatrixAt(n, m.compose(at.fromArray(car.P), q, one));
      mesh.setColorAt(n, matiz(col.set(car.color), senaDe(car.P[0], car.P[2])));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.parked = list.length;
    mesh.computeBoundingSphere();
    sombraDe(mesh, model ? "m:" + model.name : kind, geometry);
    // Lejos, la caja (impostor): las mismas matrices y colores. Al principio todos cerca (el modelo);
    // parkedLod los reparte según la distancia al auto.
    const far = new T.InstancedMesh(
      impostorGeometry(model ? "m:" + model.name : kind, geometry, model?.atlas),
      impostorMaterial(),
      list.length,
    );
    far.instanceMatrix.array.set(mesh.instanceMatrix.array);
    far.instanceColor = new T.InstancedBufferAttribute(mesh.instanceColor.array.slice(), 3);
    far.computeBoundingSphere();
    // Sin sombra: de lejos no se nota y era la mitad de los triángulos del mapa de sombras.
    far.castShadow = false;
    far.receiveShadow = true;
    far.count = 0;
    far.visible = false;
    far.userData.parked = list.length;
    far.userData.impostor = true;
    mesh.userData.lod = {
      near: mesh,
      far,
      matrices: mesh.instanceMatrix.array.slice(),
      colors: mesh.instanceColor.array.slice(),
      xz: Float32Array.from(list.flatMap((car) => [car.P[0], car.P[2]])),
      side: new Int8Array(list.length).fill(1),
    };
    meshes.push(mesh, far);
  }
  return meshes;
}

// Estacionados en dos niveles. A menos de PARKED_NEAR m del auto, el modelo (5 a 6,7 mil triángulos);
// más lejos, una silueta de ~130 triángulos (impostorGeometry) con el color del auto, los vidrios oscuros y una sombra de
// contacto. En Escobar las 12 mallas visibles más pesadas eran autos estacionados a más de 700 m
// (README, "Rendimiento"). El cambio es por auto (se reparten las instancias entre las dos mallas),
// así no hay un corte de celda: a 70 m, una caja del tamaño del auto con su color casi no se distingue.
export const PARKED_NEAR = 70;
const impostors = new Map();
let impostorMat = null;
export function impostorMaterial() {
  if (impostorMat) return impostorMat;
  // El color de la instancia (la pintura) sólo en la carrocería (color por vértice de más de 1, ver loft):
  // three lo multiplica en todo y los vidrios salían de un rojo o azul casi negro, una cabina negra
  // que de lejos era lo que más se veía. Y un relleno de 0,3 de su color (de noche nada: en una cuadra sin luz
  // el blanco daba 57 de 255 y el modelo 16, un auto con luz propia; ahora 20): las caras
  // a la sombra salían negras (con la luz del cielo sola, a 1 m del piso: 64, 0, 29 con relleno
  // contra casi 0 sin él), cuando las del modelo, con sus texturas, no.
  impostorMat = new T.MeshLambertMaterial({ vertexColors: true });
  impostorMat.onBeforeCompile = (shader) => {
    shader.uniforms.night = NIGHT;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float night;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.3 * (1.0 - night);",
      );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <color_vertex>",
      `vColor = vec4(color, 1.0);
#ifdef USE_INSTANCING_COLOR
  if (color.r > 1.0) vColor.rgb = (color.rgb - 1.0) * instanceColor.xyz;
#endif`,
    );
  };
  impostorMat.customProgramCacheKey = () => "parked-box";
  return impostorMat;
}
// La silueta del modelo en ~130 triángulos (antes, dos cajas: al cambiar se notaba el escalón del capó y la caja
// era más alta y ancha que el auto por la antena y los espejos). El auto se corta en SLICES tajadas a lo largo;
// de cada una salen el alto y el ancho, y el color de cada cara (chapa, vidrio u otro) de los triángulos del
// modelo que miran para ese lado. Las ruedas, dos placas oscuras por lado, y la sombra de contacto.
const SLICES = 11;
export function impostorGeometry(key, geometry, atlas = null) {
  if (impostors.has(key)) return impostors.get(key);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry,
    p = flat.attributes.position.array,
    c = flat.attributes.color.array,
    tint = flat.attributes.tint?.array,
    rm = flat.attributes.rm?.array;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox,
    L = max.z - min.z,
    y0 = min.y;
  // Clase de cada triángulo: 0 chapa, 1 vidrio, 2 otro (con su luma).
  const nTri = p.length / 9,
    kind = new Uint8Array(nTri),
    lum = new Float32Array(nTri);
  const uv = flat.attributes.uv?.array,
    texels = atlas?.image?.getContext && pixels(atlas.image);
  for (let n = 0; n < nTri; n++) {
    kind[n] = tint?.[3 * n] > 0.5 ? 0 : rm && rm[6 * n] < 0.08 && c[9 * n] < 0.2 ? 1 : 2;
    lum[n] = 0.3 * c[9 * n] + 0.6 * c[9 * n + 1] + 0.1 * c[9 * n + 2];
    if (texels && uv && tint?.[3 * n] > 1.5) {
      const q = sample(texels, (uv[6 * n] + uv[6 * n + 2] + uv[6 * n + 4]) / 3, (uv[6 * n + 1] + uv[6 * n + 3] + uv[6 * n + 5]) / 3);
      if (q[2] - q[0] < 0.25 * Math.max(...q)) (kind[n] = 2), (lum[n] = 1);
    }
    if (texels && uv && kind[n] === 2) lum[n] *= luma(sample(texels, (uv[6 * n] + uv[6 * n + 2] + uv[6 * n + 4]) / 3, (uv[6 * n + 1] + uv[6 * n + 3] + uv[6 * n + 5]) / 3));
  }
  // Lo que se ve del auto de un lado: el triángulo de más afuera en cada celda de una grilla de nu × nv sobre los
  // ejes u y v (0 x, 1 y, 2 z) mirando desde sign × d. (Votar con todos los triángulos metía el interior y el chasis.)
  const look = (u, v, d, sign, nu, nv) => {
    const lo = [min.x, min.y, min.z],
      hi = [max.x, max.y, max.z],
      su = nu / (hi[u] - lo[u]),
      sv = nv / (hi[v] - lo[v]),
      depth = new Float32Array(nu * nv).fill(-Infinity),
      who = new Int32Array(nu * nv).fill(-1);
    for (let n = 0; n < nTri; n++) {
      const q = [0, 3, 6].map((k) => [(p[9 * n + k + u] - lo[u]) * su, (p[9 * n + k + v] - lo[v]) * sv, sign * p[9 * n + k + d]]);
      const [A, B, C] = q,
        area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      const u0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - 0.5)), u1 = Math.min(nu - 1, Math.floor(Math.max(A[0], B[0], C[0]) - 0.5)),
        v0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - 0.5)), v1 = Math.min(nv - 1, Math.floor(Math.max(A[1], B[1], C[1]) - 0.5));
      for (let j = v0; j <= v1; j++)
        for (let i = u0; i <= u1; i++) {
          const x = i + 0.5, y = j + 0.5;
          const b = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / area,
            e = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / area;
          if (b < 0 || e < 0 || b + e > 1) continue;
          const z = A[2] + b * (B[2] - A[2]) + e * (C[2] - A[2]);
          if (z > depth[j * nu + i]) (depth[j * nu + i] = z), (who[j * nu + i] = n);
        }
    }
    const at = (i, n) => lo[n] + (i + 0.5) / (n === u ? su : sv);
    const cells = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (who[j * nu + i] >= 0) cells.push({ [u]: at(i, u), [v]: at(j, v), d: sign * depth[j * nu + i], n: who[j * nu + i] });
    return cells;
  };
  // Color de una cara: la clase con más celdas entre las que cumplen; la chapa va con 1 sumado (el shader la
  // multiplica por el color del auto).
  const face = (cells, test, other = 1.8) => {
    const sum = [0, 0, 0];
    let l = 0;
    for (const q of cells)
      if (test(q)) {
        sum[kind[q.n]]++;
        if (kind[q.n] === 2) l += lum[q.n];
      }
    const k = sum.indexOf(Math.max(...sum));
    return !sum[k] ? other : k === 0 ? 1.8 : k === 1 ? 0.035 : Math.min(0.9, Math.max(0.03, l / sum[2]));
  };
  const flank = look(2, 1, 0, 1, 66, 28),
    above = look(2, 0, 1, 1, 66, 20),
    pct = (list, q) => list.sort((a, b) => a - b)[Math.floor(q * (list.length - 1))] ?? 0;
  // Sin espejos ni antena: el ancho, de lo que sobresale abajo de los vidrios; el alto, del medio del techo.
  const glass = flank.filter((q) => kind[q.n] === 1),
    H = pct(above.filter((q) => Math.abs(q[0]) < 0.25 * (max.x - min.x)).map((q) => q.d), 0.97) - y0,
    // Colectivo o furgón alto: una caja con el techo parejo (las tomas de aire lo hacían ondular).
    tall = H > 2.2,
    belt = glass.length > 20 ? pct(glass.map((q) => q[1]), 0.06) : y0 + 0.55 * H,
    floor = y0 + Math.min(0.13 * H, 0.35),
    W = 2 * pct(flank.filter((q) => q[1] < belt && q[1] > floor).map((q) => q.d), 0.9);
  const zs = Array.from({ length: SLICES + 1 }, (_, k) => min.z + 0.02 * L + (0.96 * L * k) / SLICES),
    // Alto de la carrocería en cada corte: la mediana de lo que se ve de arriba en el medio, a ± 6 cm.
    // La caja de la pickup mide hasta la baranda (lo más alto del costado), no hasta su piso.
    rail = (z) => Math.min(belt, pct(flank.filter((q) => Math.abs(q[2] - z) < 0.75 * (L / 66) + 0.02 && q.d > 0.4 * W).map((q) => q[1]), 0.97)),
    tops = zs.map((z) => tall ? y0 + 0.97 * H : Math.max(rail(z), floor + 0.2, Math.min(y0 + H + 0.03, pct(above.filter((q) => Math.abs(q[2] - z) < 0.75 * (L / 66) + 0.02 && Math.abs(q[0]) < 0.25 * W).map((q) => q.d), 0.6))));
  const pos = [],
    col = [];
  const quad = (a, b, d, e, k) => {
    pos.push(...a, ...b, ...d, ...a, ...d, ...e);
    for (let i = 0; i < 6; i++) col.push(k, k, k);
  };
  const s = 0.06,
    g = y0 + 0.02,
    hw = W / 2;
  // Sombra de contacto.
  quad([-hw - s, g, max.z + s], [hw + s, g, max.z + s], [hw + s, g, min.z - s], [-hw - s, g, min.z - s], 0.03);
  const cabin = (top) => Math.max(0, Math.min(1, (top - belt) / Math.max(0.2, y0 + H - belt))),
    // Ancho arriba: la cabina se angosta (menos en los de techo alto, que son cajas).
    slim = tall ? 0.03 : 0.17;
  for (let k = 0; k < SLICES; k++) {
    const a = zs[k],
      b = zs[k + 1],
      ta = tops[k],
      tb = tops[k + 1],
      ba = Math.min(belt, ta),
      bb = Math.min(belt, tb),
      // La trompa y la cola, un poco más angostas.
      wa = hw * (k === 0 ? 0.92 : 1),
      wb = hw * (k === SLICES - 1 ? 0.92 : 1),
      xa = wa * (0.96 - slim * cabin(ta)),
      xb = wb * (0.96 - slim * cabin(tb));
    const mine = (q) => q[2] >= a && q[2] < b;
    const low = face(flank, (q) => mine(q) && q[1] > floor + 0.35 * (belt - floor) && q[1] < belt),
      high = face(flank, (q) => mine(q) && q[1] > belt + 0.03),
      over = face(above, (q) => mine(q) && Math.abs(q[0]) < 0.3 * W);
    for (const d of [1, -1]) {
      const q = (A, B, C, D, v) => (d > 0 ? quad(A, B, C, D, v) : quad(D, C, B, A, v));
      q([d * wb, floor, b], [d * wa, floor, a], [d * wa, ba, a], [d * wb, bb, b], low);
      if (ta > belt + 0.02 || tb > belt + 0.02) q([d * wb, bb, b], [d * wa, ba, a], [d * xa, ta, a], [d * xb, tb, b], high);
    }
    quad([-xb, tb, b], [xb, tb, b], [xa, ta, a], [-xa, ta, a], over);
  }
  // Trompa y cola.
  for (const [k, d] of [[SLICES, 1], [0, -1]]) {
    const z = zs[k],
      w = hw * 0.92,
      t = tops[k],
      mid = Math.min(t, belt);
    const end = look(0, 1, 2, d, 24, 28);
    const v = face(end, (q) => q[1] < mid && q[1] > floor + 0.4 * (mid - floor));
    if (d > 0) quad([-w, floor, z], [w, floor, z], [w, mid, z], [-w, mid, z], v);
    else quad([w, floor, z], [-w, floor, z], [-w, mid, z], [w, mid, z], v);
    if (t > mid + 0.02) {
      const u = w * (0.96 - slim),
        e = face(end, (q) => q[1] > mid, 0.035);
      if (d > 0) quad([-w, mid, z], [w, mid, z], [u, t, z], [-u, t, z], e);
      else quad([w, mid, z], [-w, mid, z], [-u, t, z], [u, t, z], e);
    }
  }
  // Ruedas: donde la carrocería de costado llega al piso.
  const r = Math.max(0.29, Math.min(0.5, 0.21 * H)),
    ground = flank.filter((q) => q[1] < y0 + 0.1);
  for (const half of [1, -1]) {
    const list = ground.filter((q) => half * q[2] > 0.12 * L);
    if (!list.length) continue;
    const z = list.reduce((t, q) => t + q[2], 0) / list.length;
    for (const d of [1, -1]) {
      const x = d * (hw + 0.015),
        v = [[-0.92, 0], [0.92, 0], [0.92, 1.6], [-0.92, 1.6]].map(([dz, dy]) => [x, y0 + 0.03 + dy * r, z - d * dz * r]);
      quad(...v, 0.035);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  impostors.set(key, out);
  return out;
}

// Reparte los estacionados de parkedMeshes entre el modelo y la caja según la distancia a (x, z).
// Sólo reescribe las instancias si algún auto cambió de lado.
// globalThis.__parkedNear (mediciones, survey/rendimiento.mjs --cerca): otra distancia; 1e9 = todos
// con el modelo, como antes.
export function parkedLod(meshes, x, z, near = globalThis.__parkedNear ?? PARKED_NEAR) {
  for (const mesh of meshes) {
    const lod = mesh.userData.lod;
    if (!lod) continue;
    const { xz, side } = lod;
    let changed = false;
    for (let i = 0; i < side.length; i++) {
      const s = Math.hypot(xz[2 * i] - x, xz[2 * i + 1] - z) < near ? 1 : 0;
      if (s !== side[i]) {
        side[i] = s;
        changed = true;
      }
    }
    if (!changed) continue;
    const { near: a, far: b, matrices, colors } = lod;
    let na = 0,
      nb = 0;
    for (let i = 0; i < side.length; i++) {
      const to = side[i] ? a : b,
        k = side[i] ? na++ : nb++;
      to.instanceMatrix.array.set(matrices.subarray(16 * i, 16 * i + 16), 16 * k);
      to.instanceColor.array.set(colors.subarray(3 * i, 3 * i + 3), 3 * k);
      if (lod.dents && side[i]) a.geometry.attributes.dent.array.set(lod.dents.subarray(4 * i, 4 * i + 4), 4 * k);
    }
    if (lod.dents) a.geometry.attributes.dent.needsUpdate = true;
    for (const [m, n] of [
      [a, na],
      [b, nb],
    ]) {
      m.count = n;
      m.visible = n > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
}
