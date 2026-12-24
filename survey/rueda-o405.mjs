// Extensión de cada rueda del colectivo respecto del centro que se le calculó, y a qué distancia del eje queda su dibujo.
import { chromium } from "playwright";
const b = await chromium.launch(), p = await b.newPage();
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/taller-vacio.html`).catch(() => {}); await p.setContent("<p>r</p>");
console.log(await p.evaluate(async () => {
  const m = await import("/src/vehiculos/models.js"), out = [];
  for (const lod of [false, true]) { const q = (await m.loadModels({ lod })); for (const [nom, q0] of q) { const q = q0;
    for (const w of q.wheels) { const g = w.geometry, P = g.attributes.position; g.computeBoundingBox(); const B = g.boundingBox, H = {}, lejos = [9, -9, 9, -9]; let n = 0, sx = 0, sz = 0, peor = 0, bien;
      for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getY(i), P.getZ(i)); peor = Math.max(peor, r); H[r.toFixed(1)] = (H[r.toFixed(1)] || 0) + 1; }
      // Ajuste: el centro z de los puntos más bajos y más altos (la cubierta).
      const alto = []; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i)) > w.r * 0.93) alto.push(P.getZ(i)); alto.sort((a, b) => a - b);
      { let sxz = 0, szz = 0; for (let i = 0; i < P.count; i++) if (Math.hypot(P.getY(i), P.getZ(i)) > w.r * 0.85) sxz += P.getX(i) * P.getZ(i), szz += P.getZ(i) ** 2; sx = (Math.atan(sxz / szz) * 180) / Math.PI; }
      if (peor < w.r * 1.06 && Math.abs(sx) < 1.5) { bien = (globalThis.__b = (globalThis.__b || 0) + 1); continue; }
      out.push(`${nom} torcida ${sx.toFixed(1)}° ${lod ? "liv" : "comp"} x ${w.x.toFixed(2)} z ${w.z.toFixed(2)} caja x ${B.min.x.toFixed(2)}..${B.max.x.toFixed(2)} y ${B.min.y.toFixed(2)}..${B.max.y.toFixed(2)} z ${B.min.z.toFixed(2)}..${B.max.z.toFixed(2)} radio máx ${peor.toFixed(2)} centro z de la cubierta ${alto.length ? ((alto[0] + alto.at(-1)) / 2).toFixed(3) : "-"} hist ${'' }`); } } }
  return `bien ${globalThis.__b}\n` + out.join("\n");
}).catch((e) => e.message)); await b.close(); process.exit();
