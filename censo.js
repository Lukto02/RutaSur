// Techos y tipo de vivienda por departamento (Censo INDEC 2022), para que cada lugar tenga la proporción
// real de chapa, losa y teja. survey/regiones-techos.py arma public/regiones/techos.bin (35 KB): una fila
// de 8 bytes por departamento y una grilla de 0,05° que dice a qué departamento cae cada celda.
// Sin three ni document: lo usan regional.js y las pruebas.
let datos = null;

/** Lee techos.bin (formato en survey/regiones-techos.py). */
export function parseTechos(buffer) {
  const b = new Uint8Array(buffer),
    v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== "TEC1") throw new Error("techos.bin: formato desconocido");
  const w = v.getUint16(4, true),
    h = v.getUint16(6, true),
    n = v.getUint16(8, true),
    lon0 = v.getFloat32(12, true),
    lat0 = v.getFloat32(16, true),
    step = v.getFloat32(20, true),
    filas = [];
  for (let k = 0; k < n; k++) {
    const [cubierta, losa, chapa, paja, chapaSola, casa, rancho, depto] = [...b.subarray(24 + k * 8, 32 + k * 8)].map((x) => x / 250);
    filas.push({ cubierta, losa, chapa, paja, chapaSola, casa, rancho, depto });
  }
  const grilla = new Uint16Array(w * h);
  let o = 0;
  for (let p = 24 + n * 8; p + 2 < b.length; p += 3) {
    grilla.fill(v.getUint16(p, true), o, o + b[p + 2]);
    o += b[p + 2];
  }
  if (o !== w * h) throw new Error("techos.bin: largo " + o + " en vez de " + w * h);
  return { w, h, lon0, lat0, step, filas, grilla };
}
export function setTechos(d) {
  datos = d;
}
let bajando = null;
/** Lo baja una sola vez (en el navegador). Si falla, regional.js sigue con las proporciones del estilo. */
export function loadTechos(url = "/regiones/techos.bin") {
  if (datos) return Promise.resolve(datos);
  bajando ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error("techos " + r.status);
      return r.arrayBuffer();
    })
    .then((buf) => (datos = parseTechos(buf)))
    .catch((e) => {
      bajando = null;
      console.warn("censo:", e.message);
      return null;
    });
  return bajando;
}
/**
 * Proporciones de hogares del departamento de (lat, lon), de 0 a 1, o null sin datos. Techo: `cubierta`
 * (membrana, baldosa, pizarra o teja), `losa` a la vista, `chapa`, `paja` (caña, barro, cartón); `chapaSola`:
 * chapa sin cielorraso. Vivienda: `casa`, `rancho` (y casilla), `depto`.
 */
export function techoAt(lat, lon) {
  if (!datos) return null;
  const c = Math.floor((lon - datos.lon0) / datos.step),
    r = Math.floor((datos.lat0 - lat) / datos.step);
  if (c < 0 || r < 0 || c >= datos.w || r >= datos.h) return null;
  const k = datos.grilla[r * datos.w + c];
  return k ? datos.filas[k - 1] : null;
}
