// Cronómetro de los autódromos: vuelta, parciales, vuelta anulada por cortar camino y el auto fantasma de la mejor vuelta.
// Sin navegador ni three. Todo se mide en metros del archivo de la pista (public/autodromos/*.json) y no del mundo del
// juego, que cambia de origen y apenas de escala según desde dónde se cargó: así una marca vale siempre.
//
// No hay que elegir circuito: cada trazado del autódromo cuenta su propia vuelta a la vez y se muestra el que se viene
// siguiendo. La marca es por auto y circuito, y guarda con qué puesta a punto se hizo.
export const MUESTRA = 0.5; // s entre puntos del fantasma
const TIERRA = 40075017,
  AFUERA = 0.9, // m que el centro pasa el borde: con eso las cuatro ruedas están afuera
  GANADO = 6, // m ganados afuera de la pista que anulan la vuelta
  PERDIDO = 45; // m del asfalto a los que se deja de seguir la vuelta

/** 83.456 → "1:23,456" */
export function tiempo(t, decimales = 3) {
  if (!Number.isFinite(t)) return "–";
  const e = 10 ** decimales,
    n = Math.round(Math.abs(t) * e),
    s = Math.floor(n / e),
    m = Math.floor(s / 60);
  return (t < 0 ? "−" : "") + m + ":" + String(s % 60).padStart(2, "0") + (decimales ? "," + String(n % e).padStart(decimales, "0") : "");
}
/** 0.32 → "+0,32" */
export const diferencia = (d) => (d < 0 ? "−" : "+") + Math.abs(d).toFixed(2).replace(".", ",");

// ---------- El fantasma: [[x, z, h]…] cada MUESTRA segundos, en cm y centésimas de radián, como diferencias ----------
export function guardarTrazo(puntos) {
  let x = 0,
    z = 0,
    h = 0;
  return puntos.map(([a, b, c]) => {
    const X = Math.round(a * 100),
      Z = Math.round(b * 100),
      H = Math.round(c * 100),
      d = [X - x, Z - z, H - h].map((v) => v.toString(36)).join(",");
    (x = X), (z = Z), (h = H);
    return d;
  }).join(";");
}
export function leerTrazo(texto) {
  let x = 0,
    z = 0,
    h = 0;
  return String(texto).split(";").map((q) => {
    const [a, b, c] = q.split(",").map((v) => parseInt(v, 36));
    return [(x += a) / 100, (z += b) / 100, (h += c) / 100];
  });
}
/** Dónde iba a los t segundos (Catmull-Rom entre las muestras), o null fuera de la vuelta. */
export function enTrazo(puntos, t) {
  const u = t / MUESTRA,
    k = Math.floor(u),
    n = puntos.length;
  if (!(u >= 0) || u > n - 1) return null;
  const f = u - k,
    P = (i) => {
      if (i >= 0 && i < n) return puntos[i];
      const [a, b] = i < 0 ? [puntos[0], puntos[1]] : [puntos[n - 1], puntos[n - 2]];
      return [2 * a[0] - b[0], 2 * a[1] - b[1], a[2]];
    },
    [a, b, c, d] = [P(k - 1), P(k), P(k + 1), P(k + 2)],
    en = (i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f ** 3);
  return { x: en(0), z: en(1), h: b[2] + (c[2] - b[2]) * f };
}

// Un trazado: dónde cae un punto a lo largo de la vuelta y a cuánto del eje.
class Circuito {
  constructor(datos, c) {
    Object.assign(this, { id: c.id, nombre: c.nombre, nota: c.nota, clave: datos.id + "-" + c.id });
    this.eje = c.eje;
    this.s = [0];
    for (let k = 1; k < c.eje.length; k++) this.s.push(this.s[k - 1] + Math.hypot(c.eje[k][0] - c.eje[k - 1][0], c.eje[k][1] - c.eje[k - 1][1]));
    this.L = this.s.at(-1);
    this.controles = c.parciales;
    // El ancho está en las pistas que se dibujan: el de la más cercana a cada punto del eje.
    const puntos = datos.pistas.filter((q) => q.tipo === "pista").flatMap((q) => q.eje);
    this.medio = c.eje.map((p) => {
      let d = Infinity,
        w = datos.ancho.metros;
      for (const q of puntos) {
        const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
        if (e < d) (d = e), (w = q[2]);
      }
      return w / 2;
    });
  }
  /** cerca, tramo: sólo a menos de `tramo` metros de vuelta desde `cerca`. Devuelve { s, d, o, medio, tx, tz } (o: + a la derecha). */
  ubicar(x, z, cerca = null, tramo = 60) {
    let best = null;
    const { eje, s, L } = this,
      n = eje.length - 1;
    let k = 1,
      falta = Infinity; // metros de vuelta que quedan por mirar
    if (cerca !== null && 2 * tramo < L) {
      const desde = (cerca - tramo + L) % L;
      let a = 1,
        b = n;
      while (a < b) {
        const m = (a + b) >> 1;
        if (s[m] <= desde) a = m + 1;
        else b = m;
      }
      k = a;
      falta = 2 * tramo + desde - s[k - 1];
    }
    for (let i = 0; i < n && falta > 0; i++, k = (k % n) + 1) {
      falta -= s[k] - s[k - 1];
      const [ax, az] = eje[k - 1],
        ex = eje[k][0] - ax,
        ez = eje[k][1] - az,
        l = s[k] - s[k - 1] || 1e-9,
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l))),
        dx = x - ax - ex * t,
        dz = z - az - ez * t,
        d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { d, s: s[k - 1] + l * t, o: dz * ex - dx * ez > 0 ? d : -d, medio: this.medio[k - 1] + (this.medio[k] - this.medio[k - 1]) * t, tx: ex / l, tz: ez / l };
    }
    return best;
  }
}

// La cuenta de un circuito: en qué punto de la vuelta va, si la vuelta vale y lo que se graba.
class Cuenta {
  constructor(circuito) {
    this.c = circuito;
    this.ultima = null;
    this.soltar();
  }
  soltar() {
    this.q = this.vuelta = this.fuera = null;
    this.seguido = this.atras = this.ajeno = 0;
  }
  empezar(t, p) {
    this.vuelta = { t, parciales: [], mal: null, trazo: [], proxima: 0, s: 0 };
    // La primera muestra, en la meta: el auto ya pasó `t` segundos.
    this.grabar(p, t);
  }
  // Muestras parejas de MUESTRA en MUESTRA aunque el cuadro caiga entre medio.
  grabar(p, dt) {
    const v = this.vuelta;
    while (v.proxima <= v.t + 1e-9) {
      const f = dt > 0 ? Math.min(1, (v.t - v.proxima) / dt) : 0;
      v.trazo.push([p.x - (p.x - p.x0) * f, p.z - (p.z - p.z0) * f, p.h - (p.h - p.h0) * f]);
      v.proxima += MUESTRA;
    }
  }
  /**
   * p: { x, z, h, x0, z0, h0, paso } del cuadro, en metros de la pista. Devuelve lo que pasó: "parcial", "vuelta",
   * "largada", "corte", "contramano", "boxes" (cruzó la meta fuera de la pista), "perdida" o null.
   */
  tick(dt, p) {
    const { L } = this.c,
      antes = this.q,
      q = this.c.ubicar(p.x, p.z, antes?.s ?? null, 25 + 3 * p.paso);
    if (!q || q.d > q.medio + PERDIDO) {
      const iba = this.vuelta && !this.vuelta.mal;
      this.soltar();
      return iba ? "perdida" : null;
    }
    this.q = q;
    const afuera = q.d > q.medio + AFUERA;
    if (!antes) return null;
    let ds = q.s - antes.s;
    if (ds < -L / 2) ds += L;
    else if (ds > L / 2) ds -= L;
    const v = this.vuelta;
    let paso = null;
    if (!afuera) this.seguido += Math.max(0, ds);
    // Afuera se compara lo que avanzó la vuelta con lo que anduvo el auto: por adentro de una curva se gana, por afuera no.
    if (afuera && !this.fuera) this.fuera = { ganado: 0 };
    if (this.fuera) {
      this.fuera.ganado += ds - p.paso;
      if (this.fuera.ganado > GANADO && v && !v.mal) (v.mal = "cortaste camino"), (paso = "corte");
      if (!afuera) this.fuera = null;
      else this.seguido = 0;
    }
    // Contramano: 25 m para atrás seguidos.
    this.atras = ds < -1e-6 ? this.atras - ds : ds > 1e-6 ? 0 : this.atras;
    if (this.atras > 25 && v && !v.mal) (v.mal = "ibas a contramano"), (paso = "contramano");
    if (v) {
      v.t += dt;
      this.grabar(p, dt);
      v.s += ds;
    }
    // La meta, para adelante y por la pista (por boxes no cuenta).
    const cruza = ds > 0 && antes.s > L / 2 && q.s < L / 2;
    if (!cruza) {
      if (ds < 0 && antes.s < L / 2 && q.s > L / 2 && v) return this.anular("ibas a contramano", "contramano") ?? paso;
      const control = this.c.controles[v?.parciales.length];
      if (v && control && v.s >= control && ds > 0) {
        v.parciales.push(v.t - (dt * Math.min(ds, v.s - control)) / ds);
        return paso ?? "parcial";
      }
      return paso;
    }
    if (afuera) {
      if (v) this.vuelta = null;
      return "boxes";
    }
    const resto = (dt * q.s) / ds; // lo que se anduvo pasada la meta
    let entera = false;
    if (v) {
      v.t -= resto;
      entera = !v.mal && v.parciales.length === this.c.controles.length && Math.abs(v.s - q.s - L) < 30;
      this.ultima = { t: v.t, parciales: v.parciales, mal: v.mal || (entera ? null : "incompleta"), trazo: v.trazo };
    }
    this.empezar(resto, { ...p, x0: p.x - (p.x - p.x0) * (resto / dt), z0: p.z - (p.z - p.z0) * (resto / dt), h0: p.h - (p.h - p.h0) * (resto / dt) });
    this.vuelta.s = q.s;
    return v ? "vuelta" : "largada";
  }
  anular(mal, evento) {
    if (!this.vuelta || this.vuelta.mal) return null;
    this.vuelta.mal = mal;
    return evento;
  }
}

export class Autodromo {
  /** tracks: los JSON (se pueden sumar después con `sumar`). storage: localStorage o algo igual; sin él, no se guarda. */
  constructor({ tracks = [], storage = null } = {}) {
    this.storage = storage;
    this.pistas = [];
    this.marcas = new Map();
    this.pista = this.activa = this.previo = null;
    for (const t of tracks) this.sumar(t);
  }
  sumar(datos) {
    if (this.pistas.some((p) => p.datos.id === datos.id)) return;
    const [lat, lon] = datos.origen;
    let R = 0;
    for (const q of datos.pistas) for (const p of q.eje) R = Math.max(R, Math.hypot(p[0], p[1]));
    this.pistas.push({ datos, lon, my: Math.asinh(Math.tan((lat * Math.PI) / 180)), C: TIERRA * Math.cos((lat * Math.PI) / 180), R: R + 150, cuentas: datos.circuitos.map((c) => new Cuenta(new Circuito(datos, c))) });
  }
  // Latitud y longitud → metros del archivo.
  #local(p, [lat, lon]) {
    return [((lon - p.lon) / 360) * p.C, ((p.my - Math.asinh(Math.tan((lat * Math.PI) / 180))) / (2 * Math.PI)) * p.C];
  }
  /** La mejor vuelta de `auto` en el circuito: { t, parciales, trazo, puesta, fecha } o null. */
  marca(clave, auto) {
    const k = "vuelta:" + clave + ":" + auto;
    if (!this.marcas.has(k)) {
      let m = null;
      try {
        const g = JSON.parse(this.storage?.getItem(k) ?? "null");
        if (g && g.t > 0 && Array.isArray(g.parciales) && g.parciales.every(Number.isFinite)) {
          m = { ...g, trazo: leerTrazo(g.trazo) };
          if (m.trazo.length < 2 || !m.trazo.flat().every(Number.isFinite)) m = null;
        }
      } catch {}
      this.marcas.set(k, m);
    }
    return this.marcas.get(k);
  }
  #guardar(clave, auto, m) {
    const k = "vuelta:" + clave + ":" + auto;
    this.marcas.set(k, m);
    try {
      this.storage?.setItem(k, JSON.stringify({ ...m, t: +m.t.toFixed(3), parciales: m.parciales.map((v) => +v.toFixed(3)), trazo: guardarTrazo(m.trazo) }));
    } catch {}
  }
  /** Borra la marca del auto actual en el circuito que se viene siguiendo. */
  borrar() {
    if (!this.activa) return;
    const k = "vuelta:" + this.activa.c.clave + ":" + this.auto;
    this.marcas.set(k, null);
    try {
      this.storage?.removeItem(k);
    } catch {}
  }
  #salir() {
    for (const c of this.pista?.cuentas || []) c.soltar();
    this.pista = this.activa = this.previo = null;
  }

  tick(dt, { p, world, say = () => {} }) {
    if (!(dt > 0) || !p || !world || !Number.isFinite(p.x + p.z + p.h)) return;
    const ll = world.ll(p.x, p.z),
      aca = this.pistas.find((q) => {
        const [x, z] = this.#local(q, ll);
        return Math.hypot(x, z) < q.R;
      });
    if (aca !== this.pista) {
      this.#salir();
      this.pista = aca || null;
      if (aca) say(aca.datos.nombre + " · Cruzá la meta y arranca el reloj", 3500);
    }
    if (!aca) return;
    const [x, z] = this.#local(aca, ll),
      a = this.previo,
      // El auto con el manejo de derrape anda distinto: sus marcas van aparte.
      auto = (p.spec?.name || "auto") + (p.drift ? "-derrape" : ""),
      // El mundo como corrimiento y escala de la pista, para devolver el fantasma.
      k = 1000 / (this.#local(aca, world.ll(p.x + 1000, p.z))[0] - x);
    this.lugar = { x: p.x - x * k, z: p.z - z * k, k };
    // El rumbo, sin saltos de vuelta entera.
    const h = a ? a.h + Math.atan2(Math.sin(p.h - a.h), Math.cos(p.h - a.h)) : p.h;
    const v = Math.hypot(p.vx || 0, p.vz || 0) / k,
      paso = a ? Math.hypot(x - a.x, z - a.z) : 0;
    this.previo = { x, z, h };
    this.auto = auto;
    this.puesta = p.spec?.tune ? { ...p.spec.tune } : null;
    // Otro auto, otra puesta a punto o movido de lugar (un viaje, la R): se empieza de nuevo.
    if (a && (paso > 3 + 2 * Math.min(v, 120) * dt || p.spec !== this.spec)) for (const c of aca.cuentas) c.soltar();
    this.spec = p.spec;
    if (!a) return;
    const cuadro = { x, z, h, x0: a.x, z0: a.z, h0: a.h, paso };
    const eventos = aca.cuentas.map((c) => [c, c.tick(dt, cuadro)]);
    // Se sigue el circuito en el que se está; en lo que comparten, el que ya se venía siguiendo.
    const vivos = aca.cuentas.filter((c) => c.q && !c.fuera);
    // Afuera de uno pero andando por otro (la curva 13 de Villicum, los mixtos del Gálvez): en ése, la vuelta no va.
    for (const c of aca.cuentas) {
      c.ajeno = c.fuera && vivos.length ? (c.ajeno || 0) + paso : 0;
      if (c.ajeno > 25) c.vuelta = null;
    }
    if (!this.activa || !vivos.includes(this.activa)) {
      const mejor = vivos.sort((m, n) => n.seguido - m.seguido)[0];
      if (mejor) this.activa = mejor;
      else if (!this.activa?.q) this.activa = null;
    }
    if (!this.activa && eventos.some(([, e]) => e === "perdida")) say("Vuelta anulada · Te fuiste de la pista", 2600);
    for (const [c, e] of eventos) {
      if (e === "vuelta") this.#termino(c, say);
      if (c !== this.activa) continue;
      const m = this.marca(c.c.clave, auto);
      if (e === "largada") say(c.c.nombre + (m ? " · A batir: " + tiempo(m.t) : " · Primera vuelta"), 2200);
      if (e === "corte") say("Vuelta anulada · Cortaste camino", 2600);
      if (e === "contramano") say("Vuelta anulada · Contramano", 2600);
      if (e === "parcial" && !c.vuelta.mal) {
        const n = c.vuelta.parciales.length - 1,
          t = c.vuelta.parciales[n];
        say("Parcial " + (n + 1) + " · " + tiempo(t) + (m ? " · " + diferencia(t - m.parciales[n]) : ""), 2400);
      }
    }
  }
  // Una vuelta cerrada: si es la mejor de este auto, queda guardada y es el fantasma de la próxima.
  #termino(c, say) {
    const u = c.ultima,
      m = this.marca(c.c.clave, this.auto),
      avisa = c === this.activa;
    if (u.mal) {
      if (avisa) say("Vuelta anulada · " + tiempo(u.t), 3000);
      return;
    }
    u.diferencia = m ? u.t - m.t : null;
    if (!m || u.t < m.t) {
      this.#guardar(c.c.clave, this.auto, { t: u.t, parciales: u.parciales, trazo: u.trazo, puesta: this.puesta, fecha: new Date().toISOString().slice(0, 10) });
      if (avisa) say(m ? `Mejor vuelta · ${tiempo(u.t)} · ${diferencia(u.t - m.t)}` : "Vuelta · " + tiempo(u.t), 4500);
    } else if (avisa) say(`Vuelta · ${tiempo(u.t)} · ${diferencia(u.t - m.t)}`, 4000);
    delete u.trazo;
  }

  /**
   * Para el tablero, o null fuera de un autódromo. estado: "afuera" (todavía no está en la pista), "salida" (falta cruzar
   * la meta), "vuelta" o "anulada" (con `motivo`). diferencia: contra la mejor vuelta en este punto del circuito.
   */
  get hud() {
    if (!this.pista) return null;
    const c = this.activa,
      v = c?.vuelta;
    const base = { autodromo: this.pista.datos.nombre, circuito: c?.c.nombre || null, estado: "afuera", tiempo: null, motivo: null, parciales: [], diferencia: null, mejor: null, puesta: null, ultima: null };
    if (!c) return base;
    const m = this.marca(c.c.clave, this.auto);
    Object.assign(base, { estado: v ? (v.mal ? "anulada" : "vuelta") : "salida", mejor: m?.t ?? null, puesta: m?.puesta ?? null, ultima: c.ultima && { t: c.ultima.t, mal: c.ultima.mal } });
    if (!v) return base;
    Object.assign(base, { tiempo: v.t, motivo: v.mal });
    base.parciales = v.parciales.map((t, n) => ({ t, diferencia: m ? t - m.parciales[n] : null }));
    if (m && !v.mal && c.q && !c.fuera) base.diferencia = v.t - this.#cuando(c.c, m, c.q.s, v.s);
    return base;
  }
  // A qué tiempo pasó la mejor vuelta por el metro s: las muestras ubicadas en la vuelta, una sola vez por marca.
  #cuando(c, m, s, andado) {
    if (!m.metros) {
      let cerca = 0;
      m.metros = m.trazo.map(([x, z], n) => (cerca = n ? c.ubicar(x, z, cerca, 90).s : 0));
      for (let n = 1; n < m.metros.length; n++) if (m.metros[n] < m.metros[n - 1]) m.metros[n] = m.metros[n - 1];
    }
    if (andado < 0) return 0;
    const M = m.metros;
    let a = 0,
      b = M.length;
    while (a < b) {
      const k = (a + b) >> 1;
      if (M[k] < s) a = k + 1;
      else b = k;
    }
    if (!a) return 0;
    const fin = a === M.length,
      s1 = fin ? c.L : M[a],
      t1 = fin ? m.t : a * MUESTRA,
      t0 = (a - 1) * MUESTRA;
    return t0 + (t1 - t0) * Math.max(0, Math.min(1, (s - M[a - 1]) / (s1 - M[a - 1] || 1)));
  }
  /** El auto de la mejor vuelta, en el mundo: { x, z, h } mientras corre la vuelta, o null. */
  get ghost() {
    const c = this.activa;
    if (!c?.vuelta) return null;
    const m = this.marca(c.c.clave, this.auto);
    // La última muestra queda a menos de medio segundo de la meta: ahí espera y desaparece.
    const g = m && c.vuelta.t <= m.t ? enTrazo(m.trazo, Math.min(c.vuelta.t, (m.trazo.length - 1) * MUESTRA)) : null;
    return g && { x: this.lugar.x + g.x * this.lugar.k, z: this.lugar.z + g.z * this.lugar.k, h: g.h };
  }
}
