// Desgaste de las paredes y los techos: humedad que sube de la vereda, chorreaduras, pintura descascarada, remiendos, hollín en las
// avenidas, óxido en la chapa, y lo que pone el clima (verdín en el Litoral, polvo en Cuyo y la Puna, salitre en la costa).
// No hay mallas, atributos ni programas nuevos: cada edificio lleva su marca (cuánto uso, semilla, avenida, altura del piso) sumada al
// color de sus vértices, que son floats (como la marca de ladrillo y la de chapa); walls.js la saca en el vértice. Sin three:
// desgaste.test.js. Ver README, "Desgaste".
import { pick } from "./regional.js";

const unit = (seed, salt) => pick(seed, salt, 100000) / 100000;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------------------------------------ clima
// [lat, lon, verdín, polvo, óxido] de 0 a 1: humedad del aire y lluvia, tierra suelta en el viento, y cuánto dura la chapa.
const PUNTOS = [
  [-27.37, -55.9, 1, 0.1, 0.8], [-25.6, -54.57, 1, 0.1, 0.8], [-27.47, -58.83, 0.85, 0.1, 0.75], [-26.18, -58.17, 0.8, 0.2, 0.7],
  [-29.7, -57.1, 0.75, 0.1, 0.65], [-31.65, -60.7, 0.6, 0.12, 0.6], [-32.95, -60.65, 0.5, 0.1, 0.55], [-34.6, -58.4, 0.45, 0.05, 0.55],
  [-38, -57.55, 0.5, 0, 0.75], [-36.6, -64.3, 0.12, 0.3, 0.35], [-31.42, -64.19, 0.22, 0.25, 0.35], [-26.83, -65.2, 0.7, 0.12, 0.55],
  [-24.79, -65.41, 0.45, 0.2, 0.4], [-23.2, -65.35, 0, 0.85, 0.2], [-22.1, -65.6, 0, 1, 0.2], [-27.78, -64.26, 0.1, 0.55, 0.35],
  [-29.41, -66.85, 0.03, 0.7, 0.25], [-31.54, -68.53, 0, 0.85, 0.2], [-32.89, -68.84, 0.03, 0.6, 0.22], [-34.62, -68.33, 0.02, 0.6, 0.22],
  [-38.95, -68.06, 0.02, 0.6, 0.3], [-41.13, -71.3, 0.65, 0.05, 0.5], [-45.86, -67.48, 0.02, 0.45, 0.65], [-49, -70, 0.05, 0.5, 0.45],
  [-54.8, -68.3, 0.4, 0.02, 0.6], [-24, -61.5, 0.2, 0.55, 0.45], [-34.6, -61, 0.35, 0.15, 0.45], [-41, -66, 0.02, 0.55, 0.4],
];
// La costa del mar, de San Clemente a Tierra del Fuego (el Río de la Plata es de agua dulce: ahí no hay salitre).
const COSTA = [
  [-36.33, -56.72], [-36.9, -56.68], [-37.45, -56.98], [-38, -57.53], [-38.28, -57.83], [-38.58, -58.7], [-38.85, -60.1], [-39, -61.35], [-39, -62.05],
  [-40.6, -62.2], [-41.05, -62.85], [-40.8, -65], [-42, -65.05], [-42.75, -65], [-43.3, -65], [-44.8, -65.7], [-45.86, -67.47], [-46.45, -67.5], [-47.75, -65.9],
  [-49.3, -67.7], [-50.1, -68.4], [-51.6, -69], [-52.6, -68.6], [-53.8, -67.7], [-54.8, -65.2],
];

/** Clima de un lugar para el sombreador: [verdín, polvo, salitre, óxido], de 0 a 1. Cambia suave: no hay corte al manejar. */
export function clima(lat, lon) {
  const kx = 111.2 * Math.cos((lat * Math.PI) / 180);
  let v = 0, p = 0, o = 0, total = 0;
  for (const [a, b, x, y, z] of PUNTOS) {
    const w = 1 / (((lat - a) * 111.2) ** 2 + ((lon - b) * kx) ** 2 + 900) ** 1.5;
    v += x * w, p += y * w, o += z * w, total += w;
  }
  let mar = Infinity;
  for (let k = 1; k < COSTA.length; k++) {
    const ax = (COSTA[k - 1][1] - lon) * kx, az = (COSTA[k - 1][0] - lat) * 111.2, dx = (COSTA[k][1] - COSTA[k - 1][1]) * kx, dz = (COSTA[k][0] - COSTA[k - 1][0]) * 111.2,
      t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / (dx * dx + dz * dz)));
    mar = Math.min(mar, Math.hypot(ax + dx * t, az + dz * t));
  }
  const sal = 1 - smooth(3, 22, mar);
  return [v / total, p / total, sal, Math.min(1, o / total + 0.35 * sal)];
}
/** Uniforme común a todas las paredes. */
export const wallClima = { value: [0.45, 0.05, 0, 0.5] };
let ultimo = null;
/** Clima de donde está el jugador; se vuelve a calcular cada 400 m (suburb.js `update`). */
export function mirarClima(ll, x, z) {
  if (!ll) return;
  const [lat, lon] = ll(x, z);
  if (ultimo && Math.abs(lat - ultimo[0]) + Math.abs(lon - ultimo[1]) < 0.004) return;
  ultimo = [lat, lon];
  wallClima.value = clima(lat, lon);
}

// ------------------------------------------------------------------------------------------------ cuánto uso
// Barrios viejos y ciudades de casas antiguas, con más; costa y cordillera, de casas de veraneo cuidadas, con menos.
const ESTILO = { capital: 0.5, rosario: 0.52, litoral: 0.5, cordoba: 0.46, pampeano: 0.5, noa: 0.48, quebrada: 0.62, calchaqui: 0.5, riojano: 0.52, gales: 0.42, nea: 0.52, misiones: 0.5, patagonia: 0.5, costa: 0.36, andino: 0.34, fueguino: 0.38, cuyo: 0.4, valle: 0.42, conurbano: 0.44 };
const AVENIDAS = new Set(["primary", "secondary", "trunk", "motorway"]);

/**
 * Uso de 0 (recién pintada) a 1 de un edificio. estilo: de regional.js; pisos; house: marcas de suburb.js (gated, box, station, villa).
 * Una de cada cuatro casas está pintada hace poco; las muy arruinadas son pocas.
 */
export function uso(house, seed, estilo, pisos) {
  const u = unit(seed, 201), v = unit(seed, 202);
  if (house.station) return 0.08;
  if (house.villa) return 0.35 + 0.5 * u;
  if (house.gated) return 0.18 * u;
  if (house.box) return 0.1 + 0.3 * u;
  if (house.church) return 0.2 + 0.35 * u;
  // Las torres nuevas, casi limpias; las de los 60 y 70, no.
  if (pisos >= 8) return v < 0.45 ? 0.12 * u : 0.2 + 0.4 * u;
  if (house.zone === "industrial") return 0.35 + 0.55 * u;
  if (v < 0.27) return 0.12 * u;
  return Math.min(1, (ESTILO[estilo] ?? 0.45) * (0.45 + 1.5 * u * u) + 0.08);
}

// Metros en que se repite la altura del piso (el clima y la semilla no dependen de ella) y su paso.
const VUELTA = 128, PASO = 8;
/** La marca que se suma al rojo y al azul lineales de los vértices: { r, b }. base: altura del piso; pelable: revoque pintado. */
export function marca({ uso, seed, avenida = false, pelable = true, base }) {
  const nivel = Math.max(0, Math.min(7, Math.round(uso * 7))),
    alto = Math.round((((base % VUELTA) + VUELTA) % VUELTA) * PASO) % (VUELTA * PASO);
  return { r: 8 * (1 + nivel + 8 * pick(seed, 203, 16) + 128 * (avenida ? 1 : 0) + 256 * (pelable ? 1 : 0)), b: 2 * alto };
}
/** Lo que hace el vértice, para las pruebas: color con marca → { uso, semilla, avenida, pelable, base, r, b }. */
export function leer(r, b) {
  const w = Math.floor(r / 8 + 1e-3) - 1, alto = Math.floor(b / 2 + 1e-3);
  if (w < 0) return { uso: null, r, b };
  return { uso: (w % 8) / 7, semilla: Math.floor(w / 8) % 16, avenida: Math.floor(w / 128) % 2 === 1, pelable: w >= 256, base: alto / PASO, r: r - 8 * (w + 1), b: b - 2 * alto };
}
const PELAN = new Set(["colonial", "italiano", "encalada"]);
/** Pone la marca de una casa en los lotes de triángulos: [paredes y techos] y [paredes regionales] (piedra, tabla y chapa no se descascaran). */
export function marcar(lotes, regionales, { house, seed, estilo, material, pisos, base, facing }) {
  const de = { uso: uso(house, seed, estilo, pisos), seed, base, avenida: !!facing?.some((r) => r && AVENIDAS.has(r[5])) },
    m = marca(de);
  for (const l of lotes) l.marca = m;
  if (regionales) regionales.marca = PELAN.has(material) ? m : marca({ ...de, pelable: false });
}

// ------------------------------------------------------------------------------------------------ sombreador
/** En el vértice, antes de leer cualquier otra marca del color. wallUso: uso (< 0 sin marca), semilla, piso, avenida + 2 si se descascara. */
export const USO_VERTICE = `
wallUso = vec4(-1., .37, 0., 0.);
#ifdef USE_COLOR
{
  float w = floor(vColor.r * .125 + .001);
  if (w > .5) {
    vColor.r -= 8. * w; w -= 1.;
    float alto = floor(vColor.b * .5 + .001);
    vColor.b -= 2. * alto;
    wallUso = vec4(mod(w, 8.) / 7., mod(floor(w / 8.), 16.) / 16., alto / ${PASO}., floor(w / 128.));
  }
}
#endif`;
export const USO_CABEZA = "#define WALL_USO\nuniform vec4 wallClima; flat varying vec4 wallUso;\n";
// c: color con el revoque; uv: metros sobre la pared; pl y big: el revoque a 1,6 y 9 m (media 1); raya: muestra estirada para abajo.
// Todo sale de las tres lecturas que la pared ya hacía. cuerpo: 0 en los vidrios; claro: 1 en el paño de pared, 0 en puertas y rejas.
export const DESGASTE_GLSL = `
vec3 desgaste(vec3 c, vec2 uv, float pl, float big, float raya, float near, float cuerpo, float claro) {
  bool suelto = wallUso.x < 0.; // sin marca: rejas, marcos, carteles
  float a = suelto ? .2 : wallUso.x, s = wallUso.y;
  float h = suelto ? wallPos.y - wallGround : mod(wallPos.y - wallUso.z + 8., ${VUELTA}.) - 8.;
  // Sol de años: la pintura pierde color. Vale a toda distancia, así de lejos no cambia el tono.
  float gris = dot(c, vec3(.3, .55, .15)), d = a * cuerpo;
  c = mix(c, vec3(gris), .3 * d) * (1. - .1 * d);

  float k = near * cuerpo;
  if (k > .02) {
    float g = (big - 1.) * 5.5, f = (pl - 1.) * 4., m = g + .5 * f;
    // Chorreaduras: nacen arriba de cada piso y se aclaran para abajo. Y un desagüe cada tantos metros: una mancha que baja entera.
    float chorro = clamp((raya - .47) * 4., 0., 1.) * max(0., 1. - fract(-h * .3333) * 1.15);
    float paso = 6. + 7. * s, q = uv.x / paso, r = fract(floor(q) * .618 + s * 97.);
    if (r < a * 1.1 - .12) {
      float dx = (fract(q) - .15 - .7 * fract(r * 7.3)) * paso + f * .03;
      chorro = max(chorro, max(0., 1. - dx * dx * 9.) * clamp(.8 + .2 * m, .4, 1.));
    }
    // Humedad que sube desde la vereda, con el borde irregular y su orla de sales.
    float t = h < -1.2 ? 9. : h / ((.35 + 1.5 * a * fract(s * 7.7 + .3)) * clamp(1. + .4 * g + .12 * f, .25, 2.2));
    float hum = clamp(2. - 2. * t, 0., 1.), orla = max(0., 1. - abs(t - 1.) * 4.);
    // Hollín de los colectivos en los primeros pisos de las avenidas.
    float hollin = fract(wallUso.w * .5) * 2. * clamp(1.2 - h * .05, 0., 1.) * (.35 + .65 * a);
    c *= 1. - k * vec3(.38, .4, .44) * min(1., chorro * (.25 + a) + hum * (.4 + .5 * a) + .7 * hollin);
    // Verdín: donde hay agua y no da el sol (las caras al sur).
    float verde = wallClima.x * k * (.4 + .6 * clamp(wallN.z, 0., 1.)) * max(hum * .8, chorro * (.35 + .6 * a));
    c = mix(c, vec3(.075, .1, .04) + c * .22, verde * .62);
    // Polvo (abajo, y un velo en el paño) y sales (la orla, y manchones donde hay mar): lo claro.
    float pol = wallClima.y * (.35 + .65 * claro) * (suelto ? .3 : 1.) * (.1 + .42 * clamp(1.1 - h * .55 + .3 * g, 0., 1.));
    float sal = claro * (.2 * a * orla + wallClima.z * (.12 + .36 * a) * clamp((m + .5 - h * .6) * .8, 0., 1.));
    c = mix(c, mix(vec3(.4, .31, .215), vec3(.5, .49, .46), sal / (pol + sal + .001)) * (.75 + .25 * pl), k * min(.75, pol + sal));
    // Portones, persianas y rejas (lo que no es paño ni vidrio): picados de óxido, sobre todo abajo.
    if (claro < .9 && a > .1)
      c = mix(c, vec3(.17, .08, .04) * (.7 + .3 * pl), (1. - claro) * k * a * wallClima.w * step(.35, h) * clamp((.7 * g + .6 * f + .9 - h * .7) * .6, 0., .8));
    // Lo muy oscuro no es pintura sobre revoque: el tanque negro de la terraza y el alero de Comodoro salian picados de puntos blancos.
    claro *= smoothstep(.05, .14, gris) * (1. - step(.5, -wallN.y));
    if (wallUso.w > 1.5 && a > .2 && claro > .01) {
      float px = distance(wallPos, cameraPosition) * .0012 + .001;
      // Remiendo: un paño de revoque sin pintar, o tapado con otra pintura.
      vec2 mp = vec2(uv.x / 6.3 + s * 5., h / 3.7), im = floor(mp);
      float rm = fract(dot(im, vec2(.754877, .569840)) + s * 61.);
      if (rm < .5 * a - .08) {
        float rm2 = fract(rm * 57.3);
        vec2 e = abs((fract(mp) - .3 - .4 * vec2(rm2, fract(rm2 * 13.7))) * vec2(6.3, 3.7) + .05 * f) - vec2(.35 + 1.1 * fract(rm2 * 5.1), .25 + .6 * fract(rm2 * 9.7));
        c = mix(c, rm2 < .6 ? vec3(.33, .315, .29) * (.6 + .4 * pl) : c * 1.17, clamp(.5 - max(e.x, e.y) / px, 0., 1.) * claro * k * .8);
      }
      // El grano fino, sólo de cerca: a 25 m cada grano era un puntito blanco de un píxel en el pretil (Chilecito).
      // Pintura descascarada: más cerca del piso; abajo aparece el revoque y, en lo más hondo, el ladrillo.
      float pel = g + .55 * f * clamp(1.25 - px * 28., 0., 1.) + max(0., 1.5 - h * .58) - mix(4.3, 1.75, a);
      if (pel > -.35) {
        float w = max(.1, px * 6.), adentro = clamp((pel - .75) / w, 0., 1.) * step(.42, fract(s * 3.3)), hy = h / .075;
        float junta = max(step(fract(hy), .2), step(fract(uv.x * 4. + .5 * floor(hy)), .06)) * clamp(1.4 - px * 40., 0., 1.);
        vec3 bajo = mix(vec3(.31, .285, .25) * (.55 + .45 * pl), mix(vec3(.27, .115, .07) * (.7 + .3 * pl), vec3(.34, .3, .25), junta), adentro);
        c = mix(c * (pel < 0. ? 1. - .3 * (1. + pel / .35) : .7), bajo, clamp(pel / w, 0., 1.) * claro * k);
      }
    }
  }
  return c;
}
`;
