// Cobertura del suelo: ESA WorldCover 2021 (10 m, CC BY 4.0) por tesela z14, servida como PNG de la
// clase cruda por el tiler de Microsoft Planetary Computer (CORS abierto, sin clave). Cada píxel es
// una clase: árboles, arbustos, pasto, cultivo, construido, suelo desnudo, nieve, agua, humedal.
//
// Para qué: el material del suelo (pasto, tierra, cultivo, monte, arena, roca, agua) donde no hay
// calle. `world.cover(x, z)` devuelve la clase; la textura de clases (`tile.cover.texture`, un canal
// por píxel) queda lista para el shader del suelo (gráficos) y el agarre fuera del asfalto (física).
//
// La tesela de WorldCover es de 3° × 3° (S36W060 cubre de −36 a −33 y de −60 a −57). Una tesela z14
// que cruza el borde pide las dos y se queda con la que tenga dato en cada píxel.

export const CLASSES = {
  10: "monte",
  20: "arbustos",
  30: "pasto",
  40: "cultivo",
  50: "construido",
  60: "suelo",
  70: "nieve",
  80: "agua",
  90: "humedal",
  95: "manglar",
  100: "musgo",
};
// Material del suelo para lo que se maneja: el agarre y el sonido se deciden por esto.
export const MATERIAL = {
  10: "monte",
  20: "tierra",
  30: "pasto",
  40: "cultivo",
  50: "tierra",
  60: "arena", // en la puna y los médanos; roca en las laderas (ver `material`)
  70: "nieve",
  80: "agua",
  90: "barro",
  95: "barro",
  100: "pasto",
};

/** Nombre de la tesela de WorldCover (3° × 3°) que contiene (lat, lon). */
export function worldcoverItem(lat, lon) {
  const la = Math.floor(lat / 3) * 3,
    lo = Math.floor(lon / 3) * 3;
  const ns = la < 0 ? "S" + String(-la).padStart(2, "0") : "N" + String(la).padStart(2, "0");
  const ew = lo < 0 ? "W" + String(-lo).padStart(3, "0") : "E" + String(lo).padStart(3, "0");
  return `ESA_WorldCover_10m_2021_v200_${ns}${ew}`;
}

export const coverUrl = (z, x, y, item) =>
  `https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad/${z}/${x}/${y}@2x?collection=esa-worldcover&item=${item}&assets=map&format=png`;

/** Ítems de WorldCover que toca la tesela z14 (i, j): las esquinas pueden caer en dos o cuatro. */
export function itemsFor(i, j, z = 14) {
  const n = 2 ** z,
    lon = (x) => (x / n) * 360 - 180,
    lat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const set = new Set();
  for (const [a, b] of [
    [i, j],
    [i + 1, j],
    [i, j + 1],
    [i + 1, j + 1],
  ])
    set.add(worldcoverItem(lat(b) - 1e-9 * Math.sign(b - j - 0.5), lon(a) - 1e-9 * Math.sign(a - i - 0.5)));
  return [...set];
}

/**
 * Junta los canales rojos de varias imágenes RGBA de n × n (una por ítem): la primera con dato
 * (clase ≠ 0, alfa ≠ 0) gana. Devuelve Uint8Array de clases.
 */
export function mergeClasses(images, n) {
  const out = new Uint8Array(n * n);
  for (const rgba of images)
    for (let p = 0; p < out.length; p++) if (!out[p] && rgba[4 * p + 3] && CLASSES[rgba[4 * p]]) out[p] = rgba[4 * p];
  return out;
}

/** Clase en (x, z) de la tesela con origen (X, Z) y lado S (el píxel más cercano). */
export function sampleClass(classes, n, X, Z, S, x, z) {
  const a = Math.min(n - 1, Math.max(0, Math.floor(((x - X) / S) * n))),
    b = Math.min(n - 1, Math.max(0, Math.floor(((z - Z) / S) * n)));
  return classes[b * n + a];
}

/** Fracción de cada clase (para el informe de una zona). */
export function histogram(classes) {
  const h = {};
  for (const c of classes) if (c) h[CLASSES[c]] = (h[CLASSES[c]] || 0) + 1;
  for (const k in h) h[k] = +(h[k] / classes.length).toFixed(3);
  return h;
}

/** ¿El servidor dice que ahí no hay dato? El mar no tiene recorte (404) y fuera del borde de uno contesta 424, "outside bounds". Lo demás es una falla. */
export const sinDato = async (r) => r.status === 404 || r.status === 204 || (r.status === 424 && /outside bounds/i.test(await r.text().catch(() => "")));
/** Retry-After en ms: viene en segundos o como fecha. Hasta diez minutos. */
export function pideEsperar(valor, ahora = Date.now()) {
  if (!valor) return 0;
  const ms = /^\s*\d+\s*$/.test(valor) ? valor * 1000 : Date.parse(valor) - ahora;
  return ms > 0 ? Math.min(600000, ms) : 0;
}
// Baja y decodifica la tesela (512 × 512, ~4 m por píxel a z14); null si no hay dato. Una falla se tira como error, con lo que pidió esperar el
// servidor: callada, la tesela quedaba sin bosque ni campo para siempre (RP 65). `lee`, sólo en el navegador.
export async function loadCover(i, j, { timeout = 15000, traer = fetch, lee = leePng } = {}) {
  const n = 512;
  const images = [];
  for (const item of itemsFor(i, j)) {
    const r = await traer(coverUrl(14, i, j, item), { signal: AbortSignal.timeout(timeout) });
    if (r.ok && r.status !== 204) images.push(await lee(r, n));
    else if (!(await sinDato(r))) throw Object.assign(Error(r.status + " cobertura del suelo"), { estado: r.status, espera: pideEsperar(r.headers.get("retry-after")) });
  }
  if (!images.length) return null;
  return { n, classes: mergeClasses(images, n) };
}
async function leePng(r, n) {
  const img = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  ctx.canvas.width = ctx.canvas.height = n;
  ctx.drawImage(img, 0, 0, n, n);
  img.close();
  return ctx.getImageData(0, 0, n, n).data;
}
let freno = 0; // hasta cuándo no pedir nada: si el servidor dijo basta a una tesela, vale para todas
/**
 * La cobertura de la tesela, insistiendo mientras `vivo()`: 4 s, 8, 16… hasta dos minutos, o lo que pida el servidor si es más. Cada tesela espera
 * un poco distinto, para no volver todas juntas. null: no hay dato, o la tesela ya se soltó.
 */
export async function pideCover(i, j, { vivo = () => true, baja = loadCover, ahora = Date.now, dormir = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  const hasta = async (t) => {
    // De a ratos: una tesela soltada no queda dos minutos en memoria.
    for (let falta; vivo() && (falta = t() - ahora()) > 0; ) await dormir(Math.min(5000, falta));
  };
  for (let k = 0; ; k++) {
    await hasta(() => freno);
    if (!vivo()) return null;
    try {
      // En Pinamar, con muchas teselas pedidas a la vez, el servidor pasaba los 15 s: la segunda vez se lo espera más.
      return await baja(i, j, { timeout: k ? 60000 : 15000 });
    } catch (e) {
      const t = ahora() + Math.max(e.espera || 0, Math.min(120000, 4000 * 2 ** k)) * (1 + (((i * 7 + j * 13) % 10) + 10) % 10 / 40);
      if (e.espera || e.estado === 429) freno = Math.max(freno, t);
      await hasta(() => t);
    }
  }
}
