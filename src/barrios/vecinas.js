// Las casas del borde entre teselas. Cada tesela arma las suyas (las que tienen el centro adentro) sin conocer las de al lado: una reja de acá
// cruzaba una casa de allá (Corrientes, 11 m) y dos huellas del mismo edificio quedaban encimadas. Las celdas se arman cerca del auto, cuando las
// dos teselas ya están, así que alcanza con preguntarle a la otra en ese momento. Sin three.
const MARGEN = 16; // m que una casa puede pasar del borde

/** Deja en la tesela t cómo preguntar qué casa de otra tesela hay en (x, z): barrio.vecina y neighborhood.vecina. mundo: con tile(x, z). */
export function enlazar(mundo, t) {
  const S = mundo.size,
    lejos = (v, o) => {
      const m = (((v + o * S) % S) + S) % S; // distancia al borde de su tesela
      return m > MARGEN && m < S - MARGEN;
    };
  const vecina = (x, z) => {
    if (S && lejos(x, mundo.x) && lejos(z, mundo.z)) return; // casi siempre: sin buscar en las teselas
    let antes = null;
    for (const [u, v] of [[0, 0], [MARGEN, 0], [-MARGEN, 0], [0, MARGEN], [0, -MARGEN]]) {
      const o = mundo.tile(x + u, z + v);
      if (!o || o === t || o === antes || !o.barrio?.propia) continue;
      antes = o;
      const h = o.barrio.propia(x, z);
      if (h) return h;
    }
  };
  for (const q of [t.barrio, t.neighborhood]) if (q) q.vecina = vecina;
}

export const dentro = (v, x, z) => {
  let c = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
  return c;
};
const superficie = (v) => Math.abs(v.reduce((s, [x, z], k) => s + x * v[(k + 1) % v.length][1] - z * v[(k + 1) % v.length][0], 0)) / 2;

/**
 * ¿La casa h está encimada (más de la cuarta parte) con una más grande de otra tesela? Entonces no va. Las dos teselas dan la misma respuesta sin
 * importar cuál llegó primero: gana la más grande, y a igual superficie, la de más al este.
 */
export function tapada(h, vecina) {
  if (!vecina || !h.vertices || h.shop >= 0) return false;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of h.vertices) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
  const cuenta = new Map(), N = 7;
  let total = 0;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / N, z = z0 + ((j + 0.5) * (z1 - z0)) / N;
      if (!dentro(h.vertices, x, z)) continue;
      total++;
      const o = vecina(x, z);
      if (o) cuenta.set(o, (cuenta.get(o) || 0) + 1);
    }
  const A = superficie(h.vertices);
  for (const [o, n] of cuenta) {
    const B = superficie(o.vertices);
    if (n > total * 0.25 && (B > A || (B === A && o.x > h.x))) return true;
  }
  return false;
}
