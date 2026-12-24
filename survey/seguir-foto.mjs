// Una foto manejando (2,2 m, 14 m antes) y otra desde 28 m de cada punto que marca seguir.mjs.
//   GPU=1 node survey/seguir-foto.mjs carpeta nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { mkdirSync } from "node:fs";
const [dir, ...L] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of L) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 800, height: 450 } }); p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=15&clima=despejado&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 60000 }).catch(() => console.log(n, "sin terminar"));
  await p.addStyleTag({ content: "body>*:not(canvas):not(:has(canvas)),body *:not(canvas):not(:has(canvas)){visibility:hidden!important}" });
  await p.waitForTimeout(6000);
  for (const modo of [0, 1]) {
    console.log(n, await p.evaluate(async ([lat, lon, modo]) => {
      const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/fisica/physics.js"), c = __coche.position, [a0, o0] = __world.ll(c.x, c.z), k = __camera;
      const x = c.x + (lon - o0) * 111320 * Math.cos(lat * Math.PI / 180), z = c.z - (lat - a0) * 111320, S = [];
      for (const t of __world.tiles.values()) for (const r of t.roads || []) if (!r.foso) S.push([closest(x, z, r).d, r]);
      S.sort((a, b) => a[0] - b[0]); const r = S[0][1], q = closest(x, z, r), l = Math.hypot(r[2] - r[0], r[3] - r[1]), e = r.oneway || 1, v = [(r[2] - r[0]) / l * e, (r[3] - r[1]) / l * e], y = __world.height(q.x, q.z) + deckAt(r, q.x, q.z), at = modo ? 26 : 14;
      globalThis.__f0 ??= k.updateProjectionMatrix.bind(k);
      const px = q.x - v[0] * at, pz = q.z - v[1] * at, py = modo ? y + 28 : Math.max(y, __world.height(px, pz)) + 2.2;
      k.updateProjectionMatrix = () => { k.position.set(px, py, pz); k.rotation.set(modo ? -0.82 : -0.12, Math.atan2(-v[0], -v[1]), 0, "YXZ"); k.fov = 62; k.updateMatrixWorld(true); __f0(); };
      return modo ? "" : `${r[5]}${r.ramp ? "+rama" : ""}${r.bridge ? "+puente" : ""} ${r.name || ""} ancho ${r[4].toFixed(1)} alto ${deckAt(r, q.x, q.z).toFixed(1)}`;
    }, [+lat, +lon, modo]));
    await p.waitForTimeout(1300); await p.screenshot({ path: `${dir}/${n}${"AB"[modo]}.jpg`, type: "jpeg", quality: 85 });
  }
  await p.close();
}
await b.close(); process.exit();
