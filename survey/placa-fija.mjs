// Cuánto tarda la placa en el mismo cuadro con varias versiones del juego: todas abiertas a la vez, quietas en el mismo lugar, y se les pide
// un cuadro entero a cada una por turno. No depende del recorrido, de cuántos cuadros por segundo dé la PC ni de cuándo toca la sombra.
//   GPU=1 PUERTO=5197 node survey/placa-fija.mjs lat,lon version1 version2 ...     (versiones de ab.mjs congelar, o "actual")
//   env: CALIDAD=alta HORA=14 VUELTAS=12 QUITA=calzada (mide también sin las mallas de ese nombre o material)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { readdirSync } from "node:fs";
const { PUERTO = 5197, CALIDAD = "alta", HORA = 14, VUELTAS = 12, SEMILLA = 7 } = process.env, [lugar, ...versiones] = process.argv.slice(2), [lat, lon] = lugar.split(",");
const COPIAS = "survey/cache/rendimiento/copias",
  ruta = (n) => (n === "actual" ? "/" : `/${COPIAS}/${encodeURIComponent(readdirSync(COPIAS).filter((f) => f === n || f.startsWith(n + "--")).sort().at(-1))}/index.html`);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"] });
const P = [];
for (const v of versiones) {
  const c = await b.newContext({ viewport: { width: 1600, height: 900 } }), p = await c.newPage();
  p.on("pageerror", (e) => console.log(v, "ERROR", e.message.slice(0, 200)));
  await p.addInitScript((semilla) => {
    let s = semilla;
    Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const raf = requestAnimationFrame.bind(globalThis);
    globalThis.__quieto = false;
    globalThis.__cola = [];
    globalThis.requestAnimationFrame = (f) => (__quieto ? (__cola.push(f), 0) : raf(f));
  }, +SEMILLA);
  await p.goto(`http://localhost:${PUERTO}${ruta(v)}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=${HORA}&policia=0&transito=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => {
    const W = globalThis.__world;
    if (!W?.tile(0, 0) || !document.querySelector("#coords")?.textContent || W.pending.size) return (globalThis.__desde = 0), false;
    globalThis.__desde ||= performance.now();
    return performance.now() - __desde > 12000;
  }, undefined, { timeout: 280000, polling: 200 });
  // Una sola pestaña trabajando a la vez.
  await p.evaluate(() => (globalThis.__quieto = true));
  P.push([v, p]);
  console.log(v, "lista,", await p.evaluate(() => __world.tiles.size), "teselas");
}
const mide = (p, sin) => p.evaluate(async (sin) => {
  const r = __renderer, gl = r.getContext(), ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"), ocultas = [];
  if (sin) __scene.traverse((o) => { if (o.isMesh && o.visible && [].concat(o.material).some((m) => m?.defines?.CALZADA || m?.name === sin || o.name === sin)) ocultas.push(o), (o.visible = false); });
  const lista = [], js = [];
  let calls = 0, tris = 0;
  for (let k = 0; k < 8; k++) {
    const q = gl.createQuery(), f = __cola.splice(0), t = (globalThis.__t0 ??= performance.now());
    const n0 = r.info.render.calls, k0 = r.info.render.triangles;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    const j = performance.now();
    for (const g of f) g(t);
    if (k) js.push(performance.now() - j);
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    gl.flush();
    calls = r.info.render.calls - n0; tris = r.info.render.triangles - k0;
    while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((ok) => setTimeout(ok, 1));
    if (k && !gl.getParameter(ext.GPU_DISJOINT_EXT)) lista.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(q);
  }
  for (const o of ocultas) o.visible = true;
  return { lista, js, calls: r.info.render.calls || calls, tris: r.info.render.triangles || tris, ocultas: ocultas.length };
}, sin);
const T = new Map(), junta = (k, r) => { const g = T.get(k) || { ms: [], js: [], r }; g.ms.push(...r.lista); g.js.push(...r.js); g.r = r; T.set(k, g); };
for (let i = 0; i < +VUELTAS; i++)
  for (const [v, p] of i % 2 ? P : [...P].reverse()) {
    junta(v, await mide(p, null));
    if (process.env.QUITA) junta(v + " sin " + process.env.QUITA, await mide(p, process.env.QUITA));
  }
for (const [k, g] of T) {
  const jj = g.js.sort((a, b) => a - b);
  const s = g.ms.sort((a, b) => a - b), q = (f) => s[Math.floor(s.length * f)].toFixed(2);
  console.log(`${k.padEnd(34)} placa mínimo ${q(0)}, p25 ${q(0.25)}, mediana ${q(0.5)}, p75 ${q(0.75)} ms · procesador mínimo ${jj[0].toFixed(1)}, mediana ${jj[jj.length >> 1].toFixed(1)} ms (${s.length} cuadros) · ${g.r.calls} dibujos, ${(g.r.tris / 1e6).toFixed(2)} M${g.r.ocultas ? `, ${g.r.ocultas} mallas ocultas` : ""}`);
}
for (const [v, p] of P) await p.screenshot({ path: `survey/cache/rendimiento2/fija-${v}.png`, timeout: 15000 }).catch(() => {});
await b.close();
process.exit();
