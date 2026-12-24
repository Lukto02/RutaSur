// Autos estacionados (barrio.js → parkedMeshes en models.js) cerca de un punto: para cada uno, la
// altura de la base del modelo contra el piso (World.height) bajo sus cuatro ruedas, cuánto flota y
// la inclinación de la calle, y el ángulo entre la trompa y la calle más cercana.
// Uso (con el servidor en 5194): node survey/estacionados.mjs lat lon [radio_m=60]
// Si vite recarga la página en el medio (otro agente guardó un archivo), repite hasta tres veces.
import { chromium } from "playwright";

const [lat, lon, radius = 60] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const report = ({ R }) => {
  const w = globalThis.__world,
    car = globalThis.__car,
    T = globalThis.__Raycaster && null;
  const rows = [];
  const seen = new Set();
  const meshes = [],
    scene = [];
  globalThis.__scene.traverse((o) => o.isMesh && o.visible && scene.push(o));
  globalThis.__scene.traverse((o) => o.isInstancedMesh && o.userData.parked && !o.userData.impostor && meshes.push(o));
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    // El modelo en sí: lo más bajo de cada cuarto (adelante/atrás × izquierda/derecha) y el centro
    // en x de lo que toca el piso adelante y atrás (si difieren, el modelo viene girado).
    const pos = mesh.geometry.attributes.position,
      cz = (box.min.z + box.max.z) / 2,
      cx = (box.min.x + box.max.x) / 2;
    const low = [Infinity, Infinity, Infinity, Infinity],
      touch = [[0, 0], [0, 0]],
      foot = [0, 1, 2, 3].map(() => [0, 0, 0]);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const q = (z > cz ? 0 : 2) + (x > cx ? 0 : 1);
      low[q] = Math.min(low[q], y);
      if (y < box.min.y + 0.06) {
        touch[z > cz ? 0 : 1][0] += x;
        touch[z > cz ? 0 : 1][1]++;
        foot[q][0] += x;
        foot[q][1] += z;
        foot[q][2]++;
      }
    }
    if (!seen.has(mesh.geometry.uuid) && seen.add(mesh.geometry.uuid)) rows.push(
      `modelo ${mesh.name || mesh.geometry.name || "?"} (${mesh.count}): largo ${(box.max.z - box.min.z).toFixed(2)} ancho ${(box.max.x - box.min.x).toFixed(2)}` +
        `  bajo por cuarto (del-izq del-der tras-izq tras-der) ${low.map((v) => v.toFixed(2)).join(" ")}` +
        `  x del apoyo adelante ${(touch[0][0] / (touch[0][1] || 1)).toFixed(2)} atrás ${(touch[1][0] / (touch[1][1] || 1)).toFixed(2)}` +
        `  apoyos x,z (vértices) ${foot.map(([x, z, n]) => (n ? (x / n).toFixed(2) + "," + (z / n).toFixed(2) : "-") + " (" + n + ")").join("  ")}`,
    );
    const e = new Float32Array(16);
    for (let n = 0; n < mesh.count; n++) {
      mesh.instanceMatrix.array.slice(n * 16, n * 16 + 16).forEach((v, k) => (e[k] = v));
      // Matriz columna mayor: x = columna 0, y = 1, z = 2, posición = 12-14.
      const px = e[12] + mesh.parent.matrixWorld.elements[12],
        py = e[13] + mesh.parent.matrixWorld.elements[13],
        pz = e[14] + mesh.parent.matrixWorld.elements[14];
      if (Math.hypot(px - car.x, pz - car.z) > R) continue;
      const fx = e[8],
        fz = e[10],
        sx = e[0],
        sz = e[2];
      const L = (box.max.z - box.min.z) * 0.36,
        W = (box.max.x - box.min.x) * 0.4;
      const wheels = [
        [L, W],
        [L, -W],
        [-L, W],
        [-L, -W],
      ].map(([a, b]) => w.height(px + fx * a + sx * b, pz + fz * a + sz * b));
      const base = py + box.min.y * e[5];
      // Lo dibujado bajo cada rueda: rayo de 3 m para abajo contra la escena sin los autos.
      const ray = new globalThis.__Raycaster();
      const drawn = [
        [L, W],
        [L, -W],
        [-L, W],
        [-L, -W],
      ].map(([a, b]) => {
        const X = px + fx * a + sx * b,
          Z = pz + fz * a + sz * b;
        ray.ray.origin.set(X, base + 3, Z);
        ray.ray.direction.set(0, -1, 0);
        ray.far = 6;
        const hit = ray.intersectObjects(scene, true).find((h) => !h.object.userData.parked && !h.object.isInstancedMesh && !h.object.isSprite && !h.object.isLine);
        return hit ? hit.point.y : NaN;
      });
      const near = w.nearest(px, pz, 12);
      let angle = "";
      if (near.seg) {
        const s = near.seg,
          L2 = Math.hypot(s[2] - s[0], s[3] - s[1]);
        const c = Math.abs((fx * (s[2] - s[0]) + fz * (s[3] - s[1])) / L2 / Math.hypot(fx, fz));
        angle = "torcido " + ((Math.acos(Math.min(1, c)) * 180) / Math.PI).toFixed(1) + "°  calle " + s[5] + " a " + near.d.toFixed(2) + " m";
      }
      rows.push(
        [
          mesh.name || mesh.geometry.name || "?",
          "en " + px.toFixed(1) + "," + pz.toFixed(1),
          "base " + (base - w.height(px, pz)).toFixed(2) + " sobre el piso del centro",
          "ruedas " + wheels.map((h) => (base - h).toFixed(2)).join(" "),
          "sobre lo dibujado " + drawn.map((h) => (base - h).toFixed(2)).join(" "),
          // Con la inclinación de la instancia (models.js aplica car.up): el pie de cada rueda.
          "inclinado " +
            [
              [L, W],
              [L, -W],
              [-L, W],
              [-L, -W],
            ]
              .map(([a, b], k) => (py + e[1] * b + e[5] * box.min.y + e[9] * a - drawn[k]).toFixed(2))
              .join(" "),
          "pendiente largo " + (((wheels[0] + wheels[1] - wheels[2] - wheels[3]) / 2 / (2 * L)) * 100).toFixed(1) + "%",
          "través " + (((wheels[0] + wheels[2] - wheels[1] - wheels[3]) / 2 / (2 * W)) * 100).toFixed(1) + "%",
          "minY " + box.min.y.toFixed(2),
          angle,
        ].join("  "),
      );
    }
  }
  return rows;
};
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  p.on("pageerror", (e) => console.error(e.message));
  for (let attempt = 0; ; attempt++) {
    try {
      await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 180000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 150000 });
      await p.waitForFunction(() => globalThis.__world.tile(0, 0).ortho, undefined, { timeout: 200000 }).catch(() => {});
      await p.waitForTimeout(8000);
      const out = await p.evaluate(report, { R: +radius });
      console.log(out.join("\n") || "sin autos estacionados cerca");
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
} finally {
  await browser.close();
}
