// Espuma que queda en el agua atrás de un auto: la estela en V de las ruedas y el remolino del medio. Parches chatos sobre la superficie que se abren
// y se borran en unos segundos; una sola malla instanciada. El agua que salta son partículas (effects.js); quién la levanta, main.js (cruzarAgua).
import * as T from "three";

const MAX = 160;
function espuma() {
  // Burbujas sueltas y encaje: muchos redondeles al azar (siempre los mismos), más tupidos en el medio.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = "lighter";
  let q = 7;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 420; n++) {
    const a = r() * 6.283,
      d = 56 * Math.sqrt(r()) * (0.55 + 0.45 * r()),
      R = 1.2 + 5.5 * r() ** 3,
      v = Math.round((30 + 110 * r()) * (1 - d / 62));
    g.fillStyle = g.strokeStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, R, 0, 6.283);
    if (r() < 0.45) g.stroke();
    else g.fill();
  }
  return new T.CanvasTexture(c);
}

export class EstelaAgua {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.mesh = null;
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.up = new T.Vector3(0, 1, 0);
    this.c = new T.Color();
  }
  /** Un parche en (x, y, z) que se corre a (vx, vz) m/s; h: rumbo; ancho y largo en metros; f: cuánta espuma (0 a 1). */
  add(x, y, z, h, vx, vz, ancho, largo, f, vida = 3) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ x, y, z, h, vx, vz, ancho, largo, f, vida, t: 0 });
  }
  /** luz: cuánta luz de día hay (0 a 1): la espuma no brilla sola. */
  update(dt, luz = 1) {
    if (!this.list.length && !this.mesh?.count) return;
    if (!this.mesh) {
      this.mesh = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        // Aclara lo de abajo sin pasarse de blanco: con negro no cambia nada, así se borra bajando el color.
        new T.MeshBasicMaterial({ map: espuma(), transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
        MAX,
      );
      this.mesh.name = "estela en el agua";
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 5;
      this.mesh.setColorAt(0, this.c.setScalar(0));
      this.scene.add(this.mesh);
    }
    let n = 0;
    this.list = this.list.filter((e) => (e.t += dt) < e.vida);
    for (const e of this.list) {
      const u = e.t / e.vida,
        k = 1 + 1.8 * u,
        freno = (1 - Math.exp(-1.2 * e.t)) / 1.2; // el corrimiento se va parando
      this.q.setFromAxisAngle(this.up, -e.h);
      this.mesh.setMatrixAt(n, this.m.compose(this.p.set(e.x + e.vx * freno, e.y, e.z + e.vz * freno), this.q, this.s.set(e.ancho * k, 1, e.largo * (1 + 0.5 * u))));
      this.mesh.setColorAt(n++, this.c.setScalar(0.62 * e.f * (1 - u) ** 1.5 * (0.12 + 0.88 * luz)));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
