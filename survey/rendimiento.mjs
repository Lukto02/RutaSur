// Medición de rendimiento (con el servidor en 5194): carga el juego en un lugar, espera el barrio,
// maneja un recorrido fijo siguiendo las calles y registra tiempos de carga, cuadros, cuadros largos,
// draw calls, triángulos y memoria.
//   node survey/rendimiento.mjs [lugar|todos] [--gpu] [--segundos 45] [--vel 16] [--json archivo] [--puerto 5197]
//     [--perfil carga|manejo]
// Lugares: escobar, cordoba, obelisco (o "lat,lon"). Sin --gpu usa SwiftShader (CPU, headless): a
// 1280x720 da menos de un cuadro por segundo, no sirve para manejar. Con --gpu abre una ventana con
// ANGLE sobre D3D11 (la GPU de la PC), sin vsync ni tope de cuadros. --perfil agrega el perfil de CPU
// (funciones con más tiempo propio e incluido) de la carga o del manejo.
// Mejor con el servidor sin recarga en vivo: `npx vite --config survey/vite-medir.config.mjs` (5197);
// en el 5194 cada archivo que guarda otro agente recarga la página en medio de la medición.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const PLACES = {
  escobar: [-34.3489646, -58.7904623],
  cordoba: [-31.4189363, -64.1935255],
  obelisco: [-34.603709, -58.381627],
};
const args = process.argv.slice(2);
const flag = (name, def) => {
  const k = args.indexOf("--" + name);
  if (k < 0) return def;
  const v = args[k + 1];
  args.splice(k, 2);
  return v;
};
const gpu = args.includes("--gpu");
if (gpu) args.splice(args.indexOf("--gpu"), 1);
// --vsync: con la pantalla sincronizada, como juega una persona. Es lo que vale para los TIRONES: sin tope se satura la cola
// de la placa y se traban dibujos con shaders ya usados (0,4 a 0,8 s que jugando no pasan; README, tanda 14). Sin
// --vsync sirve para comparar el costo por cuadro.
const vsync = args.includes("--vsync");
if (vsync) args.splice(args.indexOf("--vsync"), 1);
const seconds = +flag("segundos", 45);
const speed = +flag("vel", 16);
const jsonOut = flag("json", null);
const profile = flag("perfil", null);
// 5197: survey/vite-medir.config.mjs, sin recarga en vivo (ver arriba de ese archivo).
const port = +flag("puerto", 5194);
// Calidad fija (alta) salvo "--calidad auto": si el juego baja solo a `low` en medio de la medición
// (menos de 32 cuadros por segundo un rato, main.js), cambian la distancia de dibujo y el radio de
// las casas y la medición ya no es comparable (ni se completa el barrio que espera).
const quality = flag("calidad", "alta").replace("auto", "");
// --hora 21: otra hora del día (la del juego por defecto, 14,5). De noche no hay sombra del sol (ni
// su costo) y hay faros: no se compara con una de día.
const hour = flag("hora", "14.5");
const nearArg = flag("cerca", null),
  near = nearArg == null ? null : +nearArg;
const which = args[0] || "todos";
const list =
  which === "todos"
    ? Object.keys(PLACES)
    : which.includes(",")
      ? [which]
      : [which];

// Se instala antes que el juego: envuelve el renderer y el mundo apenas main.js los publica.
function probe() {
  const S = (globalThis.__perf = {
    t0: performance.now(),
    frames: [],
    ticks: [],
    long: [],
    renders: 0,
    renderMs: [],
    shadowFrames: 0,
    calls: [],
    tris: [],
    firstFrame: null,
    phase: "carga",
    cull: [],
    stream: [],
    builds: { barrio: [], casas: [] },
  });
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) S.long.push([Math.round(e.startTime), Math.round(e.duration), S.phase]);
    }).observe({ type: "longtask", buffered: true });
  } catch {}
  let last = null;
  // CPU de render por cuadro: con el post-proceso (post.js) son ~13 llamadas a render por cuadro;
  // se suman las de cada cuadro y se anotan en el tick siguiente.
  let frameMs = 0,
    frameShadow = false;
  const tick = (t) => {
    if (frameMs) S.renderMs.push([+frameMs.toFixed(2), frameShadow ? 1 : 0, S.phase]);
    frameMs = 0;
    frameShadow = false;
    if (last != null && S.firstFrame != null) S.frames.push([Math.round(t), +(t - last).toFixed(1), S.phase]);
    last = t;
    // La hora de verdad en que corre (la `t` del requestAnimationFrame es la del navegador y puede venir atrasada):
    // para repartir las muestras del perfil entre cuadros.
    const now = performance.now();
    if (S.ticks.length && S.phase === "manejo") S.ticks.at(-1)[1] = now;
    if (S.phase === "manejo") S.ticks.push([now, now]);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  let R;
  Object.defineProperty(globalThis, "__renderer", {
    configurable: true,
    get: () => R,
    set(r) {
      R = r;
      const render = r.render.bind(r);
      r.render = (scene, camera) => {
        const shadow = r.shadowMap.needsUpdate;
        const before = r.info.programs?.length || 0;
        const a = performance.now();
        render(scene, camera);
        const ms = performance.now() - a;
        // Programas nuevos dentro de render: se compilaron al dibujar (no los tomó compileAsync).
        // Se anota el nombre (tipo de material) y el principio de la clave para saber cuál es.
        const progs = r.info.programs || [];
        for (let i = before; i < progs.length; i++) {
          // De quién es: las mallas de la escena cuyo material quedó con ese programa (nombre de la malla
          // y de dos padres, tipo y nombre del material; hasta tres).
          const owners = [];
          scene.traverse((o) => {
            if (owners.length >= 3 || !o.material) return;
            for (const mat of [].concat(o.material))
              if (r.properties.get(mat).currentProgram === progs[i]) {
                const up = [o.name, o.parent?.name, o.parent?.parent?.name].filter(Boolean).join(" < ");
                // Sin nombres ("Mesh [MeshLambertMaterial]") no se sabía de quién era: el tamaño del mapa,
                // el principio de su onBeforeCompile y los atributos de la geometría ayudan a buscarlo.
                const img = mat.map?.image,
                  obc = mat.onBeforeCompile && String(mat.onBeforeCompile).replace(/\s+/g, " ").slice(0, 90),
                  attrs = Object.keys(o.geometry?.attributes || {}).join(",");
                owners.push(
                  `${up || o.type} [${mat.type}${mat.name ? " " + mat.name : ""}]` +
                    (img ? ` map ${img.width}×${img.height}` : "") +
                    (o.isInstancedMesh ? " instanciada" : "") +
                    ` attrs ${attrs}` +
                    (obc && !/^onBeforeCompile\(\) ?\{ ?\}$/.test(obc) ? ` obc ${obc}` : ""),
                );
                break;
              }
          });
          (S.lateShaders ||= []).push([Math.round(a), +ms.toFixed(0), progs[i].name, String(progs[i].cacheKey).slice(0, 600), S.phase, owners]);
        }
        if (S.firstFrame == null) S.firstFrame = a - S.t0;
        S.renders++;
        if (shadow) S.shadowFrames++;
        frameMs += ms;
        frameShadow ||= shadow;
        S.lastInfo = { calls: r.info.render.calls, tris: r.info.render.triangles };
      };
    },
  });
  let W;
  Object.defineProperty(globalThis, "__world", {
    configurable: true,
    get: () => W,
    set(w) {
      W = w;
      const proto = Object.getPrototypeOf(w);
      if (proto.__medido) return;
      proto.__medido = true;
      // Los build de barrio.js y suburb.js se envuelven en el primer cull que los encuentra (con
      // import() desde la página no siempre es el mismo módulo: vite agrega ?t= al recargar).
      const wrapBuild = (obj, key) => {
        const proto = obj && Object.getPrototypeOf(obj);
        if (!proto || proto.__medido) return;
        proto.__medido = true;
        const fn = proto.build;
        proto.build = function (...a) {
          const t = performance.now();
          const out = fn.apply(this, a);
          const ms = performance.now() - t;
          S.builds[key].push([+ms.toFixed(2), S.phase]);
          // Las celdas lentas (más de 100 ms), con lo que tienen: para ver qué las hace caras.
          const c = a[0];
          if (ms > 100)
            (S.slow ||= []).push({
              ms: Math.round(ms),
              tipo: key,
              fase: S.phase,
              x: Math.round(c.x),
              z: Math.round(c.z),
              casas: c.houses?.length,
              vertices: c.houses?.reduce((n, h) => n + (h.vertices?.length || 0), 0),
              maxVertices: c.houses?.reduce((n, h) => Math.max(n, h.vertices?.length || 0), 0),
              tramos: c.parts?.length,
            });
          return out;
        };
      };
      const cull = proto.cull;
      proto.cull = function (...a) {
        // Distancia de dibujo que pide main.js: 560 = calidad baja (para ver si la automática bajó).
        if (S.limit !== a[2]) (S.limits ||= []).push([Math.round(performance.now()), a[2], S.phase]);
        S.limit = a[2];
        for (const t of this.tiles.values()) {
          wrapBuild(t.barrio, "barrio");
          wrapBuild(t.neighborhood, "casas");
        }
        return cull.apply(this, a);
      };
      for (const name of ["cull", "stream"]) {
        const fn = proto[name];
        proto[name] = function (...a) {
          const t = performance.now();
          const out = fn.apply(this, a);
          S[name].push([+(performance.now() - t).toFixed(2), S.phase]);
          return out;
        };
      }
    },
  });
}

// Perfil de CPU resumido: las funciones con más tiempo propio y con más tiempo incluido (lo que
// llaman), con archivo y línea. El tiempo incluido cuenta cada muestra una vez por función.
function summarize(prof, { longs = [], frames = [], offset = 0 } = {}) {
  const byId = new Map(prof.nodes.map((n) => [n.id, n])),
    parent = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const key = (n) => {
    const f = n.callFrame,
      file = f.url.split("/").pop().split("?")[0];
    return (f.functionName || "(anónima)") + " " + (file ? file + ":" + (f.lineNumber + 1) : "");
  };
  const self = new Map(),
    total = new Map();
  let all = 0;
  prof.samples.forEach((id, k) => {
    const dt = (prof.timeDeltas[k] || 0) / 1000;
    all += dt;
    const n = byId.get(id);
    const name = key(n);
    if (["(idle) ", "(program) ", "(garbage collector) "].includes(name) || name.startsWith("(idle)")) {
      self.set(name, (self.get(name) || 0) + dt);
      return;
    }
    self.set(name, (self.get(name) || 0) + dt);
    const seen = new Set();
    for (let m = id; m != null; m = parent.get(m)) {
      const s = key(byId.get(m));
      if (seen.has(s)) continue;
      seen.add(s);
      total.set(s, (total.get(s) || 0) + dt);
    }
  });
  const top = (m, n) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, v]) => [k.trim(), Math.round(v)]);
  // Tareas largas: tramos de muestras seguidas sin "(idle)" de más de 100 ms, con lo que más tiempo
  // incluido tuvo adentro (así se ve qué armó cada tirón, no sólo el total del recorrido).
  const runs = [];
  let run = null;
  prof.samples.forEach((id, k) => {
    const dt = (prof.timeDeltas[k] || 0) / 1000,
      name = key(byId.get(id));
    if (name.startsWith("(idle)")) {
      if (run && run.ms > 100) runs.push(run);
      run = null;
      return;
    }
    run ||= { ms: 0, fns: new Map() };
    run.ms += dt;
    const seen = new Set();
    for (let m = id; m != null; m = parent.get(m)) {
      const s = key(byId.get(m)).trim();
      if (seen.has(s) || s === "(root)") continue;
      seen.add(s);
      run.fns.set(s, (run.fns.get(s) || 0) + dt);
    }
  });
  if (run && run.ms > 100) runs.push(run);
  const largas = runs
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 10)
    .map((r) => [Math.round(r.ms), top(r.fns, 8)]);
  // `tareas`: cada tarea larga (inicio en ms de la página, duración) con las funciones (tiempo incluido)
  // de las muestras que caen adentro.
  const tareas = longs.map(([start, dur]) => ({ start, dur, fns: new Map() }));
  let t = prof.startTime / 1000 - offset;
  prof.samples.forEach((id, k) => {
    t += (prof.timeDeltas[k] || 0) / 1000;
    const task = tareas.find((x) => t >= x.start && t <= x.start + x.dur);
    if (!task) return;
    const seen = new Set();
    for (let m = id; m != null; m = parent.get(m)) {
      const s = key(byId.get(m)).trim();
      if (seen.has(s) || s === "(root)") continue;
      seen.add(s);
      task.fns.set(s, (task.fns.get(s) || 0) + (prof.timeDeltas[k] || 0) / 1000);
    }
  });
  // `cuadros`: cada cuadro largo ([fin, duración] de S.frames) con lo que corrió entre un requestAnimationFrame
  // y el siguiente: `raices`, la función de más afuera de cada pila (con el reposo, el recolector y lo del
  // navegador aparte: ahí se ve si el cuadro fue CPU o espera), y las de más tiempo incluido.
  const cuadros = frames.map(([end, dur]) => ({ start: end - dur, end, dur, roots: new Map(), fns: new Map() }));
  t = prof.startTime / 1000 - offset;
  prof.samples.forEach((id, k) => {
    const dt = (prof.timeDeltas[k] || 0) / 1000;
    t += dt;
    const c = cuadros.find((x) => t > x.start && t <= x.end);
    if (!c) return;
    const seen = new Set();
    let root = "?";
    for (let m = id; m != null; m = parent.get(m)) {
      const s = key(byId.get(m)).trim();
      if (s === "(root)") continue;
      root = s;
      if (seen.has(s)) continue;
      seen.add(s);
      c.fns.set(s, (c.fns.get(s) || 0) + dt);
    }
    c.roots.set(root, (c.roots.get(root) || 0) + dt);
  });
  return {
    ms: Math.round(all),
    cuadros: cuadros.sort((a, b) => b.dur - a.dur).slice(0, 40).map((c) => ({ ms: Math.round(c.dur), fin: Math.round(c.end), raices: top(c.roots, 8), incluido: top(c.fns, 25) })),
    propio: top(self, 25),
    incluido: top(total, 40),
    largas,
    tareas: tareas.sort((a, b) => b.dur - a.dur).slice(0, 15).map((x) => [x.dur, x.start, top(x.fns, 10)]),
  };
}
const pct = (arr, p) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(1);
};

async function measure(browser, name) {
  const [lat, lon] = PLACES[name] || name.split(",").map(Number);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Lo que world.js avisa con console.warn al fallar una tesela (si no, sólo se ve "No se pudo cargar la zona").
  const warnings = [];
  page.on("console", async (m) => {
    if (m.type() !== "warning" || warnings.length >= 20) return;
    const stack = await m.args()[0]?.evaluate((e) => e?.stack).catch(() => null);
    warnings.push((stack || m.text()).slice(0, 600));
  });
  // Otro agente guarda un archivo y vite recarga la página: la medición no vale, se repite.
  let loads = 0;
  page.on("load", () => loads++);
  page.reloaded = () => loads > 1;
  await page.addInitScript(probe);
  // --cerca N: distancia del modelo a la caja de los estacionados (models.js); 1e9 = siempre el modelo.
  if (near != null) await page.addInitScript((n) => (globalThis.__parkedNear = n), near);
  // --perfil carga|manejo: perfil de CPU (DevTools) de esa etapa, resumido por función.
  const cdp = profile && (await page.context().newCDPSession(page));
  if (cdp) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
    if (profile === "carga") await cdp.send("Profiler.start");
  }
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/?lat=${lat}&lon=${lon}${quality ? "&calidad=" + quality : ""}&hora=${hour}${process.env.URL_EXTRA ? "&" + process.env.URL_EXTRA : ""}`, {
    // Con la PC cargada (otros agentes con sus navegadores) vite tarda en servir la página.
    timeout: 120000,
  });
  const gpuName = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?";
  });
  await page
    .waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, {
      timeout: 240000,
    })
    .catch(async (e) => {
      // Que se vea por qué no cargó (un error de la página o el cartel), no sólo el tiempo vencido.
      const shown = await page
        .evaluate(() => [document.body.innerText.slice(0, 300), globalThis.__world?.pending?.size])
        .catch(() => "?");
      throw Error(`${e.message}\nerrores de la página: ${errors.slice(0, 5).join(" | ") || "ninguno"}\npágina: ${JSON.stringify(shown)}\navisos: ${warnings.join(" | ")}`);
    });
  // Barrio armado: todas las celdas de barrio.js a menos de 305 m y las de casas (suburb.js) en su
  // radio de dibujo ya tienen malla, en las teselas cargadas.
  const ready = await page
    .waitForFunction(
      () => {
        const w = globalThis.__world,
          c = globalThis.__car;
        if (!w || !c || w.pending.size) return false;
        for (const t of w.tiles.values()) {
          for (const cell of t.barrio?.cells.values() || [])
            if (Math.hypot(cell.x - c.x, cell.z - c.z) < 290 && !cell.mesh) return false;
          for (const cell of t.neighborhood?.cells.values() || [])
            // `built` (suburb.js con armado repartido): una celda sin casas queda armada y sin mallas.
            if (
              Math.hypot(cell.x - c.x, cell.z - c.z) < 780 &&
              !(cell.built ?? cell.meshes.length)
            )
              return false;
        }
        return performance.now() - globalThis.__perf.t0;
      },
      undefined,
      { timeout: 240000, polling: 250 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);
  // Unos segundos quieto (llegan ortofotos, se rearman veredas) y después el recorrido.
  await page.waitForTimeout(4000);
  if (page.reloaded() || !(await page.evaluate(() => !!globalThis.__world))) {
    await page.close();
    throw Error("recargada");
  }
  const still = await page.evaluate(snapshot);
  let perfil;
  if (profile === "carga") perfil = summarize((await cdp.send("Profiler.stop")).profile);
  await page.evaluate(() => {
    globalThis.__perf.phase = "manejo";
    // Costo del auto rígido (rigid.js, main.js lo suma en __rigid): desde acá.
    globalThis.__perf.rigid0 = { ...(globalThis.__rigid || { ms: 0, steps: 0 }) };
  });
  if (profile === "manejo") await cdp.send("Profiler.start");
  // El reloj del perfil y el de la página se alinean con una función que se busca en las muestras: con la hora de
  // un evaluate suelto el corrimiento era de hasta un cuadro largo, y el costo caía en el cuadro de al lado.
  const startedAt =
    profile === "manejo"
      ? await page.evaluate(function () {
          const t0 = performance.now();
          (function marcaPerfil() {
            while (performance.now() < t0 + 12);
          })();
          return t0;
        })
      : 0;
  await page.evaluate(drive, { seconds, speed });
  await page.waitForTimeout(seconds * 1000);
  if (profile === "manejo") {
    const prof = (await cdp.send("Profiler.stop")).profile;
    // PERFIL_CRUDO=archivo.cpuprofile: el perfil entero (se abre en DevTools, pestaña Performance).
    if (process.env.PERFIL_CRUDO) writeFileSync(process.env.PERFIL_CRUDO, JSON.stringify({ ...prof, inicioPagina: startedAt }));
    // Las tareas largas del manejo (longtask, de más de 100 ms), con las funciones de las muestras
    // que caen adentro: cada una es un cuadro trabado. El reloj del perfil (µs) se alinea con el de la
    // página por el momento del start.
    const longs = (await page.evaluate(() => globalThis.__perf.long)).filter((l) => l[2] === "manejo" && l[1] > 100);
    const frames = (await page.evaluate(() => globalThis.__perf.ticks)).map(([a, b]) => [b, b - a]).filter((f) => f[1] > 100);
    const marks = new Set(prof.nodes.filter((n) => n.callFrame.functionName === "marcaPerfil").map((n) => n.id));
    let at = prof.startTime / 1000,
      seen = null;
    prof.samples.forEach((id, k) => {
      at += (prof.timeDeltas[k] || 0) / 1000;
      if (seen === null && marks.has(id)) seen = at;
    });
    perfil = summarize(prof, { longs, frames, offset: (seen ?? prof.startTime / 1000) - startedAt });
  }
  await page.evaluate(() => {
    globalThis.__perf.phase = "fin";
    globalThis.__stopDrive = true;
  });
  if (page.reloaded()) {
    await page.close();
    throw Error("recargada");
  }
  const moving = await page.evaluate(snapshot);
  const S = await page.evaluate(() => {
    const S = globalThis.__perf;
    return { ...S, calidad: globalThis.__calidad, rigid: globalThis.__rigid, now: performance.now() };
  });
  await page.close();
  const of = (rows, phase, k = 1) => rows.filter((r) => r.at(-1) === phase).map((r) => r[k]);
  const frameCarga = of(S.frames, "carga"),
    frameManejo = of(S.frames, "manejo");
  const res = {
    lugar: name,
    gpu: gpuName,
    errores: errors.slice(0, 3),
    primerCuadroMs: Math.round(S.firstFrame),
    barrioListoMs: ready && Math.round(ready),
    carga: {
      cuadros: frameCarga.length,
      p50: pct(frameCarga, 50),
      p95: pct(frameCarga, 95),
      largos50: frameCarga.filter((d) => d > 50).length,
      peorMs: frameCarga.length ? Math.max(...frameCarga) : null,
      tareasLargas: S.long.filter((l) => l[2] === "carga").length,
      tareasLargasMs: S.long.filter((l) => l[2] === "carga").reduce((n, l) => n + l[1], 0),
      peoresTareas: S.long.filter((l) => l[2] === "carga").map((l) => l[1]).sort((a, b) => b - a).slice(0, 8),
    },
    manejo: {
      cuadros: frameManejo.length,
      fps: frameManejo.length ? +((1000 * frameManejo.length) / frameManejo.reduce((a, b) => a + b, 0)).toFixed(1) : null,
      p50: pct(frameManejo, 50),
      p95: pct(frameManejo, 95),
      p99: pct(frameManejo, 99),
      largos50: frameManejo.filter((d) => d > 50).length,
      largos100: frameManejo.filter((d) => d > 100).length,
      // Cuánto se pasan de 100 ms en total: varía menos entre corridas que contar los cuadros.
      exceso100: Math.round(frameManejo.reduce((n, d) => n + Math.max(0, d - 100), 0)),
      peores: [...frameManejo].sort((a, b) => b - a).slice(0, 8),
      peorMs: frameManejo.length ? Math.max(...frameManejo) : null,
      tareasLargas: S.long.filter((l) => l[2] === "manejo").length,
      tareasLargasMs: S.long.filter((l) => l[2] === "manejo").reduce((n, l) => n + l[1], 0),
      peoresTareas: S.long.filter((l) => l[2] === "manejo").map((l) => l[1]).sort((a, b) => b - a).slice(0, 6),
      renderMsP50: pct(of(S.renderMs, "manejo", 0), 50),
      renderMsP95: pct(of(S.renderMs, "manejo", 0), 95),
      sombras: S.renderMs.filter((r) => r[2] === "manejo" && r[1]).length,
      // Cuadros que redibujan el mapa de sombras contra los que no (ms de CPU de render).
      renderSombraP50: pct(S.renderMs.filter((r) => r[2] === "manejo" && r[1]).map((r) => r[0]), 50),
      renderSinSombraP50: pct(S.renderMs.filter((r) => r[2] === "manejo" && !r[1]).map((r) => r[0]), 50),
      cullMsP50: pct(of(S.cull, "manejo", 0), 50),
      cullMsP95: pct(of(S.cull, "manejo", 0), 95),
      streamMsMax: Math.max(0, ...of(S.stream, "manejo", 0)),
    },
    celdas: Object.fromEntries(
      Object.entries(S.builds).map(([k, v]) => [
        k,
        {
          n: v.length,
          ms: Math.round(v.reduce((a, b) => a + b[0], 0)),
          peor: v.length ? Math.max(...v.map((b) => b[0])) : 0,
          manejoN: v.filter((b) => b[1] === "manejo").length,
          manejoMs: Math.round(v.filter((b) => b[1] === "manejo").reduce((a, b) => a + b[0], 0)),
        },
      ]),
    ),
    limites: S.limits,
    // Auto rígido manejando: pasos de 1/120 s y microsegundos de drive() por paso.
    rigido: S.rigid && S.rigid0 && {
      pasos: S.rigid.steps - S.rigid0.steps,
      usPorPaso: +((1000 * (S.rigid.ms - S.rigid0.ms)) / Math.max(1, S.rigid.steps - S.rigid0.steps)).toFixed(1),
      msPorSegundo: +((S.rigid.ms - S.rigid0.ms) / ((S.rigid.steps - S.rigid0.steps) / 120 || 1)).toFixed(2),
    },
    // Shaders compilados al dibujar: [ms, ms del render, material, clave, etapa].
    tarde: S.lateShaders,
    // Ventanas de la calidad automática (main.js): [ms, cuadro del 20 %, mediana].
    ventanasCalidad: S.calidad,
    lentas: (S.slow || []).sort((a, b) => b.ms - a.ms).slice(0, 8),
    quieto: still,
    andando: moving,
    segundos: Math.round((Date.now() - t0) / 1000),
    perfil,
  };
  return res;
}

// Recuento de la escena desde la cámara del juego (en la página).
function snapshot() {
  const R = globalThis.__renderer,
    scene = globalThis.__scene,
    w = globalThis.__world,
    camera = globalThis.__camera;
  const info = globalThis.__perf.lastInfo || {};
  const geoms = new Set(),
    texs = new Set();
  let geoBytes = 0,
    texBytes = 0,
    meshes = 0,
    visibles = 0;
  const frustum = new globalThis.__T.Frustum().setFromProjectionMatrix(
    new globalThis.__T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  // De quién es cada malla, para saber qué pesa: teselas, barrio, casas, árboles, centro.
  const owner = new Map();
  const tag = (obj, name) => obj?.traverse((o) => o.isMesh && owner.set(o, name));
  for (const t of w.tiles.values()) {
    tag(t.group, "tesela");
    for (const cell of t.treeCells || []) for (const m of [...cell.near, ...cell.far]) tag(m, "árboles");
    for (const c of t.barrio?.cells.values() || []) tag(c.mesh, "barrio");
    for (const c of t.neighborhood?.cells.values() || []) {
      for (const m of c.meshes) tag(m, "casas");
      tag(c.detail, "casas-detalle");
    }
    for (const s of t.stations) tag(s.model, "estaciones");
  }
  tag(w.district.root, "centro");
  const groups = {},
    heavy = [];
  const visible = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  scene.traverse((o) => {
    if (!o.isMesh && !o.isLine && !o.isPoints) return;
    meshes++;
    const g = o.geometry;
    if (g && !geoms.has(g)) {
      geoms.add(g);
      for (const a of Object.values(g.attributes)) geoBytes += a.array?.byteLength || 0;
      if (g.index) geoBytes += g.index.array.byteLength;
    }
    if (o.isInstancedMesh) geoBytes += o.instanceMatrix.array.byteLength;
    for (const m of [].concat(o.material || []))
      for (const v of Object.values(m))
        if (v?.isTexture && !texs.has(v)) {
          texs.add(v);
          const img = v.image;
          const wpx = img?.width || 0,
            hpx = img?.height || 0;
          texBytes += wpx * hpx * 4 * (v.generateMipmaps !== false ? 1.33 : 1);
        }
    if (!visible(o)) return;
    if (o.frustumCulled !== false) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      const s = g.boundingSphere.clone().applyMatrix4(o.matrixWorld);
      if (!o.isInstancedMesh && !frustum.intersectsSphere(s)) return;
    }
    visibles++;
    const key = owner.get(o) || "otros";
    const e = (groups[key] ||= { mallas: 0, tris: 0 });
    e.mallas++;
    const n = g.index ? g.index.count : g.attributes.position?.count || 0;
    const tris = Math.round((n / 3) * (o.isInstancedMesh ? o.count : 1));
    e.tris += tris;
    // Las más pesadas, para saber qué son (material, instancias, centro).
    const sphere = g.boundingSphere;
    heavy.push([
      tris,
      key,
      o.material?.type + (o.material?.map ? "+map" : "") + (o.isInstancedMesh ? " x" + o.count : ""),
      sphere ? Math.round(Math.hypot(sphere.center.x - camera.position.x, sphere.center.z - camera.position.z)) + " m" : "",
      sphere ? Math.round(sphere.radius) + " r" : "",
      o.castShadow ? "sombra" : "",
    ]);
  });
  heavy.sort((a, b) => b[0] - a[0]);
  return {
    drawCalls: info.calls,
    triangulos: info.tris,
    mallas: meshes,
    enCamara: visibles,
    porDueño: groups,
    pesadas: heavy.slice(0, 12).map((h) => h.join(" ")),
    geometriasVivas: R.info.memory.geometries,
    geometriasEnEscena: geoms.size,
    texturasVivas: R.info.memory.textures,
    texturasEnEscena: texs.size,
    geometriaMB: +(geoBytes / 1048576).toFixed(1),
    texturaMB: +(texBytes / 1048576).toFixed(1),
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    teselas: w.tiles.size,
    programas: R.info.programs?.length,
  };
}

// Recorrido fijo: sigue la calle más cercana a 15 m adelante, a `speed` m/s de tiempo real, moviendo
// el auto directamente (no depende de los cuadros por segundo: la misma distancia en cada corrida).
function drive({ speed }) {
  const w = () => globalThis.__world;
  let last = performance.now(),
    stuck = 0,
    q = null,
    asked = 0;
  const step = (t) => {
    if (globalThis.__stopDrive) return;
    requestAnimationFrame(step);
    const p = globalThis.__car;
    if (!p) return;
    const dt = Math.min(0.25, (t - last) / 1000);
    last = t;
    const ax = p.x + Math.sin(p.h) * 15,
      az = p.z - Math.cos(p.h) * 15;
    // La calle de adelante cada 0,1 s: nearest con 40 m recorre todos los tramos de las teselas
    // (en cada cuadro eran 0,6 s de los 40 del recorrido, medidos como si fueran del juego).
    if (!q || t - asked > 100) {
      q = w().nearest(ax, az, 40);
      asked = t;
    }
    let h = p.h;
    if (q.seg) {
      const want = Math.atan2(q.x - p.x, -(q.z - p.z));
      let d = want - p.h;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      h = p.h + d * Math.min(1, dt * 3);
    } else if ((stuck += dt) > 2) {
      h = p.h + Math.PI / 2;
      stuck = 0;
    }
    const nx = p.x + Math.sin(h) * speed * dt,
      nz = p.z - Math.cos(h) * speed * dt;
    if (!w().tile(nx, nz)) {
      p.h = h + Math.PI;
      return;
    }
    Object.assign(p, { x: nx, z: nz, h, vx: 0, vz: 0, yaw: 0, steer: 0 });
  };
  requestAnimationFrame(step);
}

const launch = gpu
  ? chromium.launch({
      headless: false,
      // Sin vsync ni tope de cuadros: el tiempo de cada cuadro es lo que cuesta, no 16,7 ms.
      args: [
        "--use-angle=d3d11",
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        ...(vsync ? [] : ["--disable-gpu-vsync", "--disable-frame-rate-limit"]),
      ],
    })
  : chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const browser = await launch;
const all = [];
try {
  for (const name of list) {
    let r;
    for (let k = 0; k < 3 && !r; k++)
      r = await measure(browser, name).catch((e) => {
        if (e.message !== "recargada") throw e;
        console.error(name + ": la página se recargó (otro agente guardó un archivo), se repite");
      });
    all.push(r);
    console.log(JSON.stringify(r, null, 1));
  }
} finally {
  await browser.close();
}
// Resumen de una línea por lugar.
for (const r of all)
  console.log(
    [
      r.lugar.padEnd(9),
      `1er cuadro ${r.primerCuadroMs} ms`,
      `barrio ${r.barrioListoMs} ms`,
      `carga: ${r.carga.largos50} cuadros >50 ms (peor ${r.carga.peorMs})`,
      `manejo: ${r.manejo.fps} fps p50 ${r.manejo.p50} p95 ${r.manejo.p95} ms, >50 ms ${r.manejo.largos50}, peor ${r.manejo.peorMs}`,
      `draw ${r.andando.drawCalls} tris ${r.andando.triangulos}`,
      `geo ${r.andando.geometriaMB} MB tex ${r.andando.texturaMB} MB`,
      `geom vivas/escena ${r.andando.geometriasVivas}/${r.andando.geometriasEnEscena}`,
    ].join(" | "),
  );
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(all, null, 1));
