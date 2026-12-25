// Gente en las veredas: la simulación, sin three ni navegador (lo que se ve está en gente-dibujo.js).
//
// Caminan por las veredas del grafo del tránsito (city.js): cada arco tiene dos veredas y cada esquina las une.
// Doblan, cruzan por la esquina mirando el semáforo (signals.js), esperan el colectivo, charlan o miran vidrieras.
// Postes, árboles y paredes salen de `world.obstacles`, los mismos con los que choca el auto.
//
// Los peatones SIEMPRE se salvan, a propósito. Tres capas: miran al auto que viene hacia ellos (`mira`), corren o
// saltan al costado con tiempo (`huye`), y al final de cada cuadro `fuera` los saca de lo que el auto barre hasta el
// cuadro siguiente, haya o no lugar (si hay una pared, "se meten adentro": `oculto`). No hay contacto ni daño.
//
// Rumbos como los del auto: adelante es (sin h, -cos h) y la derecha (cos h, sin h).
import { segments } from "../fisica/collide.js";
import { CYCLE } from "../calles/signals.js";
import { zancada } from "./paso.js";
import { COSA, horaEscolar, vestir } from "./ropa.js";

const { abs, sin, cos, atan2, floor, min, max, sign, PI } = Math;
// Math.hypot es ~10 veces más lento que esto en V8 (cuida desbordes que acá no hay).
const hypot = (x, z) => Math.sqrt(x * x + z * z);
const clamp = (x, a, b) => max(a, min(b, x));
const wrap = (x) => x - 2 * PI * Math.round(x / (2 * PI));

export const RADIO = 0.28; // de una persona
export const VISTA = 90; // más lejos no se dibuja nadie
/** Hora de sacar la silla a la vereda, y de barrerla. */
export const horaDeMate = (h, grados) => (grados > 13 && h > 16.5 && h < 21.5) || (grados > 17 && h > 9.5 && h < 11.8);
export const horaDeBarrer = (h) => h > 7 && h < 11.5;
/** La entrada y la salida del trabajo, de 0 a 1: colas en las paradas. */
export const horaPico = (h) => max(0, 1 - max(0, abs(h - 7.8) - 0.8), 1 - max(0, abs(h - 18.2) - 1.2));
const LEJOS = 128, // hasta dónde aparecen
  PASO = 1.5, // tramos en que se mira si la vereda está libre
  CARRILES = [1.25, 1.6, 1.95, 2.3, 2.65], // m desde el cordón (barrio.js: la vereda va de 1,05 a 3)
  CELDA = 8,
  VENCE = 12, // s que vale lo sólido de una celda (los estacionados se corren, las celdas del mapa se arman tarde)
  AIRE = 0.12;

export const POSE = { nada: 0, queja: 1, salto: 2, celular: 3, charla: 4, susto: 5, alto: 6, pase: 7, ventanilla: 8, sentado: 9, mate: 10, barre: 11, para: 12, cruzado: 13, correa: 15 };

// Gente por hora, de 0 a 23: el centro vive de día y el barrio, a la tarde.
const CENTRO = [0.12, 0.07, 0.05, 0.04, 0.05, 0.12, 0.3, 0.6, 0.85, 0.95, 1, 1, 1, 0.95, 0.85, 0.85, 0.95, 1, 1, 0.9, 0.7, 0.5, 0.35, 0.2];
const BARRIO = [0.05, 0.03, 0.02, 0.02, 0.04, 0.12, 0.35, 0.7, 0.75, 0.75, 0.8, 0.85, 0.75, 0.45, 0.35, 0.45, 0.7, 0.95, 1, 0.9, 0.6, 0.35, 0.2, 0.1];
const enHora = (T, h) => {
  const a = ((h % 24) + 24) % 24,
    i = floor(a);
  return T[i] + (T[(i + 1) % 24] - T[i]) * (a - i);
};
/** Gente cada 100 m de vereda: centro de 0 a 1 (0, barrio), hora y lluvia de 0 a 1. */
export const densidad = (centro, hour = 14.5, rain = 0) =>
  (0.9 * (1 - centro) * enHora(BARRIO, hour) + 3.2 * centro * enHora(CENTRO, hour)) * (1 - 0.6 * clamp(rain, 0, 1));
/** Grados estimados: por latitud y hora (nadie en el juego sabe la fecha: un otoño eterno). */
export const temperatura = (lat, hour = 14.5, rain = 0) => 27 - 0.55 * max(0, abs(lat) - 22) + 5 * cos(((hour - 15) / 12) * PI) - 2 - 4 * clamp(rain, 0, 1);

const VEREDA = new Set(["minor", "tertiary", "secondary", "primary", "trunk"]);
// Un punto de la vereda del lado s (1: a la derecha yendo de a hacia b) del arco e, a t m de a y a o m del cordón.
export function punto(e, s, t, o, out = [0, 0]) {
  const d = s * (e.w / 2 + o);
  out[0] = e.ax + e.ux * t - d * e.uz;
  out[1] = e.az + e.uz * t + d * e.ux;
  return out;
}
const PT = [0, 0];
const aSeg = (x, z, e) => {
  const t = clamp((x - e.ax) * e.ux + (z - e.az) * e.uz, 0, e.len);
  return hypot(x - e.ax - e.ux * t, z - e.az - e.uz * t);
};

/**
 * Lo que un auto barre, en el marco de su velocidad: u hacia donde va, n a su derecha; hp y ha, medio ancho y medio largo
 * de su planta vista desde ahí (cruzado barre más); k, curvatura de su camino. Pone al día b (uno por auto: con 42 autos
 * por cuadro, objetos nuevos eran basura para juntar).
 */
function barrido(b, o, A, W, dt) {
  const vx = o.vx || 0,
    vz = o.vz || 0,
    V = hypot(vx, vz),
    fx = sin(o.h),
    fz = -cos(o.h),
    ux = V > 0.7 ? vx / V : fx,
    uz = V > 0.7 ? vz / V : fz,
    c = abs(ux * fx + uz * fz),
    s = abs(ux * fz - uz * fx),
    visto = b.o === o;
  let giro = 0,
    k = 0;
  if (visto) {
    giro = abs(wrap(o.h - b.h)) / dt;
    if (V > 2 && b.V > 2) k = clamp((b.ux * uz - b.uz * ux) / dt / V, -0.25, 0.25);
    // Suave: el rumbo de la velocidad tiembla de un cuadro a otro.
    k = b.k + (k - b.k) * min(1, dt * 8);
  }
  b.frenada = visto && b.V > 5 ? (b.V - V) / dt : 0;
  b.golpe = visto ? hypot(vx - b.vx, vz - b.vz) : 0;
  b.o = o;
  b.x = o.x;
  b.z = o.z;
  b.h = o.h;
  b.vx = vx;
  b.vz = vz;
  b.V = V;
  b.ux = ux;
  b.uz = uz;
  b.fx = fx;
  b.fz = fz;
  b.A = A;
  b.W = W;
  b.hp = A * s + W * c + min(A - W, giro * 0.18 * A) * c;
  b.ha = A * c + W * s;
  b.k = k;
  return b;
}

export class Gente {
  constructor({ random = Math.random, max: tope = 60 } = {}) {
    this.random = random;
    this.max = tope;
    this.list = [];
    this.events = [];
    this.ids = 0;
    this.clear();
  }
  clear() {
    this.list.length = 0;
    this.muebles = []; // las sillas de los que se sientan en la vereda; se dibujan como uno más (gente-dibujo.js)
    this.celdas = new Map();
    this.lados = new WeakMap();
    this.esquinas = new WeakMap();
    this.reloj = 0;
    this.arranque = 0;
    this.manejar = 0;
    this.auto = null;
    this.autos = new Map();
    this.barridos = [];
    this.sueltos = [];
    this.mundo = null;
    this.zona = { centro: 0, metros: 0, objetivo: 0 };
    this.zonaT = 0;
    this.metros = 0; // seguidos con el auto sobre la vereda
    this.vereda = 0; // m/s con que anda el auto por la vereda, o 0 (para police.js)
    this.fueraT = 0;
    this.susto = null;
    this.tiron = 0; // el corrimiento más grande de `fuera` en un cuadro (pruebas)
  }
  entre(a, b) {
    return a + (b - a) * this.random();
  }
  una(list) {
    return list[floor(this.random() * list.length)];
  }

  /** Algo sonó fuerte en (x, z): f de 0 a 1 (un escape libre 0,4; un choque, 1). Los de cerca se dan vuelta. */
  ruido(f, x, z, tipo = "ruido") {
    if (!this.susto || f >= this.susto.f) this.susto = { f, x, z, tipo };
  }
  /**
   * Para el tránsito (city.js): metros desde la trompa del auto c hasta alguien que cruza adelante suyo, o Infinity.
   */
  adelante(c) {
    let best = Infinity;
    if (!this.cruzando) return best;
    const s = sin(c.h),
      k = cos(c.h);
    for (const p of this.list) {
      if (p.e !== "cruza") continue;
      const dx = p.x - c.x,
        dz = p.z - c.z,
        rel = dx * s - dz * k,
        d = rel - c.half - 0.9;
      if (rel < 0 || d > 6 + (c.v * c.v) / 5 || d < -1) continue;
      // Hacia dónde camina: si ya pasó y se aleja, no hace falta esperarlo.
      const lat = dx * k + dz * s,
        va = (sin(p.h) * k - cos(p.h) * s) * p.v,
        ancho = c.wid + (lat * va < 0 ? 2.2 : 0.7);
      if (abs(lat) < ancho && d < best) best = max(0, d);
    }
    return best;
  }

  // ---------------------------------------------------------------- el lugar
  // Lo sólido alrededor de (x, z), por celdas y con vencimiento.
  solidos(x, z) {
    const i = floor(x / CELDA),
      j = floor(z / CELDA),
      k = i * 73856093 + j;
    let c = this.celdas.get(k);
    if (!c || c.t < this.reloj) {
      const list = this.mundo.obstacles ? this.mundo.obstacles((i + 0.5) * CELDA, (j + 0.5) * CELDA, CELDA * 0.71 + 2.2) : [];
      c = { t: this.reloj + VENCE * (0.8 + 0.4 * this.random()), list };
      this.celdas.set(k, c);
    }
    return c.list;
  }
  // Altura de lo que se pisa.
  piso(x, z) {
    const w = this.mundo,
      base = w.height ? w.height(x, z) : 0,
      c = w.curb ? w.curb(x, z, base) : -Infinity;
    return c > base ? c : base;
  }
  // Vereda del lado s del arco e: `libre` guarda qué carriles están libres en cada tramo de 1,5 m.
  lado(e, s) {
    let l = this.lados.get(e);
    if (!l) this.lados.set(e, (l = {}));
    return (l[s] ||= { e, s, libre: new Map() });
  }
  // Carriles libres (bits) del tramo n de una vereda.
  carriles(l, n) {
    const { e, s } = l;
    if (n < -3 || n * PASO > e.len + 4) return 0;
    let q = l.libre.get(n);
    if (q && q.t > this.reloj) return q.bits;
    q = { t: this.reloj + VENCE * (0.8 + 0.5 * this.random()), bits: this.medir(e, s, n) };
    l.libre.set(n, q);
    return q.bits;
  }
  transitable(e, s) {
    const r = e.seg,
      i = s < 0 ? 0 : 1;
    return VEREDA.has(e.kind) && !e.ramp && !e.ring && !e.high && !e.dead && !r.facing?.[i] && !r.wild && r.island !== s && !(e.rural && !r.walk?.[i]);
  }
  medir(e, s, n) {
    if (!this.transitable(e, s)) return 0;
    const t0 = n * PASO,
      t1 = t0 + PASO,
      w = this.mundo,
      [mx, mz] = punto(e, s, t0 + PASO / 2, 1.95);
    let bits = 31;
    if (w.curb) {
      const base = w.height(mx, mz);
      if (!(w.curb(mx, mz, base) > base + 0.03)) {
        // Sin cordón: calle de tierra o banquina de un barrio, si hay casas. Se camina lejos de la calle.
        const r = e.seg,
          side = r.sides?.[s < 0 ? 0 : 1];
        if (!(r.dirt || side === 2 || side === 3) || r.private || !w.tile?.(mx, mz)?.barrio?.homesNear(mx, mz, 30)) return 0;
        bits = 24;
      }
    } else if (e.seg.dirt) bits = 24;
    // Las otras calzadas (las esquinas, la otra mano de una avenida).
    const cerca = this.graph.near(mx, mz, 16);
    const a = [0, 0],
      b = [0, 0];
    for (let c = 0; c < CARRILES.length; c++) {
      if (!(bits & (1 << c))) continue;
      punto(e, s, t0 - 0.2, CARRILES[c], a);
      punto(e, s, t1 + 0.2, CARRILES[c], b);
      let ok = true;
      for (const o of cerca) {
        if (o === e || (o.high && abs(o.ha - e.ha) > 2.5)) continue;
        if (aSeg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o) < o.w / 2 + 0.35) {
          ok = false;
          break;
        }
      }
      if (ok)
        for (const o of this.solidos((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
          if (segments(a[0], a[1], b[0], b[1], o[0], o[1], o[2], o[3]).d < o[4] + RADIO + 0.03) {
            ok = false;
            break;
          }
      if (!ok) bits &= ~(1 << c);
    }
    return bits;
  }
  // La esquina del nudo n entre el arco e y su vecino del lado h (h: 1 si la vereda queda a la derecha de quien llega):
  // { f, dir: cómo sale f de n, s: a cuántos m de n está el punto en e, sf: en f, x, z, borde: hasta el cordón del vecino }.
  esquina(n, e, h) {
    let m = this.esquinas.get(n);
    if (!m || m.edges !== n.edges || m.n !== n.edges.length) this.esquinas.set(n, (m = { edges: n.edges, n: n.edges.length, de: new Map() }));
    let q = m.de.get(e);
    if (!q) m.de.set(e, (q = {}));
    if (q[h] !== undefined) return q[h];
    // a: del nudo hacia afuera por e; na: hacia la vereda.
    const de = e.a === n ? 1 : -1,
      ax = e.ux * de,
      az = e.uz * de,
      nax = h * az,
      naz = h * -ax;
    let f = null,
      best = 9;
    for (const o of n.edges) {
      if (o === e) continue;
      const d = o.a === n ? 1 : -1,
        bx = o.ux * d,
        bz = o.uz * d;
      let g = atan2(bx * nax + bz * naz, bx * ax + bz * az);
      if (g < 0.02) g += 2 * PI;
      if (g < best) [f, best] = [o, g];
    }
    if (!f) return (q[h] = null);
    const df = f.a === n ? 1 : -1,
      bx = f.ux * df,
      bz = f.uz * df,
      // La vereda de f del mismo lado de quien sale.
      nbx = -h * bz,
      nbz = h * bx,
      det = ax * bz - az * bx;
    const corta = (o) => {
      const p = e.w / 2 + o,
        r = f.w / 2 + o;
      if (abs(det) < 0.17) return ax * bx + az * bz < 0 ? { s: 0, sf: 0 } : null;
      const cx = nbx * r - nax * p,
        cz = nbz * r - naz * p;
      return { s: (cx * bz - cz * bx) / det, sf: (cx * az - cz * ax) / det };
    };
    const c = corta(1.65),
      b = corta(0);
    if (!c || abs(c.s) > 26 || abs(c.sf) > 26 || c.s > e.len * 0.7 || c.sf > f.len * 0.7) return (q[h] = null);
    const p = e.w / 2 + 1.65,
      x1 = n.x + ax * c.s + nax * p,
      z1 = n.z + az * c.s + naz * p,
      r = f.w / 2 + 1.65,
      x2 = n.x + bx * c.sf + nbx * r,
      z2 = n.z + bz * c.sf + nbz * r;
    return (q[h] = { f, dir: df, s: c.s, sf: c.sf, x: (x1 + x2) / 2, z: (z1 + z2) / 2, borde: b.s, ang: best });
  }
  // Cruzar el arco e junto al nudo n: { d: a cuántos m del nudo, o: cuánto antes del cordón se espera, luz } o null.
  cruce(n, e) {
    if (n.edges.length < 3 || e.ramp || e.high || e.ring || e.w > 22 || e.seg.bridge) return null;
    const a = this.esquina(n, e, 1),
      b = this.esquina(n, e, -1);
    if (!a || !b) return null;
    const luz = this.luz(n, e);
    if (!luz && (e.rank > 4 || e.speed > 61 / 3.6)) return null;
    const d = max(0, a.borde, b.borde) + 1;
    if (d > min(24, e.len - 3)) return null;
    // La vereda de la esquina es redonda (cornerFillets en world.js): el cordón arranca más atrás.
    const R = clamp(0.45 * max(e.w, a.f.w, b.f.w), 3, 6);
    return { n, e, d, o: clamp(R - Math.sqrt(R * R - (R - 1) * (R - 1)) + 0.35, 0.6, 2.4), luz };
  }
  // El semáforo de los autos que pasan por e en el nudo n: el suyo, el de enfrente o el contrario del que cruza.
  luz(n, e) {
    let otra = null;
    for (const o of n.edges) {
      const l = o.lights?.[o.b === n ? 1 : -1];
      if (!l) continue;
      if (o === e) return { sig: l.sig, group: l.group };
      const g = abs(o.ux * e.ux + o.uz * e.uz) > 0.7 ? l.group : 1 - l.group;
      if (g === l.group) otra = { sig: l.sig, group: g };
      else otra ||= { sig: l.sig, group: g };
    }
    return otra;
  }
  // Segundos de rojo que les quedan a los autos (0: verde, amarillo o recién cortado).
  rojo(luz) {
    const p = (((this.semaforo + luz.sig.offset + (luz.group * CYCLE) / 2) % CYCLE) + CYCLE) % CYCLE;
    return p > CYCLE / 2 + 0.6 ? CYCLE - p : 0;
  }

  // ---------------------------------------------------------------- aparecer e irse
  medirZona(me) {
    const g = this.graph,
      t = this.mundo.tile?.(me.x, me.z);
    let metros = 0,
      luces = 0,
      grandes = 0,
      negocios = 0;
    this.pozo = [];
    this.pozoSuma = 0;
    this.paradas = [];
    for (const e of g.near(me.x, me.z, LEJOS)) {
      if (!this.transitable(e, 1) && !this.transitable(e, -1)) continue;
      const u = clamp((me.x - e.ax) * e.ux + (me.z - e.az) * e.uz, 0, e.len),
        d = hypot(e.ax + e.ux * u - me.x, e.az + e.uz * u - me.z);
      if (d > LEJOS) continue;
      const medio = Math.sqrt(LEJOS * LEJOS - d * d),
        l = min(e.len, u + medio) - max(0, u - medio);
      metros += 2 * l;
      if (e.rank >= 3) grandes += l;
      const w = l * (e.lights ? 2 : 1) * (e.rank >= 2 ? 1.7 : 1) * (e.seg.dirt ? 0.5 : 1);
      this.pozo.push({ e, w });
      this.pozoSuma += w;
      for (const p of e.stops || []) this.paradas.push({ e, s: p.dir, t: p.dir > 0 ? p.t : e.len - p.t });
    }
    for (const e of g.near(me.x, me.z, 260)) if (e.lights) luces++;
    this.vidrieras = [];
    this.escuelas = [];
    const escolar = horaEscolar(this.hora);
    if (t?.neighborhood?.cells)
      for (let i = floor((me.x - 100) / 128); i <= floor((me.x + 100) / 128); i++)
        for (let j = floor((me.z - 100) / 128); j <= floor((me.z + 100) / 128); j++)
          for (const h of t.neighborhood.cells.get(i + "," + j)?.houses || []) {
            if (escolar && h.school && h.publico !== "biblioteca") this.escuelas.push(h);
            if (!(h.pois > 0) && !h.storefront) continue;
            negocios++;
            if (this.vidrieras.length < 60) this.vidrieras.push(h);
          }
    const centro = clamp(luces / 34 + negocios / 45 + (t?.district || this.mundo.district?.parts?.size ? 0.35 : 0) + (grandes / 1500) * 0.2, 0, 1) * clamp(metros / 900, 0, 1);
    // La entrada y la salida de la escuela juntan gente aunque el barrio esté vacío.
    const objetivo = metros < 60 ? 0 : min(this.max, Math.round((metros / 100) * densidad(centro, this.hora, this.lluvia)) + 14 * min(2, this.escuelas.length));
    this.zona = { centro, metros, objetivo, torres: !!(t?.district || this.mundo.district?.parts?.size) };
    this.campo = centro < 0.06 && metros < 1500; // un pueblo o el borde de la ruta
  }
  // ¿Se lo ve desde la cámara? Más allá de VISTA no se dibuja.
  aLaVista(x, z, eye, borde = VISTA + 4) {
    if (!eye) return false;
    const dx = x - eye.x,
      dz = z - eye.z,
      d = hypot(dx, dz);
    return d < borde && (d < 14 || (dx * eye.fx + dz * eye.fz) / d > 0.42);
  }
  administrar(me, eye) {
    const V = hypot(me.vx || 0, me.vz || 0),
      ux = V > 3 ? me.vx / V : 0,
      uz = V > 3 ? me.vz / V : 0;
    // Los que quedaron atrás yendo rápido dejan el lugar a los de adelante.
    const sobran = this.list.length - this.zona.objetivo;
    let sacados = 0;
    for (const p of this.list) {
      const dx = p.x - me.x,
        dz = p.z - me.z,
        d = hypot(dx, dz),
        atras = dx * ux + dz * uz < -20;
      if (p.lado?.e.dead) p.fin = true;
      if (d < LEJOS + 14 && !(p.fin || p.trabado > 2 || (atras && d > 45) || (sobran > sacados && d > 25))) continue;
      if (p.e !== "huye" && !this.aLaVista(p.x, p.z, eye)) {
        p.borrar = true;
        sacados++;
      }
    }
    this.ordenar(me, eye);
    if (sacados) {
      let k = 0;
      for (const p of this.list) if (!p.borrar) this.list[k++] = p;
      this.list.length = k;
    }
    const nuevo = this.reloj < this.arranque;
    for (let k = 0; k < (nuevo ? 14 : 7) && this.list.length < this.zona.objetivo; k++) this.aparecer(me, eye, nuevo, ux, uz);
  }
  // ¿Puede aparecer alguien acá?
  lugar(x, z, me, eye, nuevo, ux, uz) {
    const dx = x - me.x,
      dz = z - me.z,
      d = hypot(dx, dz);
    if (d > LEJOS || d < (nuevo ? 9 : 18)) return false;
    if (!nuevo && this.aLaVista(x, z, eye)) return false;
    if (!nuevo && dx * ux + dz * uz < -15) return false;
    for (const p of this.list) if (abs(p.x - x) < 0.8 && abs(p.z - z) < 0.8) return false;
    return true;
  }
  aparecer(me, eye, nuevo, ux, uz) {
    const r = this.random(),
      plazas = this.mundo.tile?.(me.x, me.z)?.plazas;
    // En los andenes del Metrobús (bus.js): esperan mirando el carril y, cada tanto, caminan por el andén.
    const anden = r > 0.6 && r < 0.85 ? this.mundo.tile?.(me.x, me.z)?.bus?.espera(this.random, me.x, me.z, LEJOS) : null;
    if (anden) {
      if (!this.lugar(anden.x, anden.z, me, eye, nuevo, ux, uz)) return;
      const p = this.nuevo(anden.x, anden.z, anden.h);
      return void Object.assign(p, { e: "parado", tipo: "parada", ring: anden.ring, hq: anden.h, hasta: this.reloj + this.entre(50, 220), pose: this.random() < 0.4 ? POSE.celular : POSE.nada });
    }
    if (r < 0.14 && plazas?.length) return this.enPlaza(this.una(plazas), me, eye, nuevo, ux, uz);
    const pico = horaPico(this.hora);
    if (r < 0.26 + 0.1 * pico && this.paradas.length) {
      const q = this.una(this.paradas);
      return this.grupo(q.e, q.s, q.t, "parada", 1 + floor(this.random() * 4 * (0.4 + this.zona.centro) * (1 + 1.5 * pico)), me, eye, nuevo, ux, uz);
    }
    // En la puerta de la escuela, a la hora de entrar y de salir: madres, padres y abuelos con los chicos, en grupitos sobre esa vereda.
    if (this.escuelas.length && this.random() < 0.55 && this.enEscuela(this.una(this.escuelas), me, eye, nuevo, ux, uz)) return;
    if (r < 0.4 && this.vidrieras.length) {
      const h = this.una(this.vidrieras);
      let best = null,
        bd = 22;
      for (const e of this.graph.near(h.x, h.z, 24)) {
        const d = aSeg(h.x, h.z, e) - e.w / 2;
        if (d < bd) [best, bd] = [e, d];
      }
      if (!best) return;
      const t = (h.x - best.ax) * best.ux + (h.z - best.az) * best.uz,
        s = -(h.x - best.ax) * best.uz + (h.z - best.az) * best.ux > 0 ? 1 : -1;
      return this.grupo(best, s, t + this.entre(-2, 2), "local", this.random() < 0.3 ? 2 : 1, me, eye, nuevo, ux, uz);
    }
    let x = this.random() * this.pozoSuma,
      e = null;
    for (const o of this.pozo)
      if ((x -= o.w) <= 0) {
        e = o.e;
        break;
      }
    if (!e) return;
    const s = this.random() < 0.5 ? -1 : 1,
      t = this.random() * e.len;
    // En el barrio, a la tarde se saca la silla y se toma mate; a la mañana se barre la vereda.
    // Por cuadra y no por zona: Laferrere o Escobar tienen negocios y semáforos (centro 0,5 a 0,85) y a la vuelta de la avenida son barrio. Entre
    // las torres del centro, nunca.
    const [bx, bz] = punto(e, s, t, 2.1),
      barrio = e.rank < 3 && !this.lluvia && !this.zona.torres && (this.zona.centro < 0.5 || !this.vidrieras.some((h) => hypot(h.x - bx, h.z - bz) < 40));
    if (barrio && r < 0.55 && horaDeMate(this.hora, this.grados)) return this.grupo(e, s, t, "mate", 1 + floor(this.random() * 3), me, eye, nuevo, ux, uz);
    if (barrio && r < 0.5 && horaDeBarrer(this.hora)) return this.grupo(e, s, t, "barre", 1, me, eye, nuevo, ux, uz);
    if (r < 0.5) return this.grupo(e, s, t, "charla", 2 + (this.random() < 0.25), me, eye, nuevo, ux, uz);
    const l = this.lado(e, s),
      n = floor(t / PASO),
      [px, pz] = punto(e, s, t, 1.95);
    if (!this.lugar(px, pz, me, eye, nuevo, ux, uz)) return;
    const bits = this.carriles(l, n);
    if (!bits) return;
    const dir = this.random() < 0.5 ? 1 : -1;
    // Por la derecha: contra la pared si la tiene a la derecha.
    const quiere = s * dir > 0 ? (this.random() < 0.6 ? 3 : 4) : this.random() < 0.6 ? 1 : 0,
      c = cercano(bits, quiere),
      [qx, qz] = punto(e, s, t, CARRILES[c]);
    const p = this.nuevo(qx, qz, atan2(e.ux * dir, -e.uz * dir));
    Object.assign(p, { e: "camina", lado: l, dir, carril: c, quiere });
    p.v = p.ritmo;
    this.acompaniar(p);
  }
  // Uno de cada cinco no va solo: una pareja, dos amigos o, sobre todo a la hora de la escuela, alguien con sus chicos.
  acompaniar(p) {
    const q = this.random,
      { quien } = p.ropa,
      escuela = horaEscolar(this.hora);
    if (quien === "deporte" || p.ropa.paraguas || this.list.length >= this.max) return;
    const chicos = quien !== "chico" && quien !== "obrero" && q() < (escuela ? 0.3 : this.hora > 9 && this.hora < 21 ? 0.07 : 0) * (1.3 - this.zona.centro),
      n = chicos ? 1 + (q() < 0.35) : q() < (quien === "chico" ? 0.5 : 0.14) ? 1 : 0;
    let sigue = p;
    for (let i = 0; i < n && this.list.length < this.max; i++) {
      // Nace atrás, por donde venía el otro, sobre un tramo libre.
      const t = (p.x - p.lado.e.ax) * p.lado.e.ux + (p.z - p.lado.e.az) * p.lado.e.uz - p.dir * 0.75 * (i + 1),
        [x, z] = punto(p.lado.e, p.lado.s, t, CARRILES[p.carril]);
      if (!(this.carriles(p.lado, floor(t / PASO)) & (1 << p.carril))) return;
      const a = this.nuevo(x, z, p.h, chicos || quien === "chico" ? "chico" : quien === "mayor" ? "mayor" : "adulto");
      Object.assign(a, { lado: p.lado, dir: p.dir, carril: p.carril, quiere: p.quiere, con: sigue, v: p.v, costado: i % 2 ? -1 : 1 });
      p.ritmo = min(p.ritmo, chicos ? 1.1 : 1.25);
      sigue = a;
    }
  }
  /**
   * El que va con otro: al lado si ese carril está libre y, si no, pisándole los pasos (por donde el otro pasó siempre se puede). Cruza cuando cruza el
   * otro y termina aunque ése ya haya llegado. Devuelve false si se quedó solo.
   */
  con(p, dt) {
    const o = p.con;
    if (o.borrar || o.oculto || !(o.e === "camina" || o.e === "cruza" || o.e === "espera") || !this.list.includes(o) || hypot(o.x - p.x, o.z - p.z) > 9) return false;
    const H = (o.huella ||= []),
      u = H[H.length - 1];
    if (!u || hypot(u[0] - o.x, u[1] - o.z) > 0.25) H.push([o.x, o.z]), H.length > 24 && H.shift();
    // Atrás: el punto de la huella a 75 cm.
    let i = H.length - 1;
    while (i > 0 && hypot(H[i][0] - o.x, H[i][1] - o.z) < 0.75) i--;
    let [x, z] = H[i],
      va = o.v;
    if (p.costadoEn === undefined || this.reloj > p.costadoEn) {
      p.costadoEn = this.reloj + 0.4;
      p.alLado = 0;
      if (o.e === "camina" && !o.camino.length)
        for (const s of [p.costado, -p.costado]) {
          const a = o.x + cos(o.h) * 0.64 * s,
            b = o.z + sin(o.h) * 0.64 * s,
            { e, s: l } = o.lado,
            of = l * (-(a - e.ax) * e.uz + (b - e.az) * e.ux) - e.w / 2,
            n = floor(((a - e.ax) * e.ux + (b - e.az) * e.uz) / PASO),
            c = CARRILES.findIndex((q) => abs(q - of) < 0.19);
          if (c >= 0 && this.carriles(o.lado, n) & (1 << c) && this.carriles(o.lado, n + o.dir) & (1 << c)) {
            p.alLado = s;
            break;
          }
        }
    }
    if (p.alLado) (x = o.x + cos(o.h) * 0.64 * p.alLado + sin(o.h) * 0.3), (z = o.z + sin(o.h) * 0.64 * p.alLado - cos(o.h) * 0.3);
    const calle = p.calle || !!this.enCalzada(p.x, p.z);
    if (o.cruce) p.cruce = o.cruce;
    p.e = o.e === "cruza" || (calle && p.cruce) ? "cruza" : "camina";
    if (p.e === "camina" && !o.cruce) p.cruce = null;
    p.lado = o.lado;
    p.dir = o.dir;
    p.carril = o.carril;
    p.camino.length = 0;
    p.despues = o.despues || p.despues || { lado: o.lado, dir: o.dir };
    p.luego = [];
    const d = hypot(x - p.x, z - p.z);
    if (d < 0.12 && va < 0.1) (p.v = max(0, p.v - 5 * dt)), this.girar(p, o.h, dt, 3);
    else this.ir(p, x, z, min(2.6, max(va, 0.5) + d * 1.4), dt, 5);
    p.quieto = 0;
    return true;
  }
  // Las sillas: se van cuando nadie las mira y el que las sacó ya no está; si un auto las agarra, las corre y las vuelca.
  ordenar(me, eye) {
    this.muebles = this.muebles.filter((m) => {
      const d = hypot(m.x - me.x, m.z - me.z);
      return d < LEJOS + 14 && (this.list.some((p) => p.silla === m) || this.aLaVista(m.x, m.z, eye));
    });
  }
  volcar(dt) {
    for (const m of this.muebles) {
      for (const b of this.sueltos) {
        const rx = m.x - b.x,
          rz = m.z - b.z,
          a = rx * b.fx + rz * b.fz,
          l = -rx * b.fz + rz * b.fx;
        if (abs(a) > b.A + 0.3 || abs(l) > b.W + 0.3) continue;
        // Afuera por donde menos falta, con lo que trae el auto.
        const s = sign(l) || 1,
          falta = b.W + 0.32 - abs(l);
        m.x -= b.fz * s * falta;
        m.z += b.fx * s * falta;
        m.vx = b.vx * 0.7 - b.fz * s * 1.5;
        m.vz = b.vz * 0.7 + b.fx * s * 1.5;
        m.caida ||= 0.01;
      }
      if (!m.caida) continue;
      m.caida = min(1, m.caida + dt * 3);
      const f = Math.exp(-dt * 3);
      m.x += (m.vx *= f) * dt;
      m.z += (m.vz *= f) * dt;
      m.y = this.piso(m.x, m.z);
    }
  }
  // Parados: esperando el colectivo, mirando una vidriera o charlando.
  grupo(e, s, t, tipo, cuantos, me, eye, nuevo, ux, uz) {
    const l = this.lado(e, s),
      pegado = tipo === "local" || tipo === "mate";
    let o = pegado ? 4 : tipo === "parada" ? 1 : 3;
    // Contra la casa, lo más que se pueda: con rejas o macetas el último carril está ocupado y no se sentaba nadie.
    if (pegado) for (const b = this.carriles(l, floor(t / PASO)); o > 2 && !(b & (1 << o)); ) o--;
    const [cx, cz] = punto(e, s, t, CARRILES[o]);
    if (t < 1 || t > e.len - 1 || !this.lugar(cx, cz, me, eye, nuevo, ux, uz) || this.enVias(cx, cz)) return;
    const calle = atan2(s * e.uz, s * e.ux), // mirando a la calle
      gira = this.random() * 6;
    for (let k = 0; k < cuantos && this.list.length < this.max; k++) {
      let tt = t + (k - (cuantos - 1) / 2) * this.entre(0.75, 1.1),
        oo = CARRILES[o] - (tipo === "parada" ? this.random() * 0.2 : 0),
        h = tipo === "parada" || tipo === "mate" ? calle + this.entre(-0.7, 0.7) : tipo === "barre" ? this.random() * 6 : calle + PI + this.entre(-0.3, 0.3);
      if (tipo === "charla" || tipo === "escuela") {
        const a = gira + (k * 2 * PI) / cuantos;
        tt = t + cos(a) * 0.48;
        oo = 2.1 + sin(a) * 0.48;
        h = null;
      }
      const c = cercano(31, CARRILES.findIndex((q) => q >= oo - 0.18));
      if (!(this.carriles(l, floor(tt / PASO)) & (1 << c))) continue;
      const [x, z] = punto(e, s, tt, oo),
        p = this.nuevo(x, z, h ?? atan2(punto(e, s, t, 2.1)[0] - x, -(punto(e, s, t, 2.1)[1] - z)), tipo === "mate" ? (this.random() < 0.65 ? "mayor" : "adulto") : tipo === "barre" ? (this.random() < 0.6 ? "mayor" : "adulto") : tipo === "escuela" ? (k ? "chico" : this.random() < 0.25 ? "mayor" : "adulto") : null);
      Object.assign(p, { e: "parado", tipo, lado: l, dir: this.random() < 0.5 ? 1 : -1, carril: c, quiere: c, hasta: this.reloj + (tipo === "parada" ? this.entre(40, 160) : this.entre(12, 70)) });
      p.hq = p.h;
      if (tipo === "mate" || tipo === "barre") p.hasta += this.entre(60, 240);
      if (tipo === "escuela") p.hasta += this.entre(20, 90);
      if (tipo === "charla") p.pose = POSE.charla;
      else if (tipo === "barre") p.pose = POSE.barre;
      else if (tipo === "mate") {
        // Uno ceba y el mate va pasando; algunos se quedan parados.
        p.ceba = !k;
        p.ropa.baston = false;
        if (!k || this.random() < 0.65) {
          p.pose = POSE.sentado;
          p.gesto = 1;
          p.ropa.mate = !k;
          this.muebles.push((p.silla = { id: -1e6 - ++this.ids, x, z, y: p.y, h: p.h, v: 0, va: 0, fase: 0, pose: 0, gesto: 0, mira: 0, alto: 0, mueble: 1 << COSA.silla, ropa: { talla: 1, ancho: 1, piel: 0, pelo: 0, arriba: 0, abajo: 0, cosas: 0x3a3a3c, tela: this.una([0x2f5d50, 0xe4e0d6, 0x2d3d57, 0xb8863b, 0x8c2f2b]) } }));
          p.silla.rueda = volcada.bind(null, p.silla);
        } else p.pose = this.random() < 0.5 ? POSE.cruzado : POSE.charla;
      }      else if (this.random() < 0.4) p.pose = POSE.celular;
    }
  }
  /** ¿Está en un paso a nivel? Se lo cruza caminando, pero nadie se queda charlando ni barre arriba de los rieles. */
  enVias(x, z) {
    for (const v of this.mundo.tile?.(x, z)?.barrio?.vias || [])
      for (let k = 1; k < v.length; k++) {
        const [a, b] = v[k - 1], dx = v[k][0] - a, dz = v[k][1] - b,
          t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (hypot(x - a - dx * t, z - b - dz * t) < 4) return true;
      }
    return false;
  }
  /** Un grupito frente a la escuela h (la calle más cercana, a los costados de la puerta). Devuelve si apareció alguien. */
  enEscuela(h, me, eye, nuevo, ux, uz) {
    const n = this.list.length,
      calles = [];
    for (const e of this.graph.near(h.x, h.z, 60)) {
      if (!VEREDA.has(e.kind)) continue;
      const s = -(h.x - e.ax) * e.uz + (h.z - e.az) * e.ux > 0 ? 1 : -1,
        d = aSeg(h.x, h.z, e) - e.w / 2;
      if (d < 45 && this.transitable(e, s)) calles.push({ e, s, d });
    }
    // Si en la vereda más cercana no hay lugar (una escuela en el medio de la manzana, un frente todo ocupado), en la de al lado.
    for (const { e, s } of calles.sort((a, b) => a.d - b.d).slice(0, 3)) {
      if (e.len < 24) continue;
      // La que da a una peatonal o al medio de la manzana cae más allá de la punta de la calle: en la esquina (en Córdoba no se juntaba nadie).
      const t = clamp((h.x - e.ax) * e.ux + (h.z - e.az) * e.uz, 10, e.len - 10) + this.entre(-11, 11);
      this.grupo(e, s, t, "escuela", 2 + floor(this.random() * 3), me, eye, nuevo, ux, uz);
      if (this.list.length > n) return true;
    }
    return false;
  }
  enPlaza(ring, me, eye, nuevo, ux, uz) {
    const q = this.adentro(ring);
    if (!q || !this.lugar(q[0], q[1], me, eye, nuevo, ux, uz)) return;
    const p = this.nuevo(q[0], q[1], this.random() * 6.28);
    Object.assign(p, { e: "plaza", ring, meta: this.adentro(ring, q), hasta: 0 });
  }
  // Un punto de la plaza, libre y lejos de las calles (cerca de `de`, si se da).
  adentro(ring, de = null) {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of ring) {
      x0 = min(x0, x);
      x1 = max(x1, x);
      z0 = min(z0, z);
      z1 = max(z1, z);
    }
    for (let k = 0; k < 8; k++) {
      const x = de ? de[0] + this.entre(-22, 22) : this.entre(x0, x1),
        z = de ? de[1] + this.entre(-22, 22) : this.entre(z0, z1);
      let dentro = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = ring[i],
          [c, d] = ring[j];
        if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) dentro = !dentro;
      }
      if (dentro && !this.enCalzada(x, z, 1) && !this.solidos(x, z).some((o) => segments(x, z, x, z, o[0], o[1], o[2], o[3]).d < o[4] + 0.5)) return [x, z];
    }
    return null;
  }
  /** ¿(x, z) está en una calzada? aire: metros de más. */
  enCalzada(x, z, aire = 0) {
    for (const e of this.graph.near(x, z, 14)) if (!e.high && aSeg(x, z, e) < e.w / 2 + aire) return e;
    return null;
  }
  nuevo(x, z, h, oficio = null) {
    const q = this.random,
      ropa = vestir(q, { grados: this.grados, lluvia: this.lluvia, hora: this.hora, centro: this.zona.centro, campo: this.campo, oficio }),
      mayor = ropa.quien === "mayor",
      corre = ropa.quien === "deporte" && q() < 0.45;
    const p = {
      id: ++this.ids,
      x, z, y: this.piso(x, z), h, v: 0,
      e: "camina",
      fase: q() * 6.28,
      pose: POSE.nada,
      gesto: 0, // cuánto de la pose se ve, 0 a 1
      mira: 0, // cabeza respecto del cuerpo (rad, + a la derecha)
      alto: 0, // salto (m)
      ritmo: corre ? 2.5 + 0.5 * q() : (mayor ? (ropa.baston ? 0.75 : 0.95) : 1.32) * (0.88 + 0.28 * q()) * (1 + 0.18 * this.lluvia),
      temple: q(), // 0 asustadizo, 1 protestón
      apuro: q() < 0.04 && !mayor, // cruza en rojo si no viene nadie
      rumbo: h + (q() - 0.5),
      camino: [],
      cx: x, cz: z, yq: 0,
      quieto: 0, trabado: 0, alerta: 0,
      ropa,
    };
    this.list.push(p);
    return p;
  }

  // ---------------------------------------------------------------- un cuadro
  /**
   * dt en segundos (0: en pausa, no cambia nada). ctx: { p: el auto propio, world, city, hour, rain (0 a 1), eye { x, z,
   * fx, fz }, horn }. Va después de la física del auto: lo último que hace es sacar a todos de adelante.
   */
  tick(dt, { p: me, world, city, hour = 14.5, rain = 0, eye = null, horn = false } = {}) {
    if (!(dt > 0) || !world || !city?.graph || !me || !Number.isFinite(me.x + me.z)) return;
    const t0 = performance.now();
    if (world !== this.mundo || city.graph !== this.graph) {
      this.clear();
      this.mundo = world;
      this.graph = city.graph;
      this.arranque = 1.5;
      this.grados = 20;
    }
    this.reloj += dt;
    this.hora = hour;
    this.lluvia = clamp(rain, 0, 1);
    this.semaforo = world.clock ?? city.clock ?? 0;
    if (this.auto && hypot(me.x - this.auto.x, me.z - this.auto.z) > 25 + this.auto.V * dt * 2) {
      // Apareció en otro lado: gente nueva alrededor.
      this.list.length = 0;
      this.auto = null;
      this.metros = 0;
      this.zonaT = 0;
      this.arranque = this.reloj + 1.5;
    }
    // Lo que se mueve cerca: el auto propio (arriba de un puente no cuenta) y el tránsito.
    const S = me.spec,
      yo = (this.auto = barrido(this.auto || {}, me, max(2.2, (S?.len ?? 4.41) / 2), max(0.98, (S?.track ?? 1.6) / 2 + 0.15), dt));
    // sueltos: lo que puede andar por una vereda (el propio y los que se salieron de la calle). A los que caminan por ella
    // se les mira sólo eso; a los que cruzan o quedaron en la calle, todos.
    this.barridos.length = this.sueltos.length = 0;
    if (!((me.lift || 0) >= 1)) this.barridos.push(yo), this.sueltos.push(yo);
    for (const c of city.trenes?.length ? [...city.cars, ...city.trenes] : city.cars || []) {
      if (abs(c.x - me.x) > LEJOS || abs(c.z - me.z) > LEJOS || (c.lift || 0) > 2) continue;
      let b = this.autos.get(c);
      if (!b) this.autos.set(c, (b = { ajeno: c }));
      const F = c.shape;
      this.barridos.push(barrido(b, c, F?.A ?? c.half ?? 2.2, F?.W ?? c.wid ?? 0.95, dt));
      if (c.state !== "drive") this.sueltos.push(b);
      if (c.tr && c.trShape) {
        const r = (b.cola ||= { ajeno: c, pose: {} });
        Object.assign(r.pose, { x: c.tr.x, z: c.tr.z, h: c.tr.h, vx: c.vx, vz: c.vz });
        this.barridos.push(barrido(r, r.pose, c.trShape.A, c.trShape.W, dt));
      }
    }
    this.golpes(me, yo, dt, horn);
    this.enVereda(me, yo, dt);

    this.zonaT -= dt;
    if (this.zonaT <= 0) {
      this.zonaT = 1;
      const ll = typeof world.ll === "function" ? world.ll(me.x, me.z) : world.ll;
      this.grados = temperatura(ll ? ll[0] : -34.6, hour, rain);
      this.medirZona(me);
      for (const c of this.autos.keys()) if (!city.cars.includes(c)) this.autos.delete(c);
      if (this.celdas.size > 900) for (const [k, c] of this.celdas) if (c.t < this.reloj) this.celdas.delete(k);
    }
    this.manejar -= dt;
    if (this.manejar <= 0) {
      this.manejar = this.reloj < this.arranque ? 0.05 : 0.2;
      this.administrar(me, eye);
    }
    this.cruzando = 0;
    for (const p of this.list) {
      this.uno(p, dt);
      if (p.e === "cruza") this.cruzando++;
    }
    this.separar(dt);
    if (this.muebles.length) this.volcar(dt);
    for (const p of this.list) {
      if (!p.oculto && (p.x !== p.px || p.z !== p.pz)) this.chocar(p);
      this.fuera(p, dt);
      this.apoyar(p, dt);
    }
    this.susto = null;
    if (this.events.length > 40) this.events.splice(0, this.events.length - 40);
    this.ms = (this.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
  }
  // Bocina, frenada y choque del auto propio: ruidos que hacen dar vuelta la cabeza.
  golpes(me, yo, dt, horn) {
    if (horn && !this.bocina) this.ruido(0.5, me.x, me.z, "bocina");
    this.bocina = horn;
    if (yo.golpe > 2.5) this.ruido(clamp(yo.golpe / 6, 0.5, 1), me.x, me.z, "choque");
    this.clavada = yo.frenada > 5.5 ? (this.clavada || 0) + dt : 0;
    if (this.clavada > 0.18) this.ruido(0.5, me.x, me.z, "frenada");
  }
  // El auto propio anda por la vereda: después de 6 m seguidos (cruzarla para entrar a un garaje son 3).
  enVereda(me, yo, dt) {
    this.miraVereda = (this.miraVereda || 0) - dt;
    if (this.miraVereda <= 0) {
      this.miraVereda = 0.1;
      this.arriba = false;
      if ((me.lift || 0) < 1 && !this.enCalzada(me.x, me.z, -0.1) && !this.mundo.station?.(me.x, me.z))
        for (const e of this.graph.near(me.x, me.z, 16)) {
          const t = (me.x - e.ax) * e.ux + (me.z - e.az) * e.uz,
            o = -(me.x - e.ax) * e.uz + (me.z - e.az) * e.ux,
            s = o > 0 ? 1 : -1;
          if (t < 0 || t > e.len || abs(o) > e.w / 2 + 3.4 || !this.transitable(e, s)) continue;
          if (this.mundo.curb) {
            const y = this.mundo.height(me.x, me.z);
            if (!(this.mundo.curb(me.x, me.z, y) > y + 0.03)) continue;
          }
          this.arriba = true;
          break;
        }
    }
    if (this.arriba) {
      this.fueraT = 0;
      this.metros += yo.V * dt;
    } else if ((this.fueraT += dt) > 1.5) this.metros = 0;
    this.vereda = this.arriba && this.metros > 6 && yo.V > 1.5 ? yo.V : 0;
  }

  autosDe(p) {
    return p.calle || p.rodea || p.camino.length || p.e === "cruza" || p.e === "huye" || p.e === "vuelve" || p.e === "espera" ? this.barridos : this.sueltos;
  }
  uno(p, dt) {
    p.gesto += ((p.pose ? 1 : 0) - p.gesto) * min(1, dt * 8);
    let cabeza = 0;
    // 1. ¿Viene alguno para acá?
    const peor = this.amenaza(p);
    if (peor && peor.huir) this.huir(p, peor, dt);
    else if (p.e === "huye") {
      p.calma += dt;
      if (p.calma > 0.35) this.zafo(p);
      else this.correr(p, dt);
    }
    if (p.e === "huye") {
      p.mira += (0 - p.mira) * min(1, dt * 8);
      return;
    }
    // 2. Los ruidos.
    const q = this.susto;
    if (q && !p.oculto) {
      const d = hypot(q.x - p.x, q.z - p.z);
      if (d < 10 + 45 * q.f && d > 0.1) {
        p.alerta = max(p.alerta, 0.8 + 1.6 * q.f * this.random() + (q.tipo === "choque" ? 1.5 : 0));
        p.ax = q.x;
        p.az = q.z;
        // De cerca y fuerte, un sobresalto; a los protestones la bocina les cae mal.
        if (d < 14 && q.f > 0.35 && p.e !== "cruza" && this.random() < 0.7) {
          p.alto0 = max(p.alto0 || 0, 0.06);
          p.saltoT ||= 0.0001;
          if (!p.pose) (p.pose = POSE.susto), (p.sobresalto = 0.45 + 0.35 * this.random());
          if (p.temple > 0.6 && p.e !== "queja") this.quejar(p, this.auto.o);
        }
      }
    }
    if (peor) {
      p.alerta = max(p.alerta, 0.5);
      p.ax = peor.b.x;
      p.az = peor.b.z;
    }
    if (p.alerta > 0) {
      p.alerta -= dt;
      cabeza = clamp(wrap(atan2(p.ax - p.x, -(p.az - p.z)) - p.h), -1.35, 1.35);
    }
    // Las manos arriba y clavado en el lugar un momento; después sigue.
    if (p.sobresalto > 0 && (p.sobresalto -= dt) <= 0 && p.pose === POSE.susto) p.pose = POSE.nada;
    // 3. Lo suyo.
    if (p.con && (p.e === "camina" || p.e === "cruza" || p.e === "espera") && !this.con(p, dt)) {
      // Se quedó solo: sigue por su cuenta, y si estaba cruzando termina.
      p.con = null;
      if (p.e !== "cruza" || !p.cruce) this.seguir(p);
    }
    if (p.con && (p.e === "camina" || p.e === "cruza")) {
      // Se miran cada tanto.
      if (p.alerta <= 0 && sin(this.reloj * 0.5 + p.id) > 0.75) cabeza = clamp(wrap(atan2(p.con.x - p.x, -(p.con.z - p.z)) - p.h), -1.2, 1.2);
    } else if (p.e === "camina") this.caminar(p, dt, !!peor || p.sobresalto > 0);
    else if (p.e === "espera") this.esperar(p, dt);
    else if (p.e === "cruza") this.cruzar(p, dt);
    else if (p.e === "queja") {
      p.v = max(0, p.v - 6 * dt);
      this.girar(p, atan2(this.auto.x - p.x, -(this.auto.z - p.z)), dt, 7);
      cabeza = 0;
      if (this.reloj > p.hasta) this.seguir(p);
    } else if (p.e === "vuelve") this.volver(p, dt);
    else if (p.e === "plaza") {
      if (this.reloj < p.hasta || !p.meta) {
        p.v = max(0, p.v - 4 * dt);
        if (!p.meta && this.reloj > p.hasta) {
          p.meta = this.adentro(p.ring, [p.x, p.z]);
          p.hasta = this.reloj + 3;
        }
      } else if (this.ir(p, p.meta[0], p.meta[1], p.ritmo * 0.8, dt) < 0.5 || p.quieto > 2) {
        p.meta = this.adentro(p.ring, [p.x, p.z]);
        p.quieto = 0;
        p.hasta = this.reloj + (this.random() < 0.5 ? this.entre(4, 25) : 0);
      }
    } else {
      // parado
      p.v = max(0, p.v - 5 * dt);
      // Barriendo, da un paso cada tanto y se va dando vuelta.
      if (p.tipo === "barre") p.hq = wrap(p.hq + 0.12 * dt * sin(this.reloj * 0.2 + p.id));
      if (p.tipo === "parada") this.pararlo(p);
      this.girar(p, p.hq, dt, 3);
      if (this.reloj > p.hasta) {
        p.pose = POSE.nada;
        this.seguir(p);
      }
    }
    p.mira += (cabeza - p.mira) * min(1, dt * 7);
  }

  // Viene un colectivo y todavía no frenó: estira el brazo uno de los que esperan, el que está más cerca del cordón de ese lado.
  pararlo(p) {
    if (p.mirarBus > this.reloj) return;
    p.mirarBus = this.reloj + 0.3 + 0.2 * this.random();
    let viene = false;
    for (const b of this.barridos) {
      const c = b.ajeno;
      if (c?.kind !== "bus" || (c.slot?.g?.model?.truck && !c.slot.g.model.urbano) /* un micro de larga distancia */ || c.state !== "drive" || b.V < 1.5) continue;
      const rx = p.x - b.x,
        rz = p.z - b.z,
        a = rx * b.ux + rz * b.uz,
        l = -rx * b.uz + rz * b.ux;
      if (a < b.A + 2 || a > 45 || l < 0.5 || l > 9) continue;
      viene = true;
      p.alerta = max(p.alerta, 0.6);
      (p.ax = b.x), (p.az = b.z);
      break;
    }
    if (viene && !p.para) {
      if (this.list.some((o) => o !== p && o.para && hypot(o.x - p.x, o.z - p.z) < 8)) return;
      (p.para = true), (p.pose = POSE.para);
    } else if (!viene && p.para) (p.para = false), (p.pose = POSE.nada);
  }

  // ---------------------------------------------------------------- caminar
  girar(p, h, dt, k = 6) {
    p.h = wrap(p.h + clamp(wrap(h - p.h), -k * dt, k * dt));
  }
  // Un paso hacia (x, z); devuelve cuánto falta.
  ir(p, x, z, v, dt, acel = 3) {
    let dx = x - p.x,
      dz = z - p.z;
    const d = hypot(dx, dz);
    p.v += clamp(min(v, d * 4 + 0.15) - p.v, -8 * dt, acel * dt);
    if (d < 1e-3) return d;
    dx /= d;
    dz /= d;
    // Un auto parado en el medio: por la punta que quede más cerca.
    for (const b of this.autosDe(p)) {
      if (b.V > 1.6 || abs(b.x - p.x) > 12 || abs(b.z - p.z) > 12) continue;
      const rx = p.x - b.x,
        rz = p.z - b.z,
        a = rx * b.fx + rz * b.fz,
        l = -rx * b.fz + rz * b.fx,
        A = b.A + RADIO + AIRE + 0.12,
        W = b.W + RADIO + AIRE + 0.12,
        va = dx * b.fx + dz * b.fz,
        vl = -dx * b.fz + dz * b.fx;
      // ¿La recta hasta donde va (3 m como mucho) entra en la planta?
      let t0 = 0,
        t1 = min(3, d);
      for (const [q, w, H] of [[a, va, A], [l, vl, W]])
        if (abs(w) < 1e-6) {
          if (abs(q) > H) t1 = -1;
        } else {
          t0 = max(t0, (-sign(w) * H - q) / w);
          t1 = min(t1, (sign(w) * H - q) / w);
        }
      if (t0 >= t1 - 0.02) continue;
      // A lo largo de la cara que tiene delante, hacia la esquina que lo acerca más.
      const cara = abs(l) >= W - 0.03 ? 1 : 0; // 1: al costado del auto, camina a lo largo
      const sg = p.rodea && p.rodea.o === b.o ? p.rodea.sg : cara ? (abs(va) > 0.15 ? sign(va) : a > 0 ? 1 : -1) : abs(vl) > 0.15 ? sign(vl) : l > 0 ? 1 : -1;
      p.rodea = { o: b.o, sg, t: this.reloj + 1.5 };
      dx = cara ? b.fx * sg : -b.fz * sg;
      dz = cara ? b.fz * sg : b.fx * sg;
      break;
    }
    if (p.rodea && p.rodea.t < this.reloj) p.rodea = null;
    const paso = min(p.v * dt, d);
    p.x += dx * paso;
    p.z += dz * paso;
    if (p.v > 0.1) this.girar(p, atan2(dx, -dz), dt, 5 + 2 * p.v);
    return d;
  }
  caminar(p, dt, viene) {
    const { lado: l, dir } = p,
      { e, s } = l;
    // Recién se movió del lugar que tenía: cuenta lo que no avanza.
    this.trabarse(p, dt);
    // Un auto que se le viene de lejos: se para a mirarlo.
    const vmax = viene ? 0 : p.ritmo;
    if (p.camino.length) {
      const [x, z] = p.camino[0];
      if (this.ir(p, x, z, vmax, dt) < 0.35) {
        p.camino.shift();
        if (!p.camino.length && p.cruce) this.pedir(p);
      } else if (p.quieto > 1.6) this.atascado(p);
      return;
    }
    const t = (p.x - e.ax) * e.ux + (p.z - e.az) * e.uz,
      o = s * (-(p.x - e.ax) * e.uz + (p.z - e.az) * e.ux) - e.w / 2;
    // Qué carril conviene se piensa cuatro veces por segundo: 50 caminando y mirando 4 tramos por cuadro era lo más caro.
    if (p.piensa > this.reloj && p.quieto < 1.6) return this.avanzar(p, t, o, vmax, dt);
    p.piensa = this.reloj + 0.2 + 0.1 * this.random();
    const n = dir > 0 ? e.b : e.a,
      h = s * dir, // la vereda a la derecha (1) o a la izquierda
      q = this.esquina(n, e, h),
      fin = q ? max(q.s, 0.5) : 1.5,
      falta = (dir > 0 ? e.len - t : t) - fin;
    if (falta < 0.45) return this.elegir(p, n, q);
    // El carril libre que sirve por más tramos, sin atravesar uno ocupado para llegar.
    const i = floor(t / PASO),
      aqui = this.carriles(l, i);
    let yo = 0;
    for (let c = 1; c < 5; c++) if (abs(CARRILES[c] - o) < abs(CARRILES[yo] - o)) yo = c;
    let mejor = -1, // con el tramo siguiente libre: si no, media vuelta acá
      nota = -1;
    for (let c = 0; c < 5; c++) {
      let k = 0;
      for (let m = 0; m < 4; m++) {
        const bits = this.carriles(l, i + m * dir);
        if ((dir > 0 ? e.len - (i + m) * PASO : (i - m) * PASO) < fin + 0.6) {
          k += 4 - m;
          break;
        }
        if (!(bits & (1 << c))) break;
        k++;
      }
      let paso = 0;
      for (let b = min(c, yo) + 1; b < max(c, yo); b++) if (!(aqui & (1 << b))) paso = 1;
      const v = k * 3 - abs(c - p.quiere) * 0.8 - abs(c - yo) * 0.5 - paso * 30;
      if (k > 1 && v > nota) [mejor, nota] = [c, v];
    }
    if (mejor < 0 || p.quieto > 1.6) return this.atascado(p);
    p.carril = mejor;
    this.avanzar(p, t, o, vmax, dt);
  }
  // Por el carril elegido; si tiene que cambiar, primero de costado.
  avanzar(p, t, o, v, dt) {
    const a = CARRILES[p.carril];
    punto(p.lado.e, p.lado.s, t + p.dir * (abs(a - o) > 0.3 ? 0.55 : 1.4), a, PT);
    this.ir(p, PT[0], PT[1], v, dt);
  }
  trabarse(p, dt) {
    if (hypot(p.x - p.cx, p.z - p.cz) > 0.35) {
      p.cx = p.x;
      p.cz = p.z;
      p.quieto = 0;
    } else if (p.v > 0.12) p.quieto += dt;
  }
  // No se puede seguir: media vuelta. Si tampoco, se queda y se va cuando no lo miran.
  atascado(p) {
    p.quieto = p.piensa = 0;
    p.trabado++;
    p.camino.length = 0;
    p.cruce = null;
    p.dir = -p.dir;
    p.quiere = 4 - p.quiere;
    p.rumbo = wrap(p.rumbo + PI);
    if (p.calle && p.lado) {
      // Rodeando un auto quedó en la calle: ahí no se queda.
      p.e = "vuelve";
      p.reclama = false;
      p.hasta = this.reloj + 9;
    } else if (p.trabado > 2) {
      p.e = "parado";
      p.tipo = "quieto";
      p.pose = POSE.celular;
      p.hq = p.h;
      p.hasta = this.reloj + 20;
    }
  }
  // ¿Se puede caminar por la vereda del lado s de e saliendo de n?
  sigue(e, s, n, desde) {
    const l = this.lado(e, s);
    for (let k = 0; k < 3; k++) {
      const t = max(0, desde) + 1.5 + k * PASO;
      if (t > e.len) return k > 0;
      if (!this.carriles(l, floor((e.a === n ? t : e.len - t) / PASO))) return false;
    }
    return true;
  }
  // En la esquina: doblar, cruzar o volver, lo que más lo acerque a su rumbo.
  elegir(p, n, q) {
    const { lado: l, dir } = p,
      e = l.e,
      h = l.s * dir,
      rx = sin(p.rumbo),
      rz = -cos(p.rumbo);
    p.trabado = max(0, p.trabado - 1);
    p.piensa = 0;
    let mejor = null;
    const opcion = (o, costo) => {
      // El camino hasta ahí, sin pisar otra calzada (esquinas de varias calles, manos separadas).
      let x = p.x,
        z = p.z;
      for (const [cx, cz] of o.camino) {
        const k = max(1, Math.ceil(hypot(cx - x, cz - z) / 1.2));
        for (let i = 1; i <= k; i++) if (this.enCalzada(x + ((cx - x) * i) / k, z + ((cz - z) * i) / k, 0.1)) return;
        x = cx;
        z = cz;
      }
      const v = (o.e.ux * o.dir * rx + o.e.uz * o.dir * rz) - costo + this.random() * 0.5;
      if (!mejor || v > mejor.v) mejor = Object.assign(o, { v });
    };
    const sale = (o) => (o.a === n ? 1 : -1);
    if (q && this.sigue(q.f, h * q.dir, n, q.sf)) opcion({ e: q.f, dir: q.dir, s: h * q.dir, camino: [[q.x, q.z]] }, 0);
    // Cruzar X, de la vereda s a la otra; después, derecho por X o por la calle que sigue. m: con qué mano camina el que
    // llega a n por la vereda de enfrente.
    const cruzar = (X, s, antes) => {
      const c = this.cruce(n, X);
      if (!c) return;
      const d = sale(X),
        t = d > 0 ? c.d : X.len - c.d,
        ancho = X.w + 2 * c.o;
      if (c.luz && ancho / 1.6 > CYCLE / 2 - 2.5) return;
      if (!this.sigue(X, -s, n, c.d - 1)) return;
      const a = punto(X, s, t, c.o),
        b = punto(X, -s, t, c.o),
        cruce = { ...c, a, b, s, t, ancho };
      const g = this.esquina(n, X, s * d);
      if (g && g.f !== e && this.sigue(g.f, s * d * g.dir, n, g.sf)) opcion({ e: g.f, dir: g.dir, s: s * d * g.dir, camino: [...antes, a], cruce, luego: [[g.x, g.z]] }, 0.25);
      opcion({ e: X, dir: d, s: -s, camino: [...antes, a], cruce, luego: [] }, 0.35);
    };
    if (n.edges.length > 2) {
      cruzar(e, l.s, []);
      if (q) cruzar(q.f, h * q.dir, [[q.x, q.z]]);
    }
    if (!mejor) return this.atascado(p);
    p.camino = mejor.camino;
    p.cruce = mejor.cruce || null;
    p.luego = mejor.luego;
    if (p.cruce) p.despues = { lado: this.lado(mejor.e, mejor.s), dir: mejor.dir };
    else {
      p.lado = this.lado(mejor.e, mejor.s);
      p.dir = mejor.dir;
    }
    this.preferir(p, mejor.s * mejor.dir);
    // Cada tanto cambia de idea.
    if (this.random() < 0.25) p.rumbo = wrap(p.rumbo + this.entre(-1.6, 1.6));
  }
  preferir(p, h) {
    p.quiere = h > 0 ? 3 + (p.id % 2) : p.id % 2;
  }
  // Llegó al cordón.
  pedir(p) {
    p.e = "espera";
    p.desde = this.reloj;
    p.v *= 0.5;
  }
  esperar(p, dt) {
    const c = p.cruce;
    p.v = max(0, p.v - 5 * dt);
    this.girar(p, atan2(c.b[0] - c.a[0], -(c.b[1] - c.a[1])), dt, 4);
    const T = c.ancho / (c.luz ? min(1.75, p.ritmo * 1.2) : p.ritmo);
    p.ritmoCruce = c.ancho / T;
    if (this.puede(p, c, T)) {
      p.e = "cruza";
      p.pose = POSE.nada;
      p.enRojo = !!c.luz && !this.rojo(c.luz);
      p.rodea = null;
      return;
    }
    // Mira para el lado de donde vienen.
    if (p.alerta <= 0) {
      p.alerta = 1.2;
      const k = floor(this.reloj / 1.6 + p.id) % 2 ? 1 : -1;
      p.ax = p.x + c.e.ux * 20 * k;
      p.az = p.z + c.e.uz * 20 * k;
    }
    if (this.reloj - p.desde > (c.luz ? 45 : 22)) {
      // Se cansó: sigue por esta vereda.
      const d = c.e.a === c.n ? 1 : -1;
      p.lado = this.lado(c.e, c.s);
      p.dir = d;
      p.cruce = null;
      p.piensa = 0;
      p.e = "camina";
      p.quieto = 0;
      this.preferir(p, c.s * d);
    }
  }
  puede(p, c, T) {
    if (c.luz) {
      const r = this.rojo(c.luz);
      if (r > T + 0.8) return this.despejado(c, T, 0.4, true);
      if (r || !p.apuro) return false;
      return this.despejado(c, T, 3, false);
    }
    return this.despejado(c, T, 1.5, false);
  }
  // Nadie llega a la franja del cruce antes de T + aire. luz: los de esa calle tienen rojo (cuentan sólo los que ya no paran).
  despejado(c, T, aire, luz) {
    const mx = (c.a[0] + c.b[0]) / 2,
      mz = (c.a[1] + c.b[1]) / 2,
      medio = c.ancho / 2 + 1;
    for (const b of this.barridos) {
      const dx = mx - b.x,
        dz = mz - b.z,
        d = hypot(dx, dz);
      if (d < 3 + b.A) {
        if (b.V > 0.3 || d < 1.5 + b.W) return false;
        continue;
      }
      if (d > 90) continue;
      const r = b.ajeno?.route;
      if (r) {
        // Del tránsito se sabe por dónde va.
        const k = r[0]?.e === c.e ? 0 : r[1]?.e === c.e ? 1 : r[2]?.e === c.e ? 2 : -1;
        if (k < 0) continue;
        if (!k && dx * b.ux + dz * b.uz < 0) continue;
        if (b.V < 0.5) {
          // Parado en la línea para doblar hacia acá: con el verde sale.
          if (k && !luz && d < 14) return false;
          continue;
        }
        if (luz && !k && b.V < 9 && d - b.A > (b.V * b.V) / 6 + 2) continue;
        if ((d - b.A - 1) / max(b.V, 4) < T + aire) return false;
      } else {
        if (b.V < 0.5) continue;
        const rel = dx * b.ux + dz * b.uz,
          lat = abs(-dx * b.uz + dz * b.ux);
        if (rel < 0 || lat > medio + 2 + rel * 0.25) continue;
        if ((rel - b.A - 1) / b.V < T + aire) return false;
      }
    }
    return true;
  }
  cruzar(p, dt) {
    const c = p.cruce,
      falta = hypot(c.b[0] - p.x, c.b[1] - p.z);
    let v = p.ritmoCruce || p.ritmo;
    if (c.luz) {
      const r = this.rojo(c.luz);
      if (r < falta / v + 0.5) v = 2.6;
    } else if (p.enRojo) v = 2.2;
    this.trabarse(p, dt);
    if (this.ir(p, c.b[0], c.b[1], v, dt, 5) < 0.4 || p.quieto > 6) {
      p.piensa = 0;
      p.e = "camina";
      p.cruce = null;
      p.lado = p.despues.lado;
      p.dir = p.despues.dir;
      p.camino = p.luego || [];
      p.quieto = 0;
    }
  }

  // ---------------------------------------------------------------- el auto que viene
  // El auto que peor lo complica: { b, tca: s hasta que llega, lat: dónde queda respecto de su camino, m: medio ancho a dejar
  // libre, huir }. En la vereda sólo importan el propio y los que se salieron de la calle.
  amenaza(p) {
    let peor = null;
    for (const b of this.autosDe(p)) {
      if (b.V < 1.2) continue;
      if (b.ajeno && p.e !== "cruza" && p.e !== "huye" && p.e !== "vuelve" && b.ajeno.state === "drive") continue;
      const rx = p.x - b.x,
        rz = p.z - b.z,
        a = rx * b.ux + rz * b.uz;
      if (a < -b.ha - 0.3 || a > 12 + b.V * 2.8) continue;
      const lat = -rx * b.uz + rz * b.ux - clamp(0.5 * b.k * a * abs(a), -7, 7),
        m = b.hp + RADIO + 0.42 + 0.012 * max(0, a);
      if (abs(lat) > m + 0.35) continue;
      const tca = max(0, a - b.ha) / b.V;
      if (tca > 2.6) continue;
      // El del tránsito que va a frenar o a doblar antes no es una amenaza.
      if (b.ajeno?.state === "drive" && tca > 0.8) continue;
      const propio = b === this.auto,
        plazo = propio && this.arriba ? 1.9 : 1.15 + (1 - p.temple) * 0.25;
      if (!peor || tca < peor.tca) peor = { b, tca, lat, a, m, huir: abs(lat) < m && tca < plazo };
    }
    return peor;
  }
  huir(p, { b, tca, lat, m }, dt) {
    if (p.e !== "huye") {
      p.antes = p.e;
      p.e = "huye";
      p.lateral = 0;
      p.pose = POSE.nada;
      this.events.push({ t: "susto", x: p.x, z: p.z, id: p.id, propio: b === this.auto });
    }
    p.calma = 0;
    // De qué lado: el más corto que no tenga una pared; se mantiene salvo que el auto haya cambiado de rumbo.
    if (!p.lateral || p.dequien !== b.o || (lat * p.lateral < -0.45 && this.random() < 0.3)) {
      p.dequien = b.o;
      let mejor = Infinity;
      for (const s of [-1, 1]) {
        const largo = max(0, m + 0.25 - lat * s),
          x = p.x - b.uz * s * largo,
          z = p.z + b.ux * s * largo;
        let costo = largo + (this.random() < 0.5 ? 0.05 : 0),
          salta = false;
        for (const o of this.solidos(p.x, p.z)) {
          const largoO = hypot(o[2] - o[0], o[3] - o[1]);
          if (largoO < 0.6) continue; // un poste se rodea
          if (segments(p.x, p.z, x, z, o[0], o[1], o[2], o[3]).d < o[4] + RADIO * 0.8) {
            if (o[5]) {
              salta = true;
              costo += 1.2;
            } else costo += 12;
          }
        }
        if (costo < mejor) {
          mejor = costo;
          p.lateral = s;
          p.porArriba = salta;
        }
      }
    }
    const largo = max(0, m + 0.25 - lat * p.lateral);
    // Un sprint llega a 6,4 m/s; si en el último medio segundo no alcanza (el que maneja lo busca), se tira más rápido que
    // eso: mejor una zambullida de más que el corrimiento seco de `fuera`.
    p.ligero = clamp(largo / max(0.06, tca - 0.16), 2.4, tca < 0.55 ? 14 : 6.4);
    p.nx = -b.uz * p.lateral;
    p.nz = b.ux * p.lateral;
    if ((p.porArriba || p.ligero > 5) && !p.saltoT) {
      p.saltoT = 0.0001;
      p.alto0 = p.porArriba ? 0.95 : 0.3;
    }
    p.pose = p.ligero > 3.6 ? POSE.salto : POSE.nada;
    this.correr(p, dt);
  }
  correr(p, dt) {
    if (p.calma > 0) p.ligero = max(0, p.ligero - 14 * dt);
    p.v += clamp(p.ligero - p.v, -20 * dt, (p.ligero > 6.4 ? 90 : 28) * dt);
    p.x += p.nx * p.v * dt;
    p.z += p.nz * p.v * dt;
    if (p.v > 0.5) this.girar(p, atan2(p.nx, -p.nz), dt, 14);
  }
  // Pasó el peligro.
  zafo(p) {
    p.pose = POSE.nada;
    p.rodea = null;
    p.trabado = 0;
    p.quieto = 0;
    if (p.antes === "cruza" && p.cruce) {
      // Sigue hasta la vereda que tenga más cerca.
      const c = p.cruce;
      if (hypot(p.x - c.a[0], p.z - c.a[1]) < 0.7 * hypot(p.x - c.b[0], p.z - c.b[1])) {
        const d = c.e.a === c.n ? 1 : -1;
        p.cruce = { ...c, b: c.a, a: c.b };
        p.despues = { lado: this.lado(c.e, c.s), dir: d };
        p.luego = [];
      }
      p.e = "cruza";
      p.ritmoCruce = 2.4;
      this.events.push({ t: "queja", x: p.x, z: p.z, id: p.id });
      return;
    }
    // Primero a la vereda, después el reclamo.
    p.reclama = p.temple > 0.25;
    p.e = "vuelve";
    p.hasta = this.reloj + 9;
  }
  quejar(p, o) {
    if (p.e !== "camina" && p.e !== "parado" && p.e !== "vuelve") return;
    p.camino.length = 0;
    p.cruce = null;
    p.e = "queja";
    p.pose = POSE.queja;
    p.v = 0;
    p.hasta = this.reloj + this.entre(1.8, 3.4);
    if (o) this.events.push({ t: "queja", x: p.x, z: p.z, id: p.id });
  }
  // Vuelve a lo suyo por la vereda que tenía.
  seguir(p) {
    p.pose = POSE.nada;
    p.quieto = 0;
    if (p.ring) {
      p.e = "plaza";
      p.meta = this.adentro(p.ring, [p.x, p.z]);
      return;
    }
    p.piensa = 0;
      p.e = "camina";
    p.camino.length = 0;
    p.cruce = null;
    this.preferir(p, p.lado.s * p.dir);
  }
  volver(p, dt) {
    // Con el auto todavía encima, espera.
    const a = this.auto,
      cerca = a && hypot(a.x - p.x, a.z - p.z);
    if (p.oculto && cerca < 7 && a.V < 9) {
      p.v = 0;
      p.hasta = this.reloj + 9;
      return;
    }
    if (p.ring) {
      p.oculto = false;
      return p.reclama ? this.quejar(p, a.o) : this.seguir(p);
    }
    const { e, s } = p.lado;
    let t = clamp((p.x - e.ax) * e.ux + (p.z - e.az) * e.uz, 0.8, e.len - 0.8),
      x,
      z;
    if (!p.meta2 || p.meta2.t < this.reloj) {
      // El lugar libre más cercano de su vereda.
      let best = Infinity;
      for (let k = 0; k < 14; k++) {
        const tt = t + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * PASO,
          bits = tt < 0 || tt > e.len ? 0 : this.carriles(p.lado, floor(tt / PASO));
        if (!bits) continue;
        for (let c = 0; c < 5; c++) {
          if (!(bits & (1 << c))) continue;
          const [px, pz] = punto(e, s, tt, CARRILES[c]),
            d = hypot(px - p.x, pz - p.z);
          if (d < best) {
            best = d;
            p.meta2 = { x: px, z: pz, t: this.reloj + 1 };
          }
        }
        if (best < Infinity && k > 3) break;
      }
      if (best === Infinity) {
        const [px, pz] = punto(e, s, t, 1.95);
        p.meta2 = { x: px, z: pz, t: this.reloj + 1 };
      }
    }
    ({ x, z } = p.meta2);
    this.trabarse(p, dt);
    if (this.ir(p, x, z, 2.4, dt, 6) < 0.3 || this.reloj > p.hasta || p.quieto > 2.5) {
      if (this.reloj > p.hasta) p.fin = true; // no encontró por dónde: se va cuando no lo miran
      p.oculto = false;
      p.meta2 = null;
      if (p.reclama) this.quejar(p, a.o);
      else this.seguir(p);
    }
  }
  // Entre ellos, sin empujarse.
  separar(dt) {
    const L = this.list,
      n = L.length;
    for (let i = 0; i < n; i++) {
      const a = L[i];
      for (let j = i + 1; j < n; j++) {
        const b = L[j],
          dx = b.x - a.x,
          dz = b.z - a.z;
        if (dx > 0.62 || dx < -0.62 || dz > 0.62 || dz < -0.62) continue;
        const d = hypot(dx, dz) || 0.01;
        if (d > 0.62) continue;
        const k = min(0.62 - d, 1.4 * dt) / d,
          fa = a.e === "parado" ? 0.1 : 1,
          fb = b.e === "parado" ? 0.1 : 1;
        // Cada uno se corre también a su derecha: así no se quedan de frente.
        if (a.con === b || b.con === a) continue;
        const ka = k * fa * 0.7 * (a.v > 0.2),
          kb = k * fb * 0.7 * (b.v > 0.2);
        a.x -= dx * k * fa + dz * ka;
        a.z -= dz * k * fa - dx * ka;
        b.x += dx * k * fb + dz * kb;
        b.z += dz * k * fb - dx * kb;
      }
    }
  }
  // Fuera de postes, árboles y paredes.
  chocar(p) {
    for (let v = 0; v < 2; v++) {
      let toco = false;
      for (const o of this.solidos(p.x, p.z)) {
        const r = o[4] + RADIO * 0.8;
        if (p.x < min(o[0], o[2]) - r || p.x > max(o[0], o[2]) + r || p.z < min(o[1], o[3]) - r || p.z > max(o[1], o[3]) + r) continue;
        if (o[5] && p.alto > 0.3) continue; // por arriba del capó
        const q = segments(p.x, p.z, p.x, p.z, o[0], o[1], o[2], o[3]);
        if (q.d >= r) continue;
        toco = true;
        let nx = (p.x - q.qx) / (q.d || 1),
          nz = (p.z - q.qz) / (q.d || 1);
        if (q.d < 1e-3) (nx = -sin(p.h)), (nz = cos(p.h));
        const k = r - q.d + 0.002;
        // Empuja afuera y un poco de costado, para no quedar de frente a un poste.
        p.x += nx * k - nz * k * 0.6;
        p.z += nz * k + nx * k * 0.6;
      }
      if (!toco) break;
    }
  }
  libre(p, x, z) {
    for (const o of this.solidos(x, z)) if (!o[5] && hypot(o[2] - o[0], o[3] - o[1]) > 0.6 && segments(p.x, p.z, x, z, o[0], o[1], o[2], o[3]).d < o[4] + 0.12) return false;
    return true;
  }
  /**
   * Lo último del cuadro: nadie adentro de lo que un auto ocupa ni de lo que va a barrer hasta el cuadro que viene. De
   * costado respecto de su marcha; casi parado, por la cara más cercana. Si hay una pared de los dos lados, igual.
   */
  fuera(p, dt) {
    const autos = this.autosDe(p);
    for (let v = 0; v < 3; v++) {
      let toco = false;
      for (const b of autos) {
        const rx = p.x - b.x,
          rz = p.z - b.z;
        if (abs(rx) + abs(rz) > 16 + b.V * 0.4) continue;
        const a = rx * b.ux + rz * b.uz,
          l = -rx * b.uz + rz * b.ux,
          c = RADIO + AIRE,
          H = b.hp + c,
          va = b.V * (0.12 + dt);
        if (abs(l) >= H || a <= -b.ha - c || a >= b.ha + c + va) continue;
        toco = true;
        const e = 1e-3;
        let na = a,
          nl = l;
        if (b.V < 2 && min(a + b.ha + c, b.ha + c + va - a) < H - abs(l)) na = a + b.ha + c < b.ha + c + va - a ? -b.ha - c - e : b.ha + c + va + e;
        else {
          let s = p.e === "huye" && p.dequien === b.o && l * p.lateral > -0.5 ? p.lateral : l > 0 ? 1 : -1;
          const en = (s) => [b.x + b.ux * a - b.uz * s * (H + e), b.z + b.uz * a + b.ux * s * (H + e)];
          if (!p.oculto && !this.libre(p, ...en(s))) {
            // Cruzar por delante sólo si el auto todavía no está encima.
            if (a > b.ha + c && this.libre(p, ...en(-s))) s = -s;
            else p.oculto = true;
          }
          nl = s * (H + e);
        }
        const x = b.x + b.ux * na - b.uz * nl,
          z = b.z + b.uz * na + b.ux * nl;
        this.tiron = max(this.tiron, hypot(x - p.x, z - p.z));
        p.x = x;
        p.z = z;
        if (b.V > 1.5 && p.e !== "huye" && p.e !== "cruza") {
          p.antes = p.e;
          p.e = "huye";
          p.lateral = sign(nl);
          p.dequien = b.o;
          p.nx = -b.uz * p.lateral;
          p.nz = b.ux * p.lateral;
          p.ligero = 1.5;
          p.calma = 0;
          this.events.push({ t: "susto", x, z, id: p.id, propio: b === this.auto });
        } else if (p.oculto && p.e !== "huye" && p.e !== "vuelve" && p.e !== "cruza") {
          p.antes = p.e;
          this.zafo(p);
        }
      }
      if (!toco) break;
    }
  }
  // Altura del piso, salto y fase del paso.
  apoyar(p, dt) {
    const mx = p.x - (p.px ?? p.x),
      mz = p.z - (p.pz ?? p.z),
      andado = hypot(mx, mz);
    p.px = p.x;
    p.pz = p.z;
    p.yq -= andado;
    // El piso se mira cada 30 cm y para adelante: con el de atrás, en una subida los pies iban 9 cm adentro del suelo. Parado, cada dos segundos
    // (la celda del mapa puede terminar de armarse después).
    if (p.yq <= 0 || (andado < 1e-4 && this.reloj > (p.yt ?? 0))) {
      const u = andado > 1e-4 ? 0.3 / andado : 0,
        aca = this.piso(p.x, p.z),
        alla = u ? this.piso(p.x + mx * u, p.z + mz * u) : aca;
      p.yq = 0.3;
      p.yt = this.reloj + 2;
      p.piso0 = aca;
      p.sube = abs(alla - aca) < 0.11 ? alla - aca : 0; // más que eso es el cordón: un escalón
      p.calle = !!this.enCalzada(p.x, p.z);
      if (andado > 1.2) p.y = aca;
    }
    p.piso = p.piso0 + p.sube * (1 - max(0, p.yq) / 0.3);
    p.y += (p.piso - p.y) * min(1, dt * 14);
    if (p.saltoT) {
      p.saltoT += dt;
      const u = p.saltoT / (p.alto0 > 0.6 ? 0.7 : p.alto0 > 0.1 ? 0.42 : 0.2);
      p.alto = u < 1 ? 4 * p.alto0 * u * (1 - u) : 0;
      if (u >= 1) p.saltoT = p.alto0 = 0;
    }
    // Un ciclo cada dos pasos, con lo que de verdad avanzó: si lo empujan o lo frena un poste, los pies no siguen de largo.
    const va = andado > 0.6 ? p.v : max(0, mx * sin(p.h) - mz * cos(p.h)) / dt;
    p.va = (p.va ?? 0) + (min(va, p.v * 1.4 + 0.3) - (p.va ?? 0)) * min(1, dt * 12);
    if (p.va < 0.02) p.va = 0;
    const k = p.ropa.talla * p.ropa.ancho; // de atrás para adelante la figura está estirada así
    p.fase = (p.fase + (2 * PI * p.va * dt) / (zancada(p.va / k) * k)) % (2 * PI);
  }
}
// La silla tirada: girada de costado sobre su pata (gente-dibujo.js la dibuja con esto).
function volcada(m, M, o, sx, sy) {
  const a = (m.caida || 0) * (PI / 2),
    s = sin(m.h),
    c = cos(m.h),
    k = cos(a),
    q = sin(a);
  // Columnas: derecha, arriba y atrás de la silla, giradas alrededor de su eje de adelante a atrás.
  (M[o] = c * k * sx), (M[o + 1] = -q * sx), (M[o + 2] = s * k * sx);
  (M[o + 4] = c * q * sy), (M[o + 5] = k * sy), (M[o + 6] = s * q * sy);
  (M[o + 8] = -s * sx), (M[o + 9] = 0), (M[o + 10] = c * sx);
  M[o + 13] += 0.25 * q;
}
const cercano = (bits, c) => {
  for (let d = 0; d < 5; d++) {
    if (bits & (1 << (c + d))) return c + d;
    if (c - d >= 0 && bits & (1 << (c - d))) return c - d;
  }
  return 0;
};
