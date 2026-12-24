// Rotondas: en OSM una rotonda es un anillo cerrado de mano única (junction=roundabout). El mapa
// base no trae esa etiqueta, así que se reconoce por la forma: un camino cerrado de mano única con
// 8 vértices o más, casi redondo (cociente isoperimétrico 4πA/P² ≥ 0,85; un cuadrado da 0,785) y de
// 9 a 120 m de diámetro sobre la línea del centro. Las manzanas que se recorren en una sola mano
// tienen 4 a 6 vértices y salen cuadradas; los estacionamientos son de servicio y no entran.
// El mapa base no siempre marca la rotonda como de mano única (la de Córdoba de cenital co_r1 viene
// como "secondary" a secas): un anillo cerrado sin mano también vale si es muy redondo (≥ 0,9, con 10
// vértices o más). Una calle cerrada y redonda de doble mano también rodea una isleta.
// Devuelve { x, z, R } (centro y radio medio de la línea del centro, en metros) o null.
export function roundaboutOf(props, path) {
  if (!/^(motorway|trunk|primary|secondary|tertiary|minor)$/.test(props.class)) return null;
  if (!props.oneway && (!path || path.length < 11)) return null;
  if (!path || path.length < 9) return null;
  const [ax, az] = path[0],
    [bx, bz] = path.at(-1);
  if (Math.hypot(ax - bx, az - bz) > 0.5) return null;
  let A = 0,
    P = 0,
    cx = 0,
    cz = 0;
  for (let k = 1; k < path.length; k++) {
    const [x0, z0] = path[k - 1],
      [x1, z1] = path[k],
      c = x0 * z1 - x1 * z0;
    A += c;
    cx += (x0 + x1) * c;
    cz += (z0 + z1) * c;
    P += Math.hypot(x1 - x0, z1 - z0);
  }
  if (Math.abs(A) < 1e-6) return null;
  cx /= 3 * A;
  cz /= 3 * A;
  A = Math.abs(A) / 2;
  const q = (4 * Math.PI * A) / (P * P),
    d = P / Math.PI;
  if (q < (props.oneway ? 0.85 : 0.9) || d < 9 || d > 120) return null;
  let R = 0;
  for (let k = 1; k < path.length; k++) R += Math.hypot(path[k][0] - cx, path[k][1] - cz);
  return { x: cx, z: cz, R: R / (path.length - 1) };
}

// Rotondas partidas en varios caminos (en OSM cada tramo del anillo con otro nombre, o un tramo con
// otra superficie, es otro camino: la rotonda de Córdoba de cenital co_r1). paths es una lista de
// { props, pts } de mano única con los puntos en el sentido de marcha. Se encadena cada camino con
// el que sale de su último punto doblando hacia el mismo lado que viene doblando él (las salidas
// abren hacia afuera, al revés) y con el menor giro; si la cadena vuelve al primer punto en 12
// caminos o menos, se prueba la forma con roundaboutOf. Devuelve [{ x, z, R, members }] con los
// índices de los caminos del anillo.
export function findRoundabouts(paths) {
  const key = ([x, z]) => Math.round(x * 4) + "," + Math.round(z * 4);
  const starts = new Map();
  paths.forEach((p, i) => {
    if (p.pts.length < 2) return;
    const k = key(p.pts[0]);
    if (!starts.has(k)) starts.set(k, []);
    starts.get(k).push(i);
  });
  const heading = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // Cuánto dobla un camino (suma de los giros en sus vértices).
  const bend = (pts) => {
    let sum = 0;
    for (let k = 2; k < pts.length; k++) sum += wrap(heading(pts[k - 1], pts[k]) - heading(pts[k - 2], pts[k - 1]));
    return sum;
  };
  const used = new Set(),
    out = [];
  paths.forEach((p, first) => {
    if (used.has(first) || p.pts.length < 2) return;
    const single = roundaboutOf(p.props, p.pts);
    if (single) {
      used.add(first);
      out.push({ ...single, members: [first] });
      return;
    }
    const chain = [first],
      pts = [...p.pts];
    let length = 0;
    for (let k = 1; k < pts.length; k++) length += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    while (chain.length <= 12 && length < 380) {
      if (chain.length > 1 && key(pts.at(-1)) === key(pts[0])) {
        const ring = roundaboutOf(p.props, pts);
        if (ring) {
          for (const i of chain) used.add(i);
          out.push({ ...ring, members: chain });
        }
        return;
      }
      const side = Math.sign(bend(pts)),
        h0 = heading(pts.at(-2), pts.at(-1));
      let best = -1,
        bestTurn = Infinity;
      for (const i of starts.get(key(pts.at(-1))) || []) {
        if (used.has(i) || (chain.includes(i) && i !== first)) continue;
        const q = paths[i].pts,
          turn = wrap(heading(q[0], q[1]) - h0);
        if (Math.abs(turn) > 1.05 || (side && turn * side < -0.05)) continue;
        if (Math.abs(turn) < bestTurn) {
          bestTurn = Math.abs(turn);
          best = i;
        }
      }
      if (best < 0 || best === first) return;
      chain.push(best);
      const q = paths[best].pts;
      for (let k = 1; k < q.length; k++) {
        length += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]);
        pts.push(q[k]);
      }
    }
  });
  return out;
}
