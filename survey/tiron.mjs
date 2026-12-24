// El tirón del choque: cuánto cuesta cada cuadro alrededor del golpe, qué parte se lo lleva y qué funciones corren adentro.
//   nada, estacionado0, semi0...: testigos sin golpe (los huecos que también salen ahí no son del choque).
//   GPU=1 PUERTO=5197 node survey/tiron.mjs [auto|camion|colectivo|estacionado|poste|vuelco,...] [lat,lon,rumbo]
// VECES=3, CALIDAD=alta|media|baja|muybaja|ultra, AUTO=gol:16756230, PERFIL=1 (perfil de V8 de los cuadros del golpe: agrega ~10 % de costo).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [cuales = "auto", where = "-31.4095,-64.1860,0"] = process.argv.slice(2),
  [lat, lon, rumbo] = where.split(","),
  veces = +(process.env.VECES || 3);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  await p.addInitScript((a) => localStorage.setItem("auto", a), process.env.AUTO || "gol:16756230");
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&clima=despejado&blur=0`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 100000 });
  await p.waitForTimeout(+(process.env.ESPERA || 12000));
  await p.evaluate((sincro) => {
    globalThis.__s0 = { x: __car.x, z: __car.z, h: __car.h };
    globalThis.__hitLog = [];
    globalThis.__f = [];
    // Los huecos entre cuadros que no son del cuadro: tareas largas (con quién las corre) y mensajes de los que arman teselas.
    globalThis.__largas = [];
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) __largas.push({ t: e.startTime, d: e.duration, q: (e.scripts || []).map((s) => (s.invoker || "") + " " + (s.sourceFunctionName || "") + "@" + (s.sourceURL || "").split("/").pop().split("?")[0] + " " + s.duration.toFixed(0)).join("; ") }); }).observe({ type: "long-animation-frame" }); } catch {}
    let r = null;
    const mide = (o, n, k = n) => {
      const f = o?.[n];
      if (!f) return;
      o[n] = function (...a) {
        const t = performance.now();
        try { return f.apply(this, a); } finally { if (r) r[k] = (r[k] || 0) + performance.now() - t; }
      };
    };
    mide(__renderer, "render", "dibujo");
    mide(__renderer.shadowMap, "render", "sombra");
    mide(__traffic, "tick", "city"); mide(__traffic, "collide", "collide"); mide(__traffic, "draw", "cdraw");
    for (const n of ["cuadro", "sigue", "rompe", "toma", "copia", "suelta", "cuelga", "prepara", "vuelca", "otros", "pliega", "venir", "abajo", "tomaEstacionado"]) mide(__choques, n, "x." + n);
    mide(__choques.restos, "update", "restos"); mide(__choques.restos, "suelta", "r.suelta");
    mide(__choques.transito, "tick", "t.tick");
    mide(__effects, "update", "fx"); mide(__effects, "crash", "fxcrash");
    const gl = __renderer.getContext();
    for (const n of ["bufferData", "bufferSubData", "linkProgram", "texSubImage2D", "texImage2D", "getProgramParameter", "createVertexArray"]) mide(gl, n, "gl." + n);
    // ALTERNA con gl=salta o gl=entero: qué pasa si los cambios de las mallas grandes no se suben, o van en un buffer nuevo.
    const sub = gl.bufferSubData;
    gl.bufferSubData = function (t, o, a, ...r) {
      const m = globalThis.__modoGL;
      if (m && a.length > 60000) return m === "salta" ? undefined : gl.bufferData(t, a, gl.DYNAMIC_DRAW);
      return sub.call(this, t, o, a, ...r);
    };
    // SINCRO=1: en los cuadros del golpe se espera a la placa después de cada orden, para saber cuál la traba (los tiempos de cuadro no sirven).
    if (sincro) {
      const px = new Uint8Array(4), R = __renderer, rbd = R.renderBufferDirect;
      let quien = "";
      globalThis.__lentas = [];
      R.renderBufferDirect = function (c, s, g, m, o, gr) {
        quien = `${o.name || o.parent?.name || o.type}/${m.name || m.type}/v${g.attributes.position?.count}`;
        try { return rbd.call(this, c, s, g, m, o, gr); } finally { quien = ""; }
      };
      const activo = () => r && __f.length > 2 && (__hitLog.length ? (r.n0 ??= __f.length, (globalThis.__k0 ??= __f.length), __f.length < __k0 + 5) : false);
      for (const n of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "bufferData", "bufferSubData", "texImage2D", "texSubImage2D", "linkProgram", "clear", "blitFramebuffer", "generateMipmap", "compressedTexImage2D", "texSubImage3D"]) {
        const f = gl[n];
        gl[n] = function (...a) {
          if (!activo()) return f.apply(this, a);
          const t = performance.now(), v = f.apply(this, a);
          const fb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
          if (fb) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (fb) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
          const d = performance.now() - t;
          if (d > 25) __lentas.push(`+${__f.length - __k0} ${n} ${d.toFixed(0)} ms ${quien || "(fuera de un dibujo)"} ${n.startsWith("buffer") ? a[2]?.length ?? a[1]?.length ?? a[1] : ""}`);
          return v;
        };
      }
    }
    const raf = requestAnimationFrame;
    let ult = 0;
    globalThis.requestAnimationFrame = (f) => raf((t) => {
      const mio = !r || r.t !== t;
      if (mio) {
        r = { t, dt: t - ult, js: 0, g: 0, p: __renderer.info.programs.length };
        ult = t;
        __f.push(r);
      }
      const a = performance.now();
      f(t);
      r.js += performance.now() - a;
      r.fin = performance.now();
      r.g = __hitLog.length;
      r.pn = __renderer.info.programs.length;
      r.mem = performance.memory.usedJSHeapSize / 1e6;
    });
    globalThis.poner = (x, z, h, v, rumbo = h) => Object.assign(__car, { x, z, h, vx: Math.sin(rumbo) * v, vz: -Math.cos(rumbo) * v, yaw: 0, steer: 0, rb: null, wslip: null, gear: 3, damage: null });
  }, !!process.env.SINCRO);
  const cdp = process.env.PERFIL ? await p.context().newCDPSession(p) : null;
  if (cdp) await cdp.send("Profiler.enable"), await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  for (const cual of cuales.split(","))
    for (let i = 0; i < veces; i++) {
      await p.keyboard.press("KeyR");
      await p.waitForTimeout(4000);
      if (cdp) await cdp.send("Profiler.start");
      // TRAZA=1: qué hilo estaba ocupado en cada hueco (el programa, la placa, el recolector).
      if (process.env.TRAZA) await browser.startTracing(p, { categories: ["toplevel", "gpu", "gpu.angle", "disabled-by-default-gpu.angle", "disabled-by-default-gpu_decoder", "disabled-by-default-gpu.decoder", "v8", "devtools.timeline", "disabled-by-default-v8.gc", "disabled-by-default-gpu.service", "blink.user_timing"] }), await p.evaluate(() => performance.mark("cero"));
      // ALTERNA="nada;choques.cuadro;effects.crash+effects.estalla": en cada vuelta apaga otra cosa, para ver de quién es un hueco.
      const apaga = process.env.ALTERNA?.split(";")[i % process.env.ALTERNA.split(";").length] || "";
      await p.evaluate((apaga) => {
        for (const [o, n, f] of globalThis.__apagadas || []) o[n] = f;
        globalThis.__apagadas = [];
        globalThis.__modoGL = apaga.startsWith("gl=") ? apaga.slice(3) : null;
        for (const k of apaga.startsWith("gl=") ? [] : apaga.split("+")) {
          const c = k.split("."), n = c.pop();
          if (!c.length) continue;
          const o = c.slice(1).reduce((q, m) => q[m], globalThis["__" + c[0]]);
          __apagadas.push([o, n, o[n]]);
          o[n] = () => (n === "adelanta" ? true : undefined);
        }
      }, apaga);
      if (apaga) console.log("\nAPAGADO " + apaga);
      const que = await p.evaluate((cual) => {
        const s = __s0, S = Math.sin(s.h), K = Math.cos(s.h), T = __traffic;
        if (cdp0()) globalThis.__m0 = marcaDelPerfil();
        function cdp0() { return true; }
        function marcaDelPerfil() { const a = performance.now(); let x = 0; while (performance.now() - a < 6) x += Math.sqrt(x + 1); return a; }
        __hitLog.length = 0;
        __f.length = 0;
        globalThis.__k0 = undefined;
        if (globalThis.__blanco) __blanco.remove = true;
        // Testigo quieto: el mismo cambio de lugar y el mismo camión, sin velocidad (no hay golpe).
        const quieto = cual.endsWith("0");
        if (quieto) (cual = cual.slice(0, -1)), __hitLog.push({});
        // Testigo: la misma vuelta al arranque y el auto andando, sin chocar.
        if (cual === "nada") { __hitLog.push({}); return void poner(s.x, s.z, s.h, 22.2); }
        if (cual === "vuelco") return void poner(s.x, s.z, s.h + 1.45, 32, s.h);
        if (cual === "estacionado" || cual === "poste") {
          const o = __world.obstacles(s.x, s.z, 90).filter((o) => (cual === "poste" ? !o[5] && !o[6] && Math.hypot(o[2] - o[0], o[3] - o[1]) < 0.5 : o[5]?.slot)).sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[globalThis.__n = ((globalThis.__n ?? -1) + 1) % 5];
          if (!o) return "nada";
          const x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, h = Math.atan2(x - s.x, -(z - s.z));
          return poner(x - Math.sin(h) * 9, z + Math.cos(h) * 9, h, quieto ? 0 : 20), "";
        }
        const kinds = { auto: ["sedan", "hatch", "old", "suv"], camion: ["truck"], semi: ["semi"], colectivo: ["bus"], moto: ["moto"] }[cual];
        let c = T.cars.find((c) => kinds.includes(c.kind) && !c.cop && c.slot?.g && c !== globalThis.__blanco);
        if (!c) { const e = T.cars.find((c) => c.route); c = T.spawn(e.route[0], 5, { x: s.x + S * 60, z: s.z - K * 60, fx: -S, fz: K }, kinds[0]); if (c && !T.cars.includes(c)) T.cars.push(c); }
        if (!c) return "sin " + cual;
        globalThis.__blanco = c;
        Object.assign(c, { x: s.x + S * 32 + K * 0.35, z: s.z - K * 32 + S * 0.35, h: s.h + Math.PI, vx: 0, vz: 0, v: 0, state: "stunned", timer: 60, hurt: 0 });
        poner(s.x, s.z, s.h, quieto ? 0 : 22.2);
        return c.slot.g.mesh.name;
      }, cual);
      await p.waitForTimeout(2600);
      const traza = process.env.TRAZA && JSON.parse((await browser.stopTracing()).toString()).traceEvents;
      const perfil = cdp && (await cdp.send("Profiler.stop")).profile;
      const { f, m0, largas } = await p.evaluate(() => ({ f: __f, m0: globalThis.__m0, largas: __largas.splice(0) })),
        k = f.findIndex((q) => q.g > 0);
      if (k < 0) { console.log(cual, que, "NO CHOCÓ"); continue; }
      const cerca = f.slice(Math.max(1, k - 12), k).map((q) => q.js).sort((a, b) => a - b),
        antes = cerca[cerca.length >> 1] ?? 0,
        dts = f.slice(Math.max(1, k - 12), k).map((q) => q.dt).sort((a, b) => a - b);
      const peor = f.slice(k, k + 25).reduce((a, b) => (b.js > a.js ? b : a));
      console.log(`\n${cual} ${que || ""} #${i}: js antes ${antes.toFixed(1)}, peor ${peor.js.toFixed(1)} (cuadro +${f.indexOf(peor) - k}); rAF antes ${(dts[dts.length >> 1] ?? 0).toFixed(0)}, peor ${Math.max(...f.slice(k, k + 14).map((q) => q.dt)).toFixed(0)}`);
      for (const q of f.slice(Math.max(0, k - 2), k + 12)) {
        const { t, dt, js, g, p: p0, pn, mem, fin, ...x } = q;
        console.log(`  ${String(f.indexOf(q) - k).padStart(3)} dt ${dt.toFixed(0).padStart(3)} js ${js.toFixed(1).padStart(5)}${pn > p0 ? " +" + (pn - p0) + " programas" : ""} mem ${mem.toFixed(0)} | ` + Object.entries(x).filter(([, v]) => v > 0.4).sort((a, b) => b[1] - a[1]).map(([n, v]) => n + " " + v.toFixed(1)).join(", "));
      }
      if (process.env.SINCRO) for (const l of await p.evaluate(() => __lentas.splice(0))) console.log("  LENTA " + l);
      for (const q of f.slice(1).filter((q) => q.dt > 150)) console.log(`  HUECO +${f.indexOf(q) - k} dt ${q.dt.toFixed(0)}: ` + (largas.filter((l) => l.t < q.t && l.t + l.d > q.t - q.dt + 5).map((l) => `${l.d.toFixed(0)} ms [${l.q}]`).join(" | ") || "sin tarea larga"));
      if (traza) {
        const cero = traza.find((e) => e.name === "cero"), t0 = cero.ts / 1000 - (cero.args?.data?.startTime ?? cero.args?.startTime ?? 0),
          hilo = {}; for (const e of traza) if (e.name === "thread_name") hilo[e.pid + ":" + e.tid] = e.args.name;
        const eventos = [], abiertos = {};
        for (const e of traza.filter((e) => e.ts).sort((a, b) => a.ts - b.ts)) {
          const k = e.pid + ":" + e.tid;
          if (e.ph === "X") eventos.push({ k, n: e.name, a: e.ts / 1000 - t0, d: e.dur / 1000 });
          else if (e.ph === "B") (abiertos[k] ||= []).push(e);
          else if (e.ph === "E") { const b = abiertos[k]?.pop(); if (b) eventos.push({ k, n: b.name, a: b.ts / 1000 - t0, d: (e.ts - b.ts) / 1000 }); }
        }
        for (const q of f.slice(1).filter((q) => q.dt > 250 && f.indexOf(q) - k > -12)) {
          const suma = {};
          for (const e of eventos) { const a = Math.max(e.a, q.t - q.dt), b = Math.min(e.a + e.d, q.t); if (b - a > 15) { const n = (hilo[e.k] || e.k) + " / " + e.n; suma[n] = (suma[n] || 0) + b - a; } }
          console.log(`  TRAZA +${f.indexOf(q) - k} (${q.dt.toFixed(0)} ms): ` + Object.entries(suma).sort((a, b) => b[1] - a[1]).filter(([n]) => !/RunTask|ExecuteDeferred|CommandBuffer:|CommandBufferStub|PutChanged/.test(n)).slice(0, 14).map(([n, v]) => n + " " + v.toFixed(0)).join("; "));
        }
      }
      if (perfil) {
        const nodos = new Map(perfil.nodes.map((n) => [n.id, n])), padre = new Map();
        for (const n of perfil.nodes) for (const c of n.children || []) padre.set(c, n.id);
        let t = perfil.startTime; const ts = perfil.timeDeltas.map((d) => (t += d));
        const j = perfil.samples.findIndex((s) => nodos.get(s).callFrame.functionName === "marcaDelPerfil"), off = ts[j] / 1000 - m0;
        for (const q of f.slice(k, k + 12).filter((q) => q.js > antes + 5).slice(0, 3)) {
          const propio = {}, total = {};
          for (let s = 0; s < ts.length; s++) {
            const w = ts[s] / 1000 - off;
            if (w < q.fin - q.js || w > q.fin) continue;
            const d = perfil.timeDeltas[s] / 1000, vistos = new Set();
            for (let n = perfil.samples[s], u = true; n; n = padre.get(n), u = false) {
              const c = nodos.get(n).callFrame, e = c.functionName + "@" + c.url.split("/").pop().split("?")[0] + ":" + c.lineNumber;
              if (u) propio[e] = (propio[e] || 0) + d;
              if (!vistos.has(e)) vistos.add(e), (total[e] = (total[e] || 0) + d);
            }
          }
          const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([e, v]) => e + " " + v.toFixed(1)).join(", ");
          console.log(`  perfil del +${f.indexOf(q) - k}: PROPIO ${top(propio, 12)}\n     TOTAL ${top(total, 30)}`);
        }
      }
    }
} finally {
  await browser.close();
}
