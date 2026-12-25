import { comerciales, mallaPeatonal } from "../calles/peatonales.js";
import { tunel, comercio, ralea } from "../vegetacion/arboles-centro.js";
import { mascaraVerde, marcarMadero, arbolCasco, buildZone } from "../centro/centro-suelo.js";
import { anchoBus, angostarJuntoAlBus, busDatos, BusTesela, marcarBus, suelo as sueloBus } from "../calles/bus.js"; // Metrobús
import { dibujarBus, nocheBus } from "../calles/bus-vista.js";
import { fuelData, Forecourt, buildFuel } from "../barrios/fuel";
import { orientar } from "../barrios/forecourt.js";
import { placeWorkshop, buildWorkshop } from "../taller/taller.js";
import { pedir } from "./pedir.js";
import { rebaje, cortarVereda, enEntrada, rampaTaller, nivelEstacion, pisoEstacion } from "../calles/rampa.js";
import { gather, placeCostados, avoided, costadoSteps } from "../rutas/rutas-vida.js";
import { rural } from "../campo/rural.js"; // lo sembrado y lo construido del campo
import { pisos } from "../campo/pisos.js"; // senderos y plazas: ahí no crece nada solo
import { enPredio, ruralAt, sinInvernaderos } from "../campo/rural-datos.js";
import { Eolicos } from "../campo/eolicos.js";
import { hitosCerca, fueraDeHitos, conArboles, conFaroles } from "../hitos/hitos.js";
import { Pueblo, pueblosAt } from "../pueblos/pueblos.js";
import { pasosPista, pistaCerca } from "../modos/autodromo-pista.js";
import { aeropuertosCerca, juntos, pasosAeropuerto } from "../aeropuertos/aeropuerto.js";
import { placeTolls, juntar, emparejar, tapado, enPlaya, pisa, aplanar, MESA } from "../calles/peaje.js";
import { buildToll, pintarPlaya } from "../calles/peaje-dibujo.js";
// Peajes de OpenStreetMap (ODbL): [lat, lon, rumbo, mano única, nombre].
const peajes = fetch("/peajes.json")
  .then((r) => r.json())
  .then((d) => d.peajes)
  .catch(() => []);
import { CAJA, cajasDe } from "./cajas.js";
import { callesDeCapa, duenia } from "./duenia.js";
import { cargarTejido, ponerAlturas } from "./tejido.js";
import { cargarUsos, ponerUsos } from "./usos.js";
import { readHouses, clearApron, Neighborhood, mergeOsm, alignSteps, clipSteps, contains, refineSteps } from "../barrios/suburb.js";
import { gradeRoads, rise, deckAt, compatible, span, stretchAbutments } from "../calles/bridges.js";
import { baseAt, deckBase, withNeighbors, bankAt } from "../calles/rasante.js";
import { anclasDeBorde, entreBarrancas, PuentesGrandes } from "../calles/puentes-grandes.js";
import { viaEnPuente } from "../calles/puentes-tren.js";
import { Barrio } from "../barrios/barrio.js";
import { markQuintas, nearGate, lineOffset } from "../barrios/quinta.js";
import { enVilla, hogares, popularZones, villaHouses } from "../barrios/villa.js";
import { Vivo } from "../barrios/conurbano.js"; // grafitis, basura y vereda vivida (agente conurbano)
import { StreetFronts } from "../fotos/panorama.js";
import { footprints } from "./overture.js";
import { measuredTrees, verArboles } from "../vegetacion/foliage";
import { dibujo, radioCasas } from "../graficos/graficos.js";
import { biome, biomeOf, coverAt, loadBiomes, pick } from "../vegetacion/biomes.js";
import { campo } from "../campo/campo.js";
import { claros, completan, esMata, SECOS, soltarBosque } from "../vegetacion/bosque.js";
import { requestOrtho, measureSurfaces, applySides, shadeSlabs } from "./ortho.js";
import { osmDetails, applyPaving, applyLanes, matchLines, PAVING, semaforosCerca } from "./osm-details.js";
import { furnitureSteps } from "../calles/signals.js";
import { esquinas as pintarEsquinas, flechas, red as redDeEsquinas } from "../calles/pintura-calle.js";
import { girosDe } from "../calles/giros.js";
import { atarCruces } from "../calles/nudos.js";
import { contorno, ubicar } from "../calles/cabeza-cantero.js";
import { costadosDeCentro, esComercio, marcarCentro, suelta } from "../calles/costados.js";
import { juntasDe, zanjas } from "../calles/juntas.js";
import { aTramo, chapa, lleva, marcarCurvas } from "../calles/guardarrail.js";
import { zanja, zanjaDeTierra } from "../calles/cuneta-tierra.js";
import { bordeDeRuta } from "../calles/borde-ruta.js";
import { alBorde, bordeDelManto, colorCorrido, enElCampo, ladosComunes } from "../terreno/borde-manto.js";
import { coser } from "../terreno/costura-foto.js";
import { avisa, blando, MEZCLA_GLSL, ORDEN } from "../terreno/mezcla-suelo.js";
import { apagado as sinCalle, cuadra, CUNETA, cunetaDeCiudad, desgasteDeCiudad, hayBoca, codo, libre, llevaCuneta, pone as poneAsfalto, poneArco, reja, solera, tapa } from "../calles/asfalto-ciudad.js";
import { footbridges } from "../calles/footbridges.js";
import { streetSigns } from "../calles/streetnames.js";
// Estilos regionales (agente regiones): vereda y chapas según la región.
import { regional, enCABA } from "../barrios/regional.js";
import { loadTechos } from "./censo.js"; // techos por departamento
import { panos } from "../barrios/panos.js";
import { plazas, kiosks, gatehouses, gated, gatedAt, newsstands } from "../barrios/plaza.js";
import { parkedMotos } from "../vehiculos/motos.js";
import { repartir } from "../vehiculos/motos-lejos.js";
import { streetProps, poblado, perfil, BUMP, BADEN, BANDAS, lampGlass, lampGlassLed } from "../calles/furniture.js";
import { asfaltoAlLado, libreDeAsfalto, POZOS, RIPIO, noise2 } from "../fisica/surface.js";
import { railwaySteps } from "../calles/rail.js";
import { adentroDe, libres, manda, pedazos } from "../calles/piso-cruce.js";
import { acunar, bocas, cunaCerca, cunaEn, ensancharRamas, ensanche } from "../calles/bocina.js";
import { espera, ESPERAS, pideDem, sampleDemAcross } from "../terreno/dem.js";
import { centroDe, mezclaCentro, pesoCentro } from "../centro/centro.js";
import { pedregal, RELLENO } from "../terreno/agua.js";
import { salDeFoto, SALAR_GLSL } from "../terreno/agua-salar.js";
import { demTile, houses as gbaFootprints, shopsAt } from "./fondo.js";
import { drawnHeight, Relief, RELIEF_ON } from "../terreno/relieve.js";
import { grillaDeMalla, hundirEnCalles, mantoSteps } from "../vegetacion/manto.js";
import { AguaLejana, aguaDeTesela, pideOlas } from "../terreno/agua-vista.js";
import { pideCover, sampleClass } from "./cobertura.js";
import { streetDetails } from "./features";
import { carriageway, RURAL_WIDTHS, WIDTHS } from "../calles/carriageway.js";
import { campoDeCalles } from "../campo/campo-ruta.js";
import { District, addAtlas } from "../centro/district";
import { avenue } from "../centro/avenue";
import { Defensas, empalmar } from "../calles/defensas.js";
import { separarColectoras } from "../calles/colectoras.js";
import { anchosCorridos, cadenas, carrilesCorridos, pisoCorrido, veredasCorridas } from "../calles/continuidad.js";
import { porArriba } from "../calles/tuneles.js";
import { admitidos, angostar, boca, Huecos, LOSA, marcar, partir, trinchera } from "../calles/bajonivel.js";
import { materialMuro, murosSteps, tipoDeMuro } from "../terreno/muros.js";
import { montanaDeTesela } from "../terreno/montana-tesela.js";
import { coloresDe, NIEVE_GLSL, nieveUniforms, ponerNieve, RELIEVE_GLSL, ROCA_GLSL, uniformesDeRoca } from "../terreno/roca.js";
import { urbanidad, frente } from "../barrios/borde.js";
import { enlazar } from "../barrios/vecinas.js";
import { box } from "../fisica/collide.js";
import { Ground, Pavimento } from "../fisica/ground.js";
import { Anotador } from "../barrios/vidrios.js";
import { weathered } from "../barrios/walls.js";
import { aPie, baldosa, cerrarFrentes } from "../barrios/linea.js";
import { canteros } from "../calles/cantero.js";
import { nightUniforms, LAMP_GLSL, floorLamps, lampLed, regionUniforms, grassTint } from "../cielo/daylight.js";
import { rainUniforms, WET_GLSL } from "../cielo/rain.js";
import { pasto } from "../graficos/cine-pasto.js"; // Ultra
import { conCine } from "../graficos/cine.js";
import { ruidoGLSL } from "../graficos/ruido-glsl.js";
import { calleCine, pinturaCine, terrenoCine } from "../graficos/cine-suelo.js"; // Ultra
import { roadsideData, roadsideSteps } from "../rutas/roadside.js";
import { arrastre, bordeGastado, detalleDeRutas, huellaDeRuta, materialBorde, nivelInicial, prepararRutas, rutasDetalle, sobreAsfalto } from "../rutas/rutas-detalle.js";
import { ladoMixto, noPasar } from "../rutas/rutas-detalle-plan.js";
import * as T from "three";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import earcut from "earcut";
import { closest, clamp } from "../fisica/physics.js";
import { tonos } from "../calles/tono-asfalto.js";
import { cunas } from "../calles/cunas.js";
import { findRoundabouts } from "../calles/roundabout.js";
import { Cercanas, flatNormals } from "../graficos/instancing.js";
import { subeDeAPoco } from "../graficos/soltar.js";
import { partirSueloPasos } from "../graficos/suelo-partes.js";
import { desencimarPasos, fueraDeLugar } from "./desencimar.js"; // dos plantas en el mismo lugar
import { muellesDe, sueloCon } from "../barrios/muelles.js"; // edificios sobre el agua
import { sinCopas } from "./copas.js"; // árboles tomados por edificios
import { contencion } from "../terreno/contencion.js"; // muros donde la vereda termina en un talud
import { Gate, Turns, distinct, newTextures, task, pace, llegada, ritmo } from "../graficos/prepare.js";
const N = 16384,
  pi = Math.PI;
// Milisegundos por cuadro para armar celdas de barrio y casas (World.cull). Con 4 ms, a 60 cuadros
// por segundo queda lugar para el resto; lo que está a menos de 140-150 m se arma igual.
const BUILD_MS = 4;
// Milisegundos de armado de calzadas (pave) entre pausa y pausa.
const NADA = [];
const cajaDe = (ring) => ring.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
const PAVE_MS = 8;
// Pausa entre etapas del armado de una tesela (World.load): deja pasar un cuadro y sigue. El armado
// de una tesela eran 1 a 4 s seguidos sin dibujar (cuadros congelados al manejar); partido en ocho
// etapas, cada una es un cuadro largo pero el juego sigue andando. Sin cuadros (pestaña oculta),
// sigue a los 50 ms. Lo que se arma es lo mismo: cada tesela tiene su propio azar y nada de lo que
// usa cambia en el medio.
// Lo medido en los costados de las calles cerca de un punto (para la consola: sidesAt(lat, lon)).
// Afuera de `load` a propósito: una función armada adentro retiene todo el armado de la tesela.
function sidesNear(roads, ll) {
  return (lat, lon, radius = 40) =>
    roads
      .map((r) => {
        const [a, b] = ll((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
        // walk: dónde puso vereda pave (sideWalk); facing: el costado que da a una autopista; verge: pasto medido.
        // quinta / density: calle de quinta de cada lado y casas por hectárea (quinta.js; -1 con galpones).
        return { lat: a, lon: b, kind: r[5], w: r[4], sides: r.sides, oneway: r.oneway, island: r.island, walk: r.walk, dirt: r.dirt, facing: r.facing, verge: r.verge, quinta: r.quinta, density: r.density };
      })
      .filter((o) => Math.hypot((o.lat - lat) * 111000, (o.lon - lon) * 92000) < radius);
}
const sidesOfWorld = (lat, lon, radius) =>
  [...(globalThis.__world?.tiles.values() || [])].flatMap((t) => t.sidesAt?.(lat, lon, radius) || []);
// Con turno (prepare.js): si hay varias teselas armándose, los pasos largos no caen en el mismo cuadro.
const turns = (globalThis.__turns = new Turns());
const breathe = (retoque) => turns.wait(retoque);
// pause: deja pasar un cuadro. relax: entre dos cosas que pueden ser largas; pausa sólo si ya pasaron PAVE_MS desde
// la última. Un par por carga.
function pauses(retoque = false) {
  let since = performance.now();
  const pause = async () => {
    await breathe(retoque);
    since = performance.now();
  };
  return { pause, relax: () => (performance.now() - since > PAVE_MS ? pause() : null) };
}
// Las de la carga del viaje, detrás del cartel: no se espera un cuadro (con SwiftShader cada uno es casi un segundo),
// sólo se suelta el hilo cada PAVE_MS. Sin esto todo el armado era un solo cuadro de 4 a 7 s con la página dura.
function firstPauses() {
  let since = performance.now();
  const relax = async () => {
    if (performance.now() - since <= PAVE_MS) return;
    await task();
    since = performance.now();
  };
  return { pause: relax, relax };
}
// Los árboles de a una celda de 256 m, con pausas: con la foto eran 0,2 a 0,3 s de un tirón. `measuredTrees` agrupa
// así y va celda por celda en el orden en que aparecen, así que en partes da lo mismo (y gasta el azar igual).
async function treesSoft(group, trees, height, rand, ll, rest) {
  const cells = new Map(),
    out = [];
  for (const t of trees) {
    const key = Math.floor(t.x / 256) + "," + Math.floor(t.z / 256);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  for (const list of cells.values()) {
    out.push(...measuredTrees(group, list, height, rand, ll));
    await rest();
  }
  return out;
}
// Corre un generador de relieve.js (fromLayersSteps, meshSteps) con una pausa cada PAVE_MS, como
// `pave` (rendimiento: eran tareas de hasta 1 s por tesela). Devuelve el resultado y el tiempo en
// pausa, que no cuenta en relief.stats.ms. Mira el reloj en cada paso: lo miraba cada 8, contando con que fueran de décimas de ms, y las
// cuadras de cerrarFrentes son de varios: ocho juntas pasaban de un segundo con la PC cargada.
export async function stepped(steps, wait) {
  let r,
    paused = 0,
    until = performance.now() + PAVE_MS;
  while (!(r = steps.next()).done)
    if (performance.now() > until) {
      const t = performance.now();
      await wait();
      until = performance.now() + PAVE_MS;
      paused += until - PAVE_MS - t;
    }
  return { value: r.value, paused };
}
export const project = (lat, lon) => [
  ((lon + 180) * N) / 360,
  ((1 - Math.asinh(Math.tan((lat * pi) / 180)) / pi) * N) / 2,
];
const widths = WIDTHS;
// Calles de tierra (mapa, tanda 9): en la foto de Horacio Quiroga en Escobar la de quinta tiene 4,5 a 5 m y en el
// juego salía de 7 a 8 (el ancho de la minor asfaltada). Las teselas del mapa base no traen el `width` de OSM: va
// por clase. Con carriles en OSM (r.lanes) manda carriageway.js.
const DIRT_WIDTHS = { minor: 5, tertiary: 6, secondary: 6.5 };
const dirtWidth = (r) => (r.dirt && !(r.lanes > 0) && DIRT_WIDTHS[r[5]]) || null;
let template;
const request = (url) => pedir(url);
async function bitmap(url) {
  return createImageBitmap(await (await request(url)).blob());
}
// Cuánto de planta hay según la cobertura del satélite, en 256 × 256 y suavizado (los píxeles son de 10 m).
const PLANTA = { 10: 1, 20: 0.85, 30: 1, 40: 0.75, 90: 1, 95: 1, 100: 0.5 };
// Manchas de unos 23 m, en el canal verde: calcularlas en el sombreador costaba 1 ms de placa.
const azar = (i, j) => {
  const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
// Para una tesela de N × N puntos: el azar de cada nudo, una vez (son unos 90 × 90 y se pedían 260.000: 0,2 s de un tirón).
function manchas(x0, y0, x1, y1) {
  const I = Math.floor(x0) - 1, J = Math.floor(y0) - 1, W = Math.floor(x1) + 3 - I, H = Math.floor(y1) + 3 - J, A = new Float64Array(W * H),
    s = (f) => f * f * (3 - 2 * f);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) A[j * W + i] = azar(I + i, J + j);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j), k = (j - J) * W + i - I;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + W] * (1 - u) + A[k + W + 1] * u) * v;
  };
}
const sinVegeta = new T.DataTexture(new Uint8Array(4), 1, 1);
sinVegeta.needsUpdate = true;
function texturaVegeta({ classes, n }, X, Z, S, plazas) {
  const N = 256,
    paso = n / N,
    a = new Float32Array(N * N),
    d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = PLANTA[classes[y * paso * n + x * paso]] ?? 0;
  // Al lado de una autopista el satélite da "construido" también al pasto de la banquina y del cantero (píxeles mezclados): lo construido con
  // plantas alrededor (unos 45 m) cuenta como planta. La foto decide igual: sólo cambia lo gris del terreno, nunca una calle ni una vereda.
  const W = N + 1,
    I = new Float64Array(W * W),
    R = 6;
  for (let y = 0; y < N; y++) for (let x = 0, f = 0; x < N; x++) (f += a[y * N + x]), (I[(y + 1) * W + x + 1] = I[y * W + x + 1] + f);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (classes[y * paso * n + x * paso] !== 50) continue;
      const x0 = Math.max(0, x - R), x1 = Math.min(N, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(N, y + R + 1),
        k = Math.min(1, Math.max(0, ((I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)) - 0.12) / 0.2));
      a[y * N + x] = 0.9 * k;
    }
  const mancha = manchas(X / 23, Z / 23, (X + S) / 23, (Z + S) / 23);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += a[Math.min(N - 1, Math.max(0, y + v)) * N + Math.min(N - 1, Math.max(0, x + u))];
      d[(y * N + x) * 4] = (s / 9) * 255;
      d[(y * N + x) * 4 + 1] = mancha((X + ((x + 0.5) * S) / N) / 23, (Z + ((y + 0.5) * S) / N) / 23) * 255;
      d[(y * N + x) * 4 + 2] = plazas ? plazas[y * N + x] : 255; // centro-suelo.js
    }
  const t = new T.DataTexture(d, N, N);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// Textura del suelo con la foto (Sentinel o la ortofoto del IGN), las dos ImageBitmap con el norte arriba.
// WebGL sube un ImageBitmap sin darlo vuelta (UNPACK_FLIP_Y no corre para ImageBitmap y three ni lo
// pide) y la malla del terreno tiene v = 1 al norte: sin la vuelta la foto quedaba espejada norte-sur
// en todo el país (datos, tanda 7: el pinar de Cariló salía con manchas celestes, que eran lo claro
// del otro lado de la tesela). Se da vuelta en la uv, no en la imagen:
// el análisis de la ortofoto (ortho.worker.js) lee la imagen con la fila 0 al norte.
function groundTexture(image, anisotropy) {
  const tex = new T.Texture(image);
  tex.repeat.set(1, -1);
  tex.offset.set(0, 1);
  tex.needsUpdate = true;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}
function wall() {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = ctx.canvas.height = 256;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = i * 64,
        y = j * 64;
      ctx.fillStyle = "#acaaa4";
      ctx.fillRect(x, y, 64, 3);
      ctx.fillStyle = "#696969";
      ctx.fillRect(x + 10, y + 9, 44, 40);
      ctx.fillStyle = ["#60768b", "#415264", "#8b9aa1", "#495968"][
        (j * i + i + j * j) % 4
      ];
      ctx.fillRect(x + 12, y + 13, 40, 35);
      ctx.fillStyle = "#d9d7d1";
      ctx.fillRect(x + 31, y + 13, 2, 35);
      ctx.fillRect(x + 7, y + 49, 50, 4);
    }
  const t = new T.CanvasTexture(ctx.canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Las aberturas de `wall`, para el relieve y los vidrios de Ultra (vidrios.js).
function huecosWall() {
  const a = new Anotador(256, 256),
    c = document.createElement("canvas");
  a.repite = true;
  c.width = c.height = 128;
  c.getContext("2d").drawImage(facade.map.image, 0, 0, 128, 128);
  for (let k = 0; k < 16; k++) {
    const x = (k & 3) * 64,
      y = (k >> 2) * 64;
    a.hueco(x + 12, y + 13, 40, 35);
    a.vidrio(x + 12, y + 13, 40, 35);
    a.tapa(x + 31, y + 13, 2, 35, "#d9d7d1");
  }
  return a.texturas(c);
}
const common = { vertexColors: true, side: T.DoubleSide };
const facade = weathered(new T.MeshLambertMaterial({ ...common, map: wall(), userData: { huecos: huecosWall } }), { pisos: 4, modulo: 4, alto: [5, 24] });
// floorLamps (gráficos): de noche, el charco de las luminarias en lo que mira para arriba.
const flat = floorLamps(new T.MeshLambertMaterial(common));
// Pintura de la calle (líneas, sendas, flechas). Era MeshBasic, sin luz: la doble amarilla se veía
// igual de clara a la sombra de los árboles que al sol (c38). Ahora recibe sol y sombra.
// Y la de las luminarias (floorLamps): de noche las líneas salían negras sobre el asfalto iluminado.
const pavement = new T.MeshLambertMaterial({
  ...common,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
});
function surface(name) {
  const tex = new T.TextureLoader().load("/nueve/" + name);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
const paving = surface("asphalt.jpg");
const lawn = surface("grass.jpg");
// Asfalto claro y gastado (asphalt_04 de Poly Haven, CC0) con su normal (R, G) y aspereza (B) en
// public/tex/: el asphalt_02 de antes era casi negro y en las fotos (co1, c38) la calle es gris claro.
function texture(path, srgb = true) {
  const tex = new T.TextureLoader().load(path);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
const asphaltColor = texture("/tex/asfalto.jpg"),
  asphaltNormal = texture("/tex/asfalto_nr.jpg", false),
  // Baldosas de vereda (concrete_tiles de Poly Haven, CC0): 8 × 8 losetas en la textura.
  tiles = texture("/tex/baldosa.jpg");
const backdrop = new T.MeshLambertMaterial({
  ...common,
  map: wall(),
  userData: { huecos: huecosWall },
});
weathered(backdrop, { pisos: 4, modulo: 4, alto: [5, 24] });
function atlasGround(shader) {
  shader.vertexShader =
    "varying vec2 atlasPos;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n atlasPos=position.xz;",
    );
  shader.fragmentShader =
    "varying vec2 atlasPos;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n diffuseColor.rgb*=districtLight(atlasPos,0.);",
    );
  addAtlas(shader);
}
// Pintura gastada (tanda 16): en las fotos (Córdoba, Mendoza, Palermo, las sierras) las líneas están comidas por las
// ruedas y se ve el asfalto; las del juego eran blanco liso. Saltaduras chicas de cerca y tramos enteros más lavados.
const wornPaint = (shader) => {
  atlasGround(shader);
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", `${ruidoGLSL("paintN")}
void main() {`)
    .replace("#include <color_fragment>", `#include <color_fragment>
 { float far=smoothstep(12.,45.,length(cameraPosition.xz-atlasPos));
   float zone=paintN(atlasPos/9.)*.6+paintN(atlasPos/2.7+40.)*.4;
   float chip=paintN(atlasPos*9.)*.55+paintN(atlasPos*31.)*.45;
   float worn=mix(smoothstep(.74-.3*zone,.86-.3*zone,chip)*.8,.1+.3*zone,far);
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.85,.82),vec3(.2,.19,.18),worn); }`);
};
// floorLamps después: envuelve lo que haya, y puesto antes esta línea lo pisaba (las líneas seguían negras).
pavement.onBeforeCompile = wornPaint;
floorLamps(pavement);
conCine(pavement, pinturaCine, "pintura");
const roadMat = new T.MeshLambertMaterial({
  ...common,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
});
roadMat.onBeforeCompile = (shader) => {
  shader.uniforms.paving = { value: paving };
  shader.uniforms.lawn = { value: lawn };
  shader.uniforms.asphaltColor = { value: asphaltColor };
  shader.uniforms.asphaltNormal = { value: asphaltNormal };
  shader.uniforms.tiles = { value: tiles };
  Object.assign(shader.uniforms, nightUniforms, rainUniforms, regionUniforms, nieveUniforms);
  shader.vertexShader =
    // centroid: con suavizado, en el borde lejano de una calle el valor se calculaba fuera del triángulo, a metros o a infinito, y salían píxeles
    // inválidos (rayitas negras con halo blanco en el horizonte).
    "centroid varying vec2 worldXZ; centroid varying vec2 roadUV; centroid varying float roadY;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n worldXZ=position.xz; roadUV=uv; roadY=position.y;",
    );
  shader.fragmentShader =
    `uniform sampler2D paving, lawn, asphaltColor, asphaltNormal, tiles; centroid varying vec2 worldXZ; centroid varying vec2 roadUV;
 centroid varying float roadY; uniform vec4 grassRegion; uniform float ripioK; uniform vec3 rocaO;${LAMP_GLSL}${WET_GLSL}${NIEVE_GLSL}
 float roadHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
 ${ruidoGLSL("roadNoise")}
${MEZCLA_GLSL}` +
    shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
 // Relieve del asfalto (normal de la textura) en un marco horizontal: las calles son casi planas.
 if(roadBump.z>0.){
   vec3 tx=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz);
   tx=normalize(tx-normal*dot(tx,normal));
   vec3 bt=cross(normal,tx);
   normal=normalize(normal+(tx*roadBump.x-bt*roadBump.y)*roadBump.z);
 }`,
    ).replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 #ifdef MEZCLA
 // Como no escribe profundidad, detrás de una lomada se le veía la cara de abajo, negra: lo que se mira desde abajo no va.
 // Con las derivadas y no con la normal: hay tiras con los triángulos al revés.
 if((vec4(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)),0.)*viewMatrix).y<0.) discard;
 #endif
 #ifdef DESHILACHA
 if(roadUV.y<-6.&&roadUV.x>0.){ diffuseColor.a=mezclaSuelo(worldXZ,(1.-roadUV.x)*9.,9.,altoPasto(lawn,worldXZ*.29)); if(diffuseColor.a<.02) discard; }
 #endif
 vec2 uv0=worldXZ/7.;
 vec3 d=diffuseColor.rgb;${bordeDeRuta}
 vec3 roadBump=vec3(0.);
 float grainAmt=.39;
 // Cara vertical (el frente del cordón): con las coordenadas del piso cada grano era una raya de arriba abajo.
 vec3 nMundo=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
 bool canto=abs(nMundo.y)<.5;
 vec2 enCara=canto?vec2(dot(worldXZ,normalize(vec2(nMundo.z,-nMundo.x)+1e-5)),roadY):worldXZ;
 if(roadUV.y>150.){
   // Adoquín de granito: hileras de 14 cm a lo largo, piedras de 23 cm de ancho trabadas, cada una
   // con su tono y el borde gastado. Las juntas se esfuman con la distancia.
   vec2 m=vec2(roadUV.x,roadUV.y-200.);
   float row=floor(m.x/.14);
   vec2 q=vec2(m.x/.14,m.y/.23+.5*mod(row,2.)),cell=floor(q),f=fract(q);
   float tone=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
   vec2 gap=min(f,1.-f)*vec2(.14,.23);
   float aa=max(max(fwidth(m.x),fwidth(m.y)),.002),edge=min(gap.x,gap.y);
   float fade=clamp(.012/aa,0.,1.);
   float joint=(1.-smoothstep(.007,.007+aa*1.5,edge))*fade;
   float grain=dot(texture2D(paving,uv0*1.3).rgb,vec3(.333));
   float blot=dot(texture2D(paving,worldXZ/23.).rgb,vec3(.333));
   vec3 c=d*mix(1.,.8+tone*.36,fade)*(.86+grain*.28)*(.84+blot*.34)*(1.+.08*fade*smoothstep(0.,.035,edge));
   diffuseColor.rgb=mix(c,c*.42,joint);
 }else if(roadUV.y>50.){
   // Hormigón: losas de 4 m a lo largo y 3,6 m de ancho desde el eje, cada una con su tono, y
   // juntas selladas de ~2,5 cm que se esfuman con la distancia en vez de titilar.
   vec2 m=vec2(roadUV.x,roadUV.y-100.);
   vec2 q=m/vec2(4.,3.6),cell=floor(q),f=fract(q);
   float slab=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
   vec2 gap=min(f,1.-f)*vec2(4.,3.6);
   vec2 aa=max(fwidth(m),vec2(.004));
   vec2 line=(1.-smoothstep(vec2(.012),.012+aa*1.5,gap))*min(vec2(1.),.025/aa);
   float grain=dot(texture2D(paving,uv0*.8).rgb,vec3(.333));
   float blot=dot(texture2D(paving,worldXZ/37.).rgb,vec3(.333));
   vec3 c=d*(.9+slab*.16)*(.84+grain*.38)*(.86+blot*.32);
   // El ruido fino de abajo, sobre la losa clara y lisa, hacía una trama de tela con arcos (Puente del Inca): el grano sale de las piedritas
   // del asfalto a dos escalas giradas, con manchas de uso y el gris del rodado a los costados del eje de cada carril.
   vec3 pied=mix(texture2D(asphaltColor,worldXZ/2.3).rgb,texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/6.1).rgb,.5);
   c*=(.8+.2*clamp(dot(pied,vec3(.333))/.227,.2,2.))*(.9+.2*roadNoise(worldXZ/3.1))*(.93+.14*roadNoise(mat2(.8,-.6,.6,.8)*worldXZ/11.));
   float carril=abs(abs(m.y)-1.8);
   c*=1.-.1*exp(-pow((carril-.8)/.32,2.))*step(abs(m.y),3.7);
   grainAmt=.06;
   diffuseColor.rgb=mix(c,c*.5,max(line.x,line.y));
 }else if(d.g>d.r*1.2&&d.g>d.b*1.4&&abs(roadUV.y+12.5)>1.5){
   // (La zanja de una calle de tierra, uv.y de -12 a -13, tiene su rama más abajo: con la banquina verde caía acá y no se mezclaba nunca.)
   // Pasto con variación (gráficos): manchas secas color paja de 10 a 30 m, como el pasto de
   // banquina de las fotos, y matas sin cortar más oscuras y ásperas (textura más grande).
   // grassRegion (tanda 16): el pasto de la banquina y el talud, del color de la región (paja en las sierras).
   // De lejos, el color medio de la textura (sesgo hacia los mips chicos) con manchas de ruido: repetida cada 11 m era un mosaico.
   float lejosK=smoothstep(18.,100.,length(vViewPosition));
   vec3 g=texture2D(lawn,uv0*.65,5.*lejosK).rgb*vec3(.64,.94,.61)*mix(1.,.72+.3*roadNoise(worldXZ/8.+3.)+.26*roadNoise(worldXZ/1.4),lejosK);
   g*=grassRegion.rgb*.76; // .76: la banquina salía lima clara al lado del pasto de la foto aérea (Luján, Copina)
   g=mix(g,vec3(1.08,1.,.68)*dot(g,vec3(.3,.59,.11)),grassRegion.w*2.5); // paja: sin los naranjas de la textura
   float dry=smoothstep(.5-grassRegion.w,.78,roadNoise(worldXZ/23.)*.65+roadNoise(worldXZ/6.+17.)*.35);
   float tall=smoothstep(.58,.82,roadNoise(worldXZ/11.+31.));
   g=mix(g,vec3(.62,.53,.32)*dot(g,vec3(.3,.59,.11))*2.,dry*.7);
   g*=mix(1.,.55+.8*dot(texture2D(lawn,uv0*.23+.3,5.*lejosK).rgb,vec3(.333)),tall);
   // Talud (más de ~20° de pendiente: 1:1,7 da 30°): de frente al sol la textura del césped salía clara, amarilla y con un
   // grano que parecía piedra (Gral. Paz). Verde más parejo y apagado, con menos de lo seco.
   float bank=1.-smoothstep(.86,.95,abs(normalize((vec4(vNormal,0.)*viewMatrix).xyz).y));
   vec3 even=vec3(.15,.2,.075)*grassRegion.rgb*(.75+1.1*dot(g,vec3(.3,.59,.11)))*(.85+.3*roadNoise(worldXZ/3.1));
   g=mix(g,even*mix(vec3(1.),vec3(1.12,1.,.85),dry),bank*.75);
   if(costado>0.) g=mix(tierraCostado,g,pastoCostado);
   diffuseColor.rgb=g;
 ${zanjaDeTierra}}else if(d.b>d.r && d.r<.09){
   // Asfalto gastado: la textura a 4 m y otra vez a 11 m girada (para que no se note la
   // repetición), manchas grandes, parches de bacheo más oscuros y lisos con su junta de brea,
   // y el relieve de la textura, que se pierde con la distancia.
   vec2 ua=worldXZ/4.,ub=mat2(.8,-.6,.6,.8)*worldXZ/11.;
   vec3 tex=mix(texture2D(asphaltColor,ua).rgb,texture2D(asphaltColor,ub).rgb,.35);
   float big=roadNoise(worldXZ/19.)*.6+roadNoise(worldXZ/5.3)*.4;
   // Parches de bacheo: los pone pave (world.js, patches) como rectángulos a lo largo del carril, con este color marca
   // más oscuro. Antes salían de un ruido y eran óvalos y lazos de brea en medio de la autopista (Gral. Paz, Córdoba).
   float patchM=1.-smoothstep(.04,.045,d.r);
   vec3 c=tex*(.78+.32*big);
   c=mix(c,c*vec3(.8,.8,.81),patchM);
   c*=1.-.28*(1.-smoothstep(.012,.02,d.r)); // la junta de brea
   if(roadUV.y>10.){${huellaDeRuta}}${desgasteDeCiudad}
   // Brillo medido contra la foto c38: el asfalto al sol da ~165 sRGB, gris apenas cálido. Más cálido (tanda 16; era
   // .71,.75,.81): en los pares de seis ciudades el del juego daba b* -1 al sol y -5 a la sombra; las fotos, +2 a +9.
   diffuseColor.rgb=mix(vec3(d.g*2.2),c,.85)*vec3(.785,.775,.74);
   diffuseColor.rgb*=1.-.62*clamp((d.b-.082)/.048,0.,1.); // ruta de campo: ASFALTO, más abajo
   vec3 nr=texture2D(asphaltNormal,ua).rgb;
   // La textura ya trae el grano: el ruido de abajo, más suave (de cerca parecía lija).
   grainAmt=.12;
   roadBump=vec3(nr.xy*2.-1.,(1.-patchM*.6)*.55*(1.-smoothstep(8.,40.,length(cameraPosition.xz-worldXZ))));
${cunetaDeCiudad}
 }else if(d.r>.2 && d.r<d.b*1.4 && abs((vec4(vNormal,0.)*viewMatrix).y)>.9*length(vNormal)){
   // Vereda: la baldosa de 40 cm (la textura son 8 × 8 a 3,2 m) en luminancia sobre el color de
   // la vereda, para que sigan valiendo los tonos medidos; las juntas se esfuman lejos.
   vec3 t=texture2D(tiles,worldXZ/3.2).rgb;
   float l=dot(t,vec3(.333))/.1;
   // (Gráficos, tanda 4) La vereda ancha de Mendoza salía casi blanca y lisa (211 de brillo al sol):
   // el color regional (~0,43 lineal) es claro para cemento al sol y la baldosa se borraba entera a
   // 45 m. Ahora un 14 % más oscura, la baldosa se esfuma sólo hasta un 40 % y más lejos, y manchas
   // grandes de uso como en el asfalto.
   float far=smoothstep(20.,90.,length(cameraPosition.xz-worldXZ))*.6;
   float blot=dot(texture2D(paving,worldXZ/17.).rgb,vec3(.333));
   // (paving es sRGB: su media lineal es ~0,1.)
   // (Tanda 16) .66 y apenas cálida: en Palermo, Bariloche y Mar del Plata seguía casi blanca al lado del asfalto.
   diffuseColor.rgb=d*vec3(.6,.58,.54)*mix(mix(1.,l,.7),1.,far)*mix(1.,blot/.1,.3);
 }else if(canto && d.r>.2){
   // Cemento del cordón (o su pintura): manchas de uso, algo más oscuro contra la calzada.
   diffuseColor.rgb=d*1.22*(.86+.2*roadNoise(vec2(enCara.x/1.9,3.))+.1*roadNoise(enCara*vec2(9.,14.)));
   grainAmt=.1;
 }else if(d.r>d.b*1.6 && d.r>.15){
   // Tierra: el grano del asfalto, más grueso, sobre el color de la calle; huellas más lisas y claras.
   float grain=dot(texture2D(paving,uv0*.55).rgb,vec3(.333));
   float blot=dot(texture2D(paving,worldXZ/61.).rgb,vec3(.333));
   // El grano sale de la textura del asfalto (piedritas) a dos escalas: el ruido de abajo, a esta altura, hacía
   // una trama de tela en las banquinas (RN 7 en Junín).
   vec3 grit=mix(texture2D(asphaltColor,worldXZ/2.7).rgb,texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/7.3).rgb,.45);
   diffuseColor.rgb=d*(.74+grain*.75)*(.78+blot*.9)*(.55+clamp(dot(grit,vec3(.333))/.227,.3,1.8)*.45)*(.85+.3*roadNoise(worldXZ/2.3));
   grainAmt=.1;
   if(roadUV.y>.5){
     // Banquina de ruta (roadside.js): del asfalto (1) hacia afuera (2) la va tapando el pasto, a manchones.
     float w=roadUV.y-1.+(roadNoise(worldXZ/1.7)-.5)*.7+(roadNoise(worldXZ/.45+9.)-.5)*.45;
     vec3 weed=texture2D(lawn,uv0*.65).rgb*vec3(.35,.45,.27)*grassRegion.rgb; // igual en borde-ruta.js; con .45,.6,.34 salía lima al lado del césped
     weed=mix(weed,vec3(1.16,.99,.5)*dot(weed,vec3(.3,.59,.11)),grassRegion.w*2.5); // oliva: con más azul tiraba a frío al lado de lo pajizo (RN 2)
     float pisado=0.;
     #ifdef RUTA_HUELLA
     // Las huellas de los que bajan a la banquina: dos rastros pelados y más oscuros, que van y vienen.
     float rastro=roadUV.y+(roadNoise(worldXZ/19.)-.5)*.16;
     pisado=max(exp(-pow((rastro-1.26)/.055,2.)),exp(-pow((rastro-1.8)/.055,2.)))*smoothstep(.3,.6,roadNoise(worldXZ/37.+3.));
     diffuseColor.rgb*=1.-.2*pisado;
     #endif
     if(ripioK>.5){
       // Ripio: las piedritas de la textura del asfalto, agrandadas y contrastadas, a dos escalas giradas (con celdas parecía adoquín). El pasto
       // tapaba la banquina también en la estepa y el monte, donde en las fotos es toda de piedra (RN 25, RN 40, RN 143).
       float lejosR=smoothstep(10.,45.,length(cameraPosition.xz-worldXZ));
       float fina=dot(texture2D(asphaltColor,worldXZ/1.7).rgb,vec3(.333))/.227,gruesa=dot(texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/.83+.3).rgb,vec3(.333))/.227;
       float t=(fina-1.)*.75+(gruesa-1.)*.6+(roadNoise(worldXZ*9.)-.5)*.35+(roadNoise(mat2(.6,.8,-.8,.6)*worldXZ*21.)-.5)*.4;
       diffuseColor.rgb*=clamp(1.+t*mix(1.,.25,lejosR),.35,1.7)*(.84+.3*roadNoise(worldXZ/.9))*mix(vec3(1.02,.99,.96),vec3(.97,1.,1.04),roadNoise(worldXZ*5.));
       w-=.42;
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,weed,smoothstep(.45,.8,w)*.85*(1.-.75*pisado));
   }
 }
 // Nieve del mes (roca.js) en el pasto, la cuneta y, desde afuera hacia el asfalto, a manchones en la banquina.
 { float verde=step(max(d.r,d.b)*1.02,d.g),banq=step(.5,roadUV.y)*step(roadUV.y,2.01)*step(d.b*1.15,d.r)*(1.-verde);
   float nk=max(verde,max(step(roadUV.y,-.5)*step(-1.5,roadUV.y),banq*smoothstep(-.1,.75,roadUV.y-1.+(roadNoise(worldXZ/1.3)-.5)*.8)));
   if(nk>0.){ vec3 nd=vec3(length(cameraPosition.xz-worldXZ)*.0012); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.53,.59),nk*nieveK(vec3(worldXZ.x,roadY,worldXZ.y)+rocaO,vec3(0.,1.,0.),nd,nd)); } }
 diffuseColor.rgb*=districtLight(worldXZ,0.);
 vec2 st=floor(enCara*52.);
 float noise=fract(52.982*fract(dot(st,vec2(.06711,.00583))));
 diffuseColor.rgb *= 1.+(noise-.5)*grainAmt*(1.-smoothstep(4.,29.,length(cameraPosition.xz-worldXZ)));
 // Lluvia (rain.js, gráficos): piso más oscuro, charcos y el reflejo del cielo y de las luminarias.
 if(wet>0.) totalEmissiveRadiance += wetFloor(diffuseColor.rgb,vec3(worldXZ.x,roadY,worldXZ.y));
 // Nieve en la calzada y espejismo (clima-vista.js).
 if(pisoClima.x+pisoClima.y>0.) climaPiso(diffuseColor.rgb,totalEmissiveRadiance,vec3(worldXZ.x,roadY,worldXZ.y),normalize((vec4(vNormal,0.)*viewMatrix).xyz),roadUV);
 // De noche, el charco de luz de cada luminaria (daylight.js).
 if(night>0.) totalEmissiveRadiance += diffuseColor.rgb*lampLight(vec3(worldXZ.x,roadY,worldXZ.y))*(.25+.75*pow(min(abs((vec4(vNormal,0.)*viewMatrix).y)/length(vNormal),1.),2.));`,
    );
  addAtlas(shader);
};
// Ultra: relieve, brillo y grietas (cine-suelo.js). Lo heredan aeroMat, tierraMat y coverMat, que llaman a este onBeforeCompile.
conCine(roadMat, calleCine, "calle");
// Parches de pasto y monte de OSM (landcover, biomas): el mismo pasto con textura de roadMat, pero teñido por
// el color del bioma (`bioma.pasto`) respecto del verde de siempre (0x81965a, que queda igual), y con más
// manchas secas cuanto más amarillo. En Corrientes salía un césped verde chillón y en la sierra, liso.
// Aeropuertos: los mismos sombreadores de la calle y su pintura, ganándole de lejos al suelo y entre sí (a 300 m, dos superficies
// separadas 3 cm se pelean).
const encima = (m, n) => {
  const c = m.clone();
  c.name = "aeropuerto"; // survey/auditoria.mjs no lo cuenta como calzada
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  return Object.assign(c, { polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -4 * n });
};
// El pasto del predio se deshace hacia afuera. Con una definición aparte: un discard en roadMat le sacaría a toda la calle el
// descarte temprano por profundidad.
const pastoAero = blando(encima(roadMat, 1));
pastoAero.defines = { ...pastoAero.defines, DESHILACHA: "" };
const aeroMat = { vereda: encima(roadMat, 0.5), verde: pastoAero, suelo: encima(roadMat, 2), pintura: encima(pavement, 3) };
// La banquina, el talud y la cuneta de la ruta de campo (roadside.js): como la calle, mezclados con el campo.
const costadoMat = blando(encima(roadMat, 1));
// El borde comido del asfalto de las rutas de campo (rutas-detalle.js).
const bordeMat = materialBorde(encima(roadMat, 2), roadMat);
// Calles de tierra (tanda 20). uv.y = 300 + metros desde el eje, uv.x = medio ancho + 10 · tipo (surface.js, POZOS); 400 en vez de
// 300: un cruce, sin huellas. uv = 500 ± 1: un pozo en el asfalto. Antes era una cinta lisa de borde recto con dos barras oscuras.
const tierraMat = blando(roadMat.clone()); // se mezcla con lo de al lado (mezcla-suelo.js)
tierraMat.onBeforeCompile = (shader) => {
  roadMat.onBeforeCompile(shader);
  // luz: de noche, lo que alumbra la playa de un parador o un puesto (rutas-vida.js); las calles no la traen y vale cero.
  shader.vertexShader = "attribute float luz; varying float vLuz;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLuz=luz;");
  shader.fragmentShader = "varying float vLuz;\n" + shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*vLuz*(.08+.92*night);");
  shader.fragmentShader = avisa(shader.fragmentShader, "tierraMat")
    .replace("float roadHash(vec2 p)", `float cellHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
 // surface.js, crater: centro, radio y hondura (0 a 1) del pozo de esta celda.
 vec4 crater(vec2 p,float chance){
   vec2 c=floor(p/5.5);
   if(cellHash(c+vec2(17.,5.))>=chance) return vec4(0.);
   vec2 o=(c+.28+.44*vec2(cellHash(c+vec2(0.,71.)),cellHash(c+vec2(43.,0.))))*5.5;
   float r=.35+.5*cellHash(c+vec2(9.,29.));
   return vec4((p-o)/r,.4+.6*cellHash(c+vec2(61.,13.)),1.);
 }
 float roadHash(vec2 p)`)
    .replace("if(roadUV.y>150.){", `if(roadUV.y>450.){
   // Pozo en el asfalto: borde comido, el fondo de tosca y la piedra suelta alrededor.
   vec2 q=roadUV-500.;
   float r=length(q)+(roadNoise(worldXZ/.17)-.5)*.34+(roadNoise(worldXZ/.06)-.5)*.12;
   if(r>.96) discard;
   diffuseColor.a=1.-smoothstep(.86,.96,r);
   vec3 tex=texture2D(asphaltColor,worldXZ/1.3).rgb;
   float in_=1.-smoothstep(.42,.72,r);
   vec3 borde=tex*.42,fondo=vec3(.27,.23,.18)*(.6+1.6*dot(tex,vec3(.333)));
   diffuseColor.rgb=mix(borde,fondo,in_)*(1.-.45*smoothstep(.45,.62,r)*(1.-smoothstep(.62,.8,r)));
   vec2 n=q/max(length(q),.01);
   roadBump=vec3(-n*smoothstep(.2,.6,r)*(1.-smoothstep(.65,.9,r))*1.1,1.);
   grainAmt=.2;
 }else if(roadUV.y>250.){
   float cruce=step(350.,roadUV.y),lat=roadUV.y-300.-100.*cruce,tipo=floor(roadUV.x/10.),H=roadUV.x-10.*tipo;
   float lejos=length(cameraPosition.xz-worldXZ);
   float n1=roadNoise(worldXZ/1.9),n2=roadNoise(worldXZ/.42+9.),n3=roadNoise(worldXZ/13.);
   // El borde no es una línea: el pasto entra y sale.
   float borde=abs(lat)+(n1-.5)*.8+(n2-.5)*.5+(roadNoise(worldXZ/.11)-.5)*.35*(1.-smoothstep(15.,60.,lejos));
   // Una playa (tipo 3) se deshace en más lugar que un camino: la pisan de todos lados.
   float adentro=H+.5-abs(lat),franja=tipo>2.5?3.2:1.35,tapa=mezclaSuelo(worldXZ,adentro,franja,altoPasto(lawn,worldXZ*.29));
   if(tapa<.02) discard;
   diffuseColor.a=tapa;
   vec3 grit=mix(texture2D(asphaltColor,worldXZ/1.9).rgb,texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/5.3).rgb,.45);
   float g=dot(grit,vec3(.333))/.227;
   vec3 c=d*(.62+.38*clamp(g,.3,1.9))*(.8+.4*n3)*(.9+.2*n1);
   // Huellas: donde pasan las ruedas queda apisonado, más claro y parejo; serpentean un poco. En una calle ancha, dos pares.
   float s=lat+(roadNoise(worldXZ/17.+3.)-.5)*.8,a=H>3.1?abs(abs(s)-H*.45):abs(s);
   float h=(1.-smoothstep(.17,.44,abs(a-.76)+(n2-.5)*.14))*(1.-cruce);
   float marca=h*(.55+.45*roadNoise(worldXZ/4.1));
   vec3 liso=d*(1.02+.2*n3)*(.86+.14*clamp(g,.3,1.9));
   c=mix(c,liso,marca*.85);
   // El labio de cada huella, y la piedra suelta que se junta al lado.
   float labio=smoothstep(.3,.42,abs(a-.76))*(1.-smoothstep(.42,.62,abs(a-.76)))*(1.-cruce);
   c*=1.-.2*labio*n1;
   // De la textura: con un ruido salían lunares claros, como papel picado.
   float piedra=smoothstep(.35,.7,roadNoise(worldXZ/.8+4.))*(1.-smoothstep(12.,40.,lejos))*(1.-marca);
   c*=mix(1.,clamp(.1+.9*dot(texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/.95).rgb,vec3(.333))/.227,.5,1.6),piedra*(tipo>1.5?.85:.6));
   // Pasto: en el lomo del medio (sobre todo en las huellas de campo) y en los bordes, a manchones.
   vec3 weed=texture2D(lawn,worldXZ/10.8).rgb*vec3(.55,.72,.4)*grassRegion.rgb;
   weed=mix(weed,vec3(1.08,1.,.68)*dot(weed,vec3(.3,.59,.11)),grassRegion.w*2.5);
   float mata=n1*.55+n2*.45;
   float lomo=(1.-smoothstep(.12,.46,a))*smoothstep(.5,.72,mata+(tipo<.5?.16:tipo>1.5?-.25:-.08))*(1.-cruce);
   float orilla=smoothstep(H-.9,H+.05,borde)*(tipo>1.5?.5:.9);
   c=mix(c,weed,max(lomo*.8,orilla));
   c=pastoGastado(lawn,c,worldXZ,adentro,franja);
   roadBump=vec3((vec2(n2,roadNoise(worldXZ/.42+31.))-.5)*.35*(1.-marca*.7),1.-smoothstep(12.,45.,lejos));
   // Pozos: hundidos (la luz los marca) y con el fondo húmedo.
   vec4 k=crater(worldXZ,tipo>2.5?0.:tipo<.5?${POZOS[0][1].toFixed(3)}:tipo<1.5?${POZOS[1][1].toFixed(3)}:${POZOS[2][1].toFixed(3)});
   if(k.w>0.){
     float r=length(k.xy)+(n2-.5)*.22;
     if(r<1.){
       float q=1.-r*r;
       c=mix(c,c*vec3(.6,.56,.52),q*(.55+.45*k.z));
       roadBump=vec3(roadBump.xy*.5-k.xy/max(r,.05)*r*q*2.2*k.z,1.);
     }
   }
   // La tierra colorada quedaba naranja flúor al sol: lo muy saturado, más oscuro y apagado.
   float viva=smoothstep(.55,.85,(d.r-d.b)/max(d.r,.01));
   c=mix(c,mix(vec3(dot(c,vec3(.3,.59,.11))),c,.86)*.76,viva);
   diffuseColor.rgb=c;
   grainAmt=.1;
 }else if(roadUV.y>150.){`).texto;
};
tierraMat.customProgramCacheKey = () => "tierra";
conCine(tierraMat, () => {}, "calle");
const coverMat = blando(roadMat.clone());
coverMat.onBeforeCompile = (shader) => {
  roadMat.onBeforeCompile(shader);
  shader.fragmentShader = avisa(shader.fragmentShader, "coverMat")
    .replace("}else if(d.g>d.r*1.2&&d.g>d.b*1.4&&abs(roadUV.y+12.5)>1.5){", "}else if(true){ vec3 coverTint=clamp(d/vec3(.2197,.3049,.1022),.4,1.8);")
    // En el corte de la ruta (la pendiente va en uv.y, manto.js) se abre a manchones y deja ver la tierra y la roca.
    .replace("}else if(true){", `}else if(true){${bordeDelManto}`)
    .replace("}else if(true){", "}else if(true){ if(roadUV.y>.05){ float corteM=roadUV.y+(roadNoise(vec2(worldXZ.x+worldXZ.y,roadY)/1.4)-.5)*.14+(roadNoise(vec2(worldXZ.x-worldXZ.y,roadY)/.45)-.5)*.08; if(corteM>.2) discard; diffuseColor.a*=1.-smoothstep(.14,.2,corteM); }")
    .replace("g*=grassRegion.rgb*.76;", "g*=coverTint*mix(1.,.6,smoothstep(1.05,1.25,d.g/max(d.r,.001)));") // lo verde salía pastel (Villa María: 174,169,117); la paja no se toca
    .replace("#include <map_fragment>", "vec3 mantoP=vec3(worldXZ.x,roadY,worldXZ.y),mantoDx=dFdx(mantoP),mantoDy=dFdy(mantoP);\n#include <map_fragment>")
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
 { vec3 mn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz); mn*=sign(mn.y+1e-4); // la nieve, como en el suelo
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.53,.59),nieveK(mantoP+rocaO,mn,mantoDx,mantoDy)); }`)
    .replace("float dry=smoothstep(.5-grassRegion.w,", "float dry=smoothstep(.5-clamp(d.r/d.g*1.5-1.08,0.,.3),").texto;
};
coverMat.customProgramCacheKey = () => "pastoBioma";
conCine(coverMat, () => {}, "calle");
// Mezcla de dos colores hex (en sRGB, redondeada a décimos para que `linear` guarde pocos): k = 0 da a, 1 da b.
function mixHex(a, b, k) {
  k = Math.round(k * 10) / 10;
  let out = 0;
  for (const sh of [16, 8, 0]) out |= Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k) << sh;
  return out;
}
// Color lineal de un color de los lotes (hex), guardado: es el mismo que da new T.Color(hex).
const linears = new Map();
function linear(color) {
  if (typeof color !== "number") {
    const { r, g, b } = new T.Color(color);
    return [r, g, b];
  }
  let c = linears.get(color);
  if (!c) {
    const { r, g, b } = new T.Color(color);
    linears.set(color, (c = [r, g, b]));
  }
  return c;
}
const muroMat = materialMuro(common); // muros de contención de montaña (muros.js)
class Batch {
  pos = [];
  col = [];
  uv = [];
  constructor(split = true) {
    if (split) this.parts = new Map();
  }
  tri(a, b, c, color, uv) {
    // Lo que se pisa (ground.js): la misma geometría que se dibuja.
    this.ground?.add(a, b, c);
    if (this.parts) {
      // La última parte usada se recuerda: casi siempre el triángulo siguiente cae en la misma.
      const i = Math.floor(a[0] / 320),
        j = Math.floor(a[2] / 320);
      if (i !== this.li || j !== this.lj) {
        const key = i + "," + j;
        if (!this.parts.has(key)) this.parts.set(key, new Batch(false));
        this.last = this.parts.get(key);
        this.li = i;
        this.lj = j;
      }
      return this.last.tri(a, b, c, color, uv);
    }
    // Sin `...` ni un T.Color por triángulo: era el 15 % del armado de una tesela (perfil de
    // survey/rendimiento.mjs). Los números son los mismos.
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const [r, g, B] = linear(color);
    this.col.push(r, g, B, r, g, B, r, g, B);
    if (uv) {
      // Los de antes sin uv (el asfalto de ciudad en el lote de una ruta): en cero.
      for (let n = (this.pos.length / 9 - 1) * 6; this.uv.length < n; ) this.uv.push(0);
      for (let k = 0; k < uv.length; k++) this.uv.push(uv[k]);
    }
  }
  quad(a, b, c, d, color, w, h) {
    this.tri(a, b, c, color, w && [0, 0, w, 0, w, h]);
    this.tri(a, c, d, color, w && [0, 0, w, h, 0, h]);
  }
  // `add`, con una pausa entre partes si hace falta (rest: el `relax` de la carga).
  // Las banderas de este lote (panos.js).
  banderas(group) {
    if (this.panos) group.add(panos(this.panos));
    this.panos = null;
  }
  async addSoft(group, material, order, rest) {
    this.banderas(group);
    for (const batch of this.parts.values()) {
      batch.add(group, material, order);
      await rest();
    }
  }
  add(group, material, order = 0) {
    if (this.parts) {
      this.banderas(group);
      for (const batch of this.parts.values())
        batch.add(group, material, order);
      return;
    }
    if (!this.pos.length) return;
    if (this.uv.length) while (this.uv.length < (this.pos.length / 3) * 2) this.uv.push(0);
    const g = new T.BufferGeometry();
    for (const [name, data, n] of [
      ["position", this.pos, 3],
      ["color", this.col, 3],
      ["uv", this.uv, 2],
    ])
      if (data.length)
        g.setAttribute(name, new T.Float32BufferAttribute(data, n));
    if (!material.isMeshBasicMaterial) flatNormals(g, material === facade || material === flat || material === backdrop ? Int8Array : Int16Array);
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, material);
    mesh.renderOrder = order;
    mesh.userData.wall = material === facade || material === backdrop;
    mesh.castShadow =
      material === facade || material === flat || material === backdrop;
    mesh.receiveShadow = true;
    // Quieta y con la matriz identidad (la tesela está en el origen): three no la recalcula en cada
    // cuadro (updateMatrixWorld era el 9 % del tiempo de CPU manejando).
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    group.add(mesh);
  }
}
function destroy(group) {
  group.userData.dead = true;
  group.removeFromParent();
  group.traverse((o) => {
    if (o.isMesh) {
      if (o.isInstancedMesh) o.dispose();
      if (!o.userData.shared) o.geometry.dispose(); // shared: motos de los kioscos (motos.js)
      if (o.material.userData.local) {
        o.material.map?.image?.close?.();
        o.material.map?.dispose();
        o.material.dispose();
      }
    }
  });
}
// Troncos y postes que chocan (World.obstacles). Antes el auto atravesaba los árboles, las columnas
// de luz, los semáforos, los carteles y los postes con el nombre de la calle; sólo chocaban los
// postes de cables de barrio.js. Grilla de 16 m: celda -> [x, z, radio, árbol]. Un árbol que las
// fotos de la calle sacaron (t.hidden, panorama.js) deja de chocar.
function postGrid(points, radius, out = new Map()) {
  for (const p of points) {
    const tree = p.x !== undefined ? p : null,
      x = tree ? tree.x : p[0],
      z = tree ? tree.z : p[1];
    // Radio del pie del tronco como lo dibuja foliage.js (cilindro de 0,16 m por 0,6 + 0,18 r).
    const r = tree ? 0.16 * (0.6 + 0.18 * tree.radius) : radius;
    const key = Math.floor(x / 16) + "," + Math.floor(z / 16);
    if (!out.has(key)) out.set(key, []);
    out.get(key).push([x, z, r, tree]);
  }
  return out;
}
// Oasis de Cuyo con acequias: en Mendoza y San Juan casi todas las calles tienen una acequia abierta
// entre el cordón y la vereda, con los árboles plantados en ella (foto me2 en Mendoza). Ningún dato
// de mapa la trae: va por región. [lat sur, lat norte, lon oeste, lon este].
const ACEQUIAS = [
  [-33.12, -32.78, -68.98, -68.7], // Gran Mendoza
  [-33.12, -33.03, -68.52, -68.4], // San Martín
  [-34.66, -34.56, -68.4, -68.27], // San Rafael
  [-31.62, -31.45, -68.64, -68.44], // Gran San Juan
];
export const acequiaZone = (lat, lon) =>
  ACEQUIAS.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
// Ciudades con contenedores de residuos sobre la calzada (barrio.js los pone contra el cordón cerca
// de las esquinas): Bahía Blanca (foto bb2), Rosario, Córdoba, Mar del Plata, La Plata y Mendoza.
// En el conurbano se saca la bolsa al canasto de la vereda: no van.
const CONTENEDORES = [
  [-38.77, -38.66, -62.34, -62.19],
  [-33.04, -32.86, -60.79, -60.6],
  [-31.51, -31.32, -64.31, -64.09],
  [-38.11, -37.93, -57.63, -57.52],
  [-34.98, -34.87, -58.03, -57.9],
  [-32.96, -32.86, -68.89, -68.8],
];
export const containerZone = (lat, lon) =>
  CONTENEDORES.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
// Rasgos de cada ciudad que ningún dato de mapa trae, comparados con fotos de Panoramax.
// [lat sur, lat norte, lon oeste, lon este, rasgos]:
// - separador: color (tope, cara) del cordón de los canteros angostos (menos de 3 m entre las dos
//   manos) de las avenidas. En Córdoba están pintados de rojo ladrillo (Bv. San Juan, foto co1).
const CIUDADES = [
  [-31.51, -31.32, -64.31, -64.09, { name: "Córdoba", separador: [0x8a3e30, 0x6e3026] }],
];
export const cityStyle = (lat, lon) =>
  CIUDADES.find(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e)?.[4] || {};
function postsNear(grid, x, z, R, out) {
  if (!grid) return;
  for (let a = Math.floor((x - R - 0.5) / 16); a <= Math.floor((x + R + 0.5) / 16); a++)
    for (let b = Math.floor((z - R - 0.5) / 16); b <= Math.floor((z + R + 0.5) / 16); b++)
      for (const e of grid.get(a + "," + b) || []) {
        if (e.down || e[3]?.hidden || Math.abs(e[0] - x) > R + e[2] || Math.abs(e[1] - z) > R + e[2]) continue;
        const o = [e[0], e[1], e[0], e[1], e[2]];
        // Los finos se pueden romper (knock.js): va también de qué poste es.
        if (e[2] === 0.07 && !e.solid) o[6] = e;
        out.push(o);
      }
}
export class World {
  tiles = new Map();
  dem = new Map();
  fallas = new Map(); // cuántas veces seguidas falló cada tesela
  pending = new Set();
  failed = new Map();
  // Lo que se agrega manejando espera a su shader (prepare.js).
  gate = new Gate();
  constructor(scene, lat, lon) {
    this.scene = scene;
    this.photos = new StreetFronts(this, project);
    this.gate.last = () => this.upload(scene, task);
    [this.x, this.z] = project(lat, lon);
    this.size = (40075017 * Math.cos((lat * pi) / 180)) / N;
    ponerNieve(lat, this.x * this.size, this.z * this.size); // línea de nieve del mes y origen de los estratos (roca.js)
    const [ox, oz] = project(-34.603709, -58.381627);
    this.district = new District(
      scene,
      (ox - this.x) * this.size,
      (oz - this.z) * this.size,
    );
  }
  ll(x, z) {
    return [
      (Math.atan(Math.sinh(pi * (1 - (2 * (this.z + z / this.size)) / N))) *
        180) /
        pi,
      ((this.x + x / this.size) * 360) / N - 180,
    ];
  }
  dispose() {
    this.dead = true;
    this.lejana?.dispose();
    this.eolicos?.dispose();
    this.cercanas?.dispose();
    this.photos.dispose();
    this.district.dispose();
    for (const t of this.tiles.values()) destroy(t.group);
    // Las teselas (calles, casas, celdas, alturas) se sueltan aunque algo siga apuntando al mundo
    // viejo (rendimiento, survey/memoria-viajes.mjs).
    this.tiles.clear();
  }
  // Si la tesela de (x, z) está bajando (main.js espera ahí en vez de rebotar en el borde).
  loadingAt(x, z) {
    return this.pending.has(Math.floor(this.x + x / this.size) + "," + Math.floor(this.z + z / this.size));
  }
  tile(x, z) {
    return this.tiles.get(
      Math.floor(this.x + x / this.size) +
        "," +
        Math.floor(this.z + z / this.size),
    );
  }
  // Las calzadas y lo del costado de las rutas van en grupos adentro del de la tesela y `cull` sólo mira los hijos
  // directos: en Almagro, más de la mitad de los dibujos del perfil más liviano eran calles a más de 340 m, tapadas por la
  // niebla. Con `dibujo.hondo` (graficos.js; 0 en alta, baja y ultra) se cortan ahí. Cada 12 m, o si cambió el perfil o lo cargado.
  cullDeep(x, z, limit) {
    const h = (this.hondo ??= { x: Infinity, z: 0, v: -1, n: 0, l: 0, off: [] });
    if (h.v === dibujo.v && h.l === limit && h.n === this.tiles.size && (!dibujo.hondo || Math.hypot(x - h.x, z - h.z) < 12) && ++h.k < 90) return;
    Object.assign(h, { x, z, v: dibujo.v, l: limit, n: this.tiles.size, k: 0 });
    for (const m of h.off) m.visible = true;
    h.off.length = 0;
    if (!dibujo.hondo) return;
    for (const t of this.tiles.values())
      for (const g of t.group.children)
        if (!g.geometry)
          g.traverse((m) => {
            // Sólo lo que arman Batch y roadside.js, que nadie más prende ni apaga.
            if (!m.visible || (m.userData.wall === undefined && !m.userData.cull)) return;
            const s = m.isInstancedMesh ? m.boundingSphere : m.geometry?.boundingSphere;
            if (!s || Math.hypot(x - s.center.x, z - s.center.z) < Math.min(dibujo.hondo * limit, m.userData.far ? m.userData.far * dibujo.chico : Infinity) + s.radius) return;
            m.visible = false;
            h.off.push(m);
          });
  }
  cull(x, z, limit) {
    pasto(this);
    nocheBus();
    (this.eolicos ??= new Eolicos(this)).update(x, z);
    this.district.cull(x, z, limit);
    this.cullDeep(x, z, limit);
    if (template && this.tiles.size) (this.lejana ??= this.aguaLejana()).update(x, z, this.tiles);
    // Armado de celdas (casas, veredas, cercos) repartido entre cuadros: hasta BUILD_MS por cuadro,
    // de la más cercana a la más lejana (barrio.js y Neighborhood.update de suburb.js).
    const until = performance.now() + BUILD_MS,
      hold = (...meshes) => this.gate.hold(meshes, this.compile);
    for (const t of this.tiles.values()) {
      t.barrio?.update(x, z, until, hold);
      t.pueblo?.update(x, z, limit, hold);
      t.neighborhood?.update(
        x,
        z,
        radioCasas(limit),
        until,
        hold,
      );
      t.vivo?.update(x, z, until, hold);
      t.rural?.update(x, z, limit);
      for (const site of t.stations)
        site.model.visible = Math.hypot(site.x - x, site.z - z) < limit;
      // Árboles: detalle completo cerca, dos planos lejos y nada pasando la distancia de dibujo.
      for (const cell of t.treeCells || []) {
        verArboles(cell, Math.hypot(cell.x - x, cell.z - z), dibujo.copa, limit + 180);
      }
    }
    for (const t of this.tiles.values())
      for (const obj of t.group.children) {
        if (!obj.geometry) continue;
        // Instancias: sólo las repartidas por zonas (instancing.js), con la esfera de todas sus
        // instancias; las demás (árboles, autos) tienen su propio manejo.
        const s = obj.isInstancedMesh
          ? obj.userData.cull && obj.boundingSphere
          : obj.geometry.boundingSphere;
        if (!s) continue;
        // El suelo y el agua de una tesela cargada, siempre: la malla lejana (horizon.js) y el agua de lejos no se dibujan ahí adentro, y
        // escondido por la distancia dejaba un agujero de cielo (RP 65).
        obj.visible = !!obj.userData.suelo || !!obj.userData.agua ||
          Math.hypot(x - s.center.x, z - s.center.z) <
          Math.min(limit, obj.userData.far ? obj.userData.far * dibujo.chico : Infinity) + s.radius;
        if (obj.userData.motos) repartir([obj], x, z, dibujo.motos); // motos de los kioscos
        if (obj.userData.lejos) (this.cercanas ??= new Cercanas(this.scene)).mira(obj, x, z); // semáforos y columnas
      }
    this.cercanas?.fin(x, z);
    // Lo que nunca entró en cuadro (soltar.js), cuando no hay una tesela entrando.
    if (!this.pending.size) subeDeAPoco(this.renderer || globalThis.__renderer);
    detalleDeRutas(x, z, limit, roadMat, bordeMat, this.compile);
  }
  height(x, z) {
    return this.tile(x, z)?.height(x, z) ?? 0;
  }
  // Agua en (x, z): { nivel, hondo } o null (agua.js, aguaEn). Sobre un puente hay que comparar la altura propia con `nivel`.
  aguaEn(x, z) {
    return this.tile(x, z)?.terrain?.aguaEn(x, z) ?? null;
  }
  // El agua de más allá de las teselas (agua-vista.js): el mapa base en z10 y las cotas de los DEM ya bajados.
  aguaLejana() {
    const capas = new Map();
    return new AguaLejana({
      scene: this.scene,
      triangula: (flat, holes) => earcut(flat, holes),
      size: this.size,
      x: this.x,
      z: this.z,
      ll: (x, z) => this.ll(x, z),
      capas: (a, b) => {
        const key = a + "," + b;
        if (!capas.has(key))
          capas.set(
            key,
            Promise.resolve(template)
              .then((url) => request(url.replace("{z}", 10).replace("{x}", a).replace("{y}", b)))
              .then((r) => r.arrayBuffer())
              .then((buf) => ({ water: new VectorTile(new Pbf(new Uint8Array(buf))).layers.water }))
              .catch((e) => {
                capas.delete(key);
                throw e;
              }),
          );
        return capas.get(key);
      },
      base: async () => {
        const got = new Map();
        for (const [key, dem] of this.dem) got.set(key, await dem);
        return (x, z) => {
          const u = this.x + x / this.size,
            v = this.z + z / this.size,
            i = Math.floor(u),
            j = Math.floor(v);
          const d = got.get((i >> 2) + "," + (j >> 2));
          if (!d) return null;
          return d.h[Math.floor((v / 4 - (j >> 2)) * d.n) * d.n + Math.floor((u / 4 - (i >> 2)) * d.n)] - 0.25;
        };
      },
    });
  }
  // Cobertura del suelo de ESA WorldCover en (x, z) (cobertura.js): 10 monte, 30 pasto, 40 cultivo,
  // 60 suelo desnudo, 80 agua…; 0 mientras no llegó o donde no hay dato.
  cover(x, z) {
    const t = this.tile(x, z),
      c = t?.cover;
    return c ? sampleClass(c.classes, c.n, t.X, t.Z, this.size, x, z) : 0;
  }
  // El alto sobre el suelo salta donde el suelo de abajo cae de golpe (una barranca, un muelle) aunque el tablero siga parejo: con más
  // de 1,15 m el auto se quedaba sin calzada y frenaba en seco contra nada en el medio del puente (Mitre, -34.1053, -59.0031).
  // Arriba de un puente vale también la altura del tablero. apoyo: la pone main.js con cada paso del auto propio.
  mismoTablero(seg, x, z, lift, last, d) {
    const a = this.apoyo;
    return !!seg.base && last > 1 && a?.lift === last && d <= seg[4] / 2 + cunaCerca(seg, x, z) && Math.abs(this.height(x, z) + lift - a.y) < 1.15;
  }
  nearest(x, z, r = 350, last) {
    let best = { d: r },
      dentro = null; // la calzada que contiene el punto, aunque el eje de otra más angosta quede más cerca (una colectora pegada)
    // Cada tesela trae las calles de la vecina hasta 64 unidades (~31 m) pasado el borde, graduadas por su
    // cuenta: en el rulo de Gral. Paz la misma rama salía a 1,4 m en una tesela y a 4,1 en la otra, y el
    // auto, que sigue la altura que traía, andaba por la copia de la vecina que no se dibuja, 2,4 m bajo el
    // asfalto. Sólo cuenta la parte que dibuja cada tesela (su área más 3 m, como pave), salvo que la
    // tesela del punto todavía no esté cargada.
    const own = this.tile(x, z);
    for (const [key, t] of this.tiles) {
      const k = key.indexOf(","),
        X = (+key.slice(0, k) - this.x) * this.size,
        Z = (+key.slice(k + 1) - this.z) * this.size;
      const C = r <= 12 ? null : cajasDe(t),
        lista = C ? t.roads : t.segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || [];
      for (let n = 0, c = 0; n < lista.length; n++, c += CAJA) {
        if (C) {
          const m = last == null ? best.d : Math.max(best.d, C[c + 4]);
          if (x < C[c] - m || x > C[c + 1] + m || z < C[c + 2] - m || z > C[c + 3] + m) continue;
        }
        const seg = lista[n];
        if (!C) {
          const m = last == null ? best.d : Math.max(best.d, seg[4] / 2 + (seg.cuna ? 6 : 0));
          if (x < seg[6] - m || x > seg[7] + m || z < seg[8] - m || z > seg[9] + m) continue;
        }
        const q = closest(x, z, seg);
        if (own && (q.x < X - 3 || q.x > X + this.size + 3 || q.z < Z - 3 || q.z > Z + this.size + 3)) continue;
        const lift = deckAt(seg, x, z);
        if (last != null && q.d < r && (!dentro || q.d < dentro.d) && seg[5] !== "track") {
          const c = cunaCerca(seg, x, z),
            lift = deckAt(seg, x, z);
          if (q.d <= seg[4] / 2 + c && compatible(seg, lift, last, q.d, c)) dentro = { ...q, lift, seg, w: seg[4] + 2 * c, kind: seg[5] };
        }
        if (q.d < best.d && (compatible(seg, lift, last, q.d, cunaCerca(seg, x, z)) || this.mismoTablero(seg, x, z, lift, last, q.d)))
          best = { ...q, lift, seg, w: seg[4] + 2 * cunaCerca(seg, x, z), kind: seg[5] };
      }
    }
    return dentro && best.d > best.w / 2 ? dentro : best;
  }
  /**
   * Calles donde aparecer cerca de (x, z), de la mejor a la peor: la distancia, con recargo para los pasajes internos y las
   * huellas (en el centro de Córdoba el punto más cercano era el pasillo de una manzana y el auto aparecía contra un paredón).
   */
  aparicion(x, z, r) {
    const out = [];
    for (const t of this.tiles.values())
      for (const seg of t.roads) {
        if (x < seg[6] - r || x > seg[7] + r || z < seg[8] - r || z > seg[9] + r) continue;
        const q = closest(x, z, seg);
        if (q.d >= r || deckAt(seg, q.x, q.z) || this.tile(q.x, q.z) !== t) continue;
        const largo = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
        out.push({ ...q, lift: 0, seg, w: seg[4], kind: seg[5], nota: q.d + (seg[5] === "service" ? 80 : seg[5] === "track" || seg[5] === "path" ? 40 : 0) + (largo < 12 ? 15 : 0) });
      }
    return out.sort((a, b) => a.nota - b.nota).slice(0, 16);
  }
  /** Las líneas de cabinas de lo cargado (vida-piezas.js). */
  tolls() {
    return [...this.tiles.values()].flatMap((t) => t.tolls || []);
  }
  /** Playa de peaje bajo (x, z): 2 en el hormigón de las cabinas, 1 en los embudos, 0 si no hay. */
  playa(x, z) {
    for (const a of this.aeropuertos || []) {
      const p = a.piso(x, z);
      if (p) return p;
    }
    for (const t of this.tiles.values()) for (const p of t.tolls || []) if (p.edge(x, z) < 0) return Math.abs(p.locate(x, z)[0]) < MESA ? 2 : 1;
    return 0;
  }
  /** ¿Se dibujó calle en (x, z)? Uniones, ochavas y lo que queda entre dos calzadas no caen en el ancho de ningún tramo. */
  asfaltado(x, z) {
    const t = this.tile(x, z);
    if (t?.pavimento?.celda(Math.floor(x * 2), Math.floor(z * 2))) return true;
    // En el centro, lo que no es calle ni plaza está pavimentado igual (entre las calzadas de la 9 de Julio); el dato de cobertura dice "construido".
    return !!t && !!this.district?.covers(x, z) && this.cover(x, z) === 50 && !t.verdes?.some(({ ring, box: b }) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && contains(ring, x, z));
  }
  station(x, z, r = 0) {
    for (const tile of this.tiles.values())
      for (const site of tile.stations) {
        if (site.yardEdge(x, z) <= r) return site;
      }
  }
  tick(dt, x, z) {
    // Reloj común de los semáforos (el tráfico lo usa para saber qué luz tiene cada esquina).
    this.clock = (this.clock || 0) + dt;
    for (const t of this.tiles.values()) {
      // El tránsito relevado de la 9 de Julio va en coordenadas del Obelisco (22 m): que siga la calle.
      t.lights?.(this.clock);
    }
  }
  /**
   * Hasta dónde puede subir la cámara del que anda a la altura `lift` en (x, z): el cielorraso de un paso bajo nivel. Afuera de la
   * boca sube de a poco, así la cámara baja antes de entrar. Infinity si no hay ninguno.
   */
  techo(x, z, lift) {
    let y = Infinity;
    if (!(lift < -0.3)) return y;
    for (const t of this.tiles.values())
      for (const r of t.segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []) {
        if (!r.foso?.tapa) continue;
        const q = closest(x, z, r);
        y = Math.min(y, this.height(q.x, q.z) + deckAt(r, q.x, q.z) + r.foso.peor - LOSA + Math.max(0, q.d - r[4] / 2) * 0.6);
      }
    return y;
  }
  /** Hondura (m) del pozo del asfalto en (x, z); los de las calles de tierra van en surface.js (roughness). */
  pozo(x, z) {
    let h = 0;
    for (const q of this.tile(x, z)?.pozos?.get(Math.floor(x / 8) + "," + Math.floor(z / 8)) || []) {
      const d2 = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r);
      if (d2 < 1) h = Math.max(h, q.h * (1 - d2) ** 2);
    }
    return h;
  }
  // Alto del lomo de burro, el badén o las bandas bajo (x, z) y su pendiente a lo largo de la calle. frena: hay que aflojar.
  // Altura de lo que se pisa en (x, z) por encima de la calle (vereda, cordón, isleta), en
  // coordenadas del mundo; -Infinity si no hay nada cerca de `base` (la altura de la calle).
  curb(x, z, base) {
    let best = -Infinity;
    for (const t of this.tiles.values()) {
      best = Math.max(best, t.ground?.at(x, z, base) ?? -Infinity);
      if (t.barrio) best = Math.max(best, t.barrio.ground(x, z, base));
      if (t.bus) best = Math.max(best, t.bus.ground.at(x, z, base));
    }
    return best;
  }
  bump(x, z) {
    for (const t of this.tiles.values())
      for (const b of t.bumps || []) {
        const dx = x - b.x,
          dz = z - b.z;
        if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
        const along = dx * b.dx + dz * b.dz,
          across = -dx * b.dz + dz * b.dx;
        if (Math.abs(across) > b.w / 2 || Math.abs(along) >= (b.tipo === "baden" ? BADEN.length : b.tipo === "bandas" ? BANDAS.length : BUMP.length) / 2) continue;
        return { h: perfil(b.tipo, along), dx: b.dx, dz: b.dz, along, frena: b.tipo !== "bandas" };
      }
    return null;
  }
  // Todo lo sólido a menos de R de (x, z) como cápsulas [ax, az, bx, bz, r] para collide.js: casas,
  // edificios, cercos, postes, autos estacionados y del tránsito, estaciones, el Obelisco y las
  // paredes de los edificios de la tesela.
  // `lift` (la altura de quien pregunta, como p.lift): suma las defensas de esa altura (defensas.js), y desde 1 m
  // sólo ellas: arriba de un puente lo demás es de la calle de abajo.
  obstacles(x, z, R = 4, lift) {
    const out = [];
    if (lift !== undefined) {
      const y = this.height(x, z) + lift;
      for (const t of this.tiles.values()) for (const d of t.defensas || []) d.near(x, z, R, y, out);
      if (lift >= 1 || lift <= -1) return out; // ni lo de arriba en un bajo nivel
    }
    this.district.obstacles(x, z, R, out);
    this.eolicos?.obstacles(x, z, R, out);
    for (const q of this.pistas || []) q.obstacles(x, z, R, out);
    for (const q of this.hitos || []) q.obstacles(x, z, R, out);
    for (const q of this.aeropuertos || []) q.obstacles(x, z, R, out);
    for (const t of this.tiles.values()) t.pueblo?.obstacles(x, z, R, out);
    for (const t of this.tiles.values()) {
      t.barrio?.obstacles(x, z, R, out);
      t.neighborhood?.obstacles(x, z, R, out);
      t.vivo?.obstacles(x, z, R, out);
      t.roadside?.obstacles(x, z, R, out);
      t.rural?.obstacles(x, z, R, out);
      t.bus?.obstacles(x, z, R, out);
      for (const s of t.stations) s.obstacles?.(x, z, R, out);
      for (const s of t.costados || []) s.obstacles(x, z, R, out);
      for (const s of t.tolls || []) s.obstacles(x, z, R, out, this.sinPeajes);
      postsNear(t.posts, x, z, R, out);
      postsNear(t.treePosts, x, z, R, out);
      if (Math.abs(x - t.mx) < 3.5 + R && Math.abs(z - t.mz) < 3.5 + R) box(out, t.mx, t.mz, 1, 0, 3.5, 3.5);
      for (let a = Math.floor((x - R) / 32); a <= Math.floor((x + R) / 32); a++)
        for (let b = Math.floor((z - R) / 32); b <= Math.floor((z + R) / 32); b++)
          for (const e of t.cells.get(a + "," + b) || []) {
            const r = 0.15;
            if (x >= Math.min(e[0], e[2]) - R - r && x <= Math.max(e[0], e[2]) + R + r && z >= Math.min(e[1], e[3]) - R - r && z <= Math.max(e[1], e[3]) + R + r) out.push([e[0], e[1], e[2], e[3], r]);
          }
    }
    return out;
  }
  hit(x, z) {
    if (this.district.hit(x, z) || this.eolicos?.hit(x, z)) return true;
    if (this.pistas?.some((q) => q.hit(x, z)) || this.hitos?.some((q) => q.hit(x, z)) || this.aeropuertos?.some((q) => q.hit(x, z))) return true;
    for (const t of this.tiles.values()) {
      if (
        t.barrio?.hit(x, z) ||
        t.pueblo?.hit(x, z) ||
        t.neighborhood?.hit(x, z) ||
        t.vivo?.hit(x, z) ||
        t.roadside?.hit(x, z) ||
        t.rural?.hit(x, z) ||
        t.bus?.hit(x, z) ||
        t.stations.some((s) => s.hit(x, z)) ||
        t.costados?.some((s) => s.hit(x, z))
      )
        return true;
      if (Math.abs(x - t.mx) < 4.5 && Math.abs(z - t.mz) < 4.5) return true;
      const walls = t.cells.get(Math.floor(x / 32) + "," + Math.floor(z / 32));
      if (walls)
        for (const w of walls) if (closest(x, z, w).d < 1.15) return true;
    }
    return false;
  }
  // Hasta dónde tiene que estar cargado para bajar (m). El resto (hasta 980) entra manejando: esperar todas eran hasta 9 teselas de
  // 2 km y el doble de tiempo mirando el satélite.
  primeras = 500;
  /**
   * Al llegar, mientras bajan y se arman los datos: los programas de la calle, el pasto y la pintura, que son los que más tardan (la placa los compila en
   * otros hilos). Se pedían con la tesela terminada, y ahí se los esperaba mirando el cartel. El programa sale del material y de qué atributos tiene la
   * malla, no de su forma: alcanza un triángulo. En el centro porteño no hay tierra, banquina ni campo. main.js la llama cuando está el reflejo del cielo.
   */
  adelanta(x, z) {
    if (!this.compile) return;
    nivelInicial(roadMat, bordeMat);
    const g = new T.BufferGeometry(),
      centro = centroDe(Math.floor(this.x + x / this.size), Math.floor(this.z + z / this.size))?.min === 1;
    for (const [k, d] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]]) g.setAttribute(k, new T.Float32BufferAttribute(new Array(d * 3).fill(0), d));
    for (const m of [roadMat, pavement, ...(centro ? [] : [tierraMat, costadoMat, coverMat, aeroMat.verde, bordeMat])]) {
      const malla = new T.Mesh(g, m);
      malla.receiveShadow = true;
      this.compile({ traverse: (f) => f(malla), traverseVisible() {} }).catch(() => {});
    }
  }
  // (ax, az): un punto adelante del auto (main.js); su tesela también se pide.
  async stream(x, z, first = false, ax = x, az = z) {
    if (first) {
      nivelInicial(roadMat, bordeMat);
      pideOlas().catch(() => {});
    }
    if (
      Math.hypot(
        x - this.district.root.position.x,
        z - this.district.root.position.z,
      ) < 3900
    ) {
      await this.district.start(x, z).catch((e) => console.warn(e));
    }
    this.district.update(x, z);
    const X = this.x + x / this.size,
      Z = this.z + z / this.size,
      jobs = [];
    const dist = (i, j) =>
      Math.hypot(clamp(X, i, i + 1) - X, clamp(Z, j, j + 1) - Z) * this.size;
    for (const [k, t] of this.tiles)
      if (dist(t.i, t.j) > 1450) {
        destroy(t.group);
        this.tiles.delete(k);
      }
    // La del punto de adelante (a menos de una tesela del auto: está entre las nueve de alrededor).
    const AI = Math.floor(this.x + ax / this.size),
      AJ = Math.floor(this.z + az / this.size);
    const vecinas = [];
    for (let i = Math.floor(X) - 1; i <= Math.floor(X) + 1; i++) for (let j = Math.floor(Z) - 1; j <= Math.floor(Z) + 1; j++) vecinas.push([i, j]);
    // De la más cercana (o la de adelante) a la más lejana, y manejando de a una: con dos a la vez se repartían los turnos y la que
    // hacía falta entraba a los 35 s; a 100 km/h el auto llegaba antes al borde (survey/borde.mjs). Otra más sólo si urge.
    const AX = this.x + ax / this.size,
      AZ = this.z + az / this.size,
      lejos = ([i, j]) => Math.min(dist(i, j), Math.hypot(clamp(AX, i, i + 1) - AX, clamp(AZ, j, j + 1) - AZ) * this.size);
    vecinas.sort((a, b) => lejos(a) - lejos(b));
    if (!first) pace.tope = ritmo(Math.min(...vecinas.filter(([i, j]) => !this.tiles.has(i + "," + j)).map(([i, j]) => llegada(X, Z, AX, AZ, [i, j, 1]))));
    for (const [i, j] of vecinas) {
        const key = i + "," + j;
        if (!first && this.pending.size >= (lejos([i, j]) > 350 ? 1 : 3)) break;
        if (
          (dist(i, j) > (first ? this.primeras : 980) && !(i === AI && j === AJ)) ||
          this.pending.has(key) ||
          this.tiles.has(key) ||
          Date.now() < this.failed.get(key)
        )
          continue;
        this.pending.add(key);
        jobs.push(
          this.load(i, j, first)
            .then(async (t) => {
              // Los shaders nuevos de la tesela se compilan en paralelo antes de mostrarla (main.js
              // pone compile = renderer.compileAsync): compilarlos al dibujar el primer cuadro con
              // ella congelaba el juego hasta 3 s con la GPU integrada.
              await this.compileSoft(t.group, first ? firstPauses().relax : pauses().relax).catch(() => {});
              if (this.compile) this.gate.mark(t.group);
              await this.upload(t.group, first ? task : breathe);
              if (this.dead) return destroy(t.group);
              this.tiles.set(key, t);
              enlazar(this, t); // las casas del borde se conocen de una tesela a la otra
              this.scene.add(t.group);
              // Los edificios del centro (district.js) no pueden pisar las calles de la tesela.
              this.district.roads(t.roads || []);
              this.district.terrenos(t.stations || []);
              this.failed.delete(key);
              this.fallas.delete(key);
            })
            .catch((e) => {
              console.warn(e);
              this.fallas.set(key, (this.fallas.get(key) || 0) + 1);
              this.failed.set(key, Date.now() + espera(this.fallas.get(key)));
            })
            .finally(() => this.pending.delete(key)),
        );
      }
    if (!first) return;
    await Promise.all(jobs);
    // Las celdas de alrededor (casas, cercos, estacionados), de a pocas: si no, las arma todas juntas el primer
    // `cull` (0,4 a 0,6 s). Los radios son los que `cull` arma sin mirar el tiempo.
    const hold = (...meshes) => this.gate.hold(meshes, this.compile);
    for (let near = 30; near <= 150; near += 10)
      for (const t of this.tiles.values()) {
        if (this.dead) return;
        if (near <= 140) t.barrio?.update(x, z, 0, hold, near);
        await task();
        t.neighborhood?.update(x, z, 680, 0, hold, near);
        t.vivo?.propias?.update(x, z, 680, 0, hold, near);
        await task();
      }
  }
  // Los programas de `root`, de a 4 ms (rest: la pausa): juntos eran 0,1 a 0,7 s de armar shaders de un tirón, y de a cuatro, todavía 0,5 s
  // en el Obelisco. Por tiempo y no de a uno: los que ya estaban compilados no tardan nada, y esperar un cuadro por cada uno demoraba la
  // tesela que hacía falta manejando.
  async compileSoft(root, rest) {
    if (!this.compile) return;
    const jobs = [];
    let t = performance.now();
    for (const uno of distinct(root)) {
      jobs.push(this.compile({ traverse: (f) => f(uno), traverseVisible() {} }));
      if (performance.now() - t < 4) continue;
      await rest();
      t = performance.now();
    }
    await Promise.all(jobs);
  }
  // Las texturas nuevas de `root`, a la placa de a una (rest: entre una y otra). three las sube al dibujarlas: al llegar
  // eran 38 y 130 MB en el primer cuadro.
  sent = new WeakMap();
  async upload(root, rest) {
    const renderer = this.renderer || globalThis.__renderer;
    if (!renderer?.initTexture) return;
    for (const t of newTextures(root, this.sent)) {
      renderer.initTexture(t);
      await rest();
    }
  }
  buffers = new Map();
  vector(i, j) {
    const key = i + "," + j;
    if (!this.buffers.has(key)) {
      if (this.buffers.size > 24)
        this.buffers.delete(this.buffers.keys().next().value);
      this.buffers.set(
        key,
        template
          .then((url) =>
            request(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j)),
          )
          .then((r) => r.arrayBuffer())
          .catch((e) => {
            this.buffers.delete(key);
            throw e;
          }),
      );
    }
    return this.buffers.get(key);
  }
  // first: la carga del viaje (no hay nada en pantalla que mover): las pausas no esperan un cuadro (firstPauses), que con
  // SwiftShader (un cuadro por segundo) la estiraban hasta pasar los 30 s de verify.mjs.
  async load(i, j, first) {
    const { pause, relax } = first ? firstPauses() : pauses();
    const di = i >> 2,
      dj = j >> 2,
      key = di + "," + dj;
    // En el borde de un z12, también los DEM vecinos (dem.js, sampleDemAcross): las dos teselas del
    // borde tienen que dar la misma altura de los dos lados.
    // El centro porteño va a 22 m fijos (centro.js): ahí el relieve no hace falta.
    const llano = centroDe(i, j)?.min === 1;
    const demOwn = pideDem(this.dem, key, () => (this.dead ? Promise.reject() : demTile(di, dj)), first && !llano ? { esperas: ESPERAS, avisa: (k) => (this.reintento = k) } : {}),
      nearDem = new Map();
    for (const ox of [-1, 0, 1])
      for (const oz of [-1, 0, 1]) {
        if ((!ox && !oz) || (ox && (i & 3) !== (ox < 0 ? 0 : 3)) || (oz && (j & 3) !== (oz < 0 ? 0 : 3))) continue;
        const k = di + ox + "," + (dj + oz);
        nearDem.set(ox + "," + oz, pideDem(this.dem, k, () => demTile(di + ox, dj + oz), first ? { esperas: ESPERAS } : {}));
      }
    while (this.dem.size > 16) this.dem.delete(this.dem.keys().next().value);
    template ??= request("https://tiles.openfreemap.org/planet")
      .then((r) => r.json())
      .then((d) => d.tiles[0])
      .catch((e) => {
        template = null;
        throw e;
      });
    const inZone =
      i >= 5511 &&
      i <= 5521 &&
      j >= 9854 &&
      j <= 9864 &&
      !["5513-9854", "5520-9855"].includes(i + "-" + j);
    const [cx, cz] = project(-34.603709, -58.381627);
    const nucleo = Math.hypot(i - cx, j - cz) <= 2.5;
    const enDistrito = (x, z) => nucleo && buildZone(x - this.district.root.position.x, z - this.district.root.position.z); // covers() es falso hasta que arranca su worker
    // Cuánto pasa a cemento lo casi negro de la foto. La ciudad también (tanda 20): en Palermo el lote quedaba negro contra la vereda.
    const centroK = { value: nucleo ? 1 : 0 };
    const sentinel =
      "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/14/" +
      j +
      "/" +
      i +
      ".jpg";
    // Ortofoto del IGN (si hay vuelo): se baja y se mide en un worker mientras se arma la tesela.
    const ortho = requestOrtho(i, j, sentinel);
    // Lo de OSM para el costado de las rutas (roadside.js): se pide ya, se usa después de las casas.
    const rutas = roadsideData(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => null);
    // El centro del pueblo (pueblos.js): plaza, iglesia, municipalidad, estación... `?pueblos=0` lo apaga.
    const centros = /[?&]pueblos=0/.test(globalThis.location?.search || "") ? null : pueblosAt(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => null);
    // Barrios populares del RENABAP (villa.js): se pide ya, se usa al armar las casas y la calle.
    const villa = popularZones(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => null);
    const censo = hogares(i, j),
      tejido = cargarTejido((i - this.x) * this.size, (j - this.z) * this.size, this.size, (x, z) => this.ll(x, z)),
      usos = cargarUsos((i - this.x) * this.size, (j - this.z) * this.size, this.size, (x, z) => this.ll(x, z));
    // Invernaderos, parques solares y montes frutales de OSM (rural.js).
    const colectivos = busDatos(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => null);
    // Los carriles con flecha de OSM (turn:lanes): el mismo archivo que usa el tránsito.
    const giros = girosDe(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => []);
    const agro = ruralAt(i, j, (fi, fj) => [(fi - this.x) * this.size, (fj - this.z) * this.size]).catch(() => null);
    const [buf, dem, img, known, packed, outside, details, poi] = await Promise.all([
      this.vector(i, j),
      demOwn,
      bitmap(sentinel).catch(() => null),
      fuelData,
      inZone
        ? request("/escobar/" + i + "-" + j + ".bin")
            .then((r) => r.arrayBuffer())
            .catch(() => null)
        : null,
      // Fuera de Escobar: GlobalBuildingAtlas (contorno y altura de cada edificio, leído del GeoParquet público) y, si no
      // responde, Overture (alturas estimadas). El centro porteño también (menos lo que arma district.js): iba con los
      // edificios de OSM y nada más, que en Almagro son 604 de 13 000, sin planta baja y con las manzanas vacías.
      !inZone
        ? Promise.race([
            gbaFootprints(i, j, (i - this.x) * this.size, (j - this.z) * this.size, this.size),
            new Promise((ok) => setTimeout(ok, 30000)),
          ])
            .catch(() => null)
            .then(
              (gba) =>
                (gba && { gba }) ||
                footprints(i, j, (i - this.x) * this.size, (j - this.z) * this.size, this.size)
                  .then((overture) => overture && { overture })
                  .catch(() => null),
            )
        : null,
      osmDetails(i, j, (fi, fj) => [
        (fi - this.x) * this.size,
        (fj - this.z) * this.size,
      ]).catch(() => null),
      shopsAt(i, j, (i - this.x) * this.size, (j - this.z) * this.size, this.size).catch(() => null),
    ]);
    // Sin relieve no hay lugar: salía plana y a nivel del mar, en la montaña un pozo de cientos de metros al lado de la vecina. Falla y se
    // vuelve a pedir, como la que no bajó. (undefined: se pidió sin relieve. El mar sí tiene relieve: las dos fuentes responden 0.)
    if (dem === null && !llano) throw Error("No bajó el relieve " + key);
    this.reintento = 0;
    await this.listos; // los modelos de autos y motos (main.js)
    await pause(); // después de: datos
    const layers = new VectorTile(new Pbf(new Uint8Array(buf))).layers;
    const overture = outside?.overture,
      gba = outside?.gba;
    const S = this.size,
      X = (i - this.x) * S,
      Z = (j - this.z) * S;
    const group = new T.Group(),
      roads = [],
      roundabouts = [],
      oneways = [],
      cells = new Map(),
      walls = new Batch(),
      adjacent = new Batch(),
      solid = new Batch(),
      lines = new Batch(),
      grass = new Batch(),
      faldas = (grass.falda = new Batch()), // el pie de los terraplenes, mezclado con el campo (bridges.js)
      balasto = new Batch(), // el de las vías, mezclado con el pasto (rail.js)
      // Pasto del mapa base: tapa el piso mientras no hay foto. Con la ortofoto se saca (la foto
      // es la verdad: el polígono de pasto del Jumbo de Escobar tapaba el estacionamiento entero).
      cover = new Batch();
    const [ox, oz] = project(-34.603709, -58.381627);
    const mx = (ox - this.x) * S,
      mz = (oz - this.z) * S;
    const capital = Math.hypot(i - ox, j - oz) < 5;
    const acequias = acequiaZone(...this.ll(X + S / 2, Z + S / 2));
    const city = cityStyle(...this.ll(X + S / 2, Z + S / 2));
    // Color de la vereda según la región (regional.js): baldosa vainilla en la Capital, más gris afuera.
    await loadTechos(); // antes de regional(): el color de la calle de la Quebrada sale también del censo
    const { calle: { vereda: walk, pasto: walkGrass, amarillo: pintaCordon, raya }, arboleda } = regional(...this.ll(X + S / 2, Z + S / 2));
    const near = new Map();
    for (const [k, pr] of nearDem) {
      const d = await pr;
      if (d && dem && d.n === dem.n) near.set(k, d.h);
    }
    const nearH = (ox, oz) => near.get(ox + "," + oz) || null;
    const demHeight = (x, z) => (dem ? sampleDemAcross(dem.h, dem.n, i, j, X, Z, S, x, z, nearH) : 0);
    const enCentro = centroDe(i, j),
      pesoC = enCentro && ((x, z) => pesoCentro(i + (x - X) / S, j + (z - Z) / S));
    // Aeropuertos (aeropuerto.js): el terreno sale nivelado desde acá. null en casi todas las teselas.
    const aero = juntos(await aeropuertosCerca(this, project, X, Z, S));
    const sinNivelar = (x, z) => {
      const k = pesoC ? pesoC(x, z) : 0; // el centro porteño a 22 m, mezclado con el terreno (centro.js)
      return k ? mezclaCentro(k, k < 1 ? demHeight(x, z) : 0) : demHeight(x, z);
    };
    const rawHeight = aero ? (x, z) => aero.altura(x, z, sinNivelar) : sinNivelar;
    // Bioma de la tesela (biomes.js): color de los caminos de tierra y lo que crece en el campo.
    await loadBiomes();
    const bioma = biomeOf(biome(...this.ll(X + S / 2, Z + S / 2), dem ? rawHeight(X + S / 2, Z + S / 2) : undefined));
    // El color del suelo, por esquina de la tesela y mezclado adentro (tanda 20): con un solo bioma por tesela, el suelo cambiaba de
    // marrón a gris en una línea recta a 40 m del auto (Dina Huapi). La esquina la comparten cuatro teselas y a todas les da igual.
    const esquinas = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => biomeOf(biome(...this.ll(X + a * S, Z + b * S), dem ? rawHeight(X + a * S, Z + b * S) : undefined)));
    const mezclado = esquinas.some((o) => o.id !== bioma.id || o.geo.id !== bioma.geo.id || o.piso !== bioma.piso);
    const sites = [];
    for (const site of known) {
      const [u, v] = project(...site.ll);
      if (u < i - 0.06 || u > i + 1.06 || v < j - 0.06 || v > j + 1.06)
        continue;
      sites.push(new Forecourt(site, (u - this.x) * S, (v - this.z) * S));
    }
    // Retail POIs expose fuel even when a map tile omits the roof classification.
    each("poi", (p, r) => {
      if (p.class !== "fuel" && p.subclass !== "fuel") return;
      const [x, z] = r[0][0];
      if (sites.some((s) => Math.hypot(x - s.x, z - s.z) < 70)) return;
      sites.push(
        new Forecourt(
          {
            brand: p.brand || p.name || "SERVICIO",
            w: 18,
            d: 12,
            angle: 0,
            source: "estimated",
            ll: this.ll(x, z),
          },
          x,
          z,
        ),
      );
    });
    // Que miren a la calle (orientar). Se decide una vez por estación: la del borde la arman dos teselas y tiene que dar igual. Con las calles
    // de la tesela que la contiene, no de la que llega primero (duenia.js); si ésa no baja, con las de acá.
    if (sites.length) {
      const propias = callesDeCapa(layers.transportation, X, Z, S, WIDTHS), otras = new Map([[i + "," + j, propias]]);
      this.frentes ||= new Map();
      for (let k = 0; k < sites.length; k++) {
        const s = sites[k], clave = Math.round(s.x) + "," + Math.round(s.z);
        if (!this.frentes.has(clave)) {
          const [di, dj] = duenia(s.x, s.z, this.x, this.z, S), de = di + "," + dj;
          if (!otras.has(de)) otras.set(de, await this.vector(di, dj).then((b) => callesDeCapa(new VectorTile(new Pbf(new Uint8Array(b))).layers.transportation, (di - this.x) * S, (dj - this.z) * S, S, WIDTHS)).catch(() => propias));
          this.frentes.set(clave, orientar(s, otras.get(de)));
        }
        const q = this.frentes.get(clave);
        if (q) sites[k] = new Forecourt({ ...s, orientada: true, angle: q.angle, ...(q.yard && { yard: q.yard }) }, s.x + q.dx, s.z + q.dz);
      }
    }
    // Autódromo (autodromo-pista.js): sus marcas van con las estaciones para que árboles, casas y cercos le dejen lugar.
    const pista = await pistaCerca(this, project, X, Z, S);
    if (pista) sites.push(...pista.marcas(X, Z, S));
    // Lugares hechos a mano (hitos.js): reservan su lote igual; el modelo lo pone hitos-vista.js al acercarse.
    const hitos = hitosCerca(this, project, X, Z, S);
    for (const h of hitos) sites.push(...h.marcas(X, Z, S));
    if (aero) {
      // Los surtidores de combustible de aviación que figuran como estación de servicio, en plena plataforma.
      for (let k = sites.length; k--; ) if (sites[k] instanceof Forecourt && aero.adentro(sites[k].x, sites[k].z)) sites.splice(k, 1);
      sites.push(...(await stepped(aero.marcas(X, Z, S), pause)).value);
    }
    // El centro del pueblo (pueblos.js): elige lugar antes de armar calles y casas; la geometría, al acercarse.
    let pueblo = null;
    if (centros) {
      const calles = [],
        vias = [],
        r = await rutas;
      each("transportation", (p, lines, type) => {
        if (type !== 2 || p.brunnel === "tunnel") return;
        if (p.class === "rail") vias.push(...lines);
        else if (WIDTHS[p.class]) for (const l of lines) for (let k = 1; k < l.length; k++) calles.push([...l[k - 1], ...l[k], WIDTHS[p.class]]);
      });
      pueblo = await new Pueblo({ datos: await centros, caja: [X, Z, S], calles, vias, huellas: gba || overture || [], ll: (x, z) => this.ll(x, z), hitos,
        fuera: (x, z) => this.district.covers(x, z), cementerios: r?.cemeteries, silos: r?.silos }).colocar(relax);
      sites.push(...pueblo.marcas());
    }
    // Taller (taller-lote.js): a lo sumo uno por tesela, reservado antes de armar calles y casas.
    if (!capital || Math.hypot(i - ox, j - oz) > 1.5) {
      const roads = [],
        buildings = [],
        blocked = [];
      each("transportation", (p, r, type) => {
        if (type !== 2 || p.brunnel === "tunnel" || !(WIDTHS[p.class] || p.class === "rail")) return;
        const ok = !p.brunnel && !p.ramp && !p.layer && p.surface !== "unpaved";
        for (const path of r) roads.push({ path, w: WIDTHS[p.class] || 8, kind: p.class, ok });
      });
      each("building", (p, r, type) => {
        if (type === 3) for (const ring of r) buildings.push({ ring, h: p.render_height || 5 });
      });
      for (const name of ["water", "park", "landuse"])
        each(name, (p, r, type) => {
          if (type === 3 && !["residential", "suburb", "quarter", "neighbourhood", "commercial", "retail", "industrial", "national_park", "protected_area"].includes(p.class)) blocked.push(...r);
        });
      const shop = placeWorkshop({ i, j, roads, buildings, blocked, sites, level: rawHeight, box: [X, Z, S] });
      if (shop) sites.push(shop);
    }
    // Rutas con vida (rutas-vida-lote.js): paradores, puestos, altares, garitas y avisos de animales.
    const costados = capital ? [] : placeCostados({ i, j, ...gather(each, WIDTHS), sites,
      avoid: [...avoided(await rutas), ...(await peajes).map(([lat, lon]) => { const [u, v] = project(lat, lon); return { x: (u - this.x) * S, z: (v - this.z) * S, r: 450 }; })],
      level: rawHeight, ll: (x, z) => this.ll(x, z), bioma: bioma.id, box: [X, Z, S] });
    sites.push(...costados.filter((s) => s.costado !== "aviso"));
    // El taller, a la altura de su calle: con la del centro del lote, en una ladera suave la entrada era un escalón (RN 40 en Esquel).
    for (const s of sites) s.level = s.nivel ? s.nivel(rawHeight) : rawHeight(s.x, s.z);
    const conHitos = (x, z) => {
      for (const h of hitos)
        if (Math.abs(x - h.x) < h.reach + (h.ficha.talud ?? 12) && Math.abs(z - h.z) < h.reach + (h.ficha.talud ?? 12) && h.borde(x, z) < (h.ficha.talud ?? 12)) return h.altura(x, z, rawHeight);
      return rawHeight(x, z);
    };
    // Los de cerca de cada punto, por celdas de 64 m: esto se pregunta cientos de miles de veces por tesela y recorrerlos todos era
    // más de un segundo. Con 20 m de más: `despejar` corre las estaciones hasta 16.
    const cerca = new Map();
    let anotados = -1;
    const sitesNear = (x, z) => {
      if (anotados !== sites.length) {
        cerca.clear();
        anotados = sites.length;
        for (const s of sites)
          if (!s.pista)
            for (let a = Math.floor((s.x - 120) / 64); a <= Math.floor((s.x + 120) / 64); a++)
              for (let b = Math.floor((s.z - 120) / 64); b <= Math.floor((s.z + 120) / 64); b++) {
                const k = a * 65536 + b;
                if (!cerca.has(k)) cerca.set(k, []);
                cerca.get(k).push(s);
              }
      }
      return cerca.get(Math.floor(x / 64) * 65536 + Math.floor(z / 64)) || NADA;
    };
    const terrain = (x, z) => {
      for (const s of sitesNear(x, z)) {
        if (Math.abs(x - s.x) > 100 || Math.abs(z - s.z) > 100) continue;
        const edge = s.yardEdge(x, z);
        if (edge < 0) return s.level;
        if (edge < 20) {
          const t = edge / 20;
          return T.MathUtils.lerp(
            s.level,
            rawHeight(x, z),
            t * t * (3 - 2 * t),
          );
        }
      }
      return pista ? pista.altura(x, z, rawHeight(x, z)) : hitos.length ? conHitos(x, z) : rawHeight(x, z);
    };
    // Relieve conducible (relieve.js): hasta que se gradúan las calles es el terreno de arriba; después,
    // con terraplenes, desmontes, cunetas, cauces y espejos de agua.
    const relief = new Relief(terrain, { X, Z, S }),
      costa = new Defensas(); // la baranda del murallón (agua-vista.js)
    // El centro porteño está nivelado a 22 m (rawHeight): es todo ciudad, sin terraplenes de ruta.
    relief.allUrban = enCentro?.min >= 1;
    if (enCentro) relief.centro = { peso: pesoC, dem: demHeight };
    relief.pedregal = (x, z) => pedregal(...this.ll(x, z)); // ríos y lagos de montaña, de canto rodado (agua.js)
    const height = (x, z) => relief.at(x, z);
    // El agua oscura de la foto se medía como copas: árboles parados en el Nahuel Huapi.
    const enAgua = (x, z) => (!!relief.agua && relief.agua.orilla(x, z) > -0.5) || relief.enFuente(x, z);
    // Altura del suelo que se ve (la malla), cuando ya está armada (drawnHeight).
    let drawn = null,
      mallaSuelo = null,
      desnivel = 0; // m entre lo más alto y lo más bajo de la tesela
    const stations = sites.filter(
      (s) => !s.costado && !s.pista && s.x >= X && s.x < X + S && s.z >= Z && s.z < Z + S,
    );
    // Con el relieve puesto la malla del suelo sale de relieve.js (más abajo): armar ésta era tiempo perdido.
    const ground = RELIEF_ON ? new T.BufferGeometry() : new T.PlaneGeometry(S, S, 128, 128);
    if (!RELIEF_ON) {
      ground.rotateX(-pi / 2);
      ground.translate(X + S / 2, 0, Z + S / 2);
      const pos = ground.attributes.position;
      for (let n = 0; n < pos.count; n++) pos.setY(n, height(pos.getX(n), pos.getZ(n)) - 0.16);
      ground.computeVertexNormals();
    }
    const tex = img ? coser(groundTexture(img, 4), i, j) : null; // el borde, igual al de la vecina
    const mat = new T.MeshLambertMaterial({
      map: tex,
      color: img ? 0xffffff : (bioma.paja?.[0] ?? bioma.pasto ?? 0x8f9865), // de respaldo, el del bioma
      side: T.DoubleSide,
    });
    mat.userData.local = true;
    // photo = 1 cuando el mapa es la ortofoto: se deja de pintar pasto genérico encima y sólo se
    // le suma el grano fino de la textura de pasto para que no se vea lavada de cerca.
    const photo = { value: 0 };
    const sal = { value: 0 }; // 1 si la tesela toca un humedal del mapa: ahí, lo blanco de la foto es un salar (agua-salar.js)
    const tint = !!packed;
    // Cuánto de planta dice el satélite (WorldCover) en cada punto; llega después que la tesela.
    const vegeta = { value: sinVegeta };
    mat.addEventListener("dispose", () => vegeta.value !== sinVegeta && vegeta.value.dispose());
    // Con sólo el Sentinel (sin vuelo del IGN: Pergamino, el campo) la foto es de 8 m por píxel y un
    // lote entero salía de un verde liso: se le suma el grano del pasto y manchas suaves (datos).
    mat.customProgramCacheKey = () => "suelo" + (tint ? 1 : 0) + (img ? "s" : "") + (mezclado ? "m" : "");
    mat.onBeforeCompile = (shader) => {
      atlasGround(shader);
      shader.uniforms.localGrass = { value: lawn };
      shader.uniforms.photo = photo;
      shader.uniforms.salK = sal;
      shader.uniforms.vegeta = vegeta;
      shader.uniforms.vegetaCaja = { value: new T.Vector3(X, Z, S) };
      // Laderas y taludes (datos): la foto se proyecta desde arriba y en una pendiente se estira (y en
      // el desmonte de la ruta quedaba la franja oscura del borde de la calzada). Pasando ~28° el piso
      // pasa a la tierra del bioma (roja en Misiones) con el grano en tres planos (triplanar) y el
      // pasto que se queda hasta ~40°; pasando ~46°, roca. Medido con WorldCover contra la pendiente
      // del DEM (datos/pendiente_cobertura.py): en Copina, Uspallata y Bariloche hasta 40° sigue habiendo
      // pasto, arbustos o árboles en más del 75 %; el suelo desnudo pasa al 93 % recién arriba de 40°.
      shader.uniforms.soilColor = { value: new T.Color(bioma.tierra ?? 0x8c7358) };
      // Pasto del bioma (biomas): el pasto genérico y el de las laderas, teñidos por bioma.pasto respecto del
      // verde de siempre (0x81965a, que da 1, 1, 1), y en .w cuánto más salen las manchas secas. En Corrientes
      // salía un césped verde chillón y en las laderas de Copina, verde de jardín.
      shader.uniforms.grassK = { value: grassTint(bioma.pasto) };
      // Saturación máxima de la foto: en las sierras el pajonal seco salía naranja (en la ruta es paja grisácea).
      shader.uniforms.photoSat = { value: bioma.id === "serrano" || bioma.id === "pastizal" ? 0.42 : (bioma.satFoto ?? 1) };
      shader.uniforms.monteK = { value: bioma.tupido ? 1 : 0 };
      // Pajonal (biomes.js, `paja`): su color y cuánto manda sobre la foto; y la roca del bioma en los cortes (tanda 16).
      const straw = new T.Color(bioma.paja?.[0] ?? 0);
      shader.uniforms.strawK = { value: new T.Vector4(straw.r, straw.g, straw.b, bioma.paja?.[1] ?? 0) };
      shader.uniforms.rockColor = { value: new T.Color(bioma.roca ?? mixHex(bioma.tierra ?? 0x8c7358, 0x8f8a82, 0.5)) }; // sin dato, la tierra del lugar agrisada
      const geo = coloresDe(bioma.geo); // la roca de la zona (geologia.js, roca.js): estratos, bloques y grietas con relieve
      Object.assign(shader.uniforms, uniformesDeRoca(), nieveUniforms, { rocaForma: { value: bioma.geo.forma }, rocaA: { value: geo.rocaA }, rocaB: { value: geo.rocaB }, rocaK: { value: geo.rocaK } });
      const porEsquina = {
        ...Object.fromEntries(["rocaA", "rocaB", "rocaK"].map((k) => [k, ["vec3", (o) => coloresDe(o.geo)[k]]])),
        soilColor: ["vec3", (o) => new T.Color(o.tierra ?? 0x8c7358)],
        grassK: ["vec4", (o) => grassTint(o.pasto)],
        photoSat: ["float", (o) => (o.id === "serrano" || o.id === "pastizal" ? 0.42 : (o.satFoto ?? 1))],
        monteK: ["float", (o) => (o.tupido ? 1 : 0)],
        strawK: ["vec4", (o) => { const c = new T.Color(o.paja?.[0] ?? o.pasto ?? 0x8f9865); return new T.Vector4(c.r, c.g, c.b, o.paja?.[1] ?? 0); }],
        rockColor: ["vec3", (o) => new T.Color(o.roca ?? mixHex(o.tierra ?? 0x8c7358, 0x8f8a82, 0.5))],
      };
      if (mezclado)
        for (const [n, [, f]] of Object.entries(porEsquina)) {
          delete shader.uniforms[n];
          shader.uniforms[n + "E"] = { value: esquinas.map(f) };
        }
      if (mezclado) shader.uniforms.cajaE = { value: new T.Vector3(X, Z, S) };
      shader.uniforms.wet = rainUniforms.wet;
      shader.uniforms.centroK = centroK;
      shader.uniforms.rellenoK = { value: RELLENO && relief.agua ? 1 : 0 };
      shader.vertexShader =
        "attribute vec2 orilla; varying vec2 vOrilla; attribute float canto; varying float vCanto; varying vec3 groundN; varying float groundY;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n groundN=normal; groundY=position.y; vOrilla=orilla; vCanto=canto;");
      shader.fragmentShader =
        "uniform vec3 rocaA; uniform vec3 rocaB; uniform vec3 rocaK;\n" + ROCA_GLSL + NIEVE_GLSL +
        "uniform sampler2D vegeta; uniform vec3 vegetaCaja; uniform sampler2D localGrass; uniform float rellenoK; uniform float centroK; uniform vec4 strawK; uniform vec3 rockColor; uniform float photo; uniform float photoSat; uniform float monteK; uniform vec3 soilColor; uniform vec4 grassK; uniform float wet; varying vec2 vOrilla; varying float vCanto; varying vec3 groundN; varying float groundY;\n" +
        // Ruido suave para las manchas secas del pasto (gráficos).
        // Sin seno: con sin()*43758 la misma esquina daba otro valor según cómo la calculara la placa desde cada celda, y el suelo
        // salía con parches de bordes rectos (estepa de Bariloche).
        ruidoGLSL("groundNoise") + "\n" +
        MEZCLA_GLSL.replaceAll("roadNoise", "groundNoise") +
        "uniform float salK;\n" + SALAR_GLSL +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        // De lejos, el color medio del pasto en vez del dibujo repetido (ver roadMat).
        float lejosK=smoothstep(18.,100.,length(vViewPosition));
        ${img ? `// La foto aérea como albedo (gráficos con datos, tanda 5): ya trae el sol del vuelo y acá se
        // ilumina otra vez, así que el cemento claro salía casi blanco (la plaza de Mendoza) y la sombra
        // horneada de cada árbol y cada casa quedaba negra al lado de la sombra de verdad. La luminancia
        // va por una curva (exponente 0,85, x0,8) que levanta lo oscuro y comprime lo que pasa de 0,35
        // hasta un tope de ~0,5 (cemento viejo al sol); el color se conserva.
        { float pl=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float tl=pow(pl+1e-4,.85)*.8;
          tl=tl<.35?tl:.35+.15*(1.-exp(-(tl-.35)/.15));
          diffuseColor.rgb*=tl/max(pl,1e-4); }` : ""}
        // Centro porteño: la foto satelital trae la sombra de los edificios altos y entre calzadas y en los pulmones de manzana
        // quedaban manchas casi negras (Corrientes, 9 de Julio). Lo oscuro va de cemento.
        if(centroK>0.){ float cl=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          // El césped de las plazoletas también es oscuro: lo verde se queda, salvo lo casi negro.
          cl+=.16*smoothstep(.02,.05,cl)*clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))/max(diffuseColor.g,.001)*5.,0.,1.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.225,.205)*(.85+.3*groundNoise(atlasPos/3.)),centroK*(1.-smoothstep(.07,.2,cl))); }
        // Dominante celeste de la ortofoto del IGN (datos, tanda 7): en el AMBA (vuelos 2013 y 2015) el
        // pasto y las copas tienen tanto azul como rojo (media 58, 71, 61 en Escobar, -34.3182 -58.7602) y
        // en el juego el suelo salía verde turquesa; en la foto de la calle es verde amarillento. Sólo con
        // la ortofoto (photo) y en lo verde: se baja el azul hasta un 50 %.
        { vec3 oc=diffuseColor.rgb; float og=clamp((oc.g-max(oc.r,oc.b))/max(oc.g,.001)*2.5,0.,1.);
          diffuseColor.b*=1.-.5*photo*og; }
        // Lo azulado de la foto (sombras largas y nieve en Bariloche): en el suelo se veía como manchas azules y
        // blancas. El agua es otra malla, así que acá nada es azul: va al color de la tierra con esa luminancia.
        { vec3 bc=diffuseColor.rgb; float bl=clamp((bc.b-max(bc.r,bc.g*.97))/max(bc.b,.001)*6.,0.,1.);
          float bL=min(dot(bc,vec3(.3,.59,.11)),.26);
          diffuseColor.rgb=mix(bc,mix(vec3(1.),soilColor/max(dot(soilColor,vec3(.3,.59,.11)),.01),.6)*bL,bl); }
        { float hi=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),lo=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
          float sat=(hi-lo)/max(hi,.001);
          if(sat>photoSat){ float gl=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(gl),diffuseColor.rgb,photoSat/sat); } }
        // Lo verde de la foto, teñido por el pasto del bioma (biomas): el Sentinel de Corrientes es verde
        // chillón. Con el tinte de siempre (1, 1, 1, 0) no cambia nada.
        vec3 pc=diffuseColor.rgb; float greenP=clamp((pc.g-max(pc.r,pc.b))/max(pc.g,.001)*2.5,0.,1.);
        vec3 py=pc*grassK.rgb; py=mix(py,vec3(dot(py,vec3(.3,.59,.11))),grassK.w);
        diffuseColor.rgb=mix(pc,py,greenP);
        // Pasto seco o monte en una foto gris (vuelos de invierno): parecía asfalto, y en Ultra tomaba hasta su grano (Maschwitz, 23/12).
        // Donde el satélite ve plantas y la foto casi no tiene color, el del pasto del bioma con la luz de la foto, y manchas secas.
        { float hv=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),sv=(hv-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))/max(hv,.001);
          vec4 vt=textureLod(vegeta,clamp((atlasPos-vegetaCaja.xy)/vegetaCaja.z,.002,.998),0.); float vk=vt.r*(1.-smoothstep(.3,.55,sv))*(1.-greenP*.6);
          if(vk>.01){
            float vl=dot(diffuseColor.rgb,vec3(.3,.59,.11)),vn=vt.g*.55+.225; if(lejosK<.99) vn+=(groundNoise(atlasPos/5.3+7.)-.5)*.45*(1.-lejosK);
            vec3 vc=mix(vec3(.16,.2,.075)*grassK.rgb,vec3(.27,.24,.12)*mix(vec3(1.),grassK.rgb,.5),smoothstep(.38,.72,vn));
            diffuseColor.rgb=mix(diffuseColor.rgb,vc*clamp(.45+.55*vl/.2,.55,1.35),vk*.9); }
          // Pasto pastel (Villa María, Escobar): con el sol del juego encima, lo verde claro de la foto salía 164,156,106 donde las fotos de la calle
          // dan ~116,102,89. Lo claro de las plantas baja a la mitad (con 35 % en la punta de la curva no se notaba); lo que ya es oscuro no cambia.
          // En una ciudad el satélite dice "construido" (vt.r 0) aunque sea una plaza o la barranca de la costanera (Rosario): ahí decide
          // el color de la foto, verde o verde amarillento y no tierra.
          float pasto=photo*smoothstep(.1,.28,(pc.g-pc.b)/max(pc.g,.001))*smoothstep(-.07,.01,(pc.g-pc.r)/max(pc.g,.001));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.49,.49),max(vt.r,pasto)*smoothstep(.07,.19,dot(diffuseColor.rgb,vec3(.3,.59,.11))));
          // Monte y estepa: el satélite promedia la arena con los arbustos y el fondo salía arena clara, donde las fotos dan un arbustal oliva casi
          // cerrado. De cerca, a manchones entre los arbustos de verdad; de lejos, donde ya no se dibujan, cerrado.
          if(monteK>0.){
            float ml=dot(diffuseColor.rgb,vec3(.3,.59,.11)),mn=vt.g*.6+.2; if(lejosK<.99) mn+=(groundNoise(atlasPos/2.6+3.)-.5)*.7*(1.-lejosK);
            vec3 mc=mix(vec3(.1,.103,.055),vec3(.19,.16,.1),smoothstep(.35,.75,mn))*clamp(.6+.4*ml/.3,.6,1.1);
            diffuseColor.rgb=mix(diffuseColor.rgb,mc,monteK*max(vt.r,.65)*mix(.25+.6*smoothstep(.36,.62,mn),.85,lejosK)); } }
        // Pajonal de las sierras (tanda 16): de la foto queda la luminancia, comprimida (las sombras de las quebradas y
        // de las rocas ya las hace el sol del juego), y el color es el de la paja, con lomos de granito que asoman.
        if(strawK.w>0.){
          float sl=dot(diffuseColor.rgb,vec3(.3,.59,.11)),st=dot(strawK.rgb,vec3(.3,.59,.11));
          float tuftN=groundNoise(atlasPos/1.1)*.55+groundNoise(atlasPos/3.7)*.45;
          vec3 sc=strawK.rgb*clamp(.62+.38*sl/st,.6,1.35)*(.5+.55*tuftN+1.1*(dot(texture2D(localGrass,atlasPos*.21,5.*lejosK).rgb,vec3(.333))-.2));
          sc=mix(sc,sc*vec3(.86,.96,.8),smoothstep(.45,.75,groundNoise(atlasPos/19.+5.))*.7);
          float slab=groundNoise(atlasPos/13.+40.)*.55+groundNoise(atlasPos/4.3)*.3+groundNoise(atlasPos/1.3)*.15;
          float bareK=smoothstep(.6,.68,slab+.5*(1.-normalize(groundN).y));
          vec3 rc=rockColor*(.45+.5*groundNoise(atlasPos/.55)*groundNoise(atlasPos/2.1)+.25*groundNoise(atlasPos/7.));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(sc,rc,bareK),strawK.w);
        }
        vec3 grassTint=texture2D(localGrass,atlasPos*.075,5.*lejosK).rgb*mix(1.,.72+.3*groundNoise(atlasPos/9.+3.)+.26*groundNoise(atlasPos/1.6),lejosK);
        // Río en la foto donde hoy hay tierra (el parque ganado al río de la Costanera Norte; el vuelo es de 2013): quedaba
        // un suelo casi negro. Lo más oscuro que la sombra de un árbol, en las teselas con agua, va de pasto.
        if(rellenoK>0.) diffuseColor.rgb=mix(diffuseColor.rgb,grassTint*vec3(.5,.78,.4)*grassK.rgb,rellenoK*photo*.85*(1.-smoothstep(.04,.065,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)))));
        ${tint ? "vec3 lawnTint=grassTint*vec3(.37,.6,.3)*grassK.rgb; float dryGround=smoothstep(.5-grassK.w,.8,groundNoise(atlasPos/27.)*.7+groundNoise(atlasPos/7.+9.)*.3); lawnTint=mix(lawnTint,vec3(.6,.52,.33)*dot(lawnTint,vec3(.3,.59,.11))*2.,dryGround*.65); diffuseColor.rgb=mix(diffuseColor.rgb,lawnTint,.63*(1.-photo)*(1.-.85*monteK));" : ""}
        float fine=dot(texture2D(localGrass,atlasPos*.29,5.*lejosK).rgb,vec3(.333));
        diffuseColor.rgb*=mix(1.,clamp(fine/.23,.55,1.5),.42*max(photo,${img ? ".85" : "0."}));
        ${img ? "diffuseColor.rgb*=.9+.22*groundNoise(atlasPos/5.)+.1*groundNoise(atlasPos/1.3);" : ""}
        ${img ? `// Sólo Sentinel (datos, tanda 7): a 8 m por píxel, cerca de la cámara un píxel tapa todo el cuadro
        // y la estepa de Chubut salía de un ocre liso. Hasta ~150 m se le suman manchas de la tierra del bioma
        // con grano (a la luminancia de la foto: no cambia el brillo), donde la foto no es verde.
        { float nd=(1.-smoothstep(50.,150.,distance(atlasPos,cameraPosition.xz)))*(1.-photo)*(1.-greenP);
          float pat=smoothstep(.42,.72,groundNoise(atlasPos/2.3)*.6+groundNoise(atlasPos/.7)*.4);
          float gr=dot(texture2D(localGrass,atlasPos*.6,5.*lejosK).rgb,vec3(.333));
          float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
          vec3 bare=soilColor*(lum/max(dot(soilColor,vec3(.3,.59,.11)),.01))*clamp(.6+gr*1.8,.6,1.4);
          diffuseColor.rgb=mix(diffuseColor.rgb*clamp(.75+gr*1.1,.8,1.25),bare,pat*.7)*nd+diffuseColor.rgb*(1.-nd); }` : ""}
        // Centro porteño: pasto sólo donde hay plaza o cantero (centro-suelo.js); lo demás es vereda.
        if(centroK>.95){ float pz=textureLod(vegeta,clamp((atlasPos-vegetaCaja.xy)/vegetaCaja.z,.002,.998),0.).b;
          float ve=max(smoothstep(-.02,.06,(diffuseColor.g-max(diffuseColor.r*.97,diffuseColor.b))/max(diffuseColor.g,.001)),smoothstep(.14,.28,(diffuseColor.g-diffuseColor.b)/max(diffuseColor.g,.001)))*(1.-smoothstep(.25,.6,pz));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.24,.22)*(.82+.36*groundNoise(atlasPos/2.3)),ve);
          float gris=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(diffuseColor.rgb,gris*vec3(1.03,1.,.94),.75*(1.-smoothstep(.25,.6,pz))); }
        vec3 gN=normalize(groundN);
        float steep=1.-gN.y;
        // La pendiente viene por vértice: el paso de pasto a tierra seguía los triángulos de la malla, en zigzag (RP 65). Se corre unos metros.
        float steepM=steep+((groundNoise(atlasPos/5.3+11.)-.5)*.2+(groundNoise(atlasPos/2.1+4.)-.5)*.09)*smoothstep(.02,.1,steep)*(1.-smoothstep(.3,.5,steep));
        vec3 rocaP=vec3(atlasPos.x,groundY,atlasPos.y),rocaDx=dFdx(rocaP),rocaDy=dFdy(rocaP);
        vec3 tw=abs(gN)+.001; tw/=tw.x+tw.y+tw.z;
        float grain=dot(texture2D(localGrass,vec2(atlasPos.x,groundY)*.11,5.*lejosK).rgb,vec3(.333))*tw.z
          +dot(texture2D(localGrass,vec2(atlasPos.y,groundY)*.11,5.*lejosK).rgb,vec3(.333))*tw.x
          +dot(texture2D(localGrass,atlasPos*.11,5.*lejosK).rgb,vec3(.333))*tw.y;
        float blot=groundNoise(vec2(atlasPos.x+atlasPos.y,groundY)/3.)*.6+groundNoise(atlasPos/9.)*.4;
        vec3 soil=soilColor*clamp(.55+grain*2.,.6,1.45)*(.85+.3*blot);
        // Rotura de los bordes entre pasto, tierra y roca: sin esto el corte de la ruta era una banda pareja de borde neto.
        float roto=steep>.04?groundNoise(vec2(atlasPos.x+atlasPos.y*.6,groundY*.8+atlasPos.y*.8)/1.4)*.6+groundNoise(vec2(atlasPos.x-atlasPos.y,groundY)/.45)*.4-.5:0.;
        // La roca de la zona (roca.js). Entra según su ficha: el granito de las sierras y los colorados del NOA, desde ~30°; donde la
        // tapa el monte, desde ~45°. Parte del tono sale de la foto (en Uspallata o Purmamarca cada cerro es de un color), sin lo verde.
        float rocaE=smoothstep(rocaK.y,rocaK.y+.12,steep+(blot-.5)*.12+roto*.22);
        vec3 rock=rockColor;
        if(rocaE>0.){
          vec3 tono=vec3(1.);
          ${img ? `{ vec3 fc=textureLod(map,vMapUv,4.).rgb; float fl=max(dot(fc,vec3(.3,.59,.11)),.004),fv=clamp((fc.g-max(fc.r,fc.b))/max(fc.g,.001)*6.,0.,1.);
            tono=mix(tono,clamp(fc/fl*dot(rocaA,vec3(.3,.59,.11))/rocaA,.5,1.7),rocaK.z*(1.-fv)); }` : ""}
          rock=rocaCara(rocaP+rocaO,gN,rocaDx,rocaDy,rocaA*tono,rocaB*tono,rocaK.x);
          float barro=.55*smoothstep(.0,.3,roto+(blot-.5)*.5)*(1.-smoothstep(.3,.6,steep)); // tierra que chorrea entre la roca
          rock=mix(rock,soil,barro); rocaG*=rocaE*(1.-barro);
        }
        // Pasto de la ladera: con el grano que no se estira (grain) y algo de la luz de la foto. Con la textura desde arriba y el verde
        // subido, al sol salían manchas amarillo limón (RP 65).
        vec3 slopeGrass=mix(vec3(.135,.165,.068),vec3(.2,.175,.1),smoothstep(.45,.75,blot+grassK.w*.5)*.7)*grassK.rgb*(.4+2.6*grain)*clamp(.6+.4*dot(diffuseColor.rgb,vec3(.3,.59,.11))/.15,.75,1.2);
        slopeGrass=mix(slopeGrass,strawK.rgb*(.45+1.4*grain+.3*blot),step(.001,strawK.w)); // sierras: paja también en la ladera
        float grassUp=1.-smoothstep(.15,.3,steepM+(blot-.5)*.16);
        // En las sierras el corte de la ruta es granito desde ~30° (fotos c3 y c5), no tierra.
        float sierraK=step(.001,strawK.w);
        vec3 bank=mix(mix(soil,slopeGrass,grassUp),rock,rocaE);
        diffuseColor.rgb=mix(diffuseColor.rgb,bank,smoothstep(.08,.19,steepM+roto*.12));
        // Nieve según altura, orientación y mes (geologia.js): la misma cuenta que el relieve lejano.
        { float nv=nieveK(rocaP+rocaO,gN,rocaDx,rocaDy); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.53,.59),nv); rocaG*=1.-nv; }
        ${img ? "if(salK>.5){ float sk=salCuanta(textureLod(map,vMapUv,2.).rgb,steep); if(sk>.01) diffuseColor.rgb=mix(diffuseColor.rgb,salDelSuelo(atlasPos,distance(atlasPos,cameraPosition.xz)),sk); }" : ""}
        // Playa (mapa: beach, sand) y orilla mojada: arena seca, arena firme oscura y, donde no hay arena, barro.
        if(vOrilla.x+vOrilla.y>.01){
          float an=groundNoise(atlasPos/7.)*.6+groundNoise(atlasPos/1.9)*.4;
          // El pasto entra en la arena a matas (mezcla-suelo.js): con un solo ruido era un borde borroso y parejo (San Martín de los Andes).
          float arenaT=clamp((vOrilla.x-.1)/.75,0.,1.)*4.;
          float ak=mezclaSuelo(atlasPos,arenaT,4.,altoPasto(localGrass,atlasPos*.29)),hum=smoothstep(.35,.85,vOrilla.y+(an-.5)*.25);
          vec3 sand=vec3(.47,.385,.265)*(.84+.2*an+.12*groundNoise(atlasPos/.45));
          // Un lago o un río de montaña: grava gris, y no arena de mar (agua-lecho.js).
          if(vCanto>.01) sand=mix(sand,vec3(.235,.212,.172)*(.62+.34*an+.26*groundNoise(atlasPos/.45)+.3*groundNoise(atlasPos/.13)),vCanto);
          if(vCanto<.5) sand=pastoGastado(localGrass,sand,atlasPos,arenaT,3.);
          sand*=mix(vec3(1.),vec3(.5,.48,.47),hum);
          diffuseColor.rgb=mix(mix(diffuseColor.rgb,diffuseColor.rgb*.35+vec3(.05,.04,.025),hum*.7),sand,ak);
        }
        diffuseColor.rgb*=1.-.3*wet;
       `,
        ).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + RELIEVE_GLSL);
    };
    if (mezclado) {
      const antes = mat.onBeforeCompile,
        tipos = { soilColor: "vec3", grassK: "vec4", photoSat: "float", monteK: "float", strawK: "vec4", rockColor: "vec3", rocaA: "vec3", rocaB: "vec3", rocaK: "vec3" };
      mat.onBeforeCompile = (shader) => {
        antes(shader);
        const n = Object.entries(tipos);
        shader.vertexShader = "uniform vec3 cajaE;" + n.map(([k, t]) => `uniform ${t} ${k}E[4]; varying ${t} ${k};`).join("") + "\n" +
          shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vec2 qE=smoothstep(0.,1.,clamp((position.xz-cajaE.xy)/cajaE.z,0.,1.));" +
            n.map(([k]) => `${k}=mix(mix(${k}E[0],${k}E[1],qE.x),mix(${k}E[2],${k}E[3],qE.x),qE.y);`).join(""));
        for (const [k, t] of n) shader.fragmentShader = shader.fragmentShader.replace(`uniform ${t} ${k};`, `varying ${t} ${k};`);
      };
    }
    // De noche, el charco de las luminarias también en el terreno: al lado de la calzada iluminada quedaba negro.
    floorLamps(mat, { cesped: false });
    conCine(mat, (s) => terrenoCine(s, asphaltColor), "suelo");
    const land = new T.Mesh(ground, mat);
    land.receiveShadow = true;
    land.userData.suelo = true; // cull: no se esconde
    group.add(land);
    function each(name, fn) {
      const layer = layers[name];
      for (let n = 0; n < (layer?.length || 0); n++) {
        const f = layer.feature(n);
        fn(
          f.properties,
          f
            .loadGeometry()
            .map((r) =>
              r.map((p) => [
                X + (p.x * S) / layer.extent,
                Z + (p.y * S) / layer.extent,
              ]),
            ),
          f.type,
        );
      }
    }
    function fill(batch, ring, color, y) {
      for (const _ of fillSteps(batch, ring, color, y));
    }
    // En pasos: un bosque o una laguna del mapa base sobre la ladera son miles de triángulos (0,2 s de un tirón).
    function* fillSteps(batch, ring, color, y, borde = null) {
      const ids = earcut(ring.flat());
      const vertex = (n) => {
        const [x, z] = ring[n];
        return [x, y ?? height(x, z) - 0.045, z];
      };
      // Sin altura fija, el polígono se apoya en el relieve (datos): con los vértices del mapa base a
      // cientos de metros, el plano entre ellos quedaba en el aire sobre el desmonte de la ruta y
      // desde la calzada se veía su cara de abajo como una pared negra (Misiones, RN 12). Se parte
      // el lado más largo hasta 32 m y, donde el relieve se aparta del plano, hasta 2 m.
      let steps = 0;
      const todo = []; // pila: el que se parte sigue por su primera mitad, en el orden de siempre
      const tri = (a, b, c, depth) => {
        const L = [
          Math.hypot(b[0] - c[0], b[2] - c[2]),
          Math.hypot(c[0] - a[0], c[2] - a[2]),
          Math.hypot(a[0] - b[0], a[2] - b[2]),
        ];
        const k = L.indexOf(Math.max(...L)),
          [p, q, r] = k === 0 ? [b, c, a] : k === 1 ? [c, a, b] : [a, b, c];
        if (y == null && depth < 14 && L[k] > 2) {
          const mx = (p[0] + q[0]) / 2,
            mz = (p[2] + q[2]) / 2,
            m = [mx, height(mx, mz) - 0.045, mz];
          if (L[k] > 32 || Math.abs(m[1] - (p[1] + q[1]) / 2) > 0.05) {
            todo.push([m, q, r, depth + 1], [p, m, r, depth + 1]);
            return;
          }
        }
        // Con la distancia al borde en los vértices, un triángulo entre dos orillas la tiene en cero en las tres puntas: se deshacía entero y quedaba una
        // diagonal recta en medio del pasto (RP 36). Se parte por donde la distancia de verdad se aparta de la recta.
        if (borde && depth < 14)
          for (const [p, q, r, l] of [[a, b, c, L[2]], [b, c, a, L[0]], [c, a, b, L[1]]]) {
            if (l < 9) continue;
            const mx = (p[0] + q[0]) / 2,
              mz = (p[2] + q[2]) / 2;
            if (Math.abs(borde(mx, mz) - (borde(p[0], p[2]) + borde(q[0], q[2])) / 2) < 2) continue;
            const m = [mx, y ?? height(mx, mz) - 0.045, mz];
            todo.push([m, q, r, depth + 1], [p, m, r, depth + 1]);
            return;
          }
        batch.tri(a, b, c, typeof color === "function" ? color(a[0], a[2]) : color, borde && [borde(a[0], a[2]), 0, borde(b[0], b[2]), 0, borde(c[0], c[2]), 0]);
      };
      for (let n = 0; n < ids.length; n += 3) {
        todo.push([vertex(ids[n]), vertex(ids[n + 1]), vertex(ids[n + 2]), 0]);
        while (todo.length) {
          tri(...todo.pop());
          if ((++steps & 31) === 0) yield true;
        }
      }
    }
    await pause(); // después de: mapa base
    let seed = (i * 569 + j * 7) >>> 0;
    const rand = () =>
      (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
    const busy = new Set(),
      // Clave numérica (no texto): mark() la arma 25 veces por cada 6 m de pared.
      occupied = (x, z) => Math.floor(x / 6) * 1e6 + Math.floor(z / 6);
    function mark(x, z, r) {
      for (let a = -r; a <= r; a += 5)
        for (let b = -r; b <= r; b += 5) busy.add(occupied(x + a, z + b));
    }
    const segments = new Map(),
      rails = [],
      railesAltos = [], // vías sobre puente (puentes-tren.js)
      paths = [];
    // Cruces en T sin nudo: el mapa base simplifica la calle que sigue de largo y le saca el vértice
    // del cruce, así que la calle que llega termina en el medio de un tramo ajeno (en Escobar 135
    // de esas T contra 180 nudos de verdad). Sin nudo no hay esquina: ni cordón redondeado, ni
    // disco, ni cordón amarillo, ni corte de la pintura. Se le devuelve el vértice a la calle que
    // sigue, en el punto exacto donde termina la otra (o la otra se pega al vértice que ya está a
    // menos de 1,5 m). No en autopistas ni ramas (los empalmes tienen su propia lógica) ni entre
    // niveles distintos (puentes).
    const bajos = details?.bajos ?? []; // pasos bajo nivel (bajonivel.js)
    function tees(lines) {
      const level = (p) => (p.brunnel === "bridge" || p.layer > 0 ? Math.min(3, Math.max(1, +p.layer || 1)) : 0);
      const skip = (p) => p.class === "motorway" || !!p.ramp;
      const grid = new Map(),
        cell = (x, z) => Math.floor(x / 24) + "," + Math.floor(z / 24);
      lines.forEach((line, n) => {
        if (skip(line.p)) return;
        const pts = line.path;
        for (let k = 1; k < pts.length; k++) {
          const [x, z] = pts[k - 1],
            [u, v] = pts[k];
          for (let a = Math.floor((Math.min(x, u) - 2) / 24); a <= Math.floor((Math.max(x, u) + 2) / 24); a++)
            for (let b = Math.floor((Math.min(z, v) - 2) / 24); b <= Math.floor((Math.max(z, v) + 2) / 24); b++) {
              const key = a + "," + b;
              if (!grid.has(key)) grid.set(key, []);
              grid.get(key).push([n, k]);
            }
        }
      });
      const adds = new Map();
      lines.forEach((line, n) => {
        if (skip(line.p)) return;
        const pts = line.path;
        if (pts.length < 2) return;
        for (const end of [0, pts.length - 1]) {
          const E = pts[end];
          let best = null;
          for (const [m, k] of grid.get(cell(E[0], E[1])) || []) {
            const other = lines[m];
            if (level(other.p) !== level(line.p)) continue;
            // El mismo camino sólo si no es el tramo que sale de esa punta (calles que se cierran en lazo).
            if (m === n && (end === 0 ? k <= 2 : k >= pts.length - 2)) continue;
            const [x, z] = other.path[k - 1],
              [u, v] = other.path[k],
              L = Math.hypot(u - x, v - z);
            if (L < 1) continue;
            const t = ((E[0] - x) * (u - x) + (E[1] - z) * (v - z)) / L,
              d = Math.abs((-(E[0] - x) * (v - z) + (E[1] - z) * (u - x)) / L);
            if (t < -1.5 || t > L + 1.5 || d > 1.5) continue;
            if (!best || d < best.d) best = { m, k, t, L, d };
          }
          if (!best) continue;
          const { m, k, t, L } = best,
            other = lines[m].path;
          // Ya hay un vértice cerca: la punta se pega a ese vértice (mismo nudo para endKey).
          if (t < 1.5) {
            pts[end] = [...other[k - 1]];
            continue;
          }
          if (t > L - 1.5) {
            pts[end] = [...other[k]];
            continue;
          }
          if (!adds.has(m)) adds.set(m, []);
          adds.get(m).push({ k, t, at: [E[0], E[1]] });
        }
      });
      // Insertar de atrás para adelante para no correr los índices.
      for (const [m, list] of adds) {
        list.sort((p, q) => q.k - p.k || q.t - p.t);
        const path = lines[m].path;
        let last = null;
        for (const { k, at } of list) {
          if (last && Math.hypot(last[0] - at[0], last[1] - at[1]) < 1.5) continue;
          path.splice(k, 0, at);
          last = at;
        }
      }
    }
    const cerros = [];
    each("transportation", (p, r, type) => {
      // Vías del tren (no subtes ni túneles).
      if (p.class === "rail" && type === 2 && p.brunnel !== "tunnel" && p.brunnel !== "bridge")
        rails.push(...r);
      if (p.class === "rail" && type === 2 && p.brunnel === "bridge") railesAltos.push(...r);
      if (p.class === "busway") p.class = "service"; // las exclusivas de OSM highway=busway no salían (bus.js)
      const w = widths[p.class];
      if (!w || type !== 2) return;
      // Los túneles cortos sí (bajonivel.js); los de montaña y las autopistas soterradas, no.
      if (p.brunnel === "tunnel") for (const path of r) {
        const l = admitidos(path, bajos);
        for (const q of l) paths.push({ p, w, path: q });
        if (!l.length) cerros.push({ p, w, path });
      }
      else for (const path of r) paths.push({ p, w, path });
    });
    paths.push(...porArriba(cerros, paths)); // túneles cortos de montaña (tuneles.js)
    tees(paths);
    // Y las X, donde las dos perdieron el vértice (nudos.js).
    if (!sinCalle) atarCruces(paths, (p) => ["trunk", "primary", "secondary", "tertiary", "minor", "service"].includes(p.class) && !p.ramp && !p.brunnel && !(p.layer > 0));
    if (bajos.length) for (const q of paths) if (q.p.brunnel !== "bridge") q.path = partir(q.path, bajos);
    // Puentes navegables: su perfil, y los cortes en los bordes que las dos teselas ven igual (puentes-grandes.js).
    const grandes = new PuentesGrandes((lat, lon) => {
        const [u, v] = project(lat, lon);
        return [(u - this.x) * S, (v - this.z) * S];
      }, (x, z, R) => x > X - S - R && x < X + 2 * S + R && z > Z - S - R && z < Z + 2 * S + R),
      cortar = (path, p) => {
        if (p.brunnel !== "bridge" || !grandes.lista.length) return path;
        const parte = (q, lado) => grandes.partir(q, p.class, { S: lado, ox: -(this.x % 1) * S, oz: -(this.z % 1) * S });
        // Primero en los cortes del perfil (de ahí se cuenta cuánto se corre), después en los bordes de tesela.
        return parte(p.oneway ? grandes.separar(parte(path, Infinity), p.class, p.oneway) : path, S);
      };
    for (const q of paths) q.path = cortar(q.path, q.p);
    for (const { p, w, path } of paths) {
      {
        // Caminos de mano única en el sentido de marcha, para buscar las rotondas (roundabout.js).
        // Un anillo cerrado entra aunque no sea de mano única (roundaboutOf decide por la forma).
        const closed = path.length > 10 && Math.hypot(path[0][0] - path.at(-1)[0], path[0][1] - path.at(-1)[1]) < 0.5;
        const id = (p.oneway || closed) && path.length >= 2 ? oneways.length : -1;
        if (id >= 0) oneways.push({ props: p, pts: p.oneway === -1 ? [...path].reverse() : path });
        for (let k = 1; k < path.length; k++) {
          let [x, z] = path[k - 1],
            [u, v] = path[k],
            L = Math.hypot(u - x, v - z);
          if (L < 0.1) continue;
          // Autódromo: las internas que pisan la pista no van, y por las demás no anda el tránsito (city.js, pasillo).
          const interna = pista && ["service", "track", "minor"].includes(p.class);
          if (interna && p.brunnel !== "bridge" && pista.pisa(x, z, u, v)) continue;
          // Aeropuerto: los caminos de la plataforma son la plataforma misma, y por los del predio no anda el tránsito.
          const servicio = aero && !p.brunnel && ["service", "track", "minor", "path"].includes(p.class);
          if (servicio && aero.pisa(x, z, u, v)) continue;
          roads.push([
            x,
            z,
            u,
            v,
            w,
            p.class,
            Math.min(x, u),
            Math.max(x, u),
            Math.min(z, v),
            Math.max(z, v),
          ]);
          roads.at(-1).ramp = !!p.ramp;
          // Mano única: 1 en el sentido del dibujo, -1 al revés.
          roads.at(-1).oneway = p.oneway === 1 ? 1 : p.oneway === -1 ? -1 : 0;
          // OSM surface (paved / unpaved): en el conurbano y el interior hay muchas calles de tierra.
          roads.at(-1).surface = p.surface;
          roads.at(-1).dirt =
            p.class === "track" ||
            (p.surface === "unpaved" &&
              !["motorway", "trunk", "primary"].includes(p.class));
          // Calle de tierra de barrio o de quinta: más angosta que la asfaltada de su clase (DIRT_WIDTHS).
          if (roads.at(-1).dirt && DIRT_WIDTHS[p.class]) roads.at(-1)[4] = DIRT_WIDTHS[p.class];
          roads.at(-1).bridge =
            p.brunnel === "bridge" || p.layer > 0
              ? Math.min(3, Math.max(1, +p.layer || 1))
              : 0;
          if (id >= 0) roads.at(-1).way = id;
          if (p.brunnel === "ford") roads.at(-1).vado = true; // se cruza por el agua (montana-plan.js)
          // Acceso privado (OSM access=private/no; OpenMapTiles lo trae como access "no"): calles
          // internas de barrios cerrados y countries. barrio.js les saca el cordón y la vereda.
          if (p.access === "no" && (p.class === "minor" || p.class === "service")) roads.at(-1).private = true;
          if (interna && pista.adentro((x + u) / 2, (z + v) / 2)) roads.at(-1).pasillo = true;
          if (servicio && aero.adentro((x + u) / 2, (z + v) / 2)) roads.at(-1).pasillo = true;
          for (
            let a = Math.floor((Math.min(x, u) - 12) / 32);
            a <= Math.floor((Math.max(x, u) + 12) / 32);
            a++
          )
            for (
              let b = Math.floor((Math.min(z, v) - 12) / 32);
              b <= Math.floor((Math.max(z, v) + 12) / 32);
              b++
            ) {
              const key = a + "," + b;
              if (!segments.has(key)) segments.set(key, []);
              segments.get(key).push(roads.at(-1));
            }
        }
      }
    }
    // Los peajes que OSM dibuja con una calle por cabina (General Lagos): un tramo solo, y la playa la arma peaje.js.
    const lugarPeaje = {
        at: (lat, lon) => {
          const [u, v] = project(lat, lon);
          return [(u - this.x) * S, (v - this.z) * S];
        },
        inside: (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
      },
      playas = [],
      manojo = juntar(await peajes, roads, lugarPeaje);
    if (manojo.size) {
      const quedan = roads.filter((r) => !manojo.has(r));
      roads.length = 0;
      roads.push(...quedan);
      segments.clear();
      for (const r of roads)
        for (let a = Math.floor((r[6] - 12) / 32); a <= Math.floor((r[7] + 12) / 32); a++)
          for (let b = Math.floor((r[8] - 12) / 32); b <= Math.floor((r[9] + 12) / 32); b++) {
            const key = a + "," + b;
            if (!segments.has(key)) segments.set(key, []);
            segments.get(key).push(r);
          }
    }
    for (const ring of findRoundabouts(oneways)) {
      const members = new Set(ring.members);
      delete ring.members;
      roundabouts.push(ring);
      // La rotonda es de mano única aunque el mapa base no lo diga: sin línea del medio.
      for (const r of roads)
        if (members.has(r.way)) {
          r.ring = ring;
          r.oneway ||= 1;
        }
    }
    // Las calles de la tesela llegan 64 unidades (~31 m) pasado el borde: se gradúan junto con las de las
    // vecinas por donde salen, para que las dos den la misma rasante en la franja compartida (rasante.js,
    // `withNeighbors`). Antes cada vecina se graduaba sola y daba una semilla en esa punta: escalones de
    // hasta 1,1 m en el borde (rulo de Gral. Paz).
    const borders = new Map();
    function border(x, z) {
      const a = Math.round(((x - X) * 4096) / S),
        b = Math.round(((z - Z) * 4096) / S);
      return a === -64
        ? [-1, 0]
        : a === 4160
          ? [1, 0]
          : b === -64
            ? [0, -1]
            : b === 4160
              ? [0, 1]
              : null;
    }
    for (const r of roads)
      for (const k of [0, 2]) {
        const edge = border(r[k], r[k + 1]);
        if (edge) borders.set(edge.join(), edge);
      }
    const neighbors = [];
    await Promise.all(
      [...borders.values()].map(async ([di, dj]) => {
        const buf = await this.vector(i + di, j + dj).catch(() => null);
        if (!buf) return;
        const l = new VectorTile(new Pbf(new Uint8Array(buf))).layers
          .transportation;
        const edges = [];
        for (let n = 0; n < (l?.length || 0); n++) {
          const f = l.feature(n),
            p = f.properties;
          if (p.class === "busway") p.class = "service";
          if (!widths[p.class] || f.type !== 2)
            continue;
          let caminos = f.loadGeometry().map((path) => path.map((pt) => [X + (di + pt.x / l.extent) * S, Z + (dj + pt.y / l.extent) * S]));
          if (bajos.length && p.brunnel !== "bridge") caminos = (p.brunnel === "tunnel" ? caminos.flatMap((q) => admitidos(q, bajos)) : caminos).map((q) => partir(q, bajos));
          else if (p.brunnel === "tunnel") continue;
          for (const crudo of caminos)
            for (let path = cortar(crudo, p), k = 1; k < path.length; k++) {
              const edge = [...path[k - 1], ...path[k]];
              edge[5] = p.class;
              // Las ramas se gradúan aparte (rasante.js): igual que en la tesela vecina.
              edge.ramp = !!p.ramp;
              edge.oneway = p.oneway === 1 ? 1 : p.oneway === -1 ? -1 : 0;
              edge.bridge =
                p.brunnel === "bridge" || p.layer > 0
                  ? Math.min(3, Math.max(1, +p.layer || 1))
                  : 0;
              if (edge[0] !== edge[2] || edge[1] !== edge[3]) edges.push(edge);
            }
        }
        // Sólo lo de la vecina a menos de 600 m del borde: más lejos no cambia la rasante de la franja
        // (el relleno de V llega a 250 m y la bajada de un puente a 113).
        const near = (x, z) => x > X - 600 && x < X + S + 600 && z > Z - 600 && z < Z + S + 600;
        neighbors.push([di, dj, edges.filter((e) => near(e[0], e[1]) || near(e[2], e[3]))]);
      }),
    );
    // En el orden de las vecinas, no en el que llegaron (la rasante tiene que salir igual siempre).
    neighbors.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    await relax();
    const net = withNeighbors(roads, neighbors.flatMap((n) => n[2]), (x, z) => !!border(x, z));
    await relax();
    gradeRoads(net, undefined, { rails, tablero: grandes.lista.length ? (x, z, r) => grandes.sube(x, z, r[5], rawHeight) : null, base: grandes.lista.length ? (x, z, r) => grandes.base(x, z, r[5], rawHeight) : null });
    if (bajos.length) marcar(roads, bajos);
    await pause(); // después de: calles
    // Nombres de las calles (capa transportation_name): cada tramo toma el de la línea que le
    // corre encima.
    const names = [];
    each("transportation_name", (p, r, type) => {
      if (type === 2 && p.name) for (const points of r) names.push({ name: p.name, points });
    });
    matchLines(roads, names, (r, w) => (r.name = w.name), 4);
    await relax();
    if (details) for (const l of [details.lanes, details.corridos]) applyLanes(roads, l);
    const exclusivos = await colectivos;
    marcarBus(roads, exclusivos, segments, (x, z) => x > X - 28 && x < X + S + 28 && z > Z - 28 && z < Z + S + 28);
    await relax();
    const cads = cadenas(roads); // continuidad.js
    carrilesCorridos(cads);
    // Lo dibujado (ground.js): está desde la primera pavimentación y se renueva con la segunda. Acá arriba porque el agua ya pregunta `overlaps`.
    let pavimento = null,
      bus = null; // andenes del Metrobús
    {
      // Relieve (relieve.js): con las calles graduadas, la malla del suelo pasa a la adaptada.
      let t0 = performance.now();
      // El ancho por carriles (más abajo, carriageway.js) ya para el relieve: r.ancho (datos).
      // r.campo: cuánto de ruta de campo tiene (campo-ruta.js); ahí la calzada mide 6,3 a 7,3 m y no 9 a 14.
      const campo = campoDeCalles([...roads, ...neighbors.flatMap((n) => n[2])]);
      for (const r of roads) {
        r.campo = (r[5] === "motorway" ? campo.autopista : campo)((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
        r.ancho = anchoBus(r) ?? dirtWidth(r) ?? carriageway(r[5], r.oneway, r.ramp, r.lanes, r.campo).width;
        if (r.bridge && r.oneway) r.ancho = Math.min(r.ancho, grandes.ancho((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, r[5]));
        if (r.campo) r[4] = Math.min(r[4], r.ancho);
      }
      ensancharRamas(roads);
      separarColectoras(roads, cads); // colectoras.js: antes del relieve, que usa el ancho
      // Las playas de peaje (peaje.js), antes del relieve: el suelo va a nivel y nada se les pone encima (`sites`).
      playas.push(...placeTolls(await peajes, roads, lugarPeaje).filter((t) => deckAt(t.seg, t.x, t.z) < 0.5));
      for (const p of playas) for (const m of p.marcas()) sites.push(Object.assign(m, { level: rawHeight(m.x, m.z) }));
      relief.playas = aplanar(relief, playas);
      emparejar(playas);
      // Las capas y la malla, en pasos con pausas (stepped): el relieve es de esta carga sola (la tesela
      // se publica en `tiles` al terminar), así que nadie lo lee a medio armar.
      let lakes = null;
      if (RELIEF_ON) {
        const r = await stepped(relief.fromLayersSteps((name, fn) => {
          each(name, name === "water" && hitos.length ? fueraDeHitos(hitos, fn) : fn);
          // Delante de los lotes, sin cuneta: se entra desde la ruta.
          if (name === "landuse") {
            for (const s of costados) if (s.costado !== "aviso") fn({ class: "residential" }, [s.ring()], 3);
            // Talleres y estaciones igual: en la RN 40 (Esquel) quedaba una zanja de 70 cm entre la ruta y el piso del taller.
            for (const s of sites) if (s instanceof Forecourt && !s.costado) fn({ class: "residential" }, [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => s.point(a * s.aw, b > 0 ? s.ad + 6 : -s.ad))], 3);
          }
        }, bajos.length ? roads.filter((r) => !r.foso?.tapa) : roads), pause); // sobre la losa de un bajo nivel, el suelo de siempre
        lakes = r.value;
        // Con la calle ya graduada, el taller queda a su altura.
        const conNivel = sites.filter((s) => s.nivel),
          peajesA = relief.playas;
        for (const s of conNivel) s.level = s.nivel((x, z) => relief.at(x, z));
        // Las estaciones también, con la calzada que tienen alrededor.
        const enCalzada = (x, z) => (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).some((r) => r[5] !== "service" && !r.bridge && !r.foso && closest(x, z, r).d < r[4] / 2 - 0.5);
        for (const s of sites) if (s instanceof Forecourt && !s.costado && !s.taller) s.level = nivelEstacion(s, (x, z) => relief.at(x, z), enCalzada);
        // Y entre el piso y el cordón, la entrada pareja: quedaba un pozo de 35 cm.
        if (conNivel.length)
          relief.playas = (x, z, list) => {
            const h = peajesA ? peajesA(x, z, list) : null;
            if (h !== null) return h;
            for (const s of conNivel) if (Math.abs(x - s.x) < 20 && Math.abs(z - s.z) < 20) {
              const [u, v] = s.local(x, z);
              if (Math.abs(u) < s.aw && v > s.ad - 0.5 && v < s.ad + 2.5) return s.level;
              // Debajo del piso, 12 cm más abajo: el terreno del lote quedaba hasta 30 cm hundido y el auto con él (se apoya en el piso: rampa.js).
              if (Math.abs(u) < s.aw && Math.abs(v) <= s.ad - 0.5) return s.level - 0.12;
            }
            return null;
          };
        if (exclusivos) relief.playas = sueloBus(relief, roads, relief.playas);
        t0 += r.paused;
      }
      if (lakes) {
        const r = await stepped(relief.meshSteps(), pause);
        const m = r.value;
        t0 += r.paused;
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.BufferAttribute(m.position, 3));
        geo.setAttribute("normal", new T.BufferAttribute(m.normal, 3));
        geo.setAttribute("uv", new T.BufferAttribute(m.uv, 2));
        if (m.orilla) geo.setAttribute("orilla", new T.BufferAttribute(m.orilla, 2)); // arena y humedad (agua.js)
        if (m.canto) geo.setAttribute("canto", new T.BufferAttribute(m.canto, 1, true)); // cuánto de esa arena es canto rodado
        geo.setIndex(new T.BufferAttribute(m.index, 1));
        land.geometry.dispose();
        land.geometry = geo;
        relief.stats.mesh = m.stats;
        drawn = drawnHeight(m, relief.box);
        mallaSuelo = m;
      }
      relief.stats.ms = performance.now() - t0;
      relief.stats.dem = dem?.source;
      await relax();
      const greens = [];
    // El manto verde del mapa base, recortado contra el suelo dibujado (manto.js): en una ladera cortada los paños de 17 m
    // cruzaban por encima de la calzada. En la llanura el de siempre alcanza (0,2 m) y pesa la quinta parte.
    let bajo = Infinity,
      alto = -Infinity;
    for (let a = 0; a <= 8; a++)
      for (let b = 0; b <= 8; b++) {
        const y = rawHeight(X + (a * S) / 8, Z + (b * S) / 8);
        bajo = Math.min(bajo, y);
        alto = Math.max(alto, y);
      }
    desnivel = alto - bajo;
    // En el campo también en el llano: apoyado en los datos y no en la malla, el suelo asomaba por arriba en triángulos de borde recto (RN 2).
    const deCampo = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].filter(([a, b]) => campo(X + a * S, Z + b * S) > 0.5).length > 2,
      suelo = mallaSuelo && (desnivel > 40 || deCampo) ? grillaDeMalla(mallaSuelo) : null,
      pasto = colorCorrido(X, Z, S, esquinas.map((o) => o.pasto ?? 0x81965a));
    if (suelo) await stepped(hundirEnCalles(suelo, segments, closest), pause);
      each("landcover", (p, r) => {
        if (p.class === "wetland") sal.value = 1;
        if (["grass", "wood", "forest"].includes(p.class)) greens.push(...r);
      });
      if (pueblo) pueblo.verdes = greens; // el manto tapaba el solado de la plaza (La Rioja)
      const deshecho = enElCampo(campo); // el borde se deshace en manchones (borde-manto.js)
      const comunes = ladosComunes(greens);
      for (const a of greens) {
        const d = deshecho(alBorde(a, comunes));
        await stepped(suelo ? mantoSteps(suelo, a, earcut(a.flat()), (p, q, r) => cover.tri(p, q, r, pasto(p[0], p[2]), [d(p[0], p[2]), p[3], d(q[0], q[2]), q[3], d(r[0], r[2]), r[3]])) : fillSteps(cover, a, pasto, undefined, d), pause);
      } // pajizo en el monte serrano (biomes.js)
      await relax();
      // El agua (agua.js, agua-vista.js): mar, ríos, lagos, cauces, murallón y juncos. Las piletas, acá.
      if (lakes) {
        // Los muelles del mapa y los puertos, para los botes amarrados (agua-cosas.js).
        const muelles = [],
          puertos = [];
        each("transportation", (p, r, type) => p.class === "pier" && r.forEach((l) => (type === 2 ? muelles.push({ linea: l }) : type === 3 && l.length > 3 && muelles.push({ anillo: l }))));
        each("poi", (p, r) => /harbor|marina|dock/.test(p.class + " " + p.subclass) && puertos.push(r[0][0]));
        await stepped(aguaDeTesela({ relief, group, muelles, puertos, triangula: (v, huecos) => earcut(v, huecos), ll: (x, z) => this.ll(x, z), solid, defensas: costa, piso: drawn, tapado: (x, z) => !!overlaps(x, z, 6), inside: (x, z) => x >= X && x < X + S && z >= Z && z < Z + S }), pause);
        const pools = [];
        each("water", (p, r) => {
          if (p.class === "swimming_pool") pools.push(...r);
        });
        for (const a of pools) {
          fill(grass, a, 0x43879e);
          await relax();
        }
      } else
        each("water", (p, r) => {
          for (const a of r) fill(grass, a, 0x43879e);
        });
    }
    // Base lisa de los puentes (rasante.js, baseAt). Bajo un puente el relieve tiene el desmonte, las
    // cunetas y los taludes de la calle de abajo; con la losa a 6,2 m sobre el terreno punto a punto, la
    // losa se ondulaba con eso y, dibujada en trozos de 6 m, quedaba hasta 1,2 m arriba o abajo de donde
    // iba el auto (Gral. Paz y Panamericana, -34.54546, -58.49419). Ahora, por cadena de tramos de puente
    // seguidos, la base es la recta entre el suelo de sus dos puntas; donde el suelo de un nudo del medio
    // queda más de 2 m arriba de esa recta (un puente largo sobre una loma), la recta se parte ahí.
    {
      const key = (x, z) => x + "," + z,
        at = new Map();
      for (const r of roads)
        if (r.bridge && !r.level)
          for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
            if (!at.has(k)) at.set(k, []);
            at.get(k).push(r);
          }
      const other = (r, k) => (key(r[0], r[1]) === k ? key(r[2], r[3]) : key(r[0], r[1]));
      const done = new Set(),
        spans = [];
      for (const r0 of roads) {
        if (!r0.bridge || r0.level || done.has(r0)) continue;
        // Hacia atrás hasta la punta de la cadena.
        let head = r0,
          k = key(r0[0], r0[1]);
        const seen = new Set([r0]);
        for (;;) {
          const l = at.get(k);
          if (!l || l.length !== 2) break;
          const s = l[0] === head ? l[1] : l[0];
          if (seen.has(s)) break;
          seen.add(s);
          k = other(s, k);
          head = s;
        }
        // Y hacia adelante: nudos con su distancia y el suelo.
        const chain = [],
          nodes = [];
        let cur = head,
          node = k;
        const xz = (k) => k.split(",").map(Number);
        // Una punta sobre el agua (el mapa corta el puente en el borde de la tesela) no va al fondo del río.
        const piso = (x, z) => {
          const a = relief.aguaEn(x, z);
          return a ? a.nivel + 0.6 : height(x, z);
        };
        const nudo = (k, r, d) => {
          const [x, z] = xz(k),
            fija = grandes.base(x, z, r[5], height);
          return { x, z, d, fija: fija != null, g: fija ?? piso(x, z) };
        };
        nodes.push(nudo(node, cur, 0));
        while (cur && !done.has(cur)) {
          done.add(cur);
          const fwd = key(cur[0], cur[1]) === node;
          node = other(cur, node);
          chain.push([cur, fwd]);
          nodes.push(nudo(node, cur, nodes.at(-1).d + cur.lengthM));
          const l = at.get(node);
          cur = l && l.length === 2 ? (l[0] === cur ? l[1] : l[0]) : null;
        }
        // En medio del río, el ancla del borde va a la altura que tiene ahí la recta entre las dos barrancas, no al agua: con el
        // agua el tablero se hundía justo en el borde (Gualeguaychú, 3,8 m). Sale del relieve crudo, igual en las dos teselas.
        const deBorde = anclasDeBorde(nodes, { X, Z, S });
        for (const i of deBorde) {
          const n = nodes[i];
          if (n.fija || !relief.aguaEn(n.x, n.z)) continue;
          n.g = Math.max(n.g, entreBarrancas(n, nodes[i - 1], nodes[i + 1], rawHeight) ?? n.g);
        }
        // La punta cortada en el margen, del otro lado del borde, a la misma altura: ese pedazo lo dibuja la vecina.
        for (const [e, v] of [[0, deBorde[0]], [nodes.length - 1, deBorde.at(-1)]])
          if (v != null && !nodes[e].fija && relief.aguaEn(nodes[v].x, nodes[v].z) && !(nodes[e].x > X && nodes[e].x < X + S && nodes[e].z > Z && nodes[e].z < Z + S)) nodes[e].g = Math.max(nodes[e].g, nodes[v].g);
        // Estribo de un puente grande: el suelo ya trabajado puede no ser el del relieve crudo con que se calculó la rasante (2,7 m en
        // la barranca de Encarnación). La diferencia se reparte en 180 m de puente, o hasta el borde de la tesela.
        const enBorde = (n) => [n.x - X, n.x - X - S, n.z - Z, n.z - Z - S].some((v) => Math.abs(v) < 0.01);
        for (const [e, paso] of [[0, 1], [nodes.length - 1, -1]]) {
          const n = nodes[e],
            falta = n.fija ? n.g - grandes.base(n.x, n.z, chain[0][0][5], rawHeight) : 0;
          if (Math.abs(falta) < 0.05) continue;
          let hasta = e;
          while (nodes[hasta + paso]?.fija && !enBorde(nodes[hasta]) && Math.abs(nodes[hasta].d - n.d) < 180) hasta += paso;
          const largo = Math.abs(nodes[hasta].d - n.d);
          for (let i = e + paso; i !== hasta; i += paso) nodes[i].g += falta * (1 - Math.abs(nodes[i].d - n.d) / largo);
        }
        // Recta entre anclas; se agrega un ancla donde el suelo sobresale más de 2 m.
        const anchors = [...new Set([0, ...deBorde, ...nodes.flatMap((n, i) => (n.fija ? [i] : [])), nodes.length - 1])].sort((a, b) => a - b);
        const line = (i) => {
          let a = 0;
          while (a + 2 < anchors.length && anchors[a + 1] < i) a++;
          const p = nodes[anchors[a]],
            q = nodes[anchors[a + 1]];
          return q.d > p.d ? p.g + ((q.g - p.g) * (nodes[i].d - p.d)) / (q.d - p.d) : p.g;
        };
        const parte = () => {
          for (let pass = 0; pass < 8; pass++) {
            let worst = -1,
              over = 2;
            for (let i = 1; i < nodes.length - 1; i++)
              if (!anchors.includes(i) && nodes[i].g - line(i) > over) {
                over = nodes[i].g - line(i);
                worst = i;
              }
            if (worst < 0) break;
            anchors.push(worst);
            anchors.sort((a, b) => a - b);
          }
        };
        const lay = () =>
          chain.forEach(([r, fwd], i) => {
            const b0 = line(i),
              b1 = line(i + 1);
            r.base = fwd ? [b0, b1] : [b1, b0];
            r.estacion = [fwd ? nodes[i].d : nodes[i + 1].d, fwd ? 1 : -1, nodes.at(-1).d]; // para las pilas y los faroles (bridges.js)
            r.grande = grandes.en(nodes[i].x, nodes[i].z, r[5])?.p;
            r.agua = (x, z) => relief.aguaEn(x, z)?.nivel;
            r.ground = height;
          });
        spans.push({ chain, nodes, anchors, parte, lay });
      }
      // Bifurcación arriba del puente (tres tramos de puente en el nudo y ninguna calle a nivel): la base no baja al suelo de ese
      // punto, sigue la de sus ramas. En el Oroño (-31.64044, -60.68292) la barranca quedaba 6 m abajo y las ramas subían al 23 %.
      const horquillas = new Map();
      for (const { nodes, anchors } of spans)
        for (const [n, m] of [[nodes[0], nodes[anchors[1]]], [nodes.at(-1), nodes[anchors.at(-2)]]]) {
          const k = key(n.x, n.z);
          if (n.fija || n === m || !m || at.get(k).length < 3) continue;
          if (!horquillas.has(k)) horquillas.set(k, { piso: n.g, ramas: [] });
          horquillas.get(k).ramas.push([n, m, Math.max(1, Math.abs(n.d - m.d))]);
        }
      if (horquillas.size) {
        for (const q of roads)
          if (!q.bridge || q.level) for (const k of [key(q[0], q[1]), key(q[2], q[3])]) horquillas.delete(k);
        for (let vuelta = 0; vuelta < 40; vuelta++)
          for (const { piso, ramas } of horquillas.values()) {
            let y = 0,
              w = 0;
            for (const [, m, L] of ramas) (y += m.g / L), (w += 1 / L);
            y = Math.max(piso, y / w);
            for (const [n] of ramas) n.g = y;
          }
      }
      for (const q of spans) q.parte(), q.lay();
      // Las puntas que caen adentro de otro puente sin vértice común van al ras de ése (deckBase, rasante.js).
      const decks = roads.filter((r) => r.bridge && r.base);
      for (const { chain, nodes, lay } of spans) {
        const own = new Set(chain.map(([r]) => r));
        let moved = false;
        for (const [[r, fwd], first] of [
          [chain[0], true],
          [chain.at(-1), false],
        ]) {
          const start = fwd === first,
            [x, z] = start ? [r[0], r[1]] : [r[2], r[3]];
          if (at.get(key(x, z)).length > 1) continue; // comparte vértice: ya salen del mismo suelo
          const y = deckBase(r, x, z, start ? r.start : r.end, decks, (o) => own.has(o));
          if (y == null) continue;
          nodes[first ? 0 : nodes.length - 1].g = y;
          moved = true;
        }
        if (moved) lay();
      }
    }
    // La parte tapada de un bajo nivel va derecha entre sus dos puntas, no con las ondas de lo que tiene arriba.
    for (const r of roads)
      if (r.foso?.tapa) {
        r.base = [height(r[0], r[1]), height(r[2], r[3])];
        r.ground = height;
      }
    function overlaps(x, z, pad, ignore, below, arriba) {
      for (const p of playas) if (p.edge(x, z) < pad) return p.seg;
      const anden = bus?.pisa(x, z, Math.min(pad, 2));
      if (anden && !ignore) return anden.c.t[0].r;
      const plataforma = aero && pad <= 2.5 && !ignore && aero.tapa(x, z, pad);
      if (plataforma) return plataforma;
      const list =
        segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || [];
      // Devuelve el tramo (las casas miran de qué clase de calle es su frente) o undefined. Con
      // `below`, sólo los que pasan por ahí a menos de esa altura sobre el terreno (la calle de abajo
      // de un puente, para los conos de talud de bridges.js).
      for (const r of list) {
        // Lejos de la caja del tramo no hace falta la distancia (se pregunta decenas de miles de veces por tesela).
        // Lo que pasa por debajo de la losa no ocupa lugar arriba.
        if (r.foso?.tapa || (arriba && r.foso)) continue;
        const reach = r[4] / 2 + pad,
          far = reach + 0.01 + (r.cuna ? 6 : 0);
        if (x < r[6] - far || x > r[7] + far || z < r[8] - far || z > r[9] + far) continue;
        if (r !== ignore && closest(x, z, r).d < reach + (r.cuna ? cunaCerca(r, x, z) : 0) && (below == null || deckAt(r, x, z) < below)) return r;
      }
      // Fuera de los tramos pero sobre lo dibujado (ochavas, uniones): el tramo más cercano. Con márgenes grandes o
      // negativos se pregunta otra cosa (cuál es la calle del frente), y con `ignore` el que pregunta está en su cordón.
      if (!pavimento || ignore || pad < 0 || pad > 2.5 || !pavimento.cerca(x, z, pad)) return;
      let best, dist = 14;
      for (const r of list) {
        if (r === ignore || (below != null && deckAt(r, x, z) >= below)) continue;
        const d = closest(x, z, r).d - r[4] / 2;
        if (d < dist) (dist = d), (best = r);
      }
      return best;
    }
    // El punto de la estación en el mapa suele caer sobre la vereda o la avenida: se corre entera, lo menos posible, hasta
    // que surtidores, cartel y local queden fuera de las calles (las internas, de clase service, son la playa misma).
    const despejar = (s) => {
      const partes = s.piezas(),
        toca = (x, z, interna) => (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).some((r) => (r[5] === "service") === interna && !r.bridge && closest(x, z, r).d < r[4] / 2 + 0.6),
        enCalle = (x, z) => toca(x, z, false);
      // En las estimadas, las internas también cuentan, pero menos: el surtidor les tapaba el paso (Neuquén y Uspallata).
      const pisa = (dx, dz) => partes.reduce((n, [x, z]) => n + (enCalle(x + dx, z + dz) ? 1 : s.source === "estimated" && toca(x + dx, z + dz, true) ? 0.02 : 0), 0);
      let mejor = pisa(0, 0),
        va = null;
      for (let d = 1; mejor && d <= (s.source === "estimated" ? 16 : 5); d++)
        for (let k = 0; k < 12; k++) {
          const dx = d * Math.cos((k * Math.PI) / 6),
            dz = d * Math.sin((k * Math.PI) / 6),
            n = pisa(dx, dz);
          if (n < mejor) (mejor = n), (va = [dx, dz]);
        }
      if (va) (s.x += va[0]), (s.z += va[1]);
      if (mejor >= 1) s.recortar?.(enCalle);
    };
    for (const s of stations) {
      if (!s.id && !s.orientada) {
        // Sin calle a menos de 45 m (orientar): que igual mire a la más cercana. Esto corría para todas y, como el rumbo de una calle no dice de
        // qué lado está, daba vuelta la mitad de las que `orientar` ya había puesto bien.
        let dist = 90;
        for (const road of roads) {
          const q = closest(s.x, s.z, road);
          if (q.d < dist) {
            dist = q.d;
            s.angle = q.d > 0.5 ? Math.atan2(s.x - q.x, q.z - s.z) : q.angle + Math.PI / 2;
            s.c = Math.cos(s.angle);
            s.s = Math.sin(s.angle);
          }
        }
      }
      if (!s.taller) despejar(s);
      s.model = s.taller ? buildWorkshop(s, group, s.level) : buildFuel(s, group, s.level);
      await relax();
    }
    // Hormigón y adoquín etiquetados en OSM: mandan sobre lo que se mida en la foto.
    if (details) {
      matchLines(roads, details.veredas, (r, w, k) => (r.acera = k < 0 ? [0, 2, 1, 3][w.lados] : w.lados));
      await relax();
      applyPaving(roads, details.ways);
      await relax();
      applyPaving(roads.filter((r) => r[5] === "minor" || r[5] === "tertiary"), details.estimadas); // sólo donde OSM no dice nada
      if (details.malas.length) matchLines(roads, details.malas, (r, w) => (r.malo = w.nivel), 4);
      for (const r of roads) {
        if (!r.paving) continue;
        if (r.grande) r.paving = PAVING.asphalt; // los puentes grandes son de asfalto; el mapa sólo dice "paved"
        r.concrete = r.paving === PAVING.concrete;
        r.sett = r.paving === PAVING.sett;
      }
    }
    // Altura del asfalto de un tramo en (px, pz), igual que lo dibuja pave(): trozos de 6 m con
    // las cuatro esquinas sobre el terreno más la subida del tramo. Para apoyar la pintura
    // suelta (sendas) en la calzada y no en el terreno.
    function surfaceAt(seg, px, pz) {
      const [x, z, u, v, w] = seg,
        L = Math.hypot(u - x, v - z) || 1,
        dx = (u - x) / L,
        dz = (v - z) / L;
      const t = Math.max(0, Math.min(L, (px - x) * dx + (pz - z) * dz)),
        o = Math.max(-w / 2, Math.min(w / 2, -(px - x) * dz + (pz - z) * dx));
      const paso = seg.foso ? 3 : 6,
        t0 = Math.min(Math.floor(t / paso) * paso, Math.max(0, L - paso)),
        t1 = Math.min(L, t0 + paso);
      const at = (tt, oo) => {
        const a = x + tt * dx - oo * dz,
          b = z + tt * dz + oo * dx;
        return (seg.base ? baseAt(seg, tt) : height(a, b)) + rise(seg, tt) + bankAt(seg, tt, oo);
      };
      const ft = (t - t0) / (t1 - t0 || 1),
        fo = (o + w / 2) / (w || 1);
      const left = at(t0, -w / 2) * (1 - ft) + at(t1, -w / 2) * ft,
        right = at(t0, w / 2) * (1 - ft) + at(t1, w / 2) * ft;
      return left * (1 - fo) + right * fo;
    }
    // Ancho de cada calzada por sus carriles (carriageway.js): las de mano única de avenidas y
    // rutas con cantero, y las ramas de enlace, ya no salen del ancho de una calle de doble mano.
    pisoCorrido(cads);
    for (const cad of cads) for (const { r } of cad) r.cadena = cad;
    for (const r of roads) {
      const c = carriageway(r[5], r.oneway, r.ramp, r.lanes, r.campo);
      r[4] = Math.min(anchoBus(r) ?? dirtWidth(r) ?? c.width, r.tope ?? Infinity);
      r.laneCount = c.lanes;
    }
    narrowDuals();
    anchoCentral();
    anchosCorridos(cads);
    if (exclusivos) angostarJuntoAlBus(roads);
    for (const r of roads) delete r.cadena;
    if (bajos.length) angostar(roads);
    emparejar(playas);
    // Con los anchos ya definitivos: donde cambia la cantidad de carriles la autopista se cierra de a poco (bocina.js).
    {
      const nudo = new Map(),
        clave = (x, z) => Math.round(x * 4) + "," + Math.round(z * 4);
      for (const r of roads) if (r[5] === "motorway" || r[5] === "trunk") for (const k of [clave(r[0], r[1]), clave(r[2], r[3])]) nudo.has(k) ? nudo.get(k).push(r) : nudo.set(k, [r]);
      acunar(roads, (x, z) => nudo.get(clave(x, z)) || []);
    }
    if (exclusivos) bus = new BusTesela({ roads, segments, datos: exclusivos, alturaDe: surfaceAt, cruces: details?.crossings, adentro: (x, z) => x >= X && x < X + S && z >= Z && z < Z + S });
    await pause(); // después de: calles
    await relax();
    const inside = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S;
    const cercaDe = (x, z) => {
      const out = [];
      for (const i of [-12, 12]) for (const j of [-12, 12]) out.push(...(segments.get(Math.floor((x + i) / 32) + "," + Math.floor((z + j) / 32)) || []));
      return out;
    };
    if (railesAltos.length && grandes.lista.length)
      await stepped(viaEnPuente({ grandes, vias: railesAltos, solid, height, agua: (x, z) => relief.aguaEn(x, z)?.nivel, ocupa: (x, z) => overlaps(x, z, 2), calles: cercaDe, inside }), pause);
    // Pasarelas peatonales de OSM sobre las calles (footbridges.js).
    const roadTop = (x, z) => {
      let top = null;
      for (const r of segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || [])
        if (closest(x, z, r).d < r[4] / 2 + 0.3) top = Math.max(top ?? -Infinity, surfaceAt(r, x, z));
      return top;
    };
    // De a una: con varias sobre la Circunvalación eran 70 ms seguidos.
    let walkways = 0;
    // Una senda que corre a lo largo de un puente de autos es la vereda de ese puente, no una pasarela: salía una losa flotando
    // 5 m arriba del tablero (Gualeguaychú).
    const veredaDePuente = ({ points }) => {
      let junto = 0,
        n = 0;
      for (let k = 1; k < points.length; k++) {
        const [x, z] = points[k - 1],
          [u, v] = points[k],
          L = Math.hypot(u - x, v - z);
        for (let t = 2; t < L; t += 4) {
          const px = x + ((u - x) * t) / L,
            pz = z + ((v - z) * t) / L;
          n++;
          if ((segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []).some((r) => r.bridge && closest(px, pz, r).d < r[4] / 2 + 5 && Math.abs((r[2] - r[0]) * (u - x) + (r[3] - r[1]) * (v - z)) > 0.9 * L * Math.hypot(r[2] - r[0], r[3] - r[1]))) junto++;
        }
      }
      return n > 0 && junto > n * 0.4;
    };
    for (const line of details?.footbridges || []) {
      if (veredaDePuente(line)) continue;
      // Sólo sobre una calle grande: las tablas de una senda que cruza calles de barrio (El Chaltén) salían como pasarelas de autopista de 6 m de alto.
      if (!line.points.some(([x, z], k, l) => k && [0, 0.2, 0.4, 0.6, 0.8, 1].some((t) => {
        const px = x + (l[k - 1][0] - x) * t, pz = z + (l[k - 1][1] - z) * t;
        return (segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []).some((r) => /^(motorway|trunk|primary|secondary)/.test(r[5]) && closest(px, pz, r).d < r[4] / 2 + 6);
      }))) continue;
      walkways += footbridges({ lines: [line], height, roadTop, free: (x, z, pad) => !overlaps(x, z, pad), solid, inside });
      await relax();
    }
    const urban = !!(packed || gba || overture || roads.length > 420);
    const busStops = [];
    each("poi", (p, r) => {
      if (p.subclass === "bus_stop" && !bus?.parada(...r[0][0])) busStops.push(r[0][0]);
    });
    // Pausas dentro de la etapa de mobiliario y de la de casas (rendimiento, tanda 6): eran tareas de 0,6 a 1,1 s
    // manejando por Córdoba (streetProps, streetDetails, refineHouses, Neighborhood en el mismo tirón).
    await pause(); // después de: postes y carteles
    await relax();
    const pasosVias = railwaySteps({
      lines: rails,
      crossings: details?.rail,
      barriers: details?.railBarrier,
      roads,
      height,
      group,
      batch: grass,
      balasto,
      onRoad: (x, z, pad) => overlaps(x, z, pad, null, null, true),
      inside,
      vereda: (r) => urban && !r.dirt && !r.wild && !r.private && !(r.campo > 0.5) && ["minor", "tertiary", "secondary", "primary"].includes(r[5]), // sideWalk todavía no tiene sus datos
    });
    const railStats = (await stepped(pasosVias, pause)).value;
    await relax();
    const shops = streetDetails(
      bus ? bus.sinParadas(each) : each,
      roads,
      height,
      group,
      solid,
      lines,
      fill,
      sites,
    );
    await pause(); // después de: locales y detalles de calle
    // Usos del suelo para el contexto de los edificios (refineHouses): industrial, comercial,
    // plazas y las calles internas de los estacionamientos.
    const zones = { industrial: [], parks: [], retail: [], aisles: [] };
    each("transportation", (p, r, type) => {
      if (type === 2 && p.service === "parking_aisle") zones.aisles.push(...r);
    });
    // Lo que no es manzana de casas (barrio.js no pone baldíos ahí): escuelas, plazas, cementerios,
    // comercios, industrias, vías, etc. Con la caja de cada anillo para descartar rápido.
    zones.taken = [];
    const verdes = []; // pasto de OSM: linea.js no lo cierra ni lo construye
    const plazaRings = [],
      residentialRings = [];
    const takenRing = (ring, clase) => {
      const xs = ring.map((q) => q[0]),
        zs = ring.map((q) => q[1]);
      zones.taken.push({ ring, clase: typeof clase === "string" ? clase : "", box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] });
    };
    each("landuse", (p, r, type) => {
      if (type !== 3) return;
      if (!["residential", "suburb", "quarter", "neighbourhood"].includes(p.class)) r.forEach((q) => takenRing(q, p.class));
      if (p.class === "residential") residentialRings.push(...r);
      if (p.class === "industrial") zones.industrial.push(...r);
      if (p.class === "retail" || p.class === "commercial") zones.retail.push(...r);
      if (["pitch", "playground"].includes(p.class)) zones.parks.push(...r);
    });
    each("park", (p, r, type) => {
      if (type === 3) zones.parks.push(...r);
      if (type === 3) r.forEach(takenRing);
    });
    each("landcover", (p, r, type) => {
      if (type === 3 && p.subclass === "park") zones.parks.push(...r);
      if (type === 3 && p.subclass === "park") plazaRings.push(...r);
      if (type === 3 && ["grass", "garden", "village_green", "recreation_ground", "wood", "wetland"].some((q) => p.class === q || p.subclass === q)) verdes.push(...r);
    });
    // Lo que queda en pie en un aeropuerto son galpones, y en el pasto no van baldíos ni canchitas.
    if (aero) aero.predios.forEach((q) => (takenRing(q), zones.industrial.push(q)));
    // Plazas (bancos, juegos, mástil) y la heladera de bebidas de los kioscos: plaza.js.
    let plazaCount = 0,
      kioskSpots = [],
      newsSpots = [];
    if (urban) {
      await relax();
      // La que tiene el centro hecho a mano (hitos.js) no lleva el mástil, los bancos ni los juegos de siempre.
      const aMano = (q) => { const m = (e) => q.reduce((s, p) => s + p[e], 0) / q.length; return hitos.some((h) => h.borde(m(0), m(1)) < 6); };
      plazaCount = plazas({ rings: plazaRings.filter((q) => !pueblo?.esPlaza(q) && !(hitos.length && aMano(q))), height, batch: solid, inside, libre: (x, z, pad) => !overlaps(x, z, pad) });
      await relax();
      const points = [],
        news = [];
      each("poi", (p, r) => {
        if (p.subclass === "convenience" || p.subclass === "kiosk") points.push({ x: r[0][0][0], z: r[0][0][1] });
        // Puestos de diarios (shop=newsagent): la casilla verde sobre la vereda.
        if (p.subclass === "newsagent") news.push({ x: r[0][0][0], z: r[0][0][1] });
      });
      kioskSpots = kiosks({ points: points.filter((q) => inside(q.x, q.z)), roads, height, batch: solid });
      await relax();
      newsSpots = newsstands({ points: news.filter((q) => inside(q.x, q.z) && !this.district.covers(q.x, q.z)), roads, height, batch: solid });
    }
    // Garitas en los portones de los barrios cerrados (calles de acceso privado).
    const gates = [];
    each("poi", (p, r) => {
      if (p.subclass === "gate" && inside(r[0][0][0], r[0][0][1])) gates.push({ x: r[0][0][0], z: r[0][0][1] });
    });
    const gateSpots = gatehouses({ points: gates, roads, height, batch: solid });
    // Edificios de OSM del mapa base (anillos exteriores, con centro en esta tesela), para juntar
    // con las huellas de GBA (suburb.js, mergeOsm).
    // ajenos: los que tienen el centro en la tesela de al lado y asoman en ésta.
    function osmBuildings(ajenos = false) {
      const list = [];
      each("building", (p, rings) => {
        if (p.render_min_height > 0 || p.hide_3d) return;
        for (const ring of rings) {
          const v = ring.slice(0, -1);
          if (v.length < 3) continue;
          let area = 0,
            x = 0,
            z = 0;
          v.forEach(([a, b], k) => {
            const [c, d] = v[(k + 1) % v.length];
            area += a * d - c * b;
            x += a;
            z += b;
          });
          area /= 2;
          x /= v.length;
          z /= v.length;
          // Área negativa: un patio (anillo interior).
          if (area < 12 || (x < X || z < Z || x >= X + S || z >= Z + S) !== ajenos) continue;
          list.push({ vertices: v, h: +p.render_height || 0, x, z, area });
        }
      });
      return list;
    }
    await pause(); // después de: mobiliario
    const popular = await villa;
    // Barrios cerrados (plaza.js): los anillos residenciales con calles privadas adentro, salvo los
    // barrios populares (villa.js). El paredón lo arma barrio.js por celda (tile.barrio.walls); las
    // casas de adentro van con house.gated (suburb.js).
    // En la Capital no hay countries: lo que salía era un landuse de 4 ha junto a las vías de Caballito.
    const closed = !capital && roads.some((r) => r.private)
      ? gated({ rings: residentialRings, roads: exclusivos ? roads.filter((r) => !r.bus) : roads, inside, skip: (x, z) => !!popular?.at(x, z) })
      : { rings: [], pieces: [] };
    // Las huellas en el mismo orden de siempre, con una pausa entre pasos (cada uno, de 0,1 a 0,4 s en Córdoba).
    let houses = null;
    if (nucleo && !gba && !overture) {
      // Sin las huellas (no respondieron), lo de OSM con el mismo armado: planta baja, balcones y remates.
      houses = osmBuildings().map((h) => ({ ...h, h: h.h || 6, known: h.h > 0, osm: true, tagged: h.h > 0 }));
    }
    if (packed || gba || overture) {
      houses = (await stepped(alignSteps(overture || gba || readHouses(packed, X, Z, S), roads), pause)).value;
      if (!overture) {
        await relax();
        houses = mergeOsm(houses, osmBuildings());
      }
      const alturas = await tejido; // la Ciudad, medida (tejido.js)
      if (alturas) houses = ponerAlturas(houses, alturas, contains, true);
      await pause();
      houses = (await stepped(clipSteps(houses, roads), pause)).value;
      await pause();
      houses = (await stepped(refineSteps(houses, zones), pause)).value;
      if (alturas) houses = ponerAlturas(houses, alturas, contains);
      houses = ponerUsos(houses, await usos, contains); // qué es cada edificio grande (usos.js)
      await pause();
      if (!/[?&]encimadas=1/.test(globalThis.location?.search || "")) houses = (await stepped(desencimarPasos(houses, overture ? [] : osmBuildings(true)), pause)).value;
      await pause();
      const nivel = await censo;
      // Sin barrios cerrados: ahí hay muchos chicos por casa y ninguna es de ladrillo hueco.
      houses = villaHouses(houses, popular, nivel && ((x, z) => (closed.rings.length && gatedAt(closed.rings, x, z) ? 0 : nivel(x / this.size + this.x, z / this.size + this.z))));
      await relax();
    }
    // La arboleda de las plazas que el satélite tomó por techos (copas.js).
    if (houses && !packed) houses = sinCopas(houses, plazaRings, osmBuildings());
    if (houses && !packed) houses = fueraDeLugar(houses, { vias: rails, agua: relief.agua ? enAgua : null, hondo: relief.agua || relief.fuentes.length ? (x, z) => relief.agua?.orilla(x, z) > 1 || relief.enFuente(x, z) : null });
    // Lo que OSM marca como edificio en el medio de una fuente es su pedestal: en Neuquén salía una ferretería en el agua (agua-fuentes.js).
    if (houses && !packed && relief.fuentes.length) houses = houses.filter((h) => !h.vertices.every(([x, z]) => relief.enFuente(x, z)));
    if (pueblo && houses) houses = pueblo.despejar(houses);
    if (houses) houses = sinInvernaderos(houses, await agro);
    if (playas.length && houses) houses = houses.filter((h) => !pisa(playas, h.vertices));
    if (nucleo) marcarMadero(houses, this.district.root.position.x, this.district.root.position.z); // centro-suelo.js
    if (nucleo && houses) houses = houses.filter((h) => !this.district.covers(h.x, h.z) && !h.vertices.some(([x, z]) => this.district.covers(x, z)));
    // El frente de las cuadras densas sobre la línea municipal, los huecos con edificio, tapia, playón u obra (linea.js).
    let lotes = null;
    if (houses && !packed && !/[?&]linea=0/.test(globalThis.location?.search || "")) {
      const ocupado = [...zones.taken.filter((q) => !["commercial", "retail", "industrial"].includes(q.clase)), ...[...verdes, ...plazaRings].map((ring) => ({ ring, clase: "", box: cajaDe(ring) }))];
      // Ni edificio ni tapia sobre las vías: cada tramo de riel, con 4,5 m a cada lado, es un lugar ocupado.
      for (const v of rails)
        for (let k = 1; k < v.length; k++) {
          const [[a, b], [c, d]] = [v[k - 1], v[k]], L = Math.hypot(c - a, d - b) || 1, nx = ((d - b) / L) * 4.5, nz = ((a - c) / L) * 4.5,
            ring = [[a + nx, b + nz], [c + nx, d + nz], [c - nx, d - nz], [a - nx, b - nz]];
          ocupado.push({ ring, clase: "", box: cajaDe(ring) });
        }
      const escuela = /school|college|university|hospital|kindergarten|education/;
      // Los predios por celda de 64 m (se arma al primer pedido, con la lista completa): se pregunta por cada metro de vereda.
      let porCelda = null;
      const predios = (x, z) => {
        if (!porCelda) {
          porCelda = new Map();
          for (const q of ocupado)
            for (let i = Math.floor(q.box[0] / 64); i <= Math.floor(q.box[1] / 64); i++)
              for (let j = Math.floor(q.box[2] / 64); j <= Math.floor(q.box[3] / 64); j++) {
                const k = i * 65536 + j;
                porCelda.has(k) ? porCelda.get(k).push(q) : porCelda.set(k, [q]);
              }
        }
        return porCelda.get(Math.floor(x / 64) * 65536 + Math.floor(z / 64)) || [];
      };
      const uso = (x, z) => {
        if (popular?.at(x, z) || this.district.covers(x, z) || pueblo?.cubre(x, z, 3) || enAgua(x, z) || gatedAt(closed.rings, x, z)) return "libre";
        if (sites.some((s) => Math.abs(x - s.x) < 160 && Math.abs(z - s.z) < 160 && Math.min(s.edge(x, z), s.yardEdge(x, z)) < 2)) return "libre";
        for (const { ring, clase, box } of predios(x, z)) if (x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && contains(ring, x, z)) return escuela.test(clase) ? "predio" : "libre";
        return null;
      };
      // Peatonales (Yrigoyen y Rivadavia en Quilmes, Córdoba en Rosario) y pasajes: no están en `roads`.
      const vias = [];
      each("transportation", (p, r, type) => {
        if (type === 3 && p.class === "path") for (const ring of r) ocupado.push({ ring, clase: "", box: cajaDe(ring) });
        if (type === 2 && p.class === "path" && !p.brunnel && ["pedestrian", "living_street"].includes(p.subclass)) for (const v of r) vias.push({ v, medio: 3 });
      });
      const peatonal = aPie(vias),
        calle = (x, z, pad, ...q) => overlaps(x, z, pad, ...q) || peatonal(x, z, pad);
      const cerrado = (await stepped(cerrarFrentes(houses, roads, { calle, uso, adentro: (x, z) => x > X + 7 && x < X + S - 7 && z > Z + 7 && z < Z + S - 7, capital, origen: [X, Z] }), pause)).value;
      houses = cerrado.casas;
      lotes = cerrado.lotes;
    }
    const muelles = houses ? muellesDe(houses, relief.agua) : []; // los edificios sobre el agua, con su plataforma
    const neighborhood = houses
      ? new Neighborhood(group, houses, sites, sueloCon(height, muelles), overlaps, pueblo ? shops.filter((q) => !pueblo.cubre(q.x, q.z)) : shops, poi, true)
      : null;
    if (neighborhood) await stepped(neighborhood.steps, pause);
    if (lotes) neighborhood.cercar(lotes);
    if (muelles.length) (neighborhood.muelles = muelles), (neighborhood.terreno = height);
    const villera = null; // el Barrio Mugica (Villa 31) ya viene con las casas de la tesela
    if (neighborhood) neighborhood.ll = (x, z) => this.ll(x, z); // estilos regionales (suburb.js)
    await relax();
    // Casas de barrio cerrado o country (plaza.js gated): revoque claro, sin rejas (suburb.js).
    if (closed.rings.length) for (const h of neighborhood?.data || []) if (gatedAt(closed.rings, h.x, h.z)) h.gated = true;
    // Tramos en el campo (menos de 5 casas a 90 m): sin vereda, cordón ni árboles de vereda. Con una sola casa cerca, la
    // autovía de El Cuadrado y la RP 34 en las sierras salían con baldosa y una arboleda de plátanos de los dos lados.
    // Cuánto de ciudad tiene cada punto (borde.js): las veredas y los árboles entran de a poco. r.urb: en el medio del tramo.
    const urbano = neighborhood ? urbanidad(neighborhood.data, [X, Z, X + S, Z + S]) : null;
    let parques = []; // los de la ciudad (hasta unas 150 ha); un parque nacional es campo
    const enParque = (x, z) => parques.some(({ ring, box }) => x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && contains(ring, x, z));
    if (neighborhood) {
      const settled = poblado(neighborhood.data, 90, 5);
      parques = plazaRings.map((ring) => ({ ring, box: cajaDe(ring) })).filter(({ box }) => (box[1] - box[0]) * (box[3] - box[2]) < 3e6);
      for (const r of roads) {
        r.wild = ![0.15, 0.5, 0.85].some((k) => settled(r[0] + (r[2] - r[0]) * k, r[1] + (r[3] - r[1]) * k));
        // La avenida que cruza un parque de la ciudad no es una ruta aunque no tenga casas cerca (Parque Sarmiento, Córdoba).
        if (r.wild && parques.length) {
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1, o = (r[4] / 2 + 8) / L, x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2;
          if ([-o, o].some((q) => enParque(x - (r[3] - r[1]) * q, z + (r[2] - r[0]) * q))) r.wild = false;
        }
        r.urb = urbano((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
        await relax();
      }
    }
    await relax();
    // Casas por celda de 8 m, para saber rápido si un punto cae adentro de una.
    const houseGrid = new Map();
    for (const h of neighborhood?.data || []) {
      if (h.canopy) continue;
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity;
      for (const [a, b] of h.vertices) {
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        z0 = Math.min(z0, b);
        z1 = Math.max(z1, b);
      }
      if ((x1 - x0) * (z1 - z0) > 40000) continue;
      for (let a = Math.floor(x0 / 8); a <= Math.floor(x1 / 8); a++)
        for (let b = Math.floor(z0 / 8); b <= Math.floor(z1 / 8); b++) {
          const k = a + "," + b;
          if (!houseGrid.has(k)) houseGrid.set(k, []);
          houseGrid.get(k).push(h);
        }
    }
    const inHouse = (px, pz) =>
      (houseGrid.get(Math.floor(px / 8) + "," + Math.floor(pz / 8)) || []).some((h) =>
        contains(h.vertices, px, pz),
      );
    // Calles peatonales con locales, en cualquier ciudad: piso de baldosa (peatonales.js). Florida y Lavalle las pone el distrito.
    if (neighborhood) {
      const sendas = [];
      each("transportation", (p, r, type) => type === 2 && p.class === "path" && p.subclass === "pedestrian" && !p.brunnel && sendas.push(...r));
      const S1 = 4, dentro = (x, z) => x > X - S1 && x < X + S + S1 && z > Z - S1 && z < Z + S + S1;
      const m = mallaPeatonal(comerciales(sendas, inHouse), { y: (x, z) => height(x, z) + 0.04, libre: (x, z) => dentro(x, z) && !enDistrito(x, z) && !overlaps(x, z, 0.3) });
      if (m) group.add(m);
      await relax();
    }
    // Muros de contención en las cuadras con desnivel (contencion.js); ?contencion=0 los saca.
    if (neighborhood && desnivel > 6 && !/[?&]contencion=0/.test(globalThis.location?.search || "")) {
      const clases = new Set(["motorway", "trunk", "service", "track"]);
      const libre = (x, z) =>
        x > X && x < X + S && z > Z && z < Z + S && !inHouse(x, z) && !overlaps(x, z, 1.5) && !enAgua(x, z) && !popular?.at(x, z) && !this.district.covers(x, z) && !pueblo?.cubre(x, z, 3) && !neighborhood.loteEn(x, z) &&
        !sites.some((s) => Math.abs(x - s.x) < 160 && Math.abs(z - s.z) < 160 && Math.min(s.edge(x, z), s.yardEdge(x, z)) < 2);
      neighborhood.contener((await stepped(contencion(roads, height, libre, (r) => r.urb > 0.5 && !r.wild && !r.dirt && !r.foso && !r.bridge && !clases.has(r[5]), (x, z) => !!overlaps(x, z, 0)), pause)).value);
    }
    // Ciudad: tesela con casas (o muy cargada de calles) y alguna casa a menos de 40 m del punto.
    const urbanTile = !!(packed || gba || overture || roads.length > 420);
    if (urbanTile && !nucleo) centroK.value = 0.8;
    // Calle de tierra (biomas): en el pueblo y la ciudad, la del bioma para las calles si la tiene (tosca en la
    // pampa, no la tierra negra del campo); en el campo y donde no la tiene, la tierra de la región.
    const dirtColor = urbanTile && bioma.calle ? bioma.calle : bioma.tierra;
    const tierraE = mezclado && esquinas.map((o) => new T.Color((urbanTile && o.calle ? o.calle : o.tierra) ?? 0x8c7358));
    const tierraEn = (x, z) => {
      if (!tierraE) return dirtColor;
      const s = (v) => ((v = Math.min(1, Math.max(0, v))), v * v * (3 - 2 * v)),
        a = s((x - X) / S),
        b = s((z - Z) / S);
      return tierraE[0].clone().lerp(tierraE[1], a).lerp(tierraE[2].clone().lerp(tierraE[3], a), b);
    };
    const tierraDe = (seg, x = (seg[0] + seg[2]) / 2, z = (seg[1] + seg[3]) / 2) => {
      if (!seg.tint) return tierraEn(x, z);
      // El color medido en la foto trae pasto y sombra de árboles (salía verde oliva): la mitad es el de la región.
      const c = new T.Color().setRGB(...seg.tint.map((v) => v / 255), T.SRGBColorSpace).lerp(new T.Color(tierraEn(x, z)), 0.5);
      seg.polvo = [c.r, c.g, c.b];
      return c;
    };
    const tipoTierra = (seg) => (RIPIO.has(bioma.id) ? 2 : seg[5] === "track" ? 0 : 1);
    const pozos = new Map(); // celda de 8 m → pozos del asfalto (World.pozo)
    // Cuánto del frente de un tramo tiene pared a menos de 5,5 m del cordón y cuánto tiene casa a menos de 15 (lado s).
    const pegada = (r, s) => {
      const n = Math.max(2, Math.round(r.lengthM / 8)),
        w = r[4] / 2;
      let c = 0,
        casa = 0;
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n,
          x = r[0] + (r[2] - r[0]) * f,
          z = r[1] + (r[3] - r[1]) * f,
          nx = (-s * (r[3] - r[1])) / r.lengthM,
          nz = (s * (r[2] - r[0])) / r.lengthM;
        const cerca = [2.5, 4, 5.5].some((o) => inHouse(x + nx * (w + o), z + nz * (w + o)));
        c += cerca;
        casa += cerca || [8, 11, 14].some((o) => inHouse(x + nx * (w + o), z + nz * (w + o)));
      }
      return [c / n, casa / n];
    };
    const veredas = () => veredasCorridas(cads, (r, s) => ((r.pegada ||= [])[s < 0 ? 0 : 1] ??= pegada(r, s)));
    const homesNear = (px, pz) => {
      if (!neighborhood) return true;
      const a0 = Math.floor(px / 8),
        b0 = Math.floor(pz / 8);
      for (let a = -5; a <= 5; a++)
        for (let b = -5; b <= 5; b++) if (houseGrid.has(a0 + a + "," + (b0 + b))) return true;
      return false;
    };
    for (const s of costados) {
      try {
        for (const _ of costadoSteps(s, group, { height, drawn, roads, tierra: bioma.tierra, suelo: tierraMat })) await relax();
      } catch (e) {
        console.warn(e);
      }
    }
    // Alambrados, carteles de Vialidad, peajes y entradas a pueblos (roadside.js).
    let roadsideTile = null;
    await relax();
    try {
      const pasosRuta = roadsideSteps({ roads, segments, overlaps, height, drawn, vergeMat: costadoMat, vergeOrden: ORDEN.banquina,
        // En la tierra colorada la banquina se tiñe de laterita.
        shoulder: bioma.cuneta ? mixHex(0x938c68, bioma.cuneta, 0.3) : bioma.pedregullo, pasto: bioma.pastoBanquina, campoAbierto: bioma.id === "puna" || bioma.id === "altosAndes", group,
        // En las villas de la Capital (casas aparte, conurbano.js) no va el alambrado de campo.
        // Ni en el centro porteño: la tesela no tiene casas propias (las dibuja district.js) y salía alambrado en Santa Fe.
        inside: nucleo ? (x, z) => inside(x, z) && !this.district.covers(x, z) && !(villera && popular.at(x, z)) : inside, each, median, sites, roundabouts,
        houses: neighborhood?.data, enParque, data: await rutas, seed: i * 7919 + j * 104729, center: [X + S / 2, Z + S / 2],
        toWorld: (lat, lon) => { const [u, v] = project(lat, lon); return [(u - this.x) * S, (v - this.z) * S]; } });
      roadsideTile = (await stepped(pasosRuta, pause)).value;
    } catch (e) {
      console.warn(e);
    }
    await relax();
    // Dónde cruza cada senda peatonal de OSM (a qué tramo y a qué distancia de su comienzo), con la
    // misma regla que signals.js (la calle más cercana a menos de 3 m, sin las de servicio): la
    // pintura de la calle se corta ahí.
    const zebraAt = new Map();
    const cortaPintura = ([px, pz]) => {
      let best = null,
        bd = 3;
      for (const r of segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []) {
        if (r[5] === "service") continue;
        const q = closest(px, pz, r);
        if (q.d < bd) [bd, best] = [q.d, [r, q]];
      }
      if (!best) return;
      const [r, q] = best,
        len = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (!zebraAt.has(r)) zebraAt.set(r, []);
      zebraAt.get(r).push(((q.x - r[0]) * (r[2] - r[0]) + (q.z - r[1]) * (r[3] - r[1])) / len);
    };
    details?.crossings.forEach(cortaPintura);
    // Inglete de un tramo en sus dos puntas: [mA, mB], cuánto se corre a lo largo del tramo (por metro de
    // distancia al eje) un punto del borde en el comienzo y en el final para caer sobre la bisectriz del
    // quiebre con el tramo que sigue. Sólo en nudos de dos tramos de ancho parecido (la calle que sigue);
    // en los cruces están los discos de joints(). Hasta ±0,6 (un quiebre de ~60°).
    function miterOf(seg) {
      if (seg.miter) return seg.miter;
      const [x, z, u, v] = seg,
        L = Math.hypot(u - x, v - z),
        ux = (u - x) / L,
        uz = (v - z) / L;
      const m = [0, 0];
      for (const [k, px, pz] of [
        [0, x, z],
        [1, u, v],
      ]) {
        const list = ends.get(endKey(px, pz)) || [];
        if (list.length !== 2) continue;
        const o = list[0] === seg ? list[1] : list[0];
        if (o === seg || Math.abs(o[4] - seg[4]) > 1.5) continue;
        const ol = Math.hypot(o[2] - o[0], o[3] - o[1]);
        if (ol < 0.1) continue;
        const back = Math.hypot(o[0] - px, o[1] - pz) > Math.hypot(o[2] - px, o[3] - pz);
        // Rumbo con que el otro tramo se aleja del nudo.
        const fx = ((o[2] - o[0]) / ol) * (back ? -1 : 1),
          fz = ((o[3] - o[1]) / ol) * (back ? -1 : 1);
        const nf = -uz * fx + ux * fz,
          uf = ux * fx + uz * fz;
        const val = k === 0 ? nf / (1 - uf) : -nf / (1 + uf);
        if (Number.isFinite(val) && Math.abs(val) > 0.01) m[k] = Math.max(-0.6, Math.min(0.6, val));
      }
      return (seg.miter = m);
    }
    // Calzadas, cordones, pintura y banquinas. first: además marca lo ocupado y arma los puentes.
    // Repartido entre cuadros: pasados PAVE_MS de armado, una pausa (breathe) y sigue con la calle
    // siguiente. Era una tarea de 1 a 1,5 s por tesela y otra al llegar la ortofoto. Cada calle se
    // arma entera entre pausas (sus seg.walk / seg.curb quedan coherentes).
    const puentes = roads.filter((r) => r.bridge),
      poblada = urbanTile && (!neighborhood || houseGrid.size > 3000); // urbanTile vale también en el campo, donde hay datos de casas
    marcarCurvas(roads);
    const toBridge = (px, pz) => (ends.get(endKey(px, pz)) || []).some((r) => r.bridge && r[5] === "motorway" && !r.ramp);
    let foco = null; // foco(a, b, c, d): la cara de abajo de una luminaria (más abajo, `focos`)
    // Cuñas de los ramales (cunas.js) y si (x, z) cae en una: ahí no va la franja gastada del borde.
    let cunasHechas = null;
    const cunasEn = new Set(),
      lasCunas = () => {
        if (cunasHechas) return cunasHechas;
        cunasHechas = cunas(roads, surfaceAt, (a, b) => a >= X && a < X + S && b >= Z && b < Z + S);
        for (const q of cunasHechas)
          for (let i = 0; i <= 2; i++) for (let j = 0; j <= 8; j++) {
            const f = i / 2, g = j / 8, p = (k) => (q[0][k] * (1 - f) + q[1][k] * f) * (1 - g) + (q[3][k] * (1 - f) + q[2][k] * f) * g;
            cunasEn.add(Math.round(p(0)) + "," + Math.round(p(2)));
          }
        return cunasHechas;
      },
      // Ni en la cuña ni donde las dos calzadas ya se pisan.
      tonoBorde = bioma.cuneta ? mixHex(0x938c68, bioma.cuneta, 0.3) : bioma.pedregullo ?? 0x877c65,
      sinBorde = (p, seg) => (lasCunas(), cunasEn.has(Math.round(p[0]) + "," + Math.round(p[2])) || foreign(p[0], p[2], 0, seg));
    // El asfalto de las rutas de campo es oscuro (medido en ocho fotos: 82 donde el juego daba 151, y más oscuro que la tierra de al lado); el de
    // la ciudad, claro y gastado. Lo dice el azul del color (roadMat), parejo en toda la tesela, y cambia cada unos 10 km como en una repavimentación.
    let tonoHecho = null;
    let mCampo = 0,
      mTodo = 1e-6;
    for (const r of roads) if (!r.dirt && r[5] !== "track") { const L = Math.hypot(r[2] - r[0], r[3] - r[1]); (mTodo += L), (mCampo += L * (r.campo || 0)); }
    // En la ciudad, un tercio de eso: 145 contra 75 a 120 en ocho fotos (varias a la sombra), y el barrio tampoco es todo del mismo año.
    // El extremo más oscuro, 0,86: con 1 la relación entre asfalto y pintura daba 0,09, y en siete fotos va de 0,14 a 0,6.
    const variado = 0.65 + 0.21 * Math.sin(Math.floor(i / 8) * 12.9 + Math.floor(j / 8) * 78.2),
      campoK = mCampo / mTodo,
      edad = (campoK + (1 - campoK) * 0.36) * variado,
      edadDe = (c) => (c & 0xffff00) | Math.round((c & 255) + (Math.max(c & 255, 0x65) - (c & 255)) * edad),
      ASFALTO = edadDe(0x454950),
      // Una autopista es oscura también en la ciudad (Acceso Oeste, Acceso Este de Mendoza: ~65 en las fotos, y el juego daba hormigón claro).
      AUTOPISTA = 0x454900 | Math.max(ASFALTO & 255, 0x61),
      // Las ramas de una autopista también son `motorway`. Con cualquier `ramp`, los enlaces entre avenidas (9 de Julio) salían oscuros sobre el
      // asfalto claro, a la misma altura, y en el cruce asomaban triángulos negros (survey/tonos-calle.mjs).
      // Donde empalma con otra calle, de a poco (tono-asfalto.js). Al pedirlo: `ends` se arma más abajo.
      tono = () => (tonoHecho ??= tonos(roads, ends, endKey, ASFALTO, AUTOPISTA)),
      asfaltoDe = (seg, t) => tono().tramo(seg, t),
      // El de la calzada más cercana a un punto (cuñas de los ramales).
      asfaltoEn = (x, z) => {
        let r = null, d = Infinity, t = 0;
        for (const q of roads) {
          if (q[5] === "track" || q[5] === "path" || x < q[6] - 30 || x > q[7] + 30 || z < q[8] - 30 || z > q[9] + 30) continue;
          const dx = q[2] - q[0], dz = q[3] - q[1], L = Math.hypot(dx, dz) || 1, u = Math.min(L, Math.max(0, ((x - q[0]) * dx + (z - q[1]) * dz) / L)),
            e = Math.hypot(q[0] + (dx / L) * u - x, q[1] + (dz / L) * u - z) - q[4] / 2;
          if (e < d) (d = e), (r = q), (t = u);
        }
        return r ? tono().tramo(r, t) : ASFALTO;
      };
    const pave = async (first, B) => {
      const fillets = cornerFillets();
      const wait = first ? pause : breathe;
      const rebajados = sites.filter((q) => q instanceof Forecourt && !q.costado) /* peajes, pueblos y autódromos reservan lugar con marcas sueltas, también `taller` */, conVereda = new Set();
      let until = performance.now() + PAVE_MS;
      for (const seg of roads) {
        if (performance.now() > until) {
          await wait();
          until = performance.now() + PAVE_MS;
        }
        // De qué lado se dibujó vereda (barrio.js no pone la suya encima).
        seg.walk = [false, false];
        // Lo que va bajo una losa no es pavimento para lo de arriba.
        for (const b of [B.asphalt, B.concrete]) b.ground = seg.foso?.tapa ? null : B.pavimento;
        const [x, z, u, v, w, kind] = seg,
          L = Math.hypot(u - x, v - z),
          dx = (u - x) / L,
          dz = (v - z) / L;
        // Inglete en las curvas (miterOf): en el primer y el último trozo cada punto se corre a lo largo
        // del tramo en proporción a su distancia al eje, hasta la bisectriz del quiebre. Sin esto, en un
        // rulo o una curva cerrada cada rectángulo dejaba una cuña afuera y se pisaba adentro: el
        // asfalto, las defensas, las barandas y los taludes salían dentados.
        const [mA, mB] = miterOf(seg),
          ell = Math.min(6, L / 2);
        // floor: h sobre el terreno en ese punto, sin la rasante (el pie de las pilas, los estribos y los
        // taludes). Los puentes van sobre su base lisa (baseAt) y no sobre el terreno de abajo.
        let abre = !!seg.cuna; // la cuña corre todo hacia afuera en proporción; lo del cantero se mide desde el eje y no
        const pt = (t, o, h, floor) => {
          let tt = t;
          if (abre && o) o += Math.sign(o) * cunaEn(seg, Math.max(0, Math.min(L, t))) * Math.min(1, Math.abs(o) / (w / 2));
          if (mA || mB) {
            const sh = o * (mA * Math.min(1, Math.max(0, 1 - t / ell)) + mB * Math.min(1, Math.max(0, 1 - (L - t) / ell)));
            tt += Math.max(-0.8 * ell, Math.min(0.8 * ell, sh));
          }
          let a = x + tt * dx - o * dz,
            b = z + tt * dz + o * dx;
          if (floor) return [a, height(a, b) + h, b];
          // Peralte (bankAt): el costado de afuera de la curva más alto, hasta el borde de la banquina.
          const ob = Math.max(-w / 2 - 0.6, Math.min(w / 2 + 0.6, o)); // en la cuña el peralte no crece: surfaceAt mide con el ancho común
          return [a, (seg.base ? baseAt(seg, t) : height(a, b)) + h + rise(seg, t) + bankAt(seg, t, ob), b];
        };
        // Tramos sin pintura: 2,5 m a cada lado de la senda; entre dos sendas a menos de 30 m (los
        // dos lados de un cruce), todo el cruce; y de la senda a la esquina si el tramo termina en
        // un cruce a menos de 20 m (OSM corta la calle en la esquina: la otra senda es de otro
        // tramo, y quedaba un pedazo de doble amarilla en el medio del cruce).
        const zebras = zebraAt.get(seg)?.sort((p, q) => p - q).map((c) => [
          c < 20 && corner(x, z) ? -1 : c - 2.5,
          L - c < 20 && corner(u, v) ? L + 1 : c + 2.5,
        ]).reduce((out, [lo, hi]) => {
          const last = out.at(-1);
          if (last && lo - last[1] < 25) last[1] = Math.max(last[1], hi);
          else out.push([lo, hi]);
          return out;
        }, []);
        function strip(batch, a, b, o, r, h, col) {
          // La pintura de la calle (línea del medio, carriles, bordes) se corta 1 m antes de la
          // senda peatonal, como en la calle (25 de Mayo en Escobar, foto e1: antes la doble
          // amarilla pasaba entre las franjas de la senda).
          if (batch === B.lines && zebras)
            for (const [lo, hi] of zebras)
              if (a < hi && b > lo) {
                if (a < lo) strip(batch, a, lo, o, r, h, col);
                if (b > hi) strip(batch, hi, b, o, r, h, col);
                return;
              }
          batch.quad(
            pt(a, o - r, h),
            pt(b, o - r, h),
            pt(b, o + r, h),
            pt(a, o + r, h),
            col,
          );
        }
        // Hormigón: UV = distancia sobre el tramo y corrimiento lateral + 100 (la marca del shader).
        // Adoquín: igual, con la marca en 200.
        function slab(batch, a, b, r, col, mark = 100, h = 0) {
          const p = [pt(a, -r, h), pt(b, -r, h), pt(b, r, h), pt(a, r, h)];
          batch.tri(p[0], p[1], p[2], col, [a, mark - r, b, mark - r, b, mark + r]);
          batch.tri(p[0], p[2], p[3], col, [a, mark - r, b, mark + r, a, mark + r]);
        }
        // Defensa dibujada de ta a tb (a oa y ob m del eje, r de medio espesor) que choca (defensas.js).
        const guard = (list) => (ta, tb, oa, r, ob = oa) => {
          const a = pt(ta, oa, 0),
            b = pt(tb, ob, 0);
          list.add(a[0], a[2], b[0], b[2], r, (a[1] + b[1]) / 2);
        };
        const paso = seg.foso ? 3 : 6;
        for (let t = 0; t < L; t += paso) {
          abre = !!seg.cuna;
          const end = Math.min(L, t + paso);
          // En el borde cada tesela dibuja hasta 3 m de más a lo largo (los trozos no coinciden con los de la vecina). A lo ancho no: la
          // 9 de Julio va pegada al borde y salía dos veces, con las líneas corridas. Los 60 cm son el redondeo del mapa.
          const deX = 0.6 + 2.4 * Math.abs(dx),
            deZ = 0.6 + 2.4 * Math.abs(dz);
          if (
            x + (dx * (t + end)) / 2 < X - deX ||
            x + (dx * (t + end)) / 2 > X + S + deX ||
            z + (dz * (t + end)) / 2 < Z - deZ ||
            z + (dz * (t + end)) / 2 > Z + S + deZ
          )
            continue;
          // Lo de adentro de una playa de peaje lo pinta ella (peaje-dibujo.js).
          if (seg.playa && tapado(seg, x + t * dx, z + t * dz, x + end * dx, z + end * dz)) {
            if (first) mark(x + t * dx, z + t * dz, w / 2 + 6);
            continue;
          }
          const mid0 = () => Math.min(L, (t + end) / 2);
          const main =
            kind === "trunk" &&
            Math.hypot(x + t * dx - mx, z + t * dz - mz) < 240;
          if (first) {
            mark(x + t * dx, z + t * dz, w / 2 + 6);
            // El pasto de los taludes en el lote de pasto (roadMat le pone la textura del terreno) y su pie
            // fuera de la vereda de la calle de abajo (bankWalk).
            if (seg.foso) {
              trinchera(seg, t, end, pt, solid, edges, huecos);
              if (seg.foso.tapa) for (const [borde, c, d] of [[t === 0, x, z], [end === L, u, v]]) if (borde && !(ends.get(endKey(c, d)) || []).some((r) => r !== seg && r.foso?.tapa)) boca(seg, borde && c === x && d === z ? 0 : L, pt, solid, edges);
            } else span(seg, t, end, pt, solid, bankOverlaps, grass, (px, pz, abajo) => joinedDeck(seg, px, pz, abajo), guard(edges), first ? foco : null);
          }
          if (seg.dirt) {
            // Calle de tierra: sin cordón ni pintura, con banquina de pasto y zanja a los costados. Huellas, lomo y pozos: tierraMat.
            {
              const a = t - 0.45,
                b = end + 0.45,
                h = w / 2 + 0.5, // el dibujo sigue medio metro más: ahí se deshilacha con el pasto (tierraMat)
                ux = w / 2 + 10 * tipoTierra(seg),
                // Un acceso que corre pegado a la ruta (un mirador) no tapa el asfalto: ver libreDeAsfalto.
                junto = asfaltoAlLado(seg, x + (dx * (t + end)) / 2, z + (dz * (t + end)) / 2, h + 4, segments),
                boca = (seg.boca ??= bocas(seg, (px, pz) => ends.get(endKey(px, pz)) || [])),
                ea = ensanche(boca, a, L),
                eb = ensanche(boca, b, L),
                [a0, a1] = junto.length ? libreDeAsfalto(junto, x + a * dx, z + a * dz, dx, dz, h) : [-h - ea, h + ea],
                [b0, b1] = junto.length ? libreDeAsfalto(junto, x + b * dx, z + b * dz, dx, dz, h) : [-h - eb, h + eb],
                col = tierraDe(seg, x + (dx * (t + end)) / 2, z + (dz * (t + end)) / 2);
              // En la boca el dibujo se abre hasta la zanja: de una sola pieza, las puntas hundidas bajaban también el centro y los
              // autos flotaban 14 cm (Villa María). El centro va aparte, apoyado donde pisa la rueda.
              const corte = ea > 0.05 || eb > 0.05 ? [-Infinity, -h, 0, h, Infinity] : [-Infinity, Infinity],
                A = corte.map((o) => Math.min(a1, Math.max(a0, o))),
                D = corte.map((o) => Math.min(b1, Math.max(b0, o)));
              for (let k = 1; k < corte.length; k++) {
                const p = [pt(a, A[k - 1], 0), pt(b, D[k - 1], 0), pt(b, D[k], 0), pt(a, A[k], 0)];
                if (D[k] > D[k - 1]) B.tierra.tri(p[0], p[1], p[2], col, [ux + ea, 300 + A[k - 1], ux + eb, 300 + D[k - 1], ux + eb, 300 + D[k]]);
                if (A[k] > A[k - 1]) B.tierra.tri(p[0], p[2], p[3], col, [ux + ea, 300 + A[k - 1], ux + eb, 300 + D[k], ux + ea, 300 + A[k]]);
              }
              // La tierra que sacan las ruedas a la ruta asfaltada donde entra un camino.
              if (seg.campo > 0.5 && kind !== "service") for (const [punta, px, pz] of [[t === 0, x, z], [end === L, u, v]]) {
                const ruta = punta && (ends.get(endKey(px, pz)) || []).find((r) => sobreAsfalto(r, r[5]) && !r.bridge && r[5] !== "motorway");
                if (ruta) arrastre(B.borde, pt, px === x && pz === z ? 0 : L, px === x && pz === z ? -1 : 1, ruta[4], w, col);
              }
            }
            // Banquina y zanja en fajas de 31 cm que siguen el terreno: relieve.js cava la cuneta en V
            // (en el campo) o la zanja (en los barrios, mapa tanda 6), y las dos franjas planas de antes
            // (banquina de 2,2 m y cuneta de 0,9) pasaban de borde a borde por encima del pozo.
            // El color va del de la banquina al de la cuneta hacia el fondo.
            // En trozos de 1,5 m, y no donde cae sobre otra calzada (gráficos, tanda 6): en el cruce de
            // una calle de tierra con una asfaltada, la banquina (2 cm arriba) tapaba el asfalto con
            // placas de pasto de bordes dentados (Escobar, -34.34962 -58.79316).
            // Sin pozo (en pendiente relieve.js no cava la zanja: Melipal, mapa tanda 8) la faja oscura se
            // veía como una zanja pintada: el color de cuneta va en proporción a lo hondo a 1,5 m del borde.
            // Un acceso interno (service) no tiene banquina: en la estepa de Trelew eran dos placas de pasto de borde recto.
            if (kind !== "track" && kind !== "service")
              for (const side of [-1, 1]) {
                const mt = (t + end) / 2,
                  hAt = (o) => height(x + mt * dx - side * o * dz, z + mt * dz + side * o * dx),
                  dip = Math.min(1, Math.max(0, (hAt(w / 2) - hAt(w / 2 + 1.5)) / 0.3));
                if (!sinCalle) {
                  // Con los quiebres de la V y apoyada en el suelo dibujado (cuneta-tierra.js).
                  const P = (tt, o) => {
                    const q = pt(tt, side * (w / 2 + o), 0.02);
                    if (drawn) q[1] = Math.max(q[1], drawn(q[0], q[2]) + 0.02);
                    return q;
                  };
                  for (let a = t; a < end - 0.01; a += 1.5) {
                    const b = Math.min(end, a + 1.5),
                      m = (a + b) / 2;
                    zanja(B.zanja, P, a, b, dip, bioma.banquina, bioma.cuneta ? 1 : 0, (o) => (o < 0 ? !ensanche(seg.boca, m, L) : o > ensanche(seg.boca, m, L)) && !foreign(x + m * dx - side * (w / 2 + o) * dz, z + m * dz + side * (w / 2 + o) * dx, 0.3, seg));
                  }
                } else for (let k = 0; k < 10; k++) {
                  const o = w / 2 + 0.155 + k * 0.31,
                    deep = dip * Math.max(0, 1 - Math.abs(o - w / 2 - 1.5) / 1.3),
                    col = mixHex(bioma.banquina, bioma.cuneta ?? 0x4a4433, deep);
                  for (let a = t; a < end - 0.01; a += 1.5) {
                    const b = Math.min(end, a + 1.5),
                      m = (a + b) / 2;
                    if (o > w / 2 + ensanche(seg.boca, m, L) && !foreign(x + m * dx - side * o * dz, z + m * dz + side * o * dx, 0.3, seg)) strip(B.verges, a, b, side * o, 0.155, 0.02, col);
                  }
                }
              }
            continue;
          }
          // Veredas, de cada lado por separado: cordón de 15 cm y vereda de 2,8 m a la altura del
          // cordón. Lo medido en la ortofoto manda (r.sides: vereda, pasto o tierra); sin foto, la
          // estimación de siempre (calle urbana de 7 a 9 m, todas en la capital). Del lado del
          // cantero de una avenida o ruta de dos calzadas no hay vereda. Donde la vereda caería
          // sobre otra calzada (las esquinas), baja bajo el asfalto: ahí está la rampa del cruce.
          const urban =
            !seg.start &&
            !seg.end &&
            (packed || roads.length > 420) &&
            w >= 7 &&
            kind !== "motorway" &&
            (capital || w <= 9);
          const island0 = median(seg);
          // Cordón amarillo (prohibido estacionar) en los 12 m antes de una esquina de verdad: en
          // las avenidas y calles principales casi siempre, en las de barrio en una de cada tres
          // esquinas (25 de Mayo y Belgrano en Escobar, fotos e1 y c23).
          const yellowAt = (px, pz) =>
            corner(px, pz) &&
            Math.abs(Math.round(px * 7.31 + pz * 3.17)) % 100 < pintaCordon * 100 && // regional.js, calle.amarillo
            (kind !== "minor" || (Math.abs(Math.round(px * 7.31 + pz * 3.17)) % 3 === 0));
          const yellow =
            urbanTile && ((t < 12 && yellowAt(x, z)) || (L - end < 12 && yellowAt(u, v)));
          const enEsquina = [corner(x, z), corner(u, v)];
          for (const s of [-1, 1]) {
            const measured = seg.sides?.[s < 0 ? 0 : 1] || 0;
            // Al pie de un terraplén (bankWalk) va vereda con cordón amarillo aunque no la lleve el resto.
            const bank = !sideWalk(seg, s) && !barrioWalk(seg, s) && bankWalk(seg, s, pt, mid0());
            if (!sideWalk(seg, s) && !bank) continue;
            if (!bank) {
              seg.curb = true;
              seg.walk[s < 0 ? 0 : 1] = true;
            }
            const o = s * (w / 2 + 1.4),
              probe = (tt) => {
                const [px, , pz] = pt(tt, o, 0);
                return foreign(px, pz, 0.2, seg);
              };
            const corner = probe(Math.min(L, t + 0.5)) || probe(Math.max(0, end - 0.5)) || probe(mid0());
            // Esquina redondeada (cornerFillets): la vereda sigue alta hasta donde arranca el arco
            // del cordón. Sin esquina redondeada, el trozo baja bajo el asfalto como antes.
            const cut = seg.cut?.[s < 0 ? 0 : 1];
            // El recorte vale para todos los trozos, no sólo los que tocan la otra calzada: el trozo
            // anterior al arco (sin "corner") se metía en la esquina y dejaba el escalón.
            const near0 = cut?.[0] && t < cut[0] + 0.5,
              near1 = cut?.[1] && end > L - cut[1] - 0.5;
            // De a 1,5 m: con el trozo entero bajaba hasta 6 m antes de la entrada de un garaje.
            const trozos = [[near0 ? Math.max(t, cut[0]) : t, near1 ? Math.min(end, L - cut[1]) : end]];
            if (corner && !near0 && !near1) {
              trozos.length = 0;
              const n = Math.max(1, Math.round((end - t) / 1.5)),
                pisa = Array.from({ length: n + 1 }, (_, k) => probe(t + ((end - t) * k) / n));
              for (let k = 0; k < n; k++) {
                const a = t + ((end - t) * k) / n,
                  b = t + ((end - t) * (k + 1)) / n;
                if (pisa[k] || pisa[k + 1]) strip(B.curbs, a - 0.05, b + 0.05, o, 1.4, -0.07, 0xaba69d);
                else if (trozos.at(-1)?.[1] === a) trozos.at(-1)[1] = b;
                else trozos.push([a, b]);
              }
            }
            // Microcentro: hasta seis tramos (36 m) de una lejos de las esquinas, si el suelo es parejo. Todas las calles del distrito llevan
            // vereda y de a 6 m eran 80.000 triángulos por tesela.
            const centrico = enDistrito(...pt(mid0(), 0, 0).filter((_, k) => k !== 1));
            if (centrico && Math.abs(end - t - 6) < 0.01) {
              const n = Math.round(t / 6), d = (seg.corridas ??= [-1, -1]), i = s < 0 ? 0 : 1;
              if (t && n < d[i]) continue;
              d[i] = -1;
              if (!corner && !yellow) {
                let b = end;
                while (b - t < 35 && b + 6 <= L - 12 && !probe(b + 0.5) && !probe(b + 3) && !probe(b + 5.5)) {
                  const y0 = pt(t, o, 0)[1], y1 = pt(b + 6, o, 0)[1];
                  let parejo = true;
                  for (let q = t + 6; q < b + 6; q += 6) if (Math.abs(pt(q, o, 0)[1] - y0 - ((y1 - y0) * (q - t)) / (b + 6 - t)) > 0.03) parejo = false;
                  if (!parejo) break;
                  b += 6;
                }
                trozos[0][1] = b;
                d[i] = Math.round(b / 6);
              }
            }
            // Entradas de auto: la vereda se corta en la rampa del taller y baja frente a la estación (rampa.js).
            if (rebajados.some((q) => Math.abs(q.x - pt(mid0(), o, 0)[0]) < 90 && Math.abs(q.z - pt(mid0(), o, 0)[2]) < 90))
              for (const [a1, b1] of trozos.splice(0)) {
                if (b1 - a1 < 0.05) continue;
                const { enteros, bajan, tapa } = cortarVereda(a1, b1, (tt) => { const [px, , pz] = pt(tt, o, 0); return rebaje(rebajados, px, pz); });
                trozos.push(...enteros);
                if (tapa) conVereda.add(rebajados.find((q) => q.taller && Math.hypot(q.x - pt(mid0(), o, 0)[0], q.z - pt(mid0(), o, 0)[2]) < 30));
                for (const [a, b, ha, hb] of bajan) {
                  const [lo, hi] = s < 0 ? [-w / 2 - 2.8, -w / 2] : [w / 2, w / 2 + 2.8];
                  B.curbs.quad(pt(a, lo, ha), pt(b, lo, hb), pt(b, hi, hb), pt(a, hi, ha), 0xa8a49a);
                }
              }
            // Lo último: ningún pedazo de vereda arriba de otra calzada. Los que recorta la esquina redondeada no se volvían a mirar y quedaban
            // islitas con cordón amarillo en el medio del cruce (Belgrano y Buenos Aires, Rosario).
            if (t < 15 || L - end < 15) trozos.push(...trozos.splice(0).flatMap(([a, b]) => libres(a, b, (tt) => [0.2, 1.4, 2.6].some((k) => { const [px, , pz] = pt(tt, s * (w / 2 + k), 0); return enOtra(seg, px, pz); }))));
            for (const [a0, b0] of trozos) {
            if (b0 - a0 < 0.05 || (!sinCalle && suelta([a0, b0], [t, end], L, enEsquina, cut))) continue;
            // Vereda, cordón (cara y tope) y una junta de hormigón cada 1,5 m no hace falta: la
            // textura del cordón alcanza. En las calles de barrio fuera de la Capital, donde no hay
            // edificación sobre la línea municipal (casas retiradas, jardín, baldío), la vereda
            // lleva una franja de pasto de 1,1 m junto al cordón, como casi todo el conurbano; frente
            // a locales y edificios pegados a la línea es toda de baldosa (Juan Manuel Estrada y 25
            // de Mayo de Escobar contra Panoramax).
            const suya = centrico ? 0xb4b3af /* microcentro: losetas grises */ : lotes ? baldosa(walk, ...pt(Math.floor(mid0() / 11) * 11 + 5.5, o, 0).filter((_, k) => k !== 1)) : walk; // un tono por frentista
            const front = (o) => {
              const [px, , pz] = pt(mid0(), s * (w / 2 + o), 0);
              return inHouse(px, pz);
            };
            // Con la foto manda lo medido (un cuarto o más de pasto junto al cordón); sin foto, que
            // no haya casa a 3,4 ni a 4,6 m del cordón.
            // Las avenidas secundarias (Av. San Martín de Escobar, b10) también tienen pasto junto al
            // cordón donde no hay locales sobre la línea; las primarias, sólo con la foto.
            // Frente a un edificio sobre la línea la foto tiene que medir mucho pasto: en el vuelo de
            // invierno de 2013 la sombra de la vereda y el cantero de un árbol daban 29 % frente a los
            // locales de Eugenia Tapia de Cruz (Escobar, foto e24), que tienen baldosa hasta la vidriera.
            const verge = seg.verge?.[s < 0 ? 0 : 1],
              atLine = front(3.4) || front(4.6);
            // Al pie del terraplén, baldosa entera hasta el talud (foto terra), sin franja de pasto.
            const lawnStrip =
              !bank &&
              neighborhood &&
              !capital &&
              walkGrass && !seg.centro && // sin franja de pasto en el centro de Salta, Jujuy y Tucumán (regional.js)
              (kind === "minor" || kind === "tertiary" || kind === "secondary" || (kind === "primary" && verge != null)) &&
              (verge != null ? verge >= (atLine ? 60 : 25) : !atLine);
            if (acequias && urbanTile && kind !== "trunk") {
              // Acequia de Cuyo: canal de 0,8 m detrás del cordón, de hormigón gastado y con barro en
              // el fondo, y la vereda de baldosa después. El fondo no puede bajar del terreno (que va
              // 16 cm bajo la calle y lo taparía): queda a 12 cm, 27 cm bajo la vereda.
              strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 0.7), 0.4, -0.12, 0x4f483d);
              for (const [oo, col] of [
                [0.3, 0x87837a],
                [1.1, 0x948f85],
              ]) {
                const e2 = s * (w / 2 + oo);
                B.curbs.quad(pt(a0, e2, -0.12), pt(b0, e2, -0.12), pt(b0, e2, 0.15), pt(a0, e2, 0.15), col);
              }
              strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 1.95), 0.85, 0.15, suya);
            } else if (lawnStrip) {
              strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 0.85), 0.55, 0.13, 0x6e8a4a);
              strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 2.1), 0.7, 0.15, suya);
            } else strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 1.55), 1.25, 0.15, suya);
            strip(B.curbs, a0 - 0.05, b0 + 0.05, s * (w / 2 + 0.15), 0.15, 0.15, yellow || bank ? 0xd6b54e : 0xc9c5bb);
            const e = s * (w / 2 + 0.005);
            B.curbs.quad(pt(a0, e, -0.05), pt(b0, e, -0.05), pt(b0, e, 0.15), pt(a0, e, 0.15), yellow || bank ? 0xc19c35 : 0x99958c);
            const back = s * (w / 2 + 2.8);
            if (!centrico) B.curbs.quad(pt(a0, back, -0.25), pt(b0, back, -0.25), pt(b0, back, 0.15), pt(a0, back, 0.15), 0x8f8a80);
            }
          }
          // Donde cruza otra de distinto material, los pedazos que quedan a la vista (piso-cruce.js).
          const partes = pedazos(seg, t - 0.45, end + 0.45, (tt, o) => { const q = pt(tt, o, 0); return [q[0], q[2]]; },
            (px, pz) => segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || [], surfaceAt);
          if (seg.sett && kind !== "track")
            for (const [a, b, h] of partes) slab(B.concrete, a, b, w / 2, 0x77736d, 200, h);
          else if (seg.concrete && kind !== "track" && !(seg.ramp && sobreTronco(seg, ...pt(mid0(), 0, 0))))
            for (const [a, b, h] of partes) slab(B.concrete, a, b, w / 2, seg.slab ?? 0x9b9890, 100, h);
          else if (partes.length !== 1 || partes[0][2])
            for (const [a, b, h] of partes) strip(B.asphalt, a, b, 0, w / 2, h, asfaltoDe(seg, (t + end) / 2));
          else
            sobreAsfalto(seg, kind)
              ? sobreAsfalto.pone(B.asphalt, pt, t, end, w, seg.oneway ? lanes(seg) : 2, asfaltoDe(seg, (t + end) / 2))
              : kind === "track"
                ? strip(B.asphalt, t - 0.45, end + 0.45, 0, w / 2, 0, 0x99785d)
                : asfaltoCiudad(seg, t - 0.45, end + 0.45, pt, B.asphalt, asfaltoDe(seg, (t + end) / 2));
          // Las calles de hormigón de barrio y las de adoquín casi nunca tienen pintura. Las
          // calzadas con carriles propios (rutas y avenidas con cantero, ramas) siempre la llevan.
          // Sobre otra calzada (empalmes, bifurcaciones, cruces) no se pinta: antes las líneas de
          // una rama cruzaban las de la ruta.
          const mid = mid0();
          const clear = !foreign(x + mid * dx, z + mid * dz, -0.25, seg);
          // Cantero: cordón de hormigón de 15 cm del lado de la otra mano en las rutas y avenidas
          // de dos calzadas (salvo donde cae sobre otra calzada: cruces y retornos).
          const island = median(seg);
          if (island) {
            const o = island * (w / 2 + 0.2);
            if (!foreign(x + mid * dx - o * dz, z + mid * dz + o * dx, 0.3, seg)) {
              // Separador angosto de una avenida de ciudad pintado según la ciudad (cityStyle).
              const paint =
                urbanTile && kind !== "motorway" && kind !== "trunk" && seg.partner &&
                seg.islandD - (w + seg.partner[4]) / 2 < 3 && city.separador;
              strip(B.curbs, t, end, o, 0.2, 0.15, paint ? paint[0] : 0xb8b3a8);
              const e = island * (w / 2 + 0.005);
              B.curbs.quad(pt(t, e, 0), pt(end, e, 0), pt(end, e, 0.15), pt(t, e, 0.15), paint ? paint[1] : 0x9d998f);
            }
          }
          // Tesela de ciudad (la misma cuenta que las columnas del cantero) con casas cerca del tramo.
          const town = urbanTile && homesNear(x + mid * dx, z + mid * dz);
          // Tapas de cloaca: una cada 36 m sobre la calzada de las calles de ciudad, a un cuarto del
          // ancho de un lado o del otro. En todas las fotos de calles argentinas se ven los círculos
          // de fundición (asfalto-ciudad.js, tapa).
          if (town && clear && !seg.dirt && !seg.ramp && !seg.bridge && kind !== "motorway" && kind !== "trunk" && kind !== "service")
            for (let q = Math.ceil((t + 3) / 36) * 36 - 3; q < end; q += 36) {
              const hsh = Math.abs(Math.round(x * 1.7 + z * 2.3 + q * 0.37)) % 7;
              if (hsh > 4) continue;
              const o = (hsh % 2 ? 1 : -1) * w * 0.22;
              tapa(B.asphalt, (a, b, h) => pt(q + a, o + b, h), hsh);
            }
          // La ruta de campo también va pintada, aunque mida menos que una calle (6,3 m).
          const deCampo = seg.campo > 0.5 && !seg.oneway && RURAL_WIDTHS[kind];
          if (!seg.bus && (!seg.concrete || seg.campo > 0.5 || kind === "trunk" || kind === "motorway") && !seg.sett && (w >= (packed ? 9 : 7) || seg.laneCount || deCampo)) {
            // Rotondas: sin divisiones de carril (casi ninguna las tiene pintadas y en un anillo de
            // tramos cortos salían como rayitas sueltas).
            const highway = !main && !seg.ring && (kind === "motorway" || kind === "trunk");
            // El eje de una ruta de doble mano: blanca de trazos donde se puede pasar (sin zona marcada, se puede: al revés salía doble
            // amarilla en todas las rectas del país); doble amarilla en curvas, lomadas y puentes, y mixta al entrar y al salir.
            const ejeDeRuta = (seg, mid, t, end) => {
              const m = ladoMixto(seg, mid);
              if (!m && !noPasar(seg, mid)) return strip(B.lines, t, Math.min(t + 3, L), 0, 0.075, 0.035, 0xecece3);
              for (const s of [-1, 1])
                if (m === -s) strip(B.lines, t, Math.min(t + 3, L), s * 0.13, 0.06, 0.035, 0xecece3);
                else strip(B.lines, t, end, s * 0.13, 0.06, 0.035, 0xd9ae4c);
            };
            if (highway && seg.oneway && (!seg.ramp || seg.lanes > 1)) {
              // Cada división se corta sola, donde ella cae sobre otra calzada a su altura (y no todas
              // cuando algo pisa el eje). La autopista sigue pintada por debajo de la rama que nace en su
              // eje; la rama con 2 carriles o más en OSM lleva los suyos (Gral. Paz y Panamericana).
              const n = lanes(seg),
                inner = w / 2 - 0.9;
              for (let k = 1; k < n; k++) {
                const o = -inner + (2 * inner * k) / n,
                  lx = x + mid * dx - o * dz,
                  lz = z + mid * dz + o * dx;
                if (!foreign(lx, lz, -0.25, seg, null, (r) => (seg.ramp || !r.ramp) && sameDeck(seg, r, lx, lz)))
                  strip(B.lines, t, Math.min(t + 3, L), o, 0.088, 0.055, 0xf5f2df);
              }
            } else if (!clear || seg.ramp || seg.ring) {
              // Sin carriles: sólo los bordes.
            } else if (highway) {
                if (seg.campo > 0.5) ejeDeRuta(seg, mid, t, end);
                else for (const o of [-0.13, 0.13]) strip(B.lines, t, end, o, 0.06, 0.035, 0xd9ae4c);
            } else if (main) {
              for (const lane of [-3.35, 0, 3.35])
                strip(
                  B.lines,
                  t,
                  Math.min(t + 2.65, L),
                  lane,
                  0.068,
                  0.035,
                  0xe4dfcf,
                );
            } else {
              // Carriles de OSM o estimados. Mano única: sin línea central, divisiones blancas
              // de trazos si hay más de un carril. Doble mano con 4 o más: doble amarilla y
              // divisiones de cada lado. Si no, la línea central de siempre.
              const n = lanes(seg);
              const dash = (o) =>
                strip(B.lines, t, Math.min(t + 2.6, L), o, 0.07, 0.035, 0xecece3);
              const inner = w / 2 - 0.36;
              if (raya < (kind === "secondary" ? 0.3 : 0.5) && !deCampo && kind !== "trunk" && kind !== "primary") {
                // Quebrada, Puna, Valles Calchaquíes, llanos riojanos y pueblos galeses: calles sin pintura (regional.js, calle.raya).
              } else if (seg.oneway) {
                for (let k = 1; k < n; k++) dash(-inner + (2 * inner * k) / n);
              } else if (n >= 4) {
                for (const o of [-0.13, 0.13])
                  strip(B.lines, t, end, o, 0.06, 0.035, 0xd9ae4c);
                const half = n >> 1;
                for (let k = 1; k < half; k++)
                  for (const side of [-1, 1]) dash((side * inner * k) / half);
              } else if (deCampo) ejeDeRuta(seg, mid, t, end);
              else if (town)
                // En la ciudad no se puede pasar: doble amarilla continua (Ruta Provincial 25 por
                // Belgrano y por San Martín en Escobar, fotos c38, o1 y o3). La de trazos queda
                // para la ruta abierta.
                for (const o of [-0.13, 0.13])
                  strip(B.lines, t, end, o, 0.06, 0.035, 0xd9ae4c);
              else
                strip(
                  B.lines,
                  t,
                  Math.min(t + 2.6, L),
                  0,
                  0.085,
                  0.035,
                  w >= 10 ? 0xffdf91 : 0xecece3,
                );
            }
            // Bordes: también se cortan donde caen sobre otra calzada. Las calles de la ciudad con
            // cordón no llevan línea de borde (ninguna de las fotos de Escobar la tiene); las rutas,
            // autopistas y calzadas con cantero sin vereda (una autovía de ciudad) sí. Con vereda tampoco: Bv. San Juan
            // (Córdoba), Gral. Paz (Carlos Paz) y Bv. España (Villa María) tienen cordón y nada pintado.
            const edge = deCampo ? 0.2 : seg.laneCount && (kind === "motorway" || kind === "trunk") ? 0.6 : 0.36;
            for (const side of town && (!island || (!sinCalle && seg.walk?.[island < 0 ? 1 : 0])) && kind !== "motorway" && kind !== "trunk" ? [] : [-1, 1]) {
              const o = side * (w / 2 - edge);
              const ox = x + mid * dx - o * dz,
                oz = z + mid * dz + o * dx;
              // Debajo de un puente el borde sigue.
              if (foreign(ox, oz, 0.05, seg, null, (r) => sameDeck(seg, r, ox, oz))) {
                // Carril de aceleración o de desaceleración: donde una rama corre pegada a la autopista
                // y le tapa el borde, la línea de borde pasa a trazos cortos y anchos (Panamericana en
                // Escobar, foto pan1). Antes ahí no había ninguna línea entre la rama y la autopista.
                if (!seg.ramp && (kind === "motorway" || kind === "trunk") && merging(x + mid * dx - o * dz, z + mid * dz + o * dx, seg, dx, dz))
                  for (let d = Math.ceil(t / 4) * 4; d < end; d += 4) strip(B.lines, d, Math.min(d + 2, end), side * (w / 2 - 0.15), 0.15, 0.035, 0xdcdcd4);
                continue;
              }
              strip(B.lines, t, end, o, 0.075, 0.03, 0xcaced0);
              if (seg.campo > 0.5 && !seg.bridge && kind !== "motorway" && side !== island && !sinBorde(pt((t + end) / 2, side * (w / 2 + 0.6), 0), seg)) bordeGastado(B.borde, pt, t, end, side, w, tonoBorde, edge > 0.5);
            }
          }
          // Juntas de dilatación de los puentes y zanjas de los servicios (juntas.js).
          if (clear && !sinCalle && kind !== "track") {
            if (seg.bridge) {
              for (const j of juntasDe(seg, L))
                if (j >= t && j < end) for (const [d, ancho, color] of [[0, 0.07, 0x141518], [-0.12, 0.05, 0x73777c], [0.12, 0.05, 0x73777c]]) strip(B.asphalt, j + d - ancho, j + d + ancho, 0, w / 2 - 0.05, 0.03, color); // no en B.lines: la gasta como a la pintura
            } else if (urbanTile && !seg.concrete && !seg.sett && !seg.dirt && !seg.ramp && !seg.private && !(seg.campo > 0.5) && kind !== "motorway" && kind !== "trunk")
              for (const q of zanjas({ x, z, t, end, L, w, vieja: Math.min(1, Math.max(0, noise2(x / 420, z / 420) * 1.9 - 0.35)) })) {
                const o = (q.o0 + q.o1) / 2,
                  h = (q.o1 - q.o0) / 2;
                strip(B.asphalt, q.a, q.b, o, h, 0.016, edadDe(0x363a42));
                for (const e of [-1, 1]) strip(B.asphalt, q.a, q.b, o + e * h, 0.018, 0.02, 0x16181c);
                if (!q.largo) for (const e of [q.a, q.b]) strip(B.asphalt, e - 0.018, e + 0.018, o, h, 0.02, 0x16181c);
              }
          }
          // Bacheo: un rectángulo de asfalto más nuevo a lo largo de un carril, con su junta de brea. Uno cada tantos
          // trozos (más en las calles que en las autopistas), siempre en los mismos lugares.
          if (clear && !seg.concrete && !seg.sett && kind !== "track" && !seg.bridge && end - t > 5) {
            const n = Math.abs(Math.round((x + t * dx) * 5.3 + (z + t * dz) * 9.7)) % 997,
              rate = kind === "motorway" || kind === "trunk" || seg.wild ? 7 : 26; // con 25 y 80 se veían tres o cuatro a la vez
            if (n < rate) {
              const k = Math.max(1, lanes(seg)),
                carril = w / k,
                hw = Math.min(carril * 0.42, 0.7 + (n % 5) * 0.2),
                o = -w / 2 + carril * ((n % k) + 0.5),
                a0 = t + 0.4 + (n % 3) * 0.5,
                a1 = Math.min(end - 0.2, a0 + 1.6 + (n % 4) * 0.9);
              strip(B.asphalt, a0, a1, o, hw, 0.02, edadDe(0x363a42));
              for (const e of [-1, 1]) strip(B.asphalt, a0 - 0.02, a1 + 0.02, o + e * hw, 0.02, 0.024, 0x16181c);
              for (const e of [a0, a1]) strip(B.asphalt, e - 0.02, e + 0.02, o, hw, 0.024, 0x16181c);
            }
          }
          // Pozos: donde OSM dice que la calle está rota (smoothness), muchos; en las calles de barrio, por zonas (hay barrios
          // con las calles hechas y otros no), y casi ninguno en las avenidas, la Capital y las rutas.
          if (clear && !seg.concrete && !seg.sett && !seg.bridge && !seg.start && !seg.end && kind !== "track" && kind !== "motorway" && !seg.playa && end - t > 4) {
            const n = Math.abs(Math.round((x + t * dx) * 7.7 + (z + t * dz) * 3.1)) % 1009,
              zona = noise2((x + t * dx) / 310, (z + t * dz) / 310),
              chance = seg.malo ? [0, 130, 260, 420][seg.malo] : kind === "minor" ? Math.max(0, zona - 0.5) * (capital ? 60 : 260) : kind === "tertiary" || kind === "secondary" ? 9 : 0;
            if (n < chance) {
              const s = n % 2 ? 1 : -1,
                r = 0.3 + ((n * 7) % 10) * 0.045,
                o = s * Math.max(0, Math.min(w / 2 - 0.9, w / 4 + (n % 3 ? 0.75 : -0.75))),
                c = pt((t + end) / 2, o, 0.012),
                e = r * 1.15,
                q = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([a, b]) => pt((t + end) / 2 + a, o + b, 0.026));
              B.tierra.tri(q[0], q[1], q[2], 0x454950, [499, 499, 501, 499, 501, 501]);
              B.tierra.tri(q[0], q[2], q[3], 0x454950, [499, 499, 501, 501, 499, 501]);
              if (first)
                for (let a = Math.floor((c[0] - r) / 8); a <= Math.floor((c[0] + r) / 8); a++)
                  for (let b = Math.floor((c[2] - r) / 8); b <= Math.floor((c[2] + r) / 8); b++) {
                    const k = a + "," + b;
                    if (!pozos.has(k)) pozos.set(k, []);
                    pozos.get(k).push({ x: c[0], z: c[2], r, h: 0.035 + ((n * 3) % 10) * 0.0045 });
                  }
            }
          }
          // Defensa metálica de doble onda al borde de afuera de las autopistas (en la Panamericana
          // frente al Jumbo de Escobar la foto la muestra pegada a la banquina): viga de 0,55 a 0,85 m
          // y postes cada 4 m. Se corta donde cae sobre otra calzada (rampas, empalmes) y del lado
          // del cantero no va (ahí la decide el cantero).
          // Donde la autopista sube se arrima de a poco hasta el borde: a 1,3 m caía sobre el talud y quedaba en el
          // aire (terra6, rayo.mjs), y así llega en línea con el muro y la defensa del puente. Con el escalón de
          // antes, el auto que venía rozando la metálica se clavaba de frente en la punta de la otra. En el trozo
          // dibujado como tablero (estribo corrido) no va: ahí está la defensa del puente.
          const vd = seg.viaduct,
            // Lo que queda de este trozo afuera del tablero (que está en una punta del tramo).
            g0 = vd && vd[0] <= 0 ? Math.max(t, vd[1]) : t,
            g1 = vd && vd[0] > 0 ? Math.min(end, vd[0]) : end;
          if (kind === "motorway" && !seg.ramp && !seg.bridge && !seg.foso && g1 > g0) {
            const island = median(seg);
            for (const s of [-1, 1]) {
              if (s === island || seg.walk[s < 0 ? 0 : 1]) continue;
              // Banquina de asfalto de 2,7 m del lado de afuera: la línea de borde daba directo al pasto (Campana, La
              // Plata) o a una franja negra de la foto (Gral. Paz). Se angosta donde se acerca otra calzada (una
              // rama) y donde la autopista empieza a subir (en terraplén manda la banquina de pasto del talud).
              const wide = (tt) => {
                let k = 0;
                for (const o of [0.9, 1.8, 2.7]) {
                  const [px, , pz] = pt(tt, s * (w / 2 + o), 0);
                  if (foreign(px, pz, 0.15, seg) || inHouse(px, pz)) break;
                  k = o;
                }
                return k * Math.max(0, 1 - rise(seg, tt) / 0.3);
              };
              const wa = wide(g0),
                wb = wide(g1),
                // Punto a o m del borde: con 2 % de caída (el auto pisa el terreno, que va plano), y nunca por debajo del suelo que se dibuja.
                P = (tt, o, h = 0) => {
                  const [px, , pz] = pt(tt, s * (w / 2 + o), 0),
                    y = pt(tt, s * (w / 2), 0)[1] - 0.012 - 0.02 * Math.max(0, o);
                  return [px, Math.max(y, (drawn ? drawn(px, pz) : height(px, pz) - 0.16) + 0.04) + h, pz];
                };
              const a = Math.max(0, g0 - 0.05),
                b = Math.min(L, g1 + 0.05);
              // Para el piso que pisa el auto (surface.js): ancho pavimentado por lado y por trozo.
              ((seg.hard ??= [[], []])[s < 0 ? 0 : 1])[Math.floor(t / 6)] = Math.min(wa, wb);
              if (Math.max(wa, wb) > 0.3) {
                for (const [f0, f1] of [[0, 0.5], [0.5, 1]])
                  B.asphalt.quad(P(a, wa * f0 - 0.08), P(b, wb * f0 - 0.08), P(b, wb * f1), P(a, wa * f1), asfaltoDe(seg, (a + b) / 2));
                // El canto, hasta el pasto.
                B.verges.quad(P(a, wa), P(b, wb), P(b, wb + 0.5, -0.4), P(a, wa + 0.5, -0.4), 0x6f7d48);
                if (seg.campo > 0.5) bordeGastado(B.borde, (tt, o, h) => P(tt, wa + ((wb - wa) * (tt - a)) / (b - a) + Math.abs(o) - w / 2, h), a, b, s, w, tonoBorde, true);
              }
              if (!first || L <= 20) continue;
              // A cuánto del borde: 0 donde empieza un puente.
              const away = (tt, wd) => {
                if ((tt < 0.1 && toBridge(x, z)) || (tt > L - 0.1 && toBridge(u, v)) || (vd && (tt === vd[0] || tt === vd[1]))) return 0;
                return wd > 0.9 ? wd + 0.35 : 1.3 * (1 - Math.max(0, Math.min(1, (rise(seg, tt) - 0.1) / 0.5)));
              };
              const oa = away(g0, wa),
                ob = away(g1, wb),
                on = (tt, o) => {
                  const [px, , pz] = pt(tt, s * (w / 2 + o), 0);
                  return !foreign(px, pz, 1, seg);
                };
              if (!on(g0, oa) || !on(g1, ob) || !on((g0 + g1) / 2, (oa + ob) / 2)) continue;
              const R = (tt, extra, h) => {
                const o = oa + ((ob - oa) * (tt - g0)) / (g1 - g0 || 1);
                return wa > 0.9 || wb > 0.9 ? P(tt, o + extra, h) : pt(tt, s * (w / 2 + o + extra), h);
              };
              // En la llanura no hay (guardarrail.js); donde termina, la viga baja a tierra.
              const pide = (tt) => [-12, 0, 12].some((d) => riesgo(tt + d)); // con lo de al lado: si no, quedaban pedazos sueltos de 6 m
              const riesgo = (tt) => {
                const [px, , pz] = pt(tt, s * (w / 2 + 4), 0),
                  [qx, , qz] = pt(tt, s * (w / 2 + 10), 0);
                return lleva({ urbana: poblada && [25, 60].some((o) => homesNear(...[0, 2].map((k) => pt(L / 2, s * (w / 2 + o), 0)[k]))), sube: rise(seg, Math.max(0, Math.min(L, tt))), cae: pt(tt, 0, 0)[1] - Math.max(height(px, pz), height(qx, qz)), puente: aTramo(px, pz, puentes), dobla: seg.dobla, lado: s });
              };
              if (!sinCalle && !pide((g0 + g1) / 2)) continue;
              guard(edges)(g0, g1, s * (w / 2 + oa + 0.08), 0.08, s * (w / 2 + ob + 0.08));
              const ka = sinCalle || pide(g0 - 3) ? 1 : 0,
                kb = sinCalle || pide(g1 + 3) ? 1 : 0;
              chapa(solid, R, g0, g1, ka, kb);
              for (let q = Math.ceil(g0 / 4) * 4; ka && kb && q < g1; q += 4) {
                solid.quad(R(q - 0.05, 0.12, -0.3), R(q + 0.05, 0.12, -0.3), R(q + 0.05, 0.12, 0.8), R(q - 0.05, 0.12, 0.8), 0x6f7375);
                solid.quad(R(q, 0.07, -0.3), R(q, 0.17, -0.3), R(q, 0.17, 0.8), R(q, 0.07, 0.8), 0x5d6163);
              }
            }
          }
          abre = false;
          // Viaducto con las dos manos pisándose: cada una borra su defensa (joinedDeck la toma por una rama que entra) y no quedaba nada
          // entre las dos. Va un New Jersey al medio, del tablero más bajo al más alto.
          if (kind === "motorway" && seg.bridge && !seg.ramp) {
            const island = median(seg),
              q = seg.partner,
              tx = dx * seg.oneway;
            if (island && q && !q.ramp && (tx > 1e-6 || (tx > -1e-6 && dz * seg.oneway > 0))) {
              const punta = (tt) => {
                const [px, , pz] = pt(tt, 0, 0),
                  k = closest(px, pz, q),
                  d = k.d < seg.islandD + 6 ? k.d : seg.islandD,
                  o = (island * (d + (w - q[4]) / 2)) / 2,
                  [mx2, , mz2] = pt(tt, o, 0),
                  rama = (segments.get(Math.floor(mx2 / 32) + "," + Math.floor(mz2 / 32)) || []).some(
                    (r) => r.ramp && closest(mx2, mz2, r).d < r[4] / 2 + 0.3 && Math.abs(deckAt(r, mx2, mz2) - deckAt(seg, mx2, mz2)) < 1.5,
                  );
                return { o, hueco: d - (w + q[4]) / 2 - cunaEn(seg, tt) - cunaCerca(q, px, pz), dy: deckAt(q, mx2, mz2) - deckAt(seg, mx2, mz2), rama };
              };
              const p = punta(t),
                r = punta(end);
              if (Math.min(p.hueco, r.hueco) < -0.3 && !p.rama && !r.rama && Math.abs(p.dy) < 2.2 && Math.abs(r.dy) < 2.2) {
                const C = B.barriers,
                  cara = (e, a0, h0, a1, h1, col) =>
                    C.quad(pt(t, p.o + e * a0, h0(p)), pt(end, r.o + e * a0, h0(r)), pt(end, r.o + e * a1, h1(r)), pt(t, p.o + e * a1, h1(p)), col),
                  pie = (k) => Math.min(0, k.dy),
                  zocalo = (k) => Math.max(0, k.dy) + 0.25,
                  tope = (k) => Math.max(0, k.dy) + 0.81;
                for (const e of [-1, 1]) {
                  cara(e, 0.3, pie, 0.2, zocalo, 0x74746f);
                  cara(e, 0.2, zocalo, 0.08, tope, 0x868680);
                }
                cara(1, -0.08, tope, 0.08, tope, 0x9c9c95);
                const g = guard(B.defensas);
                g(t, end, p.o, 0.22, r.o);
                // La otra mano, a otra altura, tiene que chocarlo igual.
                if (Math.abs(p.dy + r.dy) > 0.8) {
                  const a = pt(t, p.o, p.dy),
                    b = pt(end, r.o, r.dy);
                  B.defensas.add(a[0], a[2], b[0], b[2], 0.22, (a[1] + b[1]) / 2);
                }
              }
            }
          }
          // Columnas de luz altas en el cantero de las autopistas urbanas (Acceso Oeste en Morón,
          // Panamericana): una cada 42 m en el medio del cantero, de 12 m con un brazo hacia cada
          // calzada. Las pone sólo una de las dos manos (la que va hacia +x) para no duplicarlas.
          // (urban acá es la vereda de este tramo; la tesela urbana se mira de nuevo.)
          // Las autovías (trunk) fuera de la ciudad llevan la misma defensa, sin las columnas (Autovía 2 en Etcheverry).
          const autovia = kind === "trunk" && !capital && (!urbanTile || seg.campo > 0.5);
          if ((kind === "motorway" || autovia) && !seg.ramp && !seg.bridge && !seg.foso && L > 0.5) {
            const island = median(seg),
              tx = dx * seg.oneway,
              tz = dz * seg.oneway;
            const mine = island && seg.islandD < 40 && (tx > 1e-6 || (tx > -1e-6 && tz > 0));
            // Cantero angosto (menos de 8 m entre calzadas, contando las dos del mismo ancho): muro
            // New Jersey si la foto no ve pasto junto al cordón de ese lado (Acceso Oeste en Morón:
            // perfil de hormigón de 0,81 m, base de 0,6 y corona de 0,16) y si no, pasto con defensa
            // metálica doble (Panamericana en Escobar). Va en las calzadas que se rearman cuando
            // llega la foto, porque se decide con lo medido en ella; sin foto, la defensa.
            // La separación entre las dos manos se mide en cada punta del pedazo y no con el promedio
            // del tramo: en la Panamericana (Escobar, e3) quedan 1,8 m entre calzadas y un error de
            // un metro entre las dos vías de OSM ponía el centro del cantero encima de la otra mano,
            // la prueba de "calzada ajena" fallaba y el tramo entero se quedaba sin New Jersey.
            const sep = (tt) => {
              const [px, , pz] = pt(tt, 0, 0);
              let q = null,
                de = null;
              for (const r of seg.otras || []) {
                const k = closest(px, pz, r);
                if (!q || k.d < q.d) (q = k), (de = r);
              }
              return q && q.d < seg.islandD + 6 ? q.d - (de[4] - w) / 2 : seg.islandD;
            };
            const d0 = mine ? sep(t) : 0,
              d1 = mine ? sep(end) : 0,
              gap = Math.min(d0, d1) - w;
            // Con las calzadas casi tocándose (Panamericana en Escobar, e6: ejes a 13,3 m con dos
            // manos de 13,2) igual hay muro: el ancho supuesto de cada mano es de más.
            // Un guardarraíl por mano, a 90 cm de cada calzada, donde el cantero es de 8 a 16 m (Ezeiza-Cañuelas: pasto con las columnas al
            // medio) y donde el centro está ocupado (una rama, el carril del Metrobús, que lleva muro): antes ahí no iba nada.
            const orillas = () => {
              const otraCuna = (tt) => {
                const [px, , pz] = pt(tt, 0, 0);
                return cunaCerca(seg.partner, px, pz);
              };
              const lejos = (tt, d) => d - w / 2, // borde de la otra mano, con las dos del mismo ancho (sep)
                medio = (t + end) / 2,
                [bx, , bz] = pt(medio, (island * (d0 + d1)) / 4, 0),
                bus = (segments.get(Math.floor(bx / 32) + "," + Math.floor(bz / 32)) || []).some((r) => r.bus && closest(bx, bz, r).d < r[4] / 2 + 1),
                k = bus ? 0.35 : 0.9;
              for (const [o0, o1, hacia] of [
                [w / 2 + k + cunaEn(seg, t), w / 2 + k + cunaEn(seg, end), -1],
                [lejos(t, d0) - k - otraCuna(t), lejos(end, d1) - k - otraCuna(end), 1],
              ]) {
                const a = island * o0,
                  b = island * o1,
                  libre = (tt, o) => {
                    const [px, , pz] = pt(tt, o, 0);
                    return !foreign(px, pz, 0.15, seg);
                  };
                if (!libre(t, a) || !libre(end, b) || !libre(medio, (a + b) / 2)) continue;
                (bus ? newJersey : metalica)(a, b, island * hacia);
              }
            };
            const newJersey = (c0, c1) => {
              const C = B.barriers;
              guard(B.defensas)(t, end, c0, 0.22, c1);
              for (const e of [-1, 1]) {
                C.quad(pt(t, c0 + e * 0.3, 0), pt(end, c1 + e * 0.3, 0), pt(end, c1 + e * 0.2, 0.25), pt(t, c0 + e * 0.2, 0.25), 0x74746f);
                C.quad(pt(t, c0 + e * 0.2, 0.25), pt(end, c1 + e * 0.2, 0.25), pt(end, c1 + e * 0.08, 0.81), pt(t, c0 + e * 0.08, 0.81), 0x868680);
                if (e > 0) C.quad(pt(t, c0 - 0.08, 0.81), pt(end, c1 - 0.08, 0.81), pt(end, c1 + 0.08, 0.81), pt(t, c0 + 0.08, 0.81), 0x9c9c95);
              }
            };
            // Una hoja, con los postes del lado del pasto (`lado` mira a la calzada).
            const metalica = (o0, o1, lado) => {
              const C = B.barriers;
              guard(B.defensas)(t, end, o0, 0.1, o1);
              C.quad(pt(t, o0, 0.5), pt(end, o1, 0.5), pt(end, o1, 0.8), pt(t, o0, 0.8), 0xaab0b3);
              C.quad(pt(t, o0, 0.8), pt(end, o1, 0.8), pt(end, o1 - lado * 0.08, 0.78), pt(t, o0 - lado * 0.08, 0.78), 0xd0d4d6);
              for (let q = Math.ceil(t / 4) * 4; q < end; q += 4) {
                const c = o0 + ((o1 - o0) * (q - t)) / (end - t) - lado * 0.1;
                C.quad(pt(q - 0.05, c, -0.2), pt(q + 0.05, c, -0.2), pt(q + 0.05, c, 0.75), pt(q - 0.05, c, 0.75), 0x6f7375);
                C.quad(pt(q, c - 0.07, -0.2), pt(q, c + 0.07, -0.2), pt(q, c + 0.07, 0.75), pt(q, c - 0.07, 0.75), 0x5d6163);
              }
            };
            if (mine && kind === "motorway" && gap >= 8 && gap < 16) orillas();
            if (mine && gap > -1.5 && gap < 8) {
              const c = (island * (d0 + d1)) / 4,
                c0 = (island * d0) / 2,
                c1 = (island * d1) / 2,
                vg = seg.verge?.[island < 0 ? 0 : 1],
                C = B.barriers,
                clear = (tt, cc) => {
                  const [px, , pz] = pt(tt, cc, 0);
                  return !foreign(px, pz, 0.3, seg, seg.partner, null, seg.otras);
                };
              if (!(clear(t, c0) && clear(end, c1) && clear(mid0(), c))) {
                if (gap > 1.5) orillas();
              } else
                // Cantero de menos de 2,5 m entre calzadas (se mira el del tramo, no el del pedazo,
                // para que no alterne muro y defensa cada 6 m): New Jersey con banquina de asfalto a
                // cada lado; ahí no entra pasto aunque la foto de arriba lo mida (Autopista Buenos
                // Aires-La Plata en Quilmes: 0,7 m; Panamericana en Escobar, e3: 1,8 m, la foto daba
                // 72 % de pasto). En pan1, a 1,5 km, la misma autopista tiene 2,5 a 2,9 m y pasto con
                // defensa doble: el corte queda justo entre las dos.
                // Con el ancho de la más angosta de las dos manos: donde una suma un carril de
                // aceleración (pan1: 16,8 m contra 13,2) el carril se agrega hacia afuera y el eje de
                // OSM casi no se mueve; con su ancho el cantero daba negativo y salía muro.
                // Con foto, el hormigón se ve más claro que el asfalto (`pale`, 15 % o más) o no hay
                // nada de verde (menos de 5 %). "Menos de 25 % de verde" no alcanzaba: en el vuelo de
                // invierno de 2013 el pasto seco del Ramal Escobar (o2) sale más oscuro que el
                // asfalto, da 9 % de verde y 1 % de claro, y salía muro donde hay pasto y defensa.
                // Medido: Acceso Oeste (muro) verde 0-20, claro 0-46 con verde 0 donde es menor;
                // e3 (muro) claro 17-82; pan1 y o2 (pasto) claro 0-13.
                if (
                  (vg != null && vg < 5) ||
                  (seg.pale?.[island < 0 ? 0 : 1] ?? 0) >= 15 ||
                  seg.islandD - Math.min(w, seg.partner?.[4] ?? w) < 2.5
                ) {
                  const f0 = (island * w) / 2,
                    f1 = (island * (d0 * 2 - w)) / 2,
                    g1 = (island * (d1 * 2 - w)) / 2;
                  B.asphalt.quad(pt(t, f0, 0.004), pt(end, f0, 0.004), pt(end, g1, 0.004), pt(t, f1, 0.004), asfaltoDe(seg, (t + end) / 2));
                  guard(B.defensas)(t, end, c0, 0.22, c1);
                  for (const e of [-1, 1]) {
                    C.quad(pt(t, c0 + e * 0.3, 0), pt(end, c1 + e * 0.3, 0), pt(end, c1 + e * 0.2, 0.25), pt(t, c0 + e * 0.2, 0.25), 0x74746f);
                    C.quad(pt(t, c0 + e * 0.2, 0.25), pt(end, c1 + e * 0.2, 0.25), pt(end, c1 + e * 0.08, 0.81), pt(t, c0 + e * 0.08, 0.81), 0x868680);
                    if (e > 0) C.quad(pt(t, c0 - 0.08, 0.81), pt(end, c1 - 0.08, 0.81), pt(end, c1 + 0.08, 0.81), pt(t, c0 + 0.08, 0.81), 0x9c9c95);
                  }
                } else {
                  guard(B.defensas)(t, end, c0, 0.24, c1);
                  for (const e of [-1, 1]) {
                    const o0 = c0 + e * 0.2,
                      o1 = c1 + e * 0.2;
                    C.quad(pt(t, o0, 0.55), pt(end, o1, 0.55), pt(end, o1, 0.85), pt(t, o0, 0.85), 0xaab0b3);
                    C.quad(pt(t, o0, 0.85), pt(end, o1, 0.85), pt(end, o1 + e * 0.08, 0.83), pt(t, o0 + e * 0.08, 0.83), 0xd0d4d6);
                  }
                  for (let q = Math.ceil(t / 4) * 4; q < end; q += 4) {
                    C.quad(pt(q - 0.05, c, 0), pt(q + 0.05, c, 0), pt(q + 0.05, c, 0.8), pt(q - 0.05, c, 0.8), 0x6f7375);
                    C.quad(pt(q, c - 0.2, 0), pt(q, c + 0.2, 0), pt(q, c + 0.2, 0.8), pt(q, c - 0.2, 0.8), 0x5d6163);
                  }
                }
            }
            if (first && mine && kind === "motorway" && L > 20 && (packed || gba || overture || roads.length > 420))
              for (let q = Math.ceil(t / 42) * 42; q < end; q += 42) {
                const o = (island * seg.islandD) / 2,
                  [px, , pz] = pt(q, o, 0);
                if (foreign(px, pz, 0.3, seg)) continue;
                const col = 0x8d9295,
                  dark = 0x7a7f82;
                solid.quad(pt(q - 0.14, o, 0), pt(q + 0.14, o, 0), pt(q + 0.07, o, 12), pt(q - 0.07, o, 12), col);
                solid.quad(pt(q, o - 0.14, 0), pt(q, o + 0.14, 0), pt(q, o + 0.07, 12), pt(q, o - 0.07, 12), dark);
                for (const a of [-1, 1]) {
                  const tip = o + a * 2.8;
                  solid.quad(pt(q, o, 11.8), pt(q, tip, 12.2), pt(q, tip, 12.32), pt(q, o, 11.92), col);
                  // Luminaria: caja chata bajo la punta del brazo.
                  const a0 = tip - a * 0.75;
                  solid.quad(pt(q - 0.22, a0, 12.1), pt(q + 0.22, a0, 12.1), pt(q + 0.22, tip, 12.1), pt(q - 0.22, tip, 12.1), 0xd5d8cf);
                  foco(pt(q - 0.18, a0, 12.1), pt(q + 0.18, a0, 12.1), pt(q + 0.18, tip, 12.1), pt(q - 0.18, tip, 12.1));
                  solid.quad(pt(q - 0.22, a0, 12.3), pt(q + 0.22, a0, 12.3), pt(q + 0.22, tip, 12.3), pt(q - 0.22, tip, 12.3), dark);
                  for (const e of [-0.22, 0.22])
                    solid.quad(pt(q + e, a0, 12.1), pt(q + e, tip, 12.1), pt(q + e, tip, 12.3), pt(q + e, a0, 12.3), dark);
                }
              }
          }
        }
        // Las flechas de los carriles y las líneas de detención las decide pintura-calle.js y las dibuja signals.js.
      }
      await wait();
      until = performance.now() + PAVE_MS;
      // Los nudos y las esquinas, también repartidos: eran una tarea entera por tesela (rendimiento).
      const rest = async (steps) => {
        for (const _ of steps)
          if (performance.now() > until) {
            await wait();
            until = performance.now() + PAVE_MS;
          }
      };
      for (const b of [B.asphalt, B.concrete]) b.ground = B.pavimento;
      await rest(joints(B));
      await rest(roundCorners(B, fillets));
      // Cada una es corta en casi todas las teselas; en un distribuidor, no.
      await rest([0]);
      gores(B);
      await rest([0]);
      rings(B);
      await rest([0]);
      noses(B);
      for (const q of lasCunas()) B.asphalt.quad(...q, asfaltoEn((q[0][0] + q[2][0]) / 2, (q[0][2] + q[2][2]) / 2));
      for (const p of playas) pintarPlaya(p, B, height);
      // Las rampas de los talleres (rampa.js), con el piso del lote para que el auto se apoye en lo que se ve.
      for (const q of rebajados) if (q.taller && q.local) rampaTaller(q, height, (a, b, c, d, col) => B.curbs.quad(a, b, c, d, col), B.curbs.ground, conVereda.has(q));
        else if (B.curbs.ground) pisoEstacion(q, B.curbs.ground, height, (a, b, c, d, col) => B.curbs.quad(a, b, c, d, col));
    };
    // Narices de las rampas de autopista: donde una rama (motorway_link) se abre de la autopista,
    // entre el borde de la rama y el de la autopista queda un triángulo de asfalto pintado con
    // franjas blancas en diagonal (Panamericana en Escobar, foto pan1), hasta que la separación
    // pasa los 3,5 m y empieza el pasto. Antes ahí se veía el terreno en cuña entre las dos
    // calzadas. Se recorre la rama desde el nudo que comparte con la autopista.
    function gores(B) {
      const main = (r) => !r.ramp && (r[5] === "motorway" || r[5] === "trunk");
      const done = new Set();
      for (const start of roads) {
        if (!start.ramp) continue;
        for (const [ex, ez] of [
          [start[0], start[1]],
          [start[2], start[3]],
        ]) {
          const key = endKey(ex, ez);
          if (done.has(key) || !(ends.get(key) || []).some(main)) continue;
          done.add(key);
          // Polilínea de la rama desde el nudo, hasta 160 m.
          const path = [];
          let seg = start,
            px = ex,
            pz = ez,
            run = 0;
          const used = new Set();
          while (seg && run < 160) {
            used.add(seg);
            const fwd = endKey(seg[0], seg[1]) === endKey(px, pz);
            const qx = fwd ? seg[2] : seg[0],
              qz = fwd ? seg[3] : seg[1];
            path.push([px, pz, qx, qz, seg]);
            run += Math.hypot(qx - px, qz - pz);
            px = qx;
            pz = qz;
            seg = (ends.get(endKey(px, pz)) || []).find((r) => r.ramp && !used.has(r));
          }
          wedge(path, (x, z) => (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).filter(main));
        }
      }
      // Dos ramas, o dos autopistas, que se abren (o se juntan) en un nudo: la misma cuña. En Gral. Paz y
      // Panamericana quedaba el terreno oscuro entre la rama de tres carriles y la de uno.
      for (const [key, list] of ends) {
        const arms = list
          .filter((r) => r[5] === "motorway" || r[5] === "trunk")
          .map((r) => chain(r, key));
        for (let i = 0; i < arms.length; i++)
          for (let j = i + 1; j < arms.length; j++) {
            const A = arms[i],
              C = arms[j],
              rs = A[0][4],
              other = C[0][4];
            // Rama con autopista ya está arriba. Sólo si salen para el mismo lado (menos de ~35°).
            if (!rs.ramp !== !other.ramp || !rs.oneway || !other.oneway) continue;
            // Las dos manos de una ruta que se abre en cantero no son una bifurcación.
            if (rs.oneway * (A[0][0] === rs[0] && A[0][1] === rs[1] ? 1 : -1) !== other.oneway * (C[0][0] === other[0] && C[0][1] === other[1] ? 1 : -1)) continue;
            if (heading(A[0])[0] * heading(C[0])[0] + heading(A[0])[1] * heading(C[0])[1] < 0.82) continue;
            const segs = C.map((p) => p[4]).filter((r) => !A.some((p) => p[4] === r));
            wedge(A, () => segs, true);
          }
      }
      function heading([ax, az, bx, bz]) {
        const L = Math.hypot(bx - ax, bz - az) || 1;
        return [(bx - ax) / L, (bz - az) / L];
      }
      // El camino desde el nudo `key` por el tramo r, siguiendo lo más derecho, hasta 160 m.
      function chain(r, key) {
        const path = [],
          used = new Set();
        let run = 0;
        while (r && run < 160) {
          used.add(r);
          const fwd = endKey(r[0], r[1]) === key,
            p = fwd ? [r[0], r[1], r[2], r[3], r] : [r[2], r[3], r[0], r[1], r];
          path.push(p);
          run += Math.hypot(p[2] - p[0], p[3] - p[1]);
          key = endKey(p[2], p[3]);
          const h = heading(p);
          let best = 0.7,
            next = null;
          for (const o of ends.get(key) || []) {
            if (used.has(o) || o[5] !== r[5] || !o.ramp !== !r.ramp) continue;
            const e = endKey(o[0], o[1]) === key ? heading(o) : heading([o[2], o[3], o[0], o[1]]),
              dot = e[0] * h[0] + e[1] * h[1];
            if (dot > best) (best = dot), (next = o);
          }
          r = next;
        }
        return path;
      }
      // Rellena y pinta la cuña entre `path` y las calzadas near(x, z). alone: sin tapar una tercera
      // calzada que pase por el medio (la autopista entre dos ramas).
      function wedge(path, near, alone) {
        // Bordes enfrentados cada 0,5 m mientras la separación esté entre 0,02 y 3,5 m.
        const edge = [];
        let open = false,
          acc = 0;
        for (const [ax, az, bx, bz, rs] of path) {
          const L = Math.hypot(bx - ax, bz - az);
          let stop = false;
          for (let t = 0; t < L; t += 0.5) {
            const x = ax + ((bx - ax) * t) / L,
              z = az + ((bz - az) * t) / L;
            let best = null;
            for (const r of near(x, z)) {
              const q = closest(x, z, r);
              if (!best || q.d < best.q.d) best = { q, r };
            }
            if (!best || best.q.d < 0.01) {
              if (open) stop = true;
              continue;
            }
            const { q, r } = best,
              gap = q.d - rs[4] / 2 - r[4] / 2;
            // Desde la punta misma: con 20 cm quedaba un triángulo de terreno de 2 m de largo.
            if (gap < 0.02) {
              if (open && edge.length > 4) stop = true;
              continue;
            }
            if (gap > 3.5) {
              if (open) stop = true;
              else if (acc + t > 60) stop = true;
              if (stop) break;
              continue;
            }
            // Una de las dos ya sube a un puente: ahí termina la cuña.
            if (!sameDeck(rs, r, x, z)) {
              stop = true;
              break;
            }
            open = true;
            const nx = (x - q.x) / q.d,
              nz = (z - q.z) / q.d;
            const mx = q.x + (nx * r[4]) / 2,
              mz = q.z + (nz * r[4]) / 2,
              rx = x - (nx * rs[4]) / 2,
              rz = z - (nz * rs[4]) / 2;
            if (alone) {
              const cx = (mx + rx) / 2,
                cz = (mz + rz) / 2;
              const third = (segments.get(Math.floor(cx / 32) + "," + Math.floor(cz / 32)) || []).some(
                (o) => o !== r && o !== rs && closest(cx, cz, o).d < o[4] / 2 && sameDeck(o, rs, cx, cz) && !path.some((p) => p[4] === o) && !near().includes(o),
              );
              if (third) {
                if (open && edge.length > 4) stop = true;
                if (stop) break;
                continue;
              }
            }
            edge.push({
              m: [mx, surfaceAt(r, mx, mz) + 0.035, mz],
              r: [rx, surfaceAt(rs, rx, rz) + 0.035, rz],
              gap,
            });
            if (stop) break;
          }
          if (stop) break;
          acc += L;
        }
        if (edge.length < 6) return;
        const inside = ([x, , z]) => x >= X && x < X + S && z >= Z && z < Z + S;
        const lower = (p) => [p[0], p[1] - 0.03, p[2]];
        for (let i = 0; i + 1 < edge.length; i++) {
          const a = edge[i],
            b = edge[i + 1];
          if (!inside(a.m)) continue;
          B.asphalt.quad(lower(a.m), lower(b.m), lower(b.r), lower(a.r), asfaltoEn(a.m[0], a.m[2]));
        }
        // Franjas de 1 m cada 5 m, a unos 45°: del borde de la autopista al de la rama, más
        // adelante (como el cebrado de la foto: franjas anchas y espaciadas).
        for (let i = 0; i + 2 < edge.length; i += 10) {
          const a = edge[i];
          // En la punta, con menos de 0,8 m, la franja salía como una astilla blanca suelta (Gral. Paz).
          if (!inside(a.m) || a.gap < 0.8) continue;
          const k = Math.min(edge.length - 3, i + Math.round((a.gap + 1) * 2));
          if (k <= i) continue;
          B.lines.quad(a.m, edge[i + 2].m, edge[k + 2].r, edge[k].r, 0xe6e4dc);
        }
      }
    }
    // Avenidas con cantero cuyas manos salen más anchas que el lugar que hay entre los ejes de OSM.
    // - En el Bv. San Juan de Córdoba (co1) los ejes van a 9,4 m y cada mano de tres carriles salía
    //   de 10,9: se pisaban y no quedaba nada del cantero. En la foto hay un separador de medio
    //   metro. Cada camino se angosta (todos sus tramos lo mismo, con la mediana pesada por largo
    //   del faltante de sus tramos con pareja) hasta dejar 0,8 m entre las dos manos: los dos
    //   cordones del cantero.
    // - Las terciarias de mano única sin carriles en OSM salían de 7,6 m (dos de 3,3 más 1). Fuera
    //   de la Capital, con la otra mano al lado, miden unos 6 (rotonda de Escobar, rot1, contra la
    //   ortofoto) y el cantero quedaba en 5,7 m contra 8 a 12: van de 6,6.
    // Se intentó medir el asfalto de cada mano en la ortofoto, de través, y correr los ejes: a 1 m
    // por píxel, con los autos estacionados, las sombras de los edificios y el asfalto de la otra
    // mano pegado, el perfil no encuentra los bordes (README, "Calzadas de las avenidas con cantero").
    function narrowDuals() {
      const ways = new Map(),
        // Por la calle entera (continuidad.js), no por el pedazo de OSM: cada uno se angostaba distinto.
        camino = (r) => r.cadena ?? r.way;
      for (const r of roads) {
        // Los viaductos de autopista también: en la Illia las dos manos se pisaban y no quedaba nada en el medio.
        if (!r.oneway || (r.bridge && r[5] !== "motorway") || r.ramp || !median(r) || !r.partner) continue;
        if (!capital && r[5] === "tertiary" && !(r.lanes > 0)) r[4] = Math.min(r[4], 6.6);
        const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
          way = camino(r);
        if (L < 10 || way == null) continue;
        if (!ways.has(way)) ways.set(way, []);
        ways.get(way).push([r, L]);
      }
      const cut = new Map();
      for (const [way, list] of ways) {
        // Faltante de cada tramo para que queden 0,8 m. Cada mano se angosta todo el faltante (pierde
        // la mitad de cada lado): las dos juntas lo recuperan entero.
        const need = list
          .map(([r, L]) => [0.8 - (r.islandD - (r[4] + r.partner[4]) / 2), L])
          .sort((a, b) => a[0] - b[0]);
        const total = need.reduce((s, [, L]) => s + L, 0);
        let acc = 0,
          mid = 0;
        for (const [v, L] of need)
          if ((acc += L) * 2 >= total) {
            mid = v;
            break;
          }
        if (mid > 0) cut.set(way, mid);
      }
      if (!cut.size) return;
      for (const r of roads) {
        const c = r.oneway && (!r.bridge || r[5] === "motorway") && !r.ramp && camino(r) != null ? cut.get(camino(r)) : 0;
        if (!c) continue;
        // No menos de 2,7 m por carril más 0,4.
        const floor = (r.laneCount || 2) * 2.7 + 0.4;
        r[4] = Math.max(Math.min(r[4], floor), r[4] - c);
      }
    }
    // Cantero angosto (menos de 16 m) de autopista, o de autovía fuera de la ciudad: pasto y columnas, sin árboles. En la Circunvalación
    // de Córdoba la cobertura del satélite llenaba 11 m de monte; en las fotos (Cañuelas, Autovía 2) está despejado.
    function enCantero(x, z) {
      return (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).some((r) => {
        if (r[5] !== "motorway" && (r[5] !== "trunk" || capital || (urbanTile && !(r.campo > 0.5)))) return false;
        const lado = median(r);
        if (!lado || !r.partner || r.islandD - (r[4] + r.partner[4]) / 2 > 16) return false;
        const q = closest(x, z, r);
        if (q.d > r.islandD) return false;
        const lateral = (x - q.x) * -(r[3] - r[1]) + (z - q.z) * (r[2] - r[0]);
        return Math.sign(lateral) === lado;
      });
    }
    // El carril del Metrobús entre las dos manos de una autopista: el lugar que dejan, hasta 6 m (la medida de la Ciudad).
    function anchoCentral() {
      const manos = roads.filter((r) => r[5] === "motorway" && !r.ramp && r.oneway);
      if (!manos.length) return;
      for (const b of roads) {
        if (!b.bus) continue;
        const x = (b[0] + b[2]) / 2,
          z = (b[1] + b[3]) / 2;
        let lugar = Infinity;
        for (const r of manos) {
          const q = closest(x, z, r);
          if (q.d < 20) lugar = Math.min(lugar, q.d - r[4] / 2);
        }
        if (lugar === Infinity || lugar < 0.5) continue;
        b[4] = b.bus.ancho = Math.max(3.4, Math.min(b[4], 6, 2 * lugar - 0.7));
      }
    }
    // El piso de una rama entera, el de la mayor parte de su largo: medido tramo por tramo alternaba hormigón y asfalto cada 10 o 20 m.
    function parejarRamas() {
      const vistos = new Set();
      for (const r0 of roads) {
        if (!r0.ramp || r0.dirt || vistos.has(r0)) continue;
        const grupo = [r0];
        vistos.add(r0);
        for (let k = 0; k < grupo.length; k++) {
          const g = grupo[k];
          for (const c of [endKey(g[0], g[1]), endKey(g[2], g[3])])
            for (const r of ends.get(c) || []) if (r.ramp && !r.dirt && !vistos.has(r)) vistos.add(r), grupo.push(r);
        }
        let si = 0,
          total = 0;
        for (const r of grupo) {
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
          total += L;
          if (r.concrete) si += L;
        }
        if (si && si < total) for (const r of grupo) r.concrete = si > total / 2;
      }
    }
    // ¿(px, pz) cae sobre la calzada de otra calle a la misma altura?
    function enOtra(seg, px, pz) {
      const h = surfaceAt(seg, px, pz);
      return (segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []).some(
        (r) => r !== seg && !r.foso && r[5] !== "track" && !seg.kin?.has(r) && adentroDe(r, px, pz) && Math.abs(surfaceAt(r, px, pz) - h) < 0.8,
      );
    }
    // Una rama de hormigón que todavía pisa la calzada de asfalto a la que entra va de asfalto: los dos pisos a la misma altura se peleaban y
    // quedaba un triángulo claro en el medio de la Illia (Aeroparque).
    function sobreTronco(seg, px, y, pz) {
      return (segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []).some(
        (r) => r !== seg && !r.ramp && !r.concrete && ["motorway", "trunk", "primary"].includes(r[5]) && closest(px, pz, r).d < (r[4] + seg[4]) / 2 && Math.abs(deckAt(r, px, pz) - deckAt(seg, px, pz)) < 1,
      );
    }
    // Lado del cantero de una calzada de mano única de ruta o avenida (-1 izquierda, 1 derecha, en
    // la convención de pt) si a menos de 30 m de ese lado corre otra de la misma clase en sentido
    // contrario; 0 si no tiene.
    function median(seg) {
      if (seg.island !== undefined) return seg.island;
      seg.island = 0;
      // Las calles comunes también, si la otra mano lleva el mismo nombre y está a menos de 16 m: la costanera de Bella Vista
      // es "minor", con los ejes a 7 m y 7 de ancho cada mano, y la vereda del medio tapaba medio carril.
      const comun = seg[5] === "minor";
      if (!seg.oneway || seg.ramp || (comun && (!seg.name || seg.dirt)) || !["motorway", "trunk", "primary", "secondary", "tertiary", "minor"].includes(seg[5]))
        return 0;
      const [x, z, u, v] = seg,
        L = Math.hypot(u - x, v - z),
        dx = (u - x) / L,
        dz = (v - z) / L;
      // Con mano 1 se va de (x, z) a (u, v) y la otra mano queda a la izquierda (o negativo).
      const side = seg.oneway === 1 ? -1 : 1;
      const mx = (x + u) / 2,
        mz = (z + v) / 2;
      for (const r of roads) {
        if (r === seg || !r.oneway || r.ramp || r[5] !== seg[5] || (comun && r.name !== seg.name)) continue;
        // Con la caja del tramo, no con su punto medio: en el Acceso Oeste (Morón) la otra mano
        // venía en un tramo de 215 m con el medio a 71 m y la calzada se quedaba sin cantero
        // (defensa de borde del lado del cantero y sin columnas).
        if (mx < r[6] - 32 || mx > r[7] + 32 || mz < r[8] - 32 || mz > r[9] + 32) continue;
        const q = closest(mx, mz, r);
        if (q.d > (comun ? 16 : 30) || q.d < seg[4] / 2) continue;
        const rl = Math.hypot(r[2] - r[0], r[3] - r[1]),
          dot = ((r[2] - r[0]) * dx + (r[3] - r[1]) * dz) / rl;
        // Sentido de marcha de cada una.
        if (dot * seg.oneway * r.oneway > -0.8) continue;
        const lateral = (q.x - mx) * -dz + (q.z - mz) * dx;
        if (Math.sign(lateral) !== side) continue;
        // La más cercana, no la primera de la lista: con un tramo de más adelante, en diagonal, la separación daba de más (Illia: 27 m por 15)
        // y ese pedazo quedaba sin defensa. `otras`: todas, para medir en las puntas (sep).
        (seg.otras ??= []).push(r);
        if (seg.partner && seg.islandD <= q.d) continue;
        seg.islandD = q.d;
        seg.partner = r;
        seg.island = side;
      }
      return seg.island;
    }
    // Si el lado s (-1 o 1, como el corrimiento de pt) de un tramo lleva vereda: lo medido en la
    // ortofoto manda (seg.sides: vereda, pasto o tierra); sin foto, la estimación de siempre (calle
    // urbana de 7 a 9 m, todas en la capital). Ni del lado del cantero, ni del que da a una autopista
    // o a la isleta de una rotonda (facesHighway), ni en autopistas, rampas o calles de tierra.
    function sideWalk(seg, s) {
      const w = seg[4],
        kind = seg[5];
      if (seg.dirt || seg.private || ((seg.start || seg.end) && !seg.lisa) || kind === "motorway" || seg.ramp) return false;
      // Microcentro: todas las calles llevan vereda en las dos manos, también las angostas (Reconquista tiene menos de 7 m). Antes de lo que
      // sigue: las casas de ahí las dibuja el distrito, la tesela no las ve y daba "campo".
      if (["primary", "secondary", "tertiary", "minor"].includes(kind) && enDistrito((seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2) && !facesHighway(seg, s) && median(seg) !== s) return true;
      if (seg.wild || facesHighway(seg, s) || median(seg) === s) return false;
      // En ruta abierta no hay vereda: la foto toma por baldosa la arena clara (RN 74, La Rioja: cordón en medio del monte).
      if (seg.campo > 0.5) return false;
      // A la izquierda de una ruta de mano única hay cantero, aunque la otra mano esté a más de 30 m y median no la vea: la foto medía
      // vereda en la tierra seca (autovía de Trelew). Salvo con casas al lado: el par vial de una ciudad.
      if (kind === "trunk" && seg.oneway && s === (seg.oneway === 1 ? -1 : 1) && !capital && !homesNear((seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2)) return false;
      // En el borde del pueblo la pone barrio.js lote por lote; en las troncales, que él no toca, el tramo la lleva o no.
      // La foto mide "vereda" en una banquina asfaltada: la RN 40 de Tunuyán tenía cordón con 7 casas a 130 m.
      if (seg.urb < 1 && (barrioWalk(seg, s) || frente(seg.urb, (seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2) < 2)) return false;
      // Centro denso sin pasto en las veredas (Salta, Jujuy, Tucumán: regional calle.pasto falso): las
      // dos manos llevan vereda, sea cual sea el ancho y lo medido. En reg4-salta-b la izquierda salía
      // sin vereda: la calle no entraba en la estimación urbana (7 a 9 m) y la ortofoto midió "pasto" la
      // sombra azulada de las casas, así que barrio.js tampoco la ponía (mapa, tanda 6).
      if (urbanTile && !walkGrass && ["minor", "tertiary", "secondary", "primary"].includes(kind)) return true;
      const measured = seg.sides?.[s < 0 ? 0 : 1] || 0;
      const urban = (packed || roads.length > 420) && w >= 7 && (capital || w <= 9);
      return measured === 1 || (!measured && urban);
    }
    // Vereda al pie de un terraplén: la calle de un pueblo que pasa bajo una autopista o al lado de su rama
    // lleva vereda de baldosa y cordón amarillo (prohibido estacionar) hasta el pie del talud, aunque la foto
    // mida pasto ahí (es el talud) y aunque el resto de la calle no tenga (RP 25 bajo la Panamericana en
    // Escobar, foto terra: el juego tenía banquina y una pared). `bankStreet`: las calles que la llevan;
    // `bankWalk`: si en el trozo (en tt) del lado s hay un terraplén de más de 1 m cuyo talud llegaría a
    // menos de 3 m del cordón.
    function bankStreet(r) {
      return (
        urbanTile &&
        !r.dirt &&
        !r.private &&
        !r.start &&
        !r.end &&
        !r.bridge &&
        !r.ramp &&
        ["minor", "tertiary", "secondary", "primary", "trunk"].includes(r[5])
      );
    }
    function bankWalk(seg, s, pt, tt) {
      if (!bankStreet(seg) || median(seg) === s) return false; // del lado del cantero no camina nadie (autovía de Trelew)
      const [px, , pz] = pt(tt, s * (seg[4] / 2 + 3), 0);
      const list = segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || [];
      return list.some((r) => {
        if (r === seg || r.level || !(r.start || r.end)) return false;
        const q = closest(px, pz, r),
          h = deckAt(r, px, pz);
        return h > 1 && q.d < r[4] / 2 + 0.6 + 1.7 * h;
      });
    }
    // Para bridges.js: otra calzada al ras del puente en ese punto (una rama que entra o sale). Se mira 40 cm adentro
    // de su borde, para que dos manos pegadas conserven cada una su defensa.
    function joinedDeck(seg, x, z, abajo = 2.2) {
      const h = deckAt(seg, x, z);
      return (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).some(
        (o) => {
          if (o === seg || o.foso) return false;
          // El carril del Metrobús va por el medio de la 25 de Mayo entre dos muros: son las defensas de las dos manos, no una rama que entra.
          if (o.bus && seg[5] === "motorway") return false;
          if (closest(x, z, o).d >= o[4] / 2 + cunaCerca(o, x, z) - (seg.bus && o[5] === "motorway" ? -1.2 : 0.4)) return false;
          // Hasta 2,2 m más abajo también: la baranda queda a la altura del auto que va por la otra. Con 1 m, donde dos ramas se
          // encimaban sin llegar a emparejarse, una defensa cruzaba los carriles (Jujuy, Lugano). Más abajo es un paso de verdad.
          const d = deckAt(o, x, z) - h;
          return d > -abajo && d < 1;
        },
      );
    }
    // Para bridges.js: lo que pisaría el talud, contando la vereda al pie del terraplén (2,8 m desde el
    // borde de la calle de abajo) además de la calzada.
    function bankOverlaps(x, z, pad, ignore, below) {
      const hit = overlaps(x, z, pad, ignore, below);
      if (hit) return hit;
      const list = segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || [];
      return list.find(
        (r) =>
          r !== ignore &&
          bankStreet(r) &&
          closest(x, z, r).d < r[4] / 2 + 2.9 &&
          (below == null || deckAt(r, x, z) < below),
      );
    }
    // Si barrio.js pone vereda de ese lado (en el conurbano y el interior casi todas las veredas son
    // de barrio.js, no de pave): calles de barrio a avenidas primarias, sin costado medido como pasto
    // o tierra, ni del lado del cantero, ni del que da a una autopista o a una isleta.
    function barrioWalk(seg, s) {
      const kind = seg[5];
      if (!urbanTile || capital || !["minor", "tertiary", "secondary", "primary"].includes(kind)) return false;
      if (seg.wild || seg.dirt || seg.private || seg.start || seg.end || seg.ramp || seg.bridge) return false;
      const side = seg.sides?.[s < 0 ? 0 : 1] || 0;
      if (side === 2 || side === 3 || facesHighway(seg, s) || median(seg) === s) return false;
      return true;
    }
    // La calzada de asfalto de ciudad (asfalto-ciudad.js) de a a b, con el cordón cuneta de cada lado: hasta donde arranca el arco de la
    // esquina (seg.cut; ahí sigue en roundCorners) y nunca sobre otra calzada.
    // Se decide una vez por cuadra y costado (cuadra y solera): por pedazos de 6 m salía cortada.
    const soleraDe = (seg) => {
      if (seg.solera) return seg.solera;
      const cad = cuadra(seg, (x, z) => ends.get(endKey(x, z)) || []),
        zona = noise2((seg[0] + seg[2]) / 900, (seg[1] + seg[3]) / 900),
        van = solera(cad, (r, t) => { const f = t / (Math.hypot(r[2] - r[0], r[3] - r[1]) || 1); return homesNear(r[0] + (r[2] - r[0]) * f, r[1] + (r[3] - r[1]) * f); }, (r, s) => sideWalk(r, s) || barrioWalk(r, s));
      for (const [r, v] of cad) {
        const va = urbanTile && !(r.campo > 0.5) && !r.private && llevaCuneta(r, zona, capital);
        if (r.solera) continue;
        r.solera = [-1, 1].map((s) => va && van[s * v] && median(r) !== s && !facesHighway(r, s));
        r.cuadra = cad.map(([q]) => q);
        r.puntas = [endKey(r[0], r[1]), endKey(r[2], r[3])].flatMap((k) => ends.get(k) || []);
      }
      return seg.solera;
    };
    function asfaltoCiudad(seg, a, b, pt, lote, color) {
      const w = seg[4],
        n = seg.oneway || w >= 9 ? lanes(seg) : 1;
      const va2 = soleraDe(seg);
      if (!va2[0] && !va2[1]) return poneAsfalto(lote, pt, a, b, w, n, 0, color);
      const L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]),
        van = [-1, 1].map((s) => {
          if (!va2[s < 0 ? 0 : 1]) return null;
          const [c0, c1] = seg.cut?.[s < 0 ? 0 : 1] || [0, 0];
          // La misma calle no cuenta como otra, y la que llega a la punta sólo por adentro: su extremo redondo cortaba el cordón de enfrente.
          const da = Math.max(a, c0 || -1),
            db = Math.min(b, L - c1 + (c1 ? 0 : 1)),
            pisa = (t) => {
              const [px, , pz] = pt(Math.max(c0, Math.min(L - c1, t)), s * (w / 2 - 0.3), 0);
              return foreign(px, pz, 0.1, seg, null, null, [...seg.cuadra, ...seg.puntas.filter((r) => !adentroDe(r, px, pz))]);
            };
          return db > da ? libre(da, db, pisa) : null;
        }),
        cortes = [a, ...van.flatMap((v) => v || []).filter((t) => t > a + 0.05 && t < b - 0.05).sort((p, q) => p - q), b];
      for (let k = 1; k < cortes.length; k++) {
        const m = (cortes[k - 1] + cortes[k]) / 2,
          va = (v) => v && m > v[0] && m < v[1];
        poneAsfalto(lote, pt, cortes[k - 1], cortes[k], w, n, (va(van[0]) ? 1 : 0) + (va(van[1]) ? 2 : 0), color);
      }
      // La reja del sumidero al pie de la boca de tormenta que barrio.js dibuja en el cordón, a 2 m del arco de la esquina.
      van.forEach((v, i) => {
        const s = i ? 1 : -1,
          [c0, c1] = seg.cut?.[i] || [0, 0];
        if (v && barrioWalk(seg, s))
          for (const tc of [c0 && c0 + 2, c1 && L - c1 - 3.4]) {
            if (!tc || tc < a + 0.45 || tc >= b - 0.45) continue;
            const [px, , pz] = pt(tc, s * (w / 2), 0);
            if (hayBoca(px, pz)) reja(lote, (t, o, h) => pt(t, s * (w / 2 - o), h), tc);
          }
      });
    }
    // Esquinas redondeadas: en una esquina de verdad (tres tramos o más) la vereda llega hasta el
    // cruce y el cordón dobla en arco, con un radio de 3 a 6 m. Antes la vereda se cortaba en
    // escalón unos metros antes y el resto de la esquina quedaba rebajado bajo el asfalto, con un
    // disco pálido (cenital x7 en Escobar, contra la ortofoto). Para cada par de brazos vecinos con
    // vereda del lado que mira al otro, el arco es tangente a los dos cordones; cada tramo guarda en
    // seg.cut[lado][extremo] la distancia desde el nudo hasta la tangente, para que pave() corte ahí
    // la vereda recta. Devuelve las esquinas para dibujarlas (roundCorners).
    function cornerFillets() {
      for (const seg of roads) seg.cut = null;
      const nodes = new Map();
      for (const seg of roads) {
        const [x, z, u, v] = seg,
          L = Math.hypot(u - x, v - z);
        if (L < 1) continue;
        for (const [px, pz, dx, dz, atEnd] of [
          [x, z, (u - x) / L, (v - z) / L, 0],
          [u, v, (x - u) / L, (z - v) / L, 1],
        ]) {
          if (px < X - 3 || px > X + S + 3 || pz < Z - 3 || pz > Z + S + 3) continue;
          const k = endKey(px, pz);
          if (!nodes.has(k)) nodes.set(k, { x: px, z: pz, arms: [] });
          nodes.get(k).arms.push({ dx, dz, seg, atEnd, L, a: Math.atan2(dz, dx) });
        }
      }
      // Cruce de dos rectas (punto y dirección).
      const cross = (ax, az, adx, adz, bx, bz, bdx, bdz) => {
        const den = adx * bdz - adz * bdx;
        if (Math.abs(den) < 1e-6) return null;
        const t = ((bx - ax) * bdz - (bz - az) * bdx) / den;
        return [ax + adx * t, az + adz * t];
      };
      // Lado de un tramo hacia (nx, nz), como el corrimiento de pt: + es (-dz, dx) en el sentido del dibujo.
      const sideOf = (seg, nx, nz) => {
        const [sx, sz, su, sv] = seg;
        return Math.sign(-(sv - sz) * nx + (su - sx) * nz) || 1;
      };
      const out = [];
      for (const { x, z, arms } of nodes.values()) {
        if (arms.length < 3 || arms.some((a) => a.seg.bridge || a.seg.ring || a.seg.ramp)) continue;
        if (enParque(x, z)) continue; // cruce interno de un parque: sin veredas, la esquina quedaba como una placa suelta (Parque Sarmiento, Córdoba)
        arms.sort((p, q) => p.a - q.a);
        for (let k = 0; k < arms.length; k++) {
          const A = arms[k],
            Bm = arms[(k + 1) % arms.length];
          let theta = Bm.a - A.a;
          if (theta <= 0) theta += 2 * Math.PI;
          if (theta < 0.5 || theta > 2.6) continue;
          // Normales hacia el cuadrante entre los dos brazos.
          const dot = A.dx * Bm.dx + A.dz * Bm.dz;
          let n1x = Bm.dx - dot * A.dx,
            n1z = Bm.dz - dot * A.dz,
            n2x = A.dx - dot * Bm.dx,
            n2z = A.dz - dot * Bm.dz;
          const l1 = Math.hypot(n1x, n1z),
            l2 = Math.hypot(n2x, n2z);
          n1x /= l1;
          n1z /= l1;
          n2x /= l2;
          n2z /= l2;
          const s1 = sideOf(A.seg, n1x, n1z),
            s2 = sideOf(Bm.seg, n2x, n2z);
          // Ancho de la vereda de cada lado: 2,8 m la de pave, 3 m la de barrio.js.
          const depth = (seg, sd) => (sideWalk(seg, sd) ? 2.8 : barrioWalk(seg, sd) ? 3 : 0);
          const e1 = depth(A.seg, s1),
            e2 = depth(Bm.seg, s2);
          if (!e1 || !e2) continue;
          const w1 = A.seg[4] / 2,
            w2 = Bm.seg[4] / 2;
          const P = cross(x + n1x * w1, z + n1z * w1, A.dx, A.dz, x + n2x * w2, z + n2z * w2, Bm.dx, Bm.dz);
          if (!P) continue;
          let rc = Math.min(6, Math.max(3, 0.45 * Math.max(A.seg[4], Bm.seg[4])));
          const half = theta / 2;
          let tang = rc / Math.tan(half);
          if (tang > 8) {
            tang = 8;
            rc = tang * Math.tan(half);
          }
          const t1 = (P[0] - x) * A.dx + (P[1] - z) * A.dz + tang,
            t2 = (P[0] - x) * Bm.dx + (P[1] - z) * Bm.dz + tang;
          if (t1 > A.L - 1 || t2 > Bm.L - 1 || t1 < 0.5 || t2 < 0.5) continue;
          const T1 = [P[0] + A.dx * tang, P[1] + A.dz * tang],
            T2 = [P[0] + Bm.dx * tang, P[1] + Bm.dz * tang];
          // Centro del arco: a rc de la tangente, del lado de la vereda.
          const C = [T1[0] + n1x * rc, T1[1] + n1z * rc];
          // Sin casas cerca no es una esquina de ciudad (barrio.js tampoco pone vereda).
          if (!homesNear(C[0], C[1])) continue;
          // Esquina de atrás de la vereda.
          const Q = cross(
            x + n1x * (w1 + e1),
            z + n1z * (w1 + e1),
            A.dx,
            A.dz,
            x + n2x * (w2 + e2),
            z + n2z * (w2 + e2),
            Bm.dx,
            Bm.dz,
          );
          if (!Q) continue;
          // Encima de otra calzada (la colectora pegada a la avenida) no hay esquina: quedaban triángulos de vereda en el medio del cruce.
          // Q con 1,5 m de más: en la franja angosta entre las dos tampoco entra, y asomaba una placa en punta.
          const enTercera = ([px, pz], k) => {
            const h = surfaceAt(A.seg, px, pz);
            return (segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || []).some(
              (r) => r !== A.seg && r !== Bm.seg && !r.foso && r[5] !== "track" && (k ? adentroDe(r, px, pz) : closest(px, pz, r).d < r[4] / 2 + 1.5) && Math.abs(surfaceAt(r, px, pz) - h) < 1.5,
            );
          };
          const O1 = [T1[0] + n1x * e1, T1[1] + n1z * e1],
            O2 = [T2[0] + n2x * e2, T2[1] + n2z * e2];
          if ([Q, O1, O2, [(T1[0] + O1[0]) / 2, (T1[1] + O1[1]) / 2], [(T2[0] + O2[0]) / 2, (T2[1] + O2[1]) / 2], [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]].some(enTercera)) continue;
          for (const [arm, sd, tt] of [
            [A, s1, t1],
            [Bm, s2, t2],
          ]) {
            arm.seg.cut ||= [
              [0, 0],
              [0, 0],
            ];
            const c = arm.seg.cut[sd < 0 ? 0 : 1];
            c[arm.atEnd] = Math.max(c[arm.atEnd], tt);
          }
          out.push({ P, T1, T2, C, rc, Q, n1: [n1x * e1, n1z * e1], n2: [n2x * e2, n2z * e2], segs: [A.seg, Bm.seg], lados: [s1, s2] });
        }
      }
      return out;
    }
    function* roundCorners(B, fillets) {
      for (const f of fillets) {
        yield;
        const { P, T1, T2, C, rc, Q, n1, n2, segs } = f;
        const level = (px, pz) => {
          const q0 = closest(px, pz, segs[0]),
            q1 = closest(px, pz, segs[1]),
            // Según cuánto falta para el borde de cada una: con la más cercana a secas, en una cuesta la esquina saltaba de una altura a la otra.
            e0 = Math.max(0, q0.d - segs[0][4] / 2),
            e1 = Math.max(0, q1.d - segs[1][4] / 2),
            f = e0 + e1 > 0.01 ? e0 / (e0 + e1) : q0.d <= q1.d ? 0 : 1;
          return surfaceAt(segs[0], px, pz) * (1 - f) + surfaceAt(segs[1], px, pz) * f;
        };
        const P3 = (p, dy) => [p[0], level(p[0], p[1]) + dy, p[1]];
        // Arco del cordón de T1 a T2 (el lado que mira a P).
        const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]);
        let span = Math.atan2(T2[1] - C[1], T2[0] - C[0]) - a1;
        while (span > Math.PI) span -= 2 * Math.PI;
        while (span < -Math.PI) span += 2 * Math.PI;
        const n = Math.max(4, Math.ceil(Math.abs(span) / 0.2)),
          arc = [];
        for (let k = 0; k <= n; k++) {
          const a = a1 + (span * k) / n;
          arc.push([C[0] + Math.cos(a) * rc, C[1] + Math.sin(a) * rc]);
        }
        // Asfalto entre la punta de los cordones rectos y el arco.
        if (!segs.some((g) => g.dirt || g.concrete || g.sett))
          for (let k = 0; k < n; k++) B.asphalt.tri(P3(P, 0), P3(arc[k], 0), P3(arc[k + 1], 0), ASFALTO);
        // El cordón cuneta dobla con la esquina.
        if (segs.every((g, i) => soleraDe(g)[f.lados[i] < 0 ? 0 : 1])) {
          const p = (rr, dy) => arc.map(([px, pz]) => P3([C[0] + ((px - C[0]) * rr) / rc, C[1] + ((pz - C[1]) * rr) / rc], dy));
          poneArco(B.asphalt, p(rc, 0.008), p(rc + CUNETA, 0.008), ASFALTO);
        }
        // Vereda: del arco hacia atrás hasta la esquina de afuera (earcut: puede no ser convexa).
        const O1 = [T1[0] + n1[0], T1[1] + n1[1]],
          O2 = [T2[0] + n2[0], T2[1] + n2[1]];
        // Rampa para bajar a la calle, en el medio del arco: 1,5 m de ancho y 1,1 de fondo, sin cordón.
        const paso = Math.hypot(arc[1][0] - arc[0][0], arc[1][1] - arc[0][1]),
          anchoR = Math.max(1, Math.round(1.5 / paso)),
          r0 = lotes && n >= anchoR + 2 && Math.hypot(P[0] - C[0], P[1] - C[1]) > rc ? Math.floor((n - anchoR) / 2) : -1,
          r1 = r0 + anchoR,
          adentroR = ([px, pz]) => [px + ((C[0] - px) / rc) * 1.1, pz + ((C[1] - pz) / rc) * 1.1];
        const borde = r0 < 0 ? arc : [...arc.slice(0, r0 + 1), adentroR(arc[r0]), adentroR(arc[r1]), ...arc.slice(r1)];
        if (r0 >= 0) {
          const [a, b] = [arc[r0], arc[r1]],
            [d, c] = [adentroR(a), adentroR(b)];
          B.curbs.quad(P3(a, 0.012), P3(b, 0.012), P3(c, 0.15), P3(d, 0.15), 0xa79c78);
          B.curbs.tri(P3(a, 0.012), P3(d, 0.15), P3(a, 0.15), 0x99958c);
          B.curbs.tri(P3(b, 0.012), P3(b, 0.15), P3(c, 0.15), 0x99958c);
        }
        const outline = [...borde, O2, Q, O1],
          tris = earcut(outline.flat());
        for (let k = 0; k < tris.length; k += 3)
          B.curbs.tri(P3(outline[tris[k]], 0.15), P3(outline[tris[k + 1]], 0.15), P3(outline[tris[k + 2]], 0.15), walk);
        // Atrás de la esquina, el triángulo de la ochava (linea.js corta 3 m de cada frente): si no, se veía el terreno.
        const hacia = (O) => {
          const l = Math.hypot(O[0] - Q[0], O[1] - Q[1]) || 1;
          return [Q[0] + ((O[0] - Q[0]) / l) * 3.3, Q[1] + ((O[1] - Q[1]) / l) * 3.3];
        };
        if (lotes) {
          const v = [Q, hacia(O1), hacia(O2)];
          if ((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]) > 0) v.reverse();
          B.curbs.tri(...v.map((q) => P3(q, 0.149)), walk);
        }
        // Cordón: cara y tope sobre el arco.
        const inset = arc.map(([px, pz]) => {
          const l = Math.hypot(px - C[0], pz - C[1]) || 1;
          return [px + ((C[0] - px) / l) * 0.3, pz + ((C[1] - pz) / l) * 0.3];
        });
        for (let k = 0; k < n; k++) {
          if (r0 >= 0 && k >= r0 && k < r1) continue;
          B.curbs.quad(P3(arc[k], -0.05), P3(arc[k + 1], -0.05), P3(arc[k + 1], 0.15), P3(arc[k], 0.15), 0x99958c);
          B.curbs.quad(P3(arc[k], 0.152), P3(arc[k + 1], 0.152), P3(inset[k + 1], 0.152), P3(inset[k], 0.152), 0xc9c5bb);
        }
      }
    }
    // Si (px, pz) cae sobre otra calzada que no sea la continuación del mismo camino (tramos de la
    // misma clase y mano que comparten un extremo con seg).
    // Si el lado s (-1 o 1, como el corrimiento de pt) de una calle da a una autopista o ruta que
    // corre casi paralela a menos de ~25 m: es una colectora y de ese lado hay terraplén, talud o
    // defensa, no vereda, cerco, postes ni árboles de vereda (Colectora Este de Escobar contra la
    // foto de Panoramax). Vale para cualquier colectora del país.
    function facesHighway(seg, s) {
      seg.facing ||= [];
      const k = s < 0 ? 0 : 1;
      if (seg.facing[k] !== undefined) return seg.facing[k];
      seg.facing[k] = false;
      const [x, z, u, v, w, kind] = seg,
        L = Math.hypot(u - x, v - z);
      // El lado de adentro de una rotonda da a la isleta: sin vereda, cerco, postes, autos
      // estacionados ni árboles de vereda (barrio.js pintaba la vereda encima del pasto de la
      // isleta en la rotonda de Córdoba, cenital co_r1).
      if (seg.ring && L && Math.sign((-(seg.ring.x - x) * (v - z) + (seg.ring.z - z) * (u - x)) / L) === s)
        return (seg.facing[k] = true);
      if (!L || kind === "motorway" || kind === "trunk" || seg.bridge) return false;
      const dx = (u - x) / L,
        dz = (v - z) / L;
      let hits = 0,
        probes = 0;
      for (const f of [0.2, 0.5, 0.8]) {
        probes++;
        for (const o of [5, 10, 15, 20, 25, 30]) {
          const off = s * (w / 2 + o),
            px = x + f * L * dx - off * dz,
            pz = z + f * L * dz + off * dx;
          const list = segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || [];
          const near = list.some((r) => {
            if (r === seg || !(r[5] === "motorway" || r[5] === "trunk") || r.ramp) return false;
            const rl = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1;
            const dot = Math.abs(((r[2] - r[0]) * dx + (r[3] - r[1]) * dz) / rl);
            return dot > 0.85 && closest(px, pz, r).d < r[4] / 2 + 2;
          });
          if (near) {
            hits++;
            break;
          }
        }
      }
      return (seg.facing[k] = hits >= 2 && probes === 3);
    }
    // Si dos calzadas pasan por (px, pz) a la misma altura (menos de 2,5 m): un puente no corta la
    // pintura de la calle de abajo.
    function sameDeck(a, b, px, pz) {
      return Math.abs(surfaceAt(a, px, pz) - surfaceAt(b, px, pz)) < 2.5;
    }
    // Si en (px, pz) hay una rama a nivel que corre casi paralela a seg (rumbo dx, dz; menos de 25°):
    // el tramo donde la rama se pega a la autopista, el carril de aceleración o de desaceleración.
    function merging(px, pz, seg, dx, dz) {
      const list = segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || [];
      return list.some((r) => {
        if (!r.ramp || r === seg || (r.start || 0) > 0.3 || (r.end || 0) > 0.3) return false;
        if (closest(px, pz, r).d > r[4] / 2 + 0.3) return false;
        const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1;
        return Math.abs(((r[2] - r[0]) * dx + (r[3] - r[1]) * dz) / L) > 0.9;
      });
    }
    // only (opcional): qué calzadas cuentan.
    function foreign(px, pz, pad, seg, skip, only, salvo) {
      if (playas.length && enPlaya(playas, px, pz, pad)) return true;
      if (!seg.kin) {
        seg.kin = new Set();
        // Rumbo con que un tramo sale del nodo k (normalizado).
        const away = (r, k) => {
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
            s = endKey(r[0], r[1]) === k ? 1 : -1;
          return [(s * (r[2] - r[0])) / L, (s * (r[3] - r[1])) / L];
        };
        for (const k of [endKey(seg[0], seg[1]), endKey(seg[2], seg[3])])
          for (const r of ends.get(k) || []) {
            // Pariente: la continuación del mismo camino. Una rampa (motorway_link) comparte tipo
            // y mano con la autopista, pero no es pariente: si lo fuera, su línea de borde se
            // pintaba cruzando los carriles de la Panamericana donde se junta en el eje.
            // Tampoco la otra mano donde una ruta se abre en dos calzadas (RN 226 en Tandil, foto
            // td1): una llega al nodo y la otra sale, así que parecía la continuación, pero las dos
            // salen del nodo para el mismo lado. Las dos calzadas se pisaban en los primeros
            // metros con sus bordes cruzados en X y el cordón del cantero encima del asfalto. La
            // continuación sigue más o menos derecho: los rumbos con que salen del nodo forman más
            // de 105°.
            if (
              r === seg ||
              r[5] !== seg[5] ||
              !r.oneway !== !seg.oneway ||
              !r.ramp !== !seg.ramp ||
              (Math.abs(r[4] - seg[4]) >= 2.5 && !r.cuna && !seg.cuna) // con cuña es la misma calzada: sin esto faltaban las líneas en el empalme
            )
              continue;
            const [ax, az] = away(seg, k),
              [bx, bz] = away(r, k);
            if (ax * bx + az * bz < -0.26) seg.kin.add(r);
          }
      }
      const list = segments.get(Math.floor(px / 32) + "," + Math.floor(pz / 32)) || [];
      return list.some(
        (r) => r !== seg && r !== skip && !salvo?.includes(r) && !seg.kin.has(r) && closest(px, pz, r).d < r[4] / 2 + (r.cuna ? cunaCerca(r, px, pz) : 0) + pad && (!only || only(r)) && (!(r.foso || seg.foso) || Math.abs(deckAt(r, px, pz) - deckAt(seg, px, pz)) < 2.5),
      );
    }
    // Uniones: cada tramo es un rectángulo, así que en una curva o donde sale una rama en ángulo
    // quedaba una cuña sin asfalto del lado de afuera (los rulos de los distribuidores se veían
    // dentados y las ramas despegadas de la autopista). En cada nodo donde se juntan dos o más
    // tramos que no siguen derecho se pone un disco del ancho del tramo más ancho, a la altura del
    // nodo (también en los puentes) y, si tiene cordón, otro para la vereda.
    function* joints(B) {
      const nodes = new Map();
      for (const seg of roads) {
        const [x, z, u, v, w, kind] = seg,
          L = Math.hypot(u - x, v - z);
        for (const [px, pz, dx, dz, t] of [
          [x, z, (u - x) / L, (v - z) / L, 0],
          [u, v, (x - u) / L, (z - v) / L, L],
        ]) {
          if (px < X - 3 || px > X + S + 3 || pz < Z - 3 || pz > Z + S + 3) continue;
          const k = endKey(px, pz);
          if (!nodes.has(k)) nodes.set(k, { x: px, z: pz, arms: [] });
          nodes.get(k).arms.push({ dx, dz, w, seg, kind });
        }
      }
      for (const { x, z, arms } of nodes.values()) {
        if (arms.length < 2) continue;
        yield;
        if (arms.length === 2 && arms[0].dx * arms[1].dx + arms[0].dz * arms[1].dz < -0.995) continue;
        const top = arms.reduce((a, b) => (b.w > a.w ? b : a));
        // Dos tramos de tierra que siguen casi derecho: se solapan solos, y el disco tapaba las huellas.
        const deTierra = top.seg.dirt;
        if (deTierra && arms.length === 2 && arms[0].dx * arms[1].dx + arms[0].dz * arms[1].dz < -0.94) continue;
        const color = deTierra
          ? tierraDe(top.seg, x, z)
          : top.kind === "track"
            ? 0x99785d
            : top.kind === "motorway" ? tono().nudo(x, z) : ASFALTO;
        // Hormigón y adoquín van al lote con UV: un valor fijo pinta una sola losa (o piedra) lisa.
        const slab = !top.seg.dirt && top.kind !== "track" && (top.seg.sett || top.seg.concrete);
        // Cada punto del disco a la altura del asfalto del brazo más cercano (surfaceAt: los trozos
        // de 6 m que dibuja pave), no a la del terreno en ese punto más la subida más alta: en una
        // loma o junto a una rampa el disco quedaba encima o debajo de las calzadas que une.
        const level = (px, pz) => {
          let best = arms[0].seg,
            bd = Infinity;
          for (const a of arms) {
            const q = closest(px, pz, a.seg);
            if (q.d < bd) {
              bd = q.d;
              best = a.seg;
            }
          }
          return surfaceAt(best, px, pz);
        };
        const centre = Math.max(...arms.map((a) => surfaceAt(a.seg, x, z)));
        const disc = (batch, r, y, col, uv, mira) => {
          const n = r > 5 ? 16 : 10,
            ring = [];
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2,
              q = mira ? mira(Math.cos(a), Math.sin(a), r) : r,
              px = x + Math.cos(a) * q,
              pz = z + Math.sin(a) * q;
            ring.push([px, level(px, pz) + y, pz]);
          }
          const c = [x, centre + y, z];
          // Mismo sentido de giro que los rectángulos de strip().
          for (let k = 0; k < n; k++)
            batch.tri(c, ring[k], ring[(k + 1) % n], col, uv && [...uv, ...(uv[2] ? [uv[0], uv[1] + uv[2], uv[0], uv[1] + uv[2]] : [...uv, ...uv])].filter((_, i) => !uv[2] || i !== 2));
        };
        // El nudo de una calle de hormigón en el medio de una avenida de asfalto (o al revés): el piso ya lo pone la que manda.
        const tapado = (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).some((r) => manda(r, top.seg) && adentroDe(r, x, z) && Math.abs(surfaceAt(r, x, z) - centre) < 0.5);
        if (tapado) {
        } else if (slab)
          disc(
            B.concrete,
            top.w / 2,
            0,
            top.seg.sett ? 0x77736d : (top.seg.slab ?? 0x9b9890),
            top.seg.sett ? [0.07, 200.115] : [2, 101.8],
          );
        else if (deTierra) disc(B.tierra, top.w / 2, 0, color, [top.w / 2 + 10 * tipoTierra(top.seg), 400, top.w / 2]);
        else if (arms.some((a) => soleraDe(a.seg).some(Boolean))) {
          // El disco no tapa la solera de los costados (en cada quiebre y frente a cada calle que llega la cortaba unos 4 m), y en el codo ella dobla.
          // En un cruce, sólo donde ese punto cae sobre la solera de un brazo: en una Y el resto del disco tapa la muesca entre las calles.
          const pisaSolera = (c, s, r) => arms.some(({ seg, dx, dz, w }) => {
            const al = c * dx + s * dz, o = -dz * c + dx * s, lado = o * (dx * (seg[2] - seg[0]) + dz * (seg[3] - seg[1])) < 0 ? 0 : 1;
            return al > -0.01 && Math.abs(o * r) > w / 2 - CUNETA && Math.abs(o * r) < w / 2 + 0.05 && soleraDe(seg)[lado];
          });
          disc(B.asphalt, top.w / 2, 0, color, undefined, (c, s, r) => (arms.length === 2 || pisaSolera(c, s, r) ? r - CUNETA : r));
          if (arms.length === 2) {
            const [a0, vuelta] = codo(...arms),
              rr = Math.min(arms[0].w, arms[1].w) / 2,
              am = a0 + vuelta / 2,
              lleva = arms.every(({ seg, dx, dz }) => soleraDe(seg)[(-dz * Math.cos(am) + dx * Math.sin(am)) * (dx * (seg[2] - seg[0]) + dz * (seg[3] - seg[1])) < 0 ? 0 : 1]),
              m = Math.max(1, Math.ceil(Math.abs(vuelta) / 0.2)),
              arco = (r, y) => Array.from({ length: m + 1 }, (_, k) => { const px = x + Math.cos(a0 + (vuelta * k) / m) * r, pz = z + Math.sin(a0 + (vuelta * k) / m) * r; return [px, level(px, pz) + y, pz]; });
            const borde = arco(top.w / 2, 0);
            for (let k = 0; k < m; k++) B.asphalt.tri([x, centre, z], ...(vuelta < 0 ? [borde[k + 1], borde[k]] : [borde[k], borde[k + 1]]), color);
            if (lleva) poneArco(B.asphalt, arco(rr, 0.008), arco(rr - CUNETA, 0.008), ASFALTO);
          }
        } else disc(B.asphalt, top.w / 2, 0, color);
        // La vereda del disco sólo hacia donde el brazo más cercano tiene vereda de ese lado: en
        // la colectora de la Panamericana (cenital x3), del lado de la autopista, el disco entero
        // dejaba medias lunas grises sobre el pasto en cada quiebre. Hacia donde no hay vereda el
        // borde queda bajo el asfalto.
        const walkTo = (cx, cz, r) => {
          const px = x + cx * r,
            pz = z + cz * r;
          let best = null,
            bd = Infinity;
          for (const a of arms) {
            const q = closest(px, pz, a.seg);
            if (q.d < bd) {
              bd = q.d;
              best = a.seg;
            }
          }
          const [sx, sz, su, sv] = best,
            L = Math.hypot(su - sx, sv - sz) || 1,
            o = (-(px - sx) * (sv - sz) + (pz - sz) * (su - sx)) / L;
          return best.walk?.[o < 0 ? 0 : 1] && !adentroDe(best, px, pz) && !enOtra(best, px, pz) && !enOtra(best, x + cx * (r - 1.4), z + cz * (r - 1.4));
        };
        // Un anillo, sólo donde hay vereda: como abanico desde el centro del cruce, en pendiente asomaban triángulos claros sobre el asfalto.
        if (arms.some((a) => a.seg.curb)) {
          const n = 24,
            r0 = top.w / 2 - 0.05,
            r1 = top.w / 2 + 2.8,
            en = (k, r) => {
              const px = x + Math.cos((k / n) * Math.PI * 2) * r,
                pz = z + Math.sin((k / n) * Math.PI * 2) * r;
              return [px, level(px, pz) - 0.07, pz];
            },
            va = Array.from({ length: n }, (_, k) => walkTo(Math.cos((k / n) * Math.PI * 2), Math.sin((k / n) * Math.PI * 2), r1));
          for (let k = 0; k < n; k++) if (va[k] && va[(k + 1) % n]) B.curbs.quad(en(k, r0), en(k, r1), en(k + 1, r1), en(k + 1, r0), 0xaba69d);
        }
      }
    }
    // Brazos que entran a una rotonda: [tramo, nudo sobre el anillo, rumbo hacia afuera (dx, dz)]. Los de
    // mano única que salen del anillo no (ésos no ceden el paso).
    function ringArms(ring) {
      // Sin el mapa `ends` de más abajo: se llama también antes de armarlo (carteles, streetFurniture).
      if (ring.arms) return ring.arms;
      const out = [],
        nodes = [];
      for (const r of roads)
        if (r.ring === ring)
          for (const n of [
            [r[0], r[1]],
            [r[2], r[3]],
          ])
            if (!nodes.some((m) => Math.hypot(m[0] - n[0], m[1] - n[1]) < 1)) nodes.push(n);
      for (const [nx, nz] of nodes) {
        {
          for (const a of roads) {
            if (a.ring || a.bridge || (a.start || 0) > 0.3 || (a.end || 0) > 0.3) continue;
            // El nudo está en la caja del tramo (con 1 m) o no es una de sus puntas.
            if (nx < a[6] - 1 || nx > a[7] + 1 || nz < a[8] - 1 || nz > a[9] + 1) continue;
            const dA = Math.hypot(a[0] - nx, a[1] - nz),
              dB = Math.hypot(a[2] - nx, a[3] - nz);
            if (Math.min(dA, dB) > 1) continue;
            const atA = dA < dB,
              L = Math.hypot(a[2] - a[0], a[3] - a[1]);
            if (L < 6) continue;
            // Mano 1: de (x, z) a (u, v). Entra al anillo si llega por su punta B (o por A con mano -1).
            if (a.oneway && (a.oneway === 1) === atA) continue;
            const s = atA ? 1 : -1;
            out.push([a, nx, nz, (s * (a[2] - a[0])) / L, (s * (a[3] - a[1])) / L]);
          }
        }
      }
      return (ring.arms = out);
    }
    // CEDA EL PASO en cada entrada de rotonda sin cartel de OSM cerca (rotondas de Escobar y Pilar: en la
    // foto cada brazo lleva su cartel triangular antes de la línea). Van como si OSM los tuviera: los pone
    // signals.js, del lado derecho, mirando al que llega.
    function ringYields(details) {
      const extra = [];
      const known = [...(details.yields || []), ...(details.stops || [])];
      for (const ring of roundabouts)
        for (const [a, nx, nz, dx, dz] of ringArms(ring)) {
          const px = nx + dx * 8,
            pz = nz + dz * 8;
          if (Math.hypot(px - ring.x, pz - ring.z) < ring.R + a[4] / 2 + 2) continue;
          if (known.some(([qx, qz]) => Math.hypot(qx - px, qz - pz) < 20)) continue;
          extra.push([px, pz]);
        }
      return extra;
    }
    // Rotondas (roundabout.js): el anillo se dibuja con rectángulos de 6 m, que en un círculo chico
    // dejan cuñas de terreno afuera y un polígono pálido en el medio (cenital x1, Escobar). Se
    // completa la corona de asfalto redonda y se pone la isleta: cordón de 15 cm pintado de blanco y
    // pasto (o, si es chica, hormigón montable), a la altura del asfalto que la rodea.
    function rings(B) {
      for (const ring of roundabouts) {
        if (ring.x < X - 3 || ring.x > X + S + 3 || ring.z < Z - 3 || ring.z > Z + S + 3) continue;
        const own = roads.filter((r) => r.ring === ring && !r.bridge);
        if (!own.length) continue;
        const w = Math.max(...own.map((r) => r[4])),
          rin = ring.R - w / 2,
          rout = ring.R + w / 2;
        ring.out = rout;
        const level = (px, pz) => {
          let best = own[0],
            bd = Infinity;
          for (const r of own) {
            const q = closest(px, pz, r);
            if (q.d < bd) {
              bd = q.d;
              best = r;
            }
          }
          return surfaceAt(best, px, pz);
        };
        const n = Math.max(24, Math.min(64, Math.round(ring.R * 3)));
        const at = (k, r, dy = 0) => {
          const a = (k / n) * Math.PI * 2,
            px = ring.x + Math.cos(a) * r,
            pz = ring.z + Math.sin(a) * r;
          return [px, level(px, pz) + dy, pz];
        };
        const paved = !own.some((r) => r.dirt || r.concrete || r.sett);
        if (paved)
          for (let k = 0; k < n; k++)
            B.asphalt.quad(at(k, Math.max(0.5, rin)), at(k + 1, Math.max(0.5, rin)), at(k + 1, rout), at(k, rout), ASFALTO);
        // Línea de ceda el paso en cada entrada: trazos de 50 cm cada metro, 30 cm de ancho, de través
        // justo afuera de la corona, sobre la mano que entra (toda la calzada si es de mano única).
        if (paved)
          for (const [a, nx, nz, dx, dz] of ringArms(ring)) {
            // Distancia desde el nudo, por el brazo, hasta quedar 0,4 m afuera de la corona.
            let d = 0;
            while (d < 30 && Math.hypot(nx + dx * d - ring.x, nz + dz * d - ring.z) < rout + 0.4) d += 0.25;
            if (d >= 30) continue;
            const cx = nx + dx * d,
              cz = nz + dz * d;
            if (cx < X || cx >= X + S || cz < Z || cz >= Z + S) continue;
            // Lateral a la derecha del que llega (va hacia -d): (dz, -dx).
            const half = a[4] / 2 - 0.3,
              from = a.oneway ? -half : 0.15;
            const p = (o, l) => {
              const px = cx + dz * o + dx * l,
                pz = cz - dx * o + dz * l;
              return [px, surfaceAt(a, px, pz) + 0.04, pz];
            };
            for (let o = from; o + 0.5 <= half + 0.01; o += 1) B.lines.quad(p(o, 0), p(o + 0.5, 0), p(o + 0.5, 0.3), p(o, 0.3), 0xecece3);
          }
        if (rin < 1.2) continue;
        const lawn = rin > 2.5,
          edge = rin - 0.25,
          top = lawn ? 0.15 : 0.12;
        let sum = 0;
        for (let k = 0; k < n; k++) sum += at(k, edge)[1];
        const c = [ring.x, sum / n + top + 0.02, ring.z];
        for (let k = 0; k < n; k++) {
          // Cara y tope del cordón, y el relleno.
          B.curbs.quad(at(k, rin, -0.05), at(k + 1, rin, -0.05), at(k + 1, rin, top), at(k, rin, top), 0xc9c6bf);
          B.curbs.quad(at(k, rin, top), at(k + 1, rin, top), at(k + 1, edge, top), at(k, edge, top), 0xdedbd3);
          B.curbs.tri(c, at(k, edge, top + 0.02), at(k + 1, edge, top + 0.02), lawn ? 0x5f7a40 : walk);
        }
      }
    }
    // Cabezas de cantero: donde una avenida de dos manos con cantero (median) llega a una esquina o
    // a una rotonda, el cantero termina en una punta redonda con cordón. Antes el cantero era sólo el
    // terreno entre las dos calzadas con un cordón suelto de cada lado que se cortaba antes del cruce,
    // y la punta quedaba en cuña de tierra (acceso sur de la rotonda de cenital x1, Escobar).
    // La punta va donde el hueco entre los bordes de las dos calzadas pasa 1 m; el radio es la mitad
    // del hueco (hasta 6 m) y detrás se rellena 4 m de cantero a la altura del cordón.
    function noses(B) {
      const done = new Set();
      for (const seg of roads) {
        // En autopista no: cada rama que entra cuenta como esquina y quedaban medialunas de pasto adentro de los carriles (Illia, -34.5742).
        if (!median(seg) || !seg.partner || seg.bridge || seg[5] === "motorway") continue;
        const other = seg.partner,
          [x, z, u, v] = seg,
          L = Math.hypot(u - x, v - z);
        if (L < 4) continue;
        for (const [ex, ez, dx, dz] of [
          [x, z, (u - x) / L, (v - z) / L],
          [u, v, (x - u) / L, (z - v) / L],
        ]) {
          const list = ends.get(endKey(ex, ez)) || [];
          if (!(corner(ex, ez) || list.some((r) => r.ring))) continue;
          const probe = (t) => {
            const px = ex + dx * t,
              pz = ez + dz * t,
              q = closest(px, pz, other);
            return { px, pz, q, gap: q.d - seg[4] / 2 - other[4] / 2 };
          };
          // La otra mano tiene que correr al lado (no contra su extremo: cerca de una rotonda el
          // punto más cercano era la punta sobre el anillo y la cabeza quedaba cruzada sobre la
          // isleta) y la punta, fuera de la corona de cualquier rotonda.
          const beside = (q) =>
            Math.hypot(q.x - other[0], q.z - other[1]) > 0.5 && Math.hypot(q.x - other[2], q.z - other[3]) > 0.5;
          const clear = (px, pz) =>
            roundabouts.every((g) => Math.hypot(px - g.x, pz - g.z) > (g.out ?? g.R + 4) + 1);
          let t0 = -1;
          for (let t = 0; t <= Math.min(L, 40); t += 0.5) {
            const p = probe(t);
            if (p.gap >= 1 && beside(p.q) && clear(p.px - dx, p.pz - dz)) {
              t0 = t;
              break;
            }
          }
          if (t0 < 0) continue;
          const ring = list.some((r) => r.ring);
          // Bordes de adentro de las dos calzadas en t: el del tramo y el de la otra mano.
          const edges = (t) => {
            const { px, pz, q } = probe(t),
              nx = (q.x - px) / (q.d || 1),
              nz = (q.z - pz) / (q.d || 1);
            return [
              [px + nx * (seg[4] / 2 + 0.05), pz + nz * (seg[4] / 2 + 0.05)],
              [q.x - nx * (other[4] / 2 + 0.05), q.z - nz * (other[4] / 2 + 0.05)],
              nx,
              nz,
            ];
          };
          const armar = (t0) => {
          let r = Math.min(6, probe(t0).gap / 2);
          r = Math.min(6, probe(Math.min(L, t0 + r)).gap / 2);
          // Llegando a una rotonda las dos manos se abren en un triángulo y el cantero lo llena entero
          // hasta donde el hueco deja de crecer (hasta 30 m): la gota de las fotos (cenital rot1 en
          // Escobar). Antes eran 4 m detrás de la punta y el resto del triángulo quedaba en tierra.
          const t1 = Math.min(L, t0 + r);
          let t2 = Math.min(L, t1 + 4);
          if (ring)
            for (let t = t1 + 2, last = probe(t1).gap; t <= Math.min(L, t1 + 30); t += 2) {
              const g = probe(t).gap;
              if (g < last + 0.05) break;
              t2 = t;
              last = g;
            }
          if (t2 - t1 < 1 || r < 0.5) return null;
          const [a1, b1, nx, nz] = edges(t1),
            [a2, b2] = edges(t2),
            c = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2],
            rr = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]) / 2,
            // Con el hueco ancho, media elipse: la media luna de 12 m salía 6 a la calle.
            outline = contorno(c, [nx, nz], [dx, dz], rr, Math.min(rr, Math.max(0.5, t1 - t0)));
          return { t1, t2, a1, b1, cx: c[0], cz: c[1], outline, puntos: [...outline, c, ...[0.25, 0.5, 0.75].map((k) => [a2[0] + (b2[0] - a2[0]) * k, a2[1] + (b2[1] - a2[1]) * k])] };
          };
          // Entera fuera de las calles que cruzan (con su puente), del agua y del canal (cabeza-cantero.js).
          const lugar = ubicar(t0, Math.min(L, 40), armar, (px, pz) =>
            foreign(px, pz, -0.2, seg, other, (r) => !/^(service|track|path)$/.test(r[5]) && sameDeck(seg, r, px, pz)) || relief.aguaEn(px, pz) || height(px, pz) < surfaceAt(seg, ex, ez) - 1.5);
          if (!lugar) continue;
          const { t1, t2, a1, b1, cx, cz, outline } = lugar,
            key = Math.round(cx / 3) + "," + Math.round(cz / 3);
          if (done.has(key) || bus?.entre(a1, b1)) continue; // por el medio pasa el Metrobús
          done.add(key);
          const base = (surfaceAt(seg, a1[0], a1[1]) + surfaceAt(other, b1[0], b1[1])) / 2,
            top = base + 0.15;
          // La media luna en abanico desde su centro y, detrás, franjas de 2 m entre los dos bordes
          // (con la gota larga un solo abanico se cruzaba).
          const P = outline.map(([px, pz]) => [px, top, pz]),
            c = [cx, top + 0.01, cz];
          for (let k = 0; k < 12; k++) {
            const p = P[k],
              q = P[k + 1];
            B.curbs.tri(c, [p[0], top + 0.01, p[2]], [q[0], top + 0.01, q[2]], 0x5f7a40);
            // Cara y tope del cordón sólo en la media luna (los costados ya tienen el cordón del cantero).
            B.curbs.quad([p[0], base - 0.05, p[2]], [q[0], base - 0.05, q[2]], [q[0], top, q[2]], [p[0], top, p[2]], 0xc9c6bf);
          }
          let [pa, pb] = [a1, b1];
          for (let t = t1; t < t2 - 0.01; ) {
            const tn = Math.min(t2, t + 2),
              [na, nb] = edges(tn);
            // En el sentido del contorno (a → media luna → b → atrás), como el abanico.
            B.curbs.quad([pb[0], top + 0.01, pb[1]], [nb[0], top + 0.01, nb[1]], [na[0], top + 0.01, na[1]], [pa[0], top + 0.01, pa[1]], 0x5f7a40);
            [pa, pb, t] = [na, nb, tn];
          }
        }
      }
    }
    // Carriles de un tramo: los de OSM o, si no, en las de mano única uno cada 3,3 m después de
    // dejar 2,5 m de estacionamiento (7 m: un carril), y dos en las de doble mano.
    const lanes = (seg) =>
      seg.lanes ||
      seg.laneCount ||
      (seg.oneway ? Math.max(1, Math.floor((seg[4] - 2.5) / 3.3)) : 2);
    // Esquinas: donde llegan tres tramos o más.
    const endCount = new Map(),
      // Clave numérica (no texto): se pide cientos de miles de veces por tesela (`foreign`, uniones);
      // armando "x,z" era 0,6 s de CPU propia en 30 s de Córdoba. Única mientras |z| < 75 km.
      endKey = (x, z) => Math.round(x / 1.5) * 1e5 + Math.round(z / 1.5);
    for (const r of roads)
      for (const k of [endKey(r[0], r[1]), endKey(r[2], r[3])])
        endCount.set(k, (endCount.get(k) || 0) + 1);
    const corner = (x, z) => (endCount.get(endKey(x, z)) || 0) >= 3;
    // Tramos por extremo (para reconocer la continuación de un mismo camino).
    const ends = new Map();
    for (const r of roads)
      for (const k of [endKey(r[0], r[1]), endKey(r[2], r[3])]) {
        if (!ends.has(k)) ends.set(k, []);
        ends.get(k).push(r);
      }
    const roadBatches = (pavimento = new Pavimento()) => ({
      pavimento,
      asphalt: Object.assign(new Batch(), { ground: pavimento }),
      tierra: Object.assign(new Batch(), { ground: pavimento }),
      zanja: new Batch(), // la cuneta de las calles de tierra, mezclada con el campo (cuneta-tierra.js)
      concrete: Object.assign(new Batch(), { ground: pavimento }),
      // Veredas, cordones, esquinas, isletas y canteros: además se guardan para pisarlos (ground.js).
      curbs: Object.assign(new Batch(), { ground: new Ground() }),
      lines: new Batch(),
      borde: new Batch(),
      verges: new Batch(),
      // Muros y defensas de los canteros (se eligen con la foto): material liso, no el de calzada.
      barriers: new Batch(),
      defensas: new Defensas(),
    });
    // Las de los bordes y los puentes: se dibujan una sola vez (la primera vuelta de pave).
    const edges = new Defensas(),
      huecos = new Huecos();
    const addRoads = async (B, into, rest) => {
      await B.verges.addSoft(into, roadMat, 1, rest);
      await B.barriers.addSoft(into, flat, 0, rest);
      await B.curbs.addSoft(into, roadMat, 1, rest);
      await B.asphalt.addSoft(into, roadMat, 2, rest);
      // En el cruce de una calle de hormigón con una de asfalto las dos quedan a la misma altura y parpadeaban: gana la de hormigón.
      // Mismo material (otro serían más programas): three lee el corrimiento después de onBeforeRender.
      const desde = into.children.length;
      await B.concrete.addSoft(into, roadMat, 2, rest);
      for (const m of into.children.slice(desde)) {
        m.onBeforeRender = () => void ((roadMat.polygonOffsetFactor = -1.5), (roadMat.polygonOffsetUnits = -8));
        m.onAfterRender = () => void ((roadMat.polygonOffsetFactor = -1), (roadMat.polygonOffsetUnits = -2));
      }
      await B.zanja.addSoft(into, tierraMat, ORDEN.zanja, rest);
      await B.tierra.addSoft(into, tierraMat, ORDEN.tierra, rest);
      await B.borde.addSoft(into, bordeMat, ORDEN.asfalto, rest);
      await B.lines.addSoft(into, pavement, 3, rest);
    };
    await pause(); // después de: casas
    // Estribos de puentes que OSM marca cortos: el trozo de terraplén pegado se dibuja como tablero hasta que
    // entra el cono (bridges.js). Con `bankOverlaps`, como los conos: la vereda al pie también cuenta.
    const moja = (x, z) => !!relief.aguaEn(x, z);
    stretchAbutments(roads, bankOverlaps, moja);
    for (const r of roads) if (r.bridge || r.abut) r.moja = moja; // el cono del estribo termina en la orilla
    veredas(); // sin la foto, por OSM y las paredes; con ella se decide de nuevo
    // Focos de las columnas que arma pave (cantero de autopista y puentes): el vidrio que se prende y el lugar para el charco de luz.
    // Se dibujaban apagados y sin avisar: la Panamericana y el Acceso Oeste quedaban a oscuras.
    const focos = { luces: [], sodio: new Batch(), led: new Batch() };
    foco = (a, b, c, d) => {
      const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4),
        en = lampLed(m[0], m[2]) ? focos.led : focos.sodio,
        q = [a, b, c, d],
        bajo = q.map(([x, y, z]) => [x, y - 0.1, z]);
      en.quad(bajo[0], bajo[1], bajo[2], bajo[3], 0xffffff);
      en.quad(bajo[3], bajo[2], bajo[1], bajo[0], 0xffffff);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        en.quad(q[k], q[n], bajo[n], bajo[k], 0xffffff);
        en.quad(bajo[k], bajo[n], q[n], q[k], 0xffffff);
      }
      focos.luces.push(m[0], m[1] - 0.1, m[2]);
    };
    const firstRoads = roadBatches();
    relief.fijar();
    // Curvas, desniveles y dónde no se puede pasar, de las rutas de campo (rutas-detalle.js). Con la altura que dibuja pave.
    const rutasRelevadas = (await stepped(prepararRutas({ roads, piso: (seg, t, o) => {
      const L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) || 1, a = seg[0] + ((seg[2] - seg[0]) * t - o * (seg[3] - seg[1])) / L, b = seg[1] + ((seg[3] - seg[1]) * t + o * (seg[2] - seg[0])) / L;
      return (seg.base ? baseAt(seg, t) : height(a, b)) + rise(seg, t) + bankAt(seg, t, o);
    } }), pause)).value;
    parejarRamas();
    // Las sendas de los semáforos que OSM no tiene, las líneas de detención y las flechas de los carriles (pintura-calle.js).
    if (details) {
      const comercios = [];
      each("poi", (p, r) => esComercio(p) && inside(r[0][0][0], r[0][0][1]) && comercios.push(r[0][0]));
      if (!sinCalle) marcarCentro(roads, await semaforosCerca(i, j, (fi, fj) => [(fi - this.x) * S, (fj - this.z) * S]), comercios, [X, Z, S]);
      const nudos = redDeEsquinas(roads),
        adentro = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
        ocupada = (x, z, seg, otro, segs) => foreign(x, z, 0.5, seg, otro, (r) => !segs.includes(r) && !["track", "path", "service"].includes(r[5]) && sameDeck(seg, r, x, z)),
        grande = (r) => ["trunk", "primary", "secondary", "tertiary"].includes(r[5]),
        // Sin semáforo: en la Capital casi todas las esquinas están pintadas; en las demás ciudades, muchas de las que juntan dos calles grandes.
        pintan = (n) => urbanTile && homesNear(n.x, n.z) && Math.abs(Math.round(n.x * 5.17 + n.z * 8.39)) % 100 < (capital ? 85 : n.brazos.filter((b) => grande(b.seg)).length > 2 ? 55 : 0),
        { sendas, detenciones } = pintarEsquinas({ roads, nudos, signals: details.signals, crossings: details.crossings, pintan, adentro, ocupada });
      sendas.forEach(cortaPintura);
      details.crossings.push(...sendas);
      details.detenciones = detenciones;
      details.flechas = flechas({ roads, nudos, giros: (await giros).filter((g) => g.clave === "c"), carrilesDe: lanes, adentro, ocupada,
        lleva: (r) => (capital ? r[5] !== "service" : ["primary", "secondary", "trunk"].includes(r[5]) && !(r.campo > 0.5)) && !r.concrete && r[4] >= 7 && (r.oneway || lanes(r) >= 4) });
    }
    await pave(true, firstRoads);
    pavimento = firstRoads.pavimento;
    // Semáforos, postes y carteles, recién acá: se corren o no van según el pavimento que quedó dibujado.
    const furniture = details
      ? (await stepped(furnitureSteps(details && { ...details, yields: [...details.yields, ...ringYields(details)] }, roads, height, group, lines, surfaceAt, (x, z) => overlaps(x, z, 0.2, null, 2) || enEntrada(sites, x, z), (x, z) => x >= X && x < X + S && z >= Z && z < Z + S), pause)).value
      : null;
    await relax();
    const props = streetProps({
      details,
      stops: busStops,
      roads,
      height,
      group,
      overlaps: (x, z, ...q) => overlaps(x, z, ...q) || enEntrada(sites, x, z),
      urban,
      inside,
      // En el campo, columnas sólo donde hay casas.
      poblado: gba || overture ? poblado(gba || overture) : undefined,
    });
    await relax();
    const nameSigns = urban ? streetSigns(roads, height, group, (x, z) => enCABA(...this.ll(x, z)), (x, z) => overlaps(x, z, 0.4, null, 2) || enEntrada(sites, x, z), inside) : [];
    await pause(); // después de: postes y carteles
    const outlines = [];
    function building(r, h, real) {
      const color = [
        0xe5d4bf, 0xc2c5c7, 0xb99d88, 0xede5d6, 0xa9b7be, 0xd0b9a6,
      ][Math.floor(rand() * 6)];
      const top = height(...r[0]) + h;
      if (real && r.length >= 4) {
        const vertices = r.slice(0, -1);
        outlines.push({
          vertices,
          x: vertices.reduce((s, v) => s + v[0], 0) / vertices.length,
          z: vertices.reduce((s, v) => s + v[1], 0) / vertices.length,
          base: top - h,
          h,
        });
      }
      if (!real && h < 8 && r.length === 5) {
        const roof = [0x913d2a, 0x663b31, 0x6a7578, 0x793d2d][
          Math.floor(rand() * 4)
        ];
        const side = r.map(([x, z]) => [x, top, z]);
        const ridge = (a, b) => [
          (a[0] + b[0]) / 2,
          top + 2.5,
          (a[2] + b[2]) / 2,
        ];
        const a = ridge(side[0], side[3]),
          b = ridge(side[1], side[2]);
        solid.quad(side[0], side[1], b, a, roof);
        solid.quad(side[2], side[3], a, b, roof);
        solid.tri(side[0], side[3], a, color);
        solid.tri(side[1], side[2], b, color);
      } else fill(solid, r, 0x988e81, top);
      for (let k = 1; k < r.length; k++) {
        const [a, b] = r[k - 1],
          [c, d] = r[k],
          L = Math.hypot(a - c, b - d);
        if (!L) continue;
        const bottom = top - h - 3;
        if (h > 12 && L > 6) {
          const offset = (x, z, y, w) => [
            x + ((d - b) / L) * w,
            y,
            z - ((c - a) / L) * w,
          ];
          const band = top - h + 3.35;
          solid.quad(
            offset(a, b, band, 0),
            offset(c, d, band, 0),
            offset(c, d, band - 0.42, 1.2),
            offset(a, b, band - 0.42, 1.2),
            [0x89564b, 0x335755, 0x384453][k % 3],
          );
        }
        const nearBuilding = Math.hypot(a - mx, b - mz) < 310;
        (nearBuilding ? adjacent : walls).quad(
          [a, bottom, b],
          [c, bottom, d],
          [c, top, d],
          [a, top, b],
          color,
          L / (nearBuilding ? 8 : 11),
          Math.max(1, Math.round((h + 3) / 3.3)) / 4,
        );
        for (
          let i = Math.floor((Math.min(a, c) - 2) / 32);
          i <= Math.floor((Math.max(a, c) + 2) / 32);
          i++
        )
          for (
            let j = Math.floor((Math.min(b, d) - 2) / 32);
            j <= Math.floor((Math.max(b, d) + 2) / 32);
            j++
          ) {
            const key = i + "," + j;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push([a, b, c, d]);
          }
        if (real)
          for (let t = 0; t < L; t += 6)
            mark(a + ((c - a) * t) / L, b + ((d - b) * t) / L, 11);
      }
    }

    if (i === Math.floor(ox) && j === Math.floor(oz)) {
      avenue(group, mx, mz);
      let base = 22;
      for (const [h, a, b] of [
        [2, 5, 5],
        [60, 3.5, 1.85],
        [5, 1.85, 0],
      ]) {
        const square = (r, y) =>
          [
            [-r, -r],
            [r, -r],
            [r, r],
            [-r, r],
            [-r, -r],
          ].map(([x, z]) => [mx + x, y, mz + z]);
        const low = square(a, base),
          high = square(b, base + h);
        for (let n = 0; n < 4; n++)
          solid.quad(low[n], low[n + 1], high[n + 1], high[n], 0xe2ddce);
        base += h;
      }
    }
    await pause(); // después de: calzadas
    each("building", (p, r) => {
      if (neighborhood || p.render_min_height || p.render_height === 1) return;
      // Anillo por anillo: un elemento del mapa junta muchos edificios de la misma altura. Mirando sólo el primero, cientos
      // salían encimados con los del centro (district.js), y uno tapaba el taller de la Av. Santa Fe.
      for (const a of r) {
        if (
          a.some(([x, z]) => Math.hypot(x - mx, z - mz) < 8) ||
          // Con que la pise: por la primera esquina sola, contra la autopista quedaban cajas de oficinas en la Villa 31.
          (villera && a.some(([x, z]) => popular.at(x, z))) ||
          a.some(([x, z]) => this.district.covers(x, z)) ||
          clearApron(a, sites) ||
          pisa(playas, a)
        )
          continue;
        building(a, Math.max(3, p.render_height || 6), true);
      }
    });
    // Árboles de vereda estimados: sólo donde hay casas cerca. Antes iban a lo largo de cualquier
    // calle y en las colectoras de la Panamericana (junto al Jumbo de Escobar) salía una hilera de
    // árboles frondosos frente a un campo abierto con alambrado (comparado con la foto de
    // Panoramax). Tampoco en calzadas de autovía (troncal o primaria de una mano), rampas ni puentes.
    const built = new Set();
    for (const h of neighborhood?.data || []) {
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity;
      for (const [a, b] of h.vertices) {
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        z0 = Math.min(z0, b);
        z1 = Math.max(z1, b);
      }
      for (let a = Math.floor(x0 / 16); a <= Math.floor(x1 / 16); a++)
        for (let b = Math.floor(z0 / 16); b <= Math.floor(z1 / 16); b++) built.add(a + "," + b);
    }
    const nearHouse = (px, pz) => {
      const a = Math.floor(px / 16),
        b = Math.floor(pz / 16);
      for (let u = -2; u <= 2; u++)
        for (let v = -2; v <= 2; v++) if (built.has(a + u + "," + (b + v))) return true;
      return false;
    };
    const trees = [];
    // Centros de ciudad (arboles-centro.js): copas que cierran la calle en La Plata y en las acequias, pocos árboles en la calle angosta de comercios.
    const copasJuntas = !capital && (acequias || tunel(...this.ll(X + S / 2, Z + S / 2))),
      deComercio = neighborhood && !capital && !copasJuntas ? comercio(neighborhood.data) : null;
    // Calles de quinta y barrio parque (quinta.js, mapa tanda 8): por la densidad de casas de cada lado.
    // Sin casas de la tesela (fuera del conurbano) no se marca ninguna.
    const quintas = neighborhood && !capital ? markQuintas(roads, neighborhood.data) : 0;
    for (const seg of roads) {
      await relax();
      const [x, z, u, v, w, kind] = seg;
      const len = Math.hypot(u - x, v - z),
        dx = (u - x) / len,
        dz = (v - z) / len;
      if (["motorway", "track", "service"].includes(kind)) continue;
      // Banquina de quinta (foto de Horacio Quiroga en Escobar, t5/tierra-escobar): un árbol grande cada 7 m
      // entre la zanja y el cerco, fuera de las entradas; arch los inclina sobre la calle. Ese lado no lleva
      // los de vereda de abajo.
      for (const side of [-1, 1]) {
        // El costado de una colectora que da a la autopista mide pocas casas, pero no es quinta.
        if (!seg.quinta?.[side < 0 ? 0 : 1] || facesHighway(seg, side)) continue;
        const o = w / 2 + lineOffset(seg) - 0.8;
        for (let t = 4; t < len - 3; t += 7) {
          const spot = [x + t * dx - side * o * dz, z + t * dz + side * o * dx];
          if (spot[0] < X || spot[0] >= X + S || spot[1] < Z || spot[1] >= Z + S) continue;
          if (rand() >= 0.8 || nearGate(seg, side, t, 1.6) || overlaps(...spot, 1) || sites.some((site) => site.yardEdge(...spot) < 2)) continue;
          trees.push(Object.assign(spot, { quinta: true }));
        }
      }
      // Las primarias de mano única son casi siempre una mano de un bulevar (Pellegrini en Rosario,
      // la 7 en La Plata): llevan árboles. Las colectoras las saca facesHighway.
      const highway = (seg.oneway && kind === "trunk") || seg.ramp || seg.bridge;
      for (let t = 10; t < len; t += 19)
        for (const side of [-1, 1]) {
          const point = (o, s) => [
            x + (t + s) * dx - side * o * dz,
            z + (t + s) * dz + side * o * dx,
          ];
          const [a, b] = point(w / 2 + 13, 0);
          if (a < X || a > X + S || b < Z || b > Z + S) continue;
          const tree = point(w / 2 + 0.77, 0);
          if (
            sites.some(
              (site) => site.yardEdge(...tree) < 2 || site.edge(a, b) < 11,
            )
          )
            continue;
          // Uno cada 9,5 m (dos por paso de 19 m), casi uno por lote: en la Av. San Martín de
          // Escobar (foto s5) hay una fila de árboles cada 7-8 m de los dos lados y el juego, con uno
          // cada 19 m, dejaba la vereda casi vacía. Los que las fotos de la calle no ven se sacan
          // después (panorama.js).
          for (const extra of [0, 9.5]) {
            if (t + extra >= len) break;
            const spot = extra ? point(w / 2 + 0.77, extra) : tree;
            if (
              rand() < (copasJuntas ? 0.92 : 0.72) * arboleda * (deComercio ? ralea(w, deComercio(...spot)) : 1) * (nucleo ? arbolCasco(spot[0] - this.district.root.position.x, spot[1] - this.district.root.position.z, kind) : 1) * (urbano ? 0.3 + 0.7 * urbano(...spot) : 1) &&
              !highway &&
              !seg.wild &&
              !seg.quinta?.[side < 0 ? 0 : 1] &&
              !facesHighway(seg, side) &&
              // Sin casas en la tesela no hay vereda: en las Altas Cumbres salía una arboleda a lo largo de la ruta.
              (neighborhood ? nearHouse(...spot) : capital || roads.length > 420) &&
              !overlaps(...spot, 0.5) &&
              !(extra && sites.some((site) => site.yardEdge(...spot) < 2))
            )
              trees.push(Object.assign(spot, { rumbo: sideWalk(seg, side) && [dx, dz] }));
          }
          if (
            neighborhood ||
            (villera && popular.at(a, b)) ||
            this.district.covers(a, b) ||
            overlaps(a, b, 10) ||
            Math.hypot(a - mx, b - mz) < 65
          )
            continue;
          if (
            roads.length < 420 ||
            !["minor", "tertiary", "secondary"].includes(kind) ||
            busy.has(occupied(a, b)) ||
            rand() < 0.18
          )
            continue;
          const r = [
            [6, -8],
            [6, 8],
            [20, 8],
            [20, -8],
            [6, -8],
          ].map(([o, s]) => point(w / 2 + o, s));
          if (
            r.some(
              ([xx, zz]) =>
                busy.has(occupied(xx, zz)) && Math.hypot(xx - a, zz - b) > 12,
            )
          )
            continue;
          mark(a, b, 10);
          building(r, capital ? 12 + rand() * 40 : 3 + rand() * 10, false);
        }
    }
    // Árboles del cantero central de las avenidas de ciudad (Av. 9 de Julio, Juan B. Justo, Rivadavia
    // en Flores, los bulevares del interior): con 3,5 m o más entre las dos calzadas, una hilera por el
    // medio cada 11 m, o dos (a 2,5 m de cada cordón) si pasa de 12 m. La pone sólo una de las dos
    // manos, como las columnas del cantero de las autopistas. La 9 de Julio es "trunk" de mano única
    // y arriba no llevaba ninguno (highway); acá entra en las teselas de la capital.
    let medianTrees = 0;
    await relax();
    if (urbanTile)
      for (const seg of roads) {
        const [x, z, u, v, w, kind] = seg;
        if (!seg.oneway || seg.ramp || seg.bridge || kind === "motorway" || (kind === "trunk" && !capital)) continue;
        if (!["trunk", "primary", "secondary", "tertiary"].includes(kind)) continue;
        const island = median(seg);
        if (!island || !seg.partner) continue;
        const len = Math.hypot(u - x, v - z),
          dx = (u - x) / len,
          dz = (v - z) / len,
          tx = dx * seg.oneway,
          tz = dz * seg.oneway;
        if (!(tx > 1e-6 || (tx > -1e-6 && tz > 0))) continue;
        const gap = seg.islandD - (w + seg.partner[4]) / 2;
        if (gap < 3.5 || gap > 60) continue;
        const c = (island * seg.islandD) / 2,
          rows = gap > 8.5 ? [c - island * (gap / 2 - 2.5), c + island * (gap / 2 - 2.5)] : [c];
        // Dos filas alternadas, uno cada 9 m: en la rambla de la Diagonal 74 (La Plata) la foto es un monte y había una fila rala.
        for (let t0 = 3.5; t0 < len - 3; t0 += 9)
          for (const o of rows) {
            const t = t0 + (o === rows[0] ? 0 : 4.5);
            if (t > len - 3) continue;
            const spot = [x + t * dx - o * dz, z + t * dz + o * dx];
            if (!inside(...spot) || overlaps(...spot, 1.2) || sites.some((site) => site.yardEdge(...spot) < 2)) continue;
            if (rand() < 0.85) {
              trees.push(Object.assign(spot, { grande: gap > 6 }));
              medianTrees++;
            }
          }
      }
    // Los de las plazas (pueblos-plaza.js): sin la ortofoto eran un potrero pelado.
    if (pueblo) for (const [x, z] of pueblo.arboles) if (inside(x, z) && !overlaps(x, z, 1)) trees.push(Object.assign([x, z], { grande: true }));
    // Árboles mapeados en OSM (sueltos y en hilera, cada 7 m): reemplazan a los estimados de alrededor.
    if (details) {
      const real = [...details.trees];
      for (const { points } of details.rows)
        for (let k = 1; k < points.length; k++) {
          const [a, b] = points[k - 1],
            [c, d] = points[k],
            L = Math.hypot(c - a, d - b);
          for (let t = 0; t < L; t += 7) real.push([a + ((c - a) * t) / L, b + ((d - b) * t) / L]);
        }
      const mapped = real.filter(
        ([x, z]) =>
          inside(x, z) &&
          !overlaps(x, z, 0.4) &&
          !sites.some((site) => site.yardEdge(x, z) < 2),
      );
      if (mapped.length) {
        const near = new Set(mapped.map(([x, z]) => Math.round(x / 7) + "," + Math.round(z / 7)));
        const far = ([x, z]) => {
          const a = Math.round(x / 7),
            b = Math.round(z / 7);
          for (let u = -1; u <= 1; u++)
            for (let v = -1; v <= 1; v++) if (near.has(a + u + "," + (b + v))) return false;
          return true;
        };
        const kept = trees.filter(far);
        trees.length = 0;
        trees.push(...kept, ...mapped);
      }
    }
    const despejados = trees.filter((t) => !enCantero(t[0], t[1]));
    trees.length = 0;
    for (const t of despejados) trees.push(t);
    // El cantero de cada uno. Sólo en la Capital: en el resto la foto corre los árboles y quedaban canteros sin árbol.
    if (capital) canteros(group, trees.filter((t) => t.rumbo).map((t) => [t[0], height(...t) + 0.15, t[1], ...t.rumbo]));
    // Árboles de vereda estimados: se ven enseguida y, si llega la ortofoto, se reemplazan por los
    // medidos (más los de vereda que la foto no muestra).
    // El porte: en bulevares y plazas, añosos (4 a 5,8 m de radio); en la vereda, la edad cambia por cuadra y no árbol por árbol, porque se
    // plantaron juntos. Contra 16 fotos de ciudad las copas ocupaban 13 % de la vista y en la realidad 19 (survey/segcomparar.mjs); lo peor,
    // frente a plazas y ramblas (Rosario 15 contra 42, La Plata 17 contra 36).
    const edadArbol = (x, z) => 0.5 + 0.5 * Math.sin(x / 71 + 2 * Math.sin(z / 193)) * Math.cos(z / 83 + 2 * Math.sin(x / 217));
    const streetTree = (random) => (lugar) => {
      const k = 0.85 + 0.3 * random(),
        [x, z] = lugar,
        r = random();
      return {
        x,
        z,
        estimated: true,
        radius: lugar.grande ? 4 + 1.8 * r : (2.7 + 1.7 * r) * (0.9 + 0.42 * edadArbol(x, z)),
        color: [0.24 * k, 0.31 * k, 0.16 * k],
        forest: 0,
      };
    };
    // Arboleda de acequia (Mendoza, San Juan): los plátanos y moreras plantados junto al cordón se
    // abren sobre la calzada y la cierran como un túnel (foto me2: 46 % de la vista es copa). El
    // detector de copas los corre sólo si mide copa sobre la calle, y en Mendoza mide poca (README,
    // "Copas que cierran la calle"). En las zonas de acequias, todo árbol suelto a menos de 3,5 m del
    // cordón se inclina hacia la calle (0,9 m, unos 10 grados: con 1,6 parecían por caerse en Av. del Libertador, y con 2,8 quedaban a 45, me2b) y su copa
    // es de plátano grande, que con 5,8 m de medio ancho ya cubre media calzada.
    // Lo mismo en las calles de quinta (mapa, tanda 8): los árboles de la banquina y los de adentro que
    // asoman sobre el cerco (hasta 2 m pasando la línea municipal) son grandes (radio de 4,4 a 6 m, unos 12 m
    // de alto) y se inclinan 0,9 m sobre la calle: en la foto de Escobar las copas de los dos lados casi se
    // tocan. Los medidos en la ortofoto también.
    const arch = (list) => {
      list = conArboles(list, hitos, [X, Z, S]); // los de los lugares hechos a mano (hitos.js)
      // Los de un monte o una plaza tupida que dan a la calle van podados como los de vereda (foliage.js): en San Juan las matas
      // colgaban a 1,5 m sobre la calzada.
      for (const t of list)
        if (t.forest > 0.6)
          t.poda = (segments.get(Math.floor(t.x / 32) + "," + Math.floor(t.z / 32)) || []).some((r) => !r.dirt && r[5] !== "track" && closest(t.x, t.z, r).d < r[4] / 2 + t.radius * 1.2);
      if (!copasJuntas && !quintas) return list;
      for (const t of list) {
        if (t.forest > 0.6 || t.lean) continue;
        let best = null;
        for (const r of segments.get(Math.floor(t.x / 32) + "," + Math.floor(t.z / 32)) || []) {
          const q = closest(t.x, t.z, r),
            edge = q.d - r[4] / 2;
          if (copasJuntas) {
            if (!["minor", "tertiary", "secondary", "primary"].includes(r[5]) || r.bridge || r.dirt) continue;
            if (edge > -0.5 && edge < 3.5 && (!best || edge < best.edge)) best = { q, edge, w: r[4], reach: 0.9, radius: 4.8 + 1.1 * (Math.abs(Math.sin(t.x * 0.37 + t.z * 0.71) * 43758.5453) % 1) };
          } else if (r.quinta) {
            const cross = (r[2] - r[0]) * (t.z - r[1]) - (r[3] - r[1]) * (t.x - r[0]);
            if (!r.quinta[cross < 0 ? 0 : 1]) continue;
            const frac = Math.abs(Math.sin(t.x * 0.37 + t.z * 0.71) * 43758.5453) % 1;
            if (edge > -0.5 && edge < lineOffset(r) + 2 && (!best || edge < best.edge))
              best = { q, edge, w: r[4], reach: 0.9, radius: 4.6 + 1.6 * frac };
          }
        }
        if (!best || best.q.d < 0.5) continue;
        const reach = Math.min(best.reach, best.w / 2 - 0.5);
        t.lean = [((best.q.x - t.x) / best.q.d) * reach, ((best.q.z - t.z) / best.q.d) * reach];
        t.radius = Math.max(t.radius, best.radius);
      }
      return list;
    };
    await pause(); // después de: edificios
    const provisional = new T.Group();
    let treeCells = [],
      firstTrees = [];
    if (trees.length) {
      // Ninguno sobre la línea de una defensa: el auto que venía rozándola se clavaba en el tronco.
      firstTrees = arch(trees.filter((t) => !edges.touches(t[0], t[1], 1) && !enAgua(t[0], t[1])).map(streetTree(rand)));
      await relax();
      treeCells = await treesSoft(provisional, firstTrees, height, rand, (x, z) => this.ll(x, z), relax);
      group.add(provisional);
    }
    // La ortofoto toca lo que se arma de acá en adelante (covers, paving, tile): espera a que la tesela esté entera.
    let tileDone;
    const tileReady = new Promise((ok) => (tileDone = ok));
    // Con el bosque de la cobertura y la foto ya en la tesela, en el orden en que lleguen: queda lo que la foto no alcanzó a medir (bosque.js).
    const casarBosque = async (relax) => {
      const q = tile.bosque,
        f = tile.foto;
      if (!q || !f || q.casado) return;
      q.casado = true;
      tile.foto = null;
      const quedan = completan(q.trees, f.trees, claros(f.tono, q.trees, X, Z, S));
      if (quedan.length === q.trees.length) return;
      let azar = (i * 73856093) ^ (j * 19349663);
      const nuevo = new T.Group(),
        random = () => (azar = (1664525 * azar + 1013904223) >>> 0) / 4294967296,
        cells = quedan.length ? await treesSoft(nuevo, quedan, height, random, (x, z) => this.ll(x, z), relax) : [];
      if (group.userData.dead) return destroy(nuevo);
      soltarBosque(tile, destroy);
      if (!quedan.length) return;
      group.add(nuevo);
      this.gate.hold([nuevo], this.compile);
      tile.bosque = { group: nuevo, cells, trees: quedan, casado: true };
      tile.treeCells.push(...cells);
      postGrid(quedan, undefined, tile.treePosts);
    };
    if (ortho) {
      const treeSeed = rand(),
        asked = performance.now();
      ortho
        .analyze(neighborhood?.data || [], roads, S, X, Z, zones.aisles)
        .then(async (result) => {
          await tileReady;
          const { pause, relax } = pauses(true);
          // En zona árida la foto no distingue un cardón de un árbol y decide la cobertura (esMata): si todavía viene en camino, se la espera un rato.
          if (result && SECOS.has(bioma.id)) await Promise.race([tile.cubre, new Promise((ok) => setTimeout(ok, 20000))]);
          if (group.userData.dead) return result?.bitmap?.close();
          if (!result) return;
          const tex = groundTexture(result.bitmap, 8);
          // Se sube (2048 × 2048 con sus mipmaps) en un cuadro propio, antes de lo que viene con la foto.
          (this.renderer || globalThis.__renderer)?.initTexture?.(tex);
          this.sent.set(tex, tex.version);
          await pause();
          if (group.userData.dead) return (tex.dispose(), result.bitmap?.close?.());
          const old = mat.map;
          mat.map = tex;
          mat.color.set(0xffffff);
          if (!old) mat.needsUpdate = true;
          else {
            old.image?.close?.();
            old.dispose();
          }
          photo.value = 1;
          // En el centro porteño quedan: el vuelo es de 2013, con la 9 de Julio en obra, y las plazoletas salían de cemento.
          if (result.empty < 0.15 && !nucleo) {
            destroy(covers);
            group.remove(covers);
          }
          if (typeof document !== "undefined")
            document.getElementById("orthoCredit")?.removeAttribute("hidden");
          neighborhood?.applyOrtho(result.roofs, result.pools);
          const medido = measureSurfaces(roads, result.surfaces, result.roadColors),
            resurfaced = pisoCorrido(cads) || medido;
          // Las que la foto da de tierra (sin surface en OSM) también se angostan. El relieve ya está hecho
          // con r.ancho, que no cambia: la parte plana que sobra queda de banquina.
          if (resurfaced) for (const r of roads) if (dirtWidth(r) && r[4] > dirtWidth(r)) r[4] = dirtWidth(r);
          const shaded = shadeSlabs(roads);
          const sided = applySides(roads, result.sides);
          if (sided && !sinCalle) costadosDeCentro(roads, details?.signals ?? [], (r, s) => (neighborhood ? ((r.pegada ||= [])[s < 0 ? 0 : 1] ??= pegada(r, s)) : [0, 0]));
          // Pasto junto al cordón medido en la foto (0-100 %, 255 sin dato), por lado.
          if (result.verges?.length === roads.length * 2)
            roads.forEach((r, n) => {
              const a = result.verges[2 * n],
                b = result.verges[2 * n + 1];
              r.verge = [a === 255 ? null : a, b === 255 ? null : b];
              const c = result.pales?.[2 * n],
                d = result.pales?.[2 * n + 1];
              r.pale = [c == null || c === 255 ? null : c, d == null || d === 255 ? null : d];
            });
          veredas();
          // Veredas, postes y cercos del barrio se rearman con los costados medidos.
          // Copas medidas para los frentes de quinta (barrio.js): con copas sobre la línea municipal el cerco
          // vivo sale más alto y más seguido.
          const canopied = quintas > 0 && !!tile.barrio && result.trees?.length > 0;
          if (canopied) tile.barrio.canopies(result.trees);
          // Con calles de tierra nuevas (o angostadas) también: la zanja y los postes de madera van con r.dirt.
          if (sided || canopied || resurfaced) tile.barrio?.invalidate();
          // También si hay cantero de autopista medido: con él se elige New Jersey o defensa.
          const medians = roads.some((r) => r.island && r[5] === "motorway" && r.verge?.some((v) => v != null));
          // Las calzadas se rearman en otro cuadro (con la foto ya puesta) y se cambian de una vez:
          // la foto, las calzadas y los árboles juntos eran un tirón de 1 a 2 s.
          if (resurfaced || shaded || sided || medians) {
            await pause();
            if (group.userData.dead) return;
            const B = roadBatches();
            relief.fijar();
            parejarRamas();
            await pave(false, B);
            relief.fijar(false);
            pavimento = B.pavimento;
            if (group.userData.dead) return;
            const fresh = new T.Group();
            await addRoads(B, fresh, relax);
            if (group.userData.dead) return destroy(fresh);
            destroy(paving);
            paving = fresh;
            tile.ground = B.curbs.ground;
            tile.defensas = [...empalmar(edges, B.defensas), costa]; // costa: al llegar la foto se perdían el murallón y los muros
            group.add(paving);
          }
          await pause();
          if (group.userData.dead) return;
          let state = Math.floor(treeSeed * 4294967296) >>> 0;
          const random = () =>
            (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
          // Por qué se descarta cada copa medida (para las pruebas: tile.ortho.dropped).
          const dropped = { road: 0, district: 0, other: 0, mata: 0 };
          const delCampo = await agro;
          if (group.userData.dead) return;
          const keep = result.trees.filter((t) => {
            if (capital || t.x < X || t.x >= X + S || t.z < Z || t.z >= Z + S) return false;
            const why = overlaps(t.x, t.z, 0.6) || edges.touches(t.x, t.z, 1) || enCantero(t.x, t.z)
              ? "road"
              : this.district.covers(t.x, t.z)
                ? "district"
                : sites.some((site) => site.yardEdge(t.x, t.z) < 3) || enAgua(t.x, t.z) || enPredio(delCampo, t.x, t.z)
                  ? "other"
                  : tile.cover && !nearHouse(t.x, t.z) && esMata((x, z) => coverAt(tile.cover, X, Z, S, x, z), bioma.id, t.x, t.z)
                    ? "mata"
                    : null;
            if (why) dropped[why]++;
            else if (bioma.copasFoto != null && Math.abs(Math.sin(t.x * 12.99 + t.z * 78.23) * 43758.55) % 1 > bioma.copasFoto) return false;
            return !why;
          });
          // En las sierras, lejos de las casas, lo que hay es molle, coco y espinillo de 3 a 6 m: con la mezcla de vereda
          // (plátanos y fresnos de 12 m) la RP 34 parecía un bulevar.
          if (bioma.id === "serrano" || bioma.id === "pastizal")
            for (const t of keep)
              if (!nearHouse(t.x, t.z)) {
                t.species = pick(bioma.arboles, random());
                t.radius = Math.min(t.radius, bioma.copa[1]);
              }
          // La foto puede ser de invierno: los árboles de vereda de hoja caduca no se ven. Se
          // completan con los estimados donde no se midió ninguna copa cerca.
          const near = new Set(
            keep.map((t) => Math.round(t.x / 6) + "," + Math.round(t.z / 6)),
          );
          const seen = ([x, z]) => {
            const a = Math.round(x / 6),
              b = Math.round(z / 6);
            for (let u = -1; u <= 1; u++)
              for (let v = -1; v <= 1; v++)
                if (near.has(a + u + "," + (b + v))) return true;
            return false;
          };
          // No alcanza con que en todo un frente no se vea ninguna copa para sacar los estimados: en
          // Juan Manuel Estrada (foto s8) hay plátanos pelados cada 8 m en cuadras donde el vuelo de
          // invierno no ve ninguno (ver README, "Cuadras sin árboles").
          const missing = trees.filter((t) => !seen(t) && !enAgua(t[0], t[1]) && !overlaps(t[0], t[1], 0.3));
          await relax();
          const all = arch([...keep, ...missing.map(streetTree(random))]);
          await relax();
          // Se arman aparte y se cambian juntos: mientras, siguen los estimados.
          const grown = new T.Group(),
            newCells = await treesSoft(grown, all, height, random, (x, z) => this.ll(x, z), relax);
          if (group.userData.dead) return destroy(grown);
          destroy(provisional);
          if (newCells.length) group.add(...grown.children);
          tile.foto = { trees: keep, tono: result.tono };
          tile.treeCells = [...newCells, ...(tile.bosque?.cells || [])];
          tile.trees = all;
          tile.treePosts = postGrid(all);
          if (tile.bosque) postGrid(tile.bosque.trees, undefined, tile.treePosts);
          await casarBosque(relax);
          if (group.userData.dead) return;
          tile.ortho = {
            trees: keep.length,
            dropped,
            street: missing.length,
            estimated: trees.length,
            pools: result.pools.length,
            empty: result.empty,
            balance: result.balance,
            grassGain: result.grassGain,
            shares: result.shares,
            bands: result.bands,
            ms: Math.round(performance.now() - asked),
            timing: result.timing,
            dirt: roads.filter((r) => r.dirt).length,
            concrete: roads.filter((r) => r.concrete).length,
            roads: roads.length,
            // Costados medidos en la foto: [vereda, pasto, tierra].
            sides: [1, 2, 3].map(
              (v) => roads.reduce((n, r) => n + (r.sides?.[0] === v) + (r.sides?.[1] === v), 0),
            ),
            // Tramos con superficie en OSM y su color medido: la verdad para ajustar la clasificación.
            labeled: roads
              .filter((r) => r.surface && r.color)
              .map((r) => [r.surface, r[5], r[4], ...r.color]),
            measured: roads
              .filter((r) => r.color)
              .map((r) => [r[5], ...r.color]),
            // Tramos con hormigón, adoquín o asfalto etiquetado en OSM (archivo de osm-details.js).
            paved: roads
              .filter((r) => r.paving && r.color)
              .map((r) => [r.paving, r[5], r[4], ...r.color]),
            furniture: tile.furniture,
            // Algunos carteles de nombre [lat, lon], para ir a mirarlos.
            signs: nameSigns.slice(0, 300).map(([x, z]) => this.ll(x, z)),
            // Un tramo de hormigón de ejemplo [lat, lon, rumbo], para ir a mirarlo.
            sample: ((r) =>
              r && [
                ...this.ll((r[0] + r[2]) / 2, (r[1] + r[3]) / 2),
                Math.round(
                  ((Math.atan2(r[2] - r[0], -(r[3] - r[1])) * 180) / Math.PI + 360) % 360,
                ),
              ])(roads.find((r) => r.concrete && Math.hypot(r[2] - r[0], r[3] - r[1]) > 60)),
          };
          // Para las pruebas de navegador (ortho-check.mjs).
          (globalThis.orthoStats ||= []).push({ i, j, ...tile.ortho });
          // La imagen que quedó en el piso, para bajarla desde una prueba (survey/piso.mjs).
          if (globalThis.keepOrtho) (globalThis.orthoImages ||= []).push({ i, j, bitmap: result.bitmap });
          // Para mirar qué se midió en los costados de las calles cerca de un punto (consola).
          // `sidesAt(lat, lon)` busca en las teselas del mundo actual. Antes era un arreglo global de
          // funciones armadas acá adentro: cada una retenía todo el armado de su tesela y el World, y
          // ningún mundo viejo se liberaba (550 MB por viaje; rendimiento, README "Rendimiento").
          // (`bind` y no una flecha: la flecha también retendría el armado).
          tile.sidesAt = sidesNear(roads, this.ll.bind(this));
          globalThis.sidesAt ??= sidesOfWorld;
        })
        .catch((e) => console.warn(e));
    }
    await pause(); // después de: árboles
    if (huecos.lista.length) {
      // El suelo dibujado se abre en las rampas de los bajo nivel.
      const g = land.geometry,
        m = g.index && huecos.malla(g.index.array, Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize]])));
      if (m) {
        for (const [k, [d, n]] of Object.entries(m.atributos)) g.setAttribute(k, new T.BufferAttribute(d, n));
        g.setIndex(new T.BufferAttribute(m.index, 1));
      }
      await relax();
      for (const b of [grass, balasto, cover, firstRoads.verges, firstRoads.zanja]) huecos.lote(b);
      await relax();
    }
    await stepped(partirSueloPasos(land, { X, Z, S }), pause); // con los vértices definitivos: de acá en más nadie la cambia
    await relax();
    await grass.addSoft(group, roadMat, 1, relax);
    await faldas.addSoft(group, aeroMat.verde, ORDEN.manto, relax);
    await balasto.addSoft(group, tierraMat, ORDEN.tierra, relax);
    const covers = new T.Group();
    await cover.addSoft(covers, coverMat, ORDEN.manto, relax);
    group.add(covers);
    adjacent.add(group, backdrop);
    await relax();
    let paving = new T.Group();
    await addRoads(firstRoads, paving, relax);
    group.add(paving);
    if (bus) await stepped(dibujarBus(bus, group, lines), pause);
    await lines.addSoft(group, pavement, 3, relax);
    if (pista) {
      const lotes = { verde: new Batch(), suelo: new Batch(), pintura: new Batch(), solido: new Batch() };
      await stepped(pasosPista(pista, height, { X, Z, S }, lotes), pause);
      await lotes.verde.addSoft(group, roadMat, 1, relax);
      await lotes.suelo.addSoft(group, roadMat, 2, relax);
      await lotes.pintura.addSoft(group, pavement, 3, relax);
      await lotes.solido.addSoft(group, flat, 0, relax);
    }
    const lucesAero = [];
    if (aero) {
      const { dibujarAeropuerto } = await import("../aeropuertos/aeropuerto-dibujo.js"),
        calle = (x, z, m = 1.8, puentes = false) => (segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).find((r) => (puentes || !r.bridge) && closest(x, z, r).d < r[4] / 2 + m),
        // La geometría va en coordenadas del mundo: `cull` mira el centro de su esfera.
        pone = (m) => {
          m.updateMatrix();
          m.geometry.applyMatrix4(m.matrix);
          m.geometry.computeBoundingSphere();
          m.position.set(0, 0, 0);
          m.rotation.set(0, 0, 0);
          if (m.userData.cartel) m.material.userData.local = true;
          m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
          m.updateMatrix();
          group.add(m);
        };
      // La calzada más alta en (x, z), viaductos incluidos.
      calle.alto = (x, z) => Math.max(...(segments.get(Math.floor(x / 32) + "," + Math.floor(z / 32)) || []).map((r) => (closest(x, z, r).d < r[4] / 2 + 1 ? height(x, z) + deckAt(r, x, z) : -Infinity)));
      for (const a of aero.lista) {
        const lotes = { vereda: new Batch(), verde: new Batch(), suelo: new Batch(), pintura: new Batch() };
        await stepped(pasosAeropuerto(a, height, { X, Z, S }, lotes, calle), pause);
        await lotes.vereda.addSoft(group, aeroMat.vereda, 1, relax);
        await lotes.verde.addSoft(group, aeroMat.verde, ORDEN.manto, relax);
        await lotes.suelo.addSoft(group, aeroMat.suelo, 2, relax);
        await lotes.pintura.addSoft(group, aeroMat.pintura, 3, relax);
        const { value } = await stepped(dibujarAeropuerto(a, { X, Z, S, clave: i + "," + j, alto: height, calle, pone }), pause);
        lucesAero.push(...value.lamparas);
      }
    }
    // Muros de contención y defensas del lado del vacío en las rutas de montaña (muros.js).
    // Guardarraíles, prevención, chevrones y delineadores de las rutas de campo (rutas-detalle.js).
    try {
      await stepped(rutasDetalle({ cadenas: rutasRelevadas, suelo: drawn ?? height, inside, agua: enAgua, bioma: bioma.id, seed: i * 7919 + j * 104729, material: flat, defensas: costa, group, ventas: costados.filter((s) => s.vende),
        libre: (x, z, pad) => !overlaps(x, z, pad) && !inHouse(x, z) && !sites.some((s) => Math.abs(x - s.x) < 160 && Math.abs(z - s.z) < 160 && s.yardEdge(x, z) < 1),
        tapado: (x, z) => { const cerca = []; roadsideTile?.obstacles(x, z, 5, cerca); return cerca.length > 0; } }), pause);
    } catch (e) {
      console.warn(e);
    }
    let piedras = null;
    if (desnivel > 40) {
      const muro = new Batch();
      const { value: muros } = await stepped(murosSteps({ roads, height, suelo: drawn ?? height, inside, libre: (x, z, pad) => !overlaps(x, z, pad) && !inHouse(x, z),
        muro, metal: solid, defensas: costa, metalica: !rutasRelevadas, tipo: tipoDeMuro(bioma.id), color: mixHex(bioma.roca ?? bioma.tierra ?? 0x8c7358, 0x9a978f, 0.5) }), pause);
      // Afloramientos, derrumbes, mallas, cunetas y vados (montana-plan.js, montana-vista.js).
      const { value } = await stepped(montanaDeTesela({ X, Z, S, i, j, roads, height, suelo: drawn, relief, bioma, img, group, muros, muro,
        color: mixHex(bioma.roca ?? bioma.tierra ?? 0x8c7358, 0x9a978f, 0.5), libre: (x, z, pad) => !overlaps(x, z, pad) && !inHouse(x, z) }), pause);
      piedras = value;
      await muro.addSoft(group, muroMat, 0, relax);
    }
    await walls.addSoft(group, facade, 0, relax);
    await solid.addSoft(group, flat, 0, relax);
    focos.sodio.add(group, lampGlass(), 0);
    focos.led.add(group, lampGlassLed(), 0);
    // Motos frente a los kioscos (agente "motos": plaza.js `kiosks` da los lugares). La geometría es
    // compartida por todas las motos: `destroy` no la libera (userData.shared). `cull` las apaga a más
    // de 90 m, como barrio.js `lod` (userData.cull/far). Chocan como dos postes de 0,35 m (trompa y
    // cola, a ±0,45 m): la cápsula de 1,2 m de las de barrio.js.
    // Las que caían en la calzada de al lado (la vereda de Diagonal Norte sobre la rama de la 9 de Julio), no.
    if (kioskSpots.motos) kioskSpots.motos = kioskSpots.motos.filter(({ P }) => !overlaps(P[0], P[2], 0.5));
    for (const m of parkedMotos(kioskSpots.motos ?? [])) {
      m.userData.shared = m.userData.parked = m.userData.cull = true;
      m.userData.far = 90;
      group.add(m);
    }
    const motoPosts = (kioskSpots.motos ?? []).filter((m) => m.drawn).flatMap(({ P, fx, fz }) => {
      const l = Math.hypot(fx, fz) || 1;
      return [-0.45, 0.45].map((s) => [P[0] + (fx / l) * s, P[2] + (fz / l) * s]);
    });
    // Las cabinas, el techo y las barreras (peaje-dibujo.js).
    const tolls = playas;
    for (const t of tolls) t.model = buildToll(t, group, height(t.x, t.z), height);
    const tile = {
      tolls,
      bus,
      i,
      j,
      mx,
      mz,
      ground: firstRoads.curbs.ground,
      furniture: {
        ...furniture?.counts,
        ...props.counts,
        names: nameSigns.length,
        plazas: plazaCount,
        kiosks: kioskSpots.length,
        gates: gateSpots.length,
        gated: closed.rings.length,
        gatedWall: closed.pieces.length,
        newsstands: newsSpots.length,
        medianTrees,
        privateRoads: roads.filter((r) => r.private).length,
        ...railStats,
      },
      signals: furniture?.signals || [],
      // Dónde quedaron las heladeras de los kioscos y las garitas (plaza.js), para pararse a mirarlas.
      spots: { kiosks: kioskSpots, gates: gateSpots, walls: closed.pieces, news: newsSpots, shelters: props.shelters || [] },
      lights: furniture?.update,
      bumps: props.bumps,
      pozos,
      polvo: (({ r, g, b }) => [r, g, b])(new T.Color(dirtColor)),
      lamps: conFaroles(bus?.estaciones.length || roadsideTile?.lamps.length || tolls.length || focos.luces.length || lucesAero.length ? [...(props.lamps || []), ...(bus?.estaciones || []).flatMap((e) => e.lamparas || []), ...lucesAero, ...focos.luces, ...(roadsideTile?.lamps || []), ...tolls.flatMap((t) => t.luces)] : props.lamps, hitos, height, [X, Z, S]),
      // Paradas de colectivo del mapa base [[x, z]] (city.js: los colectivos paran ahí).
      busStops: [...busStops, ...costados.filter((s) => s.costado === "parada").map((s) => s.point(0, s.ad))],
      costados,
      drawn, // altura del suelo que se ve (animales.js)
      // Las plazas [[x, z], ...] (gente.js: gente que pasea).
      verdes: [...verdes, ...plazaRings].map((ring) => ({ ring, box: cajaDe(ring) })),
      pavimento, // lo que se dibujó como calle, para saber qué pisa el auto
      plazas: plazaRings,
      // Columnas de luz (0,12 m), postes de semáforos y carteles y postes con el nombre de la
      // calle (0,07 m): chocan (World.obstacles).
      posts: postGrid(furniture?.posts || [], 0.07, postGrid(nameSigns, 0.07, postGrid(props.poles || [], 0.12, postGrid(motoPosts, 0.35, postGrid(bus?.postes || [], 0.06, piedras?.postes))))),
      treePosts: postGrid(firstTrees),
      defensas: [...empalmar(edges, firstRoads.defensas), costa],
      paved: details && {
        concrete: roads.filter((r) => r.paving === PAVING.concrete).length,
        sett: roads.filter((r) => r.paving === PAVING.sett).length,
      },
      neighborhood,
      roadside: roadsideTile,
      barrio:
        (packed || gba || overture || roads.length > 420) && !capital
          ? new Barrio(
              group,
              roads,
              height,
              overlaps,
              sites,
              Batch,
              neighborhood,
              (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
            )
          : capital && popular
            ? // La Capital arma sus veredas acá; las calles de adentro de sus villas, con barrio.js (villaStreet).
              new Barrio(group, roads.filter((r) => enVilla(popular, r)), height, overlaps, sites, Batch, neighborhood || villera, inside)
            : null,
      stations,
      group,
      roads,
      roundabouts,
      outlines,
      overture: !!overture,
      gba: !!gba,
      segments,
      cells,
      height,
      satellite: !!img,
      relief: !!dem,
      terrain: relief,
      X,
      Z,
      cover: null,
    };
    // Cobertura del suelo (cobertura.js): llega aparte y no frena la carga.
    tile.treeCells = treeCells;
    // Si el servidor de WorldCover falla o tarda, se insiste mientras la tesela viva (cobertura.js).
    const cubre = pideCover(i, j, { vivo: () => !group.userData.dead });
    tile.cubre = cubre;
    cubre
      .then(async (c) => {
        tile.cover = c;
        if (c && !group.userData.dead) vegeta.value = texturaVegeta(c, X, Z, S, nucleo && mascaraVerde([...verdes, ...plazaRings], X, Z, S, this.district.root.position.x, this.district.root.position.z));
        // Lo que crece y lo que hay en el campo según el bioma y la cobertura (campo.js), en otro cuadro.
        await breathe();
        // Bosques de OSM (landcover wood: subclass forest = landuse=forest, las plantaciones) y viñedos
        // (farmland/vineyard: WorldCover casi nunca los da como cultivo en Cuyo).
        const forests = [];
        each("landcover", (p, r, type) => {
          if (type === 3 && (p.class === "wood" || p.subclass === "vineyard")) forests.push({ sub: p.subclass, rings: r });
        });
        if (c && !group.userData.dead) {
          const senderos = [];
          each("transportation", (p, r, type) => type === 2 && p.class === "path" && !p.brunnel && senderos.push(...r));
          const before = new Set(group.children);
          // Sin matas ni arbustos en el agua ni en la arena: el satélite (10 m) mezcla la orilla con lo de al lado.
          const seco = tile.cover;
          const salada = sal.value && img ? salDeFoto(img) : null; // ni en un salar (agua-salar.js)
          if ((relief.agua || salada || relief.streams.length) && seco?.classes) {
            const classes = seco.classes.slice(),
              paso = seco.n / 256;
            for (let v = 0; v < 256; v++)
              for (let u = 0; u < 256; u++) {
                const x = X + ((u + 0.5) * S) / 256,
                  z = Z + ((v + 0.5) * S) / 256;
                if (salada?.[v * 256 + u] || enAgua(x, z) || relief.agua?.pinta(x, z)[0] > 0.5 || (relief.pedregal && relief.enRio(x, z)?.borde > -1)) for (let k = 0; k < paso; k++) classes.fill(80, (v * paso + k) * seco.n + u * paso, (v * paso + k) * seco.n + (u + 1) * paso); // el bloque entero: el pasto de Ultra lo mira todo
              }
            tile.cover = tile.marcada = { ...seco, classes }; // marcada queda: el pasto de Ultra la mira después (cine-pasto.js)
          }
          await rural(tile, { suelo: (x, z) => { const y = drawn?.(x, z); return Number.isFinite(y) ? y : height(x, z) - 0.16; }, vias: rails, casas: neighborhood?.data, capital,
            // Una plaza no se siembra: en los oasis de riego todo árbol del satélite pasa por frutal, y la Independencia de Mendoza era un olivar.
            ocupado: [...zones.taken.filter((q) => !/farm|orchard|vineyard|meadow|greenhouse|allot/.test(q.clase)), ...plazaRings.map((ring) => ({ ring }))], datos: await agro, sites, i, j, X, Z, S, ll: (x, z) => this.ll(x, z), height, roads, segments, bioma, forests, sat: img, cantero: enCantero, piso: pisos({ senderos, plazas: plazaRings }),
            // Fuera de la Capital los árboles van aunque haya vuelo del IGN: si la foto no llega, el bosque quedaba pelado.
            ortho: !!ortho && (capital || nucleo), foto: !!ortho && !(capital || nucleo), casa: ortho && neighborhood ? nearHouse : null, techo: tile.barrio && ((x, z) => tile.barrio.propia(x, z)) }, breathe);
          if (group.userData.dead) return;
          tile.cover = seco;
          this.gate.hold(group.children.filter((o) => !before.has(o)), this.compile);
          await casarBosque(breathe);
        }
      })
      .catch((e) => console.warn("campo", e));
    if (pueblo) tile.pueblo = pueblo.montar({ group, suelo: (x, z) => { const y = drawn?.(x, z); return Number.isFinite(y) ? y : height(x, z) - 0.16; }, manto: (x, z) => height(x, z) - 0.045, casas: neighborhood?.data, calles: roads });
    if (tile.barrio) {
      tile.barrio.acequias = acequias;
      tile.barrio.villa = popular;
      tile.barrio.containers = containerZone(...this.ll(X + S / 2, Z + S / 2));
      tile.barrio.taken = zones.taken;
      tile.barrio.plazas = plazaRings.map((ring) => ({ ring, box: cajaDe(ring) }));
      tile.barrio.city = city;
      // Barrios cerrados: el paredón perimetral (por celda) y los anillos (sin cercos de casa adentro).
      tile.barrio.gated = closed.rings;
      tile.barrio.vias = rails;
      tile.pasos = railStats.pasos; // paso-nivel.js
      // Una foto cambió los pisos de una casa (panorama.js): la reja de ese lote depende de eso (shopLot).
      if (neighborhood) neighborhood.onStorey = (h) => tile.barrio.invalidate(h.x, h.z);
      if (urbano) tile.barrio.urbanidad = urbano; // veredas de a poco en el borde del pueblo (borde.js)
      tile.barrio.walls(closed.pieces);
      tile.barrio.ll = (x, z) => this.ll(x, z); // estilos regionales (barrio.js)
    }
    if (urbanTile || popular) {
      const pasillos = [];
      if (popular) each("transportation", (p, r, type) => type === 2 && p.class === "path" && !p.brunnel && pasillos.push(...r));
      tile.vivo = new Vivo({ group, roads, height, overlaps, casas: neighborhood, propias: villera, popular, cerrados: closed.rings, rieles: rails, pasillos, taken: zones.taken, owns: inside, ll: (x, z) => this.ll(x, z), calle: roadMat });
      tile.vivo.tile = tile;
      tile.vivo.edificio = (x, z) => this.district.hit(x, z);
    }
    tileDone();
    return tile;
  }
}
