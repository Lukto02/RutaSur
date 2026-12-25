// El material de lo de adentro: uno solo para el plástico, la tela, la cuerina, el cromo, la piel y los relojes (MAT, interior-malla.js), con su grano
// hecho por cuenta, la luz del cielo que de verdad entra (interior-luz.js), la del instrumental de noche y los espejos (espejos.js).
import * as T from "three";
import { NIGHT } from "./models.js";
import { ESPEJO, ESPEJO_GLSL } from "./espejos.js";

let material = null;
export const U = {
  // Desde dónde se mira, en los ejes del auto, y la caja de la cabina: medio ancho y cintura.
  ojoI: { value: new T.Vector3() },
  cajaI: { value: new T.Vector2(0.7, 1) },
  lamI: { value: null },
  // Los dígitos que cambian (el velocímetro digital): 10 es apagado.
  digI: { value: new T.Vector4(0, 0, 0, 0) },
  // De qué color se prende el instrumental de noche, y dónde está.
  nocheI: { value: new T.Color(1, 1, 1) },
  cuadroI: { value: new T.Vector3() },
  // La luz de cortesía: con una puerta abierta.
  techoI: { value: 0 },
};
// Aspereza y metal de cada material, en el orden de MAT.
const RM = [[0.62, 0], [0.42, 0], [0.96, 0], [0.5, 0], [0.24, 1], [0.86, 0], [1, 0], [0.52, 0], [0.34, 0], [0.4, 0], [0.96, 0], [0.04, 1], [0.97, 0], [0.13, 0], [0.5, 0], [0.4, 0]];
export function pintura() {
  if (material) return material;
  material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: T.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night: NIGHT }, U, ESPEJO);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 dato;\nattribute vec2 lam;\nvarying vec3 vI, vReposo;\nvarying vec2 vLuz, vLam;\nflat varying vec2 vMat;")
      .replace("#include <project_vertex>", "vI = transformed;\n#include <project_vertex>")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLuz = dato.xz; vMat = vec2(floor(dato.y + 0.01), floor(fract(dato.y + 0.01) * 20.0)); vReposo = position; vLam = lam;")
      // Un hueso por vértice: la cuenta de three mezcla cuatro y lee dieciséis texeles. bindMatrixInverse: los huesos vienen en
      // el mundo (en la vitrina, con el auto en el origen, sin ella parecía andar).
      .replace("#include <skinbase_vertex>", "mat4 huesoI = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;")
      .replace("#include <skinnormal_vertex>", "objectNormal = mat3(huesoI) * objectNormal;")
      .replace("#include <skinning_vertex>", "transformed = (huesoI * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
uniform float night, techoI;
uniform vec3 ojoI, nocheI, cuadroI;
uniform vec2 cajaI;
uniform vec4 digI;
uniform sampler2D lamI;
varying vec3 vI, vReposo;
varying vec2 vLuz, vLam;
flat varying vec2 vMat;
const vec2 RMI[16] = vec2[16](${RM.map(([r, m]) => `vec2(${r.toFixed(2)}, ${m.toFixed(1)})`).join(", ")});
float azarI(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float ruidoI(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(azarI(i), azarI(i + vec3(1, 0, 0)), f.x), mix(azarI(i + vec3(0, 1, 0)), azarI(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(azarI(i + vec3(0, 0, 1)), azarI(i + vec3(1, 0, 1)), f.x), mix(azarI(i + vec3(0, 1, 1)), azarI(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// El grano: lo que sobresale (en milímetros, más o menos) y cuánto cambia el color. Se apaga cuando no entra en el píxel.
vec2 granoI(int m, vec3 p, float px) {
  #define APAGA(l) (1.0 - smoothstep(0.25, 0.75, px / (l)))
  vec2 s = vec2(0.0);
  if (m == 0 || m == 14 || m == 3) { float l = m == 0 ? 0.0022 : 0.0034; float r = ruidoI(p / l); s = vec2(m == 0 ? r * 0.16 : -0.3 * smoothstep(0.55, 0.75, r), (r - 0.5) * 0.1) * APAGA(l); }
  else if (m == 2 || m == 10) { float l = m == 2 ? 0.0026 : 0.0018; vec3 q = p * 6.2832 / l; float h = sin(q.x + q.y * 0.35) * sin(q.y + q.z * 0.9); s = vec2(0.12 * h, 0.13 * h + 0.16 * (ruidoI(p * 90.0) - 0.5)) * APAGA(l); }
  else if (m == 6 || m == 12) { float l = m == 6 ? 0.004 : 0.0022, r = ruidoI(p / l); s = vec2((m == 6 ? 0.6 : 0.1) * r, (r - 0.5) * (m == 6 ? 0.55 : 0.12)) * APAGA(l); }
  else if (m == 7) { float r = ruidoI(p / 0.0016), g = ruidoI(p * 60.0); s = vec2(0.07 * r * APAGA(0.0016), 0.1 * (g - 0.5)); }
  else if (m == 8) { vec3 q = vec3(p.x * 2.6, p.y * 46.0, p.z * 46.0); float v = ruidoI(q + 2.2 * ruidoI(vec3(p.x * 7.0, p.y * 22.0, p.z * 22.0))); s = vec2(0.0, 0.9 * (v - 0.5) + 0.22 * (ruidoI(vec3(p.x * 40.0, p.yz * 700.0)) - 0.5) * APAGA(0.0015)); }
  return s;
}
${ESPEJO_GLSL}`)
      // Por el costado se ve sólo por la ventanilla: con la puerta abollada, ni un apoyabrazos ni un codo asoma por la chapa.
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
  // Con la puerta abierta (cajaI.y en -9), por ahí se ve todo.
  if (cajaI.y > 0.0 && abs(ojoI.x) > cajaI.x) {
    float tI = clamp((sign(ojoI.x) * cajaI.x - ojoI.x) / min(-1e-4, (vI.x - ojoI.x) * sign(ojoI.x)) * sign(ojoI.x), 0.0, 1.0);
    if (mix(ojoI.y, vI.y, tI) < cajaI.y) discard;
  }
  int mI = int(vMat.x + 0.5);
  float pxI = length(fwidth(vReposo));
  vec2 gI = granoI(mI, vReposo, pxI);
  vec3 laI = vec3(0.0);`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  if (mI == 9 || mI == 15) {
    vec2 uI = vLam;
    if (mI == 15) { float dI = vMat.y < 1.5 ? digI.x : vMat.y < 2.5 ? digI.y : digI.z; uI.x += dI * 0.0625; }
    // Las bandas de fibra tejida del 208 son la lámina sin lugar en ella.
    if (vLam.x + vLam.y < 1e-5) { vec2 cI = floor(vReposo.xy / 0.0034); float k = mod(cI.x + cI.y, 2.0); diffuseColor.rgb *= 0.75 + 0.5 * k * (1.0 - smoothstep(0.3, 0.9, pxI / 0.0034)); }
    else { vec4 xI = texture2D(lamI, uI); if (xI.a < 0.35 || (mI == 15 && uI.x > 0.6249)) discard; laI = xI.rgb * vColor.rgb; diffuseColor.rgb = laI; }
  }
  // Ningún plástico negro es negro del todo: el polvo y el grano lo levantan.
  if (mI < 9 && mI != 7) diffuseColor.rgb += 0.013 * (1.0 - diffuseColor.rgb);
  diffuseColor.rgb *= 1.0 + gI.y;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = RMI[mI].x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = RMI[mI].y;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  if (gI.x != 0.0) {
    vec3 sxI = dFdx(vViewPosition), syI = dFdy(vViewPosition), r1I = cross(syI, normal), r2I = cross(normal, sxI);
    float detI = dot(sxI, r1I) * faceDirection;
    vec3 gradI = sign(detI) * (dFdx(gI.x) * r1I + dFdy(gI.x) * r2I) * 0.0011;
    normal = normalize(abs(detI) * normal - gradI);
  }`)
      // El instrumental, prendido de noche; de día, apenas.
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (vLuz.x > 0.0) {
    vec3 cI = (mI == 9 || mI == 15) ? laI : vColor.rgb;
    float grisI = 1.0 - smoothstep(0.1, 0.4, max(cI.r, max(cI.g, cI.b)) - min(cI.r, min(cI.g, cI.b)));
    totalEmissiveRadiance += cI * (vLuz.x > 1.5 ? vec3(0.35 * vLuz.x * mix(1.0, 0.55, night)) : vLuz.x * mix(vec3(1.0), nocheI, grisI) * (0.1 + 1.05 * night));
  }`)
      // La luz del cielo que entra por los vidrios (vLuz.y), y de noche la del instrumental en las manos, el aro y quien maneja.
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
  {
    vec3 nI = normalize(cross(dFdx(vI), dFdy(vI)));
    if (dot(nI, vI - ojoI) > 0.0) nI = -nI;
    float eI = vLuz.y;
    if (cajaI.y < 0.0) eI = max(eI, 0.5);
    reflectedLight.indirectDiffuse = mix(vec3(dot(reflectedLight.indirectDiffuse, vec3(0.3, 0.55, 0.15))), reflectedLight.indirectDiffuse, 0.55) * (0.6 + 8.0 * eI) * (mI == 7 ? 0.5 : 1.0);
    // Lo que rebota adentro: del sol que pega en el tablero y las butacas.
    vec3 haciaI = cuadroI - vI;
    float dI = dot(haciaI, haciaI);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * nocheI * night * 0.02 * max(0.12, dot(nI, haciaI) / sqrt(dI + 1e-4)) / (0.05 + dI + 3.0 * dI * dI);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * techoI * (0.03 + 0.09 * night) * (0.5 + 0.5 * nI.y);
    if (mI == 7) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.12, 0.03, 0.015) * dot(reflectedLight.directDiffuse, vec3(0.6));
    reflectedLight.indirectSpecular *= min(1.0, 0.08 + 1.7 * eI);
    if (mI == 11 && espejoOn > 0.5) { reflectedLight.indirectSpecular = vec3(0.0); reflectedLight.directSpecular = vec3(0.0); totalEmissiveRadiance = espejoAdentro(vI, reflect(normalize(vI - ojoI), nI)); }
  }`);
  };
  material.customProgramCacheKey = () => "interior-3";
  return material;
}
