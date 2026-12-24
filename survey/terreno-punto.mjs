// Mira de cerca un punto que survey/terreno.mjs marcó como "peor": a lo largo de la calle más
// cercana, cada 0,5 m de −8 a +8 m, la altura del terreno ajustado (world.height), la del DEM sin
// ajustar (tile.terrain.base), la calzada elevada de nearest (lift), la tesela y la clase de calle.
//   node survey/terreno-punto.mjs lat lon x z [extra de la dirección]
import { chromium } from "playwright";
import { intentos, Recarga } from "./juego.mjs";

const [lat, lon, x, z, extra = ""] = process.argv.slice(2);
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 480, height: 320 } });
  const url = `http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0${extra ? "&" + extra : ""}`;
  const rows = await intentos(p, url, async () => {
    await p.waitForFunction(() => globalThis.__world.tiles.size >= 4, undefined, { timeout: 240000 }).catch(() => 0);
    await p.waitForTimeout(3000);
    if (!(await p.evaluate(() => !!(globalThis.__world && globalThis.__marca)).catch(() => false))) throw new Recarga("recargó");
    return p.evaluate(
      ([x, z]) => {
        const w = globalThis.__world,
          q = w.nearest(x, z, 30);
        const s = q.seg,
          L = Math.hypot(s[2] - s[0], s[3] - s[1]),
          dx = (s[2] - s[0]) / L,
          dz = (s[3] - s[1]) / L;
        const out = [];
        let last = 0;
        // A lo largo (de −8 a 8 m) y después de costado (de −30 a 30 m, cada 1 m).
        for (let t = -8; t <= 68; t += t < 8 ? 0.5 : 1) {
          const across = t > 8,
            o = t - 38,
            a = across ? x - dz * o : x + dx * t,
            b = across ? z + dx * o : z + dz * t,
            n = w.nearest(a, b, 12, last),
            tile = w.tile(a, b);
          last = n.lift || 0;
          out.push({
            t: across ? "c" + o : t,
            h: +w.height(a, b).toFixed(3),
            base: +(tile?.terrain?.base(a, b) ?? NaN).toFixed(3),
            lift: +last.toFixed(3),
            cls: n.kind,
            ramp: !!n.seg?.ramp,
            bridge: n.seg?.bridge || 0,
            tile: tile ? Math.round(tile.X) + "," + Math.round(tile.Z) : "-",
          });
        }
        return out;
      },
      [+x, +z],
    );
  });
  for (const r of rows) console.log(Object.values(r).join("\t"));
} finally {
  await browser.close();
}
