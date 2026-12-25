// La chapa del auto propio: pintura (brillante, metalizada, perlada, mate), dos tonos, vinilos, números, patente, vidrios polarizados y ópticas
// ahumadas. Todo son uniforms del mismo programa: cambiar algo no compila nada, y al tránsito, que usa el material de models.js tal cual, no le llega.
//
// `reposo` (atributo): dónde estaba cada punto en la chapa sana, y cuánto mira para el costado (w). El color sale de ahí, así una franja sigue
// pegada a la chapa cuando un choque la pliega, y el corte del techo queda filoso aunque pase por el medio de un triángulo.
import * as T from "three";
import { modelMaterial } from "../vehiculos/models.js";
import { FABRICA, mercosur } from "./estetica.js";
import { ABERTURAS_CORTE, ABERTURAS_GLSL, UA } from "../vehiculos/aberturas.js";

// La lámina de vinilos: los dos costados, arriba y la patente, en una sola textura. [px]
const ANCHO = 2048,
  LARGO = 5, // m de z, de -2,5 a 2,5
  PX = ANCHO / LARGO,
  COSTADO = Math.round(1.1 * PX),
  ARRIBA = Math.round(2 * PX),
  PLACA = [0, 2 * COSTADO + ARRIBA + 4, 512, 168],
  ALTO = PLACA[1] + PLACA[3] + 4;
const nada = () => {
  const t = new T.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
};
export const U = {
  // [0]: lo que hay; [1]: lo de antes, mientras se pinta (barre).
  pinA: { value: [new T.Color(), new T.Color()] },
  pinB: { value: [new T.Color(), new T.Color()] },
  pinP: { value: [new T.Color(), new T.Color()] }, // el tornasol del perlado
  pinF: { value: [new T.Vector4(-1), new T.Vector4(-1)] }, // metal (-1: el de siempre), aspereza, barniz, escamas
  pinT: { value: [new T.Vector4(), new T.Vector4()] }, // dos tonos: qué, alto del corte, dónde termina el capó, perlado
  barre: { value: new T.Vector4(9, 0.4, 0, 1) }, // hasta dónde se pintó (z), ancho del borde, y si está pintando; w: los vinilos también
  calcos: { value: nada() },
  hayCalco: { value: 0 },
  disco: { value: new T.Vector3() }, // el número de la puerta (z, y, radio): va también por encima de las molduras
  placa: { value: new T.Vector4(0, 0, 0, 0) }, // ancho, alto, altura adelante y atrás; ancho 0: la del modelo
  polariza: { value: new T.Vector3(0.74, 0.74, 0) }, // cuánto pasa: costados y atrás, parabrisas; z: hasta dónde es parabrisas
  humo: { value: 1 },
  neonK: { value: new T.Vector3() },
  sinCano: { value: 0 }, // 1: el caño de escape del modelo no se dibuja (se le puso otro en el taller)
  auxK: { value: 0 }, // los faros auxiliares, prendidos
};
const VACIA = U.calcos.value;

const VERT = `
attribute vec4 reposo;
varying vec4 vRep;
`,
  PARS = `
varying vec4 vRep;
uniform vec3 pinA[2], pinB[2], pinP[2], polariza, neonK, disco;
uniform vec4 pinF[2], pinT[2], barre, placa;
uniform float hayCalco, humo, auxK, sinCano;
uniform sampler2D calcos;
// El segundo color: el techo (desde la base del parabrisas) o lo de abajo.
float segundoT(vec4 t, vec3 a){
  float d = t.x > 1.5 ? t.y - vRep.y : min(vRep.y - t.y, vRep.z - t.z + 0.1), f = max(length(a), 0.0008);
  return t.x < 0.5 ? 0.0 : smoothstep(-0.7 * f, 0.7 * f, d);
}
float azarP(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
`,
  CORTE = () => ABERTURAS_GLSL;
const COLOR = `
  vec3 pinta = vec3(1.0), tornasol = vec3(0.0);
  vec4 finT = vec4(-1.0);
  vec4 calcoT = vec4(0.0);
  vec3 anchoT = fwidth(vRep.xyz);
  bool enDisco = vTint < 0.5 && vRm.x > 0.1 && vRep.w > 0.5 && distance(vRep.zy, disco.xy) < disco.z;
  if (paintK > 0.0 || vTint > 0.5 || enDisco) {
    float ondaT = 0.05 * sin(vRep.y * 9.0) + 0.03 * sin(vRep.x * 13.0), nuevoT = barre.z < 0.5 ? 1.0 : smoothstep(0.0, barre.y, barre.x - vRep.z + ondaT);
    float s0 = segundoT(pinT[0], anchoT);
    pinta = mix(pinA[0], pinB[0], s0);
    tornasol = pinP[0] * pinT[0].w;
    finT = pinF[0];
    if (nuevoT < 1.0) {
      pinta = mix(mix(pinA[1], pinB[1], segundoT(pinT[1], anchoT)), pinta, nuevoT);
      tornasol = mix(pinP[1] * pinT[1].w, tornasol, nuevoT);
      vec4 viejoT = pinF[1];
      if (viejoT.x < 0.0) viejoT = vec4(vRm.y, vRm.x, 1.0, 0.0);
      if (finT.x < 0.0) finT = vec4(vRm.y, vRm.x, 1.0, 0.0);
      finT = mix(viejoT, finT, nuevoT);
      // Recién pintado, mojado.
      finT.y = mix(finT.y, 0.12, 4.0 * nuevoT * (1.0 - nuevoT));
    }
    if (hayCalco > 0.5) {
      // Las derivadas, de lo que no salta: donde cambia de cara salía una raya.
      vec3 dxC = dFdx(vRep.xyz), dyC = dFdy(vRep.xyz);
      vec2 eC = vec2(${(1 / LARGO).toFixed(4)}, ${(PX / ALTO).toFixed(6)}), uC;
      if (vRep.w > 0.62) {
        float sC = vRep.x > 0.0 ? -1.0 : 1.0;
        uC = vec2(2.5 + sC * vRep.z, clamp(1.1 - vRep.y, 0.004, 1.096) + (sC < 0.0 ? 1.1 : 0.0));
        calcoT = textureGrad(calcos, uC * eC, vec2(sC * dxC.z, -dxC.y) * eC, vec2(sC * dyC.z, -dyC.y) * eC);
      } else calcoT = textureGrad(calcos, vec2(vRep.z + 2.5, 3.2 + vRep.x) * eC, dxC.zx * eC, dyC.zx * eC);
      // Viene multiplicado por el alfa antes de pasar a lineal.
      calcoT.rgb = min(calcoT.rgb / pow(max(calcoT.a, 0.02), 2.2), vec3(1.0));
      calcoT.a *= mix(1.0, nuevoT, barre.w);
    }
  }
`;

/** El material de la chapa (o de los vidrios) de un modelo completo, con todo esto. */
export function chapaPropia(model, { vidrio = false, pieza = 0 } = {}) {
  // pieza: el que dibuja sólo el capó (1) o una puerta (2, 3), con el mismo programa (aberturas.js).
  const m = modelMaterial(model, { vidrio, pieza });
  if (m.userData.pintura) return m;
  m.userData.pintura = true;
  const antes = m.onBeforeCompile,
    clave = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    antes.call(this, s, r);
    Object.assign(s.uniforms, U, UA, { piezaQ: { value: pieza } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + VERT).replace("#include <begin_vertex>", "#include <begin_vertex>\n  vRep = reposo;");
    let f = s.fragmentShader;
    const cambia = (a, b) => {
      if (!f.includes(a)) console.warn("pintura: no está", a.slice(0, 70));
      f = f.replace(a, () => b);
    };
    cambia("#include <common>", "#include <common>\n" + PARS + CORTE());
    cambia(
      "diffuseColor.rgb *= byTexel ? mix(texel.rgb, paintColor * vColor.rgb, paintK) : paintColor * vColor.rgb;",
      "\n  if (sinCano > 0.5 && vRep.w > 1.5 && vRep.w < 3.5) discard;" +
        ABERTURAS_CORTE +
        COLOR +
        `
  vec3 baseT = paintColor * vColor.rgb;
  pinta = mix(pinta, calcoT.rgb, calcoT.a);
  diffuseColor.rgb *= byTexel ? mix(texel.rgb, baseT * pinta, paintK) : baseT * mix(vec3(1.0), pinta, vTint);
  if (enDisco) diffuseColor.rgb = mix(diffuseColor.rgb, calcoT.rgb, calcoT.a);
  bool placaT = placa.x > 0.0 && abs(vRm.x - 0.46) < 0.001;
  if (placaT) {
    vec2 q = vec2((vRep.z < 0.0 ? -vRep.x : vRep.x) / placa.x, ((vRep.z < 0.0 ? placa.z : placa.w) - vRep.y) / placa.y) + 0.5;
    texel = textureLod(calcos, (vec2(${PLACA[0]}.0, ${PLACA[1]}.0) + clamp(q, 0.004, 0.996) * vec2(${PLACA[2]}.0, ${PLACA[3]}.0)) / vec2(${ANCHO}.0, ${ALTO}.0), max(0.0, log2(max(anchoT.x, anchoT.y) * ${PLACA[2]}.0 / placa.x) - 0.3));
    diffuseColor.rgb = texel.rgb * 0.8;
  }
  bool pintadoT = paintK > 0.5 && (vRm.x < 0.36 || byTexel) && finT.x >= 0.0;`,
    );
    cambia(
      "float metalnessFactor = vRm.y;",
      `float metalnessFactor = vRm.y;
  if (pintadoT) metalnessFactor = finT.x, roughnessFactor = finT.y;
  if (paintK > 0.5) metalnessFactor *= 1.0 - calcoT.a, roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.36), calcoT.a);`,
    );
    cambia(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
  if (pintadoT && calcoT.a < 0.5) {
    float mP = max(anchoT.x, max(anchoT.y, anchoT.z)), nvP = saturate(dot(normal, normalize(vViewPosition)));
    // El perlado cambia de color según de dónde se mira.
    diffuseColor.rgb += tornasol * pow(1.0 - nvP, 2.6) * (1.0 - diffuseColor.rgb);
    // Las escamas: cada una mira para su lado. De lejos se funden en un brillo más ancho.
    float eP = finT.w * (1.0 - smoothstep(0.0012, 0.005, mP));
    if (eP > 0.0) {
      vec3 cP = floor(vRep.xyz * 620.0);
      vec3 hP = vec3(azarP(cP), azarP(cP + 19.0), azarP(cP + 47.0)) - 0.5;
      normal = normalize(normal + eP * hP);
    }
  }`,
    );
    cambia("bool dorsoO = !gl_FrontFacing ||", "bool dorsoO = piezaQ > -0.5 && (!gl_FrontFacing ||");
    cambia("vPo.z < cabinaO.w);", "vPo.z < cabinaO.w));");
    cambia("if (capaO > 0.5) material.clearcoat = 1.0;", "if (capaO > 0.5) material.clearcoat = 1.0;\n  if (pintadoT) material.clearcoat *= finT.z;");
    cambia("if (vRm.x > 0.97) outgoingLight *= 0.3;", `if (vRm.x > 0.97) outgoingLight *= 0.3;
  if (humo < 1.0) {
    if (vFaro > 0.5) outgoingLight = outgoingLight * humo + 0.35 * (1.0 - humo) * totalEmissiveRadiance;
    // Los acrílicos de los guiños y la marcha atrás, en las dos puntas: ni cromo ni moldura.
    else if (abs(vRep.z) > 1.4 && abs(vRep.x) > 0.35 && vRep.y > 0.4 && vTint < 0.5 && vRm.x > 0.06 && vRm.x < 0.36 && vRm.y < 0.4) outgoingLight = (outgoingLight - totalEmissiveRadiance) * humo + totalEmissiveRadiance;
  }
  if (vFaro < -0.3) {
    // Los rayados del vidrio, y la lámpara prendida.
    float rayaA = 0.72 + 0.28 * abs(sin(vRep.x * 420.0));
    outgoingLight = outgoingLight * rayaA + vec3(3.2, 2.85, 2.1) * auxK * rayaA;
  }
  // La luz de abajo sube un poco por los faldones y los paragolpes.
  outgoingLight += (diffuseColor.rgb * 0.8 + 0.03) * neonK * exp(-7.0 * max(0.0, vRep.y - 0.12)) * step(0.06, vRm.x);`);
    if (vidrio) cambia("diffuseColor.a = 1.0 - (1.0 - fzV) * 0.74;", "diffuseColor.a = 1.0 - (1.0 - fzV) * (vRep.w < 0.5 && vRep.z < polariza.z ? polariza.y : polariza.x);");
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () {
    return clave.call(this) + "|propia" + (vidrio ? "-v" : "");
  };
  m.needsUpdate = true;
  return m;
}

/** Las ópticas de atrás (car.js): el acrílico se oscurece con las ahumadas; la luz pasa igual. */
export function ahumable(m) {
  const antes = m.onBeforeCompile,
    clave = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    antes.call(this, s, r);
    s.uniforms.humo = U.humo;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float humo;").replace("#include <opaque_fragment>", "  outgoingLight = (outgoingLight - totalEmissiveRadiance) * humo + totalEmissiveRadiance;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = function () {
    return clave.call(this) + "|humo";
  };
  return m;
}
/** Marca en `reposo` (w + 2) lo que cae entero en una caja [x0, x1, y0, y1, z0, z1]: el caño de escape que trae el modelo. */
export function marcaCano(g, c) {
  const p = g.attributes.reposo.array;
  for (let i = 0; i < p.length; i += 12) {
    let d = true;
    for (let v = i; d && v < i + 12; v += 4) d = p[v] > c[0] && p[v] < c[1] && p[v + 1] > c[2] && p[v + 1] < c[3] && p[v + 2] > c[4] && p[v + 2] < c[5];
    if (d) for (let v = i + 3; v < i + 12; v += 4) p[v] += 2;
  }
  return g;
}
/** El atributo `reposo` de una malla sana. */
export function reposo(g) {
  const p = g.attributes.position.array,
    n = g.attributes.normal.array,
    out = new Float32Array((p.length / 3) * 4);
  for (let i = 0; i < p.length / 3; i++) {
    out[4 * i] = p[3 * i];
    out[4 * i + 1] = p[3 * i + 1];
    out[4 * i + 2] = p[3 * i + 2];
    out[4 * i + 3] = Math.abs(n[3 * i]);
  }
  g.setAttribute("reposo", new T.BufferAttribute(out, 4));
  return g;
}

// ---------- Pintura ----------
const HSL = {};
/** El tornasol de un color: el tono de al lado, más claro. */
function perla(c) {
  c.getHSL(HSL);
  return new T.Color().setHSL((HSL.h + (HSL.s < 0.12 ? 0.6 : 0.93)) % 1, Math.max(0.45, 0.9 * HSL.s), Math.min(0.6, HSL.l + 0.22));
}
const FIN = [
  [-1, 0, 0, 0],
  [0.62, 0.34, 1, 0.17],
  [0.3, 0.3, 1, 0.09],
  [0.02, 0.62, 0, 0],
];
/** Los uniforms de la pintura. corte: { techo, abajo, capo, parabrisas } (m) del modelo. */
export function ponPintura(e, color, corte) {
  U.pinA.value[0].set(color);
  U.pinB.value[0].set(e.color2 ?? 0x0c0d0f);
  U.pinP.value[0].copy(perla(U.pinA.value[0]));
  U.pinF.value[0].fromArray(FIN[e.acabado]);
  U.pinT.value[0].set(e.tonos, e.tonos === 2 ? corte.abajo : corte.techo, corte.capo, e.acabado === 2 ? 0.7 : 0);
  U.polariza.value.set([0.74, 0.46, 0.24, 0.08][e.polarizado], [0.74, 0.7, 0.62, 0.52][e.polarizado], corte.parabrisas);
  U.humo.value = [1, 0.42, 0.18][e.opticas];
}
/** Guarda lo que hay como "lo de antes" para el barrido. */
export function guardaPintura() {
  for (const k of ["pinA", "pinB", "pinP", "pinF", "pinT"]) U[k].value[1].copy(U[k].value[0]);
}

// ---------- Vinilos ----------
/** El círculo del número en la puerta: { y, R } en metros. */
const discoDe = (M) => ({ R: Math.min(0.235, 0.44 * (M.cintura - M.zocalo - 0.04)), y: (M.zocalo + M.cintura) / 2 + 0.01 });
const css = (c) => "#" + c.toString(16).padStart(6, "0"),
  luz = (c) => 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
/** Dibuja la lámina. M: lo que hace falta del modelo: { z0, z1, rueda0, rueda1 (z), r, zocalo (y), cintura (y), puerta (z), techo0, techo1 (z) }. */
export function dibujaCalcos(g, e, color, M) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ANCHO, ALTO);
  const c1 = e.colorVinilo ?? 0xe9ebec,
    c2 = luz(c1) > 110 ? 0x101215 : 0xe9ebec,
    // El segundo tono del dibujo, que se despegue de la pintura.
    c3 = Math.abs(luz(c2) - luz(color)) > 45 ? c2 : 0x8d9398;
  // Un costado: x en metros hacia la cola, y la altura. El otro es el espejo.
  const costado = (f) => {
    for (const s of [0, 1]) {
      g.save();
      g.beginPath();
      g.rect(0, s * COSTADO, ANCHO, COSTADO);
      g.clip();
      g.setTransform(s ? -PX : PX, 0, 0, -PX, s ? 2.5 * PX : 2.5 * PX, (s + 1) * COSTADO);
      f(g);
      g.restore();
    }
  };
  // Arriba: x a lo ancho, z a lo largo.
  const arriba = (f) => {
    g.save();
    g.beginPath();
    g.rect(0, 2 * COSTADO, ANCHO, ARRIBA);
    g.clip();
    // (x, z) -> (z, x)
    g.setTransform(0, PX, PX, 0, 2.5 * PX, 2 * COSTADO + ARRIBA / 2);
    f(g);
    g.restore();
  };
  const poli = (color, ...p) => {
    g.fillStyle = css(color);
    g.beginPath();
    for (const [a, b] of p) g.lineTo(a, b);
    g.fill();
  };
  const tira = (color, a, b) => poli(color, [a, -2.5], [b, -2.5], [b, 2.5], [a, 2.5]);
  const { rueda0: r0, rueda1: r1, r, zocalo: y0, cintura: y1 } = M,
    v = e.vinilo;
  if (v === 1) arriba(() => (tira(c1, -0.2, 0.2), tira(c1, -0.245, -0.222), tira(c1, 0.222, 0.245)));
  if (v === 2) arriba(() => (tira(c1, -0.235, -0.045), tira(c1, 0.045, 0.235)));
  if (v === 3) arriba(() => (tira(0x74acdf, -0.27, 0.27), tira(0xf4f5f4, -0.09, 0.09), tira(0xe0a92e, -0.012, 0.012)));
  if (v === 3) costado(() => {
    const h = y0 + 0.1;
    for (const [a, b, c] of [[0, 0.05, 0x74acdf], [0.05, 0.1, 0xf4f5f4], [0.1, 0.15, 0x74acdf]]) poli(c, [r0 + r, h + a], [r1 - r, h + a], [r1 - r, h + b], [r0 + r, h + b]);
  });
  if (v === 4) costado(() => {
    // De rueda a rueda, cortada en flecha, con un filete arriba.
    const h = y0 + 0.09, a = r0 + r + 0.02, b = r1 - r - 0.02, k = 0.13;
    poli(c1, [a + 0.06, h], [b, h], [b, h + k], [a, h + k]);
    poli(c1, [a - 0.01, h + k + 0.022], [b, h + k + 0.022], [b, h + k + 0.036], [a - 0.018, h + k + 0.036]);
    for (let i = 0; i < 4; i++) {
      const q = b - 0.72 + i * 0.13;
      g.globalCompositeOperation = "destination-out";
      poli(0, [q, h - 0.01], [q + 0.035 + i * 0.012, h - 0.01], [q + 0.095 + i * 0.012, h + k + 0.01], [q + 0.06, h + k + 0.01]);
      g.globalCompositeOperation = "source-over";
    }
  });
  if (v === 5) {
    // Una cuña que nace en el guardabarros de adelante y se come la cola, y su punta en el capó.
    costado(() => {
      const alto = 1.1;
      poli(c1, [r0 + 0.12, y0 + 0.2], [r1 - 0.62, y0 + 0.24], [r1 + 0.12, alto], [2.5, alto], [2.5, 0], [r1 - 0.05, 0], [r0 + 0.9, y0 + 0.08]);
      poli(c3, [r0 + 0.02, y0 + 0.235], [r1 - 0.68, y0 + 0.285], [r1 + 0.02, alto], [r1 + 0.075, alto], [r1 - 0.645, y0 + 0.262], [r0 + 0.02, y0 + 0.22]);
    });
    arriba(() => {
      const c = M.cuello;
      poli(c1, [-0.42, M.z0 - 0.1], [0.42, M.z0 - 0.1], [0, c - 0.12]);
      for (const s of [-1, 1]) poli(c3, [s * 0.47, M.z0 - 0.1], [s * 0.52, M.z0 - 0.1], [s * 0.05, c - 0.02], [0, c - 0.02], [0, c - 0.055]);
      poli(c1, [-1, r1 + 0.3], [1, r1 + 0.3], [1, 2.5], [-1, 2.5]);
    });
  }
  if (v === 6) {
    // Tres hileras de damero abajo, que se van perdiendo hacia la trompa, y dos tiras en el techo.
    const q = 0.062;
    costado(() => {
      for (let i = 0; i < 3; i++)
        for (let k = 0; k < 40; k++) {
          const z = r1 - r - 0.02 - (k + 1) * q;
          if (z < r0 + r + 0.05) break;
          const f = 1 - k / 34, l = q * Math.min(1, Math.max(0.12, 1.25 * f));
          if ((i + k) % 2) poli(c1, [z + (q - l) / 2, y0 + 0.07 + i * q + (q - l) / 2], [z + (q + l) / 2, y0 + 0.07 + i * q + (q - l) / 2], [z + (q + l) / 2, y0 + 0.07 + i * q + (q + l) / 2], [z + (q - l) / 2, y0 + 0.07 + i * q + (q + l) / 2]);
        }
    });
    arriba(() => {
      for (let i = -2; i < 2; i++) for (let k = -42; k < 42; k++) if ((i + k) & 1) poli(c1, [i * 0.07, k * 0.07], [i * 0.07 + 0.07, k * 0.07], [i * 0.07 + 0.07, k * 0.07 + 0.07], [i * 0.07, k * 0.07 + 0.07]);
      tira(c1, -0.165, -0.15);
      tira(c1, 0.15, 0.165);
    });
  }
  if (v === 7) {
    // Fileteado: volutas con su hoja, sombra y luz, entre dos filetes, como en los colectivos y los carros.
    const PAL = ["#c8202a", "#e8b81c", "#1f7a45", "#2a5fae"],
      hoja = (x, y, l, giro, color) => {
        g.save();
        g.translate(x, y);
        g.rotate(giro);
        const d = new Path2D(`M0 0C${0.3 * l} ${0.34 * l} ${0.75 * l} ${0.3 * l} ${l} 0C${0.7 * l} ${-0.06 * l} ${0.35 * l} ${-0.14 * l} 0 0Z`);
        g.fillStyle = "#14100c";
        g.save(), g.translate(0.004, -0.004), g.fill(d), g.restore();
        g.fillStyle = color;
        g.fill(d);
        g.strokeStyle = "#fff8e0";
        g.lineWidth = 0.0028;
        g.beginPath();
        g.moveTo(0.08 * l, 0.035 * l);
        g.quadraticCurveTo(0.45 * l, 0.2 * l, 0.86 * l, 0.05 * l);
        g.stroke();
        g.restore();
      },
      voluta = (x, y, R, s, color) => {
        const P = [];
        for (let i = 0; i <= 44; i++) { const t = i / 44, a = Math.PI * (0.5 + 2.6 * t), r = R * (1 - 0.86 * t); P.push([x + s * Math.cos(a) * r, y + Math.sin(a) * r, 0.017 * (1 - 0.65 * t)]); }
        for (const [c, k, d] of [["#14100c", 1.35, 0.0045], [color, 1, 0], ["#fff8e0", 0.22, -0.002]]) {
          g.strokeStyle = c;
          g.lineCap = "round";
          for (let i = 1; i < P.length; i++) { g.lineWidth = P[i][2] * k; g.beginPath(); g.moveTo(P[i - 1][0] + d, P[i - 1][1] - d); g.lineTo(P[i][0] + d, P[i][1] - d); g.stroke(); }
        }
      };
    costado(() => {
      const a = r0 + r + 0.05, b = r1 - r - 0.05, y = y0 + 0.19, h = 0.092;
      for (const q of [y - h - 0.022, y + h + 0.012]) poli(0xe8b81c, [a, q], [b, q], [b, q + 0.009], [a, q + 0.009]), poli(0xb3272d, [a, q + 0.012], [b, q + 0.012], [b, q + 0.0155], [a, q + 0.0155]);
      const n = Math.max(3, Math.round((b - a) / 0.42)), p = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const x = a + p * (i + 0.5), s = i % 2 ? 1 : -1, c = PAL[i % 4], d = PAL[(i + 1) % 4];
        voluta(x - 0.082, y, 0.064, 1, c);
        voluta(x + 0.082, y, 0.064, -1, c);
        for (const u of [-1, 1]) hoja(x + u * 0.012, y + s * 0.02, 0.1, Math.PI / 2 + (s < 0 ? Math.PI : 0) - u * 0.5, d), hoja(x + u * 0.1, y - s * 0.05, 0.105, u > 0 ? -s * 0.35 : Math.PI + s * 0.35, PAL[2]);
        // La flor del medio.
        for (let k = 0; k < 6; k++) { const q = (k / 6) * 2 * Math.PI; g.fillStyle = "#f4ead0"; g.beginPath(); g.arc(x + 0.017 * Math.cos(q), y + 0.017 * Math.sin(q), 0.0105, 0, 7); g.fill(); }
        g.fillStyle = "#c8202a";
        g.beginPath();
        g.arc(x, y, 0.0095, 0, 7);
        g.fill();
      }
    });
    // En el capó y el baúl, el sol con dos volutas.
    arriba(() => {
      for (const z of [M.cuello - 0.52, r1 + 0.25]) {
        for (let k = 0; k < 16; k++) { const q = (k / 16) * 2 * Math.PI, l = k % 2 ? 0.115 : 0.145, d = 0.16; g.fillStyle = k % 2 ? "#c8202a" : "#e8b81c"; g.beginPath(); g.moveTo(0.06 * Math.cos(q - d), z + 0.06 * Math.sin(q - d)); g.lineTo(l * Math.cos(q), z + l * Math.sin(q)); g.lineTo(0.06 * Math.cos(q + d), z + 0.06 * Math.sin(q + d)); g.fill(); }
        g.fillStyle = "#f2c531";
        g.beginPath();
        g.arc(0, z, 0.064, 0, 7);
        g.fill();
        g.strokeStyle = "#7a4a08";
        g.lineWidth = 0.004;
        g.stroke();
        for (const s of [-1, 1]) voluta(s * 0.26, z, 0.082, s, PAL[3]), voluta(s * 0.42, z, 0.055, s, PAL[0]);
      }
    });
  }
  if (v === 8) {
    // Llamas que nacen en la trompa y se estiran para atrás.
    const lengua = (c, z0, base, L, h, k) => {
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(-2.5, base - 0.25);
      g.lineTo(-2.5, base + h);
      let x = z0;
      g.lineTo(x, base + h);
      const N = 5;
      for (let i = 0; i < N; i++) {
        const y = base + h - ((i + 0.15) * h) / N * 1.15, l = L * (0.55 + 0.45 * Math.sin(1.1 + i * 2.1)) * k, d = h / N;
        g.bezierCurveTo(x + l * 0.35, y + d * 0.55, x + l * 0.55, y - d * 0.5, x + l, y + d * 0.62);
        g.bezierCurveTo(x + l * 0.62, y - d * 0.95, x + l * 0.3, y - d * 0.75, x + 0.03, y - d * 0.45);
      }
      g.lineTo(x, base - 0.25);
      g.fill();
    };
    costado(() => {
      const b = y0 + 0.16, h = y1 - y0 - 0.2;
      lengua(c1, r0 - 0.05, b, 1.75, h, 1);
      lengua(0xf08a1c, r0 - 0.09, b + 0.02, 1.6, h - 0.05, 0.86);
      lengua(0xf6d13a, r0 - 0.13, b + 0.045, 1.45, h - 0.11, 0.66);
    });
    arriba(() => {
      for (const [c, k, d] of [[c1, 1, 0], [0xf08a1c, 0.84, 0.03], [0xf6d13a, 0.62, 0.06]]) {
        g.fillStyle = css(c);
        g.beginPath();
        g.moveTo(-1, -2.5);
        const base = M.z0 + 0.22 - d;
        g.lineTo(-1, base);
        for (let i = 0; i < 7; i++) {
          const x = -0.7 + i * 0.2, l = (0.42 + 0.3 * Math.sin(i * 2.3 + 0.8)) * k;
          g.bezierCurveTo(x + 0.02, base + l * 0.4, x + 0.12, base + l * 0.5, x + 0.1, base + l);
          g.bezierCurveTo(x + 0.17, base + l * 0.55, x + 0.17, base + l * 0.25, x + 0.2, base + 0.02);
        }
        g.lineTo(1, -2.5);
        g.fill();
      }
    });
  }
  if (v === 9) {
    // Camuflado: manchas de tres tonos, siempre las mismas.
    let sem = 7;
    const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647,
      tono = (k) => { const q = new T.Color(c1); q.multiplyScalar(k); return "#" + q.getHexString(); },
      manchas = (x0, x1, a, b) => {
        for (let i = 0; i < ((x1 - x0) * (b - a)) / 0.035; i++) {
          const x = x0 + azar() * (x1 - x0), y = a + azar() * (b - a), R = 0.09 + 0.12 * azar(), P = Array.from({ length: 9 }, (_, k) => { const q = (k / 9) * 2 * Math.PI, w = R * (0.55 + 0.65 * azar()); return [x + 1.45 * w * Math.cos(q), y + 0.7 * w * Math.sin(q)]; });
          g.fillStyle = [tono(1), tono(0.42), tono(0.12)][i % 3];
          g.beginPath();
          P.forEach((p, k) => { const s = P[(k + 1) % 9]; g[k ? "quadraticCurveTo" : "moveTo"](...(k ? [...p, (p[0] + s[0]) / 2, (p[1] + s[1]) / 2] : [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2])); });
          g.fill();
        }
      };
    costado(() => ((sem = 7), manchas(-2.5, 2.5, 0, 1.1)));
    arriba(() => ((sem = 11), manchas(-1, 1, -2.5, 2.5)));
  }
  if (e.numero) {
    const rueda = (x, y, R, giro) => {
      g.save();
      g.translate(x, y);
      g.rotate(giro);
      g.fillStyle = "#101215";
      g.beginPath();
      g.arc(0, 0, R + 0.014 * PX, 0, 7);
      g.fill();
      g.fillStyle = "#f2f2ee";
      g.beginPath();
      g.arc(0, 0, R, 0, 7);
      g.fill();
      g.fillStyle = "#101215";
      g.font = `900 ${R * [0, 1.62, 1.3, 0.96][e.numero.length]}px "Arial Black", Arial, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const m = g.measureText(e.numero);
      g.fillText(e.numero, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      g.restore();
    };
    g.setTransform(1, 0, 0, 1, 0, 0);
    const { R: Rm, y: ym } = discoDe(M),
      R = Rm * PX,
      y = (1.1 - ym) * PX;
    rueda((M.puerta + 2.5) * PX, y, R, 0);
    rueda((2.5 - M.puerta) * PX, COSTADO + y, R, 0);
    // El del techo se lee de atrás.
    if (M.techo1 - M.techo0 > 0.5) rueda(((M.techo0 + M.techo1) / 2 + 2.5) * PX, 2 * COSTADO + ARRIBA / 2, 0.27 * PX, -Math.PI / 2);
  }
  if (e.patente) dibujaPatente(g, e.patente, ...PLACA);
}
/** La chapa patente como las de verdad: la de dos letras, tres números y dos letras, blanca con la banda azul; la de tres letras y tres números, negra. */
export function dibujaPatente(g, texto, x, y, w, h) {
  const nueva = mercosur(texto);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = nueva ? "#f4f4f0" : "#0b0b0c";
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (nueva) {
    g.fillStyle = "#1b4697";
    g.fillRect(x - 2, y - 2, w + 4, h * 0.235 + 2);
    g.fillStyle = "#fff";
    g.font = `bold ${h * 0.15}px Arial`;
    g.fillText("REPÚBLICA ARGENTINA", x + w / 2, y + h * 0.125, w * 0.62);
    g.fillStyle = "#74acdf";
    g.fillRect(x + w * 0.885, y + h * 0.05, w * 0.075, h * 0.135);
    g.fillStyle = "#fff";
    g.fillRect(x + w * 0.885, y + h * 0.095, w * 0.075, h * 0.045);
  }
  g.strokeStyle = nueva ? "#1b1d22" : "#e8e8e4";
  g.lineWidth = h * 0.025;
  g.strokeRect(x + h * 0.035, y + h * 0.035, w - h * 0.07, h * 0.93);
  g.fillStyle = nueva ? "#10141c" : "#f0f0ec";
  g.font = `bold ${h * (nueva ? 0.68 : 0.74)}px Arial`;
  g.fillText(texto, x + w / 2, y + h * (nueva ? 0.63 : 0.55), w * 0.92);
  g.restore();
}
let lamina = null;
/** Rehace la lámina si hace falta. Sin vinilos ni patente propia se suelta la memoria. */
export function ponCalcos(e, color, M) {
  const hay = e.vinilo > 0 || !!e.numero;
  U.hayCalco.value = hay ? 1 : 0;
  if (e.numero) U.disco.value.set(M.puerta, discoDe(M).y, discoDe(M).R + 0.02);
  else U.disco.value.z = 0;
  if (!hay && !e.patente) {
    U.calcos.value = VACIA;
    lamina?.t.dispose();
    lamina = null;
    return;
  }
  // El color de la chapa sólo cuenta para el filete de la cuña.
  const clave = [e.vinilo, e.vinilo === 5 ? color : 0, e.colorVinilo, e.numero, e.patente, M.nombre].join();
  if (lamina?.clave !== clave) {
    if (!lamina) {
      const c = document.createElement("canvas");
      c.width = ANCHO;
      c.height = ALTO;
      const t = new T.CanvasTexture(c);
      Object.assign(t, { flipY: false, colorSpace: T.SRGBColorSpace, premultiplyAlpha: true, anisotropy: 8 });
      lamina = { c, t, g: c.getContext("2d") };
    }
    dibujaCalcos(lamina.g, e, color, M);
    lamina.t.needsUpdate = true;
    lamina.clave = clave;
  }
  U.calcos.value = lamina.t;
}
export { FABRICA };
