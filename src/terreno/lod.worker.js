// Arma los trozos del relieve lejano (lod.js) fuera del hilo principal: baja el DEM, la foto Sentinel-2, el agua del mapa y la
// cobertura, y devuelve alturas, normales, color y monte listos para la placa.
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { decodeTerrarium, loadDem } from "./dem.js";
import { coverUrl, itemsFor, mergeClasses } from "../mapa/cobertura.js";
import { loadBiomes } from "../vegetacion/biomes.js";
import { snowline } from "./nieve.js";
import { lineaDeNieve } from "./geologia.js";
import { alturas, colorea, demDe, FINO, lado, latLon, matas, tinte } from "./lod-malla.js";

const PX = 256; // la foto y la textura de cada trozo
// Lo último usado de cada fuente; lo que se cae se vuelve a pedir (el navegador lo tiene guardado).
class Ultimos extends Map {
  constructor(tope) {
    super();
    this.tope = tope;
  }
  pide(k, f) {
    let v = this.get(k);
    if (v === undefined) {
      v = f().catch(() => {
        this.delete(k);
        return null;
      });
    } else this.delete(k);
    this.set(k, v);
    while (this.size > this.tope) this.delete(this.keys().next().value);
    return v;
  }
}
const dems = new Ultimos(18),
  aguas = new Ultimos(8),
  capas = new Ultimos(6);
let fuentes = [];
// Los servidores de la foto y de la cobertura contestan por HTTP/1.1: el navegador abre seis conexiones por sitio. Pidiendo sin
// tope, la foto y los árboles de las teselas de al lado esperaban lugar, se vencían (12-15 s) y el suelo quedaba pelado.
// Con teselas cargando (`apuro`) lo de lejos usa a lo sumo dos.
let apuro = false;
const sitios = new Map(); // sitio → { van, cola }
const tope = (sitio) => (sitio.startsWith("planetarycomputer") ? (apuro ? 1 : 3) : apuro ? 2 : 5);
const sigue = (n, s) => {
  while (s.cola.length && s.van < tope(n)) (s.van++, s.cola.shift()());
};
async function baja(url) {
  const n = new URL(url).host,
    s = sitios.get(n) || sitios.set(n, { van: 0, cola: [] }).get(n);
  await new Promise((ok) => (s.cola.push(ok), sigue(n, s)));
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), priority: "low" });
    if (!r.ok) throw Error(r.status + " " + url);
    return await r.arrayBuffer();
  } finally {
    s.van--;
    sigue(n, s);
  }
}
const pixeles = async (url, n) => {
  const buf = await baja(url);
  const img = await createImageBitmap(new Blob([buf]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }),
    ctx = new OffscreenCanvas(n, n).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, n, n);
  img.close();
  return ctx.getImageData(0, 0, n, n).data;
};
const dem = (z, x, y) =>
  dems.pide(z + "/" + x + "/" + y, async () => {
    // El más fino, el mismo de las teselas del juego y con su filtro: en el borde dan la misma altura.
    if (z === 12) return loadDem(x, y, fuentes);
    for (const f of fuentes)
      try {
        return { h: decodeTerrarium(await pixeles(f.url.replace("/12/", `/${z}/`).replace("{x}", x).replace("{y}", y), f.size), f.size), n: f.size };
      } catch {}
    throw Error("sin DEM");
  });
let plantilla = null;
const mapa = (z, x, y) =>
  aguas.pide(z + "/" + x + "/" + y, async () => {
    plantilla ??= fetch("https://tiles.openfreemap.org/planet").then((r) => r.json()).then((d) => d.tiles[0]);
    let url;
    try {
      url = await plantilla;
    } catch (e) {
      plantilla = null;
      throw e;
    }
    const buf = await baja(url.replace("{z}", z).replace("{x}", x).replace("{y}", y));
    const w = new VectorTile(new Pbf(new Uint8Array(buf))).layers.water,
      out = [];
    for (let k = 0; k < (w?.length || 0); k++) {
      const f = w.feature(k);
      if (f.type !== 3) continue;
      const rings = f.loadGeometry();
      let area = 0;
      for (const g of rings) for (let q = 1; q < g.length; q++) area += g[q - 1].x * g[q].y - g[q].x * g[q - 1].y;
      out.push({ cls: f.properties.class, rings, area: Math.abs(area) / 2 / w.extent ** 2 });
    }
    return out;
  });
/** El agua del trozo pintada en PX × PX, o null si no hay. */
async function agua(z, x, y, metros) {
  // El mapa z12 trae los ríos anchos y las lagunas chicas; más lejos alcanza el z10.
  const mz = z >= 13 ? 12 : Math.min(10, z),
    s = 2 ** (z - mz),
    a = Math.floor(x / s),
    b = Math.floor(y / s),
    list = await mapa(mz, a, b);
  if (!list?.length) return null;
  const ctx = new OffscreenCanvas(PX, PX).getContext("2d", { willReadFrequently: true }),
    lado14 = lado(mz) * metros,
    [lat, lon] = latLon((x + 0.5) * lado(z), (y + 0.5) * lado(z));
  for (const { cls, rings, area } of list) {
    const m2 = area * lado14 * lado14;
    if (m2 < 4000 * 4 ** (FINO - z)) continue;
    ctx.fillStyle = tinte(cls, lat, lon, m2);
    ctx.beginPath();
    const k = (PX * s) / 4096;
    for (const g of rings) g.forEach((p, q) => ctx[q ? "lineTo" : "moveTo"](p.x * k - (x - a * s) * PX, p.y * k - (y - b * s) * PX));
    ctx.fill();
  }
  return ctx.getImageData(0, 0, PX, PX).data;
}
const cobertura = (x, y) =>
  capas.pide(x + "/" + y, async () => {
    const list = (await Promise.all(itemsFor(x, y, 12).map((it) => pixeles(coverUrl(12, x, y, it), 512).catch(() => null)))).filter(Boolean);
    if (!list.length) throw Error("sin cobertura");
    return mergeClasses(list, 512);
  });

async function trozo({ id, z, x, y, metros }) {
  const s = lado(z),
    [lat] = latLon((x + 0.5) * s, (y + 0.5) * s),
    monte = z === FINO ? cobertura(x >> 2, y >> 2) : null;
  const [demes, foto, liquido] = await Promise.all([
    Promise.all(demDe(z, x, y).map(async ([a, b, c]) => [a + "/" + b + "/" + c, await dem(a, b, c)])),
    pixeles(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`, PX).catch(() => null),
    agua(z, x, y, metros).catch(() => null),
    loadBiomes(),
  ]);
  const mios = new Map(demes);
  if (!mios.get(z - 2 + "/" + (x >> 2) + "/" + (y >> 2))) throw Error("sin relieve");
  if (!foto) throw Error("sin foto");
  const r = alturas(z, x, y, metros, (a, b, c) => mios.get(a + "/" + b + "/" + c) || null),
    tex = colorea(foto, PX, { z, x, y, alt: r.alt, nor: r.nor, agua: liquido, nieve: snowline(lat), linea: lineaDeNieve(lat, mes, snowline(lat)), metros });
  // El monte sale después, si la cobertura tarda: el suelo no la espera.
  const arboles = async () => {
    const cls = await monte;
    if (!cls) return null;
    const q = 128,
      ox = (x & 3) * q,
      oy = (y & 3) * q;
    return matas(x, y, metros, copia.alt, (fx, fy) => cls[(oy + Math.floor(fy * q)) * 512 + ox + Math.floor(fx * q)], copia.tex, PX);
  };
  const copia = monte && { alt: r.alt.slice(), tex: tex.slice() };
  postMessage({ id, ...r, tex, px: PX }, [r.alt.buffer, r.nor.buffer, tex.buffer]);
  if (monte) {
    const m = await arboles().catch(() => null);
    postMessage({ id, monte: m }, m ? [m.sitio.buffer, m.tinte.buffer, m.porte.buffer] : []);
  }
}
let mes = 1; // el de la partida (lod.js): hasta dónde baja la nieve
onmessage = ({ data }) => {
  if (data.fuentes) return void ((fuentes = data.fuentes), (mes = data.mes || 1));
  if ("apuro" in data) {
    apuro = data.apuro;
    for (const [n, s] of sitios) sigue(n, s);
    return;
  }
  trozo(data).catch((e) => postMessage({ id: data.id, error: String(e?.message || e) }));
};
