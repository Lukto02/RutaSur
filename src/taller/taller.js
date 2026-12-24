// El edificio del taller: el mismo galpón por dentro; colores, techo, carteles y lo de afuera, según su ficha (taller-nombre.js).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SHED, LOT } from "./taller-lote.js";
import { NIGHT } from "../vehiculos/models.js";
import { PALETAS, TECHOS, fichaTaller } from "./taller-nombre.js";
export { Workshop, placeWorkshop } from "./taller-lote.js";
/** Los tubos del galpón a pleno (0 a 1): los prende garage.js con el auto adentro, también de día. */
export const tallerLuz = { value: 0 };

const LIME = 0xd5fa48;
// Los edificios ya armados, por paleta, techo y puerta: el auto de garage.js y las teselas los comparten.
const modelos = new Map();
let comunes;
const TABLILLAS = 18,
  tablilla = new T.BoxGeometry(5.7, 0.2, 0.06),
  chapa = new T.MeshLambertMaterial(),
  tono = new T.Color();

function sign(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  // Cartel con luz propia tenue: de día casi no se nota, de noche se lee.
  return new T.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28 });
}

function build(ficha) {
  const { muro: WALL, oscuro: DARK, filo: FILO } = PALETAS[ficha.paleta],
    techo = TECHOS[ficha.techo];
  const parts = [],
    glow = [],
    color = new T.Color();
  const add = (g, x, y, z, hex, list = parts) => {
    const geo = (g.index ? g.toNonIndexed() : g).translate(x, y, z),
      n = geo.attributes.position.count,
      col = new Float32Array(n * 3);
    color.set(hex);
    for (let i = 0; i < n; i++) color.toArray(col, i * 3);
    geo.setAttribute("color", new T.BufferAttribute(col, 3));
    geo.deleteAttribute("uv");
    list.push(geo);
  };
  // x, z: centro; y: base.
  const box = (x, y, z, w, h, d, hex, list) => add(new T.BoxGeometry(w, h, d), x, y + h / 2, z, hex, list);
  const { w, d, h, z: cz } = SHED,
    front = cz + d / 2,
    rear = cz - d / 2;
  // Piso del lote y del galpón, con la entrada pintada.
  box(0, -0.6, 0, LOT.w, 0.67, LOT.d, 0x9d9c97);
  box(0, 0.07, cz, w, 0.012, d, 0x6f7679);
  for (const s of [-1, 1]) box(-3.75 + s * 1.75, 0.072, 5, 0.12, 0.012, 7.4, 0xf0c132);
  box(-3.75, 0.072, 8.64, 3.62, 0.012, 0.12, 0xf0c132);
  // Paredes: zócalo oscuro abajo.
  const wall = (x, z, a, b) => {
    box(x, 0, z, a + 0.03, 1.1, b + 0.03, DARK);
    box(x, 1.1, z, a, h - 1.1, b, WALL);
  };
  wall(0, rear + 0.1, w, 0.2);
  for (const s of [-1, 1]) wall(s * (w / 2 - 0.1), cz, 0.2, d);
  wall(0, front - 0.15, 1.8, 0.3);
  for (const s of [-1, 1]) wall(s * 7.05, front - 0.15, 0.9, 0.3);
  // Dintel, franja del cartel, techo de chapa y canaleta.
  // Sobresale 2 cm: al ras de las paredes laterales, las dos caras se peleaban y salían rayitas.
  box(0, 3.7, front - 0.15, w + 0.04, h - 3.7, 0.34, DARK);
  box(0, 3.62, front + 0.03, w, 0.1, 0.12, FILO);
  box(0, h, cz, w + 0.5, 0.16, d + 0.5, 0x8d979c);
  for (let x = -w / 2; x <= w / 2; x += 0.6) box(x, h + 0.16, cz, 0.07, 0.05, d + 0.5, 0x7c868b);
  frente(techo, ficha, { add, box, w, d, h, cz, front, rear, WALL, DARK, FILO });
  // Boca derecha: persiana baja.
  for (let y = 0.1; y < 3.6; y += 0.2) box(3.75, y, front - 0.15 + (Math.round(y / 0.2) % 2 ? 0.015 : 0), 5.7, 0.2, 0.06, Math.round(y / 0.2) % 2 ? 0x9aa4a9 : 0x8b959a);
  // Boca izquierda: la persiana enrollada.
  add(new T.CylinderGeometry(0.2, 0.2, 5.7, 10).rotateZ(Math.PI / 2), -3.75, 3.5, front - 0.4, 0x9aa4a9);
  // Adentro: banco con herramientas, tablero, estanterías con gomas, elevador y tubos de luz.
  box(-3.75, 0, rear + 0.65, 4.8, 0.86, 0.75, 0x7d2a26);
  box(-3.75, 0.86, rear + 0.65, 4.9, 0.07, 0.8, 0xb7bcbd);
  box(-3.75, 1.35, rear + 0.24, 4.6, 1.35, 0.06, 0x2e5b78);
  for (let k = 0; k < 14; k++) box(-5.8 + k * 0.31, 1.62 + (k % 3) * 0.2, rear + 0.3, 0.05 + (k % 4) * 0.02, 0.35 + (k % 3) * 0.12, 0.04, k % 5 ? 0xc4c9ca : LIME);
  for (let k = 0; k < 4; k++) box(-5.4 + k * 0.6, 0.93, rear + 0.62, 0.34, 0.2 + (k % 2) * 0.12, 0.3, [0xc8332c, 0x30343a, 0xe0a51e, 0x3b6ea5][k]);
  const tyre = (x, y, z) => add(new T.TorusGeometry(0.24, 0.1, 7, 16).rotateX(Math.PI / 2), x, y, z, 0x1a1b1d);
  for (let k = 0; k < 3; k++) for (let y = 0; y < 5; y++) tyre(0.7 + k * 0.75, 0.2 + y * 0.2, rear + 0.6);
  for (const s of [-1, 1]) {
    box(4.4 + s * 1.5, 0.08, cz, 0.3, 3.1, 0.3, 0x2f6f9f);
    box(4.4 + s * 0.95, 0.35, cz, 0.9, 0.1, 0.14, 0x2f6f9f);
  }
  for (const x of [-5.2, -2.3, 3.75]) for (const z of [cz - 2, cz + 2]) box(x, h - 0.34, z, 0.16, 0.07, 2.4, 0xf4fbff, glow);
  // La pared de la izquierda, que es la que se ve detrás del auto en la escena del taller: guarda, estantería, gabinete y matafuego.
  for (const [x, z, a, b] of [[-w / 2 + 0.215, cz, 0.02, d - 0.5], [0, rear + 0.215, w - 0.5, 0.02]]) box(x, 1.1, z, a, 0.07, b, LIME);
  for (const z of [-3.62, -1.98]) for (const x of [-7.22, -6.88]) box(x, 0.08, z, 0.05, 2.1, 0.05, 0x3a434a);
  for (const y of [0.35, 0.95, 1.55, 2.12]) box(-7.05, y, -2.8, 0.42, 0.04, 1.7, 0x4a555d);
  const cosas = [0x8f3a31, 0x36536b, 0xb08a35, 0x30343a, 0x9a9d9b, 0x4a614b];
  for (let y = 0; y < 3; y++) for (let k = 0; k < 5; k++) if ((k * 3 + y * 5) % 7) box(-7.04, [0.39, 0.99, 1.59][y], -3.44 + k * 0.32, 0.26, 0.2 + ((k + 2 * y) % 3) * 0.09, 0.2 + ((k * y) % 2) * 0.06, cosas[(k + y * 2) % 6]);
  box(-7, 0.16, -5.5, 0.52, 0.94, 0.95, 0xa8262b);
  box(-7, 1.1, -5.5, 0.56, 0.04, 1, 0x22262a);
  for (let y = 0; y < 5; y++) box(-6.73, 0.24 + y * 0.17, -5.5, 0.03, 0.025, 0.72, 0xc4c9ca);
  for (const q of [-5.85, -5.15]) box(-7, 0.08, q, 0.4, 0.09, 0.08, 0x15181a);
  add(new T.CylinderGeometry(0.09, 0.09, 0.5, 12), -7.18, 1.6, -0.9, 0xc8221c);
  // Llantas y gomas colgadas, un afiche, el tablero eléctrico y su caño: la pared larga estaba pelada.
  for (const z of [-7.9, -7.15]) {
    add(new T.TorusGeometry(0.24, 0.085, 8, 20).rotateY(Math.PI / 2), -w / 2 + 0.31, 2.55, z, 0x1a1b1d);
    add(new T.TorusGeometry(0.165, 0.022, 6, 20).rotateY(Math.PI / 2), -w / 2 + 0.33, 2.55, z, 0x9da3a6);
    for (let k = 0; k < 5; k++) add(new T.BoxGeometry(0.03, 0.17, 0.035).translate(0, 0.085, 0).rotateX((k * 2 * Math.PI) / 5), -w / 2 + 0.32, 2.55, z, 0x9da3a6);
  }
  box(-w / 2 + 0.26, 1.55, -0.35, 0.12, 0.5, 0.36, 0x7e868a);
  box(-w / 2 + 0.23, 2.05, -0.35, 0.04, h - 2.05, 0.04, 0x9aa1a4);
  box(-w / 2 + 0.33, 1.72, -0.35, 0.02, 0.12, 0.05, 0x1b1d1f);
  // Compresor, contra el fondo a la derecha, y el lugar del auto marcado en el piso.
  add(new T.CylinderGeometry(0.28, 0.28, 1.1, 16).rotateZ(Math.PI / 2), 5.6, 0.52, rear + 0.6, 0x2f6f9f);
  box(5.6, 0.8, rear + 0.6, 0.5, 0.36, 0.36, 0x22262a);
  for (const s of [-1, 1]) box(-3.75 + s * 1.62, 0.078, -4.4, 0.07, 0.01, 6.2, 0xe3e6e2);
  for (const z of [-7.5, -1.3]) box(-3.75, 0.078, z, 3.31, 0.01, 0.07, 0xe3e6e2);
  // Afuera: pila de gomas y tambores contra la persiana, y el pie del cartel de la vereda.
  if (ficha.afuera !== 1) for (const [x, z, n] of [[7.3, 1.35, 5], [6.65, 1.3, 3]]) for (let y = 0; y < n; y++) tyre(x, 0.18 + y * 0.2, z);
  if (ficha.afuera !== 2) for (const x of [1.2, 1.85]) add(new T.CylinderGeometry(0.29, 0.29, 0.88, 14), x, 0.51, 0.95, x < 1.5 ? 0x2b5d8a : 0xa8322b);
  if (ficha.afuera) {
    // Un banco de madera contra la persiana, y un motor viejo sobre un taco.
    const b = ficha.afuera === 1 ? 6.4 : 1.7;
    box(b, 0.47, 0.9, 1.5, 0.06, 0.36, 0x7a5a3a);
    for (const q of [-0.6, 0.6]) box(b + q, 0.07, 0.9, 0.07, 0.4, 0.3, 0x5e452d);
    const m = ficha.afuera === 1 ? 4.9 : 4.6;
    box(m, 0.07, 0.95, 0.7, 0.14, 0.5, 0x6b5238);
    box(m, 0.21, 0.95, 0.52, 0.36, 0.36, 0x4b5054);
    box(m, 0.57, 0.95, 0.46, 0.13, 0.22, 0x7d2a26);
    add(new T.CylinderGeometry(0.13, 0.13, 0.05, 14).rotateZ(Math.PI / 2), m + 0.29, 0.36, 0.95, 0x2c2f31);
  }
  add(new T.CylinderGeometry(0.07, 0.09, 5.4, 8), 7.7, 2.7, 9.6, DARK);
  box(7.7, 5.2, 9.6, 0.24, 1.5, 1.9, DARK);

  const solid = mergeGeometries(parts);
  const lamps = mergeGeometries(glow);
  comunes ??= comun(rear, front, w, d, h, cz);
  const { paint, light, mural } = comunes;
  const signs = [[new T.PlaneGeometry(4.5, 0.84).rotateY(Math.PI / 2).translate(-w / 2 + 0.23, 2.72, cz - 0.5), mural]];
  // Elevador de la boca izquierda (garage.js): dos rieles al ras del piso que suben sobre cuatro pistones.
  const rieles = [],
    piston = [];
  for (const s of [-1, 1]) {
    box(-3.75 + s * 0.52, 0.03, LUGAR_V, 0.4, 0.07, 2.1, 0x2f6f9f, rieles);
    for (const e of [-1, 1]) {
      box(-3.75 + s * 0.52, 0.1, LUGAR_V + e * 0.86, 0.34, 0.05, 0.26, 0x22262a, rieles);
      add(new T.CylinderGeometry(0.045, 0.045, 1, 10), -3.75 + s * 0.52, 0.5, LUGAR_V + e * 0.7, 0xb9c0c3, piston);
    }
  }
  elevador = [mergeGeometries(rieles), mergeGeometries(piston), paint];
  return [[solid, paint, true], [lamps, light, false], ...signs.map(([g, m]) => [g, m, false])];
}
let elevador;
const LUGAR_V = -4.4;

/** Materiales y mural de adentro: los mismos en todos. */
function comun(rear, front, w, d, h, cz) {
  const mural = sign(1024, 192, (g, W, H) => {
    g.fillStyle = "#1d262c";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#d5fa48";
    for (const x of [40, 92, 144]) {
      g.beginPath();
      for (const [a, b] of [[x, 150], [x + 62, 42], [x + 96, 42], [x + 34, 150]]) g.lineTo(a, b);
      g.fill();
    }
    g.font = "italic 900 104px Arial";
    g.textBaseline = "middle";
    g.fillStyle = "#f2f3f2";
    g.fillText("RUTA", 290, H / 2 + 6);
    g.fillStyle = "#d5fa48";
    g.fillText("SUR", 620, H / 2 + 6);
  });
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  // Los tubos alumbran el galpón y se escapa luz por la boca, sin una luz de verdad (cada una se paga en todos los
  // materiales): lo de adentro brilla con su propio color, más de noche.
  const f = (x) => x.toFixed(3);
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.tallerNoche = NIGHT;
    shader.uniforms.tallerLuz = tallerLuz;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTaller;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTaller = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vTaller;
uniform float tallerNoche, tallerLuz;
float azarT(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ruidoT(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azarT(i),azarT(i+vec2(1,0)),f.x),mix(azarT(i+vec2(0,1)),azarT(i+vec2(1,1)),f.x),f.y); }
float rayaT(float x,float ancho,float px){ return (1.-smoothstep(ancho,ancho+px,abs(x)))*min(1.,ancho*3./px); }`)
      // Adentro, un piso y paredes usados: juntas y manchas en el cemento, huellas de goma en el lugar del auto, bloques y mugre arriba del zócalo, y el
      // rincón más oscuro. Todo era de un solo color, como una maqueta.
      .replace("#include <color_fragment>", `#include <color_fragment>
  if (abs(vTaller.x) < ${f(w / 2 - 0.17)} && vTaller.z > ${f(rear + 0.17)} && vTaller.z < ${f(front - 0.02)}) {
    float borde = min(${f(w / 2 - 0.2)} - abs(vTaller.x), vTaller.z - ${f(rear + 0.2)}), px = max(.0005, length(fwidth(vTaller)));
    if (vTaller.y < .1) {
      vec2 p = vTaller.xz;
      float n = ruidoT(p * 1.3) * .5 + ruidoT(p * 4.1) * .3 + ruidoT(p * 13.) * .2, k = .86 + .26 * n;
      k *= 1. - .35 * max(rayaT(mod(p.x + 1.25, 2.5) - 1.25, .006, px), rayaT(mod(p.y + .4, 2.5) - 1.25, .006, px));
      // Aceite: unas pocas manchas, la más grande debajo del motor.
      float ac = smoothstep(.16, .0, length((p - vec2(-3.6, -5.5)) * vec2(.8, 1.)) - .3 * ruidoT(p * 5.) - .06) + .8 * smoothstep(.12, 0., length(p - vec2(-3.45, -2.6)) - .18 * ruidoT(p * 7. + 3.)) + .8 * smoothstep(.1, 0., length(p - vec2(3.4, -4.1)) - .3 * ruidoT(p * 4. + 9.));
      float goma = smoothstep(.13, .07, abs(abs(p.x + 3.75) - .72)) * smoothstep(-6., -3.2, p.y) * (.4 + .6 * ruidoT(p * vec2(30., 1.5)));
      diffuseColor.rgb *= k * (1. - .5 * min(1., ac)) * (1. - .2 * goma) * (1. - .4 * exp(-borde * 3.5));
    } else if (borde < .06 && vTaller.y > 1.17) {
      float u = abs(vTaller.x) > ${f(w / 2 - 0.26)} ? vTaller.z : vTaller.x, fila = floor(vTaller.y / .2);
      float junta = max(rayaT(mod(vTaller.y + .1, .2) - .1, .004, px), rayaT(mod(u + .2 * mod(fila, 2.) + .2, .4) - .2, .004, px));
      float sucio = (.35 + .65 * ruidoT(vec2(u * 2.2, vTaller.y * .8))) * smoothstep(2.6, 1.1, vTaller.y);
      diffuseColor.rgb *= (1. - .16 * junta) * (1. - .2 * sucio) * (.95 + .08 * ruidoT(vec2(u, vTaller.y) * 3.)) * (1. - .22 * smoothstep(${f(h - 1.1)}, ${f(h)}, vTaller.y));
    } else if (borde < .06) diffuseColor.rgb *= 1. + .5 * ruidoT(vec2(vTaller.x + vTaller.z, vTaller.y) * 5.) * smoothstep(.5, 0., vTaller.y);
  }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float adentro = step(abs(vTaller.x), ${f(w / 2 - 0.17)}) * step(${f(rear + 0.17)}, vTaller.z) * step(vTaller.z, ${f(front - 0.02)}) * step(vTaller.y, ${f(h + 0.01)});
        float afuera = step(vTaller.y, 0.1) * step(${f(front - 0.02)}, vTaller.z) * exp(-(vTaller.z - ${f(front)}) / 2.6) * smoothstep(5.2, 2.0, abs(vTaller.x + 3.75));
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.92, 0.98, 1.0) * (0.1 + 0.36 * tallerNoche + tallerLuz * (0.2 - 0.33 * tallerNoche)) * max(adentro, 0.7 * afuera);`);
  };
  paint.customProgramCacheKey = () => "taller";
  const light = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xeaf6ff, emissiveIntensity: 1.1 });
  return { paint, light, mural };
}

/** Lo que se ve desde la calle por encima del dintel: parapeto, techo a dos aguas o galpón curvo, columnas y tanque de agua. */
function frente(techo, ficha, { add, box, w, d, h, cz, front, rear, WALL, DARK, FILO }) {
  const CHAPA = 0x9aa3a6;
  if (techo === "parapeto") {
    box(0, h + 0.1, front - 0.12, w + 0.1, 0.55, 0.3, WALL);
    box(0, h + 0.65, front - 0.12, w * 0.56, 0.6, 0.3, WALL);
    box(0, h + 0.65, front - 0.12, w + 0.2, 0.08, 0.4, FILO);
    box(0, h + 1.25, front - 0.12, w * 0.56 + 0.12, 0.09, 0.4, FILO);
  } else if (techo === "aguas" || techo === "curvo") {
    const alto = techo === "aguas" ? 1.75 : 2.3,
      n = techo === "aguas" ? 2 : 14,
      R = w / 2 + 0.3,
      arco = (r, a) => Array.from({ length: n + 1 }, (_, k) => {
        const q = -1 + (2 * k) / n;
        return new T.Vector2(q * r, techo === "aguas" ? a * (1 - Math.abs(q)) : a * Math.sqrt(Math.max(0, 1 - q * q)));
      });
    const fuera = arco(R, alto),
      dentro = arco(R - 0.14, alto - 0.12);
    const extrude = (pts, largo, z, hex) => add(new T.ExtrudeGeometry(new T.Shape(pts), { depth: largo, bevelEnabled: false }), 0, h + 0.1, z, hex);
    extrude([...fuera, ...dentro.slice().reverse()], d + 0.5, rear - 0.25, CHAPA);
    extrude(dentro, 0.12, front - 0.2, WALL);
    extrude(dentro, 0.12, rear + 0.1, WALL);
    // Respiradero en el tímpano.
    for (let y = 0; y < 4; y++) box(0, h + 0.45 + y * 0.17, front - 0.03, 1.1 - (techo === "aguas" ? y * 0.12 : 0), 0.07, 0.1, DARK);
  }
  // Muro de ladrillo: columnas y encadenado de hormigón a los costados.
  if (WALL === 0x9a583f) for (const s of [-1, 1]) {
    for (let z = rear + 0.2; z <= front; z += (d - 0.4) / 3) box(s * (w / 2 + 0.03), 0, z, 0.12, h, 0.28, 0xa9a59b);
    box(s * (w / 2 + 0.03), 2.6, cz, 0.12, 0.2, d, 0xa9a59b);
  }
  // Tanque de agua en su torrecita, contra el fondo.
  if (ficha.tanque && (techo === "plano" || techo === "parapeto")) {
    for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) box(5 + a, h + 0.16, rear + 1.5 + b, 0.08, 1.1, 0.08, 0x6d7375);
    box(5, h + 1.26, rear + 1.5, 1.2, 0.08, 1.2, 0x83898b);
    add(new T.CylinderGeometry(0.52, 0.52, 1.05, 18), 5, h + 1.87, rear + 1.5, ficha.paleta % 2 ? 0x3f79a8 : 0xc9cbc8);
    add(new T.CylinderGeometry(0.2, 0.52, 0.2, 18), 5, h + 2.49, rear + 1.5, ficha.paleta % 2 ? 0x3f79a8 : 0xc9cbc8);
  }
}

/** Frente, poste y persiana pintada del taller, en una sola textura de 1024 × 256. */
function carteles(ficha) {
  const p = PALETAS[ficha.paleta],
    letra = ficha.paleta % 3 === 1 ? "Georgia, serif" : "Arial",
    peso = ficha.paleta % 2 ? "900" : "italic 900";
  const mat = sign(1024, 256, (g) => {
    const texto = (t, x, y, alto, ancho, color, f = peso) => {
      g.fillStyle = color;
      g.font = `${f} ${alto}px ${letra}`;
      g.fillText(t, x, y, ancho);
      return Math.min(ancho, g.measureText(t).width);
    };
    g.textBaseline = "middle";
    // Frente: 1024 × 104.
    g.fillStyle = p.cartel;
    g.fillRect(0, 0, 1024, 104);
    const n = texto(ficha.nombre.toUpperCase(), 28, 56, 78, 640, p.letra);
    texto(ficha.rubros[0], 28 + n + 34, 34, 32, 1024 - n - 86, p.chica, "700");
    texto(ficha.rubros[1], 28 + n + 34, 74, 32, 1024 - n - 86, p.chica, "700");
    // Poste: 200 × 150, abajo a la izquierda.
    g.fillStyle = p.letra;
    g.fillRect(0, 106, 200, 150);
    g.textAlign = "center";
    const [uno, ...resto] = ficha.nombre.toUpperCase().split(" ");
    texto(uno === "LO" ? "TALLER" : uno, 100, 140, 34, 184, p.cartel);
    texto(resto.join(" "), 100, 182, 44, 184, p.cartel);
    texto("DESDE " + ficha.desde, 100, 230, 22, 184, p.cartel, "700");
    // Persiana de la derecha: pintada sobre la chapa, sin fondo.
    g.clearRect(204, 106, 820, 150);
    if (ficha.persiana) texto(ficha.persiana, 614, 182, 96, 780, ficha.paleta % 2 ? "#9b2a20" : "#22333f");
  });
  mat.transparent = true; // con recorte a secas la pintura de la persiana salía dentada
  mat.alphaTest = 0.03; mat.userData.local = true; // world.js destroy suelta la textura
  return mat;
}
const recorte = (geo, x, y, w, h) => {
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + uv.getX(k) * w) / 1024, 1 - (y + (1 - uv.getY(k)) * h) / 256);
  return geo;
};
let planos;

/** El taller de `site` puesto en `group`. Las geometrías se comparten entre teselas (userData.shared). */
export function buildWorkshop(site, group, elevation) {
  const ficha = site.ficha || fichaTaller(0),
    clave = [ficha.paleta, ficha.techo, ficha.tanque, ficha.afuera].join();
  if (!modelos.has(clave)) modelos.set(clave, build(ficha));
  const model = modelos.get(clave);
  const root = new T.Group();
  root.name = "Taller";
  root.position.set(site.x, elevation, site.z);
  root.rotation.y = -site.angle;
  for (const [geometry, material, shadow] of model) {
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.userData.shared = true;
    root.add(mesh);
  }
  // Los carteles son de este taller: se sueltan con la tesela.
  const front = SHED.z + SHED.d / 2;
  planos ??= mergeGeometries([
    recorte(new T.PlaneGeometry(13.4, 1.36), 0, 0, 1024, 104).translate(0, 4.46, front + 0.04),
    recorte(new T.PlaneGeometry(1.84, 1.44), 1, 107, 198, 148).rotateY(Math.PI / 2).translate(7.83, 5.95, 9.6),
    recorte(new T.PlaneGeometry(1.84, 1.44), 1, 107, 198, 148).rotateY(-Math.PI / 2).translate(7.57, 5.95, 9.6),
    recorte(new T.PlaneGeometry(5.2, 0.95), 204, 106, 820, 150).translate(3.75, 2.1, front - 0.09),
  ]);
  root.add(new T.Mesh(planos.clone(), carteles(ficha)));
  // La persiana de la boca izquierda: sube y se enrolla; las tablillas que pasan el dintel no se dibujan.
  const hoja = new T.InstancedMesh(tablilla, chapa, TABLILLAS),
    m4 = new T.Matrix4();
  for (let k = 0; k < TABLILLAS; k++) {
    hoja.setMatrixAt(k, m4.makeTranslation(-3.75, 0.17 + k * 0.2, SHED.z + SHED.d / 2 - 0.15 + (k % 2 ? 0.015 : 0)));
    hoja.setColorAt(k, tono.set(k % 2 ? 0x9aa4a9 : 0x8b959a));
  }
  hoja.frustumCulled = false; // la esfera quedaría corrida al subir
  hoja.castShadow = true;
  hoja.userData.shared = true;
  root.add(hoja);
  root.puerta = (k) => {
    const s = k * k * (3 - 2 * k) * TABLILLAS * 0.2;
    hoja.position.y = s;
    hoja.count = Math.max(0, Math.ceil(TABLILLAS - s / 0.2));
    hoja.visible = hoja.count > 0;
  };
  root.puerta(site.puerta || 0);
  // Subido lo que el auto (m). En el piso no se dibujan los pistones.
  const [rieles, pistones] = elevador.slice(0, 2).map((g) => new T.Mesh(g, elevador[2]));
  for (const o of [rieles, pistones]) {
    o.userData.shared = true;
    o.receiveShadow = true;
    root.add(o);
  }
  root.elevador = (y) => {
    rieles.position.y = y;
    pistones.scale.y = Math.max(0.03, y + 0.05);
    pistones.visible = y > 0.02;
  };
  root.elevador(0);
  group.add(root);
  return root;
}
