/**
 * Cómo se maneja acá: lo que cada conductor del tránsito (city.js) hace de más, con `city.criollo` prendido (Ajustes, Conductores).
 *   el que dobla o cambia de carril sin poner el guiño;
 *   el apurado que pasa en amarillo si llega antes del rojo;
 *   el taxi (o el auto) que para en doble fila con las balizas un rato;
 *   el camionero que canta el paso en la ruta: guiño izquierdo, no conviene (ley 24.449, art. 42 f); derecho, dale (costumbre, no ley);
 *   el que viene más rápido por la izquierda, se te pega y hace luces.
 * Nada de esto saltea las reglas de seguimiento: el que se pega sigue frenando con el mismo modelo, sólo que más cerca.
 * Quién hace qué sale del número de cada uno, no del azar de City: apagado, el tránsito es el mismo de antes, auto por auto.
 */
const AMARILLO = 3, // s de amarillo (signals.js signalState)
  COLA = 0.8; // s que deja el que se pega; el tiempo de reacción del modelo es cero, así que alcanza a frenar
// Un número fijo de 0 a 1 por conductor y por costumbre.
const maña = (id, k) => { const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const comun = (c) => !c.cop && !c.exclusivo && !["bus", "truck", "semi", "acoplado"].includes(c.kind);

/** ¿No pone el guiño? Uno de cada tres autos y motos; colectivos, camiones y patrulleros, siempre lo ponen. */
export const sinGuiño = (city, c) => !!city.criollo && comun(c) && maña(c.id, 1) < 0.34;

/** En amarillo: ¿el apurado sigue? Sólo si a esta velocidad cruza la línea antes del rojo. queda: s que faltan para el rojo. */
export const pasaEnAmarillo = (city, c, line, queda = AMARILLO) => !!city.criollo && comun(c) && c.temper > 0.6 && c.v > 6 && line + 1 < c.v * (queda - 0.3);

/**
 * El auto propio adelante, más despacio y por el mismo carril, en una vía de varios: a los dos segundos se le pega y cada tanto le
 * hace luces. Corriéndose a la derecha, pasa. Devuelve los parámetros con que lo sigue.
 */
export function apurar(city, c, r0, me, dt, dobla) {
  let pega = false;
  if (city.criollo && me && comun(c) && c.kind !== "moto" && c.temper > 0.55 && !dobla && !c.pass && !c.dodge && r0.e.lanes > 1 && r0.lane > 0 && r0.e.rank >= 3) {
    const s = Math.sin(c.h), co = Math.cos(c.h),
      dx = me.x - c.x, dz = me.z - c.z,
      rel = dx * s - dz * co,
      vm = (me.vx || 0) * s - (me.vz || 0) * co;
    pega = rel > 0 && rel < 50 && Math.abs(dx * co + dz * s) < 1.6 && Math.abs((me.lift || 0) - (c.lift || 0)) < 3 && vm > 11 && r0.e.speed * c.pace > vm + 2.5 && Math.cos((me.h || 0) - c.h) > 0.95 && rel - c.half - 2.2;
  }
  c.pegado = pega !== false ? Math.min(6, (c.pegado || 0) + dt) : Math.max(0, (c.pegado || 0) - 2 * dt);
  if (!(c.pegado > 2)) return c.P;
  if (pega !== false && pega < 30 && city.clock > (c.luzAt ?? 0)) {
    c.guino = { desde: city.clock, hasta: city.clock + 0.75 }; // dos destellos
    c.luzAt = city.clock + 5 + 4 * maña(c.id, 2);
    city.luces = (city.luces || 0) + 1;
  }
  return (c.Papura ??= { ...c.P, T: Math.min(c.P.T, COLA) });
}

/**
 * En una ruta de doble mano, el camión o el colectivo que lleva atrás al auto propio le contesta con el guiño si puede pasarlo.
 * passRoad: el de city.js. Devuelve -1 (izquierdo: no), 1 (derecho: dale) o 0.
 */
export function cantar(city, c, r0, me, passRoad) {
  if (!city.criollo || !me || comun(c) || c.cop || c.v < 8 || !passRoad(r0.e)) return (c.canta = 0);
  if (city.clock < (c.cantaAt ?? 0)) return c.canta || 0;
  c.cantaAt = city.clock + 0.5;
  const s = Math.sin(c.h), co = Math.cos(c.h),
    dx = me.x - c.x, dz = me.z - c.z,
    cola = -(dx * s - dz * co) - (c.len - c.half) - 2.2, // de su cola (el remolque cuenta) a la trompa del auto
    lado = dx * co + dz * s,
    vm = (me.vx || 0) * s - (me.vz || 0) * co;
  // Pegado atrás hace un rato, en su mano: ya empezó a pasar, no le dice más nada.
  const atras = cola > 0 && cola < 32 && Math.abs(lado) < 1.9 && vm > c.v - 3 && Math.cos((me.h || 0) - c.h) > 0.9;
  c.sigue = atras ? (c.sigue || 0) + 0.5 : 0;
  if (c.sigue < 2) return (c.canta = 0);
  // Lo que el auto necesita: ganar el largo de los dos y los huecos, 7 m/s más rápido, con margen; y lo que anda uno de frente.
  const T = (cola + c.len + 4.4 + 14) / 7 + 2,
    D = (c.v + 7) * T;
  return (c.canta = city.clearAhead(c, D + r0.e.speed * 1.1 * T, D, c, null) ? 1 : -1);
}

const LEJOS = 200, // m entre dos parados en doble fila
  ESQUINA = 38; // y a la esquina: ni tapan el giro ni la senda
/**
 * Parar en doble fila, en avenidas de dos o más carriles por mano: por el de la derecha, con balizas, lejos de esquinas y de
 * paradas. Los de atrás lo pasan con el cambio de carril de siempre. true mientras está en eso.
 */
export function dobleFila(city, c, r0, dt, stopAt, s0) {
  const e = r0.e, D = c.doble;
  if (D) {
    const d = D.t - c.t;
    if (!city.criollo || D.e !== e || r0.lane !== 0 || d < -4) return (c.doble = null), (c.dwell = 0), false;
    if (c.dwell > D.dura) {
      c.doble = null;
      c.dwell = 0;
      c.signal = { side: -1, until: city.clock + 2.5 };
      return false;
    }
    stopAt(Math.max(0.1, d + s0), 0, "doble fila");
    if (d < 4 && c.v < 0.3) c.dwell += dt;
    return true;
  }
  if (!city.criollo || !comun(c) || c.kind === "moto" || r0.lane !== 0 || e.lanes < 2 || e.ramp || e.rural || e.rank >= 5 || e.speed > 61 / 3.6 || e.metro || c.v < 4 || c.hunt || city.clock < (city.dobleAt ??= 12)) return false;
  if (r0.from != null && c.t < r0.ts + r0.tl) return false;
  // Los taxis levantan gente; de los demás, alguno.
  if (!c.taxi && maña(c.id, 3) > 0.25) return false;
  city.dobleAt = city.clock + 1; // no se prueba con todos en cada cuadro
  const t = c.t + c.v * c.v / 3 + 14;
  if (t < 30 || r0.t1 - t < ESQUINA || (e.stops || []).some((p) => p.dir === r0.dir && Math.abs(p.t - t) < 35)) return false;
  if (city.cars.some((o) => o.doble && Math.hypot(o.x - c.x, o.z - c.z) < LEJOS)) return false;
  c.doble = { e, t, dura: (c.taxi ? 7 : 12) + 12 * city.rnd() };
  city.dobleAt = city.clock + 25 + 35 * city.rnd();
  city.dobles = (city.dobles || 0) + 1;
  return true;
}
