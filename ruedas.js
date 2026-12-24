// Las ruedas del auto propio adentro de los guardabarros. La física (rigid.js) sube y baja cada rueda sin saber dónde está la chapa: con
// la suspensión del taller al mínimo, a tope y doblando, la cubierta salía por afuera del guardabarros.
// Se mide el costado de cada modelo (`piel`) y, para cada altura y cada giro, cuánto hay que correr la rueda para adentro para que pase
// por detrás del borde, como en un auto bajado de verdad: con caída negativa y un poco menos de trocha. Sólo se dibuja distinto.
const CELDA = 0.007,
  ALTO = 0.62, // m alrededor del eje que se miran
  N = Math.ceil((2 * ALTO) / CELDA);
/** Lo que cede el tope de goma de la suspensión (rigid.js, el tope duro). */
export const RECORRIDO = 0.04;

/** Hasta dónde llega la chapa hacia afuera (m desde el medio del auto) en cada punto (z, y) alrededor de la rueda; 0: hueco. */
export function piel(g, w) {
  const p = g.attributes.position.array,
    s = Math.sign(w.x),
    out = new Float32Array(N * N),
    z0 = w.z - ALTO,
    y0 = w.y - ALTO,
    dentro = Math.abs(w.x);
  for (let i = 0; i < p.length; i += 9) {
    const x = [p[i] * s, p[i + 3] * s, p[i + 6] * s];
    if (Math.max(...x) < dentro) continue;
    const u = [p[i + 2], p[i + 5], p[i + 8]].map((v) => (v - z0) / CELDA - 0.5),
      v = [p[i + 1], p[i + 4], p[i + 7]].map((q) => (q - y0) / CELDA - 0.5);
    const u0 = Math.max(0, Math.ceil(Math.min(...u))),
      u1 = Math.min(N - 1, Math.floor(Math.max(...u))),
      v0 = Math.max(0, Math.ceil(Math.min(...v))),
      v1 = Math.min(N - 1, Math.floor(Math.max(...v)));
    if (u0 > u1 || v0 > v1) continue;
    const D = (u[1] - u[0]) * (v[2] - v[0]) - (v[1] - v[0]) * (u[2] - u[0]);
    if (Math.abs(D) < 1e-9) continue;
    for (let b = v0; b <= v1; b++)
      for (let a = u0; a <= u1; a++) {
        const e = ((a - u[0]) * (v[2] - v[0]) - (b - v[0]) * (u[2] - u[0])) / D,
          f = ((u[1] - u[0]) * (b - v[0]) - (v[1] - v[0]) * (a - u[0])) / D;
        if (e < 0 || f < 0 || e + f > 1) continue;
        const q = x[0] + e * (x[1] - x[0]) + f * (x[2] - x[0]);
        if (q > dentro && q > out[b * N + a]) out[b * N + a] = q;
      }
  }
  return out;
}

// El contorno de la cubierta: [radio, x] del lado de afuera.
function perfil(w) {
  const p = w.geometry.attributes.position.array,
    s = Math.sign(w.x),
    por = new Map();
  let R = 0;
  for (let i = 0; i < p.length; i += 3) R = Math.max(R, Math.hypot(p[i + 1], p[i + 2]));
  for (let i = 0; i < p.length; i += 3) {
    const r = Math.hypot(p[i + 1], p[i + 2]),
      k = Math.round(r / 0.008);
    if (r < 0.45 * R) continue;
    por.set(k, [r, Math.max(por.get(k)?.[1] ?? -9, p[i] * s)]);
  }
  return (w.perfil ||= [...por.values()]);
}
const GAJOS = 36;
/** Cuánto sale (m) la rueda por afuera de la chapa en la pose {d: cuánto subió, giro, mete: cuánto va para adentro, caida}. */
export function atraviesa(chapa, w, { d = 0, giro = 0, mete = 0, caida = 0 }) {
  const s = Math.sign(w.x),
    X = Math.abs(w.x),
    // El giro, en los ejes de este lado (x para afuera).
    c = Math.cos(giro),
    q = Math.sin(giro) * s,
    cc = Math.cos(caida),
    sc = Math.sin(caida);
  let peor = 0;
  for (const [r, x0] of perfil(w))
    for (let k = 0; k < GAJOS; k++) {
      const a = (k / GAJOS) * 2 * Math.PI,
        y1 = r * Math.sin(a),
        z1 = r * Math.cos(a),
        // Caída: arriba para adentro. Después el giro.
        x2 = (x0 - mete) * cc - y1 * sc,
        y2 = y1 * cc + (x0 - mete) * sc,
        x = X + x2 * c + z1 * q,
        z = -x2 * q + z1 * c;
      const i = Math.round((z + ALTO) / CELDA - 0.5),
        j = Math.round((y2 + d + ALTO) / CELDA - 0.5);
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const borde = chapa[j * N + i];
      if (borde && x - borde > peor) peor = x - borde;
    }
  return peor;
}

const DE = -0.06,
  PASO = 0.02,
  ALTURAS = 15, // hasta 22 cm: 70 mm del taller y el recorrido entero
  GIROS = 8,
  GIRO = 0.72,
  AIRE = 0.006;
/** Lo más que se corre una rueda para adentro (m). Con más se nota angosto: ahí se achica el giro dibujado. */
export const METE = 0.065;
const caidaDe = (d, delante) => (delante ? Math.min(0.06, Math.max(0, d) * 0.5) : Math.min(0.035, Math.max(0, d) * 0.3));
export class Holgura {
  /** caida (rad) y trocha (m por lado, para afuera): las elegidas en el taller. */
  constructor(model, { caida = 0, trocha = 0, dePasos = false } = {}) {
    Object.assign(this, { caida, trocha });
    // Medir los dos ejes lleva cientos de ms: con el auto a la vista se hace de a pocos (`adelanta`).
    this.falta = this.mide(model, caida, trocha);
    if (!dePasos) this.adelanta(Infinity);
  }
  /** true cuando está lista. */
  adelanta(ms) {
    const t = performance.now();
    while (this.falta) {
      if (this.falta.next().done) this.falta = null;
      else if (performance.now() - t > ms) return false;
    }
    return true;
  }
  *mide(model, caida, trocha) {
    this.ruedas = model.wheels;
    this.ejes = [];
    const eje = function* (z) {
      const dos = model.wheels.filter((w) => w.z > 0 === z > 0),
        w = dos.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a)),
        // Los dos lados juntos: el modelo casi nunca es simétrico del todo.
        chapa = piel(model.body, dos[0]);
      for (const o of dos.slice(1)) piel(model.body, o).forEach((v, k) => v > chapa[k] && (chapa[k] = v));
      const giros = z > 0 ? 2 * GIROS + 1 : 1,
        mete = new Float32Array(ALTURAS * giros),
        // Cuánto puede doblar a cada altura, para cada lado (0: para adelante de la rueda hacia afuera).
        dobla = new Float32Array(ALTURAS * 2).fill(GIRO);
      let alto = DE + (ALTURAS - 1) * PASO;
      const poco = (d, giro) => {
        // Con más trocha se arranca de más afuera, y se mete lo justo.
        let m = -trocha;
        for (let k = 0; k < 40; k++) {
          const q = atraviesa(chapa, w, { d, giro, mete: m, caida: caida + caidaDe(d, z > 0) });
          if (!q) return m;
          m += Math.max(q, 0.001) + AIRE;
          if (m > METE) break;
        }
        return Infinity;
      };
      for (let a = 0; a < ALTURAS; a++) {
        yield;
        const d = DE + a * PASO,
          c = z > 0 ? GIROS : 0,
          base = poco(d, 0);
        // Ni derecha entra: hasta acá llega la rueda dibujada (la carrocería apoya antes).
        if (base === Infinity) alto = Math.min(alto, d - PASO);
        mete[a * giros + c] = Math.min(METE, base);
        if (z > 0)
          for (const s of [-1, 1]) {
            let m = mete[a * giros + c];
            for (let g = 1; g <= GIROS; g++) {
              const giro = (s * g * GIRO) / GIROS,
                q = dobla[2 * a + (s > 0 ? 1 : 0)] < GIRO ? Infinity : poco(d, giro * Math.sign(w.x));
              if (q === Infinity) dobla[2 * a + (s > 0 ? 1 : 0)] = Math.min(dobla[2 * a + (s > 0 ? 1 : 0)], ((g - 1) * GIRO) / GIROS);
              else m = q;
              mete[a * giros + c + s * g] = m;
            }
          }
      }
      // Entre un renglón y otro la chapa puede tener un escalón: cada casilla, lo peor de las vecinas; así la mezcla nunca queda corta.
      const ancho = mete.slice(),
        corto = dobla.slice();
      for (let a = 0; a < ALTURAS; a++)
        for (const b of [a - 1, a, a + 1]) {
          if (b < 0 || b >= ALTURAS) continue;
          for (let g = 0; g < giros; g++) for (const h of [g - 1, g, g + 1]) if (h >= 0 && h < giros) ancho[a * giros + g] = Math.max(ancho[a * giros + g], mete[b * giros + h]);
          for (const k of [0, 1]) corto[2 * a + k] = Math.min(corto[2 * a + k], dobla[2 * b + k]);
        }
      return { X: Math.abs(w.x), w, chapa, giros, mete: ancho, dobla: corto, alto };
    };
    this.delante = yield* eje(1);
    this.detras = yield* eje(-1);
  }
  eje(i) {
    return this.ruedas[i].z > 0 ? this.delante : this.detras;
  }
  /**
   * La pose dibujada de la rueda i: d, cuánto subió contra la carrocería (m); giro, el volante (rad, en los ejes del modelo). Devuelve
   * lo que se corre para adentro (mete), la caída, y d y giro, achicados si no entra.
   */
  acomoda(i, d, giro = 0, out = {}) {
    const e = this.eje(i),
      w = this.ruedas[i],
      s = Math.sign(w.x);
    d = Math.min(d, e.alto);
    const a = Math.min(ALTURAS - 1.001, Math.max(0, (d - DE) / PASO)),
      a0 = Math.floor(a),
      fa = a - a0;
    let g = giro * s; // en los ejes del lado +x
    if (e.giros > 1) {
      const k = g > 0 ? 1 : 0,
        tope = e.dobla[2 * a0 + k] * (1 - fa) + e.dobla[2 * a0 + 2 + k] * fa;
      g = Math.max(-tope, Math.min(tope, g));
    } else g = 0;
    const q = e.giros > 1 ? Math.min(e.giros - 1.001, Math.max(0, (g / GIRO + 1) * GIROS)) : 0,
      q0 = Math.floor(q),
      fq = q - q0,
      v = (r, c) => e.mete[r * e.giros + Math.min(e.giros - 1, c)],
      m = (v(a0, q0) * (1 - fq) + v(a0, q0 + 1) * fq) * (1 - fa) + (v(a0 + 1, q0) * (1 - fq) + v(a0 + 1, q0 + 1) * fq) * fa;
    out.d = d;
    out.giro = e.giros > 1 ? g * s : giro;
    out.mete = Math.max(-this.trocha, m - (e.X - Math.abs(w.x)));
    out.caida = this.caida + caidaDe(d, e.giros > 1);
    return out;
  }
}
