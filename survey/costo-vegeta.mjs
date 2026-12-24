// ms de placa del pasto según satélite en el suelo (`vegeta`, world.js): la misma página con y sin, intercalado.
//   GPU=1 PUERTO=5197 node survey/costo-vegeta.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, cal = "alta"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 45000 }).catch(() => {});
await p.waitForTimeout(8000);
console.log(await p.evaluate(() => {
  const R = __renderer, S = __scene, C = __camera, gl = R.getContext(), px = new Uint8Array(4), us = [];
  globalThis.requestAnimationFrame = () => 0;
  S.traverse((o) => { const u = o.material && !Array.isArray(o.material) && R.properties.get(o.material).uniforms?.vegeta; if (u && !us.some((q) => q.u === u)) us.push({ u, v: u.value }); });
  const cero = us[0].v.clone(); cero.image = { data: new Uint8Array(4), width: 1, height: 1 }; cero.needsUpdate = true;
  const T = { sin: [], con: [] };
  const mide = (k) => { for (const q of us) q.u.value = k === "con" ? q.v : cero; const a = performance.now(); for (let i = 0; i < 6; i++) R.render(S, C); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; };
  mide("con"); mide("sin");
  for (let v = 0; v < 24; v++) for (const k of v % 2 ? ["sin", "con"] : ["con", "sin"]) T[k].push(mide(k));
  const m = (t) => t.sort((x, y) => x - y)[t.length >> 1].toFixed(2);
  return `${us.length} suelos: sin ${m(T.sin)} ms, con ${m(T.con)} ms`;
}));
await b.close();
process.exit();
