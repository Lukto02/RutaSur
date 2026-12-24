// Altura de GlobalBuildingAtlas pasada a la de una casa de 1 o 2 plantas. GBA estima la altura
// desde imágenes satelitales y a las casas de una planta les da 5 a 7 m (la mitad de los
// edificios del centro de Escobar quedaban de dos plantas con la cuenta de 3,4 m por piso; en la
// foto, el local de una planta de la calle de b1f salía de dos). Por debajo de 6,2 m es una planta
// (3 a 4,2 m), hasta 9,4 m dos (6 a 7,4 m) y de ahí para arriba se deja lo de GBA.
export function gbaHeight(h, cut = 6.2) {
  if (!(h > 0)) return 3.4;
  if (h < cut) return Math.min(4.2, Math.max(3, 3.4 + (h - 4.5) * 0.3));
  if (h < 9.4) return Math.min(7.4, Math.max(6, h - 1));
  return h;
}

/**
 * El corte entre una y dos plantas de una tesela, con las alturas crudas de sus casas (40 a 400 m²). GBA no da el mismo
 * cero en todos lados: la mitad de las casas mide menos de 5,0 m en Escobar y de 6,5 en San Isidro, y con el corte fijo de
 * 6,2 ahí salían dos de cada tres de dos plantas. Contra OSM, las de una planta de San Isidro miden 6,5 en la mediana
 * y las de dos 6,8: casa por casa no se distinguen, sólo se puede cuidar la proporción. En un barrio bajo (menos del 8 %
 * de 9,4 m o más) el corte sube hasta dejar al 60 % de una planta, a lo sumo a 7,2 m; nunca baja de 6,2.
 */
export function houseCut(raws) {
  if (raws.length < 300) return 6.2;
  const a = [...raws].sort((p, q) => p - q);
  if (a[Math.floor(a.length * 0.92)] >= 9.4) return 6.2;
  return Math.max(6.2, Math.min(7.2, a[Math.floor(a.length * 0.6)]));
}

/**
 * Curva de altura GBA → real de la tesela, por tramos, con los edificios de OSM con altura. La razón
 * sola (una para todos) no alcanza: en Córdoba (co1, 238 pares, razón 2,05) los de 9 a 12 m de GBA
 * miden 11 a 13 en OSM (tres o cuatro pisos) y con ×2 salían de 19 a 25; los de 13 a 18 miden 33
 * a 48 y salían de 27 a 37. Quedaba un hueco sin edificios de 12 a 18 m. Por tramos de 2 m de GBA
 * con 5 pares o más, la mediana de OSM, achicada hacia GBA × k si hay pocos y siempre creciente; fuera
 * de los tramos medidos, GBA × k. Sin el dato crudo (`raw`), también GBA × k.
 */
export function heightCurve(pairs, k) {
  const bins = new Map();
  for (const [raw, real] of pairs) {
    const b = Math.floor((raw - 9.4) / 2);
    if (!bins.has(b)) bins.set(b, []);
    bins.get(b).push(real);
  }
  const knots = [];
  for (const [b, list] of [...bins].sort((p, q) => p[0] - q[0])) {
    if (list.length < 5) continue;
    list.sort((p, q) => p - q);
    const at = 9.4 + 2 * b + 1,
      w = list.length / (list.length + 8),
      v = w * list[list.length >> 1] + (1 - w) * at * k;
    knots.push([at, Math.max(v, knots.length ? knots[knots.length - 1][1] : 0)]);
  }
  return (raw, h) => {
    if (!(raw > 0) || !knots.length) return h * k;
    if (raw <= knots[0][0]) {
      // Del primero de 9,4 m (tres pisos, 9,4 + 0,4) al primer tramo medido.
      const [x, y] = knots[0];
      return Math.max(9.4, 9.4 + ((y - 9.4) * (raw - 9.4)) / Math.max(0.5, x - 9.4));
    }
    for (let i = 1; i < knots.length; i++)
      if (raw <= knots[i][0]) {
        const [x0, y0] = knots[i - 1],
          [x1, y1] = knots[i];
        return y0 + ((y1 - y0) * (raw - x0)) / (x1 - x0);
      }
    const [x, y] = knots[knots.length - 1];
    return Math.max(y, y + (raw - x) * k);
  };
}

/**
 * Lo mismo para los de 7 a 9,4 m de GBA, que gbaHeight deja de una o dos plantas: por tramo de 1 m con
 * 20 pares o más, la mediana de OSM, achicada hacia lo de gbaHeight (n / (n + 20)). Los etiquetados son
 * sobre todo los del centro, y hacen falta muchos para pisar la regla de las casas.
 */
export function lowCurve(pairs) {
  const bins = [[], [], []];
  for (const [raw, real] of pairs) bins[Math.min(2, Math.floor(raw - 7))].push(real);
  const at = bins.map((list, b) => {
    if (list.length < 20) return null;
    list.sort((p, q) => p - q);
    const w = list.length / (list.length + 20),
      base = gbaHeight(7.5 + b);
    return w * list[list.length >> 1] + (1 - w) * base;
  });
  return (raw, h) => {
    const v = at[Math.min(2, Math.floor(raw - 7))];
    return v == null ? h : v;
  };
}

