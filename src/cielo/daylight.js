// Hora del día: dirección y color del sol, cielo, niebla, exposición y cuánto es de noche.
// main.js lo aplica (tecla N, ?hora=17.5). Agente gráficos; ver README, "Hora del día".
import * as T from "three";
import { nubesUniforms } from "./cine-nubes.js";
import { haciaElSol } from "./sol.js";

// Las horas que recorre la tecla N.
export const HOURS = [8.5, 12.5, 14.5, 17.7, 22];
export const HOUR_NAMES = ["mañana", "mediodía", "tarde", "atardecer", "noche"];
// Sol en Argentina (~34° S): sale al este (+x) a las 6, pasa por el norte (−z) a 62° y se pone al
// oeste (−x) a las 18. A las 14,5 queda a ~49° y ~37° al oeste del norte, casi el sol fijo de antes
// (−55, 125, −85).
export function sunDirection(hour, out = new T.Vector3()) {
  const a = (Math.PI * (hour - 12)) / 12,
    e = ((62 * Math.PI) / 180) * Math.cos(a);
  return out.set(-Math.sin(a) * Math.cos(e) * 0.95, Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}
const lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
// Colores lineales de escena (pasan por ACES). Día medido en c38 y co1; atardecer y noche, a ojo con
// fotos de referencia: horizonte naranja, cenit azul profundo que se apaga, noche azul marino.
const DAY = { zenith: [0.022, 0.1, 0.5], middle: [0.075, 0.25, 0.85], horizon: [0.24, 0.48, 1.05], haze: [0.38, 0.5, 0.68] };
const DUSK = { zenith: [0.03, 0.06, 0.22], middle: [0.2, 0.17, 0.32], horizon: [1.1, 0.45, 0.16], haze: [0.6, 0.35, 0.2] };
const NIGHT = { zenith: [0.002, 0.004, 0.012], middle: [0.004, 0.008, 0.022], horizon: [0.012, 0.016, 0.032], haze: [0.02, 0.022, 0.03] };

// Intensidad del cielo HDR como luz de ambiente de día (era 0,65, main.js).
export const AMBIENT = 0.42;
/** lugar: { lat, lon, mes }, el sol de verdad (sol.js); sin él, el de siempre, de 6 a 18. */
export function daylight(hour, lugar = null) {
  const dir = lugar ? new T.Vector3(...haciaElSol(hour, lugar)) : sunDirection(hour),
    up = dir.y;
  // day: 1 con el sol alto; dusk: 1 con el sol en el horizonte; night: 1 con el sol bajo −6°.
  const day = smooth(0.02, 0.4, up),
    dusk = Math.max(0, 1 - Math.abs(up - 0.05) / 0.22) * (1 - day * 0.6),
    night = 1 - smooth(-0.12, 0.02, up);
  const sky = {};
  for (const k of Object.keys(DAY)) {
    let c = mix3(DUSK[k], DAY[k], day);
    c = mix3(c, NIGHT[k], night);
    sky[k] = c;
  }
  // Luz del sol: blanca cálida de día, naranja y débil al ponerse.
  const sunColor = new T.Color().setRGB(1, lerp(0.55, 0.945, day), lerp(0.28, 0.87, day));
  const sunIntensity = 4 * smooth(-0.02, 0.25, up);
  // Cielo: el hemisferio sigue al color del cielo; de noche queda una luz de luna azul muy baja.
  const hemiSky = new T.Color().setRGB(...mix3(mix3([0.75, 0.62, 0.62], [0.72, 0.83, 1], day), [0.35, 0.45, 0.75], night));
  const hemiGround = new T.Color(0xb5a48f).multiplyScalar(lerp(1, 0.4, night));
  // De noche 0,04 (era 0,06) y la exposición hasta 1,35 (era 1,8): con el contraste de post.js que ya no
  // aplasta las sombras a negro, a las 21 la calle se veía como al atardecer (tanda 4).
  // De día 0,5 (era 0,75), con AMBIENT: la sombra de un auto en la calle tenía el 40 % de la luz del sol y el
  // 5 % más oscuro del juego quedaba en L 17 contra 6 de las fotos (tanda 11).
  const hemiIntensity = lerp(0.5 * lerp(0.45, 1, day), 0.04, night);
  const fog = new T.Color().setRGB(...mix3(mix3([0.75, 0.55, 0.45], [0.5, 0.62, 0.78], day), [0.012, 0.016, 0.03], night));
  // Exposición: el ojo se acomoda. De noche no puede subir tanto que la luz de luna parezca día.
  const exposure = 1.05 * lerp(1, lerp(1.8, 1.35, night), Math.max(night, dusk * 0.5));
  const cloud = mix3(mix3([1.1, 0.62, 0.5], [1, 1, 1], day), [0.012, 0.014, 0.02], night);
  // Sierras del horizonte (horizon.js, sin luz): como el cielo de abajo.
  const horizonTint = mix3(mix3([0.95, 0.62, 0.5], [1, 1, 1], day), [0.02, 0.025, 0.04], night);
  return { dir, day, dusk, night, sky, cloud, horizonTint, sunColor, sunIntensity, hemiSky, hemiGround, hemiIntensity, fog, exposure };
}

// Lo que reflejan los autos y los vidrios (scene.environment). De día, el HDR; al atardecer, de noche y con
// lluvia, el cielo que se ve (el mismo shader de main.js) horneado en un cubo: con el HDR del mediodía a toda
// hora, a las 17:40 los autos reflejaban un cielo celeste con nubes blancas y con lluvia quedaban azulados.
// Se hornea sólo al cambiar la hora o el clima, y con el mismo tamaño que el del HDR, para que no cambie la
// clave de los programas (envMapCubeUVHeight) y no se recompile nada.
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// Luminancia media del cielo sobre una cara horizontal (pesada por el coseno), sin nubes ni sol.
export function skyLuminance(sky) {
  let total = 0;
  for (let i = 0; i < 32; i++) {
    const h = Math.sqrt((i + 0.5) / 32);
    total += lum(mix3(mix3(sky.horizon, sky.middle, smooth(0, 0.28, h)), sky.zenith, smooth(0.18, 1, h))) / 32;
  }
  return total;
}
function hdrLuminance({ data, width, height }) {
  const v = (x) => (data instanceof Uint16Array ? T.DataUtils.fromHalfFloat(x) : x);
  let total = 0,
    weight = 0;
  for (let j = 0; j < height / 2; j += 8) {
    const a = ((j + 0.5) / height) * Math.PI,
      w = Math.cos(a) * Math.sin(a);
    for (let i = 0; i < width; i += 16) {
      const k = 4 * (j * width + i);
      total += w * Math.min(20, lum([v(data[k]), v(data[k + 1]), v(data[k + 2])]));
      weight += w;
    }
  }
  return total / weight;
}
export class SkyEnv {
  constructor(renderer, sky) {
    this.renderer = renderer;
    this.sky = sky;
    this.scene = null;
    this.target = null;
  }
  // Devuelve { texture, intensity }: la luz de ambiente queda en el nivel calibrado con el HDR (AMBIENT) y
  // cambia el color y lo que se refleja.
  make(light, hdr) {
    const level = AMBIENT * (1 - light.night * 0.9);
    if (light.day > 0.95 && !light.wet && !(light.cover > 0.3)) return { texture: hdr, intensity: level };
    if (!this.scene) {
      this.pmrem = new T.PMREMGenerator(this.renderer);
      this.hdrLum = hdrLuminance(hdr.image);
      // El piso: oscuro, del color de la bruma. Sin él, de la cintura para abajo se reflejaba el horizonte.
      this.floor = new T.Mesh(new T.CircleGeometry(1500, 32).rotateX(-Math.PI / 2).translate(0, -20, 0), new T.MeshBasicMaterial({ fog: false, toneMapped: false }));
      this.scene = new T.Scene().add(new T.Mesh(this.sky.geometry, this.sky.material), this.floor);
      this.scene.children[0].renderOrder = -1;
    }
    this.floor.material.color.setRGB(...light.sky.haze).multiplyScalar(0.3);
    // Horneado con menos color que el que se ve: es también la luz de la sombra, y con el violeta del
    // atardecer entero el asfalto y la vereda quedaban lilas (el ojo y la cámara compensan el blanco).
    const u = this.sky.material.uniforms,
      keys = ["zenith", "middle", "horizon", "haze"],
      own = keys.map((k) => u[k].value.toArray());
    keys.forEach((k, i) => u[k].value.fromArray(mix3(own[i], Array(3).fill(lum(own[i])), 0.92)));
    nubesUniforms.nubeGris.value = 0.85; // sólo hay nubes de éstas en Ultra
    const next = this.pmrem.fromScene(this.scene, 0, 1, 3000, { size: hdr.image.width / 4 });
    nubesUniforms.nubeGris.value = 0;
    keys.forEach((k, i) => u[k].value.fromArray(own[i]));
    this.target?.dispose();
    this.target = next;
    return { texture: next.texture, intensity: (level * this.hdrLum) / skyLuminance(light.sky) };
  }
}

// De noche: cuánto es de noche y las luminarias más cercanas a la cámara (main.js las junta de las
// teselas cada medio segundo). Las usan el piso (world.js, charco de luz debajo de cada columna) y
// las paredes (walls.js, ventanas prendidas). Sin PointLight: 24 luces de verdad costaban un
// recompilado y una vuelta por luz en cada píxel de cada material.
export const LAMPS = 24;
// Faros del tránsito (tanda 7): los CARS autos más cercanos, (x, y, z) del frente a la altura de los faros
// y w el rumbo (adelante = (sin w, -cos w)); y = -1e5 si no hay. Los junta main.js (nearCars).
export const CARS = 8;
export const nightUniforms = {
  night: { value: 0 },
  // Cuántas se miran (graficos.js): menos en el perfil más liviano, sin compilar nada.
  lampN: { value: LAMPS },
  carN: { value: CARS },
  lampPos: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -1e5, 0, 0)) },
  carLamp: { value: Array.from({ length: CARS }, () => new T.Vector4(0, -1e5, 0, 0)) },
  // Los faros del auto propio en el piso: frente (x, y, z) y rumbo; miFaroK, cuánta luz.
  miFaro: { value: new T.Vector4(0, -1e5, 0, 0) },
  miFaroK: { value: 0 },
};
// Sodio (naranja) o LED (blanco frío): en el conurbano hoy conviven, cambiadas por barrio. Se elige por
// zona de ~240 m (la mitad de las zonas, LED), igual para la cabeza de la luminaria (furniture.js) y para
// su luz (main.js manda el peso con signo: negativo es LED).
export const SODIUM = [1, 0.6, 0.28],
  LED = [0.82, 0.9, 1];
export function lampLed(x, z) {
  const h = Math.sin(Math.floor(x / 240) * 127.1 + Math.floor(z / 240) * 311.7) * 43758.5453;
  return h - Math.floor(h) < 0.5;
}
// La región donde está la cámara, para los materiales que comparten todas las teselas (tanda 16). `grassRegion`:
// el tinte del pasto (grassTint) de la banquina y los taludes de roadMat; `air`: qué parte de la niebla de siempre
// hay (biomes.js, `aire`). Los mueve horizon.js con el bioma de la tesela donde está la cámara.
// `ripioK`: la banquina es de ripio y sin pasto (monte, estepa, puna: los biomas con `pedregullo`).
export const regionUniforms = { grassRegion: { value: new T.Vector4(1, 1, 1, 0) }, ripioK: { value: 0 } };
export const region = { air: 1, rock: null, id: null };
// Tinte del pasto por bioma (biomas): color lineal de bioma.pasto dividido por el del verde de siempre, y en w
// el corrimiento de las manchas secas (0 para el verde de siempre, hasta 0,3 cuanto más amarillo).
export function grassTint(hex) {
  if (hex == null) return new T.Vector4(1, 1, 1, 0);
  const a = new T.Color(hex),
    b = new T.Color(0x81965a),
    k = (x) => Math.min(1.8, Math.max(0.4, x));
  return new T.Vector4(k(a.r / b.r), k(a.g / b.g), k(a.b / b.b), Math.min(0.3, Math.max(0, (a.r / a.g) * 1.5 - 1.08)));
}
export function setRegion(b) {
  if (!b || b.id === region.id) return;
  region.id = b.id;
  region.air = b.aire ?? 1;
  region.rock = b.roca ?? null;
  regionUniforms.grassRegion.value.copy(grassTint(b.pasto));
  regionUniforms.ripioK.value = b.pedregullo ? 1 : 0;
}
export const LAMP_GLSL = `
uniform float night;
uniform vec4 lampPos[${LAMPS}];
uniform vec4 carLamp[${CARS}];
uniform int lampN, carN;
uniform vec4 miFaro;
uniform float miFaroK;
// Cuánto del haz de los faros del auto i llega en dirección d (del faro al punto, normalizada en xz):
// cono de ~30° de ancho y la luz baja, que sube hacia el horizonte (cerca del auto el piso queda más oscuro).
float carBeam(int i, vec3 d){
  vec2 f=vec2(sin(carLamp[i].w),-cos(carLamp[i].w));
  float h=length(d.xz)+.01;
  return smoothstep(.82,.97,dot(d.xz,f)/h)*smoothstep(.4,.04,-d.y/h);
}
// Luz que llega al piso desde las luminarias (columnas de ~7 m): ley del coseno sobre la distancia².
// El signo del peso dice el tipo: positivo sodio, negativo LED.
vec3 lampLight(vec3 p){
  vec3 e=vec3(0.);
  for(int i=0;i<lampN;i++){
    vec3 d=lampPos[i].xyz-p;
    float r2=dot(d,d)+.5;
    float w=lampPos[i].w;
    // La óptica de una luminaria vial tira la luz a lo largo de la calle: pareja hasta unas dos veces su altura y ahí cae.
    // Con la fuente puntual pelada eran charcos de 6 m cada 32 m y la calle quedaba negra.
    if(d.y>.5) e+=abs(w)/(d.y*d.y+r2*sqrt(r2)/(5.*d.y))*(w<0.?vec3(${LED}):vec3(${SODIUM}));
  }
  // El charco de los faros del tránsito, alargado hacia adelante.
  for(int i=0;i<carN;i++){
    vec3 d=p-carLamp[i].xyz;
    float r2=dot(d,d)+1.;
    // 10 y el +6 (eran 26 y nada, tanda 15): a 4 m daban ~40 veces la luz del faro propio y el asfalto
    // delante de cualquier auto cercano salía blanco (Escobar de noche).
    e+=vec3(1.,.93,.8)*10.*carBeam(i,d)*max(-d.y,0.)/(r2*sqrt(r2)+6.);
  }
  // Los faros propios, sólo en el piso y con el largo de una luz baja. Con el SpotLight solo había que elegir: o no se veía la
  // ruta a 20 m o la cola de un camión salía blanca (una pared a esa distancia recibe 28 veces la luz del piso).
  if(miFaroK>0.){
    vec3 d=p-miFaro.xyz;
    float h=length(d.xz)+.01;
    float haz=smoothstep(.86,.985,dot(d.xz,vec2(sin(miFaro.w),-cos(miFaro.w)))/h);
    e+=vec3(1.,.9,.74)*miFaroK*haz*smoothstep(.8,5.,h)*exp(-h/24.)*smoothstep(4.,1.5,abs(d.y+.7)-h*.12);
  }
  // 24 (era 55): debajo de una columna el asfalto recibía casi lo mismo que del sol (4/pi) y salía blanco.
  return e*24.*night;
}`;
// El charco de luz también en lo que está apoyado en el piso y no usa el sombreador de la calle
// (cordones, la sombra de contacto debajo de los estacionados, veredas de barrio.js): sin esto, de
// noche la franja oscura debajo de cada auto salía negro puro al lado del charco (tanda 5). Sólo en
// las caras que miran para arriba y con un piso de albedo de 0,05 (la calle bajo el auto es oscura,
// pero no negra: le llega la luz de costado).
const CESPED = `
float cespedRuido(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  vec4 h=fract(sin(mod(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))),6283.1853))*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`;
/** cesped: false en el terreno, que ya trae su pasto. */
export function floorLamps(material, { cesped = true } = {}) {
  const prev = material.onBeforeCompile,
    // Antes de reemplazarla: la clave por defecto es el texto de onBeforeCompile, y tomada después era la misma
    // para todos. La vereda y la calle (atlasGround) compartían programa con materiales sin la grilla de
    // alturas y esos no se dibujaban (tanda 15).
    key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, nightUniforms);
    shader.vertexShader =
      "varying vec3 lampWorld;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n lampWorld=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 lampWorld;\n" +
      LAMP_GLSL +
      CESPED +
      shader.fragmentShader.replace(
        "#include <lights_fragment_begin>",
        `${cesped ? "" : "if(false)"}{ // Las franjas de pasto (canteros, veredas con césped) son un color por vértice, liso: acá, matas y manchas.
   vec3 v=diffuseColor.rgb;
   float techo=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
   if(techo>.92&&v.g>v.r*1.12&&v.g>v.b*1.7){
     float lejos=length(vViewPosition), n=cespedRuido(lampWorld.xz*1.3)*.5+cespedRuido(lampWorld.xz*.31)*.5,
       fino=mix(cespedRuido(lampWorld.xz*vec2(31.,23.))*.6+cespedRuido(lampWorld.zx*vec2(67.,59.))*.4,.5,smoothstep(6.,38.,lejos));
     vec3 k=mix(vec3(.62,.66,.6),vec3(1.08,1.,.92),n)*(.55+.75*fino);
     diffuseColor.rgb*=k; material.diffuseColor*=k;
   }
 }
#include <lights_fragment_begin>
 if(night>0.){
   float up=clamp(dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.);
   totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.05))*lampLight(lampWorld)*up*up;
 }`,
      );
  };
  material.customProgramCacheKey = () => key + (cesped ? "|charco2" : "|charco2t");
  return material;
}
// Rebote del charco de luz hacia arriba: lo de abajo de los autos estacionados, los zócalos y la panza
// de las copas salían negro puro (escobar-noche, tanda 5), porque al piso la luminaria lo prende el
// shader (lampLight) pero nada vuelve hacia arriba. Una PointLight por cada una de las luminarias más
// cercanas, 2 m debajo del piso: al piso no lo toca (le llega desde abajo) y a lo que mira hacia abajo
// o de costado le llega una luz suave, del color de la luminaria y del piso. Están siempre en la escena
// (de día con intensidad 0): prenderlas con `visible` al hacerse de noche obligaba a recompilar todos los
// materiales de golpe (otra cantidad de luces) y con la PC cargada el cuadro tardaba minutos.
export const BOUNCES = 4;
export class LampBounce {
  constructor(scene) {
    this.lights = Array.from({ length: BOUNCES }, () => {
      const l = new T.PointLight(0xffffff, 0, 15, 2);
      scene.add(l);
      return l;
    });
  }
  update(night) {
    const on = night > 0.05,
      lamps = nightUniforms.lampPos.value;
    this.lights.forEach((l, i) => {
      const p = lamps[i],
        w = Math.abs(p.w);
      // Columnas de 7 m: el piso queda ~6,6 m debajo de lampPos.
      l.position.set(p.x, p.y - (p.alto ?? 6.6) - 2, p.z);
      l.color.setRGB(...(p.w < 0 ? LED : SODIUM)).multiply(FLOOR);
      l.intensity = p.y < -1e4 || !on ? 0 : 10 * Math.min(1, w) * night;
    });
  }
}
const FLOOR = new T.Color(0.75, 0.7, 0.62);
