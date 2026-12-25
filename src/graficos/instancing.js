// Instancias repartidas por zonas, para que se puedan recortar.
//
// Un InstancedMesh con las instancias de toda la tesela (2 km de lado) tiene una sola esfera
// envolvente: si se ve un pedacito, se dibujan todas. Los durmientes de las vías cerca del Obelisco
// eran 50.000 cajas en una sola malla (600.000 triángulos por cuadro, más que todo el resto de la
// escena). Acá se parten en zonas de `cell` metros, cada una con su esfera: three las saca si no
// están en la cámara (ni en la de la sombra) y World.cull las apaga más allá de la distancia de
// dibujo, o de `far` si es algo chico que de lejos no se ve.
import * as T from "three";
import { dibujo } from "./graficos.js";

const center = new T.Vector3();

/**
 * group: dónde van. list: matrices (T.Matrix4). shadow: si proyecta sombra. cell: lado de la zona
 * en metros. far: distancia (m) desde la que no se dibuja. min: con menos instancias que esto queda
 * una sola malla (partirla sólo suma draw calls). lejos: la misma pieza con menos triángulos, una sola
 * geometría para todas las teselas; de cuál de las dos va cada instancia se ocupa Cercanas. Devuelve las mallas (el primero, para quien
 * necesite uno: `instances(...)[0]`).
 */
export function zonedInstances(group, geometry, material, list, { shadow = true, receive, cell = 512, far, min = 600, lejos } = {}) {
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
    if (lejos) mesh.userData.lejos = { cerca: geometry, lejos };
    // Quieta en el origen: three no le recalcula la matriz en cada cuadro.
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    group.add(mesh);
    out.push(mesh);
  }
  return out;
}

// A cuántos metros una pieza pasa a su forma de lejos, en Alta; los otros perfiles, según `dibujo.chico`.
const RADIO = 80,
  PASO = 6; // cada cuántos metros se rehace el reparto
/**
 * Las piezas repetidas (semáforos, columnas) con dos formas. Cada zona de zonedInstances se dibuja con la de lejos. Las que tienen algo a
 * menos de RADIO se apagan y las reemplazan dos mallas para todo el mapa: `cerca`, con la forma completa, y `resto`, con lo demás de esas
 * zonas. Así no hay una llamada de dibujo más por zona, y la malla de la zona queda entera y con los mismos índices: el poste que se choca
 * se gira ahí (choques/knock.js) y acá se copia.
 */
export class Cercanas {
  tipos = new Map(); // forma de lejos -> { zonas, antes, versiones, cerca, resto, x, z }
  constructor(scene) {
    this.scene = scene;
  }
  /** Una zona, después de decidir si se ve por distancia (World.cull). */
  mira(m, x, z) {
    const u = m.userData.lejos;
    if (m.geometry !== u.lejos) {
      m.geometry.dispose(); // la de cerca ya no se dibuja desde acá
      m.geometry = u.lejos;
    }
    if (!m.visible) return;
    const s = m.boundingSphere;
    if (Math.hypot(x - s.center.x, z - s.center.z) > this.radio() + PASO + s.radius) return;
    let t = this.tipos.get(u.lejos);
    if (!t) this.tipos.set(u.lejos, (t = { zonas: [], antes: [], versiones: [], x: Infinity, z: 0, r: 0 }));
    t.forma ??= u.cerca.clone();
    t.zonas.push(m);
    m.visible = false;
  }
  radio() {
    return RADIO * Math.max(0.55, Math.min(1.6, dibujo.chico));
  }
  /** Con todas las zonas miradas: rehace las dos mallas de cada tipo si hace falta. */
  fin(x, z) {
    const r = this.radio();
    for (const [lejos, t] of this.tipos) {
      const { zonas, antes, versiones } = t;
      let igual = zonas.length === antes.length && t.r === r && Math.hypot(x - t.x, z - t.z) < PASO;
      for (let k = 0; igual && k < zonas.length; k++) igual = zonas[k] === antes[k] && zonas[k].instanceMatrix.version === versiones[k];
      if (!igual) {
        this.reparte(t, lejos, x, z, r);
        Object.assign(t, { x, z, r, antes: zonas, versiones: zonas.map((m) => m.instanceMatrix.version) });
        t.zonas = antes;
      }
      t.zonas.length = 0;
    }
  }
  reparte(t, lejos, x, z, r) {
    let n = 0;
    for (const m of t.zonas) n += m.count;
    if (n > (t.lugar || 0)) {
      this.suelta(t);
      t.lugar = Math.ceil(n * 1.25);
      const de = t.zonas[0];
      [t.cerca, t.resto] = [t.forma, lejos].map((g) => {
        const m = new T.InstancedMesh(g, de.material, t.lugar);
        m.castShadow = de.castShadow;
        m.receiveShadow = de.receiveShadow;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.boundingSphere = new T.Sphere();
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
        this.scene.add(m);
        return m;
      });
    }
    if (!t.cerca) return;
    const partes = [t.cerca, t.resto].map((m) => ({ m, a: m.instanceMatrix.array, n: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity }));
    for (const zona of t.zonas) {
      const a = zona.instanceMatrix.array;
      for (let k = 0; k < zona.count * 16; k += 16) {
        const X = a[k + 12],
          Y = a[k + 13],
          Z = a[k + 14],
          p = partes[(X - x) * (X - x) + (Z - z) * (Z - z) < r * r ? 0 : 1];
        for (let q = 0, d = p.n++ * 16; q < 16; q++) p.a[d + q] = a[k + q];
        if (X < p.x0) p.x0 = X;
        if (X > p.x1) p.x1 = X;
        if (Y < p.y0) p.y0 = Y;
        if (Y > p.y1) p.y1 = Y;
        if (Z < p.z0) p.z0 = Z;
        if (Z > p.z1) p.z1 = Z;
      }
    }
    for (const p of partes) {
      p.m.count = p.n;
      p.m.visible = p.n > 0;
      if (!p.n) continue;
      // 8 m de más: lo que mide la pieza más alta alrededor de su punto.
      p.m.boundingSphere.center.set((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2);
      p.m.boundingSphere.radius = Math.hypot(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0) / 2 + 8;
      p.m.instanceMatrix.clearUpdateRanges();
      p.m.instanceMatrix.addUpdateRange(0, p.n * 16);
      p.m.instanceMatrix.needsUpdate = true;
    }
  }
  suelta(t) {
    for (const m of [t.cerca, t.resto])
      if (m) {
        m.removeFromParent();
        m.dispose();
      }
    t.cerca = t.resto = null;
  }
  dispose() {
    for (const t of this.tipos.values()) {
      this.suelta(t);
      t.forma?.dispose();
    }
    this.tipos.clear();
  }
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
