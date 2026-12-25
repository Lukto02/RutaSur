// Los programas de la placa que se piden hasta que aparece el juego: cuántos, en qué momento, cuánto tardó cada uno en estar listo, cuáles están repetidos,
// y cuánto se esperó en cada tanda. Dos llegadas con el mismo perfil de Chrome: la primera compila todo; en la segunda Chrome ya los tiene en disco.
//    GPU=1 TURNOS_GPU=5 [RAIZ=/survey/cache/.../index.html] [CALIDAD=alta] [LISTA=25] [DETALLE=x.json] [VUELTAS=2] [SIGUE=20] node survey/programas.mjs lat,lon ...
// Lo que tarda uno se mide desde que se pide hasta que la placa dice que está: con muchos a la vez hacen fila, así que la suma no es tiempo de reloj.
// CANAL=chrome: el Chrome instalado, con una carpeta de perfil vacía (el de pruebas es otro programa).
// SOLOS=n: además compila de nuevo, de a uno y en una página vacía, los n que más tardaron: eso sí es lo que cuesta cada uno.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", LISTA = 25, DETALLE, SIGUE = 0, VUELTAS = 2, SOLOS = 0, EXTRA = "", OPCIONES = "" } = process.env, // OPCIONES: para Chrome, p. ej. --gpu-program-cache-size-kb=262144
  args = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", ...OPCIONES.split(" ").filter(Boolean)],
  pesa = (d) => { try { return readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? pesa(path.join(d, e.name)) : statSync(path.join(d, e.name)).size), 0); } catch { return 0; } },
  guardado = (d) => readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (!e.isDirectory() ? 0 : /^(GPUCache|ShaderCache)$/.test(e.name) ? pesa(path.join(d, e.name)) : guardado(path.join(d, e.name))), 0),
  s = (x) => (x / 1000).toFixed(1).padStart(5);

function sonda() {
  const P = WebGL2RenderingContext.prototype, S = (globalThis.__prog = { lista: [], hitos: [] }), fuente = new WeakMap(), partes = new WeakMap(), vivos = new Set();
  const envuelve = (n, f) => { const o = P[n]; P[n] = function (...a) { return f(this, a, () => o.apply(this, a)); }; };
  const huella = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  envuelve("shaderSource", (gl, [q, t], sigue) => (fuente.set(q, t), sigue()));
  envuelve("attachShader", (gl, [q, x], sigue) => (partes.set(q, [...(partes.get(q) || []), fuente.get(x) || ""]), sigue()));
  envuelve("linkProgram", (gl, [q], sigue) => {
    const [v = "", f = ""] = partes.get(q) || [], m = {
      q, gl, pide: performance.now(), largo: v.length + f.length, h: huella(v + f), cuerpo: huella(f.replace(/^#define .*$/gm, "")), v, f,
      n: /#define SHADER_NAME (.+)/.exec(f)?.[1], tipo: /#define SHADER_TYPE (.+)/.exec(f)?.[1],
      sol: /directionalShadowMap\[\s*(\d+)/.exec(f)?.[1] ?? "-", faro: /spotShadowMap\[\s*(\d+)/.exec(f)?.[1] ?? "-",
      def: [...new Set([...v.matchAll(/^#define (\w+.*)$/gm), ...f.matchAll(/^#define (\w+.*)$/gm)].map((x) => x[1]).filter((x) => /^(USE_|[A-Z_]+$|\w+ \d)/.test(x)))],
    };
    S.lista.push(m), vivos.add(m);
    const de = performance.now();
    sigue();
    m.pedir = performance.now() - de;
  });
  const de = new WeakMap(); // el programa → su ficha; `usa`: la primera vez que se dibujó con él
  envuelve("useProgram", (gl, [q], sigue) => { if (q) { const m = de.get(q) || S.lista.find((x) => x.q === q); if (m) de.set(q, m), (m.usa ??= performance.now()); } return sigue(); });
  let ext, ultimo = "";
  setInterval(() => { for (const m of vivos) { ext ??= m.gl.getExtension("KHR_parallel_shader_compile"); if (!ext || m.gl.isContextLost() || !m.gl.isProgram(m.q) || m.gl.getProgramParameter(m.q, ext.COMPLETION_STATUS_KHR)) (m.listo = performance.now()), vivos.delete(m); } }, 20);
  setInterval(() => { const t = (globalThis.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent && "EL JUEGO") || document.querySelector("#flight")?.innerText.replace(/\s+/g, " ").slice(-30); if (t && t !== ultimo) S.hitos.push([performance.now(), (ultimo = t)]); }, 50);
}

for (const lugar of process.argv.slice(2)) {
  const [lat, lon] = lugar.split(","), casa = mkdtempSync(path.join(os.tmpdir(), "rutasur-perfil-"));
  let primera;
  try {
    for (let vuelta = 1; vuelta <= VUELTAS; vuelta++) {
      const ctx = await chromium.launchPersistentContext(casa, { args, channel: process.env.CANAL || undefined, viewport: { width: 1280, height: 720 } }), p = ctx.pages()[0] || (await ctx.newPage());
      p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
      await p.addInitScript(sonda);
      const t0 = Date.now();
      await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0${EXTRA}`, { waitUntil: "commit", timeout: 90000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 50 });
      const llega = (Date.now() - t0) / 1000, fin = await p.evaluate(() => performance.now());
      await p.waitForTimeout(+SIGUE * 1000);
      const { lista, hitos } = await p.evaluate(() => ({ lista: __prog.lista.map(({ q, gl, ...m }) => m), hitos: __prog.hitos })), antes = lista.filter((m) => m.pide < fin);
      primera ??= antes;
      console.log(`== ${lugar} ${CALIDAD} ${RAIZ.split("/").at(-2) || "actual"}, llegada ${vuelta} con el mismo perfil: apareció a los ${llega.toFixed(1)} s · ${antes.length} programas antes de aparecer (${new Set(antes.map((m) => m.h)).size} distintos, ${(antes.reduce((x, m) => x + m.largo, 0) / 1e6).toFixed(1)} MB de texto), ${lista.length - antes.length} en los ${SIGUE} s que siguen`);
      // Tandas: ratos seguidos con algún programa pendiente.
      const tandas = [];
      for (const m of [...antes].sort((x, y) => x.pide - y.pide)) {
        const u = tandas.at(-1), a = Math.min(m.listo ?? fin, fin);
        u && m.pide < u.a + 200 ? ((u.a = Math.max(u.a, a)), u.l.push(m)) : tandas.push({ de: m.pide, a, l: [m] });
      }
      for (const t of tandas.filter((q) => q.a - q.de > 100)) console.log(`  de ${s(t.de)} a ${s(t.a)} s: ${t.l.length} programas, el último pedido a los ${s(Math.max(...t.l.map((m) => m.pide)))} · con sombra del sol/del faro ${[...t.l.reduce((M, m) => M.set(m.sol + "/" + m.faro, (M.get(m.sol + "/" + m.faro) || 0) + 1), new Map())].map(([k, v]) => k + " ×" + v).join(", ")}`);
      console.log("  carteles: " + hitos.map(([t, x]) => `${s(t)} ${x}`).join(" | ").slice(0, 600));
      if (vuelta === 1) {
        const por = new Map();
        for (const m of antes) {
          const k = `${m.n || m.tipo || "?"} ${m.tipo && m.tipo !== m.n ? "(" + m.tipo + ")" : ""}`, v = por.get(k) || por.set(k, { n: 0, ms: 0, largo: 0, cuerpos: new Set() }).get(k);
          v.n++, (v.ms += (m.listo ?? fin) - m.pide), (v.largo = Math.max(v.largo, m.largo)), v.cuerpos.add(m.cuerpo);
        }
        for (const [k, v] of [...por].sort((x, y) => y[1].ms - x[1].ms).slice(0, +LISTA)) console.log(`  ${String(v.n).padStart(3)} × ${k.padEnd(44)} hasta ${(v.largo / 1000).toFixed(0).padStart(4)} KB, espera sumada ${s(v.ms)} s, ${v.cuerpos.size} textos sin contar los #define`);
        // Lo que se compiló antes de aparecer y no se usó (la otra mitad del día va aparte: es a propósito).
        const sinUso = antes.filter((m) => !m.usa), otra = sinUso.filter((m) => +m.faro > 0);
        console.log(`  sin dibujar nada con ellos hasta ${SIGUE} s después de aparecer: ${sinUso.length}, de los que ${otra.length} son con la sombra de los faros`);
        for (const m of sinUso.filter((m) => !otra.includes(m)).sort((x, y) => y.largo - x.largo).slice(0, +LISTA)) console.log(`    ${(m.largo / 1000).toFixed(0).padStart(4)} KB ${m.h.padEnd(8)} pedido a los ${s(m.pide)} ${m.n || m.tipo} ${m.def.filter((d) => /^[A-Z_]+( |$)/.test(d) && !/^(SHADER|USE_|HIGH|ENVMAP|HAS_|DOUBLE|FLIP|SHADOWMAP|LAMBERT|STANDARD|PI|RECIP|EPS|OPAQUE|DEPTH_P|NUM|TONE|LUT|CUBE|DITH)/.test(d)).join(" ").slice(0, 100)}`);
        if (DETALLE) writeFileSync(DETALLE.replace(".json", `${lat}.json`), JSON.stringify(antes));
      }
      await p.waitForTimeout(2000);
      await ctx.close();
      // Chrome carga en memoria sólo una parte de lo guardado (unos megas): lo que no entra se compila de nuevo en cada visita.
      console.log(`  programas guardados en el disco del perfil: ${(guardado(casa) / 1e6).toFixed(1)} MB · listos en menos de 60 ms: ${antes.filter((m) => m.listo - m.pide < 60).length} de ${antes.length}`);
    }
    if (+SOLOS) {
      const b = await chromium.launch({ args }), p = await b.newPage(), los = [...primera].sort((x, y) => y.listo - y.pide - (x.listo - x.pide)).filter((m, k, l) => l.findIndex((q) => q.h === m.h) === k).slice(0, +SOLOS);
      await p.goto("about:blank");
      const r = await p.evaluate(async (los) => {
        const gl = document.createElement("canvas").getContext("webgl2"), ext = gl.getExtension("KHR_parallel_shader_compile"), out = [];
        for (const e of gl.getSupportedExtensions()) gl.getExtension(e);
        for (const m of los) {
          const q = gl.createProgram(), t = performance.now();
          for (const [k, x] of [[gl.VERTEX_SHADER, m.v], [gl.FRAGMENT_SHADER, m.f]]) { const h = gl.createShader(k); gl.shaderSource(h, x), gl.compileShader(h), gl.attachShader(q, h); }
          gl.linkProgram(q);
          while (!gl.getProgramParameter(q, ext.COMPLETION_STATUS_KHR)) await new Promise((ok) => setTimeout(ok, 5));
          out.push([performance.now() - t, gl.getProgramParameter(q, gl.LINK_STATUS)]);
        }
        return out;
      }, los.map(({ v, f }) => ({ v, f })));
      console.log(`  de a uno, ${los.length}: ${s(r.reduce((x, [ms]) => x + ms, 0))} s en total`);
      los.map((m, k) => [m, ...r[k]]).sort((x, y) => y[1] - x[1]).slice(0, +LISTA).forEach(([m, ms, bien]) => console.log(`  ${ms.toFixed(0).padStart(6)} ms${bien ? "" : " NO COMPILÓ"}  ${(m.largo / 1000).toFixed(0)} KB  ${m.n || ""} (${m.tipo}) ${m.h}  ${m.def.filter((d) => !/^(SHADER_|USE_FOG|USE_SHADOWMAP|TONE|varying|GAMMA|LEGACY)/.test(d)).join(" ").slice(0, 170)}`));
      await b.close();
    }
  } catch (e) { console.log(lugar, "FALLÓ", e.message.slice(0, 200)); }
  // La carpeta la hizo mkdtemp acá arriba: es de esta corrida.
  try { rmSync(casa, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {}
}
process.exit();
