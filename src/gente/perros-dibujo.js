// Los perros del barrio (perros.js) en pantalla: los cuerpos de los de la ruta (animales-cuerpos.js), echados o meneando la cola, y la correa de los
// que van de paseo con alguien (gente.js).
import * as T from "three";
import { NIGHT } from "../vehiculos/models.js";
import { cuerpo } from "../rutas/rutas-vida.js";
import { cuerpoFino, mallaAnimal, pelaje, sombraAnimal, vestirMalla } from "../rutas/animales-cuerpos.js";

const TOPE = 8,
  TRAMOS = 6; // de la correa
export class PerrosDibujo {
  constructor(scene) {
    this.scene = scene;
    this.malla = null;
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.y = new T.Vector3(0, 1, 0);
    this.c = new T.Color();
  }
  armar() {
    this.malla = mallaAnimal(cuerpo("perro"), pelaje(NIGHT), sombraAnimal(), TOPE, "perros");
    this.scene.add(this.malla);
    // La correa: una cinta de dos vértices por punto, de frente a la cámara.
    const g = new T.BufferGeometry(),
      n = TOPE * (TRAMOS + 1) * 2,
      idx = [];
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * n), 3).setUsage(T.DynamicDrawUsage));
    for (let k = 0; k < TOPE; k++)
      for (let i = 0; i < TRAMOS; i++) {
        const a = 2 * (k * (TRAMOS + 1) + i);
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    g.setIndex(idx);
    this.correas = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x1a1512, side: T.DoubleSide }));
    this.correas.name = "correas";
    this.correas.frustumCulled = false;
    this.correas.visible = false;
    this.scene.add(this.correas);
  }
  update(lista) {
    if (!this.malla) {
      if (!lista.length) return;
      this.armar();
    }
    if (!this.fino && lista.length) {
      const g = cuerpoFino("perro");
      if (g) (this.fino = true), vestirMalla(this.malla, g[0]);
    }
    const n = Math.min(TOPE, lista.length),
      { andar, extra } = this.malla.geometry.attributes;
    let c = 0;
    for (let k = 0; k < n; k++) {
      const q = lista[k],
        e = q.echado * q.echado * (3 - 2 * q.echado);
      this.q.setFromAxisAngle(this.y, -q.h);
      this.malla.setMatrixAt(k, this.m.compose(this.p.set(q.x, q.y, q.z), this.q, this.s.setScalar(q.talla)));
      this.malla.setColorAt(k, this.c.set(q.pelo));
      andar.setXYZ(k, q.fase % (2 * Math.PI), q.trote, q.cabeza);
      extra.setXYZW(k, e, 0.7 * q.cola * Math.sin(q.colaT), q.manto || 0, -0.33);
      if (q.duenio) this.correa(c++, q);
    }
    this.correas.visible = c > 0;
    if (c) {
      this.correas.geometry.setDrawRange(0, 6 * TRAMOS * c);
      this.correas.geometry.attributes.position.needsUpdate = true;
    }
    this.malla.count = n;
    this.malla.visible = n > 0;
    if (n) for (const a of [this.malla.instanceMatrix, this.malla.instanceColor, andar, extra]) a.needsUpdate = true;
  }
  // De la mano derecha (pose 15 de gente-dibujo.js) al collar, con la panza que le deje el largo que sobra.
  correa(k, q) {
    const a = q.duenio,
      P = this.correas.geometry.attributes.position,
      t = a.ropa.talla,
      s = Math.sin(a.h),
      o = Math.cos(a.h),
      x0 = a.x + (o * 0.23 + s * 0.42) * t,
      z0 = a.z + (s * 0.23 - o * 0.42) * t,
      y0 = a.y + 1.02 * t,
      x1 = q.x + Math.sin(q.h) * 0.3 * q.talla,
      z1 = q.z - Math.cos(q.h) * 0.3 * q.talla,
      y1 = q.y + 0.56 * q.talla,
      d = Math.hypot(x1 - x0, z1 - z0, y1 - y0),
      panza = 0.5 * Math.sqrt(Math.max(0, 1.7 - d));
    for (let i = 0; i <= TRAMOS; i++) {
      const u = i / TRAMOS,
        v = 2 * (k * (TRAMOS + 1) + i),
        y = y0 + (y1 - y0) * u - 4 * panza * u * (1 - u);
      P.setXYZ(v, x0 + (x1 - x0) * u, Math.max(q.y + 0.03, y) - 0.006, z0 + (z1 - z0) * u);
      P.setXYZ(v + 1, x0 + (x1 - x0) * u, Math.max(q.y + 0.03, y) + 0.006, z0 + (z1 - z0) * u);
    }
  }
}
