import { closest } from "./physics.js";
// Superficies que pisa el auto propio (rigid.js): agarre, rodadura, rigidez de la cubierta, aspereza del
// piso (lo que mueve la suspensión) y polvo, según la calle de OSM (tierra, hormigón, adoquín), el bioma
// (tosca en la pampa, ripio en el monte y la estepa, tierra colorada en el norte) y la cobertura del suelo
// fuera de la calle (pasto, tierra pelada). Con lluvia, menos agarre (`wet`), y en los charcos a más de
// ~50 km/h la cubierta flota un instante (`puddle`). Puro (sin three) para probarlo en node.
//
// Los números son multiplicadores sobre lo del modelo (physics.js): en lo pavimentado sobre `mu`, `crr`
// y `bf`/`br`; en lo de tierra (`dirt`) sobre `muDirt`, `crrDirt` y `bf·dirtBf`/`br·dirtBr`. Así cada
// auto conserva lo suyo (la Hilux 4x4 agarra más en tierra).
//   mu: agarre; crr: rodadura; b: rigidez de la deriva (menos = el auto se cruza más fácil);
//   wetMu: cuánto agarre queda mojado; rough: alto de la aspereza (m); wave: su largo (m); dust: polvo.
// Agarre pico seco / mojado que dan, con el Gol (mu 0,95, muDirt 0,62): asfalto 0,95 / 0,65; hormigón
// 0,95 / 0,67; adoquín 0,86 / 0,51; tosca 0,69 / 0,55; tierra 0,62 / 0,43 (barro); ripio 0,56 / 0,50;
// pasto 0,48 / 0,34. Mojado el asfalto queda en 0,6-0,7 como en las mediciones de frenada en piso
// mojado (la distancia crece ~45 %).
export const SURFACES = {
  asfalto: { name: "asfalto", dirt: false, mu: 1, crr: 1, b: 1, wetMu: 0.68, rough: 0, wave: 1, dust: 0 },
  hormigon: { name: "hormigon", dirt: false, mu: 1, crr: 1, b: 1, wetMu: 0.7, rough: 0.0015, wave: 2.5, dust: 0 },
  adoquin: { name: "adoquin", dirt: false, mu: 0.9, crr: 1.6, b: 1, wetMu: 0.6, rough: 0.004, wave: 0.45, dust: 0 },
  vereda: { name: "vereda", dirt: false, mu: 0.92, crr: 1.3, b: 1, wetMu: 0.7, rough: 0.002, wave: 0.6, dust: 0 },
  tosca: { name: "tosca", dirt: true, mu: 1.12, crr: 0.75, b: 1.1, wetMu: 0.8, rough: 0.008, wave: 1.6, dust: 0.7 },
  tierra: { name: "tierra", dirt: true, mu: 1, crr: 1, b: 1, wetMu: 0.7, rough: 0.012, wave: 1.4, dust: 1 },
  ripio: { name: "ripio", dirt: true, mu: 0.9, crr: 1.25, b: 0.85, wetMu: 0.9, rough: 0.01, wave: 0.9, dust: 0.8 },
  pasto: { name: "pasto", dirt: true, mu: 0.78, crr: 1.6, b: 0.9, wetMu: 0.7, rough: 0.015, wave: 2.2, dust: 0.25 },
};

// Biomas (biomes.js, `tile.biome.id`) donde los caminos de tierra son de ripio (piedra suelta).
export const RIPIO = new Set(["monte", "estepa", "puna", "altosAndes", "bosque", "serrano", "pastizal"]);

/**
 * Qué pisa una rueda en (x, z). world: World de world.js (nearest, station, curb, height, cover, tile).
 * lift: alto sobre el terreno (puente). La calle manda; fuera de ella, la vereda (lo que está más alto
 * que la calle: cordón, isleta) y si no la cobertura del suelo (WorldCover: 60 suelo pelado → tierra;
 * pasto, cultivo, monte, sin dato → pasto; 50 construido → tosca, el baldío del barrio).
 */
export function surfaceAt(world, x, z, lift = 0) {
  if (world.station?.(x, z)) return SURFACES.hormigon;
  // Playa de peaje (peaje.js): mucho más ancha que su calle.
  const playa = lift < 0.5 && world.playa?.(x, z);
  if (playa) return playa === 2 ? SURFACES.hormigon : SURFACES.asfalto;
  const q = world.nearest(x, z, 12, lift);
  if (q.seg && q.d < q.w / 2 + 0.25) {
    const seg = q.seg;
    if (seg.dirt || q.kind === "track") {
      const biome = world.tile?.(x, z)?.biome?.id;
      if (RIPIO.has(biome)) return SURFACES.ripio;
      return q.kind === "track" ? SURFACES.tierra : SURFACES.tosca;
    }
    if (seg.sett) return SURFACES.adoquin;
    if (seg.concrete) return SURFACES.hormigon;
    return SURFACES.asfalto;
  }
  if (q.seg?.hard && q.d < q.w / 2 + 2.9 && onShoulder(q.seg, x, z, q.d - q.w / 2)) return SURFACES.asfalto;
  // Puente, rampa o autopista elevada: siempre la calzada.
  if (lift > 0.5) return SURFACES.asfalto;
  const base = world.height(x, z) + lift;
  if (world.curb && world.curb(x, z, base) > base + 0.04) return SURFACES.vereda;
  // Entre dos calzadas de la 9 de Julio, en las uniones y las ochavas: hay asfalto dibujado fuera del ancho de los tramos. Era tosca.
  if (q.seg && !q.seg.dirt && q.kind !== "track" && world.asfaltado?.(x, z)) return q.seg.sett ? SURFACES.adoquin : q.seg.concrete ? SURFACES.hormigon : SURFACES.asfalto;
  const cover = world.cover ? world.cover(x, z) : 0;
  if (cover === 60) return SURFACES.tierra;
  if (cover === 50) return SURFACES.tosca;
  return SURFACES.pasto;
}

// Banquina asfaltada de autopista: pave (world.js) deja en `seg.hard` el ancho de cada lado, por trozo de 6 m.
function onShoulder(seg, x, z, out) {
  const L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) || 1,
    dx = (seg[2] - seg[0]) / L,
    dz = (seg[3] - seg[1]) / L,
    px = x - seg[0],
    pz = z - seg[1];
  return out < (seg.hard[pz * dx - px * dz < 0 ? 0 : 1][Math.floor((px * dx + pz * dz) / 6)] || 0);
}

/** Chance de pozo por celda de 5,5 m en cada piso de tierra; el orden es el `tipo` que recibe el sombreador (world.js, tierraMat). */
export const POZOS = [["tierra", 0.24], ["tosca", 0.2], ["ripio", 0.1]];
const pozosDe = new Map(POZOS);
/**
 * Hondura (m) del pozo de una calle de tierra en (x, z), 0 si no hay. La misma cuenta que `crater` en el sombreador de la calle:
 * el pozo que se ve es el que se siente.
 */
export function crater(x, z, chance) {
  const i = Math.floor(x / 5.5),
    j = Math.floor(z / 5.5);
  if (hash2(i + 17, j + 5) >= chance) return 0;
  const cx = (i + 0.28 + 0.44 * hash2(i, j + 71)) * 5.5,
    cz = (j + 0.28 + 0.44 * hash2(i + 43, j)) * 5.5,
    r = 0.35 + 0.5 * hash2(i + 9, j + 29),
    d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r);
  return d2 >= 1 ? 0 : (0.03 + 0.045 * hash2(i + 61, j + 13)) * (1 - d2) ** 2;
}

// Hash sin seno (Dave Hoskins, "Hash without Sine"), en float de 32 bits como en la GPU: así un
// sombreador puede dibujar los mismos charcos (ver `puddle`).
const f = Math.fround;
const fract = (v) => f(v - Math.floor(v));
export function hash2(x, z) {
  let a = fract(f(x * f(0.1031))),
    b = fract(f(z * f(0.1031))),
    c = fract(f(x * f(0.1031)));
  const d = f(f(f(a * f(b + f(33.33))) + f(b * f(c + f(33.33)))) + f(c * f(a + f(33.33))));
  a = f(a + d);
  b = f(b + d);
  c = f(c + d);
  return fract(f(f(a + b) * c));
}
const smooth = (t) => t * t * (3 - 2 * t);
// Ruido de valor en [0, 1] (celdas de 1).
export function noise2(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(x - i),
    v = smooth(z - j);
  const a = hash2(i, j),
    b = hash2(i + 1, j),
    c = hash2(i, j + 1),
    d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Charco en (x, z): 0 a 1, con la misma forma que el `pud` de `wetFloor` (rain.js: dos ruidos de celdas
 * de 3,1 y 0,9 m, umbral 0,55-0,63, y nada hasta que el piso está bastante mojado). rain.js y post.js
 * usan el mismo hash que `hash2`: los charcos que se ven son los que frenan (surface.test.js lo controla).
 */
export function puddle(x, z, wet) {
  if (wet < 0.5) return 0;
  const n = noise2(x / 3.1, z / 3.1) * 0.65 + noise2(x / 0.9 + 5, z / 0.9 + 5) * 0.35;
  return step(0.55, 0.63, n) * step(0.5, 0.9, wet);
}

/** Aspereza del piso bajo la rueda (m, alrededor de 0): dos ruidos, uno del largo `wave` y otro de 0,45. */
export function roughness(s, x, z) {
  if (!s.rough) return 0;
  const w = s.wave,
    n = 0.65 * noise2(x / w, z / w) + 0.35 * noise2(x / (0.45 * w) + 7.3, z / (0.45 * w) + 1.1);
  const pozos = pozosDe.get(s.name);
  return s.rough * (2 * n - 1) - (pozos ? crater(x, z, pozos) : 0);
}

// La tierra y el asfalto se dibujan a la misma altura y la tierra va después: donde un acceso de tierra corre pegado a la ruta (el mirador
// del Correntoso, en los Siete Lagos) tapaba media calzada.
/** Si `r` comparte una punta con `seg` y se aleja para el otro lado: es la misma calle que cambia de piso, no una que corre a la par. */
function sigueDeFrente(seg, r) {
  for (const a of [0, 2])
    for (const b of [0, 2])
      if (Math.hypot(seg[a] - r[b], seg[a + 1] - r[b + 1]) < 1.5)
        return (seg[2 - a] - seg[a]) * (r[2 - b] - r[b]) + (seg[3 - a] - seg[a + 1]) * (r[3 - b] - r[b + 1]) < 0;
  return false;
}
/** Calzadas asfaltadas que corren a la par del tramo de tierra `seg` cerca de (x, z). Las que lo cruzan no: ahí está la esquina. */
export function asfaltoAlLado(seg, x, z, R, segments) {
  const out = [],
    L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) || 1,
    dx = (seg[2] - seg[0]) / L,
    dz = (seg[3] - seg[1]) / L,
    i = Math.floor(x / 32),
    j = Math.floor(z / 32);
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++)
      for (const r of segments.get(a + "," + b) || []) {
        if (r === seg || r.dirt || r.bridge || r.tunnel || r[5] === "track" || r[5] === "service" || out.includes(r)) continue;
        const l = Math.hypot(r[2] - r[0], r[3] - r[1]);
        if (l < 0.1 || Math.abs(dx * (r[2] - r[0]) + dz * (r[3] - r[1])) < 0.6 * l) continue;
        if (sigueDeFrente(seg, r)) continue;
        if (closest(x, z, r).d < r[4] / 2 + R) out.push(r);
      }
  return out;
}
/** De -h a h metros de costado (derecha positiva) en (x, z): el pedazo más ancho sin asfalto. [0, 0]: está todo tapado. */
export function libreDeAsfalto(lista, x, z, dx, dz, h) {
  const PASO = 0.25,
    N = Math.round((2 * h) / PASO);
  let mejor = [0, 0],
    desde = null;
  for (let k = 0; k <= N + 1; k++) {
    const o = -h + (2 * h * k) / N,
      libre = k <= N && !lista.some((r) => closest(x - o * dz, z + o * dx, r).d < r[4] / 2 - 0.1);
    if (libre) desde ??= o;
    else if (desde != null) {
      const hasta = o - (2 * h) / N;
      if (hasta - desde > mejor[1] - mejor[0]) mejor = [desde, hasta];
      desde = null;
    }
  }
  return mejor;
}
