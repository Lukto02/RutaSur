// Qué consume el cuadro: una página quieta, dibuja a mano y espera a la placa (readPixels); prende y apaga de a una cosa, intercalado
// con el cuadro completo, y da cuántos ms se ahorran sin ella.   GPU=1 PUERTO=5197 node survey/que-pesa.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo, cal = "alta"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(6000);
const r = await p.evaluate(async () => {
  const R = __renderer, S = __scene, C = __camera, gl = R.getContext(), px = new Uint8Array(4);
  globalThis.requestAnimationFrame = () => 0; // frena el juego: sólo dibujo yo
  await new Promise((r) => setTimeout(r, 400));
  const listo = () => (R.setRenderTarget(null), gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px));
  const cuadro = (sombra) => { R.shadowMap.needsUpdate = sombra; const t = performance.now(); __post.render(S, C); const c = performance.now() - t; listo(); return [performance.now() - t, c]; };
  const clave = (o) => o.name || o.userData?.que || o.type + (o.material?.name ? ":" + o.material.name : "");
  // Agrupa las mallas visibles por material (lo que comparte sombreador y suele ser un mismo sistema).
  const grupos = new Map(), info = { calls: 0, tris: 0 };
  R.info.autoReset = false; R.info.reset(); cuadro(false); info.calls = R.info.render.calls; info.tris = R.info.render.triangles; R.info.autoReset = true;
  S.traverseVisible((o) => { if (!(o.isMesh || o.isPoints || o.isSprite) || !o.layers.test(C.layers)) return; let a = o, n = []; while (a && a !== S) { if (a.name) n.unshift(a.name); a = a.parent; }
    const m = [].concat(o.material)[0], g = o.geometry, tri = ((g.index?.count ?? g.attributes.position?.count ?? 0) / 3) * (o.isInstancedMesh ? o.count : 1);
    const k = (n[0] || "") + "|" + (m.name || m.type + (m.map ? "+foto" : "") + (m.transparent ? "+transp" : "") + (m.alphaTest ? "+recorte" : "") + (o.isInstancedMesh ? "+inst" : ""));
    const q = grupos.get(k) || { l: [], tri: 0 }; q.l.push(o); q.tri += tri; grupos.set(k, q); });
  const pruebas = { sombras: [null, null, true] };
  for (const [k, q] of [...grupos].sort((a, b) => b[1].tri - a[1].tri).slice(0, 22)) pruebas[k + ` (${q.l.length} mallas, ${(q.tri / 1e3).toFixed(0)}k tri)`] = [() => q.l.forEach((o) => (o.visible = false)), () => q.l.forEach((o) => (o.visible = true))];
  const mats = new Set(); S.traverse((o) => o.material && [].concat(o.material).forEach((m) => mats.add(m)));
  pruebas["todo"] = [() => S.children.forEach((o) => ((o.__v = o.visible), (o.visible = false))), () => S.children.forEach((o) => (o.visible = o.__v))];
  const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], base = [], cpu = [], out = {};
  for (let i = 0; i < 3; i++) cuadro(false);
  const t0 = performance.now();
  for (let v = 0; v < 7 && performance.now() - t0 < 42000; v++) for (const [k, [f, g, s]] of Object.entries(pruebas)) {
    const a = cuadro(false); base.push(a[0]); cpu.push(a[1]); f?.(); const d = cuadro(!!s)[0]; g?.(); (out[k] ||= []).push(a[0] - d); }
  return { base: med(base), cpu: med(cpu), info, out: Object.entries(out).map(([k, l]) => [k, med(l), l.length]).sort((a, b) => b[1] - a[1]) };
});
console.log(`cuadro ${r.base.toFixed(1)} ms (procesador ${r.cpu.toFixed(1)}), ${r.info.calls} dibujos, ${(r.info.tris / 1e6).toFixed(2)} M triángulos`);
for (const [k, ms, n] of r.out) console.log(ms.toFixed(1).padStart(7), "ms", k, n);
await b.close(); process.exit();
