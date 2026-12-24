// Fluidez del mapa, la aparición y el menú: tiempo de cada cuadro y tareas largas por fase, como juega una persona
// (con vsync). También el hilo que dibuja el vuelo (swoop.worker.js), que es lo que se ve mientras se carga.
//   GPU=1 PUERTO=5197 node survey/fluidez.mjs [salida.json]
//   PERFIL=1   perfil de CPU: las funciones más caras de cada fase y qué hubo en las peores tareas
//   FOTOS=carpeta   los cuadros seguidos de la aparición, con su milisegundo (screencast)     FASES=mapa  sin la aparición ni el manejo
//   SHADERS=1  los programas cuyo primer uso trabó el hilo (cuándo nacieron, si fue dibujando o precompilando)
//   BAJAR=1    al llegar baja la calidad (main.js, lower) y mide ese rato
//   ANCHO=1280 ALTO=720   DESTINO=lat,lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";

const E = process.env,
  port = E.PUERTO || 5197,
  size = { width: +(E.ANCHO || 1280), height: +(E.ALTO || 720) },
  dest = E.DESTINO || "-34.349600, -58.793200";
const browser = await chromium.launch({
  headless: false,
  // --headless=new: con ventana, al apagarse o bloquearse la pantalla Chromium dibuja un cuadro por segundo.
  args: [...(process.env.VENTANA ? [] : ["--headless=new"]), "--use-angle=d3d11", "--ignore-gpu-blocklist", "--window-position=-3000,40", `--window-size=${size.width + 20},${size.height + 100}`, "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-features=CalculateNativeWinOcclusion"],
});
const quiet = (ms) => new Promise((r) => setTimeout(r, ms));
let recargas = 0;
try {
  const page = await browser.newPage({ viewport: size });
  page.on("pageerror", (e) => console.error("ERR", e.message));
  if (E.CONSOLA) page.on("console", (m) => /warn|error/.test(m.type()) && !/Program Info/.test(m.text()) && console.log("  >", m.text().slice(0, 300)));
  page.on("framenavigated", (f) => f === page.mainFrame() && recargas++);
  await page.addInitScript(() => {
    const m = (globalThis.__f = { frames: [], longs: [], marks: [] });
    let last = performance.now();
    const loop = (t) => {
      const now = performance.now();
      m.frames.push([now, now - last]);
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => m.longs.push([e.startTime, e.duration]))).observe({ entryTypes: ["longtask"] });
    // Una ventana minimizada dibuja un cuadro por segundo: esa corrida no vale.
    document.addEventListener("visibilitychange", () => (m.hidden = true));
    globalThis.__fase = (n) => m.marks.push([performance.now(), n]);
    // Las etapas de la aparición, por lo que se ve en la página.
    const see = () => {
      if (!document.body) return requestAnimationFrame(see);
      let was = "";
      const look = () => {
        const fly = document.body.classList.contains("flying"),
          on = document.getElementById("flight")?.classList.contains("on"),
          down = document.getElementById("flight")?.classList.contains("landing"),
          s = !fly ? "" : down ? "bajada" : on && !document.getElementById("flight").getAnimations().some((a) => a.playState === "running" && was !== "satelite") ? "satelite" : was === "" || was === "subida" ? "subida" : "bajada";
        if (s === was) return;
        was = s;
        if (globalThis.__auto) __fase(s ? "aparicion:" + s : "manejo");
      };
      globalThis.__auto = true;
      new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true });
      setInterval(look, 60);
      look();
    };
    see();
    if (location.hash === "#nada") return;
    // Cada programa de three: cuándo nace, cuándo se usa por primera vez y cuánto traba ese primer uso.
    const programs = (m.programs = []);
    const hook = () => {
      const list = globalThis.__renderer?.info?.programs;
      if (!list) return setTimeout(hook, 20);
      const push = list.push;
      list.push = function (p) {
        const row = { name: p.name || p.type, key: String(p.cacheKey).length + ":" + String(p.cacheKey).slice(-60), born: performance.now(), stack: new Error().stack.split("\n").slice(2, 40).map((l) => l.trim().split(" ")[1]).filter((f) => /^(precompile|next|World|frame|render|Object|WebGLShadowMap|SkyEnv|Post|globalThis)/.test(f)).join("<") };
        programs.push(row);
        const get = p.getUniforms;
        p.getUniforms = function () {
          const a = performance.now(),
            u = get.apply(this, arguments);
          if (row.used === undefined) {
            row.used = a;
            row.ms = performance.now() - a;
            row.by = /allReady/.test(new Error().stack) ? "precompilado" : "dibujando";
          }
          return u;
        };
        return push.call(this, p);
      };
    };
    hook();
  });
  // El hilo del vuelo: sus cuadros, con su propio reloj.
  const inWorker = [];
  page.on("worker", (w) => {
    if (!/swoop\.worker/.test(w.url())) return;
    inWorker.push(w);
    w.evaluate(() => {
      const f = (self.__frames = []);
      let last = performance.now();
      const loop = () => {
        const now = performance.now();
        f.push([now + performance.timeOrigin, now - last]);
        last = now;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }).catch(() => {});
  });
  const cdp = E.PERFIL ? await page.context().newCDPSession(page) : null,
    profiles = [];
  let t0 = 0;
  const fase = async (n) => page.evaluate((n) => __fase(n), n);
  if (cdp) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    await cdp.send("Profiler.start");
  }
  const shots = E.FOTOS && (fs.mkdirSync(E.FOTOS, { recursive: true }), E.FOTOS);
  const until = async (test, name) => {
    const end = Date.now() + 150000;
    for (let k = 0; Date.now() < end; k++) {
      if (await page.evaluate(test)) return;
      await quiet(150);
    }
    throw new Error("no llegó: " + name + " " + JSON.stringify(await page.evaluate(() => [document.getElementById("notice").textContent, document.getElementById("flightStep").textContent, document.body.className, performance.now(), __f.longs.length])));
  };
  if (shots) {
    const cast = await page.context().newCDPSession(page);
    let first;
    cast.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      cast.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      first ??= metadata.timestamp;
      if (globalThis.graba) fs.writeFileSync(`${shots}/${globalThis.graba}-${String(Math.round((metadata.timestamp - first) * 1000)).padStart(6, "0")}.jpg`, Buffer.from(data, "base64"));
    });
    await cast.send("Page.startScreencast", { format: "jpeg", quality: 70, maxWidth: 960, maxHeight: 540 });
    globalThis.graba = "carga";
  }
  const landed = () => !!globalThis.__car && !document.body.classList.contains("flying");
  await page.goto(`http://localhost:${port}/${E.URL || ""}`, { timeout: 120000 });
  await until(landed, "carga");
  globalThis.graba = null;
  await quiet(4000);
  if (E.BAJAR) {
    await quiet(4000);
    await fase("bajando la calidad");
    await page.evaluate(() => __lower());
    await fase("ya en baja");
    await quiet(5000);
  }
  const W = size.width, H = size.height, cx = Math.round(W * 0.6), cy = Math.round(H * 0.45);

  await fase("abrir mapa");
  await page.keyboard.press("m");
  await quiet(2000);
  await fase("arrastre");
  await page.mouse.move(cx, cy);
  for (let v = 0, end = Date.now() + 5000; Date.now() < end; v++) {
    await page.mouse.down();
    const a = v * 1.9;
    for (let i = 1; i <= 45; i++) {
      await page.mouse.move(cx + Math.cos(a) * i * 6, cy + Math.sin(a) * i * 4);
      await quiet(12);
    }
    await page.mouse.up();
    await page.mouse.move(cx, cy);
  }
  await fase("zoom adentro");
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -120), await quiet(260);
  await fase("zoom afuera");
  for (let i = 0; i < 16; i++) await page.mouse.wheel(0, 120), await quiet(260);
  await fase("clic en el mapa");
  await page.mouse.click(cx, cy);
  await quiet(700);
  if (shots) await page.screenshot({ path: shots + "/mapa.jpg", type: "jpeg", quality: 85 });
  if (E.FASES !== "mapa") {
    await page.fill("#point", dest);
    if (shots) globalThis.graba = "vuelo";
    await page.click("#go");
    await quiet(300);
    await until(landed, "vuelo");
    if (shots) await quiet(500);
    globalThis.graba = null;
    await page.keyboard.down("w");
    await quiet(10000);
    await page.keyboard.up("w");
    await page.keyboard.down("Space");
    await quiet(1500);
    await page.keyboard.up("Space");
  } else await page.keyboard.press("m"), await quiet(1500);
  await fase("reabrir mapa");
  await page.keyboard.press("m");
  await quiet(1500);
  await fase("cerrar mapa");
  await page.keyboard.press("m");
  await quiet(1200);
  await fase("garaje");
  await page.keyboard.press("m");
  await page.evaluate(() => __menu.open("garaje"));
  await quiet(2000);
  if (shots) await page.screenshot({ path: shots + "/garaje.jpg", type: "jpeg", quality: 85 });
  await fase("taller");
  await page.evaluate(() => __menu.open("taller"));
  await quiet(2000);
  if (shots) await page.screenshot({ path: shots + "/taller.jpg", type: "jpeg", quality: 85 });
  await fase("volver al mapa");
  await page.evaluate(() => __menu.open("mapa"));
  await quiet(1200);
  await fase("fin");
  const m = await page.evaluate(() => ({ ...__f, origin: performance.timeOrigin }));
  const w = [];
  for (const x of inWorker) w.push(...(await x.evaluate(() => self.__frames).catch(() => [])).map(([t, d]) => [t - m.origin, d]));
  if (m.hidden) console.log("OJO: la ventana estuvo tapada o minimizada, no vale");
  if (recargas > 2) console.log("OJO: la página se recargó en el medio");

  const q = (a, k) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))] : 0);
  const spans = [[0, "carga"], ...m.marks].map(([t, n], i, all) => ({ n, t, end: all[i + 1]?.[0] ?? t }));
  const rows = [];
  for (const s of spans) {
    if (s.n === "fin" || s.end - s.t < 30) continue;
    const cut = (list) => list.filter(([t]) => t > s.t && t <= s.end).map(([, d]) => d).sort((a, b) => a - b);
    const f = cut(m.frames),
      l = m.longs.filter(([t, d]) => t + d > s.t && t < s.end).map(([, d]) => d);
    const row = { fase: s.n, desde: s.t, seg: (s.end - s.t) / 1000, med: q(f, 0.5), p95: q(f, 0.95), peor: f.at(-1) || 0, m50: f.filter((d) => d > 50).length, m100: f.filter((d) => d > 100).length, largas: l.length, largaMs: l.reduce((a, b) => a + b, 0) };
    if (/satelite/.test(s.n)) {
      const g = cut(w);
      Object.assign(row, { vuelo: { med: q(g, 0.5), p95: q(g, 0.95), peor: g.at(-1) || 0, m50: g.filter((d) => d > 50).length } });
    }
    rows.push(row);
  }
  const n = (v, d = 0) => v.toFixed(d).padStart(7);
  console.log("fase".padEnd(24) + "    seg    med    p95   peor    >50   >100  largas(ms)");
  for (const r of rows) console.log(r.fase.padEnd(24) + n(r.seg, 1) + n(r.med, 1) + n(r.p95) + n(r.peor) + n(r.m50) + n(r.m100) + n(r.largas) + " (" + r.largaMs.toFixed(0) + ")" + (r.vuelo ? `   hilo del vuelo: med ${r.vuelo.med.toFixed(1)} p95 ${r.vuelo.p95.toFixed(0)} peor ${r.vuelo.peor.toFixed(0)} >50 ${r.vuelo.m50}` : ""));
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(rows));

  if (E.SHADERS) {
    const at = (t) => spans.findLast((s) => t >= s.t)?.n + " +" + ((t - (spans.findLast((s) => t >= s.t)?.t || 0)) / 1000).toFixed(1);
    console.log(`\n${m.programs.length} programas; primer uso dibujando: ${m.programs.filter((p) => p.by === "dibujando").length}, ${m.programs.filter((p) => p.by === "dibujando").reduce((a, p) => a + p.ms, 0).toFixed(0)} ms`);
    for (const p of m.programs.filter((p) => p.by === "dibujando" && p.ms > 5).sort((a, b) => b.ms - a.ms).slice(0, 40)) console.log(`${p.ms.toFixed(0)} ms  ${p.name}  nace en ${at(p.born)}, usado en ${at(p.used)}  ${p.stack}`);
    for (const s of spans) console.log(s.n, "nacen", m.programs.filter((p) => p.born >= s.t && p.born < s.end).length);
  }

  if (cdp) {
    const { profile: P } = await cdp.send("Profiler.stop");
    const nodes = new Map(P.nodes.map((x) => [x.id, x])),
      dad = new Map();
    for (const x of P.nodes) for (const c of x.children || []) dad.set(c, x.id);
    const name = (x) => (x.callFrame.functionName || "·") + " " + (x.callFrame.url.split("/").pop().split("?")[0] || "") + ":" + (x.callFrame.lineNumber + 1);
    // El reloj del perfil contra el de la página: la última muestra es ahora.
    const now = await page.evaluate(() => performance.now()),
      off = P.endTime / 1000 - now;
    const samples = [];
    let t = P.startTime;
    P.samples.forEach((id, i) => ((t += P.timeDeltas[i]), samples.push([t / 1000 - off, id, (P.timeDeltas[i + 1] || 0) / 1000])));
    const sum = (a, b) => {
      const self = new Map(), total = new Map();
      for (const [t, id, d] of samples) {
        if (t < a || t > b) continue;
        const x = nodes.get(id);
        self.set(name(x), (self.get(name(x)) || 0) + d);
        const seen = new Set();
        for (let k = id; k; k = dad.get(k)) seen.add(name(nodes.get(k)));
        for (const s of seen) total.set(s, (total.get(s) || 0) + d);
      }
      const top = (m, k) => [...m].filter(([n]) => !/^\((root|idle)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, v]) => `${v.toFixed(0)} ${n}`).join(" | ");
      return [top(self, 9), top(total, 16)];
    };
    for (const s of spans) {
      if (s.end - s.t < 30) continue;
      const [a, b] = sum(s.t, s.end);
      console.log(`\n== ${s.n}\n propio: ${a}\n total:  ${b}`);
      for (const [t, d] of m.longs.filter(([t]) => t >= s.t && t < s.end).sort((a, b) => b[1] - a[1]).slice(0, 4)) console.log(`  tarea ${d.toFixed(0)} ms (+${((t - s.t) / 1000).toFixed(1)} s): ${sum(t, t + d)[1]}`);
    }
  }
} finally {
  await browser.close();
}
