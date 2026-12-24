// La geometría de los edificios del centro porteño, para el worker del distrito (y las pruebas). Cada huella pasa una vez por
// `ficha` (tipología, caras, ochavas) y `armar` la dibuja según el nivel de detalle: 1 (más de 725 m), 2, 3 (menos de 355 m)
// y 4 (la manzana de al lado: balcones de a uno, buhardillas, equipos de aire). El dibujo fino (ventanas, molduras, juntas)
// lo hace el sombreador (centro-muros.js); acá va sólo lo que sobresale.
// Rendimiento: las medianeras tapadas por el vecino no se dibujan (eran casi la mitad de las paredes) y con eso se paga el relieve.
import earcut from "earcut";
import { adentro } from "./centro-tipos.js";
import {
  ACADEMICISTA, RACIONALISTA, DEPARTAMENTOS, VIDRIO, BAJO, LADRILLO, MEDIDAS, LISO, CONTRAFRENTE, MEDIANERA, LOCALES_LEJOS, ATLAS,
  ATLAS_LUZ, HIERRO, BALAUSTRES, PIZARRA, AZOTEA, FUME, CHAPA, CALLE, FONDO, PARED, aCalle, azar, tipologia, tono, enCity, orientar, caras, ingletes,
  correr, tramos, ochavar, superficie,
} from "./centro-tipos.js";

/** Junta los triángulos de una celda. color y semilla valen para lo que se agregue después. */
export class Malla {
  position = [];
  skin = [];
  normal = [];
  color = [];
  indices = [];
  semilla = 0;
  tono(c, k = 1) {
    this.c = c.map((v) => Math.min(255, Math.round(Math.sqrt(v * k) * 255)));
  }
  punto(p, u, v, tipo, n) {
    this.position.push(p[0], p[1], p[2]);
    this.skin.push(u, v, tipo, this.semilla);
    this.normal.push(n[0], n[1], n[2], 0);
    this.color.push(this.c[0], this.c[1], this.c[2], 255);
  }
  /** Cuatro puntos vistos de afuera: abajo izquierda, abajo derecha, arriba derecha, arriba izquierda. */
  quad(a, b, c, d, u0, v0, u1, v1, tipo) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2],
      wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    const l = 127 / (Math.hypot(x, y, z) || 1),
      n = [Math.round(x * l), Math.round(y * l), Math.round(z * l)],
      k = this.position.length / 3;
    this.punto(a, u0, v0, tipo, n);
    this.punto(b, u1, v0, tipo, n);
    this.punto(c, u1, v1, tipo, n);
    this.punto(d, u0, v1, tipo, n);
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  techo(ring, y, tipo = AZOTEA) {
    const k = this.position.length / 3,
      t = earcut(ring.flat());
    for (const [x, z] of ring) this.punto([x, y, z], x, z, tipo, [0, 127, 0]);
    // earcut mantiene el giro: se da vuelta si hace falta para que mire para arriba.
    const [a, b, c] = t.slice(0, 3).map((i) => ring[i]),
      vuelta = t.length && (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    for (let i = 0; i < t.length; i += 3) this.indices.push(k + t[i], k + t[i + (vuelta ? 2 : 1)], k + t[i + (vuelta ? 1 : 2)]);
  }
  /** Caja suelta: centro, medio ancho y medio fondo, girada con (tx, tz), sin la tapa de abajo. */
  caja(x, z, hw, hd, y0, y1, tx, tz, tipo = LISO) {
    const p = (s, d, y) => [x + tx * s * hw - tz * d * hd, y, z + tz * s * hw + tx * d * hd];
    for (const [s, d, e, f] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]])
      this.quad(p(s, d, y0), p(e, f, y0), p(e, f, y1), p(s, d, y1), 0, 0, Math.hypot((e - s) * hw, (f - d) * hd), y1 - y0, tipo);
    this.quad(p(-1, 1, y1), p(1, 1, y1), p(1, -1, y1), p(-1, -1, y1), 0, 0, 2 * hw, 2 * hd, LISO);
  }
  datos() {
    return {
      position: new Float32Array(this.position),
      skin: new Float32Array(this.skin),
      normal: new Int8Array(this.normal),
      color: new Uint8Array(this.color),
      indices: this.position.length / 3 < 65536 ? new Uint16Array(this.indices) : new Uint32Array(this.indices),
    };
  }
}

/**
 * Lo que no cambia con el nivel de detalle. row: { ring (ya recortado contra las calles), h, x, z (centro de la huella original) };
 * alto(x, z): altura del vecino; via(x, z, cara): 0 o el medio ancho de la calle de adelante.
 */
export function ficha(row, ring, alto, via) {
  const r = azar(row.x, row.z),
    { h, x, z } = row;
  ring = orientar(ring);
  if (ring.length < 3) return null;
  let lista = caras(ring),
    partes = lista.map((c) => tramos(c, alto, via));
  const daCalle = (p) => p.reduce((s, t) => s + (t.tipo === CALLE ? t.s1 - t.s0 : 0), 0) > 0.5 * p.at(-1).s1;
  let frente = partes.map(daCalle);
  const cortado = h > 5 && ochavar(ring, lista, frente);
  let esquina = -1;
  if (cortado) {
    ring = cortado;
    lista = caras(ring);
    partes = lista.map((c) => tramos(c, alto, via));
    frente = partes.map(daCalle);
    esquina = lista.findIndex((c, k) => frente[k] && Math.abs(c.len - 3.96) < 0.05);
  }
  // Al costado de un frente no hay ventanas: es medianera aunque el vecino haya quedado a unos metros (las huellas dejan huecos).
  partes.forEach((p, k) => {
    if (!frente[k] && (frente[(k + 1) % ring.length] || frente[(k + ring.length - 1) % ring.length])) for (const t of p) if (t.tipo === FONDO) t.tipo = PARED;
  });
  const tipo = tipologia(h, x, z, r()),
    f = { ring, lista, partes, frente, esquina, tipo, h, x, z, semilla: Math.floor(r() * 4096) / 4096, tono: tono(tipo, r(), r()), dado: [r(), r(), r(), r(), r(), r()], comercial: 0 };
  f.banco = tipo === ACADEMICISTA && f.dado[1] < 0.75 && enCity(x, z);
  const m = MEDIDAS[tipo];
  // Remate: mansarda, últimos pisos retirados o nada, siempre dentro de la altura del dato.
  f.remate = 0;
  if (tipo === ACADEMICISTA && h > 13.5 && f.dado[0] < 0.62) f.remate = 3.1;
  else if (tipo === RACIONALISTA && h > 19 && f.dado[0] < 0.6) f.remate = h > 32 ? 2 * m.piso : m.piso;
  else if (tipo === DEPARTAMENTOS && h > 24 && f.dado[0] < 0.35) f.remate = m.piso;
  if (f.remate) {
    f.dentro = correr(ring, lista, frente.map((c) => (c ? (tipo === ACADEMICISTA ? -1.5 : -2.4) : 0)));
    if (!f.dentro || superficie(f.dentro) < 40) f.remate = 0;
  }
  f.alero = h - f.remate;
  // Pretil dentro de la altura en los bajos (italianizantes); los pisos, enteros entre la planta baja y el alero.
  const pretil = tipo === BAJO ? Math.min(0.9, h * 0.12) : 0;
  f.pb = Math.min(m.pb, f.alero - pretil);
  f.pisos = Math.round((f.alero - pretil - f.pb) / m.piso);
  if (f.pisos < 1) f.pisos = 0;
  // Planta alta apretada: se le saca a la planta baja, no a las ventanas.
  if (f.pisos === 1) f.pb = Math.max(3.3, Math.min(f.pb, f.alero - pretil - m.piso));
  if (!f.pisos) f.pb = Math.min(f.pb + 0.4, f.alero - pretil);
  f.corona = f.alero - pretil;
  return f;
}

// Celdas del atlas (centro-atlas.js): 8 × 4 de 256 px. Fila 0: locales con luz; 1: persianas, portales y cocheras; 2: carteles; 3: avisos.
export const celda = (col, fila, w = 1, h = 1) => [(col + 0.006) / 8, 1 - (fila + h - 0.006) / 4, (col + w - 0.006) / 8, 1 - (fila + 0.006) / 4];
const PERSIANA = [0, 1],
  PORTAL = 2,
  HALL = 3,
  COCHERA = 4,
  VENTANA = 5,
  TEATRO = 6,
  ZAGUAN = 7,
  PIZZERIA = 3;

// Carteles (centro-atlas.js) que le van a cada local de la fila 0; la persiana cerrada puede ser de cualquiera.
const RUBROS = [[4, 7, 9, 13, 22, 23, 19, 2], [0, 10, 8, 21, 11], [28, 29, 30, 31], [24, 25, 26, 27], [5, 14, 12], [1, 6, 20], [3, 16, 17], [29, 27, 31]],
  TODOS = Array.from({ length: 24 }, (_, i) => i);

export function armar(M, f, lod) {
  const { lista, partes, tipo, h, dado, pb, pisos, corona, alero } = f,
    m = MEDIDAS[tipo],
    n = lista.length;
  M.semilla = f.semilla;
  M.tono(f.tono);
  const calle = f.frente;
  // Esquinas corridas d metros en las caras a la calle, para cornisas y balcones que dan la vuelta a la ochava.
  const memo = new Map(),
    corrida = (d) => {
      if (!memo.has(d)) memo.set(d, d ? ingletes(lista, calle.map((c) => (c ? d : 0))) : lista.map(() => [0, 0]));
      return memo.get(d);
    };
  // Extremo del tramo t de la cara k corrido d metros.
  const extremo = (k, t, fin, d, y) => {
    const c = lista[k],
      s = fin ? t.s1 : t.s0,
      punta = fin ? t.s1 > c.len - 0.01 : t.s0 < 0.01;
    if (punta && calle[k]) {
      const p = fin ? lista[(k + 1) % n].a : c.a,
        w = corrida(d)[fin ? (k + 1) % n : k];
      return [p[0] + w[0], y, p[1] + w[1]];
    }
    return [c.a[0] + c.tx * s + c.nx * d, y, c.a[1] + c.tz * s + c.nz * d];
  };
  const franja = (k, t, d0, y0, d1, y1, q = LISO) => {
    const L = t.s1 - t.s0;
    M.quad(extremo(k, t, 0, d0, y0), extremo(k, t, 1, d0, y0), extremo(k, t, 1, d1, y1), extremo(k, t, 0, d1, y1), 0, 0, L, Math.max(Math.abs(y1 - y0), Math.abs(d1 - d0)), q);
  };
  // Un punto de la cara, a s metros de la punta y d para afuera.
  const P = (c, s, d, y) => [c.a[0] + c.tx * s + c.nx * d, y, c.a[1] + c.tz * s + c.nz * d];
  const muro = (c, s0, s1, y0, y1, u0, v0, u1, v1, q, d = 0) => M.quad(P(c, s0, d, y0), P(c, s1, d, y0), P(c, s1, d, y1), P(c, s0, d, y1), u0, v0, u1, v1, q);
  // Algo que sobresale de la cara: el frente en d1, los costados y lo que se pida de arriba y abajo.
  const saliente = (c, s0, s1, y0, y1, d0, d1, q, { u = [0, 0, s1 - s0, y1 - y0], lado = q, arriba = true, abajo = true, lados = true } = {}) => {
    muro(c, s0, s1, y0, y1, ...u, q, d1);
    if (lados) {
      M.quad(P(c, s0, d0, y0), P(c, s0, d1, y0), P(c, s0, d1, y1), P(c, s0, d0, y1), 0, 0, d1 - d0, y1 - y0, lado);
      M.quad(P(c, s1, d1, y0), P(c, s1, d0, y0), P(c, s1, d0, y1), P(c, s1, d1, y1), 0, 0, d1 - d0, y1 - y0, lado);
    }
    if (arriba) M.quad(P(c, s0, d1, y1), P(c, s1, d1, y1), P(c, s1, d0, y1), P(c, s0, d0, y1), 0, 0, s1 - s0, d1 - d0, LISO);
    if (abajo) M.quad(P(c, s0, d0, y0), P(c, s1, d0, y0), P(c, s1, d1, y0), P(c, s0, d1, y0), 0, 0, s1 - s0, d1 - d0, LISO);
  };

  // De lejos (nivel 1) cada cara es un solo paño, sin remate; lo que el vecino tapa casi entero no se dibuja.
  if (lod === 1) {
    for (let k = 0; k < n; k++) {
      const c = lista[k],
        base = Math.min(...partes[k].map((t) => t.base));
      if (c.len < 0.6 || (base && base > h - 1.5)) continue;
      const y0 = base ? base - 0.4 : -0.24;
      if (calle[k]) muro(c, 0, c.len, y0, h, 0, 0, Math.max(1, Math.round(c.len / m.vano)), Math.max(1, Math.round(h / m.piso)), tipo);
      else if (partes[k][0].tipo === PARED) muro(c, 0, c.len, y0, h, 0, y0, c.len, h, MEDIANERA);
      else muro(c, 0, c.len, y0, h, 0, 0, Math.max(1, Math.round(c.len / 3.2)), Math.max(1, Math.round(h / 3)), CONTRAFRENTE);
    }
    M.techo(f.ring, h);
    return M;
  }
  for (let k = 0; k < n; k++) {
    const c = lista[k];
    if (c.len < 0.05) continue;
    for (const t of partes[k]) {
      const L = t.s1 - t.s0,
        y0 = Math.max(-0.24, t.base ? t.base - 0.4 : -0.24);
      if (y0 > alero - (lod === 2 ? 0.8 : 0.15)) continue;
      if (t.tipo === PARED) {
        muro(c, t.s0, t.s1, y0, alero, 0, y0, L, alero, MEDIANERA);
        if (lod >= 3 && L > 7.5 && alero - y0 > 9 && dado[1] < 0.3) aviso(c, t, y0);
        continue;
      }
      if (t.tipo === FONDO) {
        muro(c, t.s0, t.s1, y0, alero, 0, 0, Math.max(1, Math.round(L / 3.2)), Math.max(1, Math.round(alero / 3)), CONTRAFRENTE);
        continue;
      }
      frenteCalle(k, c, t, L);
    }
  }
  techos();
  return M;

  function aviso(c, t, y0) {
    // Medianera a la vista: publicidad pintada o lona, de 6 a 10 m de ancho.
    const w = Math.min(10, (t.s1 - t.s0) * 0.72),
      s = (t.s0 + t.s1) / 2 - w / 2,
      y = alero - 1.2 - w;
    if (y < y0 + 1) return;
    M.tono([1, 1, 1]);
    muro(c, s, s + w, y, y + w, ...celda(Math.floor(dado[2] * 4), 3), ATLAS, 0.12);
    M.tono(f.tono);
  }

  function frenteCalle(k, c, t, L) {
    const vanos = Math.max(1, Math.round(L / m.vano)),
      mx = (c.a[0] + c.tx * (t.s0 + t.s1) * 0.5),
      mz = (c.a[1] + c.tz * (t.s0 + t.s1) * 0.5),
      esCorrientes = aCalle("corrientes", mx, mz) < 26,
      peatonal = aCalle("florida", mx, mz) < 11 || aCalle("lavalle", mx, mz) < 11,
      recova = c.nx > 0.6 && aCalle("bajo", mx, mz) < 45 && h > 12 && L > 7,
      comercial = f.banco ? 0.08 : esCorrientes || peatonal || recova ? 0.96 : aCalle("mayo", mx, mz) < 34 || aCalle("diagonal", mx, mz) < 34 ? 0.85 : 0.6;
    if (pisos) muro(c, t.s0, t.s1, pb, corona, 0, 0, vanos, pisos, tipo);
    if (corona < alero - 0.05) muro(c, t.s0, t.s1, corona, alero, 0, 0, L, alero - corona, LISO);
    const fondo = recova && lod >= 3 && f.frente[k] ? 4 : 0;
    if (lod === 2) muro(c, t.s0, t.s1, -0.24, pb, 0, 0, Math.max(1, Math.round(L / 4.1)), 1, LOCALES_LEJOS);
    else plantaBaja(k, c, t, L, { esCorrientes, comercial, fondo, peatonal });
    if (lod < 3) return;
    relieve(k, c, t, L, vanos);
  }

  function plantaBaja(k, c, t, L, { esCorrientes, comercial, fondo, peatonal }) {
    const r = azar(c.a[0] + t.s0, c.a[1]),
      modulos = Math.max(1, Math.round(L / 4.1)),
      w = L / modulos,
      teatro = esCorrientes && L > 11 && r() < 0.17 && h > 7,
      portal = modulos > 1 ? Math.floor(r() * modulos) : r() < 0.3 ? 0 : -1,
      cochera = modulos > 3 && r() < 0.35 ? (portal + 2) % modulos : -1,
      viejo = tipo === ACADEMICISTA || tipo === BAJO;
    let antes = -1,
      cartel = -1;
    for (let i = 0; i < modulos; i++) {
      const s = t.s0 + i * w,
        dadoM = r();
      let col, fila;
      if (teatro) [col, fila] = [TEATRO, 1];
      else if (i === portal && !fondo) [col, fila] = [viejo ? (tipo === BAJO ? ZAGUAN : PORTAL) : HALL, 1];
      else if (i === cochera && !fondo) [col, fila] = [COCHERA, 1];
      else if (dadoM < comercial) {
        fila = 0;
        col = esCorrientes && r() < 0.28 ? PIZZERIA : Math.floor(r() * 8);
        if (col === antes) col = (col + 1 + Math.floor(r() * 3)) % 8;
        if (r() < 0.16) [col, fila] = [PERSIANA[Math.floor(r() * 2)], 1];
      } else [col, fila] = [tipo === VIDRIO ? HALL : viejo ? VENTANA : r() < 0.5 ? VENTANA : PERSIANA[Math.floor(r() * 2)], 1];
      antes = fila ? -1 : col;
      muro(c, s, s + w, -0.24, pb, ...celda(col, fila), fila && col !== HALL && col !== TEATRO ? ATLAS : ATLAS_LUZ, -fondo);
      const local = !fila || col < 2;
      if (!local || pb < 3.1) continue;
      // Cartel de chapa sobre la vidriera, toldo o marquesina y, en las cuadras comerciales, la banderola que sobresale.
      const lista = fila ? TODOS : RUBROS[col],
        q0 = Math.floor(r() * lista.length),
        n2 = lista[lista[q0] === cartel ? (q0 + 1) % lista.length : q0],
        [u0, v0, u1, v1] = [((n2 % 8) + 0.01) / 8, 0.5 - ((n2 >> 3) + 0.96) / 16, ((n2 % 8) + 0.99) / 8, 0.5 - ((n2 >> 3) + 0.04) / 16],
        y = pb * 0.76;
      cartel = n2;
      M.tono([1, 1, 1]);
      saliente(c, s + w * 0.05, s + w * 0.95, y, y + pb * 0.17, -fondo, 0.22 - fondo, ATLAS_LUZ, { u: [u0, v0, u1, v1], lado: CHAPA, abajo: lod === 4, arriba: lod === 4, lados: lod === 4 });
      M.tono(f.tono);
      if (fondo) continue;
      const que = r();
      if (que < 0.3) {
        // Toldo de lona: paño inclinado y cenefa.
        M.tono([[0.32, 0.03, 0.03], [0.03, 0.1, 0.05], [0.04, 0.07, 0.2], [0.45, 0.4, 0.3], [0.05, 0.05, 0.05]][Math.floor(r() * 5)]);
        const a = s + w * 0.06, b = s + w * 0.94, yt = y - 0.03;
        M.quad(P(c, a, 1.5, yt - 0.62), P(c, b, 1.5, yt - 0.62), P(c, b, 0.05, yt), P(c, a, 0.05, yt), 0, 0, w, 1.6, CHAPA);
        if (lod > 3) M.quad(P(c, b, 1.5, yt - 0.63), P(c, a, 1.5, yt - 0.63), P(c, a, 0.05, yt - 0.01), P(c, b, 0.05, yt - 0.01), 0, 0, w, 1.6, CHAPA);
        muro(c, a, b, yt - 0.86, yt - 0.62, 0, 0, w, 0.24, CHAPA, 1.5);
        M.tono(f.tono);
      }
      // En Florida y Lavalle, casi una por local, a distinta altura.
      if (r() < (peatonal ? 0.8 : comercial > 0.9 ? 0.32 : 0.12) && corona > pb + 3) banderola(c, s + w * 0.1, pb + 0.5 + (peatonal ? r() * Math.max(0, Math.min(5, corona - pb - 4)) : 0), esCorrientes ? Math.floor(r() * 8) : 2 + Math.floor(r() * 6), peatonal ? 1.1 : 0.7, peatonal ? 3.6 : 2.8);
    }
    if (fondo) {
      // Recova: el paso cubierto entre los pilares y los locales, 4 m adentro.
      const pil = Math.max(1, Math.round(L / 5));
      for (let i = 0; i <= pil; i++) {
        const s = Math.min(t.s1 - 0.4, Math.max(t.s0 + 0.4, t.s0 + (i / pil) * L)),
          [x, , z] = P(c, s, -0.45, 0);
        M.caja(x, z, 0.4, 0.42, -0.24, pb, c.tx, c.tz);
      }
      muro(c, t.s0, t.s1, pb - 0.7, pb, 0, 0, L, 0.7, LISO);
      M.tono(f.tono, 0.8);
      M.quad(P(c, t.s0, -fondo, pb - 0.7), P(c, t.s1, -fondo, pb - 0.7), P(c, t.s1, 0, pb - 0.7), P(c, t.s0, 0, pb - 0.7), 0, 0, L, fondo, LISO);
      for (const [s, a, b] of [[t.s0, 0, -fondo], [t.s1, -fondo, 0]]) M.quad(P(c, s, a, -0.24), P(c, s, b, -0.24), P(c, s, b, pb), P(c, s, a, pb), 0, 0, fondo, pb, LISO);
      M.tono(f.tono);
    }
    if (teatro) {
      // Marquesina de teatro: el cajón iluminado sobre la vereda y el cartel vertical arriba.
      const g = Math.floor(r() * 4), a = t.s0 + 0.6, b = t.s1 - 0.6, y = 3.5;
      M.tono([1, 1, 1]);
      saliente(c, a, b, y, y + 1.15, 0, 2.3, ATLAS_LUZ, { u: [6.02 / 8, 0.25 - (g + 0.97) / 16, 7.98 / 8, 0.25 - (g + 0.03) / 16], lado: CHAPA, abajo: false });
      // Abajo, las lamparitas.
      M.quad(P(c, a, 0, y), P(c, b, 0, y), P(c, b, 2.3, y), P(c, a, 2.3, y), 5.02 / 8, 0.01, 5.98 / 8, 0.06, ATLAS_LUZ);
      M.tono(f.tono);
      if (corona > 11) banderola(c, (t.s0 + t.s1) / 2, 5.6, g % 2, 1.3, Math.min(5.2, corona - 6.5));
    }
  }

  // Cartel perpendicular a la fachada, de dos caras.
  function banderola(c, s, y, i, w, alto) {
    const [u0, u1] = [(16 + i + 0.04) / 32, (16 + i + 0.96) / 32],
      v0 = 0.066, v1 = 0.248,
      q = (d, e, a) => P(c, s + a, d, e);
    M.tono([1, 1, 1]);
    M.quad(q(0.25, y, -0.08), q(0.25 + w, y, -0.08), q(0.25 + w, y + alto, -0.08), q(0.25, y + alto, -0.08), u0, v0, u1, v1, ATLAS_LUZ);
    M.quad(q(0.25 + w, y, 0.08), q(0.25, y, 0.08), q(0.25, y + alto, 0.08), q(0.25 + w, y + alto, 0.08), u0, v0, u1, v1, ATLAS_LUZ);
    M.quad(q(0.25 + w, y, -0.08), q(0.25 + w, y, 0.08), q(0.25 + w, y + alto, 0.08), q(0.25 + w, y + alto, -0.08), 0, 0, 0.16, alto, CHAPA);
    M.tono(f.tono);
  }

  // Balcón o losa corrida a lo largo del tramo, dando la vuelta a la ochava.
  // El de lejos (nivel 3) es sólo el frente; el de más arriba del sexto piso no separa el canto de la losa, que desde la calle no se lee.
  function corrido(k, c, t, y, d, alto, q, losa = 0.16) {
    const simple = lod === 3 || y > 20;
    if (lod > 3) franja(k, t, 0, y - losa, d, y - losa);
    if (!simple) franja(k, t, d, y - losa, d, y);
    franja(k, t, d, simple ? y - losa : y, d, y + alto, q);
    // Tapas en las puntas que dan a una medianera.
    for (const fin of [0, 1]) {
      const j = (k + (fin ? 1 : n - 1)) % n;
      if ((fin ? t.s1 > c.len - 0.01 : t.s0 < 0.01) && calle[j]) continue;
      const s = fin ? t.s1 : t.s0,
        [a, b] = fin ? [d, 0] : [0, d];
      M.quad(P(c, s, a, y - losa), P(c, s, b, y - losa), P(c, s, b, y + alto), P(c, s, a, y + alto), 0, 0, d, alto, q);
    }
  }
  function cornisa(k, t, y, d, alto) {
    franja(k, t, 0.04, y - alto, d, y - alto * 0.38);
    franja(k, t, d, y - alto * 0.38, d, y);
    franja(k, t, d, y, 0, y + 0.02);
  }

  function relieve(k, c, t, L, vanos) {
    const va = L / vanos,
      yp = (p) => pb + ((corona - pb) * p) / pisos,
      cerca = lod === 4,
      ochava = k === f.esquina;
    if (tipo === ACADEMICISTA) {
      cornisa(k, t, alero, Math.min(0.85, 0.3 + alero * 0.025), 0.95);
      if (f.banco && pisos > 1 && L > 5) {
        // Orden gigante: columnas de dos a cuatro pisos sobre el zócalo, con su entablamento. Reemplaza a los balcones de esos pisos.
        const alto = Math.min(pisos - 1, 3 + (dado[4] < 0.4 ? 1 : 0)) || 1, y1 = yp(alto) - 0.5;
        for (let i = 0; i <= vanos; i++) {
          const s = Math.min(t.s1 - 0.45, Math.max(t.s0 + 0.45, t.s0 + i * va));
          if (cerca) saliente(c, s - 0.45, s + 0.45, pb - 0.9, pb - 0.35, 0, 0.62, LISO, { abajo: false });
          saliente(c, s - 0.34, s + 0.34, pb - 0.35, y1, 0, 0.5, LISO, { arriba: false, abajo: false });
        }
        cornisa(k, t, yp(alto) + 0.1, 0.8, 0.9);
        cornisa(k, t, pb - 0.3, 0.25, 0.3);
        return;
      }
      if (pisos > 1) corrido(k, c, t, yp(pisos > 3 ? 1 : 0), 0.6, 0.92, dado[3] < 0.6 ? BALAUSTRES : HIERRO, 0.3);
      else cornisa(k, t, pb, 0.3, 0.35);
      if (pisos > 4) corrido(k, c, t, yp(pisos - 1), 0.5, 0.92, HIERRO, 0.2);
      if (cerca && L > 3)
        // Balconcitos de hierro: columnas de vanos alternadas, como en Talcahuano.
        for (let i = 0; i < vanos; i++)
          if ((i + (dado[4] < 0.5 ? 0 : 1)) % 2 === 0 || dado[4] > 0.75)
            for (let p = pisos > 3 ? 2 : 1; p < Math.min(8, pisos - (pisos > 4 ? 1 : 0)); p++) {
              const s = t.s0 + (i + 0.5) * va;
              saliente(c, s - 0.85, s + 0.85, yp(p) - 0.12, yp(p) + 0.9, 0, 0.5, HIERRO, { arriba: false });
            }
    } else if (tipo === RACIONALISTA) {
      cornisa(k, t, alero, 0.35, 0.3);
      franja(k, t, 0.25, pb - 0.25, 0.25, pb);
      franja(k, t, 0.25, pb, 0, pb);
      // Cuerpo central volado (bow window) en los altos angostos; si no, balcones curvos corridos en la ochava.
      if (pisos > 3 && L > 8 && dado[3] < 0.45) {
        const w = va * Math.max(1, Math.floor(vanos / 3)),
          s = t.s0 + va * Math.floor((vanos - w / va) / 2);
        saliente(c, s, s + w, yp(1), yp(pisos) - 0.4, 0, 0.9, tipo, { u: [0, 1, w / va, pisos - 0.12], lado: LISO });
      }
      if (ochava) for (let p = 1; p < pisos; p++) corrido(k, c, t, yp(p), 0.9, 0.95, LISO);
    } else if (tipo === DEPARTAMENTOS || tipo === LADRILLO) {
      // Balcones corridos de punta a punta o partidos por departamento.
      const q = dado[3] < 0.4 ? LISO : dado[3] < 0.7 ? FUME : HIERRO,
        partido = dado[4] < 0.45 && vanos > 2;
      for (let p = 1; p < pisos; p++) {
        if (!partido) corrido(k, c, t, yp(p), 1.15, q === LISO ? 0.85 : 1, q);
        else {
          const a = t.s0 + 0.15, b = t.s0 + va * Math.ceil(vanos / 2) - 0.3;
          saliente(c, a, b, yp(p) - 0.16, yp(p) + 0.9, 0, 1.15, q, { arriba: false, abajo: cerca, lados: cerca });
          if (vanos > 3 || cerca) saliente(c, t.s1 - va * Math.floor(vanos / 2) + 0.3, t.s1 - 0.15, yp(p) - 0.16, yp(p) + 0.9, 0, 1.15, q, { arriba: false, abajo: cerca, lados: cerca });
        }
      }
      franja(k, t, 0.02, alero, 0.02, alero + 0.7);
    } else if (tipo === VIDRIO) {
      franja(k, t, 0.12, pb - 0.35, 0.12, pb + 0.1);
      franja(k, t, 0.05, alero, 0.05, alero + 1.1, CHAPA);
      if (dado[3] < 0.5 && L > 6) saliente(c, t.s0 + L * 0.3, t.s0 + L * 0.7, pb * 0.95, pb * 0.95 + 0.22, 0, 2, CHAPA);
    } else {
      cornisa(k, t, corona, 0.4, 0.45);
      if (pisos) cornisa(k, t, pb, 0.18, 0.25);
      if (cerca && pisos && L > 3)
        for (let i = 0; i < vanos; i++) {
          const s = t.s0 + (i + 0.5) * va;
          saliente(c, s - 0.85, s + 0.85, pb - 0.02, pb + 0.95, 0, 0.55, HIERRO, { arriba: false });
        }
    }
    // Equipos de aire colgados al lado de las ventanas.
    if (cerca && tipo !== VIDRIO && pisos > 1 && !ochava) {
      const r = azar(c.a[0], c.a[1] + t.s0);
      M.tono([0.36, 0.36, 0.34]);
      for (let q = Math.min(5, Math.floor((vanos * pisos) / 5)); q > 0; q--) {
        const s = t.s0 + (Math.floor(r() * vanos) + 1) * va,
          y = yp(Math.floor(r() * (pisos - 1)) + 1) + 0.35;
        if (s > t.s1 - 0.5) continue;
        saliente(c, s - 0.38, s + 0.38, y, y + 0.55, 0, 0.36, CHAPA, { arriba: false });
      }
      M.tono(f.tono);
    }
  }

  function techos() {
    const { ring, dentro, remate, esquina } = f;
    if (remate) {
      const lisa = tipo !== ACADEMICISTA;
      if (lisa) M.techo(ring, alero);
      for (let k = 0; k < n; k++) {
        const c = lista[k],
          a = dentro[k],
          b = dentro[(k + 1) % n],
          a0 = lisa ? a : c.a,
          b0 = lisa ? b : c.b,
          vanos = Math.max(1, Math.round(c.len / m.vano)),
          tapa = partes[k].length === 1 ? partes[k][0].base : 0;
        if (tapa > h) continue;
        if (!calle[k]) M.quad([a0[0], alero, a0[1]], [b0[0], alero, b0[1]], [b[0], h, b[1]], [a[0], h, a[1]], 0, 0, c.len, remate, MEDIANERA);
        else if (lisa) {
          M.quad([a0[0], alero, a0[1]], [b0[0], alero, b0[1]], [b[0], h, b[1]], [a[0], h, a[1]], 0, 0, vanos, Math.round(remate / m.piso), tipo);
          if (lod >= 3) franja(k, { s0: 0, s1: c.len }, -0.05, alero, -0.05, alero + 0.9, HIERRO);
        } else {
          M.quad([a0[0], alero, a0[1]], [b0[0], alero, b0[1]], [b[0], h, b[1]], [a[0], h, a[1]], 0, 0, vanos, 1, PIZARRA);
          if (lod === 4 && c.len > 3)
            for (let i = 0; i < vanos; i++) {
              const s = (i + 0.5) * (c.len / vanos);
              saliente(c, s - 0.72, s + 0.72, alero + 0.1, alero + 2.35, -1.25, -0.22, PIZARRA, { u: [i + 0.25, 1, i + 0.75, 2], lado: LISO, abajo: false });
            }
        }
      }
      M.techo(dentro, h);
    } else M.techo(ring, h);
    // Cúpula de la esquina: tambor, casquete de pizarra y aguja.
    if (lod >= 2 && tipo === ACADEMICISTA && esquina >= 0 && h > 14 && dado[5] < 0.75) {
      const c = lista[esquina],
        [x, , z] = P(c, c.len / 2, -2.5, 0),
        G = lod >= 3 ? 10 : 6,
        anillo = (R, y, i) => {
          const a = -(i / G) * 2 * Math.PI;
          return [x + Math.cos(a) * R, y, z + Math.sin(a) * R];
        },
        perfil = [[2.75, alero - 0.1, LISO], [2.75, alero + 2.7, LISO], [3.05, alero + 2.8, LISO], [2.95, alero + 3.5, PIZARRA], [2.35, alero + 5.1, PIZARRA], [1.2, alero + 6.3, LISO], [0.55, alero + 6.6, LISO], [0.4, alero + 7.6, LISO], [0.03, alero + 9.6, LISO]];
      for (let p = 1; p < perfil.length; p++) {
        if (lod < 3 && (p === 2 || p === 7)) continue;
        const [R0, a0] = lod < 3 && (p === 3 || p === 8) ? perfil[p - 2] : perfil[p - 1],
          [R1, a1, q] = perfil[p];
        for (let i = 0; i < G; i++) M.quad(anillo(R0, a0, i), anillo(R0, a0, i + 1), anillo(R1, a1, i + 1), anillo(R1, a1, i), 0.2, p === 1 ? 1 : 0.02, 0.8, p === 1 ? 2 : 0.08, p === 1 ? PIZARRA : q);
      }
    }
    // Azotea: cuarto de máquinas y tanque de agua, corridos hacia el fondo.
    if (h > (lod === 2 ? 22 : 11) && superficie(ring) > 70) {
      const c = lista[Math.max(0, calle.indexOf(true))],
        G = Math.min(2.6, Math.sqrt(superficie(ring)) * 0.17),
        entra = ([x, z]) => [-1, 1].every((a) => [-1, 1].every((b) => adentro(ring, x + (c.tx * a * 1.25 - c.tz * b) * G, z + (c.tz * a * 1.25 + c.tx * b) * G)));
      // En el centro de la huella original; si el edificio quedó recortado (el lote de un taller, una calle), ahí ya no hay
      // techo y el tanque flotaba: va al medio de lo que quedó, o a ningún lado.
      const medio = ring.reduce((s, q) => [s[0] + q[0] / ring.length, s[1] + q[1] / ring.length], [0, 0]),
        sitio = [[f.x, f.z], medio].find(entra),
        [x, z] = sitio || medio;
      M.tono(f.tono, 0.92);
      if (sitio) M.caja(x, z, G * 1.25, G, h, h + 2.7, c.tx, c.tz, MEDIANERA);
      if (sitio && lod >= 3 && dado[2] < 0.7) M.caja(x + c.tx * G * 0.2, z + c.tz * G * 0.2, G * 0.62, G * 0.55, h + 2.7, h + 4.5, c.tx, c.tz, MEDIANERA);
      M.tono(f.tono);
    }
    // Alrededor de la Plaza de la República, los carteles luminosos en las azoteas que miran al Obelisco.
    const lejos = Math.hypot(f.x, f.z);
    if (lod >= 2 && lejos < 330 && h > 17 && dado[1] < 0.6) {
      let mejor = -1, val = 0.55;
      lista.forEach((c, k) => {
        const v = (-c.a[0] * c.nx - c.a[1] * c.nz) / (Math.hypot(...c.a) || 1);
        if (calle[k] && c.len > 8 && v > val) [mejor, val] = [k, v];
      });
      if (mejor >= 0) {
        const c = lista[mejor],
          w = Math.min(12, c.len * 0.8),
          s = (c.len - w) / 2,
          y = h + 1.4;
        M.tono([1, 1, 1]);
        muro(c, s, s + w, y, y + w * 0.62, ...celda(Math.floor(dado[2] * 4), 3), ATLAS_LUZ, -1.2 - (tipo === ACADEMICISTA && remate ? 1.6 : 0));
        M.tono([0.08, 0.085, 0.09]);
        const b = -1.5 - (tipo === ACADEMICISTA && remate ? 1.6 : 0);
        M.quad(P(c, s + w, b, y), P(c, s, b, y), P(c, s, b, y + w * 0.62), P(c, s + w, b, y + w * 0.62), 0, 0, w, 7, CHAPA);
        for (const q of [0.1, 0.5, 0.9]) {
          const [px, , pz] = P(c, s + w * q, b + 0.1, 0);
          M.caja(px, pz, 0.12, 0.12, h, y, c.tx, c.tz, CHAPA);
        }
        M.tono(f.tono);
      }
    }
  }
}
