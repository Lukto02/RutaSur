// El capó y las puertas de adelante que se abren. Los modelos son una chapa sola: en vez de cortarla, el sombreador (pintura.js) no dibuja lo que
// cae adentro del contorno, y otra malla con la misma geometría dibuja sólo eso, girada en sus bisagras. Cerrados no cuestan nada, y como el
// contorno se mira en la chapa sana (`reposo`), lo abollado se abre abollado.
// Los contornos siguen las líneas que el modelo tiene dibujadas (survey/cache: planos de juntas). Ejes del auto propio, en metros.
import * as T from "three";
import { Malla, TERM } from "../taller/molde.js";
import { reposo } from "../taller/pintura.js";
import { suma } from "./garaje.js";
import { ALUMINIO, AMARILLO, AZUL, BIDON, caja, FONDO, FUNDICION, manguera, motor, PINTURA, PLASTICO, ROJO } from "./motores.js";

// capo: medio contorno [z, |x|], de la trompa a la base del parabrisas; y: el alto mínimo [z, y] adelante y atrás (abajo está la parrilla).
// puerta: contorno [z, y] del costado; eje: el z de las bisagras.
export const ABERTURAS = {
  gol: {
    capo: [[-1.84, 0], [-1.83, 0.2], [-1.8, 0.4], [-1.71, 0.5], [-1.58, 0.555], [-1.3, 0.61], [-0.95, 0.695], [-0.915, 0.62], [-0.945, 0.4], [-0.975, 0]], y: [[-1.84, 0.7], [-0.95, 0.93]],
    puerta: [[-0.8, 0.32], [-0.832, 0.44], [-0.88, 0.55], [-0.955, 0.645], [-0.962, 0.75], [-0.945, 0.88], [-0.9, 0.96], [-0.74, 0.965], [-0.5, 1.155], [-0.2, 1.335], [0, 1.375], [0.2, 1.388], [0.375, 1.388], [0.335, 1.15], [0.3, 0.96], [0.285, 0.8], [0.285, 0.5], [0.297, 0.32]], eje: -0.93,
  },
  p208: {
    capo: [[-1.95, 0], [-1.94, 0.25], [-1.86, 0.45], [-1.72, 0.57], [-1.4, 0.645], [-1.02, 0.7], [-0.995, 0.64], [-1.09, 0.33], [-1.125, 0]], y: [[-1.95, 0.74], [-1.1, 0.95]],
    puerta: [[-0.7, 0.293], [-0.745, 0.36], [-0.775, 0.55], [-0.778, 0.84], [-0.76, 0.95], [-0.7, 0.99], [-0.56, 1.02], [-0.545, 1.165], [-0.3, 1.33], [-0.17, 1.367], [0.1, 1.395], [0.365, 1.408], [0.262, 1], [0.262, 0.75], [0.275, 0.45], [0.287, 0.293]], eje: -0.74,
  },
  r12: {
    capo: [[-2.13, 0], [-2.12, 0.3], [-2.06, 0.6], [-2, 0.705], [-1.25, 0.712], [-1.165, 0.68], [-1.15, 0.6], [-1.15, 0]], y: [[-2.13, 0.832], [-1.15, 0.9]],
    puerta: [[-0.8, 0.345], [-0.862, 0.37], [-0.888, 0.48], [-0.903, 0.7], [-0.885, 0.98], [-0.74, 1], [-0.56, 1.145], [-0.42, 1.285], [-0.34, 1.33], [-0.1, 1.372], [0.13, 1.382], [0.13, 1], [0.12, 0.7], [0.125, 0.345]], eje: -0.86,
  },
  corolla: {
    capo: [[-2.02, 0], [-2, 0.3], [-1.97, 0.38], [-1.9, 0.55], [-1.84, 0.625], [-1.5, 0.645], [-1.02, 0.667], [-0.99, 0.63], [-1.04, 0.4], [-1.075, 0]], y: [[-2.02, 0.645], [-1.04, 0.86]],
    puerta: [[-0.8, 0.315], [-0.825, 0.4], [-0.838, 0.6], [-0.825, 0.78], [-0.775, 0.885], [-0.5, 1.13], [-0.34, 1.255], [-0.15, 1.314], [0.05, 1.328], [0.265, 1.33], [0.183, 0.9], [0.167, 0.65], [0.177, 0.315]], eje: -0.8,
  },
  hilux: {
    capo: [[-2.255, 0], [-2.25, 0.4], [-2.2, 0.6], [-2.12, 0.715], [-1.5, 0.72], [-1.37, 0.69], [-1.312, 0.63], [-1.33, 0.45], [-1.365, 0]], y: [[-2.255, 0.99], [-1.35, 1.15]],
    puerta: [[-1.067, 0.512], [-1.14, 0.56], [-1.167, 0.7], [-1.183, 0.93], [-1.165, 1.2], [-1.07, 1.225], [-0.9, 1.4], [-0.73, 1.58], [-0.62, 1.655], [-0.4, 1.668], [-0.15, 1.67], [-0.15, 0.512]], eje: -1.14,
  },
  p504: {
    capo: [[-2.335, 0], [-2.33, 0.69], [-1.35, 0.695], [-1.24, 0.66], [-1.185, 0.55], [-1.173, 0.4], [-1.173, 0]], y: [[-2.335, 0.85], [-1.17, 0.99]],
    puerta: [[-0.98, 0.487], [-1.007, 0.7], [-0.985, 0.9], [-0.955, 1.045], [-0.87, 1.05], [-0.7, 1.255], [-0.53, 1.435], [-0.45, 1.462], [0.005, 1.47], [0.007, 1.03], [-0.03, 0.8], [-0.027, 0.63], [0, 0.487]], eje: -0.96,
  },
  furgon: {
    capo: [[-1.95, 0], [-1.945, 0.3], [-1.93, 0.42], [-1.84, 0.55], [-1.7, 0.68], [-1.6, 0.745], [-1.3, 0.765], [-1.1, 0.75], [-1.15, 0.5], [-1.21, 0.3], [-1.235, 0]], y: [[-1.95, 0.86], [-1.2, 1.04]],
    puerta: [[-0.83, 0.342], [-0.862, 0.43], [-0.877, 0.73], [-0.867, 1.03], [-0.79, 1.05], [-0.73, 1.3], [-0.55, 1.5], [-0.38, 1.637], [-0.1, 1.7], [0.2, 1.71], [0.2, 0.342]], eje: -0.84,
  },
};
suma(ABERTURAS, "aberturas");
const MAXC = 14,
  MAXP = 20;
/** Los uniforms de la chapa propia: los contornos del auto puesto, y qué está abierto (capó, puerta izquierda, derecha; w: el |x| de los espejos). */
export const UA = {
  capoQ: { value: Array.from({ length: MAXC }, () => new T.Vector2()) },
  puertaQ: { value: Array.from({ length: MAXP }, () => new T.Vector2()) },
  capoY: { value: new T.Vector4(0, 9, 1, 9) },
  abreQ: { value: new T.Vector4() },
};
export const ABERTURAS_GLSL = `
uniform vec2 capoQ[${MAXC}], puertaQ[${MAXP}];
uniform vec4 capoY, abreQ;
uniform float piezaQ;
// 1 el capó, 2 y 3 las puertas (izquierda y derecha), 0 lo demás.
int zonaQ(vec3 r){
  bool d = false;
  float ax = abs(r.x);
  if (r.y > capoY.y + (r.z - capoY.x) * (capoY.w - capoY.y) / (capoY.z - capoY.x)) {
    for (int i = 0, j = ${MAXC - 1}; i < ${MAXC}; j = i++) {
      vec2 a = capoQ[i], b = capoQ[j];
      if ((a.y > ax) != (b.y > ax) && r.z < (b.x - a.x) * (ax - a.y) / (b.y - a.y) + a.x) d = !d;
    }
    // El medio contorno se cierra por el eje.
    if (d) return 1;
  }
  // Sólo la piel de afuera: ni el piso ni el tambor de la rueda, que caen en el mismo contorno. Arriba el costado se va para adentro.
  if (ax < abreQ.w - 0.2 - 0.55 * max(0.0, r.y - 0.75)) return 0;
  d = ax > abreQ.w && r.z > capoY.z && r.z < 0.0 && r.y > 0.8;
  if (!d) for (int i = 0, j = ${MAXP - 1}; i < ${MAXP}; j = i++) {
    vec2 a = puertaQ[i], b = puertaQ[j];
    if ((a.y > r.y) != (b.y > r.y) && r.z < (b.x - a.x) * (r.y - a.y) / (b.y - a.y) + a.x) d = !d;
  }
  return d ? (r.x < 0.0 ? 2 : 3) : 0;
}
`;
export const ABERTURAS_CORTE = `
  if (piezaQ > 0.5 || abreQ.x + abreQ.y + abreQ.z > 0.0) {
    // Lo que el modelo trae escondido debajo del capó (escondido, más abajo): abierto taparía el vano y el forro.
    if (vRep.w > 3.5 && abreQ.x > 0.0) discard;
    int zQ = zonaQ(vRep.xyz);
    // La parrilla y las ópticas que asoman por el filo quedan con la trompa: levantadas con el capó eran astillas sueltas en el aire.
    // (el 208 trae la chapa y el plástico negro en el mismo mapa: se distinguen por la aspereza).
    if (zQ == 1 && (vTint < 0.5 || (vTint > 1.5 && vRm.x > 0.7)) && vRep.z < capoY.x + 0.3) zQ = 0;
    if (piezaQ > 0.5 ? float(zQ) != piezaQ : (zQ == 1 && abreQ.x > 0.0) || (zQ == 2 && abreQ.y > 0.0) || (zQ == 3 && abreQ.z > 0.0)) discard;
  }`;
/** Lo mismo que zonaQ, para las mallas que se arman acá y para las pruebas. */
export function dentro(P, u, v) {
  let d = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[i], [bx, by] = P[j];
    if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) d = !d;
  }
  return d;
}
/** Pone los contornos de este auto en los uniforms. false: no tiene. */
export function contornos(nombre, ancho) {
  const A = ABERTURAS[nombre];
  UA.abreQ.value.set(0, 0, 0, ancho + 0.012);
  if (!A) return false;
  const llena = (U, P) => U.value.forEach((q, i) => q.fromArray(P[Math.min(i, P.length - 1)]));
  // Un punto de más del otro lado del eje: en x = 0 justo, la cuenta de cruces no se decide.
  llena(UA.capoQ, [[A.capo[0][0], -0.01], ...A.capo.slice(1, -1), [A.capo.at(-1)[0], -0.01]]);
  llena(UA.puertaQ, A.puerta);
  UA.capoY.value.set(...A.y[0], ...A.y[1]);
  return true;
}

// ---------- Lo que se ve al abrir ----------
/**
 * Por dónde termina de verdad el capó, a lo ancho: el contorno, y adelante, donde la trompa cae por debajo del alto mínimo. [x, y, z] de un
 * costado al otro pasando por la trompa, emparejado. k: un poco más afuera (el marco) o más adentro (el capó).
 */
export function orilla(M, nombre, k = 1) {
  const A = ABERTURAS[nombre], medio = A.capo.slice(0, -1), [[ya0, ya], [yb0, yb]] = A.y, corte = (z) => ya + ((z - ya0) * (yb - ya)) / (yb0 - ya0),
    D = [], zc = (A.capo[0][0] + A.capo.at(-1)[0]) / 2;
  for (let i = 1; i < medio.length; i++) { const [a, p] = medio[i - 1], [b, q] = medio[i], n = Math.max(1, Math.round(Math.hypot(b - a, q - p) / 0.035)); for (let j = 0; j < n; j++) D.push([a + ((b - a) * j) / n, p + ((q - p) * j) / n]); }
  D.push(medio.at(-1));
  const alto = (x, z) => { const l = [M.arriba(x, z), M.arriba(-x, z)].filter((q) => !Number.isNaN(q)); return l.length ? Math.max(...l) : NaN; };
  let q = D.map(([z, x]) => {
    // Hasta pisar la chapa del capó: para atrás en la trompa, para el medio en los costados.
    const punta = x < 0.45 || z < medio[Math.min(3, medio.length - 1)][0];
    for (let j = 0; j < 24; j++) { const w = punta ? z + j * 0.008 : z, u = punta ? x : x - j * 0.006, y = alto(u, w); if (y > corte(w) + 0.002) return [u, y, w]; }
    return [x, Math.max(corte(z), alto(x, z) || 0), z];
  });
  const media = (c, i) => { const l = [-2, -1, 0, 1, 2].map((d) => q[Math.min(q.length - 1, Math.max(0, i + d))][c]).sort((a, b) => a - b); return l[2]; };
  q = q.map((_, i) => [media(0, i), media(1, i), media(2, i)]);
  q = q.map((p, i) => (i && i < q.length - 1 ? [0, 1, 2].map((c) => (q[i - 1][c] + 2 * p[c] + q[i + 1][c]) / 4) : p))
    // Corrido, vuelve a apoyarse en la chapa si ahí ya venía cayendo.
    .map(([x, y, z]) => { const u = x * k, w = zc + (z - zc) * k, h = Math.max(M.cresta(u, w, 0.012), M.cresta(-u, w, 0.012)); return [u, h > y - 0.1 ? Math.min(y, h) : y, w]; });
  return [...q.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...q];
}
/** El canto doblado de la chapa: un cordón pintado que sigue la orilla. Tapa los dientes que deja el corte por píxel donde la chapa cae a pique. */
function dobladillo(m, O, r, baja = 0.002) {
  m.cano(O.map(([x, y, z], i) => {
    const a = O[Math.max(0, i - 1)], b = O[Math.min(O.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l;
    return Array.from({ length: 7 }, (_, k) => { const g = (k / 7) * 2 * Math.PI, d = r * Math.cos(g); return [x + nx * d, y - baja + r * Math.sin(g), z + nz * d]; });
  }), PINTURA, { pliegue: 1.2 });
}
/**
 * Marca en `reposo` (w + 4) lo que el modelo trae debajo de la piel del capó y no se ve con él cerrado: una segunda chapa sin pintar (en el Corolla es
 * más de un metro cuadrado, y tapaba el forro y el cubreparrilla) y las aletas sueltas paradas de canto (en el 208 colgaban como una astilla).
 */
export function escondido(g, M, nombre) {
  const r = g.attributes.reposo.array, ti = g.attributes.tint, rm = g.attributes.rm, A = ABERTURAS[nombre], [[z0, y0], [z1, y1]] = A.y, e = [0, 0, 0], f = [0, 0, 0];
  const U = [[A.capo[0][0], -0.01], ...A.capo.slice(1, -1), [A.capo.at(-1)[0], -0.01]];
  let n = 0;
  for (let t = 0; t < r.length; t += 12) {
    if (r[t + 3] > 1.5) continue;
    const q = [0, 1, 2].map((c) => (r[t + c] + r[t + 4 + c] + r[t + 8 + c]) / 3), [x, y, z] = q;
    if (y < y0 + ((z - z0) * (y1 - y0)) / (z1 - z0) - 0.03 || !dentro(U, z, Math.abs(x))) continue;
    const medio = M.cresta(x, z, 0.01) - y;
    let hondo = 9;
    for (let v = t; v < t + 12; v += 4) hondo = Math.min(hondo, M.cresta(r[v], r[v + 2], 0.01) - r[v + 1]);
    // Ni de arriba ni de frente: lo que asoma por la parrilla se queda.
    let va = (ti.getX(t / 4) < 0.5 || (ti.getX(t / 4) > 1.5 && rm.getX(t / 4) > 0.7)) && (hondo > 0.004 || (hondo > -0.012 && medio > 0.02)) && z - M.v("frente").en(x, y) > 0.03;
    if (!va) {
      for (let c = 0; c < 3; c++) (e[c] = r[t + 4 + c] - r[t + c]), (f[c] = r[t + 8 + c] - r[t + c]);
      const nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0];
      va = Math.abs(nx) > 0.95 * Math.hypot(nx, ny, nz) && M.lado(z, y) - Math.abs(x) > (medio > 0.05 ? 0.03 : 0.1);
    }
    if (va) { n++; for (let v = t + 3; v < t + 12; v += 4) r[v] += 4; }
  }
  if (n) g.attributes.reposo.needsUpdate = true;
  return n;
}
/**
 * Cuánto se corrió para atrás la trompa (m), medido en la chapa abollada contra la sana: la peor de tres franjas a lo ancho. Los golpes chicos se suman a
 * los de choque, y con el número del golpe solo la pared del vano salía por el faro.
 */
export function hundida(g, nombre) {
  const p = g.attributes.position.array, r = g.attributes.reposo.array, A = ABERTURAS[nombre], z0 = A.capo[0][0], y = A.y[0][1], F = [[], [], []];
  for (let i = 0, k = 0; i < p.length; i += 3, k += 4)
    if (r[k + 2] < z0 + 0.28 && r[k + 1] > y - 0.3 && r[k + 1] < y + 0.02) F[r[k] < -0.22 ? 0 : r[k] > 0.22 ? 2 : 1].push(p[i + 2] - r[k + 2]);
  return Math.max(0, ...F.map((l) => (l.length ? l.sort((a, b) => a - b)[Math.floor(0.85 * (l.length - 1))] : 0)));
}
/** El vano del motor, fijo: paredes hasta el borde del hueco, y adentro el motor con todo lo suyo. prep: 0 a 3, cuánto se lo tocó. */
export function vano(M, nombre, { uv, prep = 0 } = {}) {
  const A = ABERTURAS[nombre], m = new Malla(uv),
    alto = (z, x) => { const y = M.arriba(x, z); return Number.isNaN(y) ? A.y[0][1] : y; },
    medio = A.capo.slice(1, -1),
    // Adelante el hueco empieza un palmo más atrás: ahí están la parrilla y los faros, que quedan puestos.
    // (y detrás de la óptica más hundida: en el R12 la pared de adelante cruzaba el faro y se la veía roja por el vidrio).
    zf0 = Math.max(medio[0][0] + 0.13, Math.min(medio[0][0] + 0.26, 0.03 + Math.max(...[0.42, 0.5, 0.58].flatMap((x) => [0.05, 0.1, 0.15, 0.2].map((d) => { const z = M.v("frente").en(x, A.y[0][1] - d); return Number.isNaN(z) ? -9 : z; }))))),
    aro = [...medio.map(([z, x]) => [x, Math.max(z, zf0)]), ...medio.map(([z, x]) => [-x, Math.max(z, zf0)]).reverse()],
    z0 = Math.min(...aro.map((q) => q[1])), z1 = Math.max(...aro.map((q) => q[1])), zc = (z0 + z1) / 2,
    // El modelo que no trae panza (404) da el revés del capó: con eso el fondo del vano quedaba casi arriba.
    panza = M.panza(0, zc), yB = Math.max(panza < 0.5 ? panza : 0.3, 0.2) + 0.1, tapa = Math.min(alto(z0 + 0.12, 0), alto(zc, 0.3)),
    // El marco: apenas por debajo de la chapa que queda.
    borde = aro.map(([x, z]) => [x, Math.max(alto(z, x), alto(z * 0.985, x * 0.96)) - 0.012, z]),
    baja = (k, y) => aro.map(([x, z]) => [x * k, y, zc + (z - zc) * (k * 1.02)]);
  const pared = (F, G, term) => { const t = []; for (let i = 0; i < F.length; i++) { const j = (i + 1) % F.length; t.push(...F[i], ...F[j], ...G[j], ...F[i], ...G[j], ...G[i]); }
    // Miran para el medio del hueco: al revés, el sombreador las tomaba por el dorso de la chapa y el vano entero salía negro.
    let mira = 0;
    for (let i = 0; i < t.length; i += 9) { const [ax, , az, bx, by, bz, cx, cy, cz] = [0, 0, 0, t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2], t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]]; mira += (by * cz - bz * cy) * (ax - t[i]) + (bx * cy - by * cx) * (az + zc - t[i + 2]); }
    if (mira < 0) for (let i = 0; i < t.length; i += 9) for (let c = 0; c < 3; c++) [t[i + 3 + c], t[i + 6 + c]] = [t[i + 6 + c], t[i + 3 + c]];
    m.pone(t, term, { cerrada: false, pliegue: 0.6 }); };
  const canal = baja(0.955, 0).map(([x, , z], i) => [x, borde[i][1] - 0.028, z]),
    abajo = baja(0.93, yB);
  pared(borde, canal, PINTURA);
  dobladillo(m, orilla(M, nombre, 1.003), 0.0055, 0.004);
  // El burlete de goma.
  m.cano([...borde, borde[0]].map(([x, , z], i) => { const c = canal[i % canal.length], y = c[1]; return [[c[0] * 1.012, y, zc + (c[2] - zc) * 1.012], [c[0], y + 0.014, c[2]], [c[0] * 0.985, y, zc + (c[2] - zc) * 0.985]]; }), TERM.negro, { tapas: false, pliegue: 1 });
  pared(canal, abajo, { ...PINTURA, r: 0.45 });
  const f = [];
  for (let i = 1; i + 1 < abajo.length; i++) f.push(...abajo[0], ...abajo[i], ...abajo[i + 1]);
  m.pone(f, FONDO, { cerrada: false });
  // El cubreparrilla: el plástico que tapa del borde de la trompa al hueco. Sin él se veía el revés del frente.
  {
    const [[ya0, ya], [yb0, yb]] = A.y, corte = (z) => ya + ((z - ya0) * (yb - ya)) / (yb0 - ya0),
      sale = (x) => { for (let i = 1; i < medio.length; i++) { const [a, p] = medio[i - 1], [b, q] = medio[i]; if (a <= zf0 && x <= Math.max(p, q)) return Math.min(zf0, x <= p ? a : a + ((b - a) * (x - p)) / (q - p || 1)); } return zf0; },
      wf = Math.max(...medio.filter(([z]) => z <= zf0).map((q) => q[1]), 0.3), filas = [];
    for (let k = 0; k <= 4; k++) filas.push(Array.from({ length: 21 }, (_, i) => {
      const x = wf * (i / 10 - 1), a = sale(Math.abs(x)) + 0.004, z = a + ((zf0 + 0.03 - a) * k) / 4, t = k / 4;
      return [x, corte(z) + 0.003 + (Math.min(alto(z, x), alto(z, x * 0.9)) - 0.03 - corte(z)) * t * t * 0.9, z];
    }));
    const t = [];
    for (let k = 0; k < 4; k++) for (let i = 0; i < 20; i++) t.push(...filas[k][i], ...filas[k + 1][i], ...filas[k + 1][i + 1], ...filas[k][i], ...filas[k + 1][i + 1], ...filas[k][i + 1]);
    m.pone(t, PLASTICO, { cerrada: false, pliegue: 0.8 });
    // Sus broches.
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) { const i = Math.round(10 + 10 * x), q = filas[2][i]; m.torno([q[0], q[1], q[2]], [0, 1, 0], [[0.011, -0.004], [0.011, 0.003], [0.006, 0.005], [0, 0.005]], TERM.negro, { seg: 10 }); }
  }
  // De acá para abajo todo entra debajo del capó cerrado.
  const anchoEn = (z) => { let w = 9; for (let i = 1; i < medio.length; i++) { const [a, p] = medio[i - 1], [b, q] = medio[i]; if ((z - a) * (z - b) <= 0) w = Math.min(w, a === b ? Math.min(p, q) : p + ((q - p) * (z - a)) / (b - a)); } return w < 9 ? w : 0.5; },
    // Sin pasar del borde de atrás en el medio: si dobla mucho (Argo) lo de los costados se amontonaba contra el motor.
    W = Math.min(...[0.25, 0.35, 0.5, 0.65, 0.8].map((k) => anchoEn(Math.min(z0 + (z1 - z0) * k, medio.at(-1)[0] - 0.03)))) - 0.06,
    techo = (x, z) => Math.min(alto(z, x), alto(z, -x)) - 0.05,
    esc = Math.min(1, W / 0.6);
  // Torretas de la suspensión.
  const zt = Math.min(z1 - 0.2, Math.max(z0 + 0.3, M.eje0.z + 0.06));
  for (const s of [-1, 1]) {
    const x = s * (W - 0.05), y = techo(x, zt) - 0.02;
    m.torno([x, y - 0.16, zt], [0, 1, 0], [[0.115, 0], [0.105, 0.13], [0.085, 0.15], [0.03, 0.155], [0.03, 0.165], [0, 0.165]], PINTURA, { seg: 20 });
    for (let k = 0; k < 3; k++) { const g = (k / 3) * 2 * Math.PI + 0.4; m.torno([x + 0.06 * Math.cos(g), y - 0.008, zt + 0.06 * Math.sin(g)], [0, 1, 0], [[0.008, 0], [0.008, 0.008], [0, 0.008]], TERM.acero, { seg: 6, pliegue: 0.3 }); }
  }
  // Barra entre torretas, si está preparado.
  if (prep >= 2) manguera(m, [[-W + 0.06, techo(W, zt) - 0.005, zt], [0, techo(W, zt) + 0.005, zt + 0.02], [W - 0.06, techo(W, zt) - 0.005, zt]], 0.014, ROJO, 10);
  // Radiador con su ventilador y el frente.
  const zr = z0 + 0.1, Wr = Math.min(W, anchoEn(zr) - 0.03), yr = Math.min(techo(Wr * 0.6, zr), techo(Wr, zr)) - 0.03, hr = (yr - yB) / 2;
  caja(m, [0, yB + hr, zr], [Wr * 0.68, hr, 0.022], { ...FUNDICION, c: [0.04, 0.04, 0.045] }, 0.008);
  caja(m, [0, yr, zr], [Wr * 0.72, 0.026, 0.034], prep >= 2 ? ALUMINIO : PLASTICO, 0.01);
  m.torno([Wr * 0.45, yr + 0.02, zr], [0, 1, 0], [[0.024, 0], [0.024, 0.016], [0.02, 0.02], [0, 0.02]], TERM.acero, { seg: 14 });
  caja(m, [0, yr + 0.018, z0 + 0.03], [Wr * 0.95, 0.018, 0.028], PINTURA, 0.008);
  m.torno([0, yr + 0.036, z0 + 0.03], [0, 1, 0], [[0.03, -0.004], [0.028, 0.006], [0.012, 0.008], [0, 0.008]], TERM.acero, { seg: 10 });
  // El motor, con su filtro, sus correas y su ventilador: cada auto el suyo (motores.js).
  const { P, ym, L, a, E, auxilio } = motor(m, nombre, { zc, z0, z1, zr, zt, W, Wr, yr, yB, esc, techo }, prep);
  // Batería (dos en el gasoil).
  const zb = Math.min(z1 - 0.12, zt + 0.02) - 0.23;
  for (const lado of E.dos ? [1, -1] : [1]) {
    const xb1 = lado * (W - 0.13), z = lado > 0 ? zb : z0 + 0.25, yb = techo(xb1, z) - 0.13;
    caja(m, [xb1, yb, z], [0.085, 0.09, 0.115], { ...PLASTICO, r: 0.4 }, 0.008);
    caja(m, [xb1, yb + 0.01, z - 0.1165], [0.06, 0.035, 0.002], AMARILLO, 0.002);
    // La bandeja y el fleje que la sujeta.
    caja(m, [xb1, yb - 0.095, z], [0.095, 0.008, 0.125], FUNDICION, 0.004);
    m.barra([xb1 - 0.088, yb + 0.093, z], [xb1 + 0.088, yb + 0.093, z], 0.018, 0.005, TERM.acero);
    for (const [d, t] of [[-0.07, ROJO], [0.07, TERM.negro]]) {
      m.torno([xb1 - 0.03, yb + 0.088, z + d], [0, 1, 0], [[0.013, 0], [0.012, 0.02], [0, 0.02]], TERM.acero, { seg: 10 });
      caja(m, [xb1 - 0.03, yb + 0.1, z + d], [0.02, 0.012, 0.018], t, 0.004);
      manguera(m, [[xb1 - 0.03, yb + 0.102, z + d], [xb1 - lado * 0.12, yb + 0.07, z + d * 0.5], P(L * 0.6, ym - 0.13, -a)], 0.007, t, 7);
    }
  }
  // Bidones: el del agua (transparente, tapa negra), el de los limpiaparabrisas (tapa azul) y el del líquido de frenos.
  const zd = z1 - 0.11, bidon = (x, z, w, h, l, term, tapon, d = 0.03) => { const y = techo(x, z) - 0.045 - h; caja(m, [x, y, z], [w, h, l], term, 0.02); m.torno([x, y + h - 0.002, z], [0, 1, 0], [[0.024, 0], [0.024, d * 0.6], [0.02, d * 0.7], [0, d * 0.7]], tapon, { seg: 12, pliegue: 0.4 }); };
  bidon(-W + 0.12, zd - 0.02, 0.06, 0.06, 0.05, BIDON, TERM.negro);
  if (auxilio) bidon(-W + 0.12, zd - 0.17, 0.05, 0.05, 0.05, BIDON, AZUL);
  else bidon(W - 0.12, zd - 0.02, 0.055, 0.055, 0.06, BIDON, AZUL);
  const xfr = -0.32 * esc, yfr = techo(xfr, zd) - 0.1;
  m.torno([xfr, yfr - 0.03, zd + 0.06], [0, 0, -1], [[0, -0.01], [0.1, 0], [0.105, 0.02], [0.095, 0.045], [0.03, 0.06], [0.026, 0.14], [0, 0.145]], TERM.negro, { seg: 20 });
  caja(m, [xfr, yfr + 0.035, zd - 0.04], [0.03, 0.028, 0.045], BIDON, 0.01);
  m.torno([xfr, yfr + 0.062, zd - 0.04], [0, 1, 0], [[0.02, 0], [0.02, 0.012], [0, 0.014]], AMARILLO, { seg: 12 });
  // El mazo de cables.
  manguera(m, [[-W + 0.03, techo(-W + 0.03, zt) - 0.09, z0 + 0.3], [-W + 0.04, techo(-W + 0.04, zt) - 0.06, zt - 0.14], [-W + 0.2, techo(-W + 0.2, zd) - 0.09, zd + 0.02], [W - 0.24, techo(W - 0.24, zd) - 0.09, zd + 0.02]], 0.009, TERM.negro, 6);
  return m;
}
/** El revés del capó: el marco y las costillas, a un dedo de la chapa. Va con ella. */
export function forroCapo(M, nombre, uv) {
  const A = ABERTURAS[nombre], m = new Malla(uv), medio = A.capo.slice(1, -1),
    z0 = medio[0][0] + 0.08, z1 = Math.min(medio.at(-1)[0], ...medio.slice(-3).map((q) => q[0])) - 0.07,
    ancho = (z) => { let w = 0; for (let x = 0.02; x < 1; x += 0.02) if (dentro([[A.capo[0][0], -0.01], ...medio, [A.capo.at(-1)[0], -0.01]], z, x)) w = x; return w; },
    // Pasado el filo la medida cae al paragolpes: el punto se corre para adentro hasta pisar el capó (en el R12 dos costillas colgaban como
    // colmillos).
    en = (x, z, baja = 0) => {
      const [[a, ya], [b, yb]] = A.y;
      for (let k = 0; k < 9; k++) {
        const u = x * (1 - 0.03 * k), w = z + 0.02 * k, q = M.arriba(u, w), filo = ya + ((w - a) * (yb - ya)) / (b - a);
        if (q > filo - 0.02 || k === 8) return [u, (q > filo - 0.02 ? q : filo) - 0.014 - baja, w];
      }
    },
    costilla = (P, w) => m.cano(P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, nz = ((b[0] - a[0]) / l) * w; return [en(x - nx, z - nz), en(x - nx * 0.7, z - nz * 0.7, 0.016), en(x + nx * 0.7, z + nz * 0.7, 0.016), en(x + nx, z + nz)]; }), PINTURA, { pliegue: 0.5 }),
    N = 8, Z = Array.from({ length: N + 1 }, (_, i) => z0 + ((z1 - z0) * i) / N);
  // El panel del revés, pintado: sin él se veía el dorso oscuro de la chapa, y en el Corolla, negro liso.
  {
    const F = Z.map((z) => { const w = ancho(z) - 0.03; return Array.from({ length: 13 }, (_, i) => en(w * (i / 6 - 1), z, 0.002)); }), t = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < 12; k++) t.push(...F[i][k], ...F[i][k + 1], ...F[i + 1][k + 1], ...F[i][k], ...F[i + 1][k + 1], ...F[i + 1][k]);
    m.pone(t, { ...PINTURA, r: 0.5 }, { cerrada: false, pliegue: 0.8 });
  }
  dobladillo(m, orilla(M, nombre, 0.994), 0.0065, 0.004);
  for (const s of [-1, 1]) {
    costilla(Z.map((z) => [s * (ancho(z) - 0.06), z]), 0.035);
    costilla(Z.map((z, i) => [s * (0.08 + (ancho(z1) - 0.2) * (i / N)), z]), 0.028);
  }
  for (const z of [z0, z1]) costilla(Array.from({ length: 9 }, (_, i) => [(ancho(z) - 0.06) * (i / 4 - 1), z]), 0.035);
  return m;
}
/** Lo que se ve en el canto de una puerta y en su marco: una tira pintada que sigue el contorno. s: -1 izquierda. */
export function cantos(M, nombre, s, uv, { marco = false } = {}) {
  const P = ABERTURAS[nombre].puerta, m = new Malla(uv), F = [];
  // El contorno, parejo.
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09)); for (let k = 0; k < n; k++) F.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  const cz = P.reduce((q, p) => q + p[0], 0) / P.length, cy = P.reduce((q, p) => q + p[1], 0) / P.length,
    // El costado de la chapa, un poco para adentro del contorno: justo en la junta la medida cae en el hueco.
    X = F.map(([z, y]) => { let x = 0; for (const k of [0.99, 0.97, 0.94]) x = Math.max(x, M.lado(cz + (z - cz) * k, cy + (y - cy) * k) || 0); return x; }),
    // Los espejos sobresalen: ahí, lo de al lado.
    tope = [...X].sort((a, b) => a - b)[Math.floor(X.length * 0.55)] + 0.02,
    e = marco ? 1.006 : 0.994, hondo = (y) => (y > cy + 0.18 ? 0.035 : marco ? 0.07 : 0.055),
    S = F.map(([z, y], i) => { const x = Math.min(X[i], tope) - 0.004, Z = cz + (z - cz) * e, Y = cy + (y - cy) * e, h = hondo(y); return [[s * x, Y, Z], [s * (x - h), Y, Z], [s * (x - h), cy + (Y - cy) * (marco ? 0.985 : 0.965), cz + (Z - cz) * (marco ? 0.985 : 0.965)]]; }),
    t = [];
  for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length]; for (let k = 0; k < 2; k++) t.push(...a[k], ...b[k], ...b[k + 1], ...a[k], ...b[k + 1], ...a[k + 1]); }
  m.pone(t, PINTURA, { cerrada: false, pliegue: 0.7 });
  if (!marco) {
    // La cerradura.
    const i = F.reduce((q, p, k) => (Math.abs(p[1] - cy + 0.05) < 0.06 && p[0] > F[q][0] ? k : q), 0), [z, y] = F[i];
    caja(m, [s * (Math.min(X[i], tope) - 0.035), y, z - 0.004], [0.014, 0.05, 0.008], TERM.acero, 0.003);
  }
  return m;
}

// ---------- En el auto ----------
/** Sin región: el sombreador no le busca contorno a lo que se armó acá. */
function suelta(g) {
  reposo(g);
  const r = g.attributes.reposo.array;
  for (let i = 0; i < r.length; i += 4) (r[i] = 0), (r[i + 1] = 0.1);
  return g;
}
const SALTA = 0.3;
const TOPE = { capo: 0.98, puertaI: 1.12, puertaD: 1.12 };
export class Aberturas {
  /** molde(): el Molde del modelo; chapaPropia: pintura.js (se pasa para no cruzar los módulos). */
  constructor({ nombre, model, real, molde, chapaPropia, ancho }) {
    Object.assign(this, { nombre, model, real, molde, chapaPropia });
    this.hay = contornos(nombre, ancho);
    this.k = { capo: 0, puertaI: 0, puertaD: 0 }; // 0 cerrado, 1 abierto
    this.partes = {};
  }
  /** Arma una de las partes la primera vez que hace falta. */
  parte(cual) {
    if (this.partes[cual]) return this.partes[cual];
    const { model, real, chapaPropia, nombre } = this, A = ABERTURAS[nombre], M = this.molde(), uv = model.whiteUV,
      n = { capo: 1, puertaI: 2, puertaD: 3 }[cual],
      eje = new T.Group(), centro = new T.Group(),
      chapa = new T.Mesh(real.geometry, Array.isArray(real.material) ? [chapaPropia(model, { pieza: n }), chapaPropia(model, { pieza: n, vidrio: true })] : chapaPropia(model, { pieza: n })),
      forro = new T.Mesh(suelta((n === 1 ? forroCapo(M, nombre, uv) : cantos(M, nombre, n === 2 ? -1 : 1, uv)).geometria()), chapaPropia(model)),
      fijo = new T.Mesh(suelta((n === 1 ? this.vano() : cantos(M, nombre, n === 2 ? -1 : 1, uv, { marco: true })).geometria()), chapaPropia(model));
    if (n === 1) escondido(real.geometry, M, nombre);
    if (n === 1) { const z = A.capo.at(-1)[0] - 0.03; eje.position.set(0, M.arriba(0, z - 0.05) - 0.02, z); }
    else { const y = 0.6; eje.position.set((n === 2 ? -1 : 1) * ((M.lado(A.eje + 0.05, y) || 0.75) - 0.02), 0, A.eje); }
    centro.position.copy(eje.position).negate();
    eje.add(centro);
    centro.add(chapa, forro);
    chapa.frustumCulled = false;
    for (const m of [forro, fijo]) m.receiveShadow = n !== 1;
    chapa.receiveShadow = true;
    real.add(eje, fijo);
    return (this.partes[cual] = { n, eje, centro, chapa, forro, fijo, piezas: null, prep: this.prep || 0 });
  }
  vano() {
    return vano(this.molde(), this.nombre, { uv: this.model.whiteUV, prep: this.prep || 0 });
  }
  /**
   * Un frontal fuerte arranca la traba: el capó salta hasta el segundo gancho y queda entreabierto, hamacándose con lo que se mueve el auto.
   * hondo: lo que entró la trompa (m). Más allá, choques.js lo suelta entero.
   */
  salta(hondo, dt, v = 0) {
    const S = (this.salto ||= { a: 0, v: 0, t: 0 }), meta = hondo > SALTA ? 0.13 + 0.5 * Math.min(0.24, hondo - SALTA) : 0;
    if (!meta) { S.a = S.v = 0; return 0; }
    // El primer cuadro sale disparado; después, resorte flojo con el tope de cerrado abajo.
    if (!S.a && !S.v) S.v = 3.2;
    for (let t = Math.min(dt, 0.1); t > 1e-4; t -= 0.01) {
      const h = Math.min(t, 0.01);
      S.v += (70 * (meta - S.a) - 5 * S.v + 5 * Math.min(1, v / 20) * Math.sin((S.t += h) * 21)) * h;
      S.a += S.v * h;
      if (S.a < 0.03) (S.a = 0.03), (S.v = Math.abs(S.v) * 0.3);
    }
    return S.a;
  }
  /** Deja `cual` abierto en k (0 a 1). */
  pone(cual, k) {
    if (this.hay && this.k[cual] !== undefined) this.k[cual] = k;
  }
  /** Una vez por cuadro. piezas: la malla de lo agregado en el taller (la toma del capó se levanta con él). sinCapo: se soltó en un choque. hondo: lo que entró
   *  la trompa en el peor frontal (m). */
  anda({ piezas = null, sinCapo = false, hondo = 0, dt = 0, v = 0 } = {}) {
    if (!this.hay) return;
    const a = UA.abreQ.value, kCapo = Math.max(this.k.capo, this.salta(sinCapo ? 0 : hondo, dt, v));
    a.x = kCapo > 0.002 && !sinCapo ? 1 : 0;
    a.y = this.k.puertaI > 0.002 ? 1 : 0;
    a.z = this.k.puertaD > 0.002 ? 1 : 0;
    for (const [i, cual] of ["capo", "puertaI", "puertaD"].entries()) {
      const abierto = a.getComponent(i) > 0;
      if (!abierto && !this.partes[cual]) continue;
      const p = this.parte(cual);
      // Tocaron el motor: el vano es otro.
      if (i === 0 && p.prep !== (this.prep || 0)) {
        p.prep = this.prep || 0;
        p.fijo.geometry.dispose();
        p.fijo.geometry = suelta(this.vano().geometria());
      }
      p.eje.visible = abierto;
      p.fijo.visible = abierto;
      if (!abierto) continue;
      // choques.js cambia la geometría la primera vez que se abolla.
      if (p.chapa.geometry !== this.real.geometry) {
        p.chapa.geometry = this.real.geometry;
        if (!i) escondido(p.chapa.geometry, this.molde(), this.nombre);
      }
      if (i === 0 && p.de !== piezas) {
        if (p.piezas) p.centro.remove(p.piezas);
        p.piezas = piezas ? new T.Mesh(piezas.geometry, this.chapaPropia(this.model, { pieza: 1 })) : null;
        if (p.piezas) p.centro.add(p.piezas);
        p.de = piezas;
      }
      if (!i) {
        // Con la trompa hundida, lo de abajo se corre para atrás con ella: si no, el radiador asomaba por la parrilla.
        const g = this.real.geometry, ver = g.attributes.position.version;
        if (p.geo !== g || p.ver !== ver) (p.geo = g), (p.ver = ver), (p.hondo = hundida(g, this.nombre));
        const z1 = p.eje.position.z, s = 1 - Math.min(0.6, 1.05 * p.hondo) / (z1 - ABERTURAS[this.nombre].capo[0][0]);
        for (const q of [p.fijo, p.forro]) (q.scale.z = s), (q.position.z = z1 * (1 - s));
      }
      const k = (i ? this.k[cual] : kCapo) * TOPE[cual];
      if (i === 0) p.eje.rotation.x = k;
      else p.eje.rotation.y = i === 1 ? -k : k;
    }
  }
  /** La matriz de una puerta, para lo de adentro que va con ella (interior.js). */
  matriz(cual, m) {
    const p = this.partes[cual];
    if (!p || !p.eje.visible) return m.identity();
    p.eje.updateMatrix();
    p.centro.updateMatrix();
    return m.multiplyMatrices(p.eje.matrix, p.centro.matrix);
  }
  dispose() {
    for (const p of Object.values(this.partes)) {
      this.real.remove(p.eje, p.fijo);
      p.forro.geometry.dispose();
      p.fijo.geometry.dispose();
    }
    this.partes = {};
    UA.abreQ.value.set(0, 0, 0, 9);
  }
}
