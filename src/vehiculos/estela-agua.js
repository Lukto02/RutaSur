// Espuma que queda en el agua atrás de un auto: la estela en V de las ruedas y el remolino del medio. Parches chatos sobre la superficie que se abren
// y se borran en unos segundos; una sola malla instanciada. El agua que salta son partículas (effects.js); quién la levanta, main.js (cruzarAgua).
import * as T from "three";

const MAX = 160;
const LADO = 128;
/** Encaje de espuma: los bordes entre burbujas de dos tamaños, más tupido en el medio y deshilachado afuera. 0 a 1, LADO × LADO. */
export function encaje() {
  let q = 7;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647,
    capa = (n) => Array.from({ length: n * n }, (_, k) => [((k % n) + r()) / n, (Math.floor(k / n) + r()) / n]),
    capas = [
      [7, capa(7)],
      [17, capa(17)],
    ],
    out = new Float32Array(LADO * LADO);
  for (let j = 0; j < LADO; j++)
    for (let i = 0; i < LADO; i++) {
      const u = (i + 0.5) / LADO,
        v = (j + 0.5) / LADO;
      let e = 0;
      for (const [n, p] of capas) {
        // Distancia a la burbuja más cercana contra la segunda: donde se igualan está la pared, que es la espuma.
        let a = 9,
          b = 9;
        const I = Math.floor(u * n),
          J = Math.floor(v * n);
        for (let y = Math.max(0, J - 1); y <= Math.min(n - 1, J + 1); y++)
          for (let x = Math.max(0, I - 1); x <= Math.min(n - 1, I + 1); x++) {
            const [X, Y] = p[y * n + x],
              d = Math.hypot(X - u, Y - v) * n;
            if (d < a) (b = a), (a = d);
            else if (d < b) b = d;
          }
        e = Math.max(e, Math.max(0, 1 - (b - a) * 2.6) * (n < 10 ? 1 : 0.8));
      }
      const R = Math.hypot(u - 0.5, v - 0.5) * 2,
        borde = Math.max(0, Math.min(1, (1 - R) * 1.9));
      out[j * LADO + i] = Math.min(1, e * borde + 0.55 * Math.max(0, 1 - R * 1.7));
    }
  return out;
}
function espuma() {
  const e = encaje(),
    d = new Uint8Array(LADO * LADO * 4);
  for (let k = 0; k < e.length; k++) d.fill(e[k] * 255, k * 4, k * 4 + 4);
  const t = new T.DataTexture(d, LADO, LADO);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  return t;
}
// Se deshace por lo más fino: primero mancha llena, después encaje, al final hilos. El rojo de la instancia es cuánto se ve y el verde, cuánto se comió.
function comida(s) {
  s.fragmentShader = s.fragmentShader
    .replace("#include <map_fragment>", "float esp=texture2D(map,vMapUv).r;")
    .replace("#include <color_fragment>", "diffuseColor.rgb=vec3(.97,1.,1.)*vColor.r*smoothstep(vColor.g,vColor.g+.38,esp);");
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
    this.list.push({ x, y, z, h: h + (this.vuelta = !this.vuelta) * Math.PI, vx, vz, ancho, largo, f, vida, t: 0 });
  }
  /** luz: cuánta luz de día hay (0 a 1): la espuma no brilla sola. */
  update(dt, luz = 1) {
    if (!this.list.length && !this.mesh?.count) return;
    if (!this.mesh) {
      this.mesh = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        // Aclara lo de abajo sin pasarse de blanco: con negro no cambia nada, así se borra bajando el color.
        new T.MeshBasicMaterial({ map: espuma(), transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, onBeforeCompile: comida }),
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
      this.mesh.setColorAt(n++, this.c.setRGB(0.72 * e.f * (1 - u) * (0.12 + 0.88 * luz), 0.05 + 0.6 * u, 0));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
