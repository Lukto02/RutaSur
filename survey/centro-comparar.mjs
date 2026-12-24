// El centro antes y después en la placa: captura, dibujos, triángulos y ms por cuadro con dos versiones del distrito. La vieja se
// sirve de survey/cache/centro/viejo/ (district.js y su worker, con los import "/x.js") en lugar de /district.js.
//    GPU=1 PUERTO=5197 node survey/centro-comparar.mjs nombre,lat,lon,rumbo[,hora] ...   → survey/cache/centro/ab/<nombre>-<version>.jpg
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const base = `http://localhost:${process.env.PUERTO || 5197}`,
  dir = "survey/cache/centro/ab";
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const fin = setTimeout(() => process.exit(1), 18 * 60000);
for (const punto of process.argv.slice(2))
  for (const version of ["viejo", "nuevo"]) {
    const [n, lat, lon, rumbo = 0, hora = 14.5] = punto.split(","),
      c = await b.newContext({ viewport: { width: 1100, height: 640 } }),
      p = await c.newPage(),
      t0 = Date.now();
    p.on("pageerror", (e) => console.log(n, version, "ERROR", e.message));
    p.on("console", (m) => /CONTEXT_LOST|Shader Error/.test(m.text()) && console.log(n, version, m.text().slice(0, 600)));
    if (version === "viejo") await p.route(/\/district(\.js)?(\?.*)?$/, async (r) => r.fulfill({ contentType: "text/javascript", body: await (await fetch(base + "/survey/cache/centro/viejo/district.js")).text() }));
    try {
      await p.goto(`${base}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=${hora}`, { timeout: 60000 });
      await p.waitForFunction(() => document.querySelector("#coords").textContent && globalThis.__world?.district.parts.size > 100 && !__world.district.busy, undefined, { timeout: 120000 });
      await p.waitForTimeout(15000);
      const m = await p.evaluate(async () => {
        // main.js pone info.autoReset en false y lo vacía al empezar cada cuadro: acá se lee entero.
        const R = globalThis.__renderer.info.render, q = { calls: 0, tri: 0 };
        const t = [];
        let cuadros = 0, antes = performance.now();
        await new Promise((ok) => {
          const paso = () => {
            const h = performance.now();
            t.push(h - antes);
            antes = h;
            q.calls += R.calls;
            q.tri += R.triangles;
            if (++cuadros < 240) requestAnimationFrame(paso);
            else ok();
          };
          requestAnimationFrame(paso);
        });
        let tri = 0, visibles = 0;
        for (const { mesh } of __world.district.parts.values()) { tri += mesh.geometry.index.count / 3; visibles += mesh.visible ? 1 : 0; }
        t.sort((a, b) => a - b);
        return `${(q.calls / 240).toFixed(0)} dibujos y ${(q.tri / 240000).toFixed(0)} mil triángulos por cuadro · ${t[120].toFixed(1)} ms (p90 ${t[216].toFixed(1)}) · distrito: ${__world.district.parts.size} mallas (${visibles} visibles), ${Math.round(tri / 1000)} mil`;
      });
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(400);
      await p.screenshot({ path: `${dir}/${n}-${version}.jpg`, type: "jpeg", quality: 88 });
      console.log(n, version, m, `· ${Math.round((Date.now() - t0) / 1000)} s`);
    } catch (e) {
      console.log(n, version, "FALLÓ", e.message.split("\n")[0]);
    }
    await Promise.race([c.close(), new Promise((ok) => setTimeout(ok, 4000))]);
  }
clearTimeout(fin);
await Promise.race([b.close(), new Promise((ok) => setTimeout(ok, 3000))]);
process.exit();
