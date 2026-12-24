// Cómo cambia la ruta al entrar a un pueblo: sigue la calzada desde el punto y cada 100 m cuenta casas a 130 m, frentes con
// cordón, árboles y columnas de luz a los costados y la velocidad del tránsito. Los cambios tienen que ser de a poco.
//   GPU=1 node survey/entrada-pueblo.mjs nombre,lat,lon,rumbo ...     (METROS=1600, FOTO=carpeta, SIN=1: sin lo de borde.js)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { intentos, gameWait } from "./juego.mjs";

const PUERTO = process.env.PUERTO || 5197,
  METROS = +(process.env.METROS || 1600);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const a of process.argv.slice(2)) {
  const [name, lat, lon, h] = a.split(",");
  const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
  if (process.env.SIN)
    await p.route(/\/borde\.js(\?|$)/, async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: (await res.text()).replace("return (x, z) => {", "return (x, z) => { return 1;") });
    });
  try {
    await intentos(p, `http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&rumbo=${h}&hora=13`, async () => {
      await p.waitForFunction(() => globalThis.__world.tile(0, 0)?.ortho, undefined, { timeout: 25000 }).catch(() => 0);
      await gameWait(p, 5);
      if (process.env.FOTO) {
        await p.keyboard.press("KeyH");
        await p.waitForTimeout(600);
        await p.screenshot({ path: `${process.env.FOTO}/${name}${process.env.SIN ? "-sin" : ""}.jpg`, type: "jpeg", quality: 85 });
      }
      const rows = await p.evaluate((METROS) => {
        const w = globalThis.__world,
          c = globalThis.__car,
          tiles = [...w.tiles.values()];
        let x = c.x,
          z = c.z,
          ux = Math.sin(c.h),
          uz = -Math.cos(c.h);
        const casas = tiles.flatMap((t) => t.neighborhood?.data || []),
          luces = tiles.flatMap((t) => { const l = []; for (let k = 0; k < (t.lamps?.length || 0); k += 3) l.push([t.lamps[k], t.lamps[k + 2]]); return l; }),
          troncos = tiles.flatMap((t) => [...(t.treePosts?.values?.() || [])].flat());
        const rows = [];
        for (let d = 0; d < METROS; d += 100) {
          const row = { d, casas: 0, cordon: 0, n: 0, luces: new Set(), arboles: new Set(), v: null };
          // Las veredas de barrio.js se arman a menos de 305 m del auto: acá, a medida que se avanza.
          for (const t of tiles) t.barrio?.update(x, z);
          for (let k = 0; k < 20; k++) {
            x += ux * 5;
            z += uz * 5;
            const q = w.nearest(x, z, 14, 0);
            if (!q.seg) continue;
            const L = Math.hypot(q.seg[2] - q.seg[0], q.seg[3] - q.seg[1]) || 1;
            let sx = (q.seg[2] - q.seg[0]) / L,
              sz = (q.seg[3] - q.seg[1]) / L;
            if (sx * ux + sz * uz < 0) (sx = -sx), (sz = -sz);
            // Una transversal no cambia el rumbo.
            if (sx * ux + sz * uz > 0.8) (ux = sx), (uz = sz), (x = q.x), (z = q.z), (row.v = q.seg.maxspeed || q.seg[5]);
            for (const s of [-1, 1]) {
              const a = x - uz * s * (q.w / 2 + 0.12),
                e = z + ux * s * (q.w / 2 + 0.12);
              row.n++;
              if (w.curb(a, e, w.height(a, e)) > w.height(a, e) + 0.05) row.cordon++;
            }
            const near = (list, R, set) => list.forEach((o, i) => Math.hypot(o[0] - x, o[1] - z) < R && set.add(i));
            near(luces, 14, row.luces);
            near(troncos, 14, row.arboles);
          }
          row.casas = casas.filter((o) => Math.hypot(o.x - x, o.z - z) < 130).length;
          rows.push([d, row.casas, row.n ? Math.round((row.cordon / row.n) * 100) : "-", row.arboles.size, row.luces.size, row.v].join("\t"));
        }
        return rows;
      }, METROS);
      console.log(`\n== ${name}${process.env.SIN ? " (sin borde.js)" : ""}\nm\tcasas\tcordón%\tárboles\tluces\tvelocidad\n${rows.join("\n")}`);
    });
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await b.close();
