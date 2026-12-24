// Qué hay en uno o más píxeles de la vista (900x520): malla, triángulo, normales y atributos.  node survey/pixel-suelo.mjs lat,lon,rumbo salida.jpg x,y x,y ...
import { chromium } from "playwright";
const [q, out, ...P] = process.argv.slice(2), [lat, lon, rumbo = 0] = q.split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 900, height: 520 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&policia=0&trafico=0&hora=10`, { waitUntil: "commit" });
await p.waitForFunction(() => !!(globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent), undefined, { timeout: 90000 }).catch(() => {});
await p.waitForTimeout(12000);
await p.screenshot({ path: out, type: "jpeg", quality: 90 });
console.log(await p.evaluate((P) => {
  const cam = globalThis.__camera, V = cam.position.constructor, r = [];
  for (const [x, y] of P) {
    const o = cam.getWorldPosition(new V()), d = new V((x / 900) * 2 - 1, 1 - (y / 520) * 2, 0.5).unproject(cam).sub(o).normalize(), L = [];
    __scene.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.geometry.attributes.position) return;
      const g = m.geometry, A = g.attributes, I = g.index, n = I ? I.count : A.position.count, e = m.matrixWorld, a = new V(), c = new V(), f = new V();
      if (n > 3e6) return;
      for (let k = 0; k < n; k += 3) {
        const t = I ? [I.array[k], I.array[k + 1], I.array[k + 2]] : [k, k + 1, k + 2];
        a.fromBufferAttribute(A.position, t[0]).applyMatrix4(e); c.fromBufferAttribute(A.position, t[1]).applyMatrix4(e).sub(a); f.fromBufferAttribute(A.position, t[2]).applyMatrix4(e).sub(a);
        const h = d.clone().cross(f), det = c.dot(h); if (Math.abs(det) < 1e-9) continue;
        const s = o.clone().sub(a), u = s.dot(h) / det; if (u < 0 || u > 1) continue;
        const w = s.cross(c), v = d.dot(w) / det; if (v < 0 || u + v > 1) continue;
        const D = f.dot(w) / det; if (D < 0.3 || D > 400) continue;
        L.push([D, `${D.toFixed(2)} m ${(m.material.customProgramCacheKey?.() || m.material.type).replace(/\s+/g, " ").slice(0, 40)} tri ${k / 3} lados ${c.length().toFixed(1)} ${f.length().toFixed(1)} n ${A.normal ? t.map((q) => [0, 1, 2].map((j) => A.normal.getComponent(q, j).toFixed(2)).join(",")).join(" ") : "-"} otros ${Object.keys(A).filter((q) => q !== "position" && q !== "normal").map((q) => q + "=" + t.map((z) => A[q].getX(z).toFixed(2)).join("/")).join(" ")}`]);
      }
    });
    r.push(`(${x},${y})`, ...L.sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => "   " + q[1]));
  }
  return r.join("\n");
}, P.map((s) => s.split(",").map(Number))));
await b.close();
