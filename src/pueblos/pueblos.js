// El centro de cada pueblo: plaza, iglesia, municipalidad, estación, tanque de agua, portal del cementerio, noria de los silos y los
// frentes de escuelas, comisarías, hospitales, bomberos, clubes, bancos y terminales. Los datos salen de public/pueblos/
// (survey/pueblos-osm.py, © colaboradores de OpenStreetMap, ODbL). world.js crea un Pueblo por tesela: reserva los lotes antes de armar
// calles y casas, y la geometría se arma de a pasos cuando el auto se acerca. A lo sumo dos dibujos por celda de 256 m.
//
// Dos maneras de poner un edificio:
//  - entero (iglesia, municipalidad, estación, tanque): ocupa la planta de OSM o de la huella y saca la casa de ahí;
//  - frente (lo demás): la casa queda y se le pone lo que la hace reconocible sobre la pared que da a la calle.
import * as T from "three";
import { closest } from "../fisica/physics.js";
import { box } from "../fisica/collide.js";
import { remember } from "../mapa/lru.js";
import { regional, familia, pick } from "../barrios/regional.js";
import { Obra } from "./pueblos-kit.js";
import { iglesia, municipio, estacion, galpon, sismica, tanque, portal } from "./pueblos-edificios.js";
import { plaza, arboleda, adentro, medida } from "./pueblos-plaza.js";
import { frente } from "./pueblos-frentes.js";

export const TIPO = { iglesia: 1, culto: 2, municipio: 3, escuela: 4, comisaria: 5, hospital: 6, bomberos: 7, club: 8, terminal: 9, banco: 10, estacion: 11, tanque: 12 };
// Sin mirar todavía en el juego: frentes (letreros), casas sacadas de la plaza, portal del cementerio y norias.
// Apagado; `?pueblos=todo` lo prende. Cuando se apruebe, borrar esta clave.
const TODO = /[?&]pueblos=todo/.test(globalThis.location?.search || "");
const CELDA = 256,
  CERCA = 210, // m al borde de la celda: de ahí para adentro, el modelo completo
  LEJOS = 1300,
  LADO = 262144;
const RAD = Math.PI / 180;
export const semilla = (x, z) => (Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(z), 19349663)) >>> 0;

const archivos = new Map();
const bajar = (a, b) =>
  remember(archivos, a + "-" + b, () => fetch(`/pueblos/${a}-${b}.json`, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null), 8);

/** Lo de la tesela z14 (i, j), con un margen. at(fi, fj): de coordenadas z14 al mundo. */
export async function pueblosAt(i, j, at, leer = bajar) {
  const d = await leer(i >> 3, j >> 3);
  return d ? leerPueblos(d, i, j, at) : null;
}
export function leerPueblos(d, i, j, at, margen = 0.06) {
  const i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / LADO,
    P = (x, z) => at(i0 + x * k, j0 + z * k),
    cae = (x, z) => i0 + x * k > i - margen && i0 + x * k < i + 1 + margen && j0 + z * k > j - margen && j0 + z * k < j + 1 + margen,
    pares = (v, n = 0) => {
      const out = [];
      for (; n + 1 < v.length; n += 2) out.push(P(v[n], v[n + 1]));
      return out;
    };
  const plazas = [],
    edificios = [],
    pueblos = [];
  for (const [principal, extra, pueblo, nombre, anillo, sendas, detalles] of d.p || []) {
    if (principal) pueblos.push({ pueblo, clase: extra[0], poblacion: extra[1], p: P(anillo[0], anillo[1]) });
    // Por el medio del anillo.
    let x = 0,
      z = 0;
    for (let n = 0; n < anillo.length; n += 2) (x += anillo[n]), (z += anillo[n + 1]);
    if (!cae((2 * x) / anillo.length, (2 * z) / anillo.length)) continue;
    plazas.push({ principal: !!principal, clase: extra ? extra[0] : 9, poblacion: extra ? extra[1] : 0, pueblo, nombre, ring: pares(anillo), sendas: sendas.map((s) => ({ w: s[0] / 10, p: pares(s, 1) })), detalles: detalles.map(([q, x, z]) => [q, ...P(x, z)]) });
  }
  for (const [tipo, x, z, w, f, giro, marcas, pisos, alto, nombre] of d.e || [])
    if (cae(x, z)) {
      const [X, Z] = P(x, z);
      edificios.push({ tipo, x: X, z: Z, w: w / 10, d: f / 10, giro: (giro / 10) * RAD, marcas, pisos, alto: alto / 10, nombre });
    }
  return { plazas, edificios, pueblos };
}

/** Rectángulo mínimo de un contorno: { x, z, w, d, a (rad, del ancho), lleno }. */
export function rectangulo(v) {
  let mejor = null;
  const A = medida(v).area;
  for (let k = 0; k < v.length; k++) {
    const [p, q] = v[k],
      [r, s] = v[(k + 1) % v.length],
      L = Math.hypot(r - p, s - q);
    if (L < 1) continue;
    const c = (r - p) / L,
      n = (s - q) / L;
    let u0 = Infinity,
      u1 = -Infinity,
      t0 = Infinity,
      t1 = -Infinity;
    for (const [x, z] of v) {
      const u = x * c + z * n,
        t = z * c - x * n;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      t0 = Math.min(t0, t);
      t1 = Math.max(t1, t);
    }
    const S = (u1 - u0) * (t1 - t0);
    if (!mejor || S < mejor.S) {
      const u = (u0 + u1) / 2,
        t = (t0 + t1) / 2;
      mejor = { S, x: u * c - t * n, z: u * n + t * c, w: u1 - u0, d: t1 - t0, a: Math.atan2(n, c), lleno: A / S };
    }
  }
  return mejor;
}
const distancia = (ring, x, z) => {
  let d = Infinity;
  for (let k = 0; k < ring.length; k++) d = Math.min(d, closest(x, z, [...ring[k], ...ring[(k + 1) % ring.length]]).d);
  return d;
};

export class Pueblo {
  /**
   * datos: leerPueblos; caja: [X, Z, S]; calles: [[ax, az, bx, bz, ancho], ...]; vias: [[[x, z], ...], ...]; huellas: [{ x, z, vertices, h }];
   * ll(x, z); hitos: lugares hechos a mano (borde); fuera(x, z): donde no va nada (el centro porteño relevado); cementerios, silos: los
   * de roadside.js.
   */
  constructor({ datos, caja, calles = [], vias = [], huellas = [], ll, hitos = [], fuera = () => false, cementerios = [], silos = [] }) {
    Object.assign(this, { datos: datos || { plazas: [], edificios: [], pueblos: [] }, caja, calles, vias, huellas, ll, hitos, fuera, cementerios, silos });
    this.enteros = [];
    this.descartes = []; // [clase, nombre, por qué], para survey/pueblos-lugar.mjs
    this.frentes = [];
    this.plazas = [];
    this.arboles = []; // los de las plazas, para que los plante world.js
    this.celdas = new Map();
    this.solidos = new Map();
    this.cuenta = { plazas: 0, iglesias: 0, municipios: 0, estaciones: 0, tanques: 0, cementerios: 0, norias: 0, frentes: 0, inferidos: 0 };
  }
  propio(x, z) {
    const [X, Z, S] = this.caja;
    return x >= X && x < X + S && z >= Z && z < Z + S;
  }
  estilo(x, z) {
    return familia(regional(...this.ll(x, z)).main);
  }
  pueblo(x, z) {
    let mejor = null,
      d = 4000;
    for (const p of this.datos.pueblos) {
      const e = Math.hypot(p.p[0] - x, p.p[1] - z);
      if (e < d) [d, mejor] = [e, p];
    }
    return mejor;
  }
  calleCerca(x, z, r, lista = this.calles) {
    let d = r,
      c = null;
    for (const s of lista) {
      if (x < Math.min(s[0], s[2]) - r - s[4] || x > Math.max(s[0], s[2]) + r + s[4] || z < Math.min(s[1], s[3]) - r - s[4] || z > Math.max(s[1], s[3]) + r + s[4]) continue;
      const q = closest(x, z, s),
        e = q.d - s[4] / 2;
      if (e < d) [d, c] = [e, s];
    }
    return c && { d, s: c };
  }
  huellaEn(x, z, r = 9) {
    let mejor = null,
      d = r;
    for (const h of this.huellas) {
      if (Math.abs(h.x - x) > 90 || Math.abs(h.z - z) > 90) continue;
      if (adentro(h.vertices, x, z)) return h;
      const e = distancia(h.vertices, x, z);
      if (e < d) [d, mejor] = [e, h];
    }
    return mejor;
  }
  // Bordes de una caja a revisar contra las calles.
  static *borde(q) {
    const c = Math.cos(q.h),
      s = Math.sin(q.h);
    for (const u of [-1, -0.5, 0, 0.5, 1])
      for (const v of [-1, -0.5, 0, 0.5, 1]) {
        if (Math.abs(u) < 1 && Math.abs(v) < 1) continue;
        yield [q.x + (u * q.w * c) / 2 - (v * q.d * s) / 2, q.z + (u * q.w * s) / 2 + (v * q.d * c) / 2, u, v];
      }
  }
  // Corre y achica la caja hasta que no pise calles (deja 1,3 m). false: no entra.
  ajustar(q, minimo = 0.6) {
    const lista = this.calles.filter((s) => q.x > Math.min(s[0], s[2]) - 60 && q.x < Math.max(s[0], s[2]) + 60 && q.z > Math.min(s[1], s[3]) - 60 && q.z < Math.max(s[1], s[3]) + 60),
      S0 = q.w * q.d;
    for (let n = 0; n < 14; n++) {
      let peor = null;
      for (const [x, z] of Pueblo.borde(q))
        for (const s of lista) {
          const e = closest(x, z, s),
            falta = s[4] / 2 + 1.3 - e.d;
          if (falta > 0.02 && (!peor || falta > peor.falta)) peor = { falta, x, z, s, e };
        }
      if (!peor) {
        // El eje de una calle por adentro de una planta grande.
        return !lista.some((s) => [0.25, 0.5, 0.75].some((t) => this.dentro(q, s[0] + (s[2] - s[0]) * t, s[1] + (s[3] - s[1]) * t)));
      }
      const { e, falta } = peor;
      let nx = q.x - e.x,
        nz = q.z - e.z;
      // Hacia el centro, por el eje de la caja más parecido.
      const c = Math.cos(q.h),
        s = Math.sin(q.h),
        u = nx * c + nz * s,
        v = nz * c - nx * s,
        porU = Math.abs(u) / q.w > Math.abs(v) / q.d,
        L = falta + 0.05,
        g = porU ? Math.sign(u) || 1 : Math.sign(v) || 1;
      // Corre la mitad y achica la otra mitad.
      if (porU) (q.w -= L / 2), (q.x += (g * c * L * 3) / 4), (q.z += (g * s * L * 3) / 4);
      else (q.d -= L / 2), (q.x -= (g * s * L * 3) / 4), (q.z += (g * c * L * 3) / 4);
      if (q.w * q.d < S0 * minimo || q.w < 4 || q.d < 4) return false;
    }
    return false;
  }
  dentro(q, x, z, m = 0) {
    // Lejos no hace falta el seno: se pregunta por cada metro de vereda contra cada edificio del pueblo.
    const R = (q.w + q.d) / 2 + 1.5 * Math.abs(m);
    if (Math.abs(x - q.x) > R || Math.abs(z - q.z) > R) return false;
    const c = Math.cos(q.h),
      s = Math.sin(q.h),
      a = x - q.x,
      b = z - q.z;
    return Math.abs(a * c + b * s) < q.w / 2 + m && Math.abs(b * c - a * s) < q.d / 2 + m;
  }
  libre(q, m = 0.5) {
    if (this.fuera(q.x, q.z) || this.hitos.some((h) => h.borde(q.x, q.z) < Math.max(q.w, q.d) / 2 + 2)) return false;
    for (const o of this.enteros) {
      if (Math.hypot(o.x - q.x, o.z - q.z) > (o.w + o.d + q.w + q.d) / 2) continue;
      if (this.dentro(o, q.x, q.z, m) || this.dentro(q, o.x, o.z, m)) return false;
      for (const [x, z] of Pueblo.borde(q)) if (this.dentro(o, x, z, m)) return false;
      for (const [x, z] of Pueblo.borde(o)) if (this.dentro(q, x, z, m)) return false;
    }
    return true;
  }
  // Hacia dónde mira: a la plaza si la tiene enfrente, si no a la calle más cercana. `corto`: el frente es el lado corto.
  orientar(r, corto) {
    let mejor = null;
    for (let k = 0; k < 4; k++) {
      const h = r.a + (k * Math.PI) / 2,
        w = k % 2 ? r.d : r.w,
        d = k % 2 ? r.w : r.d,
        fx = Math.sin(h),
        fz = -Math.cos(h),
        x = r.x + (fx * d) / 2,
        z = r.z + (fz * d) / 2,
        c = this.calleCerca(x + fx * 2, z + fz * 2, 45),
        p = this.datos.plazas.some((p) => p.principal && [18, 30].some((t) => adentro(p.ring, x + fx * t, z + fz * t))),
        s = (c ? c.d : 60) - (p ? 25 : 0) + (corto && w > d * 1.12 ? 14 : 0);
      if (!mejor || s < mejor.s) mejor = { s, x: r.x, z: r.z, w, d, h };
    }
    return mejor;
  }
  planta(e, { min, max, corto, w0, d0, forzar }) {
    let r = null;
    if (e.w) {
      r = { x: e.x, z: e.z, w: Math.abs(e.w), d: Math.abs(e.d), a: e.giro };
      const S = r.w * r.d;
      // Cruz o L: el cuerpo principal es más angosto que el rectángulo que lo encierra.
      if (e.w < 0) {
        if (e.tipo !== TIPO.iglesia && !forzar) return null;
        if (r.w < r.d) r.w *= 0.72;
        else r.d *= 0.72;
      }
      if (S < min || (S > max && !forzar)) return null;
    } else {
      const h = this.huellaEn(e.x, e.z);
      if (h) {
        const q = rectangulo(h.vertices);
        if (q && q.w * q.d >= min && q.w * q.d <= max && q.lleno > 0.68 && Math.max(q.w, q.d) < 58) r = q;
        else if (q && forzar && q.w * q.d > max) {
          // El satélite junta la manzana en una mancha: va incrustado, con el frente sobre el lado que da a la calle.
          let b = null;
          for (let k = 0; k < h.vertices.length; k++) {
            const [p, s] = h.vertices[k],
              [t, u] = h.vertices[(k + 1) % h.vertices.length],
              L = Math.hypot(t - p, u - s);
            if (L < w0 * 0.8) continue;
            const f = Math.max(w0 / 2 / L, Math.min(1 - w0 / 2 / L, ((e.x - p) * (t - p) + (e.z - s) * (u - s)) / (L * L))),
              x = p + (t - p) * f,
              z = s + (u - s) * f,
              c = this.calleCerca(x, z, 25),
              m = (c ? c.d : 40) + Math.hypot(x - e.x, z - e.z) * 0.5;
            if (!b || m < b.m) {
              let nx = -(u - s) / L,
                nz = (t - p) / L;
              if (adentro(h.vertices, x + nx, z + nz)) (nx = -nx), (nz = -nz);
              b = { m, x: x - nx * (d0 / 2 - 0.4), z: z - nz * (d0 / 2 - 0.4), w: w0, d: d0, h: Math.atan2(nx, -nz), incrustado: true };
            }
          }
          return b;
        }
      }
      if (!r && !forzar) return null;
      if (!r) {
        const c = this.calleCerca(e.x, e.z, 60);
        if (!c) return null;
        r = { x: e.x, z: e.z, w: w0, d: d0, a: Math.atan2(c.s[3] - c.s[1], c.s[2] - c.s[0]) };
      }
    }
    return this.orientar(r, corto);
  }
  sumar(q, modelo, clase) {
    this.enteros.push(Object.assign(q, { modelo, clase, seed: semilla(...this.ll(q.x, q.z).map((v) => v * 1e5)), propio: this.propio(q.x, q.z) }));
    return q;
  }
  probar(q, modelo, clase) {
    const S = q && [q.w, q.d].map((v) => Math.round(v)).join("x"),
      no = !q ? "sin planta" : !this.ajustar(q) ? "pisa una calle " + S : !this.libre(q) ? "ocupado " + S : "";
    if (!no) return this.sumar(q, modelo, clase);
    if (this.propio(modelo.x, modelo.z)) this.descartes.push([clase, modelo.nombre, no]);
    return null;
  }
  // La iglesia o la comuna de la plaza no puede faltar: si la planta del mapa o del satélite pisa una calle (viene de una
  // mancha que junta media manzana), prueba tamaños típicos cada vez más chicos, de frente a la calle y corridos hacia adentro.
  achicar(e, clase, medidas) {
    const s = this.calleCerca(e.x, e.z, 60)?.s;
    if (!s) return null;
    const c = closest(e.x, e.z, s),
      a = Math.atan2(s[3] - s[1], s[2] - s[0]);
    let nx = -Math.sin(a),
      nz = Math.cos(a);
    if (nx * (e.x - c.x) + nz * (e.z - c.z) < 0) (nx = -nx), (nz = -nz);
    for (const [w, d] of medidas)
      for (const t of [0, 6, -6, 12, -12]) {
        const n = Math.max(c.d, s[4] / 2 + 2 + d / 2),
          q = { x: c.x + nx * n + Math.cos(a) * t, z: c.z + nz * n + Math.sin(a) * t, w, d, h: Math.atan2(-nx, nz) };
        if (this.ajustar(q, 0.85) && this.libre(q)) {
          this.descartes.pop();
          return this.sumar(q, { ...e, tipo: undefined }, clase);
        }
      }
    return null;
  }
  /** Elige lugar para todo. En pasos: `relax` cada tanto. */
  async colocar(relax = () => {}) {
    const { edificios, plazas } = this.datos;
    // Lo que tarda de verdad (sin las pausas), para medir: this.ms.
    let t = performance.now();
    this.ms = 0;
    const pausa = relax;
    relax = async () => {
      this.ms += performance.now() - t;
      await pausa();
      t = performance.now();
    };
    for (const p of plazas) {
      const c = medida(p.ring);
      if (c.area < 700 || this.fuera(c.x, c.z) || this.hitos.some((h) => h.borde(c.x, c.z) < 6)) continue;
      this.plazas.push(Object.assign(p, { x: c.x, z: c.z, area: c.area, propio: this.propio(c.x, c.z), seed: semilla(...this.ll(c.x, c.z).map((v) => v * 1e5)) }));
    }
    const orden = (e) => (e.marcas & 6 ? 0 : e.marcas & 1 ? 1 : 2);
    for (const e of [...edificios].sort((a, b) => orden(a) - orden(b) || a.x - b.x)) {
      await relax();
      if (this.fuera(e.x, e.z) || this.hitos.some((h) => h.borde(e.x, e.z) < 4)) continue;
      if (e.tipo === TIPO.iglesia) {
        const q = this.planta(e, { min: 60, max: 1700, corto: true, w0: e.marcas & 2 ? 13 : 9, d0: e.marcas & 2 ? 27 : 17, forzar: !!(e.marcas & 2) });
        if (!this.probar(q, { ...e, tipo: undefined }, "iglesia") && e.marcas & 2) this.achicar(e, "iglesia", [[13, 27], [11, 22], [9, 17], [7.5, 13]]);
      } else if (e.tipo === TIPO.municipio) {
        const sal = e.marcas & 4,
          q = this.planta(e, { min: 60, max: 1500, w0: sal ? 38 : 16, d0: sal ? 16 : 12, forzar: !!sal || (!!(e.marcas & 1) && !e.w) });
        if (q && sal) (q.w = Math.min(46, Math.max(28, q.w))), (q.d = Math.min(20, Math.max(13, q.d)));
        if (!this.probar(q?.w / q?.d > 0.42 ? q : null, { ...e, tipo: undefined }, "municipio") && !(e.marcas & 5 && this.achicar(e, "municipio", sal ? [[34, 15], [28, 13]] : [[16, 12], [13, 10]]))) this.frentes.push(e);
      } else if (e.tipo === TIPO.estacion) this.ponerEstacion(e);
      else if (e.tipo === TIPO.tanque) {
        const q = { x: e.x, z: e.z, w: 6, d: 6, h: 0 };
        this.probar(q, e, "tanque");
      } else this.frentes.push(e);
    }
    for (const p of this.plazas) if (p.principal && p.clase < 3 && p.propio) await this.inferir(p, relax);
    if (TODO) {
      for (const ring of this.cementerios) this.ponerPortal(ring);
      this.ponerNorias();
    }
    for (const q of this.enteros) if (q.propio && !(q.clase === "tanque")) this.chocaCaja(q, q.clase === "cementerio");
    for (const q of this.enteros) {
      if (!q.propio) continue;
      if (q.clase === "tanque") this.choca(q.x, q.z, q.ferro ? 2.6 : 2.3);
      const k = { iglesia: "iglesias", municipio: "municipios", estacion: "estaciones", tanque: "tanques", cementerio: "cementerios", noria: "norias" }[q.clase];
      if (k) this.cuenta[k]++;
      if (q.inferido) this.cuenta.inferidos++;
    }
    for (const p of this.plazas) {
      if (!p.propio) continue;
      this.cuenta.plazas++;
      p.arboles = arboleda(p); // apagada, las plazas del interior eran un césped con bancos
      this.arboles.push(...p.arboles);
      await relax();
    }
    this.frentes = TODO ? this.frentes.filter((e) => this.propio(e.x, e.z)) : [];
    // En una ciudad grande hay cientos de colegios: los que entran son los más cercanos a algo reconocible (orden estable).
    if (this.frentes.length > 70) this.frentes.length = 70;
    this.cuenta.frentes = this.frentes.length;
    for (const q of [...this.enteros, ...this.plazas, ...this.frentes]) {
      if (q.propio === false) continue;
      const a = Math.floor(q.x / CELDA),
        b = Math.floor(q.z / CELDA),
        k = a + "," + b;
      if (!this.celdas.has(k)) this.celdas.set(k, { x: (a + 0.5) * CELDA, z: (b + 0.5) * CELDA, cosas: [] });
      this.celdas.get(k).cosas.push(q);
    }
    this.ms += performance.now() - t;
    this.calles = this.huellas = this.vias = null; // sólo hacían falta para elegir lugar
    return this;
  }
  // Casi todos los pueblos tienen la iglesia y la comuna frente a la plaza, pero OSM no siempre: si no hay ninguna cerca, se elige la
  // construcción de la cuadra que mejor da. Queda marcado (`inferido`).
  async inferir(p, relax) {
    for (const [clase, tipo, lejos, min, max] of [["iglesia", TIPO.iglesia, 650, 130, 900], ["municipio", TIPO.municipio, 800, 110, 900]]) {
      if (this.datos.edificios.some((e) => e.tipo === tipo && Math.hypot(e.x - p.x, e.z - p.z) < lejos)) continue;
      let mejor = null;
      const R = Math.sqrt(p.area) * 0.75 + 45;
      for (const h of this.huellas) {
        if (Math.hypot(h.x - p.x, h.z - p.z) > R || adentro(p.ring, h.x, h.z)) continue;
        const r = rectangulo(h.vertices);
        await relax();
        if (!r || r.w * r.d < min || r.w * r.d > max || r.lleno < 0.72 || distancia(p.ring, h.x, h.z) > 42) continue;
        const largo = Math.max(r.w, r.d) / Math.min(r.w, r.d),
          s = Math.min(r.w * r.d, 450) / 450 + (clase === "iglesia" ? Math.min(largo, 2.4) * 0.4 : largo < 1.8 ? 0.4 : 0) + pick(semilla(h.x, h.z), 3, 10) * 0.02;
        if (!mejor || s > mejor.s) mejor = { s, r };
      }
      if (!mejor) continue;
      const q = this.orientar(mejor.r, clase === "iglesia");
      if (this.ajustar(q) && this.libre(q)) this.sumar(q, { marcas: clase === "iglesia" ? 3 : 1, nombre: "" }, clase).inferido = true;
    }
  }
  ponerEstacion(e) {
    let v = null;
    for (const p of this.vias)
      for (let k = 1; k < p.length; k++) {
        const s = [...p[k - 1], ...p[k]],
          q = closest(e.x, e.z, s);
        if (q.d < (e.w ? 45 : 30) && (!v || q.d < v.d)) v = { ...q, L: Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, s };
      }
    if (!v) return;
    const ux = (v.s[2] - v.s[0]) / v.L,
      uz = (v.s[3] - v.s[1]) / v.L,
      grande = (this.pueblo(e.x, e.z)?.poblacion || 0) > 12000;
    let mejor = null;
    for (const g of [1, -1]) {
      const nx = -uz * g,
        nz = ux * g;
      // La vía más de afuera de ese lado (desvíos): el andén va después.
      let o = 0;
      for (const p of this.vias)
        for (let k = 1; k < p.length; k++) {
          const [a, b] = p[k - 1],
            [c, d] = p[k];
          for (const t of [0, 0.5, 1]) {
            const X = a + (c - a) * t - v.x,
              Z = b + (d - b) * t - v.z,
              n = X * nx + Z * nz;
            if (Math.abs(X * ux + Z * uz) < 34 && n > o && n < o + 7.5) o = n;
          }
        }
      const d = e.w ? Math.min(12, Math.max(6, Math.min(Math.abs(e.w), Math.abs(e.d)))) : 7.5,
        w = e.w ? Math.min(60, Math.max(14, Math.abs(e.w), Math.abs(e.d))) : grande ? 30 : 21,
        ladoOSM = (e.x - v.x) * nx + (e.z - v.z) * nz,
        an = e.w ? Math.min(7, Math.max(3.4, Math.abs(ladoOSM) - d / 2 - o - 1.7)) : 4.6,
        f = o + 1.7 + an + d / 2,
        q = { x: v.x + nx * f, z: v.z + nz * f, w, d, h: Math.atan2(-nx, nz), via: an },
        c = this.calleCerca(q.x + nx * d, q.z + nz * d, 120);
      if (!this.ajustar(q, 0.75) || !this.libre(q)) continue;
      const s = (c ? c.d : 130) + (e.w ? (ladoOSM > 0 ? -200 : 200) : 0);
      if (!mejor || s < mejor.s) mejor = { s, q, nx, nz, f };
    }
    if (!mejor) return;
    const { q, nx, nz, f } = mejor;
    this.sumar(q, e, "estacion");
    // El andén, tan largo como dejen los pasos a nivel.
    q.anden = q.w + 2;
    for (let L = Math.min(q.w * 2 + 20, 90); L > q.w + 2; L -= 6) {
      const r = { ...q, w: L, x: q.x - (nx * (q.d + q.via)) / 2, z: q.z - (nz * (q.d + q.via)) / 2, d: q.via };
      if ([...Pueblo.borde(r)].some(([x, z]) => this.calles.some((s) => closest(x, z, s).d < s[4] / 2 + 1))) continue;
      q.anden = L;
      break;
    }
    // El tanque a un lado y el galpón al otro, más atrás de la vía, si no pisan nada.
    const vacio = (r) => !this.huellas.some((h) => Math.hypot(h.x - r.x, h.z - r.z) < 60 && ([...Pueblo.borde(r)].some(([x, z]) => adentro(h.vertices, x, z)) || h.vertices.some(([x, z]) => this.dentro(r, x, z)))),
      g = pick(q.seed, 91, 2) ? 1 : -1,
      en = (t, n, w, d) => ({ x: v.x + ux * t * g + nx * n, z: v.z + uz * t * g + nz * n, w, d, h: q.h });
    const t = en(q.w / 2 + 15, f - 1, 5, 5);
    if (this.ajustar(t, 0.95) && this.libre(t) && vacio(t)) this.sumar(t, { nombre: "" }, "tanque").ferro = true;
    const a = en(-(q.w / 2 + 34), f + 1.5, 28, 10.5);
    if (this.ajustar(a, 0.85) && this.libre(a) && vacio(a)) this.sumar(a, {}, "galpon");
  }
  // El mismo portón que elige roadside.js: el medio del lado más cerca de una calle.
  ponerPortal(ring) {
    const { area, x: cx, z: cz } = medida(ring);
    if (area < 600) return;
    let g = null;
    for (let k = 0; k + 1 < ring.length; k++) {
      const [a, b] = ring[k],
        [c, d] = ring[k + 1],
        L = Math.hypot(c - a, d - b);
      if (L <= 8) continue;
      const q = this.calleCerca((a + c) / 2, (b + d) / 2, 30);
      if (!q) continue;
      const e = closest((a + c) / 2, (b + d) / 2, q.s).d;
      if (!g || e < g.e) g = { e, x: (a + c) / 2, z: (b + d) / 2, ux: (c - a) / L, uz: (d - b) / L };
    }
    if (!g || g.e < 5) return;
    let nx = -g.uz,
      nz = g.ux;
    if ((cx - g.x) * nx + (cz - g.z) * nz > 0) (nx = -nx), (nz = -nz);
    const q = { x: g.x, z: g.z, w: 9.6, d: 1.8, h: Math.atan2(nx, -nz) };
    if (this.fuera(q.x, q.z) || this.hitos.some((h) => h.borde(q.x, q.z) < 8)) return;
    this.sumar(q, {}, "cementerio");
  }
  // Noria y pasarelas de una batería de silos (los cilindros son de roadside.js, con las mismas medidas).
  ponerNorias() {
    const S = this.silos.map((s) => {
      const r = Math.min(14, Math.max(2.5, s.r));
      return { x: s.x, z: s.z, r, h: Math.min(32, Math.max(8, r * 2.6 + 5)) };
    });
    const visto = new Set();
    S.forEach((s, i) => {
      if (visto.has(i)) return;
      const g = [i];
      visto.add(i);
      for (let n = 0; n < g.length; n++) S.forEach((o, k) => !visto.has(k) && Math.hypot(o.x - S[g[n]].x, o.z - S[g[n]].z) < 32 && (visto.add(k), g.push(k)));
      if (g.length < 3) return;
      const x = g.reduce((a, k) => a + S[k].x, 0) / g.length,
        z = g.reduce((a, k) => a + S[k].z, 0) / g.length,
        cerca = g.map((k) => S[k]).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      // Un hueco para la torre entre los silos.
      for (let k = 0; k < 40; k++) {
        const a = k * 2.4,
          d = k * 0.6,
          q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, w: 2, d: 2, h: 0 };
        if (S.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1.4) || this.calleCerca(q.x, q.z, 3) || !this.libre(q)) continue;
        this.sumar(q, { silos: cerca.slice(0, 14) }, "noria");
        return;
      }
    });
  }

  // ------------------------------------------------------------------ enganches de world.js
  /** Marcas para `sites`: que casas, árboles y cercos dejen lugar. */
  marcas() {
    const out = [];
    for (const q of this.enteros) {
      if (q.clase === "cementerio" || q.clase === "noria") continue;
      const c = Math.cos(q.h),
        s = Math.sin(q.h),
        borde = (x, z) => {
          const a = x - q.x,
            b = z - q.z;
          return Math.max(Math.abs(a * c + b * s) - q.w / 2, Math.abs(b * c - a * s) - q.d / 2);
        },
        // Incrustado en una manzana de una sola mancha: la mancha queda (clearApron mira el punto y `edge`).
        o = q.incrustado ? q.d / 2 + 3 : 0;
      out.push({ x: q.x + s * o, z: q.z - c * o, pista: this, taller: true, pueblo: true, aw: q.w / 2, ad: q.d / 2, edge: q.incrustado ? () => 1e3 : borde, yardEdge: borde, hit: () => false });
    }
    // El monumento del medio de la plaza: sin árboles encima.
    for (const p of this.plazas) {
      const R = Math.min(9, Math.sqrt(p.area) * 0.09),
        borde = (x, z) => Math.hypot(x - p.x, z - p.z) - R;
      out.push({ x: p.x, z: p.z, pista: this, taller: true, pueblo: true, aw: R, ad: R, edge: borde, yardEdge: borde, hit: () => false });
    }
    return out;
  }
  /** Si un anillo de parque del mapa base es una de estas plazas (plaza.js no la arma). */
  esPlaza(ring) {
    const c = medida(ring);
    return this.plazas.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 25 || (adentro(ring, p.x, p.z) && c.area < p.area * 3));
  }
  /** Si un punto del mapa base (iglesia, escuela…) ya es de un edificio de acá. */
  cubre(x, z, m = 9) {
    return this.enteros.some((q) => q.clase !== "noria" && this.dentro(q, x, z, m));
  }
  /** Saca las casas que un edificio entero pisa sin que ningún vértice quede adentro, y las de la plaza principal. */
  despejar(casas) {
    const E = this.enteros.filter((q) => !q.incrustado && q.clase !== "cementerio" && q.clase !== "noria"),
      // En el medio de la plaza principal no hay casas: el satélite toma por techo la glorieta o la copa de un árbol.
      A = TODO ? this.plazas.filter((p) => p.principal && p.area < 45000) : [];
    if (!E.length && !A.length) return casas;
    return casas.filter((h) => !A.some((p) => adentro(p.ring, h.x, h.z)) && !E.some((q) => Math.abs(h.x - q.x) < 90 && Math.abs(h.z - q.z) < 90 && [...Pueblo.borde({ ...q, w: q.w - 1.6, d: q.d - 1.6 })].some(([x, z]) => adentro(h.vertices, x, z))));
  }
  /** Lo que hace falta recién para armar: el suelo que se ve, las casas y a dónde colgar las mallas. */
  montar({ group, suelo, manto, casas = [], calles = [] }) {
    // En una plaza con pasto en el mapa base va además el manto verde (world.js, fillSteps), 12 cm arriba del suelo: los senderos quedaban abajo y
    // la plaza de La Rioja era césped con faroles sueltos.
    const verdes = (this.verdes || []).map((ring) => ({ ring, x0: Math.min(...ring.map((q) => q[0])), x1: Math.max(...ring.map((q) => q[0])), z0: Math.min(...ring.map((q) => q[1])), z1: Math.max(...ring.map((q) => q[1])) }));
    const conPasto = (x, z) => verdes.some((g) => x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1 && adentro(g.ring, x, z));
    this.sueloPlaza = !manto || !verdes.length ? suelo : (x, z) => {
      const y = suelo(x, z);
      return conPasto(x, z) ? Math.max(y, manto(x, z) + 0.09) : y; // el manto se aparta del suelo hasta 5 cm
    };
    this.verdes = null;
    this.group = new T.Group();
    this.group.name = "pueblos";
    group.add(this.group);
    Object.assign(this, { suelo, casas, tramos: calles });
    return this;
  }
  update(x, z, limite, hold) {
    if (!this.group) return;
    for (const c of this.celdas.values()) {
      const d = Math.max(Math.abs(x - c.x), Math.abs(z - c.z)) - CELDA / 2;
      if (!c.hecha) {
        if (d < Math.min(limite, LEJOS) && (!this.turno || d < this.turno.d)) this.turno = this.turno?.c === c || !this.turno?.pasos ? { c, d, pasos: this.turno?.c === c ? this.turno.pasos : null } : this.turno;
        continue;
      }
      const cerca = d < CERCA + (c.cerca.visible ? 20 : 0);
      c.cerca.visible = cerca;
      if (c.lejos) c.lejos.visible = !cerca && d < Math.min(limite, LEJOS);
    }
    const t = this.turno;
    if (!t) return;
    // Un paso por cuadro (a lo sumo 2 ms), de a una celda.
    t.pasos ??= this.armar(t.c, hold);
    const desde = performance.now();
    let paso = desde,
      listo = false;
    while (!listo && paso < desde + 2) {
      listo = t.pasos.next().done;
      const ya = performance.now();
      t.c.peor = Math.max(t.c.peor || 0, ya - paso);
      paso = ya;
    }
    t.c.ms = (t.c.ms || 0) + paso - desde;
    if (listo) this.turno = null;
  }
  *armar(c, hold) {
    const k = new Obra(),
      l = new Obra(),
      textos = [],
      cartel = (texto, x, y, z, w, h, o = {}) => textos.push({ texto, y: k.o[1] + y, x: k.mundo(x, z)[0], z: k.mundo(x, z)[1], h: Math.atan2(k.s, k.c), w, alto: h, ...o });
    for (const q of c.cosas)
      try {
        yield* this.modelo(q, k, l, cartel);
      } catch (e) {
        console.warn("pueblo", q.clase || q.nombre, e);
      }
    yield;
    const cerca = new T.Group(),
      m = k.malla(true);
    if (m) cerca.add(m);
    yield;
    const t = carteles(textos);
    if (t) cerca.add(t);
    yield;
    const lejos = l.malla(false);
    if (lejos) this.group.add(lejos);
    this.group.add(cerca);
    cerca.visible = false;
    if (lejos) lejos.visible = false;
    Object.assign(c, { hecha: true, cerca, lejos, triangulos: k.triangulos });
    hold?.(...cerca.children, ...(lejos ? [lejos] : []));
  }
  *modelo(q, k, l, cartel) {
    const { suelo } = this;
    if (q.ring) {
      const e = { ...q, suelo: this.sueloPlaza, cartel, estilo: this.estilo(q.x, q.z), libre: (x, z, r) => !this.tramos.some((s) => x > Math.min(s[0], s[2]) - 12 && x < Math.max(s[0], s[2]) + 12 && z > Math.min(s[1], s[3]) - 12 && z < Math.max(s[1], s[3]) + 12 && closest(x, z, s).d < s[4] / 2 + r) };
      yield* plaza(k, l, e);
      for (const s of e.choques) this.choca(s.x, s.z, s.r);
      return;
    }
    if (!q.clase) {
      const p = this.pared(q);
      if (p) for (const s of frente(k, l, { ...q, ...p, seed: semilla(...this.ll(q.x, q.z).map((v) => v * 1e5)), cartel, estilo: this.estilo(q.x, q.z), pueblo: this.pueblo(q.x, q.z)?.pueblo || "" })) this.choca(...s);
      yield;
      return;
    }
    // Piso a la altura del frente (o del punto más alto, si la loma sube) y paredes hasta el más bajo.
    let y0 = Infinity,
      y1 = -Infinity;
    for (const [x, z] of Pueblo.borde(q)) {
      const y = suelo(x, z);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const c = Math.cos(q.h),
      s = Math.sin(q.h),
      yf = suelo(q.x + (s * q.d) / 2, q.z - (c * q.d) / 2),
      y = Math.max(yf + 0.05, y1 - 0.5),
      bajo = y - y0 + 0.4,
      P = this.pueblo(q.x, q.z),
      e = { ...q.modelo, w: q.w, d: q.d, seed: q.seed, estilo: this.estilo(q.x, q.z), sismo: sismica(...this.ll(q.x, q.z)), poblacion: P?.poblacion || 0, bajo, cartel, via: q.via, anden: q.anden };
    k.en(q.x, y, q.z, q.h);
    l.en(q.x, y, q.z, q.h);
    if (q.clase === "iglesia") yield* iglesia(k, l, e);
    else if (q.clase === "municipio") yield* municipio(k, l, { ...e, letrero: letreroMunicipio(q.modelo.nombre, P?.pueblo) });
    else if (q.clase === "estacion") yield* estacion(k, l, { ...e, letrero: (q.modelo.nombre || P?.pueblo || "").replace(/^estaci[oó]n( de)?( trenes?)? /i, "").toUpperCase() });
    else if (q.clase === "galpon") galpon(k, l, e);
    else if (q.clase === "tanque") tanque(k, l, { ...e, ferroviario: q.ferro, alto: q.modelo.alto, letrero: P && P.pueblo.length < 16 && pick(q.seed, 9, 2) ? P.pueblo.toUpperCase() : "" });
    else if (q.clase === "cementerio") {
      const [lat, lon] = this.ll(q.x, q.z);
      portal(k, l, { ...e, salamone: SALAMONE.some(([a, b]) => Math.hypot(a - lat, b - lon) < 0.02) });
    } else if (q.clase === "noria") this.noria(q, k, l);
    yield;
  }
  noria(q, k, l) {
    const S = q.modelo.silos,
      H = Math.max(...S.map((s) => s.h + s.r * 0.55)) + 5,
      gris = 0xb4b9b8;
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) k.barra([x, -0.5, z], [x, H, z], 0.08, gris);
    for (let y = 1; y < H - 2; y += 2.6) k.barra([-0.8, y, -0.8], [0.8, y + 2.4, -0.8], 0.04, gris).barra([0.8, y, 0.8], [-0.8, y + 2.4, 0.8], 0.04, gris).barra([-0.8, y, 0.8], [-0.8, y + 2.4, -0.8], 0.04, gris).barra([0.8, y, -0.8], [0.8, y + 2.4, 0.8], 0.04, gris);
    k.caja(-0.3, 0, 0, 0.45, H, 0.6, 0xc9cdca).caja(0.3, 0, 0, 0.45, H, 0.6, 0xc9cdca).caja(0, H - 0.4, 0, 2, 1.5, 1.6, 0x9aa3a5, { abajo: true });
    l.caja(0, 0, 0, 1.5, H + 1, 1.5, gris);
    for (const s of S) {
      const x = s.x - q.x,
        z = s.z - q.z,
        y = this.suelo(s.x, s.z) - k.o[1] + s.h + s.r * 0.55;
      if (Math.hypot(x, z) < 60) k.barra([0, H - 0.6, 0], [x, y + 0.2, z], 0.16, gris);
    }
  }
  // La pared que da a la calle de la casa de un frente: { x, z (el medio), h (hacia afuera), largo, alto, y }.
  pared(e) {
    let casa = null,
      d = 12;
    for (const h of this.casas) {
      if (h.canopy || h.villa || Math.abs(h.x - e.x) > 90 || Math.abs(h.z - e.z) > 90) continue;
      const D = adentro(h.vertices, e.x, e.z) ? 0 : distancia(h.vertices, e.x, e.z);
      if (D < d) [d, casa] = [D, h];
      if (!D) break;
    }
    if (!casa) return null;
    const v = casa.vertices;
    let mejor = null;
    for (let k = 0; k < v.length; k++) {
      const [a, b] = v[k],
        [c, f] = v[(k + 1) % v.length],
        L = Math.hypot(c - a, f - b);
      if (L < 4) continue;
      const x = (a + c) / 2,
        z = (b + f) / 2;
      let nx = (f - b) / L,
        nz = -(c - a) / L;
      if (adentro(v, x + nx * 0.4, z + nz * 0.4)) (nx = -nx), (nz = -nz);
      // Otra casa pegada tapa esa pared.
      if (this.casas.some((h) => h !== casa && Math.abs(h.x - x) < 60 && Math.abs(h.z - z) < 60 && adentro(h.vertices, x + nx * 1.2, z + nz * 1.2))) continue;
      const q = this.calleCerca(x + nx, z + nz, 40, this.tramos);
      if (!q) continue;
      const s = q.d - Math.min(L, 14) * 0.35 + Math.hypot(x - e.x, z - e.z) * 0.15;
      if (!mejor || s < mejor.s) mejor = { s, x, z, h: Math.atan2(nx, -nz), largo: L, calle: q.d, alto: casa.h, y: this.suelo(x + nx, z + nz) };
    }
    return mejor;
  }

  // ------------------------------------------------------------------ choques
  anotar(o, x0, x1, z0, z1) {
    for (let a = Math.floor(x0 / 32); a <= Math.floor(x1 / 32); a++)
      for (let b = Math.floor(z0 / 32); b <= Math.floor(z1 / 32); b++) {
        const k = a + "," + b;
        if (!this.solidos.has(k)) this.solidos.set(k, []);
        this.solidos.get(k).push(o);
      }
  }
  choca(x, z, r) {
    this.anotar({ x, z, r }, x - r, x + r, z - r, z + r);
  }
  chocaCaja(q, abierto) {
    const c = Math.cos(q.h),
      s = Math.sin(q.h);
    if (abierto) {
      // El portal deja pasar por el medio.
      for (const u of [-1, 1]) this.choca(q.x + c * u * 3.9, q.z + s * u * 3.9, 0.9);
      return;
    }
    const R = Math.hypot(q.w, q.d) / 2;
    this.anotar({ x: q.x, z: q.z, c, s, hw: q.w / 2, hd: q.d / 2 }, q.x - R, q.x + R, q.z - R, q.z + R);
  }
  cerca(x, z, R) {
    const out = new Set();
    for (let a = Math.floor((x - R) / 32); a <= Math.floor((x + R) / 32); a++) for (let b = Math.floor((z - R) / 32); b <= Math.floor((z + R) / 32); b++) for (const o of this.solidos.get(a + "," + b) || []) out.add(o);
    return out;
  }
  obstacles(x, z, R, out) {
    if (!this.solidos.size) return;
    for (const q of this.cerca(x, z, R))
      if (q.r) {
        if (Math.hypot(q.x - x, q.z - z) < q.r + R) out.push([q.x, q.z, q.x, q.z, q.r]);
      } else box(out, q.x, q.z, q.c, q.s, q.hw, q.hd);
  }
  hit(x, z) {
    if (!this.solidos.size) return false;
    for (const q of this.cerca(x, z, 1.2)) {
      if (q.r) {
        if (Math.hypot(q.x - x, q.z - z) < q.r + 1.1) return true;
      } else if (Math.abs((x - q.x) * q.c + (z - q.z) * q.s) < q.hw + 1.1 && Math.abs((z - q.z) * q.c - (x - q.x) * q.s) < q.hd + 1.1) return true;
    }
    return false;
  }
}
// Cementerios de Salamone: Azul, Laprida, Saldungaray.
const SALAMONE = [[-36.7737, -59.8515], [-37.553, -60.785], [-38.203, -61.783]];
const letreroMunicipio = (nombre, pueblo) => {
  const n = (nombre || "").toUpperCase();
  if (n && n.length < 34) return n;
  return pueblo && pueblo.length < 18 ? "MUNICIPALIDAD DE " + pueblo.toUpperCase() : "MUNICIPALIDAD";
};

/** Todos los carteles de una celda en una sola malla con un atlas propio. */
export function carteles(lista) {
  if (!lista.length || typeof document === "undefined") return null;
  const fila = 64,
    W = 1024,
    cajas = [];
  let x = 0,
    y = 0;
  for (const q of lista) {
    const w = Math.min(W, Math.max(48, Math.ceil((fila * q.w) / q.alto)));
    if (x + w > W) (x = 0), (y += fila);
    cajas.push([x, y, w]);
    x += w;
  }
  const H = T.MathUtils.ceilPowerOfTwo(y + fila);
  if (H > 2048) return carteles(lista.slice(0, Math.floor(lista.length * 0.6)));
  const lienzo = Object.assign(document.createElement("canvas"), { width: W, height: H }),
    g = lienzo.getContext("2d"),
    pos = [],
    nor = [],
    uv = [],
    vivos = ["#d8402f", "#e8a52a", "#2f8f5a", "#2f6fb5", "#8a3c9c", "#e0672a"];
  g.textBaseline = "middle";
  g.textAlign = "center";
  lista.forEach((q, i) => {
    const [x, y, w] = cajas[i];
    if (q.fondo) (g.fillStyle = q.fondo), g.fillRect(x, y, w, fila);
    let t = q.color === "vivos" ? 62 : 46;
    g.font = `800 ${t}px "Arial Narrow", Arial, sans-serif`;
    const m = g.measureText(q.texto).width;
    if (m > w - 8) g.font = `800 ${(t = Math.max(12, (t * (w - 8)) / m))}px "Arial Narrow", Arial, sans-serif`;
    if (q.color === "vivos") {
      let u = x + w / 2 - g.measureText(q.texto).width / 2;
      g.textAlign = "left";
      [...q.texto].forEach((c, n) => {
        g.fillStyle = vivos[n % vivos.length];
        g.fillText(c, u, y + fila / 2 + 3);
        u += g.measureText(c).width;
      });
      g.textAlign = "center";
    } else {
      g.fillStyle = q.color || "#fff";
      g.fillText(q.texto, x + w / 2, y + fila / 2 + 3);
    }
    const c = Math.cos(q.h),
      s = Math.sin(q.h),
      A = [x / W, 1 - (y + fila - 0.5) / H, (x + w) / W, 1 - (y + 0.5) / H];
    for (const f of q.doble ? [1, -1] : [1]) {
      const P = (u, v) => [q.x + ((-u * q.w) / 2) * c * f + s * 0.02 * f, q.y + (v * q.alto) / 2, q.z + ((-u * q.w) / 2) * s * f - c * 0.02 * f],
        v = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)],
        T2 = [[A[0], A[1]], [A[2], A[1]], [A[2], A[3]], [A[0], A[3]]];
      for (const n of [0, 1, 2, 0, 2, 3]) pos.push(...v[n]), nor.push(s * f, 0, -c * f), uv.push(...T2[n]);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  const map = new T.CanvasTexture(lienzo);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ map, alphaTest: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }));
  m.material.userData.local = true;
  m.receiveShadow = true;
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  return m;
}
