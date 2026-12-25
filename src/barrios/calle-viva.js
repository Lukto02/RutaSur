// Calles vividas: qué hay en la vereda y en el frente de cada lote. conurbano.js (Vivo.armar) lo llama por celda de 128 m,
// cerca del auto; las piezas van a la malla de color de la celda (`g`), los dibujos al atlas de grafitis.js (`calcos`) y los
// pisos a veredas.js (`paños`, la única malla nueva). Todo sale de semillas por posición. Ver README, "Calles vividas".
import { inRing as contains, trait } from "./villa.js";
import { regional } from "./regional.js";
import { FRONTS } from "./frentes.js";
import { pisadaEn, plantaBaja, vanosDeBalcon } from "./cuadra.js";
import { PLANO } from "./grafitis.js";
import { closest } from "../fisica/physics.js";
import { dibujo } from "../graficos/graficos.js";
import { azar } from "./conurbano.js";
import { CAPA, pisoDe } from "../calles/veredas.js";
import { isCovered } from "./frontage.js";
import { autoViejo, monton } from "./basura.js";
import * as V from "./villa-piezas.js";
import * as Z from "./calle-piezas.js";

const C = 128,
  G = 8;
/** 0: nada (Muy baja), 1: poco (Baja), 2: todo. */
// Baja trae los detalles "normales": sólo se la reconoce por la distancia de dibujo.
export const nivelDibujo = () => (dibujo.frentes < 100 || dibujo.limite < 500 ? 0 : dibujo.frentes < 150 || dibujo.limite < 700 ? 1 : 2);

/** Las casas de la celda y de las de al lado, en una grilla de 8 m (una casa está anotada sólo en la celda de su centro). */
function indice(vivo, c) {
  const grilla = new Map(),
    [a, b] = c.k.split(",").map(Number),
    R = C / 2 + 24;
  for (let i = a - 1; i <= a + 1; i++)
    for (let j = b - 1; j <= b + 1; j++)
      for (const h of vivo.casas?.cells.get(i + "," + j)?.houses || []) {
        const v = h.vertices;
        if (!v || Math.abs(h.x - c.x) > R + 40 || Math.abs(h.z - c.z) > R + 40) continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const [x, z] of v) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
        for (let q = Math.floor(Math.max(x0, c.x - R) / G); q <= Math.floor(Math.min(x1, c.x + R) / G); q++)
          for (let w = Math.floor(Math.max(z0, c.z - R) / G); w <= Math.floor(Math.min(z1, c.z + R) / G); w++) {
            const k = q * 65536 + w;
            grilla.has(k) ? grilla.get(k).push(h) : grilla.set(k, [h]);
          }
      }
  return (x, z) => grilla.get(Math.floor(x / G) * 65536 + Math.floor(z / G))?.find((h) => contains(h.vertices, x, z));
}

/** Lo que hace falta saber de la celda para decorarla. */
export function lugarDeCelda(vivo, c) {
  const [lat, lon] = vivo.ll(c.x, c.z),
    reg = regional(lat, lon);
  return { lat, lon, capital: !!reg.caba, gba: reg.main === "conurbano", region: reg.main, laja: ["cordoba", "cuyo", "riojano", "noa", "calchaqui", "quebrada"].includes(reg.main) };
}

/** Herramientas de una celda: casa en un punto, altura de la vereda dibujada (o null) y si un lugar está libre. */
export function mesa(vivo, c) {
  const casa = indice(vivo, c),
    tile = vivo.tile || {},
    suelo = (x, z) => tile.barrio?.cells.get(Math.floor(x / C) + "," + Math.floor(z / C))?.ground;
  // `at` sólo mira a 30 cm de la base que se le pasa, y en una cuadra rellenada la vereda queda hasta 1 m arriba del terreno.
  const alto = (g, x, z, y) => {
    if (!g) return -Infinity;
    for (const d of [0, 0.5, 1]) {
      const v = g.at(x, z, y + d);
      if (v > -1e6) return v;
    }
    return -Infinity;
  };
  const acera = (x, z) => {
    const y = vivo.height(x, z),
      v = Math.max(alto(tile.ground, x, z, y), alto(suelo(x, z), x, z, y));
    return v > -1e6 ? v : null;
  };
  const deBarrio = (x, z) => alto(suelo(x, z), x, z, vivo.height(x, z)) > -1e6;
  // Postes, columnas, carteles y troncos: [x, z, radio, árbol] a menos de r.
  const cerca = (x, z, r) => {
    for (const grilla of [tile.posts, tile.treePosts])
      if (grilla)
        for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++)
          for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++)
            for (const p of grilla.get(i + "," + j) || []) if (!p[3]?.hidden && Math.hypot(p[0] - x, p[1] - z) < r + p[2]) return p;
    return null;
  };
  c.puesto ||= []; // lo que ya puso este módulo: [x, z, radio]
  const libre = (x, z, r, calle) =>
    vivo.owns(x, z) && !vivo.overlaps(x, z, r + 0.1, calle) && !casa(x, z) && !vivo.ocupado(c, x, z, r) && !cerca(x, z, r) && !c.puesto.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + r);
  const ocupa = (x, z, r) => c.puesto.push([x, z, r]);
  return { casa, acera, deBarrio, cerca, libre, ocupa, tile };
}

// ---------------------------------------------------------------- los frentes de cada cuadra

/**
 * Los frentes de la celda: por cada lado de cada tramo, los lotes con su casa. t0..t1: metros desde la punta de la calle;
 * P(t, o): el punto a o m del cordón; linea: a cuántos m está la pared si da a la vereda, o 0.
 */
export function* frentes(vivo, c, m) {
  const out = [];
  for (const [r, start, end] of c.tramos) {
    if (r.quinta?.[0] && r.quinta?.[1]) continue;
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L,
      W = r[4] / 2;
    for (const s of [-1, 1]) {
      if (r.facing?.[s < 0 ? 0 : 1] || r.island === s || r.quinta?.[s < 0 ? 0 : 1]) continue;
      const P = (t, o) => [r[0] + t * dx - s * (W + o) * dz, r[1] + t * dz + s * (W + o) * dx];
      const mira = (t) => {
        for (const o of [3.1, 3.7, 4.5]) {
          const h = m.casa(...P(t, o));
          if (h) return [h, o];
        }
        for (const o of [6, 8.5, 11]) {
          const h = m.casa(...P(t, o));
          if (h) return [h, 0];
        }
        return [null, 0];
      };
      let lote = null;
      const cierra = () => {
        if (!lote || lote.t1 - lote.t0 < 0.4) return;
        // Un frente muy largo son varios dueños.
        const n = lote.casa ? Math.max(1, Math.round((lote.t1 - lote.t0) / 12)) : 1,
          w = (lote.t1 - lote.t0) / n;
        for (let k = 0; k < n; k++) {
          const t0 = lote.t0 + k * w,
            [x, z] = lote.casa ? [lote.casa.x + k * 7, lote.casa.z] : P(Math.floor(lote.t0 / 11) * 11 + 5.5, 2);
          out.push({ ...lote, t0, t1: t0 + w, sx: x, sz: z });
        }
      };
      for (let t = start; t < end; t += 1) {
        const [h, o] = mira(Math.min(end, t + 0.5));
        const corta = !lote || (h || null) !== lote.casa || (!h && Math.floor(t / 11) !== lote.bloque);
        if (corta) {
          cierra();
          lote = { r, s, dx, dz, nx: s * dz, nz: -s * dx, P, casa: h || null, linea: o, bloque: Math.floor(t / 11), t0: t, t1: t, largo: L };
        }
        lote.t1 = Math.min(end, t + 1);
        if (o && !lote.linea) lote.linea = o;
      }
      cierra();
      yield;
    }
  }
  return out;
}

// ---------------------------------------------------------------- 1. la vereda

/** El piso de cada frente, con la entrada del garaje, los parches, las tapas, los canteros y las raíces. */
export function* aceras(vivo, c, m, lotes, lugar, paños, calcos, g) {
  const poco = nivelDibujo() < 2;
  for (const f of lotes) {
    yield;
    const { P, r, casa, t0, t1 } = f,
      largo = t1 - t0,
      rnd = azar(f.sx, f.sz, 61),
      [mx, mz] = P((t0 + t1) / 2, 1.8);
    if (!vivo.owns(mx, mz)) continue;
    const comercio = Math.min(1, ((casa?.poiNear || 0) + (casa?.pois || 0) * 2) / 6),
      z = vivo.nivel(mx, mz, comercio, r.dirt);
    if (!z || z.zona) continue;
    const rico = vivo.lugar.get(Math.floor(mx / C) + "," + Math.floor(mz / C))?.rico || 0,
      local = !!(casa?.storefront || casa?.shop >= 0) && f.linea > 0;
    const piso = pisoDe({ ...lugar, rico, humilde: !!casa?.villa || !casa, comercio: local ? Math.max(0.5, comercio) : comercio, rota: z.rota, centro: r.centro && !casa?.villa }, rnd),
      semilla = rnd();
    Object.assign(f, { piso, z, rico, comercio, local, desde: null });
    const n = Math.max(1, Math.round(largo / 2.75));
    // La altura a o m del cordón: la dibujada; pasando la vereda, sigue derecho hasta la pared.
    const Y = (t, o) => {
      const [x, w] = P(t, o),
        y = m.acera(x, w);
      return y ?? null;
    };
    const franja = (a, b, o0, o1, p, sube, seed = semilla, luz = 1) => {
      const v = [],
        uv = [];
      for (const [t, o] of [[a, o0], [b, o0], [b, o1], [a, o1]]) {
        let y = Y(t, Math.min(o, 2.72));
        const [x, w] = P(t, o);
        // En la esquina redondeada la punta del paño caía del otro lado del cordón: se mira contra el pavimento dibujado.
        if (y === null || vivo.overlaps(x, w, 0.12)) return false;
        if (o > 2.72) y = Math.max(y + vivo.height(x, w) - vivo.height(...P(t, 2.72)), vivo.height(x, w) + 0.03);
        v.push([x, y + sube, w]);
        uv.push([t, o]);
      }
      paños.poly(v, uv, p, seed, luz);
      return true;
    };
    let puestos = 0;
    for (let k = 0; k < n; k++) {
      const a = t0 + (largo * k) / n,
        b = t0 + (largo * (k + 1)) / n,
        tm = (a + b) / 2,
        [x, w] = P(tm, 1.75),
        y = m.acera(x, w);
      if (y === null || vivo.overlaps(x, w, 0.9, r)) continue;
      const barrio = m.deBarrio(x, w),
        en = (o) => m.acera(...P(tm, o)) ?? -9,
        medio = en(0.7),
        // Junto al cordón puede haber pasto (la baldosa arranca 2 cm más arriba) o acequia: el paño empieza después, salvo en un
        // local, que tiene la vereda entera. Contra el terreno no sirve: entre el cordón y la pared cambia más que eso.
        acequia = medio < Math.min(en(0.15), y) - 0.12,
        junta = barrio ? 1.05 : 1.4,
        pasto = !acequia && en(junta + 0.03) - en(junta - 0.03) > 0.011,
        o0 = acequia ? 1.13 : pasto ? junta + 0.02 : 0.32;
      if (pasto && local) franja(a, b, barrio ? 0.26 : 0.32, junta - 0.02, piso, 0.014);
      if (franja(a, b, o0, 2.72, piso, 0.012)) puestos++;
      f.desde = Math.max(f.desde || 0, local && !acequia ? 0.32 : o0);
      // Hasta la pared, o hasta donde termina la vereda.
      let fin = 0;
      if (f.linea) for (let o = 2.8; o < 4.9 && !fin; o += 0.3) if (m.casa(...P(tm, o))) fin = o + 0.2;
      if (!fin && barrio) fin = 2.98;
      if (fin) franja(a, b, 2.72, fin, piso, 0.012);
    }
    if (!puestos) {
      f.piso = null;
      continue;
    }
    if (poco) continue;
    const parche = (t, o, w, h, p, sube = 0.02, luz = 1) => t - w / 2 > t0 && t + w / 2 < t1 && o - h / 2 > f.desde && o + h / 2 < 2.7 && !vivo.overlaps(...P(t, o), 0.6, r) && franja(t - w / 2, t + w / 2, o - h / 2, o + h / 2, p, sube, rnd(), luz);
    // La entrada del garaje, de cemento, y el cordón pintado de amarillo.
    const garaje = entrada(f, rnd);
    if (garaje) {
      const [a, b] = garaje;
      f.garaje = garaje;
      franja(a, b, 0.3, 2.72, { capa: CAPA.cemento, color: 0x9d9a92, rota: 0 }, 0.021, rnd());
      if (f.linea) franja(a, b, 2.72, f.linea + 0.15, { capa: CAPA.cemento, color: 0x9d9a92, rota: 0 }, 0.021, semilla);
      if (rnd() < 0.6) {
        const v = [[a, 0.02], [b, 0.02], [b, 0.28], [a, 0.28]].map(([t, o]) => { const [x, w] = P(t, o), y = m.acera(...P(t, 0.12)); return y === null ? null : [x, y + 0.012, w]; });
        if (v.every(Boolean)) g.poly(v, 0xc9a63e);
      }
    }
    // Parches: la zanja del gas o del agua que quedó tapada con cemento.
    const parches = piso.nombre === "tierra" ? 0 : Math.floor(rnd() * (1 + 2.6 * z.rota) * (largo > 5 ? 1.4 : 0.8));
    for (let k = 0; k < parches; k++) {
      const p = { capa: rnd() < 0.55 ? CAPA.contrapiso : CAPA.cemento, color: [0x918d84, 0xa19c90, 0x7f7b73, 0xb3aea2][Math.floor(rnd() * 4)], rota: 0 };
      parche(t0 + rnd() * largo, 1 + rnd() * 1.4, 0.6 + rnd() * rnd() * 2, 0.5 + rnd() * 0.9, p);
    }
    // Tapas: medidor de agua, gas, luz, teléfono.
    if (piso.nombre !== "tierra")
      for (let k = Math.floor(rnd() * 2.7); k--; ) {
        const col = Math.floor(rnd() * 4),
          fila = Math.floor(rnd() * 4),
          w = [0.4, 0.6, 0.75, 0.5][col] * (0.8 + rnd() * 0.4),
          h = [0.25, 0.6, 0.5, 0.4][col],
          t = t0 + 0.6 + rnd() * (largo - 1.2),
          o = f.desde + 0.4 + rnd() * (2.2 - f.desde);
        if (t - w / 2 < t0 || t + w / 2 > t1 || vivo.overlaps(...P(t, o), 0.5, r)) continue;
        const v = [[t - w / 2, o - h / 2], [t + w / 2, o - h / 2], [t + w / 2, o + h / 2], [t - w / 2, o + h / 2]].map(([a, b]) => { const [x, q] = P(a, b), y = m.acera(x, q); return y === null ? null : [x, y + 0.026, q]; });
        const u0 = col / 4 + 0.004, u1 = u0 + 0.242, v0 = fila / 4 + 0.004, v1 = v0 + 0.242;
        if (v.every(Boolean)) paños.poly(v, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], { capa: CAPA.tapas, color: col === 2 ? 0xa09b90 : 0x8a8783, rota: 0 }, 0);
      }
    // Cantero del vecino: el cordoncito con tierra y plantas, contra el cordón de la calle.
    if (!local && !garaje && largo > 5 && f.desde < 1 && r[5] !== "primary" && rnd() < (lugar.capital ? 0.16 : 0.1) + 0.2 * rico) {
      const w = 1.4 + rnd() * 1.6,
        t = t0 + largo * (0.35 + rnd() * 0.3),
        [x, q] = P(t, 0.72),
        y = m.acera(x, q);
      if (y !== null && [-w / 2, 0, w / 2].every((d) => m.libre(...P(t + d, 0.72), 0.35, r))) {
        m.ocupa(x, q, w / 2 + 0.2);
        g.box(x, q, f.dx, f.dz, w / 2, 0.32, y - 0.05, y + 0.12, [0xa39d91, 0x9a5a44, 0xb7b1a5][Math.floor(rnd() * 3)], 0x54432f);
        for (let d = -w / 2 + 0.25; d < w / 2 - 0.1; d += 0.42) {
          const [a, b] = P(t + d, 0.72);
          calcos.yuyo(a, y + 0.1, b, 0.6 + rnd() * 0.3, 0.3 + rnd() * 0.4, rnd() * 3, PLANO.yuyo[Math.floor(rnd() * 2)]);
        }
        c.hay.push(["cantero", x, q]);
      }
    }
  }
  if (!poco) yield* raices(vivo, c, m, lotes, paños, calcos);
}

/** Por dónde entra el auto, en metros de la calle: el portón del frente (frentes.js) o la cochera del edificio, o null. */
function entrada(f, rnd) {
  const { casa, P } = f;
  if (!casa || f.t1 - f.t0 < 4) return null;
  const a0 = f.r[0] - f.s * (f.r[4] / 2) * f.dz,
    b0 = f.r[1] + f.s * (f.r[4] / 2) * f.dx,
    en = (x, z) => (x - a0) * f.dx + (z - b0) * f.dz;
  if (f.linea)
    for (const q of casa.frentes || []) {
      if (q.ox * f.nx + q.oz * f.nz < 0.9) continue;
      let p = null;
      const F = FRONTS[q.frontStrip];
      if (q.storefront) {
        const total = Math.max(1, Math.round(casa.h / 3.4)),
          n = Math.max(1, Math.round(q.len / 5.5)),
          k = plantaBaja(n, q.seed, total, !!casa.storefront).indexOf(7);
        if (k >= 0) p = [(k + 0.1) / n, (k + 0.9) / n];
      } else if (F && Math.round(casa.h / 3.4) < 4 && (F.gate || F.open)) {
        const n = Math.max(1, Math.round(q.len / 11));
        p = (F.gate || F.open).map((v) => v / 1024 / n);
      }
      if (!p) continue;
      if (q.mirror) p = [1 - p[1], 1 - p[0]];
      const [t, u] = p.map((v) => en(q.a + (q.c - q.a) * v, q.b + (q.d - q.b) * v)).sort((x, y) => x - y);
      if (t > f.t0 - 0.2 && u < f.t1 + 0.2 && u - t > 1.6) return [Math.max(t - 0.1, f.t0), Math.min(u + 0.1, f.t1)];
    }
  else if (rnd() < 0.55 && P) {
    // Casa retirada: el portón de la reja (barrio.js lo pone al principio del lote de 11 m).
    return [f.t0 + 0.3, f.t0 + 3.1];
  }
  return null;
}

/** Raíces: alrededor de un árbol grande el piso se levanta, con las baldosas partidas. */
function* raices(vivo, c, m, lotes, paños, calcos) {
  const arboles = m.tile.treePosts;
  if (!arboles) return;
  for (let i = Math.floor((c.x - 64) / 16); i < (c.x + 64) / 16; i++)
    for (let j = Math.floor((c.z - 64) / 16); j < (c.z + 64) / 16; j++)
      for (const [x, z, , a] of arboles.get(i + "," + j) || []) {
        if (!a || a.hidden || a.forest) continue;
        const rnd = azar(x, z, 67);
        if (rnd() > 0.42) continue;
        const f = lotes.find((l) => {
          if (!l.piso || l.piso.nombre === "tierra") return false;
          const t = (x - l.r[0]) * l.dx + (z - l.r[1]) * l.dz,
            q = closest(x, z, l.r);
          return t >= l.t0 && t < l.t1 && q.d > l.r[4] / 2 && q.d < l.r[4] / 2 + 3 && Math.hypot(...l.P(t, q.d - l.r[4] / 2).map((v, k) => v - [x, z][k])) < 0.2;
        });
        if (!f) continue;
        yield;
        const t = (x - f.r[0]) * f.dx + (z - f.r[1]) * f.dz,
          o = closest(x, z, f.r).d - f.r[4] / 2,
          R = 1 + rnd() * 0.5,
          H = 0.07 + rnd() * 0.09,
          N = 12,
          fase = rnd() * 6;
        // Tres anillos; se aplasta contra el cordón, la pared y el pasto.
        const anillo = (q) =>
          Array.from({ length: N }, (_, k) => {
            const an = (k / N) * Math.PI * 2,
              d = 0.5 + (R - 0.5) * q,
              T = t + Math.cos(an) * d,
              O = Math.max(f.desde + 0.02, Math.min(2.68, o + Math.sin(an) * d)),
              [X, Z] = f.P(T, O),
              y = m.acera(X, Z);
            if (y === null) return null;
            const canto = Math.min(1, Math.max(0, (O - f.desde) / 0.35)) * Math.min(1, (2.7 - O) / 0.35);
            // Unas raíces más gordas que otras.
            const alto = H * Math.max(0.25, 0.6 + 0.6 * Math.sin(an * 3 + fase) + 0.3 * Math.sin(an * 5 + fase * 2)) * [1, 0.72, 0][Math.round(q * 2)] * canto;
            return { v: [X, y + 0.014 + alto, Z], uv: [T, O] };
          });
        if (o < f.desde - 0.6) continue;
        const A = [anillo(0), anillo(0.5), anillo(1)],
          p = { ...f.piso, rota: Math.min(1, f.piso.rota + 0.45) };
        for (let q = 0; q < 2; q++)
          for (let k = 0; k < N; k++) {
            const e = [A[q][k], A[q][(k + 1) % N], A[q + 1][(k + 1) % N], A[q + 1][k]];
            if (e.every(Boolean)) paños.poly(e.map((w) => w.v), e.map((w) => w.uv), p, 0.37, 0.86 + 0.2 * rnd());
          }
        if (o > f.desde + 0.4) calcos.piso(x + f.dx * 0.8, z + f.dz * 0.8, 1.5, 1.3, rnd() * 6, (X, Z) => (m.acera(X, Z) ?? vivo.height(X, Z)) + H * 0.5, PLANO.rota[Math.floor(rnd() * 3)], 0.03);
        c.hay.push(["raiz", x, z]);
      }
}

// ---------------------------------------------------------------- 2. balcones, frentes y terrazas

const pisosDe = (h) => Math.max(1, Math.round(h.h / 3.4));
/** Lo que la gente tiene en el balcón, el aire colgado del frente y la terraza de las casas bajas. */
export function* balcones(vivo, c, lugar, calcos, g) {
  const poco = nivelDibujo() < 2;
  for (const h of vivo.casas?.cells.get(c.k)?.houses || []) {
    if (h.villa || !h.vertices || h.church || h.station || h.box || h.school || h.gated) continue;
    yield;
    const rico = vivo.lugar?.get(c.k)?.rico || 0,
      total = pisosDe(h);
    for (const [a, b, p, d, len, ox, oz, y, H, floors, , seed] of h.balconies || []) {
      if (isCovered(h, a, b)) continue;
      const { spans, masonry, deep } = vanosDeBalcon(len, seed),
        u = [(p - a) / len, (d - b) / len],
        rnd = azar(a + p, b + d, 71);
      // Arriba de siete pisos no se distingue nada desde la calle.
      for (let q = 1; q < Math.min(floors, poco ? 4 : 7); q++) {
        yield;
        for (const [t0, t1] of spans) {
          // Un balcón corrido son varios departamentos.
          const n = Math.max(1, Math.round((t1 - t0) / 4.5));
          for (let k = 0; k < n; k++) {
            const w = (t1 - t0) / n,
              t = t0 + (k + 0.5) * w,
              M = Z.marco(a + u[0] * t, y + q * H, b + u[1] * t, u, [ox, oz]),
              s = rnd(),
              m = w / 2 - 0.35;
            // De afuera se ve lo que pasa la baranda: la llena tapa el primer metro.
            if (s < 0.17 * (1 - 0.6 * rico)) Z.ropa(calcos, M, -Math.min(m, 1), Math.min(m, 1), deep - 0.12, masonry ? 1.75 : 1.45, rnd);
            else if (s < 0.5) for (let i = 1 + Math.floor(rnd() * 3); i--; ) Z.maceta(g, calcos, M, (rnd() * 2 - 1) * m, deep - 0.2, masonry ? 0.98 : 0, rnd, masonry ? 0.8 : 1.15);
            else if (s < 0.57 && !masonry) Z.reposera(g, M, (rnd() - 0.5) * m, 0.5, 0, rnd);
            else if (s < 0.63 && floors < 14) {
              // Toldo de lona bajo, del balcón de arriba a la baranda.
              const col = [0x2f6b45, 0xc79a4a, 0x7c2f35, 0xe2ddcf][trait(seed, 74, 4)];
              g.poly([M(-w / 2, deep - 0.02, H - 0.2), M(w / 2, deep - 0.02, H - 0.2), M(w / 2, deep + 0.35, H - 1.25), M(-w / 2, deep + 0.35, H - 1.25)], col);
              g.poly([M(-w / 2, deep + 0.35, H - 1.25), M(w / 2, deep + 0.35, H - 1.25), M(w / 2, deep + 0.35, H - 1.42), M(-w / 2, deep + 0.35, H - 1.42)], col);
            }
            if (rnd() < 0.24) Z.aire(g, M, w / 2 - 0.42, 0.02, rnd() < 0.5 ? 0.05 : H - 0.95, rnd);
            if (rnd() < 0.05 * (1 - rico)) V.parabolica(g, ...M(-w / 2 + 0.2, deep, 1.1), 0.75);
          }
        }
      }
    }
    // Aire colgado debajo de las ventanas de los pisos altos que no tienen balcón.
    if (!h.balconies && total > 1 && !h.block && !h.vidriado)
      for (const f of h.frentes || []) {
        if (f.len < 4 || isCovered(h, ...f.key)) continue;
        const y = h.base ?? vivo.height(h.x, h.z),
          H = h.h / total,
          u = [(f.c - f.a) / f.len, (f.d - f.b) / f.len],
          rnd = azar(f.a + f.c, f.b + f.d, 72);
        for (let q = 1; q < Math.min(total, poco ? 3 : 7); q++)
          for (let t = 1.4 + rnd() * 1.5; t < f.len - 0.8; t += 2.7 + rnd() * 3) if (rnd() < 0.3) Z.aire(g, Z.marco(f.a + u[0] * t, y + q * H, f.b + u[1] * t, u, [f.ox, f.oz]), 0, 0.02, 0.12, rnd);
      }
    if (!poco) terraza(vivo, c, h, total, rico, calcos, g);
  }
}
function terraza(vivo, c, h, total, rico, calcos, g) {
  // Losa plana (h.techo[0]: el techo inclinado) de una o dos plantas: más arriba no se ve nada desde la vereda.
  const f = h.frentes?.[0];
  if (!f || total > 2 || h.techo?.[0] || h.techo?.[1] || (h.area || 0) < 45 || f.len < 4.5) return;
  const rnd = azar(h.x, h.z, 73);
  if (rnd() > 0.5) return;
  const top = (h.base ?? vivo.height(h.x, h.z)) + h.h,
    u = [(f.c - f.a) / f.len, (f.d - f.b) / f.len],
    atras = 1.5 + rnd() * 1.4,
    t = f.len * (0.3 + rnd() * 0.4),
    M = Z.marco(f.a + u[0] * t - f.ox * atras, top, f.b + u[1] * t - f.oz * atras, u, [f.ox, f.oz]);
  const adentro = (a, b) => { const [x, , z] = M(a, b, 0); return contains(h.vertices, x, z) && Math.hypot(x - h.x, z - h.z) > 0.6; };
  const s = rnd(),
    w = Math.min(2.4, f.len / 2 - 1);
  if (s < 0.5 * (1 - 0.6 * rico)) {
    if (w > 1 && adentro(-w, 0) && adentro(w, 0)) Z.tendedero(g, calcos, M, -w, w, 0, 0, rnd), c.hay.push(["terraza", f.a, f.b]);
  } else if (s < 0.72) {
    if (adentro(-0.7, -0.5) && adentro(0.7, 0.4)) Z.parrilla(g, M, 0, 0, 0, rnd), c.hay.push(["terraza", f.a, f.b]);
  } else if (s < 0.86) {
    if (adentro(-1.2, 0) && adentro(1.2, 0)) Z.sombrilla(g, M, 0, 0, 0, rnd), Z.reposera(g, M, 0.8, 0.3, 0, rnd);
  } else for (let k = -2; k <= 2; k++) if (adentro(k * 0.8, atras - 0.35)) Z.maceta(g, calcos, M, k * 0.8, atras - 0.28, 0.42, rnd, 1.2);
}

// ---------------------------------------------------------------- 3. locales, talleres y canchitas

const RUBROS = ["KIOSCO", "FARMACIA", "PANADERIA", "FERRETERIA", "PELUQUERIA", "OPTICA", "VERDULERIA", "LIBRERIA", "CALZADOS", "ROTISERIA", "PROPIEDADES", "MODAS", "", "CELULARES", "PINTURAS", "CAFE BAR"];
const OTROS = ["CARGA SUBE", "OFERTAS", "TODO SUELTO", "FIAMBRES", "POLLERIA", "REPARO CELULARES", "COTILLON", "PAGO FACIL", "MAYORISTA", "CARNES", "REGALERIA", "24 HS", "HELADOS", "BAZAR"];
const CHAPAS = [[0xc4301f, 0xffffff], [0xe9c22f, 0x1b1b1b], [0x1f57a0, 0xffffff], [0xf0ede4, 0xb32a1f], [0x1f7a45, 0xffffff], [0x232427, 0xf0cf4a], [0xd9661f, 0xffffff], [0xf0ede4, 0x1c4f8c]];
const al = (l, r) => l[Math.floor(r() * l.length)];

/** Lo que cada local saca a la vereda y los carteles que le agrega a la fachada. */
export function* locales(vivo, c, m, lotes, lugar, calcos, g) {
  const poco = nivelDibujo() < 2;
  for (const f of lotes) {
    const { casa, r, P } = f;
    if (!f.piso || !casa || !f.linea || casa.villa) continue;
    yield;
    if (!f.local) {
      if (!poco) oficio(vivo, c, m, f, lugar, calcos, g);
      continue;
    }
    // Más cargada cuanto más comercial es la cuadra y, sobre todo, en el conurbano.
    const carga = (0.25 + 0.75 * f.comercio) * (lugar.gba ? 1 : lugar.capital ? 0.6 : 0.8) * (1 - 0.6 * f.rico);
    const total = pisosDe(casa),
      y0 = casa.base ?? vivo.height(casa.x, casa.z);
    for (const q of casa.frentes || []) {
      if (!q.storefront || q.ox * f.nx + q.oz * f.nz < 0.9 || isCovered(casa, ...q.key)) continue;
      const n = Math.max(1, Math.round(q.len / 5.5)),
        tiles = plantaBaja(n, q.seed, total, total < 4 || !!casa.storefront),
        u = [(q.c - q.a) / q.len, (q.d - q.b) / q.len];
      for (let j = 0; j < n; j++) {
        const T = tiles[j],
          t = ((j + 0.5) * q.len) / n,
          x = q.a + u[0] * t,
          z = q.b + u[1] * t,
          s = (x - r[0]) * f.dx + (z - r[1]) * f.dz;
        // El módulo es de este tramo de calle (una casa larga cae en varios) y no el de la cochera ni el hall.
        if (s < f.t0 || s >= f.t1 || T === 6 || T === 7 || T === 10) continue;
        const rnd = azar(x, z, 75),
          k = [(trait(q.seed, 29, 16) + j * 5) % 16].map((v) => (v === 12 ? 11 : v))[0],
          piso = m.acera(x + q.ox * 0.6, z + q.oz * 0.6);
        // Carteles en bandera, a veces dos, uno arriba del otro.
        const ancho = q.len / n,
          bajo = Math.max(3.35, pisadaEn(q.foot, (j + 0.5) / n, y0) - y0 + 3.3);
        for (let i = 0; i < 2; i++) {
          if (rnd() > carga * [0.6, 0.38][i]) continue;
          const alto = 0.4 + rnd() * 0.3,
            h = bajo + i * 0.85,
            tq = t + (rnd() < 0.5 ? -1 : 1) * (ancho / 2 - 0.35);
          if (h + alto > casa.h + 0.5 || m.cerca(q.a + u[0] * tq + q.ox * 0.8, q.b + u[1] * tq + q.oz * 0.8, 0.5)) continue;
          Z.bandera(g, calcos, Z.marco(q.a + u[0] * tq, y0, q.b + u[1] * tq, u, [q.ox, q.oz]), 0, h, i || rnd() < 0.3 ? al(OTROS, rnd) : RUBROS[k], al(CHAPAS, rnd), 0.9 + rnd() * 0.5, alto);
        }
        const cerrado = T === 2 || T === 3;
        if (cerrado || poco || piso === null || rnd() > carga * 1.15) continue;
        const M = Z.marco(x, piso, z, u, [q.ox, q.oz]);
        const cabe = (a, b, R) => { const [X, , W] = M(a, b, 0); return m.acera(X, W) !== null && m.libre(X, W, R, r); };
        const pone = (a, b, R, choca) => {
          const [X, , W] = M(a, b, 0);
          m.ocupa(X, W, R);
          if (choca) { const A = M(a - R, b, 0), B = M(a + R, b, 0); c.choques.push([A[0], A[2], B[0], B[2], choca]); }
        };
        // La puerta queda libre: la mercadería va a un costado.
        const a = (rnd() < 0.5 ? -1 : 1) * Math.min(1.3, ancho / 2 - 1.2);
        if (k === 6 && cabe(a, 0.6, 0.5)) Z.verduleria(g, calcos, M, a, 0.05, rnd, 2.4), pone(a, 0.6, 1.1, 0.5), c.hay.push(["mercaderia", x, z]);
        else if ((k === 11 || k === 8) && cabe(a, 0.45, 0.4)) (k === 11 ? Z.perchero(g, calcos, M, a, 0.45, rnd) : Z.saldos(g, M, a, 0.4, rnd)), pone(a, 0.45, 0.7), c.hay.push(["mercaderia", x, z]);
        else if ((k === 3 || k === 14) && cabe(a, 0.35, 0.35)) Z.ferreteria(g, M, a - 0.3, 0.25, rnd), pone(a, 0.35, 0.8), c.hay.push(["mercaderia", x, z]);
        else if ((k === 7 || k === 13) && cabe(a, 0.4, 0.35)) Z.saldos(g, M, a, 0.38, rnd, 1.2), pone(a, 0.4, 0.6);
        else if ((k === 15 || k === 9) && cabe(a, 1, 0.6)) { const [X, Y, W] = M(a, 1, 0); V.mesa(g, X, Y, W, rnd() * 6, rnd); pone(a, 1, 0.7); c.hay.push(["mesas", x, z]); }
        if ((k === 0 || k === 2 || k === 9 || k === 15 || rnd() < 0.15) && cabe(-a, 1.35, 0.35)) Z.pizarra(g, calcos, M, -a, 1.35, rnd), pone(-a, 1.35, 0.35), c.hay.push(["pizarra", x, z]);
        if (k === 0 && lugar.gba && rnd() < 0.3 && cabe(a, 0.3, 0.3)) Z.garrafas(g, M, a, 0.3, rnd), pone(a, 0.3, 0.5);
      }
    }
  }
}
/** Gomería, taller o corralón en una casa cualquiera de barrio: el cartel arriba del portón y lo suyo en la vereda. */
function oficio(vivo, c, m, f, lugar, calcos, g) {
  if (lugar.capital || !f.garaje || f.rico > 0.3 || f.casa.h > 7.5 || f.t1 - f.t0 < 6 || f.r[5] === "primary") return;
  const rnd = azar(f.sx, f.sz, 76);
  if (rnd() > (lugar.gba ? 0.1 : 0.06) + 0.06 * f.comercio) return;
  const q = (f.casa.frentes || []).find((e) => e.ox * f.nx + e.oz * f.nz > 0.95 && e.len > 5 && !isCovered(f.casa, ...e.key));
  if (!q) return;
  const que = al(["GOMERIA", "GOMERIA", "TALLER MECANICO", "CORRALON", "CHAPA Y PINTURA", "HERRERIA"], rnd),
    u = [(q.c - q.a) / q.len, (q.d - q.b) / q.len],
    t = q.len / 2,
    x = q.a + u[0] * t,
    z = q.b + u[1] * t,
    s = (x - f.r[0]) * f.dx + (z - f.r[1]) * f.dz,
    y = m.acera(x + q.ox * 0.7, z + q.oz * 0.7);
  if (y === null || s < f.t0 || s > f.t1) return;
  const M = Z.marco(x, y, z, u, [q.ox, q.oz]),
    chapa = al(CHAPAS, rnd),
    w = Math.min(3.4, q.len - 1),
    en = (a, b, R) => { const [X, , W] = M(a, b, 0); return m.acera(X, W) !== null && m.libre(X, W, R, f.r) && [X, W]; };
  Z.caja(g, M, -w / 2, w / 2, 0.02, 0.1, 2.5, 3.1, chapa[0]);
  Z.letras(calcos, M, que, 0.12, 2.62, 0.36, chapa[1], w - 0.3);
  c.hay.push(["oficio", x, z]);
  const lado = Math.min(q.len / 2 - 1, 2.6);
  if (que === "GOMERIA") {
    for (const a of [-lado - 0.5, lado - 0.9]) if (en(a + 0.7, 0.45, 0.4)) Z.gomas(g, M, a, 0.45, rnd), m.ocupa(...en(a + 0.7, 0.45, 0.4), 1.1);
  } else if (que === "CORRALON") {
    const p = en(0, 0.55, 0.5);
    if (p) Z.corralon(g, M, 0, 0.55, rnd), m.ocupa(...p, 1.8), c.choques.push([...en2(M, -0.5), ...en2(M, 1.3), 0.45]);
  } else if (q.len > 7 && [-1.7, 0, 1.7].every((a) => en(a, 1.35, 0.85))) {
    // El auto a medio arreglar, estacionado en la vereda.
    const [X, Y, W] = M(0, 1.35, 0);
    autoViejo(g, X, Y, W, ...u, rnd);
    m.ocupa(X, W, 2.2);
    c.choques.push([X - u[0] * 1.25, W - u[1] * 1.25, X + u[0] * 1.25, W + u[1] * 1.25, 0.8]);
  }
}
const en2 = (M, a) => { const p = M(a, 0.55, 0); return [p[0], p[2]]; };

/** Canchita de tierra en un baldío ancho: el piso pelado y los dos arcos. */
export function* canchitas(vivo, c, m, lotes, lugar, calcos, g) {
  if (lugar.capital || nivelDibujo() < 2) return;
  const vacio = (x, z, u, L, W) => {
    let lo = 1e9,
      hi = -1e9;
    for (let a = -L / 2; a <= L / 2 + 0.01; a += L / 8)
      for (let b = -W / 2; b <= W / 2 + 0.01; b += W / 5) {
        const X = x + u[0] * a - u[1] * b,
          Q = z + u[1] * a + u[0] * b,
          y = vivo.height(X, Q);
        (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
        if (hi - lo > 0.9 || !m.libre(X, Q, 1.2) || vivo.taken.some(({ ring, box }) => X >= box[0] && X <= box[1] && Q >= box[2] && Q <= box[3] && contains(ring, X, Q))) return false;
      }
    return true;
  };
  let hechas = 0;
  for (let i = 0; i < lotes.length && !hechas; i++) {
    const f = lotes[i];
    if (f.casa || f.r[5] === "primary") continue;
    let j = i;
    while (lotes[j + 1] && !lotes[j + 1].casa && lotes[j + 1].r === f.r && lotes[j + 1].s === f.s) j++;
    const t0 = f.t0,
      t1 = lotes[j].t1;
    i = j;
    if (t1 - t0 < 19) continue;
    yield;
    const [x0, z0] = f.P((t0 + t1) / 2, 0),
      rnd = azar(x0, z0, 77);
    if (rnd() > 0.6) continue;
    // En barrio de casas bajas: en el campo no hay canchita, y el hueco entre edificios del centro es una playa de estacionamiento.
    const vecinos = lotes.filter((l) => l.casa && Math.hypot(l.sx - x0, l.sz - z0) < 75);
    if (vecinos.length < 2 || vecinos.some((l) => l.casa.h > 8.5 || l.casa.church) || vecinos.filter((l) => l.local).length > vecinos.length * 0.4) continue;
    const L = Math.min(30, t1 - t0 - 3);
    for (const W of [L * 0.62, 11]) {
      const [x, z] = f.P((t0 + t1) / 2, 4.6 + W / 2),
        u = [f.dx, f.dz];
      if (!vivo.nivel(x, z, 0) || !vacio(x, z, u, L, W)) continue;
      V.canchita(g, x, z, ...u, L - 1, W - 1, (a, b) => m.tile.drawn?.(a, b) ?? vivo.height(a, b));
      m.ocupa(x, z, L / 2);
      for (const s of [-1, 1]) for (const o of [-1.6, 1.6]) {
        const X = x + u[0] * s * (L / 2 - 0.9) - u[1] * o,
          Q = z + u[1] * s * (L / 2 - 0.9) + u[0] * o;
        c.choques.push([X, Q, X, Q, 0.06]);
      }
      c.hay.push(["cancha", x, z]);
      hechas++;
      break;
    }
  }
}

// ---------------------------------------------------------------- 4. obras

/** Frentes en obra con andamio y media sombra, y la vereda abierta por la empresa del gas, con vallas y conos. */
export function* obras(vivo, c, m, lotes, lugar, calcos, g) {
  const poco = nivelDibujo() < 2;
  for (const f of lotes) {
    const { casa, r, P } = f;
    if (!f.piso) continue;
    const rnd = azar(f.sx, f.sz, 78),
      s = rnd();
    const q = casa && f.linea && !casa.villa && !casa.balconies && !casa.awnings && casa.h >= 5.5 && casa.h < 40 && (casa.frentes || []).find((e) => e.ox * f.nx + e.oz * f.nz > 0.97 && e.len > 4.5 && !isCovered(casa, ...e.key));
    if (q && s < 0.035) {
      yield;
      const w = Math.min(q.len, 13),
        u = [(q.c - q.a) / q.len, (q.d - q.b) / q.len],
        y = m.acera(q.a + u[0] * 1 + q.ox * 0.7, q.b + u[1] * 1 + q.oz * 0.7),
        t = (q.a + (u[0] * w) / 2 - r[0]) * f.dx + (q.b + (u[1] * w) / 2 - r[1]) * f.dz;
      // Una sola vez por fachada, y con lugar en la vereda.
      if (y === null || t < f.t0 || t >= f.t1 || ![0.5, w / 2, w - 0.5].every((a) => m.libre(q.a + u[0] * a + q.ox * 0.95, q.b + u[1] * a + q.oz * 0.95, 0.25, r))) continue;
      const M = Z.marco(q.a, y, q.b, u, [q.ox, q.oz]);
      Z.andamio(g, calcos, M, w, Math.min(casa.h + 1, 21), rnd);
      const A = M(0, 0.5, 0), B = M(w, 0.5, 0);
      c.choques.push([A[0], A[2], B[0], B[2], 0.45]);
      for (let a = 0.6; a < w; a += 1.2) { const p = M(a, 0.5, 0); m.ocupa(p[0], p[2], 0.7); }
      // El cartel de la obra.
      Z.caja(g, M, 0.3, 2.5, 0.96, 1, 1.15, 2.05, 0xf0ede4);
      Z.letras(calcos, Z.marco(...M(1.4, 0, 0), u, [q.ox, q.oz]), "OBRA", 1.02, 1.66, 0.28, 0xb32a1f);
      Z.letras(calcos, Z.marco(...M(1.4, 0, 0), u, [q.ox, q.oz]), "PELIGRO", 1.02, 1.28, 0.22, 0x222222);
      c.hay.push(["andamio", q.a + (u[0] * w) / 2, q.b + (u[1] * w) / 2]);
    } else if (s > 0.988 && !poco && f.t1 - f.t0 > 6 && f.piso.nombre !== "tierra") {
      // Vereda abierta: la zanja, la tierra al lado y las vallas. Nunca en la calzada.
      yield;
      const t = (f.t0 + f.t1) / 2,
        o = Math.max(1.3, f.desde + 0.75),
        [x, z] = P(t, o),
        y = m.acera(x, z);
      if (y === null || o > 1.9 || ![-1.6, 0, 1.6].every((d) => m.libre(...P(t + d, o), 0.6, r))) continue;
      const M = Z.marco(x, y, z, [f.dx, f.dz], [f.nx, f.nz]);
      g.poly([M(-1.2, -0.3, 0.03), M(1.2, -0.3, 0.03), M(1.2, 0.3, 0.03), M(-1.2, 0.3, 0.03)], 0x2c2219);
      g.poly([M(-1.2, -0.42, 0.028), M(1.2, -0.42, 0.028), M(1.2, 0.42, 0.028), M(-1.2, 0.42, 0.028)], 0x6d5a41);
      { const p = M(0.3, -0.72, 0); monton(g, p[0], p[1], p[2], 0.42, 0.36, 0x7c6648, rnd); }
      for (const b of [-0.62, 0.62]) Z.valla(g, calcos, M, b < 0 ? -0.75 : 0, b, 1.5);
      for (const [a, b] of [[-1.6, -0.5], [-1.6, 0.5], [1.6, -0.5], [1.6, 0.5]]) Z.cono(g, ...M(a, b, 0));
      m.ocupa(x, z, 1.7);
      c.choques.push([x - f.dx * 1.2, z - f.dz * 1.2, x + f.dx * 1.2, z + f.dz * 1.2, 0.5]);
      c.hay.push(["zanja", x, z]);
    }
  }
  // Las obras de linea.js (lotes.js): el andamio y la media sombra delante de la estructura.
  for (const l of vivo.casas?.cells.get(c.k)?.lotes || []) {
    if (l.tipo !== "obra") continue;
    yield;
    const [[ax, az], [bx, bz]] = l.p,
      W = Math.hypot(bx - ax, bz - az),
      n = 2 + trait(l.seed, 332, 4), // los mismos pisos que armarLote
      rnd = azar(l.x, l.z, 79);
    if (W < 4.5) continue;
    const u = [(bx - ax) / W, (bz - az) / W],
      M = Z.marco(ax - l.n[0] * 1.5 + u[0] * 0.3, vivo.height(l.x, l.z), az - l.n[1] * 1.5 + u[1] * 0.3, u, l.n);
    Z.andamio(g, calcos, M, W - 0.6, n * 2.9, rnd);
    c.hay.push(["andamio", (ax + bx) / 2, (az + bz) / 2]);
  }
}

// ---------------------------------------------------------------- 5. ferias y subte

const areaDe = (ring) => {
  let s = 0, x = 0, z = 0;
  for (let k = 0; k < ring.length; k++) {
    const [a, b] = ring[k], [p, q] = ring[(k + 1) % ring.length];
    s += a * q - b * p, (x += a), (z += b);
  }
  return { area: Math.abs(s / 2), x: x / ring.length, z: z / ring.length };
};
/** La feria de una plaza: puestos en hilera por los dos lados más largos, del lado de adentro. */
export function* ferias(vivo, c, m, calcos, g) {
  for (const ring of m.tile.plazas || []) {
    if (ring.length < 4 || !ring.some(([x, z]) => Math.abs(x - c.x) < 200 && Math.abs(z - c.z) < 200)) continue;
    const { area, x, z } = areaDe(ring);
    if (area < 2500 || area > 40000 || azar(Math.round(x / 8), Math.round(z / 8), 81)() > 0.4) continue;
    // Ni en las plazoletas de la 9 de Julio (calles sin casas de la tesela).
    if (vivo.roads.some((r) => r.wild && closest(x, z, r).d < 60)) continue;
    const lados = ring.map((a, k) => [a, ring[(k + 1) % ring.length]]).map(([a, b]) => ({ a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) })).sort((p, q) => q.L - p.L);
    for (const { a, b, L } of lados.slice(0, 2)) {
      if (L < 24) continue;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      let n = [u[1], -u[0]];
      if (contains(ring, (a[0] + b[0]) / 2 + n[0] * 2, (a[1] + b[1]) / 2 + n[1] * 2)) n = [-n[0], -n[1]]; // hacia afuera
      const cuantos = Math.min(11, Math.floor((L - 10) / 3.1));
      for (let k = 0; k < cuantos; k++) {
        const t = L / 2 + (k - (cuantos - 1) / 2) * 3.1,
          X = a[0] + u[0] * t - n[0] * 4.2,
          Q = a[1] + u[1] * t - n[1] * 4.2;
        if (Math.floor(X / C) + "," + Math.floor(Q / C) !== c.k || !vivo.owns(X, Q)) continue;
        yield;
        const rnd = azar(X, Q, 82);
        if (rnd() < 0.12) continue;
        const lugares = [[0, 0], [-1.2, 0.8], [1.2, 0.8], [-1.2, -0.8], [1.2, -0.8]].map(([p, q]) => [X + u[0] * p + n[0] * q, Q + u[1] * p + n[1] * q]);
        if (!lugares.every(([p, q]) => contains(ring, p, q) && m.libre(p, q, 0.55))) continue;
        const suelo = (p, q) => m.acera(p, q) ?? m.tile.drawn?.(p, q) ?? vivo.height(p, q),
          ys = lugares.map((p) => suelo(...p));
        if (Math.max(...ys) - Math.min(...ys) > 0.35) continue;
        Z.puesto(g, calcos, Z.marco(X, Math.max(...ys), Q, u, n), rnd);
        m.ocupa(X, Q, 1.5);
        c.choques.push([X - u[0] * 0.9, Q - u[1] * 0.9, X + u[0] * 0.9, Q + u[1] * 0.9, 0.9]);
        c.hay.push(["feria", X, Q]);
      }
    }
  }
}

// Las bocas de OSM (survey/subte-osm.py): un archivo para toda la Capital, que se pide una vez.
let bocas = null;
export const cargarBocas = () => (bocas ||= fetch("/subte.json").then((r) => (r.ok ? r.json() : { bocas: [] })).then((d) => (bocas.lista = d.bocas)).catch(() => (bocas.lista = [])));
/** Si el lugar cae en la zona con subte; de paso pide la lista, así está cuando se arma la primera celda. */
export const tieneSubte = (lat, lon) => lat < -34.53 && lat > -34.67 && lon < -58.35 && lon > -58.49 && !!cargarBocas();
/** Las bocas de subte de la celda, en la vereda más cercana al punto del mapa. */
export function* subte(vivo, c, m, lugar, calcos, g) {
  if (!lugar.capital) return;
  cargarBocas();
  for (const hasta = performance.now() + 3000; !bocas.lista && performance.now() < hasta; ) yield; // si no llegó, sin bocas
  if (!bocas.lista) return;
  // Metros por grado, medidos en la celda.
  const [la, lo] = [lugar.lat, lugar.lon],
    [lb] = vivo.ll(c.x, c.z + 100),
    [, lc] = vivo.ll(c.x + 100, c.z),
    kz = 100 / (lb - la),
    kx = 100 / (lc - lo);
  for (const [lat, lon, linea, estacion] of bocas.lista) {
    const x = c.x + (lon - lo) * kx,
      z = c.z + (lat - la) * kz;
    if (Math.floor(x / C) + "," + Math.floor(z / C) !== c.k || !vivo.owns(x, z)) continue;
    yield;
    // La calle de al lado da el rumbo; el punto se corre a lo sumo 9 m hasta que la escalera entera quede en vereda libre.
    const calles = vivo.roads.filter((r) => !r.bridge && !r.ramp && r[5] !== "service" && closest(x, z, r).d < r[4] / 2 + 14).sort((p, q) => closest(x, z, p).d - p[4] / 2 - closest(x, z, q).d + q[4] / 2);
    let mejor = null;
    // Grande si entra; en una vereda angosta, la chica.
    for (const tam of [1, 0.78]) {
    if (mejor) break;
    for (const r of calles.slice(0, 4)) {
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
        u = [(r[2] - r[0]) / L, (r[3] - r[1]) / L],
        q = closest(x, z, r),
        d0 = Math.hypot(x - q.x, z - q.z) || 1,
        lado = (x - q.x) * -u[1] + (z - q.z) * u[0] < 0 ? -1 : 1,
        w = [-u[1] * lado, u[0] * lado];
      for (const s of [lado, -lado])
        for (const o of [Math.max(1.15 + 0.6 * tam, Math.min(3.8, d0 - r[4] / 2)), 1.15 + 0.6 * tam])
          for (let k = 0; k < 19; k++) {
            const t = (k % 2 ? 1 : -1) * Math.ceil(k / 2),
              v = s === lado ? w : [-w[0], -w[1]],
              X = q.x + u[0] * t + v[0] * (r[4] / 2 + o),
              Q = q.z + u[1] * t + v[1] * (r[4] / 2 + o),
              corre = Math.hypot(X - x, Q - z);
            if (corre > 22 || (mejor && corre >= mejor.corre)) continue;
            if (![-3.3 * tam, -1.65 * tam, 0, 1.65 * tam, 3.3 * tam].every((a) => [-1.3 * tam, 1.3 * tam].every((b) => m.libre(X + u[0] * a + v[0] * b, Q + u[1] * a + v[1] * b, 0.12) && !vivo.edificio?.(X + u[0] * a + v[0] * b, Q + u[1] * a + v[1] * b)))) continue;
            mejor = { corre, X, Q, u, v, tam };
          }
    }
    }
    if (!mejor) continue;
    const { X, Q, u, v, tam } = mejor,
      suelo = (p, q) => m.acera(p, q) ?? m.tile.drawn?.(p, q) ?? vivo.height(p, q),
      y = Math.max(suelo(X, Q), suelo(X + u[0] * 2.3 * tam, Q + u[1] * 2.3 * tam), suelo(X - u[0] * 2.3 * tam, Q - u[1] * 2.3 * tam)),
      e = azar(X, Q, 84)() < 0.5 ? 1 : -1;
    Z.bocaDeSubte(g, calcos, Z.marco(X, y, Q, [u[0] * e, u[1] * e], v), linea, estacion, tam);
    m.ocupa(X, Q, 2.6 * tam);
    c.choques.push([X - u[0] * 1.6 * tam, Q - u[1] * 1.6 * tam, X + u[0] * 1.6 * tam, Q + u[1] * 1.6 * tam, 1.0 * tam]);
    c.hay.push(["subte", X, Q]);
  }
}

/** Todo lo de una celda, en orden: lo grande primero, que después lo demás le deja lugar. */
export function* calleViva(vivo, c, paños, calcos, g) {
  const m = mesa(vivo, c),
    lugar = lugarDeCelda(vivo, c),
    lotes = yield* frentes(vivo, c, m);
  yield* subte(vivo, c, m, lugar, calcos, g);
  yield* ferias(vivo, c, m, calcos, g);
  yield* aceras(vivo, c, m, lotes, lugar, paños, calcos, g);
  yield* obras(vivo, c, m, lotes, lugar, calcos, g);
  yield* locales(vivo, c, m, lotes, lugar, calcos, g);
  yield* balcones(vivo, c, lugar, calcos, g);
  yield* canchitas(vivo, c, m, lotes, lugar, calcos, g);
}
