// ¿Pesa por píxel o por vértice? Dibuja el mismo cuadro a mano, intercalando: normal, a media resolución, con materiales lisos y con una
// pasada previa de profundidad (lo tapado no se pinta).   GPU=1 node survey/pixeles.mjs lat lon rumbo [calidad]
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
  const rt = (k) => new T.WebGLRenderTarget(1280 * k, 720 * k, { samples: 4, type: T.HalfFloatType, depthTexture: new T.DepthTexture(1280 * k, 720 * k) }), uno = rt(1), medio = rt(0.5), sin = new T.WebGLRenderTarget(1280, 720, { type: T.HalfFloatType });
  const liso = new T.MeshBasicMaterial(), prof = new T.MeshBasicMaterial({ colorWrite: false });
  const previa = []; S.traverse((o) => { if (o.isMesh && o.visible && !o.isInstancedMesh && !o.isSkinnedMesh) { const m = [].concat(o.material); if (m.every((q) => !q.transparent && !q.alphaTest && q.depthWrite && q.isMeshLambertMaterial)) previa.push(o); } });
  const medir = (f) => { const t = performance.now(); f(); R.readRenderTargetPixels(uno, 0, 0, 1, 1, new Uint16Array(4)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const casos = {
    normal: () => (R.setRenderTarget(uno), R.render(S, C)),
    "media resolución": () => (R.setRenderTarget(medio), R.render(S, C)),
    "sin MSAA": () => (R.setRenderTarget(sin), R.render(S, C)),
    "todo liso": () => { S.overrideMaterial = liso; R.setRenderTarget(uno); R.render(S, C); S.overrideMaterial = null; },
    "previa de profundidad": () => { const vis = []; const ok = new Set(previa); S.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && !ok.has(o) && o.visible && !o.children.length) vis.push(o), (o.visible = false); });
      const bg = S.background; S.overrideMaterial = prof; R.setRenderTarget(uno); R.autoClear = true; R.render(S, C); S.overrideMaterial = null; for (const o of vis) o.visible = true; const cc = R.autoClear; R.autoClear = false; R.render(S, C); R.autoClear = cc; },
  };
  const out = {}; for (let i = 0; i < 3; i++) for (const f of Object.values(casos)) medir(f);
  const t0 = performance.now(); for (let v = 0; v < 14 && performance.now() - t0 < 35000; v++) for (const [k, f] of Object.entries(casos)) (out[k] ||= []).push(medir(f));
  return { n: previa.length, l: Object.entries(out).map(([k, l]) => [k, [...l].sort((a, b) => a - b)[l.length >> 1], Math.min(...l)]) };
});
console.log("mallas en la previa", r.n); for (const [k, m, x] of r.l) console.log(k.padEnd(24), "mediana", m.toFixed(1), "mejor", x.toFixed(1));
await b.close(); process.exit();
