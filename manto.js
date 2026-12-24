// Manto de pasto y bosque del mapa base sobre el suelo dibujado (sin ortofoto, o hasta que llega).
// world.js lo armaba partiendo cada triángulo sólo si el medio de su lado más largo se apartaba del relieve: en un camino
// cortado en la ladera quedaban paños planos de 17 m que cruzaban por encima de la calzada (hasta 4,6 m en el tramo Río
// Pintos). Acá cada polígono se recorta contra los triángulos de la malla del suelo: es paralelo a lo que se ve.

/** Triángulos de la malla repartidos en celdas, para no recorrerlos todos por cada pedazo. */
export function grillaDeMalla(m, lado = 17) {
  const { position: p, index: ix, normal } = m,
    celdas = new Map();
  for (let k = 0; k < ix.length; k += 3) {
    const a = 3 * ix[k],
      b = 3 * ix[k + 1],
      c = 3 * ix[k + 2];
    // Las paredes del borde de la tesela no llevan manto.
    if (Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])) < 1e-3) continue;
    const key = Math.floor(Math.min(p[a], p[b], p[c]) / lado) * 1e5 + Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / lado);
    const l = celdas.get(key);
    if (l) l.push(a, b, c);
    else celdas.set(key, [a, b, c]);
  }
  return { p, normal, lado, celdas };
}

/**
 * Recorta los triángulos `ids` (earcut) de `ring` ([x, z]…) contra la malla y llama a `emit(a, b, c)` con puntos [x, y, z, k]
 * a `sube` m del suelo dibujado; k es lo empinado (0 llano, 0,5 a 60°), para que el pasto se abra en los cortes. En pasos (yield), para armarlo con pausas.
 */
/**
 * Dónde pasa una calle, el manto va casi pegado al suelo: a 4 cm del asfalto, en una lomita (la calzada son tramos rectos de 6 m) asomaba
 * una lengua de pasto en el medio de la RN 40 (Siete Lagos). Deja en `baja` cuánto se hunde cada vértice de la malla. `segments`: calles por
 * celda de 32 m ("i,j").
 */
export function* hundirEnCalles(grilla, segments, closest) {
  const { p } = grilla,
    baja = (grilla.baja = new Float32Array(p.length / 3));
  let key = NaN,
    lista = null;
  for (let k = 0; k < baja.length; k++) {
    if ((k & 2047) === 2047) yield true;
    const x = p[3 * k],
      z = p[3 * k + 2],
      i = Math.floor(x / 32),
      j = Math.floor(z / 32),
      c = i * 1e5 + j;
    if (c !== key) (key = c), (lista = segments.get(i + "," + j));
    if (lista?.some((r) => !r.bridge && closest(x, z, r).d < r[4] / 2 + 1.5)) baja[k] = 0.1;
  }
}
export function* mantoSteps({ p, normal, lado, celdas, baja }, ring, ids, emit, sube = 0.115) {
  let n = 0;
  for (let k = 0; k < ids.length; k += 3) {
    let [A, B, C] = [ring[ids[k]], ring[ids[k + 1]], ring[ids[k + 2]]];
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-6) continue;
    if (area < 0) [B, C] = [C, B];
    // Los tres bordes como semiplanos: adentro es >= 0.
    const bordes = [[A, B], [B, C], [C, A]].map(([u, v]) => [u[1] - v[1], v[0] - u[0], u[0] * v[1] - v[0] * u[1]]);
    const i0 = Math.floor(Math.min(A[0], B[0], C[0]) / lado) - 1,
      i1 = Math.floor(Math.max(A[0], B[0], C[0]) / lado),
      j0 = Math.floor(Math.min(A[1], B[1], C[1]) / lado) - 1,
      j1 = Math.floor(Math.max(A[1], B[1], C[1]) / lado);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = celdas.get(i * 1e5 + j);
        if (!l) continue;
        for (let t = 0; t < l.length; t += 3) {
          if ((++n & 511) === 0) yield true;
          const u = l[t],
            v = l[t + 1],
            w = l[t + 2];
          // Casi todos quedan enteros adentro o enteros afuera: se resuelven sin armar listas.
          let corta = 0,
            fuera = false;
          for (let e = 0; e < 3 && !fuera; e++) {
            const [a, b, c] = bordes[e],
              du = a * p[u] + b * p[u + 2] + c < 0,
              dv = a * p[v] + b * p[v + 2] + c < 0,
              dw = a * p[w] + b * p[w + 2] + c < 0;
            fuera = du && dv && dw;
            if (du || dv || dw) corta |= 1 << e;
          }
          if (fuera) continue;
          let poli = [u, v, w].map((q) => [p[q], p[q + 1] + sube - (baja ? baja[q / 3] : 0), p[q + 2], normal ? Math.min(0.49, 1 - normal[q + 1]) : 0]);
          for (let e = 0; e < 3; e++) {
            if (!(corta & (1 << e))) continue;
            const [a, b, c] = bordes[e];
            const d = poli.map((v) => a * v[0] + b * v[2] + c);
            const q = [];
            for (let s = 0; s < poli.length; s++) {
              const r = (s + 1) % poli.length;
              if (d[s] >= 0) q.push(poli[s]);
              if (d[s] >= 0 !== d[r] >= 0) {
                const f = d[s] / (d[s] - d[r]);
                q.push(poli[s].map((v, h) => v + (poli[r][h] - v) * f));
              }
            }
            poli = q;
            if (poli.length < 3) break;
          }
          for (let s = 2; s < poli.length; s++) emit(poli[0], poli[s - 1], poli[s]);
        }
      }
  }
}
