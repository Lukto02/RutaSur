// Chapa pulida de los modelos (survey/autos.mjs): los de Sketchfab vienen con caras al revés, dobles o sin soldar, normales por cara y paneles
// de pocos triángulos que en el reflejo se ven quebrados. Trabaja sobre las caras sueltas de todas las piezas, en metros y con la trompa a +z:
//   1. suelda por posición, saca las degeneradas y las dobles;
//   2. da vuelta las que miran para adentro (por pieza conectada, según lo que se ve desde afuera) y saca lo que no se ve de ningún lado;
//   3. rehace las normales por ángulo, pesadas por superficie (los paneles grandes quedan lisos y la curva va en el borde);
//   4. parte lo que sigue curvo y lo pone sobre la curva (triángulos PN), también los bordes: aletas, techo, pasarruedas.
// Una cara: { v: [3 índices], uv: [6], m: material }.
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mas = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  largo = (a) => Math.hypot(a[0], a[1], a[2]),
  uni = (a) => {
    const l = largo(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const llave = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);

/** tris: [{ p: [[x,y,z] × 3], uv, m }] → { P, C }. tol en m. */
export function soldar(tris, tol = 0.0006) {
  const P = [],
    grilla = new Map(),
    busca = (p) => {
      const g = p.map((v) => Math.floor(v / tol));
      for (let x = -1; x < 2; x++)
        for (let y = -1; y < 2; y++)
          for (let z = -1; z < 2; z++) for (const i of grilla.get(`${g[0] + x},${g[1] + y},${g[2] + z}`) || []) if (largo(sub(P[i], p)) < tol) return i;
      const k = g.join();
      (grilla.get(k) || grilla.set(k, []).get(k)).push(P.length);
      return P.push(p) - 1;
    };
  const C = [],
    vistas = new Set(),
    n = { degeneradas: 0, dobles: 0 };
  for (const t of tris) {
    const v = t.p.map(busca);
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2] || largo(cruz(sub(P[v[1]], P[v[0]]), sub(P[v[2]], P[v[0]]))) < 1e-8) {
      n.degeneradas++;
      continue;
    }
    const k = v.slice().sort((a, b) => a - b).join() + "|" + t.m;
    if (vistas.has(k)) {
      n.dobles++;
      continue;
    }
    vistas.add(k);
    C.push({ v, uv: t.uv, m: t.m, n: t.n });
  }
  return { P, C, n };
}
const normalDe = (P, c) => cruz(sub(P[c.v[1]], P[c.v[0]]), sub(P[c.v[2]], P[c.v[0]]));

function aristas(C) {
  const E = new Map();
  C.forEach((c, f) => {
    for (let k = 0; k < 3; k++) {
      const q = llave(c.v[k], c.v[(k + 1) % 3]);
      (E.get(q) || E.set(q, []).get(q)).push(f);
    }
  });
  return E;
}

/** Qué caras se ven de afuera y de qué lado: por cara, [píxeles de frente, píxeles de atrás]. */
export function visto(P, C, { lado = 700, vueltas = 16, deja = () => false } = {}) {
  const N = new Float32Array(2 * C.length);
  const dirs = [];
  for (const [alto, n] of [[-0.06, vueltas], [0.22, vueltas], [0.6, vueltas / 2], [1.1, vueltas / 2]]) for (let k = 0; k < n; k++) dirs.push([Math.cos(alto) * Math.sin((k / n) * 2 * Math.PI + alto), Math.sin(alto), Math.cos(alto) * Math.cos((k / n) * 2 * Math.PI + alto)]);
  dirs.push([0, 1, 0.001]);
  const Z = new Float32Array(lado * lado),
    W = new Int32Array(lado * lado),
    // Entra entero: un auto, a 125 px/m; el colectivo, más chico.
    campo = Math.max(5.6, 2.15 * P.reduce((m, p) => Math.max(m, Math.hypot(p[0], p[2])), 0)),
    centro = [0, campo > 6 ? 1.6 : 0.75, 0],
    pasa = C.map(deja);
  for (const d of dirs) {
    const D = uni(d),
      X = uni(cruz([0, 1, 0], D)),
      Y = cruz(D, X),
      esc = lado / campo,
      Q = P.map((p) => {
        const q = sub(p, centro);
        return [punto(q, X) * esc + lado / 2, punto(q, Y) * esc + lado / 2, punto(q, D)];
      });
    Z.fill(-1e9);
    W.fill(-1);
    C.forEach((c, f) => {
      if (pasa[f]) return;
      const [a, b, e] = c.v.map((i) => Q[i]),
        area = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]);
      if (Math.abs(area) < 1e-6) return;
      const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], e[0]) - 0.5)),
        x1 = Math.min(lado - 1, Math.floor(Math.max(a[0], b[0], e[0]) - 0.5)),
        y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], e[1]) - 0.5)),
        y1 = Math.min(lado - 1, Math.floor(Math.max(a[1], b[1], e[1]) - 0.5));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const u = ((x + 0.5 - a[0]) * (e[1] - a[1]) - (y + 0.5 - a[1]) * (e[0] - a[0])) / area,
            v = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const z = a[2] + u * (b[2] - a[2]) + v * (e[2] - a[2]),
            q = y * lado + x;
          if (z > Z[q]) (Z[q] = z), (W[q] = area > 0 ? 2 * f : 2 * f + 1);
        }
    });
    for (const w of W) if (w >= 0) N[w]++;
  }
  return N;
}

/** Orienta por pieza y saca lo escondido. deja(c): lo que deja ver lo de atrás (la tapa de un faro) y se queda. */
export function orientar(P, C, { deja = () => false, sacar = true, lado } = {}) {
  const V = visto(P, C, { lado, deja: (c) => deja(c, P) }),
    E = aristas(C),
    pieza = new Int32Array(C.length).fill(-1),
    giro = new Uint8Array(C.length),
    grupos = [];
  const va = (c, a, b) => c.v[(c.v.indexOf(a) + 1) % 3] === b;
  for (let s = 0; s < C.length; s++) {
    if (pieza[s] >= 0) continue;
    const pila = [s],
      yo = [];
    pieza[s] = grupos.length;
    while (pila.length) {
      const f = pila.pop();
      yo.push(f);
      for (let k = 0; k < 3; k++) {
        const a = C[f].v[k],
          b = C[f].v[(k + 1) % 3],
          l = E.get(llave(a, b));
        if (l.length !== 2) continue;
        const g = l[0] === f ? l[1] : l[0];
        if (pieza[g] >= 0) continue;
        pieza[g] = grupos.length;
        // Vecinas bien puestas recorren la arista en sentidos opuestos.
        giro[g] = giro[f] ^ (va(C[g], a, b) ? 1 : 0);
        pila.push(g);
      }
    }
    grupos.push(yo);
  }
  let vueltas = 0;
  for (const yo of grupos) {
    let bien = 0,
      mal = 0;
    for (const f of yo) {
      const [d, a] = [V[2 * f], V[2 * f + 1]];
      if (giro[f]) (bien += a), (mal += d);
      else (bien += d), (mal += a);
    }
    for (const f of yo) if (giro[f] ^ (mal > bien ? 1 : 0)) {
      const c = C[f];
      c.v = [c.v[0], c.v[2], c.v[1]];
      c.uv = [c.uv[0], c.uv[1], c.uv[4], c.uv[5], c.uv[2], c.uv[3]];
      if (c.n) c.n = [c.n[0], c.n[2], c.n[1]];
      vueltas++;
    }
  }
  // Lo escondido: ni un píxel, ni ninguna vecina vista (los triángulos finitos de una pieza que sí se ve).
  const ve = (f) => V[2 * f] + V[2 * f + 1] > 0;
  const quedan = sacar
    ? C.filter((c, f) => {
        if (ve(f) || deja(c, P)) return true;
        for (let k = 0; k < 3; k++) for (const g of E.get(llave(c.v[k], c.v[(k + 1) % 3]))) if (V[2 * g] + V[2 * g + 1] > 3 && c.m === C[g].m) return true;
        return false;
      })
    : C;
  return { C: quedan, vueltas, escondidas: C.length - quedan.length, piezas: grupos.length };
}

/** Normales por esquina: se juntan las caras alrededor del vértice mientras el pliegue sea menor que `pliegue` (grados). */
export function normales(P, C, { pliegue = 38, separa = () => false } = {}) {
  const cos = Math.cos((pliegue * Math.PI) / 180),
    N = C.map((c) => normalDe(P, c)),
    U = N.map(uni),
    E = aristas(C),
    de = P.map(() => []);
  C.forEach((c, f) => c.v.forEach((i, k) => de[i].push(3 * f + k)));
  const dura = new Set();
  for (const [q, l] of E) if (l.length !== 2 || punto(U[l[0]], U[l[1]]) < cos || (C[l[0]].m !== C[l[1]].m && separa(C[l[0]].m, C[l[1]].m))) dura.add(q);
  const out = new Array(3 * C.length);
  de.forEach((esq, i) => {
    const falta = new Set(esq);
    while (falta.size) {
      const s = falta.values().next().value,
        pila = [s],
        abanico = [];
      falta.delete(s);
      while (pila.length) {
        const e = pila.pop(),
          f = Math.floor(e / 3),
          k = e % 3;
        abanico.push(e);
        for (const j of [C[f].v[(k + 1) % 3], C[f].v[(k + 2) % 3]]) {
          const q = llave(i, j);
          if (dura.has(q)) continue;
          for (const g of E.get(q)) for (const h of [3 * g, 3 * g + 1, 3 * g + 2]) if (falta.has(h)) falta.delete(h), pila.push(h);
        }
      }
      let n = [0, 0, 0];
      for (const e of abanico) {
        const f = Math.floor(e / 3),
          k = e % 3,
          a = uni(sub(P[C[f].v[(k + 1) % 3]], P[i])),
          b = uni(sub(P[C[f].v[(k + 2) % 3]], P[i]));
        n = mas(n, U[f], Math.acos(Math.max(-1, Math.min(1, punto(a, b)))) * Math.sqrt(largo(N[f])));
      }
      n = uni(n);
      for (const e of abanico) out[e] = n;
    }
  });
  return { N: out, dura };
}

/**
 * Parte en dos cada arista curva y pone el punto del medio sobre la curva (la cúbica de los triángulos PN; en los bordes y pliegues, la que
 * pasa por los puntos vecinos del borde). flecha: desde cuántos m de panza se parte; tope: lo más que se corre. Las dos caras de una arista
 * reciben el mismo punto: no quedan grietas.
 */
export function curvar(P, C, N, dura, { flecha = 0.0006, tope = 0.01, minimo = 0.03, puede = () => true } = {}) {
  const E = aristas(C),
    borde = P.map(() => []);
  for (const q of dura) {
    const a = Math.floor(q / 4194304),
      b = q % 4194304;
    borde[a].push(b);
    borde[b].push(a);
  }
  const tangente = (i, hacia) => {
    // En un punto donde el borde sigue de largo: la dirección entre los vecinos. En una esquina o un cruce, derecho.
    const l = borde[i];
    if (l.length !== 2) return null;
    const o = l[0] === hacia ? l[1] : l[0],
      a = sub(P[i], P[o]),
      b = sub(P[hacia], P[i]),
      la = largo(a),
      lb = largo(b);
    if (punto(a, b) / (la * lb || 1) < 0.75) return null;
    return uni(mas(uni(a), uni(b), 1));
  };
  const medio = new Map();
  for (const [q, l] of E) {
    const a = Math.floor(q / 4194304),
      b = q % 4194304,
      A = P[a],
      B = P[b],
      d = sub(B, A),
      L = largo(d);
    if (L < minimo || !l.every((f) => puede(C[f].m))) continue;
    const recto = mas(A, d, 0.5);
    let c = null;
    if (dura.has(q)) {
      const ta = tangente(a, b),
        tb = tangente(b, a);
      if (ta || tb) {
        const u = uni(d),
          Ta = ta || u,
          Tb = tb ? tb.map((v) => -v) : u;
        // Hermite en el medio: (A + B) / 2 + (Ta − Tb) · L / 8.
        c = mas(recto, sub(Ta, Tb), L / 8);
      }
    } else {
      const f = l[0],
        na = N[3 * f + C[f].v.indexOf(a)],
        nb = N[3 * f + C[f].v.indexOf(b)];
      // Sólo donde la chapa dobla parejo: con las normales casi iguales, o torcidas para el mismo lado (una ese), la curva hacía olas en
      // los paneles planos y a lo largo de las molduras.
      const ia = -punto(d, na) / L,
        ib = punto(d, nb) / L;
      if (ia * ib <= 0 || Math.min(Math.abs(ia), Math.abs(ib)) < 0.3 * Math.max(Math.abs(ia), Math.abs(ib)) || punto(na, nb) > 0.988) continue;
      // cúbica PN en el medio: recto − (d·na) na / 8 + (d·nb) nb / 8
      c = mas(mas(recto, na, -punto(d, na) / 8), nb, punto(d, nb) / 8);
    }
    if (!c) continue;
    const s = largo(sub(c, recto));
    if (s < flecha) continue;
    if (s > tope) c = mas(recto, sub(c, recto), tope / s);
    medio.set(q, P.push(c) - 1);
  }
  const C2 = [],
    N2 = [];
  C.forEach((c, f) => {
    const m = [0, 1, 2].map((k) => medio.get(llave(c.v[k], c.v[(k + 1) % 3]))),
      n = [0, 1, 2].map((k) => N[3 * f + k]);
    const V = [
      ...c.v.map((i, k) => ({ i, n: n[k], uv: [c.uv[2 * k], c.uv[2 * k + 1]] })),
      ...[0, 1, 2].map((k) => {
        if (m[k] === undefined) return null;
        const j = (k + 1) % 3;
        // La normal del medio, a la PN: el promedio reflejado contra la cuerda.
        const h = mas(n[k], n[j]),
          e = sub(P[c.v[j]], P[c.v[k]]),
          v = (2 * punto(e, h)) / (punto(e, e) || 1);
        return { i: m[k], n: uni(mas(h, e, -v * 0.5)), uv: [(c.uv[2 * k] + c.uv[2 * j]) / 2, (c.uv[2 * k + 1] + c.uv[2 * j + 1]) / 2] };
      }),
    ];
    const cara = (...q) => {
      C2.push({ v: q.map((k) => V[k].i), uv: q.flatMap((k) => V[k].uv), m: c.m });
      N2.push(...q.map((k) => V[k].n));
    };
    const cuantos = m.filter((x) => x !== undefined).length;
    if (!cuantos) cara(0, 1, 2);
    else if (cuantos === 3) cara(0, 3, 5), cara(3, 1, 4), cara(5, 4, 2), cara(3, 4, 5);
    else if (cuantos === 1) {
      const k = m.findIndex((x) => x !== undefined);
      cara(k, 3 + k, (k + 2) % 3);
      cara(3 + k, (k + 1) % 3, (k + 2) % 3);
    } else {
      // Falta la arista k: el vértice opuesto queda con las dos partidas.
      const k = m.findIndex((x) => x === undefined),
        a = k,
        b = (k + 1) % 3,
        o = (k + 2) % 3;
      cara(3 + b, o, 3 + o);
      const corta = largo(sub(P[V[a].i], P[V[3 + b].i])) < largo(sub(P[V[b].i], P[V[3 + o].i]));
      if (corta) cara(a, b, 3 + b), cara(a, 3 + b, 3 + o);
      else cara(a, b, 3 + o), cara(b, 3 + b, 3 + o);
    }
  });
  return { P, C: C2, N: N2 };
}

function pliegues(C, N) {
  const dura = new Set();
  for (const [q, l] of aristas(C)) {
    const a = Math.floor(q / 4194304),
      b = q % 4194304,
      en = (f, i) => N[3 * f + C[f].v.indexOf(i)];
    if (l.length !== 2 || punto(en(l[0], a), en(l[1], a)) < 0.995 || punto(en(l[0], b), en(l[1], b)) < 0.995) dura.add(q);
  }
  return dura;
}

/**
 * Empareja las normales a lo largo de la chapa lisa: con triángulos largos y mal repartidos, el promedio de las caras sube y baja de un vértice al
 * otro y el reflejo hace zigzag aunque la forma esté bien. Cada normal se acerca a las de sus vecinas (más cuanto más cerca), sin cruzar pliegues
 * ni alejarse más de `tope` grados de la que tenía. No mueve ningún vértice: la rueda y los golpes ven la misma chapa.
 */
export function emparejar(P, C, N, dura, { vueltas = 6, tope = 9, puede = () => true } = {}) {
  // Un nodo por vértice y por normal (en un pliegue hay más de una).
  const nodos = new Map(),
    de = new Int32Array(3 * C.length),
    base = [],
    vecinas = [];
  C.forEach((c, f) => c.v.forEach((i, k) => {
    const n = N[3 * f + k],
      q = i + "|" + n.map((v) => Math.round(v * 500)).join();
    let id = nodos.get(q);
    if (id === undefined) nodos.set(q, (id = base.push(n) - 1)), vecinas.push(new Map());
    de[3 * f + k] = id;
  }));
  C.forEach((c, f) => {
    if (!puede(c.m)) return;
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3,
        a = de[3 * f + k],
        b = de[3 * f + j];
      if (a === b || punto(base[a], base[b]) < 0.8) continue;
      const w = 1 / Math.max(0.02, largo(sub(P[c.v[k]], P[c.v[j]])));
      vecinas[a].set(b, w), vecinas[b].set(a, w);
    }
  });
  // Los de un pliegue o un borde quedan quietos: ahí la normal manda la forma de la arista.
  const quieto = new Uint8Array(base.length);
  C.forEach((c, f) => c.v.forEach((i, k) => {
    for (const j of [c.v[(k + 1) % 3], c.v[(k + 2) % 3]]) if (dura.has(llave(i, j))) quieto[de[3 * f + k]] = 1;
  }));
  const cos = Math.cos((tope * Math.PI) / 180);
  let va = base.slice();
  for (let r = 0; r < vueltas; r++)
    va = va.map((n, i) => {
      if (!vecinas[i].size) return n;
      let s = [0, 0, 0],
        t = 0;
      for (const [j, w] of vecinas[i]) (s = mas(s, va[j], w)), (t += w);
      let q = uni(mas(n, s, (quieto[i] ? 0.35 : 1) / t));
      for (let e = 0; punto(q, base[i]) < cos && e < 12; e++) q = uni(mas(q, base[i], 0.35));
      return q;
    });
  return Array.from(de, (i) => va[i]);
}

/** Todo junto. Devuelve { P, C, N, informe }. */
export function pulir(tris, { pliegue = 38, pases = 2, deja, puede, separa, flecha, tope, minimo, sacar, propias, lado, parejo } = {}) {
  let { P, C, n } = soldar(tris);
  const antes = tris.length,
    o = orientar(P, C, { deja, sacar, lado });
  C = o.C;
  let { N, dura } = normales(P, C, { pliegue, separa });
  if (propias) {
    // Las normales del modelo, si son buenas: del lado de la cara ya orientada.
    C.forEach((c, f) => {
      const u = uni(normalDe(P, c));
      for (let k = 0; k < 3; k++) {
        const q = uni(c.n[k]),
          d = punto(q, u);
        if (Math.abs(d) > 0.2) N[3 * f + k] = d < 0 ? q.map((v) => -v) : q;
      }
    });
    dura = pliegues(C, N);
  }
  const limpio = C.length;
  for (let k = 0; k < pases; k++) {
    ({ P, C, N } = curvar(P, C, N, dura, { puede, flecha, tope: (tope ?? 0.012) / (k + 1), minimo }));
    // Los pliegues, sobre la malla nueva: por las normales de cada lado.
    dura = pliegues(C, N);
  }
  if (parejo) N = emparejar(P, C, N, dura, parejo);
  return { P, C, N, informe: { antes, ...n, vueltas: o.vueltas, escondidas: o.escondidas, piezas: o.piezas, limpio, final: C.length } };
}

/**
 * Juntas de puertas, capó y baúl: cintas finas y oscuras apoyadas en la chapa, para los modelos que no las traen.
 * trazos: [{ de: "lado" | "arriba" | "atras" | "adelante", p: [[a, b], ...], solo, ancho }] en m, con la trompa a +z: de lado [z, y], de arriba
 * [x, z], de atrás o adelante [x, y]; van de los dos lados salvo solo (1 izquierda, -1 derecha). Devuelve los triángulos { p, n }.
 */
export function juntas(P, C, N, trazos, { sirve = () => true } = {}) {
  const EJE = { lado: 0, arriba: 1, atras: 2, adelante: 2 },
    caras = C.map((c, f) => f).filter((f) => sirve(C[f])),
    // Sin los espejos: el ancho de la carrocería, abajo de la cintura.
    ancho = caras.reduce((m, f) => (P[C[f].v[0]][1] < 0.62 ? Math.max(m, Math.abs(P[C[f].v[0]][0])) : m), 0) + 0.005;
  const tris = [];
  for (const t of trazos)
    for (const s of t.solo ? [t.solo] : [1, -1]) {
      const e = EJE[t.de],
        signo = e === 0 ? s : t.de === "atras" ? -1 : 1,
        [i, j] = e === 0 ? [2, 1] : e === 1 ? [0, 2] : [0, 1];
      // Esquinas redondeadas (Chaikin) y un punto cada 2,5 cm.
      let L = t.p.map(([a, b]) => [e === 0 ? a : a * s, b]);
      for (let k = 0; k < 2; k++) {
        const M = [L[0]];
        for (let q = 0; q + 1 < L.length; q++) {
          const [a, b] = [L[q], L[q + 1]],
            l = Math.hypot(a[0] - b[0], a[1] - b[1]),
            r = Math.min(0.25, 0.04 / l);
          if (q) M.push([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]);
          if (q + 2 < L.length) M.push([b[0] + (a[0] - b[0]) * r, b[1] + (a[1] - b[1]) * r]);
        }
        M.push(L.at(-1));
        L = M;
      }
      const puntos = [];
      for (let q = 0; q + 1 < L.length; q++) {
        const n = Math.max(1, Math.ceil(Math.hypot(L[q + 1][0] - L[q][0], L[q + 1][1] - L[q][1]) / 0.025));
        for (let k = q ? 1 : 0; k <= n; k++) puntos.push([L[q][0] + ((L[q + 1][0] - L[q][0]) * k) / n, L[q][1] + ((L[q + 1][1] - L[q][1]) * k) / n]);
      }
      let previo = null;
      const apoyo = puntos.map(([a, b]) => {
        let mejor = null;
        for (const f of caras) {
          const [A, B, D] = C[f].v.map((k) => P[k]),
            area = (B[i] - A[i]) * (D[j] - A[j]) - (B[j] - A[j]) * (D[i] - A[i]);
          if (Math.abs(area) < 1e-10) continue;
          const u = ((a - A[i]) * (D[j] - A[j]) - (b - A[j]) * (D[i] - A[i])) / area,
            v = ((B[i] - A[i]) * (b - A[j]) - (B[j] - A[j]) * (a - A[i])) / area;
          if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
          const h = (A[e] + u * (B[e] - A[e]) + v * (D[e] - A[e])) * signo;
          if ((e === 0 && h > ancho) || (mejor && h <= mejor.h)) continue;
          const n = uni(mas(mas(N[3 * f].map((x) => x * (1 - u - v)), N[3 * f + 1], u), N[3 * f + 2], v));
          mejor = { h, p: mas(mas(A, sub(B, A), u), sub(D, A), v), n, corte: false };
        }
        if (mejor && previo && largo(sub(mejor.p, previo.p)) > 0.09) mejor.corte = true;
        return (previo = mejor);
      });
      const w = (t.ancho || 0.0065) / 2,
        borde = apoyo.map((q, k) => {
          if (!q) return null;
          const a = (apoyo[k - 1] && !q.corte && apoyo[k - 1]) || q,
            b = (apoyo[k + 1] && !apoyo[k + 1].corte && apoyo[k + 1]) || q;
          const x = uni(cruz(q.n, sub(b.p, a.p))),
            c = mas(q.p, q.n, 0.0018);
          return [mas(c, x, w), mas(c, x, -w)];
        });
      for (let k = 1; k < apoyo.length; k++) {
        if (!apoyo[k] || !apoyo[k - 1] || apoyo[k].corte) continue;
        const [a, b] = borde[k - 1],
          [c, d] = borde[k],
          [n, m] = [apoyo[k - 1].n, apoyo[k].n];
        // x = n × avance: a, b, c mira para afuera.
        tris.push({ p: [a, b, c], n: [n, n, m] }, { p: [c, b, d], n: [m, n, m] });
      }
    }
  return tris;
}
