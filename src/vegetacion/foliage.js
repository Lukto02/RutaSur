import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { nightUniforms } from "../cielo/daylight.js";
import { conCine } from "../graficos/cine.js";
import { conViento } from "../cielo/viento.js";
import { hojasCine, cortezaCine } from "../graficos/cine-arboles.js"; // Ultra
import { regional } from "../barrios/regional.js"; // arbolado de vereda por ciudad
// Luz que pasa a través de las hojas y rebota adentro de la copa. Una copa a la sombra de un
// edificio sólo recibía el cielo (un cuarto del sol) sobre un verde oscuro y salía negra (co1);
// las fotos muestran las copas a la sombra verde oscuro, no negras.
// La luz que pasa entre las hojas y rebota adentro de la copa. Es luz del día: de noche se apaga
// (con el contraste nuevo de post.js las copas salían verdes a las 21, como al atardecer; tanda 4).
// Los faros en las hojas. Las matas tienen la normal hacia arriba (para el sol) y el faro llega casi horizontal: recibían cero y eran
// siluetas negras sobre el piso iluminado (vado de Altas Cumbres, 23/12). Una hoja recibe luz de cualquier lado: una parte fija.
const FARO_HOJA = (k) => `#include <lights_fragment_end>
#if NUM_SPOT_LIGHTS > 0
{ IncidentLight faroHoja; getSpotLightInfo(spotLights[0], geometryPosition, faroHoja);
  reflectedLight.directDiffuse += faroHoja.color * ${k} * BRDF_Lambert(material.diffuseColor); }
#endif`;
const LEAF_GLOW = `${FARO_HOJA("0.4")}
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.3, .36, .26) * (1. - .95 * leafNight);`;
// El uniforme `leafNight` (el `night` de daylight.js) para los shaders que usan LEAF_GLOW.
const withNight = (shader) => {
  shader.uniforms.leafNight = nightUniforms.night;
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float leafNight;");
};
export function canopy(rand, neutral = false, edge = true) {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = ctx.canvas.height = 256;
  for (let i = 0; i < 3100; i++) {
    const t = rand() * 6.28,
      r =
        118 *
        Math.sqrt(rand()) *
        // Lóbulos desparejos: con uno solo de seis puntas, de lejos cada copa era un hexágono.
        (0.8 + 0.06 * Math.cos(t * 3 + 1.1) + 0.055 * Math.cos(t * 5 + 2.4) + 0.045 * Math.cos(t * 9 + 0.6) + 0.12 * (rand() - 0.5));
    const x = 128 + r * Math.cos(t),
      y = 128 + r * Math.sin(t);
    // Neutral: casi gris y claro, para teñirlo por instancia con el color medido de la copa.
    ctx.fillStyle = neutral
      ? "hsl(" +
        (70 + rand() * 30) +
        ", " +
        (8 + rand() * 14) +
        "%, " +
        (48 + rand() * 34 + (130 - y) * 0.1) +
        "%)"
      : "hsl(" +
        (68 + rand() * 29) +
        ", " +
        (22 + rand() * 23) +
        "%, " +
        (20 + rand() * 18 + (130 - y) * 0.09) +
        "%)";
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + rand() * 8, 2 + rand() * 5, t, 0, 6.29);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const leaf = new T.MeshLambertMaterial({
    map: tex,
    side: T.DoubleSide,
    alphaTest: 0.46,
  });
  leaf.userData.local = true;
  // Los planos que la cámara ve de canto se desvanecen (tramado por píxel): cada copa son tres
  // planos cruzados a 60° y el que quedaba de canto se veía como una raya vertical oscura en el
  // medio de todas las copas (comparación me1 de Mendoza y s3 de Escobar). Los otros dos la tapan.
  if (edge) leaf.onBeforeCompile = (shader) => {
    withNight(shader);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
varying float vEdge;`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vEdge = abs(dot(normalize(transformedNormal), normalize(mvPosition.xyz)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying float vEdge;`)
      // Luz de copa y no de plano: con DoubleSide la cara de atrás de cada plano daba la espalda al
      // sol y al cielo y las copas de los bulevares de Córdoba (co1) salían negras. La normal se
      // inclina hacia arriba: la copa se ilumina como un techo de hojas, clara arriba.
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
normal = normalize(normal * .45 + normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz) * .55);`,
      )
      .replace("#include <lights_fragment_end>", LEAF_GLOW)
      .replace(
        "#include <alphatest_fragment>",
        // Antes era un tramado por píxel de pantalla (ruido de gradiente entrelazado): en las copas lejanas
        // quedaban píxeles sueltos de hoja contra el cielo, puntitos que titilaban. Ahora el canto baja el
        // alfa de la textura, así el plano se achica por las hojas (los bordes de cada hoja se van primero)
        // y no por píxeles sueltos de pantalla.
        `diffuseColor.a *= smoothstep(0.1, 0.32, vEdge);
#include <alphatest_fragment>`,
      );
  };
  if (edge) leaf.customProgramCacheKey = () => "copa-canto";
  return leaf;
}
let leafState = 977;
const tinted = canopy(
  () => (leafState = (1664525 * leafState + 1013904223) >>> 0) / 4294967296,
  true,
);
// Compartido entre teselas: destroy() no lo libera.
tinted.userData.local = false;
// Copas con volumen (calidad de "árbol de vereda" argentino: plátanos, fresnos, tipas, paraísos).
// Antes cada copa eran tres planos cruzados con una mancha de hojas en estrella: de cerca se veían
// las rayas de los planos y la copa entera tenía la misma luz, sin lado al sol ni panza a la sombra.
// Ahora cada copa son cuatro matas (tres alrededor y una arriba) y cada mata son 11 tarjetas de
// hojas dentro de una esfera, con la normal que sale del centro de la mata: la luz cae como en
// una bola de follaje (arriba y del lado del sol, clara; abajo y adentro, oscura) y el contorno
// queda irregular. El color por vértice guarda la oclusión de adentro de la mata.
function leafTexture(rand) {
  const S = 256,
    ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = ctx.canvas.height = S;
  for (let i = 0; i < 1500; i++) {
    const t = rand() * Math.PI * 2,
      // Más hojas en el centro y un borde ralo y recortado.
      r = 120 * Math.pow(rand(), 0.75) * (0.86 + 0.14 * Math.cos(t * 5 + rand()));
    const x = S / 2 + r * Math.cos(t),
      y = S / 2 + r * Math.sin(t);
    if (r > 112 && rand() < 0.5) continue;
    const L = 5 + rand() * 6,
      W = L * (0.38 + 0.22 * rand());
    // Gris verdoso claro: el color de cada árbol lo pone la instancia (medido en la ortofoto).
    const light = 52 + rand() * 30 + (S / 2 - y) * 0.07;
    ctx.fillStyle = `hsl(${78 + rand() * 26}, ${10 + rand() * 18}%, ${light}%)`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.quadraticCurveTo(0, -W, L, 0);
    ctx.quadraticCurveTo(0, W, -L, 0);
    ctx.fill();
    // Nervadura: la mitad de las hojas con la cara de abajo más clara.
    if (rand() < 0.5) {
      ctx.fillStyle = "rgba(255,255,240,.18)";
      ctx.beginPath();
      ctx.moveTo(-L, 0);
      ctx.quadraticCurveTo(0, W, L, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function clumpGeometry(rand, cards = 11) {
  const pos = [],
    nor = [],
    uv = [],
    col = [],
    c = new T.Vector3(),
    n = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    p = new T.Vector3();
  for (let k = 0; k < cards; k++) {
    do c.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
    while (c.lengthSq() > 1);
    c.multiplyScalar(0.5);
    // Tarjetas mirando más bien hacia afuera: de costado la mata no queda hueca.
    n.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
      .normalize()
      .addScaledVector(c.clone().normalize(), 0.8)
      .normalize();
    u.set(0, 1, 0);
    if (Math.abs(n.y) > 0.9) u.set(1, 0, 0);
    u.cross(n).normalize();
    v.crossVectors(n, u);
    const a = rand() * Math.PI * 2,
      s = ((0.85 + 0.3 * rand()) / 2) * (cards < 11 ? 1.12 : 1);
    const du = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).multiplyScalar(s),
      dv = u.clone().multiplyScalar(-Math.sin(a)).addScaledVector(v, Math.cos(a)).multiplyScalar(s);
    const corner = [
      [-1, -1, 0, 0],
      [1, -1, 1, 0],
      [1, 1, 1, 1],
      [-1, 1, 0, 1],
    ];
    for (const q of [0, 1, 2, 0, 2, 3]) {
      const [x, y, tu, tv] = corner[q];
      p.copy(c).addScaledVector(du, x).addScaledVector(dv, y);
      pos.push(p.x, p.y, p.z);
      const m = p.clone().normalize();
      nor.push(m.x, m.y, m.z);
      uv.push(tu, tv);
      // Oclusión: adentro y abajo de la mata, más oscuro.
      const ao = (0.55 + 0.45 * Math.min(1, p.length() / 0.95)) * (0.8 + 0.2 * Math.max(-1, Math.min(1, p.y * 1.3)));
      col.push(ao, ao, ao);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  return g;
}
// Tronco con cuatro ramas que suben abiertas hasta la copa (unidad: alto 1, centrado como el
// cilindro de antes; la instancia lo estira al alto del tronco más un tercio de la copa).
function trunkGeometry(rand) {
  const parts = [new T.CylinderGeometry(0.075, 0.16, 1, 7, 2)];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rand() * 0.8,
      from = new T.Vector3(0, 0.12 + 0.12 * rand(), 0),
      to = new T.Vector3(Math.cos(a) * (0.9 + 0.5 * rand()), 0.62 + 0.25 * rand(), Math.sin(a) * (0.9 + 0.5 * rand()));
    const d = to.clone().sub(from),
      b = new T.CylinderGeometry(0.025, 0.06, d.length(), 5, 1);
    b.translate(0, d.length() / 2, 0);
    b.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    b.translate(from.x, from.y, from.z);
    parts.push(b);
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

// Árbol pelado (`bare`): viaja en el color de instancia, +4 en el rojo (son floats, no se
// recortan). El vértice lo saca del color y deja un tercio de las tarjetas: quedan las ramas y el
// cielo atrás, como los plátanos de invierno de co1. También en la sombra.
const BARE_VERTEX = (s) =>
  s
    .replace("#include <common>", "#include <common>\nvarying float vBare;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_INSTANCING_COLOR
  vBare = step(3.5, instanceColor.r);
  // Palmera (marca en la matriz, abajo): los brazos del penacho caen hacia la punta.
  if (instanceMatrix[0].w > 0.) transformed.y -= 1.5 * dot(transformed.xz, transformed.xz);
  // Pelado: quedan un tercio de las tarjetas, enteras (gl_VertexID / 6 es la tarjeta: la mata no
  // tiene índice). Las otras se achican a un punto. Antes se recortaban celdas de 1/9 de la
  // textura y de cerca se veían cuadrados oscuros sueltos (sierras de Córdoba, copina).
  if (vBare > .5 && fract(sin(float(gl_VertexID / 6) * 12.9898 + float(gl_InstanceID) * 78.233) * 43758.5453) > .33)
    transformed = vec3(0.);
#else
  vBare = 0.;
#endif`,
    )
    // En Lambert el color (color_vertex) va antes que la posición (begin_vertex): el flag se lee
    // en los dos lugares (el material de sombra no tiene color_vertex).
    .replace(
      "#include <color_vertex>",
      `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  vBare = step(3.5, instanceColor.r);
#endif
#if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
  vColor.x -= 4. * vBare * color.x;
#endif`,
    );
const BARE_FRAGMENT = (s) =>
  s.replace("#include <common>", "#include <common>\nvarying float vBare;").replace(
    "#include <alphatest_fragment>",
    `#include <alphatest_fragment>`,
  );
const leafRand = () => (leafState = (1664525 * leafState + 1013904223) >>> 0) / 4294967296;
const leaves = new T.MeshLambertMaterial({
  map: leafTexture(leafRand),
  vertexColors: true,
  side: T.DoubleSide,
  alphaTest: 0.5,
  // Con MSAA (post.js en alta, el lienzo en baja) el borde de cada hoja sale suavizado.
  alphaToCoverage: true,
});
leaves.userData.local = false;
leaves.onBeforeCompile = (shader) => {
  withNight(shader);
  shader.vertexShader = BARE_VERTEX(shader.vertexShader);
  shader.fragmentShader = BARE_FRAGMENT(shader.fragmentShader)
    // La normal de la mata no se da vuelta en la cara de atrás de cada tarjeta: si no, la mitad
    // de las tarjetas quedaba con la luz al revés.
    .replace("#include <lights_fragment_end>", LEAF_GLOW)
    .replace(
      "#include <normal_fragment_begin>",
      `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;`,
    )
    // Lejos, el mipmap promedia hojas con huecos y el alfa cae bajo el corte: la copa se
    // deshilachaba. Se compensa según el nivel de mip.
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
diffuseColor.a *= 1. + .4 * max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 256.));`,
    )
    // Las tarjetas que la cámara ve de canto se desvanecen, como en canopy(): bajando el alfa de la
    // textura (se van primero los bordes de cada hoja). Era un tramado por píxel de pantalla y en las
    // tarjetas de canto contra el cielo quedaba una grilla de puntitos (escobar, tanda 5).
    .replace(
      "#include <alphatest_fragment>",
      `{ vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  diffuseColor.a *= smoothstep(.06, .28, abs(dot(fn, normalize(vViewPosition)))); }
#include <alphatest_fragment>`,
    );
};
leaves.customProgramCacheKey = () => "matas-palma";
conCine(conViento(leaves, "copa"), hojasCine, "hojas");
// Sombra de las matas. La de three corta el alfa sin compensar el mipmap: desde la cámara de la
// sombra (5 cm por texel) la textura se lee en un mip alto, el alfa promedio queda bajo 0,5 y las
// copas no hacían sombra en la calle (c38: sólo las de los autos). Mismo refuerzo que arriba y
// casi el doble de alfa: una copa real deja pasar poco sol y la sombra salía a medias (gris).
const leafDepth = new T.MeshDepthMaterial({ map: leaves.map, alphaTest: 0.5, side: T.DoubleSide });
leafDepth.onBeforeCompile = (shader) => {
  shader.vertexShader = BARE_VERTEX(shader.vertexShader);
  shader.fragmentShader = BARE_FRAGMENT(shader.fragmentShader).replace(
    "#include <map_fragment>",
    `#include <map_fragment>
diffuseColor.a *= min(2.3, 1.1 + .4 * max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 256.)));`,
  // (Gráficos, tanda 4) El refuerzo de cerca bajó de 1,8 a 1,1: en la cascada cercana ya llegaba al
  // tope y toda la mata pasaba el corte, una mancha pareja. Con el corte al azar de abajo da moteado.
  // min(2,3) (datos): en la cascada lejana un texel de sombra cubre media tarjeta, el refuerzo crecía
  // sin tope y cada tarjeta hacía sombra entera: el suelo de Misiones salía casi negro en manchas
  // grandes (brillo 16 contra 40 sin sombra de las matas; survey/suelo-pixel.mjs + survey/brillo.mjs).
  ).replace(
    "#include <alphatest_fragment>",
    // Corte con umbral al azar por texel de la hoja (fijo en la textura: no titila) en vez de 0,5: la
    // sombra deja pasar sol en proporción al alfa. Con el corte fijo y el refuerzo, cada mata daba una
    // sombra ovalada pareja, como un charco oscuro suelto en la calle (Mendoza, tanda 4); ahora es
    // moteada y con el borde ralo, como la de una copa.
    `float leafCut = fract(sin(dot(floor(vMapUv * 384.), vec2(12.9898, 78.233))) * 43758.5453);
if (diffuseColor.a < mix(.35, .98, leafCut)) discard;`,
  );
};
leafDepth.customProgramCacheKey = () => "matas-sombra-moteada-palma";
// 8 tarjetas por mata (eran 11): un 27 % menos de triángulos en las copas, que son la mayor parte
// de los de la escena; con la tarjeta un poco más grande la mata no se ve más rala.
const clump = clumpGeometry(leafRand, 8);
const barkMap = new T.TextureLoader().load("/tex/corteza.jpg");
barkMap.colorSpace = T.SRGBColorSpace;
barkMap.wrapS = barkMap.wrapT = T.RepeatWrapping;
barkMap.repeat.set(1, 3);
const bark = new T.MeshLambertMaterial({ map: barkMap, color: 0xffffff });
// Tono de la corteza: [r, g, b sobre la de siempre, cuánto de placas (plátano: manchones claros y oscuros de la corteza que se cae)].
// El plátano y el eucalipto son casi blancos, el álamo gris claro, el palo borracho verdoso, el lapacho y la tipa oscuros.
const CORTEZA = [[1, 1, 1, 0], [1.75, 1.75, 1.6, 0.6], [1.9, 1.8, 1.65, 0.35], [1.45, 1.5, 1.35, 0.1], [1.05, 1.25, 0.85, 0], [0.7, 0.68, 0.66, 0], [1.1, 0.88, 0.76, 0]];
const TONO = { platano: 1, pelado: 1, eucalipto: 2, alamo: 3, lenga: 3, serbal: 3, coihue: 3, borracho: 4, lapacho: 5, lapachoRosa: 5, tipa: 5, algarrobo: 5, quebracho: 5, pino: 6, araucaria: 6, molle: 6 };
// Puntas del tronco de trunkGeometry (cilindro de 7 lados y 2 tramos con sus tapas, sin índice).
const FUSTE = 7 * 2 * 6 + 7 * 2 * 3;
// Corteza gris parda (tanda 16): la textura es de un marrón rojizo oscuro y en todas las comparaciones los troncos de la
// calle (plátano, fresno, tilo) son grises y bastante más claros. Queda el dibujo de la textura con otro color.
// Las ramas de adentro de la copa, a la sombra de las hojas: con la corteza clara asomaban como palos blancos.
bark.onBeforeCompile = (shader) => {
  shader.vertexShader = "varying float barkY; flat varying int barkT;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 barkY=position.y; barkT=0;
#ifdef USE_INSTANCING
 barkT=int(instanceMatrix[1].w*1e6+.5); // el tono de la corteza (CORTEZA), en otro elemento de la matriz que siempre es 0
 // Fuste solo (palmeras y coníferas de vereda): la marca va en un elemento de la matriz que siempre es 0 y las
 // ramas, que vienen después de las ${FUSTE} puntas del tronco, se juntan en un punto. Así no hace falta otra malla.
 if (instanceMatrix[0].w > 5e-6 && gl_VertexID >= ${FUSTE}) transformed = vec3(0., -.5, 0.);
#endif`);
  shader.fragmentShader = `varying float barkY; flat varying int barkT;\nconst vec4 CORTEZAS[${CORTEZA.length}]=vec4[](${CORTEZA.map((q) => `vec4(${q.map((x) => x.toFixed(2)).join()})`).join()});\n` + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    "#include <map_fragment>\n { float l=dot(diffuseColor.rgb,vec3(.3,.59,.11)); vec4 tc=CORTEZAS[clamp(barkT,0,CORTEZAS.length()-1)]; l=mix(l,step(.13,l)*.13+.06,tc.a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.1,1.,.86)*l,.75)*tc.rgb*mix(1.6,.6,smoothstep(.05,.28,barkY)); }",
  );
};
bark.customProgramCacheKey = () => "corteza-fuste-tono";
conCine(bark, cortezaCine, "corteza");
const stem = trunkGeometry(leafRand);
// Fuste recto (biomas): pinos y árboles de plantación, un solo tronco hasta la punta, con muñones de ramas
// secas abajo de la copa. El `stem` de siempre abre cuatro ramas en V arriba del tronco y, en un pino
// alto, salían como púas por encima de la copa.
const zeroM = new T.Matrix4().makeScale(0, 0, 0);
const pole = (() => {
  const parts = [new T.CylinderGeometry(0.035, 0.16, 1, 6, 1)];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4,
      h = -0.15 + 0.04 * k, // el cilindro va de -0,5 a 0,5: muñones entre el 35 y el 60 % del alto
      b = new T.CylinderGeometry(0.008, 0.018, 0.55, 3, 1).translate(0, 0.27, 0);
    b.rotateZ(1.25 + 0.15 * (k % 2)).rotateY(a).translate(0, h, 0);
    parts.push(b);
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
})();
// La copa de lejos y una tira de tronco que baja hasta enterrarse: sin ella un árbol solo en el campo era una copa en el aire (RP 11).
// El tronco toma el medio de la textura, que es todo hoja, y su color va por vértice.
const card = new T.BufferGeometry();
{
  const w = 0.026,
    quad = (x, y0, y1, u0, u1, v0, v1) => [[-x, y0, u0, v0], [x, y0, u1, v0], [x, y1, u1, v1], [-x, y1, u0, v1]],
    v = [...quad(0.5, -0.5, 0.5, 0, 1, 0, 1), ...quad(w, -1.3, -0.15, 0.48, 0.52, 0.48, 0.52)];
  card.setAttribute("position", new T.Float32BufferAttribute(v.flatMap(([x, y]) => [x, y, 0]), 3));
  card.setAttribute("normal", new T.Float32BufferAttribute(v.flatMap(() => [0, 0, 1]), 3));
  card.setAttribute("uv", new T.Float32BufferAttribute(v.flatMap(([, , a, b]) => [a, b]), 2));
  card.setAttribute("color", new T.Float32BufferAttribute(v.flatMap((_, i) => (i < 4 ? [1, 1, 1] : [0.95, 0.5, 0.95])), 3));
  card.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  tinted.vertexColors = true;
}

/**
 * Árboles donde están en la ortofoto: posición, radio de copa y color medidos.
 * trees: [{ x, z, radius, color: [r, g, b] 0..1, forest }] en metros del mundo.
 * Por celda de 256 m arma dos niveles: cerca (tronco con ramas y cuatro matas de hojas, tres
 * alrededor y una arriba, con sombra) y lejos (dos planos cruzados, sin tronco ni sombra). Devuelve las celdas para que
 * World.cull elija cuál mostrar.
 */
export const TREE_NEAR = 380;
const fresno = new T.Color(0.07, 0.115, 0.035);
// Especies por región. Antes todos los árboles eran el mismo, verde saturado; en las fotos de co1
// (Córdoba, septiembre) son plátanos casi pelados y en c38 (Escobar) fresnos verde oliva. Cada
// árbol sortea una especie de la mezcla de su región: tono (en el mismo espacio que el color
// medido ×2,1), tamaño, forma y si está pelado (pocas hojas, sólo las ramas: `bare`).
// La estación no se simula: la mezcla ya trae una parte de caducos pelados donde las fotos los
// muestran así (Córdoba, Cuyo).
// flor: por encima de 1 a propósito: lo multiplican la textura de la hoja (0,3) y la sombra de la mata (0,7). Con el color real de la flor
// los jacarandás salían casi negros.
const SPECIES = {
  fresno: { color: [0.07, 0.115, 0.035] },
  platano: { color: [0.11, 0.15, 0.05], size: 1.1 },
  pelado: { color: [0.2, 0.17, 0.13], bare: 1, size: 1.1 },
  tipa: { color: [0.05, 0.085, 0.03], size: 1.2, flat: 0.25 },
  jacaranda: { color: [0.065, 0.105, 0.07], flor: [0.84, 0.5, 1.6] },
  paraiso: { color: [0.085, 0.12, 0.04], size: 0.85 },
  morera: { color: [0.09, 0.14, 0.035], size: 0.95 },
  alamo: { color: [0.1, 0.13, 0.04], narrow: 1, size: 1.15 },
  lapacho: { color: [0.05, 0.1, 0.03], size: 1.05 },
  lapachoRosa: { color: [0.05, 0.1, 0.03], size: 1.05, flor: [1.3, 0.4, 0.85] }, // con [0,3 0,09 0,16] la copa entera salía marrón (Posadas)
  naranjo: { color: [0.035, 0.07, 0.025], size: 0.6 },
  borracho: { color: [0.06, 0.11, 0.035], size: 1.1, flat: 0.3 },
  sauce: { color: [0.12, 0.16, 0.045], size: 1.1, flat: 0.2 },
  // Especies de campo y monte por bioma (las elige biomes.js/campo.js con `t.species`). `trunk`
  // multiplica el alto del tronco: el eucalipto de los montes de estancia pasa los 20 m, el caldén y
  // el algarrobo son chatos y bajos.
  eucalipto: { color: [0.07, 0.1, 0.065], size: 1.35, trunk: 1.9 },
  // Pino de plantación (taeda, elliotti) y de la costa (biomas): `conifer`, tronco recto y único hasta arriba,
  // copa alta y angosta en pisos que se achican, y las ramas del tronco (las bajas, secas) dentro de la copa.
  pino: { color: [0.03, 0.06, 0.03], size: 1.1, conifer: 1, trunk: 2.4 },
  acacia: { color: [0.06, 0.1, 0.03], size: 0.9 },
  calden: { color: [0.07, 0.1, 0.035], size: 1, flat: 0.35, trunk: 0.6 },
  algarrobo: { color: [0.08, 0.11, 0.04], size: 0.85, flat: 0.3, trunk: 0.6 },
  chanar: { color: [0.09, 0.11, 0.05], size: 0.6, trunk: 0.7 },
  tala: { color: [0.05, 0.08, 0.03], size: 0.65, flat: 0.2, trunk: 0.6 },
  quebracho: { color: [0.06, 0.09, 0.035], size: 1.05, trunk: 1.1 },
  palo_santo: { color: [0.09, 0.13, 0.05], size: 0.8 },
  mistol: { color: [0.06, 0.09, 0.03], size: 0.7 },
  timbo: { color: [0.05, 0.1, 0.03], size: 1.5, flat: 0.35 },
  selva: { color: [0.035, 0.08, 0.025], size: 1.3, trunk: 1.4 },
  cebil: { color: [0.05, 0.09, 0.03], size: 1.2, flat: 0.3 },
  laurel: { color: [0.03, 0.07, 0.025], size: 1.1 },
  aliso: { color: [0.06, 0.1, 0.04], size: 0.9, narrow: 1 },
  araucaria: { color: [0.03, 0.06, 0.025], size: 1.2, flat: 0.45, trunk: 2.2 },
  coihue: { color: [0.03, 0.065, 0.025], size: 1.45, flat: 0.25, trunk: 1.4 },
  lenga: { color: [0.05, 0.09, 0.03], size: 1.1 },
  // Coihue joven: en el borde de la ruta 40 de los Siete Lagos (foto) es una pared cónica, en pisos y con ramas casi desde el suelo.
  renuevo: { color: [0.045, 0.085, 0.03], size: 0.95, conifer: 1, trunk: 0.75 },
  nire: { color: [0.06, 0.09, 0.035], size: 0.7, trunk: 0.6 },
  cipres: { color: [0.03, 0.06, 0.03], size: 1, narrow: 1, trunk: 0.8 },
  ceibo: { color: [0.07, 0.11, 0.04], size: 0.75, flat: 0.2 },
  tamarisco: { color: [0.09, 0.12, 0.07], size: 0.7, trunk: 0.5 },
  queñoa: { color: [0.06, 0.08, 0.04], size: 0.55, trunk: 0.5 },
  molle: { color: [0.05, 0.085, 0.03], size: 0.75, flat: 0.2, trunk: 0.6 },
  coco: { color: [0.05, 0.08, 0.03], size: 0.8, trunk: 0.8 },
  // Arbolado de vereda por ciudad (regional.js). `palm`: fuste solo y penacho de hojas largas.
  pindo: { color: [0.07, 0.12, 0.04], palm: 1 },
  chivato: { color: [0.075, 0.13, 0.035], size: 1.1, flat: 0.42, trunk: 0.8, flor: [1.12, 0.17, 0.05] },
  ficus: { color: [0.028, 0.06, 0.022], size: 0.9, trunk: 0.8 },
  siempreverde: { color: [0.04, 0.075, 0.025], size: 0.75, trunk: 0.8 },
  olmo: { color: [0.06, 0.105, 0.03], size: 0.95 },
  serbal: { color: [0.075, 0.115, 0.045], size: 0.6, trunk: 0.85, flor: [0.56, 0.25, 0.10] },
  // Ciruelo de hoja púrpura (Prunus cerasifera), el árbol de vereda de los pueblos de la cordillera: siempre colorado oscuro.
  ciruelo: { color: [0.05, 0.03, 0.03], size: 0.72, trunk: 0.8, flor: [0.34, 0.075, 0.13], siempre: 1 },
  espinillo_arbol: { color: [0.08, 0.11, 0.04], size: 0.6, flat: 0.3, trunk: 0.5 },
};
// [especie, peso]. La vereda de cada ciudad sale de `regional(lat, lon).arbolado`: antes eran cinco regiones por
// latitud y Corrientes, Posadas y Resistencia llevaban naranjos y palos borrachos de Salta. Acá quedan la mezcla
// sin lugar (pruebas) y la costa de los pinares.
const MIX = {
  pampa: [["fresno", 45], ["platano", 14], ["pelado", 6], ["tipa", 15], ["jacaranda", 10], ["paraiso", 10]],
  // Villas de la costa atlántica (Pinamar, Cariló, Gesell, Mar Azul): las calles de arena van entre pinos y
  // acacias (biomas); el plátano y el fresno de vereda casi no están.
  costa: [["pino", 65], ["acacia", 20], ["tamarisco", 15]],
};
for (const [k, t] of Object.entries(TONO)) SPECIES[k].tono = t;
/** Mezcla de especies de vereda de un lugar: [[especie, peso], ...]. */
export function streetMix(lat, lon) {
  if (lat < -36.9 && lat > -37.45 && lon > -57.15 && lon < -56.6) return MIX.costa;
  const mix = regional(lat, lon).arbolado.filter(([name]) => SPECIES[name]);
  return mix.length ? mix : MIX.pampa;
}
function pickSpecies(mix, rand) {
  let x = rand() * mix.reduce((s, [, w]) => s + w, 0);
  for (const [name, w] of mix) if ((x -= w) < 0) return SPECIES[name];
  return SPECIES.fresno;
}
// `ll(x, z)` da [lat, lon] (World.ll) para elegir la mezcla de especies de la región.
export function measuredTrees(group, trees, height, rand, ll) {
  const cells = new Map();
  for (const t of trees) {
    const key = Math.floor(t.x / 256) + "," + Math.floor(t.z / 256);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  const o = new T.Object3D(),
    c = new T.Color(),
    tone = new T.Color(),
    flag = new T.Color(),
    out = [];
  for (const [key, list] of cells) {
    const [ca, cb] = key.split(",").map(Number),
      mix = ll ? streetMix(...ll(ca * 256 + 128, cb * 256 + 128)) : MIX.pampa;
    const crowns = new T.InstancedMesh(clump, leaves, list.length * 3);
    const tops = new T.InstancedMesh(clump, leaves, list.length);
    const far = new T.InstancedMesh(card, tinted, list.length * 2);
    const trunks = new T.InstancedMesh(stem, bark, list.length);
    // Fustes rectos (pinos, plantaciones): su propia malla, sólo si en la celda hay alguno.
    const straight = mix === MIX.costa || list.some((t) => t.plant || SPECIES[t.species]?.conifer);
    const poles = straight ? new T.InstancedMesh(pole, bark, list.length) : null;
    list.forEach((t, i) => {
      let sp = SPECIES[t.species] || (t.forest > 0.6 ? SPECIES.fresno : pickSpecies(mix, rand));
      // Sin la malla de fustes en la celda, la conífera y la palmera usan el tronco común con las ramas plegadas (bark).
      const solo = sp.palm || (sp.conifer && !poles);
      const r = t.radius * (0.92 + 0.16 * rand()) * (sp.size || 1),
        y = height(t.x, t.z);
      // Copa algo más alta que ancha en el monte. Los sueltos de vereda eran de ~6 m y en las
      // fotos de Escobar (s3, s8, b16) los fresnos y plátanos llegan a 9-15 m, con el tronco libre
      // hasta 3-4 m por la poda: con radio 3, ahora de 9 a 10 m. La segmentación de 15 lugares
      // daba 5 % de vegetación en el juego contra 20 % en las fotos (survey/segcomparar.mjs).
      // Los grandes sueltos (plátanos, fresnos, moreras de vereda) son paraguas: más anchos que
      // altos, con la copa que cubre la calle. Salían como óvalos altos de álamo (me1 de Mendoza,
      // s3 de Escobar); el monte sigue alto y apretado.
      const broad = t.forest > 0.6 || sp.conifer ? 0 : Math.min(1, Math.max(0, (r - 2.5) / 2)),
        wide = sp.conifer ? 2.5 : (2.25 + 0.45 * broad + (sp.flat || 0)) * (sp.narrow ? 0.55 : 1);
      const palma = sp.palm ? 1.5 + 0.5 * Math.min(1, t.radius / 4) : 0;
      let trunk = sp.palm ? 4.2 + 1.1 * Math.min(4, t.radius) * (0.7 + 0.6 * rand()) : (2.2 + r * (0.4 + 0.3 * rand())) * (sp.trunk || 1),
        crownH = sp.palm ? 1.6 * palma : sp.conifer ? r * 2.2 : r * (t.forest > 0.6 ? 1.9 : 1.7 - 0.35 * broad) * (sp.narrow ? 1.5 : 1 - (sp.flat || 0));
      // Los de vereda están podados: la mata más baja (cuelga 0,13 de la copa por debajo del tronco) a 2,6 m, arriba de un auto.
      if (!sp.palm && !sp.conifer && (t.forest <= 0.6 || t.poda)) trunk = Math.max(trunk, 2.6 + 0.13 * crownH);
      const cy = y + trunk + crownH * (sp.palm ? 0 : 0.45);
      // Copa corrida hacia la calle (ortho.worker.js): el tronco se inclina hacia ella.
      const [lx, lz] = t.lean || [0, 0],
        px = t.x + lx,
        pz = t.z + lz;
      // Para mirarlo después en las fotos de la calle (panorama.js) y poder sacarlo.
      t.cy = cy;
      t.low = y + trunk;
      t.at = i;
      const stemH = trunk + crownH * (sp.palm ? 0 : sp.conifer ? 0.85 : 0.3);
      o.position.set(t.x + lx * 0.5, y + stemH / 2, t.z + lz * 0.5);
      o.rotation.set(0, 0, 0);
      if (lx || lz)
        o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(lx, stemH, lz).normalize());
      o.scale.set(0.6 + r * 0.18, Math.hypot(stemH, lx, lz), 0.6 + r * 0.18);
      if (sp.palm) o.scale.x = o.scale.z = 0.85;
      o.updateMatrix();
      if (solo) o.matrix.elements[3] = 1e-5;
      o.matrix.elements[7] = (sp.tono || 0) * 1e-6;
      if (poles && (t.plant || sp.conifer)) {
        poles.setMatrixAt(i, o.matrix);
        trunks.setMatrixAt(i, zeroM);
      } else {
        trunks.setMatrixAt(i, o.matrix);
        if (poles) poles.setMatrixAt(i, zeroM);
      }
      c.setRGB(...t.color, T.SRGBColorSpace).multiplyScalar(2.1);
      // Piso de color: entre edificios altos (Córdoba co1) la copa se mide en la sombra de la
      // ortofoto y salía casi negra; con la luz nueva (sombra propia de la mata + oclusión) los
      // árboles quedaban como siluetas negras. Se levanta al brillo mínimo de una copa y, si no
      // tiene verde, se acerca al verde de un fresno.
      const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      if (lum < 0.12) c.multiplyScalar(Math.min(5, 0.12 / Math.max(lum, 0.004)));
      if (c.g < 1.12 * Math.max(c.r, c.b)) c.lerp(fresno, 0.55);
      // Tono de la especie (60 %) sobre el medido, y algo de variación propia de cada árbol.
      // Uno de cada tres jacarandás y chivatos, florecido (fines de primavera); el serbal, con sus frutos.
      const flor = t.tinte || (sp.flor && (sp.siempre || rand() < 0.34) ? sp.flor : null); // tinte: el color de la copa en una foto (hitos.js)
      c.lerp(tone.setRGB(...(flor || sp.color)), flor ? 0.8 : 0.6).multiplyScalar(0.85 + 0.3 * rand());
      const bare = sp.bare ? 4 : 0;
      const spin = rand() * Math.PI * 2;
      // Medio ancho y medio alto de la copa (los planos de antes medían wide·r por 1,35·crownH y
      // la mancha llegaba al 92 % del plano).
      const Rw = sp.palm ? 1.35 * palma : 0.5 * wide * r,
        Hh = 0.62 * crownH;
      for (let k = 0; k < 4; k++) {
        const up = k < 3;
        // Tres matas alrededor del eje, algo más abajo, y una más chica arriba: el contorno sale
        // abollado y distinto en cada árbol.
        const a = spin + (k * Math.PI * 2) / 3 + (rand() - 0.5) * 0.9,
          out = up ? (0.36 + 0.14 * rand()) * Rw : 0.15 * rand() * Rw,
          s = (up ? 0.66 : 0.6) * (0.88 + 0.24 * rand());
        o.position.set(
          px + Math.cos(a) * out,
          cy + (up ? (rand() - 0.65) * 0.3 * Hh : 0.36 * Hh),
          pz + Math.sin(a) * out,
        );
        o.rotation.set((rand() - 0.5) * 0.6, rand() * Math.PI * 2, (rand() - 0.5) * 0.6);
        o.scale.set(s * Rw, s * Hh * (up ? 1.12 : 0.95), s * Rw);
        if (sp.conifer) {
          // Conífera: cuatro pisos en el eje, de abajo arriba cada vez más angostos (cono).
          const f = [1, 0.74, 0.5, 0.28][k],
            j = 0.9 + 0.2 * rand();
          o.position.set(px + Math.cos(a) * 0.06 * Rw, cy + [-0.42, 0.02, 0.42, 0.78][k] * Hh, pz + Math.sin(a) * 0.06 * Rw);
          o.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
          o.scale.set(f * j * 0.92 * Rw, (k < 3 ? 0.5 : 0.34) * Hh, f * j * 0.92 * Rw);
        }
        if (sp.palm) {
          // Penacho: cuatro matas largas y finas que se cruzan en la punta del fuste (ocho brazos), tres horizontales
          // y una más corta y parada.
          o.position.set(px, cy + (up ? 0.3 : 0.55) * palma, pz);
          o.rotation.set(0, spin + (k * Math.PI) / 3 + 0.5 * (k > 2), up ? 0.12 * (k - 1) : 0);
          o.scale.set((up ? 1.7 : 1.15) * palma, (up ? 0.5 : 0.7) * palma, 0.36 * palma);
        }
        o.updateMatrix();
        if (sp.palm) o.matrix.elements[3] = 1e-6;
        if (up) {
          crowns.setMatrixAt(3 * i + k, o.matrix);
          crowns.setColorAt(3 * i + k, flag.copy(c).setRGB(c.r + bare, c.g, c.b));
        } else {
          tops.setMatrixAt(i, o.matrix);
          flag.copy(c).multiplyScalar(1.1);
          tops.setColorAt(i, flag.setRGB(flag.r + bare, flag.g, flag.b));
        }
        if (k < 2) {
          o.position.set(px, cy, pz);
          o.rotation.set(0, spin + (k * Math.PI) / 2, 0);
          o.scale.set(sp.palm ? 2.3 * palma : wide * r, (sp.palm ? 0.7 : 1.35) * crownH, 1);
          o.updateMatrix();
          far.setMatrixAt(2 * i + k, o.matrix);
          far.setColorAt(2 * i + k, c);
        }
      }
    });
    for (const m of [crowns, tops, far, trunks]) m.computeBoundingSphere();
    crowns.castShadow = tops.castShadow = trunks.castShadow = true;
    if (poles) {
      poles.computeBoundingSphere();
      poles.castShadow = true;
    }
    crowns.customDepthMaterial = tops.customDepthMaterial = leafDepth;
    const [a, b] = key.split(",").map(Number);
    const cell = {
      x: a * 256 + 128,
      z: b * 256 + 128,
      near: poles ? [crowns, tops, trunks, poles] : [crowns, tops, trunks],
      far: [far],
      parts: poles ? { crowns, tops, trunks, far, poles } : { crowns, tops, trunks, far },
    };
    for (const t of list) t.cell = cell;
    far.visible = false;
    group.add(crowns, tops, trunks, far);
    if (poles) group.add(poles);
    out.push(cell);
  }
  return out;
}


// Piezas compartidas para las plantas de campo.js (arbustos y viñedos con las mismas hojas).
export const plantParts = { leaves, leafDepth, clump, bark, stem };

// Planos de pasto o de hojas con las normales hacia arriba (matas, palmeras de campo.js) y DoubleSide:
// three da vuelta la normal en la cara de atrás (faceDirection) y esa cara quedaba mirando al piso,
// sin sol ni cielo: la mitad de las matas salía negra sobre el pasto al sol (Mar del Plata, tanda 3).
// Acá la normal no se da vuelta, como en las hojas de los árboles.
export function litFromAbove(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;`,
    ).replace("#include <lights_fragment_end>", FARO_HOJA("0.75"));
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => key() + "|arriba";
  return material;
}
