// Con las sombras apagadas los autos parecían flotar: una mancha oscura debajo de cada uno, todas en un solo dibujo.
import * as T from "three";

const MAX = 64;
function mancha() {
  const N = 32,
    d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      // Un rectángulo de bordes redondeados y difusos.
      const x = Math.max(0, Math.abs((i + 0.5) / N - 0.5) * 2 - 0.55) / 0.45,
        y = Math.max(0, Math.abs((j + 0.5) / N - 0.5) * 2 - 0.72) / 0.28,
        k = Math.max(0, 1 - Math.hypot(x, y));
      d[(j * N + i) * 4 + 3] = 150 * k * k * (3 - 2 * k);
    }
  const t = new T.DataTexture(d, N, N);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export class SombrasPie {
  constructor(scene) {
    this.mesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: mancha(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      MAX,
    );
    Object.assign(this.mesh, { name: "sombras al pie", frustumCulled: false, visible: false, count: 0, renderOrder: 2 });
    this.m = new T.Matrix4();
    this.s = new T.Vector3();
    this.at = new T.Vector3();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, "YXZ");
    scene.add(this.mesh);
  }
  /** propio: el Object3D del auto que se maneja; autos: los del tránsito ({ x, y, z, h, len }). */
  update(on, propio, autos, eye) {
    this.mesh.visible = on;
    if (!on) return;
    let n = 0;
    const pon = (x, y, z, q, largo, ancho) => {
      this.m.compose(this.at.set(x, y + 0.03, z), q, this.s.set(ancho, 1, largo));
      this.mesh.setMatrixAt(n++, this.m);
    };
    pon(propio.position.x, propio.position.y, propio.position.z, propio.quaternion, 5, 2.5);
    for (const c of autos) {
      if (n >= MAX) break;
      if (Math.hypot(c.x - eye.x, c.z - eye.z) > 140) continue;
      pon(c.x, c.y || 0, c.z, this.q.setFromEuler(this.e.set(0, -c.h, 0)), (c.len || 4.2) + 0.7, 2.5);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
