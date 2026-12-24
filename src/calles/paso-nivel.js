// El tren y los pasos a nivel: campanilla y luces, la barrera que baja, el tráfico que espera, el tren que pasa y la barrera que sube.
// Acá está la simulación, sin three (se prueba en node); lo que se ve, en paso-nivel-vista.js. Los pasos salen de rail.js (`pasos`) y la vía,
// de los tramos de cada tesela.
//
// Como la gente, nadie sale lastimado: si tu auto quedó sobre la vía, el maquinista lo ve a 250 m, toca bocina y frena antes. El tránsito y
// los que caminan esperan (city.js por `estorbos`, gente.js por `coches`).
import { segments } from "../fisica/collide.js";

const { hypot, min, max, abs, sign, sqrt } = Math;
const clamp = (x, a, b) => max(a, min(b, x));

export const TREN = {
  aviso: 13, // s antes de que llegue: campanilla y luces
  baja: 4, // s después de la campanilla empieza a bajar
  tarda: 5.5, // s en bajar; en subir, un poco menos
  largo: 21.6, // de cada coche, con el enganche
  medio: 1.46, // medio ancho
  via: 420, // m de vía para cada lado
  freno: 2.6,
  cada: [150, 330], // s entre un tren y otro
  rompe: 7, // m/s: más rápido se lleva puesta la barrera
};
/** El Gran Buenos Aires tiene trenes eléctricos de pasajeros; el resto del país, casi todo carga con locomotora diésel. */
export const formacion = (lat, lon, r = Math.random()) =>
  lat > -35.1 && lat < -34.2 && lon > -59.1 && lon < -57.85
    ? { tipo: "electrico", coches: 6 + Math.floor(r * 3), v: 15 }
    : { tipo: "carga", coches: 9 + Math.floor(r * 7), v: 11 };

/**
 * La vía que pasa por (x, z), hasta `largo` m para cada lado: { x, z, s } de punta a punta, con s = 0 en el paso. vias: [[[x, z], ...], ...].
 * Empalma tramos que siguen de frente (cada tesela trae los suyos cortados en el borde). null si queda corta: ahí no viene un tren.
 */
export function recorrido(vias, x, z, largo = TREN.via, corta = 130) {
  let mejor = null;
  vias.forEach((v, i) => {
    for (let k = 1; k < v.length; k++) {
      const q = segments(x, z, x, z, v[k - 1][0], v[k - 1][1], v[k][0], v[k][1]);
      if (q.d < 6 && (!mejor || q.d < mejor.d)) mejor = { d: q.d, i, k, x: q.qx, z: q.qz };
    }
  });
  if (!mejor) return null;
  const lado = (dir) => {
    const out = [],
      usadas = new Set([mejor.i]);
    let v = vias[mejor.i],
      k = dir > 0 ? mejor.k : mejor.k - 1,
      d = dir,
      px = mejor.x,
      pz = mejor.z,
      s = 0,
      ux = 0,
      uz = 0;
    while (s < largo) {
      if (k < 0 || k >= v.length) {
        // Se terminó el tramo: el que sigue de frente desde acá.
        let sigue = null;
        vias.forEach((o, i) => {
          if (usadas.has(i)) return;
          for (const [e, dd] of [[0, 1], [o.length - 1, -1]]) {
            const c = hypot(o[e][0] - px, o[e][1] - pz),
              n = o[e + dd];
            if (!n || c > 4) continue;
            const L = hypot(n[0] - o[e][0], n[1] - o[e][1]) || 1,
              cos = ((n[0] - o[e][0]) * ux + (n[1] - o[e][1]) * uz) / L;
            if (cos > 0.9 && (!sigue || c - cos < sigue.nota)) sigue = { o, i, e, dd, nota: c - cos };
          }
        });
        if (!sigue) break;
        usadas.add(sigue.i);
        v = sigue.o;
        d = sigue.dd;
        k = sigue.e;
        if (hypot(v[k][0] - px, v[k][1] - pz) < 0.5) k += d;
        continue;
      }
      const L = hypot(v[k][0] - px, v[k][1] - pz);
      if (L > 0.05) {
        const nx = (v[k][0] - px) / L,
          nz = (v[k][1] - pz) / L;
        if (s > 0 && nx * ux + nz * uz < 0.8) break; // un cambio de vía mal cosido
        (ux = nx), (uz = nz);
        s += L;
        (px = v[k][0]), (pz = v[k][1]);
        out.push({ x: px, z: pz, s: dir * s });
      }
      k += d;
    }
    return out;
  };
  const a = lado(-1).reverse(),
    b = lado(1);
  if (!a.length || !b.length || -a[0].s < corta || b.at(-1).s < corta) return null;
  return [...a, { x: mejor.x, z: mejor.z, s: 0 }, ...b];
}
/** El punto de la vía a s metros y para dónde va: { x, z, ux, uz }. Más allá de las puntas sigue derecho. */
export function enVia(via, s, out = {}) {
  let i = 1,
    j = via.length - 1;
  while (i < j) {
    const m = (i + j) >> 1;
    via[m].s < s ? (i = m + 1) : (j = m);
  }
  const a = via[i - 1],
    b = via[i],
    L = b.s - a.s || 1;
  out.ux = (b.x - a.x) / L;
  out.uz = (b.z - a.z) / L;
  out.x = a.x + out.ux * (s - a.s);
  out.z = a.z + out.uz * (s - a.s);
  return out;
}

export class PasosNivel {
  constructor({ random = Math.random } = {}) {
    this.r = random;
    this.pasos = []; // los que están cerca
    this.mudos = []; // calles que cruza este tren sin un paso marcado en OSM
    this.tren = null;
    this.proximo = 8 + 25 * random();
    this.estorbos = [];
    this.coches = []; // como autos: { x, z, h, vx, vz, shape, state: "tren" }
    this.eventos = []; // { t: "campana" | "bocina" | "barrera", x, z }
    this.reloj = this.miraEn = 0;
  }
  reset() {
    this.tren = null;
    this.estorbos.length = this.coches.length = 0;
    for (const p of this.pasos) this.quieto(p);
    this.pasos = [];
    this.miraEn = 0;
  }
  quieto(p) {
    p.baja = 0;
    p.sonando = false;
    p.brazos.forEach((b) => ((b.roto = b.firme = false), (b.cede = b.levanta = 0)));
  }
  /** dt en s. ctx: { world, p (el auto), graph (las calles, city.js), on }. */
  tick(dt, { world, p, graph = null, on = true }) {
    if (!(dt > 0) || !world?.tiles || !p) return;
    if (world !== this.mundo) this.reset(), (this.mundo = world);
    this.reloj += dt;
    if (this.reloj >= this.miraEn) {
      this.miraEn = this.reloj + 0.6;
      this.cerca(world, p);
    }
    this.proximo -= dt;
    if (on && !this.tren && this.proximo <= 0 && this.reloj >= (this.probar || 0)) {
      this.probar = this.reloj + 1;
      this.llamar(world, p, graph);
    }
    if (this.tren) this.anda(dt, p);
    for (const q of this.pasos) this.barrera(q, dt, p);
    this.estorbos.length = 0;
    const T = this.tren;
    if (T) for (const q of this.mudos) if (q.s - T.s < T.vmax * 7 && q.s - T.s > -T.L - 5) this.estorbos.push(...q.trabas);
    for (const q of this.pasos) if (q.sonando) for (const b of q.brazos) this.estorbos.push(b.estorbo);
  }
  cerca(world, p) {
    const vistos = [];
    for (const t of world.tiles.values())
      for (const q of t.pasos || []) {
        if (abs(q.x - p.x) > 460 || abs(q.z - p.z) > 460) continue;
        if (q.baja === undefined) this.quieto(q);
        vistos.push(q);
      }
    this.pasos = vistos;
  }
  // Un tren para el paso que el auto tiene adelante, o al lado si está esperando.
  llamar(world, p, graph) {
    const s = Math.sin(p.h),
      c = -Math.cos(p.h),
      v = hypot(p.vx, p.vz);
    let mejor = null;
    for (const q of this.pasos) {
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = hypot(dx, dz);
      // Que se llegue a ver: con la campanilla sonando cuando uno se acerca, y nunca con el auto ya arriba de la vía.
      if (d < 10 || d > clamp(v * 12, 75, 190) || (dx * s + dz * c) / d < 0.55) continue;
      if (!mejor || d < mejor.d) mejor = { q, d };
    }
    if (!mejor) return;
    const { q } = mejor,
      vias = [...world.tiles.values()].flatMap((t) => t.barrio?.vias || t.vias || []),
      via = recorrido(vias, q.x, q.z);
    if (!via) return void (q.sinVia = true);
    if (this.r() < 0.5) {
      // Del otro lado.
      via.reverse();
      for (const a of via) a.s = -a.s;
    }
    const ll = world.ll?.(q.x, q.z) || [-34.6, -58.4],
      F = formacion(ll[0], ll[1], this.r());
    this.poner(world, via, F, max(via[0].s + 1, -F.v * (TREN.aviso + 0.5)), graph);
  }
  poner(world, via, F, s0, graph) {
    this.proximo = TREN.cada[0] + (TREN.cada[1] - TREN.cada[0]) * this.r();
    // El alto de la vía, medido una vez y alisado: el tren no copia los pozos de la calle.
    const n = Math.ceil((via.at(-1).s - via[0].s) / 5) + 1,
      y = Float32Array.from({ length: n }, (_, k) => {
        const a = enVia(via, via[0].s + 5 * k);
        return world.height(a.x, a.z);
      }),
      liso = y.map((_, k) => {
        let t = 0,
          m = 0;
        for (let j = max(0, k - 4); j <= min(n - 1, k + 4); j++) (t += y[j]), m++;
        return t / m;
      });
    this.tren = { ...F, via, s: s0, vel: F.v, vmax: F.v, y: liso, L: F.coches * TREN.largo, sale: via.at(-1).s, toques: 0, bocinaEn: this.reloj + 1.5 };
    // Los pasos que cruza esta vía, y a cuántos metros.
    for (const q of this.pasos) {
      q.enVia = null;
      for (let k = 1; k < via.length; k++) {
        const g = segments(q.x, q.z, q.x, q.z, via[k - 1].x, via[k - 1].z, via[k].x, via[k].z);
        if (g.d < 9) q.enVia = via[k - 1].s + hypot(g.qx - via[k - 1].x, g.qz - via[k - 1].z);
      }
    }
    this.mudos = graph ? sinCartel(via, graph, this.pasos) : [];
    this.coches.length = 0;
    for (let k = 0; k < F.coches; k++) this.coches.push({ x: 0, z: 0, h: 0, y: 0, cabeceo: 0, vx: 0, vz: 0, half: TREN.largo / 2 - 0.4, wid: TREN.medio, shape: { A: TREN.largo / 2 - 0.4, W: TREN.medio }, state: "tren", v: 0, lift: 0, visible: false });
  }
  alto(s) {
    const T = this.tren,
      k = clamp((s - T.via[0].s) / 5, 0, T.y.length - 1.001),
      i = Math.floor(k);
    return T.y[i] + (T.y[i + 1] - T.y[i]) * (k - i);
  }
  anda(dt, p) {
    const T = this.tren;
    // El auto sobre la vía o por pisarla, adelante de la locomotora.
    let libre = Infinity;
    if ((p.lift || 0) < 1)
      for (let d = 0; d < 260; d += 4) {
        const a = enVia(T.via, T.s + d, PT);
        if (T.s + d > T.sale) break;
        if (hypot(a.x - p.x, a.z - p.z) < 4.2) {
          libre = d - 5;
          break;
        }
      }
    const peligro = libre < Infinity,
      meta = peligro ? sqrt(max(0, 2 * TREN.freno * 0.8 * (libre - 3))) : T.vmax;
    T.vel += clamp(meta - T.vel, -(peligro && libre < 12 ? 7 : TREN.freno) * dt, 0.7 * dt);
    if (T.vel < 0.15 && peligro) T.vel = 0;
    T.s += T.vel * dt;
    // Bocina: dos toques antes de cada paso, y seguido si hay alguien en la vía.
    if (this.reloj > T.bocinaEn && (peligro ? T.vel > 0.5 : this.pasos.some((q) => q.enVia !== null && q.enVia - T.s > 20 && q.enVia - T.s < 170 && !q.toco && (q.toco = true)))) {
      T.bocinaEn = this.reloj + (peligro ? 1.6 : 3);
      const a = enVia(T.via, T.s, PT);
      this.eventos.push({ t: "bocina", x: a.x, z: a.z, larga: peligro });
    }
    this.coches.forEach((c, k) => {
      const s = T.s - TREN.largo * (k + 0.5),
        a = enVia(T.via, s - TREN.largo * 0.33, PA),
        b = enVia(T.via, s + TREN.largo * 0.33, PB),
        ya = this.alto(s - TREN.largo * 0.33),
        yb = this.alto(s + TREN.largo * 0.33);
      c.x = (a.x + b.x) / 2;
      c.z = (a.z + b.z) / 2;
      c.h = Math.atan2(b.x - a.x, -(b.z - a.z));
      c.y = (ya + yb) / 2;
      c.cabeceo = Math.atan((yb - ya) / (TREN.largo * 0.66));
      c.v = T.vel;
      c.vx = Math.sin(c.h) * T.vel;
      c.vz = -Math.cos(c.h) * T.vel;
      // Entra y sale por las puntas de la vía conocida.
      c.visible = s - TREN.largo / 2 > T.via[0].s - 2 && s + TREN.largo / 2 < T.sale + 2;
    });
    if (T.s - T.L > T.sale || hypot(PA.x - p.x, PA.z - p.z) > 900) {
      this.tren = null;
      this.coches.length = 0;
      for (const q of this.pasos) q.enVia = q.toco = null;
    }
  }
  barrera(q, dt, p) {
    const T = this.tren;
    let pide = false;
    if (T && q.enVia !== null && q.enVia !== undefined) {
      const falta = q.enVia - T.s;
      pide = falta < T.vmax * TREN.aviso && falta > -T.L - 5;
    }
    if (pide && !q.sonando) q.desde = this.reloj;
    q.sonando = pide;
    if (pide) {
      const t = this.reloj - q.desde;
      if (t > (q.golpes || 0) * 0.46 || t < 0.01) {
        q.golpes = Math.floor(t / 0.46) + 1;
        if (t < 60 && q.barrera) this.eventos.push({ t: "campana", x: q.x, z: q.z, k: q.golpes % 2 });
      }
    } else q.golpes = 0;
    if (!q.barrera) return;
    const baja = pide && this.reloj - q.desde > TREN.baja;
    q.baja = clamp(q.baja + (baja ? dt / TREN.tarda : -dt / (TREN.tarda * 0.8)), 0, 1);
    for (const b of q.brazos) {
      b.cede = (b.cede || 0) + ((b.levanta || 0) - (b.cede || 0)) * min(1, dt * 7);
      if (q.baja < 0.8) (b.firme = false), (b.levanta = 0);
    }
    if (!pide && q.baja === 0 && hypot(q.x - p.x, q.z - p.z) > 120) for (const b of q.brazos) b.roto = false;
  }
  /**
   * Las barreras bajas y el tren, como cápsulas de collide.js. Rápido, la barrera se rompe. La que bajó arriba del auto o la que se empuja
   * desde adentro cede (se levanta y deja salir): si no, el auto quedaba encerrado sobre la vía o la barrera lo echaba de un salto.
   */
  solidos(p, out = []) {
    const v = hypot(p.vx, p.vz);
    for (const q of this.pasos) {
      if (q.baja < 0.8 || abs(q.x - p.x) > 30 || abs(q.z - p.z) > 30) continue;
      for (const b of q.brazos) {
        if (b.roto) continue;
        const L = (p.spec?.len ?? 4.4) / 2,
          s = Math.sin(p.h || 0) * L,
          c = -Math.cos(p.h || 0) * L,
          toca = segments(p.x - s, p.z - c, p.x + s, p.z + c, b.x, b.z, b.x + b.lx * b.len, b.z + b.lz * b.len).d < 1.15,
          adentro = (p.x - b.x) * -b.lz + (p.z - b.z) * b.lx > 0;
        b.levanta = toca && (adentro || !b.firme) ? 1 : 0;
        if (b.levanta || adentro) continue;
        if (!toca) b.firme = true;
        const cap = [b.x, b.z, b.x + b.lx * b.len, b.z + b.lz * b.len, 0.07];
        if (v < TREN.rompe) out.push(cap);
        else if (segments(p.x, p.z, p.x + p.vx * 0.05, p.z + p.vz * 0.05, ...cap).d < 1.9) {
          b.roto = true;
          this.eventos.push({ t: "barrera", x: p.x, z: p.z, v });
        }
      }
    }
    for (const c of this.coches) {
      if (!c.visible || abs(c.x - p.x) > 34 || abs(c.z - p.z) > 34) continue;
      const s = Math.sin(c.h) * (c.half - TREN.medio),
        k = -Math.cos(c.h) * (c.half - TREN.medio);
      out.push([c.x - s, c.z - k, c.x + s, c.z + k, TREN.medio]);
    }
    return out;
  }
}
/** Las calles que cruza la vía sin paso marcado: ahí no hay cartel, pero el tránsito igual espera. [{ s, trabas }] */
export function sinCartel(via, graph, pasos) {
  const out = [],
    vistas = new Set();
  for (let k = 1; k < via.length; k++) {
    const a = via[k - 1],
      b = via[k],
      L = b.s - a.s || 1,
      vx = (b.x - a.x) / L,
      vz = (b.z - a.z) / L;
    for (let t = 0; t < L; t += 12)
      for (const e of graph.near(a.x + vx * t, a.z + vz * t, 10) || []) {
        if (vistas.has(e) || e.high) continue;
        const det = vx * e.uz - vz * e.ux;
        if (abs(det) < 0.3) continue;
        const u = ((e.ax - a.x) * e.uz - (e.az - a.z) * e.ux) / det,
          w = ((e.ax - a.x) * vz - (e.az - a.z) * vx) / det;
        if (u < 0 || u > L || w < 0 || w > e.len) continue;
        vistas.add(e);
        const x = a.x + vx * u,
          z = a.z + vz * u;
        if (pasos.some((q) => hypot(q.x - x, q.z - z) < 14)) continue;
        const h = Math.atan2(e.ux, -e.uz) + Math.PI / 2,
          m = e.oneway ? 0 : e.w / 4;
        out.push({ s: a.s + u, trabas: [1, -1].map((d) => ({ x: x - e.ux * d * 4.5 - e.uz * d * m, z: z - e.uz * d * 4.5 + e.ux * d * m, h, half: max(0.6, e.w / (e.oneway ? 2 : 4) - 0.35), wid: 0.2, vx: 0, vz: 0 })) });
      }
  }
  return out;
}
const PT = {},
  PA = {},
  PB = {};
/**
 * El ángulo del brazo (0 levantado, 1 bajo) para `baja` de 0 a 1: arranca despacio, toma velocidad y rebota apenas al llegar.
 */
export function brazo(baja) {
  const u = clamp(baja, 0, 1),
    k = u * u * (3 - 2 * u);
  return u > 0.86 ? min(1, k) - 0.02 * Math.sin(((u - 0.86) / 0.14) * Math.PI * 2) * (1 - u) * 4 : k;
}
/** La campanilla y la bocina del tren para sound.js, según de dónde viene. camara: la de three. */
export function sonidoPaso(e, camara) {
  const m = camara.matrixWorld.elements,
    dx = e.x - m[12],
    dz = e.z - m[14],
    d = hypot(dx, dz) || 1,
    pan = clamp((dx * m[0] + dz * m[2]) / d, -1, 1) * 0.8;
  if (e.t === "campana") return { t: "bocinazo", patron: [0.05], pan, gan: min(0.16, 2.2 / (d + 8)), lp: max(2200, 9000 / (1 + d / 60)), f1: e.k ? 1560 : 1480, f2: 2340 };
  return { t: "bocinazo", patron: e.larga ? [1.3] : [0.9, 0.35, 0.6], pan, gan: min(0.4, 14 / (d + 25)), lp: max(900, 5000 / (1 + d / 90)), f1: 311, f2: 392 };
}
