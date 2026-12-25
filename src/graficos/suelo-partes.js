// El suelo de una tesela es una malla de 2 km de lado y hasta 320.000 triángulos (Córdoba): con ver una punta se dibujaba entera, y era un
// tercio de todo lo que dibuja el cuadro en cualquier perfil. Acá los mismos triángulos, con los mismos vértices, se ordenan por bloques y
// cada bloque es una malla con su esfera: three saca los que no están en la cámara. La imagen no cambia.
import * as T from "three";

const LADO = 5; // bloques por lado: 400 m en una tesela de 2 km

/**
 * Reparte `mesh.geometry` (con índice) en bloques, que quedan como hijos de `mesh`. La malla sigue en su lugar, con todos los vértices y su
 * esfera, para quien la apaga por distancia (World.cull), pero no dibuja nada propio. Los bloques comparten arreglos: no hay memoria de más.
 */
export function partirSuelo(mesh, tesela, lado) {
  const pasos = partirSueloPasos(mesh, tesela, lado);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/** En pasos (`stepped`, world.js): en Córdoba era una tarea de más de 100 ms. La malla no cambia hasta el último. */
export function* partirSueloPasos(mesh, { X, Z, S }, lado = LADO) {
  const g = mesh.geometry,
    I = g.index?.array,
    p = g.attributes.position?.array;
  if (!I || !p || I.length < 30000) return [];
  const n = lado * lado,
    de = new Uint8Array(I.length / 3),
    cuantos = new Uint32Array(n),
    celda = (v, o) => Math.min(lado - 1, Math.max(0, Math.floor(((v - o) / S) * lado)));
  for (let t = 0; t < de.length; t++) {
    if ((t & 8191) === 8191) yield;
    const a = I[t * 3] * 3,
      b = I[t * 3 + 1] * 3,
      c = I[t * 3 + 2] * 3;
    cuantos[(de[t] = celda((p[a + 2] + p[b + 2] + p[c + 2]) / 3, Z) * lado + celda((p[a] + p[b] + p[c]) / 3, X))]++;
  }
  const desde = new Uint32Array(n + 1);
  for (let k = 0; k < n; k++) desde[k + 1] = desde[k] + cuantos[k];
  // En cada bloque quedan en el orden en que estaban.
  const orden = new I.constructor(I.length),
    pone = desde.slice(0, n),
    caja = Float32Array.from({ length: n * 6 }, (_, k) => (k % 6 < 3 ? Infinity : -Infinity));
  for (let t = 0; t < de.length; t++) {
    if ((t & 8191) === 8191) yield;
    const k = de[t],
      d = pone[k]++ * 3;
    for (let q = 0; q < 3; q++) {
      const v = (orden[d + q] = I[t * 3 + q]) * 3;
      for (let e = 0; e < 3; e++) {
        if (p[v + e] < caja[k * 6 + e]) caja[k * 6 + e] = p[v + e];
        if (p[v + e] > caja[k * 6 + 3 + e]) caja[k * 6 + 3 + e] = p[v + e];
      }
    }
  }
  yield;
  if (!g.boundingSphere) g.computeBoundingSphere();
  yield;
  g.setIndex(new T.BufferAttribute(orden, 1));
  g.setDrawRange(0, 0);
  const out = [];
  for (let k = 0; k < n; k++) {
    if (!cuantos[k]) continue;
    const parte = new T.BufferGeometry();
    for (const a in g.attributes) parte.setAttribute(a, g.attributes[a]);
    parte.setIndex(g.index);
    parte.setDrawRange(desde[k] * 3, cuantos[k] * 3);
    parte.boundingBox = new T.Box3(new T.Vector3().fromArray(caja, k * 6), new T.Vector3().fromArray(caja, k * 6 + 3));
    parte.boundingSphere = parte.boundingBox.getBoundingSphere(new T.Sphere());
    const m = new T.Mesh(parte, mesh.material);
    m.receiveShadow = mesh.receiveShadow;
    m.castShadow = mesh.castShadow;
    m.renderOrder = mesh.renderOrder;
    m.name = mesh.name;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    out.push(m);
  }
  mesh.add(...out);
  return out;
}
