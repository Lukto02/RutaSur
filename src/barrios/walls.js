// Paredes con uso: revoque con manchas a escala real, zócalo oscuro y chorreado de lluvia hacia
// abajo, blancos que no se queman, luz de rebote en la cara a la sombra y algo de cielo en los
// vidrios. Se suma a cualquier material de paredes con `weathered(material)` (world.js, suburb.js,
// barrio.js, district.js). Agente gráficos; ver README, "Fachadas con uso".
import * as T from "three";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { conCine } from "../graficos/cine.js";
import { MARCA, fachadaCine } from "./vidrios.js";
import { AULAS, CORRIDA, MODERNA, PERSIANAS } from "./fachadas.js";
import { wallClima, USO_VERTICE, USO_CABEZA, DESGASTE_GLSL } from "./desgaste.js";

function texture(path) {
  const tex = new T.TextureLoader().load(path);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
// Revoque (grey_plaster_02 de Poly Haven, CC0, 1 m): en gris con media 0,5, se usa como luminancia.
// Se carga al compilar el primer material (las pruebas de node importan suburb.js sin navegador).
const plaster = { value: null };
/** El revoque compartido, para materiales que no pasan por `weathered` (centro-muros.js). */
export const revoque = () => ((plaster.value ??= texture("/tex/revoque.jpg")), plaster);
// Ladrillo visto (red_brick de Poly Haven, CC0, 1,4 m), para `weathered(m, { brick: true })`.
const brick = { value: null };
// Altura del suelo debajo del auto (main.js la actualiza en cada cuadro). Cerca de la cámara el
// zócalo sale de acá; lejos el efecto se apaga, así que las lomas no lo desarman.
export const wallGround = { value: 0 };

const vertex = `
#include <begin_vertex>
${USO_VERTICE}
#ifdef WALL_BRICK
// La marca de ladrillo visto viene en el rojo del color (suburb.js, "ladrillo"): 2 o, con cantos de losa, 4.
wallMark = 0.;
#ifdef USE_COLOR
wallMark = floor(vColor.r * .5 + .001);
vColor.r -= 2. * wallMark;
#endif
#endif
{
  vec4 wp = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wallPos = (modelMatrix * wp).xyz;
  wallN = normalize(mat3(modelMatrix) * objectNormal);
}`;

const color = `
// El texel de la textura antes del color de la casa (para encontrar los vidrios de noche).
vec3 wallRaw = diffuseColor.rgb;
// Dónde hay vidrio lo dice el atlas en su alfa (Vidriera, vidrios.js). Por el color, sólo en las texturas sin carteles ni puertas (world.js).
#ifdef WALL_VIDRIO
float wallGlass = clamp((1. - diffuseColor.a) / WALL_VIDRIO, 0., 1.);
diffuseColor.a = 1.;
#else
float wallGlass = step(wallRaw.r * 1.12, wallRaw.b);
#endif
#include <color_fragment>
float wallVert = 1. - smoothstep(.35, .6, abs(wallN.y));
{
  float dist = length(cameraPosition - wallPos);
  // Blancos que no se queman: el revoque blanco real refleja ~70 % y con el sol de 4 las paredes
  // claras salían 255 (c38).
  float top = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
  diffuseColor.rgb *= mix(1., min(1., .58 / max(top, .001)), wallVert);
  if (wallVert > 0.) {
    vec2 side = normalize(vec2(-wallN.z, wallN.x) + 1e-5);
    vec2 uv = vec2(dot(wallPos.xz, side), wallPos.y);
    #ifdef WALL_BRICK
    // Ladrillo visto en los edificios de departamentos y casas que suburb.js marca (ladrilloVisto de
    // cuadra.js, según el lugar o el color de la foto). Antes salía del color: tres de cada diez paredes de
    // cualquier color y casi todas las cálidas, y una cuadra del centro era toda de ladrillo. Lo oscuro de
    // la textura (ventanas, persianas) queda como estaba.
    #ifdef USE_COLOR
    vec3 own = vColor.rgb;
    #else
    vec3 own = vec3(.6);
    #endif
    float pickB = fract(sin(dot(floor(own * 31.), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    if (wallMark > .5) {
      float texel = dot(diffuseColor.rgb, vec3(.3, .59, .11)) / max(dot(own, vec3(.3, .59, .11)), .02);
      vec3 b = texture2D(wallBrick, uv / 1.4).rgb * (.8 + .4 * fract(pickB * 13.));
      float wall = smoothstep(.45, .7, texel) * (1. - smoothstep(110., 220., dist));
      #ifdef USE_MAP
      // Canto de la losa revocado, una faja clara por piso.
      if (wallMark > 1.5) wall *= step(.085, fract((1. - vMapUv.y) * WALL_BRICK));
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.27, .14, .09), b, 1. - smoothstep(60., 140., dist)) * min(texel, 1.2), wall);
    }
    #endif
    float near = 1. - smoothstep(70., 170., dist);
    // Cada edificio lee el revoque corrido: dos vecinos no repiten la misma mancha (desgaste.js).
    uv += wallUso.y * vec2(7.3, 3.1);
    float pl = texture2D(wallPlaster, uv / 1.6).r * 2.;
    float big = texture2D(wallPlaster, uv / 9. + .37).r * 2.;
    vec3 c = diffuseColor.rgb * mix(1., pl * (.8 + .2 * big), .35 * near);
    // Rayas verticales para el chorreado.
    float streak = texture2D(wallPlaster, vec2(uv.x * .35, uv.y * .015)).r;
    // Humedad, chorreaduras, descascarado, hollín y lo que pone el clima. En el texel sin teñir, lo oscuro y azulado es vidrio y lo
    // claro es el paño de la pared.
    float texelL = dot(wallRaw, vec3(.3, .55, .15)), claro = 1.;
    #ifdef USE_MAP
    claro = smoothstep(.2, .4, texelL);
    #endif
    #ifdef WALL_BRICK
    claro *= 1. - step(.5, wallMark);
    #endif
    c = desgaste(c, uv, pl, big, streak, near, 1. - wallGlass * (1. - smoothstep(.12, .3, texelL)), claro);
    #if defined(WALL_BRICK) && defined(USE_MAP) && !defined(MURO_HUECOS)
    // De día cada departamento tiene su vidrio: cielo reflejado, cortina entera o de enrollar a distinta altura. El atlas repite las mismas
    // ventanas negras en todos los pisos y de punta a punta (La Plata, Rosario). En Ultra esto lo hace vidrios.js con la habitación.
    float vid = wallGlass * (1. - smoothstep(.12, .3, texelL)) * (1. - night);
    if (vid > 0.) {
      float pv = fract(vMapUv.y * WALL_PISOS), franja = floor((1. - vMapUv.y) * WALL_PISOS);
      // Cuántas ventanas tiene el módulo según la franja (suburb.js y fachadas.js), para no cortar una por la mitad.
      float n = franja == 6. ? 4. : franja == 12. || franja == ${AULAS}. ? 3. : franja == ${CORRIDA}. ? 10. : franja == ${MODERNA}. || franja == ${PERSIANAS}. ? 1.95 : 1.;
      bool local = franja == 13. || franja == 10. || franja == 11. || (franja > 14. && franja < 19.) || (franja > 24. && franja < 28.); // muro cortina, vidriera o galpón: sin cortinas
      vec2 depto = vec2(floor(vMapUv.x) * 11. + floor(fract(vMapUv.x) * n), floor((wallPos.y - pv * 3.) / 3. + .5)) + floor(wallUso.y * 97.);
      float h1 = fract(sin(dot(depto, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 57.31), h3 = fract(h1 * 911.7);
      vec3 cielo = mix(vec3(.05, .065, .08), vec3(.2, .27, .34), smoothstep(.25, .85, pv + .2 * (h2 - .5)));
      c = mix(c, cielo, vid * (.25 + .4 * h3));
      // Tela con pliegues; la de enrollar deja abajo una franja de vidrio.
      float pliegue = .93 + .06 * sin(uv.x * 38. + sin(uv.x * 9.) * 2.) * (1. - smoothstep(25., 60., dist));
      vec3 tela = mix(vec3(.36, .34, .3), h2 < .5 ? vec3(.42, .4, .36) : vec3(.27, .22, .17), h3);
      float baja = local ? 0. : h1 < .22 ? 1. : h1 < .5 ? smoothstep(-.012, .012, pv - (.36 + .34 * h2)) : 0.;
      c = mix(c, tela * pliegue, vid * baja * .8);
    }
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, c, wallVert);
  }
  // Vidrios (oscuros y azulados en las texturas de fachada): reflejan el cielo, más de costado.
  float lum = dot(diffuseColor.rgb, vec3(.3, .55, .15));
  float glass = wallVert * wallGlass * step(diffuseColor.r * 1.12, diffuseColor.b) * (1. - smoothstep(.12, .3, lum));
  // Sin textura no hay vidrios (tanda 16): las barandas de caño gris azulado de los balcones pasaban por ventana y de
  // noche se prendían como tubos de luz.
  #ifndef USE_MAP
  glass = 0.;
  #endif
  if (glass > 0.) {
    vec3 v = normalize(wallPos - cameraPosition);
    float fres = pow(1. - abs(dot(v, wallN)), 3.);
    wallSky = glass * (.05 + .45 * fres) * vec3(.32, .5, .85) * (.6 + .4 * clamp(reflect(v, wallN).y * 3., 0., 1.)) * (1. - night);
  }
  // De noche, ventanas prendidas (tanda 5). Antes era un tercio de las ventanas y sólo donde el vidrio
  // seguía azulado después del color de la casa: en las casas de Escobar (frentes beige y rosados de
  // suburb.js) el color mataba el azul y todas las ventanas quedaban negras, un barrio abandonado.
  // Ahora el vidrio se busca en el texel sin teñir y cada casa tiene su semilla (su color y el tramo
  // de ~9 m de frente): en 6 de cada 10 hay alguien, y ahí se prende casi la mitad de las ventanas (por
  // ventana de ~3 × 3 m), de luz cálida o, en una de cada cinco, la luz fría y azulada de la tele.
  // Alrededor de la ventana prendida la pared se tiñe apenas.
  float rawLum = dot(wallRaw, vec3(.3, .55, .15));
  float glassN = max(glass, wallVert * wallGlass * (1. - smoothstep(.12, .3, rawLum)));
  if (night > 0. && wallVert > 0.) {
    vec2 side2 = normalize(vec2(-wallN.z, wallN.x) + 1e-5);
    float along = dot(wallPos.xz, side2);
    #ifdef USE_COLOR
    vec3 ownN = vColor.rgb;
    #else
    vec3 ownN = vec3(.6);
    #endif
    #ifdef WALL_PISOS
    // Por departamento entero: el módulo de la textura y su piso. Con una grilla de 3 m suelta, la luz cambiaba de color o se
    // apagaba en medio de una ventana (un corte claro y celeste, tanda 20).
    float pisoF = fract(vMapUv.y * WALL_PISOS);
    vec2 cellW = vec2(vMapUv.x * WALL_MODULO, floor((wallPos.y - pisoF * 3.) / 3. + .5) + pisoF);
    float house = fract(sin(dot(floor(ownN * 63.), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    #else
    float house = fract(sin(dot(floor(ownN * 63.) + floor(along / 9.), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vec2 cellW = vec2(along / 3.1, wallPos.y / 3.);
    float pisoF = fract(cellW.y);
    #endif
    float pick = fract(sin(dot(floor(cellW) + house * 17., vec2(12.9898, 78.233))) * 43758.5453);
    #ifdef WALL_PISOS
    float on = step(pick, mix(.28, .55, house)); // sin sortear el edificio entero: cuadras completas quedaban a oscuras
    #else
    float on = step(house, .62) * step(pick, .45);
    #endif
    vec3 warm = mix(vec3(1., .55, .24), vec3(1., .72, .45), fract(pick * 7.));
    vec3 col = mix(warm, vec3(.42, .58, 1.), step(fract(pick * 13. + house), .2)) * (.4 + .6 * fract(pick * 29.));
    // Adentro: más claro arriba (el techo), y en la mitad una cortina con sus pliegues. Parejo parecía un cartel de luz.
    float cortina = step(.5, fract(pick * 41.));
    vec3 adentro = vec3(mix(.35, 1.15, smoothstep(.1, .85, pisoF))) * mix(.75 + .35 * texture2D(wallPlaster, vec2(along * .23, wallPos.y * .11)).r, .72 + .2 * sin(along * 34. + sin(along * 9.) * 2.), cortina);
    wallLit = glassN * night * on * col * adentro;
    vec2 fc = abs(fract(cellW) * 2. - 1.);
    float spill = (1. - fc.x * fc.x) * (1. - fc.y * fc.y);
    wallLit += (1. - glassN) * wallVert * night * on * col * diffuseColor.rgb * .12 * spill * spill;
  }
  // Mojado (lluvia, rain.js): el revoque oscurece.
  diffuseColor.rgb *= 1. - .22 * wet * wallVert;
}`;

const lights = `
#include <lights_fragment_end>
// Rebote del suelo al sol y del cielo en las caras verticales: a la sombra la pared de la derecha
// de c38 salía casi negra; en la foto se ve el revoque.
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.2, .19, .17) * wallVert * (1. - .97 * night);
reflectedLight.indirectSpecular += wallSky;
totalEmissiveRadiance += wallLit;`;

// alto: alturas de los edificios que se reflejan enfrente (Ultra, vidrios.js); material.userData.huecos: las aberturas del atlas.
// strips: cuántas franjas tiene el atlas del material (para saber dónde cae cada losa).
export function weathered(material, { brick: withBrick = false, strips = 1, pisos = withBrick ? strips : 0, modulo = 1, alto = undefined } = {}) {
  if (material.userData.weathered) return material;
  material.userData.weathered = true;
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    plaster.value ??= texture("/tex/revoque.jpg");
    shader.uniforms.wallPlaster = plaster;
    if (withBrick) {
      if (!brick.value) {
        brick.value = texture("/tex/ladrillo.jpg");
        brick.value.colorSpace = T.SRGBColorSpace;
      }
      shader.uniforms.wallBrick = brick;
    }
    shader.uniforms.wallGround = wallGround;
    shader.uniforms.wallClima = wallClima;
    shader.uniforms.night = nightUniforms.night;
    shader.uniforms.wet = rainUniforms.wet;
    shader.vertexShader =
      (withBrick ? "#define WALL_BRICK\nvarying float wallMark;\n" : "") +
      "varying vec3 wallPos; varying vec3 wallN; flat varying vec4 wallUso;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", vertex);
    shader.fragmentShader =
      (material.map?.userData?.vidrio ? `#define WALL_VIDRIO ${MARCA.toFixed(2)}\n` : "") +
      (pisos ? `#define WALL_PISOS ${pisos.toFixed(1)}\n#define WALL_MODULO ${modulo.toFixed(1)}\n` : "") +
      (withBrick ? `#define WALL_BRICK ${strips.toFixed(1)}\nuniform sampler2D wallBrick; varying float wallMark;\n` : "") +
      "uniform sampler2D wallPlaster; uniform float wallGround; uniform float night; uniform float wet; varying vec3 wallPos; varying vec3 wallN; vec3 wallSky = vec3(0.), wallLit = vec3(0.);\n" +
      USO_CABEZA + DESGASTE_GLSL +
      shader.fragmentShader
        .replace("#include <color_fragment>", color)
        .replace("#include <lights_fragment_end>", lights);
  };
  material.customProgramCacheKey = () => prevKey + "|muros" + (material.map?.userData?.vidrio ? "-vidrio" : "") + (withBrick ? "-ladrillo" : "") + (pisos ? "-" + pisos + "x" + modulo : "");
  conCine(material, (shader) => fachadaCine(shader, material, alto), "fachada" + (material.userData.huecos ? "-huecos" : "") + (alto || ""));
  material.needsUpdate = true;
  return material;
}
