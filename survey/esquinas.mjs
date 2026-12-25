// Esquinas como se ven desde el auto: en cada lugar busca las más cercanas (las de semáforo y las comunes) y saca, para cada una, la vista del que
// llega por la calle más ancha a 24 m y otra desde 11 m de alto.
//   GPU=1 PUERTO=5197 [CUANTAS=1] [URL_EXTRA=calle=0] [CALIDAD=alta] [HORA=15] node survey/esquinas.mjs carpeta nombre,lat,lon ...
// Salen nombre-l1.jpg (con luz), nombre-l1a.jpg (de arriba), nombre-c1.jpg (común)... e imprime dónde es cada una.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...L] = process.argv.slice(2), { PUERTO = 5197, CUANTAS = 1, CALIDAD = "alta", HORA = 15, URL_EXTRA = "", ASIENTA = 7000 } = process.env;
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), cx = await b.newContext({ viewport: { width: 1100, height: 640 } });
for (const l of L) {
  const [n, lat, lon] = l.split(","), p = await cx.newPage(), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => (m.type() === "error" || /CONTEXT_LOST|Shader Error/.test(m.text())) && !/Failed to load resource/.test(m.text()) && errores.add(m.text().slice(0, 600)));
  try {
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=${HORA}&policia=0${URL_EXTRA ? "&" + URL_EXTRA : ""}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 200000 });
    await p.waitForFunction(() => !__world.pending.size, undefined, { timeout: 60000 }).catch(() => 0);
    await p.waitForTimeout(+ASIENTA);
    await p.keyboard.press("KeyH");
    const V = await p.evaluate((cuantas) => {
      const W = __world, c = __coche.position, N = new Map(), k = (x, z) => Math.round(x / 1.5) + "," + Math.round(z / 1.5), out = [];
      for (const t of W.tiles.values()) for (const r of t.roads || []) if (["primary", "secondary", "tertiary", "minor", "trunk"].includes(r[5]) && !r.bridge && !r.ramp && !r.dirt) for (const [x, z, u, v] of [[r[0], r[1], r[2], r[3]], [r[2], r[3], r[0], r[1]]]) {
        const L = Math.hypot(u - x, v - z), q = N.get(k(x, z)) || N.set(k(x, z), { x, z, b: [] }).get(k(x, z));
        if (!q.b.some((o) => o.r[0] === r[0] && o.r[1] === r[1] && o.r[2] === r[2] && o.r[3] === r[3])) q.b.push({ r, L, dx: (u - x) / L, dz: (v - z) / L });
      }
      const luz = [...W.tiles.values()].flatMap((t) => t.signals || []), listas = { l: [], c: [] };
      for (const q of N.values()) { if (q.b.length < 3) continue; const d = Math.hypot(q.x - c.x, q.z - c.z); if (d > 330) continue; const br = q.b.filter((o) => o.L > 34 && (!o.r.oneway || (o.r[0] === q.x) === (o.r.oneway === -1))).sort((a, z) => z.r[4] - a.r[4])[0]; if (!br) continue; listas[luz.some((s) => Math.hypot(s.x - q.x, s.z - q.z) < 14) ? "l" : "c"].push({ q, d, br }); }
      for (const [t, l] of Object.entries(listas)) for (const [i, { q, br }] of l.sort((a, z) => a.d - z.d).slice(0, cuantas).entries()) {
        const o = br.r.oneway ? 0 : br.r[4] / 4, en = (d, lado, h) => { const x = q.x + br.dx * d + br.dz * lado, z = q.z + br.dz * d - br.dx * lado; return [x, W.height(x, z) + h, z]; };
        out.push({ n: t + (i + 1), p: W.ll(q.x, q.z).map((v) => v.toFixed(6)).join(","), calle: br.r.name + " " + br.r[5] + " " + br.r[4].toFixed(1) + (br.r.concrete ? " hormigón" : ""), ojo: en(24, o, 1.4), mira: en(4, o * 0.6, 0.4) }, { n: t + (i + 1) + "a", ojo: en(24, 0, 11), mira: en(0, 0, 0) });
      }
      const R = __renderer, cam = __camera, draw = R.render.bind(R);
      R.render = (s, k2) => { const v = globalThis.__ojo; if (k2 === cam && v) { cam.position.set(...v.ojo); cam.up.set(0, 1, 0); cam.lookAt(...v.mira); cam.updateMatrixWorld(); globalThis.__sky?.position.copy(cam.position); } draw(s, k2); };
      return out;
    }, +CUANTAS);
    for (const v of V) {
      await p.evaluate((v) => (globalThis.__ojo = v), v); await p.waitForTimeout(1800);
      await p.evaluate(() => document.querySelectorAll("vite-error-overlay").forEach((e) => e.remove()));
      await p.screenshot({ path: `${dir}/${n}-${v.n}.jpg`, type: "jpeg", quality: 88 });
      if (v.p) console.log(n, v.n, v.p, v.calle);
    }
    if (errores.size) console.log(n, "ERRORES", [...errores].join("; "));
  } catch (e) { console.log(n, "FALLÓ", e.message.split("\n")[0], [...errores].join("; ")); }
  await p.close();
}
await b.close(); process.exit();
