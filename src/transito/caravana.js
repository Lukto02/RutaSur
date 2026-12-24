// Camiones en caravana: cada unos cuatro minutos de ruta de campo, el tránsito (city.js) suma tres o cuatro camiones largos
// juntos. No hay nada nuevo que maneje: son autos comunes de City, el primero más lento y los otros con ganas de ir apenas
// más rápido, así el seguimiento de siempre los mantiene en fila. Entre uno y otro queda lugar para que un auto que se
// adelanta vuelva a su mano (City.clearAhead pide unos 60 m de centro a centro): se los pasa de a uno.
//
// Van aparte del cupo de la calle: en una ruta hay cinco autos alrededor y casi no sale ninguno nuevo (34 en 41 minutos),
// así que esperando que a uno le tocara ser camión había una caravana cada media hora.
const ENTRE = 72; // m de centro a centro al salir

const sirve = (e) => e.rural && !e.dead && !e.narrow && !e.ramp && !e.high && e.rank >= 4;
// El tramo que sigue derecho, hacia atrás (s = -1) o hacia adelante (1), o null (cruce, borde de tesela, contramano).
function vecino(r, s) {
  const n = r.dir * s > 0 ? r.e.b : r.e.a;
  let best = null,
    cos = 0.95;
  for (const e of n.edges) {
    if (e === r.e || !sirve(e)) continue;
    const dir = (e.b === n ? 1 : -1) * -s,
      k = (e.ux * r.e.ux + e.uz * r.e.uz) * dir * r.dir;
    if (k > cos && (!e.oneway || e.oneway === dir)) [best, cos] = [{ e, dir }, k];
  }
  return best;
}
/**
 * Al final de City.manage. R: hasta dónde hay tránsito; visible(x, z): si se vería aparecer; lanePoint: el de city.js.
 * Devuelve los camiones que sacó.
 */
export function caravana(city, me, R, visible, lanePoint) {
  city.caravanaAt ??= 40 + 80 * city.rnd();
  if (city.clock < city.caravanaAt || city.cars.length + 4 > city.max || city.cars.some((c) => c.caravana)) return [];
  // Andando, sólo por delante: de frente o para alcanzarla (de atrás, más lenta, no llegaba nunca).
  const v = Math.hypot(me.vx || 0, me.vz || 0),
    calles = city.pool.filter(({ e }) => sirve(e) && (v < 8 || ((e.ax + e.bx) / 2 - me.x) * me.vx + ((e.az + e.bz) / 2 - me.z) * me.vz > 0.8 * v * R));
  if (!calles.length) return [];
  // Si en esta pasada no entra, en la próxima (manage corre tres veces por segundo).
  const { e } = calles[Math.floor(city.rnd() * calles.length)],
    dir = e.oneway || (city.rnd() < 0.5 ? 1 : -1),
    quiero = city.rnd() < 0.4 ? 4 : 3,
    fila = [];
  // De la punta que está cerca hacia atrás, y si no entra, hacia adelante.
  for (const s of [-1, 1]) {
    fila.length = 0;
    let q = { e, dir },
      at = e.len * 0.5;
    while (fila.length < quiero) {
      while (q && (at < 0 || at > q.e.len)) {
        const largo = q.e.len;
        q = vecino(q, s);
        if (q) at += s < 0 ? q.e.len : -largo;
      }
      if (!q) break;
      const r = { ...q, lane: 0, t0: 0, t1: q.e.len },
        p = lanePoint(r, at, city.world, {}),
        d = Math.hypot(p.x - me.x, p.z - me.z);
      if (city.playas?.some((q) => q.edge(p.x, p.z) < 25) || d < 90 || (!fila.length && d > R) || visible(p.x, p.z) || city.cars.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 30 + (c.len || 0) / 2)) break;
      fila.push([r, at, p]);
      at += s * ENTRE;
    }
    if (fila.length >= 3) {
      if (s > 0) fila.reverse();
      break;
    }
  }
  if (fila.length < 3) return [];
  city.caravanaAt = city.clock + 180 + 240 * city.rnd();
  city.caravanas = (city.caravanas || 0) + 1;
  city.target += fila.length; // hasta que manage rehaga la cuenta, que ya los suma
  return fila.map(([r, at, p], k) => {
    const c = city.spawn(r, at, p, city.rnd() < 0.75 ? "semi" : "acoplado");
    c.caravana = city.caravanas;
    c.pace = k ? 0.95 : 0.8;
    c.P.T = 2.2;
    return c;
  });
}
