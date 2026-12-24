// Túneles cortos y cobertizos de montaña (RN 7 entre Potrerillos y Las Cuevas, RN 3 antes de Ushuaia): el mapa base los marca como
// túnel y no se dibujaban, así que la ruta desaparecía 20 a 435 m y el GPS y el tránsito se cortaban ahí. No hay cerro que agujerear
// (el relieve tiene 16 m por punto y ahí es una loma baja): la ruta sigue por encima. Los pasos bajo nivel de las ciudades son otra
// cosa (bajonivel.js), y si alguna calle cruza por arriba, el túnel sigue sin dibujarse.
const RUTA = new Set(["motorway", "trunk", "primary", "secondary"]);
export const LARGO = 460; // m: el cobertizo más largo de la RN 7, antes de Las Cuevas, tiene 435
const cruza = (a, b, c, d, e, f, g, h) => {
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  return o(a, b, c, d, e, f) * o(a, b, c, d, g, h) < 0 && o(e, f, g, h, a, b) * o(e, f, g, h, c, d) < 0;
};
/** De los túneles [{ p, w, path }], los que se hacen a cielo abierto, ya como calle común. paths: las demás calles de la tesela. */
export function porArriba(tuneles, paths) {
  return tuneles
    .filter(({ p, path }) => {
      if (!RUTA.has(p.class)) return false;
      let largo = 0;
      for (let k = 1; k < path.length; k++) largo += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]);
      if (largo > LARGO) return false;
      for (const q of paths) for (let j = 1; j < q.path.length; j++) for (let k = 1; k < path.length; k++) if (cruza(...path[k - 1], ...path[k], ...q.path[j - 1], ...q.path[j])) return false;
      return true;
    })
    .map(({ p, w, path }) => ({ p: { ...p, brunnel: undefined, layer: 0 }, w, path }));
}
