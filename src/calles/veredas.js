// La vereda de cada frente (tanda "detalles del mapa"): acá la hace el dueño, así que en una cuadra hay diez veredas distintas.
// Baldosa vainilla, de nueve panes, cemento, laja, baldosón, intertrabado, calcáreo, contrapiso y tierra, con baldosas que
// faltan, parches de las empresas de servicios, tapas, la entrada del garaje, canteros y raíces que levantan el piso.
//
// Es un paño fino encima de la vereda que ya está (barrio.js, `pave` de world.js): mismo ancho y mismo cordón. Lo arma
// conurbano.js por celdas de 128 m cerca del auto y es una sola malla por celda. El dibujo del piso son diez texturas en un
// arreglo (una para todo el país), y el sombreador es el de la calle, así la lluvia y las luces de noche son las mismas.
// Ver README, "Calles vividas".
import * as T from "three";
import { conCine } from "../graficos/cine.js";
import { flatNormals } from "../graficos/instancing.js";

export const LADO_PISO = 512;
/** Cada dibujo: nombre y cuántos metros mide la textura entera (se repite). */
export const PISOS = [
  ["vainilla", 1.6], ["panes", 1.6], ["cemento", 3], ["laja", 2.4], ["baldoson", 2.4],
  ["intertrabado", 1.6], ["calcareo", 2.4], ["contrapiso", 3], ["tierra", 3], ["tapas", 1],
];
export const CAPA = Object.fromEntries(PISOS.map(([n], k) => [n, k]));

// ---------------------------------------------------------------- qué piso le toca a cada frente

const TONOS = {
  vainilla: [0xcdbf97, 0xc4b792, 0xbcb194, 0xd2c7a6],
  panes: [0xb5b0a5, 0xa9a59c, 0xc2a994, 0xaeada8, 0xbfb79f],
  cemento: [0xb2aea5, 0xa7a49c, 0xbdb8ad, 0x9f9c95],
  laja: [0xa49f91, 0x98968b, 0xac9d84],
  baldoson: [0xbbb8af, 0xaaa8a2, 0xc0b6a5],
  intertrabado: [0xab8576, 0x9d9b96, 0xab9a84],
  calcareo: [0xb79c8b, 0xadaaa0, 0xa87562],
  contrapiso: [0xa49e92, 0x9a9488],
  tierra: [0x94805f, 0x89765a, 0x9c8a69],
};
// [vainilla, panes, cemento, laja, baldosón, intertrabado, calcáreo, contrapiso, tierra]. La Capital obliga a la vainilla o la de
// panes; en el conurbano y el interior manda el cemento, y en el barrio humilde la mitad está sin terminar.
const NOMBRES = PISOS.slice(0, 9).map(([n]) => n);
const PESOS = {
  capital: [46, 16, 13, 4, 11, 3, 6, 1, 0],
  gba: [9, 17, 33, 7, 9, 5, 11, 7, 2],
  humilde: [2, 8, 33, 2, 1, 1, 6, 29, 18],
  interior: [15, 22, 24, 9, 9, 3, 13, 4, 1],
  laja: [8, 16, 20, 29, 9, 3, 10, 4, 1], // sierras, Cuyo y NOA: hay cantera cerca
  rico: [8, 8, 12, 24, 28, 14, 6, 0, 0],
  comercio: [16, 20, 15, 5, 26, 4, 14, 0, 0],
};
const uno = (lista, u) => lista[Math.min(lista.length - 1, Math.floor(u * lista.length))];
/**
 * El piso de un frente. lugar: { capital, gba, laja, rico (0 a 1), humilde, comercio (0 a 1), rota (0 a 1),
 * centro (costados.js: el centro de la ciudad, con la vereda terminada y pareja aunque no se sepa qué casa hay) }; r: azar del frente.
 * Devuelve { capa, color, rota (0 a 1: cuántas baldosas faltan), sucio }.
 */
export function pisoDe({ capital, gba, laja, rico = 0, humilde, comercio = 0, rota = 0.3, centro }, r) {
  const u = r(),
    pesos = centro && !capital ? PESOS.comercio : humilde ? PESOS.humilde : r() < rico ? PESOS.rico : r() < comercio * 0.6 ? PESOS.comercio : capital ? PESOS.capital : gba ? PESOS.gba : laja ? PESOS.laja : PESOS.interior;
  let x = u * pesos.reduce((a, b) => a + b, 0),
    k = 0;
  while (k < 8 && (x -= pesos[k]) >= 0) k++;
  const nombre = NOMBRES[k],
    v = r();
  return { capa: k, nombre, color: uno(TONOS[nombre], r()), rota: k === 8 ? 0 : Math.min(1, v * v * (centro ? 0.25 : 0.35 + rota)), sucio: r() };
}

// ---------------------------------------------------------------- los dibujos

const h2 = (i, j, s = 0) => {
  let a = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177)) | 0;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;
// Ruido que se repite cada n celdas.
const ruido = (x, y, n, s = 0) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g),
    a = mod(i, n),
    b = mod(i + 1, n),
    c = mod(j, n),
    d = mod(j + 1, n);
  return (h2(a, c, s) * (1 - u) + h2(b, c, s) * u) * (1 - v) + (h2(a, d, s) * (1 - u) + h2(b, d, s) * u) * v;
};
// Celdas irregulares: [distancia al borde, número de celda], repetidas cada n.
const celdas = (x, y, n, s) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let d1 = 9,
    d2 = 9,
    id = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const p = mod(i + a, n),
        q = mod(j + b, n),
        dx = i + a + 0.12 + h2(p, q, s) * 0.76 - x,
        dy = j + b + 0.12 + h2(p, q, s + 1) * 0.76 - y,
        d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) (d2 = d1), (d1 = d), (id = p * 64 + q);
      else if (d < d2) d2 = d;
    }
  return [d2 - d1, id];
};
const gris = (v, out) => ((out[0] = out[1] = out[2] = v), out);
const borde = (a) => Math.min(a, 1 - a);
// Cada función: (x, y) en metros → [r, g, b] que multiplica al color del frente (1: el mismo).
const DIBUJOS = [
  // Vainilla: 20 × 20 con bastones.
  (x, y, o) => {
    const a = x / 0.2,
      b = y / 0.2,
      i = Math.floor(a),
      j = Math.floor(b),
      f = a - i,
      g = b - j,
      t = 0.93 + 0.14 * h2(i, j, 3);
    if (Math.min(borde(f), borde(g)) < 0.03) return gris(0.6, o);
    const q = (g * 5) % 1;
    return gris(t * (q < 0.2 ? 0.7 : q < 0.42 ? 1.12 : q > 0.86 ? 0.9 : 1.03) * (borde(f) < 0.08 ? 0.86 : 1), o);
  },
  // Nueve panes.
  (x, y, o) => {
    const a = x / 0.2,
      b = y / 0.2,
      i = Math.floor(a),
      j = Math.floor(b),
      f = a - i,
      g = b - j,
      t = 0.92 + 0.16 * h2(i, j, 5);
    if (Math.min(borde(f), borde(g)) < 0.03) return gris(0.58, o);
    const p = (f * 3) % 1,
      q = (g * 3) % 1;
    if (Math.min(borde(p), borde(q)) < 0.11) return gris(t * 0.72, o);
    return gris(t * (p < 0.24 || q < 0.24 ? 1.13 : p > 0.78 || q > 0.78 ? 0.92 : 1.03), o);
  },
  // Cemento: paños de 1,5 m con la junta, el borde alisado y el rodillo.
  (x, y, o) => {
    const f = mod(x, 1.5),
      g = mod(y, 1.5),
      e = Math.min(f, g, 1.5 - f, 1.5 - g),
      n = ruido(x * 8, y * 8, 24, 7) * 0.5 + ruido(x * 30, y * 30, 90, 8) * 0.5,
      paño = 0.95 + 0.1 * h2(Math.floor(x / 1.5), Math.floor(y / 1.5), 9);
    if (e < 0.012) return gris(0.5, o);
    const rodillo = e > 0.09 && (Math.floor(x / 0.024) + Math.floor(y / 0.024)) % 2 ? 0.94 : 1.03;
    return gris(paño * (0.88 + 0.24 * n) * rodillo, o);
  },
  // Laja irregular con la junta tomada.
  (x, y, o) => {
    const w = 0.05 * (ruido(x * 5, y * 5, 12, 11) - 0.5),
      [e, id] = celdas(x / 0.3 + w, y / 0.3 - w, 8, 12);
    if (e < 0.1) return gris(1.12 + 0.1 * ruido(x * 40, y * 40, 96, 13), o);
    const t = 0.72 + 0.4 * h2(id, 5, 14),
      c = h2(id, 9, 15),
      n = 0.86 + 0.28 * (ruido(x * 12, y * 12, 29 * 1, 16) * 0.6 + ruido(x * 45, y * 45, 108, 17) * 0.4);
    (o[0] = t * n * (0.94 + 0.16 * c)), (o[1] = t * n * 0.99), (o[2] = t * n * (1.06 - 0.2 * c));
    return o;
  },
  // Baldosón granítico de 60 × 40, con la piedrita.
  (x, y, o) => {
    const j = Math.floor(y / 0.4),
      a = x / 0.6 + (j % 2) * 0.5,
      i = mod(Math.floor(a), 4),
      f = a - Math.floor(a),
      g = y / 0.4 - j;
    if (Math.min(borde(f) * 0.6, borde(g) * 0.4) < 0.006) return gris(0.55, o);
    const p = h2(Math.floor(x * 210), Math.floor(y * 210), 19),
      t = 0.93 + 0.12 * h2(i, j, 20);
    return gris(t * (p < 0.09 ? 0.6 : p > 0.9 ? 1.22 : 0.98 + 0.08 * ruido(x * 20, y * 20, 48, 21)), o);
  },
  // Intertrabado de 10 × 20 en espina.
  (x, y, o) => {
    const i = Math.floor(x / 0.1),
      j = Math.floor(y / 0.1),
      f = x / 0.1 - i,
      g = y / 0.1 - j,
      k = mod(i - j, 4);
    const [u, v, a, b] = k === 0 ? [f / 2, g, i, j] : k === 1 ? [f / 2 + 0.5, g, i - 1, j] : k === 3 ? [g / 2, f, i, j] : [g / 2 + 0.5, f, i, j - 1];
    if (Math.min(borde(u) * 2, borde(v)) < 0.06) return gris(0.5, o);
    const t = 0.8 + 0.4 * h2(mod(a, 16), mod(b, 16), 23);
    return gris(t * (0.9 + 0.2 * ruido(x * 40, y * 40, 64, 24)), o);
  },
  // Calcáreo de 30 en damero gastado.
  (x, y, o) => {
    const i = Math.floor(x / 0.3),
      j = Math.floor(y / 0.3),
      e = Math.min(borde(x / 0.3 - i), borde(y / 0.3 - j)),
      n = ruido(x * 7, y * 7, 17, 26);
    if (e < 0.018) return gris(0.6, o);
    const t = ((i + j) % 2 ? 1.16 : 0.74) + 0.1 * (h2(i, j, 27) - 0.5);
    return gris(t + (1 - t) * n * 0.5, o);
  },
  // Contrapiso: el hormigón pobre, con canto rodado a la vista, manchas y rajaduras.
  (x, y, o) => {
    const [e] = celdas(x + 0.16 * ruido(x * 4, y * 4, 12, 30), y + 0.16 * ruido(x * 4, y * 4, 12, 31), 3, 32),
      n = ruido(x * 2, y * 2, 6, 33),
      p = ruido(x * 60, y * 60, 180, 34);
    if (e < 0.02 && n > 0.36) return gris(0.42, o);
    return gris((0.76 + 0.36 * n) * (p > 0.77 ? 1.22 : p < 0.2 ? 0.74 : 1), o);
  },
  // Tierra apisonada con piedritas y pasto en manchones.
  (x, y, o) => {
    const n = ruido(x * 2, y * 2, 6, 36) * 0.6 + ruido(x * 7, y * 7, 21, 37) * 0.4,
      p = ruido(x * 50, y * 50, 150, 38),
      t = (0.8 + 0.4 * n) * (p > 0.8 ? 1.25 : 0.88 + 0.2 * p),
      v = Math.min(1, Math.max(0, (n - 0.56) * 9)) * (0.6 + 0.4 * h2(Math.floor(x * 170), Math.floor(y * 90), 39));
    (o[0] = t * (1 - v * 0.42)), (o[1] = t * (1 - v * 0.04)), (o[2] = t * (1 - v * 0.42));
    return o;
  },
  // Tapas: 4 × 4 lugares; las columnas son la clase (fundición rayada, chapa semilla de melón, cámara de hormigón, reja).
  (x, y, o) => {
    const i = Math.floor(x * 4),
      j = Math.floor(y * 4),
      f = x * 4 - i,
      g = y * 4 - j,
      e = Math.min(borde(f), borde(g)),
      n = 0.85 + 0.3 * ruido(x * 64, y * 64, 64, 41 + j);
    if (e < 0.035) return gris(0.25, o);
    if (i === 2) return gris(e < 0.1 ? 0.7 : Math.hypot(f - 0.5, Math.abs(g - 0.5) - 0.2) < 0.05 ? 0.25 : 1.35 * n, o);
    if (e < 0.09) return gris(0.72 * n, o);
    if (i === 0) return gris((Math.floor(f * 9) + Math.floor(g * 9)) % 2 ? 0.48 * n : 0.66 * n, o);
    if (i === 1) return gris(Math.abs(mod(f * 10 + (Math.floor(g * 10) % 2 ? g : -g) * 10, 1) - 0.5) < 0.16 ? 0.95 * n : 0.62 * n, o);
    return gris((g * 9) % 1 < 0.5 ? 0.12 : 0.6 * n, o);
  },
];

/** Un píxel de un dibujo, en metros (para las pruebas). */
export const muestra = (capa, x, y) => DIBUJOS[capa](x, y, [0, 0, 0]);

let datos = null,
  listo = false;
/** Pinta las texturas de a renglones: es un segundo de trabajo y va entre cuadros, la primera vez que hace falta. */
export function* pintarPisos() {
  if (listo) return;
  const N = LADO_PISO;
  // Dos celdas pueden pedirlo a la vez: la segunda sigue donde va la primera.
  datos ||= { px: new Uint8Array(N * N * 4 * PISOS.length), y: 0 };
  const o = [0, 0, 0];
  while (datos.y < N * PISOS.length) {
    const k = Math.floor(datos.y / N),
      j = datos.y++ % N,
      paso = PISOS[k][1] / N;
    for (let i = 0, p = (k * N + j) * N * 4; i < N; i++, p += 4) {
      const c = DIBUJOS[k]((i + 0.5) * paso, (j + 0.5) * paso, o);
      datos.px[p] = Math.min(255, c[0] * 127.5);
      datos.px[p + 1] = Math.min(255, c[1] * 127.5);
      datos.px[p + 2] = Math.min(255, c[2] * 127.5);
      datos.px[p + 3] = 255;
    }
    if (j % 4 === 3) yield;
    if (listo) return;
  }
  const t = new T.DataArrayTexture(datos.px, N, N, PISOS.length);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  // Ya está en la placa: los 10 MB de este lado no hacen más falta.
  t.onUpdate = () => {
    t.image.data = null;
    t.onUpdate = null;
  };
  textura.value = t;
  datos = null;
  listo = true;
}
const textura = { value: null };

// ---------------------------------------------------------------- material

const RAMA = ` if(pisoV.y>0.){
   // Vereda de cada frente (veredas.js). roadUV: metros a lo largo y a lo ancho; pisoV: dibujo, metros por vuelta, cuánto le falta, frente.
   vec3 pt=texture(pisos,vec3(roadUV/pisoV.y,floor(pisoV.x+.5))).rgb*2.;
   float cd=length(cameraPosition.xz-worldXZ),cerca=1.-smoothstep(30.,95.,cd);
   float uso=roadNoise(worldXZ/3.1+pisoV.w)*.6+roadNoise(worldXZ/.7+pisoV.w)*.4;
   vec3 c=d*mix(vec3(1.),pt,.35+.65*cerca)*(.8+.36*uso);
   if(pisoV.z>0.){
     // Baldosas que faltan, de a grupos: abajo está la tierra, con la sombra del canto.
     vec2 cel=floor(roadUV/.2);
     float zona=roadNoise(roadUV/1.15+pisoV.w*3.),k=zona*.72+roadHash(cel+pisoV.w)*.28,corte=1.-pisoV.z*.46;
     if(k>corte){
       float n=roadNoise(worldXZ*14.);
       vec2 q=roadUV/.2-cel;
       float arriba=roadNoise((roadUV-vec2(0.,.2))/1.15+pisoV.w*3.)*.72+roadHash(cel-vec2(0.,1.)+pisoV.w)*.28;
       c=mix(vec3(.2,.155,.105),vec3(.3,.25,.18),n)*(arriba>corte?1.:mix(.55,1.,smoothstep(0.,.22,q.y)));
     }else if(k>corte-.07) c*=.62+.5*roadHash(cel+3.); // la floja, partida o cambiada
   }
   diffuseColor.rgb=c;
   grainAmt=.1;
 }else if(roadUV.y>150.){`;

let material = null;
/** El material de los paños, hecho del de la calle (roadMat de world.js). */
export function materialPisos(calle) {
  if (material) return material;
  if (!calle) return (material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  material = calle.clone();
  material.name = "vereda de cada frente";
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5 });
  material.onBeforeCompile = function (shader, renderer) {
    calle.onBeforeCompile.call(this, shader, renderer);
    shader.uniforms.pisos = textura;
    shader.vertexShader = "attribute vec4 piso; varying vec4 pisoV;\n" + shader.vertexShader.replace("worldXZ=position.xz;", "worldXZ=position.xz; pisoV=piso;");
    const f = shader.fragmentShader.replace(" if(roadUV.y>150.){", RAMA);
    if (f === shader.fragmentShader) console.warn("veredas: falta el ancla en el sombreador de la calle");
    shader.fragmentShader = "uniform mediump sampler2DArray pisos; varying vec4 pisoV;\n" + f;
  };
  material.customProgramCacheKey = () => "vereda-frente";
  // El de la calle cambia en Ultra: este también busca su otro programa.
  conCine(material, () => {}, "calle");
  return material;
}

// ---------------------------------------------------------------- malla

const lineal = new Map();
const color = (hex) => {
  let c = lineal.get(hex);
  if (!c) {
    const k = new T.Color(hex);
    lineal.set(hex, (c = [k.r, k.g, k.b]));
  }
  return c;
};
/** Los paños de una celda. */
export class Paños {
  xyz = [];
  uv = [];
  rgb = [];
  piso = [];
  /** v: tres o cuatro puntas [x, y, z]; uv: [[a lo largo, a lo ancho], ...] en metros; p: { capa, color, rota }; seed: 0 a 1. */
  poly(v, uv, { capa, color: hex, rota = 0 }, seed = 0, luz = 1) {
    const [r, g, b] = color(hex);
    for (let k = 1; k + 1 < v.length; k++)
      for (const q of [0, k, k + 1]) {
        this.xyz.push(v[q][0], v[q][1], v[q][2]);
        this.uv.push(uv[q][0], uv[q][1]);
        this.rgb.push(r * luz, g * luz, b * luz);
        this.piso.push(capa, PISOS[capa][1], rota, seed * 61);
      }
  }
  mesh(calle) {
    if (!this.xyz.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute("piso", new T.Float32BufferAttribute(this.piso, 4));
    flatNormals(g, Int16Array);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, materialPisos(calle));
    m.name = "veredas";
    m.receiveShadow = true;
    m.renderOrder = 2.5; // sobre la vereda y debajo de las calcomanías; el 2 es de la calzada (survey/auditoria.mjs)
    return m;
  }
}
