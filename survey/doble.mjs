// Edificios de la tesela encimados con los del centro (district.js): mallas de pared de cada tesela y cuántos vértices caen en su zona.
//    GPU=1 node survey/doble.mjs lat lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.waitForTimeout(12000);
console.log(JSON.stringify(await p.evaluate(() => {
  const W = __world, out = [];
  for (const [k, t] of W.tiles) {
    let n = 0, dentro = 0, cerca = [];
    const nh = t.neighborhood;
    t.group.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.userData.wall) return;
      const a = o.geometry.attributes.position; o.updateMatrixWorld();
      const v = new __T.Vector3();
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); n++; if (W.district.covers(v.x, v.z)) { dentro++; if (cerca.length < 6 && i % 97 === 0) cerca.push([Math.round(v.x), Math.round(v.y), Math.round(v.z), o.material.name || Object.keys(o.geometry.attributes).join()]); } }
    });
    out.push({ k, casas: nh?.data?.length ?? null, pared: n, dentro, cerca, centro: W.district.covers(t.mx, t.mz), overture: !!t.overture });
  }
  return { activo: W.district.active, partes: W.district.parts.size, out };
})));
await b.close();
