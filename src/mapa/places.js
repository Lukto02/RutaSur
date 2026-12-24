// Comercios de Overture Maps (places: Meta, Microsoft y otros), para saber qué planta baja es un
// local. Sin esto los locales se repartían al azar por la densidad de la cuadra y una avenida
// comercial de Rosario salía de casas con portón, y una cuadra de casas del centro de Escobar
// salía de locales.
import { PMTiles } from "pmtiles";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const source = new PMTiles(
  "https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/places.pmtiles",
);

// Lo que suele tener vidriera o persiana sobre la vereda: negocios, comida y servicios personales
// (peluquería, lavadero). Oficinas, escuelas o consultorios suelen estar en casas o edificios sin
// local y no cuentan.
const STOREFRONT = new Set(["shopping", "food_and_drink", "lifestyle_services"]);

/** Sólo la parte pura, para probarla: qué lugar del mosaico es un local. */
export function isStorefront(p, min = 0.6) {
  if (!(p.confidence >= min)) return false;
  let root = "";
  try {
    root = JSON.parse(p.taxonomy).hierarchy[0];
  } catch {
    return false;
  }
  return STOREFRONT.has(root);
}

/**
 * Lugares de la tesela z14 (i, j) en metros del mundo. Devuelve { all, shops }: `all` cuenta todos
 * los lugares (sirve para saber si el mosaico cubre bien la zona) y `shops` son los locales [{ x, z }].
 */
export async function places(i, j, X, Z, size) {
  const bytes = await source.getZxy(14, i, j, AbortSignal.timeout(9000));
  if (!bytes) return { all: 0, shops: [] };
  const l = new VectorTile(new Pbf(new Uint8Array(bytes.data))).layers.place;
  const shops = [];
  for (let k = 0; k < (l?.length || 0); k++) {
    const f = l.feature(k);
    // Hasta 0,3 de confianza para la densidad de la cuadra; desde 0,6, local seguro (Neighborhood).
    if (!isStorefront(f.properties, 0.3)) continue;
    const q = f.loadGeometry()[0]?.[0];
    if (q)
      shops.push({
        x: X + (q.x * size) / l.extent,
        z: Z + (q.y * size) / l.extent,
        sure: f.properties.confidence >= 0.6,
      });
  }
  return { all: l?.length || 0, shops };
}
