// Qué hay de más alto sobre una franja al costado del auto, mirando desde arriba (300 m), con foto cenital.  GPU=1 node survey/franja.mjs salida.jpg [query]
import "./turno-gpu.mjs";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const [out, q = ""] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1100, height: 680 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?calidad=alta&hora=14${q}`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__ownModel && globalThis.__world?.tiles.size, undefined, { timeout: 150000 });
await p.waitForTimeout(12000);
await p.evaluate(() => (globalThis.__puntos = [[60, 150], [700, 250], [130, 200]]));
const r = await p.evaluate(() => {
  const T = __T, c = new T.PerspectiveCamera(50, 1100 / 680, 0.1, 2000), y = __world.height(__car.x, __car.z);
  c.up.set(0, 0, -1); c.position.set(__car.x, y + 60, __car.z); c.lookAt(__car.x, y, __car.z); c.updateMatrixWorld();
  __renderer.setRenderTarget(null); __renderer.render(__scene, c);
  const img = __renderer.domElement.toDataURL("image/jpeg", 0.9), res = {};
  const R = new T.Raycaster();
  for (const [px, py] of (__puntos)) {
    R.setFromCamera(new T.Vector2((px / 1100) * 2 - 1, 1 - (py / 680) * 2), c);
    const l = [];
    __scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      let hs; try { hs = R.intersectObject(o, false); } catch { return; }
      if (!hs.length) return;
      const h = hs[0], n = []; for (let q = o; q && n.length < 4; q = q.parent) n.push(q.name || q.type);
      const g = o.geometry, pos = g.attributes.position; g.computeBoundingBox();
      l.push({ y: +(h.point.y - y).toFixed(2), xz: [+h.point.x.toFixed(1), +h.point.z.toFixed(1)], n: n.join("<"), m: [o.material.name, o.material.type, o.material.color?.getHexString?.(), !!o.material.map, String(o.material.customProgramCacheKey?.()).slice(0, 60)].join("|"), ud: Object.keys(o.userData).join(), caja: [g.boundingBox.min.toArray().map(Math.round), g.boundingBox.max.toArray().map(Math.round)], v: pos.count, ro: o.renderOrder, at: Object.keys(g.attributes).join() });
    });
    res[px + "," + py] = l.sort((a, b) => b.y - a.y).slice(0, 4);
  }
  {
    // ¿Quién pinta el píxel (340, 100)? Se apaga de a uno (por mitades) hasta que cambia.
    const rt = new T.WebGLRenderTarget(1100, 680), px = new Uint8Array(4), todas = [];
    __scene.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) todas.push(o); });
    __renderer.shadowMap.autoUpdate = false;
    const ve = () => { __renderer.setRenderTarget(rt); __renderer.clear(); __renderer.render(__scene, c); __renderer.readRenderTargetPixels(rt, 340, 680 - 100, 1, 1, px); __renderer.setRenderTarget(null); return [...px].join(); };
    const base = ve();
    let l = todas;
    const capa = new Map(todas.map((o) => [o, o.layers.mask]));
    while (l.length > 1) {
      const m = l.slice(0, l.length >> 1);
      for (const o of m) o.layers.mask = 0;
      const cambia = ve() !== base;
      for (const o of m) o.layers.mask = capa.get(o);
      l = cambia ? m : l.slice(l.length >> 1);
    }
    const o = l[0], n = []; for (let q = o; q && n.length < 5; q = q.parent) n.push(q.name || q.type);
    o.geometry.computeBoundingBox();
    const mm = new T.Matrix4(); if (o.isInstancedMesh) o.getMatrixAt(0, mm);
    res.quien = [{ base, n: n.join("<"), inst: o.isInstancedMesh && o.count, tipo: o.material.type, clave: String(o.material.customProgramCacheKey?.()).slice(0, 200), color: o.material.color?.getHexString?.(), at: Object.keys(o.geometry.attributes).join(), v: o.geometry.attributes.position.count, caja: [o.geometry.boundingBox.min.toArray(), o.geometry.boundingBox.max.toArray()], pos: o.getWorldPosition(new T.Vector3()).toArray(), ud: Object.keys(o.userData).join(), side: o.material.side, m0: mm.elements.slice(12, 15), dt: o.material.depthTest, po: o.material.polygonOffset }];
  }
  return { img, res, auto: [__car.x, y, __car.z] };
});
writeFileSync(out, Buffer.from(r.img.split(",")[1], "base64"));
console.log(JSON.stringify(r.auto), Object.entries(r.res).map(([k, l]) => "\n" + k + "\n" + l.map((x) => "  " + JSON.stringify(x)).join("\n")).join("").slice(0, 9000));
await b.close();
