import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { nightUniforms } from "../cielo/daylight.js";
import { conCine } from "../graficos/cine.js";
import { conViento } from "../cielo/viento.js";
import { hojasCine, cortezaCine } from "../graficos/cine-arboles.js"; // Ultra
import { regional } from "../barrios/regional.js"; // arbolado de vereda por ciudad
import { mesDelJuego } from "../campo/cultivos.js";
import { dibujo as alcance } from "../graficos/graficos.js";
import { ESPECIES, HOJA, LEJOS, PORTES, techoDe, temporada } from "./especies.js";
import { CASILLAS, RAMAS, SILUETAS, dibujaHojas, dibujaSiluetas } from "./hojas-textura.js";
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
// Las copas de cerca. Primero fueron tres planos cruzados; después, cuatro matas de ocho tarjetas con un solo dibujo de hoja para las
// cuarenta especies: todos los árboles eran el mismo, macizos y oscuros. Ahora cada especie tiene su hoja (hojas-textura.js) y su porte
// (PORTES, especies.js), son seis matas de siete tarjetas y la hoja deja pasar el sol en todos los perfiles, no sólo en Ultra.
const CASILLA = 384, // puntos por clase de hoja
  dibujo = dibujaHojas(CASILLA).color;
function hojasTexture() {
  const tex = new T.CanvasTexture(dibujo);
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
// Tronco con cuatro ramas que suben abiertas hasta la copa y se abren en dos (unidad: alto 1, centrado; la instancia lo estira al alto del
// tronco más la parte de la copa a la que llega el eje). El pie se ensancha en las raíces: antes era un caño clavado en la vereda.
const LADOS = 7,
  TRAMOS = 4;
function trunkGeometry(rand) {
  const tronco = new T.CylinderGeometry(0.075, 0.13, 1, LADOS, TRAMOS),
    q = tronco.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const y = q.getY(i),
      a = Math.atan2(q.getZ(i), q.getX(i));
    // Los tramos no son parejos: el de abajo es el pie.
    const h = y < -0.4 ? -0.5 : y < -0.2 ? -0.43 : y < 0.1 ? -0.1 : y < 0.3 ? 0.18 : 0.5,
      k = h === -0.5 ? 1.55 + 0.22 * Math.cos(a * 3) : h === -0.43 ? 1.12 : h === 0.5 ? 0.45 : 1;
    q.setXYZ(i, q.getX(i) * k + (h > -0.4 ? 0.03 * Math.sin(h * 9) : 0), h, q.getZ(i) * k + (h > -0.4 ? 0.025 * Math.cos(h * 7) : 0));
  }
  tronco.computeVertexNormals();
  const parts = [tronco],
    rama = (from, to, r0, r1, lados) => {
      const d = to.clone().sub(from),
        b = new T.CylinderGeometry(r1, r0, d.length(), lados, 1, true);
      b.translate(0, d.length() / 2, 0);
      b.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
      b.translate(from.x, from.y, from.z);
      parts.push(b);
    };
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rand() * 0.8,
      afuera = 0.55 + 0.3 * rand(),
      from = new T.Vector3(0, 0.02 + 0.16 * rand(), 0),
      codo = new T.Vector3(Math.cos(a) * afuera, 0.34 + 0.1 * rand(), Math.sin(a) * afuera);
    rama(from, codo, 0.05, 0.036, 5);
    for (const g of [-0.45, 0.5]) {
      const l = 0.95 + 0.55 * rand();
      rama(codo, new T.Vector3(Math.cos(a + g) * l, 0.56 + 0.3 * rand(), Math.sin(a + g) * l), 0.031, 0.013, 3);
    }
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

// Lo de cada árbol viaja en un elemento de la matriz de instancia que siempre es 0 (el [11]): la clase de hoja y cuántas tarjetas le
// faltan, en octavos (raleo del otoño; el pelado usa la casilla de ramitas). Como el [3] (palmera) y el [7] (corteza), va multiplicado
// por un número muy chico: pesa en la w de la posición y con más se correrían las copas lejos del origen.
const MARCA = 1e-7;
const marca = (casilla, faltan = 0) => (casilla + 8 * faltan) * MARCA;
const HOJA_VERTEX = (s) =>
  s
    .replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vCasilla = vec2(0.);
#ifdef USE_INSTANCING
  // Palmera: los brazos del penacho caen hacia la punta.
  if (instanceMatrix[0].w > 0.) transformed.y -= 1.5 * dot(transformed.xz, transformed.xz);
  { int cod = int(instanceMatrix[2].w * ${(1 / MARCA).toFixed(1)} + .5), cas = cod % 8;
    vCasilla = vec2(float(cas % ${CASILLAS[0]}), float(cas / ${CASILLAS[0]}));
    // Las tarjetas que faltan se achican a un punto, enteras (gl_VertexID / 6 es la tarjeta: la mata no tiene índice).
    if (cod > 7 && fract(sin(float(gl_VertexID / 6) * 12.9898 + float(gl_InstanceID) * 78.233) * 43758.5453) < float(cod / 8) / 8.) transformed = vec3(0.); }
#endif`,
    );
const HOJA_FRAGMENT = (s) => s.replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;");
const LEE_HOJA = (mapa) => `vec4 sampledDiffuseColor = texture2D(${mapa}, (vMapUv + vCasilla) / vec2(${CASILLAS.map((n) => n.toFixed(1)).join()}));
diffuseColor *= sampledDiffuseColor;`;
const NIVEL = `max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * ${CASILLA}.))`;
const leafRand = () => (leafState = (1664525 * leafState + 1013904223) >>> 0) / 4294967296;
const leaves = new T.MeshLambertMaterial({
  map: hojasTexture(),
  vertexColors: true,
  side: T.DoubleSide,
  alphaTest: 0.5,
  // Con MSAA (post.js en alta, el lienzo en baja) el borde de cada hoja sale suavizado.
  alphaToCoverage: true,
});
leaves.userData.local = false;
// La luz que atraviesa la hoja: del lado de atrás se ve amarilla verdosa, más mirando hacia el sol. Una parte no mira la sombra: adentro de la
// copa siempre se cuela sol. Estaba sólo en Ultra y en Alta la mitad de cada copa era casi negra.
const CONTRALUZ = `${LEAF_GLOW}
#if NUM_SUN_LIGHTS > 0
{ vec3 L = sunLights[0].direction; float k = max(dot(-normalize(vViewPosition), L), 0.), atras = max(-dot(normal, L), 0.);
  reflectedLight.directDiffuse += (directLight.color * (.42 * atras + .8 * k * k * k) + sunLights[0].color * .055) * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.14, 1.24, .45); }
#endif`;
leaves.onBeforeCompile = (shader) => {
  withNight(shader);
  shader.vertexShader = HOJA_VERTEX(shader.vertexShader);
  shader.fragmentShader = HOJA_FRAGMENT(shader.fragmentShader)
    // La normal de la mata no se da vuelta en la cara de atrás de cada tarjeta: si no, la mitad
    // de las tarjetas quedaba con la luz al revés.
    .replace("#include <lights_fragment_end>", CONTRALUZ)
    .replace(
      "#include <normal_fragment_begin>",
      `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;`,
    )
    // Lejos, el mipmap promedia hojas con huecos y el alfa cae bajo el corte: la copa se
    // deshilachaba. Se compensa según el nivel de mip.
    .replace("#include <map_fragment>", `${LEE_HOJA("map")}
diffuseColor.a *= 1. + .4 * ${NIVEL};`)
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
leaves.customProgramCacheKey = () => "matas-especie";
conCine(conViento(leaves, "copa"), hojasCine, "hojas");
// Sombra de las matas. La de three corta el alfa sin compensar el mipmap: desde la cámara de la
// sombra (5 cm por texel) la textura se lee en un mip alto, el alfa promedio queda bajo 0,5 y las
// copas no hacían sombra en la calle (c38: sólo las de los autos).
const leafDepth = new T.MeshDepthMaterial({ map: leaves.map, alphaTest: 0.5, side: T.DoubleSide });
leafDepth.onBeforeCompile = (shader) => {
  shader.vertexShader = HOJA_VERTEX(shader.vertexShader);
  shader.fragmentShader = HOJA_FRAGMENT(shader.fragmentShader)
    // El refuerzo con tope (2,3): en la cascada lejana un texel de sombra cubre media tarjeta, el refuerzo crecía sin tope y cada tarjeta
    // hacía sombra entera: el suelo de Misiones salía casi negro en manchas grandes.
    .replace("#include <map_fragment>", `${LEE_HOJA("map")}
diffuseColor.a *= min(2.3, 1.1 + .4 * ${NIVEL});`)
    .replace(
      "#include <alphatest_fragment>",
      // Corte con umbral al azar por texel de la hoja (fijo en la textura: no titila) en vez de 0,5: la
      // sombra deja pasar sol en proporción al alfa. Con el corte fijo y el refuerzo, cada mata daba una
      // sombra ovalada pareja, como un charco oscuro suelto en la calle (Mendoza, tanda 4); ahora es
      // moteada y con el borde ralo, como la de una copa.
      `float leafCut = fract(sin(dot(floor(vMapUv * 384.), vec2(12.9898, 78.233))) * 43758.5453);
if (diffuseColor.a < mix(.35, .98, leafCut)) discard;`,
    );
};
leafDepth.customProgramCacheKey = () => "matas-sombra-especie";
// 8 tarjetas por mata (eran 11): un 27 % menos de triángulos en las copas, que son la mayor parte
// de los de la escena; con la tarjeta un poco más grande la mata no se ve más rala.
const clump = clumpGeometry(leafRand, 8); // los arbustos y las hileras de campo.js y rural.js
// La mata de los árboles: son seis por copa en vez de cuatro, con menos tarjetas y más grandes (42 por árbol contra 32).
const MATAS = 6,
  LLENA = 1.55, // las hojas de una mata llegan a 0,7 de su radio
  mata = clumpGeometry(leafRand, 7);
const barkMap = new T.TextureLoader().load("/tex/corteza.jpg");
barkMap.colorSpace = T.SRGBColorSpace;
barkMap.wrapS = barkMap.wrapT = T.RepeatWrapping;
barkMap.repeat.set(1, 3);
const bark = new T.MeshLambertMaterial({ map: barkMap, color: 0xffffff });
// Tono de la corteza: [r, g, b sobre la de siempre, cuánto de placas (plátano: manchones claros y oscuros de la corteza que se cae)].
// El plátano y el eucalipto son casi blancos, el álamo gris claro, el palo borracho verdoso, el lapacho y la tipa oscuros.
const CORTEZA = [[1, 1, 1, 0], [1.75, 1.75, 1.6, 0.6], [1.9, 1.8, 1.65, 0.35], [1.45, 1.5, 1.35, 0.1], [1.05, 1.25, 0.85, 0], [0.7, 0.68, 0.66, 0], [1.1, 0.88, 0.76, 0]];
// Puntas del tronco de trunkGeometry (el cilindro con sus tapas, sin índice).
const FUSTE = LADOS * TRAMOS * 6 + LADOS * 2 * 3;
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
// La silueta es la del porte de cada especie, pintada con las mismas matas que la de cerca: antes era una sola mancha para todas, tan ancha
// como alta, y a media distancia el monte era una fila de pelotas iguales. AL y AN: cuánto más grande que la copa es la casilla.
const AN = 1.18,
  AL = 1.2;
const siluetas = new T.CanvasTexture(
  dibujaSiluetas(
    256,
    LEJOS,
    (n) => {
      const q = [];
      // La palmera: brazos que salen de la punta y caen. El pelado: la copa redonda, de ramitas.
      // Desde arriba: una ronda de matas y las del medio, más altas; la palmera, una estrella de hojas.
      if (n === "techo") {
        for (let k = 0; k < 7; k++) q.push([0.5 + (0.25 + 0.03 * (k % 2)) * Math.cos(k * 0.9), 0.5 + (0.25 + 0.03 * (k % 3)) * Math.sin(k * 0.9), 0.3, 0.28, 0.25]);
        q.push([0.44, 0.55, 0.32, 0.3, 0.7], [0.57, 0.46, 0.26, 0.28, 1]);
      } else if (n === "techoPalma") for (let k = 0; k < 11; k++) for (const d of [0.11, 0.25, 0.36]) q.push([0.5 + d * Math.cos(k * 0.571), 0.5 + d * Math.sin(k * 0.571), 0.13, 0.13, 0.9 - 1.6 * d]);
      else if (n === "palma") for (let k = 0; k < 9; k++) q.push([0.5 + 0.27 * Math.cos((k / 8) * Math.PI), 0.52 + 0.2 * Math.sin((k / 8) * Math.PI), 0.24, 0.11]);
      else (PORTES[n] || PORTES.copon).matas.forEach(([d, y, w, h], k) => q.push([0.5 + (d * Math.cos(k * 2.4 + 0.4)) / 2 / AN, 0.5 + y / 2 / AL, w / 2 / AN, h / 2 / AL]));
      return q;
    },
    (n) => ({ cono: HOJA.aguja, pisos: HOJA.menuda, caida: HOJA.larga, manojos: HOJA.larga, sombrilla: HOJA.fina, palma: HOJA.larga, techoPalma: HOJA.larga, pelado: RAMAS })[n] ?? HOJA.ancha,
    dibujo,
    CASILLA,
  ),
);
siluetas.colorSpace = T.SRGBColorSpace;
siluetas.anisotropy = 4;
const lejos = new T.MeshLambertMaterial({ map: siluetas, side: T.DoubleSide, alphaTest: 0.42, vertexColors: true });
lejos.userData.local = false; // compartido entre teselas: destroy() no lo libera
lejos.onBeforeCompile = (shader) => {
  withNight(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;\nvarying float vEdge;\nflat varying float vTecho;\nvarying float vPicada;\nvarying vec3 vBola;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vTecho = 0.;
#ifdef USE_INSTANCING
// La copa vista desde arriba: una carpa baja que lleva uno solo de los dos planos parados. El ancho en z es el de la copa (la matriz de
// un plano parado trae 1), y con la cámara baja se junta en un punto: a la altura del auto no pinta nada.
{ vec3 pie = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz, mira = cameraPosition - pie;
  vPicada = abs(mira.y) / length(mira);
  if (normal.y > .5) { vTecho = 1.; transformed.z *= length(instanceMatrix[0].xyz); if (vPicada < .3 || mira.y < 0. || (gl_InstanceID & 1) == 1) transformed = vec3(0.); } }
#endif`,
    )
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
vEdge = abs(dot(normalize(transformedNormal), normalize(mvPosition.xyz)));
vCasilla = vec2(0.);
// El tronco, medio metro atrás del plano de la copa: en el mismo plano se le dibujaba encima.
if (vMapUv.x > 1.5) gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1. + .5 / length(mvPosition.xyz)), 1.);
#ifdef USE_INSTANCING
{ int cas = int(instanceMatrix[2].w * ${(1 / MARCA).toFixed(1)} + .5); cas = vTecho > .5 ? cas / 16 : cas % 16;
if (vTecho > .5) vBola = (viewMatrix * vec4(mat3(instanceMatrix) * vec3(position.x / length(instanceMatrix[0].xyz), 0., position.z) * 1.7 + vec3(0., .62, 0.), 0.)).xyz;
vCasilla = vec2(float(cas % ${SILUETAS[0]}), float(cas / ${SILUETAS[0]})); }
#endif`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;\nvarying float vEdge;\nflat varying float vTecho;\nvarying float vPicada;\nvarying vec3 vBola;")
    // La tira del tronco lleva la u pasada de 1: no mira el dibujo.
    .replace(
      "#include <map_fragment>",
      `bool palo = vMapUv.x > 1.5;
vec4 sampledDiffuseColor = texture2D(map, (clamp(vMapUv, .004, .996) + vCasilla) / vec2(${SILUETAS.map((n) => n.toFixed(1)).join()}));
if (!palo) { diffuseColor *= sampledDiffuseColor; if (vTecho > .5) diffuseColor.rgb *= .7; diffuseColor.a *= 1. + .3 * max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 256.)); }`,
    )
    .replace("#include <color_fragment>", "if (palo) diffuseColor = vec4(.1, .086, .07, 1.); else {\n#include <color_fragment>\n}")
    // Luz de bola y no de plano: la normal sale de la posición en la silueta (de costado, arriba o de frente a la cámara), así un lado de la
    // copa queda al sol y el otro a la sombra, como de cerca.
    .replace(
      "#include <normal_fragment_begin>",
      `float faceDirection = 1.;
vec3 normal; { vec2 q = palo ? vec2(0.) : vMapUv * 2. - 1.; vec3 arriba = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
normal = normalize(vec3((dFdx(vMapUv.x) < 0. ? -1. : 1.) * q.x * .8, 0., .62) + arriba * (q.y * .7 + .3)); }
if (vTecho > .5) normal = normalize(vBola);
vec3 nonPerturbedNormal = normal;`,
    )
    .replace("#include <lights_fragment_end>", CONTRALUZ)
    // El plano que la cámara ve de canto se achica por las hojas: se veía como una raya vertical en el medio de la copa.
    .replace("#include <alphatest_fragment>", "diffuseColor.a *= palo ? 1. : vTecho > .5 ? smoothstep(.28, .5, vPicada) : smoothstep(.1, .32, vEdge) * (1. - smoothstep(.45, .75, vPicada));\n#include <alphatest_fragment>");
};
lejos.customProgramCacheKey = () => "copa-lejos-techo";
const card = new T.BufferGeometry();
{
  const w = 0.017,
    quad = (x, y0, y1, u0, u1, v0, v1) => [[-x, y0, u0, v0], [x, y0, u1, v0], [x, y1, u1, v1], [-x, y1, u0, v1]],
    v = [...quad(w, -1.3, 0.05, 2, 2, 0.5, 0.5), ...quad(0.5, -0.5, 0.5, 0, 1, 0, 1)];
  // La carpa (los cinco últimos), con la normal para arriba: así la reconoce el sombreador. Un plano acostado, a 45° se veía como un plato
  // clavado en el pino.
  v.push([0, 0.4, 0.5, 0.5, 0], ...[[-0.5, 0.5, 0, 0], [0.5, 0.5, 1, 0], [0.5, -0.5, 1, 1], [-0.5, -0.5, 0, 1]].map(([x, z, a, b]) => [x, -0.3, a, b, z]));
  card.setAttribute("position", new T.Float32BufferAttribute(v.flatMap(([x, y, , , z = 0]) => [x, y, z]), 3));
  card.setAttribute("normal", new T.Float32BufferAttribute(v.flatMap((q) => (q.length > 4 ? [0, 1, 0] : [0, 0, 1])), 3));
  card.setAttribute("uv", new T.Float32BufferAttribute(v.flatMap(([, , a, b]) => [a, b]), 2));
  card.setAttribute("color", new T.Float32BufferAttribute(v.flatMap(() => [1, 1, 1]), 3));
  card.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 8, 11, 12, 8, 12, 9]);
}

// La sombra barata de Baja y Media: la de las tarjetas de lejos (16 triángulos por árbol) en vez de la de las matas y las ramas (unos 200).
// Con el bosque de la cobertura las sombras de Baja pasaban de 0,5 a 2 millones de triángulos (RP 65).
const lejosSombra = new T.MeshDepthMaterial({ map: siluetas, alphaTest: 0.42, side: T.DoubleSide });
lejosSombra.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
vCasilla = vec2(0.);
#ifdef USE_INSTANCING
{ int cas = int(instanceMatrix[2].w * ${(1 / MARCA).toFixed(1)} + .5); bool techo = normal.y > .5; cas = techo ? cas / 16 : cas % 16;
  vCasilla = vec2(float(cas % ${SILUETAS[0]}), float(cas / ${SILUETAS[0]}));
  // La carpa, siempre: con el sol alto, los dos planos parados dan una cruz. El tronco, del grueso del de cerca.
  if (techo) transformed = (gl_InstanceID & 1) == 1 ? vec3(0.) : vec3(transformed.xy, transformed.z * length(instanceMatrix[0].xyz));
  else if (uv.x > 1.5) transformed.x *= 2.4; }
#endif`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nflat varying vec2 vCasilla;")
    .replace(
      "#include <map_fragment>",
      `if (vMapUv.x < 1.5) diffuseColor.a = texture2D(map, (clamp(vMapUv, .004, .996) + vCasilla) / vec2(${SILUETAS.map((n) => n.toFixed(1)).join()})).a;`,
    )
    // Moteada y rala en el borde, como la de las matas (leafDepth): el dibujo de la silueta es casi todo lleno.
    .replace(
      "#include <alphatest_fragment>",
      `float leafCut = fract(sin(dot(floor(vMapUv * 24.), vec2(12.9898, 78.233))) * 43758.5453);
if (vMapUv.x < 1.5 && diffuseColor.a * .88 < mix(.3, .98, leafCut)) discard;`,
    );
};
lejosSombra.customProgramCacheKey = () => "copa-lejos-sombra";
/** Quién hace la sombra de una celda: el árbol de cerca o, con `simple` (`sombra.copa` de graficos.js), las tarjetas de lejos, a cualquier distancia. */
export function sombraArboles(cell, simple) {
  if (cell.simple === simple) return;
  cell.simple = simple;
  for (const m of cell.near) m.castShadow = !simple;
  for (const m of cell.far) m.castShadow = simple;
}
/** Qué se ve de una celda. Con la sombra simple, las tarjetas siguen prendidas de cerca: van al mapa de sombras y no al dibujo. */
export function verArboles(cell, d, simple, lejos) {
  sombraArboles(cell, simple);
  const near = (cell.cerca = d < alcance.arbol);
  for (const m of cell.near) m.visible = near;
  for (const m of cell.far) m.visible = (simple || !near) && d < lejos;
}

/**
 * Árboles donde están en la ortofoto: posición, radio de copa y color medidos.
 * trees: [{ x, z, radius, color: [r, g, b] 0..1, forest }] en metros del mundo.
 * Por celda de 256 m arma dos niveles: cerca (tronco con ramas y cuatro matas de hojas, tres
 * alrededor y una arriba, con sombra) y lejos (dos planos cruzados; dan sombra sólo en Baja y Media). Devuelve las celdas para que
 * World.cull elija cuál mostrar.
 */
export const TREE_NEAR = 380;
// [especie, peso]. La vereda de cada ciudad sale de `regional(lat, lon).arbolado`: antes eran cinco regiones por
// latitud y Corrientes, Posadas y Resistencia llevaban naranjos y palos borrachos de Salta. Acá quedan la mezcla
// sin lugar (pruebas) y la costa de los pinares.
const MIX = {
  pampa: [["fresno", 45], ["platano", 14], ["pelado", 6], ["tipa", 15], ["jacaranda", 10], ["paraiso", 10]],
  // Villas de la costa atlántica (Pinamar, Cariló, Gesell, Mar Azul): las calles de arena van entre pinos y
  // acacias (biomas); el plátano y el fresno de vereda casi no están.
  costa: [["pino", 65], ["acacia", 20], ["tamarisco", 15]],
};
/** Mezcla de especies de vereda de un lugar: [[especie, peso], ...]. */
export function streetMix(lat, lon) {
  if (lat < -36.9 && lat > -37.45 && lon > -57.15 && lon < -56.6) return MIX.costa;
  const mix = regional(lat, lon).arbolado.filter(([name]) => ESPECIES[name]);
  return mix.length ? mix : MIX.pampa;
}
function pickSpecies(mix, rand) {
  let x = rand() * mix.reduce((s, [, w]) => s + w, 0);
  for (const [name, w] of mix) if ((x -= w) < 0) return ESPECIES[name];
  return ESPECIES.fresno;
}
// El color medido en la foto aérea es de cuando pasó el avión (muchas veces invierno): se queda con una parte y el resto lo pone la especie.
const FOTO = 0.3;
const PELADO = [0.34, 0.3, 0.25]; // ramitas
// `ll(x, z)` da [lat, lon] (World.ll) para elegir la mezcla de especies de la región. mes: de 1 a 12,99.
export function measuredTrees(group, trees, height, rand, ll, mes = mesDelJuego() + 1) {
  const cells = new Map();
  for (const t of trees) {
    const key = Math.floor(t.x / 256) + "," + Math.floor(t.z / 256);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  const o = new T.Object3D(),
    c = new T.Color(),
    tone = new T.Color(),
    c2 = new T.Color(),
    out = [];
  for (const [key, list] of cells) {
    const [ca, cb] = key.split(",").map(Number),
      lugar = ll ? ll(ca * 256 + 128, cb * 256 + 128) : null,
      mix = lugar ? streetMix(...lugar) : MIX.pampa,
      lat = lugar ? lugar[0] : -34;
    const crowns = new T.InstancedMesh(mata, leaves, list.length * (MATAS - 1));
    const tops = new T.InstancedMesh(mata, leaves, list.length);
    const far = new T.InstancedMesh(card, lejos, list.length * 2);
    const trunks = new T.InstancedMesh(stem, bark, list.length);
    // Fustes rectos (pinos, plantaciones): su propia malla, sólo si en la celda hay alguno.
    const straight = mix === MIX.costa || list.some((t) => t.plant || ESPECIES[t.species]?.porte === "cono");
    const poles = straight ? new T.InstancedMesh(pole, bark, list.length) : null;
    list.forEach((t, i) => {
      const sp = ESPECIES[t.species] || (t.forest > 0.6 ? ESPECIES.fresno : pickSpecies(mix, rand)),
        P = PORTES[sp.porte],
        cono = sp.porte === "cono",
        // Sin la malla de fustes en la celda, la conífera y la palmera usan el tronco común con las ramas plegadas (bark).
        solo = sp.palm || P.recto,
        recto = cono || P.recto;
      const r = t.radius * (0.92 + 0.16 * rand()) * (sp.size || 1),
        y = height(t.x, t.z);
      // Copa algo más alta que ancha en el monte. Los sueltos de vereda eran de ~6 m y en las
      // fotos de Escobar (s3, s8, b16) los fresnos y plátanos llegan a 9-15 m, con el tronco libre
      // hasta 3-4 m por la poda: con radio 3, ahora de 9 a 10 m. La segmentación de 15 lugares
      // daba 5 % de vegetación en el juego contra 20 % en las fotos (survey/segcomparar.mjs).
      // Los grandes sueltos (plátanos, fresnos, moreras de vereda) son paraguas: más anchos que
      // altos, con la copa que cubre la calle. Salían como óvalos altos de álamo (me1 de Mendoza,
      // s3 de Escobar); el monte sigue alto y apretado.
      const broad = t.forest > 0.6 || cono ? 0 : Math.min(1, Math.max(0, (r - 2.5) / 2)),
        wide = (cono ? 2.5 : 2.25 + 0.45 * broad) * P.ancho * (0.94 + 0.12 * rand());
      const palma = sp.palm ? 1.5 + 0.5 * Math.min(1, t.radius / 4) : 0;
      let trunk = sp.palm ? 4.2 + 1.1 * Math.min(4, t.radius) * (0.7 + 0.6 * rand()) : (2.2 + r * (0.4 + 0.3 * rand())) * (sp.trunk || 1),
        crownH = sp.palm ? 1.6 * palma : r * (t.forest > 0.6 || cono ? 1.8 : 1.7 - 0.35 * broad) * P.alto * (0.92 + 0.16 * rand());
      // Los de vereda están podados: la mata más baja (cuelga 0,13 de la copa por debajo del tronco) a 2,6 m, arriba de un auto.
      if (!sp.palm && !cono && (t.forest <= 0.6 || t.poda)) trunk = Math.max(trunk, 2.6 + 0.13 * crownH);
      const cy = y + trunk + crownH * (sp.palm ? 0 : 0.45);
      // Copa corrida hacia la calle (ortho.worker.js): el tronco se inclina hacia ella.
      const [lx, lz] = t.lean || [0, 0],
        px = t.x + lx,
        pz = t.z + lz;
      // Para mirarlo después en las fotos de la calle (panorama.js) y poder sacarlo.
      t.cy = cy;
      t.low = y + trunk;
      t.at = i;
      // Las ramas llegan a 1,36 veces el alto del tronco: no asoman por arriba de la copa.
      const stemH = sp.palm ? trunk : recto ? trunk + crownH * P.eje : Math.min(trunk + crownH * P.eje, (trunk + crownH * 0.74) / 1.36),
        grueso = 0.6 + r * 0.18;
      o.position.set(t.x + lx * 0.5, y + stemH / 2, t.z + lz * 0.5);
      // Cada tronco girado a su manera: las cuatro ramas miraban para el mismo lado en toda la cuadra.
      o.rotation.set(0, rand() * Math.PI * 2, 0);
      if (lx || lz) o.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(lx, stemH, lz).normalize()));
      o.scale.set(grueso * (sp.fuste || 1), Math.hypot(stemH, lx, lz), grueso * (sp.fuste || 1));
      if (sp.palm) o.scale.x = o.scale.z = 0.85;
      o.updateMatrix();
      if (solo) o.matrix.elements[3] = 1e-5;
      o.matrix.elements[7] = (sp.tono || 0) * 1e-6;
      if (poles && (t.plant || cono)) {
        poles.setMatrixAt(i, o.matrix);
        trunks.setMatrixAt(i, zeroM);
      } else {
        trunks.setMatrixAt(i, o.matrix);
        if (poles) poles.setMatrixAt(i, zeroM);
      }
      const est = temporada(sp, mes, lat, rand()),
        pelado = !est.hoja,
        flor = t.tinte || est.flor; // tinte: el color de la copa en una foto (hitos.js)
      c.setRGB(...t.color, T.SRGBColorSpace).multiplyScalar(2.1);
      // Entre edificios altos (Córdoba co1) la copa se mide en la sombra de la ortofoto y salía casi negra: se levanta al brillo de la
      // especie. Y si el avión la vio pelada o seca, sin verde, no vale como color.
      tone.setRGB(...sp.color);
      const lum = (q) => 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b,
        l = lum(c),
        piso = lum(tone);
      if (l < piso) c.multiplyScalar(Math.min(6, piso / Math.max(l, 0.004)));
      const verde = c.g > 1.12 * Math.max(c.r, c.b);
      c.lerp(tone, verde ? 1 - FOTO : 1 - FOTO * 0.4);
      if (est.tono) c.lerp(c2.setRGB(...est.tono), est.seca);
      if (flor) c.lerp(c2.setRGB(...flor), 0.8);
      if (pelado) c.setRGB(...PELADO);
      // Un poco menos saturada y más clara que el color de la hoja sola: en la copa se ve también el brillo del cielo en la cutícula.
      c.lerp(c2.setScalar(lum(c)), 0.14).multiplyScalar((flor || pelado ? 0.92 : 1.18) * (0.88 + 0.28 * rand()));
      const capa = pelado ? RAMAS : sp.palm ? HOJA.larga : flor && est.flor?.[0] > 0.6 && sp.hoja !== "fina" ? HOJA.ancha : sp.capa,
        faltan = pelado ? 2 : Math.min(6, Math.round((1 - est.hoja) * 8)),
        spin = rand() * Math.PI * 2;
      // Medio ancho y medio alto de la copa.
      const Rw = sp.palm ? 1.35 * palma : 0.5 * wide * r,
        Hh = 0.62 * crownH;
      for (let k = 0; k < MATAS; k++) {
        const [d, h, w, a] = P.matas[k],
          up = k < MATAS - 1,
          g = spin + k * 2.4 + (rand() - 0.5) * 0.7,
          // Las coníferas y los álamos son parejos; las demás copas, cada una con sus bultos.
          s = cono ? 0.93 + 0.14 * rand() : 0.86 + 0.3 * rand(),
          aparta = d * Rw * (0.85 + 0.3 * rand()),
          vuelca = cono || sp.porte === "pisos" ? 0.2 : 0.6;
        o.position.set(px + Math.cos(g) * aparta, cy + (h + (rand() - 0.5) * 0.14) * Hh, pz + Math.sin(g) * aparta);
        o.rotation.set((rand() - 0.5) * vuelca, rand() * Math.PI * 2, (rand() - 0.5) * vuelca);
        o.scale.set(LLENA * s * w * Rw, LLENA * s * a * Hh, LLENA * s * w * Rw);
        if (sp.palm) {
          // Penacho: matas largas y finas que se cruzan en la punta del fuste (diez brazos), y una más corta y parada.
          o.position.set(px, cy + (up ? 0.3 : 0.55) * palma, pz);
          o.rotation.set(0, spin + (k * Math.PI) / 5, up ? 0.12 * ((k % 3) - 1) : 0);
          o.scale.set((up ? 1.7 : 1.15) * palma, (up ? 0.5 : 0.7) * palma, 0.36 * palma);
        }
        o.updateMatrix();
        if (sp.palm) o.matrix.elements[3] = 1e-6;
        o.matrix.elements[11] = marca(capa, faltan);
        // Las matas de arriba, al sol, son hojas más nuevas y claras que las de la panza.
        c2.copy(c).multiplyScalar(0.92 + 0.16 * h);
        if (up) {
          crowns.setMatrixAt((MATAS - 1) * i + k, o.matrix);
          crowns.setColorAt((MATAS - 1) * i + k, c2);
        } else {
          tops.setMatrixAt(i, o.matrix);
          tops.setColorAt(i, c2);
        }
      }
      const silueta = LEJOS.indexOf(sp.palm ? "palma" : pelado ? "pelado" : sp.porte);
      for (let k = 0; k < 2; k++) {
        o.position.set(px, cy + (sp.palm ? 0.2 * palma : 0), pz);
        o.rotation.set(0, spin + (k * Math.PI) / 2, 0);
        // Uno de los dos planos, espejado: no se repite la misma silueta.
        o.scale.set(2 * AN * (sp.palm ? 1.7 * palma : Rw) * (rand() < 0.5 ? -1 : 1), 2 * AL * (sp.palm ? 1.2 * palma : Hh), 1);
        o.updateMatrix();
        o.matrix.elements[11] = marca(silueta + 16 * techoDe(silueta));
        far.setMatrixAt(2 * i + k, o.matrix);
        far.setColorAt(2 * i + k, c);
      }
    });
    for (const m of [crowns, tops, far, trunks]) m.computeBoundingSphere();
    poles?.computeBoundingSphere();
    crowns.customDepthMaterial = tops.customDepthMaterial = leafDepth;
    far.customDepthMaterial = lejosSombra;
    const cell = {
      x: ca * 256 + 128,
      z: cb * 256 + 128,
      near: poles ? [crowns, tops, trunks, poles] : [crowns, tops, trunks],
      far: [far],
      // matas: cuántas instancias de crowns lleva cada árbol (hideTree, panorama.js).
      parts: poles ? { crowns, tops, trunks, far, poles, matas: MATAS - 1 } : { crowns, tops, trunks, far, matas: MATAS - 1 },
    };
    // Ya con la sombra que toca: el juego prepara los programas de lo que la hace (Shadows, prepare.js).
    sombraArboles(cell, !!alcance.copa);
    // De cerca se ve el árbol entero: las tarjetas prendidas por la sombra no dibujan nada en la imagen.
    far.onBeforeRender = () => cell.cerca && (far.count = 0);
    far.onAfterRender = () => (far.count = 2 * list.length);
    for (const t of list) t.cell = cell;
    far.visible = false;
    group.add(crowns, tops, trunks, far);
    if (poles) group.add(poles);
    out.push(cell);
  }
  return out;
}

// Piezas compartidas para las plantas de campo.js (arbustos y viñedos con las mismas hojas).
// marca(HOJA.x): la clase de hoja de una mata suelta, para `zoned` (campo.js).
export const plantParts = { leaves, leafDepth, clump, bark, stem, marca };

/** Luz de suelo para franjas de yuyos paradas (barrio.js): con la normal del plano, la que da la espalda al sol salía negra en la zanja. */
export function luzDeSuelo(material) {
  const antes = material.onBeforeCompile,
    fabrica = T.Material.prototype.customProgramCacheKey,
    propia = material.customProgramCacheKey,
    // La de fábrica es el texto de onBeforeCompile: envuelto sería igual para todos y se mezclarían los programas.
    clave = propia === fabrica ? () => String(antes) : propia.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    antes?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n normal = normalize(normal * .25 + (viewMatrix * vec4(0., 1., 0., 0.)).xyz);");
  };
  material.customProgramCacheKey = () => clave() + "|suelo";
  return material;
}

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
