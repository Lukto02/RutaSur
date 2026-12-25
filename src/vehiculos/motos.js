// Motos del tránsito y estacionadas: modelos CC-BY de Sketchfab (créditos en public/autos/creditos.json),
// preparados por survey/motos-preparar.mjs en public/motos/ y armados acá con `prepare` de models.js.
//
// Cada tipo (wave, titan, fz, scooter) tiene cuatro variantes, cada una una sola geometría con un solo
// atlas (moto + piloto + acompañante), así cada variante es un draw call instanciado:
//   <tipo>          con el piloto;
//   <tipo>-reparto  con el piloto y la caja térmica atrás (armada por código);
//   <tipo>-dos      con piloto y acompañante;
//   <tipo>-sola     sin nadie (estacionadas).
// El material es el de models.js más unos códigos de `tint`: 2 = casco, 3 = caja de reparto, la ropa y lo de cada uno (`propias`). Su color
// sale de una paleta elegida con el color de la instancia (el de la pintura de la moto), así un solo
// `setColorAt` da moto, casco y caja distintos. Las variantes traen `full` y `material` puestos, así
// `fullGeometry`, `brakeGeometry` y `modelMaterial` de models.js las tratan como a un auto más.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ATLAS_LOD, NIGHT, RODAR, prepare, sombraDe } from "./models.js";
import { listo, reducir } from "./motos-lejos.js";
import { PIE, PIE_GLSL, bajarPie } from "./moto-pie.js";
import { EJE0, aligerar, lector, pata, ruedas, taller } from "./motos-taller.js";

// L: largo real. paint: como en models.js. seat: [z, y] del asiento (donde apoya la cadera del piloto)
// con la moto centrada y la trompa a +z; rack: [z, y] del parrilla trasero (base de la caja).
export const MOTOS = {
  // La pintura roja de la Cub tiene muchos tonos (suciedad horneada): con la tolerancia de los autos
  // (0,09) quedaban manchas rojas en una Cub azul. `lod`: triángulos del lod (2500 si no se dice); la Cub
  // viene de 57.704 y a 2500 meshopt tiene que aceptar un error del 1,6 % que deja espinas rojas en el
  // guardabarros y el escudo. `seat` en -0,12 (era -0,2): el manubrio de la Cub está bajo y adelante y
  // con el torso inclinado al tope el piloto quedaba 7 cm corto; el asiento llega hasta z ≈ 0.
  cub: { file: "cub70", L: 1.9, yaw: 0, lod: 3500, paint: "texel", paintTol: 0.18, seat: [-0.23, 0.705], rack: [-0.62, 0.82], head: [0.95, 1.12, 0.65] },
  // Honda Wave 110 moderna (el modelo es la Supra X 125 de Indonesia, la misma moto): viene con la trompa
  // al revés que la Cub.
  wave: { file: "supra125", L: 1.9, yaw: 180, paint: "texel", seat: [-0.2, 0.77], rack: [-0.62, 0.84] },
  titan: { file: "titan160", L: 2.03, yaw: 0, paint: "texel", wheels: true, seat: [-0.23, 0.79], rack: [-0.66, 0.86] },
  // La FZ16 iba al revés (yaw 0): de frente o en diagonal no se notaba; se vio al buscar los puños del
  // manubrio, que quedaban en la mitad de atrás. Con el `head` de antes se prendía la luz de atrás.
  fz: { file: "fz16", L: 2.0, yaw: 180, paint: /^(BodyPaint|RedPaint)$/, black: /LogoYamaha/, wheels: true, seat: [-0.26, 0.79], rack: [-0.66, 0.88], head: [0.85, 1.08, 0.68] },
  // El scooter tiene la chapa roja con brillo horneado: en la votación ganaba otro texel y quedaba rojo
  // con cualquier color de instancia. Color dado a mano, como el colectivo de models.js.
  scooter: { file: "scooter1", L: 1.8, yaw: 0, paint: "texel", paintColor: [0.62, 0.08, 0.08], paintTol: 0.25, seat: [-0.26, 0.76], rack: [-0.6, 0.86], head: [1.0, 1.22, 0.6] },
};
// Cuánto de cada tipo hay en la calle (las 110 y las CG son la mayoría).
const MIX = ["wave", "wave", "wave", "cub", "titan", "titan", "titan", "fz", "scooter", "scooter"];
// Alto del motociclista parado (el modelo mide 1,39 en sus unidades).
const RIDER_K = 1.75 / 1.39;

export const loadedMotos = new Map();
let pending = null;

// Triángulos (sin las ruedas) de la moto y de cada persona en la malla de siempre; de cerca van enteras (`cerca`).
const LIVIANA = { moto: 2300, gente: 1500 };

// Carga los modelos completos y arma las variantes. Devuelve loadedMotos. (Los -lod.glb venían reducidos con las ruedas adentro: les quedaban
// 2.500 triángulos para todo y salían sin horquilla, con ruedas de ocho lados y la chapa en puntas. Ahora la reducción se hace acá, sin ruedas.)
export function loadMotos({ base = "/motos/" } = {}) {
  if (pending) return pending;
  const loader = new GLTFLoader();
  const rider = (n) =>
    loader.loadAsync(`${base}${n}.glb`).then((g) => {
      const box = new T.Box3().setFromObject(g.scene);
      const s = box.getSize(new T.Vector3());
      // prepare acuesta el largo sobre z (gira 90° si x > z): sentado con los codos afuera, el piloto es
      // más ancho que largo y quedaba de costado sobre la moto. yaw -90 deshace ese giro.
      return prepare(n, g, { L: s.z * RIDER_K, yaw: s.x > s.z ? -90 : 0 }, ATLAS_LOD);
    });
  // Un piloto por tipo (survey/motos-preparar.mjs lo sienta con las manos en los puños de esa moto) y un
  // acompañante para todas (agarrado de la cintura del piloto).
  pending = rider("acompanante")
    .then((acomp) =>
      Promise.allSettled(
        Object.entries(MOTOS).map(([type, cfg]) =>
          Promise.all([loader.loadAsync(`${base}${cfg.file}.glb`), rider("piloto-" + type), listo]).then(([g, piloto]) =>
            build(type, prepare(type, g, { ...cfg, smooth: true }, ATLAS_LOD), piloto, acomp),
          ),
        ),
      ),
    )
    .then((results) => {
      results.forEach((r, i) => r.status === "rejected" && console.warn("moto", Object.keys(MOTOS)[i], r.reason));
      return loadedMotos;
    })
    .catch((e) => {
      console.warn("motos", e);
      return loadedMotos;
    });
  return pending;
}

// Copia no indexada de una geometría de prepare con los atributos de models.js.
const ATTRS = { position: 3, normal: 3, uv: 2, color: 3, tint: 1, rm: 2, lamp: 1, head: 1, eje: 4 };
// medir: caja y esfera. Lo que después entra en otra más grande no las necesita, y con ellas cada `translate` las vuelve a calcular.
function merge(parts, medir = true) {
  const out = new T.BufferGeometry();
  for (const [name, k] of Object.entries(ATTRS)) {
    const total = parts.reduce((s, g) => s + g.attributes.position.count * k, 0);
    const arr = new Float32Array(total);
    let o = 0;
    for (const g of parts) {
      const a = g.attributes[name], n = g.attributes.position.count * k;
      if (a) arr.set(a.array, o);
      else for (let i = 0; i < n; i++) arr[o + i] = EJE0[i % 4];
      o += n;
    }
    out.setAttribute(name, new T.BufferAttribute(arr, k));
  }
  if (!medir) return out;
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// Pasa las uv de una pieza a su celda del atlas combinado (2 × 2: moto, piloto, acompañante).
function toCell(g, cell) {
  const uv = g.attributes.uv.array;
  const cx = cell % 2,
    cy = Math.floor(cell / 2);
  for (let i = 0; i < uv.length; i += 2) {
    uv[i] = (uv[i] + cx) / 2;
    uv[i + 1] = (uv[i + 1] + cy) / 2;
  }
  return g;
}

// Pinta una geometría armada por código con los atributos de models.js (uv en la celda blanca).
function coded(geom, whiteUV, color, tint, rm) {
  const nb = geom.index ? geom.toNonIndexed() : geom;
  const c = nb.attributes.position.count;
  const fill = (k, vals) => new T.Float32BufferAttribute(Array.from({ length: k * c }, (_, i) => vals[i % k]), k);
  nb.setAttribute("uv", fill(2, whiteUV));
  nb.setAttribute("color", fill(3, color));
  nb.setAttribute("tint", fill(1, [tint]));
  nb.setAttribute("rm", fill(2, rm));
  nb.setAttribute("lamp", fill(1, [0]));
  nb.setAttribute("head", fill(1, [0]));
  return nb;
}

// Visera: un gajo de elipsoide oscuro y liso pegado al frente del casco (centro y radios de la caja del
// casco, 3 % más grande), de -58° a 58° alrededor y de -16° a 24° de alto. Marcar la visera con los
// triángulos del modelo dejaba un borde serruchado (en el lod los triángulos son grandes: se veía un
// «murciélago» negro sobre el casco blanco).
function visor(box, whiteUV) {
  const c = box.getCenter(new T.Vector3()),
    r = box.getSize(new T.Vector3()).multiplyScalar(0.515);
  const g = new T.SphereGeometry(1, 12, 4, Math.PI / 2 - 1.01, 2.02, Math.PI / 2 - 0.42, 0.7);
  // SphereGeometry: (x, z) = (-cos φ, sin φ) · sen θ: centrado en φ = 90° el gajo mira a +z.
  g.scale(r.x, r.y, r.z).translate(c.x, c.y, c.z);
  return coded(g, whiteUV, [0.02, 0.025, 0.03], VISERA, [0.06, 0.4]);
}

/**
 * Lo que cambia de un motociclista a otro, todo en la misma malla: cada pieza lleva su código de `tint` y el sombreador esconde la que a ése no le toca
 * (`falta`, abajo). Con el casco abierto se le ve la cara; alguno va sin casco; a veces, una franja; mochila común o, el de reparto, la cuadrada.
 * casco, campera: sus cajas; p: los vértices de la campera, para apoyar la mochila en la espalda.
 */
const CARA = 9, VISERA = 10, CABEZA = 11, PELO = 12, FRANJA = 13, PANTALON = 14, CUADRADA = 15, MOCHILA = 7, BRAZO = 8;
function propias(casco, campera, espalda, wh, reparto) {
  const c = casco.getCenter(new T.Vector3()),
    r = casco.getSize(new T.Vector3()).multiplyScalar(0.5),
    gajo = (k, medio, ancho, t0, t1, n = 8, m = 4) => new T.SphereGeometry(1, n, m, medio - ancho, 2 * ancho, t0, t1 - t0).scale(r.x * k, r.y * k, r.z * k).translate(c.x, c.y, c.z),
    F = Math.PI / 2,
    piel = [0.74, 0.44, 0.28],
    negro = [0.02, 0.022, 0.026],
    out = [
      // Casco abierto: la cara, y los anteojos.
      coded(gajo(1.02, F, 0.85, F - 0.3, F + 0.8), wh, piel, CARA, [0.7, 0]),
      coded(gajo(1.035, F, 0.72, F - 0.22, F + 0.03, 8, 1), wh, negro, CARA, [0.1, 0.2]),
      // Sin casco: cuello, cabeza y pelo, con ojos, cejas, nariz y boca (con anteojos parecía la barra negra de una foto censurada).
      coded(new T.CylinderGeometry(0.052, 0.06, r.y * 1.3, 8, 1, true).translate(c.x, c.y - r.y * 0.75, c.z - 0.01), wh, piel, CABEZA, [0.7, 0]),
      coded(new T.SphereGeometry(1, 12, 9).scale(0.078, 0.115, 0.098).translate(c.x, c.y - 0.012, c.z), wh, piel, CABEZA, [0.65, 0]),
      coded(new T.SphereGeometry(1, 12, 6, 0, 2 * Math.PI, 0, 1.75).rotateX(-0.55).scale(0.086, 0.118, 0.107).translate(c.x, c.y + 0.002, c.z - 0.008), wh, [1, 1, 1], PELO, [0.8, 0]),
      ...[-1, 1].flatMap((s) => [
        coded(new T.SphereGeometry(1, 6, 4).scale(0.012, 0.0075, 0.008).translate(c.x + s * 0.031, c.y + 0.002, c.z + 0.086), wh, negro, CABEZA, [0.3, 0]),
        coded(new T.BoxGeometry(0.034, 0.007, 0.012).rotateY(s * 0.35).translate(c.x + s * 0.032, c.y + 0.02, c.z + 0.084), wh, [0.8, 0.8, 0.8], PELO, [0.9, 0]),
      ]),
      coded(new T.SphereGeometry(1, 6, 5).scale(0.012, 0.022, 0.02).translate(c.x, c.y - 0.02, c.z + 0.095), wh, piel, CABEZA, [0.65, 0]),
      coded(new T.SphereGeometry(1, 6, 4).scale(0.022, 0.005, 0.008).translate(c.x, c.y - 0.057, c.z + 0.086), wh, [0.42, 0.16, 0.13], CABEZA, [0.6, 0]),
      // La franja del casco, de adelante para atrás.
      coded(gajo(1.02, F, 0.34, 0.05, F - 0.45, 2, 5), wh, [1, 1, 1], FRANJA, [0.2, 0.1]),
      coded(gajo(1.02, 3 * F, 0.34, 0.05, F + 0.35, 2, 6), wh, [1, 1, 1], FRANJA, [0.2, 0.1]),
    ];
  if (!espalda) return out;
  const { y, z, a } = espalda,
    pone = (g, col, tint) => coded(g.rotateX(a).translate(0, y, z), wh, col, tint, [0.85, 0]),
    alto = campera.max.y - campera.min.y;
  // La mochila apoya en la espalda (su cara de adelante en z = 0) y sigue la inclinación.
  if (!reparto) {
    const h = Math.min(0.44, 0.78 * alto);
    out.push(pone(new RoundedBoxGeometry(0.29, h, 0.15, 2, 0.05).translate(0, 0, -0.065), [1, 1, 1], MOCHILA), pone(new RoundedBoxGeometry(0.21, h * 0.45, 0.07, 1, 0.03).translate(0, -h * 0.2, -0.155), [0.72, 0.72, 0.72], MOCHILA));
  } else {
    out.push(pone(new RoundedBoxGeometry(0.42, 0.42, 0.36, 1, 0.025).translate(0, 0.02, -0.185), [1, 1, 1], CUADRADA));
    // Un paño claro atrás, sin letras.
    out.push(pone(new T.PlaneGeometry(0.26, 0.12).rotateY(Math.PI).translate(0, 0.05, -0.368), [3, 3, 3], CUADRADA));
  }
  return out;
}
/** La espalda de la campera: un punto a media altura y cuánto se inclina. p: posiciones; son: qué triángulos son campera. */
function espaldaDe(p, son, caja) {
  const alto = caja.max.y - caja.min.y,
    en = (u) => {
      let z = Infinity;
      for (let i = 0; i < p.length / 3; i++) if (son(Math.floor(i / 3)) && Math.abs(p[3 * i]) < 0.12 && Math.abs(p[3 * i + 1] - caja.min.y - u * alto) < 0.09 * alto) z = Math.min(z, p[3 * i + 2]);
      return z;
    },
    [z0, z1] = [en(0.38), en(0.78)];
  if (!Number.isFinite(z0 + z1)) return null;
  // Apoya en lo que más sale para atrás.
  return { y: caja.min.y + 0.6 * alto, z: (z0 + z1) / 2, a: Math.max(-0.2, Math.min(0.9, Math.atan2(z1 - z0, 0.4 * alto))) };
}

// Ropa (celda de la campera del atlas del piloto; prepare arma las celdas en el orden de las mallas del
// glb: manos, campera, pantalón, botas, casco). La campera es de cuero negro: para teñirla con la paleta
// CLOTH se aclara con el color del vértice (0,55 / luminancia media de su textura). tint 4 = torso y
// brazo, 5 = antebrazo (piel si la ropa de esa instancia es de manga corta), 6 = chaleco de reparto.
const JACKET_CELL = 1;
const LEGS = { 2: "pantalon", 3: "bota" };

// El motociclista en el asiento: casco (la celda del atlas más alta) con tint 2, liso y brillante, más la
// visera aparte; ropa teñida (chaleco si `vest`); sin luces.
function seated(model, at, cell, vest = false, meta = 0, maneja = true) {
  const g = meta ? aligerar(model.geometry, meta).clone() : model.geometry.clone();
  const p = g.attributes.position.array;
  const tint = g.attributes.tint.array,
    col = g.attributes.color.array,
    rm = g.attributes.rm.array,
    uv = g.attributes.uv.array;
  // Celda blanca del atlas del piloto (uv antes de pasarla al atlas combinado).
  const [wu, wv] = model.whiteUV;
  // Casco: tiene su propia textura (la celda del atlas de prepare con los triángulos más altos). Cortar
  // por altura dejaba parches blancos en los hombros y bordes serruchados (en el lod los triángulos son
  // grandes). La grilla del atlas sale de la celda blanca, que es la que sigue a la última textura.
  let grid = 1;
  for (let gr = 1; gr < 8 && grid === 1; gr++)
    for (let k = 0; k < gr * gr; k++) if (Math.abs(((k % gr) + 0.5) / gr - wu) < 1e-4 && Math.abs((Math.floor(k / gr) + 0.5) / gr - wv) < 1e-4) grid = gr;
  const cellOf = (t) => Math.floor(uv[6 * t] * grid) + grid * Math.floor(uv[6 * t + 1] * grid);
  const ySum = new Map();
  for (let t = 0; t < p.length / 9; t++) {
    const c = cellOf(t),
      e = ySum.get(c) || [0, 0];
    e[0] += p[9 * t + 1];
    e[1]++;
    ySum.set(c, e);
  }
  const partes = Array.from({ length: p.length / 9 }, (_, t) => LEGS[cellOf(t)]);
  const helmetCell = [...ySum].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])[0][0];
  const helmet = new T.Box3(),
    jacket = new T.Box3(),
    q = new T.Vector3();
  for (let t = 0; t < p.length / 9; t++) {
    const c = cellOf(t);
    if (c === helmetCell || c === JACKET_CELL) for (let v = 0; v < 3; v++) (c === helmetCell ? helmet : jacket).expandByPoint(q.fromArray(p, 9 * t + 3 * v));
  }
  const boost = Math.min(12, 0.55 / cellLuminance(model, grid, JACKET_CELL)),
    jean = Math.min(12, 0.5 / cellLuminance(model, grid, 2));
  for (let t = 0; t < p.length / 9; t++) {
    for (let v = 3 * t; v < 3 * t + 3; v++) g.attributes.lamp.array[v] = g.attributes.head.array[v] = 0;
    const c = cellOf(t);
    if (c === JACKET_CELL) {
      // Brazo: afuera del 55 % del ancho de la campera; antebrazo: además adelante de la mitad de su largo.
      const x = Math.abs(p[9 * t] + p[9 * t + 3] + p[9 * t + 6]) / 3,
        z = (p[9 * t + 2] + p[9 * t + 5] + p[9 * t + 8]) / 3;
      const arm = x > 0.55 * jacket.max.x;
      const fore = arm && z > (jacket.min.z + jacket.max.z) / 2;
      for (let v = 3 * t; v < 3 * t + 3; v++) {
        col.set([boost, boost, boost], 3 * v);
        tint[v] = fore ? 5 : arm ? BRAZO : vest ? 6 : 4;
        rm.set([0.75, 0], 2 * v);
      }
    }
    if (c === 2)
      for (let v = 3 * t; v < 3 * t + 3; v++) {
        col.set([jean, jean, jean], 3 * v);
        tint[v] = PANTALON;
      }
    if (c !== helmetCell) continue;
    for (let v = 3 * t; v < 3 * t + 3; v++) {
      uv[2 * v] = wu;
      uv[2 * v + 1] = wv;
      col.set([1, 1, 1], 3 * v);
      tint[v] = 2;
      rm.set([0.16, 0.15], 2 * v);
    }
  }
  const out = merge([g, visor(helmet, model.whiteUV), ...propias(helmet, jacket, maneja && espaldaDe(p, (t) => cellOf(t) === JACKET_CELL, jacket), model.whiteUV, vest)], false);
  // Cadera del modelo sentado: a 0,2 m de la espalda y a 0,42 de alto en la pose (pies en el piso): se
  // lleva ese punto al asiento.
  const hip = [0, 0.42, model.geometry.boundingBox.min.z + 0.2];
  out.translate(0, at[1] - hip[1], at[0] - hip[2]);
  // El que maneja apoya el pie izquierdo al parar.
  const baja = maneja && bajarPie(out.attributes.position.array, (i) => partes[Math.floor(i / 3)], at);
  if (baja) for (let i = 0, e = out.attributes.eje.array; i < baja.length / 3; i++) if (baja[3 * i] || baja[3 * i + 1] || baja[3 * i + 2]) e.set([baja[3 * i], baja[3 * i + 1], baja[3 * i + 2], PIE], 4 * i);
  if (!maneja) for (let i = 0, t = out.attributes.tint.array; i < t.length; i++) if (t[i] > 1.5) t[i] += 20;
  return toCell(out, cell);
}

// Luminancia lineal media de una celda del atlas de prepare (sin los píxeles blancos del relleno).
function cellLuminance(model, grid, cell) {
  const img = model.atlas.image;
  const s = 64;
  const ctx = Object.assign(document.createElement("canvas"), { width: s, height: s }).getContext("2d", { willReadFrequently: true });
  const w = img.width / grid;
  ctx.drawImage(img, (cell % grid) * w, Math.floor(cell / grid) * w, w, w, 0, 0, s, s);
  const d = ctx.getImageData(0, 0, s, s).data;
  let sum = 0,
    n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 250 && d[i + 1] > 250 && d[i + 2] > 250) continue;
    const lin = (k) => Math.pow(d[i + k] / 255, 2.2);
    sum += 0.299 * lin(0) + 0.587 * lin(1) + 0.114 * lin(2);
    n++;
  }
  return Math.max(0.02, sum / Math.max(1, n));
}

// Caja térmica de reparto: 0,44 × 0,42 × 0,42 con tapa apenas más ancha; tint 3 (color de la paleta).
function deliveryBox(model, rack) {
  const parts = [new T.BoxGeometry(0.44, 0.4, 0.42).translate(0, 0.2, 0), new T.BoxGeometry(0.46, 0.04, 0.44).translate(0, 0.42, 0)];
  const g = merge(
    parts.map((b) => {
      const nb = b.toNonIndexed();
      const c = nb.attributes.position.count;
      nb.setAttribute("uv", new T.Float32BufferAttribute(Array.from({ length: 2 * c }, (_, i) => model.whiteUV[i % 2]), 2));
      nb.setAttribute("color", new T.Float32BufferAttribute(new Array(3 * c).fill(1), 3));
      nb.setAttribute("tint", new T.Float32BufferAttribute(new Array(c).fill(3), 1));
      nb.setAttribute("rm", new T.Float32BufferAttribute(Array.from({ length: 2 * c }, (_, i) => (i % 2 ? 0 : 0.55)), 2));
      nb.setAttribute("lamp", new T.Float32BufferAttribute(new Array(c).fill(0), 1));
      nb.setAttribute("head", new T.Float32BufferAttribute(new Array(c).fill(0), 1));
      return nb;
    }),
  );
  return toCell(g.translate(0, rack[1], rack[0]), 0);
}

// Atlas combinado: 2 × 2 celdas (moto, piloto, acompañante) en ATLAS_LOD de lado. Eran 2048 (celdas de
// 1024): cinco atlas de 21 MB de memoria de video para motos que se ven de lejos (README, "Verificación").
function atlasOf(textures) {
  const S = ATLAS_LOD,
    h = S / 2;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, S, S);
  textures.forEach((t, i) => ctx.drawImage(t.image, (i % 2) * h, Math.floor(i / 2) * h, h, h));
  const atlas = new T.CanvasTexture(c);
  atlas.flipY = false;
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

// Faro: la regla de los autos de models.js (trompa entre 0,4 y 1,05 m) no prendía ninguno: en una moto
// el faro está a ~1 m, chico y en el medio. Acá: de cara adelante, en los 0,45 m de adelante, entre 0,7
// y 1,2 m de alto, a menos de 0,15 m del medio y claro en la textura.
function headlight(moto) {
  const g = moto.geometry.clone();
  const p = g.attributes.position.array,
    n = g.attributes.normal.array,
    uv = g.attributes.uv.array,
    head = g.attributes.head.array,
    col = g.attributes.color.array;
  const img = moto.atlas.image;
  const ctx = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height }).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, img.width, img.height).data;
  const front = moto.L / 2;
  let lit = 0;
  for (let t = 0; t < p.length / 9; t++) {
    let x = 0,
      y = 0,
      z = 0,
      nz = 0,
      u = 0,
      v = 0;
    for (let k = 0; k < 3; k++) {
      x += p[9 * t + 3 * k] / 3;
      y += p[9 * t + 3 * k + 1] / 3;
      z += p[9 * t + 3 * k + 2] / 3;
      nz += n[9 * t + 3 * k + 2] / 3;
      u += uv[6 * t + 2 * k] / 3;
      v += uv[6 * t + 2 * k + 1] / 3;
    }
    // cfg.head = [alto mínimo, máximo, hasta dónde desde la punta]: el faro de la Cub y del scooter va
    // en el manubrio, medio metro detrás de la punta del guardabarros, y es oscuro en la textura.
    const h = MOTOS[moto.name].head;
    if (h) {
      if (z < front - h[2] || y < h[0] || y > h[1] || Math.abs(x) > 0.13 || nz < 0.4 || g.attributes.tint.array[3 * t]) continue;
    } else {
      if (z < front - 0.45 || y < 0.7 || y > 1.2 || Math.abs(x) > 0.15 || nz < 0.5) continue;
      const i = 4 * (Math.min(img.height - 1, Math.floor(v * img.height)) * img.width + Math.min(img.width - 1, Math.floor(u * img.width)));
      const b = Math.max(px[i] * col[9 * t], px[i + 1] * col[9 * t + 1], px[i + 2] * col[9 * t + 2]) / 255;
      if (b < 0.55) continue;
    }
    head[3 * t] = head[3 * t + 1] = head[3 * t + 2] = 1;
    lit++;
  }
  console.debug("faro", moto.name, lit, "triángulos");
  return g;
}

/**
 * cfg.wheels: cubiertas y llantas que se reconocían como pintura (el texel se parece al de la chapa) y salían del color
 * de la moto, blancas o amarillas enteras. Las dos ruedas se ubican por dónde apoyan (y < 6 cm) y lo teñido a menos de
 * un radio del eje pasa a goma o a aluminio oscuro. g: geometría de prepare, piso en y = 0 y trompa a +z.
 */
export function plainWheels(g, whiteUV) {
  const p = g.attributes.position.array,
    { uv, color, tint, rm } = Object.fromEntries(["uv", "color", "tint", "rm"].map((k) => [k, g.attributes[k].array]));
  let painted = 0;
  for (const s of [1, -1]) {
    let sum = 0,
      n = 0,
      tip = 0;
    for (let i = 0; i < p.length; i += 3) {
      if (s * p[i + 2] <= 0.3 || Math.abs(p[i]) > 0.1) continue;
      if (p[i + 1] < 0.06) (sum += p[i + 2]), n++;
    }
    if (!n) continue;
    const zc = sum / n;
    // Radio: lo que sobresale la cubierta del eje a la altura del eje (entre 0,2 y 0,4 m).
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.1 && p[i + 1] > 0.2 && p[i + 1] < 0.4) tip = Math.max(tip, s * (p[i + 2] - zc));
    const R = Math.min(0.33, Math.max(0.24, tip));
    for (let t = 0; t < p.length / 9; t++) {
      if (tint[3 * t] < 0.5 || tint[3 * t] > 1.5) continue;
      const m = (k) => (p[9 * t + k] + p[9 * t + 3 + k] + p[9 * t + 6 + k]) / 3;
      const r = Math.hypot(m(2) - zc, m(1) - R);
      if (Math.abs(m(0)) > 0.11 || r > R + 0.01) continue;
      const goma = r > 0.74 * R;
      for (let v = 3 * t; v < 3 * t + 3; v++) {
        uv.set(whiteUV, 2 * v);
        color.set(goma ? [0.016, 0.016, 0.017] : [0.1, 0.102, 0.106], 3 * v);
        rm.set(goma ? [0.9, 0] : [0.4, 0.5], 2 * v);
        tint[v] = 0;
      }
      painted++;
    }
  }
  return painted;
}

// La de lejos (motos-lejos.js), con el mismo material.
function lejana(tipo, full, atlas, white) {
  const img = atlas.image,
    px = img.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, img.width, img.height).data,
    lin = (v) => Math.pow(v / 255, 2.2),
    tex = (u, v) => {
      const i = 4 * (Math.min(img.height - 1, Math.max(0, Math.floor(v * img.height))) * img.width + Math.min(img.width - 1, Math.max(0, Math.floor(u * img.width))));
      return [lin(px[i]), lin(px[i + 1]), lin(px[i + 2])];
    },
    r = reducir(Object.fromEntries(Object.entries(full.attributes).map(([k, a]) => [k, a.array])), tex, [white[0] / 2, white[1] / 2]),
    g = new T.BufferGeometry();
  for (const [name, k] of Object.entries(ATTRS)) if (r[name]) g.setAttribute(name, new T.BufferAttribute(r[name], k));
  return merge([g, ruedas(tipo, [white[0] / 2, white[1] / 2], 2)]);
}

/**
 * Los cuatro guiños: un vástago negro y una lente ámbar a cada lado, adelante contra el faro y atrás contra la luz de freno (los modelos no los
 * traen). La lente va con head -1: el sombreador la prende del lado que dobla. La Wave y la FZ tampoco traían la luz de freno: va en la punta de la
 * cola. null si el modelo no tiene marcado el faro.
 */
export function guinosMoto(g, whiteUV) {
  const p = g.attributes.position,
    out = [];
  for (const [k, s] of [["head", 1], ["lamp", -1]]) {
    const caja = new T.Box3(),
      v = new T.Vector3();
    for (let i = 0; i < p.count; i++) if (g.attributes[k].getX(i) > 0.5) caja.expandByPoint(v.fromBufferAttribute(p, i));
    if (caja.isEmpty()) {
      if (s > 0) return null;
      // La punta de la cola: lo que más sale para atrás, en el medio y arriba de la rueda.
      let cola = null;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.08 && p.getY(i) > 0.68 && (!cola || p.getZ(i) < cola.z)) cola = new T.Vector3().fromBufferAttribute(p, i);
      if (!cola) return null;
      const roja = coded(new T.BoxGeometry(0.1, 0.045, 0.03).translate(0, cola.y - 0.03, cola.z + 0.002), whiteUV, [0.36, 0.008, 0.01], 0, [0.12, 0.1]);
      roja.attributes.lamp.array.fill(1);
      out.push(roja);
      caja.setFromCenterAndSize(new T.Vector3(0, cola.y - 0.03, cola.z + 0.02), new T.Vector3(0.1, 0.045, 0.04));
    }
    const y = (caja.min.y + caja.max.y) / 2 - (s > 0 ? 0.02 : 0.03),
      z = s > 0 ? caja.max.z - 0.07 : caja.min.z + 0.05,
      x = Math.min(0.17, Math.max(0.1, caja.max.x + 0.055));
    for (const l of [-1, 1]) {
      out.push(coded(new T.BoxGeometry(x, 0.014, 0.018).translate((l * x) / 2, y, z), whiteUV, [0.02, 0.02, 0.021], 0, [0.6, 0]));
      const lente = coded(new T.SphereGeometry(1, 7, 4).scale(0.034, 0.024, 0.03).translate(l * (x + 0.02), y, z + 0.006 * s), whiteUV, [0.75, 0.2, 0.012], 0, [0.2, 0]);
      lente.attributes.head.array.fill(-1);
      out.push(lente);
    }
  }
  return merge(out);
}

function build(type, moto, piloto, acomp) {
  const cfg = MOTOS[type];
  const atlas = atlasOf([moto.atlas, piloto.atlas, acomp.atlas]);
  const material = motoMaterial(atlas);
  const sola = taller(type, headlight(moto), moto.whiteUV, lector(moto.atlas.image)),
    guinos = guinosMoto(sola, moto.whiteUV),
    entera = (...g) => toCell(merge([...g, ...(guinos ? [guinos] : [])]), 0);
  // Dos niveles de la moto: la de siempre y la de cerca.
  const chasis = aligerar(sola, LIVIANA.moto),
    body = entera(chasis, ruedas(type, moto.whiteUV, 1)),
    fina = entera(sola, ruedas(type, moto.whiteUV)),
    pie = toCell(pata(moto.whiteUV), 0);
  // Moto sola: luces de la moto. La caja y la gente no.
  const atras = [cfg.seat[0] - 0.34, cfg.seat[1] + 0.06],
    // El que maneja, el de reparto y el acompañante.
    gente = [(meta) => seated(piloto, cfg.seat, 1, false, meta), (meta) => seated(piloto, cfg.seat, 1, true, meta), (meta) => seated(acomp, atras, 2, false, meta, false)],
    [rider, courier, back] = gente.map((f) => f(LIVIANA.gente));
  const enteros = []; // de cerca: cada uno recién cuando pasa cerca una moto que lo lleva
  const box = deliveryBox(moto, cfg.rack);
  const W = Math.max(moto.W, 0.7);
  for (const [suffix, parts, quienes] of [
    ["", [body, rider], [0]],
    ["-reparto", [body, courier, box], [1]],
    ["-dos", [body, rider, back], [0, 2]],
    ["-sola", [body, pie], []],
  ]) {
    const name = type + suffix,
      full = merge(parts);
    // Estacionada, sin nadie: ni faro ni luz de atrás de noche.
    const apagada = (g) => {
      if (suffix === "-sola") for (const k of ["lamp", "head"]) g.attributes[k].array.fill(0);
      return g;
    };
    apagada(full);
    let cerca = null;
    const pasosCerca = function* () {
      // Cada persona es un paso (fleet.js da uno por cuadro).
      if (!cerca) for (const k of quienes) (enteros[k] ||= gente[k]()), yield;
      return (cerca ||= apagada(merge([fina, ...quienes.map((k) => (enteros[k] ||= gente[k]())), ...(suffix === "-reparto" ? [box] : suffix === "-sola" ? [pie] : [])])));
    };
    loadedMotos.set(name, { get cerca() {
      const pasos = pasosCerca();
      let r;
      while (!(r = pasos.next()).done);
      return r.value;
    }, pasosCerca, sueltaCerca: () => void ((cerca = null), (enteros.length = 0)), name, moto: true, L: cfg.L, W, full, material, atlas, whiteUV: moto.whiteUV, lejos: suffix === "-sola" ? lejana(type, toCell(merge([chasis]), 0), atlas, moto.whiteUV) : null });
  }
}

// Paletas (sRGB) del casco y de la caja de reparto, elegidas por el color de la instancia.
const HELMETS = ["#15171a", "#ecedee", "#15171a", "#b3191d", "#1d3f8a", "#8b9096", "#e9c21a", "#ecedee", "#2b2d31", "#15171a", "#c9581c", "#5d1f6e"];
const BOXES = ["#e8341c", "#e8341c", "#f06a12", "#d3123f", "#f2b705", "#1f8a3c", "#15171a", "#2a6fd6"];
// Ropa: campera de cuero, camperas y buzos de color, remeras (SHORT = manga corta: antebrazo de piel).
// El chaleco de reparto es del color de la caja.
const CLOTH = ["#1b1c1f", "#2b3a55", "#7a1f24", "#6a6e74", "#4a5a30", "#c43c2c", "#e2e2dc", "#2f6fb0", "#1b1c1f", "#26282c", "#8a7a5c", "#d9d4c4", "#74b2d8", "#2e5e46", "#d8a21c", "#3d3f46"];
const SHORT = [0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0];
// Pantalón (jean, negro, gris, beige), mochila y pelo.
const PANTS = ["#2f3f5c", "#24262b", "#3d5272", "#1c1d20", "#55585e", "#8c7d62", "#2a3650", "#6d7f9a"];
const BAGS = ["#15171a", "#1f2a44", "#15171a", "#7a1f24", "#4d5157", "#2e5e46", "#b8411f", "#3b2f52"];
const HAIR = ["#15110f", "#2b1d14", "#15110f", "#4a3524"];
const SKIN = "#e2b08c";
const glslList = (list) =>
  list
    .map((h) => new T.Color(h))
    .map((c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`)
    .join(", ");

// El de models.js (atlas, pintura por instancia, luces de freno, faros de noche) más casco y caja.
function motoMaterial(atlas) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.5, metalness: 0 });
  m.shadowSide = T.DoubleSide; // como models.js
  m.onBeforeCompile = (shader) => {
    shader.uniforms.night = NIGHT;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute float tint;
attribute vec2 rm;
attribute float lamp;
attribute float head;
${RODAR}uniform float night;
varying vec2 vRm;
varying float vTint;
varying float vBrake;
varying float vHead;
varying float vGiro;
const vec3 HELMET[12] = vec3[12](${glslList(HELMETS)});
const vec3 PANTS[8] = vec3[8](${glslList(PANTS)});
const vec3 BAG[8] = vec3[8](${glslList(BAGS)});
const vec3 HAIR[4] = vec3[4](${glslList(HAIR)});
// El azar de cada uno: el color de su moto, que fleet.js corre apenas en cada instancia.
float suerte(vec3 c, float s){ return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719)) * 13.0 + s * 7.31) * 43758.5453); }
const vec3 BOX[8] = vec3[8](${glslList(BOXES)});
const vec3 CLOTH[16] = vec3[16](${glslList(CLOTH)});
const float SHORT[16] = float[16](${SHORT.map((s) => s.toFixed(1)).join(", ")});
const vec3 SKIN = ${glslList([SKIN])};`,
      )
      .replace(
        "#include <color_vertex>",
        `vColor = vec4(1.0);
#ifdef USE_COLOR
  vColor.rgb *= color.rgb;
#endif
  bool falta = false;
#ifdef USE_INSTANCING_COLOR
  // El acompañante (códigos + 20) tiene su propia suerte.
  float otro = step(19.5, tint), cod = tint - 20.0 * otro;
  vec3 ic = instanceColor.xyz + 0.173 * otro;
  float casco = suerte(ic, 8.0); // menos de 0,13: sin casco; hasta 0,34: abierto
  bool sin = casco < 0.13, abierto = !sin && casco < 0.34, cubo = suerte(ic, 11.0) < 0.6;
  falta = cod > 1.5 && cod < 2.5 ? sin : cod > 2.5 && cod < 3.5 ? cubo : cod > 6.5 && cod < 7.5 ? suerte(ic, 10.0) > 0.3 : cod < 8.5 ? false : cod < 9.5 ? !abierto
    : cod < 10.5 ? sin || abierto : cod < 12.5 ? !sin : cod < 13.5 ? sin || suerte(ic, 9.0) > 0.3 : cod > 14.5 ? !cubo : false;
  int k = int(suerte(ic, 1.0) * 12.0), kb = int(suerte(ic, 2.0) * 8.0), kc = int(suerte(ic, 3.0) * 16.0), kp = int(suerte(ic, 4.0) * 8.0), kf = int(suerte(ic, 5.0) * 12.0);
  // Uno de cada cuatro lleva las mangas de otro color (campera combinada, remera con mangas).
  int km = suerte(ic, 6.0) < 0.25 ? int(suerte(ic, 7.0) * 16.0) : kc;
  vColor.rgb *= cod < 0.5 ? vec3(1.0) : cod < 1.5 ? instanceColor.xyz : cod < 2.5 ? HELMET[k] : cod < 3.5 ? BOX[kb]
    : cod < 4.5 ? CLOTH[kc] : cod < 5.5 ? (SHORT[kc] > 0.5 ? SKIN : CLOTH[km]) : cod < 6.5 ? BOX[kb] : cod < 7.5 ? BAG[kp] : cod < 8.5 ? CLOTH[km]
    : cod < 11.5 ? vec3(1.0) : cod < 12.5 ? HAIR[kp / 2] : cod < 13.5 ? HELMET[(k + 1 + kf % 11) % 12] : cod < 14.5 ? PANTS[kp] : BOX[kb];
#endif
  vRm = rm;
  vTint = min(tint, 1.0);
  vBrake = lamp * max(mod(brake, 2.0), 0.35 * night); // + 2, 4 o 6: el giro (models.js giroEnFreno)
  vHead = max(head, 0.0) * night;
  float giroK = floor(brake * 0.5 + 0.001);
  vGiro = giroK < 0.5 ? 0.0 : step(head, -0.5) * step(0.05, giroK > 2.5 ? abs(position.x) : position.x * (giroK > 1.5 ? -1.0 : 1.0));`,
      );
    shader.vertexShader = shader.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n  objectNormal = rodar(objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  if (eje.w > 1.5) transformed = rodar(position - eje.xyz) + eje.xyz;\n  " + PIE_GLSL + "\n  if (escondida() || falta) transformed = vec3(0.0, -1e4, 0.0);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRm;\nvarying float vTint;\nvarying float vBrake;\nvarying float vHead;\nvarying float vGiro;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(2.4, 0.08, 0.06) * vBrake + vec3(2.6, 2.4, 2.0) * vHead + vec3(3.4, 1.0, 0.03) * vGiro;",
      )
      .replace(
        "#include <map_fragment>",
        `vec4 texel = texture2D(map, vMapUv);
  diffuseColor.rgb *= mix(texel.rgb, vec3(dot(texel.rgb, vec3(0.299, 0.587, 0.114))), vTint);`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;");
  };
  m.customProgramCacheKey = () => "moto-atlas";
  return m;
}

// Entero de 0 a n - 1 a partir de una semilla cualquiera (determinista).
function pick(seed, n, salt) {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.floor((x - Math.floor(x)) * n);
}

/**
 * Moto del tránsito para una semilla (determinista): un modelo con `L`, `W`, `full` y `material`, que
 * fleet.js usa como a un auto (`brakeGeometry`, `modelMaterial`). Uno de cada 5 es de reparto y uno de
 * cada 7 lleva acompañante. null si las motos no cargaron todavía.
 */
export function motoFor(seed) {
  const type = MIX[pick(seed, MIX.length, 1)];
  const r = pick(seed, 35, 2);
  const variant = r < 7 ? "-reparto" : r < 12 ? "-dos" : "";
  return loadedMotos.get(type + variant) || null;
}

/**
 * Motos estacionadas: [{P: [x, y, z], fx, fz (hacia dónde mira la trompa), seed, color}] → un
 * InstancedMesh por tipo, sin nadie arriba, apoyadas en la pata de costado (inclinadas 10° hacia su
 * izquierda). A cada una que se dibuja le pone drawn: sin su modelo (no cargó) no tiene que chocar.
 * Para la vereda o contra el cordón (P es el punto del piso entre las dos ruedas).
 */
// Sin `color`: rojo, negro, azul, blanco y gris, como las 110 y las CG de la calle.
const PARKED_COLORS = [0x9a1c1c, 0xb3191d, 0x16181b, 0x16181b, 0x1f3a63, 0xd8dadc, 0x6a6e74, 0x2f6b3a];
// La mancha debajo: angosta, y acostada en el piso (la matriz de cada moto la trae inclinada).
let mancha = null;
export function parkedMotos(list) {
  mancha ||= new T.PlaneGeometry(0.62, 1.9).rotateX(-Math.PI / 2).translate(0.03, 0.015, 0).rotateZ((10 * Math.PI) / 180);
  const groups = new Map();
  for (const m of list) {
    const type = MIX[pick(m.seed ?? m.P[0] * 3.1 + m.P[2] * 1.7, MIX.length, 1)];
    const model = loadedMotos.get(type + "-sola");
    if (!model) continue;
    if (!groups.has(model)) groups.set(model, []);
    groups.get(model).push(m);
    m.drawn = true;
  }
  const out = [],
    mt = new T.Matrix4(),
    q = new T.Quaternion(),
    lean = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), (-10 * Math.PI) / 180),
    up = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1),
    at = new T.Vector3(),
    col = new T.Color();
  for (const [model, ms] of groups) {
    const mesh = new T.InstancedMesh(model.full, model.material, ms.length);
    ms.forEach((m, i) => {
      q.setFromAxisAngle(up, Math.atan2(m.fx, m.fz)).multiply(lean);
      mesh.setMatrixAt(i, mt.compose(at.fromArray(m.P), q, one));
      mesh.setColorAt(i, col.set(m.color ?? PARKED_COLORS[pick(m.seed ?? i, PARKED_COLORS.length, 3)]));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.name = "motos " + model.name;
    sombraDe(mesh, "moto", null, mancha);
    out.push(mesh);
    if (!model.lejos) continue;
    // Las de más de CERCA metros, con la malla reducida: las reparte `repartir`; empiezan sin dibujarse.
    const far = new T.InstancedMesh(model.lejos, model.material, ms.length);
    far.instanceMatrix.array.set(mesh.instanceMatrix.array);
    far.instanceColor = new T.InstancedBufferAttribute(mesh.instanceColor.array.slice(), 3);
    far.castShadow = far.receiveShadow = true;
    far.boundingSphere = mesh.boundingSphere.clone();
    far.name = mesh.name + " lejos";
    // Y al lado, la entera: pocas a la vez.
    let muy = null;
    if (model.cerca) {
      const n = Math.min(12, ms.length);
      muy = new T.InstancedMesh(model.cerca, model.material, n);
      muy.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * n), 3);
      muy.castShadow = muy.receiveShadow = true;
      muy.boundingSphere = mesh.boundingSphere.clone();
      muy.name = mesh.name + " cerca";
      muy.count = 0;
      sombraDe(muy, "moto", null, mancha);
      out.push(muy);
    }
    mesh.userData.motos = {
      far,
      muy,
      matrices: mesh.instanceMatrix.array.slice(),
      colores: mesh.instanceColor.array.slice(),
      xz: Float32Array.from(ms.flatMap((m) => [m.P[0], m.P[2]])),
      lado: new Uint8Array(ms.length),
      x: Infinity,
      z: 0,
    };
    mesh.count = far.count = 0;
    out.push(far);
  }
  return out;
}
