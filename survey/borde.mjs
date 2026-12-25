// El peor caso al llegar: salir a VEL km/h derecho hacia el borde más cercano sin cargar. ¿Llega antes el auto o la tesela?
//    GPU=1 PUERTO=5245 VEL=100 node survey/borde.mjs lat,lon ...     (mueve el punto de carga como si el auto fuera en línea recta)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
for (const q of process.argv.slice(2)) {
  const [lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('console', (m) => /warn|error/.test(m.type()) && console.log('   ', m.text().slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 170000, polling: 200 });
    console.log(q, await p.evaluate(async (vel) => {
      const W = __world, S = W.size, fx = W.x - Math.floor(W.x), fz = W.z - Math.floor(W.z);
      // Hacia el lado cuya vecina falta y está más cerca.
      const lados = [[-1, 0, fx * S], [1, 0, (1 - fx) * S], [0, -1, fz * S], [0, 1, (1 - fz) * S]].filter(([a, c]) => !W.tiles.has(Math.floor(W.x) + a + "," + (Math.floor(W.z) + c))).sort((a, b) => a[2] - b[2]);
      if (!lados.length) return "sin vecinas faltantes";
      const [a, c, d] = lados[0], key = Math.floor(W.x) + a + "," + (Math.floor(W.z) + c), t0 = performance.now(), v = vel / 3.6; let peor = 0, largos = 0, ant = t0;
      // Etapas de cada tesela: pedir y armar (load), programas (compileSoft), texturas (upload); trabajo = ms de hilo ocupado en turnos.
      const T = [], hora = () => ((performance.now() - t0) / 1000).toFixed(1);
      for (const f of ["load", "compileSoft", "upload"]) { const o = W[f]; W[f] = async function (...x) { const d = hora(); const y = await o.apply(this, x); T.push(`${f} ${d}-${hora()}`); return y; }; }
      // Turnos: cuántos pasos, cuánto trabajaron, los más largos y cuánto tiempo no había nadie pidiendo (esperando red, un worker o la placa).
      const R = { n: 0, ms: 0, largo: 0, vacio: 0 }, Q = globalThis.__turns, wait0 = Q.wait, pump0 = Q.pump; let hueco = performance.now();
      Q.wait = function () { if (hueco) (R.vacio += performance.now() - hueco), (hueco = 0); const st = new Error().stack; return wait0.call(this).then(() => { R.n++; const a = performance.now(); queueMicrotask(() => queueMicrotask(() => setTimeout(() => { if (!this.queue.length && !hueco) hueco = performance.now(); }, 0))); R.ult = a; R.st = st; }); };
      const W0 = Q.next; Q.next = function (f) { const d = performance.now() - R.ult; if (d >= 0 && d < 5000) { R.ms += d; if (d > R.largo) (R.largo = d), (R.donde = (R.st.split("\n").slice(2, 7).map((l) => (l.match(/(\w+\.js)[^:]*:(\d+)/) || []).slice(1).join(":")).join("<"))); } return W0(f); };
      const res = () => ` | turnos ${R.n}, trabajo ${(R.ms / 1000).toFixed(1)} s, nadie pidiendo ${(R.vacio / 1000).toFixed(1)} s, paso más largo ${R.largo.toFixed(0)} ms en ${R.donde}`;
      let cuadros = 0;
      for (;;) {
        cuadros++;
        const t = await new Promise(requestAnimationFrame), s = ((t - t0) / 1000) * v; peor = Math.max(peor, t - ant); if (t - ant > 100) largos++; ant = t;
        // El auto quieto en su lugar; lo que se mueve es desde dónde se pide (lo que hace main.js con la posición y la de adelante).
        W.stream(a * s, c * s, false, a * (s + Math.min(40 * v, 1300)), c * (s + Math.min(40 * v, 1300)));
        if (W.tiles.has(key)) return `borde a ${d.toFixed(0)} m; la vecina entró a los ${((t - t0) / 1000).toFixed(1)} s, con el auto a ${(d - s).toFixed(0)} m del borde; peor cuadro ${peor.toFixed(0)} ms, ${largos} de más de 100; ${cuadros} cuadros; ${T.join(', ')}` + res();
        if (s > d + 400) return `borde a ${d.toFixed(0)} m; NO LLEGÓ a los ${((t - t0) / 1000).toFixed(0)} s; falta ${key}, pendientes ${[...W.pending]}, fallidas ${[...W.failed.keys()]}, cargadas ${[...W.tiles.keys()]}; ${cuadros} cuadros; ${T.join(', ')}` + res();
      }
    }, +(process.env.VEL || 100)));
  } catch (e) { console.log(q, "FALLÓ", e.message.slice(0, 160)); }
  await p.close();
}
await b.close();
