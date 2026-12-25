// Qué ocupa el hilo principal más de 50 ms seguidos manejando (cruza bordes de tesela): perfil de muestras, partido en las tareas del navegador, y de cada larga la
// función donde se va la mayor parte.   GPU=1 [VEL=120] [SEG=90] [CALIDAD=alta] [RAIZ=...] [MIN=50] node survey/tareas-largas.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", VEL = 120, SEG = 90, MIN = 50, NOCHE = "" } = process.env; // NOCHE=1: a la mitad pasa de las 14 a las 22
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 1100, height: 620 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 200 });
    await p.waitForTimeout(15000);
    const c = await p.context().newCDPSession(p);
    if (process.env.BASURA) await c.send("HeapProfiler.enable"), await c.send("HeapProfiler.startSampling", { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await c.send("Profiler.enable"), await c.send("Profiler.setSamplingInterval", { interval: 1000 }), await b.startTracing(p, { categories: ["toplevel"] }), await c.send("Profiler.start");
    const r = await p.evaluate(async ({ vel, seg, noche }) => {
      const W = __world, c = __car, cuadro = () => new Promise(requestAnimationFrame), ms = [], marcas = [], antesT = new Set(W.tiles.keys());
      let { x, z, h } = c, antes = await cuadro(), cruces = 0, en = W.tile(x, z), andado = 0;
      const fin = antes + seg * 1000, medio = antes + seg * 500, hitos = [];
      const cuales = [];
      let paso = false, foco = null, era;
      W.scene.traverse((o) => { if (o.isSpotLight && o.shadow?.mapSize.x > 0 && !foco) foco = o; });
      era = foco?.castShadow;
      while (antes < fin) {
        const t = await cuadro(), d = t - antes, m = (vel / 3.6) * Math.min(d, 250) / 1000, n = Math.max(1, Math.ceil(m / 0.5));
        antes = t, ms.push(d), marcas.push(performance.now());
        if (noche && !paso && t > medio) (paso = true), __setHour(22);
        if (noche && paso && foco && foco.castShadow !== era) hitos.push(`${((t - medio) / 1000).toFixed(1)} s: SE CAMBIAN LAS SOMBRAS`), (era = foco.castShadow);
        if (noche && paso && d > 200) hitos.push(`${((t - medio) / 1000).toFixed(1)} s: ${d.toFixed(0)} ms`), cuales.push([hitos.at(-1), performance.now() - d - 20, performance.now()]);
        for (let k = 0; k < n; k++) {
          const q = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
          if (q?.seg) { const g = Math.atan2(q.x - x, -(q.z - z)) - h; h += Math.atan2(Math.sin(g), Math.cos(g)) * 0.05; }
          const nx = x + (Math.sin(h) * m) / n, nz = z - (Math.cos(h) * m) / n;
          if (!W.tile(nx, nz)) { if (!W.loadingAt(nx, nz)) h += Math.PI; break; }
          (x = nx), (z = nz), (andado += m / n);
        }
        const T = W.tile(x, z);
        if (T !== en) cruces++, (en = T);
        Object.assign(c, { x, z, h, vx: (Math.sin(h) * vel) / 3.6, vz: (-Math.cos(h) * vel) / 3.6, yaw: 0, steer: 0 });
      }
      return { hitos, cuales, marcas, ms, cruces, andado, nuevas: [...W.tiles.keys()].filter((k) => !antesT.has(k)).length };
    }, { vel: +VEL, seg: +SEG, noche: !!NOCHE });
    // Quién pide la memoria que después hay que limpiar, contando lo ya soltado (BASURA=1; hace más lenta la corrida: no mirar los tiempos).
    if (process.env.BASURA) {
      const { profile: { head } } = await c.send("HeapProfiler.stopSampling"), propio = new Map(), porArchivo = new Map();
      let todo = 0;
      const baja = (n, arriba) => {
        const f = n.callFrame, k = `${f.functionName || "(anónima)"} ${f.url.split("/").pop().split("?")[0]}:${f.lineNumber + 1}`, camino = [k, ...arriba].slice(0, 3);
        if (n.selfSize) (todo += n.selfSize), propio.set(camino.join(" < "), (propio.get(camino.join(" < ")) || 0) + n.selfSize), porArchivo.set(k.split(" ").at(-1).split(":")[0], (porArchivo.get(k.split(" ").at(-1).split(":")[0]) || 0) + n.selfSize);
        for (const h of n.children) baja(h, camino);
      };
      baja(head, []);
      const lista = (m, n) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `  ${(v / 1048576).toFixed(1).padStart(8)} MB ${k}`).join("\n");
      console.log(`memoria pedida en ${SEG} s: ${(todo / 1048576).toFixed(0)} MB\n${lista(porArchivo, 12)}\n${lista(propio, 40)}`);
    }
    // Del reloj de la página al del rastreo, para buscar qué hacían los otros hilos (la placa, sobre todo) en un cuadro largo.
    await c.send("Performance.enable");
    const { metrics } = await c.send("Performance.getMetrics"), corre = metrics.find((m) => m.name === "Timestamp").value * 1000 - (await p.evaluate(() => performance.now()));
    const { profile } = await c.send("Profiler.stop"), N = new Map(profile.nodes.map((n) => [n.id, n]));
    for (const n of profile.nodes) for (const k of n.children || []) N.get(k).padre = n;
    const nombre = (n) => `${n.callFrame.functionName || "(anónima)"} ${n.callFrame.url.split("/").pop().split("?")[0]}:${n.callFrame.lineNumber + 1}`, rastro = [], hilo = new Map(), nombres = new Map(), crudo = await b.stopTracing();
    // Por líneas (una por evento): entero no entra en un texto.
    for (let i = 0; i < crudo.length; ) {
      let j = crudo.indexOf(10, i);
      if (j < 0) j = crudo.length;
      const t = crudo.toString("utf8", i, j);
      i = j + 1;
      const nombra = t.match(/"name":"thread_name".*?"pid":(\d+).*?"tid":(\d+)/) && [t.match(/"pid":(\d+)/)[1] + "," + t.match(/"tid":(\d+)/)[1], t.match(/"args":\{"name":"([^"]*)"/)?.[1]];
      if (nombra) nombres.set(...nombra);
      if (!t.includes("::RunTask") || !t.includes('"tdur"')) continue;
      try { const e = JSON.parse(t.slice(t.indexOf('{"args"')).replace(/[,\]}\s]*$/, "") + "}"); if (e.ph === "X" && e.tdur) rastro.push(e); } catch {}
    }
    if (!rastro.length) throw Error("el rastreo no trajo tareas: " + crudo.toString("utf8", 0, 300));
    // Las tareas del hilo del juego (el que más trabaja), con su tiempo de procesador: con la PC cargada el reloj cuenta también lo que el juego
    // estuvo esperando turno, y una cuenta de nada parecía tardar medio segundo.
    for (const e of rastro) hilo.set(e.pid + "," + e.tid, (hilo.get(e.pid + "," + e.tid) || 0) + e.tdur);
    const [mio] = [...hilo].sort((x, y) => y[1] - x[1])[0], tareas = rastro.filter((e) => e.pid + "," + e.tid === mio).sort((x, y) => x.ts - y.ts).map((e) => ({ de: e.ts / 1000, a: (e.ts + e.dur) / 1000, reloj: e.dur / 1000, cpu: e.tdur / 1000, ms: 0, en: new Map() }));
    let hora = profile.startTime / 1000, k = 0;
    profile.samples.forEach((id, i) => {
      hora += (profile.timeDeltas[i] ?? 0) / 1000;
      const n = N.get(id), d = (profile.timeDeltas[i + 1] ?? 0) / 1000;
      while (k < tareas.length && hora >= tareas[k].a) k++;
      const t = tareas[k];
      if (!t || hora < t.de || n.callFrame.functionName === "(idle)") return;
      t.ms += d;
      const cadena = [];
      for (let q = n; q?.padre; q = q.padre) cadena.unshift(nombre(q));
      cadena.forEach((f, hondo) => { if (cadena.indexOf(f) !== hondo) return; const e = t.en.get(f) || { ms: 0, hondo: 0 }; (e.ms += d), (e.hondo = Math.max(e.hondo, hondo)), t.en.set(f, e); });
    });
    // La limpieza de memoria: cuánto junta, la pasada más larga y quién la despierta (el que estaba corriendo, que suele ser el que pide).
    {
      let total = 0, peor = 0, seguida = 0;
      const de = new Map(), T = new Set(profile.nodes.filter((n) => n.callFrame.functionName === "(garbage collector)").map((n) => n.id));
      profile.samples.forEach((id, i) => {
        const d = (profile.timeDeltas[i + 1] ?? 0) / 1000;
        if (!T.has(id)) return void (seguida = 0);
        (total += d), (peor = Math.max(peor, (seguida += d)));
        const cadena = [];
        for (let q = N.get(id).padre; q?.padre; q = q.padre) cadena.push(nombre(q));
        const k = cadena.slice(0, 3).join(" < ") || "(suelta, fuera de toda función)";
        de.set(k, (de.get(k) || 0) + d);
      });
      console.log(`limpieza de memoria: ${total.toFixed(0)} ms en ${SEG} s, la más larga ${peor.toFixed(0)} ms seguidos\n` + [...de].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => `      ${v.toFixed(0).padStart(5)} ms ${k}`).join("\n"));
    }
    // La primera y la última son del perfil mismo (arrancar y juntar): un segundo de "(program)".
    const desde = tareas[0].de + 1500, hasta = tareas.at(-1).a - 1500, largas = tareas.filter((q) => q.cpu >= +MIN && q.de > desde && q.a < hasta), quien = new Map(), s = [...r.ms].sort((x, y) => x - y), pct = (q) => s[Math.floor(s.length * q)].toFixed(1);
    for (const q of largas) {
      for (const e of q.en.values()) e.ms *= q.cpu / (q.ms || 1); // las muestras dicen cómo se reparte; cuánto, el procesador
      q.ms = q.cpu;
      // La más honda que explica al menos el 55 % de la tarea.
      const [k, e] = [...q.en].filter(([, e]) => e.ms >= 0.55 * q.ms).sort((x, y) => y[1].hondo - x[1].hondo)[0] || ["repartida", { ms: q.ms }], v = quien.get(k) || { n: 0, ms: 0, peor: 0 };
      v.n++, (v.ms += e.ms), (v.peor = Math.max(v.peor, e.ms)), quien.set(k, v);
    }
    console.log(`== ${l} ${CALIDAD} ${RAIZ.split("/").at(-2) || "actual"}: ${(r.andado / 1000).toFixed(1)} km, ${r.cruces} cruces de tesela, ${r.nuevas} teselas nuevas · cuadros ${s.length}: mediana ${pct(0.5)}, p95 ${pct(0.95)}, peor ${s.at(-1).toFixed(0)} ms · tareas de más de ${MIN} ms: ${tareas.filter((q) => q.reloj >= +MIN).length} por reloj, ${largas.length} de procesador (${(largas.reduce((x, q) => x + q.cpu, 0) / 1000).toFixed(1)} s, la peor ${Math.max(0, ...largas.map((q) => q.cpu)).toFixed(0)} ms)`);
    if (NOCHE || process.env.HONDO) for (const q of [...largas].sort((x, y) => y.ms - x.ms).slice(0, 4)) console.log(`tarea de ${q.ms.toFixed(0)} ms (${q.reloj.toFixed(0)} por reloj):\n` + [...q.en].sort((x, y) => x[1].hondo - y[1].hondo).filter(([, e]) => e.ms > 0.06 * q.ms).slice(0, 40).map(([f, e]) => `      ${e.ms.toFixed(0).padStart(5)} ms ${" ".repeat(e.hondo)}${f}`).join("\n"));
    if (NOCHE) console.log("cuadros de más de 200 ms después de hacerse de noche: " + (r.hitos.join(", ") || "ninguno"));
    for (const [que, de, a] of r.cuales) {
      const por = new Map();
      for (const e of rastro) {
        const d = Math.min((e.ts + e.dur) / 1000, a + corre) - Math.max(e.ts / 1000, de + corre);
        if (d <= 0) continue;
        const id = e.pid + "," + e.tid, k = id === mio ? "juego" : (nombres.get(id) || "hilo") + " " + id, v = por.get(k) || por.set(k, { reloj: 0, cpu: 0, peor: 0 }).get(k);
        (v.reloj += d), (v.cpu += (e.tdur / e.dur) * d), (v.peor = Math.max(v.peor, d));
      }
      console.log("  " + que + " → " + [...por].filter(([, v]) => v.reloj > 25).sort((x, y) => y[1].reloj - x[1].reloj).slice(0, 5).map(([k, v]) => `${k}: ocupado ${v.reloj.toFixed(0)} ms (procesador ${v.cpu.toFixed(0)}, la tarea más larga ${v.peor.toFixed(0)})`).join(" · "));
    }
    for (const [k, v] of [...quien].sort((x, y) => y[1].ms - x[1].ms).slice(0, 22)) console.log(`${String(v.n).padStart(4)} ×  peor ${v.peor.toFixed(0).padStart(4)} ms  suma ${v.ms.toFixed(0).padStart(5)}  ${k}`);
  } catch (e) { console.log(l, "FALLÓ", e.message.slice(0, 200)); }
  await p.close();
}
await b.close();
console.log("fin");
process.exit();
