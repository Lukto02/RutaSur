// Quién pesa en un cuadro: triángulos y dibujos por material, en la vista y en las sombras. GPU=1 node survey/quien-pesa.mjs lat,lon,rumbo   (PUERTO, CALIDAD)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, r = 0] = process.argv[2].split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${r}&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !!globalThis.__world?.tile(__car.x, __car.z), undefined, { timeout: 120000 });
await p.waitForTimeout(18000);
console.log(await p.evaluate(async () => {
  const gl = __renderer.getContext(), R = __renderer, S = new Map(), era = R.renderBufferDirect;
  let pase = "vista";
  R.renderBufferDirect = function (cam, sc, geo, mat, obj, g) {
    const a = R.info.render.triangles, c = R.info.render.calls;
    era.call(R, cam, sc, geo, mat, obj, g);
    const que = cam.isOrthographicCamera ? (mat.type.includes("Depth") || mat.isShaderMaterial && cam.far > 50 ? "sombra" : "pases") : "vista";
    const k = que + " | " + (obj.name || (obj.userData.parked ? "estacionados" : "") || mat.name || (mat.customProgramCacheKey?.() || "").replace(/\s+/g, " ").slice(0, 44) || mat.type) + (obj.isInstancedMesh ? " inst" : "") + " <" + (obj.parent?.name || "") + ">";
    const q = S.get(k) || [0, 0]; q[0] += R.info.render.triangles - a; q[1] += R.info.render.calls - c; S.set(k, q);
  };
  const N = 40, t0 = performance.now();
  for (let i = 0; i < N; i++) await new Promise((r) => requestAnimationFrame(r));
  const ms = (performance.now() - t0) / N;
  R.renderBufferDirect = era;
  const L = [...S].sort((a, b) => b[1][0] - a[1][0]), T = L.reduce((s, [, q]) => [s[0] + q[0], s[1] + q[1]], [0, 0]);
  return `${ms.toFixed(1)} ms por cuadro, ${(T[0] / N / 1e6).toFixed(2)} M triángulos, ${(T[1] / N).toFixed(0)} dibujos\n` + L.slice(0, 26).map(([k, q]) => `${(q[0] / N / 1000).toFixed(0).padStart(6)} mil ${(q[1] / N).toFixed(1).padStart(6)}  ${k}`).join("\n") + "\nmás dibujos:\n" + [...S].sort((a, b) => b[1][1] - a[1][1]).slice(0, 12).map(([k, q]) => `${(q[1] / N).toFixed(1).padStart(6)}  ${k}`).join("\n");
}));
await b.close();
