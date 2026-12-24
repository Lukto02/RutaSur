// Aeropuertos y aeródromos de todo el país (public/aeropuertos/*.json, de survey/osm-aeropuertos.py): dónde hay pavimento, el
// terreno nivelado, lo que hay que dejar libre, lo que choca y las superficies (pasto, asfalto, hormigón y pintura).
// Sin three ni navegador, como autodromo-pista.js: los triángulos van a `lotes` (los Batch de world.js, o un arreglo en las
// pruebas). Los edificios, los aviones, el cerco y las luces, en aeropuerto-dibujo.js.
// Lejos de todo aeropuerto cuesta mirar un índice de 900 cajas por tesela.
import earcut from "earcut";
import { closest } from "../fisica/physics.js";

const LEJOS = 130, // m: más lejos que esto del pavimento, `borde` da Infinity
  CELDA = 64,
  NODO = 90, // m entre nodos del terreno nivelado
  CERCO = 0.1;
export const COLOR = { asfalto: 0x363a42, rodaje: 0x3e434b, hormigon: 0xb7b0a2, pasto: 0x6e8a4a, tierra: 0xb09a78, vereda: 0xa9a59b, blanco: 0xf2f2ee, amarillo: 0xe3ad1c, negro: 0x1b1c1e };
// Lo que el mapa no dice y hay que corregir a mano. origen y rumbo: los ejes de los anillos (x a la derecha, -z al frente, metros);
// sinCasas: donde el generador de barrios ponía negocios y casas; vereda y verde: lo que se dibuja ahí, menos la calle. En el Aeroparque, entre la terminal, la Costanera y el río.
const A_MANO = {
  aep: {
    origen: [-34.5592, -58.4156],
    rumbo: 34,
    sinCasas: [
      [[-345, -345], [-180, -384], [-90, -404], [0, -404], [170, -396], [340, -374], [500, -340], [545, -300], [480, -265], [370, -280], [250, -298], [100, -306], [-180, -290], [-300, -290]],
      [[-420, -372], [-300, -404], [-200, -420], [100, -424], [340, -396], [480, -365], [480, -400], [440, -440], [410, -500], [330, -565], [250, -525], [0, -505], [-200, -480], [-420, -420]],
    ],
    // Los canteros con las tipas entre las calles de acceso y la plaza de la punta, a los dos lados de la vereda que va al río.
    verde: [
      [[-300, -388], [-190, -401], [-98, -405], [-98, -389], [-190, -386], [-300, -371]],
      [[14, -404], [120, -401], [175, -396], [240, -388], [240, -375], [160, -385], [14, -391]],
      [[350, -371], [480, -343], [480, -327], [400, -342], [350, -358]],
      [[-400, -392], [-300, -411], [-200, -424], [-95, -428], [-95, -452], [-160, -456], [-200, -450], [-300, -430], [-400, -405]],
      [[-85, -434], [70, -434], [255, -432], [255, -454], [70, -452], [-85, -448]],
      [[-80, -454], [70, -459], [255, -462], [255, -482], [70, -468], [-80, -459]],
      [[262, -411], [326, -403], [326, -520], [290, -505], [262, -480]],
      [[336, -402], [470, -373], [470, -385], [432, -400], [408, -430], [400, -470], [375, -500], [336, -518]],
    ],
    vereda: [
      [[-300, -388], [-180, -402], [-90, -405], [0, -405], [175, -397], [340, -375], [490, -341], [490, -322], [376, -326], [257, -345], [243, -349], [104, -359], [-46, -361], [-184, -349], [-224, -344], [-258, -322], [-300, -330]],
      [[-95, -424], [100, -428], [262, -411], [262, -482], [250, -490], [0, -471], [-95, -462]],
    ],
  },
};
// El pasto, en ocho tonos que cambian de a poco: parejo, desde arriba se le veía el mosaico de la textura.
const PASTOS = [0x65803f, 0x688343, 0x6b8646, 0x6e8a4a, 0x728c4c, 0x768e4e, 0x7a9150, 0x7e9452],
  tono = (x, z) => PASTOS[Math.min(7, Math.floor(8 * (0.5 + 0.2 * Math.sin(x * 0.021 + z * 0.009) + 0.17 * Math.sin(z * 0.026 - x * 0.012 + 1) + 0.13 * Math.sin((x + z) * 0.005))))];
const suave = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));

export function dentro(anillo, x, z) {
  let odd = false;
  for (let k = 0, l = anillo.length - 1; k < anillo.length; l = k++) {
    const [a, b] = anillo[k],
      [c, d] = anillo[l];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) odd = !odd;
  }
  return odd;
}
const caja = (p) => {
  const c = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of p) (c[0] = Math.min(c[0], x)), (c[1] = Math.max(c[1], x)), (c[2] = Math.min(c[2], z)), (c[3] = Math.max(c[3], z));
  return c;
};
const medio = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
/** El rectángulo más chico que contiene al anillo: { x, z, c, s, hw, hd } con hw ≥ hd, y `llena`, cuánto ocupa el anillo de él. */
export function rectangulo(p) {
  let mejor = null,
    area = 0;
  for (let k = 0; k < p.length; k++) {
    const [a, b] = p[k],
      [u, v] = p[(k + 1) % p.length],
      L = Math.hypot(u - a, v - b);
    area += a * v - u * b;
    if (L < 1) continue;
    const c = (u - a) / L,
      s = (v - b) / L,
      [x0, x1, z0, z1] = caja(p.map(([x, z]) => [x * c + z * s, z * c - x * s])),
      m = (x1 - x0) * (z1 - z0);
    if (!mejor || m < mejor.m) {
      const o = (x0 + x1) / 2,
        q = (z0 + z1) / 2;
      mejor = { m, x: o * c - q * s, z: o * s + q * c, c, s, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2 };
    }
  }
  if (!mejor) return null;
  if (mejor.hw < mejor.hd) mejor = { ...mejor, c: -mejor.s, s: mejor.c, hw: mejor.hd, hd: mejor.hw };
  mejor.llena = Math.abs(area / 2) / mejor.m;
  return mejor;
}

class Grilla {
  celdas = new Map();
  poner(item, x0, x1, z0, z1) {
    for (let a = Math.floor(x0 / CELDA); a <= Math.floor(x1 / CELDA); a++)
      for (let b = Math.floor(z0 / CELDA); b <= Math.floor(z1 / CELDA); b++) {
        const k = a * 65536 + b;
        if (!this.celdas.has(k)) this.celdas.set(k, []);
        this.celdas.get(k).push(item);
      }
  }
  en(x, z) {
    return this.celdas.get(Math.floor(x / CELDA) * 65536 + Math.floor(z / CELDA)) || [];
  }
}

export class Aeropuerto {
  /** datos: el JSON (decímetros). x, z: su origen en el mundo; k: metros del mundo por metro real. */
  constructor(datos, { x = 0, z = 0, k = 1 } = {}) {
    Object.assign(this, { datos, id: datos.id, nombre: datos.nombre, x, z, k });
    const P = (a) => {
      const out = [];
      for (let n = 0; n < a.length; n += 2) out.push([x + (a[n] * k) / 10, z + (a[n + 1] * k) / 10]);
      return out;
    };
    this.predio = (datos.predio || []).map(P);
    this.cajas = this.predio.map(caja);
    this.pistas = datos.pistas.map((q) => {
      const e = P(q.e),
        a = e[0],
        b = e.at(-1),
        L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { a, b, L, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L, w: q.w * k, s: q.s, ref: q.r || "", desp: !!q.d };
    });
    const mano = A_MANO[this.id];
    const g = ((mano?.rumbo || 0) * Math.PI) / 180,
      [la, lo] = mano?.origen || [0, 0],
      ex = x + (lo - datos.lon) * 111319.5 * Math.cos((la * Math.PI) / 180) * k,
      ez = z - (la - datos.lat) * 111319.5 * k;
    [this.sinCasas, this.verde, this.vereda] = [mano?.sinCasas, mano?.verde, mano?.vereda].map((l) => (l || []).map((a) => a.map(([u, v]) => [ex + (u * Math.cos(g) - v * Math.sin(g)) * k, ez + (u * Math.sin(g) + v * Math.cos(g)) * k])));
    this.firme = this.pistas.some((q) => q.s < 2);
    this.rodajes = (datos.rodajes || []).map((q) => ({ e: P(q.e), w: q.w * k, s: q.s ?? 0 }));
    this.plataformas = (datos.plataformas || []).map(P);
    // Los edificios. Los del Aeroparque que se hacen a mano (hitos/aeroparque.js) no se dibujan, pero ocupan igual.
    this.edificios = ["terminales", "hangares"].flatMap((t) => (datos[t] || []).map((q) => {
      const p = P(q.a);
      return { tipo: t, p, h: q.h, caja: caja(p), r: rectangulo(p) };
    })).filter((e) => e.r);
    this.torres = (datos.torres || []).map((t) => [...P(t)[0], t[2]]);
    this.mangas = (datos.mangas || []).map(P);
    this.asfalto = new Grilla();
    const pieza = (q, x0, x1, z0, z1) => this.asfalto.poner(q, x0 - LEJOS, x1 + LEJOS, z0 - LEJOS, z1 + LEJOS),
      tira = (a, b, w, tipo, s) => pieza({ a: a[0], b: a[1], ex: b[0] - a[0], ez: b[1] - a[1], w: w / 2, tipo, s }, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]));
    for (const q of this.pistas) tira(q.a, q.b, q.w, "pista", q.s);
    for (const q of this.rodajes) for (let n = 1; n < q.e.length; n++) tira(q.e[n - 1], q.e[n], q.w, "rodaje", q.s);
    this.placas = this.plataformas.map((p) => ({ p, caja: caja(p), tipo: "plataforma", s: 1 }));
    // De una plataforma, cada lado por su cuenta: con cientos de puntos, recorrerla entera en cada consulta eran segundos.
    for (const t of this.placas) t.p.forEach((a, n) => { const b = t.p[(n + 1) % t.p.length]; pieza({ a: a[0], b: a[1], ex: b[0] - a[0], ez: b[1] - a[1], w: 0, tipo: "plataforma", s: 1, de: t }, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])); });
    this.solidos = new Map(); // tesela → cápsulas del cerco, los aviones y los postes (las pone el dibujo)
    this.#murar();
    this.nodos = new Map();
    const xs = [...this.pistas.flatMap((q) => [q.a, q.b]), ...this.rodajes.flatMap((q) => q.e), ...this.plataformas.flat(), ...this.predio.flat(), ...this.edificios.flatMap((e) => e.p), ...this.sinCasas.flat()];
    this.limites = caja(xs);
    this.puestos = this.#puestos((datos.puestos || []).map(P));
    // Lo que contesta `overlaps` de world.js cuando pregunta por una calle.
    this.tramo = Object.assign([x, z, x + 1, z, 20, "service", x, x + 1, z, z], { lengthM: 1, oneway: 0, bridge: 0, pasillo: true });
  }
  /** Lo que arma hitos/aeroparque.js en lugar de este archivo. */
  aMano(e) {
    return this.id === "aep" && e.tipo === "terminales";
  }

  // ---------- Consultas ----------
  /** Distancia al borde del pavimento más cercano (negativa adentro) o Infinity pasados los 130 m. Deja en `this.uq` cuál es. */
  borde(x, z, tipo) {
    if (this.ux === x && this.uz === z && this.ut === tipo) return this.ud;
    let d = Infinity,
      cual = null;
    const lista = this.asfalto.en(x, z);
    if (!tipo || tipo === "plataforma")
      for (const t of this.placas) if (x > t.caja[0] && x < t.caja[1] && z > t.caja[2] && z < t.caja[3] && dentro(t.p, x, z)) (cual = t), (d = 0);
    const placa = cual;
    let m = LEJOS ** 2; // adentro de una plataforma, hasta su borde
    for (const t of lista) {
      if (tipo && t.tipo !== tipo) continue;
      const u = Math.max(0, Math.min(1, ((x - t.a) * t.ex + (z - t.b) * t.ez) / (t.ex * t.ex + t.ez * t.ez || 1))),
        q = (x - t.a - t.ex * u) ** 2 + (z - t.b - t.ez * u) ** 2;
      if (t.de && t.de === placa) {
        if (q < m) m = q;
      } else if (t.w || !placa) {
        const e = Math.sqrt(q) - t.w;
        if (e < d) (d = e), (cual = t.de || t);
      }
    }
    if (placa && -Math.sqrt(m) < d) (d = -Math.sqrt(m)), (cual = placa);
    if (d > LEJOS) d = Infinity;
    Object.assign(this, { ux: x, uz: z, ut: tipo, ud: d, uq: cual });
    return d;
  }
  /** Lejos de todo, para descartar rápido. */
  lejos(x, z, m = LEJOS) {
    const c = this.limites;
    return x < c[0] - m || x > c[1] + m || z < c[2] - m || z > c[3] + m;
  }
  /** Lo que se pisa, con los códigos de `playa` (world.js): 2 hormigón, 1 asfalto, 0 lo de siempre. */
  piso(x, z) {
    if (this.lejos(x, z, 0) || !(this.borde(x, z) <= 0)) return 0;
    return this.uq.s === 1 ? 2 : this.uq.s === 0 ? 1 : 0;
  }
  adentro(x, z) {
    return this.predio.some((p, k) => x > this.cajas[k][0] && x < this.cajas[k][1] && z > this.cajas[k][2] && z < this.cajas[k][3] && dentro(p, x, z));
  }
  enEdificio(x, z, m = 0) {
    return this.edificios.some((e) => x > e.caja[0] - m && x < e.caja[1] + m && z > e.caja[2] - m && z < e.caja[3] + m && (dentro(e.p, x, z) || (m > 0 && e.p.some((q, k) => closest(x, z, [...q, ...e.p[(k + 1) % e.p.length]]).d < m))));
  }
  /** Cuánto falta para lo que no puede tener una casa encima (negativo adentro): pavimento con su franja, y los edificios propios. */
  libre(x, z) {
    if (this.lejos(x, z)) return 999;
    if (this.edificios.length && this.enEdificio(x, z, 0.8)) return -1;
    return this.sinCasas.some((p) => dentro(p, x, z)) ? -1 : this.franja(x, z);
  }
  franja(x, z) {
    const d = Math.min(this.borde(x, z), 999);
    if (!this.firme) return d - 4;
    return Math.min(d - 6, this.borde(x, z, "pista") - (this.predio.length && this.adentro(x, z) ? 100 : 30));
  }
  /** Lo mismo para lo que crece (árboles, matas, cultivos) y lo suelto: además, todo el predio. */
  limpio(x, z) {
    if (this.lejos(x, z)) return 999;
    return this.predio.length && this.adentro(x, z) ? -1 : this.edificios.length && this.enEdificio(x, z, 0.8) ? -1 : this.franja(x, z);
  }
  #nodo(i, j, crudo) {
    const k = i * 65536 + j;
    let v = this.nodos.get(k);
    if (v !== undefined) return v;
    // Copernicus es un modelo de superficie: trae hangares, terminales y árboles como lomas. Se mira sólo cerca del pavimento
    // y se toma el tercio de abajo.
    const l = [];
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const x = this.x + i * NODO + a * 18,
          z = this.z + j * NODO + b * 18;
        if (this.borde(x, z) < 30) l.push(crudo(x, z));
      }
    v = l.length ? l.sort((p, q) => p - q)[Math.floor(l.length * 0.35)] : null;
    this.nodos.set(k, v);
    return v;
  }
  #nivel(i, j, crudo) {
    const k = "n" + i + "," + j;
    let v = this.nodos.get(k);
    if (v !== undefined) return v;
    let h = 0,
      w = 0;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const q = this.#nodo(i + a, j + b, crudo),
          p = a || b ? 0.5 : 1;
        if (q !== null) (h += q * p), (w += p);
      }
    v = w ? h / w : null;
    this.nodos.set(k, v);
    return v;
  }
  /** El terreno con el aeropuerto nivelado. crudo(x, z): el de antes. B-spline cuadrática: sin quiebres en la pista. */
  altura(x, z, crudo) {
    if (this.lejos(x, z)) return crudo(x, z);
    const d = this.borde(x, z),
      [A, B] = this.firme ? [35, 110] : [3, 30];
    if (d >= B) return crudo(x, z);
    const u = (x - this.x) / NODO,
      v = (z - this.z) / NODO,
      i = Math.round(u),
      j = Math.round(v),
      peso = (t) => [0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2],
      U = peso(u - i),
      V = peso(v - j);
    let h = 0,
      w = 0;
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const n = this.#nivel(i + a - 1, j + b - 1, crudo);
        if (n !== null) (h += n * U[a] * V[b]), (w += U[a] * V[b]);
      }
    if (!w) return crudo(x, z);
    h /= w;
    return d <= A ? h : h + (crudo(x, z) - h) * suave((d - A) / (B - A));
  }
  /** Una calle interna del mapa base que no va: la que corre sobre el pavimento (los caminos de la plataforma). */
  pisa(x, z, u, v) {
    if (this.lejos(x, z) && this.lejos(u, v)) return false;
    const n = Math.ceil(Math.hypot(u - x, v - z) / 6) || 1;
    let c = 0;
    for (let k = 0; k <= n; k++) if (this.borde(x + ((u - x) * k) / n, z + ((v - z) * k) / n) < -1.5) c++;
    return c > 0.6 * (n + 1);
  }
  /**
   * Lotes falsos (como un Forecourt) para que casas, árboles, cercos y matas dejen el lugar. Quien los usa mira sólo los que tiene a
   * menos de 60 m, y saca la casa que tenga la marca adentro: van donde está ocupado, uno cada 100 m y cada 50 en los bordes.
   */
  marcas(...q) {
    let r;
    const g = this.pasosMarcas(...q);
    while (!(r = g.next()).done);
    return r.value;
  }
  *pasosMarcas(X, Z, S) {
    const out = [],
      [x0, x1, z0, z1] = this.limites,
      P = 100,
      visto = new Map(),
      // Cada punto lo miran varias celdas vecinas.
      ocupa = (x, z) => {
        const k = Math.round(x) * 1e6 + Math.round(z);
        if (!visto.has(k)) visto.set(k, this.libre(x, z) < 0.8 ? 2 : this.limpio(x, z) < 0.8 ? 1 : 0);
        return visto.get(k);
      },
      poner = (x, z) => {
        const cerca = (f) => (u, v) => (Math.abs(u - x) > 60 || Math.abs(v - z) > 60 ? 999 : f.call(this, u, v));
        // Lo que no es de casas (los árboles de los accesos) no lleva la marca adentro de nada: `edge` contesta por cada punto.
        out.push({ x, z, pista: this, aero: true, taller: true, aw: 30, ad: 30, edge: cerca(this.libre), yardEdge: cerca(this.limpio), hit: () => false });
      };
    for (let a = Math.floor((Math.max(x0, X - 60) - this.x) / P); this.x + a * P < Math.min(x1, X + S + 60) + P / 2; a++)
      for (let b = Math.floor((Math.max(z0, Z - 60) - this.z) / P); this.z + b * P < Math.min(z1, Z + S + 60) + P / 2; b++) {
        const x = this.x + a * P,
          z = this.z + b * P,
          vecinos = [-50, 0, 50].flatMap((u) => [-50, 0, 50].map((v) => ocupa(x + u, z + v) === 2));
        yield 1;
        if (vecinos.every(Boolean)) {
          poner(x, z);
          continue;
        }
        for (const u of [-25, 25])
          for (const v of [-25, 25]) {
            const p = [0, -16, 16].flatMap((d) => [0, -16, 16].map((e) => [x + u + d, z + v + e])).find((p) => ocupa(...p));
            if (p) poner(...p);
          }
      }
    return out;
  }
  /** Cápsulas [ax, az, bx, bz, r] de collide.js a menos de R. */
  obstacles(x, z, R, out) {
    if (this.lejos(x, z, 20)) return;
    if (this.movil && closest(x, z, this.movil).d < R + this.movil[4]) out.push(this.movil); // el que está en la pista (vuelos.js)
    for (const m of this.muros) if (closest(x, z, m).d < R + m[4]) out.push(m);
    for (const g of this.solidos.values()) for (const m of g.en(x, z)) if (closest(x, z, m).d < R + m[4]) out.push(m);
  }
  hit(x, z) {
    if (this.lejos(x, z, 5)) return false;
    if (this.edificios.length && this.edificios.some((e) => !this.aMano(e) && !e.pasa && x > e.caja[0] && x < e.caja[1] && z > e.caja[2] && z < e.caja[3] && dentro(e.p, x, z))) return true;
    for (const g of this.solidos.values()) if (g.en(x, z).some((m) => closest(x, z, m).d < 1 + m[4])) return true;
    return false;
  }
  /** Los choques de una tesela (se pisan al volver a cargarla). */
  chocan(tesela, lista) {
    const g = new Grilla();
    for (const c of lista) g.poner(c, Math.min(c[0], c[2]) - 8, Math.max(c[0], c[2]) + 8, Math.min(c[1], c[3]) - 8, Math.max(c[1], c[3]) + 8);
    this.solidos.set(tesela, g);
  }
  /**
   * Un edificio de OSM contra las calles del juego, que son más anchas que las del mapa: cada pared que pisa una se corre hasta 6 m
   * hacia adentro si queda la mayor parte del edificio; si la calle lo cruza de lado a lado (los accesos cubiertos), queda `e.pasa` con los tramos de planta baja que sí van.
   */
  despejar(e, calle) {
    if (e.visto) return;
    e.visto = true;
    const p = e.p,
      n = p.length;
    let area = 0;
    for (let k = 0; k < n; k++) area += p[k][0] * p[(k + 1) % n][1] - p[(k + 1) % n][0] * p[k][1];
    const s = Math.sign(area),
      // Al correr una pared las esquinas no cuentan: las de al lado, que tocan la misma calle de punta, no zafarían nunca.
      pisa = (a, b, u, v, punta = 0) => {
        const L = Math.hypot(u - a, v - b),
          c = Math.max(1, Math.ceil(L / 3)),
          f = Math.ceil((Math.min(punta, L * 0.4) / (L || 1)) * c);
        for (let q = f; q <= c - f; q++) if (calle(a + ((u - a) * q) / c, b + ((v - b) * q) / c, 1)) return true;
        return false;
      };
    let toca = false,
      cruza = false;
    const lados = p.map(([a, b], k) => {
      const [u, v] = p[(k + 1) % n],
        L = Math.hypot(u - a, v - b) || 1,
        nx = (-(v - b) / L) * s, // hacia adentro
        nz = ((u - a) / L) * s;
      for (let d = 0; d <= 6; d++) if (!pisa(a + nx * d, b + nz * d, u + nx * d, v + nz * d, 8)) return (toca ||= d > 0), [a + nx * d, b + nz * d, (u - a) / L, (v - b) / L];
      toca = cruza = true;
      return [a, b, (u - a) / L, (v - b) / L];
    });
    // Lo que pasa por adentro sin tocar una pared, y hasta dónde llega: el hueco se mide desde la calle, que puede ser un viaducto.
    const adentro = (q) => {
      let r = false;
      for (let x = e.caja[0]; x <= e.caja[1]; x += 4)
        for (let z = e.caja[2]; z <= e.caja[3]; z += 4) {
          const o = dentro(q, x, z) && calle(x, z, 1);
          if (o) (r = true), (e.piso = Math.max(e.piso ?? -Infinity, calle.alto?.(x, z) ?? -Infinity));
        }
      return r;
    };
    if (!toca && !adentro(p)) return;
    if (!toca) cruza = true;
    if (!cruza) {
      const q = lados.map(([a, b, tx, tz], k) => {
        const [u, v, sx, sz] = lados[(k + n - 1) % n],
          D = tx * sz - tz * sx;
        // Dos paredes casi en línea no se cortan en ningún lado útil.
        if (Math.abs(D) < 0.2) return [a, b];
        const f = ((u - a) * sz - (v - b) * sx) / D;
        return [a + tx * f, b + tz * f];
      });
      let queda = 0;
      for (let k = 0; k < n; k++) queda += (q[k][0] * q[(k + 1) % n][1] - q[(k + 1) % n][0] * q[k][1]) * s;
      if (queda > Math.abs(area) * 0.65 && q.every((o, k) => Math.hypot(o[0] - p[k][0], o[1] - p[k][1]) < 30) && !q.some((o, k) => pisa(...o, ...q[(k + 1) % n])) && !adentro(q)) e.p = q;
      else cruza = true;
    }
    if (cruza) {
      e.pasa = [];
      adentro(p);
      p.forEach(([a, b], k) => {
        const [u, v] = p[(k + 1) % n],
          c = Math.max(1, Math.round(Math.hypot(u - a, v - b) / 4));
        for (let q = 0; q < c; q++) {
          const t = [a + ((u - a) * q) / c, b + ((v - b) * q) / c, a + ((u - a) * (q + 1)) / c, b + ((v - b) * (q + 1)) / c];
          if (!pisa(...t)) e.pasa.push(t);
        }
      });
    }
    this.#murar();
  }
  #murar() {
    this.muros = [];
    for (const e of this.edificios) if (!this.aMano(e)) for (const t of e.pasa || e.p.map((o, k) => [...o, ...e.p[(k + 1) % e.p.length]])) this.muros.push([...t, 0.1]);
  }
  // Dónde paran los aviones: la punta de cada guía, sin encimarse, adentro de la plataforma y lejos de los edificios.
  // El mapa no dice para qué lado se recorre la guía: la nariz va a la punta que está más cerca de un edificio.
  #puestos(guias) {
    const out = [],
      aEdificio = ([x, z]) => Math.min(400, ...this.edificios.map((e) => Math.max(e.caja[0] - x, x - e.caja[1], e.caja[2] - z, z - e.caja[3], 0)));
    for (let g of guias) {
      if (aEdificio(g[0]) < aEdificio(g.at(-1)) - 5) g = [...g].reverse();
      // La dirección, la del último tramo recto; con una guía de un solo tramo corto no se sabe.
      const n = g.at(-1);
      let k = g.length - 2;
      while (k > 0 && Math.hypot(g[k][0] - n[0], g[k][1] - n[1]) < 8) k--;
      const L = Math.hypot(n[0] - g[k][0], n[1] - g[k][1]);
      if (L < 6) continue;
      const tx = (n[0] - g[k][0]) / L,
        tz = (n[1] - g[k][1]) / L;
      // Largo del avión: el que entre (39 m un Airbus o Boeing de pasillo único, 32 un Embraer, 17 uno ejecutivo).
      for (const largo of [39, 32, 17]) {
        const f = largo / 39,
          C = [n[0] - tx * largo * 0.5, n[1] - tz * largo * 0.5],
          pts = [[0, 0], [largo * 0.5, 0], [largo * 0.95, 0], [largo * 0.55, largo * 0.45], [largo * 0.55, -largo * 0.45]].map(([a, o]) => [n[0] - tx * a - tz * o, n[1] - tz * a + tx * o]);
        // La nariz y la cola pueden asomar un poco de la plataforma; con el cuerpo o un ala en el pasto o en un rodaje, no.
        if (this.borde(...pts[1]) > -2 || pts.some((p) => this.borde(...p) > 7 || this.borde(...p, "pista") < 40 || this.enEdificio(...p, 2))) continue;
        if (out.some((o) => Math.hypot(o.C[0] - C[0], o.C[1] - C[1]) < (o.largo + largo) * 0.52)) continue;
        if (largo < 30 && this.id === "aep" && n[1] < this.z) continue;
        out.push({ x: n[0], z: n[1], C, tx, tz, largo, f, guia: g });
        break;
      }
    }
    // Tres de cada cuatro ocupados, siempre los mismos.
    return out.map((o, k) => ({ ...o, azar: Math.abs(Math.sin((o.x - this.x) * 12.99 + (o.z - this.z) * 78.23) * 43758.55) % 1, n: k })).map((o) => ({ ...o, vacio: o.azar > 0.76 }));
  }
}

// ---------- Superficies ----------
// Dígitos y letras de cabecera, en una grilla de 3 × 5 bloques: así son de verdad, rectos y altísimos.
const DIGITOS = { 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111", L: "100100100100111", R: "111101111110101", C: "111100100100111" };

/** La parte de un anillo donde f(punto) ≥ 0, con f lineal; null si no queda nada. */
function mitad(p, f) {
  const out = [];
  for (let k = 0, l = p.length - 1; k < p.length; l = k++) {
    const a = p[l],
      b = p[k],
      da = f(a),
      db = f(b);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (db >= 0) out.push(b);
  }
  return out.length < 3 ? null : out;
}
/** La parte de un anillo que cae en la caja [x0, x1, z0, z1]. */
function recortar(p, [x0, x1, z0, z1]) {
  for (const f of [(q) => q[0] - x0, (q) => x1 - q[0], (q) => q[1] - z0, (q) => z1 - q[1]]) if (!(p = mitad(p, f))) return null;
  return p;
}
/**
 * Un anillo en triángulos parejos: celdas de `paso` m, enteras adentro y recortadas en el borde. Partir los triángulos largos de
 * earcut daba diez veces más. sirve(x0, z0, paso): 0 no va, n va partida en n × n. Da triángulos, o null para la pausa.
 */
function* parches(anillo, paso, { X, Z, S }, sirve) {
  const [x0, x1, z0, z1] = caja(anillo);
  let n = 0;
  for (let i = Math.floor(Math.max(x0, X) / paso); i * paso < Math.min(x1, X + S); i++) {
    for (let j = Math.floor(Math.max(z0, Z) / paso); j * paso < Math.min(z1, Z + S); j++) {
      const como = sirve(i * paso, j * paso, paso);
      if (++n % 12 === 0) yield null;
      if (!como) continue;
      const lado = paso / como;
      for (let q = 0; q < como * como; q++) {
        // Hasta el borde de la tesela: la vecina sigue desde ahí.
        const a = Math.max(X, i * paso + (q % como) * lado),
          b = Math.max(Z, j * paso + Math.floor(q / como) * lado),
          c = Math.min(X + S, i * paso + ((q % como) + 1) * lado),
          d = Math.min(Z + S, j * paso + (Math.floor(q / como) + 1) * lado);
        if (c - a < 0.01 || d - b < 0.01) continue;
        const cruza = anillo.some((p, k) => {
          const o = anillo[(k + 1) % anillo.length];
          return Math.max(p[0], o[0]) >= a && Math.min(p[0], o[0]) <= c && Math.max(p[1], o[1]) >= b && Math.min(p[1], o[1]) <= d;
        });
        if (!cruza) {
          if (!dentro(anillo, (a + c) / 2, (b + d) / 2)) continue;
          yield [[a, b], [c, d], [c, b]];
          yield [[a, b], [a, d], [c, d]];
        } else {
          const p = recortar(anillo, [a, c, b, d]);
          if (!p) continue;
          const ids = earcut(p.flat());
          for (let k = 0; k < ids.length; k += 3) yield [p[ids[k]], p[ids[k + 2]], p[ids[k + 1]]];
        }
      }
    }
  }
}

/**
 * Pasto, pavimento y pintura de lo que cae en la tesela { X, Z, S }, en pasos. alto(x, z): el terreno ya nivelado.
 * calle(x, z, m): la calle [ax, az, bx, bz, ancho] que pasa a menos de m metros del punto, si hay.
 * lotes: { vereda, verde, suelo, pintura }, cada uno con tri(a, b, c, color, uv) y quad(a, b, c, d, color).
 */
export function* pasosAeropuerto(aero, alto, { X, Z, S }, lotes, calle = () => null) {
  // Todo mirando para arriba, venga como venga armado.
  const [vereda, verde, suelo, pintura] = [lotes.vereda, lotes.verde, lotes.suelo, lotes.pintura].map((l) => ({
    tri(a, b, c, color, uv) {
      if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0) return l.tri(a, b, c, color, uv);
      l.tri(a, c, b, color, uv && [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]]);
    },
    quad(a, b, c, d, color) {
      this.tri(a, b, c, color, [0, 0, 0, 0, 0, 0]);
      this.tri(a, c, d, color, [0, 0, 0, 0, 0, 0]);
    },
  }));
  const en = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
    cerca = (x, z, l) => x > X - l && x < X + S + l && z > Z - l && z < Z + S + l,
    Y = (x, z, h) => [x, alto(x, z) + h, z];
  // uv del pasto: cuánto se deshace (0 a 1, de 60 a 110 m del pavimento) y -7, la seña para el sombreador (world.js, DESHILACHA).
  // Cortado en seco, en Bariloche era una mancha amarilla sobre el suelo gris.
  const ralo = (o) => [suave((Math.min(LEJOS, aero.borde(...o)) - 60) / 48), -7];
  let cuenta = 0;
  // El pasto del predio, cortado parejo hasta 110 m del pavimento; más allá, el campo o la foto de siempre.
  for (const p of aero.predio) {
    if (!aero.firme) break;
    // Lo que queda entero abajo del pavimento no se dibuja (de lejos se peleaban las dos superficies). En la franja que empalma con
    // el terreno de siempre, celdas más chicas si no es llano.
    const sirve = (x, z, l) => {
      const d = aero.borde(x + l / 2, z + l / 2);
      if (d > 110 + l * 0.71) return 0;
      if (d < -l * 0.8) return 0;
      if (d < 0 && [[x, z], [x + l, z], [x, z + l], [x + l, z + l]].every((q) => aero.borde(...q) < -0.5)) return 0;
      return d > 25 && Math.abs(alto(x, z) + alto(x + l, z + l) - 2 * alto(x + l / 2, z + l / 2)) + Math.abs(alto(x + l, z) + alto(x, z + l) - 2 * alto(x + l / 2, z + l / 2)) > 0.12 ? 2 : 1;
    };
    for (const t of parches(p, 24, { X, Z, S }, sirve)) {
      if (!t) {
        yield 1;
        continue;
      }
      // El borde de afuera, a 110 m justos: por celdas quedaba una escalera.
      const q = t.some((o) => aero.borde(...o) > 110) ? mitad(t, (o) => 110 - Math.min(LEJOS, aero.borde(...o))) : t;
      if (q) for (let v = 2; v < q.length; v++) verde.tri(Y(...q[0], 0.01), Y(...q[v - 1], 0.01), Y(...q[v], 0.01), tono(t[0][0] - aero.x, t[0][1] - aero.z), [q[0], q[v - 1], q[v]].flatMap(ralo));
    }
  }
  yield 1;
  for (const [p, lote, h, color] of [...aero.vereda.map((p) => [p, vereda, 0, COLOR.vereda]), ...aero.verde.map((p) => [p, verde, 0.01, COLOR.pasto])]) {
    const c = caja(p);
    if (c[1] < X || c[0] > X + S || c[3] < Z || c[2] > Z + S) continue;
    // Cerca de una calle, cada pedacito se corta con el borde de ella: por celdas quedaba una escalera.
    const M = 1.5,
      cruza = (x, z, l) => calle(x, z, l * 0.71 + M);
    for (const t of parches(p, 8, { X, Z, S }, (x, z, l) => (cruza(x + l / 2, z + l / 2, l) ? 4 : 1))) {
      if (!t) {
        yield 1;
        continue;
      }
      let q = t;
      const m = medio(t);
      for (let v = 0; v < 3 && q; v++) {
        const c = calle(...medio(q), 1.5 + M);
        if (!c) break;
        const L = Math.hypot(c[2] - c[0], c[3] - c[1]) || 1,
          nx = -(c[3] - c[1]) / L,
          nz = (c[2] - c[0]) / L,
          lado = Math.sign((m[0] - c[0]) * nx + (m[1] - c[1]) * nz) || 1;
        q = mitad(q, ([x, z]) => ((x - c[0]) * nx + (z - c[1]) * nz) * lado - c[4] / 2 - M + 0.02);
      }
      if (!q || calle(...medio(q), M - 0.3)) continue;
      for (let v = 2; v < q.length; v++) lote.tri(...[q[0], q[v - 1], q[v]].map((o) => Y(...o, h)), color, [0, 0, 0, 0, 0, 0]);
    }
  }
  yield 1;
  // Una tira recta de `a` hacia (tx, tz), entre s0 y s1 y entre los costados o0 y o1.
  const R = (q, s, o, h) => Y(q.a[0] + q.tx * s - q.tz * o, q.a[1] + q.tz * s + q.tx * o, h),
    xz = (q, s, o) => [q.a[0] + q.tx * s - q.tz * o, q.a[1] + q.tz * s + q.tx * o];
  // Hormigón: uv = 100 + metros (las losas del sombreador de calles).
  const cuad = (lote, q, s0, s1, o0, o1, h, color, losas) => {
    const a = R(q, s0, o0, h),
      b = R(q, s1, o0, h),
      c = R(q, s1, o1, h),
      d = R(q, s0, o1, h);
    if (losas) {
      const v = (s, o) => [s, 101 + o - Math.min(o0, o1)]; // de 50 a 150 es hormigón
      lote.tri(a, b, c, color, [...v(s0, o0), ...v(s1, o0), ...v(s1, o1)]);
      lote.tri(a, c, d, color, [...v(s0, o0), ...v(s1, o1), ...v(s0, o1)]);
    } else {
      lote.tri(a, b, c, color, [0, 0, 0, 0, 0, 0]);
      lote.tri(a, c, d, color, [0, 0, 0, 0, 0, 0]);
    }
  };
  for (const p of aero.plataformas) {
    const r = rectangulo(p);
    if (!r) continue;
    const uv = ([x, z]) => [(x - r.x) * r.c + (z - r.z) * r.s, 0];
    const [x0, x1, z0, z1] = caja(p);
    if (x1 < X || x0 > X + S || z1 < Z || z0 > Z + S) continue;
    for (const t of parches(p, 24, { X, Z, S }, () => 1)) {
      if (!t) {
        yield 1;
        continue;
      }
      const [a, b, c] = t;
      // La segunda coordenada, de 101 a 130 (de 50 a 150 el sombreador pinta losas de 3,6 m): se le resta un múltiplo por triángulo.
      const q = [a, b, c].map(uv),
        k = [a, b, c].map(([x, z]) => (z - r.z) * r.c - (x - r.x) * r.s),
        base = Math.floor(Math.min(...k) / 3.6) * 3.6;
      q.forEach((o, n) => (o[1] = 100.8 + k[n] - base));
      suelo.tri(Y(...a, 0.03), Y(...b, 0.03), Y(...c, 0.03), COLOR.hormigon, q.flat());
    }
  }
  yield 1;
  // Rodajes: a tramos de 12 m, con un disco en cada quiebre. Lo que cae sobre la pista o la plataforma ya tiene piso.
  const tapado = (x, z) => aero.borde(x, z, "plataforma") < -1 || aero.borde(x, z, "pista") < -1;
  for (const q of aero.rodajes) {
    const hormigon = q.s === 1,
      color = hormigon ? COLOR.hormigon : COLOR.rodaje;
    for (let k = 1; k < q.e.length; k++) {
      const a = q.e[k - 1],
        b = q.e[k],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.2 || !cerca((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L)) continue;
      const t = { a, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L },
        n = Math.max(1, Math.ceil(L / 12));
      if (en(...b) && k < q.e.length - 1 && !tapado(...b))
        for (let g = 0; g < 10; g++) {
          const o = (f) => [b[0] + (Math.cos((f * Math.PI) / 5) * q.w) / 2, b[1] + (Math.sin((f * Math.PI) / 5) * q.w) / 2];
          suelo.tri(Y(...b, 0.035), Y(...o(g + 1), 0.035), Y(...o(g), 0.035), color, hormigon ? [0, 101.8, 0.1, 101.8, 0, 101.8] : [0, 0, 0, 0, 0, 0]);
        }
      for (let g = 0; g < n; g++) {
        const s0 = (L * g) / n,
          s1 = (L * (g + 1)) / n,
          [x, z] = xz(t, (s0 + s1) / 2, 0);
        if (!en(x, z)) continue;
        if (++cuenta % 50 === 0) yield 1;
        if (!tapado(...xz(t, s0, 0)) || !tapado(...xz(t, s1, 0))) for (const [o0, o1] of [[-q.w / 2, 0], [0, q.w / 2]]) cuad(suelo, t, s0, s1, o0, o1, 0.035, color, hormigon);
        if (aero.borde(x, z, "pista") > -2 || g % 2) cuad(pintura, t, s0, s1, -0.15, 0.15, 0.06, COLOR.amarillo);
      }
    }
  }
  yield 1;
  for (const q of aero.pistas) {
    if (!cerca((q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, q.L / 2 + 40) || q.s === 3) continue;
    const n = Math.ceil(q.L / 15),
      h = q.w / 2,
      firme = q.s < 2,
      color = [COLOR.asfalto, COLOR.hormigon, COLOR.tierra][q.s];
    for (let k = 0; k < n; k++) {
      const s0 = (q.L * k) / n,
        s1 = (q.L * (k + 1)) / n;
      if (!en(...xz(q, (s0 + s1) / 2, 0))) continue;
      if (++cuenta % 30 === 0) yield 1;
      for (const [f, g] of [[-1, -0.33], [-0.33, 0.33], [0.33, 1]]) cuad(suelo, q, s0, s1, f * h, g * h, 0.05, color, q.s === 1);
      if (firme) for (const l of [-1, 1]) cuad(pintura, q, s0, s1, l * (h - 1.2), l * (h - 0.4), 0.075, COLOR.blanco);
    }
    if (!firme) continue;
    yield 1;
    const raya = (s0, s1, o0, o1, c = COLOR.blanco) => {
      if (en(...xz(q, (s0 + s1) / 2, (o0 + o1) / 2))) cuad(pintura, q, s0, s1, o0, o1, 0.08, c);
    };
    if (q.desp) {
      // Umbral desplazado: flechas hacia la cabecera de verdad (la punta que toca la otra pista).
      const s = aero.pistas.some((o) => o !== q && Math.min(Math.hypot(o.a[0] - q.b[0], o.a[1] - q.b[1]), Math.hypot(o.b[0] - q.b[0], o.b[1] - q.b[1])) < 3) ? 1 : -1;
      for (let d = 25; d < q.L - 20; d += 50) {
        const m = s > 0 ? d : q.L - d;
        raya(Math.min(m, m + s * 20), Math.max(m, m + s * 20), -0.4, 0.4);
        for (const l of [-1, 1]) {
          const [x, z] = xz(q, m + s * 20, 0);
          if (en(x, z)) pintura.quad(R(q, m + s * 26, 0, 0.08), R(q, m + s * 24, 0, 0.08), R(q, m + s * 17, l * 2.6, 0.08), R(q, m + s * 19.5, l * 2.6, 0.08), COLOR.blanco);
        }
      }
      continue;
    }
    // Eje: trazos de 30 m cada 50. Entre los dos números de cabecera.
    for (let s = 75; s < q.L - 100; s += 50) raya(s, s + 30, -0.45, 0.45);
    yield 1;
    // Las dos cabeceras. A los pies de cada una, el rumbo con que se la usa: el número que más se le parece.
    const numeros = q.ref.split("/").map((t) => t.trim()).filter((t) => /^\d+[LRC]?$/.test(t));
    for (const s of [1, -1]) {
      const D = (d) => (s > 0 ? d : q.L - d),
        rumbo = ((Math.atan2(q.tx * s, -q.tz * s) * 180) / Math.PI + 360) % 360,
        falta = (t) => Math.abs(((parseInt(t) * 10 - rumbo + 540) % 360) - 180),
        num = [...numeros].sort((a, b) => falta(a) - falta(b))[0],
        r = (d0, d1, o0, o1) => raya(Math.min(D(d0), D(d1)), Math.max(D(d0), D(d1)), Math.min(o0 * s, o1 * s), Math.max(o0 * s, o1 * s));
      const barras = q.w >= 44 ? 6 : q.w >= 28 ? 4 : 3,
        paso = (h - 3) / barras;
      r(1, 2.2, -h, h);
      for (let k = 0; k < barras; k++) for (const l of [-1, 1]) r(6, 36, l * (1.5 + k * paso), l * (1.5 + k * paso + paso * 0.55));
      if (num) {
        // Visto al aterrizar: el número se lee con el pie hacia la cabecera. Bloques de 1 m de ancho y 2,4 de alto.
        const letras = [...(num.length === 1 ? "0" + num : num)],
          ancho = letras.length * 4.4 - 1.4;
        letras.forEach((c, n) => {
          const m = DIGITOS[c];
          for (let f = 0; f < 5; f++)
            for (let u = 0; u < 3; u++) if (m?.[f * 3 + u] === "1") r(48 + (4 - f) * 2.4, 48 + (5 - f) * 2.4, -ancho / 2 + n * 4.4 + u, -ancho / 2 + n * 4.4 + u + 1);
        });
      }
      if (q.L > 1200) {
        for (const l of [-1, 1]) {
          r(300, 345, l * h * 0.38, l * h * 0.38 + l * 6);
          for (const [d, c] of [[150, 3], [450, 2], [600, 1]]) for (let k = 0; k < c; k++) r(d, d + 22, l * (h * 0.38 + k * 2.6), l * (h * 0.38 + k * 2.6 + 1.6));
        }
      }
      yield 1;
    }
  }
  // Las guías de estacionamiento: la línea amarilla y la barra donde para la rueda de nariz.
  for (const o of aero.puestos) {
    if (!en(o.x, o.z)) continue;
    const t = { a: [o.x, o.z], tx: -o.tx, tz: -o.tz };
    for (let s = 0; s < o.largo + 6; s += 9) cuad(pintura, t, s, s + 9, -0.12, 0.12, 0.06, COLOR.amarillo);
    cuad(pintura, t, 4.6, 5, -1.6, 1.6, 0.062, COLOR.amarillo);
    yield 1;
  }
}

/** Los tramos del cerco del predio en la tesela: [ax, az, bx, bz] de a 3 m. calle(x, z): si pasa una calle por ahí (queda el portón). */
export function* pasosCerco(aero, { X, Z, S }, calle, out) {
  if (!aero.firme) return;
  let n = 0;
  for (const p of aero.predio)
    for (let k = 0; k < p.length; k++) {
      const [a, b] = p[k],
        [u, v] = p[(k + 1) % p.length],
        L = Math.hypot(u - a, v - b),
        c = Math.max(1, Math.round(L / 3));
      for (let g = 0; g < c; g++) {
        const q = [a + ((u - a) * g) / c, b + ((v - b) * g) / c, a + ((u - a) * (g + 1)) / c, b + ((v - b) * (g + 1)) / c],
          x = (q[0] + q[2]) / 2,
          z = (q[1] + q[3]) / 2;
        if (++n % 200 === 0) yield 1;
        if (x < X || x >= X + S || z < Z || z >= Z + S) continue;
        // Contra un edificio, el cerco es la pared; y sobre el pavimento no hay (dos predios que se tocan).
        if (aero.borde(x, z) < 1.5 || aero.enEdificio(x, z, 5) || [[x, z], [q[0], q[1]], [q[2], q[3]]].some(([u, v]) => calle(u, v, 2.4))) continue;
        out.push([...q, CERCO]);
      }
    }
}

// ---------- Cuáles ----------
let indice = null;
const bajarIndice = () => (indice ??= fetch("/aeropuertos/indice.json").then((r) => (r.ok ? r.json() : Promise.reject(Error(r.status)))).catch(() => ((indice = null), [])));
if (typeof document !== "undefined") bajarIndice();
const NINGUNO = [];
/** Los aeropuertos que tocan la tesela. Uno por mundo: los comparten sus teselas y quedan en `world.aeropuertos`. */
export async function aeropuertosCerca(world, project, X, Z, S, { lista = null, bajar = (id) => fetch("/aeropuertos/" + id + ".json").then((r) => (r.ok ? r.json() : Promise.reject(Error(r.status)))) } = {}) {
  const cerca = [];
  for (const [id, , lat, lon, rx, rz] of lista ?? (await bajarIndice())) {
    // Un grado son más de 80 km: el descarte grueso, sin trigonometría.
    const [u, v] = project(lat, lon),
      x = (u - world.x) * world.size,
      z = (v - world.z) * world.size;
    if (x < X - rx - 130 || x > X + S + rx + 130 || z < Z - rz - 130 || z > Z + S + rz + 130) continue;
    cerca.push([id, x, z, lat]);
  }
  if (!cerca.length) return NINGUNO;
  world.aeropuertos ??= [];
  world.aeropuertosPedidos ??= new Map();
  const listos = await Promise.all(cerca.map(([id, x, z, lat]) => {
    if (!world.aeropuertosPedidos.has(id))
      world.aeropuertosPedidos.set(id, bajar(id).then((datos) => {
        const a = new Aeropuerto(datos, { x, z, k: (world.size * 16384) / (40075017 * Math.cos((lat * Math.PI) / 180)) });
        world.aeropuertos.push(a);
        return a;
      }).catch((e) => {
        console.warn("aeropuerto", id, e);
        world.aeropuertosPedidos.delete(id);
        return null;
      }));
    return world.aeropuertosPedidos.get(id);
  }));
  return listos.filter(Boolean);
}
/** Todos los de la tesela como uno solo (casi siempre lo es), con lo que necesita world.js. null si no hay. */
export function juntos(lista) {
  if (!lista.length) return null;
  const l = lista;
  return {
  lista,
  altura: (x, z, crudo) => l.reduce((f, a) => (x, z) => a.altura(x, z, f), crudo)(x, z),
  pisa: (...q) => l.some((a) => a.pisa(...q)),
  adentro: (x, z) => l.some((a) => a.adentro(x, z) || a.borde(x, z) < 15),
  /** Para `overlaps`: el pavimento cuenta como una calle de servicio. */
  tapa: (x, z, pad) => l.find((a) => !a.lejos(x, z, 5) && a.borde(x, z) < pad)?.tramo,
  *marcas(...q) {
    const out = [];
    for (const a of l) out.push(...(yield* a.pasosMarcas(...q)));
    return out;
  },
  predios: l.flatMap((a) => a.predio),
  };
}
