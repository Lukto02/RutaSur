// Las ópticas del auto propio, en todas las calidades: lo que hay detrás del plástico se calcula en cada píxel (la taza, la lámpara, el fondo),
// siguiendo la mirada hacia adentro, y lo ilumina el material de siempre. Una malla lisa parecía una calcomanía; así no suma ni un triángulo.
// Todo en los ejes del auto (metros, trompa a -z), con x sin signo: los dos lados son iguales. Rectángulos: [x0, x1, y0, y1].
import * as T from "three";
import { suma } from "./garaje.js";

const NADA = [9, 9, 9, 9];
/**
 * tazas: [x, y, radio x, radio y], hasta tres. fondo: lo que se ve alrededor (0 negro, 1 espejado y con el vidrio estriado, 1.25 plateado y con el vidrio liso, 2 guía de luz diurna,
 * 3 el dibujo de la textura, 4 faro rectangular de vidrio estriado: el reflector apenas se adivina y `tazas` es el rectángulo; 5 igual, con el
 * guiño de adelante transparente). guino, atras y marcha: dónde están el guiño de adelante, el de atrás y la marcha atrás. foco: la lámpara roja de atrás.
 * suma: [x0, x1, y0, y1] de lo que el modelo trae suelto adentro de la óptica de atrás y va con ella. alto: desde qué altura una luz roja es la tercera de freno.
 */
export const OPTICAS = {
  gol: { tazas: [[0.578, 0.708, 0.062, 0.062], [0.668, 0.732, 0.046, 0.046], [0.668, 0.419, 0.034, 0.03]], fondo: 0, guino: [0.715, 0.8, 0.6, 0.82], atras: [0.5, 0.8, 0.745, 0.79], marcha: [0.5, 0.605, 0.79, 0.835], foco: [0.67, 0.855, 0.1, 0.05], alto: 1.2 },
  p208: { tazas: [[0.545, 0.738, 0.05, 0.04]], fondo: 2, guino: [0.6, 0.71, 0.69, 0.82], atras: [0.645, 0.7, 0.9, 1], marcha: [0.5, 0.57, 0.9, 0.932], foco: [0.61, 0.95, 0.1, 0.05] },
  r12: { tazas: [[0.567, 0.688, 0.122, 0.07]], fondo: 1, guino: [0.572, 0.67, 0.5, 0.59], atras: [0.64, 0.71, 0.56, 0.69], marcha: [0.55, 0.68, 0.47, 0.545], foco: [0.6, 0.625, 0.08, 0.04], suma: [0.53, 0.58, 0.61, 0.655] },
  corolla: { tazas: [[0.585, 0.616, 0.07, 0.047], [0.44, 0.612, 0.05, 0.038]], fondo: 3, guino: [0.56, 0.76, 0.42, 0.486], atras: [0.6, 0.75, 0.64, 0.732], marcha: [0.505, 0.6, 0.7, 0.75], foco: [0.58, 0.775, 0.13, 0.04] },
  hilux: { tazas: [[0.547, 0.903, 0.09, 0.066]], fondo: 1, guino: [0.66, 0.75, 0.81, 0.99], atras: [0.64, 0.78, 0.983, 1.08], marcha: [0.64, 0.78, 0.903, 0.982], foco: [0.71, 0.85, 0.05, 0.05] },
  p504: { tazas: [[0.565, 0.742, 0.14, 0.076]], fondo: 1, guino: [0.4, 0.567, 0.59, 0.64], atras: [0.56, 0.74, 0.816, 0.924], marcha: [0.56, 0.74, 0.924, 0.99], foco: [0.65, 0.755, 0.06, 0.05] },
  furgon: { tazas: [[0.515, 0.845, 0.075, 0.075], [0.645, 0.865, 0.062, 0.062], [0.587, 0.411, 0.032, 0.036]], fondo: 0, guino: [0.69, 0.8, 0.72, 1], atras: [0.61, 0.77, 1.33, 1.54], marcha: [0.61, 0.77, 1.1, 1.33], foco: [0.69, 1.0, 0.05, 0.09], alto: 1.65 },
  // Sólo del tránsito.
  ka: { tazas: [[0.525, 0.66, 0.072, 0.06], [0.625, 0.735, 0.05, 0.05], [0.635, 0.44, 0.045, 0.042]], fondo: 1, guino: [0.665, 0.8, 0.74, 0.84], atras: [0.45, 0.73, 0.95, 1.0], marcha: [0.45, 0.73, 0.9, 0.95], foco: [0.58, 0.86, 0.1, 0.05], alto: 1.2 },
  o405: { tazas: [[0.795, 0.715, 0.088, 0.088], [0.965, 0.715, 0.07, 0.07]], fondo: 1, guino: [1.04, 1.08, 0.6, 0.83], atras: [0.92, 1.08, 1.07, 1.24], marcha: [0.92, 1.08, 0.96, 1.07], foco: [1, 0.84, 0.07, 0.08] },
};
suma(OPTICAS, "opticas");

/** Una sola cuenta para todo: el auto propio es uno. luces: guiño izquierdo, derecho, marcha atrás y luz diurna (0 a 1). */
export const OPTICA = {
  tazas: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] },
  fondoO: { value: 1 },
  altoO: { value: 9 },
  guinoD: { value: new T.Vector4() },
  guinoT: { value: new T.Vector4() },
  marchaT: { value: new T.Vector4() },
  focoT: { value: new T.Vector4() },
  luces: { value: new T.Vector4() },
  // Con la cámara de adentro: medio ancho, cintura, y desde y hasta qué z va la cabina (car.js). En cero, apagado.
  cabinaO: { value: new T.Vector4() },
};
/** La chapa que rodea la cabina `c` (cabinaDe, con la trompa a +z), en los ejes del auto propio; sin `c`, nada. Los espejos quedan afuera. */
export const rodeaCabina = (c) => (c ? [c.ancho + 0.12, c.cintura, -c.zf - 0.06, -c.zr] : [0, 0, 0, 0]);
export function opticasDe(nombre, U = OPTICA) {
  const o = OPTICAS[nombre];
  U.tazas.value.forEach((v, i) => v.fromArray(o?.tazas[i] || [0, 0, 0, 0]));
  U.fondoO.value = o?.fondo ?? 1;
  U.altoO.value = o?.alto ?? 9;
  U.guinoD.value.fromArray(o?.guino || NADA);
  U.guinoT.value.fromArray(o?.atras || NADA);
  U.marchaT.value.fromArray(o?.marcha || NADA);
  U.focoT.value.fromArray(o?.foco || [0, 0, 1, 1]);
  return U;
}
/** Los uniforms de un modelo del tránsito (cada uno los suyos: hay muchos a la vez). conO: 1 si tiene medidas en OPTICAS. */
export function opticasLejos(nombre) {
  const U = Object.fromEntries(Object.entries(OPTICA).map(([k, { value: v }]) => [k, { value: Array.isArray(v) ? v.map((q) => q.clone()) : v.clone?.() ?? v }]));
  U.conO = { value: OPTICAS[nombre] ? 1 : nombre === "camion" ? -1 : 0 };
  return opticasDe(nombre, U);
}

/** El guiño se pone solo al doblar despacio, con el volante bien girado un rato, y se apaga al enderezar. */
export class Luces {
  constructor() {
    Object.assign(this, { lado: 0, cuenta: 0, t: 0 });
  }
  /** balizas: las dos a la vez, puestas a mano o solas (frenada de emergencia, choque). */
  anda(dt, { giro = 0, v = 0, patina = false, atras = false, noche = 0, guino = null, balizas = false }) {
    const lado = Math.abs(giro) > 0.55 && !patina && v > 1 && v < 13 ? Math.sign(giro) : 0;
    // Derrapando o con el freno de mano, el volante va y viene: ahí no es una maniobra y se corta en el acto.
    if (patina) this.lado = this.cuenta = 0;
    if (this.lado) this.cuenta = Math.abs(giro) < 0.15 || lado === -this.lado ? this.cuenta + dt : 0;
    else this.cuenta = lado ? this.cuenta + dt : 0;
    if (this.cuenta > (this.lado ? 0.6 : 0.35)) (this.lado = this.lado ? 0 : lado), (this.cuenta = this.t = 0);
    this.t += dt;
    // guino: puesto a mano (la vitrina de survey/).
    const k = guino ?? (this.t % 0.72 < 0.4 ? (balizas ? 2 : this.lado) : 0);
    this.k = k; // las flechas del tablero (interior.js)
    OPTICA.luces.value.set(k === 2 || k < 0 ? 1 : 0, k > 0 ? 1 : 0, atras ? 1 : 0, noche > 0.5 ? 0.45 : 1);
  }
}

export const OPTICA_VERT = {
  pars: "varying vec3 vPo, vDo;\n",
  main: "  vPo = position;\n  vDo = position - transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz);\n",
};
export const OPTICA_PARS = `
uniform vec4 tazas[3], guinoD, guinoT, marchaT, focoT, luces;
uniform float fondoO, altoO;
varying vec3 vPo, vDo;
bool enO(vec2 p, vec4 r){ return p.x > r.x && p.x < r.y && p.y > r.z && p.y < r.w; }
// La lámpara en el medio de un rectángulo: más fuerte ahí, con las celdas del plástico.
float luzO(vec2 p, vec4 r, float fino){
  vec2 q = (p - 0.5 * (r.xz + r.yw)) / (r.yw - r.xz);
  return (0.35 + 1.5 * exp(-7.0 * dot(q, q))) * (1.0 - 0.3 * fino * step(0.42, abs(fract(p.x * 90.0) - 0.5)));
}
`;
// Adentro de la chapa (models.js), después de la normal. vFaro: el atributo head, sin la noche.
export const OPTICA_CHAPA = `
  float lampO = 1.0, capaO = 0.0;
  {
    vec2 pO = vec2(abs(vPo.x), vPo.y);
    float ladoO = vPo.x < 0.0 ? luces.x : luces.y, sO = vPo.x < 0.0 ? -1.0 : 1.0,
      fino = 1.0 - smoothstep(0.0012, 0.005, length(fwidth(vPo)));
    bool delanteO = vPo.z < 0.0, puntaO = abs(vPo.z) > 1.4 && vTint < 0.5;
    vec4 gO = delanteO ? guinoD : guinoT;
    if (vFaro > 0.5) {
      vec3 dO = normalize(vDo);
      vec2 par = vec2(dO.x * sO, dO.y) / max(dO.z, 0.3), v = vec2(0.0);
      float cual = 1e3;
      for (int i = 0; i < 3; i++) {
        vec4 b = tazas[i];
        if (b.z <= 0.0) continue;
        vec2 u = (pO - b.xy) / b.zw;
        if (dot(u, u) > min(cual, 1.0)) continue;
        cual = dot(u, u);
        // Dónde corta la mirada a la taza (un paraboloide): dos pasos alcanzan.
        vec2 h = par * 0.8 * min(b.z, b.w) / b.zw;
        v = u + h * (1.0 - cual);
        v = u + h * max(0.0, 1.0 - dot(v, v));
      }
      capaO = 1.0;
      vec3 nO = vec3(0.0, 0.0, -1.0);
      if (fondoO > 3.5) {
        // Las estrías paradas del vidrio reparten lo de atrás: claro y parejo, con el reflector y la lámpara apenas marcados.
        vec2 u = (pO - tazas[0].xy) / tazas[0].zw, w = u + par * vec2(0.25, 0.4);
        float estria = fino * sin(pO.x * 800.0), d = dot(w, w), r = length(w * vec2(1.0, 0.8)), foco = smoothstep(0.2, 0.15, length(w * tazas[0].zw) / tazas[0].w);
        cual = 2.0;
        // El reflector plateado, hondo, detrás del vidrio: brilla en el medio y se apaga contra la caja. Su canto se ve como un filete oscuro
        // corrido por la mirada: sin él, el faro era una mancha sin borde.
        vec2 bO = abs(u + par * vec2(0.1, 0.16));
        float canto = smoothstep(0.8, 0.86, max(bO.x * 1.04, bO.y)) * (1.0 - 0.45 * smoothstep(0.9, 0.95, max(bO.x * 1.04, bO.y)));
        nO.xy = vec2(0.3 * estria - 0.5 * w.x, -0.55 * w.y);
        diffuseColor.rgb = vec3(0.74, 0.765, 0.78) * (0.95 + 0.09 * estria) * (1.0 - 0.72 * foco) * (1.0 - 0.3 * smoothstep(0.7, 1.15, r)) * (1.0 - 0.72 * canto);
        metalnessFactor = 0.72 * (1.0 - foco);
        roughnessFactor = 0.17;
        lampO = (0.1 + 0.55 * exp(-d * 1.8) + 2.6 * exp(-d * 13.0)) * (1.0 + 0.25 * estria);
      } else if (cual < 1.0) {
        float r = length(v), foco = smoothstep(0.27, 0.23, r), aro = smoothstep(0.86, 0.93, cual);
        nO = vec3(-v * 1.1, -1.0);
        if (fondoO == 1.0) nO.x += 0.28 * fino * sin(pO.x * 420.0);
        diffuseColor.rgb = mix(vec3(0.82, 0.84, 0.86), vec3(0.09), max(foco * step(0.12, r), aro));
        metalnessFactor = 1.0 - max(foco, aro);
        roughnessFactor = mix(0.1, 0.35, aro);
        lampO = 0.07 + 0.35 * exp(-r * r * 2.5) + 3.4 * exp(-r * r * 22.0);
      } else if (fondoO < 0.5) {
        // Fondo oscuro, con sus escalones.
        diffuseColor.rgb = vec3(0.035);
        metalnessFactor = 0.0;
        roughnessFactor = 0.35;
        nO.y += 0.5 * fino * (fract(pO.y * 70.0 + par.y * 1.2) - 0.5);
        lampO = 0.006;
      } else if (fondoO < 1.5) {
        diffuseColor.rgb = vec3(0.7, 0.72, 0.74);
        metalnessFactor = 1.0;
        roughnessFactor = 0.16;
        nO = vec3(0.28 * fino * sin(pO.x * 420.0) + 0.12, 0.3 * (fract(pO.y * 26.0) - 0.5), -1.0);
        lampO = 0.05;
        // Con el vidrio liso: la caja plateada, sin rayas y sin copiar el cielo.
        if (fondoO > 1.1) {
          // Más oscura en el hueco de cada taza.
          float hueco = 9.0;
          for (int i = 0; i < 2; i++) hueco = min(hueco, length((pO - tazas[i].xy) / tazas[i].zw));
          diffuseColor.rgb = vec3(0.47, 0.475, 0.48) * mix(0.3, 1.0, smoothstep(1.0, 1.55, hueco));
          metalnessFactor = 0.6;
          roughnessFactor = 0.3;
          nO = vec3(0.12 - 0.5 * par.x, 0.1 - 0.5 * par.y, -1.0);
        }
      } else if (fondoO < 2.5) {
        diffuseColor.rgb = vec3(0.6);
        metalnessFactor = 0.0;
        lampO = 0.3;
        totalEmissiveRadiance += vec3(1.5, 1.55, 1.65) * luces.w * (enO(pO, gO) ? 1.0 - ladoO : 1.0);
      } else lampO = 0.05;
      if (fondoO != 2.0 && cual > 1.0 && enO(pO, gO)) {
        vec2 cO = fract((pO + par * 0.02) / 0.015) - 0.5;
        diffuseColor.rgb = (fondoO > 4.5 ? vec3(0.56, 0.55, 0.52) : vec3(0.58, 0.17, 0.015)) * mix(0.85, 0.42 + 0.95 * smoothstep(0.32, 0.0, dot(cO, cO)), fino * (fondoO > 4.5 ? 0.35 : 1.0));
        nO.x += 0.2 * fino * sin(pO.x * 700.0);
        metalnessFactor = 0.0;
        roughnessFactor = 0.2;
        lampO = 0.0;
        capaO = 2.0;
      }
      if (fondoO != 3.0 || cual < 1.0) normal = normalize(normalMatrix * normalize(vec3(nO.x * sO, nO.yz)));
    }
    // Los sectores de atrás que son parte de la chapa (marcha atrás y ámbar): celdas y estrías, con el reflector más atrás.
    if (puntaO && !delanteO && (enO(pO, marchaT) || enO(pO, gO)) && diffuseColor.r > 0.2) {
      vec3 dT = normalize(vDo);
      vec2 cO = fract((pO + vec2(dT.x * sO, dT.y) / max(-dT.z, 0.35) * 0.02) / 0.015) - 0.5;
      diffuseColor.rgb *= 0.9 * mix(0.85, 0.5 + 0.8 * smoothstep(0.32, 0.0, dot(cO, cO)), fino);
      normal = normalize(normal + normalMatrix * vec3(0.12 * fino * sin(pO.x * 700.0), 0.0, 0.0));
    }
    if (puntaO) {
      // Sólo lo que es ámbar (o faro): el rectángulo también agarra el filo del guardabarros.
      if (enO(pO, gO) && (vFaro > 0.5 ? capaO > 1.5 || fondoO == 2.0 : diffuseColor.r > max(0.12, 3.0 * diffuseColor.b))) totalEmissiveRadiance += vec3(2.2, 0.6, 0.015) * ladoO * luzO(pO, gO, fino);
      if (!delanteO && enO(pO, marchaT) && diffuseColor.g > 0.2) totalEmissiveRadiance += vec3(2.0, 1.95, 1.8) * luces.z * luzO(pO, marchaT, fino);
    }
  }
`;

// Las ópticas del tránsito y de los estacionados (los livianos). Lo mismo con menos dibujo: la taza y la lámpara adelante; atrás, cada sector con lo
// suyo. Eran un gris parejo que de noche se prendía entero, y con el guiño toda la óptica se ponía ámbar. Los dos sentidos (el que anda va con la
// trompa a -z; el estacionado, a +z) salen del signo de z. vAdO: hacia dónde da esa punta del auto, en la vista, y si anda (w). conO 0: camiones.
export const OPTICA_LEJOS_VERT = `
  vPo = position;
  vFaro = head;
  vLamp = lamp;
  {
    mat4 mO = modelMatrix;
    vec3 adO = vec3(0.0, 0.0, position.z < 0.0 ? -1.0 : 1.0);
#ifdef USE_INSTANCING
    mO = modelMatrix * instanceMatrix;
    adO = mat3(instanceMatrix) * adO;
#endif
    vDo = position - transpose(mat3(mO)) * (cameraPosition - mO[3].xyz);
    vAdO = vec4(normalMatrix * adO, on);
  }
`;
export const OPTICA_LEJOS = `
  float lampO = 1.0, capaO = 0.0;
  // Lejos de la trompa y la cola, lo que se prende es el cartel del taxi: con su dibujo.
  if (conO > 0.5 && abs(vPo.z) < 1.3 && vHead > 0.0) {
    lampO = 0.0;
    totalEmissiveRadiance += diffuseColor.rgb * vHead * 0.75;
  }
  if (conO > 0.5 && abs(vPo.z) > 1.3 && vTint < 0.5) {
    vec2 pO = vec2(abs(vPo.x), vPo.y);
    float sO = vPo.x < 0.0 ? -1.0 : 1.0, fino = 1.0 - smoothstep(0.0012, 0.006, length(fwidth(vPo)));
    vec3 dO = normalize(vDo);
    vec2 par = vec2(dO.x * sO, dO.y) / max(abs(dO.z), 0.35);
    if (vFaro > 0.5) {
      vec2 v = vec2(0.0);
      float cual = 1e3;
      for (int i = 0; i < 3; i++) {
        vec4 b = tazas[i];
        if (b.z <= 0.0) continue;
        vec2 u = (pO - b.xy) / b.zw;
        if (dot(u, u) > min(cual, 1.0)) continue;
        cual = dot(u, u);
        v = u + par * 0.8 * min(b.z, b.w) / b.zw * (1.0 - 0.7 * cual);
      }
      vec3 nO = vec3(0.0, 0.0, 1.0);
      capaO = 1.0;
      if (fondoO > 3.5 && !enO(pO, guinoD)) {
        vec2 w = (pO - tazas[0].xy) / tazas[0].zw + par * vec2(0.25, 0.4);
        float estria = fino * sin(pO.x * 800.0), d = dot(w, w);
        nO.x = 0.34 * estria;
        diffuseColor.rgb = vec3(0.56, 0.585, 0.6) * (0.92 - 0.2 * w.y + 0.1 * estria) * (1.0 - 0.3 * exp(-d * 26.0));
        metalnessFactor = 0.35;
        roughnessFactor = 0.24;
        lampO = 0.16 + 0.6 * exp(-d * 1.8) + 2.6 * exp(-d * 11.0);
      } else if (cual < 1.0 && fondoO < 3.5) {
        float r = length(v), foco = smoothstep(0.27, 0.23, r), aro = smoothstep(0.84, 0.93, cual);
        nO.xy = -v * 1.1;
        diffuseColor.rgb = mix(vec3(0.82, 0.84, 0.86), vec3(0.09), max(foco * step(0.12, r), aro));
        metalnessFactor = 1.0 - max(foco, aro);
        roughnessFactor = mix(0.12, 0.35, aro);
        lampO = 0.12 + 0.5 * exp(-r * r * 2.5) + 3.4 * exp(-r * r * 18.0);
      } else if (enO(pO, guinoD) && fondoO != 2.0) {
        diffuseColor.rgb = fondoO > 4.5 ? vec3(0.48, 0.47, 0.45) : vec3(0.5, 0.15, 0.013);
        metalnessFactor = lampO = 0.0;
        roughnessFactor = 0.2;
      } else if (fondoO < 0.5) {
        diffuseColor.rgb = vec3(0.035);
        metalnessFactor = 0.0;
        roughnessFactor = 0.35;
        lampO = 0.02;
      } else if (fondoO < 1.5) {
        diffuseColor.rgb = vec3(0.7, 0.72, 0.74);
        metalnessFactor = 1.0;
        roughnessFactor = 0.2;
        nO = vec3(0.25 * fino * sin(pO.x * 300.0) + 0.12, 0.3 * (fract(pO.y * 26.0) - 0.5), 1.0);
        lampO = 0.1;
        if (fondoO > 1.1) {
          // Más oscura en el hueco de cada taza.
          float hueco = 9.0;
          for (int i = 0; i < 2; i++) hueco = min(hueco, length((pO - tazas[i].xy) / tazas[i].zw));
          diffuseColor.rgb = vec3(0.45, 0.455, 0.46) * mix(0.3, 1.0, smoothstep(1.0, 1.55, hueco));
          metalnessFactor = 0.6;
          roughnessFactor = 0.3;
          nO = vec3(0.1, 0.05, 1.0);
        }
      } else if (fondoO < 2.5) {
        // La luz diurna, prendida andando.
        diffuseColor.rgb = vec3(0.6);
        metalnessFactor = 0.0;
        lampO = 0.4;
        totalEmissiveRadiance += vec3(1.5, 1.55, 1.65) * vAdO.w * (1.0 - 0.6 * smoothstep(0.0, 1.0, vHead));
      } else lampO = 0.05;
      if (fondoO != 3.0 || cual < 1.0) {
        vec3 fO = normalize(vAdO.xyz), aO = viewMatrix[1].xyz, xO = cross(aO, fO) * (vPo.z < 0.0 ? -1.0 : 1.0);
        normal = normalize(xO * nO.x * sO + aO * nO.y + fO);
      }
    } else if (vLamp > 0.5) {
      vec2 hO = pO + par * 0.02, c = fract(hO / 0.015) - 0.5;
      float celda = mix(1.0, 0.62 + 0.75 * smoothstep(0.32, 0.0, dot(c, c)), fino), tex = clamp(diffuseColor.r / 0.36, 0.25, 1.25), freno = smoothstep(0.6, 0.95, vBrake);
      bool guino = enO(pO, guinoT) && (fondoO != 2.0 || vGiro > 0.0), marcha = enO(pO, marchaT) && fondoO != 2.0;
      if (guino && fondoO != 2.0) diffuseColor.rgb = vec3(0.55, 0.16, 0.012);
      if (marcha) diffuseColor.rgb = vec3(0.42);
      if (guino || marcha) totalEmissiveRadiance += (marcha ? vec3(0.16, 0.035, 0.03) : vec3(0.15, 0.012, 0.004)) * vBrake;
      else {
        vec2 q = (hO - focoT.xy) / focoT.zw;
        float foco = pO.y > altoO ? 0.6 : exp(-1.6 * dot(q, q));
        totalEmissiveRadiance += (pO.y > altoO ? freno : 1.0) * tex * celda * (vec3(1.1, 0.014, 0.01) * vBrake * (0.55 + 0.6 * foco) + vec3(1.9, 0.2, 0.05) * freno * foco);
      }
      diffuseColor.rgb *= celda;
      capaO = 1.0;
    }
    vec4 gO = vFaro > 0.5 ? guinoD : vLamp > 0.5 ? guinoT : guinoD;
    // El ámbar que va suelto en la chapa (la Hilux, el Uno, el 504): por el color.
    if (vGiro > 0.0 && (enO(pO, guinoD) || enO(pO, guinoT)) && (vFaro > 0.5 || vLamp > 0.5 ? enO(pO, gO) : diffuseColor.r > max(0.12, 3.0 * diffuseColor.b))) totalEmissiveRadiance += vec3(2.4, 0.66, 0.02) * vGiro * luzO(pO, gO, fino);
  }
`;

// Los camiones (trucks.js; conO -1). Las ópticas son piezas: acá, las celdas de la lente roja, las luces de gálibo (vFaro -0,5), los reflectivos
// (-0,25: devuelven la luz de los faros propios) y la mugre de la ruta: de abajo para arriba, y chorreada en la chapa.
export const CAMION_PARS = `
float azarT(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ruidoT(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(azarT(i), azarT(i + vec3(1, 0, 0)), f.x), mix(azarT(i + vec3(0, 1, 0)), azarT(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(azarT(i + vec3(0, 0, 1)), azarT(i + vec3(1, 0, 1)), f.x), mix(azarT(i + vec3(0, 1, 1)), azarT(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
export const CAMION = `
  if (conO < -0.5) {
    float lejosT = length(vViewPosition);
    if (vFaro < -0.1) {
      if (vFaro < -0.4 && vFaro > -0.6) totalEmissiveRadiance += vec3(1.9, 0.62, 0.04) * night * vAdO.w;
      else if (vFaro > -0.4) totalEmissiveRadiance += diffuseColor.rgb * night * 1.1 * exp(-lejosT / 40.0);
    } else if (vLamp > 0.4) {
      vec2 cT = fract(vPo.xy / 0.018) - 0.5;
      float finoT = 1.0 - smoothstep(0.002, 0.008, length(fwidth(vPo)));
      diffuseColor.rgb *= mix(1.0, 0.6 + 0.8 * smoothstep(0.32, 0.0, dot(cT, cT)), finoT);
    } else if (vRm.x > 0.06 && vFaro < 0.1) {
      float bajoT = 1.0 - smoothstep(0.25, 1.7, vPo.y), n1 = ruidoT(vPo * vec3(2.3, 2.9, 1.7)), n2 = ruidoT(vPo * vec3(9.0, 7.0, 9.0) + 4.0),
        chorro = ruidoT(vec3(vPo.x * 11.0, vPo.y * 0.8, vPo.z * 11.0));
      float mugreT = clamp(bajoT * (0.18 + 0.75 * n1 * n1 + 0.3 * n2 * n1) + 0.16 * n1 * n2 + 0.22 * chorro * chorro * step(0.5, vTint) * smoothstep(3.9, 1.2, vPo.y), 0.0, 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.145, 0.115), mugreT);
      roughnessFactor = mix(roughnessFactor, 0.9, mugreT);
      metalnessFactor *= 1.0 - mugreT;
    }
  }
`;

// Vidrio astillado (chapa.js le pone aspereza 0,3): pedazos claros con las rajaduras blancas, y se sigue viendo algo a través.
export const ASTILLAS = `
float rajaO(vec2 p, out float tono){
  vec2 c = floor(p), f = fract(p);
  float a = 8.0, b = 8.0;
  tono = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), h = fract(sin(vec2(dot(c + g, vec2(127.1, 311.7)), dot(c + g, vec2(269.5, 183.3)))) * 43758.5);
    float d = length(g + h - f);
    if (d < a) { b = a; a = d; tono = h.x; } else b = min(b, d);
  }
  return b - a;
}
`;

/** El acrílico de atrás (car.js). main.js pone emissive: 1 frenando, 0,35 de noche andando; acá se reparte en la lámpara, las celdas y las zonas. */
export function opticaTrasera(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, OPTICA);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\n" + OPTICA_VERT.pars).replace("#include <project_vertex>", "#include <project_vertex>\n" + OPTICA_VERT.main);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform mat3 normalMatrix;\n" + OPTICA_PARS).replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
  {
    vec3 dO = normalize(vDo);
    float sO = vPo.x < 0.0 ? -1.0 : 1.0, fino = 1.0 - smoothstep(0.0012, 0.006, length(fwidth(vPo))),
      fuerza = totalEmissiveRadiance.r / 2.4, freno = smoothstep(0.6, 0.95, fuerza);
    // De día compite con el sol.
    fuerza *= mix(1.0, 1.5, freno * step(0.9, luces.w));
    vec2 pO = vec2(abs(vPo.x), vPo.y), hO = pO + vec2(dO.x * sO, dO.y) / max(-dO.z, 0.35) * 0.02;
    // Las celdas del reflector, dos centímetros atrás del plástico, y el plástico estriado.
    vec2 c = fract(hO / 0.015) - 0.5;
    float celda = mix(1.0, 0.62 + 0.75 * smoothstep(0.32, 0.0, dot(c, c)), fino), da = 1.0;
    normal = normalize(normal + normalMatrix * vec3(0.1 * fino * sin(pO.x * 700.0), 0.0, 0.0));
    // En el 208 (fondoO 2) la misma garra es posición, freno y, cuando le toca, guiño o marcha atrás.
    float ladoT = sO < 0.0 ? luces.x : luces.y;
    bool guino = enO(pO, guinoT) && (fondoO != 2.0 || ladoT > 0.0), marcha = enO(pO, marchaT) && (fondoO != 2.0 || luces.z > 0.0);
    float tex = clamp(diffuseColor.r / 0.36, 0.25, 1.25);
    totalEmissiveRadiance = vec3(0.0);
    if (guino) {
      if (fondoO != 2.0) diffuseColor.rgb = vec3(0.55, 0.16, 0.012);
      totalEmissiveRadiance = vec3(2.2, 0.6, 0.015) * ladoT * luzO(pO, guinoT, fino);
    } else if (marcha) {
      if (fondoO != 2.0) diffuseColor.rgb = vec3(0.42);
      totalEmissiveRadiance = vec3(2.0, 1.95, 1.8) * luces.z * luzO(pO, marchaT, fino);
    } else {
      vec2 q = (hO - focoT.xy) / focoT.zw;
      float foco = exp(-1.6 * dot(q, q));
      if (pO.y > altoO) foco = 0.6, da = freno;
      totalEmissiveRadiance = da * tex * celda * (vec3(0.95, 0.012, 0.008) * fuerza * (0.55 + 0.6 * foco) + vec3(1.9, 0.2, 0.05) * freno * foco * (luces.w > 0.9 ? 1.5 : 1.0));
    }
    // Adentro es una sola carcasa: a los sectores apagados les llega algo de la roja. Sin esto, de noche eran un agujero negro.
    if (guino || marcha) totalEmissiveRadiance += (marcha ? vec3(0.16, 0.035, 0.03) : vec3(0.15, 0.012, 0.004)) * fuerza * celda;
    // De adentro de la cabina no se ve la luz.
    if (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.0);
    diffuseColor.rgb *= celda * mix(1.0, 0.75, step(0.47, max(abs(c.x), abs(c.y))) * fino);
  }`,
    );
  };
  return material;
}
