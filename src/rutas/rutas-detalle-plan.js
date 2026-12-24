// Lo que la geometría de cada ruta de campo pide al costado: guardarraíles, carteles de prevención, chevrones, delineadores y
// dónde no se puede pasar. Todo sale de la curvatura del trazado y del desnivel (nada al azar), con las reglas del Anexo L del
// decreto 779/95. Sólo cuentas, sin three.js (rutas-detalle.test.js); lo dibuja rutas-detalle.js.
//
// Convención de world.js: con el rumbo (dx, dz), el punto a `o` metros del eje es (x - o·dz, z + o·dx): o > 0, la derecha.
import { chains } from "./roadside-plan.js";
import { rachas } from "../terreno/muros.js";

export const PASO = 4;
const CLASES = new Set(["trunk", "primary", "secondary", "tertiary"]),
  LIMITE = { trunk: 110, primary: 110, secondary: 100, tertiary: 80 },
  // Medio largo de la ventana con que se mide el rumbo: los vértices de OSM vienen cada 15 a 50 m y con menos cada quiebre
  // parecía una curva cerrada.
  VENTANA = 5,
  CURVA = 1 / 420, // radio desde el que una curva se señala
  GIRO = 0.2; // y cuánto tiene que doblar en total (rad)
/** Del borde de la calzada a la cara del guardarraíl (m). */
export const RETIRO = 1.05;

/** Velocidad aconsejada (km/h, de a 10) para una curva de radio R: 0,2 g de costado entre peralte y agarre. */
export const aconsejada = (R) => Math.max(20, Math.min(110, Math.round(Math.sqrt(127 * R * 0.2) / 10) * 10));

// Los caminos de tierra de campo no llevan ni un cartel (los vecinales de Areco salían con chevrones); una nacional de ripio, sí.
const ripioChico = (r) => r.dirt && r[5] !== "trunk" && r[5] !== "primary";

/**
 * Las cadenas de rutas de campo, una muestra cada PASO metros. piso(seg, t, o): altura de la calzada a t m del comienzo del
 * tramo y a o m del eje. Cada muestra: { x, z, dx, dz, hw, seg, y, izq, der (el borde de cada lado), k: curvatura con signo
 * (> 0, dobla a la derecha) }.
 */
export function* relevar(roads, piso) {
  const out = [];
  for (const c of chains(roads, (r) => CLASES.has(r[5]) && !r.ramp && !r.bajo && !r.foso && !r.ring && !r.playa && !ripioChico(r) && (r.campo ?? 1) > 0.5)) {
    if (c.length < 60) continue;
    const n = Math.floor(c.length / PASO),
      P = [];
    for (let i = 0, j = 1; i <= n; i++) {
      const d = i * PASO;
      while (j < c.cum.length - 1 && c.cum[j] < d) j++;
      const [x, z] = c.pts[j - 1],
        [u, v] = c.pts[j],
        L = c.cum[j] - c.cum[j - 1] || 1,
        t = (d - c.cum[j - 1]) / L;
      P.push({ x: x + (u - x) * t, z: z + (v - z) * t, seg: c.segs[j - 1], hw: c.segs[j - 1][4] / 2 });
    }
    for (let i = 0; i <= n; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(n, i + 1)],
        L = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        q = P[i];
      q.dx = (b.x - a.x) / L;
      q.dz = (b.z - a.z) / L;
      const s = q.seg,
        SL = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1,
        t = Math.max(0, Math.min(SL, ((q.x - s[0]) * (s[2] - s[0]) + (q.z - s[1]) * (s[3] - s[1])) / SL)),
        lado = (s[2] - s[0]) * q.dx + (s[3] - s[1]) * q.dz < 0 ? -1 : 1;
      q.y = piso(s, t, 0);
      q.der = piso(s, t, lado * q.hw);
      q.izq = piso(s, t, -lado * q.hw);
      if ((i & 63) === 63) yield true;
    }
    // Curvatura: cuánto gira la cuerda de adelante respecto de la de atrás.
    for (let i = 0; i <= n; i++) {
      const w = Math.min(VENTANA, i, n - i),
        a = P[i - w],
        b = P[i + w],
        q = P[i];
      q.k = w < 2 ? 0 : Math.atan2((q.x - a.x) * (b.z - q.z) - (q.z - a.z) * (b.x - q.x), (q.x - a.x) * (b.x - q.x) + (q.z - a.z) * (b.z - q.z)) / (w * PASO);
    }
    out.push({ P, oneway: c.oneway, kind: c.kind, limite: Math.min(LIMITE[c.kind], c.segs.find((s) => s.maxspeed)?.maxspeed || 200), curvas: curvas(P) });
  }
  return out;
}

/** Curvas de una cadena: [{ a, b (muestras), R (la más cerrada), giro (rad), s: 1 a la derecha, -1 a la izquierda, v }]. */
export function curvas(P) {
  const out = [];
  for (const s of [1, -1])
    for (const [a, b] of rachas(P.map((q) => q.k * s > CURVA), 3, 3)) {
      let giro = 0,
        max = 0;
      for (let i = a; i <= b; i++) {
        giro += P[i].k * s * PASO;
        max = Math.max(max, P[i].k * s);
      }
      if (giro < GIRO) continue;
      out.push({ a, b, R: 1 / max, giro, s, v: aconsejada(1 / max) });
    }
  return out.sort((p, q) => p.a - q.a);
}

/**
 * Guardarraíles: [{ s (lado: 1 derecha), puntos: [{ x, z, nx, nz, o, y }], puntas: [bool, bool] (si termina ahí de verdad) }].
 * Van donde salirse es caer: terraplén o ladera, con menos exigencia del lado de afuera de una curva; el agua al costado; y los
 * accesos a un puente. suelo(x, z): terreno; libre(x, z, pad): sin otra calzada, casa ni lote; agua(x, z); inside(x, z).
 */
export function* guardarrailes(cadenas, { suelo, libre, agua = () => false, inside = () => true }) {
  const out = [];
  for (const c of cadenas) {
    const { P } = c;
    // En la doble calzada, sólo del lado de afuera: el cantero lo resuelve pave (world.js).
    for (const s of c.oneway ? [1] : [1, -1]) {
      const pide = P.map((q, i) => {
        if (q.seg.dirt || q.seg.bridge) return false;
        const nx = -s * q.dz,
          nz = s * q.dx,
          y = s > 0 ? q.der : q.izq,
          H = (o) => suelo(q.x + nx * (q.hw + o), q.z + nz * (q.hw + o)),
          cerca = y - H(3.5),
          lejos = y - Math.min(H(8), H(11));
        // El lado de afuera de una curva es el contrario al que dobla.
        const afuera = q.k * -s,
          peligro = (cerca > 0.7 && lejos > 5.5) || (cerca > 0.9 && lejos > 3.2 && afuera > 1 / 500) || (cerca > 0.6 && lejos > 2 && afuera > 1 / 200);
        return peligro || (cerca > 0.4 && lejos > 1.2 && agua(q.x + nx * (q.hw + 9), q.z + nz * (q.hw + 9)));
      });
      yield true;
      // Accesos a los puentes: 28 m de cada lado.
      for (let i = 1; i < P.length; i++)
        if (!!P[i].seg.bridge !== !!P[i - 1].seg.bridge) for (let k = 0; k < 7; k++) {
          const j = P[i].seg.bridge ? i - 1 - k : i + k;
          if (P[j] && !P[j].seg.bridge && !P[j].seg.dirt) pide[j] = true;
        }
      const pone = P.map(() => false);
      for (const [a, b] of rachas(pide, 7, 6)) for (let i = a; i <= b; i++) pone[i] = !P[i].seg.bridge && libre(P[i].x - s * P[i].dz * (P[i].hw + 1.3), P[i].z + s * P[i].dx * (P[i].hw + 1.3), 0.7);
      // Cortado por un camino que entra: los pedazos de menos de 16 m no van.
      for (const [a, b] of rachas(pone, 5, 0)) {
        const alPuente = [a > 0 && !!P[a - 1].seg.bridge, b < P.length - 1 && !!P[b + 1].seg.bridge],
          puntos = [];
        for (let i = a; i <= b; i++) {
          const q = P[i],
            nx = -s * q.dz,
            nz = s * q.dx,
            // Contra el puente se arrima hasta quedar en línea con su baranda.
            m = Math.min(alPuente[0] ? i - a : 99, alPuente[1] ? b - i : 99),
            o = q.hw + Math.min(RETIRO, 0.2 + m * 0.22);
          // Por adentro de una horquilla los puntos se amontonan.
          const x = q.x + nx * o,
            z = q.z + nz * o,
            ant = puntos.at(-1);
          if (ant && (x - ant.x) * q.dx + (z - ant.z) * q.dz < 1.2) continue;
          puntos.push({ x, z, nx, nz, y: s > 0 ? q.der : q.izq, i });
        }
        // Cada tesela dibuja lo suyo; las puntas de verdad son las de la racha, no las del borde.
        let desde = -1;
        for (let i = 0; i <= puntos.length; i++) {
          const adentro = i < puntos.length && inside(puntos[i].x, puntos[i].z);
          if (adentro && desde < 0) desde = i;
          if (!adentro && desde >= 0) {
            const p = puntos.slice(Math.max(0, desde - 1), i);
            if (p.length > 1) out.push({ s, puntos: p, puntas: [desde === 0 && !alPuente[0], i === puntos.length && !alPuente[1]] });
            desde = -1;
          }
        }
        for (const q of puntos) (P[q.i].rail ??= {})[s] = true;
      }
      yield true;
    }
  }
  return out;
}

/** Bajadas (en el sentido de la cadena o al revés): [{ i: donde empieza a bajar, dir, pct, largo }]. */
export function pendientes(P, { min = 0.05, largo = 280 } = {}) {
  const W = 12, // la pendiente, sobre 96 m
    g = P.map((_, i) => {
      const a = Math.max(0, i - W),
        b = Math.min(P.length - 1, i + W);
      return b - a < W ? 0 : (P[b].y - P[a].y) / ((b - a) * PASO);
    }),
    out = [];
  for (const dir of [1, -1])
    for (const [a, b] of rachas(g.map((v) => -v * dir > min), Math.ceil(largo / PASO), 15)) {
      const pct = Math.round((-dir * (P[b].y - P[a].y) * 100) / ((b - a) * PASO));
      if (pct >= 5 && pct < 16) out.push({ i: dir > 0 ? a : b, dir, pct, largo: (b - a) * PASO });
    }
  return out;
}

/**
 * Los carteles de una cadena, sin lugar todavía: [{ i (muestra), dir (sentido de marcha que lo lee), que, s, v, pct }].
 * que: "curva" | "cerrada" | "contracurva" | "sinuoso" | "pendiente" | "puente" | "silvestres".
 */
export function carteles(c) {
  const { P, curvas: C, limite } = c,
    out = [],
    AVISO = Math.round(120 / PASO);
  // Una curva pide cartel si hay que bajar 20 km/h o más de lo que se trae.
  const piden = C.filter((q) => q.v <= limite - 20);
  // Seguidas (a menos de 140 m una de otra): un solo aviso para el grupo.
  const grupos = [];
  for (const q of piden) {
    const g = grupos.at(-1);
    if (g && q.a - g.at(-1).b < 140 / PASO) g.push(q);
    else grupos.push([q]);
  }
  for (const dir of c.oneway ? [1] : [1, -1])
    for (const g0 of grupos) {
      const g = dir > 0 ? g0 : [...g0].reverse(),
        entra = (q) => (dir > 0 ? q.a : q.b),
        // Al revés, la derecha es la izquierda.
        lado = (q) => q.s * dir,
        tipo = (q) => (q.giro > 1.3 || q.R < 60 ? "cerrada" : "curva");
      const v = Math.min(...g.map((q) => q.v)),
        media = g.map((q) => q.v).sort((a, b) => a - b)[g.length >> 1];
      if (g.length >= 3) {
        out.push({ i: entra(g[0]) - dir * AVISO, dir, que: "sinuoso", s: lado(g[0]), v: media });
        // Adentro del grupo, sólo la que es más cerrada que el resto.
        let ultima = -Infinity;
        for (const q of g.slice(1)) {
          const i = entra(q) - dir * Math.round(70 / PASO);
          if (q.v > media - 10 || Math.abs(i - ultima) < 250 / PASO) continue;
          out.push({ i, dir, que: tipo(q), s: lado(q), v: q.v });
          ultima = i;
        }
      } else out.push({ i: entra(g[0]) - dir * AVISO, dir, que: g.length === 2 && g[0].s !== g[1].s ? "contracurva" : tipo(g[0]), s: lado(g[0]), v });
    }
  for (const p of pendientes(P)) if (!c.oneway || p.dir > 0) out.push({ i: p.i - p.dir * Math.round(60 / PASO), dir: p.dir, que: "pendiente", pct: p.pct });
  // Puente angosto: el que no tiene lugar para la banquina que trae la ruta.
  for (let i = 1; i < P.length; i++) {
    const entra = !!P[i].seg.bridge && !P[i - 1].seg.bridge,
      sale = !P[i].seg.bridge && !!P[i - 1].seg.bridge;
    if (!(entra || sale) || P[i].hw > 3.4) continue;
    if (entra) out.push({ i: i - AVISO, dir: 1, que: "puente" });
    if (sale && !c.oneway) out.push({ i: i + AVISO, dir: -1, que: "puente" });
  }
  return out.filter((q) => q.i >= 0 && q.i < P.length);
}

/** Chevrones de una cadena: [{ i, s: lado donde va el poste, gira: hacia dónde dobla el que va en el sentido de la cadena }]. */
export function chevrones(c) {
  const out = [];
  for (const q of c.curvas) {
    if (q.v > c.limite - 40 || q.giro < 0.45) continue;
    // Que siempre se vean dos o tres: más juntos cuanto más cerrada.
    const paso = Math.max(3, Math.round(Math.min(32, Math.max(12, 7 + q.R * 0.13)) / PASO)),
      n = Math.max(2, Math.floor((q.b - q.a) / paso)),
      sobra = (q.b - q.a - n * paso) / 2;
    for (let k = 0; k <= n; k++) {
      const i = Math.round(q.a + sobra + k * paso);
      if (c.P[i] && !c.P[i].seg.bridge) out.push({ i, s: -q.s, gira: q.s });
    }
  }
  return out;
}

/**
 * Dónde no se puede pasar (doble amarilla): curvas de menos de 350 m de radio, lomadas que tapan al que viene, puentes y sus
 * accesos. Deja en cada tramo `seg.sinPaso`: [[desde, hasta]] en metros a lo largo del tramo, y en `seg.mixta` [[desde, hasta, lado]]
 * los 60 m de entrada y de salida: ahí sólo le toca la amarilla al que va hacia la curva (lado 1: el que va en el sentido del tramo).
 */
export function sinPaso(cadenas) {
  for (const { P, oneway } of cadenas) {
    if (oneway) continue;
    const n = P.length,
      V = 26, // 104 m para cada lado: la vista que hace falta para pasar
      no = P.map((q, i) => {
        if (q.seg.bridge || Math.abs(q.k) > 1 / 350) return true;
        const a = P[i - V],
          b = P[i + V];
        return !!a && !!b && q.y + 0.1 - (a.y + b.y) / 2 > 1.3;
      }),
      ancho = no.map((_, i) => {
        for (let k = Math.max(0, i - 15); k <= Math.min(n - 1, i + 15); k++) if (no[k]) return true;
        return false;
      });
    for (const [a, b] of rachas(ancho, 1, 12))
      for (let i = a; i <= b; i++) {
        const q = P[i],
          r = q.seg,
          L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
          t = ((q.x - r[0]) * (r[2] - r[0]) + (q.z - r[1]) * (r[3] - r[1])) / L,
          l = (r.sinPaso ??= []),
          u = l.find(([p, w]) => t > p - PASO * 1.6 && t < w + PASO * 1.6);
        if (u) (u[0] = Math.min(u[0], t - PASO / 2)), (u[1] = Math.max(u[1], t + PASO / 2));
        else l.push([t - PASO / 2, t + PASO / 2]);
        // Cortada por el borde de la tesela no se sabe si es la entrada.
        const va = a > 0 && i < a + 15 ? 1 : b < n - 1 && i > b - 15 ? -1 : 0;
        if (va) (r.mixta ??= []).push([t - PASO / 2, t + PASO / 2, va * (q.dx * (r[2] - r[0]) + q.dz * (r[3] - r[1]) < 0 ? -1 : 1)]);
      }
  }
}
/** ¿Doble amarilla a t metros del comienzo del tramo? */
export const noPasar = (seg, t) => !!seg.sinPaso?.some(([a, b]) => t >= a - 1 && t <= b + 1);
/** Línea mixta a t metros: 1 o -1, el lado de la amarilla (1, el que va en el sentido del tramo); 0, no hay. */
export const ladoMixto = (seg, t) => seg.mixta?.find(([a, b]) => t >= a && t <= b)?.[2] ?? 0;
