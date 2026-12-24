// Carteles y postes finos que se caen al chocarlos: se buscan sus piezas entre las mallas instanciadas de la
// tesela y se giran alrededor del pie. Las columnas de luz, los semáforos y los árboles siguen siendo sólidos.
import * as T from "three";

const M = new T.Matrix4(),
  W = new T.Matrix4(),
  V = new T.Vector3(),
  Q = new T.Quaternion(),
  axis = new T.Vector3();

/** Las piezas de un poste: [{ mesh, i, at }] y el alto de la más alta. at: su matriz en el mundo. */
export function pieces(group, x, z, r = 0.5) {
  const out = [];
  let low = Infinity,
    high = -Infinity;
  group.updateMatrixWorld?.();
  group.traverse((mesh) => {
    if (!mesh.isInstancedMesh) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, M);
      W.multiplyMatrices(mesh.matrixWorld, M);
      const e = W.elements;
      if (Math.abs(e[12] - x) > r || Math.abs(e[14] - z) > r || Math.hypot(e[0], e[1], e[2]) < 1e-4) continue;
      // Un estacionado o una planta que justo esté ahí no es parte del poste.
      mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox,
        wide = Math.max((b.max.x - b.min.x) * Math.hypot(e[0], e[1], e[2]), (b.max.z - b.min.z) * Math.hypot(e[8], e[9], e[10])),
        tall = (b.max.y - b.min.y) * Math.hypot(e[4], e[5], e[6]);
      if (wide > 1.3) continue;
      low = Math.min(low, e[13] - tall / 2);
      high = Math.max(high, e[13] + tall / 2);
      out.push({ mesh, i, at: W.clone(), inv: mesh.matrixWorld.clone().invert() });
    }
  });
  return { out, tall: high - low, base: low };
}

export class Knocked {
  falling = [];
  /** entry: el poste de World.obstacles (o[6]); vx, vz: a qué velocidad lo llevan puesto. false: no se rompe. */
  hit(group, entry, vx, vz) {
    if (entry.solid || entry.down) return false;
    const { out, tall, base } = pieces(group, entry[0], entry[1]);
    if (!out.length || tall > 3.3) {
      entry.solid = true;
      return false;
    }
    entry.down = true;
    const v = Math.hypot(vx, vz);
    this.falling.push({ out, base, x: entry[0], z: entry[1], dx: vx / v, dz: vz / v, a: 0, w: Math.min(9, 2 + v * 0.45), v: Math.min(9, v * 0.75), s: 0, spin: ((entry[0] * 7.3 + entry[1] * 3.1) % 1) * 1.6 });
    return true;
  }
  update(dt) {
    if (!dt) return;
    for (const f of this.falling) {
      f.w += 14 * Math.sin(Math.max(0.15, f.a)) * dt;
      f.a += f.w * dt;
      if (f.a > 1.5) {
        // Pica una o dos veces y queda acostado.
        f.a = 1.5;
        f.w *= -0.22;
        f.bounces = (f.bounces || 0) + 1;
      }
      f.v = Math.max(0, f.v - 9 * dt);
      f.s += f.v * dt;
      Q.setFromAxisAngle(axis.set(-f.dz, 0, f.dx).negate(), f.a);
      W.makeRotationFromQuaternion(Q);
      M.makeRotationY((f.spin * f.s) / 4);
      W.premultiply(M);
      W.multiply(M.makeTranslation(-f.x, -f.base, -f.z));
      V.set(f.x + f.dx * f.s, f.base + 0.06 * Math.min(1, f.a), f.z + f.dz * f.s);
      W.premultiply(M.makeTranslation(V.x, V.y, V.z));
      const touched = new Set();
      for (const p of f.out) {
        p.mesh.setMatrixAt(p.i, M.multiplyMatrices(W, p.at).premultiply(p.inv));
        touched.add(p.mesh);
      }
      for (const m of touched) m.instanceMatrix.needsUpdate = true;
    }
    this.falling = this.falling.filter((f) => f.v > 0.05 || (f.bounces || 0) < 3);
  }
}
