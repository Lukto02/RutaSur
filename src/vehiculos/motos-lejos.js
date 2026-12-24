// La moto estacionada de lejos: la misma, en unos 600 triángulos y sin textura (el color de cada punto sale del atlas).
// Hasta los 90 m se dibujaba entera, 2.500 triángulos para unos pocos píxeles: en el Obelisco eran 460.000, más de un
// cuarto del cuadro. Sin three.js en la reducción: motos-lejos.test.js la corre en node.
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

export const CERCA = 25; // m: más cerca, la moto con su textura
export const MUY_CERCA = 11; // m: al lado, con todos sus triángulos (`muy`)
const TRIANGULOS = 560; // sin las ruedas, que van aparte (motos-taller.js)
export const listo = MeshoptSimplifier.ready;

/**
 * Reparte las motos de parkedMotos según lo lejos que están de (x, z): enteras, reducidas o nada (a más de `lejos` m). De a una:
 * las de los kioscos van en una malla por tesela, de 1,4 km de radio, y con el corte por malla se dibujaban todas las de la ciudad.
 */
export function repartir(meshes, x, z, lejos = 90) {
  for (const mesh of meshes) {
    const l = mesh.userData.motos;
    if (!l || (l.lejos === lejos && Math.hypot(x - l.x, z - l.z) < 3)) continue;
    Object.assign(l, { x, z, lejos });
    let cambio = false;
    for (let i = 0; i < l.lado.length; i++) {
      const d = Math.hypot(l.xz[2 * i] - x, l.xz[2 * i + 1] - z),
        s = l.muy && d < MUY_CERCA ? 3 : d < CERCA ? 1 : d < lejos ? 2 : 0;
      if (s !== l.lado[i]) (l.lado[i] = s), (cambio = true);
    }
    if (!cambio) continue;
    for (const [m, s] of [[l.muy, 3], [mesh, 1], [l.far, 2]]) {
      if (!m) continue;
      let k = 0;
      for (let i = 0; i < l.lado.length; i++) {
        if (l.lado[i] !== s) continue;
        // Más de las que entran al lado: las que sobran, en la de siempre.
        if (s === 3 && k >= m.instanceMatrix.count) {
          l.lado[i] = 1;
          continue;
        }
        m.instanceMatrix.array.set(l.matrices.subarray(16 * i, 16 * i + 16), 16 * k);
        m.instanceColor.array.set(l.colores.subarray(3 * i, 3 * i + 3), 3 * k++);
      }
      m.count = k;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
}

/**
 * a: { position, normal, color, tint, rm, uv } sin índice; tex(u, v) → [r, g, b] lineal del atlas; blanco: uv de la celda blanca.
 * Devuelve los mismos atributos, reducidos. Los puntos repetidos se juntan y promedian lo que tenían.
 */
export function reducir(a, tex, blanco, meta = TRIANGULOS) {
  const n = a.position.length / 3,
    ids = new Map(),
    indice = new Uint32Array(n),
    pos = [],
    sum = [];
  for (let i = 0; i < n; i++) {
    const x = a.position[3 * i], y = a.position[3 * i + 1], z = a.position[3 * i + 2],
      k = Math.round(x * 110) + "," + Math.round(y * 110) + "," + Math.round(z * 110) + "," + Math.round(a.tint[i]);
    let id = ids.get(k);
    if (id === undefined) ids.set(k, (id = sum.length)), pos.push(x, y, z), sum.push(new Float64Array(10));
    indice[i] = id;
    const s = sum[id];
    let t = tex(a.uv[2 * i], a.uv[2 * i + 1]);
    // Lo pintado toma el color de cada moto: de la textura, sólo cuán claro es (como el material).
    if (a.tint[i] > 0.5) t = t.fill(0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2]);
    for (let c = 0; c < 3; c++) (s[c] += a.normal[3 * i + c]), (s[3 + c] += a.color[3 * i + c] * t[c]);
    s[6] += a.tint[i];
    s[7] += a.rm[2 * i];
    s[8] += a.rm[2 * i + 1];
    s[9]++;
  }
  const P = Float32Array.from(pos);
  // Con el color y la pintura a la vista de la reducción: si no, un triángulo largo mezclaba la chapa con la goma.
  const A = Float32Array.from(sum.flatMap((s) => [s[3] / s[9], s[4] / s[9], s[5] / s[9], s[6] / s[9]]));
  let [idx] = MeshoptSimplifier.simplifyWithAttributes(indice, P, 3, A, 4, [0.15, 0.15, 0.15, 0.3], null, meta * 3, 0.06);
  // Muchas piezas sueltas (rayos, cables): si no llega, la reducción que no respeta la forma de cada una.
  if (idx.length > meta * 3 * 1.8) [idx] = MeshoptSimplifier.simplifySloppy(indice, P, 3, null, meta * 3, 0.12);
  const m = idx.length,
    out = { position: new Float32Array(3 * m), normal: new Float32Array(3 * m), color: new Float32Array(3 * m), uv: new Float32Array(2 * m), tint: new Float32Array(m), rm: new Float32Array(2 * m), lamp: new Float32Array(m), head: new Float32Array(m) };
  for (let i = 0; i < m; i++) {
    const id = idx[i], s = sum[id], l = Math.hypot(s[0], s[1], s[2]) || 1;
    for (let c = 0; c < 3; c++) (out.position[3 * i + c] = P[3 * id + c]), (out.normal[3 * i + c] = s[c] / l), (out.color[3 * i + c] = s[3 + c] / s[9]);
    out.uv.set(blanco, 2 * i);
    out.rm[2 * i] = s[7] / s[9];
    out.rm[2 * i + 1] = s[8] / s[9];
  }
  // La pintura va por triángulo: a medias entre dos puntos salía un degradé del color de la moto a gris.
  for (let i = 0; i < m; i += 3) {
    const v = (sum[idx[i]][6] / sum[idx[i]][9] + sum[idx[i + 1]][6] / sum[idx[i + 1]][9] + sum[idx[i + 2]][6] / sum[idx[i + 2]][9]) / 3;
    out.tint.fill(v > 0.5 ? 1 : 0, i, i + 3);
  }
  return out;
}
