// El rayado de las sombras en techos y muros, desde arriba y con el sol bajo, con el margen por cascada y sin él (?).
//    GPU=1 PUERTO=5245 node survey/techos-sombra.mjs carpeta lat,lon,rumbo,hora ...
import { chromium } from "playwright"; import { mkdirSync } from "node:fs"; import "./turno-gpu.mjs";
const [dir, ...qs] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
for (const [n, q] of qs.entries()) {
  const [lat, lon, rumbo, hora] = q.split(","), p = await b.newPage({ viewport: { width: 1000, height: 560 } }), av = new Set();
  p.on("console", (m) => /error|warn/.test(m.type()) && !/X3595|X4122|X3557/.test(m.text()) && av.add(m.text().slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=${hora}&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 });
  await p.waitForTimeout(5000);
  for (const viejo of [1, 0]) {
    // Desde 22 m de alto, mirando 70 m adelante; viejo: el margen fijo de antes (w = 0).
    await p.evaluate((viejo) => {
      const S = __scene.children.find((o) => o.isSunLight).shadow, up = (S.__up ??= S.updateMatrices.bind(S)), r = __renderer, c = __camera, a = __car;
      S.updateMatrices = (...x) => { up(...x); if (viejo) for (const d of S._cascadeData) d.w = 0; };
      S.normalBias = viejo ? 0.06 : 0.06;
      globalThis.__ojo ??= r.render.bind(r);
      const y = c.position.y + (globalThis.__alto ? 0 : 0); globalThis.__alto = 1;
      r.render = (s, cam) => { if (cam === c) { cam.position.set(a.x, __world.height(a.x, a.z) + 22, a.z); cam.lookAt(a.x + 70 * Math.sin(a.h), __world.height(a.x, a.z) + 2, a.z - 70 * Math.cos(a.h)); cam.updateMatrixWorld(); r.shadowMap.needsUpdate = true; S.soloCerca = false; } return globalThis.__ojo(s, cam); };
    }, viejo);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${dir}/${n}-${viejo ? "antes" : "ahora"}.jpg`, type: "jpeg", quality: 90 });
  }
  console.log(q, [...av].slice(0, 5)); await p.close();
}
await b.close();
