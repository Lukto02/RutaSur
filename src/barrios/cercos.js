// Dónde va la reja del frente de un lote, sin three ni document (cercos.test.js). La dibuja barrio.js.
// Los tramos [t0, t1] de a..d donde open(t) da libre, mirado cada 1,4 m como mucho (el paso del cerco).
export function stretches(a, d, open, step = 1.4) {
  const n = Math.max(1, Math.ceil((d - a) / step)),
    out = [];
  let from = null;
  for (let i = 0; i <= n; i++) {
    const ok = i < n && open(a + ((d - a) * (i + 0.5)) / n);
    if (ok && from === null) from = i;
    if (!ok && from !== null) {
      out.push([a + ((d - a) * from) / n, a + ((d - a) * i) / n]);
      from = null;
    }
  }
  return out;
}
/**
 * Los tramos de reja del lote a..d. `abierto(t)`: no hay calle ni lugar reservado; `contraPared(t)`: la casa llega hasta la línea (o casi);
 * `enEsquina(t)`: ya es la línea de la otra calle. No deja retazos de menos de 3 m entre dos casas ni cierra el triángulo de una ochava.
 */
export function tramosDeReja(a, d, { abierto, contraPared, enEsquina }) {
  return stretches(a, d, (t) => !contraPared(t) && abierto(t), 0.7).filter(([p, q]) => {
    const ochava = (enEsquina(p - 0.8) && contraPared(q + 0.5)) || (enEsquina(q + 0.8) && contraPared(p - 0.5));
    return q - p > (ochava ? 5 : 3);
  });
}
