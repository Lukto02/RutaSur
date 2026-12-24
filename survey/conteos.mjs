// Cuentas de lo que armó la tesela del punto (tile.furniture: plazas, kioscos, garitas, calles
// privadas, chapas, etc.). Uso (servidor en PUERTO, 5194 por defecto): node survey/conteos.mjs lat lon
import { chromium } from "playwright";
const [lat, lon] = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=baja`, { timeout: 180000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.furniture, undefined, { timeout: 240000 });
console.log(JSON.stringify(await p.evaluate(() => globalThis.__world.tile(0, 0).furniture)));
// Las heladeras y garitas más cercanas al punto (tile.spots), en lat,lon: para OJO= de captura.mjs.
const spots = await p.evaluate(() => {
  const w = globalThis.__world,
    t = w.tile(0, 0),
    f = ([x, z]) => [Math.round(Math.hypot(x, z)), w.ll(x, z).map((v) => v.toFixed(6)).join(" ")];
  return {
    kioscos: (t.spots?.kiosks || []).map(f).sort((a, b) => a[0] - b[0]).slice(0, 5),
    diarios: (t.spots?.news || []).map(f).sort((a, b) => a[0] - b[0]).slice(0, 5),
    refugios: (t.spots?.shelters || []).map(f).sort((a, b) => a[0] - b[0]).slice(0, 5),
    garitas: (t.spots?.gates || []).map(([, , x, z]) => f([x, z])).sort((a, b) => a[0] - b[0]).slice(0, 5),
    // Paredón de barrio cerrado que da a una calle pública (a menos de 15 m hacia afuera): el tramo y,
    // para OJO=, un punto 9 m hacia afuera (la calle de enfrente).
    paredon: (t.spots?.walls || [])
      .filter((w) => {
        const x = (w.a[0] + w.b[0]) / 2 - w.nx * 8,
          z = (w.a[1] + w.b[1]) / 2 - w.nz * 8;
        return t.roads.some((r) => {
          if (r.private || r[5] === "path") return false;
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
            s = Math.max(0, Math.min(L, ((x - r[0]) * (r[2] - r[0]) + (z - r[1]) * (r[3] - r[1])) / L));
          return Math.hypot(r[0] + ((r[2] - r[0]) * s) / L - x, r[1] + ((r[3] - r[1]) * s) / L - z) < r[4] / 2 + 3;
        });
      })
      .map((w) => {
        const x = (w.a[0] + w.b[0]) / 2,
          z = (w.a[1] + w.b[1]) / 2;
        return [Math.round(Math.hypot(x, z)), f([x, z])[1] + "  ojo " + f([x - w.nx * 9, z - w.nz * 9])[1].replace(" ", ",")];
      })
      .sort((a, b) => a[0] - b[0])
      .filter((_, k) => k % 7 === 0)
      .slice(0, 6),
  };
});
for (const [k, list] of Object.entries(spots)) for (const [d, ll] of list) console.log(k, d + " m", ll);
await browser.close();
