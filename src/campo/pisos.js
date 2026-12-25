// Donde el piso está hecho no crece nada silvestre: los senderos y las veredas del mapa, y las plazas enteras, que tienen el pasto cortado
// (campo.js sembraba matas sobre los caminos de las plazas del interior: la cobertura satelital los ve como pasto). Sin three.js.
const PASO = 16,
  PLAZA = 60000; // m²: más grande es un parque, con rincones de pasto alto

function area(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(s) / 2;
}
const adentro = (ring, x, z) => {
  let w = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ring[i][0] + ((z - ring[i][1]) * (ring[j][0] - ring[i][0])) / (ring[j][1] - ring[i][1])) w = !w;
  return w;
};
/** senderos: líneas [[x, z], ...]; plazas: anillos. → { sendero(x, z, pad): a menos de `pad` del borde de uno; plaza(x, z) }. */
export function pisos({ senderos = [], plazas = [], ancho = 2.4 }) {
  const celdas = new Map();
  for (const l of senderos)
    for (let k = 1; k < l.length; k++) {
      const [ax, az] = l[k - 1],
        [bx, bz] = l[k],
        s = [ax, az, bx, bz];
      for (let u = Math.floor((Math.min(ax, bx) - 4) / PASO); u <= Math.floor((Math.max(ax, bx) + 4) / PASO); u++)
        for (let v = Math.floor((Math.min(az, bz) - 4) / PASO); v <= Math.floor((Math.max(az, bz) + 4) / PASO); v++) {
          const key = u + "," + v;
          if (!celdas.has(key)) celdas.set(key, []);
          celdas.get(key).push(s);
        }
    }
  const chicas = plazas
    .filter((r) => r.length > 2 && area(r) < PLAZA)
    .map((ring) => ({ ring, x0: Math.min(...ring.map((p) => p[0])), x1: Math.max(...ring.map((p) => p[0])), z0: Math.min(...ring.map((p) => p[1])), z1: Math.max(...ring.map((p) => p[1])) }));
  return {
    sendero(x, z, pad = 1) {
      for (const [ax, az, bx, bz] of celdas.get(Math.floor(x / PASO) + "," + Math.floor(z / PASO)) || []) {
        const dx = bx - ax,
          dz = bz - az,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < ancho / 2 + Math.min(pad, 2.5)) return true;
      }
      return false;
    },
    plaza: (x, z) => chicas.some((c) => x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && adentro(c.ring, x, z)),
  };
}
