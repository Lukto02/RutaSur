// Los colectivos del Metrobús. Los manejan los mismos conductores de city.js, pero por un grafo aparte: el de los autos no tiene las
// calzadas exclusivas (`service` no entra), así que ni el tránsito común ni el GPS ni la policía las eligen, y nada de esto les agrega
// nudos. Las calles que cruzan el corredor entran cortadas (`shut`): sólo para que la esquina exista y se respete su semáforo.
import { Graph, hourly } from "./city.js";

const { abs, min, max, hypot, round } = Math;
const CLASES = new Set(["trunk", "primary", "secondary", "tertiary", "minor"]);
const sinGiros = { paso() {}, sale() {}, entra() {} };

/** Lo que Graph espera de una tesela, con las calzadas exclusivas como si fueran avenidas. */
export function vista(t) {
  const de = new Map(),
    copia = (r, clase, extra) => de.set(r, Object.assign(Object.create(r, { 5: { value: clase } }), extra)).get(r),
    bus = t.roads.filter((r) => r.bus && !r.pasillo && r[4] >= 3.2),
    roads = bus.map((r) => copia(r, "primary", { maxspeed: r.maxspeed || "50", narrow: false, dirt: false, ramp: false }));
  if (!bus.length) return null;
  const celdas = new Map(),
    en = (r, f) => {
      for (let a = Math.floor((r[6] - 1) / 64); a <= Math.floor((r[7] + 1) / 64); a++) for (let b = Math.floor((r[8] - 1) / 64); b <= Math.floor((r[9] + 1) / 64); b++) f(a + "," + b);
    };
  for (const r of bus) en(r, (k) => (celdas.get(k) || celdas.set(k, []).get(k)).push(r));
  const dir = (r) => {
    const L = hypot(r[2] - r[0], r[3] - r[1]) || 1;
    return [(r[2] - r[0]) / L, (r[3] - r[1]) / L, L];
  };
  for (const r of t.roads) {
    if (r.bus || r.ramp || !CLASES.has(r[5])) continue;
    const [ux, uz] = dir(r);
    let cruza = false;
    en(r, (k) => {
      for (const b of celdas.get(k) || []) {
        if (cruza || r[6] > b[7] + 1 || r[7] < b[6] - 1 || r[8] > b[9] + 1 || r[9] < b[8] - 1) continue;
        const [vx, vz, L] = dir(b),
          den = ux * vz - uz * vx;
        if (abs(den) < 0.45) continue;
        // Dónde corta el eje del corredor, en metros de los dos.
        const wx = b[0] - r[0],
          wz = b[1] - r[1],
          tr = (wx * vz - wz * vx) / den,
          tb = (wx * uz - wz * ux) / den;
        cruza = tr > -1 && tr < hypot(r[2] - r[0], r[3] - r[1]) + 1 && tb > -1 && tb < L + 1;
      }
    });
    if (cruza) roads.push(copia(r, r[5], { cruce: true }));
  }
  return {
    X: t.X,
    Z: t.Z,
    roads,
    busStops: [[1e9, 1e9]], // las paradas son las estaciones (BusTransito.sync)
    signals: (t.signals || []).map((s) => ({ ...s, approaches: s.approaches.filter((a) => de.get(a.road) && !de.get(a.road).cruce).map((a) => ({ ...a, road: de.get(a.road) })) })).filter((s) => s.approaches.length),
  };
}

export class BusTransito {
  constructor(city) {
    this.city = city;
    this.graph = new Graph();
    this.graph.giros = sinGiros;
    this.vistas = new Map(); // tesela → vista
    this.mundo = { tiles: new Map(), size: 0 };
    this.reloj = 0;
    city.metrobus = this;
  }
  sync(world) {
    const M = this.mundo;
    if (world.size !== M.size) M.tiles.clear(), (M.size = world.size);
    let cambio = false;
    for (const [k, t] of M.tiles) if (world.tiles.get(k) !== t.real) M.tiles.delete(k), (cambio = true);
    for (const [k, t] of world.tiles)
      if (t.bus?.cadenas.length && !M.tiles.has(k)) {
        const v = vista(t);
        if (v) M.tiles.set(k, Object.assign(v, { real: t })), (cambio = true);
      }
    if (!cambio && this.lista) return false;
    const hecho = this.graph.sync(M, 1);
    this.lista = this.graph.tiles.size === M.tiles.size;
    if (hecho) this.repasar();
    return hecho;
  }
  // Marcas, paradas y semáforos de todos los arcos (son pocos).
  repasar() {
    const arcos = [...this.graph.edges.values()],
      luces = [...this.mundo.tiles.values()].flatMap((t) => t.real.signals || []);
    for (const e of arcos) {
      e.metro = true;
      e.shut = !!e.seg.cruce;
      e.stops = [];
    }
    for (const e of arcos) {
      if (e.shut) continue;
      for (const dir of e.oneway ? [e.oneway] : [1, -1]) {
        const n = dir > 0 ? e.b : e.a,
          m = dir > 0 ? e.a : e.b,
          fx = e.ux * dir,
          fz = e.uz * dir;
        if (n.edges.length < 3) continue;
        // La segunda mano de la misma bocacalle: ya esperó en la primera.
        if (m.edges.some((o) => o.shut) && e.len < 25) {
          if (e.lights) delete e.lights[dir];
          continue;
        }
        if (e.lights?.[dir]) continue;
        // El semáforo de la avenida de al lado.
        let best = null;
        for (const sig of luces) {
          const d = hypot(sig.x - n.x, sig.z - n.z);
          if (d > (best?.d ?? 32)) continue;
          const a = sig.approaches.find((a) => abs(a.dx * fx + a.dz * fz) > 0.85);
          if (a && sig.approaches.some((b) => abs(b.dx * fx + b.dz * fz) < 0.7)) best = { d, sig, group: a.group };
        }
        if (best) (e.lights ||= {})[dir] = { sig: best.sig, group: best.group, back: max(3, n.cross + 2.5) };
        else e.speed = min(e.speed, 35 / 3.6);
      }
    }
    for (const t of this.mundo.tiles.values())
      for (const q of t.real.bus.estaciones) {
        const p = t.real.bus.en(q.c, (q.s0 + q.s1) / 2),
          va = p.r.oneway ? 1 : q.lado; // la cadena va en el sentido de marcha; de doble mano, el que la tiene a la derecha
        // Con la trompa cerca de la punta del andén, así entra otro atrás.
        const largo = q.s1 - q.s0,
          s = va > 0 ? q.s1 - min(largo / 2, 9) : q.s0 + min(largo / 2, 9),
          f = t.real.bus.en(q.c, s);
        let best = null;
        for (const e of this.graph.near(f.x, f.z, 6)) {
          if (e.shut) continue;
          const u = (f.x - e.ax) * e.ux + (f.z - e.az) * e.uz,
            o = abs(-(f.x - e.ax) * e.uz + (f.z - e.az) * e.ux);
          if (u > -0.5 && u < e.len + 0.5 && o < (best?.o ?? 1)) best = { e, o, u };
        }
        if (!best) continue;
        const { e, u } = best,
          dir = e.oneway || ((e.ux * f.dx + e.uz * f.dz) * va > 0 ? 1 : -1);
        e.stops.push({ t: dir > 0 ? u : e.len - u, dir });
      }
  }
  /** Antes de city.tick. eye: { x, z, fx, fz }. */
  tick(dt, world, me, eye) {
    if (!world?.tiles) return;
    const { city } = this;
    if (this.sync(world)) for (const c of city.cars) if (c.exclusivo && c.route.some((r) => r.e.dead)) c.gone = true;
    for (const c of city.cars) if (c.exclusivo && !c.route[0].e.metro) c.exclusivo = false; // salió a la calle: uno más
    this.reloj -= dt;
    if (this.reloj > 0 || !this.graph.edges.size) return;
    this.reloj = 0.5;
    const R = city.reach || 260,
      pool = [];
    let metros = 0;
    for (const e of this.graph.near(me.x, me.z, R)) {
      if (e.shut || e.len < 12 || hypot((e.ax + e.bx) / 2 - me.x, (e.az + e.bz) / 2 - me.z) > R) continue;
      pool.push(e);
      metros += e.len * (e.oneway ? 1 : 2);
    }
    if (!pool.length) return void (this.puesto = true);
    const hay = city.cars.filter((c) => c.exclusivo).length,
      tope = city.max >= 34 ? 6 : city.max >= 20 ? 4 : 2,
      quiero = min(tope, max(1, round((metros / 260) * hourly(city.hour ?? 14.5)))),
      primera = !this.puesto;
    if (hay >= quiero) return void (this.puesto = true);
    for (let k = 0; k < (primera ? 40 : 8); k++) {
      const e = pool[Math.floor(city.rnd() * pool.length)],
        dir = e.oneway || (city.rnd() < 0.5 ? 1 : -1),
        t = 4 + city.rnd() * (e.len - 8),
        o = e.w / 2 - e.w / (e.oneway ? 1 : 2) / e.lanes / 2,
        fx = e.ux * dir,
        fz = e.uz * dir,
        x = (dir > 0 ? e.ax : e.bx) + fx * t - fz * o,
        z = (dir > 0 ? e.az : e.bz) + fz * t + fx * o,
        d = hypot(x - me.x, z - me.z);
      if (d < (primera ? 45 : 70) || d > R) continue;
      if (!primera && eye && d < R * 0.92 && ((x - eye.x) * eye.fx + (z - eye.z) * eye.fz) / (hypot(x - eye.x, z - eye.z) || 1) > 0.35) continue;
      if (city.cars.some((c) => hypot(c.x - x, c.z - z) < 24)) continue;
      city.world = world;
      const c = city.spawn({ e, dir, lane: 0, t0: 0, t1: e.len }, t, { x, z, fx, fz }, "bus");
      if (!c) continue;
      c.exclusivo = true;
      if (!primera || city.cars.filter((c) => c.exclusivo).length >= quiero) break;
    }
    this.puesto = true;
  }
  /** La próxima estación de su recorrido, en metros de su tramo actual: con la del tramo solo la veía tarde y seguía de largo. */
  paradas(c) {
    let base = 0;
    for (let k = 0; k < c.route.length && base - c.t < 150; k++) {
      const r = c.route[k];
      if (!r.e.metro) break;
      for (const st of r.e.stops) {
        if (st.dir !== r.dir || c.served?.has(r.e) || base + st.t - c.t < -3) continue;
        // El mismo objeto mientras sea la misma: city.js recuerda en cuál ya empezó a frenar.
        const q = (c.proxima = c.proxima?.de === st ? c.proxima : { de: st, e: r.e });
        q.t = base + st.t;
        q.dir = c.route[0].dir;
        return [q];
      }
      base += r.t1 - (c.route[k + 1]?.t0 || 0);
    }
    return [];
  }
  /** Se terminó el corredor: el arco de la calle común por donde sigue, o null (el recorrido termina ahí). */
  sale(c) {
    const r = c.route.at(-1);
    if (!r.e.metro) return null;
    const { e, dir } = r,
      fx = e.ux * dir,
      fz = e.uz * dir,
      x = dir > 0 ? e.bx : e.ax,
      z = dir > 0 ? e.bz : e.az;
    let best = null;
    for (const q of this.city.graph.near(x, z, 14)) {
      if (q.dead || q.shut || q.narrow || q.rank < 1) continue;
      for (const d of q.oneway ? [q.oneway] : [1, -1]) {
        const cos = (q.ux * fx + q.uz * fz) * d;
        if (cos < 0.6) continue;
        const u = ((x - (d > 0 ? q.ax : q.bx)) * q.ux + (z - (d > 0 ? q.az : q.bz)) * q.uz) * d,
          o = abs(-(x - q.ax) * q.uz + (z - q.az) * q.ux);
        if (u < -10 || u > q.len - 8 || o > 11) continue;
        const nota = o + max(0, -u) + 6 * (1 - cos);
        if (!best || nota < best.nota) best = { nota, e: q, dir: d, u, cos };
      }
    }
    if (!best) return null;
    const { e: q, dir: d, u, cos } = best,
      derecha = -fz * q.ux * d + fx * q.uz * d;
    // Al carril que le queda enfrente.
    const lado = (-(x - q.ax) * q.uz + (z - q.az) * q.ux) * d,
      lw = q.w / (q.oneway ? 1 : 2) / q.lanes,
      lane = max(0, min(q.lanes - 1, Math.floor((q.w / 2 - lado) / lw)));
    return { e: q, dir: d, lane, t0: max(0, min(u + 5, q.len - 3)), t1: q.len, turn: Math.acos(min(1, cos)), side: derecha };
  }
}
