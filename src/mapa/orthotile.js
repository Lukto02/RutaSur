// Ortofoto del IGN de una tesela cualquiera (z/x/y), para el mapa y el viaje por satélite. null donde no hay vuelo.
import { ignLayers } from "./ign-layers.js";
const EARTH = 40075016.686;
export function orthoTile(z, x, y, size = 256) {
  const n = 2 ** z,
    lon = (i) => (i / n) * 360 - 180,
    lat = (j) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI,
    [w, e, t, b] = [lon(x), lon(x + 1), lat(y), lat(y + 1)],
    layers = ignLayers.filter(([, , W, S, E, N]) => W < e && E > w && S < t && N > b).slice(-6);
  if (!layers.length) return null;
  const m = (i) => ((i / n - 0.5) * EARTH).toFixed(2);
  return `https://imagenes.ign.gob.ar/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers=${layers.map((l) => l[0]).join(",")}&styles=&srs=EPSG:3857&bbox=${m(x)},${m(n - y - 1)},${m(x + 1)},${m(n - y)}&width=${size}&height=${size}&format=image/vnd.jpeg-png&transparent=true`;
}
