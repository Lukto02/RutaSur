// A qué altura están los autos estacionados cercanos sobre el suelo DIBUJADO: PUERTO=5197 GPU=1 node survey/estacionados-piso.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const q of process.argv.slice(2)) {
  const [lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 480, height: 270 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=0&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !!globalThis.__world?.tile(__car.x, __car.z), undefined, { timeout: 120000 });
  await p.waitForTimeout(12000);
  console.log(q, await p.evaluate(async (process_quien) => {
    const T = await import("/node_modules/three/build/three.module.js"), s = __scene, autos = [], pisos = [];
    s.updateMatrixWorld();
    s.traverse((m) => {
      if (m.isInstancedMesh && m.userData.parked && !m.userData.impostor) {
        const M = new T.Matrix4();
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, M); M.premultiply(m.matrixWorld);
          const e = M.elements, d = Math.hypot(e[12] - __car.x, e[14] - __car.z);
          if (d < 60) autos.push({ x: e[12], y: e[13], z: e[14], d, fx: e[8], fz: e[10], fy: e[9] });
        }
      } else if (m.isMesh && !m.isInstancedMesh && m.visible) pisos.push(m);
    });
    const R = new T.Raycaster(), out = [];
    for (const a of autos.sort((p, q) => p.d - q.d).slice(0, 8)) {
      const g = [1.3, -1.3].map((k) => {
        R.set(new T.Vector3(a.x + a.fx * k, a.y + 0.5, a.z + a.fz * k), new T.Vector3(0, -1, 0)); R.far = 2;
        const h = R.intersectObjects(pisos, false)[0];
        return h ? (a.y + a.fy * k - h.point.y).toFixed(3) + " " + (h.object.name || h.object.material.name || h.object.material.type).slice(0, 14) + (process_quien ? " " + JSON.stringify({ c: h.object.material.customProgramCacheKey?.().slice(0, 40), par: h.object.parent?.name, n: h.object.geometry.attributes.position.count, cara: [h.face.a, h.face.b, h.face.c].map((i) => [0, 1, 2].map((k) => +(h.object.geometry.attributes.position.array[3 * i + k] + h.object.matrixWorld.elements[12 + k] - [a.x, a.y, a.z][k]).toFixed(2))), col: h.object.geometry.attributes.color ? [0, 1, 2].map((k) => +h.object.geometry.attributes.color.getComponent(h.face.a, k).toFixed(2)) : null }) : "") : "nada";
      });
      out.push(`${a.d.toFixed(0)} m: ${g.join(" | ")}`);
    }
    return out.join("\n   ");
  }, !!process.env.QUIEN).catch((e) => e.message.slice(0, 300)));
  await p.close();
}
await b.close();
