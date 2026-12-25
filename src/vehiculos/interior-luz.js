// La luz del cielo adentro de la cabina: cuánta llega a cada lugar y desde dónde, por los vidrios. La cuenta de three no sabe que hay techo (y la sombra
// del sol no dice nada del cielo), así que el tablero, el piso y el tapizado salían todos igual de claros, o todos negros.
// Un volumen de cubitos: la chapa opaca y las butacas tapan; de cada punto salen rayos para todos lados y se anota qué parte llega afuera.
const K = 0.05, // lado del cubito que tapa
  G = 2, // cada cuántos cubitos hay un punto de la cuenta
  O = [-1.05, 0.1, -2.6],
  N = [42, 40, 104],
  D = Array.from({ length: 26 }, (_, i) => { const y = 1 - (2 * i + 1) / 26, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a), y > 0 ? 0.6 + 0.4 * y : 0.42 * (1 + 0.7 * y)]; });

/** Llena `V` con los triángulos (posición sin índice); va(t) dice si ese triángulo tapa. */
function* llena(V, p, n, va) {
  for (let t = 0; t < n; t++) {
    if (t % 4000 === 3999) yield;
    if (!va(t)) continue;
    const i = 9 * t, ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3] - ax, by = p[i + 4] - ay, bz = p[i + 5] - az, cx = p[i + 6] - ax, cy = p[i + 7] - ay, cz = p[i + 8] - az,
      q = Math.min(60, Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(cx - bx, cy - by, cz - bz)) / (0.8 * K)));
    for (let u = 0; u <= q; u++) for (let v = 0; u + v <= q; v++) {
      const s = q ? u / q : 0, w = q ? v / q : 0, X = Math.floor((ax + bx * s + cx * w - O[0]) / K), Y = Math.floor((ay + by * s + cy * w - O[1]) / K), Z = Math.floor((az + bz * s + cz * w - O[2]) / K);
      if (X >= 0 && Y >= 0 && Z >= 0 && X < N[0] && Y < N[1] && Z < N[2]) V[(Z * N[1] + Y) * N[0] + X] = 1;
    }
  }
}
/**
 * chapa: la geometría sana (sin índice, con rm); p, n: los triángulos fijos del interior. Devuelve una función (x, y, z, nx, ny, nz) → 0 a 1: la parte
 * del cielo que ilumina una cara puesta ahí. Es un generador: main.js lo reparte en cuadros.
 */
export function* luzDeCabina(chapa, p, n, va = () => true) {
  const V = new Uint8Array(N[0] * N[1] * N[2]), P = chapa.attributes.position.array, rm = chapa.attributes.rm?.array;
  yield* llena(V, P, P.length / 9, (t) => !rm || rm[6 * t] >= 0.06);
  // El hueco del modelo se cierra por abajo: por los pasarruedas y el vano no entra el cielo.
  yield* llena(V, p, n, va);
  const M = N.map((k) => Math.floor(k / G)), L = new Float32Array(4 * M[0] * M[1] * M[2]).fill(-1), S = [];
  for (const [dx, dy, dz, w] of D) S.push(dx, dy, dz, w);
  for (let k = 0; k < M[2]; k++) {
    if (k % 6 === 5) yield;
    for (let j = 0; j < M[1]; j++) for (let i = 0; i < M[0]; i++) {
      const X = i * G + 1, Y = j * G + 1, Z = k * G + 1;
      if (V[(Z * N[1] + Y) * N[0] + X]) continue;
      let a = 0, bx = 0, by = 0, bz = 0;
      for (let d = 0; d < S.length; d += 4) {
        let x = X + 0.5, y = Y + 0.5, z = Z + 0.5, libre = 1;
        for (;;) {
          x += S[d]; y += S[d + 1]; z += S[d + 2];
          // Por debajo del piso no hay cielo.
          if (y < 0) { libre = 0; break; }
          if (x < 0 || z < 0 || x >= N[0] || y >= N[1] || z >= N[2]) break;
          if (V[((z | 0) * N[1] + (y | 0)) * N[0] + (x | 0)]) { libre = 0; break; }
        }
        if (!libre) continue;
        const w = S[d + 3];
        a += w; bx += w * S[d]; by += w * S[d + 1]; bz += w * S[d + 2];
      }
      const o = 4 * ((k * M[1] + j) * M[0] + i), m = 1 / D.length;
      L[o] = a * m; L[o + 1] = 2 * bx * m; L[o + 2] = 2 * by * m; L[o + 3] = 2 * bz * m;
    }
  }
  return (x, y, z, nx, ny, nz) => {
    // Un poco para afuera de la cara: el cubito donde está la tapa a ella misma.
    let r = 0, s = 0;
    for (const lejos of [0.07, 0.15]) {
      const fx = (x + nx * lejos - O[0]) / (K * G) - 0.5, fy = (y + ny * lejos - O[1]) / (K * G) - 0.5, fz = (z + nz * lejos - O[2]) / (K * G) - 0.5, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
      r = s = 0;
      for (let c = 0; c < 8; c++) {
        const X = i + (c & 1), Y = j + ((c >> 1) & 1), Z = k + (c >> 2);
        if (X < 0 || Y < 0 || Z < 0 || X >= M[0] || Y >= M[1] || Z >= M[2]) continue;
        const o = 4 * ((Z * M[1] + Y) * M[0] + X);
        if (L[o] < 0) continue;
        const w = (c & 1 ? fx - i : 1 - fx + i) * (c & 2 ? fy - j : 1 - fy + j) * (c & 4 ? fz - k : 1 - fz + k) + 1e-4;
        s += w; r += w * Math.max(0, L[o] + L[o + 1] * nx + L[o + 2] * ny + L[o + 3] * nz) + w * 0.25 * L[o];
      }
      if (s > 0.25) break;
    }
    return s > 1e-3 ? Math.min(1, r / s) : 0.04;
  };
}
/** Corre un generador hasta el final. */
export function corre(g) {
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
