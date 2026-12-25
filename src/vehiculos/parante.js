// El forro del parante de adelante. Los modelos traen el parante y el marco de la puerta en chapas sueltas: mirando de adentro, entre una y otra
// pasaba una raya de luz de arriba abajo (Uno), y al pie quedaban retazos en punta (504, Gol, Spazio). Como en un auto de verdad, una tapa entera
// del borde del parabrisas hasta apenas pasada la junta de la puerta. Sale de la chapa y los vidrios del modelo: un auto nuevo no lleva datos.
const PASO = Math.PI / 360; // medio grado

/** Dónde empieza la puerta a la altura y (contorno de aberturas.js), o null. */
export function filo(puerta, y) {
  let z = null;
  if (puerta) for (let i = 0, j = puerta.length - 1; i < puerta.length; j = i++) {
    const [az, ay] = puerta[i], [bz, by] = puerta[j];
    if (ay > y === by > y) continue;
    const q = az + ((bz - az) * (y - ay)) / (by - ay);
    if (z === null || q < z) z = q;
  }
  return z;
}

/** Los triángulos de adelante de un costado (s: -1 izquierda, 1 derecha), con x para afuera: [los números, si es vidrio]. */
export function cerca(g, s, { y0, y1, z1, x0 = 0 }) {
  const p = g.attributes.position.array, rm = g.attributes.rm?.array, T = [];
  for (let t = 0; t < p.length; t += 9) {
    const q = [s * p[t], p[t + 1], p[t + 2], s * p[t + 3], p[t + 4], p[t + 5], s * p[t + 6], p[t + 7], p[t + 8]];
    if (Math.max(q[0], q[3], q[6]) < x0 || Math.min(q[2], q[5], q[8]) > z1 || Math.max(q[1], q[4], q[7]) < y0 || Math.min(q[1], q[4], q[7]) > y1) continue;
    T.push([q, !!rm && rm[(t / 3) * 2] < 0.06]);
  }
  return T;
}

// El corte de la chapa a la altura y, visto desde (0, zc): por cada medio grado, a qué distancia está lo primero de chapa y si hay vidrio.
export function corte(T, y, zc, N) {
  const chapa = new Float32Array(N).fill(9), vidrio = new Float32Array(N).fill(9);
  for (const [q, esV] of T) {
    const C = [];
    for (let i = 0; i < 3; i++) {
      const a = 3 * i, b = 3 * ((i + 1) % 3), da = q[a + 1] - y, db = q[b + 1] - y;
      if (da > 0 === db > 0) continue;
      const k = da / (da - db);
      C.push(q[a] + (q[b] - q[a]) * k, zc - (q[a + 2] + (q[b + 2] - q[a + 2]) * k));
    }
    if (C.length < 4) continue;
    const a0 = Math.atan2(C[0], C[1]), a1 = Math.atan2(C[2], C[3]);
    if (Math.abs(a0 - a1) > 2) continue;
    const D = esV ? vidrio : chapa;
    for (let i = Math.max(0, Math.ceil(Math.min(a0, a1) / PASO)), f = Math.min(N - 1, Math.floor(Math.max(a0, a1) / PASO)); i <= f; i++) {
      const sx = Math.sin(i * PASO), cz = Math.cos(i * PASO), ex = C[2] - C[0], ez = C[3] - C[1], d = sx * ez - cz * ex;
      if (Math.abs(d) < 1e-9) continue;
      const r = (C[0] * ez - C[1] * ex) / d;
      if (r > 0.3 && r < D[i]) D[i] = r;
    }
  }
  return { chapa, vidrio };
}

/** Las filas del forro, de abajo para arriba: cada una, `n + 1` puntos [x, y, z] del parabrisas a la puerta (x para afuera). [] si no se encontró. */
export function parante(g, s, { y0, y1, z, puerta, n = 7, pasa = 0.05, largo = 0.45 }) {
  const N = 200, T = cerca(g, s, { y0, y1, z1: z }), filas = [];
  let ini = null, medio = null;
  // Del medio para arriba y después para abajo: contra el techo y al pie hay otros bordes, y ahí vale el más cercano a la línea que traía.
  const M = Math.round((0.6 * (y1 - y0)) / 0.035), K = Math.floor((y1 - y0) / 0.035), orden = [];
  for (let k = M; k <= K; k++) orden.push(k);
  for (let k = M - 1; k >= 0; k--) orden.push(k);
  let arriba = 0;
  for (const k of orden) {
    if (arriba > 2 && k >= M) continue;
    const y = y0 + k * 0.035;
    if (k === M - 1) ini = medio;
    const { chapa, vidrio } = corte(T, y, z, N), libre = (i) => vidrio[i] < chapa[i] - 0.004 && vidrio[i] < 9;
    let a = -1, hallado = true;
    for (let i = 24; i < 150; i++) {
      // Termina el parabrisas: chapa de acá en más, por tres centímetros o más.
      if (chapa[i] < 9 && !libre(i) && [1, 2, 3, 4, 5].some((q) => libre(i - q) && (q < 2 || chapa[i - 1] === 9)) && !libre(i + 1) && !libre(i + 2) && !libre(i + 3) && (a < 0 || (ini !== null && Math.abs(i - ini) < Math.abs(a - ini)))) a = i;
    }
    if (a < 0 || (ini !== null && Math.abs(a - ini) > 10)) {
      // Ya es el techo: dos filas más con la línea que traía, que la rendija sigue hasta el tapizado (Uno).
      if (k >= M && ini !== null && ++arriba > 2) continue;
      a = ini === null ? -1 : ini;
      hallado = false;
    }
    if (a < 0) continue;
    // Hasta la ventanilla, o hasta apenas pasada la junta de la puerta: con la puerta abierta no queda un colgajo en el hueco. Al pie, el contorno de
    // la puerta puede pasar por delante del parante: ahí, siete centímetros (en el 405 el forro no llegaba al tablero).
    const zf = filo(puerta, y), zDe = (i) => z - (chapa[i] < 9 ? chapa[i] : 9) * Math.cos(i * PASO), tope = zf === null ? z - largo : zf < zDe(a) + 0.02 ? zDe(a) + 0.07 : zf + pasa;
    let b = a, luz = -9;
    for (let i = a + 1; i < N - 1; i++) {
      // Una rendija de menos de tres centímetros entre dos chapas no es la ventanilla: el forro sigue, la tapa y pasa dos centímetros, que el que maneja
      // la mira de costado (Argo).
      if (libre(i) && libre(i + 1)) {
        let j = i + 2;
        while (j < i + 6 && libre(j)) j++;
        if (j === i + 6 || !(chapa[j] < 9) || zDe(j) > (zf === null ? tope : zf + pasa)) break;
        i = j;
        luz = j;
      } else if (chapa[i] === 9) luz = i;
      if (chapa[i] < 9 && zDe(i) > tope && i > luz + 6) break;
      if (chapa[i] < 9) b = i;
    }
    if (b - a < 3) continue;
    ini = a;
    medio ??= a;
    filas.push({ y, a, b, fiel: hallado, chapa, vidrio });
  }
  if (filas.length < 5) return [];
  filas.sort((p, q) => p.y - q.y);
  // Liso como una pieza moldeada: copiando la chapa punto por punto salía abollado. Un borde y una superficie parejos, que no siguen las astillas
  // (cada vuelta pesa menos lo que quedó lejos).
  const ym = (y0 + y1) / 2, u = (y) => (y - ym) / (y1 - y0), fieles = filas.filter((f) => f.fiel).map((f) => [[1, u(f.y), u(f.y) ** 2], f.a]);
  if (fieles.length < 5) return [];
  // (y un poco sobre el vidrio, como la tapa de verdad, si la chapa del modelo asoma en dientes para ese lado: Duster)
  const linea = ajusta(fieles, 2), dientes = fieles.map(([q, a]) => linea(q) - a).sort((p, q) => p - q), tapa = Math.min(4, Math.max(0, dientes[Math.floor(0.92 * (dientes.length - 1))]) + 0.5),
    borde = (y) => linea([1, u(y), u(y) ** 2]) - tapa;
  {
    const b = filas.map((f) => f.b); // una fila suelta con un hueco o una astilla no cuenta
    filas.forEach((f, j) => { const l = b.slice(Math.max(0, j - 2), j + 3).sort((p, q) => p - q); f.b = l[l.length >> 1]; });
  }
  for (let v = 0; v < 3; v++) {
    const b = filas.map((f) => f.b);
    filas.forEach((f, j) => { f.b = (b[Math.max(0, j - 1)] + 2 * b[j] + b[Math.min(b.length - 1, j + 1)]) / 4; });
  }
  for (const f of filas) f.a = Math.min(f.b - 3, borde(f.y));
  return forra(filas, { u, z, n });
}

// La tapa en sí: una superficie pareja apoyada en la chapa de cada fila entre f.a y f.b (en medios grados desde z). Con f.k, la columna nk cae ahí.
function forra(filas, { u, z, n, medio = 1.1, nk = 0 }) {
  const base = (y, i) => { const w = i * PASO - medio; return [1, u(y), u(y) ** 2, w, w * w, u(y) * w]; }, M_ = [];
  for (const f of filas) {
    for (let i = Math.ceil(f.a); i <= f.b; i++) if (f.chapa[i] < 9) M_.push([base(f.y, i), f.chapa[i]]);
  }
  if (M_.length < 30) return [];
  const r = ajusta(M_, 0.012), sobra = M_.map(([q, d]) => r(q) - d).sort((p, q) => p - q),
    aire = 0.006 + Math.min(0.03, Math.max(0, sobra[Math.floor(sobra.length * 0.95)]));
  // Donde la chapa entra más que el forro, el forro se hunde con ella; de a poco, para que no quede una arruga.
  const en = (f, k) => (!nk ? f.a + ((f.b - f.a) * k) / n : k <= nk ? f.a + ((f.k - f.a) * k) / nk : f.k + ((f.b - f.k) * (k - nk)) / (n - nk));
  let hunde = filas.map((f) => Array.from({ length: n + 1 }, (_, k) => {
    const i = en(f, k), hay = Math.min(...[-1, 0, 1, 2].map((e) => Math.floor(i) + e).flatMap((q) => [f.chapa[q], f.vidrio[q]])); // (el vidrio también: el borde lo pisa)
    return hay < 9 ? Math.max(0, r(base(f.y, i)) - aire - hay + 0.006) : 0;
  }));
  const vecinos = (V, h, w, junta) => V.map((q, j) => q.map((_, k) => {
    const l = [];
    for (let a = Math.max(0, j - h); a <= Math.min(V.length - 1, j + h); a++) for (let b = Math.max(0, k - w); b <= Math.min(n, k + w); b++) l.push(V[a][b]);
    return junta(l);
  }));
  hunde = vecinos(vecinos(hunde, 2, 2, (l) => Math.max(...l)), 2, 2, (l) => l.reduce((a, b) => a + b, 0) / l.length);
  return filas.map((f, j) => Array.from({ length: n + 1 }, (_, k) => {
    const i = en(f, k), d = r(base(f.y, i)) - aire - hunde[j][k];
    return [d * Math.sin(i * PASO), f.y, z - d * Math.cos(i * PASO)];
  }));
}

/** El parante de atrás, de la luneta a la última ventanilla: el de adelante dado vuelta. Tapa la junta de la puerta de atrás y la del portón.
 * Termina cinco centímetros antes de y1: ahí ya empieza el tapizado del techo, y la punta le quedaba encima (Renault 12). */
export function trasero(g, s, { y0, y1, z }) {
  const p = g.attributes.position.array.slice();
  for (let i = 2; i < p.length; i += 3) p[i] = -p[i];
  return parante({ attributes: { position: { array: p }, rm: g.attributes.rm } }, s, { y0, y1: y1 - 0.05, z: -z, puerta: null, largo: -0.1 }).map((f) => f.map(([x, y, w]) => [x, y, -w]).reverse());
}

/** El parante del medio, tapizado: entre la puerta y la carrocería el modelo deja una rendija de arriba abajo (Uno, Argo, Gol) y el canto del marco viene
 * en dientes (Corolla). Una sola superficie en dos partes, porque una se abre con la puerta: { puerta, fijo }, filas como las de `parante` ([] si no se encontró). */
export function medio(g, s, { puerta, y0, y1, n = 8, nk = 3 }) {
  const nada = { puerta: [], fijo: [] }, junta = (y) => { let q = null; for (let i = 0, j = puerta.length - 1; i < puerta.length; j = i++) { const [az, ay] = puerta[i], [bz, by] = puerta[j]; if (ay > y !== by > y) q = Math.max(q ?? -9, az + ((bz - az) * (y - ay)) / (by - ay)); } return q; },
    zs = [0.1, 0.3, 0.5, 0.7].map((k) => junta(y0 + k * (y1 - y0)));
  if (zs.includes(null)) return nada;
  const z = zs.reduce((a, b) => a + b) / 4 + 0.25, N = 250, T = cerca(g, s, { y0, y1, z1: z + 0.5, x0: 0.3 }).filter(([q]) => Math.max(q[2], q[5], q[8]) > z - 0.8), filas = [], u = (y) => (y - (y0 + y1) / 2) / (y1 - y0);
  for (let y = y0; y <= y1; y += 0.035) {
    const zf = junta(y), { chapa, vidrio } = corte(T, y, z, N), zDe = (i) => z - chapa[i] * Math.cos(i * PASO), libre = (i) => vidrio[i] < 9 && vidrio[i] < chapa[i] - 0.004;
    let k = -1;
    for (let i = 60; i < N - 5; i++) if (chapa[i] < 9 && (k < 0 || Math.abs(zDe(i) - zf) < Math.abs(zDe(k) - zf))) k = i;
    if (zf === null || k < 0 || Math.abs(zDe(k) - zf) > 0.05) continue;
    // Hasta la ventanilla de cada lado (una rendija angosta no lo es), o null: por abajo del vidrio la chapa sigue de largo.
    const hasta = (d) => { let e = k, vacio = 0; for (let i = k + d; i > 40 && i < N && Math.abs(i - k) < 50; i += d) { if (chapa[i] < 9 && !libre(i)) (e = i), (vacio = 0); else if (++vacio > 5) return e; } return null; };
    filas.push({ y, k, a: hasta(-1), b: hasta(1), chapa, vidrio });
  }
  // Los cantos, derechos y con los dientes del modelo tapados. Donde no se vio la ventanilla, lo de la última fila que sí.
  const canto = (que, lado) => {
    const V = filas.filter((f) => f[que] !== null);
    if (V.length < 5) return null;
    const M = V.map((f) => [[1, u(f.y), u(f.y) ** 2], f[que]]), r = ajusta(M, 1.5), d = M.map(([q, v]) => lado * (v - r(q))).sort((a, b) => a - b), t = lado * Math.min(6, Math.max(0, d.at(-1) + 0.5));
    return (y) => { const w = u(Math.min(V.at(-1).y, Math.max(V[0].y, y))); return r([1, w, w * w]) + t; };
  }, A = canto("a", -1), B = canto("b", 1), K = canto("k", 0);
  if (!A || !B || !K) return nada;
  for (const f of filas) (f.a = Math.min(A(f.y), K(f.y) - 3)), (f.b = Math.max(B(f.y), f.a + 6)), (f.k = Math.min(f.b - 3, Math.max(f.a + 2, K(f.y))));
  const F = forra(filas, { u, z, n, nk, medio: 1.4 });
  return { puerta: F.map((f) => f.slice(0, nk + 1)), fijo: F.map((f) => f.slice(nk)) };
}

/** El burlete de arriba de la puerta: una cinta pegada a la chapa que tapa la junta con el techo, por donde entraba una raya de luz (Uno). Filas de
 * adelante para atrás, cada una de [x, y, z] de adentro para afuera, con x para afuera; [] si el auto no la necesita. forro: las filas del parante, donde
 * termina la cinta: siguiendo de largo, la punta se doblaba encima como un colgajo (Argo, Gol, Corolla). */
export function burlete(g, s, { puerta, y0, y1, n = 4, ancho = 0.03, forro = [] }) {
  const N = 180, zs = puerta.map((q) => q[0]), p = g.attributes.position.array, rm = g.attributes.rm?.array, T = [], filas = [];
  // El mismo corte de los parantes, acostado: a lo ancho del auto en vez de a lo alto.
  for (let t = 0; t < p.length; t += 9) {
    if (Math.max(p[t + 1], p[t + 4], p[t + 7]) < y0 || Math.max(s * p[t], s * p[t + 3], s * p[t + 6]) < 0.2) continue;
    T.push([[0, 3, 6].flatMap((k) => [s * p[t + k], p[t + k + 2], -p[t + k + 1]]), !!rm && rm[(t / 3) * 2] < 0.06]);
  }
  for (let z = Math.min(...zs) + 0.02; z < Math.max(...zs) - 0.015; z += 0.04) {
    let alto = -9;
    for (let i = 0, j = puerta.length - 1; i < puerta.length; j = i++) {
      const [az, ay] = puerta[i], [bz, by] = puerta[j];
      if (az > z !== bz > z) alto = Math.max(alto, ay + ((by - ay) * (z - az)) / (bz - az));
    }
    if (alto < y1 - 0.2) continue;
    const { chapa, vidrio } = corte(T, z, -y0, N);
    // Dónde cae la junta, y de ahí tres centímetros para adentro y casi cinco para afuera, sin pisar el vidrio: el que maneja la mira muy de costado.
    let c = -1;
    for (let i = 20; i < N; i++) if (chapa[i] < 9 && y0 + chapa[i] * Math.cos(i * PASO) < alto) { c = i; break; }
    if (c < 0) continue;
    const cerca_ = (i) => { let d = 9; for (let k = -3; k <= 3; k++) d = Math.min(d, chapa[i + k] ?? 9); return d; }, d0 = cerca_(c), paso = ancho / d0 / PASO;
    if (d0 > 8) continue;
    let b = c;
    while (b < c + 1.6 * paso && b < N - 1 && !(vidrio[b + 1] < chapa[b + 1])) b++;
    // Si justo ahí sigue una rendija entre dos chapas, dos centímetros más allá (Argo).
    for (let i = b; i < b + 6 && i < N - 6; i++) if (!(chapa[i] < 9) && [1, 2, 3, 4, 5].some((q) => chapa[i + q] < 9)) { b = i + 3; break; }
    const d = Array.from({ length: n + 1 }, (_, k) => cerca_(Math.round(c - paso + ((b - c + paso) * k) / n)));
    // Un hueco del modelo: con lo de al lado.
    for (let k = n - 1; k >= 0; k--) if (d[k] > 8) d[k] = d[k + 1];
    for (let k = 1; k <= n; k++) if (d[k] > 8) d[k] = d[k - 1];
    filas.push({ z, a: c - paso, b, d });
  }
  if (filas.length < 4) return [];
  // (en las puntas, menos vecinas: con las de un solo lado la primera fila repetía la segunda y la cinta terminaba en un bollo)
  const parejo = (f, j) => { const h = Math.min(2, j, filas.length - 1 - j), l = filas.slice(j - h, j + h + 1).map(f).sort((a, b) => a - b); return l[l.length >> 1] ?? NaN; };
  // Lo más metido entre sus vecinas, y de ahí el promedio, a lo largo y a lo ancho: siguiendo la chapa fila por fila salía arrugada (Gol).
  const de = (V, j, k, f) => { const l = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (V[j + a]?.[k + b] !== undefined && V[j - a] && (a || !b || V[j][k - b] !== undefined)) l.push(V[j + a][k + b]); return f(l); };
  let D = filas.map((f, j) => f.d.map((_, k) => { const m = parejo((q) => q.d[k], j); return Math.min(m, Math.max(f.d[k], m - 0.015)); }));
  const chapa0 = D, Y = filas.map((f, j) => [parejo((q) => q.a, j), parejo((q) => q.b, j)]);
  for (const f of [(l) => Math.min(...l), (l) => l.reduce((a, b) => a + b, 0) / l.length, (l) => l.reduce((a, b) => a + b, 0) / l.length]) D = D.map((q, j) => q.map((_, k) => de(D, j, k, f)));
  const F = filas.map((f, j) => Array.from({ length: n + 1 }, (_, k) => {
    const [a, b] = [0, 1].map((e) => de(Y.map((q) => [q[e]]), j, 0, (l) => l.reduce((x, y) => x + y, 0) / l.length)), i = a + ((b - a) * k) / n, r = Math.min(D[j][k], chapa0[j][k]) - 0.006;
    return [r * Math.sin(i * PASO), y0 + r * Math.cos(i * PASO), f.z];
  }));
  if (!F.flat(2).every(Number.isFinite)) return [];
  // Hasta el canto del forro que da a la puerta, y dos centímetros por debajo.
  const canto = (y) => { let i = 1; while (i < forro.length - 1 && forro[i][0][1] < y) i++; const a = forro[i - 1].at(-1), b = forro[i].at(-1); return a[2] + ((b[2] - a[2]) * (y - a[1])) / (b[1] - a[1]); };
  // Atrás, donde el contorno ya baja por el parante del medio, termina: la punta caía sobre la ventanilla (504, Duster).
  for (let k = Math.max(6, F.length >> 1); k < F.length; k++) if (F[k][n][1] < F[k - 2][n][1] - 0.016) { F.length = k; break; }
  let j = 0;
  if (forro.length > 1) while (j < F.length - 4 && F[j][n >> 1][1] < forro.at(-1)[0][1] + 0.01 && F[j][n >> 1][2] < canto(F[j][n >> 1][1]) - 0.02) j++;
  // La punta se afina contra la ventanilla: a todo el ancho, la esquina de adentro quedaba colgando sobre el parabrisas (Argo, 208).
  return F.slice(j).map((f, i) => (!j || i > 2 ? f : f.map((q, k) => q.map((v, e) => f[n][e] + (v - f[n][e]) * (k === n ? 1 : (i + 0.6) / 3.6)))));
}

/** El zócalo del parabrisas: la banda de chapa entre el tablero y donde empieza el vidrio, que de adentro quedaba clara (y el torpedo asomaba por las
 * puntas como una lengua negra). Filas de abajo para arriba, cada una de izquierda a derecha: [x, y, z]. */
export function zocalo(g, { y0, z, alto = 0.27, n = 4 }) {
  const D = 0.01, NY = Math.round(alto / D), lados = [-1, 1].map((s) => {
    const T = cerca(g, s, { y0: y0 - 0.01, y1: y0 + alto + 0.01, z1: z, x0: -0.05 }), C = Array.from({ length: NY + 1 }, (_, j) => corte(T, y0 + j * D, z, 130)), F = [];
    for (let i = 1; i < 120; i++) {
      // Hasta dónde hay chapa delante del vidrio (o un hueco del modelo, que también se tapa), subiendo sin cortarse.
      let j = 0;
      while (j <= NY && C[j].chapa[i] === 9 && C[j].vidrio[i] === 9) j++;
      const j0 = j;
      let falta = 0, tope = -1;
      for (; j <= NY && falta < 2; j++) if (C[j].chapa[i] <= C[j].vidrio[i] + 0.004) (tope = j), (falta = 0); else falta++;
      // Donde la banda sube (o baja) de golpe ya es el parante.
      const medio = F.map((f) => f.tope).sort((a, b) => a - b)[F.length >> 1] ?? NY, viene = F.at(-3)?.tope ?? tope;
      if (tope >= NY - 1 || (i > 30 && (tope > medio + 5 || tope < viene - 5))) break;
      F.push({ i, tope, d: Array.from({ length: n + 1 }, (_, k) => { const q = Math.max(j0, Math.round((k / n) * Math.max(0, tope))); return Math.min(C[q]?.chapa[i] ?? 9, C[q]?.chapa[i + 1] ?? 9); }) });
    }
    F.C = C;
    return F;
  });
  const filas = Array.from({ length: n + 1 }, () => []), M = [];
  for (const F of lados) {
    if (F.length < 12 || F.filter((f) => f.tope > 0).length < F.length / 2) return [];
    // Parejo a lo ancho: lo del medio entre sus vecinos, y después el promedio. Donde no hay chapa, lo de al lado.
    const parejo = (V, malo) => {
      const m = V.map((_, i) => { const q = V.slice(Math.max(0, i - 5), i + 6).filter((v) => !malo(v)).sort((a, b) => a - b); return q.length ? q[q.length >> 1] : NaN; });
      for (let i = 1; i < m.length; i++) if (!(m[i] > 0)) m[i] = m[i - 1];
      for (let i = m.length - 2; i >= 0; i--) if (!(m[i] > 0)) m[i] = m[i + 1];
      return m.map((_, i) => { const q = m.slice(Math.max(0, i - 3), i + 4); return q.reduce((a, b) => a + b, 0) / q.length; });
    }, liso = parejo(F.map((f) => f.tope), (v) => v < 0),
      // Lo que la chapa asoma por arriba del promedio, tapado también (hasta dos centímetros).
      asoma = F.map((f, i) => f.tope - liso[i]).sort((a, b) => a - b), tope = liso.map((v) => v + Math.min(2, Math.max(0, asoma[Math.floor(0.95 * (asoma.length - 1))]) + 0.3)), d = Array.from({ length: n + 1 }, (_, k) => {
      // Lo más metido de alrededor: con el promedio solo, la banda cruzaba la chapa y salía dentada.
      const V = F.map((f) => f.d[k]);
      return parejo(V.map((_, i) => Math.min(...V.slice(Math.max(0, i - 4), i + 5))), (v) => v > 8);
    });
    M.push({ tope, d });
  }
  // Los dos lados iguales: lo que un lado del modelo trae recortado (una chapita de menos) hacía un escalón en el medio (Duster, Corolla).
  for (let i = 0; i < Math.min(M[0].tope.length, M[1].tope.length); i++) {
    M[0].tope[i] = M[1].tope[i] = Math.max(M[0].tope[i], M[1].tope[i]);
    for (let k = 0; k <= n; k++) M[0].d[k][i] = M[1].d[k][i] = Math.min(M[0].d[k][i], M[1].d[k][i]);
  }
  for (const [l, F] of lados.entries()) {
    const { tope, d } = M[l];
    // Llega justo hasta el forro del parante, con lo último que traía.
    const cual = F.map((_, i) => i).filter((i) => i % 4 === 0), todo = [...cual.map((i) => [F[i].i, i]), [F.at(-1).i + 2, F.length - 1]];
    if (l === 0) todo.reverse();
    for (const [i, q] of todo) for (let k = n, r = 9; k >= 0; k--) {
      // Cae a plomo del borde del vidrio: siguiendo la chapa para abajo salía por arriba del capó (Uno) o se metía abajo de la rejilla, y en el medio
      // quedaba una lengua clara (Renault 9). Y detrás del vidrio, que donde la banda sube un poco más que la chapa ya viene para adentro.
      const w = Math.ceil((k / n) * tope[q]) + 1;
      r = Math.min(r, Math.min(d[k][q], ...[-1, 0, 1].map((e) => F.C[Math.min(NY, w)].vidrio[Math.round(i) + e] ?? 9)) - 0.007);
      filas[k].push([(l ? 1 : -1) * r * Math.sin(i * PASO), y0 + (k / n) * tope[q] * D + 0.002, z - r * Math.cos(i * PASO)]);
    }
  }
  return filas;
}

// Cuadrados mínimos que no se dejan llevar por los sueltos: M, filas de [términos, valor]; tol, desde qué error pesa menos.
function ajusta(M, tol) {
  const n = M[0]?.[0].length || 1;
  let c = null;
  const f = (q) => q.reduce((s, v, i) => s + v * c[i], 0);
  for (let v = 0; v < 6; v++) {
    const A = Array.from({ length: n }, () => new Float64Array(n + 1));
    for (const [q, d] of M) {
      const p = c ? 1 / (1 + ((f(q) - d) / tol) ** 2) : 1;
      for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += p * q[i] * q[j]; A[i][n] += p * q[i] * d; }
    }
    for (let i = 0; i < n; i++) A[i][i] += 1e-6 * M.length;
    for (let i = 0; i < n; i++) {
      for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[i][i])) [A[i], A[k]] = [A[k], A[i]];
      for (let k = 0; k < n; k++) if (k !== i) { const m = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; }
    }
    c = A.map((q, i) => q[n] / q[i]);
  }
  return f;
}
