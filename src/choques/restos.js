// Lo que queda en la calle después de un choque: piezas que se soltaron (cuerpos rígidos simples: caen, pican, ruedan y se quedan) y los
// restos chicos (vidrio, plástico, pintura), instanciados. Todo con tope y con vencimiento: lo viejo se achica hasta desaparecer cuando no
// se lo mira o está lejos.
import * as T from "three";

const G = 9.81,
  VIDA = 55, // s que queda algo en la calle
  VA = 2.5; // s que tarda en achicarse
export const PIEZAS = [3, 6, 12, 18], // por nivel (0 muy baja … 3 alta)
  CHICOS = [60, 140, 300, 420];

const Q = new T.Quaternion(),
  V = new T.Vector3(),
  W = new T.Vector3(),
  M = new T.Matrix4(),
  S = new T.Vector3(),
  C = new T.Color();

/** Una pieza que vuela: caja de medias medidas `m`, contra el piso por sus ocho esquinas. */
export function paso(o, dt, piso) {
  if (o.quieta > 0.5) return;
  o.v.y -= G * dt;
  const aire = Math.exp(-0.25 * dt);
  o.v.multiplyScalar(aire);
  o.p.addScaledVector(o.v, dt);
  const w = o.w.length();
  if (w > 1e-4) o.q.premultiply(Q.setFromAxisAngle(V.copy(o.w).divideScalar(w), w * dt)).normalize();
  const y0 = piso(o.p.x, o.p.z);
  let hondo = 0,
    toca = 0;
  // Cada esquina que toca recibe un impulso con la masa que ve ahí (1/m + brazo²/I); `inercia` por kilo, de una caja.
  const I = (o.m.x * o.m.x + o.m.y * o.m.y + o.m.z * o.m.z) * 0.5 + 0.002;
  for (let i = 0; i < 8; i++) {
    V.set(i & 1 ? o.m.x : -o.m.x, i & 2 ? o.m.y : -o.m.y, i & 4 ? o.m.z : -o.m.z).applyQuaternion(o.q);
    const d = y0 - (o.p.y + V.y);
    if (d <= 0) continue;
    hondo = Math.max(hondo, d);
    toca++;
    W.copy(o.w).cross(V).add(o.v);
    const vn = W.y;
    if (vn >= 0) continue;
    const kn = 1 + (V.x * V.x + V.z * V.z) / I,
      j = (-(1 + (vn < -1.2 ? 0.28 : 0)) * vn) / kn,
      vt = Math.hypot(W.x, W.z),
      kt = 1 + (V.y * V.y + 0.5 * (V.x * V.x + V.z * V.z)) / I,
      f = vt > 1e-4 ? Math.min(0.55 * j, vt / kt) / vt : 0;
    S.set(-W.x * f, j, -W.z * f);
    o.v.add(S);
    o.w.addScaledVector(V.cross(S), 1 / I);
  }
  o.p.y += hondo;
  if (toca) {
    o.w.multiplyScalar(Math.exp(-(toca > 2 ? 9 : 1.5) * dt));
    if (toca > 2) o.v.multiplyScalar(Math.exp(-2.5 * dt));
  }
  o.quieta = toca && o.v.length() < 0.25 && o.w.length() < 0.5 ? (o.quieta || 0) + dt : 0;
  o.pico = hondo > 0 && !o.tocaba;
  o.tocaba = toca > 0;
}

export class Restos {
  constructor(scene, { random = Math.random } = {}) {
    this.random = random;
    this.nivel = 3;
    this.piezas = [];
    this.scene = scene;
    // Un pedacito: una chapita doblada (cuatro triángulos), la misma para todo; el vidrio es más chico y claro.
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1, 0, -0.7, 0.2, 0.35, -0.9, 1, 0, 0.1, -0.5, 0.15, 0.9], 3));
    g.setIndex([0, 3, 1, 1, 3, 2]);
    const plano = g.toNonIndexed();
    plano.computeVertexNormals();
    this.max = CHICOS[3];
    this.malla = new T.InstancedMesh(plano, new T.MeshStandardMaterial({ roughness: 0.28, metalness: 0.1, side: T.DoubleSide }), this.max);
    this.malla.name = "restos";
    this.malla.frustumCulled = false;
    this.malla.receiveShadow = true;
    this.malla.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.malla.setColorAt(0, C.setRGB(1, 1, 1));
    this.malla.count = 0;
    scene.add(this.malla);
    this.chicos = []; // { x, y, z, s, t } en el lugar de su instancia
    this.cursor = 0;
    this.reloj = 0;
    this.revisa = 0;
  }
  /** Un pedacito quieto en el piso. */
  deja(x, y, z, s, color) {
    const tope = CHICOS[this.nivel],
      i = this.cursor % tope,
      r = this.random;
    this.cursor = (i + 1) % tope;
    const o = (this.chicos[i] = { x, y: y + 0.012, z, s, t: this.reloj, giro: r() * 6.283, cae: (r() - 0.5) * 0.5, va: 0 });
    this.pone(i, o, 1);
    this.malla.setColorAt(i, C.setRGB(...color));
    this.malla.instanceColor.needsUpdate = true;
    this.malla.count = Math.max(this.malla.count, i + 1);
  }
  pone(i, o, k) {
    Q.setFromEuler(E.set(o.cae, o.giro, o.cae * 0.6));
    this.malla.setMatrixAt(i, M.compose(V.set(o.x, o.y, o.z), Q, S.setScalar(Math.max(1e-5, o.s * k))));
    this.malla.instanceMatrix.needsUpdate = true;
  }
  /**
   * Una pieza suelta. geometria en los ejes del auto (o ya centrada), matriz: la del auto; v: velocidad [x, y, z]; w: giro (rad/s).
   * propia: la geometría se tira con la pieza. hace(geometria): arma la malla, si no es una común.
   */
  suelta(geometria, material, matriz, v, w, { propia = true, sombra = true, hace = null } = {}) {
    geometria.computeBoundingBox();
    const b = geometria.boundingBox,
      c = b.getCenter(new T.Vector3()),
      m = b.getSize(new T.Vector3()).multiplyScalar(0.5);
    geometria.translate(-c.x, -c.y, -c.z);
    const malla = hace ? hace(geometria) : new T.Mesh(geometria, material);
    malla.castShadow = sombra && this.nivel > 1 && !malla.userData.sinSombra;
    malla.receiveShadow = true;
    malla.name = "pieza suelta";
    const o = { malla, p: c.applyMatrix4(matriz), q: new T.Quaternion().setFromRotationMatrix(matriz), v: new T.Vector3(...v), w: new T.Vector3(...w), m: m.clampScalar(0.012, 3), t: 0, va: 0, propia, quieta: 0 };
    malla.position.copy(o.p);
    malla.quaternion.copy(o.q);
    this.scene.add(malla);
    this.piezas.push(o);
    while (this.piezas.length > PIEZAS[this.nivel]) this.tira(this.piezas.shift());
    return o;
  }
  tira(o) {
    this.scene.remove(o.malla);
    if (o.propia) o.malla.geometry.dispose();
    if (o.malla.isInstancedMesh) o.malla.dispose();
  }
  /** ojo: { x, z, fx, fz }; auto: el propio, que patea lo que pisa. pica(o, fuerza): cuando una pieza golpea el piso. */
  update(dt, piso, ojo = null, auto = null, pica = null) {
    if (!(dt > 0)) return;
    this.reloj += dt;
    const lejos = (x, z) => {
      if (!ojo) return true;
      const dx = x - ojo.x,
        dz = z - ojo.z,
        d = Math.hypot(dx, dz);
      return d > 45 || (dx * ojo.fx + dz * ojo.fz) / (d || 1) < 0.2;
    };
    const n = dt > 0.02 ? 3 : 2;
    this.piezas = this.piezas.filter((o) => {
      o.t += dt;
      if (auto && Math.abs(o.p.x - auto.x) < 3 && Math.abs(o.p.z - auto.z) < 3 && o.t > 0.6) {
        // El auto la lleva por delante.
        const v = Math.hypot(auto.vx, auto.vz),
          dx = o.p.x - auto.x,
          dz = o.p.z - auto.z,
          a = dx * Math.sin(auto.h) - dz * Math.cos(auto.h),
          l = dx * Math.cos(auto.h) + dz * Math.sin(auto.h);
        if (v > 2 && Math.abs(l) < 0.95 && Math.abs(a) < 2.3 && o.v.length() < v * 0.6) {
          o.quieta = 0;
          o.v.set(auto.vx * 0.75 + l * 1.5 * Math.cos(auto.h), 0.8 + v * 0.05, auto.vz * 0.75 + l * 1.5 * Math.sin(auto.h));
          o.w.set((this.random() - 0.5) * v * 0.5, (this.random() - 0.5) * 6, (this.random() - 0.5) * v * 0.5);
        }
      }
      if (!(o.quieta > 0.5)) {
        const antes = -o.v.y;
        for (let i = 0; i < n; i++) {
          paso(o, dt / n, piso);
          if (o.pico && antes > 1.2) pica?.(o, antes);
        }
        o.malla.position.copy(o.p);
        o.malla.quaternion.copy(o.q);
      }
      if (o.t > VIDA && (o.va || lejos(o.p.x, o.p.z) || o.t > 2.5 * VIDA)) {
        o.va += dt;
        o.malla.scale.setScalar(Math.max(1e-3, 1 - o.va / VA));
        if (o.va > VA) return this.tira(o), false;
      }
      return true;
    });
    // Los chicos, de a poco: cinco veces por segundo.
    if (this.reloj < this.revisa) return;
    const cada = 0.2;
    this.revisa = this.reloj + cada;
    let ultimo = 0;
    for (let i = 0; i < this.chicos.length; i++) {
      const o = this.chicos[i];
      if (!o) continue;
      const edad = this.reloj - o.t;
      if (edad > VIDA + (i % 20) && (o.va || lejos(o.x, o.z) || edad > 2.5 * VIDA)) {
        o.va += cada;
        this.pone(i, o, 1 - o.va / VA);
        if (o.va > VA) {
          this.chicos[i] = null;
          continue;
        }
      }
      ultimo = i + 1;
    }
    this.malla.count = ultimo;
  }
  clear() {
    for (const o of this.piezas) this.tira(o);
    this.piezas.length = 0;
    this.chicos.length = this.cursor = this.malla.count = 0;
  }
}
const E = new T.Euler();
