// Agua de una tesela: mar, ríos, lagos y lagunas del mapa base (capa `water`). Sin three.js, para probarlo en node;
// lo que se dibuja está en agua-vista.js y quien lo usa para el terreno es relieve.js.
//
// Qué pasaba: cada tesela sacaba el nivel de cada espejo de su pedazo de orilla (la mediana del terreno), así que el
// mismo río tenía un corte en cada borde; el espejo se dibujaba con el polígono del mapa a ese nivel, y donde el
// terreno de al lado era más bajo quedaba una losa de agua en el aire; y el fondo se cavaba con una máscara de 4 m,
// en escalera.
//
// Ahora hay un campo por tesela, en una grilla de S/512 (~4 m) con nudos sobre el borde de la tesela:
// - `d`: distancia a la orilla en metros, positiva adentro del agua, exacta cerca de la orilla y con tope en ±TOPE (el
//   mapa trae unos 31 m de la vecina: con ese tope las dos teselas dan lo mismo en el borde).
// - el nivel de cada cuerpo de agua: sale del modelo de elevación, que tiene el agua aplanada. En el borde de la tesela
//   se mide sólo con lo que ven las dos (el terreno sobre la línea del borde), así coinciden, y adentro se reparte.
import { rasterize } from "./relieve.js";
import { NIVEL } from "../centro/centro.js";

export const CELDAS = 512; // celdas por lado
const M = 16, // celdas de margen
  N = CELDAS + 2 * M + 1; // nudos por lado
export const TOPE = 28;
// Cuánto queda el pelo de agua bajo el dato: el modelo da cotas de a medio metro y la playa arranca en la del agua.
export const BAJA = 0.25;
// En el centro porteño nivelado (centro.js) el agua va más abajo: los diques y el murallón de la Costanera.
export const BAJA_CENTRO = 2.6;
export const HONDO = 2.5; // lo más hondo que se cava (m)

// Lo que falta mirar en el juego queda apagado y se prende por la dirección: ?canales=1 (canales de piedra) y
// ?relleno=1 (el suelo casi negro de la Costanera, world.js).
const pedido = (k) => !!globalThis.location && new URLSearchParams(globalThis.location.search).get(k) === "1";
export const CANALES = pedido("canales"),
  RELLENO = pedido("relleno");

// Arroyos encauzados (La Cañada de Córdoba, el Cacique Guaymallén de Mendoza): el mapa trae el polígono del canal de
// piedra, no del agua. Va hondo, a pique y con un hilo de agua en el fondo.
const HILO = 0.35;
/**
 * Si un polígono de agua es un canal de ciudad, cuánto baja el agua desde la calle (m); si no, 0. rings: el polígono;
 * cauces: las líneas [{ cls, name, pts }] del mapa. Sólo canales y arroyos con nombre de canal o cañada: un arroyo
 * cualquiera que cruza un barrio puede tener la barranca de tierra.
 */
export function encauzado(cls, rings, cauces) {
  if (cls !== "river" && cls !== "canal") return 0;
  let area = 0,
    largo = 0;
  const r = rings[0];
  for (let k = 0, m = r.length - 1; k < r.length; m = k++) {
    area += r[m][0] * r[k][1] - r[k][0] * r[m][1];
    largo += Math.hypot(r[k][0] - r[m][0], r[k][1] - r[m][1]);
  }
  const ancho = Math.abs(area) / largo;
  if (!(ancho > 2.5 && ancho < 26)) return 0;
  const dentro = ([x, z]) => {
    let w = false;
    for (const a of rings)
      for (let k = 0, m = a.length - 1; k < a.length; m = k++)
        if (a[m][1] > z !== a[k][1] > z && x < a[m][0] + ((z - a[m][1]) * (a[k][0] - a[m][0])) / (a[k][1] - a[m][1])) w = !w;
    return w;
  };
  for (const c of cauces) {
    const hondo = c.cls === "canal" ? 1.8 : c.cls === "stream" && /cañada|canal\b/i.test(c.name || "") ? 3 : 0;
    if (!hondo) continue;
    // Cada 10 m del eje, no sólo en sus vértices: en un canal derecho están muy separados.
    for (let k = 1; k < c.pts.length; k++) {
      const [ax, az] = c.pts[k - 1],
        [bx, bz] = c.pts[k],
        n = Math.ceil(Math.hypot(bx - ax, bz - az) / 10);
      for (let s = 0; s <= n; s++) if (dentro([ax + ((bx - ax) * s) / (n || 1), az + ((bz - az) * s) / (n || 1)])) return hondo;
    }
  }
  return 0;
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Nivel del agua según cotas del terreno: el promedio de las que están entre el 20 y el 40 % más bajo. En el agua grande
 * es la meseta (el modelo la aplana); en un río angosto entre árboles o una laguna chica, lo que se cuela por abajo. No
 * salta si una muestra entra o no: las dos teselas de un borde ven la misma orilla con unos centímetros de diferencia. */
export function meseta(hs) {
  if (!hs.length) return null;
  const s = Float64Array.from(hs).sort(),
    a = 0.2 * s.length,
    b = 0.4 * s.length;
  let v = 0;
  for (let k = Math.floor(a); k < b; k++) v += s[k] * (Math.min(b, k + 1) - Math.max(a, k));
  return v / (b - a);
}

/** Lado del polígono que es el corte del mapa (la tesela trae un margen) y no una orilla. */
const recorte = (ax, az, bx, bz, X, Z, S) =>
  (Math.abs(ax - bx) < 0.01 && (ax < X - 5 || ax > X + S + 5)) || (Math.abs(az - bz) < 0.01 && (az < Z - 5 || az > Z + S + 5));

export class CampoAgua {
  /**
   * El armado, de a etapas de unos ms (relieve.js las corre con pausas); al terminar el campo queda listo.
   * box: { X, Z, S }; base(x, z): el terreno; polys: [{ rings, cls }]; arena: anillos de playa; urban(x, z): 0 a 1;
   * baja: cuánto baja el pelo de agua (m); centro: { peso(x, z), dem(x, z) } cerca del centro porteño.
   */
  *pasos({ X, Z, S }, base, polys, { arena = [], urban = null, baja = BAJA, centro = null } = {}) {
    const g = S / CELDAS,
      x0 = X - M * g,
      z0 = Z - M * g;
    Object.assign(this, { X, Z, S, g, x0, z0, polys });
    // 1. Qué polígono hay en cada nudo (con agujeros: las islas).
    const id = (this.id = new Uint16Array(N * N));
    polys.forEach((p, k) => rasterize(p.rings, x0 - g / 2, z0 - g / 2, N, N, g, id, k + 1));
    yield true;
    // 2. Orillas: la distancia exacta en la franja de los lados que tienen agua de un lado solo. Dos polígonos que se
    // tocan (la boca de un río en el mar) son un mismo cuerpo de agua.
    const d = (this.d = new Float32Array(N * N).fill(TOPE)),
      who = (this.who = id.slice()),
      padre = [0, ...polys.map((_, k) => k + 1)];
    const raiz = (k) => {
      while (padre[k] !== k) k = padre[k] = padre[padre[k]];
      return k;
    };
    const nudo = (x, z) => {
      const i = Math.round((x - x0) / g),
        j = Math.round((z - z0) / g);
      return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
    };
    this.orillas = [];
    for (let k = 0; k < polys.length; k++)
      for (const ring of polys[k].rings) {
        const m = ring.length - 1,
          open = m > 0 && (ring[0][0] !== ring[m][0] || ring[0][1] !== ring[m][1]);
        for (let q = open ? 0 : 1; q <= m; q++) {
          const [ax, az] = ring[q ? q - 1 : m],
            [bx, bz] = ring[q],
            L = Math.hypot(bx - ax, bz - az);
          if (L < 1e-6 || recorte(ax, az, bx, bz, X, Z, S)) continue;
          const n = Math.ceil(L / 8),
            len = L / n,
            ux = (bx - ax) / L,
            uz = (bz - az) / L;
          for (let s = 0; s < n; s++) {
            const px = ax + ux * len * s,
              pz = az + uz * len * s,
              qx = px + ux * len,
              qz = pz + uz * len,
              mx = (px + qx) / 2,
              mz = (pz + qz) / 2,
              a = nudo(mx - uz * g * 0.9, mz + ux * g * 0.9),
              b = nudo(mx + uz * g * 0.9, mz - ux * g * 0.9);
            if (a < 0 || b < 0) continue;
            if (id[a] && id[b]) {
              // Un canal hondo no toma el nivel del río en el que entra.
              if (id[a] !== id[b] && !polys[id[a] - 1].hondo === !polys[id[b] - 1].hondo) padre[raiz(id[a])] = raiz(id[b]);
              continue;
            }
            // Con la normal hacia la tierra.
            const out = id[a] ? 1 : -1;
            this.orillas.push([px, pz, qx, qz, uz * out, -ux * out, k + 1]);
            const i0 = Math.max(0, Math.ceil((Math.min(px, qx) - x0) / g - 2)),
              i1 = Math.min(N - 1, Math.floor((Math.max(px, qx) - x0) / g + 2)),
              j0 = Math.max(0, Math.ceil((Math.min(pz, qz) - z0) / g - 2)),
              j1 = Math.min(N - 1, Math.floor((Math.max(pz, qz) - z0) / g + 2));
            for (let j = j0; j <= j1; j++)
              for (let i = i0; i <= i1; i++) {
                const x = x0 + i * g,
                  z = z0 + j * g,
                  t = Math.min(len, Math.max(0, (x - px) * ux + (z - pz) * uz)),
                  e = Math.hypot(x - px - ux * t, z - pz - uz * t),
                  c = j * N + i;
                if (e < d[c]) {
                  d[c] = e;
                  if (!id[c]) who[c] = k + 1;
                }
              }
          }
        }
        yield;
      }
    // 3. El resto, de vecino en vecino (dos pasadas), con el polígono más cercano para la tierra.
    const h = g * Math.SQRT2;
    const pasada = function* (from, to, step) {
      for (let j = from; j !== to; j += step) {
        const J = j - step;
        for (let i = step > 0 ? 0 : N - 1; i >= 0 && i < N; i += step) {
          const c = j * N + i,
            I = i - step,
            K = i + step;
          let v = d[c],
            w = -1;
          if (I >= 0 && I < N && d[c - step] + g < v) (v = d[c - step] + g), (w = c - step);
          if (J >= 0 && J < N) {
            const o = J * N + i;
            if (d[o] + g < v) (v = d[o] + g), (w = o);
            if (I >= 0 && I < N && d[o - step] + h < v) (v = d[o - step] + h), (w = o - step);
            if (K >= 0 && K < N && d[o + step] + h < v) (v = d[o + step] + h), (w = o + step);
          }
          if (w >= 0) {
            d[c] = v;
            if (!id[c]) who[c] = who[w];
          }
        }
        if ((j & 63) === 0) yield true;
      }
    };
    yield* pasada(0, N, 1);
    yield* pasada(N - 1, -1, -1);
    for (let c = 0; c < d.length; c++) if (!id[c]) d[c] = -d[c];
    this.raiz = padre.map((_, k) => raiz(k));
    yield true;
    // 4. Playa y murallón: 0 o 1 en cada nudo.
    this.playa = arena.length ? rasterize(arena, x0 - g / 2, z0 - g / 2, N, N, g) : null;
    yield true;
    this.muro = null;
    this.murallon = [];
    for (const p of polys) {
      p.area = 0;
      for (const r of p.rings) {
        let s = 0;
        for (let k = 1; k < r.length; k++) s += r[k - 1][0] * r[k][1] - r[k][0] * r[k - 1][1];
        p.area = Math.max(p.area, Math.abs(s) / 2);
      }
    }
    if (urban) this.murallones(urban);
    yield true;
    // 5. Niveles. En la mezcla con el centro porteño (centro.js) salen del terreno de verdad y se mezclan al leerlos: el
    // río es plano y el suelo de la mezcla no.
    this.centro = centro;
    yield* this.niveles(centro ? centro.dem : base, baja);
    return this;
  }
  /** Tramos de orilla de ciudad, sin playa: van con murallón y baranda. */
  murallones(urban) {
    const { x0, z0, g, polys } = this;
    for (const o of this.orillas) {
      const [ax, az, bx, bz, nx, nz, k] = o,
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      const canal = polys[k - 1].hondo;
      // El canal corre entre dos avenidas, lejos de los edificios: ahí `urban` da campo, y paredes tiene siempre.
      if (!canal && (polys[k - 1].area < 6000 || urban(mx + nx * 14, mz + nz * 14) < 0.75)) continue;
      // Playa a menos de 15 m, o tierra angosta (una escollera, un muelle): sin murallón.
      if (this.en1(this.playa, mx + nx * 4, mz + nz * 4) || this.en1(this.playa, mx + nx * 15, mz + nz * 15) || this.en1(this.id, mx + nx * 12, mz + nz * 12)) continue;
      this.murallon.push(o);
      this.muro ??= new Uint8Array(N * N);
      const r = 3;
      for (let j = Math.max(0, Math.floor((Math.min(az, bz) - z0) / g) - r); j <= Math.min(N - 1, Math.ceil((Math.max(az, bz) - z0) / g) + r); j++)
        for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - x0) / g) - r); i <= Math.min(N - 1, Math.ceil((Math.max(ax, bx) - x0) / g) + r); i++)
          this.muro[j * N + i] = 1;
    }
  }
  /** Valor de una máscara en el nudo más cercano. */
  en1(mask, x, z) {
    if (!mask) return 0;
    const i = Math.round((x - this.x0) / this.g),
      j = Math.round((z - this.z0) / this.g);
    return i < 0 || j < 0 || i >= N || j >= N ? 0 : mask[j * N + i];
  }
  *niveles(base, baja) {
    const { X, Z, S, g, id, raiz } = this,
      cuerpos = new Map();
    const de = (k) => {
      let c = cuerpos.get(k);
      if (!c) cuerpos.set(k, (c = { tramos: [], centros: [] }));
      return c;
    };
    // Adentro de cada polígono: una muestra cada 8 nudos (cada 2 en los chicos).
    const hs = this.polys.map(() => []),
      sx = new Float64Array(this.polys.length),
      sz = new Float64Array(this.polys.length);
    for (const step of [8, 2]) {
      const falta = hs.map((l) => l.length < 12);
      if (!falta.some(Boolean)) break;
      for (let j = M; j <= M + CELDAS; j += step)
        for (let i = M; i <= M + CELDAS; i += step) {
          const k = id[j * N + i];
          if (!k || !falta[k - 1]) continue;
          const x = this.x0 + i * g,
            z = this.z0 + j * g;
          hs[k - 1].push(base(x, z));
          sx[k - 1] += x;
          sz[k - 1] += z;
        }
      yield true;
    }
    hs.forEach((l, k) => {
      if (l.length) de(raiz[k + 1]).centros.push({ x: sx[k] / l.length, z: sz[k] / l.length, v: meseta(l) });
    });
    // En las cuatro esquinas de la tesela y sobre sus bordes: sólo con el terreno, que las vecinas ven igual.
    const esquina = (x, z) => {
      const l = [];
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) l.push(base(x + a * 20, z + b * 20));
      return meseta(l);
    };
    for (let e = 0; e < 4; e++) {
      const at = (k) => (e === 0 ? [k, 0] : e === 1 ? [k, CELDAS] : e === 2 ? [0, k] : [CELDAS, k]);
      let run = null;
      const cierra = () => {
        if (!run) return;
        const ends = [run.a, run.b].map((k) => (k === 0 || k === CELDAS ? esquina(X + at(k)[0] * g, Z + at(k)[1] * g) : null));
        de(run.k).tramos.push({ e, a: run.a * g, b: run.b * g, v: meseta(run.l), ends });
        run = null;
      };
      for (let k = 0; k <= CELDAS; k += 2) {
        const [i, j] = at(k),
          w = raiz[id[(j + M) * N + i + M]];
        if (!w || (run && run.k !== w)) cierra();
        if (!w) continue;
        run ??= { k: w, a: k, l: [] };
        run.b = k;
        run.l.push(base(X + i * g, Z + j * g));
      }
      cierra();
      yield true;
    }
    this.cuerpos = new Map();
    for (const [k, c] of cuerpos) {
      const all = [...c.centros.map((p) => p.v), ...c.tramos.flatMap((t) => [t.v, ...t.ends.filter((v) => v != null)])];
      if (Math.max(...all) - Math.min(...all) < 0.02) {
        this.cuerpos.set(k, { fijo: all[0] - (this.polys[k - 1].hondo || baja) });
        continue;
      }
      this.cuerpos.set(k, { ...c, baja: this.polys[k - 1].hondo || baja });
    }
    // Niveles ya calculados, por nudo (sólo los cuerpos de agua con pendiente).
    this.cotas = [...this.cuerpos.values()].some((c) => c.tramos) ? new Float32Array(N * N).fill(NaN) : null;
  }
  /** Un río que baja: cada tramo del borde tira con 1/distancia² y lo de adentro, como si estuviera a 300 m. */
  reparte(c, x, z) {
    if (c.ejes) {
      let d = Infinity,
        y = 0;
      for (const { pts, h } of c.ejes)
        for (let k = 1; k < pts.length; k++) {
          const [ax, az] = pts[k - 1],
            ex = pts[k][0] - ax,
            ez = pts[k][1] - az,
            t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))),
            e = (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2;
          if (e < d) (d = e), (y = h[k - 1] + (h[k] - h[k - 1]) * t);
        }
      return y - c.baja;
    }
    const { X, Z, S } = this;
    let w = 0,
      v = 0;
    for (const t of c.tramos) {
      const along = t.e < 2 ? x - X : z - Z,
        across = t.e === 0 ? z - Z : t.e === 1 ? z - Z - S : t.e === 2 ? x - X : x - X - S,
        s = Math.min(t.b, Math.max(t.a, along)),
        blend = Math.min(120, Math.max(1, (t.b - t.a) / 2));
      let y = t.v;
      if (t.ends[0] != null) y += (t.ends[0] - y) * (1 - smooth(0, blend, s - t.a));
      if (t.ends[1] != null) y += (t.ends[1] - y) * (1 - smooth(0, blend, t.b - s));
      const q = 1 / (across * across + (along - s) ** 2 + 1e-4);
      w += q;
      v += q * y;
    }
    for (const p of c.centros) {
      const q = 1 / ((x - p.x) ** 2 + (z - p.z) ** 2 + 90000);
      w += q;
      v += q * p.v;
    }
    return v / w - c.baja;
  }
  /** Distancia a la orilla (m): positiva adentro del agua, tope ±TOPE. */
  orilla(x, z) {
    return this.lee(this.d, x, z, -TOPE);
  }
  /** Una grilla de nudos, bilineal. */
  lee(grid, x, z, afuera = 0) {
    if (!grid) return afuera;
    const u = (x - this.x0) / this.g,
      v = (z - this.z0) / this.g,
      a = Math.floor(u),
      b = Math.floor(v);
    if (!(a >= 0 && b >= 0 && a < N - 1 && b < N - 1)) return afuera;
    const f = u - a,
      e = v - b,
      p = b * N + a;
    return (grid[p] * (1 - f) + grid[p + 1] * f) * (1 - e) + (grid[p + N] * (1 - f) + grid[p + N + 1] * f) * e;
  }
  /** Nivel del pelo de agua del cuerpo más cercano a (x, z), o null si no hay a menos de TOPE. */
  nivel(x, z) {
    const i = Math.round((x - this.x0) / this.g),
      j = Math.round((z - this.z0) / this.g);
    if (!(i >= 0 && j >= 0 && i < N && j < N)) return null;
    const k = this.who[j * N + i];
    return k ? this.nivelDe(this.raiz[k], x, z) : null;
  }
  nivelDe(k, x, z) {
    const h = this.nivelDato(k, x, z),
      q = this.centro && h != null ? this.centro.peso(x, z) : 0;
    return q ? h + (NIVEL - BAJA_CENTRO - h) * q : h;
  }
  /**
   * Nivel de un canal de piedra según el eje (relieve.js: pts [[x, z], ...] y la altura de la calle h, ya suavizada y que
   * nunca sube aguas abajo). Con las cotas más bajas del polígono, donde la calle sube quedaba a 7 m de hondo.
   */
  perfil(pts, h) {
    const canales = new Map();
    pts.forEach(([x, z]) => {
      const k = this.orilla(x, z) > 0 && this.canal(x, z) ? this.en1(this.who, x, z) : 0;
      if (k) canales.set(this.raiz[k], this.polys[k - 1].hondo);
    });
    for (const [k, hondo] of canales) {
      const c = this.cuerpos.get(k),
        ejes = [...(c?.ejes || []), { pts, h }];
      this.cuerpos.set(k, { tramos: [], centros: [], ejes, baja: hondo });
      this.cotas ??= new Float32Array(N * N).fill(NaN);
      for (let p = 0; p < N * N; p++) if (this.raiz[this.who[p]] === k) this.cotas[p] = NaN;
    }
  }
  nivelDato(k, x, z) {
    const c = this.cuerpos.get(k);
    if (!c) return null;
    if (!c.tramos) return c.fijo;
    const u = Math.min(N - 1.001, Math.max(0, (x - this.x0) / this.g)),
      v = Math.min(N - 1.001, Math.max(0, (z - this.z0) / this.g)),
      a = Math.floor(u),
      b = Math.floor(v),
      f = u - a,
      e = v - b;
    const at = (i, j) => {
      const p = j * N + i,
        propio = this.raiz[this.who[p]] === k,
        y = propio ? this.cotas[p] : NaN;
      if (y === y) return y;
      const n = this.reparte(c, this.x0 + i * this.g, this.z0 + j * this.g);
      return propio ? (this.cotas[p] = n) : n;
    };
    if (f < 1e-6 && e < 1e-6) return at(a, b);
    return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - e) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * e;
  }
  /** Cuánto sobresale la tierra a `m` metros de la orilla: un lomo de medio metro (con murallón, 1,3 m) que se pierde
   * después de los 8 m. Sin él, donde el modelo da la tierra más baja que el agua, el espejo quedaba en el aire. */
  lomo(m, x, z) {
    const w = this.lee(this.muro, x, z);
    return Math.min((0.3 + 0.9 * w) * m, 0.45 + 0.85 * w) - Math.max(0, m - 8) * 0.12;
  }
  /** Terreno para las calles: el dato, y cerca del agua nunca más bajo que ella (un terraplén que la cruza va encima). */
  piso(x, z, h) {
    const s = this.orilla(x, z);
    if (s <= -TOPE) return h;
    const L = this.nivel(x, z);
    if (L == null) return h;
    return Math.max(h, s >= 0 ? L + 0.6 : L + Math.max(this.lomo(-s, x, z), 0.6 + 0.05 * s));
  }
  /** El terreno con el agua: el fondo adentro y la orilla afuera. */
  suelo(x, z, h) {
    const s = this.orilla(x, z);
    if (s <= -TOPE) return h;
    const L = this.nivel(x, z);
    if (L == null) return h;
    const muro = this.lee(this.muro, x, z);
    // El fondo: contra un murallón, a pique; en el mar abierto y la playa, tendido.
    const canal = this.canal(x, z) && muro;
    if (s >= 0) return Math.min(h, L - Math.min(canal ? HILO : HONDO, (this.tendido(x, z) + 1.5 * muro) * s));
    const m = -s,
      bajo = L + this.lomo(m, x, z);
    if (h <= bajo) return bajo;
    // La barranca del modelo llega de a poco: la playa, en 25 m; con murallón, en 2.
    const arena = this.lee(this.playa, x, z);
    return bajo + (h - bajo) * smooth(0, canal ? 0.7 : 7 + 18 * arena - 5 * (1 - arena) * muro, m);
  }
  /** Si el agua más cercana es un canal de piedra (encauzado). */
  canal(x, z) {
    const k = this.en1(this.who, x, z);
    return !!k && !!this.polys[k - 1].hondo;
  }
  /** Lo que pinta el piso (world.js): [arena, humedad], de 0 a 1. El mar sin playa en el mapa lleva una franja angosta. */
  pinta(x, z) {
    const s = this.orilla(x, z);
    let arena = this.lee(this.playa, x, z);
    if (s <= -TOPE) return [arena, 0];
    if (arena < 1 && s > -14 && this.tendido(x, z) < 0.2) arena = Math.max(arena, (1 - this.lee(this.muro, x, z)) * (1 - smooth(5, 14, -s)));
    // Contra un murallón no hay barro: la vereda y el pasto llegan hasta la pared.
    return [arena, (1 - smooth(1, 14, -s)) * (1 - this.lee(this.muro, x, z))];
  }
  /** Pendiente del fondo al entrar al agua. */
  tendido(x, z) {
    const k = this.en1(this.who, x, z);
    return k && this.polys[k - 1].cls === "ocean" ? 0.1 : 0.4;
  }
}

/**
 * Agua en (x, z): { nivel, hondo } (altura del pelo de agua y metros hasta el fondo) o null. No mira puentes: el que anda
 * por uno tiene que comparar su altura con `nivel`. campo: CampoAgua o null; suelo(x, z): la altura del terreno;
 * cursos: los de relieve.js cerca del punto ([{ stream, k }]).
 */
export function aguaEn(campo, suelo, x, z, cursos) {
  let nivel = null;
  if (campo && campo.orilla(x, z) > 0) nivel = campo.nivel(x, z);
  // Los arroyos se dibujan 12 cm bajo su nivel (relieve.js, cintas).
  const curso = nivel == null;
  if (curso)
    for (const { stream: s, k } of cursos || []) {
      if (!s) continue;
      const [ax, az] = s.pts[k - 1],
        [bx, bz] = s.pts[k],
        L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
        t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2));
      if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < s.half) nivel = Math.max(nivel ?? -Infinity, s.water[k - 1] + (s.water[k] - s.water[k - 1]) * t);
    }
  if (nivel == null) return null;
  const hondo = nivel - suelo(x, z);
  return hondo > 0.02 ? (curso ? { nivel, hondo, curso } : { nivel, hondo }) : null;
}

// Cómo es el mar en cada lugar de la costa: [lat, lon, color, oleaje, espuma, claridad]. Colores a ojo de fotos
// aéreas; entre uno y otro se mezcla por distancia.
const COSTA = [
  [-34.3, -58.5, 0x6a5a40, 0.2, 0.06, 0],
  [-34.6, -58.2, 0x6a5a40, 0.22, 0.08, 0],
  [-35.0, -57.3, 0x625740, 0.3, 0.2, 0.05],
  [-35.7, -56.9, 0x5a5c48, 0.5, 0.5, 0.1],
  [-36.5, -56.7, 0x41564b, 0.85, 0.9, 0.2],
  [-38.0, -57.5, 0x2a4d50, 1, 1, 0.3],
  [-38.9, -61.3, 0x34544c, 0.8, 0.9, 0.25],
  [-38.85, -62.2, 0x5a5842, 0.25, 0.1, 0],
  [-40.8, -65.0, 0x1d5561, 0.6, 0.6, 0.7],
  [-42.75, -65.0, 0x194f5e, 0.45, 0.4, 0.7],
  [-45.86, -67.45, 0x1d4853, 0.9, 0.9, 0.4],
  [-51.6, -69.0, 0x34504b, 0.7, 0.6, 0.1],
  [-53.8, -67.7, 0x274850, 0.8, 0.8, 0.2],
  [-54.82, -68.3, 0x193b46, 0.35, 0.12, 0.45],
];
const lineal = (hex) => [16, 8, 0].map((s) => (((hex >> s) & 255) / 255 + 0.055) / 1.055).map((v) => v ** 2.4);
/** { color (lineal), oleaje, espuma, claridad } del agua de clase `cls` en (lat, lon); area en m². */
export function aspecto(cls, lat, lon, area = 0) {
  // El Plata está en el mapa dos veces: como río y como mar.
  const plata = lat < -34.15 && lat > -35.6 && lon > -58.62 && lon < -56;
  if (cls === "ocean" || (plata && cls === "river" && area > 1.5e6)) {
    const out = [0, 0, 0, 0, 0, 0];
    let w = 0;
    for (const [a, o, hex, ...r] of COSTA) {
      const q = 1 / ((a - lat) ** 2 + ((o - lon) * 0.78) ** 2 + 0.01) ** 2;
      w += q;
      [...lineal(hex), ...r].forEach((v, k) => (out[k] += v * q));
    }
    for (let k = 0; k < 6; k++) out[k] /= w;
    return { color: out.slice(0, 3), oleaje: out[3], espuma: out[4], claridad: out[5] };
  }
  const quieta = cls !== "river" && cls !== "stream" && cls !== "canal",
    grande = smooth(2e5, 2e6, area),
    da = (hex, claridad, espuma = 0) => ({ color: lineal(hex), oleaje: quieta ? 0.12 + 0.3 * grande : 0.14 + 0.12 * grande, espuma, claridad });
  if (lat < -36 && lon < -69.8) return quieta ? da(0x123c50, 0.8, 0.1 * grande) : da(0x265a5c, 0.8);
  if (lat < -38.5) return da(quieta ? 0x2a4e52 : 0x31595a, 0.5);
  if (lon > -61.5 && lat > -35.2) return quieta && area < 4e5 ? da(0x48452e, 0.1) : da(0x64523a, 0);
  if (lat < -33.5 && lon > -65) return da(quieta ? 0x50543d : 0x574f37, 0.1);
  return da(quieta ? 0x2b4a45 : 0x565238, 0.35);
}

/**
 * Malla del agua: { position, agua (orilla, oleaje, espuma, claridad), color, index }. Celdas de ~4 m en la orilla y hasta 64
 * veces más grandes adentro, sin grietas (cada celda sigue los vértices de sus vecinas más chicas). Pasa 6 m la orilla:
 * el corte contra la tierra lo hace el terreno, que ahí ya está más alto. ver(cls, x, z, area): `aspecto`.
 */
const BORDE = -6;
export function* mallaPasos(campo, ver) {
  const { d, who, raiz, polys, g, X, Z, S } = campo,
    W = CELDAS + 1,
    at = (i, j) => d[(j + M) * N + i + M],
    used = new Uint8Array(W * W),
    cells = [],
    todo = [];
  for (let j = 0; j < CELDAS; j += 64) for (let i = 0; i < CELDAS; i += 64) todo.push([i, j, 64]);
  while (todo.length) {
    const [i, j, q] = todo.pop();
    let lo = Infinity,
      hi = -Infinity;
    for (let b = j; b <= j + q; b++)
      for (let a = i; a <= i + q; a++) {
        const v = at(a, b);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    if (hi <= BORDE) continue;
    // Grande sólo donde todo es igual (lejos de la orilla).
    if (q === 1 || lo >= TOPE - 0.01 || (q === 2 && lo > 4) || (q === 4 && lo > 14)) {
      cells.push([i, j, q]);
      used[j * W + i] = used[j * W + i + q] = used[(j + q) * W + i] = used[(j + q) * W + i + q] = 1;
    } else for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) todo.push([i + (a * q) / 2, j + (b * q) / 2, q / 2]);
    if (q === 64) yield;
  }
  yield true;
  const position = [],
    agua = [],
    color = [],
    index = [],
    nv = new Map(),
    vistas = new Map();
  // Lo que cambia con el lugar, en las cuatro esquinas de la tesela: en el borde da igual que en la vecina.
  const vista = (k, f, e) => {
    let c = vistas.get(k);
    if (!c) {
      const p = polys[k - 1];
      c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => {
        const v = ver(p.cls, X + a * S, Z + b * S, p.area || 0);
        return [v.oleaje, v.espuma, v.claridad, ...v.color];
      });
      vistas.set(k, c);
    }
    return c[0].map((v, n) => (v * (1 - f) + c[1][n] * f) * (1 - e) + (c[2][n] * (1 - f) + c[3][n] * f) * e);
  };
  const vertex = (i, j) => {
    const key = j * W + i;
    let v = nv.get(key);
    if (v !== undefined) return v;
    nv.set(key, (v = nv.size));
    const c = (j + M) * N + i + M,
      x = X + i * g,
      z = Z + j * g,
      k = who[c] || 1,
      [ole, esp, cla, r, gr, b] = vista(k, i / CELDAS, j / CELDAS);
    position.push(x, campo.nivelDe(raiz[k], x, z) ?? 0, z);
    agua.push(d[c], ole, esp, cla);
    color.push(r, gr, b);
    return v;
  };
  let n = 0;
  for (const [i, j, q] of cells) {
    // El contorno, en el sentido que mira para arriba, con los vértices de las vecinas.
    const v = [];
    for (let k = 0; k < q; k++) if (used[(j + k) * W + i]) v.push(vertex(i, j + k));
    for (let k = 0; k < q; k++) if (used[(j + q) * W + i + k]) v.push(vertex(i + k, j + q));
    for (let k = q; k > 0; k--) if (used[(j + k) * W + i + q]) v.push(vertex(i + q, j + k));
    for (let k = q; k > 0; k--) if (used[j * W + i + k]) v.push(vertex(i + k, j));
    if (v.length === 4) index.push(v[0], v[1], v[2], v[0], v[2], v[3]);
    else {
      const c = vertex(i + q / 2, j + q / 2);
      for (let k = 0; k < v.length; k++) index.push(c, v[k], v[(k + 1) % v.length]);
    }
    if ((++n & 511) === 0) yield true;
  }
  return { position, agua, color, index };
}

/** Segundos que flota antes de llenarse, y cuándo reaparece en la calle. */
export const FLOTA = 2.2,
  VUELVE = 5.5;
/**
 * El auto en el agua, por paso, antes de `drive` (rigid.js) o de `step` (physics.js). agua: { nivel, hondo } de `aguaEn` o
 * null. Deja en p.push la fuerza (rigid.js la suma): flota con la trompa pesada, se llena y se hunde. En lo playo (menos
 * de 1,1 m) sólo frena, como un vado. Devuelve null (seco), "vado", "flota", "hunde" o "vuelve": hay que ponerlo en la
 * calle. Con dt = 0 no cambia nada. Sobre un puente la altura del auto está por encima del nivel: no lo toca.
 */
export function chapuzon(p, agua, dt) {
  if (!(dt > 0)) return p.mojado?.estado ?? null;
  const rb = p.drift ? null : p.rb,
    C = p.spec || p.rb?.C || {},
    hcg = C.hcg || 0.5,
    alto = rb ? rb.P[1] - hcg : (p.lift || 0) > 0.5 ? Infinity : agua ? agua.nivel - agua.hondo : 0,
    // Cuánto del auto (1,4 m) está bajo el agua, de 0 a 1.
    s = agua ? Math.min(1, Math.max(0, (agua.nivel - alto) / 1.4)) : 0;
  if (s <= 0.03) {
    if (p.mojado) p.push = p.mojado = null;
    return null;
  }
  const m = C.m || 1200,
    w = (p.mojado ??= { t: 0, estado: "vado" }),
    hondo = agua.hondo > 1.1;
  if (hondo) w.t += dt;
  const v = Math.hypot(p.vx, p.vz);
  // Frena con el cuadrado de la velocidad, con un tope para que un paso nunca lo dé vuelta (0,3 v por paso).
  const k = Math.min((s * (0.5 + 0.22 * v)) / 1, 0.3 / dt);
  if (rb) {
    const lleno = Math.min(1, Math.max(0, (w.t - FLOTA) / 1.6)),
      sube = hondo ? 2.1 * (1 - lleno) + 0.72 * lleno : 0.35,
      vy = rb.V[1];
    p.push = [-m * k * p.vx, m * (9.81 * sube * s - vy * s * Math.min(3.2 + 1.4 * Math.abs(vy), 0.3 / dt)), -m * k * p.vz];
    if (hondo) {
      // El agua frena el giro y lo endereza; el motor, adelante, lo hunde de trompa.
      const f = Math.exp(-2.5 * s * dt),
        [x, y, z, q] = rb.Q,
        fy = -2 * (y * z - q * x), // cuánto mira para arriba la trompa
        ry = 2 * (x * y + z * q); // y el costado derecho
      const der = [1 - 2 * (y * y + z * z), 0, 2 * (x * z - y * q)],
        ade = [-2 * (x * z + y * q), 0, -(1 - 2 * (x * x + y * y))],
        a = (-0.1 - 0.3 * lleno - fy) * 5 * s * dt,
        b = -ry * 5 * s * dt;
      for (let j = 0; j < 3; j++) rb.W[j] = rb.W[j] * f + der[j] * a + ade[j] * -b;
      p.yaw = -rb.W[1];
    }
  } else {
    const f = Math.exp(-k * dt);
    p.vx *= f;
    p.vz *= f;
  }
  w.estado = !hondo ? "vado" : w.t < FLOTA ? "flota" : w.t < (rb ? VUELVE : 2.5) ? "hunde" : "vuelve";
  return w.estado;
}
