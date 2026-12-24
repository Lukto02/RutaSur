// Qué hay adentro de cada cuadro largo, en la carga y manejando: llamadas a WebGL (subidas con sus MB, compilaciones,
// dibujos), render, cull y tránsito. Con la pantalla sincronizada, como juega una persona (README, tanda 14).
//   GPU=1 node survey/cuadros.mjs [lat,lon] [segundos] [m/s] [salida.json]
// VERSIONES="antes=carpeta,ahora" y VUELTAS=3: alterna versiones en el mismo turno de la placa (sin esperar entre una y
// otra) y al final da la mediana. Los .js que haya en la carpeta (como los sirve vite) reemplazan a los del servidor.
// `tareas` (el hilo principal ocupado más de 50 ms) no depende de quién más use la placa; los cuadros, sí. PERFIL=1 suma el perfil de CPU a los cuadros más largos (molesta: no comparar tiempos con y sin él).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [lat, lon] = (process.argv[2] || "-31.4189363,-64.1935255").split(",").map(Number),
  secs = +process.argv[3] || 12,
  speed = +process.argv[4] || 33,
  out = process.argv[5],
  versions = (process.env.VERSIONES || "ahora").split(",").map((v) => v.split("=")),
  rounds = +process.env.VUELTAS || 1,
  port = process.env.PUERTO || 5197;

function probe() {
  const S = (globalThis.__cuadros = { frames: [], phase: "carga", marks: {} });
  let cur = null;
  const add = (k, ms, n = 0) => {
    if (!cur) return;
    const e = (cur.k[k] ||= [0, 0, 0, 0]);
    e[0] += ms;
    e[1]++;
    e[2] += n;
    e[3] = Math.max(e[3], ms);
  };
  S.add = add;
  const proto = WebGL2RenderingContext.prototype,
    bytes = {
      bufferData: (a) => a[1]?.byteLength ?? (typeof a[1] === "number" ? a[1] : 0),
      bufferSubData: (a) => a[2]?.byteLength || 0,
      texImage2D: (a) => { const s = a.at(-1); return s?.width ? s.width * s.height * 4 : s?.byteLength || 0; },
      texSubImage2D: (a) => { const s = a.at(-1); return s?.width ? s.width * s.height * 4 : s?.byteLength || 0; },
    },
    groups = { drawElements: "dibujo", drawArrays: "dibujo", drawElementsInstanced: "dibujo", drawArraysInstanced: "dibujo", getActiveUniform: "uniforms", getActiveAttrib: "uniforms", getUniformLocation: "uniforms", getAttribLocation: "uniforms" };
  for (const n of ["bufferData", "bufferSubData", "texImage2D", "texSubImage2D", "texStorage2D", "texImage3D", "generateMipmap", "compileShader", "linkProgram", "getProgramParameter", "getProgramInfoLog", "getShaderInfoLog", "getShaderParameter", "getActiveUniform", "getActiveAttrib", "getUniformLocation", "getAttribLocation", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "readPixels", "getError", "checkFramebufferStatus", "blitFramebuffer", "clear"]) {
    const fn = proto[n];
    if (!fn) continue;
    proto[n] = function (...a) {
      const t = performance.now(), r = fn.apply(this, a), ms = performance.now() - t;
      add(groups[n] || n, ms, bytes[n]?.(a) || 0);
      return r;
    };
  }
  const wrap = (obj, name, label) => {
    const fn = obj[name];
    obj[name] = function (...a) {
      const t = performance.now();
      try { return fn.apply(this, a); } finally { add(label, performance.now() - t); }
    };
  };
  const watch = (name, on) => {
    let v;
    Object.defineProperty(globalThis, name, { configurable: true, get: () => v, set: (x) => { v = x; on(x); } });
  };
  watch("__renderer", (r) => {
    const render = r.render;
    r.render = function (...a) {
      const t = performance.now(), before = r.info.programs?.length || 0;
      S.marks.primerRender ??= t;
      render.apply(this, a);
      add("RENDER", performance.now() - t);
      const n = (r.info.programs?.length || 0) - before;
      if (n > 0) for (const p of r.info.programs.slice(before)) add("PROGRAMA TARDE " + p.name, 0), (S.late ||= []).push([S.phase, Math.round(t), p.name, p.type]);
    };
  });
  let done;
  watch("__world", (w) => {
    S.marks.mundo ??= performance.now();
    const p = Object.getPrototypeOf(w);
    if (done) return;
    done = true;
    wrap(p, "cull", "CULL");
    wrap(p, "stream", "STREAM");
  });
  watch("__traffic", (c) => wrap(Object.getPrototypeOf(c), "tick", "TRANSITO"));
  // Un cuadro va de un requestAnimationFrame al siguiente: lo que corre entre los dos lo retrasa.
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    if (cur) {
      cur.ms = now - last;
      cur.f = S.phase;
      if (cur.ms > 24 || S.phase === "manejo") S.frames.push(cur);
    }
    cur = { t: now, k: {} };
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (S.long ||= []).push([Math.round(e.startTime), Math.round(e.duration), S.phase]))).observe({ type: "longtask", buffered: true });
  } catch {}
}
// El recorrido de rendimiento.mjs.
const src = readFileSync(new URL("./rendimiento.mjs", import.meta.url), "utf8"),
  at = src.indexOf("function drive({ speed })"),
  drive = src.slice(at, src.indexOf("\n}\n", at) + 2);

// Sin ventana, con la misma placa y a 60 por segundo. Con ventana (VENTANA=1), si otra la tapa o se apaga la pantalla
// Chromium baja a un cuadro por segundo (todos de 1.017 ms), y con varios agentes abriendo ventanas pasaba una de cada dos.
const all = {};
async function run(name, old, round) {
const b = await chromium.launch({ headless: !process.env.VENTANA, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => /warning|error/.test(m.type()) && problems.length < 15 && problems.push(m.text().slice(0, 200)));
  if (old)
    await page.route(/localhost:\d+\/[\w-]+\.js(\?|$)/, (r) => {
      const f = path.join(old, path.basename(new URL(r.request().url()).pathname));
      return existsSync(f) ? r.fulfill({ contentType: "text/javascript", body: readFileSync(f, "utf8") }) : r.continue();
    });
  await page.addInitScript(probe);
  const cdp = process.env.PERFIL && (await page.context().newCDPSession(page));
  if (cdp) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    await cdp.send("Profiler.start");
  }
  await page.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14.5`, { timeout: 120000 });
  await page.waitForFunction(() => globalThis.__world && document.querySelector("#coords")?.textContent, undefined, { timeout: 180000 });
  await page.waitForTimeout(+(process.env.ESPERA ?? 12) * 1000);
  const clock = cdp && (await page.evaluate(function () {
    const t0 = performance.now();
    (function marcaPerfil() { while (performance.now() < t0 + 12); })();
    return t0;
  }));
  await page.evaluate(`globalThis.__cuadros.phase = "manejo"; (${drive})({ speed: ${speed} })`);
  await page.waitForTimeout(secs * 1000);
  const prof = cdp && (await cdp.send("Profiler.stop")).profile;
  const S = await page.evaluate(() => ({ ...globalThis.__cuadros, add: 0, placa: (() => { const gl = globalThis.__renderer.getContext(), e = gl.getExtension("WEBGL_debug_renderer_info"); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 40) : "?"; })(), teselas: globalThis.__world.tiles.size, cargando: globalThis.__world.pending.size }));
  const pct = (a, p) => +(a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] || 0).toFixed(1);
  const m = S.frames.filter((f) => f.f === "manejo").map((f) => f.ms), c = S.frames.filter((f) => f.f === "carga");
  const over = (a, n) => a.filter((x) => x > n).length;
  const first = S.marks.primerRender;
  const sum = {
    version: name, primerRender: Math.round(first), mundo: Math.round(S.marks.mundo),
    carga: { largos50: over(c.map((f) => f.ms), 50), peor: Math.round(Math.max(0, ...c.map((f) => f.ms))), tras: [...c].filter((f) => f.t + f.ms >= S.marks.mundo).map((f) => Math.round(f.ms)).sort((x, y) => y - x).slice(0, 8) },
    manejo: { fps: +((1000 * m.length) / m.reduce((x, y) => x + y, 0)).toFixed(1), p95: pct(m, 0.95), p99: pct(m, 0.99), largos50: over(m, 50), largos100: over(m, 100), exceso50: Math.round(m.reduce((n, x) => n + Math.max(0, x - 50), 0)), peor: Math.round(Math.max(...m)) },
    placa: S.placa, teselas: S.teselas, cargando: S.cargando, tarde: (S.late || []).length, problemas: problems.slice(0, 6),
  };
  const tasks = (phase) => {
    const l = (S.long || []).filter((x) => x[2] === phase).map((x) => x[1]);
    return { mas50: l.length, mas100: over(l, 100), suma: l.reduce((x, y) => x + y, 0), peor: Math.max(0, ...l) };
  };
  sum.carga.tareas = tasks("carga");
  sum.manejo.tareas = tasks("manejo");
  console.log(JSON.stringify(sum));
  (all[name] ||= []).push(sum);
  const show = (f) => `${f.f} t=${Math.round(f.t)} ${Math.round(f.ms)} ms: ` + Object.entries(f.k).sort((x, y) => y[1][0] - x[1][0]).slice(0, 9).filter(([, e]) => e[0] > 1 || e[2] > 2e5).map(([k, e]) => `${k} ${Math.round(e[0])}ms×${e[1]}${e[2] ? " " + (e[2] / 1048576).toFixed(1) + "MB" : ""}${e[3] > 15 ? " máx " + Math.round(e[3]) : ""}`).join(" · ");
  const top = (phase, n) => S.frames.filter((f) => f.f === phase).sort((x, y) => y.ms - x.ms).slice(0, n);
  if (!process.env.CORTO) for (const f of [...top("carga", 14), ...top("manejo", 14)]) console.log(show(f));
  if (prof) {
    const byId = new Map(prof.nodes.map((n) => [n.id, n])), up = new Map();
    for (const n of prof.nodes) for (const k of n.children || []) up.set(k, n.id);
    const key = (n) => (n.callFrame.functionName || "(anónima)") + " " + n.callFrame.url.split("/").pop().split("?")[0] + ":" + (n.callFrame.lineNumber + 1);
    const marks = new Set(prof.nodes.filter((n) => n.callFrame.functionName === "marcaPerfil").map((n) => n.id));
    let t = prof.startTime / 1000, seen = null;
    prof.samples.forEach((id, k) => { t += prof.timeDeltas[k] / 1000; if (seen === null && marks.has(id)) seen = t; });
    const off = (seen ?? 0) - clock, heavy = [...top("carga", 8), ...top("manejo", 10)].map((f) => ({ f, incl: new Map(), self: new Map() }));
    t = prof.startTime / 1000 - off;
    prof.samples.forEach((id, k) => {
      const dt = prof.timeDeltas[k] / 1000;
      t += dt;
      const h = heavy.find((x) => t > x.f.t && t <= x.f.t + x.f.ms);
      if (!h) return;
      const s = key(byId.get(id));
      h.self.set(s, (h.self.get(s) || 0) + dt);
      const had = new Set();
      for (let q = id; q != null; q = up.get(q)) { const s = key(byId.get(q)); if (!had.has(s)) had.add(s), h.incl.set(s, (h.incl.get(s) || 0) + dt); }
    });
    const best = (m, n) => [...m].filter(([k]) => !k.startsWith("(root)")).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => k + " " + Math.round(v)).join(" | ");
    for (const h of heavy) console.log(`\nPERFIL ${h.f.f} t=${Math.round(h.f.t)} ${Math.round(h.f.ms)} ms\n  incluido: ${best(h.incl, 16)}\n  propio: ${best(h.self, 8)}`);
  }
  if (out) writeFileSync(versions.length * rounds > 1 ? out.replace(/(\.json)?$/, `-${name}${round}.json`) : out, JSON.stringify({ sum, S }));
} finally {
  await b.close();
}
}
for (let k = 0; k < rounds; k++)
  for (let n = 0; n < versions.length; n++) {
    const [name, dir] = versions[(n + k) % versions.length];
    await run(name, dir, k + 1).catch((e) => console.log(name, "falló:", e.message.slice(0, 200)));
  }
if (rounds > 1)
  for (const [name, list] of Object.entries(all)) {
    const med = (f) => { const a = list.map(f).sort((x, y) => x - y); return a[a.length >> 1]; };
    console.log(`MEDIANA ${name} (${list.length}): mundo ${med((s) => s.mundo)} · carga peor ${med((s) => s.carga.peor)}, tareas de más de 100 ms ${med((s) => s.carga.tareas.mas100)}, primer cuadro del juego ${med((s) => s.carga.tras[0])} · manejo ${med((s) => s.manejo.fps)} fps, p95 ${med((s) => s.manejo.p95)}, más de 50 ms ${med((s) => s.manejo.largos50)}, peor ${med((s) => s.manejo.peor)}; tareas largas ${med((s) => s.manejo.tareas.mas50)}, suman ${med((s) => s.manejo.tareas.suma)}, peor ${med((s) => s.manejo.tareas.peor)}`);
  }
