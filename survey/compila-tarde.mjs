// Qué programas se compilan adentro de un cuadro, manejando: cada uno traba el juego lo que tarde en armarse. No tendría que haber ninguno.
//   GPU=1 PUERTO=5197 [RAIZ=...] [CALIDAD=alta] [VEL=100] [SEG=60] node survey/compila-tarde.mjs lat,lon ...
// "nuevo": three lo pidió recién en el dibujo. "sin esperar": estaba pedido, pero se dibujó antes de que terminara. Con el nombre de la malla.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "", VEL = 100, SEG = 60, MAS = "", PERFIL = "", NOCHE = "" } = process.env;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 1100, height: 620 } }), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message));
  p.on("console", (m) => /Shader Error|Program Info/.test(m.text()) && errores.add(m.text().slice(0, 200)));
  await p.addInitScript(() => {
    const S = (globalThis.__tarde = { dentro: false, malla: "", nuevos: [], lista: [], fase: "carga" }), GL = WebGL2RenderingContext.prototype;
    const listo = new WeakSet(), LISTO = 0x91b1;
    const link = GL.linkProgram, pide = GL.getProgramParameter;
    GL.linkProgram = function (q) {
      const t = performance.now();
      link.call(this, q);
      if (S.dentro) S.lista.push([S.fase, "nuevo", S.malla, performance.now() - t]), S.nuevos.push([q, S.malla, S.fase]);
    };
    // La primera pregunta por un programa sin terminar es la que espera: en desarrollo, el registro de errores.
    for (const k of ["getProgramInfoLog", "getActiveUniform"]) {
      const o = GL[k];
      GL[k] = function (q, ...a) {
        const t = performance.now(), y = o.call(this, q, ...a);
        if (!listo.has(q)) {
          listo.add(q);
          if (S.dentro) S.lista.push([S.fase, "sin esperar", S.malla, performance.now() - t]);
        }
        return y;
      };
    }
    GL.getProgramParameter = function (q, k) {
      const t = performance.now(), y = pide.call(this, q, k);
      if (k === LISTO) y && listo.add(q);
      else if (!listo.has(q)) {
        listo.add(q);
        if (S.dentro) S.lista.push([S.fase, "sin esperar", S.malla, performance.now() - t]);
      }
      return y;
    };
    let R;
    Object.defineProperty(globalThis, "__renderer", {
      configurable: true,
      get: () => R,
      set(r) {
        R = r;
        const render = r.render, directo = r.renderBufferDirect;
        r.render = function (...a) {
          const era = S.dentro;
          S.dentro = true;
          try { return render.apply(this, a); } finally { S.dentro = era; }
        };
        r.renderBufferDirect = function (cam, esc, geo, mat, o, g) {
          S.malla = (o.name || o.parent?.name || o.type) + " / " + (mat.name || mat.type);
          return directo.call(this, cam, esc, geo, mat, o, g);
        };
      },
    });
  });
  try {
    await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}${CALIDAD ? "&calidad=" + CALIDAD : ""}&hora=14&policia=0${MAS}`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 100 });
    // PERFIL=baja: se cambia desde el menú con el juego andando. NOCHE=1: se hace de noche a la mitad del camino.
    if (PERFIL) {
      await p.evaluate((n) => ((__tarde.fase = "cambiando"), __perfil(n)), PERFIL);
      await p.waitForTimeout(1000);
      await p.waitForFunction(() => !__cambiando(), undefined, { timeout: 120000, polling: 200 });
      await p.waitForTimeout(15000); // la otra variante de luces se compila después y sin apuro
    }
    const r = await p.evaluate(async ({ vel, seg, noche }) => {
      const W = __world, c = __car, S = __tarde, cuadro = () => new Promise(requestAnimationFrame);
      S.fase = "manejando";
      let { x, z, h } = c, antes = await cuadro(), peor = 0;
      const fin = antes + seg * 1000;
      while (antes < fin) {
        const t = await cuadro(), ms = t - antes, m = (vel / 3.6) * Math.min(ms, 250) / 1000, n = Math.max(1, Math.ceil(m / 0.5));
        antes = t;
        if (noche && S.fase === "manejando" && t > fin - seg * 500) (S.fase = "de noche"), __setHour(22);
        peor = Math.max(peor, ms);
        for (let k = 0; k < n; k++) {
          const q = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
          if (q?.seg) { const d = Math.atan2(q.x - x, -(q.z - z)) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * 0.05; }
          const nx = x + (Math.sin(h) * m) / n, nz = z - (Math.cos(h) * m) / n;
          if (!W.tile(nx, nz)) { if (!W.loadingAt(nx, nz)) h += Math.PI; break; }
          (x = nx), (z = nz);
        }
        Object.assign(c, { x, z, h, vx: (Math.sin(h) * vel) / 3.6, vz: (-Math.cos(h) * vel) / 3.6, yaw: 0, steer: 0 });
      }
      let escondidas = 0;
      __scene?.traverse((o) => (escondidas += +(!!o.isMesh && !o.layers.mask)));
      // En qué se diferencia de lo ya compilado: la clave más parecida de su mismo tipo.
      const prog = __renderer.info.programs, tarde = new Set(S.nuevos.map(([q]) => q)), dif = [];
      for (const [q, malla, fase] of S.nuevos) {
        const yo = prog.find((x) => x.program === q);
        if (!yo || fase === "carga") continue;
        const A = yo.cacheKey.split(",");
        let mejor = null;
        for (const x of prog) {
          if (tarde.has(x.program) || x.name !== yo.name) continue;
          const B = x.cacheKey.split(","), d = A.flatMap((v, i) => (v === B[i] ? [] : [`${i}: ${String(B[i]).slice(0, 40)} → ${v.slice(0, 40)}`]));
          if (!mejor || d.length < mejor.length) mejor = d;
        }
        dif.push(`${malla}: ${mejor ? mejor.slice(0, 8).join(" | ") : "ninguno de su tipo"}`);
      }
      return { dif, lista: S.lista, peor, programas: __renderer.info.programs.length, escondidas };
    }, { vel: +VEL, seg: +SEG, noche: !!NOCHE });
    for (const fase of ["carga", ...(PERFIL ? ["cambiando"] : []), "manejando", ...(NOCHE ? ["de noche"] : [])]) {
      const L = r.lista.filter((x) => x[0] === fase), G = new Map();
      for (const [, que, malla, ms] of L) { const k = que + " · " + malla, g = G.get(k) || [0, 0]; G.set(k, [g[0] + 1, g[1] + ms]); }
      console.log(`== ${l} ${CALIDAD || "de fábrica"} ${fase}: ${L.length} programas adentro de un cuadro, ${L.reduce((s, x) => s + x[3], 0).toFixed(0)} ms`);
      for (const [k, [n, ms]] of [...G].sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) console.log(`   ${n} × ${k}: ${ms.toFixed(0)} ms`);
    }
    for (const d of r.dif) console.log("   distinto en  " + d);
    console.log(`programas ${r.programas} · peor cuadro ${r.peor.toFixed(0)} ms · mallas que quedaron escondidas ${r.escondidas}`);
  } catch (e) { console.log(l, "ERROR", e.message.slice(0, 200)); }
  if (errores.size) console.log("errores: " + [...errores].join("\n"));
  await p.close();
}
await b.close();
process.exit();
