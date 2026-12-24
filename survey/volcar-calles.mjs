// Vuelca los tramos de calle que armó el juego alrededor de un punto (todas las teselas cargadas), con
// sus alturas (start, end), puente, rama, mano y ancho, a survey/cache/cruces/<nombre>-calles.json,
// para probar en node la lógica de alturas (survey/alturas-ramas.mjs) con la red real.
//   node survey/volcar-calles.mjs nombre lat lon
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [name, lat, lon] = process.argv.slice(2);
const port = process.env.PUERTO || 5194;
const dir = new URL("./cache/cruces/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
  await p.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=0`, { timeout: 180000 });
  let data = null;
  for (let attempt = 0; attempt < 6 && !data; attempt++) {
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 300000 }).catch(() => 0);
    await p.waitForTimeout(4000);
    data = await p
      .evaluate(() => {
        const w = globalThis.__world,
          out = [];
        for (const [key, t] of w.tiles)
          for (const r of t.roads || [])
            out.push({
              tile: key,
              p: r.slice(0, 6),
              ramp: r.ramp,
              oneway: r.oneway,
              bridge: r.bridge,
              level: r.level,
              start: r.start,
              end: r.end,
              lengthM: r.lengthM,
              abutA: r.abutA,
              abutB: r.abutB,
              way: r.way,
              name: r.name,
              ring: !!r.ring,
            });
        return { ll: w.ll(0, 0), size: w.size, roads: out };
      })
      .catch(() => null);
  }
  if (!data) throw new Error("no cargó");
  writeFileSync(new URL(`${name}-calles.json`, dir), JSON.stringify(data));
  console.log(name, data.roads.length, "tramos");
} finally {
  await browser.close();
}
