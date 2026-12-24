// Calzadas de mano única con la otra mano al lado (avenidas con cantero) cerca de un punto: ancho
// del juego, distancia entre ejes y, si la ortofoto ya midió el asfalto, dónde están sus bordes
// (seg.paved = [borde izquierdo, borde derecho] en metros desde el eje, en la convención de pt) y
// cuánto se corrió el eje (seg.axisShift).
// Uso (con el servidor en 5194): node survey/calzadas.mjs lat lon [radio_m=80]
// Si vite recarga la página en el medio (otro agente guardó un archivo), repite hasta tres veces.
import { chromium } from "playwright";

const [lat, lon, radius = 80] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const report = ({ R }) => {
  const w = globalThis.__world,
    car = globalThis.__car;
  const rows = [];
  for (const t of w.tiles.values()) {
    if (!t?.roads) continue;
    for (const r of t.roads) {
      if (!r.oneway || !r.partner) continue;
      const mx = (r[0] + r[2]) / 2,
        mz = (r[1] + r[3]) / 2;
      if (Math.hypot(mx - car.x, mz - car.z) > R) continue;
      rows.push(
        [
          r[5],
          Math.hypot(r[2] - r[0], r[3] - r[1]).toFixed(0) + "m",
          "w " + r[4].toFixed(1),
          "ejes " + (r.islandD ?? 0).toFixed(1),
          "cantero " + ((r.islandD ?? 0) - (r[4] + r.partner[4]) / 2).toFixed(1),
          "lado " + r.island,
          r.paved ? "asfalto " + r.paved.map((v) => v.toFixed(2)).join(" a ") : "sin medir",
          r.axisShift ? "corrido " + r.axisShift.toFixed(2) : "",
          "en " + mx.toFixed(0) + "," + mz.toFixed(0),
        ].join("  "),
      );
      // Perfil de través medido (si ortho.worker.js lo devuelve): una cifra por franja de 0,5 m
      // de -16 a 16 m, 0-9 = décimas de asfalto, "." sin dato, "|" el eje.
      if (r.profile)
        rows.push(
          "   " +
            Array.from(r.profile, (v, b) => (b === 32 ? "|" : "") + (v === 255 ? "." : Math.min(9, Math.floor(v / 10)))).join(""),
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
      await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 90000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 150000 });
      await p.waitForFunction(() => globalThis.__world.tile(0, 0).ortho, undefined, { timeout: 200000 }).catch(() => {});
      await p.waitForTimeout(3000);
      const out = await p.evaluate(report, { R: +radius });
      console.log(out.join("\n") || "sin calzadas de mano única con pareja");
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
    }
  }
} finally {
  await browser.close();
}
