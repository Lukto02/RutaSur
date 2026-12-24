// Cuánto tarda cada grupo de un cuadro: lo apaga y mide la diferencia (alternando, mediana). GPU=1 node survey/quien-tarda.mjs lat,lon,rumbo   (PUERTO, CALIDAD)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, r = 0] = process.argv[2].split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${r}&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !!globalThis.__world?.tile(__car.x, __car.z), undefined, { timeout: 120000 });
await p.waitForTimeout(18000);
console.log(await p.evaluate(async () => {
  const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  const cuadros = async (n) => { const t = []; let l = performance.now(); for (let i = 0; i < n; i++) { await new Promise((r) => requestAnimationFrame(r)); const a = performance.now(); t.push(a - l); l = a; } return med(t.slice(3)); };
  const G = new Map(), nombre = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, k = (m.customProgramCacheKey?.() || "").replace(/\s+/g, " ");
    return /^suelo/.test(k) ? "suelo" : /muros/.test(k) ? "muros" : /tejas/.test(k) ? "techos" : /paving/.test(k) ? "calles y veredas" : /copa|matas|corteza/.test(k) ? "árboles" : /transito/.test(o.name) ? "tránsito" : o.userData.parked ? "estacionados" : /nearRects/.test(k) ? "horizonte" : o.isInstancedMesh ? "instancias varias" : o === globalThis.__sky ? "cielo" : "resto"; };
  __scene.traverse((o) => { if (o.isMesh && o.layers.mask) { const k = nombre(o); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); } });
  const pruebas = [...G].map(([k, l]) => [k + ` (${l.length})`, () => { const m = l.map((o) => o.layers.mask); l.forEach((o) => (o.layers.mask = 0)); return () => l.forEach((o, i) => (o.layers.mask = m[i])); }]);
  pruebas.push(["todas las sombras", () => { const a = __renderer.shadowMap.autoUpdate, e = __renderer.shadowMap.enabled; let s; __scene.traverse((o) => o.isDirectionalLight && o.castShadow && (s = o)); if (!s) return () => {}; const R = __renderer.shadowMap.render; __renderer.shadowMap.render = () => {}; return () => (__renderer.shadowMap.render = R); }]);
  pruebas.push(["mitad de píxeles", () => { const q = __renderer.getPixelRatio(); __renderer.setPixelRatio(q * 0.7071); return () => __renderer.setPixelRatio(q); }]);
  const D = pruebas.map(() => []); let base = [];
  for (let v = 0; v < 3; v++) for (let i = 0; i < pruebas.length; i++) { const a = await cuadros(16), vuelve = pruebas[i][1](), c = await cuadros(16); vuelve(); base.push(a); D[i].push(a - c); }
  return `base ${med(base).toFixed(1)} ms, escala ${__renderer.getPixelRatio()}\n` + pruebas.map(([k], i) => [med(D[i]), k, D[i]]).sort((a, b) => b[0] - a[0]).map(([m, k, l]) => `${m.toFixed(1).padStart(6)} ms  ${k.padEnd(28)} ${l.map((x) => x.toFixed(1)).join(" ")}`).join("\n");
}));
await b.close();
