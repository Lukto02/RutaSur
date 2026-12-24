// Huellas de edificios a menos de R m del punto (lat, lon), como las arma el juego: lados del
// rectángulo mínimo, alto, área, vértices y marcas (zona, escuela, monoblock…). Para averiguar por
// qué un edificio sale raro. Uso (servidor en PUERTO, 5194 por defecto):
//   node survey/huellas.mjs lat lon [R=25]
import { chromium } from "playwright";
const [lat, lon, R = 25] = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=baja`, { timeout: 180000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.neighborhood, undefined, { timeout: 240000 });
await p.waitForTimeout(3000);
const out = await p.evaluate((R) => {
  const list = [];
  for (const t of globalThis.__world.tiles.values())
    for (const cell of t.neighborhood?.cells.values() || [])
      for (const h of cell.houses || []) {
        if (Math.hypot(h.x, h.z) > R) continue;
        const v = h.vertices;
        // Rectángulo mínimo: el mejor de los ejes de cada lado.
        let best = null;
        for (let k = 0; k < v.length; k++) {
          const [a, b] = v[k],
            [c, d] = v[(k + 1) % v.length],
            L = Math.hypot(c - a, d - b);
          if (L < 0.5) continue;
          const ux = (c - a) / L,
            uz = (d - b) / L;
          let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
          for (const [x, z] of v) {
            const u = x * ux + z * uz,
              w = -x * uz + z * ux;
            u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w);
          }
          const area = (u1 - u0) * (w1 - w0);
          if (!best || area < best.area) best = { area, L: u1 - u0, W: w1 - w0 };
        }
        const flags = Object.entries(h)
          .filter(([k, val]) => !["vertices", "x", "z", "h", "area", "roof", "balconies", "awnings", "y"].includes(k) && val !== undefined && val !== null && typeof val !== "object" && typeof val !== "function")
          .map(([k, val]) => `${k}=${typeof val === "number" ? Math.round(val * 100) / 100 : val}`);
        list.push(
          `(${h.x.toFixed(1)}, ${h.z.toFixed(1)}) a ${Math.hypot(h.x, h.z).toFixed(1)} m · h ${h.h?.toFixed(1)} · ${best ? best.L.toFixed(1) + " × " + best.W.toFixed(1) : "?"} m · ${v.length} vért · ${flags.join(" ")}`,
        );
      }
  return list;
}, R);
console.log(out.join("\n"));
await browser.close();
