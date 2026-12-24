// Qué malla hay en un punto de la pantalla: node survey/que-es.mjs lat lon rumbo hora u,v [u,v ...]   (u, v de 0 a 1 desde arriba a la izquierda, 1100×640)
import { chromium } from "playwright";
const [lat, lon, rumbo, hora, ...uv] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
await p.addInitScript(() => {
  let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = (s) => { if (s.isScene && s.children.length > 5) globalThis.__escena = s; }; } });
});
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=${hora}&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.cover, undefined, { timeout: 100000 });
await p.waitForTimeout(12000);
console.log(await p.evaluate(async (uv) => {
  const T = await import("/node_modules/.vite/deps/three.js").catch(() => null), S = globalThis.__escena || __world.scene;
  if (!T || !S) return "sin three o sin escena";
  const R = new T.Raycaster(); R.near = 0.1; R.far = 200; R.camera = __camera; __camera.updateMatrixWorld();
  const hex = (h) => { const C = h.object.geometry.attributes.color; return C && h.face ? "#" + [C.getX(h.face.a), C.getY(h.face.a), C.getZ(h.face.a)].map((n) => n.toFixed(2)).join(" ") : "-"; };
  return uv.map((q) => {
    const [u, v] = q.split(",").map(Number); R.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), __camera);
    const L = []; S.traverse((o) => { if (o.isMesh && o.visible && o.geometry?.attributes.position && !o.isSkinnedMesh) { try { R.intersectObject(o, false, L); } catch {} } });
    return q + "\n" + L.sort((a, b) => a.distance - b.distance).slice(0, 5).map((h) => `   ${h.distance.toFixed(1)} m  y ${h.point.y.toFixed(2)}  ${h.object.name || h.object.parent?.name || "?"}  ${h.object.material.type}${h.object.material.map ? " con mapa" : ""} color ${h.object.material.color?.getHexString()} vértice ${hex(h)} orden ${h.object.renderOrder} verts ${h.object.geometry.attributes.position.count}  ll ${__world.ll(h.point.x, h.point.z).map((n) => n.toFixed(6))}`).join("\n");
  }).join("\n");
}, uv));
await b.close();
