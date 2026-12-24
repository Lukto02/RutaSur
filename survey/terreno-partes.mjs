// En qué se va el terreno: entero, con pantalla mínima (sólo vértices), con material liso y por malla. Una sola página, intercalado.
//   GPU=1 PUERTO=5197 node survey/terreno-partes.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, cal = "alta"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0&trafico=0${process.env.PARAM ? "&" + process.env.PARAM : ""}`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 25000 }).catch(() => {});
await p.waitForTimeout(6000);
console.log(await p.evaluate(async () => {
  const { MeshBasicMaterial } = await import("/node_modules/.vite/deps/three.js").catch(() => ({}));
  globalThis.requestAnimationFrame = () => 0;
  const R = __renderer, S = __scene, C = __camera, g = R.getContext(), px = new Uint8Array(4), suelos = [], T = {};
  R.shadowMap.autoUpdate = false; R.setRenderTarget(null);
  S.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine)) return; const es = R.properties.get(o.material).uniforms?.vegeta; o.layers.mask = es ? 1 : 0; if (es) suelos.push(o); });
  const liso = MeshBasicMaterial && new MeshBasicMaterial({ color: 0x888888 }), pr = R.getPixelRatio();
  const casos = { entero: [() => {}, () => {}], "pantalla mínima": [() => R.setPixelRatio(0.05), () => R.setPixelRatio(pr)], "sin sombras recibidas": [() => suelos.forEach((o) => ((o.receiveShadow = false))), () => suelos.forEach((o) => ((o.receiveShadow = true)))] };
  if (liso) casos["material liso"] = [() => (S.overrideMaterial = liso), () => (S.overrideMaterial = null)];
  casos.vacío = [() => suelos.forEach((o) => (o.layers.mask = 0)), () => suelos.forEach((o) => (o.layers.mask = 1))];
  const mide = () => { const a = performance.now(); for (let q = 0; q < 10; q++) R.render(S, C); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return (performance.now() - a) / 10; };
  for (const k in casos) { casos[k][0](); mide(); casos[k][1](); T[k] = []; }
  for (let v = 0; v < 12; v++) for (const k of v % 2 ? Object.keys(casos) : Object.keys(casos).reverse()) { casos[k][0](); mide(); T[k].push(mide()); casos[k][1](); }
  return `razón de píxeles ${pr}, ${suelos.length} suelos: ` + suelos.map((o) => { const G = o.geometry; return ((G.index?.count ?? G.attributes.position.count) / 3 / 1000).toFixed(0) + "k"; }).join(" ") + "\n" + Object.entries(T).map(([k, t]) => k.padEnd(24) + t.sort((x, y) => x - y)[t.length >> 1].toFixed(2) + " ms").join("\n");
}));
await b.close();
process.exit();
