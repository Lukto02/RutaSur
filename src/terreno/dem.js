// Fuentes del modelo de elevación, las dos en Terrarium (alto = R·256 + G + B/256 − 32768) a z12:
// - Mapterhorn (WebP sin pérdida de 512 px, ~16 m por píxel en la Argentina): en el país es el
//   Copernicus GLO-30 (TanDEM-X, 2011-2015) ya suavizado. Comparado en datos/comparar_dem.py contra
//   el SRTM y el MDE-Ar del IGN en ocho zonas: el perfil de las rutas sale entre 1,3 y 1,6 veces menos
//   quebrado que con Terrarium y tiene el embalse de Potrerillos (el SRTM es del 2000). Primera opción.
// - Terrarium de AWS (PNG de 256 px, ~32 m, SRTM): respaldo si Mapterhorn no responde.
const ALL_SOURCES = [
  {
    name: "mapterhorn",
    size: 512,
    url: "https://tiles.mapterhorn.com/12/{x}/{y}.webp",
  },
  {
    name: "terrarium",
    size: 256,
    url: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png",
  },
];
// ?dem=terrarium (o mapterhorn) en la dirección fuerza una sola fuente: para comparar antes y después.
const forced =
  globalThis.location &&
  new URLSearchParams(globalThis.location.search).get("dem");
export const DEM_SOURCES = ALL_SOURCES.filter(
  (s) => !forced || s.name === forced,
);
// Filtro según la resolución: las mismas distancias en metros (apertura de ~200 m, borde de ~120 m).
export const demOptions = (n) =>
  n >= 512 ? { radius: 6, margin: 8, close: 2 } : {};

/**
 * Baja la tesela z12 (x, z) de la primera fuente que responda y la filtra: { h, n, source }. Corre en
 * fondo.worker.js (o en la página, si no hay worker): `sources` va aparte porque el worker no ve la dirección.
 */
export async function loadDem(x, z, sources = DEM_SOURCES) {
  for (const src of sources)
    try {
      const n = src.size,
        r = await fetch(urlOf(src, x, z), { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw Error(r.status + " " + src.name);
      // Sin conversión de color: los canales son números, no colores.
      const img = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
      const canvas = typeof document === "undefined" ? new OffscreenCanvas(n, n) : document.createElement("canvas");
      canvas.width = canvas.height = n;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, n, n);
      img.close();
      // Sin cortinas de árboles ni manzanas como lomas, y sin escalones de metro entero.
      const h = conditionDem(decodeTerrarium(ctx.getImageData(0, 0, n, n).data, n), n, demOptions(n));
      return { h, n, source: src.name };
    } catch (e) {
      if (src === sources[sources.length - 1]) throw e;
    }
}
// Al llegar de un viaje no hay nada en pantalla: se insiste un rato antes de avisar que no se pudo cargar.
export const ESPERAS = [4000, 8000, 12000];
/** Cuánto esperar para volver a pedir una tesela que falló `veces` seguidas: 5 s, 10, 20 y 40, para no machacar un servidor caído. */
export const espera = (veces) => Math.min(40000, 5000 * 2 ** (veces - 1));
/**
 * El relieve `key`, bajándolo con `baja()` si no está en `guardados` (Map de promesas); esperas: ms antes de cada reintento, y `avisa(k)`
 * antes de cada uno. Si falla da null y no se guarda: quedaba la falla, y las 16 teselas de ese z12 salían planas, a nivel del mar.
 */
export function pideDem(guardados, key, baja, { esperas = [], avisa, dormir = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  if (!guardados.has(key)) {
    const p = (async () => {
      for (let k = 0; ; k++)
        try {
          return await baja();
        } catch {
          if (k >= esperas.length) break;
          avisa?.(k + 1);
          await dormir(esperas[k]);
        }
      if (guardados.get(key) === p) guardados.delete(key);
      return null;
    })();
    guardados.set(key, p);
  }
  return guardados.get(key);
}
const urlOf = (src, x, z) => src.url.replace("{x}", x).replace("{y}", z);

/** RGBA (Uint8ClampedArray de n × n × 4) en Terrarium → alturas en metros. */
export function decodeTerrarium(rgba, n) {
  const h = new Float32Array(n * n);
  for (let p = 0; p < h.length; p++)
    h[p] = rgba[4 * p] * 256 + rgba[4 * p + 1] + rgba[4 * p + 2] / 256 - 32768;
  return h;
}

/**
 * Como sampleDem, pero pasando el borde de la tesela z12 lee la vecina: near(ox, oz) (ox, oz en -1, 0, 1)
 * da sus alturas (n × n) o null, y si falta se estira el borde propio como antes. Sin esto, en el borde
 * de un z12 cada tesela z14 estiraba su propio DEM (filtrado por su cuenta) y el promedio de ±40 m de
 * relieve.js (`ref`, la rasante anclada en el borde) daba otra altura de cada lado: Escobar
 * (-34.357383, -58.798824), 0,65 m de escalón en una primaria justo en el borde (datos, tanda 7).
 */
export function sampleDemAcross(h, n, i, j, X, Z, S, x, z, near) {
  const q = n / 4,
    u = ((i & 3) + (x - X) / S) * q - 0.5,
    v = ((j & 3) + (z - Z) / S) * q - 0.5,
    a = Math.floor(u),
    b = Math.floor(v),
    f = u - a,
    g = v - b;
  // Lejos del borde (casi siempre) los cuatro píxeles son propios: la misma cuenta sin mirar cuál es de quién. Es
  // lo que más se llama de todo el armado de una tesela.
  if (a >= 0 && b >= 0 && a < n - 1 && b < n - 1) {
    const p = b * n + a;
    return (h[p] * (1 - f) + h[p + 1] * f) * (1 - g) + (h[p + n] * (1 - f) + h[p + n + 1] * f) * g;
  }
  const clamp = (c) => Math.min(n - 1, Math.max(0, c));
  const at = (c, d) => {
    const ox = c < 0 ? -1 : c >= n ? 1 : 0,
      oz = d < 0 ? -1 : d >= n ? 1 : 0,
      o = (ox || oz) && near(ox, oz);
    if (o) return o[clamp(c - ox * n) + n * clamp(d - oz * n)];
    return h[clamp(c) + n * clamp(d)];
  };
  return (
    (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) +
    (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g
  );
}

/**
 * Altura bilineal en (x, z) de la tesela z14 (i, j) con origen (X, Z) y lado S, sobre la tesela z12
 * de n × n alturas `h` que la contiene (cada z14 ocupa n/4 píxeles; el centro del píxel está en +0,5).
 */
export function sampleDem(h, n, i, j, X, Z, S, x, z) {
  const q = n / 4,
    u = ((i & 3) + (x - X) / S) * q - 0.5,
    v = ((j & 3) + (z - Z) / S) * q - 0.5,
    a = Math.floor(u),
    b = Math.floor(v),
    f = u - a,
    g = v - b;
  const at = (c, d) =>
    h[Math.min(n - 1, Math.max(0, c)) + n * Math.min(n - 1, Math.max(0, d))];
  return (
    (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) +
    (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g
  );
}

// Relieve: Terrarium (SRTM, ~32 m por píxel a z12 en la Argentina) es un modelo de SUPERFICIE.
// En la llanura las arboledas, las cortinas de eucaliptos y las manzanas suben el "terreno" entre 4
// y 12 m en uno o dos píxeles, y al lado de una calle eso se ve como una pared de pasto. Además los
// metros enteros arman escalones. Este filtro baja las lomas angostas donde el entorno es llano y
// suaviza los escalones; donde hay relieve de verdad (barrancas, sierras) deja el dato como está.

/**
 * Mínimo (sign = 1) o máximo (sign = -1) en una ventana cuadrada de lado 2r+1, recortada en los bordes.
 * Separable, y cada pasada va de a filas enteras: una fila desplazada k lugares (o la fila k) contra lo
 * acumulado. Con una función por comparación y recorriendo columnas eran 0,3 s por tesela de 512 px.
 */
function windowed(src, n, r, sign) {
  const tmp = Float32Array.from(src),
    N = n * n;
  if (sign < 0) for (let p = 0; p < N; p++) tmp[p] = -tmp[p];
  const base = tmp.slice();
  for (let k = 1; k <= r; k++)
    for (let y = 0; y < n; y++) {
      const o = y * n;
      for (let p = o, e = o + n - k; p < e; p++) if (base[p + k] < tmp[p]) tmp[p] = base[p + k];
      for (let p = o + k, e = o + n; p < e; p++) if (base[p - k] < tmp[p]) tmp[p] = base[p - k];
    }
  const out = tmp.slice();
  for (let k = 1; k <= r; k++) {
    const d = k * n;
    for (let p = 0, e = N - d; p < e; p++) if (tmp[p + d] < out[p]) out[p] = tmp[p + d];
    for (let p = d; p < N; p++) if (tmp[p - d] < out[p]) out[p] = tmp[p - d];
  }
  // 0 - x y no -x: sin ceros negativos.
  if (sign < 0) for (let p = 0; p < N; p++) out[p] = 0 - out[p];
  return out;
}

/**
 * h: alturas n × n en metros. Devuelve un Float32Array nuevo.
 * - radius: medio lado de la apertura morfológica (3 → 7 px ≈ 220 m): se quita lo más angosto.
 * - flat: desnivel (m) del entorno abierto hasta el que se considera llano y se filtra entero;
 *   se deja de filtrar del todo con flat + 8 m.
 * - margin: píxeles junto al borde que vuelven al dato crudo, para que no aparezca un escalón
 *   con la tesela vecina (que se filtra por su cuenta sin ver ésta).
 */
export function conditionDem(
  h,
  n = 256,
  { radius = 3, flat = 6, margin = 4, close: closeRadius = 1 } = {},
) {
  const min = 1,
    max = -1;
  // El desnivel del entorno se mide sobre la erosión (mínimo local): ahí una cortina de árboles
  // desaparece, pero una ladera sigue inclinada. Medido sobre la apertura, una cresta queda chata
  // y parecería llano.
  const eroded = windowed(h, n, radius, min),
    open = windowed(eroded, n, radius, max);
  const relief = windowed(eroded, n, radius, max),
    low = windowed(eroded, n, radius, min);
  const lowered = new Float32Array(n * n),
    keep = new Float32Array(n * n);
  for (let p = 0; p < n * n; p++) {
    const rel = relief[p] - low[p],
      f = Math.min(1, Math.max(0, 1 - (rel - flat) / 8));
    keep[p] = f;
    lowered[p] = h[p] - f * Math.max(0, h[p] - open[p]);
  }
  // Pozos angostos (hasta 3 px ≈ 100 m): el SRTM marca más bajo el claro de una ruta entre dos
  // cortinas de árboles. Se rellenan con un cierre de radio 1, más chico que la apertura, para no
  // tapar un arroyo de verdad.
  const close = windowed(
    windowed(lowered, n, closeRadius, max),
    n,
    closeRadius,
    min,
  );
  for (let p = 0; p < n * n; p++)
    lowered[p] += keep[p] * Math.max(0, close[p] - lowered[p]);
  // Escalones de metro entero: suavizado binomial 3 × 3 sólo en lo llano.
  const out = new Float32Array(n * n);
  const at = (x, y) =>
    lowered[
      Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))
    ];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const p = y * n + x;
      // Lo llano solo (keep = 0 deja el dato): adentro, los vecinos directos; `at` recorta en el borde.
      const inner = x > 0 && y > 0 && x < n - 1 && y < n - 1;
      const s = !keep[p]
        ? lowered[p]
        : inner
          ? (4 * lowered[p] +
              2 * (lowered[p - 1] + lowered[p + 1] + lowered[p - n] + lowered[p + n]) +
              lowered[p - n - 1] +
              lowered[p - n + 1] +
              lowered[p + n - 1] +
              lowered[p + n + 1]) /
            16
          : (4 * at(x, y) +
              2 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) +
              at(x - 1, y - 1) +
              at(x + 1, y - 1) +
              at(x - 1, y + 1) +
              at(x + 1, y + 1)) /
            16;
      const v = lowered[p] + (s - lowered[p]) * keep[p],
        edge = Math.min(1, Math.min(x, y, n - 1 - x, n - 1 - y) / margin);
      out[p] = h[p] + (v - h[p]) * edge;
    }
  return out;
}
