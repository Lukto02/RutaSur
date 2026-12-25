// El manto verde del mapa base termina donde alguien dibujó el polígono en OSM, casi siempre una recta a 20 o 30 m de la ruta: desde el auto era un corte
// de otro color (RP 36, RN 38). Cada vértice lleva en uv.x los metros que hay hasta el borde y el sombreador (coverMat, world.js) lo deshace en manchones en
// los últimos 9 m. Sin nada del navegador (borde-manto.test.js).
const CELDA = 32;

/** ring: [[x, z], ...] cerrado o no. Devuelve (x, z) => metros al borde, hasta 32. */
export function alBorde(ring) {
  const celdas = new Map(),
    n = ring.length;
  for (let k = 0; k < n; k++) {
    const [x, z] = ring[k],
      [u, v] = ring[(k + 1) % n],
      L = Math.hypot(u - x, v - z);
    if (!L) continue;
    const lado = [x, z, (u - x) / L, (v - z) / L, L],
      vistas = new Set();
    for (let t = 0; ; t = Math.min(L, t + CELDA / 2)) {
      const c = Math.floor((x + lado[2] * t) / CELDA) * 1e5 + Math.floor((z + lado[3] * t) / CELDA);
      if (!vistas.has(c)) vistas.add(c), celdas.has(c) ? celdas.get(c).push(lado) : celdas.set(c, [lado]);
      if (t >= L) break;
    }
  }
  return (x, z) => {
    let d = CELDA;
    const i = Math.floor(x / CELDA),
      j = Math.floor(z / CELDA);
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++)
        for (const [p, q, ux, uz, L] of celdas.get((i + a) * 1e5 + j + b) || []) {
          const t = Math.max(0, Math.min(L, (x - p) * ux + (z - q) * uz)),
            e = Math.hypot(x - p - ux * t, z - q - uz * t);
          if (e < d) d = e;
        }
    return d;
  };
}

/** Al empezar la rama del pasto de coverMat. */
export const bordeDelManto = ` if(roadUV.x<9.){
   float finaM=mix(roadNoise(worldXZ/.35+11.),.5,smoothstep(25.,90.,length(cameraPosition.xz-worldXZ)));
   if(roadUV.x<9.*(roadNoise(worldXZ/8.)*.48+roadNoise(worldXZ/2.1+5.)*.34+finaM*.18)) discard;
 }`;

/**
 * Color del manto mezclado entre las cuatro esquinas de la tesela ([noroeste, noreste, suroeste, sureste], en hexadecimal): con uno solo por
 * tesela cambiaba en una recta que cruzaba la ruta (RP 36). La esquina es de las cuatro teselas que la tocan, así que los bordes coinciden.
 * En 48 pasos por lado: pocos colores distintos (`linear` los guarda) y no se nota el escalón.
 */
export function colorCorrido(X, Z, S, esquinas) {
  if (esquinas.every((c) => c === esquinas[0])) return () => esquinas[0];
  const paso = (v) => Math.round(Math.max(0, Math.min(1, v)) * 48) / 48;
  return (x, z) => {
    const u = paso((x - X) / S),
      v = paso((z - Z) / S);
    let hex = 0;
    for (const s of [16, 8, 0]) {
      const [a, b, c, d] = esquinas.map((e) => (e >> s) & 255);
      hex |= Math.round((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v) << s;
    }
    return hex;
  };
}

/**
 * Sólo en el campo: en la ciudad el césped termina contra un cordón o la arena, y deshecho dejaba un reborde de tierra (plazoleta del Obelisco,
 * costa de Mar del Plata). campo(x, z): 1 en el campo, 0 en la ciudad (campo-ruta.js); es caro, así que se guarda por cuadro de 64 m.
 */
export function enElCampo(campo) {
  const guardado = new Map();
  return (d) => (x, z) => {
    const i = Math.round(x / 64), j = Math.round(z / 64), k = i * 1e5 + j;
    if (!guardado.has(k)) guardado.set(k, campo(i * 64, j * 64));
    return Math.min(CELDA, d(x, z) + (1 - guardado.get(k)) * CELDA);
  };
}
