// ¿El cuadro pesa por cambiar de material/programa o por lo que calcula cada uno? Mismo cuadro a mano, a 1/4 de tamaño (saca los píxeles
// de la cuenta), intercalado: normal, sin cada programa (los 14 con más triángulos) y todo con un solo Lambert.
// Ojo: el primer caso de cada vuelta sale inflado (viene de otro material); comparar contra la mediana de todos y con la placa libre.
//   GPU=1 node survey/que-material.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo, cal = "alta"] = process.argv.slice(2), b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(5000);
const r = await p.evaluate(async () => {
  const T = await import("/node_modules/.vite/deps/three.js"), R = __renderer, S = __scene, C = __camera, gl = R.getContext(), px = new Uint8Array(4);
  globalThis.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 400));
  R.shadowMap.autoUpdate = false;
  const q = new T.WebGLRenderTarget(320, 180, { type: T.HalfFloatType });
  // Conteo: cambios de programa y de material, y subidas de uniformes de un cuadro.
  const cuenta = { useProgram: 0, uniformes: 0, dibujos: 0, texturas: 0, buffers: 0 }, vuelve = [];
  const envolver = (n, k) => { const f = gl[n]; gl[n] = function (...a) { cuenta[k]++; return f.apply(gl, a); }; vuelve.push(() => { delete gl[n]; if (gl[n] !== f) gl[n] = f; }); };
  for (const n of ["useProgram"]) envolver(n, "useProgram");
  for (const n of ["uniform1f", "uniform1i", "uniform2f", "uniform3f", "uniform4f", "uniform1fv", "uniform2fv", "uniform3fv", "uniform4fv", "uniform1iv", "uniformMatrix3fv", "uniformMatrix4fv"]) envolver(n, "uniformes");
  for (const n of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) envolver(n, "dibujos");
  envolver("bindTexture", "texturas"); envolver("bindVertexArray", "buffers");
  R.setRenderTarget(q); R.render(S, C); vuelve.forEach((f) => f());
  const mats = new Set(), prog = new Map(); let mallas = 0;
  S.traverseVisible((o) => { if (o.isMesh) { mallas++; for (const m of [].concat(o.material)) { mats.add(m); const k = R.properties.get(m).currentProgram; if (k) prog.set(k, (prog.get(k) || 0) + 1); } } });
  const lisa = new T.MeshBasicMaterial(), lam = new T.MeshLambertMaterial({ vertexColors: true });
  const medir = (f) => { const t = performance.now(); f(); const c = performance.now() - t; R.setRenderTarget(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); R.readRenderTargetPixels(q, 0, 0, 1, 1, new Uint16Array(4)); return [performance.now() - t, c]; };
  const con = (m) => () => { S.overrideMaterial = m; R.setRenderTarget(q); R.render(S, C); S.overrideMaterial = null; };
  // De a un programa: sus mallas pasan al Lambert único y se ve cuánto baja el cuadro.
  const grupos = new Map();
  S.traverseVisible((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const m = o.material, pr = R.properties.get(m).currentProgram; if (!pr) return; const g = grupos.get(pr) || { l: [], n: new Set(), tri: 0 }, ge = o.geometry; g.l.push([o, m]); g.n.add((o.parent?.name || "") + "/" + o.name.slice(0, 26) + "/" + (m.name || m.type)); g.tri += ((ge.index?.count ?? ge.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); grupos.set(pr, g); });
  const casos = { normal: con(null) }, info = {};
  for (const [pr, g] of [...grupos].sort((a, b) => b[1].tri - a[1].tri).slice(0, 14)) { const k = pr.id + " " + [...g.n].slice(0, 3).join(" ; "); info[k] = { mallas: g.l.length, tri: Math.round(g.tri / 1e3) + "k", vs: gl.getShaderSource(pr.vertexShader).length, fs: gl.getShaderSource(pr.fragmentShader).length };
    casos[k] = () => { for (const [o] of g.l) o.visible = false; con(null)(); for (const [o] of g.l) o.visible = true; }; }
  casos["un solo Lambert"] = con(lam);
  const out = {}; for (let i = 0; i < 2; i++) for (const f of Object.values(casos)) medir(f);
  const t0 = performance.now(); for (let v = 0; v < 25 && performance.now() - t0 < 32000; v++) for (const [k, f] of Object.entries(casos)) (out[k] ||= []).push(medir(f));
  const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  return { info, cuenta, mallas, mats: mats.size, programas: prog.size, l: Object.entries(out).map(([k, l]) => [k, med(l.map((x) => x[0])), med(l.map((x) => x[1]))]) };
});
console.log(JSON.stringify({ ...r, l: undefined, info: undefined })); const base = r.l[0][1]; for (const [k, m, c] of r.l) console.log("ahorra", (base - m).toFixed(1).padStart(5), "ms  procesador", c.toFixed(1), k.slice(0, 120), JSON.stringify(r.info[k] || ""));
await b.close(); process.exit();
