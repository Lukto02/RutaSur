// El ritmo del tránsito en rutas y autopistas: que siempre haya a quién pasar y huecos para hacerlo. El reparto común
// (city.js manage) sólo puede poner autos fuera de la vista, o sea casi todos atrás: a 130 en autopista había 23 cerca y se
// pasaban 2 por minuto. Éste los pone adelante, al borde de lo que se ve, de a grupos (un camión con autos en fila), y retira
// los que ya quedaron atrás.
const RAPIDO = 79 / 3.6;
const LIBRE = [560, 1100]; // m de ruta sin nadie de frente entre tanda y tanda: a 100 cada uno, de 10 a 20 s para pasar
const LENTOS = new Set(["truck", "semi", "acoplado", "bus", "moto"]);
/** Vehículos por km: de la mano propia (repartidos en los carriles) y de la contraria. En doble mano, de frente vienen pocos: si no, no hay hueco. */
export function densidad(e, hora = 1) {
  const k = Math.min(1.15, Math.max(0.55, 0.3 + 0.7 * hora)); // de noche menos, pero nunca vacía
  if (e.oneway || e.kind === "motorway") return e.rural ? { va: (e.lanes > 2 ? 28 : 24) * k, viene: 6 * k } : { va: 26 * k, viene: 9 * k };
  return { va: (e.lanes > 1 ? 11 : 8) * k, viene: 2.2 * k };
}
/** Tramos cargados y tramos libres: sube y baja cada 2 a 3 km. */
export const oleada = (m) => 1 + 0.3 * Math.sin(m / 430) * Math.cos(m / 1130 + 1);
/** Marcha de cada uno, como parte de la máxima: por la derecha despacio y por la izquierda más rápido; siempre hay a quién pasar. */
export const paso = (e, lane, r) => (e.speed > 105 / 3.6 ? 0.65 : 0.74) + 0.15 * r + (e.lanes > 1 ? (0.14 * lane) / (e.lanes - 1) : 0);

export class Ritmo {
  constructor() { this.m = 0; this.lista = []; this.at = -Infinity; this.on = null; this.van = 0; this.libre = 0; this.azar = Math.random; }
  /** Cada vez que se acomoda el tránsito. on: el tramo que se pisa. Devuelve cuántos lugares del cupo se reserva (0: no actúa). */
  medir(city, me, on, R, dt, visible) {
    const v = Math.hypot(me.vx || 0, me.vz || 0);
    this.on = on && on.speed > RAPIDO && !on.ramp && v > 15 ? on : null;
    if (!this.on) return 0;
    this.m += v * dt;
    this.fx = me.vx / v; this.fz = me.vz / v; this.R = R; this.v = v;
    const d = densidad(on, city.onda), o = oleada(this.m), km = R / 1000, tope = city.max * 0.8, pide = (d.va * o + d.viene) * km, k = Math.min(1, tope / pide);
    this.quiere = [d.va * o * km * k, d.viene * km * k]; this.hay = [0, 0];
    for (const c of city.cars) {
      const x = c.x - me.x, z = c.z - me.z, a = x * this.fx + z * this.fz;
      // Los que ya pasó, fuera de la vista: su lugar hace falta adelante.
      if (a < -150 && !c.cop && !c.caravana && !c.hunt && !visible(c.x, c.z)) c.remove = true;
      else if (a > 0 && c.route[0]?.e.speed > RAPIDO) this.hay[c.vx * this.fx + c.vz * this.fz >= 0 ? 0 : 1]++;
    }
    this.doble = !on.oneway && on.lanes === 1;
    this.azar = () => city.rnd();
    if (this.doble) this.quiere[1] = this.frente(v, dt, d.viene);
    this.paredes(city, me);
    return Math.ceil(this.quiere[0] + this.quiere[1]);
  }
  /**
   * Dos a la par a la misma velocidad tapan la autopista: el conductor de prueba quedaba encerrado hasta 85 s. El de la izquierda
   * acelera hasta pasar al otro, que afloja, y después vuelve a la derecha.
   */
  paredes(city, me) {
    const va = [];
    for (const c of city.cars) {
      const r = c.route[0];
      if (!c.ritmo || !r || r.e.lanes < 2) continue;
      const a = (c.x - me.x) * this.fx + (c.z - me.z) * this.fz;
      c.pace = c.ritmo;
      if (a > -30 && a < 320 && c.vx * this.fx + c.vz * this.fz > 0) va.push({ c, a, lane: r.lane });
    }
    for (const p of va) {
      if (!p.lane) continue;
      // Pared es cuando están tapados todos los carriles: con tres, dos a la par dejan uno.
      const n = p.c.route[0].e.lanes,
        lado = va.filter((q) => q.lane < p.lane && Math.abs(q.a - p.a) < 26 + (q.c.len || 4) / 2),
        par = p.lane === n - 1 && new Set(lado.map((q) => q.lane)).size === n - 1;
      if (par) for (const q of lado) q.c.pace = q.c.ritmo * 0.92;
      if (par) p.c.pace = Math.min(1.1, p.c.ritmo + 0.28);
      else p.c.home = 0; // libre a la derecha: vuelve
    }
  }
  /**
   * En doble mano, los de frente vienen en tandas: de uno a cuatro, y después un rato de ruta libre. Repartidos parejo, a 110 no quedaba nunca
   * un hueco para pasar un camión. Devuelve cuántos tendría que haber ahora.
   */
  frente(v, dt, viene) {
    const cierra = v + 25; // a cuánto se acercan
    this.libre -= cierra * dt;
    if (this.libre <= 0 && this.van <= 0) this.van = 1 + Math.floor(this.azar() * 3.4);
    // De noche o con poco tránsito, tandas más separadas.
    this.estira = Math.min(2.2, 2.2 / Math.max(0.6, viene));
    return this.van > 0 ? this.hay[1] + 1 : 0;
  }
  /** Pone los que faltan adelante. h: { allowed, deadEnd, lanePoint, libre(r, t, pt) } de city.js. */
  poner(city, me, h) {
    if (!this.on) return;
    if (city.clock - this.at > 0.7) {
      this.at = city.clock; this.lista = [];
      for (const e of city.graph.near(me.x, me.z, this.R + 130)) if (e.speed > RAPIDO && !e.ramp && !e.narrow && !e.shut && e.len > 8 && group(e) >= group(this.on)) {
        const x = (e.ax + e.bx) / 2 - me.x, z = (e.az + e.bz) / 2 - me.z;
        if (Math.hypot(x, z) > this.R * 0.85 - e.len / 2 && x * this.fx + z * this.fz > 0) this.lista.push(e);
      }
    }
    for (let i = 0; i < 14 && city.cars.length < city.max; i++) {
      const falta = [0, 1].map((k) => this.quiere[k] - this.hay[k]), k = falta[0] >= falta[1] ? 0 : 1;
      if (falta[k] < 0.5 || !this.lista.length) return;
      const e = this.lista[Math.floor(city.rnd() * this.lista.length)], dir = (e.ux * this.fx + e.uz * this.fz >= 0) === (k === 0) ? 1 : -1;
      if (!h.allowed(e, dir) || h.deadEnd(e, dir)) continue;
      const tipo = city.pickFor(e), lane = LENTOS.has(tipo) ? 0 : Math.floor(city.rnd() * e.lanes), t = 4 + city.rnd() * (e.len - 8), r = { e, dir, lane, t0: 0, t1: e.len }, pt = h.lanePoint(r, t, city.world, {});
      const d = Math.hypot(pt.x - me.x, pt.z - me.z);
      if (d < this.R * 0.93 || d > this.R + 55 || !h.libre(r, t, pt)) continue;
      // En fila detrás de otro o bien separado: con todos a la misma distancia no se arman huecos para pasar.
      let cerca = Infinity;
      for (const c of city.cars) if ((c.vx * this.fx + c.vz * this.fz >= 0) === (k === 0)) cerca = Math.min(cerca, Math.hypot(c.x - pt.x, c.z - pt.z) - (c.len || 4) / 2);
      if (cerca < 22 || (e.lanes === 1 && !(k === 1 && this.doble) && cerca > 60 && cerca < 130)) continue;
      const c = city.spawn(r, t, pt, tipo);
      if (!c) continue;
      c.pace = c.ritmo = paso(e, lane, city.rnd());
      c.v = Math.min(e.speed * c.pace, c.P.vmax || Infinity);
      c.vx = Math.sin(c.h) * c.v; c.vz = -Math.cos(c.h) * c.v;
      this.hay[k]++;
      if (k === 1 && this.doble && --this.van <= 0) this.libre = (LIBRE[0] + (LIBRE[1] - LIBRE[0]) * city.rnd()) * this.estira;
    }
  }
}
const group = (e) => (e.kind === "motorway" ? 2 : 1);
