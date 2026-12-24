export function buildZone(x, z) {
  return Math.abs(x) < 1340 && Math.abs(z) < 1340;
}
// Metros relativos al Obelisco (x al este, z al sur) de una latitud y longitud, en la misma proyección que world.js.
export function relativo(lat, lon) {
  const R = Math.PI / 180,
    y = (a) => Math.log(Math.tan(Math.PI / 4 + (a * R) / 2)),
    k = 6378137 * Math.cos(-34.603709 * R);
  return [(lon + 58.381627) * R * k, (y(-34.603709) - y(lat)) * k];
}
