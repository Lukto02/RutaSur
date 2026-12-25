import "./graficos/lienzos.js"; // primero: los lienzos 2D de las texturas, en la CPU (si no, se pierde el contexto WebGL)
import { altos, asomar, brazo, esPared, seguir, Enlace, darVuelta } from "./interfaz/camara.js";
import { Horizon, HORIZON_TINT } from "./terreno/horizon.js";
import "leaflet/dist/leaflet.css";
import { wallGround } from "./barrios/walls.js";
import { daylight, HOUR_NAMES, nightUniforms, LAMPS, CARS, lampLed, LampBounce, SkyEnv } from "./cielo/daylight.js";
import { Rain, rainUniforms, overcast } from "./cielo/rain.js";
import { NIGHT } from "./vehiculos/models.js";
import { lampGlass, lampGlassLed } from "./calles/furniture.js";
import { Persecucion } from "./interfaz/persecucion.js";
import { sopla } from "./cielo/viento.js";
import { PasosNivel, sonidoPaso } from "./calles/paso-nivel.js";
import { PasosNivelVista } from "./calles/paso-nivel-vista.js";
import { Detencion } from "./policia/agentes.js";
import { Pajaros, PajarosDibujo } from "./gente/pajaros.js";
import { Ciclistas } from "./gente/ciclistas.js";
import { CiclistasDibujo } from "./gente/ciclistas-dibujo.js";
import { Perros } from "./gente/perros.js";
import { PerrosDibujo } from "./gente/perros-dibujo.js";
import { Puerta } from "./policia/puerta-patrulla.js";
import { Puertas } from "./transito/puertas-colectivo.js";
import { Pasajeros } from "./transito/pasajeros.js";
import { Lugarenos } from "./rutas/lugarenos.js";
import { Garage } from "./taller/garage.js";
import { opcionesEsteticas } from "./taller/taller-estetica.js";
import * as T from "three";
import { fuelData } from "./barrios/fuel";
import { chapuzon } from "./terreno/agua.js";
import { World, project } from "./mapa/world";
import { vehicle, step, clamp, curbHit, suspend } from "./fisica/physics";
import { drive, pose, attitude, body as rigidBody } from "./fisica/rigid";
import { blando, resolve, contact, flat, CAR } from "./fisica/collide.js";
import { push as pushParked, tick as parkedTick, alarms } from "./vehiculos/parked.js";
import { surfaceAt, puddle } from "./fisica/surface.js";
import { Sano } from "./fisica/sano.js";
import { damage } from "./choques/damage.js";
import { Choques } from "./choques/choques.js";
import { Viajes } from "./viajes/viajes.js";
import { cartelParada, panelViajes } from "./viajes/viajes-panel.js";
import { Weather, CLIMAS, ORDEN } from "./cielo/weather.js";
import { Clima } from "./cielo/clima.js";
import { crearCielo, tinteDelSol } from "./cielo/cielo.js";
import { paradas } from "./cielo/sol.js";
import { Noche, luzDeCiudad, tamanoDeCiudad } from "./cielo/noche.js";
import { mesDelJuego } from "./campo/cultivos.js";
import { calendario } from "./terreno/geologia.js";
import { bocaMundo, bocasDe, Effects, Shake, readPad } from "./vehiculos/effects.js";
import { CAJAS, CajaMandos } from "./interfaz/caja-mandos.js";
import { EstelaAgua } from "./vehiculos/estela-agua.js"; // espuma atrás del auto en el agua
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { fronts } from "./fotos/facades.js";
import { street } from "./fotos/street";
import { makeCar, GARAGE, OWN } from "./vehiculos/car";
import { Espejos } from "./vehiculos/espejos.js";
import { Post, makeSun, GREENS } from "./graficos/post.js";
import { aplicaCine, cine } from "./graficos/cine.js";
import { AutosCine } from "./graficos/cine-autos.js";
import { calidadDe, Nubes } from "./cielo/nubes-volumen.js";
import { Graficos, NOMBRES, Ritmo, clave, dibujo } from "./graficos/graficos.js";
import { panelGraficos } from "./interfaz/graficos-panel.js";
import { SombrasPie } from "./graficos/sombra-pie.js";
import { loadModels } from "./vehiculos/models.js";
import { loadMotos } from "./vehiculos/motos.js";
import { City, lanePoint } from "./transito/city.js";
import { BusTransito } from "./transito/bus-transito.js";
import { Animales, aviso } from "./rutas/animales.js";
import { Tropilla } from "./rutas/rutas-vida.js";
import { HITOS, mirar } from "./hitos/hitos.js";
import { HitosVista } from "./hitos/hitos-vista.js";
import { Fleet } from "./vehiculos/fleet.js";
import { Police, LEVELS } from "./policia/police.js";
import { CorteDibujo } from "./policia/corte-dibujo.js";
import { Gente } from "./gente/gente.js";
import { GenteDibujo } from "./gente/gente-dibujo.js";
import { Arrivals, Shadows, allReady, distinct, sinNiebla } from "./graficos/prepare.js";
import { placa } from "./graficos/soltar.js";
import { Sonido } from "./sonido/sound.js";
import { km, makeMenu, provinceOf } from "./interfaz/menu.js";
import { Flight, LIFT, whoosh } from "./viajes/swoop.js";
import { Vuelos } from "./aeropuertos/vuelos.js";
import { heightAt, landing, merc, rising } from "./viajes/swoop-plan.js";
import { Calles, PALETA } from "./interfaz/minimapa.js";
import { DESDE, ROJO, escala } from "./interfaz/tablero.js";
import { Pistas } from "./interfaz/pistas.js";
import { Gps } from "./viajes/gps.js";
import { ubicar } from "./transito/camino.js";
import { Knocked } from "./choques/knock.js";
import { ownSpec } from "./taller/tune.js";
import { gomasNuevas } from "./fisica/gomas.js";
import { Exhaust } from "./sonido/escape.js";
import { AUTODROMOS, pistaEn } from "./modos/autodromo-pista.js";
import { Autodromos, trazarPistas } from "./modos/autodromo-ui.js";
import { openRally, Copilot, Gates, showRally } from "./modos/rally-pantalla.js";
import { panelRally } from "./modos/rally-panel.js";
import { avisos } from "./interfaz/avisos.js";
import { barra, clase, dato, oculta, pon, usando } from "./interfaz/ui.js";
import { Vitrina, autosCerca, libres } from "./interfaz/vitrina.js";
import "./modos/rally.css";
import { Picadas, nombreDe } from "./modos/picadas.js";
import { panelPicadas } from "./modos/picadas-panel.js";
import { Vida, OPCIONES } from "./rutas/vida.js";
import { ControlModel } from "./rutas/vida-piezas.js";
const $ =(id) => document.getElementById(id);
const spots = {
  "Buenos Aires": [-34.604805, -58.381303],
  "Escobar · Centro": [-34.349974, -58.791524],
  "Escobar · Barrio": [-34.355689, -58.793204],
  "Escobar · Panamericana": [-34.356572, -58.798538],
  "Escobar · Bajo Panamericana": [-34.357161, -58.798463],
  Escobar: [-34.3564512, -58.7967688],
  "YPF · RP 25": [-34.3583514, -58.7996759],
  "Shell · Colectora": [-34.3521309, -58.8040411],
  Córdoba: [-31.419, -64.187],
  Rosario: [-32.947, -60.638],
  Mendoza: [-32.889, -68.844],
  Bariloche: [-41.132, -71.31],
  Ushuaia: [-54.808, -68.306],
  Salta: [-24.79, -65.411],
  "Mar del Plata": [-38.003, -57.54],
  Purmamarca: [-23.746, -65.5],
  "El Chaltén": [-49.33, -72.886],
  Posadas: [-27.367, -55.895],
  "La Plata": [-34.921, -57.955],
};
// Para las pruebas de navegador (rayos y recuentos de la escena).
globalThis.__Raycaster = T.Raycaster;
const scene = (globalThis.__scene = new T.Scene()),
  camera = (globalThis.__camera = new T.PerspectiveCamera(60, 1, 0.08, 2800));
// Calidad (graficos.js): el perfil elegido en Ajustes; ?calidad=alta|baja (o cualquier otro perfil) lo deja fijo, para
// las capturas de comparación y las mediciones. G es lo que usa el motor ahora.
const quality = new URLSearchParams(location.search).get("calidad");
const guardado = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const graficos = (globalThis.__graficos = new Graficos({
  url: quality,
  texto: guardado("graficos"),
  guarda: (t) => {
    try {
      localStorage.setItem("graficos", t);
    } catch {}
  },
}));
let G = graficos.ajustes(devicePixelRatio);
// Antialias del canvas sólo si arranca dibujando directo (baja): con post-proceso ya hay MSAA y el del canvas
// era un segundo multisample del tamaño de la pantalla que no se usaba. No se puede cambiar sin rehacer el contexto:
// al pasar a baja con el juego andando queda sin antialias y Ajustes ofrece recargar.
const alisado = G.directo && G.suavizado > 0;
const renderer = (globalThis.__renderer = new T.WebGLRenderer({
  canvas: $("view"),
  antialias: alisado,
  powerPreference: "high-performance",
}));
// En el juego armado (npm run build) no se piden los registros de compilación de cada shader
// (getProgramInfoLog, getShaderInfoLog): con la GPU integrada eran 0,5 s de 30 manejando por
// Córdoba. En desarrollo siguen, para ver los errores de los shaders en la consola.
renderer.debug.checkShaderErrors = !!import.meta.env?.DEV;
placa(renderer); // la geometría ya subida no queda también en JavaScript (soltar.js)
let orbit = 0,
  drag = null;
// Cámara con el auto rígido: alto filtrado (la de persecución no salta con cada bache) y lo que
// acompaña del cabeceo y el rolido de la carrocería respecto de la calle.
let camY = null,
  subida = 0, // de la cámara, para ver por arriba de una loma
  alcance = 1; // del brazo de la cámara de afuera (camara.js)
const persigue = (globalThis.__chase = new Persecucion()); // la cámara de seguimiento (persecucion.js)
const enlace = new Enlace(), // de una cámara a otra (camara.js)
  atras = { x: 0, v: 0 }; // mirando atrás
let aerea = 0; // cuánto de la niebla de la vista aérea
const lean = [0, 0],
  sway = { d: [0, 0, 0], w: [0, 0, 0], v: null, x: 0, z: 0 };
const view = $("view");
view.style.touchAction = "none";
view.onpointerdown = (e) => {
  drag = { x: e.clientX, angle: orbit };
  view.setPointerCapture(e.pointerId);
};
view.onpointermove = (e) => {
  if (foto && drag) foto.high = clamp(foto.high + e.movementY * 0.02, 0.3, 14);
  if (drag)
    orbit = drag.angle + ((drag.x - e.clientX) * Math.PI * 2) / innerWidth;
};
view.onlostpointercapture = () => (drag = null);
let altitude = 162;
view.addEventListener(
  "wheel",
  (e) => {
    if (foto) foto.back = clamp(foto.back * Math.exp(e.deltaY * 0.001), 3.2, 30);
    if (cam !== 3) return;
    altitude = clamp(altitude * Math.exp(e.deltaY * 0.001), 42, 440);
  },
  { passive: true },
);
let clock = 0,
  lastFrame = 0,
  spans = [],
  shadowX = Infinity,
  shadowZ = Infinity;
function size() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(G.escala);
  renderer.setSize(innerWidth, innerHeight, false);
}
size();
onresize = () => {
  G = { ...G, escala: graficos.ajustes(devicePixelRatio).escala };
  size();
};
scene.background = new T.Color(0xb3d7ef);
// Niebla: celeste del horizonte (perspectiva aérea). La gris de antes lavaba todo a 300 m; en las
// fotos de c38 y co1 el aire está limpio y lo lejano sólo se azula.
scene.fog = new T.FogExp2(0xb9cfe4, 0.0009);
// Sol al norte (z negativo) y alto, como a la tarde en Argentina: antes estaba al sur y a 26° y,
// con el hemisferio a 1,2, las sombras de árboles y autos no se veían en la calle.
// Es un SunLight (three r187) con sombras en dos cascadas (post.js): la cercana nítida hasta
// `split` metros y la lejana hasta `shadow.camera.far`. Su dirección es la posición (sin target).
const SUN = new T.Vector3(-55, 125, -85).normalize();
const sun = makeSun(0xfff1de, 4);
sun.position.copy(SUN);
// ACES: sin tone mapping los blancos se quemaban y la luz del sol y la del cielo se sumaban sin
// contraste (fotos c38, co1). En alta lo aplica el último pase de post.js con la misma exposición.
// En baja (sin post-proceso) la misma corrección del último pase de post.js (saturación 1,15,
// contraste 1,12 y las sombras apenas al azul) va adentro del tone mapping de cada material: el
// ACES de three más tres líneas, sin pase extra. En alta no se usa (three no aplica tone mapping al
// dibujar en un render target; lo hace post.js).
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `${GREENS}
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( .2126, .7152, .0722 ) );
  // Como en post.js: el contraste en sRGB, con una curva S que no aplasta las sombras a negro.
  vec3 s = pow( clamp( greens( mix( vec3( l ), c, 1.15 ) ), 0., 1. ), vec3( 1. / 2.2 ) );
  s = mix( s, s * s * ( 3. - 2. * s ), .24 );
  s += vec3( -.004, 0., .012 ) * ( 1. - smoothstep( 0., .5, dot( s, vec3( .2126, .7152, .0722 ) ) ) );
  return pow( clamp( s, 0., 1. ), vec3( 2.2 ) );
}`,
);
renderer.toneMapping = T.CustomToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFShadowMap;
// Con post-proceso renderer.render se llama varias veces por cuadro: los contadores (draw calls,
// triángulos) se ponen en cero al empezar cada cuadro, en frame().
renderer.info.autoReset = false;
sun.castShadow = true;
sun.shadow.camera.near = 0.5;
sun.shadow.normalBias = 0.06;
sun.shadow.bias = -0.0002;
sun.shadow.radius = 1.6;
function shadowQuality() {
  // El mapa lleva las dos cascadas una al lado de la otra.
  const lado = Math.min(G.sombra.mapa, renderer.capabilities.maxTextureSize / 2);
  sun.shadow.mapSize.set(lado, lado);
  // Con 4096 (ultra) el texel es la mitad y el margen que sale de él (PASO_SOL) no alcanza: volvía un rayado tenue en los techos.
  sun.shadow.normalBias = lado > 2048 ? 0.13 : 0.06;
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
}
shadowQuality();
// Cielo azul y sombras azuladas: el hemisferio aporta el celeste del cielo en lo que no da el sol
// (en las fotos la sombra en el asfalto es gris azulada, no gris neutra).
const hemi = new T.HemisphereLight(0xb7d3ff, 0xb5a48f, 0.75);
scene.add(sun, hemi);
const post = (globalThis.__post = new Post(renderer));
// Para las pruebas de luz (survey/luz.mjs).
Object.assign(globalThis, { __sun: sun, __hemi: hemi, __T: T });
const sky = (globalThis.__sky = crearCielo(SUN)),
  skyUniforms = sky.material.uniforms;
scene.add(sky);
const cieloNoche = (globalThis.__noche = new Noche(sky));
let localidades = null; // public/rutas/lugares.json, para la luz de ciudad de noche
let lucesEn = 0, lucesCerca = 0;
const nubes = (globalThis.__nubes = new Nubes(renderer, calidadDe(G)));
nubes.alListas = () => reflectSky();
post.sol = sun;
const horizon = (globalThis.__horizon = new Horizon(scene));
// Lo que reflejan autos y vidrios: el HDR de día y, a las otras horas o con lluvia, el cielo que se ve.
const skyEnv = new SkyEnv(renderer, sky);
function reflectSky() {
  if (!skyEnv.hdr || !light) return;
  const { texture, intensity } = skyEnv.make(light, skyEnv.hdr);
  scene.environment = texture;
  scene.environmentIntensity = intensity;
}
// Cumplida cuando hay qué reflejar: va en la clave de los programas, y lo compilado antes no sirve.
const reflejo = new Promise((ok) =>
  new HDRLoader().load(
    "/nueve/sky.hdr",
    (hdr) => {
      hdr.mapping = T.EquirectangularReflectionMapping;
      skyEnv.hdr = hdr;
      reflectSky();
      ok();
    },
    undefined,
    ok,
  ),
);
const { car, wheels, next: nextCar, choose: chooseCar } = makeCar();
globalThis.__coche = car; // survey/salon.mjs
globalThis.__elegir = (n, c = 0xb01020) => chooseCar(n, c); // survey/cine-autos.mjs
scene.add(car);
// Faros del auto propio (de noche): un SpotLight en la trompa, apuntando 20 m adelante y un poco
// abajo. Es la única luz de verdad que se suma; las luminarias de la calle son un cálculo del
// shader del piso (daylight.js). La sombra, sólo en alta.
// Decaimiento bajo: con 1,6 el piso a 3 m recibía 137 veces la luz del de 20 m y el asfalto claro se quemaba.
// Decae menos que la distancia al cuadrado, como la óptica de un faro bajo, que manda más luz cuanto más lejos apunta: con 0,7 a los
// 25 m ya no se veía la ruta y a 88 km/h eso es un segundo.
// Lo que alumbra en autos, árboles y paredes. En el piso manda miFaro (daylight.js): con 12 la cola de un camión salía blanca.
const FARO = 4;
const headlight = new T.SpotLight(0xffe2b8, 0, 130, 0.72, 0.9, 0.2);
headlight.position.set(0, 0.72, -2.05);
headlight.target.position.set(0, 0.55, -30);
headlight.shadow.mapSize.set(512, 512);
headlight.shadow.camera.near = 0.3;
headlight.shadow.bias = -0.0005;
car.add(headlight, headlight.target);
// Lluvia (rain.js, gráficos): ?clima=lluvia o la tecla L. Y el rebote de las luminarias de noche.
// El tiempo (weather.js) cambia solo; con ?clima=, ?hora= o ?calidad= en la dirección (capturas y mediciones)
// queda fijo, y las horas no pasan. `libre` son los ajustes del modo libre (tecla O), guardados en el navegador.
const asked = new URLSearchParams(location.search),
  fixed = ["clima", "hora", "calidad"].some((k) => asked.has(k));
const libre = { auto: true, reloj: true, blur: 0.6, shake: true, policia: true, dano: true, lenta: false, copiloto: true, vuelo: true, desgaste: false, caja: "automatica", conductores: "argentinos", fantasma: true, vida: { ...OPCIONES } };
try {
  Object.assign(libre, JSON.parse(localStorage.getItem("libre") || "{}"));
} catch {}
// La fuerza del desenfoque de movimiento es del modo libre; el perfil dice si se usa.
const fuerzaBlur = () => (asked.has("blur") ? +asked.get("blur") || 0 : fixed ? 0 : libre.blur);
graficos.fuerza = fuerzaBlur();
G = graficos.ajustes(devicePixelRatio);
const weather = (globalThis.__weather = new Weather({
  start: CLIMAS[asked.get("clima")] ? asked.get("clima") : "despejado",
  auto: libre.auto && !fixed,
}));
let clockOn = libre.reloj && !fixed;
// Un día entero en 48 minutos.
const DAY_SPEED = 24 / (48 * 60);
let skyAt = 0,
  skyMade = null,
  flash = 0,
  thunder = [];
const clima = (globalThis.__clima = new Clima(scene, weather));
const rain = new Rain(scene),
  bounce = new LampBounce(scene),
  rainVel = new T.Vector3();
const autosCine = (globalThis.__cineAutos = new AutosCine(renderer, scene, car, post));
// Lo que se ve en los espejos con la cámara de adentro (espejos.js), y el interior, que se compila antes de colgarlo del auto (car.js).
const espejos = (car.userData.espejos = new Espejos(renderer, scene));
car.userData.precompila = (malla) => precompile(malla);
const effects = (globalThis.__effects = new Effects(scene)),
  shake = new Shake();
// Hora del día: ?hora=17.5 la fija (pruebas); la N recorre mañana, mediodía, tarde, atardecer y
// noche. Sin parámetro, la tarde de siempre (14,5).
let hour = Number(new URLSearchParams(location.search).get("hora")) || 14.5,
  light = null,
  lampsAt = 0,
  jugando = false, // ya se cargó: lo que haya que compilar, con el juego andando
  deNoche = false, // cuál de las dos sombras está puesta: la del sol o la de los faros (anochece)
  anocheciendo = false, // la otra se está compilando
  porCambiar = false; // falta poco para que anochezca o amanezca: lo que llega se compila para las dos
// El lugar y el mes para el sol (sol.js). Antes de que haya mundo, el del pedido.
const llInicial = ["lat", "lon"].map((k) => Number(new URLSearchParams(location.search).get(k)));
function dondeEstoy() {
  const w = globalThis.__world, c = globalThis.__coche?.position, [lat, lon] = w?.ll && c ? w.ll(c.x, c.z) : llInicial[0] ? llInicial : [-34.6037, -58.3816];
  return { lat, lon, mes: mesDelJuego() };
}
// bake: rehacer también lo que reflejan los autos (caro: con el tiempo que cambia solo, cada tanto).
function setHour(h, bake = true) {
  hour = ((h % 24) + 24) % 24;
  const W = weather.state;
  light = overcast(daylight(hour, dondeEstoy()), W.cloud, { wet: weather.wet, fog: W.fog, storm: W.storm, polvo: W.polvo, nieve: weather.nevando, tierra: clima.tierra });
  SUN.copy(light.dir);
  sun.position.copy(SUN);
  sun.color.copy(light.sunColor);
  // Sin sombras todo quedaba a pleno sol, también la calle entre edificios: se baja a un término medio.
  sun.intensity = light.sunIntensity * (G.sol ? 1 : 0.62);
  // La sombra del sol y la del faro se turnan: cada combinación son otros programas de todos los materiales y
  // sólo se compilan dos antes de arrancar (precompileVariants).
  anochece();
  hemi.color.copy(light.hemiSky);
  hemi.groundColor.copy(light.hemiGround);
  hemi.intensity = light.hemiIntensity * (1 + 2 * light.night * cieloNoche.luz); // con luna llena el campo se adivina
  for (const k of ["zenith", "middle", "horizon", "haze"]) skyUniforms[k].value.set(...light.sky[k]);
  skyUniforms.clouds.value = light.clouds ?? 0.25;
  rainUniforms.wet.value = light.wet || 0;
  rainUniforms.wetSky.value.setRGB(...(light.wetSky || [0, 0, 0]));
  skyUniforms.cloudLight.value.set(...light.cloud);
  HORIZON_TINT.setRGB(...light.horizonTint);
  horizon.clima(light);
  scene.fog.color.copy(light.fog);
  scene.background.copy(light.fog);
  // Antes de hornear los reflejos: con el color de la hora anterior, de noche todo quedaba iluminado de rosa.
  post.hora(light);
  nubes.hora(light, cieloNoche.u.ciudad.value);
  tinteDelSol(light);
  if (bake) {
    reflectSky();
    skyAt = performance.now();
    skyMade = [hour, W.cloud, W.fog, W.storm, W.polvo + W.nieve];
  }
  renderer.toneMappingExposure = light.exposure;
  post.final.uniforms.bloomStrength.value = 0.05 + 0.3 * light.night;
  // Con lluvia, colores más apagados (cielo cubierto).
  post.final.uniforms.saturation.value = 1.15 - 0.2 * Math.max(W.cloud ** 2, W.fog, 0.6 * W.polvo);
  nightUniforms.night.value = NIGHT.value = light.night;
  lampGlass().emissive.setRGB(3, 1.9, 0.9).multiplyScalar(light.night);
  lampGlassLed().emissive.setRGB(2.6, 2.9, 3.2).multiplyScalar(light.night);
  headlight.intensity = FARO * light.night;
  car.userData.night = light.night;
  if (bake) lampsAt = 0;
  renderer.shadowMap.needsUpdate = true;
  globalThis.__hora = hour;
}
globalThis.__setHour = setHour;
// Para las pruebas (survey/lluvia.mjs): prende o apaga la lluvia.
globalThis.__lluvia = (on) => {
  weather.set(on ? "lluvia" : "despejado", true);
  rain.mesh.visible = !!on;
  setHour(hour);
};
// El tiempo y la hora de este cuadro. La luz se rehace cada 0,2 s mientras algo cambia, y los reflejos cuando
// cambió bastante (y no más de una vez cada 6 s).
let lightAt = 0,
  lightKey = "";
function live(dt, now) {
  const bolt = weather.tick(dt);
  // La que se ve en el horizonte se prende allá; el trueno, recién cuando está cerca.
  if (bolt?.lejos) clima.relampago();
  else if (bolt) flash = 1;
  if (bolt?.far < 11000) {
    // El trueno llega a 340 m/s.
    thunder.push({ at: (globalThis.__time || 0) + bolt.far / 340, far: bolt.far });
  }
  thunder = thunder.filter((t) => {
    if (t.at > (globalThis.__time || 0)) return true;
    sound.evento({ t: "trueno", lejos: t.far });
    return false;
  });
  let h = hour;
  if (clockOn) h = hour + dt * DAY_SPEED;
  hour = h % 24;
  if (now > lightAt) {
    const W = weather.state,
      key = [Math.round(hour * 60), W.cloud.toFixed(3), W.fog.toFixed(3), W.storm.toFixed(3), W.polvo.toFixed(3), W.nieve.toFixed(3), weather.wet.toFixed(3)].join();
    if (key !== lightKey) {
      lightKey = key;
      lightAt = now + 200;
      const m = skyMade || [99, 0, 0, 0, 0],
        moved = Math.abs(hour - m[0]) * 1.2 + Math.abs(W.cloud - m[1]) + Math.abs(W.fog - m[2]) + Math.abs(W.storm - m[3]) + Math.abs(W.polvo + W.nieve - m[4]);
      setHour(hour, moved > 0.3 && now - skyAt > 6000);
    }
  }
  // Relámpago: dos fogonazos que se apagan.
  flash = Math.max(0, flash - dt * 2.6);
  renderer.toneMappingExposure = light.exposure * (1 + (flash > 0 ? 1.6 * flash * (0.5 + 0.5 * Math.cos(flash * 17)) : 0));
}
// Las luminarias más cercanas a la cámara (cada medio segundo; las teselas ya traen sus posiciones).
function nearLamps() {
  const list = [],
    cx = camera.position.x,
    cz = camera.position.z;
  for (const t of world.tiles.values()) {
    const l = t.lamps || [];
    for (let i = 0; i < l.length; i += 3) {
      const d = (l[i] - cx) ** 2 + (l[i + 2] - cz) ** 2;
      if (d < 160 * 160) list.push([d, i, l]);
    }
  }
  list.sort((a, b) => a[0] - b[0]);
  const out = nightUniforms.lampPos.value;
  for (let k = 0; k < LAMPS; k++) {
    const e = list[k];
    // El signo del peso: negativo, luminaria LED (daylight.js lampLed).
    if (e) {
      // Una columna más alta lleva una lámpara más fuerte: el piso recibe casi lo mismo desde 12 m que desde 7.
      const [x, y, z] = e[2].slice(e[1], e[1] + 3),
        // En un puente, desde la calzada: contaba también la altura del puente y el hormigón se quemaba.
        alto = clamp(y - 0.4 - calzadaEn(x, z), 4, 13);
      out[k].set(x, y - 0.4, z, (1 - Math.sqrt(e[0]) / 160) * clamp((alto / 6.6) ** 2, 1, 3) * (lampLed(x, z) ? -1 : 1));
      out[k].alto = alto;
    } else out[k].set(0, -1e5, 0, 0);
  }
}
// Faros del tránsito (gráficos, tanda 7): los CARS autos más cercanos a la cámara, con el frente a la
// altura de los faros. Los usan el charco de luz (daylight.js) y el reflejo en lo mojado (rain.js).
function nearCars() {
  const cx = camera.position.x,
    cz = camera.position.z,
    out = nightUniforms.carLamp.value;
  // globalThis.__farosPrueba = [{ x, y, z, h, len }]: autos de mentira para probar los faros en una captura.
  // El auto propio: su luz en el piso (daylight.js), según los faros que le queden.
  const rotos = (p?.damage?.lamps?.[0] || 0) + (p?.damage?.lamps?.[1] || 0),
    frente = (p?.spec?.len ?? 4.4) / 2;
  nightUniforms.miFaroK.value = !p || dive || garage.activa ? 0 : 0.036 * [1, 0.45, 0][Math.min(2, Math.round(rotos))];
  if (p) nightUniforms.miFaro.value.set(p.x + Math.sin(p.h) * frente, calzadaEn(p.x, p.z) + 0.7, p.z - Math.cos(p.h) * frente, p.h);
  const list = [...city.cars, ...(globalThis.__farosPrueba || [])]
    .map((c) => [(c.x - cx) ** 2 + (c.z - cz) ** 2, c])
    .filter((e) => e[0] < 150 * 150)
    .sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < CARS; k++) {
    const c = list[k]?.[1];
    if (c) {
      const half = (c.len || 4.2) / 2;
      out[k].set(c.x + Math.sin(c.h) * half, (c.y || 0) + 0.7, c.z - Math.cos(c.h) * half, c.h);
    } else out[k].set(0, -1e5, 0, 0);
  }
}
setHour(hour);
const dialog = document.querySelector("dialog");
let world,
  p,
  cam = 1,
  keys = {},
  distance = 0,
  loading = false,
  heading = 0,
  label,
  timeout,
  score = 0;
// Los avisos (avisos.js): o = { tipo, clave }. note("") suelta los que quedan fijos (ms 0).
const carteles = avisos($("notice"));
function note(msg, ms = 3200, o) {
  carteles.note(msg, ms, o);
}
globalThis.__note = note; // survey/interfaz.mjs
const deTipo = (tipo) => (msg, ms) => note(msg, ms, { tipo });
let audio = null; // sound, cuando ya está (el menú se arma antes)
const vitrina = new Vitrina(); // la cámara del garaje, sin otro auto delante
const real = street(
  (requested) => {
    if (!p || loading || dialog.open) return null;
    keys = {};
    return requested || world.ll(p.x, p.z);
  },
  (photo) => {
    keys = {};
    clock = 0;
    if (!photo) return;
    const lat = +photo.lat,
      lon = +photo.lng;
    const [X, Z] = project(lat, lon),
      x = (X - world.x) * world.size,
      z = (Z - world.z) * world.size;
    if (!world.tile(x, z)) {
      travel(lat, lon, "Destino libre");
      return;
    }
    reset(x, z, 90);
    if (
      Number.isFinite(+photo.heading) &&
      Math.cos(p.h - (photo.heading * Math.PI) / 180) < 0
    )
      heading = p.h += Math.PI;
  },
  note,
);
// Manejo: normal (auto de calle, por defecto) o derrape (arcade). Se recuerda en este navegador;
// ?manejo=derrape en la dirección también lo elige.
let drift = new URLSearchParams(location.search).get("manejo") === "derrape";
try {
  if (!new URLSearchParams(location.search).has("manejo"))
    drift = localStorage.getItem("manejo") === "derrape";
} catch {}
function showMode() {
  $("mode").firstElementChild.textContent = drift ? "Derrape" : "Normal";
  for (const h of document.querySelectorAll(".handLabel")) h.textContent = drift ? "Derrape" : "Freno de mano";
}
showMode();
$("mode").onclick = () => {
  drift = !drift;
  if (p) p.drift = drift;
  try {
    localStorage.setItem("manejo", drift ? "derrape" : "normal");
  } catch {}
  showMode();
  note(drift ? "Manejo de derrape" : "Manejo normal", 1400);
};
function reset(x, z, range = 350) {
  const site = world.station(x, z);
  if (site) {
    const arrival = site.arrival();
    heading = arrival.h;
    globalThis.__car = p = vehicle(arrival.x, arrival.z, heading, drift);
    score = 0;
    return;
  }
  // En un autódromo: la calle de boxes o, con la R, ahí mismo en la pista.
  const largada = pistaEn(world, x, z)?.llegada(x, z);
  if (largada) {
    heading = largada.h;
    globalThis.__car = p = vehicle(largada.x, largada.z, heading, drift);
    score = 0;
    spawnSeg = null;
    return;
  }
  let q = world.nearest(x, z, range);
  // Al llegar desde el mapa (con la R, la que se tiene al lado): una calle con lugar adelante, no un pasaje interno.
  if (range > 300 && q.w && !(q.lift > 0.5))
    for (const c of world.aparicion(x, z, Math.min(range, q.d + 90))) {
      p = vehicle(c.x, c.z, c.angle ?? 0, drift);
      if (settle(c.seg, false, true)) {
        q = c;
        break;
      }
    }
  if (q.w) {
    x = q.x;
    z = q.z;
  } else note("No hay calles cerca · Elegí otro punto en el mapa", 3200, { tipo: "viaje" });
  heading = q.angle ?? 0;
  const tile = world.tile(x, z);
  if (
    q.kind === "trunk" &&
    tile &&
    Math.abs(x - tile.mx - 35) < 25 &&
    Math.abs(z - tile.mz) < 255
  ) {
    x += Math.cos(heading) * 1.68;
    z += Math.sin(heading) * 1.68;
  }
  p = vehicle(x, z, heading, drift);
  p.lift = q.lift || 0;
  // Sólo para las pruebas (survey/choque.mjs): el estado del auto.
  globalThis.__car = p;
  score = 0;
  spawnSeg = q.w ? q.seg : null;
  settle(spawnSeg);
}
// Lugar de aparición: al centro del carril de su mano según hacia dónde mira, no sobre el eje de la
// calle (en una calle angosta, el eje queda a medio metro de los estacionados y el auto aparecía
// pisando uno), y derecho por la calle: el rumbo pedido (?rumbo= o el del punto más cercano) se lleva
// al sentido del tramo más parecido (también en mano única: las capturas que comparan con fotos piden
// hacia dónde mirar). Tiene que quedar sin tocar nada y con 9 m libres adelante (en San Antonio de
// Areco aparecía a 0,3 m de una moto estacionada y con un auto estacionado de frente a 9 m: no podía
// arrancar y la captura mostraba la trompa del estacionado pegada a la cámara). Se prueba el carril y,
// si no hay lugar, más hacia el medio (como el tránsito con los estacionados), cada 2 m adelante y
// atrás por la calle.
let spawnSeg = null;
// exacto: hacia donde mira aunque sea de contramano (sólo ?rumbo=, para comparar con fotos). Si no, en mano única va por la mano.
// soloLibre: si no hay 9 m libres adelante no lo mueve. Devuelve si encontró lugar.
function settle(seg, exacto, soloLibre) {
  if (!seg || (p.lift || 0) > 0.5) return false;
  const L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) || 1,
    ux = (seg[2] - seg[0]) / L,
    uz = (seg[3] - seg[1]) / L;
  const t = (p.x - seg[0]) * ux + (p.z - seg[1]) * uz,
    dir = seg.oneway && !exacto ? seg.oneway : Math.sin(p.h) * ux - Math.cos(p.h) * uz < 0 ? -1 : 1;
  // Adelante = (sin h, -cos h) a lo largo del tramo en su sentido.
  heading = p.h = Math.atan2(ux * dir, -uz * dir);
  // Corrimiento a la derecha del eje: el carril de más a la derecha (en doble mano, de su mitad;
  // las de 13 m o más tienen dos por mano).
  const w = seg[4],
    lw = seg.oneway ? Math.min(3.6, w) : w >= 13 ? w / 4 : w / 2;
  const lane = seg.oneway ? Math.max(0, w / 2 - lw / 2) : w / 2 - lw / 2;
  const rx = -uz * dir,
    rz = ux * dir;
  const fx = ux * dir,
    fz = uz * dir;
  const free = (x, z) => {
    const near = world.obstacles(x + fx * 4.5, z + fz * 4.5, 9);
    for (const ahead of [0, 3, 6, 9]) {
      const probe = { x: x + fx * ahead, z: z + fz * ahead, h: p.h };
      if (near.some((o) => contact(probe, o))) return false;
    }
    return true;
  };
  const sides = [];
  for (let c = lane; c >= Math.min(lane, 1) - 1e-6; c -= 0.4) sides.push(c);
  for (const need of soloLibre ? [true] : [true, false])
    for (let k = 0; k <= 20; k++)
      for (const s of k ? [1, -1] : [1]) {
        const tt = t + dir * s * k * 2;
        if (tt < 0 || tt > L) continue;
        for (const c of sides) {
          const x = seg[0] + ux * tt + rx * c,
            z = seg[1] + uz * tt + rz * c;
          // Sin lugar adelante en todo el tramo, al menos que no toque nada.
          if (need ? !free(x, z) : world.obstacles(x, z, 4).some((o) => contact({ x, z, h: p.h }, o))) continue;
          p.x = x;
          p.z = z;
          return true;
        }
      }
  return false;
}
// compileAsync con el destino donde se dibuja de verdad la escena: el color del post-proceso
// (post.color, lineal). Sin eso three armaba los programas para la pantalla (sRGB), que son otros
// (la clave lleva el espacio de color de salida): no servían, y al primer cuadro se compilaban
// todos de nuevo, de a uno (en Córdoba, 50 programas en un render de 10 s con la PC cargada).
const shadows = new Shadows();
// Sin efectos se dibuja directo a la pantalla (draw): los programas son otros. Mientras se cambia de perfil, los dos.
let cambiando = null; // el perfil que se está compilando
function precompile(object, target = scene) {
  const jobs = [precompileFor(object, target)];
  if (cambiando) jobs.push(precompileFor(object, target, cambiando));
  if (anocheciendo || porCambiar) jobs.push(precompileFor(object, target, G, !esNoche()));
  return Promise.all(jobs);
}
const esNoche = () => deNoche;
// Qué luces hay y cuáles hacen sombra con el perfil g, de día o de noche: van en la clave de todos los programas.
function luces(g, noche) {
  sun.castShadow = g.sol && !noche;
  headlight.castShadow = g.faroSombra && noche;
  for (const l of bounce.lights) l.visible = g.rebote;
  cine.on = g.cine;
  // Penumbra de post.js: el tipo de mapa va en la clave de los programas.
  renderer.shadowMap.type = g.cine ? T.BasicShadowMap : T.PCFShadowMap;
}
function precompileFor(object, target, g = G, noche = esNoche()) {
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(g.directo ? null : post.color);
  luces(g, noche);
  try {
    const extra = shadows.proxies(object, () => new T.MeshDepthMaterial(), [noche, g.sol, g.faroSombra, g.rebote, g.cine].join());
    // Las luces de lo que se agrega; las de la escena ya las junta three de `target`.
    const traverseVisible = (f) => object !== scene && object.traverseVisible(f),
      partes = [renderer.compileAsync({ traverse: (f) => object.traverse(f), traverseVisible }, camera, target)];
    // Las sombras aparte: three las dibuja en su mapa (lineal) y sin escena, o sea sin niebla. Las dos cosas van en la clave: compiladas
    // con lo demás no servía ninguna, y cada sombra nueva se compilaba al dibujarla (la de la gente, 1,6 s).
    if (extra.length) {
      renderer.setRenderTarget(post.color);
      partes.push(renderer.compileAsync({ traverse: (f) => extra.forEach(f), traverseVisible }, camera, sinNiebla(target)));
    }
    const done = Promise.all(partes),
      programs = [...renderer.info.programs];
    return done.then(() => allReady(programs));
  } finally {
    renderer.setRenderTarget(previous);
    luces(G, esNoche());
    // three no mira el tipo de mapa de sombras al decidir si el programa vigente sirve: mientras se compilaba Ultra, los cuadros de Alta
    // usaban el recién hecho con el mapa del otro tipo y no se dibujaba nada ("Mismatch between texture format and sampler type").
    if (g.cine !== G.cine)
      object.traverse((m) => {
        for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) renderer.properties.get(x).lightsStateVersion = -1;
      });
  }
}
// Toda la escena, antes de sacar el cartel de carga. Y la lluvia, que de día está oculta y compila al primer chaparrón.
// La sombra del faro (`headlight.castShadow`, de noche) cambia la clave de todos los programas: hay dos de cada uno. Acá se esperaban los dos, y en
// la RN 2 eran 50 programas y unos 15 s mirando el cartel para ver la noche que todavía no era. El otro se compila manejando (anochece).
async function precompileVariants() {
  const wet = rain.mesh.visible;
  rain.mesh.visible = effects.mesh.visible = true;
  try {
    // Si mientras tanto se hizo de noche, de nuevo: antes de jugar la sombra cambia sin esperar.
    for (let hecha = null; hecha !== deNoche; ) {
      hecha = deNoche;
      await precompile(scene);
    }
  } finally {
    rain.mesh.visible = wet;
    effects.mesh.visible = false;
  }
}
// Cambiar de perfil puede cambiar el programa de todos los materiales (`clave`, graficos.js). Se bajaba de golpe y three
// los compilaba en el cuadro siguiente: 11 a 15 s con el juego trabado, unos segundos después de aparecer por primera vez.
// Ahora se compilan de a pocos con el juego andando y recién con todos listos se cambia.
let pendiente = null, // lo compilado, que entra al empezar el próximo cuadro
  turno = null, // el cambio en curso
  otraVariante = 0;
// despacio: de a uno, esperando que esté, para no ocupar todos los núcleos mientras se maneja.
async function compila(g, noche, sigue = () => true, despacio = false) {
  const de = despacio ? 1 : 3;
  // Dos vueltas: lo que llegó a la escena mientras tanto.
  for (let turn = 0; turn < 2; turn++) {
    const list = distinct(scene),
      jobs = [];
    for (let k = 0; k < list.length && sigue(); k += de) {
      const some = list.slice(k, k + de);
      if (despacio) await jobs.at(-1);
      jobs.push(precompileFor({ traverse: (f) => some.forEach(f), traverseVisible() {} }, scene, g, noche));
      await new Promise((ok) => setTimeout(ok, 30));
    }
    await Promise.all(jobs);
  }
}
/**
 * Pasa de la sombra del sol a la de los faros, o al revés. Lo que llegó a la escena después de cargar tiene compilada sólo la variante puesta:
 * al cruzar el límite se compilaba todo en un cuadro (2,4 s en Córdoba). Ahora se compila con el juego andando y se cambia al terminar; la
 * hora, los colores y la fuerza de los faros no esperan.
 */
function anochece() {
  const va = light.night > 0.5,
    // El límite cae con el sol 3° abajo del horizonte; desde los 9° arriba faltan unos dos minutos de juego.
    cerca = jugando && (G.sol || G.faroSombra) && Math.abs(light.dir.y + 0.05) < 0.2;
  // Falta poco: la otra variante, de a un programa, para que al cruzar el límite esté casi toda.
  if (cerca && !porCambiar && va === deNoche && !anocheciendo) {
    const yo = ++otraVariante;
    compila(G, !va, () => yo === otraVariante && !cambiando && !anocheciendo, true).catch(() => {});
  }
  porCambiar = cerca;
  if (va !== deNoche && !anocheciendo) {
    if (jugando && (G.sol || G.faroSombra)) {
      const g = G;
      anocheciendo = true;
      compila(g, va)
        .catch((e) => console.warn("anochecer", e))
        .then(() => {
          anocheciendo = false;
          // Si mientras tanto cambió el perfil, lo compilado no es lo que hace falta: de nuevo.
          if (clave(g) === clave(G)) deNoche = va;
          anochece();
          renderer.shadowMap.needsUpdate = true;
        });
    } else deNoche = va;
  }
  sun.castShadow = G.sol && !deNoche;
  headlight.castShadow = G.faroSombra && deNoche;
}
/** Aplica lo que diga graficos.js; si hay que compilar, con el juego andando. */
function cambia() {
  return (turno ??= (async () => {
    for (;;) {
      const g = graficos.ajustes(devicePixelRatio);
      if (world && clave(g) !== clave(G)) {
        cambiando = g;
        avisaGraficos();
        shadows.seen.clear();
        try {
          await Promise.all([post.compila(g), compila(g, esNoche())]);
        } catch (e) {
          console.warn("calidad", e);
        }
      } else if (!g.directo) await post.compila(g).catch(() => {});
      // Mientras tanto se puede haber elegido otro.
      const ahora = graficos.ajustes(devicePixelRatio);
      if (clave(ahora) !== clave(g) && clave(ahora) !== clave(G)) continue;
      pendiente = ahora;
      cambiando = turno = null;
      avisaGraficos();
      return;
    }
  })());
}
function aplica(g) {
  const era = G;
  G = g;
  if (era.escala !== g.escala) size();
  if (era.sombra !== g.sombra) shadowQuality();
  entra();
  if (era.cine !== g.cine) {
    aplicaCine(g.cine, [scene]);
    // Con el tipo de mapa de sombras cambian los programas de todos, no sólo los de conCine.
    scene.traverse((m) => m.material && [m.material].flat().forEach((x) => (x.needsUpdate = true)));
    // Los mapas de sombra son de otro tipo: se hacen de nuevo.
    shadowQuality();
    headlight.shadow.map?.dispose();
    headlight.shadow.map = null;
    reflectSky();
  }
  shadowX = Infinity;
  settling = Math.max(settling, performance.now() + 1500);
  // La otra variante (de noche o de día), otra vez si falta poco: con otra clave no sirve lo adelantado.
  if (clave(era) !== clave(g)) porCambiar = false;
}
// Lo que toma sus números de G y no de cada cuadro.
function entra() {
  post.ajusta(G);
  Object.assign(dibujo, G.detalle, { hondo: G.hondo, lejos: G.lejos, limite: G.limite, copa: !!G.sombra.copa });
  dibujo.v++;
  nightUniforms.lampN.value = G.lamparas;
  nightUniforms.carN.value = G.faros;
  luces(G, esNoche());
  sun.intensity = light.sunIntensity * (G.sol ? 1 : 0.62);
}
entra();
let avisaGraficos = () => {};
// Sólo para las pruebas (survey/fluidez.mjs, BAJAR=1).
globalThis.__lower = () => (graficos.perfil("baja"), cambia());
globalThis.__perfil = (n) => (graficos.perfil(n), cambia()); // survey/cine.mjs
globalThis.__cambiando = () => !!turno || !!pendiente;
globalThis.__cine = cine;
// Lo que llega solo a la escena (relieve lejano, fotos de fachada) espera su shader (prepare.js). Las teselas no:
// World.stream ya las compiló. `coming` es el mundo al que se está viajando.
const arrivals = new Arrivals();
let coming = null;
// También lo que se cuelga después de un grupo ya puesto. El auto propio no: esconderle piezas lo haría parpadear, y se compila aparte.
arrivals.vigila(scene, () => coming || world, (o) => o === car);
// Viaje por satélite (swoop.js). En capturas y mediciones (parámetros en la dirección) sólo con ?vuelo=1.
const flight = new Flight((kind) => whoosh(sound, kind === "pan")),
  flying = () => (asked.has("vuelo") ? asked.get("vuelo") !== "0" : libre.vuelo && !fixed);
// La cámara del juego que sube antes de irse o baja al llegar (frame la mueve, plunge):
// { t0, down: false } sube; { hold } espera arriba, tapada; { land, t0, down: true } baja con el satélite (swoop-plan.js).
let dive = null;
const epoch = () => (performance.timeOrigin + performance.now()) / 1000;
let traveling = false;
// El viaje en curso, mientras se puede dejar: { stop: promesa, off, leave(alMapa) }.
let trip = null,
  first = null; // el primer destino
// Cuánto suele tardar la carga en esta PC (segundos): reparte la bajada y la barra.
let usual = 22;
try {
  usual = clamp(+localStorage.getItem("llegada") || usual, 4, 60);
} catch {}
globalThis.__viajar = (lat, lon) => travel(lat, lon, "Prueba"); // survey/viajar-memoria.mjs
async function travel(lat, lon, name, { photos: showPhotos = false, from = null } = {}) {
  if (traveling) return;
  traveling = true;
  const fly = flying();
  keys = {};
  dialog.close();
  garage.dejar();
  first ??= [lat, lon, name];
  const mine = {};
  mine.stop = new Promise((ok) => {
    mine.leave = (toMap) => {
      if (mine.off) return;
      mine.off = true;
      mine.toMap = toMap;
      ok();
    };
  });
  // Un lugar que ya está cargado: se mueve el auto y listo.
  let near = null;
  if (p && world && !showPhotos) {
    const [X, Z] = project(lat, lon),
      x = (X - world.x) * world.size,
      z = (Z - world.z) * world.size;
    if (world.tile(x, z) && Math.hypot(x - p.x, z - p.z) < 1400) near = [x, z];
  }
  const libre_ = !name || name === "Destino libre",
    title = libre_ ? "Argentina" : name,
    sub = !libre_ ? [provinceOf(name)].filter((x) => x !== name).join("") : lat.toFixed(4) + ", " + lon.toFixed(4);
  let otraVez = false;
  try {
    if (fly) {
      document.body.classList.add("flying");
      // Siempre sube desde el auto, cruza y baja; recién abierto el juego, desde el país entero.
      if (p && world) {
        const [a, b] = world.ll(p.x, p.z),
          rise = epoch() + 0.05;
        dive = { t0: rise, down: false };
        whoosh(sound);
        // Si la pestaña no dibuja, que el viaje siga igual.
        await Promise.race([flight.start({ lat: a, lon: b }, { lat, lon }, title, sub, { rise, load: !near }), new Promise((ok) => setTimeout(ok, LIFT.out * 1000 + 700))]);
      } else flight.start(from || { lat: -39.5, lon: -64, zoom: 4.3 }, { lat, lon }, title, sub);
    } else if (!near) {
      // Sin satélite, la misma pantalla de carga con el fondo liso.
      document.body.classList.add("cargando");
      flight.cover(title, sub);
    }
    dive = null;
    if (near) {
      label = name || label;
      reset(...near, 1200);
      city.clear();
      animales.clear();
      gente.clear();
      police.reset();
      await arrive(fly);
      if (!fly) note("");
      return;
    }
    trip = mine;
    $("flightBack").hidden = !(p && world);
    $("flight").classList.add("free");
    const came = await load(lat, lon, name, showPhotos, fly, mine);
    if (came) await arrive(fly);
    else if (fly && p && world && !mine.toMap) {
      // Se arrepintió o no cargó: de vuelta al auto, que sigue donde estaba.
      flight.back(...world.ll(p.x, p.z));
      flight.caption(label || "", "De vuelta");
      await arrive(fly);
    } else if (!came && !p && !mine.off) {
      // El primer lugar no cargó: no hay adónde volver.
      flight.cover(title, "No se pudo cargar la zona. Revisá la conexión.", "");
      otraVez = await new Promise((ok) => {
        trip = { leave: () => ok(false) };
        $("flightRetry").hidden = false;
        $("flightRetry").onclick = () => ok(true);
        $("flight").classList.add("free");
      });
      $("flightRetry").hidden = true;
      mine.toMap = !otraVez;
    }
  } finally {
    trip = null;
    dive = null;
    flight.hide();
    document.body.classList.remove("flying", "cargando");
    loading = traveling = false;
    settling = performance.now() + 8000;
    clock = 0;
    if (mine.toMap) menu.open("mapa");
  }
  if (otraVez) return travel(lat, lon, name, { photos: showPhotos, from });
}
// Hasta cuándo no se mira la velocidad para bajar la calidad: al llegar siguen cargando teselas.
let settling = 0;
$("flightBack").onclick = () => trip?.leave(false);
$("flightMap").onclick = () => trip?.leave(true);
// Con el mundo listo: los primeros cuadros (los más pesados) pasan tapados; después el satélite termina de bajar.
let drawn = 0;
async function arrive(fly) {
  if (!fly) return;
  loading = false;
  $("flight").classList.remove("free");
  dive = { hold: true, down: true, n: 0 };
  // Las teselas de más allá, después de bajar.
  stream = performance.now() + 6500;
  flight.progress(0.95, "Últimos detalles", 0.5);
  const start = performance.now();
  drawn = 0;
  let smooth = 0,
    seen = 0,
    at = start;
  // Y que no quede nada compilándose, ni el perfil del horizonte ni los edificios del centro a medio hacer.
  const settled = () => !(world.gate.pending.size || horizon.busy || world.district.busy) || performance.now() - start > 3500;
  while ((smooth < 4 || !settled()) && performance.now() - start < 7000) {
    await new Promise((ok) => setTimeout(ok, 30));
    if (drawn === seen) continue;
    const now = performance.now();
    smooth = now - at < 140 * (drawn - seen) ? smooth + 1 : 0;
    seen = drawn;
    at = now;
  }
  flight.progress(1, "");
  stream = performance.now() + 5500;
  const l = (await flight.land(...world.ll(p.x, p.z))) || { z: 17, v: 1, t0: epoch(), in: 0, out: 0.4 };
  setTimeout(() => whoosh(sound, true), Math.max(0, (l.t0 + l.in - 0.5 - epoch()) * 1000));
  // El satélite se funde con el juego y la cámara sigue el mismo movimiento hasta atrás del auto.
  await new Promise((ok) => {
    dive = { land: l, t0: l.t0, down: true, done: ok };
    setTimeout(ok, 9000);
  });
}
async function load(lat, lon, name, showPhotos, fly, going) {
  loading = true;
  jugando = false;
  const began = performance.now();
  // Los autos estacionados y el tránsito usan los modelos livianos (models.js): si no están, las
  // celdas se arman con los de vehicles.js. Bajan una sola vez (~3 MB) y no fallan nunca.
  // Motos del tránsito (motos.js, ~1 MB): las toma fleet.js.
  // Se preparan mientras bajan los datos de la tesela, que los espera recién para armar (`listos`, world.js).
  const next = new World(scene, lat, lon);
  next.listos = Promise.all([loadModels({ lod: true }), loadMotos()]);
  next.renderer = renderer;
  // Shaders de cada tesela compilados en paralelo antes de mostrarla (world.js, stream).
  next.compile = (group) => precompile(group, scene);
  coming = next;
  horizon.prepara(next); // el relieve lejano, a la vez que las teselas
  const personas = conGente && G.gente && genteDibujo.preparar().catch(() => {});
  flight.progress(0.08, "Calles, edificios y relieve", usual);
  // La barra avanza con el tiempo que suele tardar: la carga no avisa por dónde va.
  const spent = () => (performance.now() - began) / 1000,
    ticking = setInterval(() => flight.progress(0.08 + 0.72 * (1 - Math.exp((-1.7 * spent()) / usual)), next.reintento ? "El relieve no responde, probando de nuevo" : "", Math.max(3, usual - spent())), 400);
  await Promise.race([next.stream(0, 0, true), going.stop]).finally(() => clearInterval(ticking));
  if (going.off) {
    // `dead`: lo que todavía se está armando se tira al terminar (World.stream).
    next.dispose();
    coming = null;
    loading = false;
    jugando = !!world;
    return false;
  }
  trip = null;
  $("flight").classList.remove("free");
  flight.progress(0.82, "Barrios, árboles y autos", 3);
  if (!next.tile(0, 0)) {
    next.dispose();
    coming = null;
    loading = false;
    jugando = !!world;
    note("No se pudo cargar la zona · Revisá la conexión y probá de nuevo desde el mapa", 6000, { tipo: "viaje" });
    return false;
  }
  world?.dispose();
  world = globalThis.__world = next;
  coming = null;
  city.clear();
  choques.clear();
  animales.clear();
  gente.clear();
  police.reset();
  editor.refresh();
  world.district.update(0, 0);
  tracks.count = marks.cursor = 0;
  marks.last.fill(null);
  shadowX = Infinity;
  // Las celdas de alrededor (barrio.js, suburb.js: cercos, veredas, autos estacionados y su caja,
  // casas) se arman en el primer cuadro y sus materiales se compilaban ahí, de a uno y sin
  // paralelo. Se arman ya y se compila toda la escena junta mientras sigue el cartel de carga.
  world.cull(0, 0, G.limite);
  // Y la gente, aunque todavía no haya nadie: su sombreador es el más largo y se compilaba al aparecer la primera persona.
  if (personas) await Promise.race([personas, new Promise((ok) => setTimeout(ok, 4000))]);
  await precompileVariants().catch(() => {});
  flight.progress(0.9, "", 1.5);
  await world.gate.settled();
  usual += (clamp(spent(), 4, 60) - usual) * 0.5;
  try {
    localStorage.setItem("llegada", usual.toFixed(1));
  } catch {}
  clock = 0;
  loading = false;
  jugando = true;
  label = name || "Destino libre";
  $("place").textContent = label;
  const t = world.tile(0, 0);
  note(!t.satellite || !t.relief ? "Faltan datos del terreno · Puede verse incompleto" : "", 3200, { tipo: "viaje" });
  reset(0, 0);
  // El tiempo de ese lugar, a esta hora y en este mes.
  clima.llegar(world, 0, 0, hour);
  setHour(hour);
  // Desde el mapa a un lugar hecho a mano: por la mano que mira hacia él.
  const hito = HITOS.find((h) => h.mirador[0] === lat && h.mirador[1] === lon);
  if (hito && p) {
    heading = p.h = mirar(hito);
    settle(spawnSeg);
  }
  world.photos.update(p.x, p.z);
  if (!showPhotos && world.station(0, 0))
    note(
      world.station(0, 0).id === 2378599336
        ? "YPF · Acceso desde Panamericana"
        : "Estación abierta · Pasá entre los surtidores",
      2400,
      { tipo: "viaje" },
    );
  if (showPhotos) real.toggle([lat, lon]);
  return true;
}
// Rally (rally.js): los tramos, el copiloto y los arcos de largada y llegada.
let rally = null;
const copilot = new Copilot(),
  gates = new Gates(scene);
openRally().then(
  (r) => (rally = globalThis.__rally = r),
  (e) => console.warn("Sin rally:", e?.message || e),
);
/** El auto en un punto del tramo, parado y con lo que tenga roto. */
function putCar({ x, z, h }) {
  const broken = p?.damage;
  heading = h;
  globalThis.__car = p = vehicle(x, z, h, drift);
  if (broken) p.damage = broken;
  p.lift = world.nearest(x, z, 12).lift || 0;
  score = 0;
}
async function goRally(id) {
  if (!rally || traveling) return;
  const at = rally.startOf(id);
  rally.cancel();
  await travel(at.lat, at.lon, at.name);
  if (!p || !world || traveling) return;
  const spot = rally.begin(id, world);
  if (world.tile(spot.x, spot.z)) putCar(spot);
  else rally.cancel();
}
/** Volver a la calle (R): en un tramo, a donde se salió y con su penalización. */
function rearm() {
  const at = rally?.recover();
  if (at) putCar(at);
  else reset(p.x, p.z, 1200);
}
function sayNote(text, o) {
  copilot.on = libre.copiloto && sound.on;
  copilot.say(text, o);
  if (o?.count) sound.evento({ t: "bocinazo", patron: [o.urgent ? 0.5 : 0.14], gan: 0.22, f1: o.urgent ? 1320 : 880, f2: o.urgent ? 1320 : 880 });
}
$("rally").onclick = () => {
  if (rally?.active) return rearm();
  keys.KeyE = true;
  setTimeout(() => (keys.KeyE = false), 150);
};
// La caja manual: teclas, avisos y tablero (caja-mandos.js); la mecánica, en caja.js.
const caja = (globalThis.__caja = new CajaMandos({ modo: () => libre.caja, avisa: note, suena: (e) => sound.evento(e), mando: () => document.body.dataset.usa === "mando" }));
// El destino marcado (gps.js) y el menú con el mapa (menu.js).
const gps = (globalThis.__gps = new Gps());
const EXTRA = [
  ["Altas Cumbres", -31.610959, -64.824454],
  ["Bajada de las Altas Cumbres", -31.713383, -64.899113],
  ["Palermo", -34.5795, -58.4205],
  ["Tucumán", -26.8302, -65.2038],
  ["Villa La Angostura", -40.7625, -71.6446],
  ["Tilcara", -23.5776, -65.3936],
  ...AUTODROMOS.map((a) => [a.corto, ...a.boxes]),
  ...HITOS.filter((h) => h.menu !== false).map((h) => [h.nombre, ...h.mirador]),
];
// Viajes sugeridos (viajes.js): el GPS lleva por el trazado y en cada parada sale un cartel.
const viajes = (globalThis.__viajes = new Viajes({ storage: localStorage }));
async function goViaje(que) {
  if (traveling) return;
  const at = await que().catch(() => null);
  if (!at) return note("No se pudo cargar el recorrido", 3200, { tipo: "viaje" });
  gps.clear();
  rally?.cancel();
  await travel(at.lat, at.lon, at.nombre);
  if (!p || !world || traveling) return viajes.pausar();
  const [x, z] = metros(at.lat, at.lon);
  // Se arrepintió en el camino, o no cargó.
  if (!world.tile(x, z) || Math.hypot(p.x - x, p.z - z) > 1500) return viajes.pausar();
  // En la ruta y para el lado del viaje.
  const q = world.nearest(x, z, 60);
  if (!q.w) return;
  putCar({ x: q.x, z: q.z, h: at.h });
  settle(q.seg, true);
}
function viajeHud() {
  if (!viajes.activo || !viajes.T || traveling) return;
  const v = viajes.ficha,
    r = viajes.tick(...world.ll(p.x, p.z), gps, (a, b) => world.tile(...metros(a, b)), metros);
  if (r?.parada) cartelParada(v, r.n, r.fin);
  if (r?.lejos || r?.otro) note("Viaje en pausa · Retomalo en Viajes", 3600, { tipo: "viaje" });
}
const metros = (lat, lon) => {
  const [X, Z] = project(lat, lon);
  return [(X - world.x) * world.size, (Z - world.z) * world.size];
};
const menu = (globalThis.__menu = makeMenu({
  dialog,
  manejo: [
    { label: "Caja", nota: "Secuencial: subís con I (RB) y bajás con K (LB). Con embrague, además pisás J", opciones: CAJAS, valor: () => libre.caja, cambia: (v) => ((libre.caja = v), save()) },
    { label: "Conductores", nota: "Argentinos: sin guiño, en doble fila y pasando en amarillo", opciones: [["argentinos", "Argentinos"], ["prolijos", "Prolijos"]], valor: () => libre.conductores, cambia: (v) => ((libre.conductores = v), save()) },
    { label: "Auto fantasma", nota: "El de tu mejor pasada, en los autódromos y en el rally", opciones: [[false, "No"], [true, "Sí"]], valor: () => libre.fantasma, cambia: (v) => ((libre.fantasma = v), save()) },
  ],
  viajes: panelViajes({
    viajes,
    empezar: (id, n) => goViaje(() => viajes.empezar(id, n)),
    seguir: () => goViaje(() => viajes.seguir()),
    pausar: () => (viajes.pausar(), gps.goal?.viaje && gps.clear()),
    dejar: () => (viajes.dejar(), gps.goal?.viaje && gps.clear()),
  }),
  tramos: panelRally({
    rally: () => rally,
    auto: () => ownSpec(OWN.model).name + (drift ? "*" : ""),
    correr: goRally,
    marcar(s) {
      const at = rally.startOf(s.id);
      gps.set(at.lat, at.lon, "Largada de " + s.name);
      dialog.close();
    },
  }),
  // El panel se arma la primera vez que se abre: las picadas se crean más abajo.
  get picadas() {
    return (this.panelPic ??= panelPicadas({ picadas, autos: GARAGE.map(([m, , n]) => [m, n]), nombre: (m) => GARAGE.find(([k]) => k === m)?.[2] || nombreDe(m) }));
  },
  get sonido() {
    return audio;
  },
  volumen: (v) => audio?.regular(v),
  girar: (r) => (orbit += r),
  pausa: () => ({
    lugar: $("place").textContent,
    detalle: [clockText(), clima.texto, distance > 500 && km(distance) + " recorridos"].filter(Boolean).join(" · "),
    valores: {
      mapa: gps.goal && !gps.goal.viaje ? "Ruta a " + gps.goal.name : "",
      viajes: viajes.estado ? viajes.ficha.nombre + (viajes.activo ? "" : ", en pausa") : "",
      rally: rally?.active ? rally.stage.name : "",
      picadas: picadas.ambiente.historial.length ? picadas.ambiente.rango().nombre : "",
      garaje: GARAGE.find(([m]) => m === OWN.model)?.[2] || "",
      taller: ((t) => (t ? (t.nombre || "El más cercano") + ", a " + km(t.d) : ""))(workshops()[0]),
      ajustes: "Gráficos: " + NOMBRES[graficos.estado.perfil][0].toLowerCase(),
    },
    acciones: [
      ["Volver a la calle", rearm],
      police.level && ["Terminar la persecución", () => police.standDown()],
      rally?.active && ["Abandonar el tramo", () => rally.cancel()],
      ["Modo foto", photo],
    ].filter(Boolean),
  }),
  spots,
  extra: EXTRA,
  stations: fuelData,
  here() {
    if (!p || !world) return null;
    const [lat, lon] = world.ll(p.x, p.z);
    return { lat, lon, h: p.h, name: $("place").textContent };
  },
  travel,
  workshops,
  workshop: () => ({ inside: atWorkshop(), near: workshops()[0] }),
  goal: () => gps.goal,
  mark(lat, lon, name) {
    if (lat === null) {
      gps.clear();
      viajes.pausar();
    }
    else {
      gps.set(lat, lon, name);
      note("Ruta marcada · " + name, 2200, { tipo: "viaje" });
    }
  },
  choose: (model, color) => garage.elegir(model, color),
  mirar: (k) => garage.mirar(k),
  cambio: (k) => garage.cambio(k),
  onTab(tab) {
    orbit = 0;
    copilot.hush();
    if (tab === "ajustes") {
      $("setHora").value = hour;
      $("outHora").textContent = clockText();
    }
  },
  // Mirando el mapa: las fotos de acá, para que la subida las tenga; y las del punto elegido.
  warm: (lat, lon) => flying() && !traveling && flight.warm(lat, lon),
  onClose() {
    keys = {};
    // El botón del joystick que cerró el menú no cuenta como una orden del juego.
    padWas = { mano: true, bocina: true, camara: true, rearma: true, mapa: true, pausa: true, accion: true };
    orbit = 0;
    if (!traveling) garage.salir();
    // Se fue al mapa antes de llegar a ningún lado y lo cerró: al primer destino.
    if (!p && !traveling) travel(...first);
  },
}));
/** Los talleres de lo cargado, del más cercano al más lejano. */
function workshops() {
  if (!p || !world) return [];
  return [...world.tiles.values()]
    .flatMap((t) => t.stations.filter((s) => s.taller))
    .map((s) => {
      const [lat, lon] = world.ll(s.x, s.z);
      return { lat, lon, nombre: s.nombre, d: Math.hypot(s.x - p.x, s.z - p.z) };
    })
    .sort((a, b) => a.d - b.d);
}
const atWorkshop = () => {
  const s = p && world?.station(p.x, p.z);
  return !!s?.taller && s.parked(p.x, p.z) && Math.hypot(p.vx, p.vz) < 0.8;
};
// La entrada animada (garage.js) se puede pedir también andando despacio por el lote.
const enElLote = () => {
  const s = p && world?.station(p.x, p.z);
  return s?.taller && s.model && s.parked(p.x, p.z) && Math.hypot(p.vx, p.vz) < 7 && !p.mojado && (p.rb ? attitude(p).up > 0.8 : p.drift) ? s : null;
};
const garage = (globalThis.__garage = new Garage({
  car,
  wheels,
  headlight,
  effects,
  sound: null,
  lienzo: view,
  dibujar: () => draw(),
  choose: chooseCar,
  ground: (x, z) => groundAt(x, z),
  autos: () => city.cars,
  personas: () => city.gente?.list,
  panel: () => openMenu("taller"),
  // De vuelta a la calle: la cámara de seguimiento ya viene andando atrás del auto, no hay nada que acomodar.
  listo: () => (orbit = 0),
}));
opcionesEsteticas(menu.taller, garage);
function enterWorkshop() {
  const taller = enElLote();
  if (!taller || garage.activa || dialog.open || traveling || loading) return;
  if (police.level) return note("Primero perdé a la policía", 2000, { tipo: "policia" });
  gomasNuevas(p);
  if (p.damage) {
    p.damage = null;
    note("Auto reparado", 1800, { tipo: "auto" });
  }
  if (foto) photo();
  keys = {};
  garage.entrar(p, world, taller, cam === 1);
}
$("prompt").onclick = () => (enElLote() ? enterWorkshop() : vida.usar());
// Cualquier clic saltea la escena.
addEventListener("pointerdown", (e) => {
  if (!garage.andando) return;
  e.preventDefault();
  e.stopPropagation();
  garage.saltear();
}, { capture: true });
function openMenu(tab) {
  if (garage.andando) return garage.saltear();
  if (real.isActive()) real.close();
  if (loading || traveling || editor.busy) return;
  if (dialog.open) {
    if (menu.tab === tab) dialog.close();
    else menu.show(tab);
    return;
  }
  if (foto) photo();
  keys = {};
  menu.open(tab);
}
const openMap = () => openMenu("mapa");
$("open").onclick = openMap;
$("photoExit").onclick = () => real.close();
$("credits").onclick = () => openMenu("creditos");
// La cámara del que maneja es una variante de la del capó (cam 1): lo demás del juego las trata igual.
let adentro = false;
const ojosAdentro = () => adentro && cam === 1 && !foto && !dive && !menu.live && !garage.activa && graficos.opciones.sombras > 2 && !!car.userData.interior;
$("camera").onclick = () => {
  cambioCamara = true;
  // Después de la del capó, la del que maneja (car.js), si el perfil dibuja el interior.
  adentro = cam === 1 && !adentro && graficos.opciones.sombras > 2 && !!car.userData.interior;
  if (!adentro) cam = (cam + 1) % 4;
  note(adentro ? "Cámara de adentro" : ["Cámara de seguimiento", "Cámara del capó", "Cámara panorámica", "Cámara aérea · Rueda para acercar"][cam], 1400);
};
// Sonido (sound.js): el botón ♫ lo prende o apaga (se recuerda); arranca con el primer clic o tecla.
// Q es la bocina (keys.KeyQ).
const sound = new Sonido($("audio"));
garage.sound = audio = sound;
const key = (e) =>
  ({
    ArrowUp: "KeyW",
    ArrowDown: "KeyS",
    ArrowLeft: "KeyA",
    ArrowRight: "KeyD",
  })[e.code] || e.code;
const editor = fronts(view, camera, () => world, note);
window.onkeydown = (e) => {
  if (editor.busy) {
    if (editor.choosing && ["Escape", "KeyB"].includes(e.code)) editor.toggle();
    return;
  }
  // Entrando o saliendo del taller, cualquier tecla lo saltea; al salir, si es de manejar, ya vale.
  if (garage.andando) {
    if (e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(e.code)) return;
    if (!e.repeat) {
      garage.saltear();
      keys[key(e)] = true;
    }
    e.preventDefault();
    return;
  }
  if (
    e.code === "KeyB" &&
    !e.repeat &&
    p &&
    !loading &&
    !dialog.open &&
    !real.isActive()
  ) {
    keys = {};
    editor.toggle();
    return;
  }
  // Escribiendo en el menú (buscador, coordenadas) las letras son letras.
  const typing = e.target.matches?.("input:not([type=range],[type=checkbox])");
  // En el taller, X (o la barra) termina el cambio que se está viendo.
  if ((e.code === "Space" || e.code === "KeyX") && !typing && !e.repeat && garage.saltearGesto()) return void e.preventDefault();
  // Viajando, mientras se carga: Esc vuelve al auto y M, a elegir otro lugar.
  if (trip && !dialog.open && !e.repeat && ["Escape", "KeyM"].includes(e.code)) {
    trip.leave(e.code === "KeyM" || !p);
    e.preventDefault();
    return;
  }
  if (e.code === "KeyM" && !e.repeat && !typing) openMap();
  if (e.code === "KeyO" && !e.repeat && !typing) openMenu("ajustes");
  if (e.code === "KeyV" && !e.repeat && !dialog.open && !traveling) real.toggle();
  if (e.code === "Escape" && !e.repeat && !dialog.open) {
    if (foto) photo();
    else if (real.isActive()) real.close();
    else openMenu("pausa");
    e.preventDefault();
    return;
  }
  if (dialog.open || loading || traveling || real.isActive()) return;
  if (!e.repeat && e.code === "KeyF") {
    cam = cam === 3 ? 1 : 3;
    note(cam === 3 ? "Cámara aérea · Rueda para acercar" : "Cámara del capó", 1400);
  }
  if (!e.repeat && e.code === "KeyH") document.body.classList.toggle("minimal");
  if (!e.repeat && e.code === "KeyL") {
    // El tiempo que sigue; después del último, vuelve a cambiar solo.
    const i = weather.auto ? -1 : ORDEN.indexOf(weather.id);
    pickWeather(ORDEN[i + 1] || "auto");
  }
  if (!e.repeat && e.code === "KeyN") {
    const horas = paradas(dondeEstoy()), i = horas.findIndex((h) => h > hour + 0.01);
    setHour(horas[i < 0 ? 0 : i]);
    note(HOUR_NAMES[i < 0 ? 0 : i], 1200);
  }
  if (!e.repeat && e.code === "KeyU" && !dialog.open && !typing) note((car.userData.balizas = !car.userData.balizas) ? "Balizas prendidas" : "Balizas apagadas", 1200);
  if (!e.repeat && e.code === "KeyP") photo();
  if (e.code === "Enter" && foto) shoot = true;
  if (e.code === "Space") e.preventDefault();
  if (!e.repeat && e.code === "KeyC") $("camera").click();
  if (!e.repeat && e.code === "KeyT") $("mode").click();
  // Garaje: el auto propio pasa al siguiente modelo real (se recuerda en este navegador).
  if (!e.repeat && e.code === "KeyE" && !dialog.open) enterWorkshop();
  if (!e.repeat && e.code === "KeyG" && !dialog.open) note(nextCar(), 1500);
  if (!e.repeat && e.code === "KeyR" && p) rearm();
  if (!e.repeat) caja.tecla(e.code, p);
  keys[key(e)] = true;
};
window.onkeyup = (e) => (keys[key(e)] = false);
window.onblur = () => (keys = {});
for (const b of document.querySelectorAll("[data-k]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.k] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.k] = false);
}
// Ajustes del modo libre (tecla O).
const save = () => {
  try {
    localStorage.setItem("libre", JSON.stringify(libre));
  } catch {}
};
function pickWeather(id) {
  weather.auto = id === "auto";
  if (weather.auto) weather.left = Math.min(weather.left, 40);
  else weather.set(id);
  libre.auto = weather.auto;
  save();
  $("setClima").value = id;
  note(weather.auto ? "El clima cambia solo" : CLIMAS[id].name, 1400);
}
$("setClima").innerHTML = `<option value="auto">Cambia solo</option>` + ORDEN.map((id) => `<option value="${id}">${CLIMAS[id].name}</option>`).join("");
$("setClima").value = weather.auto ? "auto" : weather.id;
$("setMes").value = calendario.mes = libre.mes || 0;
$("setMes").onchange = (e) => {
  libre.mes = calendario.mes = +e.target.value;
  save();
  if (p) clima.mes(world, p.x, p.z, hour);
  e.target.blur();
};
$("setClima").onchange = (e) => {
  pickWeather(e.target.value);
  e.target.blur();
};
const clockText = () => String(Math.floor(hour)).padStart(2, "0") + ":" + String(Math.floor((hour % 1) * 60)).padStart(2, "0");
$("setHora").oninput = (e) => {
  setHour(+e.target.value, false);
  $("outHora").textContent = clockText();
};
$("setHora").value = hour;
$("setHora").onchange = (e) => {
  setHour(+e.target.value);
  e.target.blur();
};
$("setBlur").oninput = (e) => {
  libre.blur = +e.target.value;
  graficos.fuerza = fuerzaBlur();
  // En un perfil sin desenfoque, moverlo lo prende.
  if (libre.blur && !graficos.opciones.desenfoque) graficos.opcion("desenfoque", true);
  save();
  cambia();
};
// Para volver a aparecer donde está el auto. elegida: con la calidad de Ajustes y no la de la dirección.
function volverAca(elegida) {
  const u = new URL(location.href),
    ll = p && world?.ll(p.x, p.z);
  if (elegida) u.searchParams.delete("calidad");
  if (ll) {
    u.searchParams.set("lat", ll[0].toFixed(6));
    u.searchParams.set("lon", ll[1].toFixed(6));
    u.searchParams.set("rumbo", ((p.h * 180) / Math.PI).toFixed(0));
  }
  return u;
}
// La placa se reinició (controlador, memoria): lo dibujado se perdió y los arreglos ya no están (soltar.js). Se empieza de nuevo en el
// mismo lugar, una vez: si vuelve a pasar enseguida, recargar no lo arregla.
renderer.domElement.addEventListener("webglcontextrestored", () => {
  if (performance.now() > 20000) location.replace(volverAca());
});
const muestraGraficos = panelGraficos($("graficos"), {
  graficos,
  cambia,
  listo: () => !turno && !pendiente,
  // El antialias del canvas es el único que pide un contexto nuevo.
  recargar: () => G.directo && G.suavizado > 0 !== alisado,
  recarga: () => (location.href = volverAca(true)),
  detalle: () => `Ahora: ${NOMBRES[graficos.automatica.nivel][0].toLowerCase()}, resolución al ${Math.round(G.escala * 100)} %.`,
});
avisaGraficos = () => {
  muestraGraficos();
  $("setBlur").value = graficos.opciones.desenfoque ? libre.blur : 0;
  $("fps").hidden = !graficos.estado.fps;
};
avisaGraficos();
// Cuadros por segundo: el promedio de medio segundo y el cuadro más largo de ese rato.
let fpsDesde = 0,
  fpsAntes = 0,
  fpsPeor = 0,
  fpsN = 0;
function medidor(now) {
  if (!graficos.estado.fps) return;
  if (fpsAntes) fpsPeor = Math.max(fpsPeor, now - fpsAntes);
  fpsAntes = now;
  fpsN++;
  if (now - fpsDesde < 500) return;
  $("fps").textContent = `${Math.round((1000 * fpsN) / (now - fpsDesde))} fps · peor ${Math.round(fpsPeor)} ms` + (graficos.auto ? ` · ${NOMBRES[graficos.automatica.nivel][0].toLowerCase()} ${Math.round(G.escala * 100)} %` : "");
  fpsDesde = now;
  fpsPeor = fpsN = 0;
}
for (const [id, k] of [["setReloj", "reloj"], ["setShake", "shake"], ["setPoli", "policia"], ["setDano", "dano"], ["setLenta", "lenta"], ["setCopiloto", "copiloto"], ["setVuelo", "vuelo"], ["setDesgaste", "desgaste"]]) {
  $(id).checked = libre[k];
  $(id).onchange = (e) => {
    libre[k] = e.target.checked;
    if (k === "reloj") clockOn = libre.reloj;
    if (k === "policia") {
      police.standDown();
      police.on = libre.policia;
    }
    save();
    e.target.blur();
  };
}
$("tune").onclick = () => openMenu("pausa");
// Con el mouse en la mano aparecen los botones de arriba; al rato se van.
// Tocado con el mouse, el botón no se queda con el foco: la barra seguía a la vista (arriba del reloj de la vuelta) y Enter lo volvía a apretar.
$("botones").addEventListener("click", (e) => e.detail && document.activeElement?.blur());
let ratonT = 0;
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY) || dialog.open) return;
  if (!ratonT) document.body.classList.add("raton");
  clearTimeout(ratonT);
  ratonT = setTimeout(() => (document.body.classList.remove("raton"), (ratonT = 0)), 2200);
});
// Modo foto (P): el juego se congela, se gira la cámara con el mouse, se acerca con la rueda y Enter la guarda.
let foto = null,
  shoot = false;
function photo() {
  if (!p) return;
  foto = foto ? null : { back: 7.45, high: 1.6 };
  document.body.classList.toggle("foto", !!foto);
  carteles.limpiar();
  if (foto) note("Modo foto · Arrastrá para girar, rueda para acercar, Enter guarda, P vuelve", 4500, { tipo: "viaje" });
}
// Joystick: { steer, gas... } o null, y qué botones se acaban de apretar.
let padWas = {};
function pad() {
  const s = [...(navigator.getGamepads?.() || [])].map(readPad).find(Boolean);
  if (!s) return null;
  const tap = (k) => s[k] && !padWas[k];
  if (garage.andando) {
    if (["camara", "rearma", "mapa", "pausa", "accion", "bocina", "mano"].some(tap)) garage.saltear();
    padWas = s;
    return null;
  }
  if (dialog.open) return null; // lo lee el cursor del menú (ui.js)
  if (Math.abs(s.steer) > 0.3 || s.gas > 0.2 || s.frena > 0.2) usando("mando");
  if (tap("camara")) $("camera").click();
  if (tap("rearma")) rearm();
  if (tap("mapa")) openMap();
  if (tap("pausa")) openMenu("pausa");
  caja.boton(s, padWas, p);
  if (tap("accion")) {
    if (enElLote()) enterWorkshop();
    else {
      keys.KeyE = true;
      setTimeout(() => (keys.KeyE = false), 150);
    }
  }
  padWas = s;
  return s;
}
function rumble(v) {
  const g = [...(navigator.getGamepads?.() || [])].find((g) => g?.vibrationActuator);
  g?.vibrationActuator.playEffect?.("dual-rumble", { duration: 120 + 20 * v, strongMagnitude: clamp(v / 12, 0, 1), weakMagnitude: clamp(v / 7, 0, 1) }).catch(() => {});
}
// En la placa (lienzos.js los pide en la CPU, para las texturas).
const ctx = $("mini").getContext("2d", { willReadFrequently: false }),
  calles = new Calles();
let zoomed = 1.2;
function mini() {
  const now = performance.now() / 1000;
  // El auto abajo del centro: se ve más de lo que viene. De rápido se aleja.
  const W = 560,
    H = 360,
    cx = W / 2,
    cy = H * 0.66;
  zoomed += (clamp(1.45 - Math.hypot(p.vx, p.vz) / 60, 0.78, 1.45) - zoomed) * 0.045;
  const k = zoomed,
    reach = 330 / k;
  ctx.fillStyle = PALETA.fondo;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.rotate(-p.h);
  // Hasta el borde, para lo que está más lejos: (x, z) del mundo relativo → adentro del cuadro.
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    inside = (x, z, pad = 20) => {
      const a = (x * c + z * s) * k,
        b = (-x * s + z * c) * k,
        f = Math.min(1, (a > 0 ? W - cx - pad : cx - pad) / Math.max(1e-6, Math.abs(a)), (b > 0 ? H - cy - pad : cy - pad) / Math.max(1e-6, Math.abs(b)));
      return [x * f, z * f, f < 1];
    };
  ctx.lineCap = "round";
  calles.update(world, p.x, p.z);
  calles.draw(ctx, p.x, p.z);
  trazarPistas(ctx, world, p.x, p.z);
  if (gps.path) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const [x, z] of gps.path.slice(gps.next)) ctx.lineTo(x - p.x, z - p.z);
    ctx.lineJoin = "round";
    // Con borde: sobre una avenida, que es clara, el camino se perdía.
    ctx.strokeStyle = "#0c0d0e";
    ctx.lineWidth = 9 + 6 / k;
    ctx.stroke();
    ctx.strokeStyle = "#d5fa48";
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  const tramo = rally?.phase && rally.stage.xz;
  if (tramo) {
    ctx.beginPath();
    tramo.forEach(([x, z], i) => (i ? ctx.lineTo(x - p.x, z - p.z) : ctx.moveTo(x - p.x, z - p.z)));
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#d5fa48";
    ctx.lineWidth = 8;
    ctx.stroke();
  }
  for (const tile of world.tiles.values())
    for (const station of tile.stations) {
      const x = station.x - p.x,
        z = station.z - p.z;
      if (Math.hypot(x, z) > reach) continue;
      if (station.taller) {
        ctx.save();
        ctx.translate(x, z);
        ctx.rotate(p.h);
        ctx.fillStyle = "#f4f3ee";
        ctx.fillRect(-12, -12, 24, 24);
        ctx.fillStyle = "#0c0d0e";
        ctx.font = "750 20px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("T", 0, 1);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = "#ffb43a";
      ctx.beginPath();
      ctx.arc(x, z, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  // Peajes: la barrera en un cuadrado azul.
  if (vida.options.peajes)
    for (const t of world.tolls()) {
      if (Math.hypot(t.x - p.x, t.z - p.z) > reach) continue;
      ctx.save();
      ctx.translate(t.x - p.x, t.z - p.z);
      ctx.rotate(p.h);
      ctx.fillStyle = "#1f5f9c";
      ctx.fillRect(-12, -12, 24, 24);
      ctx.fillStyle = "#fff";
      ctx.fillRect(-9, -3, 18, 6);
      ctx.restore();
    }
  // Policía: patrullando, azul; persiguiendo, titila azul y rojo (los que están lejos, en el borde). Mientras
  // te buscan, la zona donde lo hacen, que se achica (verde: ya saliste).
  if (police.level && !police.seen && police.last) {
    ctx.fillStyle = "#3d7bff38";
    ctx.beginPath();
    const Z = police.zona || { ...police.last, r: 60 };
    ctx.arc(Z.x - p.x, Z.z - p.z, Z.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = Z.fuera ? "#7fd694" : "#5a92ff";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (const c of police.cops) {
    let x = c.x - p.x,
      z = c.z - p.z;
    if (c.wrecked) continue;
    const [ix, iz, out] = inside(x, z);
    if (out && !c.hunt) continue;
    x = ix;
    z = iz;
    if (!police.seen) {
      // Hacia dónde mira.
      const a = c.h - Math.PI / 2;
      ctx.fillStyle = "#6fa0ff44";
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.arc(x, z, 62, a - 0.75, a + 0.75);
      ctx.fill();
    }
    ctx.fillStyle = c.hunt && (now * 3.2 + c.id * 0.4) % 1 < 0.5 ? "#ff4040" : "#3d7bff";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, z, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (gps.goal) {
    const [x, z] = inside(gps.goal.x - p.x, gps.goal.z - p.z);
    ctx.fillStyle = "#d5fa48";
    ctx.strokeStyle = "#0c0d0e";
    ctx.lineWidth = 5 / k;
    ctx.beginPath();
    ctx.arc(x, z, 14 / k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "#0c0d0e";
    ctx.beginPath();
    ctx.arc(x, z, 5 / k, 0, Math.PI * 2);
    ctx.fill();
  }
  const [nx, nz] = inside(0, -5000, 22);
  ctx.restore();
  // Norte, contra el borde.
  const X = cx + (nx * c + nz * s) * k,
    Y = cy + (-nx * s + nz * c) * k;
  ctx.fillStyle = "#0c0d0ed0";
  ctx.beginPath();
  ctx.arc(X, Y, 16, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "650 20px Archivo, Arial";
  ctx.textAlign = "center";
  ctx.fillText("N", X, Y + 7.5);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 27);
  ctx.lineTo(cx + 19, cy + 21);
  ctx.lineTo(cx, cy + 11);
  ctx.lineTo(cx - 19, cy + 21);
  ctx.closePath();
  ctx.strokeStyle = "#0c0d0e";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fillStyle = "#d5fa48";
  ctx.fill();
}
// Alto de la calzada en (x, z) para lo que está cerca del auto. En un puente la elevación se mide sobre el terreno de abajo, que
// puede caer medio metro entre una rueda y otra: con la del centro del auto, la calzada lisa era un escalón y a 130 lo volcaba.
function calzadaEn(x, z) {
  const lift = p.lift || 0;
  if (Math.abs(lift) < 0.02) return world.height(x, z);
  const q = world.nearest(x, z, 12, lift);
  // Al lado de la calzada (el pie de la defensa): sigue el plano del centro.
  return q.seg && q.lift ? world.height(x, z) + q.lift : world.height(p.x, p.z) + lift;
}
function surfaceY(x, z) {
  return world.height(x, z) + (world.nearest(x, z, 12, p.lift || 0).lift || 0);
}
function slope(x, z, h) {
  const a = Math.sin(h) * 2,
    b = -Math.cos(h) * 2;
  return (surfaceY(x + a, z + b) - surfaceY(x - a, z - b)) / 4;
}
// Marcas de las cubiertas en el piso: una tira por rueda mientras esa rueda derrapa, está trabada o
// patina (rigid.js w.slip, w.locked, w.spinning), en tramos de 0,35 m o más. Se desvanecen solas: el
// color de cada tramo va de gris oscuro a blanco y la mezcla multiplica lo de abajo por ese color
// (blanco no cambia nada), así no hace falta un sombreador propio. Sin niebla ni mapeo de tonos:
// si no, el blanco quedaba gris y oscurecía la calle debajo de las marcas viejas.
const MARKS = 1600,
  MARK_LIFE = 30,
  MARK_FADE = 12;
const tracks = new T.InstancedMesh(
  new T.PlaneGeometry(0.2, 1).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.ZeroFactor,
    blendDst: T.SrcColorFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
  MARKS,
);
tracks.count = 0;
tracks.frustumCulled = false;
tracks.renderOrder = 1;
tracks.setColorAt(0, new T.Color(1, 1, 1));
scene.add(tracks);
const marks = { cursor: 0, born: new Float32Array(MARKS), dark: new Float32Array(MARKS), last: [null, null, null, null], fade: 0 };
const markM = new T.Matrix4(),
  markQ = new T.Quaternion(),
  markS = new T.Vector3(),
  markP = new T.Vector3(),
  markUp = new T.Vector3(0, 1, 0),
  markC = new T.Color();
// La rueda i dejó marca en (x, y, z) con oscuridad `dark` (0 a 1): une con su punto anterior.
function mark(i, x, y, z, dark, time) {
  const l = marks.last[i];
  if (!l || time - l.t > 0.25 || Math.hypot(x - l.x, z - l.z) > 3) {
    marks.last[i] = { x, y, z, t: time };
    return;
  }
  const len = Math.hypot(x - l.x, z - l.z);
  if (len < 0.35) return;
  const k = marks.cursor;
  markQ.setFromAxisAngle(markUp, Math.atan2(-(x - l.x), -(z - l.z)));
  markS.set(1, 1, len + 0.05);
  markP.set((x + l.x) / 2, (y + l.y) / 2 + 0.03, (z + l.z) / 2);
  tracks.setMatrixAt(k, markM.compose(markP, markQ, markS));
  marks.born[k] = time;
  marks.dark[k] = dark;
  tracks.setColorAt(k, markC.setScalar(1 - dark));
  marks.cursor = (k + 1) % MARKS;
  tracks.count = Math.min(MARKS, tracks.count + 1);
  tracks.instanceMatrix.needsUpdate = tracks.instanceColor.needsUpdate = true;
  marks.last[i] = { x, y, z, t: time };
}
// Cada 0,2 s: las de más de MARK_LIFE - MARK_FADE s se aclaran hasta desaparecer.
function fadeMarks(time) {
  if (time - marks.fade < 0.2) return;
  marks.fade = time;
  for (let k = 0; k < tracks.count; k++) {
    const age = time - marks.born[k];
    if (age < MARK_LIFE - MARK_FADE) continue;
    const left = clamp((MARK_LIFE - age) / MARK_FADE, 0, 1);
    tracks.setColorAt(k, markC.setScalar(1 - marks.dark[k] * left));
    tracks.instanceColor.needsUpdate = true;
  }
}
// Las ruedas que marcan este cuadro: el rígido rueda por rueda; el de derrape, las dos de atrás.
function skid(y, time) {
  const rb = p.rb;
  if (rb && !p.drift) {
    rb.wheels.forEach((w, i) => {
      const patina = w.slip > 2.4 || w.locked || w.spinning,
        on = w.on && w.px !== undefined && !p.mojado && (patina || ruedasMojadas > 0.04);
      // Sin patinar, la huella mojada al salir de un vado.
      if (on) mark(i, w.px, w.ge, w.pz, patina ? clamp(0.25 + (w.slip - 2.4) * 0.06, 0.25, 0.55) + (w.locked ? 0.08 : 0) : 0.34 * ruedasMojadas, time);
      else marks.last[i] = null;
    });
    return;
  }
  const on = p.slip > 2.4 && Math.hypot(p.vx, p.vz) > 5;
  for (const [i, side] of [[2, -0.81], [3, 0.81]]) {
    const x = p.x + side * Math.cos(p.h) - 1.39 * Math.sin(p.h),
      z = p.z + side * Math.sin(p.h) + 1.39 * Math.cos(p.h);
    if (on) mark(i, x, y, z, 0.45, time);
    else marks.last[i] = null;
  }
}
const look = new T.Vector3(),
  shadowLook = new T.Vector3();
let shadowCam = -1,
  shadowTick = 0,
  shadowEdad = 0; // cuadros desde que se dibujó entera
// Un cuadro: en alta con post-proceso (post.js), en baja directo. survey/fps.mjs lo usa para medir.
const draw = (globalThis.__draw = () => {
  if (G.directo || globalThis.__sinPost) renderer.render(scene, camera);
  else post.render(scene, camera);
});
// Altura de cada rueda sobre la calle (delantera izq., der., trasera izq., der.).
const rigidTime = (globalThis.__rigid = { ms: 0, steps: 0 });
const stance = (globalThis.__stance = [0, 0, 0, 0]);
// Dónde estaba cada rueda el cuadro anterior y qué pisaba, para ver si subió un cordón.
const curbs = [null, null, null, null];
// Alto del piso del mundo en (x, z) para las ruedas del auto propio (rigid.js): la calle (o el puente),
// la vereda, el cordón o la isleta (ground.js, barrio.js) y el lomo de burro.
function groundAt(x, z) {
  const base = calzadaEn(x, z);
  return Math.max(base, world.curb(x, z, base)) + ((p.lift || 0) > 0.5 ? 0 : (world.bump(x, z)?.h || 0) - world.pozo(x, z));
}
// Normal del cordón cerca de (x, z), hacia la calle: de lo alto a lo bajo en un anillo de 0,5 m.
function curbNormal(x, z, base) {
  let nx = 0,
    nz = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const h = Math.max(0, world.curb(x + dx * 0.5, z + dz * 0.5, base) - base);
    nx -= dx * h;
    nz -= dz * h;
  }
  const l = Math.hypot(nx, nz);
  return l > 1e-3 ? [nx / l, nz / l] : null;
}
// El tránsito.
const city = (globalThis.__traffic = new City(new Fleet(scene), { count: 28 })),
  eye = new T.Vector3();
const exhaust = new Exhaust();
// Los camiones y las motos de al lado, enteros (fleet.js).
city.view.ojo = camera.position;
// Animales sueltos en la ruta (animales.js). En capturas y mediciones, sólo con ?animales=1.
const animales = (globalThis.__animales = new Animales(new Tropilla(scene), { seed: Date.now() })),
  conAnimales = !fixed || asked.has("animales");
const detencion = (globalThis.__detencion = new Detencion()),
  pajaros = (globalThis.__pajaros = new Pajaros()),
  pajarosDibujo = new PajarosDibujo(scene);
// Los de la bici (ciclistas.js), los perros del barrio (perros.js) y la puerta del patrullero (puerta-patrulla.js). En capturas, con ?bicis=1 y ?perros=1.
const ciclistas = (globalThis.__bicis = new Ciclistas()),
  ciclistasDibujo = new CiclistasDibujo(scene),
  conBicis = !fixed || asked.has("bicis"),
  perros = (globalThis.__perros = new Perros()),
  perrosDibujo = new PerrosDibujo(scene),
  conPerros = !fixed || asked.has("perros"),
  // En el primer cuadro la gente todavía no sabe en qué mundo está.
  pisoDe = (x, z) => (gente.mundo ? gente.piso(x, z) : world.height(x, z)),
  puerta = new Puerta(scene),
  puertasBus = new Puertas(scene),
  pasajeros = (globalThis.__pasajeros = new Pasajeros());
// El tren y las barreras (paso-nivel.js). En capturas y mediciones el tren viene sólo con ?tren=1.
const pasosNivel = (globalThis.__tren = new PasosNivel()),
  pasosVista = new PasosNivelVista(scene),
  conTren = !fixed || asked.has("tren");
// Lugares hechos a mano (hitos-vista.js).
const hitosVista = (globalThis.__hitos = new HitosVista(scene, (o) => precompile(o)));
const vuelos = (globalThis.__vuelos = new Vuelos(scene)); // el avión que aterriza y despega (vuelos.js)
const autodromos = (globalThis.__autodromos = new Autodromos({ scene, car, say: note }));
const knocked = (globalThis.__knocked = new Knocked());
// La gente de las veredas (gente.js la mueve, gente-dibujo.js la dibuja). En las capturas y mediciones, sólo con ?gente=1.
const conGente = asked.has("gente") ? asked.get("gente") !== "0" : !fixed,
  gente = (globalThis.__gente = new Gente({ max: 60 })),
  genteDibujo = new GenteDibujo(scene, { max: 90 }),
  lugarenos = (globalThis.__lugarenos = new Lugarenos()),
  mirada = new T.Vector3(),
  ojos = () => (camera.getWorldDirection(mirada).setY(0).normalize(), { x: camera.position.x, z: camera.position.z, fx: mirada.x, fz: mirada.z });
city.gente = gente; // el tránsito cede a los que cruzan (city.js)
const metrobus = new BusTransito(city); // colectivos por los carriles exclusivos (bus-transito.js)
// Policía (police.js). En las capturas y mediciones (parámetros en la dirección) sólo con ?policia=1.
// Lo que deja un choque: chapa, piezas, tránsito roto y sus conductores (choques.js).
const choques = (globalThis.__choques = new Choques({ scene, city, gente, effects }));
choques.ruido = (e) => sound.evento(e);
const police = (globalThis.__police = new Police(city, { on: asked.has("policia") ? asked.get("policia") !== "0" : libre.policia && !fixed }));
police.push = pushParked;
// Picadas (picadas.js). En las capturas y mediciones, sólo con ?picadas=1.
const picadas = (globalThis.__picadas = new Picadas({
  storage: (() => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  })(),
}));
picadas.on = asked.has("picadas") ? asked.get("picadas") !== "0" : !fixed;
function showRace() {
  const h = picadas.hud;
  oculta("picada", !h);
  if (!h) return;
  dato("picada", "fin", h.resultado || "");
  pon("raceText", h.texto);
  pon("raceMore", h.detalle);
  oculta("raceLights", !h.luces);
  if (h.luces) [...$("raceLights").children].forEach((l, i) => l.classList.toggle("on", !!h.luces[i]));
  const t = h.tiempos,
    coma = (x) => x.toFixed(2).replace(".", ",");
  pon("raceNumbers", t
    ? [t.el && t.rival + " " + coma(t.el) + " s", t.c100 && "0-100 " + coma(t.c100) + " s", t.m400 && "400 m " + coma(t.m400) + " s"].filter(Boolean).join(" · ")
    : h.tiempo !== null
      ? coma(h.tiempo) + " s · faltan " + Math.round(h.distancia) + " m · " + (h.ventaja < 0 ? "−" : "+") + Math.abs(h.ventaja).toFixed(0) + " m"
      : h.linea);
  // Con el resultado: el respeto que va y lo que dice el rival (ambiente.js).
  pon("raceRespeto", t ? h.linea : "");
  pon("racePie", h.pie);
  const m = t?.marcas;
  pon("raceBest", m && (m.c100 || m.m400) ? "Tu mejor: " + [m.c100 && "0-100 " + coma(m.c100) + " s", m.m400 && "400 m " + coma(m.m400) + " s a " + m.v400 + " km/h"].filter(Boolean).join(" · ") : "");
}
// Los petardeos del rival: la llamarada y el estampido, más bajo cuanto más lejos.
function racePops() {
  for (const e of picadas.estampidos.splice(0)) {
    const dx = e.x - camera.position.x,
      dz = e.z - camera.position.z,
      d = Math.hypot(dx, dz) || 1;
    if (d > 90) continue;
    sound.evento({ t: "golpe", tipo: "estampido", f: e.f, en: e.en, lejos: d, gan: Math.min(1, 9 / (d + 2)), pan: clamp((dx * -eye.z + dz * eye.x) / d, -1, 1) * 0.8 });
    // Por las bocas del modelo que se ve (escapes.js).
    if (e.f > 0.3)
      for (const boca of bocasDe(e.visto, e.half)) {
        const b = bocaMundo(boca, e.x, e.y, e.z, giroRival.setFromAxisAngle(car.up, -e.h));
        effects.flame(e.f, b.x, b.y, b.z, b.dir, [e.vx, e.vz], { azul: e.azul, espera: e.en + sound.demora });
      }
  }
}
const giroRival = new T.Quaternion();
// Vida de ruta (vida.js): nafta, peajes, controles y gomas. En capturas y mediciones, sólo con ?vida=1.
const vida = (globalThis.__vida = new Vida({
  storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
  options: fixed && !asked.has("vida") ? { nafta: "no", peajes: false, controles: false, gomas: "no" } : libre.vida,
}));
let control = null;
city.slowAt = (c) => vida.despacio(c);
for (const [id, k] of [["setNafta", "nafta"], ["setPeajes", "peajes"], ["setTelepase", "telepase"], ["setControles", "controles"], ["setGomas", "gomas"]]) {
  const el = $(id),
    prop = el.type === "checkbox" ? "checked" : "value";
  el[prop] = vida.options[k];
  el.onchange = () => {
    vida.set(k, el[prop]);
    libre.vida = { ...libre.vida, [k]: el[prop] };
    save();
    el.blur();
  };
}
function vidaHud() {
  const h = vida.hud,
    n = h?.nafta;
  oculta("tank", !n);
  if (n) {
    barra("tankBar", n.k);
    clase("tank", "nada", n.reserva);
    pon("tankText", Math.round(n.autonomia / 10) * 10 + " km");
  }
  oculta("vida", !h?.aviso);
  pon("vidaText", h?.aviso || "");
  barra("vidaBar", h?.progreso || 0);
}
// Mientras se corre un tramo el camino está cerrado (rally.js).
city.closed = (x, z) => !!rally?.closed(x, z);
// Los golpes contra el tránsito del cuadro anterior, para la policía.
let carHits = [];
const WHY = { vereda: "Anduviste por la vereda", picada: "Picadas en la calle", velocidad: "Exceso de velocidad", choque: "Chocaste y te fuiste", patrullero: "Chocaste un patrullero", tiempo: "Pidieron refuerzos", peaje: "Rompiste la barrera", control: "Evadiste el control" };
const avisaPoli = deTipo("policia");
let radioT = 0,
  limitHere = 0,
  corte = null; // los conos y los pinches (corte-dibujo.js)
function chase(dt) {
  const edge = p && world.nearest(p.x, p.z, 15, p.lift || 0),
    near = [...city.graph.near(p.x, p.z, 12)].reduce((a, e) => {
      const d = Math.abs((p.x - e.ax) * e.uz - (p.z - e.az) * e.ux);
      return !a || d < a.d ? { d, e } : a;
    }, null);
  police.murk = Math.max(weather.state.fog, 0.6 * weather.state.polvo, 0.5 * (weather.nevando || 0), 0.4 * weather.falling || 0, 0.25 * light.night);
  // La calle por la que va (sentido y altura); si está cruzado o afuera, la más cercana. En un viaducto daba la máxima de la de abajo.
  const va = ubicar(city.graph, p.x, p.z, p.h, p.lift || 0)?.e || near?.e;
  limitHere = va && edge?.w ? va.speed : 0;
  police.mojado = rainUniforms.wet.value || 0;
  police.tick(dt, world, p, { limit: limitHere || 60 / 3.6, hits: carHits, vereda: conGente ? gente.vereda : 0 });
  carHits = [];
  for (const e of police.events.splice(0)) {
    if (e.type === "empieza") avisaPoli(WHY[e.why] + " · Pará o perdelos", 3000);
    if (e.type === "sube") avisaPoli((WHY[e.why] || "Más patrulleros") + " · Te buscan más móviles", 2400);
    if (e.type === "radio") (pon("radio", "“" + e.texto + "”"), (radioT = 7));
    if (e.type === "corte") avisaPoli(e.pinches ? "Corte adelante · Pinches de un lado: pasá por el otro" : "Corte adelante · Hay lugar por un costado", 3000);
    if (e.type === "pinches") vida.options.gomas !== "no" && vida.pinchar(e.rueda, false, "pinches");
    if (e.type === "fuera") avisaPoli("Un patrullero menos", 1500);
    if (e.type === "cayo") avisaPoli(("Agarraron a " + (e.nombre || "el otro")).replace("a el ", "al "), 2200);
    if (e.type === "vuelca") avisaPoli("Volcó un patrullero", 1800);
    if (e.type === "trompo") avisaPoli("Un patrullero perdió el control", 1500);
    if (e.type === "perdiste") avisaPoli("Los perdiste", 2500);
    if (e.type === "detenido") avisaPoli("Te detuvieron · " + (WHY[e.why] || "Exceso de velocidad"), 3500);
  }
  if ((corte?.c || null) !== police.corte) {
    corte?.dispose();
    corte = police.corte && new CorteDibujo(police.corte, scene, (x, z) => world.height(x, z) + police.corte.y);
  }
  corte?.update(dt, p);
  oculta("wanted", !police.level);
  if (!police.level) return;
  const agarra = police.arrest > 0.2;
  clase("wanted", "seen", police.seen);
  clase("wanted", "agarra", agarra);
  dato("wanted", "nivel", police.level);
  pon("wantedText", agarra ? (police.encerrado ? "Te encerraron" : "Te están deteniendo: arrancá") : police.seen ? "Te persiguen" : police.zona?.fuera ? "Te buscan: que no te vean" : "Te buscan: salí de la zona");
  if (radioT > 0 && (radioT -= dt) <= 0) pon("radio", "");
  // Deteniéndote, se llena; buscándote, lo que falta para que aflojen.
  barra("wantedBar", agarra ? police.arrest / 2.5 : police.seen ? 0 : 1 - police.lost / LEVELS[police.level].search);
}
// La sirena más cercana, según dónde mira la cámara.
function siren() {
  const c = police.cops.filter((c) => c.hunt).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (!c) return null;
  const dx = c.x - camera.position.x,
    dz = c.z - camera.position.z,
    d = Math.hypot(dx, dz) || 1,
    away = ((c.vx - p.vx) * dx + (c.vz - p.vz) * dz) / d;
  return { gan: clamp(1.25 / (1 + d / 28), 0, 1), pan: clamp((dx * -eye.z + dz * eye.x) / d, -1, 1) * 0.8, cerca: d < 25, dop: clamp(343 / (343 + away), 0.88, 1.12) };
}
// Las teclas básicas, la primera vez y hasta que se manejó un rato.
let drove = 0;
try {
  if (localStorage.getItem("teclas")) drove = 99;
} catch {}
// Lo que hay para descubrir, de a una línea y cuando viene al caso (pistas.js).
let pistas;
try {
  pistas = new Pistas(JSON.parse(localStorage.getItem("pistas") || "[]"), (l) => localStorage.setItem("pistas", JSON.stringify(l)));
} catch {
  pistas = new Pistas();
}
let cambioCamara = false,
  tallerD = Infinity,
  tallerT = 0,
  cajaVista = libre.caja;
function descubrir(speed, now) {
  // Al elegir la caja manual, sus teclas quedan a la vista un rato, como las básicas la primera vez.
  dato("keys", "caja", libre.caja);
  if (cajaVista !== libre.caja) (cajaVista = libre.caja), (drove = libre.caja === "automatica" ? 99 : 0);
  if (now > tallerT) (tallerT = now + 1500), (tallerD = workshops()[0]?.d ?? Infinity);
  const t = pistas.tick(0.09, {
    v: speed,
    tranquilo: drove > 12 && !police.level && !rally?.active && picadas.fase === "nada" && !carteles.cola.va && !vida.hud?.aviso && $("lap").hidden,
    mando: document.body.dataset.usa === "mando",
    noche: light.night > 0.5,
    taller: tallerD,
    enTaller: !!enElLote(),
    balizas: !!car.userData.balizas,
    corrio: picadas.ambiente.historial.length > 0,
    caja: libre.caja,
    conductores: libre.conductores,
    viaje: !!viajes.estado,
    cambioCamara,
  });
  if (t) note(t, 5200, { tipo: "juego", clave: "pista" });
}
// La hora y la máxima se muestran al cambiar, unos segundos.
const vistos = { cielo: "", cieloT: 0, max: 0, maxT: 0 };
function showHud(speed, power) {
  const now = performance.now();
  clase("rpm", "red", power > ROJO);
  pon("clock", clockText());
  pon("skyName", clima.texto);
  const cielo = Math.floor(hour) + String(clima.texto).split(" · ")[0];
  if (cielo !== vistos.cielo) Object.assign(vistos, { cielo, cieloT: now + 7000 });
  clase("sky", "va", now < vistos.cieloT);
  const max = Math.round((limitHere * 3.6) / 10) * 10,
    pasado = speed * 3.6 > max * 1.1 + 3;
  if (max !== vistos.max) Object.assign(vistos, { max, maxT: now + 6000 });
  oculta("limit", !max);
  if (max) pon("limit", max);
  clase("limit", "va", pasado || now < vistos.maxT);
  clase("limit", "over", pasado);
  // El motor, sólo si está golpeado.
  const whole = 1 - clamp(p.damage?.engine || 0, 0, 1);
  oculta("motor", whole > 0.97);
  if (whole <= 0.97) {
    barra("healthBar", whole);
    pon("healthText", Math.round(100 * whole) + " %");
    clase("motor", "poco", whole <= 0.6 && whole > 0.3);
    clase("motor", "nada", whole <= 0.3);
  }
  vidaHud();
  if (speed > 3 && drove < 90 && (drove += 0.09) > 12) {
    drove = 99;
    try {
      localStorage.setItem("teclas", "vistas");
    } catch {}
  }
  clase("keys", "off", drove > 12);
  descubrir(speed, now);
  viajeHud();
  // El camino marcado.
  if (gps.goal) {
    const [X, Z] = project(gps.goal.lat, gps.goal.lon),
      name = gps.goal.name;
    if (gps.tick(performance.now(), city.graph, p.x, p.z, (X - world.x) * world.size, (Z - world.z) * world.size, p.h) === "llegaste") note("Llegaste · " + name, 2800, { tipo: "viaje" });
  }
  // De contramano: se avisa, con o sin destino.
  // En doble mano, pasar a otro no es ir de contramano: recién a los 6 s.
  const aca = speed > 3 ? ubicar(city.graph, p.x, p.z, p.h, p.lift || 0) : null;
  contra = aca?.contramano && Math.abs(aca.side) < aca.e.w / 2 && Math.abs(Math.sin(p.h) * aca.e.ux - Math.cos(p.h) * aca.e.uz) > 0.8 ? contra + 0.09 : 0;
  if (contra > (aca?.e.oneway ? 0.9 : 6)) {
    contra = -4;
    note("Vas de contramano", 2200, { tipo: "ruta" });
  }
  if (gps.goal?.viaje) viajes.info(gps.info);
  const g = gps.info;
  oculta("route", !gps.goal || !g);
  if (!g || !gps.goal) return;
  // En la ruta se avisa antes: 45 s.
  const t = g.turn && g.turn.d < Math.max(600, Math.hypot(p.vx, p.vz) * 45) ? g.turn : null;
  const giro = `rotate(${t ? Math.round(t.angulo) : 0}deg)`;
  if ($("turnArrow").style.transform !== giro) $("turnArrow").style.transform = giro;
  pon("turnText", t ? (t.d < 18 ? "Ahora" : "En " + km(t.d)) + ": " + t.texto.charAt(0).toLowerCase() + t.texto.slice(1) : "Seguí derecho");
  pon("turnLeft",
    t && t.d < 250 && t.carril ? t.carril.texto : t && t.d < 250 && g.luego ? "Después: " + g.luego.texto : gps.goal.name + " · " + km(g.left) + (g.straight ? " en línea recta" : ""));
}
let last = performance.now(),
  contra = 0, // s de contramano (negativo: ya se avisó)
  suelto = 0, // s desde que terminó el derrape
  hud = 0,
  slow = 0,
  puffAt = 0,
  capsized = 0,
  fromHood = false,
  stream = 0;
const HALT = { Space: true, embrague: 1 };
// Lo que se ve y se siente de los golpes del cuadro: chispas, vidrios, sacudida, vibración y alarmas.
const paint = new T.Color();
function impact(golpes, fuerte) {
  const vel = [p.vx, p.vz],
    base = world.height(p.x, p.z) + (p.lift || 0);
  const g = fuerte,
    slide = Math.abs(vel[0] * -g.n[1] + vel[1] * g.n[0]);
  // Raspando contra una pared hay un golpecito por paso: como mucho una tanda de chispas cada 50 ms.
  const time = globalThis.__time || 0;
  if ((g.v > 1.5 && !g.sigue) || (slide > 5 && time > puffAt)) {
    puffAt = time + 0.05;
    paint.set(OWN.color);
    effects.crash(g.v, g.at[0], base + 0.55, g.at[1], g.n, vel, base, [paint.r, paint.g, paint.b]);
  }
  if (g.v > 1) {
    // Hacia dónde lo empujó, en los ejes del auto: la cámara sigue de largo para el otro lado.
    const s = Math.sin(p.h),
      c = Math.cos(p.h);
    if (!g.sigue) shake.hit(clamp(g.v / 14, 0, 0.9), g.n[0] * c + g.n[1] * s, g.n[0] * s - g.n[1] * c);
    rumble(g.v);
  }
  if (libre.lenta && g.v > 11 && !g.sigue && !slow) slow = 1.6;
}
// Salpicadura al caer al agua (agua.js, chapuzon).
function splash() {
  const v = Math.hypot(p.vx, p.vz),
    a = world.aguaEn(p.x, p.z),
    r = Math.random;
  if (!a || a.hondo < 1.1 || v < 2) return;
  for (let i = 0; i < 40; i++) {
    const h = 6.283 * r(),
      s = 1 + r() * Math.min(5, v * 0.4);
    effects.add("agua", p.x + Math.sin(h) * 1.4, a.nivel + 0.2, p.z - Math.cos(h) * 1.4, p.vx * 0.3 + Math.sin(h) * s, 1.5 + r() * Math.min(6, v * 0.45), p.vz * 0.3 - Math.cos(h) * s, a.nivel, 2.2);
  }
  shake.hit(clamp(v / 18, 0.1, 0.7));
  sound.evento({ t: "choque", f: clamp(v / 30, 0.1, 0.5), auto: false });
}
// Cruzar agua playa (un vado, la orilla de un río): cada rueda abre una cortina para su lado, atrás queda la estela de espuma y, al salir, las
// cubiertas chorrean y dejan la huella mojada unos segundos. Los del tránsito cercanos, lo mismo más simple.
const estela = new EstelaAgua(scene);
let ruedasMojadas = 0; // 0 a 1
const surco = new Map(); // último parche de cada auto
function abrirAgua(id, a, x, z, h, vx, vz, half, medio, dt, k = 1) {
  const v = Math.hypot(vx, vz),
    r = Math.random,
    s = Math.sin(h),
    c = Math.cos(h),
    y = a.nivel - (a.curso ? 0.1 : -0.015),
    hondo = Math.min(1, a.hondo / 0.35),
    va = v > 0.1 ? Math.atan2(vx, -vz) : h;
  if (v < 0.6) return;
  const q = Math.min(1, v / 11) * hondo;
  for (const lado of [-1, 1])
    for (const punta of [1, -1]) {
      const X = x + s * half * 0.62 * punta + c * medio * lado,
        Z = z - c * half * 0.62 * punta + s * medio * lado;
      let n = (punta > 0 ? 85 : 34) * q * k * dt + r();
      for (; n >= 1; n--) {
        const sale = (1.4 + v * 0.42 * r()) * lado,
          sube = 0.8 + r() * Math.min(5.2, v * 0.42);
        effects.add("cortina", X, y + 0.08, Z, vx * 0.45 + c * sale, sube, vz * 0.45 + s * sale, y, 0.7 + 0.7 * q);
        // El rocío fino que queda flotando detrás de la lámina.
        if (r() < 0.35) effects.add("agua", X, y + 0.25, Z, vx * 0.35 + c * sale * 0.8, sube * 0.7, vz * 0.35 + s * sale * 0.8, y, 1.5);
        for (let m = 0; m < 4; m++) effects.add("gota", X + (r() - 0.5) * 0.3, y + 0.1, Z, vx * 0.5 + c * sale * 1.5 + (r() - 0.5), sube * 1.25, vz * 0.5 + s * sale * 1.5 + (r() - 0.5), y, 1);
      }
    }
  const u = surco.get(id);
  if (u && Math.hypot(x - u[0], z - u[1]) < 0.9) return;
  surco.set(id, [x, z]);
  const f = 0.35 + 0.65 * Math.min(1, v / 9),
    // La cola puede estar todavía en la orilla: ahí no hay espuma.
    moja = (l) => world.aguaEn(x - s * l, z + c * l);
  for (const lado of moja(half * 0.7) ? [-1, 1] : []) estela.add(x - s * half * 0.7 + c * medio * lado, y, z + c * half * 0.7 + s * medio * lado, va, c * lado * 0.9 + vx * 0.06, s * lado * 0.9 + vz * 0.06, 0.75, 1.7, f, 3.2);
  if (moja(half)) estela.add(x - s * half, y, z + c * half, va, vx * 0.1, vz * 0.1, medio * 1.7, 1.9, f * 0.6, 2.2);
}
function cruzarAgua(dt) {
  if (!dt) return;
  const a = (p.lift || 0) < 0.5 ? world.aguaEn(p.x, p.z) : null,
    v = Math.hypot(p.vx, p.vz);
  if (a) {
    abrirAgua("p", a, p.x, p.z, p.h, p.vx, p.vz, (p.spec?.len ?? 4.4) / 2, 0.8, dt);
    ruedasMojadas = 1;
  } else if (ruedasMojadas > 0) {
    ruedasMojadas = Math.max(0, ruedasMojadas - dt * (0.12 + v * 0.02));
    if (v > 4 && Math.random() < dt * 26 * ruedasMojadas) {
      const l = Math.random() < 0.5 ? -0.75 : 0.75;
      effects.add("gota", p.x - Math.sin(p.h) * 1.4 + Math.cos(p.h) * l, surfaceY(p.x, p.z) + 0.15, p.z + Math.cos(p.h) * 1.4 + Math.sin(p.h) * l, p.vx * 0.5, 0.6 + Math.random() * v * 0.08, p.vz * 0.5);
    }
  }
  for (const o of city.cars) {
    if (!(o.v > 1) || Math.abs(o.x - p.x) > 80 || Math.abs(o.z - p.z) > 80) continue;
    const b = world.aguaEn(o.x, o.z);
    // El que va por un puente está arriba del agua.
    if (!b || (o.y ?? 0) > b.nivel + 0.1) continue;
    abrirAgua(o, b, o.x, o.z, o.h, Math.sin(o.h) * o.v, -Math.cos(o.h) * o.v, o.half, 0.75, dt, 0.5);
  }
  if (surco.size > 40) surco.clear();
  estela.update(dt, 1 - clamp(nightUniforms.night.value, 0, 1));
}
// Lo que levantan las ruedas y larga el motor. `piso`: lo que pisa cada una (surface.js) y lo mojado.
const spare = { smoke: 0, dust: 0, terron: 0, spray: 0, steam: 0, negro: 0 };
// Color del polvo en (x, z): el de la calle de tierra (world.js, seg.polvo), más claro porque lo que vuela es lo fino y seco.
const polvo = [0.62, 0.5, 0.36];
let polvoAt = 0;
function polvoColor(x, z, k = 1) {
  if (now_() > polvoAt) {
    polvoAt = now_() + 300;
    const q = world.nearest(x, z, 12, p.lift || 0),
      c = (q.d < q.w / 2 + 1 && q.seg?.polvo) || world.tile(x, z)?.polvo;
    if (c) for (const i of [0, 1, 2]) polvo[i] = c[i] * 1.05 + 0.07;
  }
  return k === 1 ? polvo : polvo.map((v) => v * k);
}
const now_ = () => performance.now();
function wake(dt, y, piso, speed) {
  if (!dt || (p.lift || 0) > 40) return;
  const s = Math.sin(p.h),
    c = Math.cos(p.h),
    wet = rainUniforms.wet.value,
    r = Math.random,
    ws = p.rb && !p.drift ? p.rb.wheels : null;
  // n partículas por segundo, repartidas entre cuadros.
  const due = (k, rate) => {
    spare[k] = Math.min(spare[k] + rate * dt, 12);
    const n = Math.floor(spare[k]);
    spare[k] -= n;
    return n;
  };
  for (let i = 0; i < 4; i++) {
    const ahead = i < 2 ? 1.3 : -1.3,
      side = i % 2 ? 0.75 : -0.75,
      w = ws?.[i],
      x = w?.px ?? p.x + s * ahead + c * side,
      z = w?.pz ?? p.z - c * ahead + s * side,
      yy = (w?.ge ?? y) + 0.12,
      on = w ? w.on : true;
    if (!on) continue;
    const slip = w ? Math.max(w.slip || 0, w.spinning ? 5 : 0, w.locked ? Math.min(speed, 8) : 0) : i > 1 ? p.slip : 0;
    // surface.js: suelto y cuánto polvo larga; el de derrape sólo sabe si es calle o no.
    const kind = piso?.s?.[i],
      loose = kind ? kind.dirt : !piso,
      dust = kind ? kind.dust : 0.7;
    const jx = () => (r() - 0.5) * 1.2;
    if (loose && wet < 0.4) {
      // La estela: atrás de las cuatro ruedas, del color de esa calle, y más alta y ancha cuanto más rápido.
      const rate = clamp((speed - 3) * 2.1 + slip * 4, 0, 46) * dust * (i > 1 ? 1 : 0.3),
        k = 0.7 + Math.min(1.1, speed / 24);
      for (let n = due("dust", rate); n-- > 0; ) {
        const v = 0.12 + r() * 0.3;
        effects.add("tierra", x - s * r() * speed * dt, yy, z + c * r() * speed * dt, p.vx * v + jx(), 0.5 + r() * (0.8 + speed * 0.05), p.vz * v + jx(), -1e9, k, polvoColor(x, z));
      }
      // Derrapando, además, terrones que saltan para afuera.
      if (slip > 3) for (let n = due("terron", Math.min(26, slip * 3.2)); n-- > 0; ) effects.add("terron", x, yy, z, p.vx * 0.5 + jx() * 2.5, 1 + r() * 2.2, p.vz * 0.5 + jx() * 2.5, yy - 0.1, 1, polvoColor(x, z, 0.55));
    } else if (!loose && slip > 3 && wet < 0.4) {
      // Nace a ras del piso, atrás de la goma, y sube recién cuando se abre (effects.js, `nace`).
      for (let n = due("smoke", clamp((slip - 2.5) * 5, 0, 38)); n-- > 0; ) effects.add("humo", x - s * 0.25 + jx() * 0.1, yy - 0.06, z + c * 0.25 + jx() * 0.1, p.vx * 0.2 + jx(), 0.05 + r() * 0.35, p.vz * 0.2 + jx(), yy - 0.12);
    }
    if (wet > 0.35 && speed > 7)
      for (let n = due("spray", clamp((speed - 6) * 2.2, 0, 60) * wet * (i > 1 ? 1 : 0.4)); n-- > 0; ) {
        // La niebla que queda flotando atrás y, del dibujo de la cubierta, gotas gruesas que salen para arriba.
        effects.add("agua", x - s * 0.3, yy, z + c * 0.3, p.vx * 0.55 + jx() * 1.4, 0.6 + r() * speed * 0.07, p.vz * 0.55 + jx() * 1.4, yy - 0.12, 0.8 + speed / 50);
        if (i > 1 && r() < 0.5) effects.add("gota", x - s * 0.3, yy, z + c * 0.3, p.vx * (0.6 + r() * 0.3) + jx() * 0.7, 1 + r() * speed * 0.09, p.vz * (0.6 + r() * 0.3) + jx() * 0.7, yy - 0.12, 0.7);
      }
  }
  // Escape potenciado: cada estampido (escape.js) con su llamarada en el mismo instante, por cada boca que tenga el auto (escapes.js).
  if (p.spec?.escape) {
    const bocas = (car.userData.bocas || [{ x: 0.45, y: 0.27, z: (p.spec.len ?? 4.45) / 2 + 0.03 }]).map((b) => bocaMundo({ ...b, y: b.y + (p.spec.ride || 0) }, p.x, y + 0.025, p.z, car.quaternion));
    for (const e of exhaust.update(dt, { open: p.spec.escape, throttle: p.throttle, rpm: p.rpm, cut: p.spec.cut, shift: p.shift, gear: p.gear, diesel: p.spec.diesel, turbo: p.spec.turbo, name: p.spec.name })) {
      sound.evento({ t: "golpe", tipo: "estampido", f: e.f, en: e.en });
      gente.ruido(0.4 * e.f, p.x, p.z, "escape");
      if (e.f > 0.3) for (const b of bocas) effects.flame(e.f, b.x, b.y, b.z, b.dir, [p.vx, p.vz], { azul: e.azul, espera: e.en + sound.demora });
    }
    // Un diésel potenciado a fondo desde abajo larga humo negro hasta que carga el turbo.
    const negro = p.spec.diesel ? clamp((p.throttle - 0.6) * 2.5, 0, 1) * clamp((3000 - p.rpm) / 1400, 0, 1) * p.spec.escape : 0;
    if (negro > 0.05) for (let n = due("negro", 34 * negro); n-- > 0; ) {
      const b = bocas[n % bocas.length];
      effects.add("hollin", b.x, b.y, b.z, p.vx * 0.75 + b.dir[0] * 2.2 + (r() - 0.5) * 0.5, 0.35 + r() * 0.4, p.vz * 0.75 + b.dir[2] * 2.2 + (r() - 0.5) * 0.5, y, 1.5);
    }
  }
  // Motor golpeado: vapor del radiador.
  const L = (p.spec?.len ?? 4.45) / 2 - 0.55;
  const hurt = p.damage?.engine || 0;
  if (hurt > 0.12)
    for (let n = due("steam", 4 + 12 * hurt); n-- > 0; ) effects.add("vapor", p.x + s * L + (r() - 0.5) * 0.7 * c, y + 0.85, p.z - c * L + (r() - 0.5) * 0.7 * s, p.vx * 0.7, 0.7 + r() * 0.6, p.vz * 0.7);
  // Los demás también levantan tierra en una calle de tierra: el que va adelante no te deja ver.
  if (wet < 0.4)
    for (const o of city.cars) {
      const seg = o.route?.[0]?.e.seg;
      if (!seg?.dirt || !(o.v > 5) || Math.abs(o.x - p.x) > 90 || Math.abs(o.z - p.z) > 90 || r() > dt * Math.min(22, o.v * 1.5)) continue;
      const c = seg.polvo || polvo;
      effects.add("tierra", o.x - Math.sin(o.h) * o.half + (r() - 0.5) * 1.4, (o.y ?? y) + 0.15, o.z + Math.cos(o.h) * o.half + (r() - 0.5) * 1.4, Math.sin(o.h) * o.v * 0.2, 0.5 + r(), -Math.cos(o.h) * o.v * 0.2, -1e9, 1.2, seg.polvo ? c.map((v) => v * 1.05 + 0.07) : c);
    }
  // Y el de los del tránsito que quedaron parados por un choque fuerte.
  for (const o of city.cars)
    if (o.hurt > 7 && o.state === "stunned" && r() < dt * 7 && Math.hypot(o.x - p.x, o.z - p.z) < 90)
      effects.add("vapor", o.x + Math.sin(o.h) * o.half * 0.75, (o.y ?? y) + 0.95, o.z - Math.cos(o.h) * o.half * 0.75, 0, 0.8, 0);
}
// La cámara del juego al irse y al llegar: mirando derecho para abajo con el norte arriba, a la misma altura que muestra el
// satélite (heightAt), y en curva desde o hasta su lugar de siempre. Con el reloj, no con los cuadros: el satélite se
// mueve en otro hilo con la misma cuenta y los dos tienen que coincidir mientras se funden.
const diveP = new T.Vector3(),
  diveQ = new T.Quaternion(),
  topM = new T.Matrix4(),
  topP = new T.Vector3(),
  topQ = new T.Quaternion(),
  topUp = new T.Vector3(0, 0, -1),
  GLIDE = 2.6; // segundos de la curva final
let miniAt = 0;
const smoother = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * u * (u * (6 * u - 15) + 10);
};
function plunge() {
  const y = surfaceY(p.x, p.z),
    t = epoch() - (dive.t0 || 0);
  let zoom,
    k = 0; // 0: desde arriba; 1: la cámara de siempre
  if (dive.hold) {
    // Tapada: un cuadro de cada dos con la cámara de manejar, para que lo de cerca también quede subido a la placa.
    if (dive.n++ % 2 === 0) return;
    zoom = 17.2;
  } else if (dive.down) {
    zoom = landing(dive.land, t);
    k = smoother((t - dive.land.out + 0.35) / GLIDE);
    if (k >= 1) {
      dive.done?.();
      dive = null;
      return;
    }
  } else {
    zoom = Math.max(16, rising(Math.max(0, t)));
    k = 1 - smoother(t / 1.35);
  }
  const [lat, lon] = world.ll(p.x, p.z),
    high = heightAt(Math.min(zoom, 21.4), merc(lat, lon)[1], innerHeight);
  // De la vista de arriba a la de siempre, por el camino corto.
  topP.set(p.x, y + high, p.z);
  topQ.setFromRotationMatrix(topM.lookAt(topP, diveP.set(p.x, y, p.z), topUp));
  camera.position.lerpVectors(topP, diveP.copy(camera.position), k);
  camera.quaternion.slerpQuaternions(topQ, diveQ.copy(camera.quaternion), k);
  camera.fov = 60 + (camera.fov - 60) * k;
  camera.near = 0.08 + 1.5 * (1 - k);
  scene.fog.density *= 0.06 + 0.94 * k; // desde un kilómetro de alto, con más, la ciudad entraba gris
}
const ritmo = new Ritmo(),
  sano = new Sano(),
  sombrasPie = new SombrasPie(scene);
function frame(now) {
  requestAnimationFrame(frame);
  if (!ritmo.toca(now, graficos.estado.limite)) return;
  if (pendiente) {
    const g = pendiente;
    pendiente = null;
    aplica(g);
    avisaGraficos();
  }
  let dt = Math.min(0.09, (now - last) / 1000);
  last = now;
  // Cámara lenta después de un choque fuerte (opcional) y foto: el tiempo del juego, no el real.
  slow = Math.max(0, slow - dt);
  if (slow) dt *= 0.25 + 0.75 * clamp(1 - slow / 0.4, 0, 1);
  // Sin cuerpo todavía (recién aparecido), un paso para que se apoye.
  const paused = (foto || menu.live || (traveling && dive?.down)) && (p?.rb || p?.drift);
  const step_ = dt;
  if (paused) dt = 0;
  if (!p || loading || (dialog.open && !menu.live) || (traveling && !dive) || real.isActive() || editor.busy) {
    sound.silencio();
    return;
  }
  sano.mira(p); // acá también: si un error cortó el cuadro anterior por la mitad, no se llegó a la de abajo
  if (now > stream) {
    stream = now + 600;
    editor.refresh();
    // Y la tesela hacia donde va (a 40 s, hasta 1300 m: más lejos stream la borraría): a 120 km/h la
    // siguiente empezaba a bajar a 980 m del borde y a veces no llegaba; el auto rebotaba en el borde
    // como contra una pared invisible.
    const ahead = Math.min(40, 1300 / Math.max(1, Math.hypot(p.vx, p.vz)));
    world.stream(p.x, p.z, false, p.x + p.vx * ahead, p.z + p.vz * ahead);
    world.photos.update(p.x, p.z);
  }
  garage.tick(step_, p, world);
  world.tick(dt, p.x, p.z);
  // Tránsito por las calles de alrededor (city.js; lo visual en fleet.js). Aparece y se va fuera
  // de lo que muestra la cámara.
  city.max = G.transito;
  city.hour = hour;
  camera.getWorldDirection(eye);
  const circuito = pistaEn(world, p.x, p.z);
  if (dt > 0 && (rally?.active || circuito)) {
    // Camino cerrado (o adentro de un autódromo): sin policía ni máxima.
    if (circuito) limitHere = 0;
    if (police.level) police.standDown();
    oculta("wanted", true);
    carHits = [];
  } else if (dt > 0) chase(dt);
  // Los de la bici, antes que el tránsito: los ve y los pasa con lugar. Con poca gente (Baja y Muy baja), ninguno.
  ciclistas.max = conBicis && !circuito && !rally?.active ? (G.gente >= 60 ? 5 : G.gente >= 45 ? 3 : 0) : 0;
  city.bicis = ciclistas;
  if (dt > 0 && (ciclistas.max || ciclistas.lista.length)) {
    const L = Math.hypot(eye.x, eye.z) || 1;
    ciclistas.tick(dt, { world, city, p, piso: pisoDe, lanePoint, lluvia: weather.falling || 0, bocina: ciclistas.bocina, ojo: { x: camera.position.x, z: camera.position.z, fx: eye.x / L, fz: eye.z / L } });
  }
  ciclistasDibujo.update(ciclistas.lista, camera.position, conGente && genteDibujo.conRopa ? { grados: gente.grados, hora: hour } : null);
  if (dt > 0) metrobus.tick(dt, world, p, { x: camera.position.x, z: camera.position.z, fx: eye.x / (Math.hypot(eye.x, eye.z) || 1), fz: eye.z / (Math.hypot(eye.x, eye.z) || 1) });
  city.criollo = libre.conductores === "argentinos"; // criollo.js
  city.tick(dt, world, p, { x: camera.position.x, z: camera.position.z, fx: eye.x / (Math.hypot(eye.x, eye.z) || 1), fz: eye.z / (Math.hypot(eye.x, eye.z) || 1) });
  choques.sigue(p);
  if (!paused) live(dt, now);
  // Joystick: sus pedales y volante sobre las teclas.
  const stick = pad(),
    held = stick
      ? { ...keys, KeyW: keys.KeyW || stick.gas > 0.05, KeyS: keys.KeyS || stick.frena > 0.05, gas: keys.KeyW ? 1 : stick.gas, frena: keys.KeyS ? 1 : stick.frena, stick: stick.steer, KeyD: keys.KeyD || (p.drift && stick.steer > 0.3), KeyA: keys.KeyA || (p.drift && stick.steer < -0.3), Space: keys.Space || stick.mano, KeyQ: keys.KeyQ || stick.bocina }
      : garage.andando ? {} : keys;
  // Detenido: el auto queda frenado unos segundos.
  const stopped = police.held > 0;
  const peajes = world.tolls();
  world.sinPeajes = !vida.options.peajes;
  if (held.KeyQ && dt > 0) city.honk(p);
  // En la largada de un tramo la E es del rally.
  vida.tick(dt, { p, keys: ["cerca", "cuenta"].includes(rally?.phase) ? { ...held, KeyE: false } : held, world, police, hour, tolls: peajes, golpe: globalThis.__hits?.cordon || 0, marcado: !!gps.goal, say: deTipo("auto") });
  for (const t of peajes) t.model.show(world.sinPeajes ? Infinity : Math.hypot(t.x - p.x, t.z - p.z));
  // La persiana del taller sube al acercarse y baja al irse.
  for (const t of world.tiles.values()) for (const s of t.stations) if (s.taller && s !== garage.shop && s.model?.puerta && s.abrir(p.x, p.z, dt)) s.model.puerta(s.puerta);
  if ((control?.c || null) !== vida.control) {
    control?.dispose();
    control = vida.control && new ControlModel(vida.control, scene, (x, z) => world.height(x, z), conGente ? gente : null);
  }
  const mandos = vida.mandos(held);
  // Picadas: el rival, la largada y el motor en vacío (freno + W, con uno al lado en el semáforo).
  picadas.tick(dt, { p, keys: held, world, city, police, hour, limit: limitHere, say: note, lugar: $("place").textContent, mojado: rainUniforms.wet.value || 0 });
  caja.cuadro(p, { dt, seco: vida.seco, solo: garage.activa });
  const pies = caja.teclas(picadas.pedales(p, mandos), stick);
  showRace();
  racePops();
  // Reloj del juego (sólo para las pruebas: survey/manejo-web.mjs espera tiempo de juego, no real).
  globalThis.__time = (globalThis.__time || 0) + dt;
  // El auto hundido vuelve a la calle al empezar el cuadro: a mitad de camino, al auto nuevo le faltan el cuerpo y la ficha.
  if (dt > 0 && p.mojado?.estado === "vuelve") {
    rearm();
    note("Te sacaron del agua", 2600, { tipo: "auto" });
  }
  const q = world.nearest(p.x, p.z, 12, p.lift || 0),
    playa = (p.lift || 0) < 0.5 ? world.playa(p.x, p.z) : 0,
    road = !!world.station(p.x, p.z) || playa > 0 || circuito?.superficie(p.x, p.z)?.dirt === false || (q.kind !== "track" && !q.seg?.dirt && (q.d < q.w / 2 || (!!q.seg && (p.lift || 0) < 0.5 && world.asfaltado(p.x, p.z))));
  const grade = clamp(slope(p.x, p.z, p.h), -0.4, 0.4);
  // Lo sólido cerca del auto, una vez por cuadro: a 4 m más lo que se mueve en el cuadro.
  // Arriba de un puente, sólo las defensas de esa altura.
  const arriba = (p.lift || 0) >= 1,
    solids = world.obstacles(p.x, p.z, 4 + Math.hypot(p.vx, p.vz) * dt, p.lift || 0);
  // Golpes del cuadro para el sonido (velocidad contra la pared, contra un auto, lo que frenó un cordón).
  const hits = (globalThis.__hits = { pared: 0, auto: 0, cordon: 0 });
  // Cada golpe del cuadro (dónde, con qué normal y a qué velocidad): para el daño y las pruebas.
  const golpes = [];
  // Vida de ruta: la barrera baja es sólida despacio; más rápido se rompe, y los conos vuelan.
  if (!arriba) vida.solids(solids), pasosNivel.solidos(p, solids);
  for (const e of vida.eventos.splice(0)) {
    if (e.t === "marcar") {
      gps.set(...world.ll(e.x, e.z), e.name);
      note("Ruta marcada · " + e.name, 2200, { tipo: "viaje" });
    } else {
      golpes.push({ v: clamp(e.v * 0.3, 2.1, 6), n: e.n, at: [e.x, e.z] });
      hits.pared = Math.max(hits.pared, Math.min(4, e.v * 0.2));
    }
  }
  for (const h of control?.update(dt, p) || []) hits.pared = Math.max(hits.pared, Math.min(1.6, 0.4 + h.v * 0.05));
  // La física del modelo del garaje (tecla G: OWN.model cambia cuando terminó de cargar el modelo).
  // y la puesta a punto del taller, tune.js.
  if (p.spec !== ownSpec(OWN.model)) {
    p.spec = ownSpec(OWN.model);
    p.gear = Math.min(p.gear, p.spec.gears.length);
  }
  p.desgaste = libre.desgaste;
  // Lo que pisa cada rueda del rígido (surface.js: asfalto, adoquín, tosca, ripio, pasto...), una vez
  // por cuadro donde tocaba el piso en el último paso, y la lluvia (rain.js: wet) con sus charcos.
  let piso = road;
  if (!p.drift) {
    const ws = p.rb?.wheels,
      at = (x, z) => circuito?.superficie(x, z) || surfaceAt(world, x, z, p.lift || 0);
    const s = ws && ws.every((w) => w.px !== undefined) ? ws.map((w) => at(w.px, w.pz)) : new Array(4).fill(at(p.x, p.z));
    piso = { s: clima.piso(s), wet: rainUniforms.wet.value || 0, puddle };
    clima.empuja(p);
  }
  // Adelante la tesela todavía está bajando: el auto espera ahí con la velocidad que traía y sigue
  // cuando llega, en vez de rebotar contra el borde como contra una pared invisible.
  const ax = p.x + p.vx * 0.4,
    az = p.z + p.vz * 0.4,
    waiting = !world.tile(ax, az) && world.loadingAt(ax, az);
  if (waiting) note("Cargando el camino", 1200, { tipo: "viaje" });
  let enAgua = p.mojado?.estado ?? null;
  // En el taller el auto lo lleva la escena, sin choques ni daño.
  for (let left = waiting || garage.activa ? 0 : dt; left > 0; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120),
      { x, z } = p;
    // Caer al agua (agua.js): frena, flota, se hunde y al final pide volver a la calle.
    const seco = !enAgua;
    enAgua = chapuzon(p, world.aguaEn(x, z), h);
    if (enAgua && seco) splash();
    if (enAgua === "vuelve") break;
    // Auto normal: cuerpo rígido con cuatro ruedas (rigid.js) sobre el piso de verdad; el de derrape,
    // el arcade de physics.js con la carrocería dibujada.
    if (p.drift) {
      p.rb = p.wslip = null;
      step(p, stopped ? HALT : pies, h, road, grade);
    } else {
      const t0 = performance.now();
      drive(p, stopped ? HALT : pies, h, piso, groundAt, city.cars);
      // Costo del auto rígido (survey/rendimiento.mjs lo lee).
      rigidTime.ms += performance.now() - t0;
      rigidTime.steps++;
      hits.cordon = Math.max(hits.cordon, p.curb || 0);
    }
    let next = world.nearest(p.x, p.z, 12, p.lift || 0);
    // En el suelo, choques con la planta del auto (collide.js): se lo saca de lo que pisó y roza.
    // Fuera de la tesela cargada o cayéndose de un puente, se deshace el paso como antes.
    // En un puente las paredes de abajo no cuentan, pero sí sus defensas y el tránsito.
    if (world.tile(p.x, p.z)) {
      // El impulso va en el punto del golpe: el rígido (rigid.js body) gira, se ladea y cabecea; los
      // estacionados se empujan según las masas (parked.js). La planta, con el largo y el ancho del modelo.
      const C = p.spec,
        cuerpo = p.rb && !p.drift ? rigidBody(p) : flat(p, C?.m || 1200, C?.iz || 1750),
        forma = p.rb && !p.drift ? { A: (C.len ?? 4.45) / 2, W: C.track / 2 + 0.15, rr: 0.3, huecos: libre.dano ? (p.huecos ||= []) : null } : CAR;
      if (forma.huecos) blando(p, cuerpo);
      // Los carteles finos se caen y el auto sigue, con un golpe menor (knock.js).
      if (!arriba && (next.lift || 0) < 1 && p.vx * p.vx + p.vz * p.vz > 16)
        for (let i = solids.length - 1; i >= 0; i--) {
          const o = solids[i],
            c = o[6] && contact(p, o, forma);
          if (!c || !knocked.hit(world.tile(o[0], o[1])?.group || scene, o[6], p.vx, p.vz)) continue;
          const v = Math.hypot(p.vx, p.vz);
          solids.splice(i, 1);
          golpes.push({ o: o.slice(0, 5), v: clamp(v * 0.28, 2.1, 6), n: [c.nx, c.nz], at: [c.x, c.z] });
          hits.pared = Math.max(hits.pared, Math.min(4, v * 0.2));
          const k = 1 - Math.min(0.12, 0.9 / v);
          p.vx *= k;
          p.vz *= k;
          if (p.rb && !p.drift) {
            p.rb.V[0] *= k;
            p.rb.V[2] *= k;
          }
        }
      // La lista vale para la altura en la que se pidió: si en este cuadro cruzó el metro, no se usa.
      if (arriba === ((next.lift || 0) >= 1)) hits.pared = Math.max(hits.pared, resolve(p, solids, { body: cuerpo, car: forma, push: pushParked, log: golpes }));
      // Contra los autos del tránsito: choque entre dos que se mueven (masas, giro y roce).
      hits.auto = Math.max(hits.auto, city.collide(p, C?.m || 1200, C?.iz || 1750, { body: cuerpo, carP: forma, log: golpes, hit: (h) => carHits.push(h) }));
      next = world.nearest(p.x, p.z, 12, p.lift || 0);
    }
    if (!world.tile(p.x, p.z) || (p.lift > 0.5 && !next.seg)) {
      p.x = x;
      p.z = z;
      p.vx *= -0.19;
      p.vz *= -0.19;
    } else {
      p.lift = next.lift || 0;
      world.apoyo = { lift: p.lift, y: world.height(p.x, p.z) + p.lift }; // la altura del tablero que lo sostiene (world.js, nearest)
      distance += Math.hypot(x - p.x, z - p.z);
    }
  }
  sano.mira(p); // antes que la cámara: ella suaviza desde el cuadro anterior y un NaN no se le va más
  picadas.enVacio(p);
  // Con el camino todavía cargando el auto está quieto: el reloj del tramo también. A la policía hay que perderla antes.
  if (!waiting) rally?.tick(dt, { p, world, keys: police.level ? {} : held, say: deTipo("viaje"), voice: sayNote });
  // Los estacionados que se chocaron se deslizan hasta parar (parked.js).
  parkedTick(dt, world, p.x, p.z);
  // Animales: después de mover el auto y antes de dibujar; son los que se apartan, el auto no los toca nunca.
  if (conAnimales) {
    animales.tick(dt, world, p, { graph: city.graph, cars: city.cars, bocina: !!held.KeyQ, forma: p.rb && !p.drift ? { A: (p.spec?.len ?? 4.45) / 2, W: (p.spec?.track ?? 1.5) / 2 + 0.15, rr: 0.3 } : CAR });
    city.estorbos = animales.estorbos;
    for (const e of animales.events.splice(0)) {
      if (e.tipo === "aviso") note(aviso(e.especie), 3500, { tipo: "ruta" });
      else sound.animal({ ...e, dx: e.x - p.x, dz: e.z - p.z, h: p.h });
    }
  }
  // El agente que se baja cuando te detienen (agentes.js) y los pájaros del piso (pajaros.js).
  if (conGente) detencion.tick(dt, { p, police, gente, y: (x, z) => gente.piso(x, z) });
  puerta.update(detencion.puerta);
  if (conGente) pasajeros.tick(dt, { p, city, gente });
  // Los de los puestos y paradores de la ruta (lugarenos.js).
  if (conGente && G.gente) lugarenos.tick(dt, { p, world, gente, hour });
  puertasBus.update(city.cars, camera.position, NIGHT.value);
  ciclistas.bocina = !!held.KeyQ; // la del cuadro pasado: las teclas se leen después
  perros.max = conPerros && !circuito && !rally?.active ? (G.gente >= 60 ? 4 : G.gente >= 45 ? 2 : 0) : 0;
  if (dt > 0 && (perros.max || perros.lista.length)) {
    const L = Math.hypot(eye.x, eye.z) || 1;
    perros.tick(dt, { world, graph: city.graph, gente: conGente ? gente : null, p, cars: city.cars, bocina: !!held.KeyQ, piso: pisoDe, ojo: { x: camera.position.x, z: camera.position.z, fx: eye.x / L, fz: eye.z / L } });
    for (const e of perros.eventos.splice(0)) sound.animal({ especie: "perro", susto: true, dx: e.x - p.x, dz: e.z - p.z, h: p.h });
  }
  perrosDibujo.update(perros.lista, dt);
  if (conAnimales) {
    pajaros.tick(dt, { world, graph: city.graph, p, hora: hour, dia: light.dir.y > 0.02, lluvia: weather.falling || 0, ruido: !!held.KeyQ || hits.pared > 1.5 || carHits.length > 0 });
    pajarosDibujo.update(pajaros.lista, camera.position);
  }
  // El tren y las barreras: el tránsito y los que caminan los ven como un estorbo y como autos.
  pasosNivel.tick(dt, { world, p, graph: city.graph, on: conTren });
  city.trenes = pasosNivel.coches;
  if (pasosNivel.estorbos.length || perros.estorbos.length) city.estorbos = [...(conAnimales ? animales.estorbos : []), ...pasosNivel.estorbos, ...perros.estorbos];
  else if (!conAnimales) city.estorbos = null;
  for (const e of pasosNivel.eventos.splice(0)) {
    if (e.t === "barrera") {
      hits.pared = Math.max(hits.pared, Math.min(4, e.v * 0.2));
      note("Te llevaste puesta la barrera", 2200);
    } else sound.evento(sonidoPaso(e, camera));
  }
  pasosVista.update(pasosNivel, camera.position);
  // La gente, después de la física: lo último que hace es sacar a todos de adelante del auto.
  if (conGente) {
    gente.max = G.gente;
    gente.tick(dt, { p, world, city, hour, rain: weather.falling || 0, eye: ojos(), horn: !!held.KeyQ });
  }
  alarms(dt, p.x, p.z, (gan) => sound.evento({ t: "bocinazo", patron: [0.28], gan, f1: 620, f2: 780 }));
  // Daño (damage.js): el golpe más fuerte del cuadro abolla la chapa y puede torcer una rueda; como
  // mucho uno cada 0,25 s (un choque dura varios pasos). Al volver a aparecer, p es nuevo: se arregla.
  // Después de un choque fuerte, 20 s en que el tránsito lo trata como un chocado (city.js: frena,
  // toca bocina y lo esquiva si está parado).
  p.wreckT = Math.max(0, (p.wreckT || 0) - dt);
  // Volcado: el techo contra el piso larga chispas y se abolla.
  const sc = p.drift ? null : p.scrape;
  if (sc && (sc.v > 1.5 || sc.slide > 3)) {
    const time = globalThis.__time || 0;
    if (time > puffAt) {
      puffAt = time + 0.05;
      effects.crash(Math.max(sc.v, 1.6), ...sc.at, [sc.n[0], sc.n[2]], [p.vx, p.vz], sc.at[1]);
      for (let i = 0; i < Math.min(8, sc.slide * 0.5); i++) effects.add("chispa", ...sc.at, p.vx * (0.4 + 0.5 * Math.random()), 0.6 + 2 * Math.random(), p.vz * (0.4 + 0.5 * Math.random()), sc.at[1]);
      if (sc.v > 1.5) {
        shake.hit(clamp(sc.v / 9, 0, 0.8));
        rumble(sc.v);
        sound.evento({ t: "choque", f: clamp(sc.v / 8, 0.1, 1), auto: false });
      }
    }
  }
  if (golpes.length) {
    const fuerte = golpes.reduce((a, b) => (b.v > a.v ? b : a));
    if (fuerte.v > 3) p.wreckT = 20;
    impact(golpes, fuerte);
    if (Array.isArray(globalThis.__hitLog)) globalThis.__hitLog.push(...golpes);
  }
  if (!p.damage && (car.userData.body?.userData.orig || car.userData.lamps?.userData.orig)) choques.arregla(p, car, wheels);
  const speed = Math.hypot(p.vx, p.vz),
    forward = p.vx * Math.sin(p.h) - p.vz * Math.cos(p.h);
  if (p.slip > 2.4 && speed > 5 && forward < 0.985 * speed) { // de costado: patinar derecho no es derrapar
    score += speed * dt; // metros de costado
    suelto = 0;
  } else if (score && (suelto += dt) > 0.4) {
    // Sin contador en pantalla: al terminar uno largo, cuánto fue.
    if (score > 40 && !rally?.active) note(`Derrape de ${Math.round(score / 5) * 5} m`, 1800);
    score = 0;
  }
  // Piso bajo cada rueda (delantera izq., der., trasera izq., der.; ejes a 1,3 m del centro):
  // veredas, cordones e isletas (ground.js; la rueda sube rápido y baja un poco más lento) más los
  // lomos de burro. La carrocería va sobre resortes (suspend en physics.js): cabecea al frenar, se
  // ladea en las curvas y rebota en los lomos. Un cordón que sube de golpe le pega a esa rueda
  // (curbHit): frena lo que va contra el cordón y hace girar el auto para ese lado.
  const fx = Math.sin(p.h) * 1.3,
    fz = -Math.cos(p.h) * 1.3,
    rx = Math.cos(p.h) * 0.81,
    rz = Math.sin(p.h) * 0.81;
  const floor = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const ahead = k < 2 ? 1 : -1,
      side = k % 2 ? 1 : -1;
    const wx = p.x + fx * ahead + rx * side,
      wz = p.z + fz * ahead + rz * side;
    const base = calzadaEn(wx, wz);
    const target = Math.max(0, world.curb(wx, wz, base) - base);
    const was = curbs[k];
    if (p.drift && was && Math.hypot(wx - was.x, wz - was.z) < 3 && target - was.h > 0.04 && speed > 0.5) {
      const n = curbNormal((wx + was.x) / 2, (wz + was.z) / 2, base);
      hits.cordon = Math.max(hits.cordon, curbHit(p, wx - p.x, wz - p.z, n?.[0] ?? -p.vx / speed, n?.[1] ?? -p.vz / speed, target - was.h));
    }
    curbs[k] = { x: wx, z: wz, h: target };
    stance[k] += (target - stance[k]) * (1 - Math.exp(-dt * (target > stance[k] ? 40 : 18)));
    floor[k] = stance[k] + (p.lift > 0.5 ? 0 : (world.bump(wx, wz)?.h || 0) - world.pozo(wx, wz));
  }
  const body = p.drift ? suspend(p, floor, dt) : null,
    rigid = body ? null : pose(p);
  const y = rigid ? rigid.y : world.height(p.x, p.z) + (p.lift || 0) + body.y;
  wallGround.value = world.height(p.x, p.z) + (p.lift || 0);
  skid(y, globalThis.__time);
  wake(dt, y, piso, speed);
  cruzarAgua(dt);
  fadeMarks(globalThis.__time);
  world.cull(p.x, p.z, cam === 3 || dive ? Math.max(G.limite, Math.min(1500, G.limite * 2.7)) : G.limite);
  if (graficos.auto && !document.hidden) {
    // Se mira el cuadro del 20 % más rápido de la ventana, no el promedio: los tirones y los cuadros
    // con armado (celdas, calzadas repartidas en pedazos de 4 a 8 ms, la foto) son de la CPU, no
    // falta de GPU. Con el promedio (aun sacando los de más de 250 ms) y después con la mediana,
    // Escobar y Córdoba con GPU=1 bajaban a la calidad baja cargando o al llegar la foto, con 9 a
    // 14 ms de mediana manejando, y quedaban así para siempre. Tampoco se mide mientras se carga una
    // tesela (world.pending), y hacen falta dos ventanas lentas seguidas para bajar.
    // Ni subiendo, bajando o recién llegado, ni con el garaje abierto (otra cámara, y el juego atrás).
    if (world.pending.size || traveling || turno || pendiente || menu.live || now < settling) clock = 0;
    else if (!clock) {
      clock = now;
      spans.length = 0;
    } else spans.push(now - lastFrame);
    lastFrame = now;
    if (clock && now - clock > 3200) {
      spans.sort((a, b) => a - b);
      const fast = spans[Math.floor(spans.length * 0.2)];
      // Para las mediciones (survey/rendimiento.mjs): cada ventana, su cuadro rápido y su mediana.
      (globalThis.__calidad ||= []).push([Math.round(now), +fast.toFixed(1), +spans[spans.length >> 1].toFixed(1)]);
      // Baja o sube la resolución y, si no alcanza, el perfil (graficos.js, Automatica).
      if (spans.length > 20 && graficos.ventana(fast)) cambia();
      clock = 0;
    }
  }
  if (rigid) {
    // La pose sale del cuerpo rígido; cada rueda sube y baja con su suspensión y gira a su velocidad
    // (trabada, quieta; en el aire, cuelga).
    car.position.set(rigid.x, rigid.y + 0.025, rigid.z);
    car.quaternion.set(...rigid.q);
    // Suspensión más baja o más alta (tune.js): baja la carrocería y las ruedas quedan en el piso.
    for (const part of [car.userData.body, car.userData.lamps]) if (part) part.position.y = p.spec.ride || 0;
    for (const { wheel, pivot, z } of wheels) {
      const k = (z < 0 ? 0 : 2) + (pivot.position.x < 0 ? 0 : 1);
      pivot.userData.y0 ??= pivot.position.y;
      pivot.position.y = pivot.userData.y0 + clamp(rigid.e[k], -0.2, 0.15);
      wheel.rotation.x -= rigid.w[k] * dt;
      if (z < 0) pivot.rotation.y = -p.steer;
    }
  } else {
    car.position.set(p.x, y + 0.025, p.z);
    car.rotation.set(
      Math.atan(grade) + body.pitch,
      -p.h,
      Math.atan(clamp(slope(p.x, p.z, p.h + Math.PI / 2), -0.4, 0.4)) + body.roll,
      "YXZ",
    );
    for (const { wheel, pivot, z, r } of wheels) {
      wheel.rotation.x -= (forward * dt) / r;
      if (z < 0) pivot.rotation.y = -p.steer;
    }
  }
  autodromos.tick(dt, p, world, (x, z) => world.height(x, z), libre.fantasma && !foto && !menu.live, rally);
  // La abolladura, con el auto ya dibujado donde quedó: con la posición del cuadro anterior, a 60 km/h el golpe
  // caía hasta medio metro corrido (o afuera de la chapa).
  // La chapa la hunde choques.js con lo que entró de verdad; damage sólo abolla con los golpes que no hunden (un cartel, un cono).
  const nuevos = golpes.filter((g) => !g.sigue);
  if (nuevos.length && libre.dano && !p.drift && (globalThis.__time || 0) - (p.damage?.last ?? -1) > 0.12) {
    const g = nuevos.reduce((a, b) => (b.v > a.v ? b : a));
    damage(p, car, g, !!g.tramo);
    if (p.damage) p.damage.last = globalThis.__time || 0;
  } else if (sc?.v > 2 && libre.dano && (globalThis.__time || 0) - (p.damage?.last ?? -1) > 0.12) {
    // Lo que apoya se hunde el doble de lo que daría un golpe de costado: el techo es más blando que la trompa.
    damage(p, car, { v: Math.min(13, 3 + sc.v * 1.5), at: [sc.at[0], sc.at[2]], y: sc.at[1], n: [sc.n[0], sc.n[2]], up: sc.n[1] });
    if (p.damage) p.damage.last = globalThis.__time || 0;
  }
  choques.cuadro(dt, {
    p, car, wheels, golpes, techo: sc, dano: libre.dano, limite: G.limite,
    piso: (x, z) => world.height(x, z) + (p.lift || 0),
    ojo: ojos(),
    marca: (k, x, y, z, k01) => mark(k, x, y, z, k01, globalThis.__time || 0),
    forma: { A: (p.spec?.len ?? 4.45) / 2, W: (p.spec?.track ?? 1.5) / 2 + 0.15 },
  });
  // Dado vuelta: la del capó pasa a la de afuera, y si quedó quieto se avisa cómo seguir.
  const upright = rigid ? attitude(p).up : 1;
  if (upright < 0.45) {
    if (cam === 1) {
      cam = 0;
      fromHood = true;
    }
    capsized += dt;
    if (capsized > 1.6 && speed < 1) note("Volcaste · R para enderezar el auto", 1500, { tipo: "peligro" });
  } else if (upright > 0.9) {
    if (fromHood && capsized === 0) {
      cam = 1;
      fromHood = false;
    }
    capsized = 0;
  }
  heading += (p.h - heading) * (1 - Math.exp(-dt * 6));
  // Luces de freno: con el pedal (en reversa la S acelera) o el de mano.
  // Lo mismo que las del tránsito (models.js, vBrake): a pleno frenando, media luz de noche; de noche, más de 1
  // para que el bloom de post.js las tome. Apagadas son acrílico rojo (car.js).
  const braking = held.Space || (p.drift ? held.KeyS : p.brake > 0.1);
  car.userData.lights.emissive.setRGB(2.4, 0.09, 0.07).multiplyScalar(braking ? 1 + 0.4 * light.night : 0.35 * light.night);
  effects.cola(p.x - Math.sin(p.h) * 2.2, y + 0.8, p.z + Math.cos(p.h) * 2.2, light.night * (braking ? 1 : 0.3));
  // Los faros rotos (damage.js) alumbran la mitad o nada.
  const broken = p.damage?.lamps ? p.damage.lamps[0] + p.damage.lamps[1] : 0;
  headlight.intensity = FARO * light.night * [1, 0.45, 0.06][broken];
  garage.vestir(step_, light.night);
  // Lo que se dibuja distinto de la física: las ruedas detrás de la chapa (ruedas.js), y quien maneja (car.js).
  car.userData.acomoda?.(p, step_, { freno: braking, noche: light.night, solo: garage.activa, mano: !!held.Space, lluvia: garage.techo ? 0 : weather.falling || 0, adentro: ojosAdentro(), transparente: graficos.opciones.sombras > 2, lejos: camera.position.distanceTo(car.position) });
  const showroom = menu.live && ["garaje", "taller"].includes(menu.tab) && !garage.activa;
  if (!showroom) vitrina.soltar();
  if (showroom && !drag) {
    const base = cam === 1 ? p.h : heading;
    orbit = vitrina.gira(base + orbit, step_, () => libres(p, autosCerca(p, world.obstacles(p.x, p.z, 8), city.cars, 7), 6.4)) - base;
  }
  else if (!drag) orbit *= Math.exp(-dt * 5);
  // Cambió de lugar: la cámara arranca derecho atrás del auto.
  const salto = garage.salto() || Math.hypot(p.x - sway.x, p.z - sway.z) > 12;
  // En las otras cámaras no se mueve: al volver giraba desde donde había quedado.
  if (salto || (cam === 0 && enlace.cual > 0)) persigue.reset(p.h, y);
  const sigue =
      cam === 0 && !foto && !showroom
        ? persigue.step(dt, { h: p.h, vx: p.vx, vz: p.vz, y, grade, len: p.spec?.len, alto: (p.spec?.len ?? 4.4) > 4.9 ? 0.3 : 0, quieta: !libre.shake })
        : null,
    // X: mirar atrás. Gira alrededor del auto.
    dorso = sigue ? Math.PI * darVuelta(atras, !!held.KeyX, step_) : (atras.x = atras.v = 0),
    // En la del capó, desde la cola del auto: con la cámara en su lugar se vería el parabrisas propio.
    cola = cam === 1 && held.KeyX && !foto && !showroom,
    theta = (cam === 1 ? p.h : sigue ? sigue.giro + dorso : heading) + orbit,
    s = Math.sin(theta),
    c = Math.cos(theta),
    // Adónde mira: en la de seguimiento, un poco hacia adentro de la curva.
    ms = sigue ? Math.sin(sigue.mira + dorso + orbit) : s,
    mc = sigue ? Math.cos(sigue.mira + dorso + orbit) : c,
    back = foto ? foto.back : showroom ? 6.4 : sigue ? sigue.back : cola ? (p.spec?.len ?? 4.4) / 2 + 0.15 : [7.45, -1.08, 14, altitude * 1.09][cam];
  // El suelo para la cámara: en un bajo nivel, el fondo de la trinchera y no la calle de arriba.
  const pisoCam = (x, z) => world.height(x, z) + (p.lift < -0.3 ? Math.min(0, world.nearest(x, z, 12, p.lift).lift || 0) : 0);
  aerea += ((cam === 3 ? 1 : 0) - aerea) * (1 - Math.exp(-step_ * 4));
  scene.fog.density = Math.max(G.niebla + (0.0007 - G.niebla) * aerea, light.fogDensity || 0);
  camera.near = cam === 3 && !enlace.viene ? 1.6 : 0.08;
  // En el capó la cámara va fija al auto; en la foto y el garaje, gira alrededor.
  const fixedTo = cam === 1 && !foto && !showroom,
    a = p.x - (fixedTo ? Math.sin(p.h) : s) * back,
    b = p.z + (fixedTo ? Math.cos(p.h) : c) * back;
  // La foto no se mete en las casas: se acorta el brazo hasta lo primero sólido.
  let arm = 1;
  if (foto || showroom) {
    const walls = world.obstacles(p.x, p.z, back + 1).filter((o) => o[4] < 0.3);
    for (let k = 0.3; k < 1.01 && arm === 1; k += 0.05) {
      const x = p.x + (a - p.x) * k,
        z = p.z + (b - p.z) * k;
      for (const o of walls) {
        const dx = o[2] - o[0],
          dz = o[3] - o[1],
          t = clamp(((x - o[0]) * dx + (z - o[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(o[0] + dx * t - x, o[1] + dz * t - z) < back * 0.05 + 0.25) {
          arm = Math.max(0.3, k - 0.08);
          break;
        }
      }
    }
  }
  // La de adentro va pegada a la carrocería; las de afuera siguen el alto con ~0,1 s de atraso (un
  // cordón o un lomo no sacuden la imagen; un salto sí se ve).
  camY = camY === null || Math.abs(y - camY) > 4 ? y : camY + (y - camY) * (1 - Math.exp(-dt * 10));
  const cy = sigue ? sigue.y : cam === 1 || !rigid ? y : camY;
  camera.position.set(
    p.x + (a - p.x) * arm,
    Math.max(
      sigue ? cy + sigue.high : cy + (foto ? foto.high : showroom ? 1.7 : [2.71, 1.52, 9, altitude][cam]) - back * grade,
      pisoCam(a, b) + (foto || showroom ? 0.3 : 1.1),
    ),
    p.z + (b - p.z) * arm,
  );
  const mirada = foto || showroom ? 0 : sigue ? sigue.look : cola ? -10 : cam === 3 ? altitude * 0.44 : 10;
  camera.lookAt(
    p.x + ms * mirada,
    cy + (sigue ? sigue.lookHigh : foto || showroom ? 0.7 : [1.88, cola ? 1.35 : 1.7, 0, 0][cam] + grade * (cola ? -10 : 10)),
    p.z - mc * mirada,
  );
  // Cabeceo y rolido de la carrocería respecto de la calle (la pendiente ya la sigue `grade`),
  // filtrados a ~0,15 s y topeados en 8°: la de persecución toma un 30 % (el auto se tiene que ver
  // ladearse y hundir la trompa, y el horizonte casi quieto no marea); la de adentro, 80 %.
  if (rigid && cam < 2) {
    const att = attitude(p),
      f = 1 - Math.exp(-dt * 7),
      rel = [att.pitch - Math.atan(grade), att.roll - Math.atan(clamp(slope(p.x, p.z, p.h + Math.PI / 2), -0.4, 0.4))];
    for (const i of [0, 1]) lean[i] += (clamp(rel[i], -0.14, 0.14) - lean[i]) * f;
    const k = cola ? 0 : cam === 1 ? 0.8 : 0.22;
    camera.rotateX(lean[0] * k);
    camera.rotateZ(lean[1] * k);
  }
  // Inercia de la cámara: va colgada del auto con un resorte, así que tiende a seguir con la velocidad que
  // traía. Al acelerar se atrasa, al frenar se acerca, y en un choque sigue de largo y vuelve.
  if (foto || showroom || dive || cam > 2 || !sway.v || Math.hypot(p.x - sway.x, p.z - sway.z) > 12) {
    if (!foto) Object.assign(sway, { d: [0, 0, 0], w: [0, 0, 0], v: [p.vx, p.rb?.V[1] || 0, p.vz] });
  } else if (dt > 0) {
    const v = [p.vx, p.rb && !p.drift ? p.rb.V[1] : 0, p.vz],
      [K, D, far] = cam === 1 ? [170, 21, 0.16] : [27, 8.2, 1.5],
      steps = Math.ceil(dt / 0.012),
      h = dt / steps;
    for (let j = 0; j < 3; j++) {
      sway.w[j] -= (v[j] - sway.v[j]) * (j === 1 ? 0.35 : 1);
      for (let i = 0; i < steps; i++) {
        sway.w[j] -= (K * sway.d[j] + D * sway.w[j]) * h;
        sway.d[j] += sway.w[j] * h;
      }
      // Tope blando: ni en el peor choque se mete en el auto.
      if (Math.abs(sway.d[j]) > far) sway.d[j] = Math.sign(sway.d[j]) * far;
      sway.v[j] = v[j];
    }
    camera.position.x += sway.d[0];
    camera.position.y += sway.d[1];
    camera.position.z += sway.d[2];
    camera.position.y = Math.max(camera.position.y, pisoCam(camera.position.x, camera.position.z) + 0.6);
  }
  // La de afuera no se mete en los edificios: al doblar en una esquina o dar marcha atrás contra una pared quedaba del otro
  // lado. El brazo se mide desde el auto hasta donde la dejó todo lo de arriba (camara.js).
  // Arriba de un puente (o en un bajo nivel) las paredes son las defensas de ese nivel: del otro lado puede haber un edificio.
  if ((cam === 0 || cam === 2) && !foto && !showroom && !dive) {
    const cx = camera.position.x,
      cz = camera.position.z,
      largo = Math.hypot(cx - p.x, cz - p.z),
      k = brazo(p.x, p.z, cx, cz, [
        ...world.obstacles(p.x, p.z, largo + 1, Math.abs(p.lift || 0) >= 1 ? p.lift : undefined).filter(esPared),
        ...altos(city.cars, p.x, p.z, largo + 1, p.lift || 0),
      ]);
    alcance = seguir(alcance, k, dt || 0.016);
    // Nunca del otro lado, ni mientras se acorta.
    alcance = Math.min(alcance, k + 0.06);
    if (alcance < 0.995) {
      const baja = Math.max(0.3, alcance);
      camera.position.set(p.x + (cx - p.x) * alcance, y + 1.5 + (camera.position.y - y - 1.5) * baja + (1 - baja) * 0.9, p.z + (cz - p.z) * alcance);
      camera.lookAt(p.x + ms * 10 * alcance, y + 1.1 + (sigue ? 0.18 : 0.7) * alcance, p.z - mc * 10 * alcance);
    }
    // Una loma o el borde de un corte entre la cámara y el auto: sube lo que haga falta. En un puente o un bajo nivel, no.
    const falta = Math.abs(p.lift || 0) > 0.3 ? 0 : asomar(y + 1.2, camera.position.y, (t) => world.height(p.x + (camera.position.x - p.x) * t, p.z + (camera.position.z - p.z) * t));
    subida += (falta - subida) * (1 - Math.exp(-(dt || 0.016) * (falta > subida ? 9 : 2)));
    if (subida > 0.02) {
      camera.position.y += subida;
      camera.rotateX(-Math.atan(subida / (largo * alcance + 5)));
    }
    const cielo = world.techo(camera.position.x, camera.position.z, p.lift || 0) - 0.25;
    if (camera.position.y > cielo) camera.position.y = cielo;
  } else {
    alcance = 1;
    subida = 0;
  }
  // Con el auto en el agua, la cámara no se hunde con él.
  if (p.mojado) camera.position.y = Math.max(camera.position.y, (world.aguaEn(camera.position.x, camera.position.z) ?? world.aguaEn(p.x, p.z) ?? { nivel: -1e9 }).nivel + 0.9);
  sway.x = p.x;
  sway.z = p.z;
  // Se inclina apenas hacia la curva y, muy rápido, tiembla unos milímetros.
  if (sigue && !dive) {
    camera.rotateZ(Math.cos(dorso) * sigue.rolido);
    camera.translateX(sigue.tiembla[0]);
    camera.translateY(sigue.tiembla[1]);
  }
  // Desde adentro: los ojos del que maneja, pegados a la carrocería (car.js).
  if (ojosAdentro()) car.userData.ojos(camera, orbit + (held.KeyX ? Math.PI * 0.82 : 0), step_);
  // Sacudida: la carga cada choque (impact); de la aérea no se ve.
  const jolt = shake.offset(dt);
  if (jolt && libre.shake && cam < 3) {
    camera.translateX(jolt.x);
    camera.translateY(jolt.y);
    camera.translateZ((jolt.z || 0) * (cam === 0 ? 1 : 0.2));
    camera.rotateZ(jolt.roll);
    camera.rotateX(jolt.pitch);
  }
  camera.fov = (sigue ? sigue.fov : (cam === 1 ? 67 : 60) + Math.min(speed * 0.27, 12)) + 5 * (p.rebufo || 0);
  const une = enlace.paso(step_, dive || showroom || garage.activa ? null : foto ? "foto" : cola ? "cola" : cam, { x: p.x, y, z: p.z, h: p.h }, { pos: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov }, { salto, aire: pisoCam(camera.position.x, camera.position.z) + 0.4 });
  if (une) {
    camera.position.fromArray(une.pos);
    camera.quaternion.fromArray(une.q);
    camera.fov = une.fov;
  }
  if (garage.activa) garage.camara(camera, orbit);
  else garage.enlazar(camera, showroom ? "garaje" : foto ? "foto" : dive ? "viaje" : cam, step_);
  // Sólo para las pruebas: globalThis.cenital = radio en metros pone la cámara mirando derecho
  // para abajo sobre el auto, con el norte arriba, para superponer el juego con la ortofoto.
  if (globalThis.cenital > 0) {
    const r = globalThis.cenital;
    camera.fov = 30;
    camera.near = 5;
    camera.position.set(p.x, y + r / Math.tan((15 * Math.PI) / 180), p.z);
    camera.up.set(0, 0, -1);
    camera.lookAt(p.x, y, p.z);
    camera.up.set(0, 1, 0);
    scene.fog.density = 0;
    world.cull(p.x, p.z, r * 2.5);
  }
  // Con un panel a la izquierda, el centro de la imagen se corre a lo que queda libre.
  const aside = garage.corrido(menu.live ? menu.corrido : 0, step_);
  if (aside) camera.setViewOffset(innerWidth, innerHeight, -aside / 2, 0, innerWidth, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();
  if (dive) plunge();
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  // Cuánta calle hay cerca: su alumbrado tapa las estrellas.
  if ((lucesEn -= step_) <= 0) {
    lucesEn = 2;
    if (!localidades && light.night > 0) {
      localidades = [];
      fetch("/rutas/lugares.json").then((r) => r.json()).then((l) => (localidades = l)).catch(() => {});
    }
    const q = dondeEstoy();
    lucesCerca = light.night > 0 ? luzDeCiudad(city.graph?.near?.(camera.position.x, camera.position.z, 260) || [], localidades?.length ? tamanoDeCiudad(localidades, q.lat, q.lon) : 0.6) : 0;
  }
  cieloNoche.cuadro(step_, { lugar: dondeEstoy(), hora: hour, night: light.night, ciudad: lucesCerca, clouds: skyUniforms.clouds.value, niebla: weather.state.fog, alto: renderer.domElement.height });
  // Subiendo y bajando no se rehace el perfil del horizonte por la altura (0,7 s en total): mirando para abajo no se ve.
  const skyline = dive && horizon.center,
    eyeAt = skyline?.[2];
  if (skyline) skyline[2] = camera.position.y;
  horizon.update(camera, ...world.ll(camera.position.x, camera.position.z), world); // world: teselas cargadas (relieve lejano, datos)
  if (skyline) skyline[2] = eyeAt;
  // Sombras: las cascadas siguen a la cámara. En alta se dibujan en cada cuadro; en baja sólo al
  // moverse 5 m o girar ~7° (entre medio la sombra queda bien, con la matriz de cuando se dibujó).
  // La cercana llega a 36 m con la cámara del capó; desde el aire, al suelo.
  const above = dive ? Math.max(20, camera.position.y - y) : altitude,
    aerial = cam === 3 || (dive && above > 30);
  sun.shadow.split = aerial ? above * 1.3 : cam === 2 ? 60 : 36;
  sun.shadow.camera.far = aerial ? above * 3.2 : G.sombra.lejos;
  camera.getWorldDirection(look);
  // En alta también se ahorra: el mapa de sombras duplica los draw calls (dos cascadas). Entero se dibuja
  // al moverse 3 m, al girar ~3° o cada seis cuadros (lo que se mueve solo: tránsito); la mitad cercana, donde está el
  // auto propio, en todos los que se lo ve moverse (post.js soloCerca).
  shadowTick = (shadowTick + 1) % 6;
  sun.shadow.soloCerca = false;
  if (
    (G.sombra.tiempo && shadowTick === 0) ||
    // En Baja, una vez por segundo: los árboles que llegan con la foto, con el auto quieto, quedaban sin sombra y aparecía de golpe al andar 5 m.
    ++shadowEdad > 60 ||
    world.district.shadowDirty ||
    Math.hypot(camera.position.x - shadowX, camera.position.z - shadowZ) > G.sombra.cada ||
    look.dot(shadowLook) < G.sombra.giro ||
    (garage.corte || cam) !== shadowCam
  ) {
    world.district.shadowDirty = false;
    shadowEdad = 0;
    shadowX = camera.position.x;
    shadowZ = camera.position.z;
    shadowLook.copy(look);
    shadowCam = garage.corte || cam;
    renderer.shadowMap.needsUpdate = true;
  } else if (cam === 1 ? G.sombra.tiempo && shadowTick === 3 : speed > 0.05 || showroom || garage.activa) {
    sun.shadow.soloCerca = true;
    renderer.shadowMap.needsUpdate = true;
  }
  if (light.night > 0 && now > lampsAt) {
    lampsAt = now + 500;
    nearLamps();
  }
  if (light.night > 0) nearCars();
  bounce.update(light.night);
  const lit = light.fog;
  knocked.update(dt);
  if (conGente) {
    const mas = [...gente.muebles, ...ciclistasDibujo.gente, ...lugarenos.gente, ...choques.gente, ...detencion.gente, ...pasajeros.gente, ...(control?.agente ? [control.agente] : [])];
    genteDibujo.update(mas.length ? [...gente.list, ...mas] : gente.list, ojos(), dt);
  }
  const solea = Math.min(1, light.sunIntensity / 3.5);
  effects.soplo = garage.activa ? [0, 0] : weather.soplo();
  effects.marcha = [p.vx || 0, p.vz || 0];
  effects.update(garage.activa ? step_ : dt, [0.03 + lit.r * 1.25, 0.03 + lit.g * 1.25, 0.03 + lit.b * 1.25], solea > 0.02 && !garage.activa ? { dir: light.dir, color: [light.sunColor.r * solea, light.sunColor.g * solea, light.sunColor.b * solea] } : null);
  effects.alumbra(G.rebote && bounce.lights, garage.activa ? 0.6 : light.night);
  nubes.cuadro(dt, { light, ajustes: G, clima, hora: hour, lugar: dondeEstoy(), ciudad: cieloNoche.u.ciudad.value });
  if (G.cine) {
    post.cine.adentro = !!garage.techo;
    post.cine.u.piso.value = y;
  }
  clima.cuadro(dt, { world, p, camera, light, hora: hour, detalle: G.detalle.chico < 0.7 ? 0.5 : G.detalle.chico < 1 ? 0.75 : 1, techo: !!garage.techo, alto: renderer.domElement.height, vel: rainVel.set(p.vx || 0, 0, p.vz || 0), libre: !fixed || asked.has("calor") });
  rain.update(dt, camera, garage.techo ? 0 : weather.falling || 0, rainVel.set((p.vx || 0) - clima.soplo[0] * 0.35, 0, (p.vz || 0) - clima.soplo[1] * 0.35), light);
  rainUniforms.rainTime.value += dt;
  sopla(dt, weather.state.viento * weather.racha);
  post.final.uniforms.rain.value = weather.falling > 0.15 && cam === 1 ? 1 : 0;
  // Desenfoque de movimiento: en la aérea y en la foto, no. El auto propio se ve en la de seguimiento y la panorámica.
  post.blurAmount = cam === 3 || foto || (dive && !dive.hold) || menu.live ? 0 : G.desenfoque;
  post.car = cam === 1 ? null : car;
  post.carFar = Math.hypot(camera.position.x - p.x, camera.position.z - p.z) + 3;
  post.final.uniforms.rainTime.value = rainUniforms.rainTime.value;
  post.final.uniforms.speed.value = speed;
  post.final.uniforms.ssr.value = garage.techo || !G.reflejos ? 0 : rainUniforms.wet.value;
  post.adentro(ojosAdentro() ? 1.8 : 0, camera);
  sombrasPie.update(!G.sol && light.night <= 0.5 && !dive, car, city.cars, camera.position);
  medidor(now);
  renderer.info.reset();
  autosCine.antes(camera, sun, light);
  draw();
  autosCine.cuadro(step_, p, { piso: y, headlight, fuera: [rain.mesh, effects.mesh], moja: weather.falling || 0, polvo, solo: garage.activa, lejos: cam === 3 || !!dive });
  espejos.cuadro(camera, { on: ojosAdentro(), fino: G.cine, fuera: [car, rain.mesh, effects.mesh] });
  drawn++;
  garage.dibujado();
  if (shoot) {
    // El lienzo se lee en el mismo cuadro en que se dibujó.
    shoot = false;
    $("view").toBlob((b) => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(b);
      link.download = `ruta-sur-${Date.now()}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    });
    $("flash").animate([{ opacity: 0.8 }, { opacity: 0 }], 350);
  }
  // El minimapa, más seguido que el resto del tablero: gira parejo. Subiendo o bajando no se ve.
  if (now > miniAt && !menu.live && !dive && !document.body.classList.contains("minimal")) {
    miniAt = now + 30;
    mini();
  }
  if (now > hud) {
    hud = now + 90;
    const enTaller = !garage.activa && enElLote(),
      accion = vida.hud?.accion;
    oculta("prompt", dialog.open || !!foto || !(enTaller || accion));
    pon("promptText", enTaller ? (enTaller.nombre ? "Entrar a " + enTaller.nombre : "Entrar al taller") : accion?.texto || "");
    const area = world.tile(p.x, p.z);
    // Con el menú abierto lo de atrás es fondo.
    if (menu.live) return;
    const near = area && Math.hypot(p.x - area.mx, p.z - area.mz) < 260;
    const site = world.station(p.x, p.z, 6);
    pon("place",
      world.station(p.x, p.z, 20)?.id === 2378599336
        ? "YPF · Colectora Este"
        : site
          ? [site.nombre || site.brand, site.street].filter(Boolean).join(" · ")
          : near
            ? "9 de Julio · Obelisco"
            : pistaEn(world, p.x, p.z)?.nombre || q.seg?.name || label);
    $("cityCredit").hidden =
      (!area?.neighborhood || area.overture) && !world.district.parts.size;
    $("overtureCredit").hidden = ![...world.tiles.values()].some(
      (t) => t.overture,
    );
    $("surveyCredit").hidden = !near;

    showRally($("rally"), rally?.hud ?? null);
    gates.update(rally, world, p);
    hitosVista.update(dt, world, camera);
    // Marcha y vueltas del motor de la caja automática (physics.js): la aguja va de ralentí a corte.
    const cambio = caja.tablero(p, speed),
      corta = p.spec?.cut || 6800,
      power = clamp(((p.rpm || 850) - DESDE) / (corta - DESDE), 0.03, 1);
    escala($("rpm"), corta);
    pon("gear", cambio.marcha);
    clase("gear", "sube", cambio.pide === "sube");
    clase("gear", "baja", cambio.pide === "baja");
    barra("rpm", power, "--power");
    pon("speed", Math.round(speed * 3.6));
    showHud(speed, power);
    autodromos.hud();
    pon("distance", (distance / 1000).toFixed(2).replace(".", ",") + " km");
    pon("coords", world
      .ll(p.x, p.z)
      .map((x) => x.toFixed(5) + "°")
      .join("  "));
    pon("surface",
      p.lift > 1
        ? "ELEVADA"
        : site
          ? site.taller
            ? "TALLER"
            : "ESTACIÓN"
          : road
            ? q.seg?.sett
              ? "ADOQUÍN"
              : playa === 2 || (!playa && q.seg?.concrete)
                ? "HORMIGÓN"
                : "ASFALTO"
            : "TIERRA");
  }
  sound.bajo = copilot.speaking;
  if (conGente) sound.gritos(gente.events.splice(0), camera);
  vuelos.update(dt, world, camera, sound);
  sound.update(dt, { lluvia: weather.falling, soplo: weather.state.viento * weather.racha, sirena: siren(), p, keys: held, q, road, estacion: road && !!world.station(p.x, p.z), cam, camera, city, world, ...hits, piso: stance, mojado: rainUniforms.wet.value });
}
const params = new URLSearchParams(location.search);
const start = Object.hasOwn(spots, params.get("destino"))
  ? params.get("destino")
  : "Buenos Aires";
if (
  params.has("lat") &&
  params.has("lon") &&
  Math.abs(+params.get("lat")) < 85 &&
  Math.abs(+params.get("lon")) <= 180
) {
  travel(+params.get("lat"), +params.get("lon"), "Destino libre").then(() => {
    // Si la zona no cargó (travel avisa "No se pudo cargar la zona"), todavía no hay auto.
    if (p && params.has("rumbo") && Number.isFinite(+params.get("rumbo")))
    {
      heading = p.h = (+params.get("rumbo") * Math.PI) / 180;
      // Con el rumbo pedido cambia cuál es su mano: se vuelve a ubicar.
      settle(spawnSeg, true);
    }
  });
} else if (params.has("estacion")) {
  fuelData.then((rows) => {
    const site = rows.find((r) => String(r.id) === params.get("estacion"));
    if (site) travel(...site.ll, site.brand + " · " + site.street);
    else travel(...spots[start], start);
  });
} else travel(...spots[start], start);
requestAnimationFrame(frame);
