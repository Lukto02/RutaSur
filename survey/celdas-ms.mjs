// Cuánto tarda en armarse cada celda de casas (barrios/suburb.js) y de vereda (barrio.js) manejando, y a qué distancia del auto queda lista.
//   GPU=1 PUERTO=5197 [RAIZ=...] [CALIDAD=alta] [VEL=120] [SEG=60] node survey/celdas-ms.mjs lat,lon ...
// "paso": lo que ocupó de un tirón en un cuadro. "celda": la suma hasta quedar lista. Distancia: del auto al centro de la celda (128 m).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", VEL = 120, SEG = 60 } = process.env;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 1100, height: 620 } }), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message));
  try {
    await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.neighborhood && globalThis.__car, undefined, { timeout: 280000, polling: 100 });
    const r = await p.evaluate(async ({ vel, seg }) => {
      const W = __world, c = __car, N = Object.getPrototypeOf(W.tile(0, 0).neighborhood), R = { fase: "llegando", pasos: [], celdas: [], cerca: [], faltan: [], vistas: new Map() };
      let abierta = new Map();
      const cuenta = (cell, ms, lista) => {
        R.pasos.push([R.fase, ms]);
        const s = (abierta.get(cell) || 0) + ms;
        if (!lista) return abierta.set(cell, s);
        abierta.delete(cell);
        R.celdas.push([R.fase, s, Math.round(Math.hypot(cell.x - c.x, cell.z - c.z)), cell.houses.length]);
      };
      if (N.sigue) {
        // En cuadros: cada `sigue(cell, …)` es un paso; devuelve si terminó.
        const o = N.sigue;
        N.sigue = function (cell, ...a) { const t = performance.now(), f = o.call(this, cell, ...a); cuenta(cell, performance.now() - t, f); return f; };
      } else {
        const o = N.build;
        N.build = function (cell) { const t = performance.now(); o.call(this, cell); cuenta(cell, performance.now() - t, true); };
      }
      // Las veredas (barrio.js), aparte: su `build` va de un tirón.
      R.veredas = [];
      const B = Object.getPrototypeOf(W.tile(0, 0).barrio), paso = B.sigue ? "sigue" : "build", ob = B[paso];
      B[paso] = function (cell, ...a) { const t = performance.now(), f = ob.call(this, cell, ...a); R.veredas.push([R.fase, performance.now() - t, paso === "build" || f, Math.round(Math.hypot(cell.x - c.x, cell.z - c.z))]); return f; };
      const cuadro = () => new Promise(requestAnimationFrame);
      while (!document.querySelector("#coords")?.textContent) await cuadro();
      for (let t = performance.now(); performance.now() - t < 15000; ) await cuadro();
      R.fase = "manejando";
      let { x, z, h } = c, antes = await cuadro(), largos = 0, cuadros = 0;
      const fin = antes + seg * 1000;
      while (antes < fin) {
        const t = await cuadro(), ms = t - antes, m = (vel / 3.6) * Math.min(ms, 250) / 1000, n = Math.max(1, Math.ceil(m / 0.5));
        antes = t;
        cuadros++;
        if (ms > 50) largos++;
        for (let k = 0; k < n; k++) {
          const q = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
          if (q?.seg) { const d = Math.atan2(q.x - x, -(q.z - z)) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * 0.05; }
          const nx = x + (Math.sin(h) * m) / n, nz = z - (Math.cos(h) * m) / n;
          if (!W.tile(nx, nz)) { if (!W.loadingAt(nx, nz)) h += Math.PI; break; }
          (x = nx), (z = nz);
        }
        Object.assign(c, { x, z, h, vx: (Math.sin(h) * vel) / 3.6, vz: (-Math.cos(h) * vel) / 3.6, yaw: 0, steer: 0 });
        // ¿Hay un barrio vacío cerca? La celda con casas sin armar más cercana.
        let d = Infinity;
        for (const T of W.tiles.values()) {
          if (!T.neighborhood) continue;
          const llego = R.vistas.get(T) ?? (R.vistas.set(T, t), t);
          for (const q of T.neighborhood.cells.values()) if (!q.built && q.houses.length) {
            const e = Math.hypot(q.x - x, q.z - z);
            d = Math.min(d, e);
            // A menos de 400 m y sin armar: cuánto hace que está la tesela. Si recién llegó, lo que tardó fue la tesela y no la celda.
            if (e < 400) R.faltan.push([Math.round(e), Math.round(t - llego)]);
          }
        }
        R.cerca.push(Math.round(d));
      }
      delete R.vistas;
      return { ...R, largos, cuadros };
    }, { vel: +VEL, seg: +SEG });
    const pct = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : NaN), f = (n) => n.toFixed(1);
    console.log(`== ${l} ${CALIDAD} ${RAIZ.split("/").at(-2) || "actual"}: ${r.cuadros} cuadros, ${r.largos} de más de 50 ms`);
    for (const fase of ["llegando", "manejando"]) {
      const P = r.pasos.filter((x) => x[0] === fase).map((x) => x[1]), C = r.celdas.filter((x) => x[0] === fase);
      if (!C.length) { console.log(fase + ": ninguna celda"); continue; }
      console.log(`${fase}: ${C.length} celdas · paso p50 ${f(pct(P, 0.5))}, p95 ${f(pct(P, 0.95))}, peor ${f(Math.max(...P))} ms, ${P.filter((x) => x > 15).length} de más de 15 · celda p50 ${f(pct(C.map((x) => x[1]), 0.5))}, peor ${f(Math.max(...C.map((x) => x[1])))} ms · lista a p5 ${pct(C.map((x) => x[2]), 0.05)}, mediana ${pct(C.map((x) => x[2]), 0.5)} m`);
    }
    for (const fase of ["llegando", "manejando"]) {
      const V = r.veredas.filter((x) => x[0] === fase).map((x) => x[1]);
      const L = r.veredas.filter((x) => x[0] === fase && x[2]).map((x) => x[3]);
      if (V.length) console.log(`veredas ${fase}: ${L.length} celdas en ${V.length} pasos · lista a mínimo ${Math.min(...L)}, mediana ${pct(L, 0.5)} m · paso p50 ${f(pct(V, 0.5))}, p95 ${f(pct(V, 0.95))}, peor ${f(Math.max(...V))} ms, ${V.filter((x) => x > 15).length} de más de 15`);
    }
    const tarde = r.faltan.filter((q) => q[1] > 2000);
    console.log(`sin armar a menos de 400 m: ${r.faltan.length} cuadros-celda, ${tarde.length} con la tesela puesta hace más de 2 s (la más cercana de ésas, a ${tarde.length ? Math.min(...tarde.map((q) => q[0])) : "ninguna"} m)`);
    console.log(`celda sin armar más cercana manejando: mínimo ${Math.min(...r.cerca)}, p5 ${pct(r.cerca, 0.05)}, mediana ${pct(r.cerca, 0.5)} m`);
  } catch (e) { console.log(l, "ERROR", e.message.slice(0, 200)); }
  if (errores.size) console.log("errores: " + [...errores].join("\n"));
  await p.close();
}
await b.close();
process.exit();
