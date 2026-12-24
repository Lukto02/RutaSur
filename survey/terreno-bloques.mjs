// Qué bloque del sombreador del terreno cuesta: saca uno por vez y da cuánto queda del costo (% del entero medido justo antes).
//   GPU=1 PUERTO=5197 node survey/terreno-bloques.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, cal = "alta"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0&trafico=0${process.env.PARAM ? "&" + process.env.PARAM : ""}`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 25000 }).catch(() => {});
await p.waitForTimeout(6000);
console.log(await p.evaluate(async () => {
  globalThis.requestAnimationFrame = () => 0;
  const R = __renderer, S = __scene, C = __camera, g = R.getContext(), px = new Uint8Array(4), mats = new Set(), out = [];
  R.shadowMap.autoUpdate = false; R.setRenderTarget(null);
  S.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine)) return; const es = R.properties.get(o.material).uniforms?.vegeta; o.layers.mask = es ? 1 : 0; if (es) mats.add(o.material); });
  const mide = () => { const t = []; for (let n = 0; n < 7; n++) { const a = performance.now(); for (let q = 0; q < 8; q++) R.render(S, C); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (n) t.push((performance.now() - a) / 8); } return t.sort((x, y) => x - y)[3]; };
  const clones = (f, k) => { const de = new Map(); for (const m of mats) { const n = m.clone(); n.onBeforeCompile = (s, r) => { m.onBeforeCompile.call(m, s, r); if (f) { const v = s.fragmentShader; s.fragmentShader = f(v); if (s.fragmentShader === v) out.push(k + ": NO CAMBIÓ NADA"); } }; n.customProgramCacheKey = () => m.customProgramCacheKey.call(m) + "|" + k; de.set(m, n); } return de; };
  const re = (a, b) => (s) => s.replace(a, b);
  const casos = {
    "color fijo antes de luces": (s) => s.replace("#include <normal_fragment_begin>", "diffuseColor.rgb=vec3(.2);\n#include <normal_fragment_begin>"),
    "ruido = 0,5": re(/float groundNoise\(vec2 p\)\{[^\n]*/, "float groundNoise(vec2 p){ return .5; }"),
    "pasto sin leer": (s) => s.replace(/texture2D\(localGrass,[^;]*?lejosK\)/g, "vec4(.2)"),
    "nieve": re(/float nv=nieveK\([^;]*;/, "float nv=0.;"),
    "roca": re(/rock=rocaCara\([^;]*;/, ""),
    "sin luces ni sombras": re("#include <lights_fragment_begin>", ""),
  };
  casos["sin bruma"] = re("#include <fog_fragment>", "");
  casos["color y pasto baratos lejos"] = (s) => s;
  delete casos["color y pasto baratos lejos"];
  casos["anisotropía 1"] = null;
  const suelos = []; S.traverse((o) => mats.has(o.material) && suelos.push([o, o.material]));
  const V = { entero: clones(null, "entero") }; for (const k in casos) if (casos[k]) V[k] = clones(casos[k], k);
  const T = {}; for (const k in V) T[k] = [];
  const pone = (k) => { for (const [o, m] of suelos) o.material = V[k].get(m); };
  for (const k in V) pone(k), R.render(S, C);
  const nombres = Object.keys(V), una = () => { const a = performance.now(); for (let q = 0; q < 8; q++) R.render(S, C); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return (performance.now() - a) / 8; };
  // Cada variante se mide pegada a un entero: la placa cambia de velocidad y sólo vale la proporción.
  for (let v = 0; v < 9; v++) for (const k of nombres) { pone("entero"); una(); const a = una(); pone(k); una(); T[k].push(una() / a); }
  // Texturas con filtro anisotrópico que usa el terreno
  const an = new Set(); for (const [, m] of suelos) for (const u of Object.values(R.properties.get(V.entero.get(m)).uniforms)) if (u?.value?.isTexture) an.add((u.value.name || u.value.image?.width + "x" + u.value.image?.height) + " aniso " + u.value.anisotropy);
  const md = (t) => t.sort((x, y) => x - y)[t.length >> 1];
  return nombres.map((k) => k.padEnd(28) + (100 * md(T[k])).toFixed(0) + " %").join("\n") + "\n" + out.join("\n") + [...an].join(", ");
}));
await b.close();
process.exit();
