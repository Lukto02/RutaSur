// El mismo lugar con cada perfil del menú (no el de la dirección, que en Baja no recorta calles): foto, tiempo de placa y de procesador del
// cuadro, dibujos, triángulos con y sin sombra, y qué mallas ponen más triángulos.
//   GPU=1 PUERTO=5197 [VERSION=base] [PERFILES=baja,media,alta] node survey/perfiles.mjs carpeta lat,lon[,rumbo] ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, readdirSync } from "node:fs";
const { PUERTO = 5197, VERSION = "actual", PERFILES = "muybaja,baja,media,alta", HORA = 14, FILAS = 14 } = process.env, [dir, ...lugares] = process.argv.slice(2), COPIAS = "survey/cache/rendimiento/copias";
const raiz = VERSION === "actual" ? "/" : `/${COPIAS}/${encodeURIComponent(readdirSync(COPIAS).filter((f) => f === VERSION || f.startsWith(VERSION + "--")).sort().at(-1))}/index.html`;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of lugares) {
  const [lat, lon, rumbo] = l.split(","), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message));
  p.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && errores.add(m.text().slice(0, 250)));
  await p.addInitScript(() => {
    let s = 7;
    Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const raf = requestAnimationFrame.bind(globalThis), S = (globalThis.__p = { js: [], n: 0, k: 0, ns: 0, ks: 0 });
    globalThis.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); S.js.push(performance.now() - a); if (S.js.length > 400) S.js.splice(0, 200); });
  });
  try {
    await p.goto(`http://localhost:${PUERTO}${raiz}?lat=${lat}&lon=${lon}&hora=${HORA}&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 300 });
    if (rumbo) await p.evaluate((h) => (__car.h = (h * Math.PI) / 180), +rumbo);
    await p.waitForTimeout(8000);
    for (const n of PERFILES.split(",")) {
      await p.evaluate((n) => __perfil(n), n);
      await p.waitForTimeout(500);
      await p.waitForFunction(() => !__cambiando(), undefined, { timeout: 120000, polling: 200 });
      await p.waitForTimeout(7000);
      const r = await p.evaluate(async () => {
        const R = __renderer, gl = R.getContext(), ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"), S = __p, cuadro = () => new Promise(requestAnimationFrame);
        S.js.length = 0;
        const placa = [], nn = [], kk = [], ss = [];
        const sombra = R.shadowMap.render, render = R.render;
        let n = 0, k = 0, ns = 0, ks = 0;
        const G = new Map(), directo = R.renderBufferDirect;
        let enSombra = false, cuenta = false;
        R.shadowMap.render = function (...a) { const n0 = R.info.render.calls, k0 = R.info.render.triangles; enSombra = true; sombra.apply(this, a); enSombra = false; (ns += R.info.render.calls - n0), (ks += R.info.render.triangles - k0); };
        R.render = function (...a) { const I = R.info, n0 = I.autoReset ? 0 : I.render.calls, k0 = I.autoReset ? 0 : I.render.triangles; render.apply(this, a); (n += I.render.calls - n0), (k += I.render.triangles - k0); };
        R.renderBufferDirect = function (cam, esc, geo, mat, o, g) {
          const t0 = R.info.render.triangles;
          directo.call(this, cam, esc, geo, mat, o, g);
          if (!cuenta || enSombra) return;
          const nombre = o.name || o.parent?.name || mat.name || `${o.type} ${mat.type}${mat.map ? "+map" : ""}${o.isInstancedMesh ? " " + (geo.index?.count || geo.attributes.position.count) / 3 + "tri" : ""}`;
          const e = G.get(nombre) || [0, 0]; e[0]++; e[1] += R.info.render.triangles - t0; G.set(nombre, e);
        };
        for (let i = 0; i < 60; i++) {
          const q = gl.createQuery();
          n = k = ns = ks = 0;
          cuenta = i === 30;
          gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
          await cuadro();
          gl.endQuery(ext.TIME_ELAPSED_EXT);
          placa.push(q); nn.push(n - ns); kk.push(k - ks); if (ks) ss.push([ns, ks]);
        }
        R.render = render; R.renderBufferDirect = directo; R.shadowMap.render = sombra;
        await new Promise((ok) => setTimeout(ok, 500));
        const ms = placa.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6), med = (a, f = 0.5) => [...a].sort((x, y) => x - y)[Math.floor(a.length * f)] ?? 0;
        return { placa: med(ms, 0.25), js: med(S.js), n: med(nn), k: med(kk), sombra: ss.length ? [med(ss.map((x) => x[0])), med(ss.map((x) => x[1]))] : [0, 0], G: [...G].sort((a, b) => b[1][1] - a[1][1]).slice(0, 40), tex: R.info.memory.textures, geo: R.info.memory.geometries };
      });
      console.log(`${l} ${VERSION} ${n.padEnd(8)} placa ${r.placa.toFixed(1)} ms · js ${r.js.toFixed(1)} ms · ${r.n} dibujos, ${(r.k / 1e6).toFixed(2)} M · sombra ${r.sombra[0]} / ${(r.sombra[1] / 1e6).toFixed(2)} M · ${r.geo} geometrías`);
      console.log("    " + r.G.slice(0, +FILAS).map(([a, [n, k]]) => `${a} ${(k / 1e3).toFixed(0)}k/${n}`).join(" · "));
      await p.screenshot({ path: `${dir}/${VERSION}-${lat}_${lon}-${n}.jpg`, quality: 88, type: "jpeg", timeout: 20000 });
    }
  } catch (e) { console.log(l, "ERROR", e.message.slice(0, 200)); }
  console.log(errores.size ? "errores: " + [...errores].join("\n") : "sin errores");
  await p.close();
}
await b.close();
process.exit();
