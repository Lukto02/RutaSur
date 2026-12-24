// Los perfiles gráficos en un lugar, cambiando con el juego andando: fps, cuadros, dibujos, cuánto traba el cambio y una foto de cada uno.
//   GPU=1 PUERTO=5249 VUELTAS=2 node survey/graficos.mjs carpeta nombre:lat,lon,rumbo,hora ...
//   PERFILES=muybaja,alta   sólo ésos      CLIMA=lluvia      VSYNC=1  con la pantalla (para los tirones)      AJUSTES=1  foto de la pantalla
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [dir, ...lugares] = process.argv.slice(2), E = process.env, lista = (E.PERFILES || "alta,muybaja,baja,media,alta,ultra").split(",");
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", ...(E.VSYNC ? [] : ["--disable-gpu-vsync", "--disable-frame-rate-limit"])] });
for (const q of lugares) {
  const [nombre, r] = q.split(":"), [lat, lon, rumbo, hora] = r.split(",");
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), av = new Set();
  p.on("pageerror", (e) => av.add("ERR " + e.message.slice(0, 300)));
  p.on("console", (m) => /error|warn/.test(m.type()) && !/X3595|X4122|X3557|X4000/.test(m.text()) && av.add(m.text().slice(0, 300)));
  await p.addInitScript(() => { globalThis.__cu = []; let a = performance.now(); const f = () => { const t = performance.now(); __cu.push([t, t - a]); a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.goto(`http://localhost:${E.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}&calidad=${E.ARRANCA || "alta"}&policia=0&gente=1&blur=0&clima=${E.CLIMA || "despejado"}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 170000 });
  await p.waitForFunction(() => { const w = __world, c = __car; if (w.pending.size) return false; for (const t of w.tiles.values()) for (const k of t.neighborhood?.cells.values() || []) if (Math.hypot(k.x - c.x, k.z - c.z) < 680 && !(k.built ?? k.meshes.length)) return false; return true; }, undefined, { timeout: 60000, polling: 500 }).catch(() => console.log("  (barrio a medio armar)"));
  // Del capó a la de atrás. De a una: dos teclas en el mismo cuadro cuentan como una.
  for (let i = 0; i < 3; i++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(400); }
  await p.waitForTimeout(4000);
  console.log(nombre, r);
  if (E.AJUSTES) {
    await p.keyboard.press("KeyO"); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}/ajustes-1.png` });
    await p.click('[data-perfil="personalizada"]'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector("#masGraficos").scrollIntoView()); await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/ajustes-2.png` });
    await p.click('[data-perfil="alta"]'); await p.keyboard.press("Escape"); await p.waitForTimeout(800);
  }
  const acc = {};
  for (let v = 0; v < +(E.VUELTAS || 1); v++) for (const [i, perfil] of lista.entries()) {
    const c = await p.evaluate(async (perfil) => { if (!document.querySelector("[data-perfil]")) return { falta: document.querySelector("#graficos")?.outerHTML, m: document.title };
      const t0 = performance.now(), n0 = __cu.length, prog = __renderer.info.programs.length; document.querySelector(`[data-perfil="${perfil}"]`).click();
      await new Promise((r) => setTimeout(r, 50));
      while (/Preparando/.test(document.querySelector(".aviso").textContent) && !document.querySelector(".aviso").hidden && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 20));
      const listo = performance.now(); await new Promise((r) => setTimeout(r, 1500));
      const d = __cu.slice(n0).map((x) => x[1]).sort((a, b) => b - a);
      return { ms: Math.round(listo - t0), peor: Math.round(d[0]), largos: d.filter((x) => x > 100).length, prog: __renderer.info.programs.length - prog };
    }, perfil);
    if ("m" in c) { console.log(c, [...av]); process.exit(1); }
    await p.waitForTimeout(2500);
    const m = await p.evaluate(async (seg) => {
      const n0 = __cu.length; let c = 0, t = 0, k = 0; const iv = setInterval(() => { c += __renderer.info.render.calls; t += __renderer.info.render.triangles; k++; }, 100);
      await new Promise((r) => setTimeout(r, seg * 1000)); clearInterval(iv);
      const d = __cu.slice(n0).map((x) => x[1]).sort((a, b) => a - b), q = (f) => +d[Math.floor(d.length * f)].toFixed(1);
      return { fps: +(d.length / seg).toFixed(1), p50: q(0.5), p20: q(0.2), p95: q(0.95), draw: Math.round(c / k), Mtri: +(t / k / 1e6).toFixed(2) };
    }, +(E.SEG || 4));
    (acc[perfil] ||= []).push(m);
    if (v === 0 && !E.SINFOTO) await p.screenshot({ path: `${dir}/${nombre}-${i}-${perfil}.jpg`, type: "jpeg", quality: 92 });
    console.log(`  ${perfil.padEnd(9)} ${String(m.fps).padStart(5)} fps · cuadro p20 ${m.p20} p50 ${m.p50} p95 ${m.p95} ms · ${m.draw} dibujos · ${m.Mtri} Mtri · cambio ${c.ms} ms, peor cuadro ${c.peor}, ${c.largos} de más de 100, ${c.prog} programas`);
  }
  console.log("  avisos:", [...av].slice(0, 6));
  await p.close();
}
await b.close();
