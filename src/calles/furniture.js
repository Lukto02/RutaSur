import { ALTO, brazo, columna, GRUESO, vidrio } from "./columna-luz.js";
import { columnaLejos } from "./lejos.js";
import * as T from "three";
import { chapaVieja } from "../barrios/oxido.js";
import { closest } from "../fisica/physics.js";
import { zonedInstances } from "../graficos/instancing.js";
import { lampLed } from "../cielo/daylight.js";

// Lomos de burro (OSM traffic_calming), columnas de luz (OSM highway=street_lamp y, donde no
// hay ninguna mapeada, estimadas a lo largo de las calles) y refugios de colectivo (paradas del
// mapa base).

export const BUMP = { length: 3.2, height: 0.1 };
// Alto del lomo de burro a una distancia t de su eje, a lo largo de la calle.
export const bumpProfile = (t) =>
  Math.abs(t) >= BUMP.length / 2 ? 0 : BUMP.height * Math.cos((Math.PI * t) / BUMP.length) ** 2;

// Badén (OSM traffic_calming=dip): el canal de hormigón por donde el agua cruza la calle. Bandas sonoras (rumble_strip): seis
// resaltos de 1 cm que hacen vibrar.
export const BADEN = { length: 3.4, depth: 0.075 };
export const BANDAS = { length: 3.3, paso: 0.6, height: 0.011 };
/** Lo que sube (o baja) la calle a t m del eje de una loma, un badén o unas bandas. */
export function perfil(tipo, t) {
  if (tipo === "baden") return Math.abs(t) >= BADEN.length / 2 ? 0 : -BADEN.depth * Math.cos((Math.PI * t) / BADEN.length) ** 2;
  if (tipo === "bandas") return Math.abs(t) >= BANDAS.length / 2 ? 0 : BANDAS.height * Math.max(0, Math.cos((2 * Math.PI * (t - BANDAS.paso / 2)) / BANDAS.paso));
  return bumpProfile(t);
}

let shared;
function materials() {
  if (shared) return shared;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 32;
  const g = c.getContext("2d");
  g.fillStyle = "#e3b51f";
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = "#1c1c1c";
  for (let x = -32; x < 256; x += 32) {
    g.beginPath();
    g.moveTo(x, 32);
    g.lineTo(x + 16, 32);
    g.lineTo(x + 32, 0);
    g.lineTo(x + 16, 0);
    g.fill();
  }
  const stripes = new T.CanvasTexture(c);
  stripes.colorSpace = T.SRGBColorSpace;
  stripes.anisotropy = 4;
  // Perfil del lomo: x de -0,5 a 0,5 (se estira al ancho de la calle), z a lo largo de la calle.
  const bump = new T.BufferGeometry();
  const pos = [],
    uv = [],
    index = [];
  const n = 12;
  for (let k = 0; k <= n; k++) {
    const t = -BUMP.length / 2 + (k * BUMP.length) / n;
    for (const x of [-0.5, 0.5]) {
      pos.push(x, bumpProfile(t), t);
      uv.push(x + 0.5, k / n);
    }
    // Mirando para arriba: al revés (hasta la tanda 20) la loma no se veía, sólo se sentía.
    if (k) index.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k - 1, 2 * k, 2 * k + 1);
  }
  bump.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  bump.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  bump.setIndex(index);
  bump.computeVertexNormals();
  shared = {
    bump,
    bumpMat: new T.MeshLambertMaterial({ map: stripes }),
    // Badén: losa de hormigón gastado, más oscura y húmeda hacia el medio (el agua corre por ahí).
    baden: (() => {
      const g = new T.PlaneGeometry(1, BADEN.length, 1, 10).rotateX(-Math.PI / 2),
        P = g.attributes.position,
        c = [];
      for (let i = 0; i < P.count; i++) {
        const k = 0.27 - 0.16 * Math.cos((Math.PI * P.getZ(i)) / BADEN.length) ** 4;
        c.push(k, k * 0.98, k * 0.93);
      }
      g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      return g;
    })(),
    badenMat: new T.MeshLambertMaterial({ vertexColors: true }),
    banda: new T.BoxGeometry(1, 0.02, 0.16),
    bandaMat: new T.MeshLambertMaterial({ color: 0xd8d5ca }),
    metal: new T.MeshLambertMaterial({ color: 0x7a7f82, map: chapaVieja() }),
    head: new T.MeshLambertMaterial({ color: 0x3d4144 }),
    // El vidrio de la luminaria: a la noche se prende (world.setNight).
    glass: lampGlass(),
    // Luminarias LED (gráficos, tanda 5): el mismo vidrio, prendido de blanco frío (main.js).
    led: lampGlassLed(),
    roof: new T.MeshLambertMaterial({ color: 0x8b9196 }),
    panel: new T.MeshLambertMaterial({
      color: 0xb8d2dc,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
    bench: new T.MeshLambertMaterial({ color: 0x6a5240 }),
    ad: adMaterial(),
  };
  return shared;
}
// Aparte de materials(): los usan también las columnas de ruta y de puente, que no necesitan los carteles.
let sodio, led;
export const lampGlass = () => (sodio ??= new T.MeshLambertMaterial({ color: 0xd9dccf, emissive: 0x000000 }));
export const lampGlassLed = () => (led ??= new T.MeshLambertMaterial({ color: 0xdde2e6, emissive: 0x000000 }));
// Cartel de publicidad iluminado del costado del refugio (el "chupete" de las paradas de Buenos Aires):
// marco gris, un afiche genérico (cielo, una franja de color y renglones de texto) sin marcas, y algo
// de luz propia para que de día se vea retroiluminado como en las fotos.
function adMaterial() {
  if (typeof document === "undefined") return new T.MeshLambertMaterial({ color: 0xdddddd });
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#3b3f42";
  g.fillRect(0, 0, 128, 192);
  const sky = g.createLinearGradient(0, 8, 0, 184);
  sky.addColorStop(0, "#5fa8d8");
  sky.addColorStop(0.55, "#f3e3c0");
  sky.addColorStop(1, "#f0f0ea");
  g.fillStyle = sky;
  g.fillRect(7, 7, 114, 178);
  g.fillStyle = "#d8402f";
  g.beginPath();
  g.arc(64, 78, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f2c641";
  g.fillRect(7, 120, 114, 16);
  g.fillStyle = "#2b2f33";
  for (const [y, w] of [[146, 90], [156, 70], [166, 80]]) g.fillRect(19, y, w, 5);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 });
}

const box = () => new T.BoxGeometry(1, 1, 1);
const at = (x, y, z, angle, sx = 1, sy = 1, sz = 1) =>
  new T.Matrix4()
    .makeRotationY(angle)
    .scale(new T.Vector3(sx, sy, sz))
    .setPosition(x, y, z);
// Repartidas por zonas si son muchas (instancing.js: las columnas de luz de una tesela son miles).
// receive: si recibe sombra (los lomos de burro).
function instances(group, geometry, material, list, shadow = true, receive) {
  zonedInstances(group, geometry, material, list, { shadow, receive });
}

const CALLES = new Set(["trunk", "primary", "secondary", "tertiary", "minor", "service"]);

/**
 * (x, z) => ¿hay al menos dos casas a unos 70 m? Una tesela con casas no es toda ciudad: en la RN 5 y la RN 7, en plena
 * pampa, bastaba un galpón en el kilómetro y medio de la tesela para poner una columna de luz cada 32 m.
 */
// C: a cuántos metros; min: cuántas casas.
export function poblado(houses, C = 70, min = 2) {
  const
    cells = new Map();
  for (const h of houses) {
    const k = Math.floor(h.x / C) + "," + Math.floor(h.z / C);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(h);
  }
  return (x, z) => {
    let n = 0;
    const a = Math.floor(x / C),
      b = Math.floor(z / C);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (const h of cells.get(a + u + "," + (b + v)) || []) if (Math.hypot(h.x - x, h.z - z) < C && ++n >= min) return true;
    return false;
  };
}
/**
 * details: de osm-details.js. stops: paradas de colectivo [[x, z]]. overlaps(x, z, pad): si el
 * punto pisa una calle. urban: si la tesela es de ciudad (para estimar columnas de luz).
 * poblado(x, z): si ahí hay casas (poblado, abajo); sin él, toda la tesela.
 * Devuelve { bumps: [{ x, z, dx, dz, w }], lamps: [x, y, z, ...] (las luminarias), counts }.
 */
export function streetProps({ details, stops, roads, height, group, overlaps, urban, inside, poblado = () => true }) {
  const m = materials();
  const usable = roads.filter((r) => CALLES.has(r[5]) && !r.bridge);
  // Los tramos por celda de 64 m, con los 25 m del radio más grande que se pide (en el orden de siempre).
  const byCell = new Map();
  for (const s of usable)
    for (let a = Math.floor((s[6] - 25) / 64); a <= Math.floor((s[7] + 25) / 64); a++)
      for (let b = Math.floor((s[8] - 25) / 64); b <= Math.floor((s[9] + 25) / 64); b++) {
        const k = a + "," + b;
        if (!byCell.has(k)) byCell.set(k, []);
        byCell.get(k).push(s);
      }
  const nearest = (x, z, max) => {
    let best = null;
    for (const s of byCell.get(Math.floor(x / 64) + "," + Math.floor(z / 64)) || []) {
      if (x < s[6] - max || x > s[7] + max || z < s[8] - max || z > s[9] + max) continue;
      const q = closest(x, z, s);
      if (q.d < max && (!best || q.d < best.q.d)) best = { s, q };
    }
    return best;
  };

  // Lomos de burro: de cordón a cordón, sobre el punto de OSM llevado al eje de la calle.
  const bumps = [],
    bumpMats = [],
    badenMats = [],
    bandaMats = [];
  for (const [x, z, tipo] of [...(details?.bumps || []), ...(details?.badenes || []).map((q) => [...q, "baden"]), ...(details?.bandas || []).map((q) => [...q, "bandas"])]) {
    const hit = nearest(x, z, 8);
    if (!hit || hit.s.dirt) continue;
    const { s, q } = hit;
    if (bumps.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 6)) continue;
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]),
      dx = (s[2] - s[0]) / L,
      dz = (s[3] - s[1]) / L;
    bumps.push({ x: q.x, z: q.z, dx, dz, w: s[4], tipo });
    const giro = Math.atan2(dx, dz);
    if (tipo === "baden") badenMats.push(at(q.x, height(q.x, q.z) + 0.025, q.z, giro, s[4], 1, 1));
    else if (tipo === "bandas") {
      for (let k = -2.5; k < 3; k++) {
        const t = k * BANDAS.paso,
          bx = q.x + dx * t,
          bz = q.z + dz * t;
        bandaMats.push(at(bx, height(bx, bz) + 0.004, bz, giro, s[4] - 0.4, 1, 1));
      }
    } else bumpMats.push(at(q.x, height(q.x, q.z) + 0.01, q.z, giro, s[4] - 0.3, 1, 1));
  }
  instances(group, m.bump.clone(), m.bumpMat, bumpMats, false, true);
  if (badenMats.length) instances(group, m.baden.clone(), m.badenMat, badenMats, false, true);
  if (bandaMats.length) instances(group, m.banda.clone(), m.bandaMat, bandaMats, false, true);

  // Columnas de luz: las de OSM, mirando a la calle más cercana. En la ciudad, además, una cada
  // 32 m alternando la vereda (en avenidas, de los dos lados) salvo a menos de 40 m de una mapeada:
  // en OSM están cargadas en pocas cuadras.
  const spots = [];
  for (const [x, z] of details?.lamps || []) {
    const hit = nearest(x, z, 25);
    if (!hit) continue;
    const { q } = hit;
    // Hacia la calle.
    const d = Math.hypot(q.x - x, q.z - z) || 1,
      nx = (q.x - x) / d,
      nz = (q.z - z) / d;
    // Sobre la calzada del juego (las ramas de la 9 de Julio son más anchas que en OSM), se corre hacia afuera; si no sale, no va.
    let k = 0;
    while (k <= 5 && overlaps(x - nx * k, z - nz * k, 0.3)) k += 0.5;
    if (k > 5) continue;
    spots.push([x - nx * k, z - nz * k, nx, nz, Math.min(3, Math.max(1.2, d + k))]);
  }
  const mapped = new Set(spots.map(([x, z]) => Math.floor(x / 40) + "," + Math.floor(z / 40)));
  const nearMapped = (x, z) => {
    const a = Math.floor(x / 40),
      b = Math.floor(z / 40);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) if (mapped.has(a + u + "," + (b + v))) return true;
    return false;
  };
  // Las que ya están, en celdas de 9 m: comparar cada una con todas eran 15 a 45 ms por tesela.
  const taken = new Map();
  const take = (x, z) => {
    const k = Math.floor(x / 9) + "," + Math.floor(z / 9);
    if (!taken.has(k)) taken.set(k, []);
    taken.get(k).push([x, z]);
  };
  const crowded = (x, z) => {
    const i = Math.floor(x / 9),
      j = Math.floor(z / 9);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (const [a, b] of taken.get(i + u + "," + (j + v)) || []) if (Math.abs(a - x) < 9 && Math.abs(b - z) < 9) return true;
    return false;
  };
  for (const [x, z] of spots) take(x, z);
  if (urban)
    for (const s of usable) {
      if (s.dirt || s[5] === "service") continue;
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]),
        dx = (s[2] - s[0]) / L,
        dz = (s[3] - s[1]) / L,
        wide = s[4] >= 10;
      for (let t = 8; t < L - 4; t += 32)
        for (const side of wide ? [-1, 1] : [((Math.round(t / 32) + Math.round(s[0])) & 1) * 2 - 1]) {
          const o = s[4] / 2 + 0.6;
          const x = s[0] + dx * t - side * dz * o,
            z = s[1] + dz * t + side * dx * o;
          if (!inside(x, z) || !poblado(x, z) || overlaps(x, z, 0.3) || nearMapped(x, z)) continue;
          if (crowded(x, z)) continue;
          take(x, z);
          spots.push([x, z, side * dz, -side * dx, Math.min(2.6, s[4] / 2 - 0.5)]);
        }
    }
  const poles = [],
    arms = [],
    heads = [],
    leds = [],
    lamps = [];
  for (const [x, z, fx, fz, reach] of spots) {
    const y = height(x, z),
      angle = Math.atan2(fx, fz);
    poles.push(at(x, y + ALTO / 2, z, angle, 1, ALTO, 1));
    arms.push(at(x + (fx * reach) / 2, y + 7.15, z + (fz * reach) / 2, angle, GRUESO, GRUESO, reach));
    const hx = x + fx * reach,
      hz = z + fz * reach;
    (lampLed(hx, hz) ? leds : heads).push(at(hx, y + 7.08, hz, angle, 0.36, 0.14, 0.7));
    lamps.push(hx, y + 6.98, hz);
  }
  zonedInstances(group, columna(), m.metal, poles, { lejos: columnaLejos() }); // columna-luz.js, lejos.js
  instances(group, brazo(), m.metal, arms);
  instances(group, vidrio(), m.glass, heads, false); // la sombra ya la hace el cuerpo
  instances(group, vidrio(), m.led, leds, false);

  // Refugios de colectivo: techo, vidrio de fondo y banco, de espaldas a la línea de edificación
  // y mirando a la calle (el cartel de la parada lo pone features.js). El mapa base no dice cuáles
  // tienen refugio: lo tiene una de cada tres, siempre la misma.
  const roofs = [],
    panels = [],
    posts = [],
    benches = [],
    ads = [];
  let shelters = 0;
  const shelterSpots = [];
  for (const [x, z] of stops || []) {
    if (Math.abs(Math.round(x * 3.7 + z * 1.3)) % 3) continue;
    const hit = nearest(x, z, 15);
    if (!hit || hit.s.dirt) continue;
    const { s, q } = hit;
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]),
      dx = (s[2] - s[0]) / L,
      dz = (s[3] - s[1]) / L;
    // Lado de la calle donde está la parada.
    const side = Math.sign((x - q.x) * -dz + (z - q.z) * dx) || 1;
    const nx = -dz * side,
      nz = dx * side,
      o = s[4] / 2 + 2.1;
    const cx = q.x + nx * o,
      cz = q.z + nz * o;
    if (!inside(cx, cz) || overlaps(cx, cz, 0.6)) continue;
    const y = height(cx, cz),
      angle = Math.atan2(dx, dz);
    roofs.push(at(cx, y + 2.45, cz, angle, 1.7, 0.08, 3.4));
    panels.push(at(cx + nx * 0.75, y + 1.25, cz + nz * 0.75, angle, 0.04, 2.2, 3.2));
    for (const e of [-1.6, 1.6])
      posts.push(at(cx + nx * 0.75 + dx * e, y + 1.2, cz + nz * 0.75 + dz * e, angle, 0.07, 2.45, 0.07));
    benches.push(at(cx + nx * 0.45, y + 0.45, cz + nz * 0.45, angle, 0.4, 0.06, 2.6));
    // Cartel de publicidad en una punta, de canto a la calle: se lee desde la vereda y desde la calzada.
    ads.push(at(cx + dx * 1.8 + nx * 0.2, y + 1.25, cz + dz * 1.8 + nz * 0.2, angle, 1.15, 1.75, 0.12));
    shelters++;
    shelterSpots.push([cx, cz]);
  }
  instances(group, box(), m.ad, ads);
  instances(group, box(), m.roof, roofs);
  instances(group, box(), m.panel, panels, false);
  instances(group, box(), m.metal, posts);
  instances(group, box(), m.bench, benches);

  return {
    bumps,
    lamps,
    // Pie de cada columna, para los choques (World.obstacles). Los postes del refugio no: el
    // refugio entero queda fuera de la calzada y sus postes son finos.
    poles: spots.map(([x, z]) => [x, z]),
    counts: { bumps: bumps.length, lamps: spots.length, shelters },
    // Dónde quedó cada refugio (world.js tile.spots, para survey/conteos.mjs).
    shelters: shelterSpots,
  };
}
