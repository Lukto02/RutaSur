import * as T from "three";
import { BUS_COLORS, KINDS, pickColor, vehicleGeometry, vehicleMaterial } from "../vehiculos/vehicles.js";
import { box } from "../fisica/collide.js";
import { brakeGeometry, loadedLod, modelMaterial } from "../vehiculos/models.js";

// Surveyed northbound centreline. Lanes are offsets rather than independent splines.
const route = new T.CatmullRomCurve3(
  [
    [40, 375],
    [35, 266],
    [29, 147],
    [29, 127],
    [32, 111],
    [45, 73],
    [49, 53],
    [51, 30],
    [51, -6],
    [50, -35],
    [38, -69],
    [21, -104],
    [17, -119],
    [15, -139],
    [10, -260],
    [5, -347],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
);
const length = route.getLength();
// Modelos de vehicles.js (antes, cajas redondeadas). Tipo 0: taxi porteño (sedán negro con el techo
// amarillo), 1 hatch, 2 SUV, 3 sedán, 4 colectivo. vehicles.js arma con la trompa hacia +z y acá se
// anda hacia -z: se gira media vuelta.
const KIND = ["sedan", "hatch", "suv", "sedan", "bus"];
// Con los modelos glTF cargados (models.js), hatch, SUV, sedán y colectivo son Gol, 208, Corolla y
// Mercedes O 405 (la franja de abajo con el color de la línea); el taxi (negro con el techo amarillo)
// es el Corolla (MODELS.taxi).
const REAL = ["taxi", "gol", "p208", "corolla", "o405"];
const material = vehicleMaterial();
function model(type, count) {
  const real = REAL[type] && loadedLod.get(REAL[type]);
  if (real) return { g: brakeGeometry(real, count).rotateY(Math.PI), mat: modelMaterial(real), half: real.L / 2 };
  const g = vehicleGeometry(KIND[type], { taxi: type === 0, lod: 1 }).rotateY(Math.PI);
  return { g, mat: material, half: KINDS[KIND[type]].L / 2 };
}
export class Traffic {
  constructor(root) {
    this.vehicles = [];
    const lanes = [
      [-4.95, 10.4, 19],
      [-1.68, 12.2, 42],
      [4.95, 8.4, 30],
    ];
    const shadow = document.createElement("canvas").getContext("2d");
    shadow.canvas.width = shadow.canvas.height = 64;
    const gradient = shadow.createRadialGradient(32, 32, 14, 32, 32, 32);
    gradient.addColorStop(0, "#000c");
    gradient.addColorStop(1, "#0000");
    shadow.fillStyle = gradient;
    shadow.fillRect(0, 0, 64, 64);
    const shade = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: new T.CanvasTexture(shadow.canvas),
    });
    shade.userData.local = true;
    const shared = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const dummy = new T.Object3D();
    const slots = lanes.flatMap(([lane, speed, offset], i) =>
      Array.from({ length: 11 }, (_, k) => ({
        lane,
        speed,
        s: (length + 250 + offset + (k * length) / 11) % length,
        type: i === 2 && k % 4 === 0 ? 4 : (i + k) % 4,
      })),
    );
    for (let i = 0; i < KIND.length; i++) {
      const list = slots.filter((o) => o.type === i);
      const { g, mat, half } = model(i, list.length);
      const mesh = new T.InstancedMesh(g, mat, list.length);
      const contact = new T.InstancedMesh(shared, shade, list.length);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = contact.frustumCulled = false;
      root.add(mesh, contact);
      list.forEach((o, k) =>
        this.vehicles.push({
          ...o,
          k,
          mesh,
          contact,
          x: 0,
          z: 0,
          half,
        }),
      );
      // Color de cada uno: el parque argentino; los taxis negros y los colectivos de su línea.
      list.forEach((o, k) =>
        mesh.setColorAt(
          k,
          new T.Color(i === 0 ? 0x16181b : i === 4 ? BUS_COLORS[(k * 3) % BUS_COLORS.length] : pickColor(k * 37 + i * 11 + 5)),
        ),
      );
    }
    this.dummy = dummy;
    this.tick(0, Infinity, Infinity);
  }
  // ground(x, z): altura de la calle sobre la base del Obelisco (22 m) en coordenadas locales; sin ella, 0.
  tick(dt, x, z, ground) {
    const dummy = this.dummy;
    for (const o of this.vehicles) {
      const gap = (x - o.x) * o.dx + (z - o.z) * o.dz;
      const side = Math.abs((x - o.x) * o.dz - (z - o.z) * o.dx);
      const following =
        dt > 0 &&
        this.vehicles.some(
          (v) =>
            v !== o &&
            v.lane === o.lane &&
            (v.s - o.s + length) % length < o.half + v.half + 3,
        );
      if (!following && !(gap > 0 && gap < o.half + 5 && side < 2.4))
        o.s = (o.s + o.speed * dt) % length;
      const t = o.s / length,
        p = route.getPointAt(t),
        d = route.getTangentAt(t);
      o.dx = d.x;
      o.dz = d.z;
      o.x = p.x - d.z * o.lane;
      o.z = p.z + d.x * o.lane;
      const y = ground ? ground(o.x, o.z) || 0 : 0;
      o.y = y;
      dummy.position.set(o.x, 0.02 + y, o.z);
      dummy.rotation.y = Math.atan2(-d.x, -d.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      o.mesh.setMatrixAt(o.k, dummy.matrix);
      dummy.position.y = 0.061 + y;
      dummy.scale.set(o.type === 4 ? 4.3 : 3.4, 1, o.half * 3.25);
      dummy.updateMatrix();
      o.contact.setMatrixAt(o.k, dummy.matrix);
      o.mesh.instanceMatrix.needsUpdate =
        o.contact.instanceMatrix.needsUpdate = true;
    }
  }
  // Los autos y colectivos del tránsito como cajas (collide.js); (x, z) en coordenadas locales y
  // (ox, oz) el corrimiento al mundo.
  obstacles(x, z, R, out, ox, oz) {
    for (const o of this.vehicles) {
      if (Math.abs(x - o.x) > o.half + R + 1.3 || Math.abs(z - o.z) > o.half + R + 1.3) continue;
      box(out, o.x + ox, o.z + oz, o.dx, o.dz, o.half, o.type === 4 ? 1.25 : 0.9);
    }
  }
  hit(x, z) {
    return this.vehicles.some(
      (o) =>
        Math.abs((x - o.x) * o.dx + (z - o.z) * o.dz) < o.half + 1.45 &&
        Math.abs((x - o.x) * o.dz - (z - o.z) * o.dx) <
          (o.type === 4 ? 2 : 1.7),
    );
  }
}
