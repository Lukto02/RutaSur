// La misma vista aérea en varios lugares, esperando a que el mapa termine de armarse: GPU=1 PUERTO=… ESPERA=90 node survey/foto-ab.mjs carpeta prefijo nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import fs from "node:fs";
const [dir, pre, ...P] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
await Promise.all(P.map(async (l) => {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 820, height: 460 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  let q = 0; const t0 = Date.now(), T = +(process.env.ESPERA || 90) * 1000;
  while (Date.now() - t0 < T && q < 5) { await p.waitForTimeout(3000); q = await p.evaluate(() => globalThis.__world && __world.tiles.size >= 5 && !__world.pending.size).catch(() => 0) ? q + 1 : 0; }
  const r = await p.evaluate(() => { const c = __coche.position, a = __camera; __camera.position.set(c.x - 45, c.y + 75, c.z + 45); a.lookAt(c.x + 25, c.y, c.z - 25); a.updateMatrixWorld(); __renderer.render(__scene, a); return [__world.tiles.size, __world.pending.size, __renderer.domElement.toDataURL("image/jpeg", 0.85)]; }).catch((e) => [String(e).slice(0, 160)]);
  if (r[2]) fs.writeFileSync(`${dir}/${pre}-${n}.jpg`, Buffer.from(r[2].split(",")[1], "base64"));
  // PIX="x,y x,y": qué malla y qué punto del mapa hay en esos píxeles.
  if (process.env.PIX) console.log(JSON.stringify(await p.evaluate((L) => L.map(([x, y]) => { const c = __coche.position, a = __camera; a.position.set(c.x - 45, c.y + 75, c.z + 45); a.lookAt(c.x + 25, c.y, c.z - 25); a.updateMatrixWorld(); const R = new __Raycaster(); R.setFromCamera({ x: (x / 820) * 2 - 1, y: 1 - (y / 460) * 2 }, a); const M = []; __scene.traverse((o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && M.push(o)); return R.intersectObjects(M, false).slice(0, 3).map((h) => [__world.ll(h.point.x, h.point.z).map((v) => v.toFixed(5)).join(), (h.point.y - __world.height(h.point.x, h.point.z)).toFixed(2), h.object.renderOrder, h.object.name || h.object.parent?.name, h.face && h.object.geometry.attributes.color ? [0, 1, 2].map((k) => (255 * h.object.geometry.attributes.color.array[h.face.a * h.object.geometry.attributes.color.itemSize + k]) | 0).join() : ""]); }), process.env.PIX.split(" ").map((q) => q.split(",").map(Number)))));
  console.log(pre, n, r[0], r[1], ((Date.now() - t0) / 1000).toFixed(0) + "s"); await p.close();
}));
await b.close(); process.exit();
