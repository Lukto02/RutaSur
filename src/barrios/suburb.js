import { panos } from "./panos.js";
import { sinLote } from "../mapa/footprint.js";
import { detailHouse, isCovered } from "./frontage.js";
import { FRONTS, frontParts } from "./frentes.js";
import { weathered } from "./walls.js";
import { marcar, mirarClima } from "./desgaste.js";
import { Anotador, CARTEL, CORTINA, PORTON, VIDRIERA, Vidriera, derrame } from "./vidrios.js";
import { nightUniforms } from "../cielo/daylight.js";
import * as T from "three";
import earcut from "earcut";
import { closest } from "../fisica/physics.js";
import { deckAt } from "../calles/rasante.js";
import { cunaEn } from "../calles/bocina.js";
import { dibujo } from "../graficos/graficos.js";
import { gbaHeight, heightCurve, houseCut, lowCurve } from "../mapa/alturas.js";
import { BRANDS } from "./forecourt.js";
// Casas de los barrios populares del RENABAP (agente conurbano): las arma villa.js.
import { VillaParts, villaHouse } from "./villa.js";
// Estilos regionales (agente regiones): color, techo, frente, material y piezas según la región.
import { regional, lookFor, planes, chaletRoof } from "./regional.js";
// Planta baja, lotes, colores de torre y retiros de los frentes (tanda 12) y su dibujo.
import { armarLote, barrotes } from "./lotes.js"; // lotes sin edificio (linea.js): tapia, playón, obra y reja
import { parkedLod, parkedMeshes } from "../vehiculos/models.js";
import { pickColor, pickKind } from "../vehiculos/vehicles.js";
import { dibujo as cuantoDibujo } from "../graficos/graficos.js";
import { caras } from "../terreno/contencion.js";
import { CARTELES, LOCALES, colorTorre, enLadera, ladrilloVisto, lotes, pisadas, pisosBajos, plantaBaja, rellenoPB, retiro, techoPB, vanosDeBalcon } from "./cuadra.js";
import { pintarCarteles, pintarLocales } from "./locales.js";
import { REGION_STRIPS, regionalWalls, regionalWall, regionalPieces, chimenea, tejado, isTeja, tejaColor, moldurasCerca, chapaColor } from "./regional-piezas.js";
import { techoPara, faldones, mediaAgua, chapaMedida, cubiertaDe } from "./techos.js"; // qué techo lleva según el censo y la región
import { AULAS, FRANJAS, ROTULO, ROTULOS, SIN_SOMBRA, conBalcones, franjaAlta, franjaCiega, pintarFachada, tinteCortina } from "./fachadas.js";
import { AVENIDA, eje, sinComercios } from "./eje.js"; // la avenida comercial
import { tapada } from "./vecinas.js"; // el borde entre teselas
import { armarMuelle } from "./muelles.js"; // edificios sobre el agua
import { conductos, losaColor, sobreTecho } from "./azoteas.js"; // lo que se ve de un techo plano
import { colorDeNave, glorietaDePlaza, hiper, institucional, nave, naveDeCerca } from "./naves.js"; // galpones, hipermercados, escuelas y hospitales
export function readHouses(bytes, ox, oz, size) {
  const houses = [],
    view = new DataView(bytes);
  for (let p = 0; p < bytes.byteLength;) {
    const corners = view.getUint8(p++),
      raw = view.getUint8(p++) / 5,
      h = gbaHeight(raw);
    const vertices = [];
    let x = 0,
      z = 0;
    for (let i = 0; i < corners; i++) {
      const a = ox + (view.getInt16(p, true) * size) / 24576,
        b = oz + (view.getInt16(p + 2, true) * size) / 24576;
      vertices.push([a, b]);
      p += 4;
      x += a;
      z += b;
    }
    houses.push({ vertices, h, raw, x: x / corners, z: z / corners });
  }
  return houses;
}

// Franjas del atlas de paredes: 0-5 frentes de casa, 6 piso alto, 7 portones de galpón, 8 y 9
// costados y fondos, 10 y 11 locales (vidriera, persianas metálicas), 12 piso de departamentos con
// puertas-ventana a los balcones, 13 muro cortina de vidrio, 14 fábrica de ladrillo, 15 a 18 más plantas
// bajas (LOCALES de cuadra.js, de a medio módulo), 19 carteles de los locales.
// 20 a 29: medianeras, más frentes de edificio, galpones, escuelas y sus rótulos (fachadas.js).
const WALL_STRIPS = FRANJAS;
// Con `ultra` (un Anotador, vidrios.js) lo dibuja a la mitad y apunta las aberturas, para el relieve y los vidrios de Ultra. Sin él, sólo
// marca dónde hay vidrio (Vidriera).
function siding(ultra) {
  const rec = ultra || new Vidriera(1024, 256 * WALL_STRIPS);
  // Each strip is a distinct residential elevation. UVs on industrial bays use the roller door strip.
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256 * WALL_STRIPS;
  if (ultra) (c.width /= 2), (c.height /= 2);
  const g = c.getContext("2d");
  if (ultra) g.scale(0.5, 0.5);
  let hecho = false;
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
    if (!hecho) rec.tapa(x, y, w, h, color);
  };
  function windowAt(x, y, w, h) {
    rect(x - 6, y - 6, w + 12, h + 12, "#eee8de");
    rect(x, y, w, h, "#192329");
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, "#6e808a");
    grad.addColorStop(0.7, "#33424c");
    grad.addColorStop(1, "#1c2425");
    rect(x + 4, y + 4, w - 8, h - 8, grad);
    rec?.hueco(x, y, w, h);
    rec?.vidrio(x + 4, y + 4, w - 8, h - 8);
    rect(x + 4, y + 4, w - 8, 10, "#0c111755");
    rect(x + 4, y + 4, 9, h - 8, "#17191a66");
    rect(x - 9, y + h + 11, w + 24, 8, "#473c3566");
    rect(x + w / 2 - 3, y, 6, h, "#c6c4bb");
    rect(x - 12, y + h + 3, w + 24, 8, "#ded8cc");
    for (let i = 0; i < 4; i++) rect(x, y + 6 * i, w, 4, "#aaa99f");
  }
  for (let i = 0; i < WALL_STRIPS; i++) {
    const y = i * 256;
    rect(0, y, 1024, 256, "#fff");
    // Los frentes 2 y 5 traían ladrillo pintado: teñido con el color de la casa daba un naranja rojizo que
    // no existe, y sólo en la planta baja. El ladrillo visto lo decide ladrilloVisto para toda la casa.
    rect(0, y, 1024, 10, "#aaa59c");
    rect(0, y + 235, 1024, 21, "#98948c");
    // 8 y 9: costado o fondo, liso o con una ventana chica alta (baño, cocina).
    if (i === 8 || i === 9) {
      if (i === 9) windowAt(452, y + 64, 104, 78);
      continue;
    }
    if (i === 10 || i === 11 || (i >= 15 && i <= 18)) {
      pintarLocales(g, i, y, rec);
      continue;
    }
    if (i === CARTELES) {
      pintarCarteles(g, y, rec);
      continue;
    }
    if (pintarFachada(g, i, y, rect, windowAt, rec)) continue;
    if (i === 12) {
      // Tres puertas-ventana de piso a techo por módulo (las de los balcones), con la persiana de
      // enrollar a distintas alturas, como en las torres de Córdoba (co1) o Rosario.
      for (const [q, x] of [70, 400, 730].entries()) {
        const w = 220,
          top = y + 34,
          H = 196;
        rect(x - 8, top - 8, w + 16, H + 8, "#e4ded3");
        const glass = g.createLinearGradient(0, top, 0, top + H);
        glass.addColorStop(0, "#7d929d");
        glass.addColorStop(0.6, "#3b4b55");
        glass.addColorStop(1, "#283238");
        rect(x, top, w, H, glass);
        rec?.hueco(x, top, w, H);
        rec?.vidrio(x, top, w, H);
        rect(x + w / 2 - 3, top, 6, H, "#c9c7bf");
        rect(x, top + H * 0.62, w, 5, "#c9c7bf");
        const blind = [0.2, 0.55, 0.05][(q + Math.floor(x / 7)) % 3] * H;
        rect(x, top, w, blind, "#b9b3a6");
        for (let k = 0; k < blind / 7; k++) rect(x, top + k * 7, w, 2, "#9f998d");
        rect(x - 8, top - 14, w + 16, 6, "#cfc8bb");
      }
      continue;
    }
    if (i === 14) {
      // Fábrica vieja de ladrillo a la vista: tres ventanales altos de perfil de hierro por módulo,
      // con dintel de hormigón y alféizar (San Isidro, si1). Sin zócalo revocado: el ladrillo llega
      // al piso.
      for (let j = 0; j < 25; j++)
        for (let k = 0; k < 31; k++)
          rect(k * 35 - (j % 2) * 17, y + j * 10, 33, 9, (k + j) % 3 ? "#a3533c" : "#8e4632");
      for (const x of [90, 430, 770]) {
        rect(x - 10, y + 26, 184, 14, "#b9b2a6");
        rect(x, y + 40, 164, 150, "#20282c");
        rec?.hueco(x, y + 40, 164, 150);
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 5; b++) {
            const tone = (a * 7 + b * 3) % 5 ? "#56656c" : "#7b8a90";
            rect(x + 4 + a * 40, y + 44 + b * 29, 36, 26, tone);
            rec?.vidrio(x + 4 + a * 40, y + 44 + b * 29, 36, 26);
          }
        rect(x - 8, y + 190, 180, 10, "#b9b2a6");
      }
      continue;
    }
    if (i === 13) {
      // Muro cortina: paños de vidrio reflejado entre perfiles de aluminio, una línea por losa.
      const sky = g.createLinearGradient(0, y, 0, y + 256);
      sky.addColorStop(0, "#9fb7c6");
      sky.addColorStop(0.45, "#5e7d92");
      sky.addColorStop(1, "#38505f");
      rect(0, y, 1024, 256, sky);
      rec?.hueco(0, y + 10, 1024, 188, CORTINA);
      rec?.vidrio(0, y + 10, 1024, 188);
      for (let k = 0; k < 14; k++) {
        const x = (k * 1024) / 8 + 30;
        rect(x - 20, y + 20 + (k % 3) * 30, 70, 120, "#ffffff10");
      }
      for (let x = 0; x <= 1024; x += 128) rect(x - 4, y, 8, 256, "#a7aeb1");
      rect(0, y, 1024, 10, "#8d9599");
      rect(0, y + 200, 1024, 56, "#4b5a62");
      rect(0, y + 198, 1024, 6, "#a7aeb1");
      continue;
    }
    if (i === 7) {
      for (let j = 0; j < 3; j++) {
        rect(12 + j * 340, y + 28, 322, 226, "#41454a");
        rec?.hueco(12 + j * 340, y + 28, 322, 226, PORTON);
        for (let k = 0; k < 30; k++)
          rect(19 + j * 340, y + 36 + k * 7, 308, 6, "#aaaaa6");
      }
      continue;
    }
    if (i === 6) {
      for (const x of [70, 323, 580, 819]) windowAt(x, y + 57, 142, 122);
      continue;
    }
    const F = FRONTS[i];
    if (F.gate) {
      const [g0, g1] = F.gate;
      rect(g0, y + 52, g1 - g0, 204, "#372f29");
      rec?.hueco(g0, y + 52, g1 - g0, 204, PORTON);
      for (let j = 0; j < 19; j++)
        rect(g0 + 6, y + 58 + j * 10, g1 - g0 - 12, 8, i === 0 ? "#655041" : "#848682");
    }
    if (F.open) {
      // Cochera abierta: el hueco a la sombra, con el fondo y el piso apenas visibles.
      const [o0, o1] = F.open;
      const dark = g.createLinearGradient(0, y + 52, 0, y + 256);
      dark.addColorStop(0, "#1c1a18");
      dark.addColorStop(0.8, "#3a3631");
      dark.addColorStop(1, "#6d675d");
      rect(o0, y + 52, o1 - o0, 204, dark);
      rect(o0 + 30, y + 150, o1 - o0 - 60, 60, "#2b2f33");
    }
    const D = F.door;
    rect(D, y + 54, 90, 202, "#332e2a");
    rec?.hueco(D, y + 54, 90, 202, PORTON);
    rect(D + 6, y + 60, 78, 196, i === 2 ? "#5b3f2c" : "#725d50");
    rect(D + 15, y + 73, 58, 94, "#354551");
    rec.hoja?.(D + 15, y + 73, 58, 94);
    rect(D + 70, y + 165, 8, 6, "#ddd3b4");
    for (const [wx, wy, ww, wh, blind] of F.win) {
      windowAt(wx, y + wy, ww, wh);
      if (blind === 1) {
        // Persiana de enrollar a media altura.
        const bh = Math.round((wh - 8) * 0.55);
        rect(wx + 4, y + wy + 4, ww - 8, bh, "#cfc9bc");
        for (let q = 0; q < bh; q += 5) rect(wx + 4, y + wy + 4 + q, ww - 8, 1, "#9e998e");
      } else if (blind === 2) {
        // Postigos de madera de las casas chorizo, cerrados.
        rect(wx + 4, y + wy + 4, ww - 8, wh - 8, "#6e4b33");
        for (let q = 6; q < wh - 12; q += 7) rect(wx + 8, y + wy + 4 + q, ww - 16, 2, "#4c3324");
        rect(wx + ww / 2 - 1, y + wy + 4, 3, wh - 8, "#3b281c");
      }
      if (F.bars)
        for (let q = wx + 4; q < wx + ww - 2; q += 13) rect(q, y + wy - 4, 2, wh + 6, "#1f2527");
    }
  }
  if (ultra) return ultra.texturas(c);
  hecho = true;
  // Bake recesses, weathering and hardware into the shared atlas.
  let state = 37;
  const random = () =>
    (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < WALL_STRIPS; i++) {
    if (i === CARTELES || SIN_SOMBRA.has(i)) continue;
    const y = i * 256;
    const shade = g.createLinearGradient(0, y, 0, y + 256);
    shade.addColorStop(0, "#1a1511aa");
    shade.addColorStop(0.14, "#241b1608");
    shade.addColorStop(0.72, "#25201400");
    shade.addColorStop(0.96, "#3c302443");
    shade.addColorStop(1, "#211e1cc5");
    rect(0, y, 1024, 256, shade);
    for (let j = 0; j < 150; j++)
      rect(
        random() * 1024,
        y + 12,
        1 + random() * 7,
        random() * 47,
        "#523e3009",
      );
    if (i < 6) {
      // Medidor de luz, caño y timbre, al lado de la puerta (mismo lugar que el relieve).
      const { meter: M, bell: B } = frontParts(FRONTS[i]);
      rect(M + 3, y + 144, 33, 46, "#352f2a69");
      rect(M, y + 141, 33, 46, "#94968f");
      rect(M + 3, y + 144, 26, 37, "#bab7aa");
      rect(M + 7, y + 149, 18, 13, "#39423f");
      rect(M + 14, y + 3, 4, 139, "#686359");
      rect(M + 14, y + 3, 1, 139, "#c2c0b5");
      rect(B, y + 127, 9, 17, "#403c36");
      rect(B + 2, y + 135, 5, 5, "#dac3a2");
    }
    rect(993, y, 16, 256, "#251e1830");
    rect(988, y, 10, 256, "#8e8982");
    rect(990, y, 3, 256, "#dedacf");
    for (const j of [38, 171]) rect(985, y + j, 16, 5, "#4f504c");
  }
  const grain = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < grain.data.length; i += 4) {
    const v = (random() - 0.5) * 23;
    for (let k = 0; k < 3; k++) grain.data[i + k] += v;
  }
  g.putImageData(grain, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  return rec.marcar(g, tex);
}
const shopNames = ["supermarket", "pharmacy", "bakery", "bank", "restaurant"],
  PUBLICOS = new Set(["hospital", "comisaria", "bomberos", "biblioteca"]); // features.js
// Los cinco locales grandes que marca el mapa: 18 m de frente en 1024 px. Cada uno con sus vanos [x, ancho, es puerta], pilares, zócalo, carpintería,
// afiches o mercadería y un cartel que no ocupa todo. Eran ocho paños turquesa lisos de punta a punta: tres bancos seguidos en Rosario
// parecían una sola pecera.
const RETAIL = [
  { titulo: "SUPERMERCADO", color: "#a1322b", muro: "#cfc9bd", vanos: [[34, 270, 0], [330, 150, 1], [506, 270, 0], [802, 188, 2]] },
  { titulo: "+  FARMACIA", color: "#126542", muro: "#dedcd4", vanos: [[60, 330, 0], [420, 130, 1], [580, 384, 0]] },
  { titulo: "PANADERÍA", color: "#945922", muro: "#d8c7a6", vanos: [[70, 260, 0], [372, 110, 1], [524, 220, 0], [790, 170, 2]] },
  { titulo: "BANCO", color: "#21548c", muro: "#8f8b85", vanos: [[70, 180, 0], [300, 180, 0], [532, 170, 1], [752, 200, 0]] },
  { titulo: "RESTAURANTE", color: "#4e2c29", muro: "#b9a48a", vanos: [[56, 200, 0], [296, 200, 0], [536, 120, 1], [696, 270, 0]] },
];
function retailAtlas() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 2048;
  const vid = new Vidriera(1024, 2048);
  const g = c.getContext("2d"), rect = (x, y, w, h, col) => ((g.fillStyle = col), g.fillRect(x, y, w, h), vid.tapa(x, y, w, h, col));
  let s = 5;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  RETAIL.forEach(({ titulo, color, muro, vanos }, i) => {
    const y = i * 256;
    rect(0, y, 1024, 256, muro);
    // Revestimiento de placas y zócalo.
    for (let x = 0; x < 1024; x += 86) rect(x, y, 1, 256, "#00000026");
    for (const t of [64, 128, 192]) rect(0, y + t, 1024, 1, "#00000022");
    rect(0, y + 238, 1024, 18, "#5b5752");
    for (const [x, w, tipo] of vanos) {
      rect(x - 7, y + 63, w + 14, tipo === 1 ? 193 : 168, "#3a3d3f"); // carpintería
      if (tipo === 2) {
        // Cortina metálica baja, con su traba.
        for (let t = 68; t < 226; t += 7) rect(x, y + t, w, 6, t % 14 ? "#9b9d9b" : "#a7a9a6"), rect(x, y + t + 6, w, 1, "#6e716f");
        rect(x + w / 2 - 9, y + 214, 18, 6, "#3c3f40");
        continue;
      }
      const H = tipo ? 180 : 156, grad = g.createLinearGradient(0, y + 68, 0, y + 68 + H);
      grad.addColorStop(0, "#77838a");
      grad.addColorStop(0.5, "#3f4a50");
      grad.addColorStop(1, "#20272b");
      rect(x, y + 68, w, H, grad);
      // Adentro: mostrador, góndolas o mesas, apenas, y las luces del salón.
      for (let k = 0; k < w / 22; k++) rect(x + 3 + k * 22, y + 68 + H - 20 - rnd() * 46, 19, 66, ["#4c4a45", "#3d4245", "#565047"][Math.floor(rnd() * 3)]);
      for (let k = 0; k < w / 70; k++) rect(x + 12 + k * 70, y + 84, 40, 3, "#c9cdc4");
      vid.vidrio(x, y + 68, w, H);
      rect(x, y + 68 + H - 6, w, 6, "#2a2f32");
      const hojas = Math.max(1, Math.round(w / 92));
      for (let k = 1; k < hojas; k++) rect(x + (w * k) / hojas - 2, y + 68, 4, H, "#9a9d9b");
      rect(x, y + 68, w, 3, "#a5a8a5");
      if (tipo === 1) {
        rect(x + w / 2 - 2, y + 68, 4, H, "#9a9d9b"), rect(x, y + 104, w, 4, "#9a9d9b");
        for (const q of [-12, 8]) rect(x + w / 2 + q, y + 150, 4, 36, "#cfd2d0");
      } else {
        // Ploteo a la altura de los ojos y algún afiche: ofertas, no un vidrio pelado.
        if (i === 3 || i === 1) rect(x, y + 158, w, 14, color), rect(x, y + 176, w, 3, color);
        for (let k = 0; k < (i === 3 ? 1 : 3); k++) if (rnd() < 0.7) rect(x + 10 + rnd() * (w - 56), y + 84 + rnd() * 40, 34, 44, ["#d9d2bd", "#c8a93a", "#b8423a", "#d6d8d6"][Math.floor(rnd() * 4)]);
      }
      rect(x - 9, y + 224, tipo ? 0 : w + 18, 7, "#c7c2b6"); // antepecho
    }
    // Cartel: una caja al medio, no una faja de lado a lado.
    rect(204, y + 6, 616, 50, "#2a2c2e");
    rect(207, y + 8, 610, 45, color);
    g.fillStyle = "#f2f0ea";
    g.font = "bold 36px Arial";
    g.textAlign = "center";
    g.fillText(titulo, 512, y + 43);
    rect(0, y + 58, 1024, 4, "#00000040");
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  return vid.marcar(g, tex);
}
// weathered (walls.js, agente gráficos): revoque, zócalo, rebote y vidrios.
function huecosRetail() {
  const a = new Anotador(1024, 2048),
    c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  c.getContext("2d").drawImage(retail.map.image, 0, 0, 512, 1024);
  RETAIL.forEach(({ vanos }, i) => {
    a.hueco(204, i * 256 + 6, 616, 50, CARTEL);
    for (const [x, w, tipo] of vanos) {
      a.hueco(x, i * 256 + 68, w, tipo ? 180 : 156, tipo === 2 ? PORTON : VIDRIERA);
      if (tipo !== 2) a.vidrio(x + 2, i * 256 + 70, w - 4, (tipo ? 180 : 156) - 8);
    }
  });
  return a.texturas(c);
}
const retail = weathered(new T.MeshLambertMaterial({
  userData: { huecos: huecosRetail },
  map: retailAtlas(),
  side: T.DoubleSide,
  vertexColors: true,
}));
const walls = weathered(
  new T.MeshLambertMaterial({
    userData: { huecos: () => siding(new Anotador(1024, 256 * WALL_STRIPS)) },
    map: siding(),
    vertexColors: true,
    side: T.DoubleSide,
  }),
  { brick: true, strips: WALL_STRIPS, alto: [4, 16] },
);
// tejado (regional-piezas.js): las tejas en los faldones de color teja.
const solid = tejado(weathered(new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
})));
const pool = new T.MeshPhongMaterial({
  vertexColors: true,
  shininess: 90,
  specular: 0x7f8c93,
});
const palette = [
  0xdbd2bc, 0xffefd7, 0xf9f7f5, 0xbcafa7, 0xdba786, 0xe5cc92, 0xc5ced0,
  0xd6dfc8,
];
const roofs = [0xad5435, 0x843a25, 0x675f58, 0x6e766c, 0xbac1c3, 0x985239];
// Un número distinto por rasgo a partir de la misma semilla. Con `seed % 6` para la textura de la
// pared y también para el color del techo, cada fachada salía siempre con el mismo techo, y el color
// de la pared (seed % 8) compartía la paridad con la textura: de 288 combinaciones posibles
// quedaban 24 (misma trampa que el color de los autos estacionados, ver README).
// Fábrica de diente de sierra con ladrillo a la vista: si el techo es oscuro u oxidado (chapa vieja,
// brillo medido menor a 0,3) siempre; si es claro (pintado o nuevo), la mitad. Con un sorteo del 70 %
// la de San Isidro (si1), de techo marrón oscuro, salía de chapa.
function sawBrick(house, seed) {
  const r = house.roof;
  if (house.paint || house.station || house.church || !r || r[4] < 5) return false;
  return 0.3 * r[0] + 0.59 * r[1] + 0.11 * r[2] < 0.3 || trait(seed, 20, 10) < 5;
}
const trait = (seed, salt, n) => (Math.imul(seed ^ (salt * 0x9e3779b9), 0x85ebca6b) >>> 7) % n;

// Colores hex ya convertidos a lineal (Chunk.add), uno por valor.
const chunkColors = new Map();
const chunkColor = (hex) => {
  let c = chunkColors.get(hex);
  if (!c) chunkColors.set(hex, (c = new T.Color(hex)));
  return c;
};
// Color de una pared de ladrillo visto: walls.js lee la marca en el rojo (2: ladrillo; 4: además, con el
// canto de la losa revocado en cada piso, como en los edificios).
const ladrillo = (hex, floors) => {
  const c = new T.Color(hex);
  c.r += floors >= 4 ? 4 : 2;
  return c;
};
const SIN_MARCA = { r: 0, b: 0 };
class Chunk {
  constructor(strips = 8) {
    this.strips = strips;
    this.marca = SIN_MARCA;
    this.xyz = [];
    this.rgb = [];
    this.uv = [];
    this.idx = [];
  }
  add(vertices, hex, strip = -1, repeat = 1, mirror = false) {
    const n = this.xyz.length / 3;
    // Sin un T.Color nuevo ni push(...v) por cara (rendimiento): add era la función propia más cara
    // al armar una celda (0,5 s de 1,2 en 30 s manejando en Córdoba).
    const color = hex?.isColor ? hex : chunkColor(hex);
    const { xyz, rgb, marca } = this,
      cr = color.r + marca.r, // la marca de uso (desgaste.js)
      cb = color.b + marca.b;
    for (const v of vertices) {
      xyz.push(v[0], v[1], v[2]);
      rgb.push(cr, color.g, cb);
    }
    if (strip >= 0) {
      const lo = 1 - (strip + 0.995) / this.strips,
        hi = 1 - (strip + 0.005) / this.strips;
      // repeat: cuántas veces se repite la franja, o [desde, hasta] para un pedazo.
      const r0 = repeat.length ? repeat[0] : 0,
        r1 = repeat.length ? repeat[1] : repeat;
      const [u0, u1] = mirror ? [r1, r0] : [r0, r1];
      this.uv.push(u0, lo, u1, lo, u1, hi, u0, hi);
    }
    this.idx.push(n, n + 1, n + 2);
    if (vertices.length === 4) this.idx.push(n, n + 2, n + 3);
  }
  /** Cartel `k` (0 a 15) de la franja CARTELES (o ROTULOS) sobre una cara de cuatro puntas. */
  cartel(vertices, k, mirror, franja = CARTELES) {
    this.add(vertices, 0xffffff, franja, [(k % 4) / 4 + 0.004, (k % 4) / 4 + 0.246], mirror);
    const n = this.uv.length,
      top = 1 - (franja + ((k >> 2) + 0.04) / 4) / this.strips,
      low = 1 - (franja + ((k >> 2) + 0.96) / 4) / this.strips;
    this.uv[n - 7] = this.uv[n - 5] = low;
    this.uv[n - 3] = this.uv[n - 1] = top;
  }
  mesh(mat) {
    if (!this.xyz.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    if (this.uv.length)
      g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const obj = new T.Mesh(g, mat);
    obj.castShadow = obj.receiveShadow = true;
    obj.userData.wall = mat === walls || mat === retail;
    return obj;
  }
}
/**
 * Plantas sacadas de imágenes satelitales (GBA, Overture) corridas en bloque respecto de las
 * calles de OSM: el satélite no mira derecho hacia abajo y el contorno sale del techo, que cae
 * corrido hacia el lado opuesto al satélite. En Escobar los edificios al norte de su calle quedaban
 * a 7,1 m del borde de la calzada (mediana) y los del sur a 4,2: todo 1,5 m al norte (y 0,6 al
 * oeste); de un lado de la calle salían frentes retirados con reja y del otro pegados al cordón.
 * Se mide por tesela: para cada planta de 40 a 400 m² frente a una calle común (a menos de 30 m),
 * el retiro de su vértice más cercano según hacia dónde queda (N, E, S, O); la mitad de la
 * diferencia entre lados opuestos es el corrimiento, que se descuenta (hasta 3 m). Con menos de 150
 * plantas por lado no se toca. Devuelve las mismas casas, corridas.
 */
const finish = (steps) => {
  let r;
  while (!(r = steps.next()).done);
  return r.value;
};
export const alignHouses = (houses, roads) => finish(alignSteps(houses, roads));
// Lo mismo de a pasos, para repartirlo entre cuadros (world.js `stepped`), como refineSteps.
export function* alignSteps(houses, roads) {
  if (!houses?.length) return houses;
  const streets = roads.filter(
    (r) => r[5] === "minor" || r[5] === "tertiary" || r[5] === "secondary",
  );
  const cell = 64,
    grid = new Map();
  streets.forEach((r) => {
    const [x, z, u, v] = r;
    for (
      let a = Math.floor(Math.min(x, u) / cell) - 1;
      a <= Math.floor(Math.max(x, u) / cell) + 1;
      a++
    )
      for (
        let b = Math.floor(Math.min(z, v) / cell) - 1;
        b <= Math.floor(Math.max(z, v) / cell) + 1;
        b++
      ) {
        const k = a + "," + b;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(r);
      }
  });
  // Retiros por lado con las casas corridas (sx, sz); devuelve el corrimiento que queda.
  function* measure(sx, sz) {
    const bins = { N: [], E: [], S: [], O: [] };
    for (const h0 of houses) {
      yield;
      // La planta corrida se arma recién para las que cuentan: las cuentas son las mismas.
      const h = { x: h0.x + sx, z: h0.z + sz },
        v0 = h0.vertices;
      let area = 0;
      for (let q = 0; q < v0.length; q++) {
        const p = v0[q],
          n = v0[(q + 1) % v0.length];
        area += (p[0] + sx) * (n[1] + sz) - (n[0] + sx) * (p[1] + sz);
      }
      area = Math.abs(area) / 2;
      if (area < 40 || area > 400) continue;
      let best = null;
      for (const r of grid.get(
        Math.floor(h.x / cell) + "," + Math.floor(h.z / cell),
      ) || []) {
        const [x, z, u, w] = r,
          L = Math.hypot(u - x, w - z);
        if (L < 20) continue;
        const dx = (u - x) / L,
          dz = (w - z) / L;
        const t = (h.x - x) * dx + (h.z - z) * dz;
        if (t < 5 || t > L - 5) continue;
        const o = -(h.x - x) * dz + (h.z - z) * dx;
        if (Math.abs(o) < 30 && (!best || Math.abs(o) < Math.abs(best.o)))
          best = { o, r, dx, dz };
      }
      if (!best) continue;
      const { o, r, dx, dz } = best,
        s = Math.sign(o),
        v = v0.map(([a, b]) => [a + sx, b + sz]);
      const front =
        Math.min(
          ...v.map(([a, b]) => (-(a - r[0]) * dz + (b - r[1]) * dx) * s),
        ) -
        r[4] / 2;
      if (front < -2 || front > 12) continue;
      // Normal desde la calle hacia la casa; z crece hacia el sur.
      const nx = -dz * s,
        nz = dx * s;
      const ang = (Math.atan2(nx, -nz) * 180) / Math.PI;
      bins[
        ang > -45 && ang <= 45
          ? "N"
          : ang > 45 && ang <= 135
            ? "E"
            : ang <= -45 && ang > -135
              ? "O"
              : "S"
      ].push(front);
    }
    const median = (a) => a.sort((p, q) => p - q)[a.length >> 1];
    return {
      north:
        bins.N.length >= 150 && bins.S.length >= 150
          ? (median(bins.N) - median(bins.S)) / 2
          : 0,
      east:
        bins.E.length >= 150 && bins.O.length >= 150
          ? (median(bins.E) - median(bins.O)) / 2
          : 0,
    };
  }
  // Al correrlas cambia qué casas entran en cada lado: se repite hasta que lo que queda es chico.
  // Corrido al norte: se baja (z crece al sur); corrido al este: se lleva al oeste.
  let sx = 0,
    sz = 0;
  for (let pass = 0; pass < 4; pass++) {
    const { north, east } = yield* measure(sx, sz);
    sx = Math.max(-3, Math.min(3, sx - east));
    sz = Math.max(-3, Math.min(3, sz + north));
    if (Math.abs(north) < 0.15 && Math.abs(east) < 0.15) break;
  }
  if (typeof globalThis !== "undefined")
    (globalThis.houseShift ||= []).push({
      sx: +sx.toFixed(2),
      sz: +sz.toFixed(2),
    });
  if (Math.abs(sx) < 0.25 && Math.abs(sz) < 0.25) return houses;
  for (const h of houses) {
    h.vertices = h.vertices.map(([a, b]) => [a + sx, b + sz]);
    h.x += sx;
    h.z += sz;
  }
  return houses;
}

/**
 * Recorta las plantas que se meten en la calzada. Las huellas de GBA (a ~3 m) y algunas de OSM
 * pisan la calle: en Escobar (2 km alrededor de b8) 437 de 38.569 tenían una esquina sobre la
 * calzada y 312 más quedaban a menos de 1 m del cordón, sin vereda. En b8 (Juan Manuel Estrada) la
 * casa de la izquierda tapaba media mano y la foto del frente quedaba pegada al cordón. Cada planta
 * se corta con el semiplano a medio ancho + 1 m del eje de cada calle cercana (sin servicio, huellas
 * de tierra, puentes ni ramas), del lado de su centro; si queda menos del 40 % o menos de 10 m², se
 * saca (eran manchas de GBA en la calle).
 * También la que cruza la calle de lado a lado con todas las esquinas afuera de la franja: en Córdoba una
 * torre de 15,6 × 19 m tapaba entera General Simón Bolívar (README, tanda 11).
 * Lo que no es de OSM cede 2,4 m en vez de 1: es una mancha con 3 m de error y la vereda se dibujaba por adentro de la casa (Trelew: 58 de
 * unas 560 con frente a la calle tenían menos de 2,5 m libres). Si así perdiera demasiado, se corre para atrás (corrida) o vale el metro de siempre.
 * Las de servicio, aparte (yieldToService): no tienen ancho confiable y pasan por debajo de galpones y playas techadas.
 */
// Lo elevado corta sólo a la que no entra debajo: 1,3 m de losa y viga, y 1,7 de aire (los remates suben después del recorte).
// Las casas del Barrio 31 pisaban la Illia y asomaban por el asfalto, con la ropa tendida de la terraza en el carril. Debajo de una autopista, ninguna (las de villa suben después).
const bajoTablero = (h, r) => {
  const alto = deckAt(r, h.x, h.z);
  return r[5] !== "motorway" && alto > 4 && (h.h || 6) + 3 < alto;
};
export const clipToRoads = (houses, roads) => finish(clipSteps(houses, roads));
export function* clipSteps(houses, roads) {
  if (!houses?.length) return houses;
  const cell = 32,
    grid = new Map();
  for (const r of roads) {
    // Las ramas y puentes de servicio no: pasan por adentro de shoppings y cocheras.
    if (r[5] === "track" || r.foso?.tapa || ((r.bridge || r.ramp) && r[5] === "service")) continue;
    const [x, z, u, v, w] = r,
      pad = w / 2 + 3.4;
    for (let a = Math.floor((Math.min(x, u) - pad) / cell); a <= Math.floor((Math.max(x, u) + pad) / cell); a++)
      for (let b = Math.floor((Math.min(z, v) - pad) / cell); b <= Math.floor((Math.max(z, v) + pad) / cell); b++) {
        const k = a + "," + b;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(r);
      }
  }
  const out = [];
  for (const h of houses) {
    yield;
    const near = new Set();
    // Las celdas de toda la planta, no sólo las de sus esquinas: la calle puede pasar por el medio.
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
    for (let a = Math.floor(x0 / cell); a <= Math.floor(x1 / cell); a++)
      for (let b = Math.floor(z0 / cell); b <= Math.floor(z1 / cell); b++) for (const r of grid.get(a + "," + b) || []) near.add(r);
    // Las de servicio al final: su recorte se mide sobre lo que dejaron las otras.
    const service = [...near].filter((r) => r[5] === "service"),
      before = areaOf(h.vertices);
    let kept = null;
    for (const libre of h.osm ? [1] : [2.4, 1]) {
      const v = sinVereda(h, near, libre);
      if (!v) {
        kept = h;
        break;
      }
      const after = v.length < 3 ? 0 : areaOf(v);
      if (after < 10 || after < (libre > 1 ? 0.6 : 0.4) * before) {
        if (libre > 1 && (kept = corrida(h, near, libre))) break;
        continue;
      }
      kept = withPlan(h, v);
      break;
    }
    if (kept) out.push(...(service.length ? yieldToService(kept, service) : [kept]));
  }
  return out;
}
/**
 * La casa corrida para atrás hasta dejar `libre` m de vereda, o nada si habría que moverla más de 2,2 m o cae en otra calle. Para las angostas,
 * que recortadas quedaban en nada: la mancha del satélite tiene 3 m de error. Si pisa a la de atrás, lo arregla desencimar.js, que va después.
 */
function corrida(h, calles, libre) {
  let mx = 0,
    mz = 0;
  for (const r of calles) {
    if (r[5] === "service") continue;
    const [x, z, u, w, width] = r,
      L = Math.hypot(u - x, w - z);
    if (L < 1) continue;
    const dx = (u - x) / L,
      dz = (w - z) / L,
      limit = width / 2 + libre + Math.max(cunaEn(r, 0), cunaEn(r, L)),
      v = h.vertices.map(([a, b]) => [a + mx, b + mz]);
    if (!v.some((p, q) => insideLane(p, v[(q + 1) % v.length], [x, z, u, w, limit], 1))) continue;
    const off = ([a, b]) => -(a - x) * dz + (b - z) * dx,
      side = Math.sign(off([h.x, h.z])) || 1,
      falta = limit + 0.01 - Math.min(...v.map((p) => side * off(p)));
    if (falta > 0) (mx -= side * dz * falta), (mz += side * dx * falta);
  }
  if (Math.hypot(mx, mz) > 2.2) return null;
  const v = h.vertices.map(([a, b]) => [a + mx, b + mz]),
    otra = { ...h, vertices: v, x: h.x + mx, z: h.z + mz };
  return sinVereda(otra, calles, libre) ? null : otra;
}
/** La planta de h sin lo que queda a menos de `libre` m del cordón de esas calles, o nada si no la toca ninguna. */
function sinVereda(h, calles, libre) {
  let v = h.vertices,
    cut = false;
  for (const r of calles) {
    if (r[5] === "service") continue;
    const [x, z, u, w, width] = r,
      L = Math.hypot(u - x, w - z);
    if (L < 1 || ((r.bridge || r.start || r.end) && bajoTablero(h, r))) continue;
    const dx = (u - x) / L,
      dz = (w - z) / L,
      limit = width / 2 + libre + Math.max(cunaEn(r, 0), cunaEn(r, L));
    const off = ([a, b]) => -(a - x) * dz + (b - z) * dx;
    // Sólo si alguna pared pisa la franja de este tramo.
    if (!v.some((p, q) => insideLane(p, v[(q + 1) % v.length], [x, z, u, w, limit], 1))) continue;
    const side = Math.sign(off([h.x, h.z])) || 1;
    v = keepSide(v, (P) => side * off(P) - limit);
    cut = true;
    if (v.length < 3) break;
  }
  return cut ? v : null;
}
const within40 = (a) => a > 40 && a < 400;
const areaOf = (v) => {
  let A = 0;
  for (let q = 0; q < v.length; q++) {
    const [a, b] = v[q],
      [c, d] = v[(q + 1) % v.length];
    A += a * d - c * b;
  }
  return Math.abs(A) / 2;
};
const withPlan = (h, v) => ({
  ...h,
  vertices: v,
  x: v.reduce((s, p) => s + p[0], 0) / v.length,
  z: v.reduce((s, p) => s + p[1], 0) / v.length,
  ...(h.area ? { area: areaOf(v) } : {}),
});
// Lo de la planta donde f >= 0 (f lineal: un semiplano; Sutherland-Hodgman).
function keepSide(v, f) {
  const next = [];
  for (let q = 0; q < v.length; q++) {
    const P = v[q],
      Q = v[(q + 1) % v.length],
      p = f(P),
      k = f(Q);
    if (p >= 0) next.push(P);
    if (p >= 0 !== k >= 0) {
      const t = p / (p - k);
      next.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
    }
  }
  return next;
}
/**
 * Una planta contra las calles de servicio que la tocan. Antes sólo se recortaba si quedaba el 75 %, y lo demás
 * dejaba la pared cruzada en la calzada (La Plata, Mendoza y Córdoba). Depende de cuánto se le cree a la planta:
 * - De OSM, o un galpón de GBA (600 m² o más y menos de 10 m de alto): es real y la calle le pasa por adentro o por
 *   abajo (cochera, playa techada, portón de carga). Si el recorte le deja casi todo (75 y 60 %) se recorta; si no,
 *   queda entera con un paso: h.pasos son los tramos [ax, az, bx, bz, medio ancho] donde sus paredes se abren.
 * - Las demás de GBA son manchas de satélite a ~3 m que juntan lo de los dos lados de un pasaje: ceden. Queda el lado
 *   más grande, o los dos si son dos edificios (20 m² y 3 m de fondo), o lo que sigue donde la calle termina adentro.
 */
function yieldToService(h, roads) {
  const real = h.osm || (h.h < 10 && areaOf(h.vertices) >= 600),
    pasos = [];
  let parts = [h.vertices];
  const lanes = roads.filter((r) => Math.hypot(r[2] - r[0], r[3] - r[1]) >= 1).map((r) => {
    const [x, z, u, w, width] = r,
      L = Math.hypot(u - x, w - z);
    const dx = (u - x) / L,
      dz = (w - z) / L,
      limit = width / 2 + 0.2;
    const off = ([a, b]) => -(a - x) * dz + (b - z) * dx,
      along = ([a, b]) => (a - x) * dx + (b - z) * dz;
    const paso = [x, z, u, w, limit];
    const touches = (v) =>
      contains(v, (x + u) / 2, (z + w) / 2) || v.some((p, q) => insideLane(p, v[(q + 1) % v.length], paso, 0.45));
    return { off, along, touches, limit, L, paso };
  });
  // Dos vueltas: la pared nueva de un recorte puede quedar cruzada sobre otra calle ya mirada. En la segunda, a lo
  // que es real ya no se le corta nada: se le abre el paso.
  for (const { off, along, touches, limit, L, paso, last } of [...lanes, ...lanes.map((s) => ({ ...s, last: true }))]) {
    const next = [];
    for (const v of parts) {
      if (!touches(v)) {
        next.push(v);
        continue;
      }
      // A cada lado de la calle, y antes y después de sus puntas.
      const cuts = [(p) => off(p) - limit, (p) => -off(p) - limit, (p) => -along(p) - 0.5, (p) => along(p) - L - 0.5].map((f) => {
        const c = keepSide(v, f);
        return { c, area: c.length < 3 ? 0 : areaOf(c) };
      });
      const best = cuts.reduce((p, q) => (q.area > p.area ? q : p));
      if (real) {
        if (!last && best.area >= (h.osm ? 0.75 : 0.6) * areaOf(v)) next.push(best.c);
        else {
          next.push(v);
          if (!pasos.includes(paso)) pasos.push(paso);
        }
        continue;
      }
      if (best.area >= 10) next.push(best.c);
      const other = cuts[1 - cuts.indexOf(best)];
      if (other?.area >= 20 && extent(other.c)[1] >= 3) next.push(other.c);
    }
    parts = next;
  }
  if (!pasos.length && parts.length === 1 && parts[0] === h.vertices) return [h];
  return parts.map((v) => ({ ...(v === h.vertices ? h : withPlan(h, v)), ...(pasos.length ? { pasos } : {}) }));
}
// El tramo [t0, t1] (0 a 1) de la pared p-q adentro de la franja [ax, az, bx, bz, medio ancho] de una calle, que
// sigue `pad` metros más allá de sus puntas; null si no la pisa (o sólo la roza).
function insideLane(p, q, [x, z, u, w, limit], pad) {
  const L = Math.hypot(u - x, w - z),
    dx = (u - x) / L,
    dz = (w - z) / L;
  let t0 = 0,
    t1 = 1;
  for (const [a, b, lo, hi] of [
    [-(p[0] - x) * dz + (p[1] - z) * dx, -(q[0] - x) * dz + (q[1] - z) * dx, 0.01 - limit, limit - 0.01],
    [(p[0] - x) * dx + (p[1] - z) * dz, (q[0] - x) * dx + (q[1] - z) * dz, -pad, L + pad],
  ]) {
    const s = b - a;
    if (Math.abs(s) < 1e-6) {
      if (a <= lo || a >= hi) return null;
      continue;
    }
    t0 = Math.max(t0, Math.min((lo - a) / s, (hi - a) / s));
    t1 = Math.min(t1, Math.max((lo - a) / s, (hi - a) / s));
  }
  return t1 > t0 ? [t0, t1] : null;
}
/**
 * Las paredes de una planta, [{ p, q, k, open }]: cada lado k entero o, donde lo cruza un paso (yieldToService),
 * partido en lo que queda de pared y lo abierto.
 */
export function wallsOf(v, pasos = []) {
  const out = [];
  v.forEach((p, k) => {
    const q = v[(k + 1) % v.length],
      len = Math.hypot(q[0] - p[0], q[1] - p[1]),
      holes = [];
    for (const lane of len ? pasos : []) {
      const hole = insideLane(p, q, lane, 1);
      if (hole && (hole[1] - hole[0]) * len > 0.05) holes.push(hole);
    }
    holes.sort((a, b) => a[0] - b[0]);
    const at = (t) => (t <= 0 ? p : t >= 1 ? q : [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    const put = (a, b, open) => (b - a) * len > (open ? 0 : 0.05) && out.push({ p: at(a), q: at(b), k, open });
    let t = 0;
    for (const [a, b] of holes) {
      put(t, Math.max(t, a), false);
      put(Math.max(t, a), Math.max(t, b), true);
      t = Math.max(t, b);
    }
    put(t, 1, false);
  });
  return out;
}

/**
 * Junta las huellas de GBA (sacadas de imágenes satelitales a ~3 m, con alturas estimadas) con los
 * edificios de OSM del mapa base (calcados a mano, en escuadra y en su lugar). Donde OSM tiene un
 * edificio gana su contorno y los pedazos de GBA que caen adentro se sacan; la altura es la de OSM
 * si la trae (render_height distinto de 5, que es lo que OpenMapTiles pone sin dato) y si no, la
 * más alta de los pedazos de GBA que tapaba (GBA mide la altura). En Escobar el Easy salía como un
 * polígono vertical cortado y el Jumbo en tres pedazos: en OSM son dos rectángulos rotados.
 * osm: [{ vertices, h (render_height), x, z, area }].
 */
export function mergeOsm(houses, osm) {
  // El corte entre una y dos plantas de esta tesela (houseCut).
  const cut = houseCut(houses.filter((h) => h.raw > 0 && within40(areaOf(h.vertices))).map((h) => h.raw));
  if (cut > 6.2) for (const h of houses) if (h.raw >= 6.2 && h.raw < cut) h.h = gbaHeight(h.raw, cut);
  if (!osm.length) return houses;
  const cell = 64,
    grid = new Map();
  const add = (h, n) => {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of h.vertices) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    h.bounds = [x0, x1, z0, z1];
    for (let a = Math.floor(x0 / cell); a <= Math.floor(x1 / cell); a++)
      for (let b = Math.floor(z0 / cell); b <= Math.floor(z1 / cell); b++) {
        const k = a + "," + b;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(n);
      }
  };
  osm.forEach(add);
  const drop = new Set(),
    covered = new Map();
  houses.forEach((h, n) => {
    const seen = new Set();
    let inside = 0,
      host = -1;
    for (const k of [Math.floor(h.x / cell) + "," + Math.floor(h.z / cell)])
      for (const m of grid.get(k) || []) {
        if (seen.has(m)) continue;
        seen.add(m);
        const o = osm[m],
          [x0, x1, z0, z1] = o.bounds;
        if (h.x < x0 - 30 || h.x > x1 + 30 || h.z < z0 - 30 || h.z > z1 + 30)
          continue;
        // Adentro si el centro cae adentro, o la mitad de las esquinas, o si la huella de GBA
        // contiene el centro del edificio de OSM (un manchón que junta dos edificios).
        const corners = h.vertices.filter(([x, z]) =>
          contains(o.vertices, x, z),
        ).length;
        if (
          contains(o.vertices, h.x, h.z) ||
          corners * 2 >= h.vertices.length ||
          contains(h.vertices, o.x, o.z)
        ) {
          inside++;
          host = m;
          if (!covered.has(m)) covered.set(m, []);
          covered.get(m).push(h);
        }
      }
    if (inside && host >= 0) drop.add(n);
  });
  const out = houses.filter((_, n) => !drop.has(n)),
    ratios = [],
    pairs = [],
    low = [];
  let scale = 1;
  osm.forEach((o, m) => {
    const under = covered.get(m) || [];
    const tagged = o.h > 0 && Math.abs(o.h - 5) > 0.01;
    // Sin altura en OSM ni GBA debajo: no se sabe si es real (puede ser un edificio que ya no
    // está o un galpón chico); se suma con altura a estimar como los demás sin dato.
    const fromGba = under.length ? Math.max(...under.map((h) => h.h)) : 0;
    const raw = under.length ? Math.max(...under.map((h) => h.raw || 0)) : 0;
    // Lo que mide la mayor parte de su planta. OSM dibuja la manzana o la galería entera y GBA la da en pedazos (en
    // Luján, 133 de 310 tenían más de uno): con el más alto, un árbol o un tanque dejaba todo el frente de dos o tres
    // pisos. De tres pisos para arriba sigue el más alto si es lo que más hay, porque la curva se mide con ése.
    let most = null;
    if (!tagged && under.length > 1) {
      const list = under.map((h) => [h, areaOf(h.vertices)]).sort((p, q) => p[0].h - q[0].h);
      let left = list.reduce((s, p) => s + p[1], 0) / 2;
      most = list.find((p) => (left -= p[1]) <= 0)?.[0];
      if (most?.h >= 9.4) most = null;
    }
    out.push({
      raw: most ? most.raw || 0 : raw,
      vertices: o.vertices,
      x: o.x,
      z: o.z,
      h: tagged ? o.h : most?.h || fromGba || 3.4,
      known: tagged || under.length > 0,
      osm: true,
      tagged,
    });
    if (tagged && fromGba >= 9.4) ratios.push(o.h / fromGba);
    if (tagged && raw >= 9.4) pairs.push([raw, o.h]);
    if (tagged && raw >= 7 && raw < 9.4) low.push([raw, o.h]);
  });
  // GBA achata los edificios altos, y distinto en cada ciudad: contra los de OSM con altura, los
  // que GBA da de 15 a 18 m miden 33 en la mediana, y en Bahía Blanca torres de 30 a 45 m salen de
  // 11 (en Neuquén la razón es 1,2 a 1,6). Se calibra con los de OSM de la misma tesela: la
  // mediana de la razón OSM / GBA entre los de tres pisos o más, entre 1 y 2,6 y achicada hacia 1
  // si hay pocos, multiplica la altura de GBA de los demás de tres pisos o más. Las casas bajas no
  // se tocan (los que se etiquetan son casi siempre los altos: la razón no vale para ellas).
  if (ratios.length >= 3) {
    ratios.sort((a, b) => a - b);
    const r = Math.max(1, Math.min(2.6, ratios[ratios.length >> 1])),
      k = 1 + ((r - 1) * ratios.length) / (ratios.length + 8);
    const curve = heightCurve(pairs, k);
    for (const h of out)
      if (!h.tagged && h.h >= 9.4) h.h = Math.min(150, curve(h.raw || h.h, h.h));
    scale = k;
  }
  // Los de 7 a 9,4 m de GBA: en Bahía Blanca (bb1) miden 8 y 12 m en OSM y quedaban de 6 a 7,4, así
  // que las torres bajas del centro salían de dos pisos; en Neuquén miden 6 y quedan como están.
  const lift = lowCurve(low);
  let lifted = 0;
  for (const h of out)
    if (!h.tagged && h.raw >= 7 && h.h < 9.4) {
      const v = lift(h.raw, h.h);
      if (v > h.h + 0.5) ((h.h = v), lifted++);
    }
  if (typeof globalThis !== "undefined")
    (globalThis.osmMerge ||= []).push({
      osm: osm.length,
      gba: houses.length,
      dropped: drop.size,
      covering: covered.size,
      pairs: ratios.length,
      low: low.length,
      lifted,
      scale,
    });
  return out;
}

export function contains(v, x, z) {
  // Sin desarmar los puntos: se llama millones de veces por tesela y así tarda la mitad (la misma cuenta).
  let inside = false,
    q = v[v.length - 1],
    d = q?.[1];
  for (let i = 0; i < v.length; i++) {
    const p = v[i],
      b = p[1];
    if (b > z !== d > z && x < ((q[0] - p[0]) * (z - b)) / (d - b) + p[0]) inside = !inside;
    q = p;
    d = b;
  }
  return inside;
}
/**
 * Contexto de cada edificio antes de armarlo:
 * - Saca las huellas grandes que caen en plazas y parques (suelen ser estacionamientos
 *   subterráneos cargados como edificio: se veían como una plataforma de pasto levantada).
 * - zone = "industrial" si cae en un uso de suelo industrial del mapa base.
 * - coverage: qué parte del suelo está construida en 150 m alrededor (centro denso o barrio).
 * - Altura sin dato (known === false): la mediana de los vecinos que sí la tienen; si no hay
 *   bastantes, según lo construido alrededor (centro: 3 a 6 pisos). Antes salía sólo del área de
 *   la planta y los edificios grandes del centro quedaban de 8 m, con aspecto de galpón.
 * zones: { industrial: [anillos], parks: [anillos] }.
 */
export function refineHouses(houses, zones) {
  const steps = refineSteps(houses, zones);
  let r;
  while (!(r = steps.next()).done);
  return r.value;
}
// Lo mismo de a pasos, para repartirlo entre cuadros (world.js `stepped`): en Córdoba eran 175 ms seguidos.
export function* refineSteps(houses, zones) {
  const box = (ring) => {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of ring) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    return { ring, x0, x1, z0, z1 };
  };
  const within = (list, x, z) =>
    list.some(
      (b) =>
        x >= b.x0 &&
        x <= b.x1 &&
        z >= b.z0 &&
        z <= b.z1 &&
        contains(b.ring, x, z),
    );
  const parks = zones.parks.map(box),
    industrial = zones.industrial.map(box),
    retail = (zones.retail || []).map(box);
  // Calles internas de estacionamiento, en celdas de 32 m.
  const aisles = new Map();
  for (const line of zones.aisles || [])
    for (let k = 1; k < line.length; k++) {
      const [a, b] = line[k - 1],
        [c, d] = line[k];
      const key = Math.floor((a + c) / 64) + "," + Math.floor((b + d) / 64);
      if (!aisles.has(key)) aisles.set(key, []);
      aisles.get(key).push([a, b, c, d]);
    }
  const nearAisle = (x, z, r) => {
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (const [a, b, c, d] of aisles.get(
          Math.floor(x / 32) + u + "," + (Math.floor(z / 32) + v),
        ) || []) {
          const dx = c - a,
            dz = d - b,
            t = Math.max(
              0,
              Math.min(
                1,
                ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1),
              ),
            );
          if (Math.hypot(x - a - t * dx, z - b - t * dz) < r) return true;
        }
    return false;
  };
  const area = (v) => {
    let s = 0;
    for (let k = 0; k < v.length; k++) {
      const [a, b] = v[k],
        [c, d] = v[(k + 1) % v.length];
      s += a * d - b * c;
    }
    return Math.abs(s) / 2;
  };
  const out = [];
  // Para las pruebas de navegador: cuántas calles internas de estacionamiento llegaron.
  if (typeof globalThis !== "undefined")
    (globalThis.houseZones ||= []).push({
      aisles: (zones.aisles || []).length,
      retail: retail.length,
    });
  for (const h of houses) {
    yield;
    h.area = area(h.vertices);
    if (h.area > 600 && within(parks, h.x, h.z)) continue;
    if (within(industrial, h.x, h.z)) h.zone = "industrial";
    else if (within(retail, h.x, h.z)) h.zone = "retail";
    // Media sombra de estacionamiento: planta angosta y larga al lado de las calles internas de un
    // estacionamiento. En Escobar (Jumbo, Easy) salían como casas de techo rojo en fila.
    const [len, wid] = extent(h.vertices);
    if (h.area < 900 && wid < 11 && len > 2 * wid && nearAisle(h.x, h.z, 24)) {
      h.canopy = true;
      h.h = 3;
    }
    // Lámina: una huella de menos de 3,2 m de ancho no es un edificio de pisos. Es un pedazo de uno
    // (GBA lo partió o clipToRoads le cortó el resto contra la calle) o un garaje o una tapia. Con el
    // alto medido salía una placa de 12 m con balcones y sin profundidad (Mendoza, muestra2:
    // 10,1 × 2,1 m y 12 m, con la manzana casi vacía en GBA). Queda de un piso.
    if (wid < 3.2 && h.h > 4.5) h.h = 3;
    // Hipermercado, centro de compras o depósito: planta muy grande y no muy alta (o mediana en un uso de
    // suelo comercial). Una caja de paneles lisos de 8,5 a 13 m, no un edificio de pisos con ventanas. En
    // zona industrial sigue siendo galpón con portones.
    if (
      !h.canopy &&
      h.h <= 22 &&
      h.zone !== "industrial" &&
      (h.area > 4000 || (h.zone === "retail" && h.area > 1500))
    ) {
      h.box = true;
      h.antes = h.h;
      h.h = Math.max(8.5, Math.min(13, h.h));
    }
    out.push(h);
  }
  // Las huellas de GBA cortan una media sombra en pedazos: el tramo largo pasa la regla de arriba,
  // pero las puntas son casi cuadradas y salían como casitas de techo rojo pegadas a cada una. Un
  // pedazo chico (hasta 300 m²) que toca una media sombra (algún vértice a menos de 1,5 m de su
  // contorno) es parte de ella.
  const canopies = out.filter((h) => h.canopy);
  const touches = (v, ring) =>
    v.some(([x, z]) =>
      ring.some(([a, b], k) => {
        const [c, d] = ring[(k + 1) % ring.length],
          dx = c - a,
          dz = d - b,
          t = Math.max(
            0,
            Math.min(
              1,
              ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1),
            ),
          );
        return Math.hypot(x - a - t * dx, z - b - t * dz) < 1.5;
      }),
    );
  // Antes de `touches`, las cajas a menos de 1,5 m (si no, ningún vértice puede tocar): mismo resultado, y el
  // recorrido de todos los pedazos contra cada media sombra o caja era 0,1 a 0,35 s por tesela en Córdoba.
  const boxes0 = new WeakMap();
  const boxOf = (h) => {
    if (!boxes0.has(h)) boxes0.set(h, box(h.vertices));
    return boxes0.get(h);
  };
  const close = (h, c) => {
    const p = boxOf(h),
      q = boxOf(c);
    return p.x0 - 1.5 < q.x1 && q.x0 - 1.5 < p.x1 && p.z0 - 1.5 < q.z1 && q.z0 - 1.5 < p.z1;
  };
  for (let pass = 0; pass < 2 && canopies.length; pass++)
    for (const h of out) {
      yield;
      if (h.canopy || h.area > 300) continue;
      const near = canopies.filter(
        (c) => Math.hypot(c.x - h.x, c.z - h.z) < 60,
      );
      if (
        !near.some(
          (c) =>
            close(h, c) && (touches(h.vertices, c.vertices) || touches(c.vertices, h.vertices)),
        )
      )
        continue;
      h.canopy = true;
      h.h = 3;
      canopies.push(h);
    }
  // Lo mismo con las cajas grandes: GBA corta un hipermercado en una planta grande y varios
  // rectángulos pegados (entrada, carga y descarga, el local de al lado). Sueltos salían como
  // edificios de techo rojo con ventanas pegados al Jumbo. Un pedazo de menos de un tercio de la
  // caja que la toca es parte de ella: misma fachada lisa, misma altura o algo menos.
  const boxes = out.filter((h) => h.box);
  for (let pass = 0; pass < 2 && boxes.length; pass++)
    for (const h of out) {
      yield;
      if (h.box || h.canopy || h.area < 20) continue;
      const host = boxes.find(
        (b) =>
          h.area < b.area / 3 &&
          Math.hypot(b.x - h.x, b.z - h.z) < 250 &&
          close(h, b) &&
          (touches(h.vertices, b.vertices) || touches(b.vertices, h.vertices)),
      );
      if (!host) continue;
      h.box = true;
      h.antes = h.h;
      h.h = Math.min(host.h, Math.max(5, h.h));
      h.zone ||= host.zone;
      boxes.push(h);
    }
  const C = 50,
    cells = new Map();
  const key = (x, z) => Math.floor(x / C) + "," + Math.floor(z / C);
  for (const h of out) {
    const k = key(h.x, h.z);
    if (!cells.has(k)) cells.set(k, { built: 0, heights: [] });
    const c = cells.get(k);
    c.built += h.area;
    if (h.known !== false) c.heights.push(h.h);
  }
  for (const h of out) {
    yield;
    const a = Math.floor(h.x / C),
      b = Math.floor(h.z / C);
    let built = 0;
    const heights = [];
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        const c = cells.get(a + u + "," + (b + v));
        if (!c) continue;
        built += c.built;
        heights.push(...c.heights);
      }
    h.coverage = Math.min(1, built / (3 * C) ** 2);
    // En el centro lleno no hay hipermercados sueltos: lo grande en uso comercial es una galería, un banco o un shopping con
    // frente a la calle. Con la regla de la caja, la peatonal de Rosario salía de paredones de paneles sin una sola puerta.
    if (h.box && h.coverage > (h.area > 4500 ? 0.62 : 0.45)) {
      h.box = false;
      h.h = h.antes;
    }
    // Zona de torres: varios vecinos con altura y la mediana alta. Los que traen altura son casi
    // siempre los edificios altos (son los que se mapean), así que la mediana no sirve como altura
    // de los demás: con eso el centro de Rosario quedaba un bosque de torres.
    heights.sort((p, q) => p - q);
    h.towers = heights.length >= 4 && heights[heights.length >> 1] > 15;
    // Pico suelto: una planta chica de 9 m o más (GBA) en un barrio bajo, con menos del 5 % de los
    // vecinos (150 m) de esa altura (o menos de 3: los árboles altos van en grupo, en r4 eran tres). En Escobar (r4 y una muestra de 8 de 175 casos) eran casillas,
    // casas o nada bajo árboles altos: GBA mide la altura desde el satélite y se lleva la copa. Los
    // del centro tienen del 7 al 17 % de vecinos altos y quedan. Lo etiquetado en OSM no se toca.
    if (!h.tagged && h.known !== false && h.area < 200 && h.h >= 9 && heights.length >= 6) {
      const tall = heights.filter((v) => v >= 9).length - 1;
      if (tall < Math.max(3, 0.05 * heights.length) && heights[heights.length >> 1] < 5)
        h.h = h.canopy ? 3.4 : 6.2;
    }
    if (h.known !== false || h.zone === "industrial" || h.box || h.canopy)
      continue;
    if (h.coverage <= 0.35 && !h.towers) continue;
    const seed = Math.abs(Math.round(h.x * 13 + h.z * 7));
    h.h = 3.1 * lotFloors(seed, h.coverage, h.towers) + 0.4;
    // Una casa chica entre edificios sigue siendo de uno o dos pisos.
    if (h.area < 140) h.h = Math.min(h.h, 7);
  }
  return out.flatMap((h) =>
    // Sólo en zona urbana: en el campo un edificio grande sin altura suele ser un galpón de verdad.
    h.known === false &&
    !h.zone &&
    !h.box &&
    !h.canopy &&
    h.area > 300 &&
    h.coverage > 0.3
      ? splitMerged(h)
      : [h],
  );
}

// Largo y ancho de una planta, medidos sobre su lado más largo.
function extent(v) {
  let best = 0,
    ux = 1,
    uz = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length],
      L = Math.hypot(c - a, d - b);
    if (L > best) [best, ux, uz] = [L, (c - a) / L, (d - b) / L];
  }
  let t0 = Infinity,
    t1 = -Infinity,
    o0 = Infinity,
    o1 = -Infinity;
  for (const [a, b] of v) {
    const t = a * ux + b * uz,
      o = -a * uz + b * ux;
    t0 = Math.min(t0, t);
    t1 = Math.max(t1, t);
    o0 = Math.min(o0, o);
    o1 = Math.max(o1, o);
  }
  return [Math.max(t1 - t0, o1 - o0), Math.min(t1 - t0, o1 - o0)];
}

/** Qué parte del contorno da a una calle a menos de unos 8 m (la línea municipal), de 0 a 1. */
export function sobreVereda(house, overlaps) {
  const v = house.vertices,
    n = v.length;
  let total = 0,
    calle = 0;
  for (let k = 0; k < n; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % n],
      len = Math.hypot(c - a, d - b);
    total += len;
    if (len < 2.5) continue;
    // Por tramos de unos 12 m: un frente de media cuadra puede dar a la calle sólo en una punta. El lado de afuera, por el
    // punto que no cae en la planta (con el centro solo, una planta en L se equivoca).
    const m = Math.ceil(len / 12),
      ux = (d - b) / len,
      uz = (a - c) / len;
    for (let j = 0; j < m; j++) {
      const x = a + ((c - a) * (j + 0.5)) / m,
        z = b + ((d - b) * (j + 0.5)) / m,
        s = contains(v, x + ux * 0.4, z + uz * 0.4) ? -1 : 1;
      for (const r of [3.5, 6.5]) {
        const road = overlaps(x + ux * s * r, z + uz * s * r, 1.5);
        if (!road || road[5] === "service") continue;
        calle += len / m;
        break;
      }
    }
  }
  return total ? calle / total : 0;
}
// Pisos de cada lote partido: en el centro (mucho construido) mezcla de casas viejas de 1 a 3
// pisos y edificios; en los barrios, casi todo de 1 o 2.
function lotFloors(seed, coverage, towers) {
  const r = (seed % 100) / 100;
  if (towers)
    return r < 0.2
      ? 1
      : r < 0.45
        ? 2
        : r < 0.6
          ? 3
          : r < 0.75
            ? 4 + (seed % 3)
            : 7 + (seed % 8);
  if (coverage > 0.5)
    return r < 0.25
      ? 1
      : r < 0.6
        ? 2
        : r < 0.75
          ? 3
          : r < 0.85
            ? 4 + (seed % 3)
            : 7 + (seed % 6);
  return r < 0.6 ? 1 : r < 0.95 ? 2 : 3;
}

/**
 * Overture junta en un solo polígono las casas pegadas entre medianeras (en Rosario, el 65 % del
 * área construida estaba en polígonos de más de 400 m²) y se dibujaban como un galpón o un bloque
 * enorme. Se parte en lotes de 8,66 m (10 varas) alineados con el lado más largo; cada lote toma
 * su altura. Lo que queda a más de 14 m del borde es el fondo de los lotes (patios y árboles,
 * como se ve en la foto) y no se construye.
 */
export function splitMerged(house) {
  const v = house.vertices;
  let best = 0,
    angle = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length],
      L = Math.hypot(c - a, d - b);
    if (L > best) {
      best = L;
      angle = Math.atan2(d - b, c - a);
    }
  }
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const local = v.map(([x, z]) => [
    (x - house.x) * cs + (z - house.z) * sn,
    -(x - house.x) * sn + (z - house.z) * cs,
  ]);
  const world = ([u, w]) => [
    house.x + u * cs - w * sn,
    house.z + u * sn + w * cs,
  ];
  const us = local.map((p) => p[0]),
    ws = local.map((p) => p[1]);
  const u0 = Math.min(...us),
    u1 = Math.max(...us),
    w0 = Math.min(...ws),
    w1 = Math.max(...ws);
  // Recorte del polígono con un rectángulo (Sutherland-Hodgman).
  const clip = (poly, axis, value, keepAbove) => {
    const out = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k],
        q = poly[(k + 1) % poly.length];
      const pin = keepAbove ? p[axis] >= value : p[axis] <= value,
        qin = keepAbove ? q[axis] >= value : q[axis] <= value;
      if (pin) out.push(p);
      if (pin !== qin) {
        const t = (value - p[axis]) / (q[axis] - p[axis]);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    return out;
  };
  const edge = (x, z) => {
    let d = Infinity;
    for (let k = 0; k < local.length; k++) {
      const [a, b] = local[k],
        [c, e] = local[(k + 1) % local.length],
        dx = c - a,
        dz = e - b,
        t = Math.max(
          0,
          Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)),
        );
      d = Math.min(d, Math.hypot(x - a - t * dx, z - b - t * dz));
    }
    return d;
  };
  const LOT = 8.66,
    pieces = [];
  for (let u = u0; u < u1 - 0.5; u += LOT)
    for (let w = w0; w < w1 - 0.5; w += LOT) {
      let poly = clip(local, 0, u, true);
      poly = clip(poly, 0, u + LOT, false);
      poly = clip(poly, 1, w, true);
      poly = clip(poly, 1, w + LOT, false);
      if (poly.length < 3) continue;
      let area = 0,
        cx = 0,
        cz = 0;
      for (let k = 0; k < poly.length; k++) {
        const [a, b] = poly[k],
          [c, d] = poly[(k + 1) % poly.length];
        area += a * d - b * c;
        cx += a;
        cz += b;
      }
      area = Math.abs(area) / 2;
      if (area < 14) continue;
      cx /= poly.length;
      cz /= poly.length;
      if (edge(cx, cz) > 14) continue;
      const vertices = poly.map(world);
      const [x, z] = world([cx, cz]);
      const seed = Math.abs(Math.round(x * 31.7 + z * 17.3));
      pieces.push({
        known: false,
        split: true,
        vertices,
        x,
        z,
        area,
        coverage: house.coverage,
        towers: house.towers,
        h: 3.1 * lotFloors(seed, house.coverage, house.towers) + 0.4,
      });
    }
  return pieces.length ? pieces : [house];
}
/**
 * La casa sin lo que pisa de los lugares reservados (hitos, talleres, estaciones), o null si no queda nada. Con que una punta tocara
 * uno se borraba entera, y en un centro la mancha del satélite es media cuadra: frente a la plaza de Escobar, al lado de la
 * Municipalidad, quedaba un baldío.
 */
export function recortada(house, sites) {
  let v = house.vertices;
  if (!clearApron(v, sites)) return house;
  if ((house.area ?? 0) < 60) return null; // de una casa chica quedaría una rebanada
  const hechos = new Set();
  for (const s of sites) {
    if (!clearApron(v, [s])) continue;
    if (s.pista?.lotes) {
      if (hechos.has(s.pista)) continue;
      hechos.add(s.pista);
      for (const q of s.pista.lotes) if (!(v = sinLote(v, [q.x, q.z, q.c ?? 1, q.s ?? 0, (q.r ?? q.hw) + 1, (q.r ?? q.hd) + 1], true))) return null;
    } else if (s.c !== undefined && s.aw && !s.costado) {
      if (!(v = sinLote(v, [s.x, s.z, s.c, s.s, s.aw + 1, s.ad + 1]))) return null;
    } else return null;
  }
  // Lo que queda tiene que ser un edificio posible: 45 m² y nada más angosto que ~5 m.
  let A = 0, x = 0, z = 0, P = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k], [c, d] = v[(k + 1) % v.length], f = (a - v[0][0]) * (d - v[0][1]) - (c - v[0][0]) * (b - v[0][1]);
    (A += f), (P += Math.hypot(c - a, d - b)), (x += f * (a + c + v[0][0])), (z += f * (b + d + v[0][1]));
  }
  if (Math.abs(A) / 2 < 45 || Math.abs(A) / P < 2.5 || clearApron(v, sites)) return null;
  return Object.assign(house, { vertices: v, x: x / A / 3, z: z / A / 3, area: Math.abs(A) / 2 });
}
/** ¿Una pared cruza el lote sin que ninguna esquina caiga adentro? Un edificio largo quedaba parado encima de la estación (Córdoba, Duarte Quirós). */
function cruzaLote(v, s) {
  if (s.c === undefined || s.s === undefined || !(s.aw > 0) || s.costado || s.pista) return false;
  const U = s.aw - 0.5, V = s.ad - 0.5, local = ([x, z]) => [(x - s.x) * s.c + (z - s.z) * s.s, (z - s.z) * s.c - (x - s.x) * s.s];
  let a = local(v[v.length - 1]);
  for (const p of v) {
    const b = local(p), dx = b[0] - a[0], dz = b[1] - a[1];
    let t0 = 0, t1 = 1, hay = true;
    for (const [d, q] of [[-dx, a[0] + U], [dx, U - a[0]], [-dz, a[1] + V], [dz, V - a[1]]]) {
      if (d === 0) { if (q < 0) hay = false; continue; }
      const t = q / d;
      if (d < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
    if (hay && t0 < t1) return true;
    a = b;
  }
  return false;
}
export function clearApron(v, sites) {
  if (!sites.length) return false;
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const [x, z] of v) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  return sites.some(
    (site) =>
      // Lejos de la caja de la casa no hace falta mirar punto por punto (la playa, girada, entra en aw + ad).
      !(site.x < x0 - (site.aw + site.ad + 1) || site.x > x1 + (site.aw + site.ad + 1) || site.z < z0 - (site.aw + site.ad + 1) || site.z > z1 + (site.aw + site.ad + 1)) &&
      (contains(v, site.x, site.z) || v.some(([x, z]) => site.edge(x, z) < 0.8) || cruzaLote(v, site)),
  );
}

const CERCA = 500; // metros: hasta dónde apura una celda que falta (Neighborhood.update)
export class Neighborhood {
  // lazy: no lo arma; queda en `steps` para repartirlo entre cuadros (world.js `stepped`). De una vez eran 335 ms seguidos
  // manejando por Córdoba.
  constructor(group, data, sites, height, overlaps, shops, poi, lazy = false) {
    this.steps = this.fill(data, sites, height, overlaps, shops, poi);
    this.group = group;
    this.data = data;
    this.cells = new Map();
    this.height = height;
    this.overlaps = overlaps;
    this.near = [];
    if (!lazy) while (!this.steps.next().done);
  }
  /** Parte de los frentes de la calle r que son locales a la altura de (x, z): eje.js. 0 fuera de una avenida. */
  ejeEn(x, z, r) {
    if (!AVENIDA.has(r?.[5])) return 0;
    const casas = [];
    for (let i = Math.floor((x - 110) / 128); i <= Math.floor((x + 110) / 128); i++)
      for (let j = Math.floor((z - 110) / 128); j <= Math.floor((z + 110) / 128); j++) casas.push(...(this.cells.get(i + "," + j)?.houses || []));
    return eje(casas, r, x, z, this.poiPobre);
  }
  // Los lotes sin edificio de linea.js, en la celda de su frente. Antes de armar nada.
  cercar(lotes) {
    for (const l of lotes) {
      const i = Math.floor(l.x / 128),
        j = Math.floor(l.z / 128),
        key = i + "," + j;
      if (!this.cells.has(key)) this.cells.set(key, { x: i * 128 + 64, z: j * 128 + 64, houses: [], meshes: [], edges: [] });
      (this.cells.get(key).lotes ||= []).push(l);
    }
  }
  /** Los muros de contención (contencion.js), cada uno en su celda. */
  contener(muros) {
    for (const m of muros) {
      const i = Math.floor(m.p[0] / 128),
        j = Math.floor(m.p[1] / 128),
        key = i + "," + j;
      if (!this.cells.has(key)) this.cells.set(key, { x: i * 128 + 64, z: j * 128 + 64, houses: [], meshes: [], edges: [] });
      (this.cells.get(key).muros ||= []).push(m);
    }
  }
  /** ¿Tiene esta pared otro edificio pegado (a menos de 3 m)? */
  pegada(house, a, b, c, d) {
    const len = Math.hypot(c - a, d - b) || 1,
      ux = (d - b) / len,
      uz = (a - c) / len;
    for (const f of [0.15, 0.5, 0.85]) {
      const x = a + (c - a) * f,
        z = b + (d - b) * f,
        s = contains(house.vertices, x + ux * 0.4, z + uz * 0.4) ? -1 : 1;
      for (const r of [1, 2.8]) {
        const X = x + ux * s * r,
          Z = z + uz * s * r,
          i = Math.floor(X / 128),
          j = Math.floor(Z / 128);
        for (let p = i - 1; p <= i + 1; p++)
          for (let q = j - 1; q <= j + 1; q++)
          {
            // Centro y radio de cada casa, seguidos en un arreglo: leerlos de cada una (seis puntos por pared contra las nueve celdas) era la
            // cuarta parte de lo que tarda en armarse una celda del centro de Córdoba.
            const cell = this.cells.get(p + "," + q);
            if (!cell) continue;
            const casas = cell.houses;
            let C = cell.circulos;
            if (!C || C.de !== casas || C.length !== casas.length * 3) {
              C = cell.circulos = new Float64Array(casas.length * 3);
              C.de = casas;
              casas.forEach((h, k) => ((C[k * 3] = h.x), (C[k * 3 + 1] = h.z), (C[k * 3 + 2] = h.canopy ? -1 : Math.sqrt(h.area || 200) * 1.6 + 4)));
            }
            for (let k = 0; k < C.length; k += 3)
              if (Math.abs(C[k] - X) < C[k + 2] && Math.abs(C[k + 1] - Z) < C[k + 2] && casas[k / 3] !== house && contains(casas[k / 3].vertices, X, Z)) return true;
          }
      }
    }
    return false;
  }
  /** El lote sin edificio (linea.js) que hay en (x, z), o nada: barrio.js no pone ahí su cerco ni su baldío. */
  loteEn(x, z) {
    const i = Math.floor(x / 128),
      j = Math.floor(z / 128);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const l of this.cells.get(a + "," + b)?.lotes || []) if (Math.abs(l.x - x) < 26 && Math.abs(l.z - z) < 26 && contains(l.p, x, z)) return l;
  }
  *fill(data, sites, height, overlaps, shops, poi) {
    const kept = [];
    for (const house of data) {
      yield;
      if (!recortada(house, sites)) continue;
      const { x, z } = house;
      // Con un paso (yieldToService) la calle de servicio puede ir por el medio.
      const on = overlaps(x, z, -1);
      if (on && !(house.pasos && on[5] === "service")) continue;
      // Planta enorme sobre la vereda, en plena ciudad: colegio, convento, hospital o estación, con pisos y ventanas.
      // Un hipermercado está retirado, con la playa adelante (Bv. Gálvez, Santa Fe, era un paredón liso de 13 m).
      if (house.box && house.antes && !house.uso && house.zone !== "retail" && (house.coverage ?? 0) > 0.35 && sobreVereda(house, overlaps) > 0.22) {
        house.box = false;
        house.institucion = true;
        house.h = Math.max(6.5, house.antes);
      }
      kept.push(house);
      const i = Math.floor(x / 128),
        j = Math.floor(z / 128),
        key = i + "," + j;
      if (!this.cells.has(key))
        this.cells.set(key, {
          x: i * 128 + 64,
          z: j * 128 + 64,
          houses: [],
          meshes: [],
          edges: [],
        });
      house.base = height(x, z);
      this.cells.get(key).houses.push(house);
    }
    // El local de la estación de servicio: el edificio chico más cercano a la playa, a 15 m o menos
    // del borde. En la foto de la Shell de Alberdi (Escobar, s9) es vidriera abajo, vidrio arriba y
    // la franja de la bandera; sin esto era una casa más, pintada de color durazno. Uno solo por
    // estación: la playa estimada (25 × 25 m) suele tapar el local real y deja al de al lado.
    for (const site of sites) {
      if (site.taller || site.costado) continue;
      yield;
      let best = null,
        gap = 15;
      for (const house of kept) {
        if ((house.area || 0) > 700 || house.h > 12) continue;
        const e = Math.min(...house.vertices.map(([a, b]) => site.edge(a, b)));
        if (e < gap) (gap = e), (best = house);
      }
      if (best) best.station = BRANDS[site.brand] || [0x245678, 0x62b7c7, 0xf2f3f2];
    }
    for (const shop of shops) {
      yield;
      const i = Math.floor(shop.x / 128),
        j = Math.floor(shop.z / 128);
      let match,
        dist = 8;
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++) {
          for (const home of this.cells.get(a + "," + b)?.houses || []) {
            const v = home.vertices;
            if (contains(v, shop.x, shop.z)) {
              dist = 0;
              match = home;
              break;
            }
            if (home.sobreAgua || Math.hypot(home.x - shop.x, home.z - shop.z) > 45) continue; // el del muelle, sólo si el punto cae adentro
            for (let k = 0; k < v.length; k++) {
              const gap = closest(shop.x, shop.z, [
                ...v[k],
                ...v[(k + 1) % v.length],
              ]).d;
              if (gap < dist) {
                match = home;
                dist = gap;
              }
            }
          }
        }
      if (match && shop.type === "church") {
        // Una nave tiene la altura de tres o cuatro pisos aunque GBA la mida más baja.
        if ((match.area || 0) >= 80 && !match.box && !match.institucion) {
          match.church = true;
          match.h = Math.min(18, Math.max(9, match.h));
        }
      } else if (match && (shop.type === "school" || shop.type === "jardin")) {
        if ((match.area || 0) >= 60 && !match.box && !match.church && match.h < 13) (match.school = true), (match.publico ||= shop.type === "jardin" ? "jardin" : "escuela");
      } else if (match && PUBLICOS.has(shop.type)) {
        if ((match.area || 0) >= 60 && !match.box && !match.church && !match.school) {
          match.publico = shop.type;
          if (match.area >= 300) match.institucion = true;
        }
      } else if (match) match.shop = shopNames.indexOf(shop.type);
    }
    // Locales de Overture: la planta que contiene el punto o la más cercana a menos de 6 m (el punto
    // suele caer sobre la vereda, en la dirección). Con el mosaico bien cubierto (150 lugares o más
    // en la tesela, como en el centro de Escobar o Rosario), lo que no tiene local casi nunca lo
    // tiene: el azar de los locales baja a un cuarto (build).
    this.poiDense = (poi?.all || 0) >= 150;
    this.poiPobre = sinComercios(poi?.all || 0, kept.length);
    const near = new Map();
    for (const p of poi?.shops || []) {
      const k = Math.floor(p.x / 40) + "," + Math.floor(p.z / 40);
      if (!near.has(k)) near.set(k, []);
      near.get(k).push(p);
    }
    // Locales a menos de 40 m de cada planta: la calle comercial, aunque el punto de cada uno caiga
    // corrido (la dirección se ubica sobre la cuadra, no en la puerta).
    for (const house of data) {
      yield;
      const a0 = Math.floor(house.x / 40),
        b0 = Math.floor(house.z / 40);
      let count = 0;
      for (let a = a0 - 1; a <= a0 + 1; a++)
        for (let b = b0 - 1; b <= b0 + 1; b++)
          for (const p of near.get(a + "," + b) || [])
            if (Math.hypot(p.x - house.x, p.z - house.z) < 40) count++;
      house.poiNear = count;
    }
    for (const p of poi?.shops || []) {
      yield;
      if (!p.sure) continue;
      const i = Math.floor(p.x / 128),
        j = Math.floor(p.z / 128);
      let match,
        dist = 6;
      for (let a = i - 1; a <= i + 1 && dist > 0; a++)
        for (let b = j - 1; b <= j + 1 && dist > 0; b++)
          for (const home of this.cells.get(a + "," + b)?.houses || []) {
            const v = home.vertices;
            if (contains(v, p.x, p.z)) {
              dist = 0;
              match = home;
              break;
            }
            if (home.sobreAgua || Math.hypot(home.x - p.x, home.z - p.z) > 45) continue;
            for (let k = 0; k < v.length; k++) {
              const gap = closest(p.x, p.z, [...v[k], ...v[(k + 1) % v.length]]).d;
              if (gap < dist) {
                match = home;
                dist = gap;
              }
            }
          }
      if (match) match.pois = (match.pois || 0) + 1;
    }
  }
  // until: hasta qué momento (performance.now()) se puede armar en este cuadro (World.cull reparte
  // el tiempo). Se arma de la celda más cercana a la más lejana; una sin armar a menos de 150 m (sus
  // paredes son las de los choques) se arma aunque no quede tiempo. Antes se armaban en el mismo
  // cuadro todas las celdas del radio (más de 100 al llegar, y todas otra vez al llegar la ortofoto):
  // tirones de uno a cuatro segundos (survey/rendimiento.mjs, README "Rendimiento").
  // near: ese radio de 150 m (World.stream lo agranda de a poco en la carga del viaje).
  update(x, z, range, until = Infinity, hold, near = 150) {
    this.near = [];
    mirarClima(this.ll, x, z);
    const todo = [];
    for (const cell of this.cells.values()) {
      const dist = Math.hypot(cell.x - x, cell.z - z);
      if (dist < 205) this.near.push(cell);
      // Los autos de los playones: de cerca el modelo, después la caja (como los de la vereda, barrio.js) y a dos cuadras nada:
      // las medianeras los tapan y cada modelo es una malla más.
      if (cell.autos) {
        for (const m of cell.autos) m.visible = dist < Math.min(170, cuantoDibujo.barrio);
        if (dist < 170 && !(Math.hypot(x - cell.lodX, z - cell.lodZ) < 4)) parkedLod(cell.autos, (cell.lodX = x), (cell.lodZ = z), cuantoDibujo.autos);
      }
      if (dist > dibujo.frentes + 50 && cell.detail) {
        soltar(cell.detail);
        cell.detail = null;
        cell.detailVersion = undefined;
      }
      if (dist > range + 125) {
        if ((dist > range + 360 || cell.stale) && cell.built) this.release(cell);
        else if (dist > range + 360) this.abandona(cell);
        continue;
      }
      if (!cell.built || cell.stale || cell.obra || (dist < dibujo.frentes && cell.detailVersion !== this.detailVersion(cell)))
        todo.push([dist, cell]);
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [dist, cell] of todo) {
      // La que falta a menos de CERCA metros tiene unos milisegundos más por cuadro: a cuatro por cuadro, con una tesela recién entrada, el
      // auto llegaba a 150 m de una manzana todavía vacía.
      // Más que las veredas (barrio.js, que va antes en el cuadro): con lo mismo se lo llevaban ellas y a las casas no les quedaba nada.
      // Y a menos de 300, más o menos una celda entera por cuadro, como antes de repartirlas: ahí un hueco se nota más que un cuadro largo.
      // Más allá, algo también: sin nada, en Laferrere las de 800 m recién se armaban al pasar los 500.
      const hasta = cell.built ? until : until + (dist < 300 ? 20 : dist < CERCA ? 12 : 9);
      if (performance.now() > hasta && (dist > near || cell.built)) continue;
      if (!cell.built || cell.stale || cell.obra) {
        // Celda vieja (repaint, raise, applyOrtho): se ve la anterior hasta tener la nueva. La que falta y está encima, de una vez.
        const old = cell.built ? cell.meshes : [];
        if (!this.sigue(cell, dist <= near && !cell.built ? Infinity : hasta)) continue;
        cell.built = true;
        hold?.(...cell.meshes);
        // Quietas: matrices calculadas una vez, three no las recorre en cada cuadro.
        for (const m of cell.meshes) {
          m.updateMatrixWorld(true);
          m.matrixWorldAutoUpdate = false;
        }
        for (const m of old) {
          m.removeFromParent();
          m.geometry.dispose();
        }
      }
      // El relieve de los frentes, después de armar la celda (build cambia house.storefront).
      const version = this.detailVersion(cell);
      if (dist < dibujo.frentes && cell.detailVersion !== version) {
        if (cell.detail) soltar(cell.detail);
        const chunk = new Chunk(),
          carteles = new Chunk(WALL_STRIPS);
        for (const h of cell.houses) {
          if (h.villa) continue; // sin el relieve de los frentes de suburb.js (villa.js)
          detailHouse(h, chunk);
          for (const b of h.balconies || [])
            if (!isCovered(h, ...b.key)) balconies(chunk, ...b);
          for (const w of h.awnings || []) if (!isCovered(h, ...w.key)) awnings(chunk, ...w);
          for (const { key, k, mirror, caras } of h.carteles || []) {
            if (isCovered(h, ...key)) continue;
            carteles.cartel(caras[0], k, mirror);
            chunk.add(caras[1], 0x4a4c4e);
            chunk.add(caras[2], 0x8b8d8e);
          }
          // Marcos de las ventanas de arriba de los frentes con molduras (regional-piezas.js).
          for (const m of h.molduras || []) if (!isCovered(h, ...m.key)) moldurasCerca((p, col) => chunk.add(p, col), m);
          for (const [que, w, seed, mirror] of h.cerca || []) {
            const liso = (p, col) => chunk.add(p, col);
            if (que === "azotea") sobreTecho(liso, w);
            else if (que === "conductos") conductos(liso, w);
            else naveDeCerca({ liso, cartel: (p, k) => carteles.cartel(p, k, mirror, ROTULOS) }, w, seed);
          }
        }
        for (const r of cell.rejas || []) barrotes(r, (p, col) => chunk.add(p, col));
        const letras = carteles.mesh(walls);
        cell.detail = chunk.mesh(solid);
        if (letras) letras.castShadow = false;
        if (cell.detail) {
          if (letras) cell.detail.add(letras);
          this.group.add(cell.detail);
          hold?.(cell.detail);
        }
        cell.detailVersion = version;
      }
    }
  }
  detailVersion(cell) {
    return cell.houses.reduce((n, h) => n + (h.frontVersion || 0), 0);
  }
  // Armar una celda del centro de Córdoba tarda 17 ms y hasta más de 40: de un tirón era el tirón más repetido al manejar. `sigue`
  // avanza hasta `until` y devuelve si terminó; lo que falta, en los cuadros que siguen. Mientras tanto la celda no cambia para nadie: lo
  // que se va armando (mallas, autos de los playones, paredes para chocar) queda en `cell.obra` y se cambia todo junto al final.
  sigue(cell, until) {
    if (!cell.obra) {
      cell.stale = false;
      cell.obra = { pasos: this.armar(cell), meshes: [], edges: [], autos: null, baldios: undefined, rejas: undefined };
    }
    const { obra } = cell,
      cambia = () => {
        for (const k of ["meshes", "edges", "autos", "baldios", "rejas"]) [cell[k], obra[k]] = [obra[k], cell[k]];
      };
    let fin = false;
    cambia();
    try {
      // Uno por lo menos: con el tiempo ya gastado en otra cosa, una celda no puede quedar parada para siempre.
      do fin = obra.pasos.next().done;
      while (!fin && performance.now() < until);
    } catch (e) {
      cambia(); // queda la celda de antes, entera
      this.abandona(cell);
      throw e;
    }
    if (fin) {
      this.sacarAutos(obra); // los de la celda anterior
      cell.obra = null;
      for (const m of cell.autos || []) m.visible = true;
      return true;
    }
    for (const m of cell.autos || []) m.visible = false;
    cambia();
    return false;
  }
  /** Tira lo que se estaba armando: la celda quedó lejos, se fue o cambió algo de sus casas. */
  abandona(cell) {
    if (!cell.obra) return;
    cell.obra.pasos.return();
    this.sacarAutos(cell.obra);
    cell.obra = null;
  }
  release(cell) {
    this.abandona(cell);
    for (const m of cell.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.sacarAutos(cell);
    cell.meshes = [];
    cell.edges = [];
    cell.built = false;
    cell.stale = false;
  }
  // Comparten la geometría con los demás estacionados: se suelta sólo la instancia.
  sacarAutos(cell) {
    for (const m of cell.autos || []) m.removeFromParent(), m.dispose();
    cell.autos = null;
  }
  // Rearmar una celda: queda marcada y update la rearma cuando le toca (lo viejo se ve mientras).
  restale(cell) {
    this.abandona(cell); // mitad con lo de antes y mitad con lo de ahora, no
    if (cell.built) cell.stale = true;
    cell.detailVersion = undefined;
  }
  // Paredes de las casas para los choques (collide.js), con 0,1 m de medio espesor.
  obstacles(x, z, R, out) {
    const r = 0.1;
    for (const cell of this.near) {
      if (Math.abs(x - cell.x) > 120 || Math.abs(z - cell.z) > 120) continue;
      for (const e of cell.edges) if (x >= Math.min(e[0], e[2]) - R - r && x <= Math.max(e[0], e[2]) + R + r && z >= Math.min(e[1], e[3]) - R - r && z <= Math.max(e[1], e[3]) + R + r) out.push([e[0], e[1], e[2], e[3], r]);
    }
  }
  hit(x, z) {
    for (const cell of this.near) {
      if (Math.abs(x - cell.x) > 120 || Math.abs(z - cell.z) > 120) continue;
      for (const e of cell.edges)
        if (
          x >= e[4] &&
          x <= e[5] &&
          z >= e[6] &&
          z <= e[7] &&
          closest(x, z, e).d < 1.08
        )
          return true;
    }
    return false;
  }
  // Altura medida en una foto de la calle (panorama.js): se cambia la de la casa y se rearma su
  // celda en el próximo update. Devuelve false si la casa no es de este barrio.
  // Color de la pared medido en una foto de la calle (panorama.js): [r, g, b] 0..255 en sRGB.
  repaint(house, rgb) {
    const cell = this.cells.get(
      Math.floor(house.x / 128) + "," + Math.floor(house.z / 128),
    );
    if (!cell?.houses.includes(house)) return false;
    house.paint = rgb;
    this.restale(cell);
    return true;
  }
  raise(house, h) {
    const cell = this.cells.get(
      Math.floor(house.x / 128) + "," + Math.floor(house.z / 128),
    );
    if (!cell?.houses.includes(house)) return false;
    const local = house.h >= 7.5 !== h >= 7.5;
    house.h = h;
    this.restale(cell);
    // Pasó a tener vidriera (o dejó de tenerla): el frente del lote, que ya estaba armado con reja, se rehace.
    if (local) this.onStorey?.(house);
    return true;
  }
  // Datos medidos en la ortofoto del IGN (ortho.js): techo de cada huella y piletas sueltas.
  applyOrtho(roofs, pools) {
    this.data.forEach((house, n) => {
      // Lo que cierra un hueco (linea.js) no es lo que se ve en la foto: el patio o la copa del árbol.
      if (n * 6 + 6 <= roofs.length && !house.relleno)
        house.roof = roofs.subarray(n * 6, n * 6 + 6);
    });
    for (const p of pools) {
      const key = Math.floor(p.x / 128) + "," + Math.floor(p.z / 128);
      const cell = this.cells.get(key);
      if (!cell) continue;
      p.y = this.height(p.x, p.z);
      (cell.pools ||= []).push(p);
    }
    for (const cell of this.cells.values()) this.restale(cell);
  }
  // La pared de un hipermercado que lleva la entrada: la que tiene una calle (la del estacionamiento cuenta) más cerca, de 14 m o más.
  entradaDe(v, x, z) {
    let mejor = null, menos = Infinity;
    for (let k = 0; k < v.length; k++) {
      const [a, b] = v[k], [c, d] = v[(k + 1) % v.length], len = Math.hypot(c - a, d - b);
      if (len < 14) continue;
      const side = Math.sign((a - x) * (d - b) - (b - z) * (c - a)), ox = (side * (d - b)) / len, oz = (side * (a - c)) / len;
      for (const r of [5, 9, 14, 20, 28, 38, 50, 65]) {
        if (!this.overlaps((a + c) / 2 + r * ox, (b + d) / 2 + r * oz, 2)) continue;
        // Con la calle pegada no entra la marquesina (3,5 m).
        const p = r / Math.sqrt(len), junto = this.overlaps((a + c) / 2 + 3.6 * ox, (b + d) / 2 + 3.6 * oz, 0.2);
        if (!junto && p < menos) (menos = p), (mejor = { a, b, c, d, len, ox, oz });
        break;
      }
    }
    return mejor;
  }
  armarLotes(cell, tops, sides) {
    const autos = [];
    cell.baldios = [];
    cell.rejas = [];
    for (const l of cell.lotes) {
      const q = armarLote(l, this.height, {
        liso: (p, col) => tops.add(p, col),
        pared: (p, col, rep) => sides.add(p, col, 8, rep),
        tapiaDeLadrillo: ladrillo(0xb59a88, 1),
      });
      for (const [a, b, c, d] of q.choques) cell.edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
      if (q.baldio) cell.baldios.push(q.baldio);
      if (q.barrotes) cell.rejas.push(q.barrotes);
      if (q.cartel) sides.cartel(q.cartel, 12, contrario(q.cartel, l.n));
      for (const a of q.autos) autos.push({ ...a, kind: pickKind(a.seed), color: pickColor(a.seed >> 3) });
    }
    if (!autos.length) return;
    cell.autos = parkedMeshes(autos);
    cell.lodX = undefined;
    for (const m of cell.autos) this.group.add(m);
  }
  /** De una vez (pruebas, survey/). */
  build(cell) {
    for (const _ of this.armar(cell));
  }
  // En pasos: uno por casa. Lo de antes del bucle va entero: `houses` ya filtrada es la que leen `pegada`, barrio.js y `cell.circulos`.
  *armar(cell) {
    if (this.vecina) cell.houses = cell.houses.filter((h) => !tapada(h, this.vecina)); // la huella repetida del borde
    const sides = new Chunk(WALL_STRIPS),
      tops = new Chunk(),
      shopfronts = new Chunk(),
      water = new Chunk();
    for (const pool of cell.pools || []) {
      const { x, z, a, b, angle } = pool,
        y = pool.y + 0.05;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const rect = (ea, eb, yy) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([p, q]) => [
          x + p * ea * c - q * eb * s,
          yy,
          z + p * ea * s + q * eb * c,
        ]);
      tops.add(rect(a + 0.45, b + 0.45, y), 0xe4dfd2);
      water.add(rect(a, b, y + 0.02), 0x47b9cf);
    }
    this.sacarAutos(cell);
    if (cell.lotes) this.armarLotes(cell, tops, sides);
    for (const m of this.muelles || [])
      if (Math.abs(m.x - cell.x) <= 64 && Math.abs(m.z - cell.z) <= 64) {
        const [lat, lon] = this.ll ? this.ll(m.x, m.z) : [0, 0];
        armarMuelle((p, c) => tops.add(p, c), m, this.terreno, lat < -36 && lon < -69); // madera en los lagos del sur
      }
    for (const m of cell.muros || []) {
      for (const [c, que] of caras(m)) tops.add(c, que === "tapa" ? 0x7d796f : que === "remate" ? 0xa39d92 : 0x8f897e);
      const { p: [a, b], q: [c, d] } = m;
      cell.edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
    }
    const popular = cell.houses.some((h) => h.villa) ? new VillaParts(this.overlaps) : null;
    // Región de la celda (regional.js; this.ll lo pone world.js) y planes de vivienda.
    const region = this.ll && !globalThis.__sinRegion ? (cell.region ??= regional(...this.ll(cell.x, cell.z))) : null,
      local = new Chunk(REGION_STRIPS);
    if (region && !cell.planned) cell.planned = planes(cell.houses) + 1;
    for (const house of cell.houses) {
      yield;
      // Barrio popular (villa.js, house.villa de villaHouses): ladrillo hueco, losa, tanque, escaleras.
      if (house.villa && !house.church && !house.school && !house.station && !(house.shop >= 0)) {
        popular.suelo = this.height;
        villaHouse(house, this.height(house.x, house.z), popular, cell.edges);
        continue;
      }
      const { vertices: v, x, z } = house;
      let hData = house.h,
        shop = house.shop;
      const n = v.length;
      const seed = Math.abs(Math.round(v[0][0] * 17 + v[0][1] * 79 + hData * 71));
      const look = lookFor(region, seed, house),
        state = {};
      // Molinos y Purmamarca salían llenos de casas de dos pisos que no existen: el alto del satélite cuenta el pretil y los árboles.
      if (look?.bajo && hData > 4.4 && hData < 7.6) hData = 3.6 + (seed % 5) * 0.15;
      // Un restaurante o un almacén de Tilcara está en una casa de adobe con su letrero, no detrás de 20 m de vidrio (menos los bancos).
      const rubro = look && !look.vidriera && shop >= 0 && shop !== 3 ? [0, 1, 2, 0, 15][shop] : -1;
      house.sinVidriera = rubro >= 0;
      if (rubro >= 0) shop = -1;
      // Chalet (regional.js): el alto medido llega a la cumbrera, así que la pared es sólo la planta
      // baja y lo demás es el techo de teja (antes salían cajas de dos pisos en Mar del Plata).
      const chalet = look?.chalet && n === 4 && chaletRoof(house.roof, look.style);
      let h = chalet ? hData / Math.max(1, Math.round(hData / 3.4)) : hData;
      // Techo de chapa según el censo del departamento y la región (techos.js), o null: lo de siempre.
      const tc = techoPara({ censo: region?.censo, look, seed, house, area: planta(v), chalet });
      // El alto medido llega a la cumbrera: la pared baja lo que sube el faldón.
      if (tc?.rise && !chalet) h = Math.max(Math.min(hData, 2.75 * floorsOf(hData)), hData - tc.rise * 0.6);
      house.pared = h; // el relieve del frente (frontage.js) va con la pared, no con el alto medido
      // Qué paredes dan a la calle: sólo ésas llevan puerta, portón, ventanas grandes y el cartel
      // del local. Antes las cuatro paredes eran frentes (el cartel del supermercado también en el
      // fondo, portones en las medianeras). Si ninguna da a una calle (lote interno, retiro de más
      // de 10 m) se dejan todas como frente.
      const facing = v.map(([a, b], k) => {
        const [c, d] = v[(k + 1) % n],
          len = Math.hypot(c - a, d - b);
        if (len < 2.5) return null;
        const side = Math.sign((a - x) * (d - b) - (b - z) * (c - a)),
          ox = (side * (d - b)) / len,
          oz = (side * (a - c)) / len;
        for (const r of [3.5, 7, 11]) {
          const road = this.overlaps((a + c) / 2 + r * ox, (b + d) / 2 + r * oz, 1.5);
          if (road) return road;
        }
        return null;
      });
      const fronted = facing.some(Boolean);
      // El piso de la casa es el de su frente: con el del centro de la planta, en un lote hondo en pendiente
      // la puerta quedaba 2 m arriba de la vereda (Bv. San Juan, Córdoba).
      let y = this.height(x, z);
      if (fronted && !house.canopy && !house.box) {
        let sum = 0,
          count = 0;
        for (let k = 0; k < n; k++)
          if (facing[k]) (sum += this.height((v[k][0] + v[(k + 1) % n][0]) / 2, (v[k][1] + v[(k + 1) % n][1]) / 2)), count++;
        // En desnivel (una esquina en barranca), que el frente más alto no quede enterrado: abajo aparecen los pisos de más (pisosBajos).
        let hi = -Infinity;
        for (let k = 0; k < n; k++)
          if (facing[k]) for (const f of [0.1, 0.9]) hi = Math.max(hi, this.height(v[k][0] + (v[(k + 1) % n][0] - v[k][0]) * f, v[k][1] + (v[(k + 1) % n][1] - v[k][1]) * f));
        const front = Math.max(y - 6, Math.min(y + 6, Math.max(sum / count, Math.min(hi - 0.8, sum / count + Math.max(0.8, h * 0.3)))));
        // El tope es según el alto: una casa de un piso subida 6 m quedaba como una torre del lado bajo (San Isidro).
        if (Math.abs(front - y) > 0.12) y = front;
      }
      // En ladera, que el terreno no le tape las paredes: sube el piso (del lado bajo van pisos de más, pisosBajos) y, si ni así el techo
      // queda afuera, un piso más. En Iruya y Humahuaca asomaba sólo el techo. Con frente a la calle sube poco: la puerta tiene que llegar.
      if (!house.canopy && !house.box) {
        const alza = enLadera(v, this.height, y, h, fronted);
        (y = alza.y), (h = alza.h);
        house.pared = h;
      }
      house.base = y;
      const desgastar = (s, lk) => marcar([sides, tops, shopfronts], local, { house, seed: s, estilo: lk?.style, material: lk?.material, pisos: floorsOf(hData), base: y, facing });
      desgastar(seed, look);
      let top = y + h;
      const color = house.paint
        ? new T.Color().setRGB(house.paint[0] / 255, house.paint[1] / 255, house.paint[2] / 255, T.SRGBColorSpace)
        : house.station
          ? 0xeef0f0
          : sawBrick(house, seed)
          ? // Fábrica con diente de sierra: casi siempre ladrillo a la vista (San Isidro, si1); la
            // franja 14 ya trae el color del ladrillo, la pared sólo lo matiza.
            [0xd6cdc6, 0xcbc0b6, 0xded3c9][trait(seed, 21, 3)]
          : house.church
          ? [0xe3dac6, 0xd9cdb5, 0xc9bfae, 0xb7826a][trait(seed, 18, 4)]
          : house.school
          ? [0xf1efe8, 0xe9e6dc][trait(seed, 18, 2)]
          : house.gated
          ? // Barrio cerrado o country (plaza.js gated): revoque blanco, crema o gris, alguna de ladrillo.
            [0xf3f0e8, 0xebe5d8, 0xdcd8d0, 0xd8cdb6, 0xb9b3a8, 0xc98f6c][trait(seed, 18, 6)]
          : floorsOf(h) >= 4
          ? colorTorre(seed)
          : house.zone === "industrial"
          ? colorDeNave(seed)
          : look?.color ?? palette[trait(seed, 1, palette.length)];
      let area = 0;
      for (let k = 0; k < n; k++) {
        const [a, b] = v[k],
          [c, d] = v[(k + 1) % n];
        area += a * d - b * c;
      }
      // Con la planta en un sentido la textura de cada pared se veía espejada desde afuera (el cartel
      // de un supermercado de Belgrano, en Escobar, decía "OCADREMREPUS"): se da vuelta la u.
      const mirror = area > 0;
      // La bandera de la escuela, en la primera pared que da a la calle (local: la celda se rearma).
      let flagged = false;
      const oldBrick = sawBrick(house, seed);
      area = Math.abs(area) / 2;
      const info = house.roof,
        kind = info ? info[3] : 0;
      if (kind === 4) {
        // La huella es una pileta: borde de venecitas y agua, sin paredes ni colisión.
        const tris = earcut(v.flat());
        const inner = v.map(([a, b]) => {
          const dx = a - x,
            dz = b - z,
            L = Math.hypot(dx, dz) || 1,
            k = Math.max(0.4, 1 - 0.4 / L);
          return [x + dx * k, z + dz * k];
        });
        for (let i = 0; i < tris.length; i += 3) {
          tops.add(
            [tris[i], tris[i + 1], tris[i + 2]].map((t) => [
              v[t][0],
              y + 0.05,
              v[t][1],
            ]),
            0xe4dfd2,
          );
          water.add(
            [tris[i], tris[i + 1], tris[i + 2]].map((t) => [
              inner[t][0],
              y + 0.07,
              inner[t][1],
            ]),
            0x47b9cf,
          );
        }
        continue;
      }
      const measured = info && info[0] >= 0 && kind !== 5;
      if (house.glorieta) {
        glorietaDePlaza((p, c) => tops.add(p, c), v, x, y, z, seed, this.height);
        for (let k = 0; k < n; k++) {
          const [a, b] = v[k], [c, d] = v[(k + 1) % n];
          cell.edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
        }
        continue;
      }
      if (house.canopy) {
        // Media sombra: techo liviano a 3 m sobre caños, sin paredes (se pasa por abajo).
        const shade = measured
          ? new T.Color(info[0], info[1], info[2]).convertSRGBToLinear()
          : new T.Color(0x9aa09a);
        const roofAt = v.map(([a, b]) => [a, y + 3, b]);
        const tris = earcut(v.flat());
        for (let i = 0; i < tris.length; i += 3)
          tops.add(
            [roofAt[tris[i]], roofAt[tris[i + 1]], roofAt[tris[i + 2]]],
            shade,
          );
        for (let k = 0; k < n; k++) {
          const [a, b] = v[k],
            [c, d] = v[(k + 1) % n],
            len = Math.hypot(c - a, d - b);
          tops.add(
            [
              [a, y + 2.85, b],
              [c, y + 2.85, d],
              [c, y + 3, d],
              [a, y + 3, b],
            ],
            0x6f716e,
          );
          for (let t = 0; t < len - 0.5; t += 5.5) {
            const px = a + ((c - a) * t) / len,
              pz = b + ((d - b) * t) / len;
            // Sin caño en el paso de una calle de servicio.
            if (house.pasos?.some((s) => insideLane([px - 0.1, pz], [px + 0.1, pz], s, 0))) continue;
            tops.add(
              [
                [px - 0.06, y, pz],
                [px + 0.06, y, pz],
                [px + 0.06, y + 2.9, pz],
                [px - 0.06, y + 2.9, pz],
              ],
              0x8d908f,
            );
            tops.add(
              [
                [px, y, pz - 0.06],
                [px, y, pz + 0.06],
                [px, y + 2.9, pz + 0.06],
                [px, y + 2.9, pz - 0.06],
              ],
              0x8d908f,
            );
          }
        }
        continue;
      }
      // Galpón: planta grande y baja en zona industrial, o muy grande fuera del centro. Un
      // edificio grande y alto del centro va con pisos y ventanas. Un hipermercado o depósito
      // (house.box) va como galpón pero con paredes de paneles lisos.
      const box = !!house.box;
      const industrial =
        !house.church &&
        !house.institucion &&
        (box ||
        (area > 490 &&
          h <= 11 &&
          (house.zone === "industrial" ||
            (area > 1500 && (house.coverage ?? 0) < 0.5))));
      // Color del techo: el medido, levantado un poco porque la foto ya trae la sombra del sol.
      const roof = measured
        ? new T.Color(
            Math.min(1, info[0] * 1.12 + 0.02),
            Math.min(1, info[1] * 1.12 + 0.02),
            Math.min(1, info[2] * 1.12 + 0.02),
          ).convertSRGBToLinear()
        : new T.Color(tc?.color ?? look?.roof ?? roofs[trait(seed, 2, roofs.length)]);
      if (tc && measured) roof.setRGB(...chapaMedida(info[0], info[1], info[2]), T.SRGBColorSpace);
      // Una caja grande tiene techo de chapa o membrana: del color medido se queda el brillo y casi
      // nada del tono (la entrada verde o la marquesina roja no son el techo).
      if (box) {
        const l = roof.r * 0.3 + roof.g * 0.59 + roof.b * 0.11;
        roof.lerp(new T.Color(l, l, l * 1.03), measured ? 0.85 : 1);
        if (!measured) roof.setRGB(0.42, 0.43, 0.44);
      }
      // Caída: la medida (contraste entre faldones) o, sin dato, menos techos a dos aguas que
      // antes: en el conurbano la losa plana es mayoría.
      let pitch = measured
        ? info[4]
        : n === 4 && !industrial && h < 8 && (house.gated ? trait(seed, 4, 5) < 3 : look ? look.pitched : trait(seed, 4, 5) < 2)
          ? 1
          : 0;
      // Techo medido plano pero del color de la teja (rojizo) en una región de techos inclinados (chalets
      // de Mar del Plata, regional.js): una losa no es roja, va a dos aguas.
      if (look?.pitched && measured && !pitch && n === 4 && h < 8 && info[0] > 0.3 && info[0] > info[2] * 1.35) pitch = 1;
      // El chalet siempre inclinado: a dos aguas o, una de cada tres, a cuatro aguas.
      if (chalet && !pitch) pitch = seed % 3 ? 1 : 3;
      if (tc) pitch = tc.pitch;
      if (h > 12 || box) pitch = 0;
      // Tres pisos y más de 120 m²: losa, salvo donde se usa el techo inclinado, la cordillera y la Patagonia. La sombra de un tanque o de un
      // vecino daba dos aguas, y en Luján salía un faldón enorme sobre un edificio de locales.
      if (pitch <= 3 && !industrial && !house.church && floorsOf(h) >= 3 && area > 120 && !look?.pitched && !["andino", "patagonia", "gales", "fueguino"].includes(look?.style)) pitch = 0;
      if (house.station) pitch = 0;
      // Bóveda y diente de sierra sólo sobre una planta de cuatro lados.
      if (pitch >= 4 && n !== 4) pitch = 0;
      // Nave de iglesia: a dos aguas con la cumbrera por el lado largo, aunque la ortofoto no lo vea.
      if (house.church && n === 4) pitch = 1;
      const metal = kind === 3 || (industrial && !measured) || !!tc;
      house.techo = [pitch || (tc?.media ? 1 : 0), metal ? 1 : 0, measured ? 1 : 0, pitch && n > 4 && !convex(v) ? 1 : 0];
      house.cerca = null; // lo que se arma con el relieve (update): azotea, conductos, galpón
      house.galpon = industrial;
      // Galpón de cuatro lados: naves a dos aguas, portón y frontis (naves.js). El de diente de sierra o bóveda, el que tiene una calle de servicio
      // por el medio y el de planta irregular siguen como estaban.
      if (industrial && !box && n === 4 && pitch < 4 && !house.pasos && !oldBrick && area > 60) {
        let f = 0, mejor = -1;
        for (let k = 0; k < 4; k++) {
          const l = Math.hypot(v[(k + 1) % 4][0] - v[k][0], v[(k + 1) % 4][1] - v[k][1]) + (facing[k] ? 1e3 : 0);
          if (l > mejor) (mejor = l), (f = k);
        }
        const plan = nave({ liso: (p, c) => tops.add(p, c), muro: (p, c, strip, rep) => sides.add(p, c, strip, rep, mirror) }, {
          v, f, y, h, seed, color, techo: chapaColor(measured ? roof : new T.Color([0xb4b9ba, 0x9da3a5, 0xc6c9c7, 0x8d7d6e, 0xa9b3b0][trait(seed, 2, 5)]), seed), suelo: this.height,
        });
        for (let k = 0; k < 4; k++) {
          const [a, b] = v[k], [c, d] = v[(k + 1) % 4];
          cell.edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
        }
        house.frentes = [], (house.balconies = house.awnings = house.molduras = house.carteles = null), (house.storefront = false), (house.block = false);
        house.cerca = [["nave", plan, seed, mirror]];
        continue;
      }
      // Techo de teja (regional-piezas.js): terracota apagada, no el naranja de la foto; las tejas las
      // dibuja el sombreador de `solid` (tejado). Los faldones van por roofAdd.
      const cubre = cubiertaDe({ tc, pitch, teja: isTeja(roof, look?.style), industrial, metal });
      if (cubre === "chapa" && !tc && measured) roof.setRGB(...chapaMedida(info[0], info[1], info[2]), T.SRGBColorSpace);
      const tile = cubre === "teja" ? tejaColor(roof, seed) : cubre === "chapa" ? chapaColor(roof, seed) : roof;
      const roofAdd = (p) => tops.add(p, tile);
      // Monoblock (complejo FONAVI o de vivienda social): bloque de 3 a 5 pisos lejos de la calle,
      // en el medio del pasto común. Sin pared que dé a la calle todas cuentan como frente: salía con
      // portón de casa y, por sorteo, con locales en planta baja de los cuatro lados.
      const block = !fronted && floorsOf(h) >= 3 && h < 20 && !industrial && !house.church && !house.school && !(house.institucion && house.uso !== "pisos");
      house.block = block;
      // Últimos pisos retirados del frente (cuadra.js): el cuerpo llega hasta `top` y arriba va otro prisma.
      const total = floorsOf(h),
        H0 = h / total;
      const subida = pitch || block || house.pasos || industrial || chalet || house.church || house.school || house.station || shop >= 0 ? null : retiro(v, facing, total, seed, look?.style);
      if (subida) (h -= subida.floors * H0), (top = y + h);
      const cima = subida ? top + subida.floors * H0 : top;
      const high = v.map(([a, b]) => [a, top, b]);
      const visto = !industrial && !oldBrick && !house.church && !house.school && !house.station && ladrilloVisto(look?.style, seed, total, house.paint);
      // Planta baja con locales: en el centro los edificios de 3 pisos o más casi siempre tienen
      // vidrieras o persianas abajo (Bv. San Juan en Córdoba, 25 de Mayo en Escobar) y las casas
      // salían con portón y ventanas con reja. Más en avenidas, en zona comercial y en manzanas
      // llenas; en una calle de barrio, pocos.
      const avenue = facing.some((r) => r && ["primary", "secondary", "tertiary", "trunk"].includes(r[5]));
      const dense = (house.coverage ?? 0) > 0.45;
      const shopChance =
        floorsOf(h) >= 3
          ? avenue || house.zone === "retail" ? 0.85 : 0.4
          : (avenue && dense) || house.zone === "retail"
            ? 0.4
            : 0;
      // Con un local de Overture en la planta (Neighborhood), local seguro si da a la calle. Con el
      // mosaico bien cubierto, la probabilidad sigue a los locales a menos de 40 m: ninguno, casi
      // nunca; 3 o más, calle comercial aunque sean casas bajas; 5 o más, casi todas.
      const near = house.poiNear || 0;
      const cuadra = avenue ? Math.max(...facing.map((r) => this.ejeEn(x, z, r))) : 0; // la avenida comercial (eje.js)
      const chance = avenue && cuadra > 0 ? Math.max(cuadra, floorsOf(h) >= 3 && near ? shopChance : 0, house.zone === "retail" ? 0.4 : 0) : !this.poiDense
        ? shopChance
        : near === 0
          ? shopChance * 0.15
          : near < 3
            ? shopChance
            : Math.max(shopChance, near < 5 ? 0.45 : 0.7);
      // En un pueblo de adobe o un barrio de casas bajas, el comercio es la casa de siempre con un letrero (regional.js, vidriera).
      const comercio =
        !!house.station || rubro >= 0 ||
        (!industrial &&
        !house.church &&
        !house.institucion &&
        !block &&
        !(shop >= 0) &&
        (house.pois > 0 ? fronted : !house.sobreAgua && trait(seed, 15, 100) < (house.vidriado === undefined ? chance : 0.12) * 100)),
        storefront = comercio && !(look && !look.vidriera && !house.station);
      let letrero = comercio && !storefront && fronted;
      house.balconies = null;
      house.awnings = null;
      house.molduras = null;
      house.carteles = null;
      house.frentes = [];
      // La franja del frente. detailHouse (frontage.js) pone el relieve (dintel del portón, ventana
      // de la izquierda, rejas) según la misma: antes usaba seed % 6 y en 5 de cada 6 casas el relieve
      // no coincidía con lo pintado.
      // En un barrio cerrado, sólo los frentes sin rejas (frentes.js: 0, 3 y 5, con portón de cochera).
      house.frontStrip = house.gated ? [0, 3, 5][trait(seed, 3, 3)] : look ? look.frontStrip : trait(seed, 3, 6);
      // detailHouse (frontage.js) no le pone puerta ni rejas en relieve a un local.
      house.storefront = storefront;
      const entera = { color, look, seed, storefront, strip: house.frontStrip, state, rise: 0 };
      // Lo que cruza una calle de servicio queda abierto hasta 4,4 m (yieldToService): cielorraso en toda la planta y
      // las paredes de arriba del paso lisas. Lo demás se ve hueco por dentro (las paredes son de dos caras).
      const gap = Math.min(4.4, Math.max(3, h - 0.6));
      if (house.pasos && h > gap + 0.1) {
        const tris = earcut(v.flat());
        for (let i = 0; i < tris.length; i += 3) tops.add([tris[i + 2], tris[i + 1], tris[i]].map((t) => [v[t][0], y + gap, v[t][1]]), 0xd8d4ca);
      }
      for (const { p: [a, b], q: [c, d], k, open } of wallsOf(v, house.pasos)) {
        const len = Math.hypot(c - a, d - b);
        if (!len) continue;
        if (open) {
          if (h > gap + 0.1) tops.add([[a, y + gap, b], [c, y + gap, d], [c, top, d], [a, top, b]], box ? 0xd2cfc7 : color);
          continue;
        }
        cell.edges.push([
          a,
          b,
          c,
          d,
          Math.min(a, c) - 1.1,
          Math.max(a, c) + 1.1,
          Math.min(b, d) - 1.1,
          Math.max(b, d) + 1.1,
        ]);
        if (box) {
          // Paneles de hormigón de 6 m con junta, zócalo oscuro y una faja arriba.
          const panels = Math.max(1, Math.round(len / 6));
          for (let p = 0; p < panels; p++) {
            const f0 = p / panels,
              f1 = (p + 1) / panels - Math.min(0.02, 0.08 / len),
              at = (f, yy) => [a + (c - a) * f, yy, b + (d - b) * f];
            tops.add(
              [at(f0, y), at(f1, y), at(f1, y + 0.9), at(f0, y + 0.9)],
              0x7d7a74,
            );
            tops.add(
              [
                at(f0, y + 0.9),
                at(f1, y + 0.9),
                at(f1, top - 1.4),
                at(f0, top - 1.4),
              ],
              p % 2 ? 0xd9d6cf : 0xd2cfc7,
            );
            tops.add(
              [
                at(f0, top - 1.4),
                at(f1, top - 1.4),
                at(f1, top + 0.5),
                at(f0, top + 0.5),
              ],
              0x8e9397,
            );
            tops.add(
              [
                at(f1, y),
                at((p + 1) / panels, y),
                at((p + 1) / panels, top + 0.5),
                at(f1, top + 0.5),
              ],
              0x9c9890,
            );
          }
          continue;
        }
        const floors = industrial || house.church ? 1 : floorsOf(h);
        // Frentes de esta pared: uno, o varios lotes con su color, su frente y su pretil si es un bloque
        // largo y bajo de casas pegadas (cuadra.js `lotes`).
        const key = v[k],
          side = Math.sign((a - x) * (d - b) - (b - z) * (c - a)),
          ox = (side * (d - b)) / len,
          oz = (side * (a - c)) / len;
        const cortes =
          facing[k] && total <= 3 && !pitch && !industrial && !house.church && !house.school && !house.station && !house.gated && !house.plan && !(shop >= 0)
            ? lotes(len, seed + k)
            : null;
        const partes = cortes
          ? cortes.map(([f0, f1], i) => {
              const s = seed + 7919 * (k * 16 + i + 1),
                own = house.paint && trait(s, 26, 10) < 4 ? house.paint : null;
              const lk = lookFor(region, s, { vertices: [[0, 0], [9, 0], [9, 12], [0, 12]], h, zone: house.zone, paint: own });
              const P = [a + (c - a) * f0, b + (d - b) * f0, a + (c - a) * f1, b + (d - b) * f1];
              if (house.institucion && house.uso !== "pisos") return { ...entera, visto, P };
              return {
                P,
                look: lk,
                seed: s,
                color: own ? color : (lk?.color ?? palette[trait(s, 1, palette.length)]),
                visto: ladrilloVisto(lk?.style, s, total, own),
                strip: lk ? lk.frontStrip : trait(s, 3, 6),
                storefront: storefront && (house.pois > 0 ? (i + seed) % cortes.length < house.pois : trait(s, 15, 100) < Math.max(35, chance * 100)),
                state: {},
                rise: [0, 0.25, -0.35, 0.6, 0][trait(s, 27, 5)],
              };
            })
          : [{ ...entera, visto, P: [a, b, c, d] }];
        for (const parte of partes) {
        if (cortes) desgastar(parte.seed, parte.look); // cada lote del bloque, con su pintura
        const { P: [a, b, c, d], color, look, seed, storefront, strip, state, visto, rise } = parte,
          len = Math.hypot(c - a, d - b),
          pared = visto ? ladrillo(color, total) : color;
        // Planta baja de locales o de edificio, de a medios módulos de unos 5,5 m.
        const planta = facing[k] && (storefront || (total >= 4 && !block && !industrial && !house.church && !house.school && !(shop >= 0) && !(house.institucion && house.uso !== "pisos")));
        const huecos = Math.max(1, Math.round(len / 5.5)),
          modulos = Math.max(1, Math.round(len / (shop >= 0 ? 18 : 11)));
        const tope = industrial || oldBrick ? Infinity : undefined; // un portón o un ventanal de fábrica sí llega hasta arriba
        const foot = facing[k] && !house.church && len >= 3 ? pisadas(this.height, a, b, c, d, ox, oz, planta ? huecos : modulos, y, h / floors, tope) : null;
        const tiles = planta ? (house.station ? Array(huecos).fill(4) : plantaBaja(huecos, seed, total, storefront)) : null;
        const frente = { a, b, c, d, len, ox, oz, key, seed, mirror, foot, frontStrip: strip, storefront: planta, rustico: look?.rustico };
        if (facing[k]) house.frentes.push(frente);
        // Frente de los pisos altos de un edificio: ventanas (6), puertas-ventana a los balcones (12), muro cortina (13) y los de fachadas.js.
        // Con todos los pisos de ventanas iguales una torre parecía una oficina vieja.
        const tower = franjaAlta({ seed, pisos: total, vidriado: house.vidriado, institucion: house.institucion && house.uso !== "pisos", industrial });
        // Contrafrente: no da a la calle pero tampoco tiene un vecino pegado (un jardín, un estacionamiento, el pulmón de manzana). Lleva
        // ventanas; ciega sólo la medianera. Un hospital de siete pisos en el medio de su parque era un bloque liso (Avellaneda).
        const contrafrente = !facing[k] && fronted && total >= 4 && !industrial && len >= 3 && !this.pegada(house, a, b, c, d);
        // En desnivel: la pared entre cada tramo de la planta baja y el piso de arriba, y los escalones de la puerta.
        for (const [j, lo] of (foot || []).entries()) {
          const m = foot.length,
            f0 = j / m,
            f1 = (j + 1) / m,
            at = (f, yy, out = 0) => [a + (c - a) * f + ox * out, yy, b + (d - b) * f + oz * out];
          for (const [de, a1, vent] of rellenoPB(lo, y + h / floors, h / floors, tope)) {
            const q = [at(f0, de), at(f1, de), at(f1, a1), at(f0, a1)];
            if (vent && !industrial) sides.add(q, pared, 6, Math.max(1, Math.round(len / m / 11)), mirror);
            else tops.add(q, pared);
          }
          // El costado que queda a la vista entre un tramo y el de al lado lo tapa el cimiento.
          const L = tiles && LOCALES[tiles[j]],
            cochera = tiles && tiles[j] === 7;
          if (industrial || (tiles && tiles[j] === 10)) continue; // ventana: sin puerta
          const u = L ? 0.5 : ((D) => (mirror ? 1 - D : D))((FRONTS[strip % FRONTS.length].door + 45) / 1024),
            f = f0 + (f1 - f0) * u,
            medio = Math.min(cochera ? 1.5 : 0.75, (len / m) * 0.35) / len,
            g = this.height(a + (c - a) * f + ox * 0.6, b + (d - b) * f + oz * 0.6),
            sube = lo - g;
          if (sube < 0.1 || sube > 1.3) continue;
          if (cochera) {
            tops.add([at(f - medio, g - 0.1, 1.2), at(f + medio, g - 0.1, 1.2), at(f + medio, lo + 0.01), at(f - medio, lo + 0.01)], 0x9a958b);
            continue;
          }
          const n = Math.max(1, Math.ceil(sube / 0.19));
          for (let i = 0; i < n; i++) {
            const alto = lo - (sube * i) / n + 0.01,
              o1 = Math.min(1.5, 0.35 + 0.27 * i),
              o0 = i ? Math.min(1.5, 0.35 + 0.27 * (i - 1)) : 0,
              bajo = g - 0.3;
            tops.add([at(f - medio, alto, o1), at(f + medio, alto, o1), at(f + medio, alto, o0), at(f - medio, alto, o0)], 0xaaa598);
            tops.add([at(f - medio, bajo, o1), at(f + medio, bajo, o1), at(f + medio, alto, o1), at(f - medio, alto, o1)], 0x8b867b);
            for (const e of [f - medio, f + medio]) tops.add([at(e, bajo, o0), at(e, bajo, o1), at(e, alto, o1), at(e, alto, o0)], 0x8b867b);
          }
        }
        for (let level = 0; level < floors; level++) {
          const base = y + (h * level) / floors,
            upper = base + h / floors;
          const front = !fronted || facing[k];
          if (planta && level === 0 && len >= 3) {
            for (const [j, t] of tiles.entries()) {
              const L = LOCALES[t],
                f0 = j / huecos,
                f1 = (j + 1) / huecos,
                lo = foot ? foot[j] : base,
                techo = foot ? techoPB(lo, upper, h / floors, tope) : upper,
                at = (f, yy, out = 0) => [a + (c - a) * f + ox * out, yy, b + (d - b) * f + oz * out],
                half = L.t % 1;
              sides.add([at(f0, lo), at(f1, lo), at(f1, techo), at(f0, techo)], L.tono ? color : [0xf4f1ec, 0xe9e3d8, 0xf1efee, 0xdfd9cf][trait(seed + j, 28, 4)], Math.floor(L.t), [half, half + 0.5], mirror);
              if (!house.station && (t === 6 || t === 10)) relieveBajo(tops, (u, v, out) => at(f0 + (f1 - f0) * u, techo - (techo - lo) * v, out), t === 6);
              if (!L.cartel || house.station) continue;
              // Cartel de chapa que sale 14 cm sobre la vidriera: se arma con el relieve de cerca (update), que
              // sabe qué paredes tienen la foto encima. De lejos queda el pintado.
              const y1 = techo - (techo - lo) * 0.03,
                y0 = techo - (techo - lo) * 0.255,
                g0 = f0 + 0.035 / huecos,
                g1 = f1 - 0.035 / huecos;
              (house.carteles ||= []).push({ key, k: [(trait(seed, 29, 16) + j * 5) % 16].map((q) => (q === 12 ? 11 : q))[0], // 12: el de los playones
                 mirror, caras: [
                [at(g0, y0, 0.14), at(g1, y0, 0.14), at(g1, y1, 0.14), at(g0, y1, 0.14)],
                [at(g0, y0), at(g1, y0), at(g1, y0, 0.14), at(g0, y0, 0.14)],
                [at(g0, y1), at(g0, y1, 0.14), at(g1, y1, 0.14), at(g1, y1)],
              ] });
            }
            continue;
          }
          // Sobre una vereda en pendiente cada módulo de la planta baja apoya a su altura.
          const suelos = level === 0 && foot ? foot : [base],
            pasos = suelos.length,
            veces = (m) => (level === 0 && foot ? 1 : Math.max(1, Math.round(len / m)));
          for (const [j, lo] of suelos.entries()) {
          const at = (f, yy) => [a + (c - a) * f, yy, b + (d - b) * f];
          const techo = level === 0 && foot ? techoPB(lo, upper, h / floors, tope) : upper,
            corners = [at(j / pasos, lo), at((j + 1) / pasos, lo), at((j + 1) / pasos, techo), at(j / pasos, techo)];
          if (len < 3) tops.add(corners, color);
          else if (house.church)
            // Nave: muro liso con ventanales altos (la ventana chica de la franja 9, estirada a toda
            // la altura) cada 6 m.
            sides.add(corners, color, 9, Math.max(1, Math.round(len / 6)), mirror);
          else if (oldBrick)
            // Fábrica de ladrillo: todo el perímetro igual, con los ventanales cada 3,7 m.
            sides.add(corners, color, 14, Math.max(1, Math.round(len / 11)), mirror);
          else if (contrafrente) sides.add(corners, pared, tower === AULAS ? AULAS : 6, veces(11), mirror);
          else if (!front && floors >= 4)
            // Medianera de un edificio: revoque gris o ladrillo sin pintar, sin ventanas. Con el color
            // y las ventanitas del frente, el costado de cada torre que asoma sobre las casas de al
            // lado parecía otra fachada (Bv. San Juan en Córdoba, co1).
            sides.add(
              corners,
              // Casi todas revocadas (gris, crema o el color del frente); una de cada seis, ladrillo.
              [0xbab5ab, 0xcbc4b6, color, 0xbab5ab, 0xc4bfb5, ladrillo(0xb59a88, 1)][trait(seed, 19, 6)],
              franjaCiega(seed, k, level, total),
              Math.max(1, Math.round(len / 11)),
              mirror,
            );
          else if (
            !(front && level === 0 && (storefront || shop >= 0)) &&
            regionalWall(local, look, corners, color, level, front, veces(11), mirror, seed)
          ) {
            // Pared con material regional (piedra, colonial, adobe, chapa, madera, italianizante).
          } else if (!front) sides.add(corners, pared, franjaCiega(seed, k, level, total), veces(11), mirror);
          else if (shop >= 0 && level === 0 && !foot && len > 27) {
            // Un banco no tiene cien metros de vidriera (Rosario): un frente de 18 a 36 m al medio y a los costados, las ventanas del edificio.
            const g = (len > 80 ? 18 : 9) / len;
            for (const [f0, f1] of [[0, 0.5 - g], [0.5 + g, 1]])
              sides.add([at(f0, lo), at(f1, lo), at(f1, techo), at(f0, techo)], pared, tower === AULAS ? AULAS : 6, Math.max(1, Math.round(((f1 - f0) * len) / 11)), mirror);
            shopfronts.add([at(0.5 - g, lo), at(0.5 + g, lo), at(0.5 + g, techo), at(0.5 - g, techo)], 0xffffff, shop, Math.round((2 * g * len) / 18), mirror);
          }
          else if (shop >= 0 && level === 0) shopfronts.add(corners, 0xffffff, shop, veces(18), mirror);
          else if (level && house.station) sides.add(corners, 0xf2f4f5, 13, veces(11), mirror);
          else if (level && tower) sides.add(corners, tower === 13 ? tinteCortina(seed) : pared, tower, veces(11), mirror);
          else
            sides.add(
              corners,
              pared,
              // La escuela, con fila de ventanas también abajo (sin portón ni puerta de casa).
              industrial ? 7 : house.school ? AULAS : level || block ? 6 : tower === AULAS ? AULAS : strip,
              veces(11),
              mirror,
            );
          }
        }
        // Balcones de los edificios de departamentos, sobre la calle: corridos o uno por ventana,
        // con baranda de mampostería o de caño oscuro. Sin ellos un edificio de 8 pisos era una caja
        // con ventanas pintadas.
        // Se arman con el relieve (update), que sabe qué paredes tienen la foto de la calle encima:
        // sobre la foto, que ya trae los balcones reales, quedaban otros flotando (e20).
        if (floors >= 3 && fronted && facing[k] && len > 4 && !(house.institucion && house.uso !== "pisos") && !(shop >= 0) && conBalcones(tower, seed))
          (house.balconies ||= []).push(Object.assign([a, b, c, d, len, ox, oz, y, h / floors, floors, color, seed], { key }));
        // Medianera: los conductos de ventilación que suben por afuera (azoteas.js), con el relieve de cerca.
        if (!facing[k] && fronted && total >= 3 && !contrafrente && !industrial && !house.church && !house.school && len > 6)
          (house.cerca ||= []).push(["conductos", { a, b, c, d, len, ox, oz, y0: y + h / floors, y1: cima, seed: seed + k }]);
        // Escuela pública: zócalo celeste de 1,3 m sobre el blanco de la pared en las que dan a la
        // calle y, sobre la primera, la bandera en un asta inclinada que sale de la fachada (como
        // las de las escuelas del conurbano y del interior).
        if (house.school && fronted && facing[k] && len > 4) {
          const u = ox * 0.04,
            w = oz * 0.04;
          // Celeste en casi la mitad; las demás, gris, verde agua, ladrillo o azul: todas con el mismo celeste vivo no se parecían a ninguna.
          const [zoc, filo] = [[0x9dbcd0, 0x5d86a6], [0x9dbcd0, 0x5d86a6], [0xa3a19a, 0x77756f], [0x9cb8a8, 0x5f8271], [0xa9745f, 0x7d4c3b], [0x6f8aa8, 0x3f5b7c]][trait(seed, 34, 6)];
          tops.add([[a + u, y + 0.02, b + w], [c + u, y + 0.02, d + w], [c + u, y + 1.1, d + w], [a + u, y + 1.1, b + w]], zoc);
          tops.add([[a + u, y + 1.1, b + w], [c + u, y + 1.1, d + w], [c + u, y + 1.17, d + w], [a + u, y + 1.17, b + w]], filo);
          if (!flagged) {
            flagged = true;
            flagPole(tops, (a + c) / 2, y + Math.min(3.4, h - 0.4), (b + d) / 2, ox, oz, (c - a) / len, (d - b) / len);
          }
        }
        // Toldos de los locales (awnings, abajo), sobre la vereda.
        if (storefront && !house.station && fronted && facing[k] && len > 3)
          (house.awnings ||= []).push(Object.assign([a, b, c, d, len, ox, oz, y, h / floors, tiles, seed + k * 7, foot], { key }));
        if (letrero && facing[k] && len > 3) {
          letrero = false;
          const f = 0.5, w = Math.min(1.1, len * 0.3) / len, alto = (foot ? foot[Math.floor(foot.length / 2)] : y) + 2.55,
            at = (f, yy, out) => [a + (c - a) * f + ox * out, yy, b + (d - b) * f + oz * out],
            [p, q] = [f - w, f + w];
          (house.carteles ||= []).push({ key, k: rubro >= 0 ? rubro : [trait(seed, 29, 16)].map((q) => (q === 12 ? 11 : q))[0], mirror, caras: [
            [at(p, alto, 0.07), at(q, alto, 0.07), at(q, alto + 0.42, 0.07), at(p, alto + 0.42, 0.07)],
            [at(p, alto, 0), at(q, alto, 0), at(q, alto, 0.07), at(p, alto, 0.07)],
            [at(p, alto + 0.42, 0), at(p, alto + 0.42, 0.07), at(q, alto + 0.42, 0.07), at(q, alto + 0.42, 0)],
          ] });
        }
        // Galería, recova, balcón colonial y cornisa según la región (regional-piezas.js).
        if (look && fronted && facing[k])
          regionalPieces(tops, cell.edges, this.overlaps, look, { a, b, c, d, len, ox, oz, y, h, floors, top, pitch: tc?.media ? 1 : pitch, color, seed: seed + k, storefront: planta, mirror, house: frente, foot }, state);
        for (const m of frente.molduras || []) (house.molduras ||= []).push(Object.assign(m, { key }));
        if (pitch >= 1 && pitch <= 3 && n === 4) {
          // El alero va con el faldón (faldones, techos.js).
        } else if (tc?.media) {
          // A un agua: sin pretil.
        } else if (pitch >= 1 && pitch <= 3 && len > 2.5 && n <= 8 && !industrial) {
          // Alero del techo inclinado.
          const u = ox * 0.21,
            vv = oz * 0.21;
          tops.add(
            [
              [a + u, top - 0.15, b + vv],
              [c + u, top - 0.15, d + vv],
              [c + u, top + 0.035, d + vv],
              [a + u, top + 0.035, b + vv],
            ],
            0x514d49,
          );
          roofAdd([
            [a, top, b],
            [c, top, d],
            [c + u, top + 0.035, d + vv],
            [a + u, top + 0.035, b + vv],
          ]);
        } else if (!pitch && !industrial && len > 0.6) {
          // Carga de la losa: pretil con su cara interna y el remate. Sobre la calle sube más (85 cm):
          // la fachada de la casa de losa del conurbano tapa el techo (25 de Mayo en Escobar, e20).
          // En un edificio alto, la baranda de la terraza: 1,1 m en todo el borde.
          // El local de la estación lleva la franja de la bandera alrededor (1 m).
          const P = house.station ? 1 : h >= 13 ? 1.1 : fronted && facing[k] ? 0.85 + rise : 0.45,
            ix = -ox * 0.15,
            iz = -oz * 0.15;
          tops.add(
            [
              [a, top, b],
              [c, top, d],
              [c, top + P, d],
              [a, top + P, b],
            ],
            house.station ? house.station[0] : color,
          );
          tops.add(
            [
              [a + ix, top, b + iz],
              [c + ix, top, d + iz],
              [c + ix, top + P, d + iz],
              [a + ix, top + P, b + iz],
            ],
            0xb3ab9d,
          );
          tops.add(
            [
              [a, top + P, b],
              [c, top + P, d],
              [c + ix, top + P, d + iz],
              [a + ix, top + P, b + iz],
            ],
            0xd3cdc0,
          );
          // Las puntas del pretil de cada lote, que asoman sobre el de al lado.
          if (cortes) for (const [p, q] of [[a, b], [c, d]]) tops.add([[p, top, q], [p + ix, top, q + iz], [p + ix, top + P, q + iz], [p, top + P, q]], color);
        }
        // Cimiento: desde el piso de la casa (o de cada tramo) hasta abajo del terreno.
        const g0 = this.height(a, b),
          g1 = this.height(c, d),
          pasos = foot || [y];
        for (const [j, lo] of pasos.entries()) {
          const at = (f, yy) => [a + (c - a) * f, yy, b + (d - b) * f],
            f0 = j / pasos.length,
            f1 = (j + 1) / pasos.length,
            suelo = foot ? Math.min(g0 + (g1 - g0) * f0, g0 + (g1 - g0) * f1) : Math.min(g0, g1),
            // Pisos de más del lado bajo de la barranca, con la pared del edificio: antes, un zócalo gris de hasta 3 m.
            alto = h / floors,
            bajos = industrial || house.church || len < 3 ? 0 : pisosBajos(lo - suelo, alto),
            pie = lo - bajos * alto;
          for (let q = 1; q <= bajos; q++)
            sides.add([at(f0, lo - q * alto), at(f1, lo - q * alto), at(f1, lo - (q - 1) * alto), at(f0, lo - (q - 1) * alto)], pared, facing[k] ? 6 : 8, Math.max(1, Math.round((len * (f1 - f0)) / 11)), mirror);
          const low = Math.min(pie - 0.3, g0 - 0.5, g1 - 0.5);
          tops.add([at(f0, low), at(f1, low), at(f1, pie), at(f0, pie)], // Con el material del zócalo dibujado arriba, hasta la vereda: con el de la pared quedaba una cuña clara debajo (Mar del Plata).
            tiles && !bajos ? (tiles[j] === 6 ? 0x6b645d : LOCALES[tiles[j]].tono ? new T.Color(color).multiplyScalar(0.38) : 0x6f6a62) : pie - suelo > 0.5 ? new T.Color(pared).multiplyScalar(0.82) : 0x756e64);
        }
        }
        if (cortes) desgastar(seed, look);
      }
      if (tc?.media) {
        const f = house.frentes[0],
          big = f || { ox: 0, oz: 1 };
        mediaAgua((p, c) => tops.add(p, c), v, earcut(v.flat()), top, big.ox, big.oz, tc.rise, tile, color);
      } else if (pitch === 4) {
        // Bóveda de chapa (ortho-analysis.js): arco rebajado (flecha del 18 % de la luz) a lo largo
        // del lado largo, con el frente y el fondo de mampostería cerrando el arco.
        const length = (p, q) => Math.hypot(high[p][0] - high[q][0], high[p][2] - high[q][2]);
        if (length(0, 1) < length(1, 2)) high.push(high.shift());
        const [a, b, c, d] = high,
          span = length(0, 3),
          rise = Math.min(4.5, 0.18 * span),
          S = 10;
        const arc = (p, q, t) => [p[0] + (q[0] - p[0]) * t, top + rise * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
        for (let i = 0; i < S; i++) {
          const t0 = i / S,
            t1 = (i + 1) / S;
          tops.add([arc(a, d, t0), arc(b, c, t0), arc(b, c, t1), arc(a, d, t1)], tile);
          // Frentes: el gajo de arco sobre la pared.
          tops.add([[a[0] + (d[0] - a[0]) * t0, top, a[2] + (d[2] - a[2]) * t0], arc(a, d, t0), arc(a, d, t1), [a[0] + (d[0] - a[0]) * t1, top, a[2] + (d[2] - a[2]) * t1]], color);
          tops.add([[b[0] + (c[0] - b[0]) * t0, top, b[2] + (c[2] - b[2]) * t0], arc(b, c, t0), arc(b, c, t1), [b[0] + (c[0] - b[0]) * t1, top, b[2] + (c[2] - b[2]) * t1]], color);
        }
      } else if (pitch >= 5 && n === 4) {
        // Diente de sierra (ortho-analysis.js): dientes con el faldón de chapa y el vidrio vertical
        // de la claraboya, al paso medido. pitch 5: los dientes cruzan el lado largo; 6, el corto.
        const length = (p, q) => Math.hypot(high[p][0] - high[q][0], high[p][2] - high[q][2]);
        if ((length(0, 1) >= length(1, 2)) !== (pitch === 5)) high.push(high.shift());
        const [a, b, c, d] = high,
          run = length(0, 1),
          N = Math.max(2, Math.round(run / Math.min(14, Math.max(4, info[5] || 8)))),
          rise = Math.min(2.6, (run / N) * 0.35);
        const at = (p, q, t, up) => [p[0] + (q[0] - p[0]) * t, top + up, p[2] + (q[2] - p[2]) * t];
        for (let i = 0; i < N; i++) {
          const t0 = i / N,
            t1 = (i + 1) / N;
          tops.add([at(a, b, t0, 0), at(d, c, t0, 0), at(d, c, t1, rise), at(a, b, t1, rise)], tile);
          tops.add([at(a, b, t1, 0), at(a, b, t1, rise), at(d, c, t1, rise), at(d, c, t1, 0)], 0x2e3a40);
          // Los triángulos de las puntas no llevan la textura: en una de ladrillo, color ladrillo.
          const cap = oldBrick ? 0x86452f : color;
          tops.add([at(a, b, t0, 0), at(a, b, t1, 0), at(a, b, t1, rise)], cap);
          tops.add([at(d, c, t0, 0), at(d, c, t1, rise), at(d, c, t1, 0)], cap);
        }
      } else if (pitch && n === 4 && (!industrial || measured)) {
        const length = (p, q) =>
          Math.hypot(high[p][0] - high[q][0], high[p][2] - high[q][2]);
        // Cumbrera paralela a a-b: por el lado largo (1) o el corto (2).
        const long = length(0, 1) >= length(1, 2);
        if ((pitch === 2) === long) high.push(high.shift());
        const [a, b, c, d] = high;
        const half = length(0, 3) / 2,
          rise = tc?.rise || (metal
            ? Math.min(1.3, half * 0.2)
            : Math.min(2.7, half * 0.55 + 0.15)) * (look?.steep ?? 1);
        const mid = (p, q) => [
          (p[0] + q[0]) * 0.5,
          top + rise,
          (p[2] + q[2]) * 0.5,
        ];
        let u = mid(a, d),
          w = mid(b, c);
        if (pitch === 3) {
          // Cuatro aguas: la cumbrera se acorta medio ancho de cada punta.
          const L = Math.hypot(w[0] - u[0], w[2] - u[2]) || 1,
            k = Math.min(0.5, half / L);
          const lerp = (p, q, t) => p.map((e, i) => e + (q[i] - e) * t);
          [u, w] = [lerp(u, w, k), lerp(w, u, k)];
        } else {
          tops.add([a, d, u], color);
          tops.add([b, c, w], color);
        }
        faldones((p, c) => tops.add(p, c), high, u, w, top, tc?.alero ?? (industrial ? 0.1 : 0.35), tile, tc?.cenefa ?? 0x514d49, pitch === 3);
        if (look?.chimenea)
          chimenea((p, col) => tops.add(p, col), u[0] + (w[0] - u[0]) * 0.3, u[2] + (w[2] - u[2]) * 0.3, top, top + rise + 0.8, seed);
      } else if (pitch && n <= 8 && !industrial && convex(v)) {
        // Planta irregular con techo inclinado: pirámide hacia el centro.
        const apex = [x, top + Math.min(2.2, Math.sqrt(area) * 0.22), z];
        for (let k = 0; k < n; k++)
          roofAdd([high[k], high[(k + 1) % n], apex]);
      } else {
        const tris = earcut(v.flat());
        // Con la marca de techo plano (azoteas.js) el sombreador dibuja la membrana, la baldosa o la chapa.
        const cubierta = industrial && !box ? chapaColor(measured ? roof : new T.Color(0xafb3b4), seed) : tc ? tile : losaColor(roof, v);
        for (let i = 0; i < tris.length; i += 3) tops.add([high[tris[i]], high[tris[i + 1]], high[tris[i + 2]]], cubierta);
        const ocupados = []; // el tanque y la sala de máquinas: [x, z, radio]
        if (!industrial && !house.station && !house.church) {
          const f = house.frentes[0];
          (house.cerca ||= []).push(["azotea", { ocupados, v: subida?.v || v, x, z, y: cima + 0.02, area, pisos: total, seed, estilo: look?.style, frente: subida ? null : f && { a: f.a, b: f.b, c: f.c, d: f.d, ox: f.ox, oz: f.oz } }]);
        }
        // Tanque de agua sobre la losa: casi todas las casas del conurbano tienen uno.
        if (
          !industrial &&
          !metal &&
          h < 13 &&
          area > 30 &&
          seed % 10 < (measured ? 8 : 6)
        ) {
          const corner = v[seed % n];
          let tx = x + (corner[0] - x) * 0.45,
            tz = z + (corner[1] - z) * 0.45;
          if (!contains(v, tx, tz)) [tx, tz] = [x, z];
          if (contains(v, tx, tz)) tank(tops, tx, top, tz, seed), ocupados.push([tx, tz, 1]);
        }
        // Sala de máquinas del ascensor y tanque de reserva sobre la terraza de un edificio alto:
        // una caja del color de la fachada de 3 a 6 m y 3 m de alto, que en la foto de una avenida
        // es lo que corta el perfil de cada torre (Córdoba co1, Bahía Blanca bb1).
        // Pisos retirados del frente: paredes, baranda y losa sobre la terraza que dejan.
        if (subida) {
          const w = subida.v,
            strip = franjaAlta({ seed, pisos: total, vidriado: house.vidriado }) || 6;
          for (let k = 0; k < 4; k++) {
            const [a, b] = w[k],
              [c, d] = w[(k + 1) % 4],
              rep = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 11));
            for (let level = 0; level < subida.floors; level++) {
              const y0 = top + level * H0;
              sides.add([[a, y0, b], [c, y0, d], [c, y0 + H0, d], [a, y0 + H0, b]], strip === 13 && facing[k] ? tinteCortina(seed) : visto ? ladrillo(color, total) : color, facing[k] ? strip : franjaCiega(seed, k, 9, total), rep, mirror);
            }
            tops.add([[a, cima, b], [c, cima, d], [c, cima + 0.9, d], [a, cima + 0.9, b]], color);
          }
          tops.add(w.map(([a, b]) => [a, cima, b]), losaColor(roof, v));
        }
        if (!industrial && !metal && cima - y >= 13 && area > 100 && contains(subida?.v || v, x, z)) {
          const L = Math.min(6, Math.max(3, Math.sqrt(area) * 0.28)) / 2,
            Hm = 2.6 + (seed % 3) * 0.4;
          const [e0, e1] = v.reduce(
            (best, p, k) => {
              const q = v[(k + 1) % n],
                l = Math.hypot(q[0] - p[0], q[1] - p[1]);
              return l > best[2] ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l] : best;
            },
            [1, 0, 0],
          );
          const C = (p, q, yy) => [x + (e0 * p - e1 * q) * L, yy, z + (e1 * p + e0 * q) * L];
          const sq = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ];
          for (let k = 0; k < 4; k++) {
            const [p0, q0] = sq[k],
              [p1, q1] = sq[(k + 1) % 4];
            tops.add([C(p0, q0, cima), C(p1, q1, cima), C(p1, q1, cima + Hm), C(p0, q0, cima + Hm)], color);
          }
          tops.add(sq.map(([p, q]) => C(p, q, cima + Hm)), 0x9c978d);
          tank(tops, x + e0 * L * 0.4, cima + Hm, z + e1 * L * 0.4, seed + 1);
          ocupados.push([x, z, L * 1.45]);
        }
      }
      if (house.church) steeple(tops, v, facing, x, z, y, h, color, seed);
      const pinta = { liso: (p, c) => tops.add(p, c), muro: (p, c, strip, rep) => sides.add(p, c, strip, rep, mirror), cartel: (p, k) => sides.cartel(p, k, mirror, ROTULOS) };
      // La puerta con su marquesina y su cartel, en la pared más larga a la calle.
      if (house.publico || house.school) {
        // Retirado de la vereda (un hospital con su parque) no tiene frentes: la entrada va del lado de la calle más cercana.
        const w = house.frentes.length ? house.frentes.reduce((p, q) => (q.len > p.len ? q : p)) : this.entradaDe(v, x, z);
        if (w && !w.foot) institucional(pinta, { w, y, H: h / floorsOf(h), tipo: house.publico, seed });
      }
      if (box && !house.pasos && area > 1000 && (house.uso === "hiper" || ["retail", "commercial"].includes(house.zone) || shop === 0)) {
        const w = this.entradaDe(v, x, z);
        if (w) hiper(pinta, { w, v, x, z, y, top, seed, area });
      }
    }
    // El relieve de los frentes depende de house.storefront: se rearma en el próximo update.
    cell.detailVersion = undefined;
    // Con un corte entre una y otra: las normales y las esferas de estas mallas son una buena parte del trabajo de la celda.
    const mallas = [];
    for (const f of [
      () => tops.mesh(solid),
      () => panos(tops.panos),
      () => derrame(sides.mesh(walls), WALL_STRIPS, nightUniforms.night),
      () => shopfronts.mesh(retail),
      () => water.mesh(pool),
      () => (popular ? popular.meshes() : []),
      () => local.mesh(regionalWalls()),
    ]) {
      yield;
      mallas.push(f());
    }
    cell.meshes = mallas.flat().filter(Boolean);
    for (const m of cell.meshes) if (m.material?.userData?.regional) m.userData.wall = true;
    this.group.add(...cell.meshes);
  }
}
// Si un cartel [abajo izq., abajo der., ...] mirado desde la calle (n: hacia la calle) queda al revés.
const contrario = ([a, b], [nx, nz]) => (b[0] - a[0]) * nz - (b[2] - a[2]) * nx < 0;
// El relieve de cerca de una celda, con sus carteles colgados.
function soltar(detail) {
  detail.removeFromParent();
  for (const m of [detail, ...detail.children]) m.geometry.dispose();
}
const floorsOf = (h) => Math.max(1, Math.round(h / 3.4));
// Superficie de una planta.
function planta(v) {
  let s = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length];
    s += a * d - b * c;
  }
  return Math.abs(s) / 2;
}
/**
 * Campanario de iglesia sobre el frente: la pared más corta que da a la calle (el frente de la nave),
 * o la más corta si ninguna da. Torre cuadrada de 3 a 6 m de lado apenas salida de la pared, con
 * huecos oscuros de campanas arriba, aguja y cruz.
 */
function steeple(chunk, v, facing, x, z, y, h, color, seed) {
  const n = v.length;
  let best = -1,
    bestLen = Infinity;
  for (const want of [true, false]) {
    for (let k = 0; k < n; k++) {
      const [a, b] = v[k],
        [c, d] = v[(k + 1) % n],
        len = Math.hypot(c - a, d - b);
      if (len < 4 || (want && !facing[k])) continue;
      if (len < bestLen) [best, bestLen] = [k, len];
    }
    if (best >= 0) break;
  }
  if (best < 0) return;
  const [a, b] = v[best],
    [c, d] = v[(best + 1) % n],
    len = bestLen,
    ux = (c - a) / len,
    uz = (d - b) / len,
    mx = (a + c) / 2,
    mz = (b + d) / 2;
  // Normal hacia adentro de la planta.
  let nx = -uz,
    nz = ux;
  if ((x - mx) * nx + (z - mz) * nz < 0) [nx, nz] = [-nx, -nz];
  const s = Math.min(6, Math.max(3, 0.32 * len)),
    cx = mx + nx * (s / 2 - 0.4),
    cz = mz + nz * (s / 2 - 0.4),
    H = y + h + Math.max(7, 0.8 * h),
    spire = H + s * 1.5;
  const P = (p, q, yy, out = 0) => [
    cx + ux * p * (s / 2 + out) + nx * q * (s / 2 + out),
    yy,
    cz + uz * p * (s / 2 + out) + nz * q * (s / 2 + out),
  ];
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const roof = [0x5b5e62, 0x6f8f86, 0x8e4a36][seed % 3];
  for (let k = 0; k < 4; k++) {
    const [p0, q0] = ring[k],
      [p1, q1] = ring[(k + 1) % 4];
    chunk.add([P(p0, q0, y), P(p1, q1, y), P(p1, q1, H), P(p0, q0, H)], color);
    // Cornisa y hueco de las campanas (oscuro, apenas afuera de la pared).
    chunk.add([P(p0, q0, H - 0.35, 0.12), P(p1, q1, H - 0.35, 0.12), P(p1, q1, H, 0.12), P(p0, q0, H, 0.12)], 0xd8d2c4);
    const t = (f, g) => [p0 + (p1 - p0) * f, q0 + (q1 - q0) * f, g];
    for (const [f0, f1] of [[0.22, 0.44], [0.56, 0.78]]) {
      const A = t(f0),
        B = t(f1);
      chunk.add([P(A[0], A[1], H - 3.4, 0.03), P(B[0], B[1], H - 3.4, 0.03), P(B[0], B[1], H - 1, 0.03), P(A[0], A[1], H - 1, 0.03)], 0x1d1b1a);
    }
    chunk.add([P(p0, q0, H, 0.12), P(p1, q1, H, 0.12), [cx, spire, cz]], roof);
  }
  // Cruz.
  const w = 0.08;
  chunk.add([[cx - w, spire, cz], [cx + w, spire, cz], [cx + w, spire + 1.4, cz], [cx - w, spire + 1.4, cz]], 0x3a3631);
  chunk.add([[cx - 0.45 * ux, spire + 0.85, cz - 0.45 * uz], [cx + 0.45 * ux, spire + 0.85, cz + 0.45 * uz], [cx + 0.45 * ux, spire + 1.0, cz + 0.45 * uz], [cx - 0.45 * ux, spire + 1.0, cz - 0.45 * uz]], 0x3a3631);
}
function balconies(chunk, a, b, c, d, len, ox, oz, y, H, floors, color, seed) {
  const { spans, masonry, deep } = vanosDeBalcon(len, seed);
  const P = (t, yy, out) => [
    a + ((c - a) * t) / len + ox * out,
    yy,
    b + ((d - b) * t) / len + oz * out,
  ];
  const slab = 0x9d9a92,
    rail = masonry ? color : 0x2c2f31,
    // Baranda de paños de vidrio (los edificios de 2000 para acá) en un tercio de los de baranda liviana. Y en uno de cada tres edificios de
    // más de diez años los vecinos cerraron algún balcón con aluminio y vidrio: lo que rompe la grilla de un frente argentino.
    vidrio = !masonry && trait(seed, 33, 3) === 0,
    cierran = !vidrio && floors >= 4 && trait(seed, 35, 3) === 0;
  for (let level = 1; level < floors; level++) {
    const y0 = y + level * H;
    for (const [t0, t1] of spans) {
      // Losa del balcón: arriba, abajo y canto.
      chunk.add([P(t0, y0, 0), P(t1, y0, 0), P(t1, y0, deep), P(t0, y0, deep)], 0xb9b5ab);
      chunk.add([P(t0, y0 - 0.14, 0), P(t1, y0 - 0.14, 0), P(t1, y0 - 0.14, deep), P(t0, y0 - 0.14, deep)], slab);
      chunk.add([P(t0, y0 - 0.14, deep), P(t1, y0 - 0.14, deep), P(t1, y0, deep), P(t0, y0, deep)], slab);
      for (const t of [t0, t1])
        chunk.add([P(t, y0 - 0.14, 0), P(t, y0 - 0.14, deep), P(t, y0, deep), P(t, y0, 0)], slab);
      if (cierran && trait(seed + level * 13 + Math.round(t0 * 7), 36, 100) < 22) {
        const y1 = y0 + H - 0.16, hojas = Math.max(2, Math.round((t1 - t0) / 1.3));
        for (const [p, q, col, o] of [[y0, y0 + 0.95, masonry ? color : 0xd9d6cd, 0], [y0 + 0.95, y1, 0x3d4c54, 0], [y0 + 0.92, y0 + 1, 0xe3e1db, 0.02], [y1 - 0.09, y1, 0xe3e1db, 0.02]]) {
          chunk.add([P(t0, p, deep + o), P(t1, p, deep + o), P(t1, q, deep + o), P(t0, q, deep + o)], col);
          if (!o) for (const t of [t0, t1]) chunk.add([P(t, p, 0), P(t, p, deep), P(t, q, deep), P(t, q, 0)], col);
        }
        for (let k = 0; k <= hojas; k++) {
          const t = t0 + 0.03 + ((t1 - t0 - 0.06) * k) / hojas;
          chunk.add([P(t - 0.03, y0 + 0.95, deep + 0.02), P(t + 0.03, y0 + 0.95, deep + 0.02), P(t + 0.03, y1, deep + 0.02), P(t - 0.03, y1, deep + 0.02)], 0xe3e1db);
        }
      } else if (vidrio) {
        const n = Math.max(1, Math.round((t1 - t0) / 1.4)), w = (t1 - t0) / n;
        for (let k = 0; k < n; k++) chunk.add([P(t0 + k * w + 0.03, y0 + 0.06, deep), P(t0 + (k + 1) * w - 0.03, y0 + 0.06, deep), P(t0 + (k + 1) * w - 0.03, y0 + 0.98, deep), P(t0 + k * w + 0.03, y0 + 0.98, deep)], 0x9fa5a3);
        for (const t of [t0, t1]) chunk.add([P(t, y0 + 0.06, 0.04), P(t, y0 + 0.06, deep), P(t, y0 + 0.98, deep), P(t, y0 + 0.98, 0.04)], 0x959b9a);
        chunk.add([P(t0, y0 + 0.98, deep + 0.01), P(t1, y0 + 0.98, deep + 0.01), P(t1, y0 + 1.03, deep + 0.01), P(t0, y0 + 1.03, deep + 0.01)], 0xc4c7c6);
      } else if (masonry) {
        // Baranda llena de 1 m, del color de la fachada.
        chunk.add([P(t0, y0, deep), P(t1, y0, deep), P(t1, y0 + 1, deep), P(t0, y0 + 1, deep)], rail);
        for (const t of [t0, t1])
          chunk.add([P(t, y0, 0), P(t, y0, deep), P(t, y0 + 1, deep), P(t, y0 + 1, 0)], rail);
      } else {
        // Pasamanos y parantes cada 1,1 m.
        chunk.add([P(t0, y0 + 0.95, deep), P(t1, y0 + 0.95, deep), P(t1, y0 + 1.02, deep), P(t0, y0 + 1.02, deep)], rail);
        chunk.add([P(t0, y0 + 0.12, deep), P(t1, y0 + 0.12, deep), P(t1, y0 + 0.16, deep), P(t0, y0 + 0.16, deep)], rail);
        for (let t = t0; t <= t1 + 0.01; t += Math.max(0.5, (t1 - t0) / Math.max(1, Math.round((t1 - t0) / 1.1))))
          chunk.add([P(t - 0.03, y0, deep), P(t + 0.03, y0, deep), P(t + 0.03, y0 + 0.95, deep), P(t - 0.03, y0 + 0.95, deep)], rail);
        for (const t of [t0, t1])
          chunk.add([P(t, y0 + 0.95, 0), P(t, y0 + 0.95, deep), P(t, y0 + 1.02, deep), P(t, y0 + 1.02, 0)], rail);
      }
    }
  }
}
// Toldos y carteles salientes de los locales. En las fotos de las calles comerciales de todo el país
// (Bahía Blanca bb2, Mendoza me2, Quilmes, Escobar e24) casi la mitad de los locales tiene un toldo
// de lona sobre la vidriera (liso o a rayas, verde, bordó, azul, amarillo o naranja) y algunos un
// cartel en bandera perpendicular a la fachada; en el juego la marquesina era sólo pintura. La
// planta baja (LOCALES, cuadra.js) pone un local cada 5,5 m, con el cartel arriba y la vidriera debajo
// desde el 72 % del alto: el toldo arranca ahí, sale 1,2 m y baja 0,5. Uno de cada tres locales con toldo
// lleva bandera. Todo sale de la semilla de la casa (determinista).
const AWNING = [0x2f6b3d, 0x7d2430, 0x27507e, 0xc9a23a, 0xc4622d, 0x3f4247, 0x8a2a24];
// Volumen de la planta baja de un edificio (locales.js, 16 y 18): marquesina y jambas de la entrada, o antepecho, dintel y zócalo de la
// ventana. Dibujados en la pared se leían como un cartel. P(u, v, out): u y v de 0 a 1 sobre el dibujo, v desde arriba.
function relieveBajo(chunk, P, hall) {
  const caja = (u0, u1, v0, v1, out, col) => {
    chunk.add([P(u0, v1, out), P(u1, v1, out), P(u1, v0, out), P(u0, v0, out)], col);
    chunk.add([P(u0, v0, out), P(u1, v0, out), P(u1, v0, 0), P(u0, v0, 0)], col);
    chunk.add([P(u0, v1, 0), P(u1, v1, 0), P(u1, v1, out), P(u0, v1, out)], 0x55514a);
    for (const u of [u0, u1]) chunk.add([P(u, v1, 0), P(u, v1, out), P(u, v0, out), P(u, v0, 0)], col);
  };
  if (hall) {
    caja(0.24, 0.76, 0.13, 0.175, 0.9, 0x8d8a84);
    for (const u of [0.285, 0.695]) caja(u, u + 0.02, 0.2, 1, 0.07, 0x4b4f52);
  } else {
    caja(0.175, 0.825, 0.742, 0.775, 0.14, 0xb9b2a5);
    caja(0.18, 0.82, 0.2, 0.24, 0.09, 0xb9b2a5);
    caja(0, 1, 0.8, 1, 0.045, 0x8d867b);
  }
}
function awnings(chunk, a, b, c, d, len, ox, oz, y, H, tiles, seed, foot) {
  const P = (t, yy, out) => [a + ((c - a) * t) / len + ox * out, yy, b + ((d - b) * t) / len + oz * out];
  const out = 1.2,
    n = tiles.length;
  for (let j = 0; j < n; j++) {
      const s = seed + j * 31;
      if (!LOCALES[tiles[j]].toldo || trait(s, 21, 100) >= 45) continue;
      const lo = foot ? foot[j] : y,
        top = lo + (techoPB(lo, y + H, H) - lo) * 0.74,
        low = top - 0.5,
        k = j % 2;
      const t0 = ((j + 0.03) * len) / n + 0.05,
        t1 = ((j + 0.97) * len) / n - 0.05;
      if (t1 - t0 < 1.2) continue;
      const col = AWNING[trait(s, 22, AWNING.length)],
        striped = trait(s, 23, 3) === 0;
      // Lona en franjas de 0,5 m (a rayas blancas o del mismo color con un tono más claro), la
      // pollera de 0,25 m colgando del borde y los dos costados triangulares.
      const tiras = Math.max(2, Math.round((t1 - t0) / 0.5));
      for (let i = 0; i < tiras; i++) {
        const u0 = t0 + ((t1 - t0) * i) / tiras,
          u1 = t0 + ((t1 - t0) * (i + 1)) / tiras,
          tone = striped && i % 2 ? 0xe9e5da : col;
        chunk.add([P(u0, top, 0.02), P(u1, top, 0.02), P(u1, low, out), P(u0, low, out)], tone);
        chunk.add([P(u0, low, out), P(u1, low, out), P(u1, low - 0.25, out), P(u0, low - 0.25, out)], tone);
      }
      for (const u of [t0, t1]) chunk.add([P(u, top, 0.02), P(u, low, out), P(u, low - 0.25, out), P(u, low - 0.25, 0.02)], col);
      // Cartel en bandera: chapa de 0,9 × 0,6 m a 3 m de alto, en la punta del local.
      if (trait(s, 24, 3) === 0) {
        const u = k ? t1 - 0.3 : t0 + 0.3,
          sign = [0xe9e5da, 0xc9332b, 0x2a5d9c, 0xe0b531][trait(s, 25, 4)],
          yy = Math.max(top + 0.35, lo + 2.9);
        chunk.add([P(u, yy, 0.15), P(u, yy, 1.05), P(u, yy + 0.6, 1.05), P(u, yy + 0.6, 0.15)], sign);
        chunk.add([P(u, yy + 0.25, 0), P(u, yy + 0.25, 0.15), P(u, yy + 0.32, 0.15), P(u, yy + 0.32, 0)], 0x3a3c3f);
      }
    }
}
function convex(v) {
  let sign = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length],
      [e, f] = v[(k + 2) % v.length];
    const cross = (c - a) * (f - d) - (d - b) * (e - c);
    if (Math.abs(cross) < 1e-6) continue;
    if (sign && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}
// Asta inclinada de 2,2 m que sale de la pared en (x, y, z) hacia afuera (ox, oz) y arriba, con la
// bandera argentina colgando de la punta (celeste, blanco con el sol y celeste) a lo largo del
// asta (ex, ez: dirección de la pared).
function flagPole(chunk, x, y, z, ox, oz, ex, ez) {
  const tip = [x + ox * 1.7, y + 1.4, z + oz * 1.7],
    r = 0.03;
  for (const [px, pz] of [[ex * r, ez * r], [ox * r, oz * r]])
    chunk.add([[x - px, y, z - pz], [x + px, y, z + pz], [tip[0] + px, tip[1], tip[2] + pz], [tip[0] - px, tip[1], tip[2] - pz]], 0xd8d8d2);
  // El paño, de 1,4 × 0,9 m, cuelga del tramo final del asta y se hamaca con el viento (panos.js).
  (chunk.panos ||= []).push({ p: [x + ox * 0.56, y + 0.5, z + oz * 0.56], w: 1.48, h: 0.9, u: [ox * 1.14, 0.9, oz * 1.14], cuelga: true });
}
// Tanque de reserva: base de ladrillo o revocada y tanque plástico negro, beige o de fibrocemento.
function tank(chunk, x, y, z, seed) {
  const base = seed % 4 === 0 ? 0x9a5a43 : 0xbdb6a8;
  const body = [0x232526, 0x232526, 0x2b2d2c, 0xcfc5ab, 0xa4a39b][seed % 5];
  const B = 0.62,
    BH = 0.5;
  const sq = (r, yy) => [
    [x - r, yy, z - r],
    [x + r, yy, z - r],
    [x + r, yy, z + r],
    [x - r, yy, z + r],
  ];
  const lo = sq(B, y),
    hi = sq(B, y + BH);
  for (let k = 0; k < 4; k++)
    chunk.add([lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]], base);
  chunk.add(hi, 0x8d877c);
  const R = 0.55,
    H = 1.1,
    y0 = y + BH,
    ring = Array.from({ length: 9 }, (_, k) => [
      x + R * Math.cos((k * Math.PI) / 4),
      z + R * Math.sin((k * Math.PI) / 4),
    ]);
  for (let k = 0; k < 8; k++) {
    const [a, b] = ring[k],
      [c, d] = ring[k + 1];
    chunk.add(
      [
        [a, y0, b],
        [c, y0, d],
        [c, y0 + H, d],
        [a, y0 + H, b],
      ],
      body,
    );
    chunk.add(
      [
        [a, y0 + H, b],
        [c, y0 + H, d],
        [x, y0 + H + 0.18, z],
      ],
      body === 0xcfc5ab ? 0xb8ae94 : body,
    );
  }
}
