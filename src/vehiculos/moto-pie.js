// El pie izquierdo del motociclista: con la moto parada baja al piso y al salir vuelve al pedalín. Los pilotos vienen sentados en una pose
// fija, así que lo que se guarda por vértice es cuánto se corre cada punto de la pierna entre las dos poses. Va en `eje`, que para lo que no
// es rueda estaba libre (eje.w = PIE), y cuánto bajó, en la fracción de brake.w (fleet.js): ni un atributo más.
export const PIE = 1.25;
const { hypot, min, max, sqrt } = Math;
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  largo = (a) => hypot(...a),
  unidad = (a) => suma([0, 0, 0], a, 1 / (largo(a) || 1)),
  cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  suave = (x) => ((x = min(1, max(0, x))), x * x * (3 - 2 * x));
/** La rodilla para llegar de la cadera H al tobillo T con huesos a y b, doblada hacia `hacia`. */
export function rodilla(H, T, a, b, hacia) {
  const d = resta(T, H),
    D = min(largo(d), (a + b) * 0.999),
    u = unidad(d),
    k = (a * a - b * b + D * D) / (2 * D),
    n = unidad(suma(hacia, u, -punto(hacia, u)));
  return suma(suma(H, u, k), n, sqrt(max(0, a * a - k * k)));
}
// Gira v lo mínimo que lleva la dirección a a la b.
function lleva(v, a, b) {
  const n = cruz(a, b),
    c = punto(a, b),
    m = cruz(n, v);
  return suma(suma(suma([0, 0, 0], v, c), m), n, punto(n, v) / (1 + c));
}
/**
 * Lo que se corre cada vértice de la pierna izquierda (+x, la trompa a +z) para apoyar el pie. p: posiciones; parte(i): "pantalon", "bota" o
 * null; cadera: [z, y] del asiento. Devuelve [dx, dy, dz] por vértice, en cero lo que no es de esa pierna, o null si no encuentra la pierna.
 */
export function bajarPie(p, parte, cadera) {
  const n = p.length / 3,
    V = (i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]],
    piernas = [],
    botas = [];
  // Las piernas vienen juntas y las mallas se cruzan en el medio: por el signo de x entraban pedazos de la otra. Se separan por lo que está
  // unido: cada bota es una pieza, y el pantalón, de medio muslo para adelante, son dos.
  const papa = new Map(),
    clave = (i) => Math.round(p[3 * i] * 2000) + "," + Math.round(p[3 * i + 1] * 2000) + "," + Math.round(p[3 * i + 2] * 2000),
    raiz = (k) => {
      while (papa.get(k) !== k) papa.set(k, papa.get(papa.get(k))), (k = papa.get(k));
      return k;
    },
    corte = cadera[0] + 0.15,
    suelto = (i, q) => q === "bota" || (q === "pantalon" && p[3 * i + 2] > corte);
  const claves = [];
  let bajo = 1e9,
    sobre = -1e9;
  for (let i = 0; i < n; i++) {
    const q = parte(i);
    if (q === "bota") (bajo = min(bajo, p[3 * i])), (sobre = max(sobre, p[3 * i]));
    if (!suelto(i, q)) continue;
    const k = (claves[i] = q + clave(i));
    if (!papa.has(k)) papa.set(k, k);
  }
  for (let i = 0; i + 2 < n; i += 3)
    for (const [a, b] of [[i, i + 1], [i + 1, i + 2], [i, i + 2]]) if (claves[a] && claves[b]) papa.set(raiz(claves[a]), raiz(claves[b]));
  const medio = (bajo + sobre) / 2,
    xs = new Map();
  for (let i = 0; i < n; i++) {
    if (!claves[i]) continue;
    const k = raiz(claves[i]),
      e = xs.get(k) || xs.set(k, [0, 0]).get(k);
    e[0] += p[3 * i];
    e[1]++;
  }
  const deEste = (i) => {
    if (!claves[i]) return p[3 * i] > medio;
    const e = xs.get(raiz(claves[i]));
    return e[0] / e[1] > medio;
  };
  for (let i = 0; i < n; i++) {
    const q = parte(i);
    if ((q !== "bota" && q !== "pantalon") || !deEste(i)) continue;
    q === "bota" ? botas.push(i) : piernas.push(i);
  }
  if (piernas.length < 30 || botas.length < 12) return null;
  const media = (l) => l.reduce((s, i) => suma(s, V(i), 1 / l.length), [0, 0, 0]),
    punta = max(...piernas.map((i) => p[3 * i + 2])),
    K0 = media(piernas.filter((i) => p[3 * i + 2] > punta - 0.09)),
    H = [min(medio + 0.11, K0[0]), cadera[1] + 0.08, cadera[0]],
    suela = min(...botas.map((i) => p[3 * i + 1])),
    talon = min(...botas.map((i) => p[3 * i + 2])),
    // El tobillo: arriba del talón (la caña de la bota sigue hasta abajo de la rodilla).
    A = media(botas.filter((i) => Math.abs(p[3 * i + 1] - suela - 0.12) < 0.06 && p[3 * i + 2] < talon + 0.16)),
    K = [K0[0], K0[1], K0[2] - 0.05],
    a = largo(resta(K, H)),
    b = largo(resta(A, K));
  // El tobillo baja hasta que la suela toca, afuera del pedalín y un poco adelante de la cadera.
  const T0 = [max(A[0] + 0.11, medio + 0.26), A[1] - suela + 0.005, H[2] + 0.12],
    d = resta(T0, H),
    // Al que no llega la pierna se le estira un poco (hasta 14 %, no se nota): en la vida real se corre del asiento.
    e = min(1.14, max(1, largo(d) / ((a + b) * 0.99))),
    T = suma(H, d, min(1, ((a + b) * e * 0.995) / largo(d))),
    K2 = rodilla(H, T, a * e, b * e, [0.25, 0, 1]),
    u1 = unidad(resta(K, H)),
    w1 = unidad(resta(K2, H)),
    u2 = unidad(resta(A, K)),
    w2 = unidad(resta(T, K2)),
    out = new Float32Array(3 * n);
  const alarga = (v, u) => suma(v, u, punto(v, u) * (e - 1));
  const pone = (i, q) => {
    const v = V(i);
    for (let k = 0; k < 3; k++) out[3 * i + k] = q[k] - v[k];
  };
  for (const i of botas) {
    const v = V(i),
      k = suave((v[1] - A[1]) / 0.1), // la planta queda chata y la caña sigue a la canilla
      cana = suma(K2, lleva(alarga(resta(v, K), u2), u2, w2));
    pone(i, suma(suma([0, 0, 0], suma(v, resta(T, A)), 1 - k), cana, k));
  }
  for (const i of piernas) {
    const v = V(i),
      t = punto(resta(v, H), u1) / a,
      s = punto(resta(v, K), u2) / b,
      muslo = suma(H, lleva(alarga(resta(v, H), u1), u1, w1)),
      canilla = suma(K2, lleva(alarga(resta(v, K), u2), u2, w2)),
      k = suave((s + 0.12) / 0.3), // la rodilla reparte
      q = suma(suma([0, 0, 0], muslo, 1 - k), canilla, k),
      c = suave(t / 0.45) * (claves[i] ? 1 : suave((v[0] - medio) / 0.05)); // y la cadera queda en el asiento
    pone(i, suma(suma([0, 0, 0], v, 1 - max(c, k)), q, max(c, k)));
  }
  out.falta = T0[1] - T[1];
  return out;
}
/** Para `transformed` en el sombreador del tránsito (después de RODAR). */
export const PIE_GLSL = "if (eje.w > 1.1 && eje.w < 1.5) transformed += eje.xyz * pieAbajo();";
/** Cuánto está abajo: baja al quedar por debajo de 1,1 m/s y sube al salir. */
export const pieMeta = (v, antes) => (v < (antes > 0.5 ? 1.6 : 1.1) ? 1 : 0);
