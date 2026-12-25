// ¿Mi cambio empeoró el cuadro o la memoria? Compara el código de ahora con una copia de antes, de a pares alternados y con la misma red
// (lo que se baja de afuera queda guardado y las dos versiones reciben lo mismo). Usa el 5197: no hace falta otro servidor.
//   node survey/ab.mjs congelar antes                      guarda src/ como está, con ese nombre (hacerlo ANTES de tocar nada)
//   GPU=1 TURNOS_GPU=4 node survey/ab.mjs obelisco         antes contra ahora, un par (menos de un minuto si la red ya está guardada)
//   ... ab.mjs laferrere --a antes --b otra --pares 3      dos copias entre sí, tres pares; --b actual es lo de src/
//   ... --solo antes                                        una sola versión (la base); --segundos 10; --json archivo; --perfil: qué funciones pesan; --memoria: quién la retiene; --pesos: qué se baja de public/
//   ... ab.mjs obelisco ruta --igual --a antes --b actual   ¿arman lo mismo byte a byte? Las dos a la vez, sin placa ni dibujar
// Cómo leerlo: docs/ronda/rendimiento.md. Lo marcado con = casi no depende de lo cargada que esté la PC; lo demás, sólo de a varios pares.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aca = path.dirname(fileURLToPath(import.meta.url)),
  CASA = path.join(aca, "cache", "rendimiento"),
  COPIAS = path.join(CASA, "copias"),
  RED = path.join(CASA, "red");
const LUGARES = {
  obelisco: [-34.603709, -58.381627],
  cordoba: [-31.419, -64.187],
  laferrere: [-34.756, -58.6],
  ruta: [-36.31, -57.7],
  escobar: [-34.3489646, -58.7904623],
};
const args = process.argv.slice(2);
const flag = (n, def) => {
  const k = args.indexOf("--" + n);
  if (k < 0) return def;
  return args.splice(k, 2)[1];
};
const marca = (n) => {
  const k = args.indexOf("--" + n);
  if (k >= 0) args.splice(k, 1);
  return k >= 0;
};

if (args[0] === "congelar") {
  // Cada copia en una carpeta nueva: vite recuerda lo que ya sirvió y no vigila survey/. (Sin ~ en el nombre: lo toma por un nombre corto de Windows y da 403.)
  const nombre = args[1] || "antes",
    dir = `${nombre}--${Date.now().toString(36)}`,
    out = path.join(COPIAS, dir);
  mkdirSync(out, { recursive: true });
  cpSync(path.join(aca, "..", "src"), path.join(out, "src"), { recursive: true, filter: (f) => !f.endsWith(".test.js") });
  cpSync(path.join(aca, "route.json"), path.join(out, "survey", "route.json")); // lo único de afuera que importa el código (street.js)
  writeFileSync(path.join(out, "index.html"), readFileSync(path.join(aca, "..", "index.html"), "utf8").replaceAll('"/src/', `"/survey/cache/rendimiento/copias/${dir}/src/`));
  console.log("guardada", path.relative(process.cwd(), out));
  process.exit();
}
// La última con ese nombre.
const ruta = (n) => {
  if (n === "actual") return "/";
  const d = readdirSync(COPIAS).filter((f) => f === n || f.startsWith(n + "--")).sort().at(-1);
  if (!d) throw Error(`no hay una copia "${n}": node survey/ab.mjs congelar ${n}`);
  return `/survey/cache/rendimiento/copias/${encodeURIComponent(d)}/index.html`;
};
const solo = flag("solo", null),
  versiones = solo ? [solo] : [flag("a", "antes"), flag("b", "actual")],
  pares = +flag("pares", 1),
  segundos = +flag("segundos", 10),
  vel = +flag("vel", 120) / 3.6,
  json = flag("json", null),
  puerto = process.env.PUERTO || 5197,
  calidad = flag("calidad", "alta"),
  perfil = marca("perfil"),
  igual = marca("igual"),
  pesos = marca("pesos"),
  quienes = marca("memoria"); // qué funciones armaron lo que sigue vivo al llegar

// Dentro de la página, antes que el juego.
function sonda({ vel }) {
  // El mismo azar siempre: el tránsito y la gente cambian los dibujos.
  let s = 1;
  Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const S = (globalThis.__ab = { cuadros: [], cpu: [], dibujos: [], tris: [], sombra: [], placa: [], largas: [], buf: 0, tex: 0, subido: 0, fase: "carga" });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => S.largas.push([S.fase, e.duration, e.startTime]))).observe({ type: "longtask", buffered: true });
  // Bytes en la placa: lo que se pide menos lo que se borra.
  const P = WebGL2RenderingContext.prototype,
    vivos = new WeakMap(),
    atado = new WeakMap();
  const de = (gl) => atado.get(gl) || (atado.set(gl, {}), atado.get(gl));
  const envuelve = (n, f) => {
    const o = P[n];
    P[n] = function (...a) {
      f(this, a);
      return o.apply(this, a);
    };
  };
  const pone = (o, n, k) => o && ((S[k] += n - (vivos.get(o) || 0)), vivos.set(o, n));
  envuelve("bindBuffer", (gl, [t, b]) => (de(gl)[t] = b));
  envuelve("bindVertexArray", (gl) => (de(gl)[34963] = null));
  envuelve("bufferData", (gl, [t, d]) => {
    const n = typeof d === "number" ? d : d?.byteLength || 0;
    S.subido += n;
    pone(de(gl)[t] || gl.getParameter(t === 34963 ? 34965 : 34964), n, "buf");
  });
  envuelve("deleteBuffer", (gl, [b]) => pone(b, 0, "buf"));
  envuelve("activeTexture", (gl, [u]) => (de(gl).u = u));
  envuelve("bindTexture", (gl, [t, x]) => (de(gl)["t" + (de(gl).u || 33984) + t] = x));
  const cual = (gl, t) => de(gl)["t" + (de(gl).u || 33984) + (t >= 34069 && t <= 34074 ? 34067 : t)];
  const porPixel = (f) => ({ 33321: 1, 33323: 2, 33189: 2, 34842: 8, 34836: 16, 33325: 2, 33327: 4, 36168: 1 })[f] || 4;
  envuelve("texStorage2D", (gl, [t, niveles, f, w, h]) => pone(cual(gl, t), w * h * porPixel(f) * (niveles > 1 ? 4 / 3 : 1) * (t === 34067 ? 6 : 1), "tex"));
  envuelve("texStorage3D", (gl, [t, niveles, f, w, h, d]) => pone(cual(gl, t), w * h * d * porPixel(f) * (niveles > 1 ? 4 / 3 : 1), "tex"));
  envuelve("texImage2D", (gl, a) => a[1] === 0 && a.length > 6 && pone(cual(gl, a[0]), a[3] * a[4] * porPixel(a[2]), "tex"));
  envuelve("deleteTexture", (gl, [x]) => pone(x, 0, "tex"));
  // El cuadro: lo que tardó el procesador en `render`, los dibujos y (si se puede) lo que tardó la placa.
  let R, n = 0, k = 0, ns = 0, ks = 0, ms = 0, consultas = [], ext, gl;
  Object.defineProperty(globalThis, "__renderer", {
    configurable: true,
    get: () => R,
    set(r) {
      R = r;
      gl = r.getContext();
      ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const render = r.render.bind(r), sombra = r.shadowMap.render;
      // La sombra, aparte: se redibuja cada tantos metros, así que con la PC más cargada entra en más cuadros y la suma subía sin que hubiera nada de más.
      r.shadowMap.render = function (...a) {
        const n0 = r.info.render.calls, k0 = r.info.render.triangles;
        sombra.apply(this, a);
        (ns += r.info.render.calls - n0), (ks += r.info.render.triangles - k0);
      };
      r.render = (a, b) => {
        const t = performance.now(), I = r.info, n0 = I.autoReset ? 0 : I.render.calls, k0 = I.autoReset ? 0 : I.render.triangles;
        render(a, b);
        ms += performance.now() - t;
        (n += Math.max(0, I.render.calls - n0)), (k += Math.max(0, I.render.triangles - k0));
      };
    },
  });
  let antes = 0, q = null;
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  const tic = (t) => {
    raf(tic);
    if (S.fase === "manejo") {
      if (q) gl.endQuery(ext.TIME_ELAPSED_EXT), consultas.push(q), (q = null);
      if (antes) S.cuadros.push(t - antes), S.cpu.push(ms), S.dibujos.push(n - ns), S.tris.push(k - ks), ns && S.sombra.push([ns, ks]);
      while (consultas.length && gl.getQueryParameter(consultas[0], gl.QUERY_RESULT_AVAILABLE)) {
        const c = consultas.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) S.placa.push(gl.getQueryParameter(c, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(c);
      }
      if (ext && consultas.length < 8) gl.beginQuery(ext.TIME_ELAPSED_EXT, (q = gl.createQuery()));
      antes = t;
      anda(t);
    } else if (q) gl.endQuery(ext.TIME_ELAPSED_EXT), (q = null);
    n = k = ns = ks = ms = 0;
  };
  raf(tic);
  // El auto por la calle, en pasos fijos: el mismo camino con cualquier velocidad de cuadros.
  let desde = 0, hecho = 0, calle = null, perdido = 0;
  const anda = (t) => {
    const w = globalThis.__world, p = globalThis.__car;
    if (!w || !p) return;
    if (!desde) {
      desde = t;
      // main.js pide las teselas de adelante con la velocidad del auto, que acá va quieto y corrido a mano.
      const o = w.stream;
      w.stream = function (x, z) {
        const L = Math.min(40 * vel, 1300);
        return o.call(this, x, z, false, x + Math.sin(p.h) * L, z - Math.cos(p.h) * L);
      };
    }
    let { x, z, h } = p;
    for (const total = Math.floor((t - desde) / 10); hecho < total; hecho++) {
      if (hecho % 10 === 0) calle = w.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
      if (calle?.seg) {
        const d = Math.atan2(calle.x - x, -(calle.z - z)) - h;
        h += Math.atan2(Math.sin(d), Math.cos(d)) * 0.03;
      } else if (++perdido % 200 === 0) h += Math.PI / 2;
      const nx = x + Math.sin(h) * vel * 0.01, nz = z - Math.cos(h) * vel * 0.01;
      if (!w.tile(nx, nz)) {
        S.sinMapa = (S.sinMapa || 0) + 10;
        h += Math.PI;
        continue;
      }
      (x = nx), (z = nz);
    }
    Object.assign(p, { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0 });
    S.fin = [Math.round(x), Math.round(z)];
  };
}

// Lo de afuera, una sola vez de la red y después del disco: las dos versiones reciben lo mismo y en el mismo tiempo.
mkdirSync(RED, { recursive: true });
let bajados = 0, guardados = 0;
async function red(ctx) {
  await ctx.route((u) => !/^(localhost|127\.)/.test(u.hostname) && /^http/.test(u.protocol), async (r) => {
    const q = r.request(), rango = q.headers().range || "";
    if (q.method() !== "GET") return r.continue().catch(() => {});
    const f = path.join(RED, createHash("sha1").update(q.url() + " " + rango).digest("hex"));
    try {
      if (existsSync(f + ".json")) {
        guardados++;
        const { status, headers } = JSON.parse(readFileSync(f + ".json", "utf8"));
        return await r.fulfill({ status, headers, body: readFileSync(f) });
      }
      const a = await r.fetch({ timeout: 40000 }), body = await a.body(), headers = { ...a.headers(), "access-control-allow-origin": "*", "access-control-expose-headers": "*" };
      delete headers["content-encoding"];
      delete headers["transfer-encoding"];
      headers["content-length"] = String(body.length);
      bajados++;
      if (a.status() < 500 && a.status() !== 429) writeFileSync(f, body), writeFileSync(f + ".json", JSON.stringify({ url: q.url(), rango, status: a.status(), headers }));
      await r.fulfill({ status: a.status(), headers, body });
    } catch {
      await r.abort().catch(() => {});
    }
  });
}
const pct = (l, p) => (l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))] : 0);

async function mide(version, [lat, lon]) {
  const b = await chromium.launch({ args: [...(process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"]), "--enable-precise-memory-info"] });
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(), c = await ctx.newCDPSession(p), errores = [];
    p.on("pageerror", (e) => errores.push(e.message.slice(0, 200)));
    p.on("crash", () => errores.push("SE CERRÓ LA PESTAÑA"));
    await red(ctx);
    await p.addInitScript(sonda, { vel });
    // Tiempo de procesador del hilo principal, no de reloj: con otros programas al lado cambia mucho menos.
    await c.send("Performance.setTimeDomain", { timeDomain: "threadTicks" }).catch(() => {});
    await c.send("Performance.enable");
    const cpu = async () => (await c.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value * 1000;
    if (perfil) await c.send("Profiler.enable"), await c.send("Profiler.setSamplingInterval", { interval: 500 }), await c.send("Profiler.start");
    if (quienes) await c.send("HeapProfiler.enable"), await c.send("HeapProfiler.startSampling", { samplingInterval: 65536 });
    const t0 = Date.now();
    const pagina = await p.goto(`http://localhost:${puerto}${ruta(version)}?lat=${lat}&lon=${lon}&calidad=${calidad}&hora=14&policia=0${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 60000 });
    if (!pagina.ok()) throw Error("el servidor contestó " + pagina.status());
    await p.waitForFunction(() => !!(globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent), undefined, { timeout: +process.env.ESPERA || 120000, polling: 100 });
    const llegada = Date.now() - t0, cpuLlegada = await cpu();
    // Lo que se bajó de public/ hasta acá (en dev el código va suelto y sin comprimir: no se cuenta).
    const propios = await p.evaluate(() => performance.getEntriesByType("resource").filter((e) => e.name.startsWith(location.origin) && !/\/(src|node_modules|@vite|@id|copias)\//.test(e.name)).map((e) => [e.name.slice(location.origin.length), e.encodedBodySize, Math.round(e.startTime), Math.round(e.responseEnd)]));
    if (pesos) console.log(`\n=== ${version}: lo propio que se baja hasta llegar\n${propios.sort((x, y) => y[1] - x[1]).slice(0, 40).map(([n, k, a, z]) => `${(k / 1e3).toFixed(0).padStart(7)} KB  de ${(a / 1000).toFixed(1)} a ${(z / 1000).toFixed(1)} s  ${n}`).join("\n")}`);
    // Para poner las muestras del perfil en el reloj de la página: una función que se busca por el nombre.
    const marcaReloj = () => p.evaluate(() => { const t = performance.now(); (function marcaPerfil() { while (performance.now() < t + 12); })(); return t; });
    const m1 = perfil && (await marcaReloj()), prof1 = perfil && (await c.send("Profiler.stop")).profile;
    // Que terminen las celdas, la foto y la cobertura de lo ya cargado.
    await p.waitForFunction(() => !__world.pending.size && !__world.gate.pending.size, undefined, { timeout: 90000, polling: 200 }).catch(() => errores.push("quedaron teselas pendientes: la memoria no se puede comparar"));
    await p.waitForTimeout(3500);
    const memoria = async () => {
      await c.send("HeapProfiler.collectGarbage");
      return p.evaluate(() => ({ js: performance.memory.usedJSHeapSize / 1e6, buf: __ab.buf / 1e6, tex: __ab.tex / 1e6, teselas: __world.tiles.size }));
    };
    const quieto = await memoria();
    if (quienes) console.log(`\n=== ${version}: lo que sigue vivo\n${retiene((await c.send("HeapProfiler.getSamplingProfile")).profile)}`);
    if (perfil) await c.send("Profiler.start");
    const c1 = await cpu();
    await p.evaluate(() => void (__ab.fase = "manejo"));
    await p.waitForTimeout(segundos * 1000);
    await p.evaluate(() => void (__ab.fase = "fin"));
    const cpuManejo = (await cpu()) - c1;
    const m2 = perfil && (await marcaReloj()), prof2 = perfil && (await c.send("Profiler.stop")).profile;
    const S = await p.evaluate(() => __ab), fin = await memoria();
    let pestana = 0;
    try {
      const { processInfo } = await (await b.newBrowserCDPSession()).send("SystemInfo.getProcessInfo"), ids = processInfo.filter((x) => x.type === "renderer").map((x) => x.id);
      pestana = +execFileSync("powershell", ["-NoProfile", "-c", `(Get-Process -Id ${ids.join(",")} | Measure-Object PrivateMemorySize64 -Maximum).Maximum/1MB`]).toString().trim().replace(",", ".");
    } catch {}
    const largas = (f) => S.largas.filter((l) => l[0] === f).map((l) => l[1]), suma = (l) => l.reduce((x, y) => x + y, 0), n = S.cuadros.length || 1;
    return {
      version, errores, camino: S.fin, perfilCarga: prof1, perfilManejo: prof2, tareas: S.largas, m1, m2,
      m: {
        "llegada (s)": llegada / 1000,
        "= procesador hasta llegar (s)": cpuLlegada / 1000,
        "tareas largas cargando (s)": suma(largas("carga")) / 1000,
        "la peor (ms)": Math.max(0, ...largas("carga")),
        "cuadros": S.cuadros.length,
        "cuadro medio (ms)": suma(S.cuadros) / n,
        "cuadro p95 (ms)": pct(S.cuadros, 0.95),
        "peor cuadro (ms)": Math.max(0, ...S.cuadros),
        "cuadros de más de 50 ms": S.cuadros.filter((x) => x > 50).length,
        "tareas largas manejando (ms)": suma(largas("manejo")),
        "= procesador por segundo manejando (ms)": cpuManejo / segundos,
        "procesador en render, p50 (ms)": pct(S.cpu, 0.5),
        "placa por cuadro, p50 (ms)": pct(S.placa, 0.5),
        "= dibujos por cuadro sin sombra, p50": pct(S.dibujos, 0.5),
        "= triángulos sin sombra, p50 (M)": pct(S.tris, 0.5) / 1e6,
        "= dibujos de la sombra al redibujarla, p90": pct(S.sombra.map((x) => x[0]), 0.9),
        "= triángulos de la sombra, p90 (M)": pct(S.sombra.map((x) => x[1]), 0.9) / 1e6,
        "cuadros con sombra (%)": (100 * S.sombra.length) / n,
        "= JS al llegar (MB)": quieto.js,
        "= geometría en la placa (MB)": quieto.buf,
        "= texturas en la placa (MB)": quieto.tex,
        "= teselas al llegar": quieto.teselas,
        "= bajado de public/ hasta llegar (MB)": propios.reduce((n, e) => n + e[1], 0) / 1e6,
        "JS después de manejar (MB)": fin.js,
        "geometría después (MB)": fin.buf,
        "subido a la placa en total (MB)": S.subido / 1e6,
        "teselas al final": fin.teselas,
        "proceso de la pestaña (MB)": pestana,
        "sin mapa adelante (ms)": S.sinMapa || 0,
      },
    };
  } finally {
    await b.close();
  }
}
// De un muestreo de memoria: MB por archivo y por función (lo que reservó el motor, a nombre de quien lo pidió).
function retiene(prof) {
  const F = new Map(), A = new Map(), suma = (m, k, n) => m.set(k, (m.get(k) || 0) + n / 1e6);
  (function va(n, quien, arch) {
    const f = n.callFrame, a = f.url.split("/").pop().split("?")[0];
    if (a && !/^three/.test(a)) (quien = `${f.functionName || "(anónima)"} ${a}:${f.lineNumber + 1}`), (arch = a);
    suma(F, quien, n.selfSize), suma(A, arch, n.selfSize);
    n.children.forEach((h) => va(h, quien, arch));
  })(prof.head, "(motor)", "(motor)");
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([k, v]) => `${v.toFixed(1).padStart(8)} MB  ${k}`).join("\n");
  return `POR ARCHIVO\n${top(A, 20)}\nPOR FUNCIÓN\n${top(F, 45)}`;
}
// Las funciones con más tiempo propio y total del perfil, y qué corría en las tareas más largas.
function resume(prof, tareas, reloj, n = 28) {
  const N = new Map(prof.nodes.map((x) => [x.id, x])), padre = new Map(), propio = new Map(), total = new Map();
  for (const x of prof.nodes) for (const h of x.children || []) padre.set(h, x.id);
  const nom = (x) => `${x.callFrame.functionName || "(anónima)"} ${x.callFrame.url.split("/").pop().split("?")[0]}:${x.callFrame.lineNumber + 1}`;
  prof.samples.forEach((id, i) => {
    const ms = (prof.timeDeltas[i] || 0) / 1000, k = nom(N.get(id)), v = new Set();
    propio.set(k, (propio.get(k) || 0) + ms);
    for (let x = id; x !== undefined; x = padre.get(x)) {
      const m = nom(N.get(x));
      if (!v.has(m)) v.add(m), total.set(m, (total.get(m) || 0) + ms);
    }
  });
  let t = 0, cero = 0;
  prof.samples.forEach((id, i) => ((t += (prof.timeDeltas[i] || 0) / 1000), !cero && N.get(id).callFrame.functionName === "marcaPerfil" && (cero = t)));
  const peores = tareas.map(([, dura, desde]) => ({ desde: desde - reloj + cero, dura, f: new Map() })).filter((x) => x.desde > 0).sort((a, b) => b.dura - a.dura).slice(0, 14);
  t = 0;
  prof.samples.forEach((id, i) => {
    const ms = (prof.timeDeltas[i] || 0) / 1000, x = peores.find((x) => t + ms >= x.desde && t + ms <= x.desde + x.dura);
    t += ms;
    if (!x) return;
    const v = new Set();
    for (let y = id; y !== undefined; y = padre.get(y)) {
      const k = nom(N.get(y));
      if (!v.has(k) && !k.startsWith("(root")) v.add(k), x.f.set(k, (x.f.get(k) || 0) + ms);
    }
  });
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join("\n");
  return `PROPIO\n${top(propio, n)}\nTOTAL\n${top(total, n * 2)}\nTAREAS MÁS LARGAS\n${peores.map((x) => `${x.dura.toFixed(0).padStart(7)} ms a los ${(x.desde / 1000).toFixed(1)} s: ${[...x.f].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k.replace(/three.module[^:]*/, "three")} ${v.toFixed(0)}`).join(" | ")}`).join("\n")}`;
}

// Lo que armó la carga, malla por malla: cuántas hay de cada huella. No mira las celdas de casas (dependen de la cámara) ni lo que se mueve.
async function huellas(b, version, [lat, lon]) {
  const ctx = await b.newContext({ viewport: { width: 160, height: 90 } }), p = await ctx.newPage(), errores = [];
  p.on("pageerror", (e) => errores.push(e.message.slice(0, 160)));
  await red(ctx);
  await p.addInitScript(() => {
    let R, s = 1;
    Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => R, set(r) { (R = r).render = () => {}; r.compileAsync = async () => {}; } });
  });
  await p.goto(`http://localhost:${puerto}${ruta(version)}?lat=${lat}&lon=${lon}&calidad=${calidad}&hora=14&policia=0&orto=0${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 60000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 200000, polling: 300 });
  // Hay cosas que se suman después de mostrar la tesela: sin esperar, la versión que cargó antes tenía mallas de más.
  await p.waitForTimeout(8000);
  const r = await p.evaluate(async () => {
    const t = __world.tile(0, 0), saltar = new Set(), out = {};
    for (const c of t.barrio?.cells.values() || []) c.mesh?.traverse((o) => saltar.add(o));
    for (const c of t.neighborhood?.cells.values() || []) for (const m of [...(c.meshes || []), c.detail]) m?.traverse((o) => saltar.add(o));
    const hex = async (l) => {
      const n = new Uint8Array(l.reduce((s, x) => s + x.byteLength, 0));
      l.reduce((q, x) => (n.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), q), q + x.byteLength), 0);
      return [...new Uint8Array(await crypto.subtle.digest("SHA-1", n))].slice(0, 8).map((v) => v.toString(16).padStart(2, "0")).join("");
    };
    const pone = (k) => (out[k] = (out[k] || 0) + 1), mallas = [];
    t.group.traverse((o) => o.geometry && !saltar.has(o) && !(o.isInstancedMesh && o.material.type === "MeshBasicMaterial" && o.geometry.attributes.position.count === 4) && mallas.push(o));
    for (const o of mallas) {
      const g = o.geometry, l = Object.keys(g.attributes).sort().map((n) => g.attributes[n].array ?? g.attributes[n].data.array);
      if (g.index) l.push(g.index.array);
      if (o.instanceMatrix) l.push(o.instanceMatrix.array);
      if (o.instanceColor) l.push(o.instanceColor.array);
      pone(`${o.type}${o.isInstancedMesh ? " ×" + o.count : ""} ${o.name || o.material.type} ${g.attributes.position?.count} vértices ${await hex(l)}`);
    }
    // Las alturas y los datos que usan el auto y las celdas.
    const h = Float64Array.from({ length: 10000 }, (_, k) => t.height(t.X + (k % 100) * 20.3, t.Z + Math.floor(k / 100) * 20.7));
    pone("alturas " + (await hex([h])));
    const texto = (x) => hex([new TextEncoder().encode(JSON.stringify(x))]);
    pone("casas " + (await texto((t.neighborhood?.data || []).map((q) => [q.x, q.z, q.h, q.base, q.vertices, q.shop, q.gated, q.quinta]))));
    pone("calles " + (await texto(t.roads.map((r) => [...r, r.name, r.start, r.end, r.lanes, r.paving, r.base, r.walk, r.curb, r.density]))));
    return out;
  });
  await ctx.close();
  return { r, errores };
}
if (igual) {
  let mal = 0;
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  for (const lugar of args.length ? args : ["obelisco"]) {
    const t0 = Date.now(), [A, B] = await Promise.all(versiones.map((v) => huellas(b, v, LUGARES[lugar] || lugar.split(",").map(Number)).catch((e) => ({ r: {}, errores: ["FALLÓ " + e.message.split("\n")[0]] }))));
    for (const [i, x] of [A, B].entries()) if (x.errores.length) (mal++, console.log(lugar, versiones[i], "errores:", [...new Set(x.errores)].slice(0, 3).join(" | ")));
    const dif = [...new Set([...Object.keys(A.r), ...Object.keys(B.r)])].filter((k) => A.r[k] !== B.r[k]).sort(), n = Object.values(A.r).reduce((x, y) => x + y, 0);
    if (dif.length) mal++;
    console.log(`${lugar}: ${n} huellas, ${dif.length ? dif.length + " distintas" : "todas iguales"} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    for (const k of dif.slice(0, 16)) console.log(`   ${A.r[k] || 0} en ${versiones[0]}, ${B.r[k] || 0} en ${versiones[1]}: ${k}`);
  }
  await b.close();
  process.exit(mal ? 1 : 0);
}
const todo = {};
for (const lugar of args.length ? args : ["obelisco"]) {
  const donde = LUGARES[lugar] || lugar.split(",").map(Number), filas = versiones.map(() => []);
  for (let v = 0; v < pares; v++)
    for (const i of v % 2 ? versiones.map((_, k) => k).reverse() : versiones.keys()) {
      const r = await mide(versiones[i], donde).catch((e) => ({ falló: e.message.split("\n")[0] }));
      if (r.falló) {
        console.log(lugar, versiones[i], "FALLÓ:", r.falló);
        continue;
      }
      if (r.errores.length) console.log(lugar, versiones[i], "errores:", [...new Set(r.errores)].slice(0, 3).join(" | "));
      filas[i].push(r);
    }
  if (perfil) for (const [i, f] of filas.entries()) for (const r of f.slice(0, 1)) for (const [n, q] of [["carga", r.perfilCarga], ["manejo", r.perfilManejo]]) writeFileSync(path.join(CASA, `${lugar}-${versiones[i]}-${n}.cpuprofile`), JSON.stringify(q)); // se abren en DevTools
  if (perfil) for (const [i, f] of filas.entries()) for (const r of f.slice(0, 1)) console.log(`\n=== ${versiones[i]}: CARGA\n${resume(r.perfilCarga, r.tareas, r.m1)}\n=== ${versiones[i]}: MANEJO\n${resume(r.perfilManejo, r.tareas, r.m2)}`);
  // La mediana de verdad: con dos pares `pct` daba el peor de los dos.
  const mediana = (l) => ((l = [...l].sort((x, y) => x - y)), l.length % 2 ? l[l.length >> 1] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2), medio = (i, k) => mediana(filas[i].map((r) => r.m[k])), nn = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(2));
  if (filas.some((f) => !f.length)) continue;
  console.log(`\n${lugar} · ${pares} par(es) · ${segundos} s a ${Math.round(vel * 3.6)} km/h · red: ${bajados} bajados, ${guardados} guardados · ${versiones.map((v, i) => `${v} terminó en ${filas[i].map((r) => r.camino).join(" / ")}`).join("; ")}`);
  console.log("".padEnd(42) + versiones.map((v) => v.padStart(12)).join("") + (versiones[1] ? "      cambio   (cada corrida)" : ""));
  for (const k of Object.keys(filas[0][0].m)) {
    const v = versiones.map((_, i) => medio(i, k));
    // `?`: los pares no coinciden en si subió o bajó; ese renglón no dice nada.
    const signos = new Set((filas[1] || []).map((r, n) => filas[0][n] && Math.sign(r.m[k] - filas[0][n].m[k])).filter((x) => x)), duda = signos.size > 1 ? " ?" : "";
    const cada = duda.padEnd(2) + (pares > 1 ? "   " + versiones.map((_, i) => filas[i].map((r) => nn(r.m[k])).join(" ")).join(" | ") : "");
    console.log(k.padEnd(42) + v.map((x) => nn(x).padStart(12)).join("") + (v.length > 1 ? `${v[0] ? ((v[1] / v[0] - 1) * 100).toFixed(1) + " %" : nn(v[1] - v[0])}`.padStart(12) : "") + cada);
  }
  todo[lugar] = Object.fromEntries(versiones.map((v, i) => [v, filas[i].map((r) => r.m)]));
}
if (json) writeFileSync(json, JSON.stringify(todo, null, 1));
process.exit();
