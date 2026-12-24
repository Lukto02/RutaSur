// Píxeles con color inválido (NaN/Inf): salen como un cuadrado negro con halo blanco. Dice qué malla los hace, por bisección.
//    GPU=1 PUERTO=5197 node survey/negros.mjs lat lon rumbo
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 820, height: 480 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.evaluate((h) => { __car.h = h; __car.rigid = null; }, (rumbo * Math.PI) / 180);
await p.waitForTimeout(15000);
console.log(JSON.stringify(await p.evaluate(() => {
  const T = __T, R = __renderer, S = __scene, C = __camera, w = 820, h = 480;
  const rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType }), buf = new Float32Array(w * h * 4);
  R.shadowMap.autoUpdate = false;
  const malos = () => {
    R.setRenderTarget(rt); R.clear(); R.render(S, C);
    R.readRenderTargetPixels(rt, 0, 0, w, h, buf); R.setRenderTarget(null);
    let n = 0, at = null;
    for (let i = 0; i < buf.length; i += 4) if (!(Math.abs(buf[i]) < 1e4 && Math.abs(buf[i + 1]) < 1e4 && Math.abs(buf[i + 2]) < 1e4)) { n++; at = [(i / 4) % w, h - Math.floor(i / 4 / w), String(buf[i])]; }
    return { n, at };
  };
  const todas = [];
  S.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) todas.push(o); });
  const base = malos(), capa = todas.map((o) => o.layers.mask), out = [];
  const solo = (l) => { for (const o of todas) o.layers.mask = 0; for (const o of l) o.layers.mask = 1; return malos().n; };
  const busca = (l) => {
    if (out.length > 8 || !solo(l)) return;
    if (l.length === 1) { const o = l[0]; const cam = []; for (let q = o; q && cam.length < 4; q = q.parent) cam.push(q.name || q.type); out.push({ n: solo(l), nombre: cam.join(" < "), mat: o.material.name || o.material.type, attrs: Object.keys(o.geometry.attributes).join(), inst: o.count, ud: Object.keys(o.userData).join(), clave: String(o.material.customProgramCacheKey?.()).slice(0, 160) }); return; }
    const m = l.length >> 1; busca(l.slice(0, m)); busca(l.slice(m));
  };
  if (base.n) busca(todas);
  todas.forEach((o, i) => (o.layers.mask = capa[i]));
  return { base, mallas: todas.length, out };
}), null, 1));
await b.close();
