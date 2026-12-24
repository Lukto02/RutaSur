// Cuántas ruedas y cuánto miden los autos livianos (tránsito y estacionados): PUERTO=5197 node survey/ruedas-flota.mjs
import { chromium } from "playwright";
const b = await chromium.launch(), p = await b.newPage();
p.on("console", (m) => m.type() === "warning" && console.log(m.text().slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/taller-vacio.html`).catch(() => {});
await p.setContent("<p>ruedas</p>");
console.log(await p.evaluate(async () => {
  const m = await import("/src/vehiculos/models.js"), out = [];
  for (const lod of [false, true]) {
    const l = await m.loadModels({ lod });
    for (const [n, q] of l) {
      const g = m.fullGeometry(q); g.computeBoundingBox();
      out.push(`${lod ? "liviano " : "completo"} ${n.padEnd(8)} ruedas ${q.wheels.length} ${q.wheels.map((w) => `(${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)} r${w.r.toFixed(2)} v${w.geometry.attributes.position.count})`).join(" ")} piso ${g.boundingBox.min.y.toFixed(2)}`);
    }
  }
  return out.join("\n");
}).catch((e) => e.message));
await b.close();
