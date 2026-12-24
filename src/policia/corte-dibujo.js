// El corte de calle de la policía (police.js `corte`): los conos y la tira de pinches. Los patrulleros son autos de city.js.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

let kit = null;
function piezas() {
  if (kit) return kit;
  const pinta = (g, color) => {
      const c = new T.Color(color),
        n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      return g.setAttribute("color", new T.BufferAttribute(a, 3));
    },
    cono = [pinta(new T.BoxGeometry(0.36, 0.04, 0.36).translate(0, 0.02, 0), 0x1c1d20)];
  for (const [y, a, b, h, c] of [[0.04, 0.14, 0.105, 0.22, 0xf0551c], [0.26, 0.105, 0.08, 0.16, 0xf4f4f0], [0.42, 0.08, 0.025, 0.28, 0xf0551c]]) cono.push(pinta(new T.CylinderGeometry(b, a, h, 10).translate(0, y + h / 2, 0), c));
  // Un metro de tira: la base articulada y las púas.
  const tira = [pinta(new T.BoxGeometry(0.98, 0.03, 0.34).translate(0, 0.025, 0), 0xd8b21c)];
  for (let i = 0; i < 6; i++) for (const s of [-0.09, 0.09]) tira.push(pinta(new T.ConeGeometry(0.018, 0.07, 5).translate(-0.42 + i * 0.165, 0.07, s), 0xb9bec4));
  return (kit = { cono: mergeGeometries(cono), tira: mergeGeometries(tira), pintura: new T.MeshLambertMaterial({ vertexColors: true }) });
}
const M = new T.Object3D();

export class CorteDibujo {
  /** c: police.corte; y(x, z): el alto del piso. */
  constructor(c, scene, y) {
    const K = piezas();
    this.c = c;
    this.y = y;
    this.root = new T.Group();
    this.root.name = "Corte policial";
    this.conos = c.conos.map(([x, z]) => ({ x, y: y(x, z), z, v: null, giro: 0, vuelco: 0 }));
    const malla = (g, n) => {
      const m = new T.InstancedMesh(g, K.pintura, n);
      m.castShadow = true;
      m.frustumCulled = false;
      m.userData.shared = true;
      this.root.add(m);
      return m;
    };
    this.malla = malla(K.cono, this.conos.length);
    this.poner();
    if (c.pinches) {
      const { ax, az, bx, bz } = c.pinches,
        L = Math.hypot(bx - ax, bz - az),
        n = Math.max(1, Math.round(L)),
        t = malla(K.tira, n);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n,
          x = ax + (bx - ax) * k,
          z = az + (bz - az) * k;
        M.position.set(x, y(x, z), z);
        M.rotation.set(0, Math.atan2(-(bz - az), bx - ax), 0);
        M.scale.set(L / n, 1, 1);
        M.updateMatrix();
        t.setMatrixAt(i, M.matrix);
      }
      M.scale.set(1, 1, 1);
    }
    scene.add(this.root);
  }
  poner() {
    this.conos.forEach((o, i) => {
      M.position.set(o.x, o.y, o.z);
      M.rotation.set(o.vuelco, o.giro, 0);
      M.updateMatrix();
      this.malla.setMatrixAt(i, M.matrix);
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
  /** p: el auto propio. Los conos vuelan; devuelve la velocidad del golpe más fuerte del cuadro (para el sonido). */
  update(dt, p) {
    if (!(dt > 0)) return 0;
    const s = Math.sin(p.h),
      c = -Math.cos(p.h),
      v = Math.hypot(p.vx, p.vz);
    let golpe = 0,
      movio = false;
    for (const o of this.conos) {
      if (!o.v) {
        const dx = o.x - p.x,
          dz = o.z - p.z;
        if (v < 0.6 || Math.abs(dx * s + dz * c) > 2.4 || Math.abs(dx * -c + dz * s) > 1) continue;
        o.v = [p.vx * 0.8 + dx, 1 + Math.min(3.2, v * 0.3), p.vz * 0.8 + dz];
        golpe = Math.max(golpe, v);
      }
      if (o.quieto) continue;
      movio = true;
      o.v[1] -= 9.8 * dt;
      o.x += o.v[0] * dt;
      o.y += o.v[1] * dt;
      o.z += o.v[2] * dt;
      o.vuelco += 7 * dt;
      o.giro += 4 * dt;
      const piso = this.y(o.x, o.z) + 0.12;
      if (o.y < piso) {
        o.y = piso;
        o.v = [o.v[0] * 0.55, Math.abs(o.v[1]) * 0.3, o.v[2] * 0.55];
        if (Math.hypot(...o.v) < 0.5) {
          o.quieto = true;
          o.vuelco = Math.PI / 2;
        }
      }
    }
    if (movio) this.poner();
    return golpe;
  }
  dispose() {
    // Las geometrías son de todos los cortes: no se sueltan; las matrices de cada malla, sí.
    for (const m of this.root.children) m.dispose();
    this.root.removeFromParent();
  }
}
