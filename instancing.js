// Instancias repartidas por zonas, para que se puedan recortar.
//
// Un InstancedMesh con las instancias de toda la tesela (2 km de lado) tiene una sola esfera
// envolvente: si se ve un pedacito, se dibujan todas. Los durmientes de las vías cerca del Obelisco
// eran 50.000 cajas en una sola malla (600.000 triángulos por cuadro, más que todo el resto de la
// escena). Acá se parten en zonas de `cell` metros, cada una con su esfera: three las saca si no
// están en la cámara (ni en la de la sombra) y World.cull las apaga más allá de la distancia de
// dibujo, o de `far` si es algo chico que de lejos no se ve.
import * as T from "three";

const center = new T.Vector3();

/**
 * group: dónde van. list: matrices (T.Matrix4). shadow: si proyecta sombra. cell: lado de la zona
 * en metros. far: distancia (m) desde la que no se dibuja. min: con menos instancias que esto queda
 * una sola malla (partirla sólo suma draw calls). Devuelve las mallas (el primero, para quien
 * necesite uno: `instances(...)[0]`).
 */
export function zonedInstances(group, geometry, material, list, { shadow = true, receive, cell = 512, far, min = 600 } = {}) {
  if (!list.length) return [];
  const zones = new Map();
  if (list.length < min) zones.set("", list);
  else
    for (const m of list) {
      center.setFromMatrixPosition(m);
      const key = Math.floor(center.x / cell) + "," + Math.floor(center.z / cell);
      if (!zones.has(key)) zones.set(key, []);
      zones.get(key).push(m);
    }
  const out = [];
  for (const part of zones.values()) {
    const mesh = new T.InstancedMesh(geometry, material, part.length);
    part.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.castShadow = shadow;
    if (receive != null) mesh.receiveShadow = receive;
    mesh.computeBoundingSphere();
    // Para World.cull: se recorta por distancia con la esfera de las instancias.
    mesh.userData.cull = true;
    if (far) mesh.userData.far = far;
    // Quieta en el origen: three no le recalcula la matriz en cada cuadro.
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    group.add(mesh);
    out.push(mesh);
  }
  return out;
}

/**
 * Normales de una geometría sin índice (tres vértices propios por triángulo): los mismos bytes que
 * `computeVertexNormals` de three, que arma cada vértice con objetos y era la mitad de lo que tarda en agregarse un
 * lote de calles (30 de 60 ms).
 */
export function flatNormals(geometry, Tipo = Float32Array) {
  const p = geometry.attributes.position.array,
    // Enteros normalizados: 8 bits (4 bytes por vértice en vez de 12) para paredes, 16 para el piso, que con el sol bajo delata el escalón.
    E = Tipo === Float32Array ? 0 : Tipo === Int8Array ? 127 : 32767,
    out = new Tipo(E ? (p.length / 3) * 4 : p.length);
  for (let k = 0, q = 0; k < p.length; k += 9) {
    const bx = p[k + 3],
      by = p[k + 4],
      bz = p[k + 5],
      cx = p[k + 6] - bx,
      cy = p[k + 7] - by,
      cz = p[k + 8] - bz,
      ax = p[k] - bx,
      ay = p[k + 1] - by,
      az = p[k + 2] - bz;
    // El producto va redondeado a 32 bits antes de normalizar, como cuando three lo guarda y lo vuelve a leer.
    const x = Math.fround(cy * az - cz * ay),
      y = Math.fround(cz * ax - cx * az),
      z = Math.fround(cx * ay - cy * ax),
      s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    if (E) {
      const nx = Math.round(x * s * E),
        ny = Math.round(y * s * E),
        nz = Math.round(z * s * E);
      for (let v = 0; v < 3; v++, q += 4) (out[q] = nx), (out[q + 1] = ny), (out[q + 2] = nz);
      continue;
    }
    out[k] = out[k + 3] = out[k + 6] = x * s;
    out[k + 1] = out[k + 4] = out[k + 7] = y * s;
    out[k + 2] = out[k + 5] = out[k + 8] = z * s;
  }
  geometry.setAttribute("normal", E ? new T.BufferAttribute(out, 4, true) : new T.BufferAttribute(out, 3));
}
