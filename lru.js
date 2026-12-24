// Cachés por zona con tope (rendimiento). Los JSON por tesela z11 (osm-details.js, roadside.js,
// villa.js) se guardaban para siempre: en cinco viajes (Escobar, Córdoba, Bariloche, Obelisco,
// Escobar) el heap de JS llegaba a 1,6 GB (survey/memoria-viajes.mjs). remember guarda lo que arma
// make() bajo key, lo pasa al final al volver a pedirlo y suelta los más viejos pasando max.
export function remember(map, key, make, max) {
  let value = map.get(key);
  if (value === undefined) value = make();
  else map.delete(key);
  map.set(key, value);
  while (map.size > max) map.delete(map.keys().next().value);
  return value;
}
