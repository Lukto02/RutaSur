// Corte del terreno de costado a la calle más cercana: node survey/corte.mjs lat,lon [metros a cada lado] [cada cuántos metros a lo largo]
// "#": sobre una calzada. Imprime 6 cortes seguidos, para ver dientes en un talud.
import { chromium } from "playwright";
const [lat, lon] = process.argv[2].split(","), W = +(process.argv[3] || 24), PASO = +(process.argv[4] || 3);
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
try {
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 40000 });
  await p.waitForFunction(() => globalThis.__world && __world.tile(0, 0), undefined, { timeout: 70000 });
  console.log(await p.evaluate(async ([W, PASO]) => {
    const { closest } = await import("/src/fisica/physics.js"), w = __world, t = w.tile(0, 0), out = [];
    let m = null;
    for (const r of t.roads) { const q = closest(0, 0, r); if (r[5] !== "service" && (!m || q.d < m.q.d)) m = { r, q }; }
    const r = m.r, L = Math.hypot(r[2] - r[0], r[3] - r[1]), dx = (r[2] - r[0]) / L, dz = (r[3] - r[1]) / L;
    out.push(`calle ${r.name || ""} ${r[5]} ancho ${r[4].toFixed(1)} una mano ${!!r.oneway}`);
    const cerca = t.roads.filter((q) => q !== r && closest(m.q.x, m.q.z, q).d < W).map((q) => `${q.name || "-"} ${q[5]} a ${closest(m.q.x, m.q.z, q).d.toFixed(0)} m${q.bridge ? " puente" : ""}`);
    out.push("cerca: " + [...new Set(cerca)].slice(0, 10).join(" | "));
    out.push("lado   " + Array.from({ length: W + 1 }, (_, i) => String(i * 2 - W).padStart(6)).join(""));
    for (let k = 0; k < 6; k++) {
      let f = "";
      for (let i = -W; i <= W; i += 2) {
        const x = m.q.x + dx * k * PASO - dz * i, z = m.q.z + dz * k * PASO + dx * i, s = t.roads.some((q) => closest(x, z, q).d < q[4] / 2);
        f += ((s ? "#" : "") + w.height(x, z).toFixed(2)).padStart(6);
      }
      out.push(`+${k * PASO} m`.padEnd(7) + f);
    }
    return out.join("\n");
  }, [W, PASO]));
} catch (e) { console.log(e.message.slice(0, 300)); }
await b.close(); process.exit();
